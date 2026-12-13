// Commandes de modération rapides (même historique et mêmes droits que /sp, systems/qgSanctionPanel) :
//   =warn @membre raison            avertissement (sanction progressive, comme /sp)
//   =mute @membre durée [raison]    exclusion temporaire Discord (10m, 2h, 3j… 28 jours au plus) · =unmute @membre
//   =kick @membre [raison]          expulsion
//   =ban @membre|ID [durée] [raison] bannissement, définitif ou temporaire (débanni automatiquement) · =unban ID
//   =bl @membre|ID raison           blacklist : banni, et rebanni s'il revient (même après un déban manuel)
//   =unbl ID · =bl liste
//   =casier @membre                 historique des sanctions
//   =lock / =unlock                 bloque / rouvre l'écriture pour @everyone dans le salon
//   =slowmode secondes              mode lent du salon (0 pour retirer)
// Droits : Direction et Gestion Support ; ban, unban et blacklist : Direction et responsable Support.
// Impossible de viser soi-même, le bot, la Direction (sauf par le créateur) ou un membre de rôle égal ou supérieur.
const {randomUUID}=require('node:crypto');
const {EmbedBuilder,PermissionFlagsBits:P}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const MAX_MUTE=28*86400000;
const UNITS={s:1000,sec:1000,m:60000,min:60000,h:3600000,j:86400000,d:86400000,sem:604800000,w:604800000};
const COMMANDS=/^=(warn|mute|unmute|kick|ban|unban|bl|unbl|casier|lock|unlock|slowmode)(?:\s+([\s\S]*))?$/i;

function duration(text){const m=/^(\d{1,4})\s*(s|sec|min|m|h|j|d|sem|w)$/i.exec(String(text||''));return m?Number(m[1])*UNITS[m[2].toLowerCase()]:null;}
function human(ms){if(ms%86400000===0)return`${ms/86400000} jour${ms/86400000>1?'s':''}`;if(ms%3600000===0)return`${ms/3600000} h`;if(ms%60000===0)return`${ms/60000} min`;return`${Math.round(ms/1000)} s`;}
const embed=(title,text,color=0xd4bd86)=>new EmbedBuilder().setColor(color).setTitle(title).setDescription(String(text).slice(0,4000)).setFooter(require('../utils/qgBrand').footer());
function staff(member){return a.isDirection(member)||a.has(member,['ticketsLead','ticketsManagement']);}
function senior(member){return a.isDirection(member)||a.has(member,['ticketsLead']);}
function targetId(word){return /^<@!?(\d{15,22})>$/.exec(word||'')?.[1]||(/^\d{15,22}$/.test(word||'')?word:null);}
// Vérifie qu'on peut sanctionner ce membre : pas soi-même, pas le bot, pas la Direction, rôle strictement inférieur.
function guard(actor,target){
 if(!target)return null;
 if(target.id===actor.id)return'Tu ne peux pas te sanctionner toi-même.';
 if(target.user?.bot)return'Impossible de sanctionner un bot avec cette commande.';
 const owner=actor.id===actor.guild.ownerId||actor.id===config.ownerId;
 if(target.id===actor.guild.ownerId||target.id===config.ownerId||(a.isDirection(target)&&!owner))return'Ce membre fait partie de la Direction.';
 if(!owner&&target.roles?.highest&&actor.roles?.highest&&target.roles.highest.comparePositionTo(actor.roles.highest)>=0)return'Ce membre a un rôle égal ou supérieur au tien.';
 return null;
}
function record(entry){const rec={id:randomUUID(),at:Date.now(),result:'success',origin:'commande',...entry};a.save(s=>{s.schoolSanctions||=[];s.schoolSanctions.push(rec);s.schoolSanctions=s.schoolSanctions.slice(-5000);});return rec;}
async function notify(user,title,text){return!!(await user?.send?.({embeds:[embed(title,text,0xe74c3c)]}).catch(()=>null));}

