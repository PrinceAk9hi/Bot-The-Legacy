// Casino du QG : duels, jackpot commun, roi du casino de la semaine.
// - =duel @membre <mise> : défi à pile ou face ; le membre défié accepte ou refuse (2 minutes). Même mise pour les deux,
//   le gagnant prend tout.
// - Jackpot : 5 % de chaque mise perdue remplit une cagnotte commune ; trois 7 aux machines à sous la remportent, et
//   le gain est annoncé dans le salon du casino. =jackpot : montant actuel.
// - =casino semaine : classement de la semaine (gain net). Chaque lundi à partir de 10 h (Paris), le meilleur gain net
//   de la semaine passée reçoit le rôle « 🎰 Roi du casino » pour une semaine (retiré au précédent) et est annoncé.
const {EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,MessageFlags}=require('discord.js');
const {randomUUID}=require('node:crypto');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const KING_ROLE='🎰 Roi du casino',DUEL_TTL=120000;
const store=()=>require('./qgCasinoGames').store;
const money=n=>Number(n).toLocaleString('fr-FR')+' jetons';
const embed=(title,text,color=0xd4bd86)=>new EmbedBuilder().setColor(color).setTitle(title).setDescription(String(text).slice(0,4000)).setFooter(require('../utils/qgBrand').footer());
const isOff=()=>a.state().schoolCasino?.enabled===false;
const allowed=m=>require('../utils/qgCasinoAccess').memberAllowed(m);
const duels=new Map();

function duelPayload(id,d,{result=null,closed=null}={}){
 const text=result?`🪙 Pile ou face… <@${result.winner}> remporte **${money(result.stake*2)}** contre <@${result.loser}> !`:closed||`<@${d.targetId}>, <@${d.challengerId}> te défie en duel à pile ou face pour **${money(d.stake)}** chacun.\nLe gagnant prend tout. Tu as 2 minutes pour répondre.`;
 const done=!!(result||closed);
 return{content:done?null:`<@${d.targetId}>`,embeds:[embed('🎲 Duel au casino',text,result?0x2ecc71:closed?0x95a5a6:0xd4bd86)],components:[new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('qgduel:accept:'+id).setLabel('Accepter').setStyle(ButtonStyle.Success).setDisabled(done),
  new ButtonBuilder().setCustomId('qgduel:decline:'+id).setLabel('Refuser').setStyle(ButtonStyle.Danger).setDisabled(done))],allowedMentions:{parse:[],users:done?[]:[d.targetId]}};
}
function weeklyPayload(key){
 const rows=store().weekly(key).slice(0,10);
 const medals=['🥇','🥈','🥉'];
 return embed('🏆 Classement de la semaine · casino',rows.map(([id,w],n)=>`${medals[n]||`**${n+1}.**`} <@${id}> — ${w.net>=0?'+':''}${money(w.net)} (${w.played} partie${w.played>1?'s':''})`).join('\n')||'Personne n’a encore joué cette semaine.'+'\n\n-# Gain net de la semaine (lundi → dimanche). Le premier, s’il est gagnant, devient « Roi du casino » lundi.');
}

async function command(m){
 if(m.guildId!==config.guildId||m.author?.bot)return false;
 const text=String(m.content||'').trim();
 if(/^=jackpot\s*$/i.test(text)){await m.reply({embeds:[embed('💰 Jackpot du casino',`Cagnotte actuelle : **${money(store().jackpot())}**\nTrois 7 aux machines à sous la remportent. Chaque mise perdue l’augmente.`)],allowedMentions:{parse:[]}});return true;}
 if(/^=casino\s+semaine\s*$/i.test(text)){await m.reply({embeds:[weeklyPayload()],allowedMentions:{parse:[]}});return true;}
 const match=/^=duel(?:\s+<@!?(\d+)>\s+(\d+))?\s*$/i.exec(text);
 if(!match)return false;
 const say=content=>m.reply({content,allowedMentions:{parse:[]}});
 if(!match[1])return say('Utilisation : `=duel @membre mise` (de 10 à 10 000 jetons).'),true;
 if(isOff())return say('🔒 Le casino est fermé : aucun duel pour le moment.'),true;
 const [challenger,target]=await Promise.all([m.guild.members.fetch(m.author.id),m.guild.members.fetch(match[1]).catch(()=>null)]);
 if(!target||target.user.bot||target.id===challenger.id)return say('Choisis un autre membre.'),true;
 if(!allowed(challenger)||!allowed(target))return say('Les deux joueurs doivent avoir accès au casino.'),true;
 const stake=Number(match[2]);if(stake<10||stake>10000)return say('Mise de 10 à 10 000 jetons.'),true;
 const id=randomUUID().slice(0,8),d={challengerId:challenger.id,targetId:target.id,stake,expires:Date.now()+DUEL_TTL};
 duels.set(id,d);
 const msg=await m.reply(duelPayload(id,d));
 setTimeout(()=>{if(duels.get(id)===d){duels.delete(id);msg.edit(duelPayload(id,d,{closed:`⌛ <@${d.targetId}> n’a pas répondu au duel de <@${d.challengerId}>.`})).catch(()=>{});}},DUEL_TTL).unref?.();
 return true;
}
async function handle(i){
 if(!i.customId?.startsWith('qgduel:'))return false;
 const [,op,id]=i.customId.split(':'),d=duels.get(id);
 if(!d||d.expires<Date.now()){await i.reply({content:'Ce duel a expiré.',flags:MessageFlags.Ephemeral});return true;}
 if(i.user.id!==d.targetId){await i.reply({content:'Seul le membre défié peut répondre.',flags:MessageFlags.Ephemeral});return true;}
 duels.delete(id);
 if(op==='decline'){await i.update(duelPayload(id,d,{closed:`<@${d.targetId}> a refusé le duel de <@${d.challengerId}>.`}));return true;}
 try{
  if(isOff())throw Error('Le casino est fermé.');
  const result=store().duel(d.challengerId,d.targetId,d.stake,'duel:'+id);
  await i.update(duelPayload(id,d,{result}));
 }catch(e){await i.update(duelPayload(id,d,{closed:`❌ Duel annulé : ${e.message}`}));}
 return true;
}