async function warn(m,actor,target,reason){
 const d=require('./qgDiscipline'),c=d.create({sourceKey:'cmd:'+randomUUID(),memberId:target.id,actorId:actor.id,reason,progressive:true,status:'review',origin:'manuelle'});
 const direct=a.isDirection(actor)||a.has(actor,['ticketsLead','recruitmentLead']);
 if(direct)await d.apply(m.guild,c.id,actor,{automatic:true,locked:true});else await d.report(m.guild,c.id);
 record({action:'warn',targetId:target.id,actorId:actor.id,reason,disciplineId:c.id});
 return direct?`⚠️ <@${target.id}> a reçu un avertissement.\nMotif : ${reason}`:`⚠️ Avertissement de <@${target.id}> envoyé à la validation des responsables.\nMotif : ${reason}`;
}
async function command(m){
 const match=COMMANDS.exec(String(m.content||'').trim());
 if(m.guildId!==config.guildId||!match||m.author.bot)return false;
 const op=match[1].toLowerCase(),args=(match[2]||'').trim().split(/\s+/).filter(Boolean);
 const actor=m.member||await m.guild.members.fetch(m.author.id);
 const reply=(text,color)=>m.reply({embeds:[embed('Modération',text,color)],allowedMentions:{parse:[]}});
 if(!staff(actor)){await reply('Commande réservée à la Direction et à la Gestion Support.');return true;}
 if(['ban','unban','bl','unbl'].includes(op)&&!senior(actor)){await reply('Bannissement et blacklist réservés à la Direction et au responsable Support.');return true;}
 try{
  if(op==='lock'||op==='unlock'){
   const everyone=m.guild.roles.everyone;
   await m.channel.permissionOverwrites.edit(everyone,{SendMessages:op==='lock'?false:null},{reason:`=${op} par ${m.author.tag}`});
   await reply(op==='lock'?'🔒 Salon verrouillé : seuls ceux qui ont une permission dédiée peuvent écrire.':'🔓 Salon rouvert.');return true;
  }
  if(op==='slowmode'){
   const secs=Number(args[0]);if(!Number.isInteger(secs)||secs<0||secs>21600){await reply('Usage : `=slowmode secondes` (0 à 21600).');return true;}
   await m.channel.setRateLimitPerUser(secs,`=slowmode par ${m.author.tag}`);await reply(secs?`🐢 Mode lent : ${secs} s entre deux messages.`:'Mode lent retiré.');return true;
  }
  if(op==='bl'&&/^liste?$/i.test(args[0]||'')){
   const list=Object.entries(a.state().schoolBlacklist||{});
   await reply(list.length?list.map(([id,r])=>`• <@${id}> (\`${id}\`) — ${r.reason} · par <@${r.actorId}> <t:${Math.floor(r.at/1000)}:d>`).join('\n'):'La blacklist est vide.');return true;
  }
  const id=targetId(args[0]);
  if(!id){await reply(`Usage : \`=${op} @membre${['ban','bl','unban','unbl'].includes(op)?'|ID':''}${op==='mute'?' durée':''}${op==='ban'?' [durée]':''} ${['warn','bl'].includes(op)?'raison':'[raison]'}\``);return true;}
  const member=await m.guild.members.fetch(id).catch(()=>null);
  const problem=guard(actor,member);if(problem){await reply('❌ '+problem);return true;}
  let rest=args.slice(1);
  if(op==='casier'){
   const list=(a.state().schoolSanctions||[]).filter(s=>s.targetId===id).slice(-20).reverse();
   const LABEL={warn:'⚠️ Avertissement',mute:'🔇 Mute',tempmute:'🔇 Mute',unmute:'🔈 Unmute',kick:'👢 Expulsion',ban:'🔨 Ban',unban:'♻️ Déban',bl:'⛔ Blacklist',unbl:'✅ Retrait blacklist',tempjail:'🔒 Jail',tempprison:'🔒 Prison'};
   const bl=a.state().schoolBlacklist?.[id];
   await reply(`Casier de <@${id}>${bl?`\n⛔ **Blacklisté** — ${bl.reason}`:''}\n\n${list.map(s=>`${LABEL[s.action]||s.action} <t:${Math.floor(s.at/1000)}:d> par <@${s.actorId}>${s.minutes?` (${human(s.minutes*60000)})`:s.durationMs?` (${human(s.durationMs)})`:''}${s.reason?` — ${s.reason}`:''}`).join('\n')||'Aucune sanction enregistrée.'}`);return true;
  }
  if(op==='warn'){
   if(!member){await reply('Membre introuvable sur le serveur.');return true;}
   const reason=rest.join(' ').trim();if(!reason){await reply('Indique une raison : `=warn @membre raison`.');return true;}
   await reply(await warn(m,actor,member,reason.slice(0,300)));return true;
  }
  if(op==='mute'){
   const ms=duration(rest[0]);if(!member||!ms||ms>MAX_MUTE){await reply('Usage : `=mute @membre durée [raison]` (ex. 10m, 2h, 3j ; 28 jours au plus).');return true;}
   const reason=rest.slice(1).join(' ').trim().slice(0,300)||'Aucune raison donnée';
   await member.timeout(ms,`${reason} — par ${m.author.tag}`);
   record({action:'mute',targetId:id,actorId:actor.id,reason,durationMs:ms});
   await notify(member.user,'🔇 Tu as été rendu muet',`Serveur : **${m.guild.name}**\nDurée : ${human(ms)}\nMotif : ${reason}`);
   await reply(`🔇 <@${id}> est muet pendant **${human(ms)}**.\nMotif : ${reason}`);return true;
  }
  if(op==='unmute'){
   if(!member?.communicationDisabledUntilTimestamp||member.communicationDisabledUntilTimestamp<Date.now()){await reply('Ce membre n’est pas muet.');return true;}
   await member.timeout(null,`Unmute par ${m.author.tag}`);record({action:'unmute',targetId:id,actorId:actor.id,reason:rest.join(' ')||null});
   await reply(`🔈 <@${id}> peut de nouveau parler.`);return true;
  }
  if(op==='kick'){
   if(!member){await reply('Membre introuvable sur le serveur.');return true;}
   if(!member.kickable){await reply('❌ Le bot ne peut pas expulser ce membre (rôle trop haut).');return true;}
   const reason=rest.join(' ').trim().slice(0,300)||'Aucune raison donnée';
   await notify(member.user,'👢 Tu as été expulsé',`Serveur : **${m.guild.name}**\nMotif : ${reason}`);
   await member.kick(`${reason} — par ${m.author.tag}`);record({action:'kick',targetId:id,actorId:actor.id,reason});
   await reply(`👢 <@${id}> a été expulsé.\nMotif : ${reason}`);return true;
  }
  if(op==='ban'||op==='bl'){
   const ms=op==='ban'?duration(rest[0]):null;if(ms)rest=rest.slice(1);
   const reason=rest.join(' ').trim().slice(0,300);
   if(op==='bl'&&!reason){await reply('Indique une raison : `=bl @membre|ID raison`.');return true;}
   if(member&&!member.bannable){await reply('❌ Le bot ne peut pas bannir ce membre (rôle trop haut).');return true;}
   const why=reason||'Aucune raison donnée';
   if(member)await notify(member.user,op==='bl'?'⛔ Tu as été blacklisté':'🔨 Tu as été banni',`Serveur : **${m.guild.name}**\n${ms?`Durée : ${human(ms)}\n`:''}Motif : ${why}`);
   await m.guild.members.ban(id,{reason:`${op==='bl'?'[Blacklist] ':''}${why} — par ${m.author.tag}`,deleteMessageSeconds:0});
   a.save(s=>{
    if(op==='bl'){s.schoolBlacklist||={};s.schoolBlacklist[id]={reason:why,actorId:actor.id,at:Date.now()};}
    s.schoolTempBans||={};if(ms)s.schoolTempBans[id]={until:Date.now()+ms,reason:why,actorId:actor.id};else delete s.schoolTempBans[id];
   });
   record({action:op,targetId:id,actorId:actor.id,reason:why,...(ms?{durationMs:ms}:{})});
   await reply(op==='bl'?`⛔ <@${id}> est blacklisté : banni, et rebanni automatiquement s’il revient.\nMotif : ${why}`:`🔨 <@${id}> est banni${ms?` pendant **${human(ms)}**`:' définitivement'}.\nMotif : ${why}`);return true;
  }
  if(op==='unban'||op==='unbl'){
   const bl=a.state().schoolBlacklist?.[id];
   if(op==='unban'&&bl){await reply('⛔ Ce membre est blacklisté : utilise `=unbl ID` pour le retirer de la blacklist et le débannir.');return true;}
   if(op==='unbl'&&!bl){await reply('Ce membre n’est pas dans la blacklist.');return true;}
   a.save(s=>{if(s.schoolBlacklist)delete s.schoolBlacklist[id];if(s.schoolTempBans)delete s.schoolTempBans[id];});
   const banned=await m.guild.bans.fetch(id).catch(()=>null);
   if(banned)await m.guild.members.unban(id,`${op==='unbl'?'Retrait blacklist':'Déban'} par ${m.author.tag}`);
   record({action:op,targetId:id,actorId:actor.id,reason:rest.join(' ')||null});
   await reply(op==='unbl'?`✅ <@${id}> est retiré de la blacklist${banned?' et débanni':''}.`:banned?`♻️ <@${id}> est débanni.`:'Ce membre n’est pas banni.');return true;
  }
 }catch(e){await reply('❌ '+(e.code===50013?'Le bot n’a pas la permission de faire ça (permission ou rôle trop bas).':e.message));return true;}
 return true;
}
// Blacklist : un membre blacklisté qui revient (déban manuel, autre compte non compris) est rebanni.
async function joined(member){
 if(member.guild.id!==config.guildId)return false;
 const bl=a.state().schoolBlacklist?.[member.id];if(!bl)return false;
 await member.ban({reason:`[Blacklist] ${bl.reason} — rebanni à son retour`,deleteMessageSeconds:0});
 return true;
}
// Bans temporaires arrivés à échéance : débannis (sauf blacklist).
async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return 0;
 let n=0;
 for(const [id,rec] of Object.entries(a.state().schoolTempBans||{})){
  if(rec.until>now)continue;
  a.save(s=>{delete s.schoolTempBans[id];});
  if(a.state().schoolBlacklist?.[id])continue;
  await guild.members.unban(id,'Fin du bannissement temporaire').catch(()=>{});
  record({action:'unban',targetId:id,actorId:guild.client?.user?.id||'bot',reason:'Fin du bannissement temporaire'});n++;
 }
 return n;
}
module.exports={command,joined,tick,_test:{duration,human,guard}};