// Rôle « Roi du casino » : réglé à la main ensuite, jamais modifié par le bot ; retrouvé par son nom.
async function kingRole(guild){
 const saved=a.state().schoolRoles?.casinoKing;
 let r=saved&&(guild.roles.cache.get(saved)||await guild.roles.fetch(saved).catch(()=>null));
 if(!r)r=guild.roles.cache.find(x=>!x.managed&&/roi du casino/i.test(x.name))||null;
 if(!r)r=await guild.roles.create({name:KING_ROLE,color:0xd4bd86,permissions:[],reason:'Roi du casino de la semaine'});
 a.save(s=>{s.schoolRoles||={};s.schoolRoles.casinoKing=r.id;});
 return r;
}
async function channel(guild,key){const id=a.state().schoolChannels?.[key];const ch=id&&await guild.channels.fetch(id).catch(()=>null);return ch?.isTextBased?.()?ch:null;}
async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return;
 // Jackpots gagnés : annonce dans le salon du casino.
 for(const w of store().takeJackpotWins()){
  const ch=await channel(guild,'casinoHome');
  await ch?.send({embeds:[embed('💰 JACKPOT !',`<@${w.id}> aligne trois 7 et remporte le jackpot de **${money(w.amount)}** !`,0xf1c40f)],allowedMentions:{parse:[]}}).catch(()=>{});
 }
 // Lundi à partir de 10 h : roi du casino de la semaine passée.
 const p=require('./qgBackup')._test.parisParts(now),weekday=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',weekday:'long'}).format(now);
 const thisWeek=store().weekKey(now);
 if(weekday!=='Monday'||Number(p.hour)<10||a.state().schoolCasinoKing?.week===thisWeek)return;
 a.save(s=>{s.schoolCasinoKing={...(s.schoolCasinoKing||{}),week:thisWeek};});
 const last=store().weekKey(now-7*86400000),[best]=store().weekly(last);
 if(!best||best[1].net<=0)return;
 const [winner,w]=best;
 try{
  const role=await kingRole(guild);
  for(const m of role.members?.values?.()||[])if(m.id!==winner)await m.roles.remove(role,'Nouveau roi du casino').catch(()=>{});
  const member=await guild.members.fetch(winner).catch(()=>null);await member?.roles.add(role,'Roi du casino de la semaine').catch(()=>{});
 }catch(e){console.error('Roi du casino (rôle) :',e.code||e.message);}
 const ch=await channel(guild,'casinoBoard')||await channel(guild,'casinoHome');
 await ch?.send({content:`<@${winner}>`,embeds:[embed('👑 Roi du casino de la semaine',`<@${winner}> termine la semaine avec **+${money(w.net)}** en ${w.played} partie${w.played>1?'s':''} et devient **Roi du casino** jusqu’à lundi prochain !`,0xf1c40f)],allowedMentions:{parse:[],users:[winner]}}).catch(()=>{});
 a.save(s=>{s.schoolCasinoKing={week:thisWeek,memberId:winner,net:w.net,at:now};});
}
module.exports={command,handle,tick,_test:{duelPayload,weeklyPayload,duels}};
