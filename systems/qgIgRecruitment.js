// Suivi du Recrutement IG (en jeu).
// - =ig <pseudo Roblox> [note] : un exécutant (ou responsable) Recrutement IG note un joueur abordé en jeu. Le pseudo est
//   vérifié sur Roblox ; un joueur déjà noté depuis moins de 30 jours ne peut pas l'être une seconde fois.
// - Le bot suit ensuite ce joueur : arrivée sur le Discord (compte Roblox de sa vérification), candidature, acceptation
//   dans la famille. L'exécutant reçoit un MP à l'arrivée et à l'acceptation de sa recrue.
// - =ig liste : tes joueurs notés et où ils en sont. =ig stats [jours] : résultats par exécutant (responsable, Direction).
// - Chaque lundi à partir de 9 h (Paris) : bilan de la semaine dans le journal de la direction.
const {EmbedBuilder}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const DAY=86400000,DUPLICATE=30*DAY;
const recruits=()=>a.state().schoolIgRecruits||{};
const embed=(title,text,color=0xd4bd86)=>new EmbedBuilder().setColor(color).setTitle(title).setDescription(String(text).slice(0,4000)).setFooter(require('../utils/qgBrand').footer());
const member=m=>a.isDirection(m)||a.has(m,['igRecruitmentManagement','igRecruitmentLead']);
const lead=m=>a.isDirection(m)||a.has(m,['igRecruitmentLead']);

// Pseudo Roblox → compte (API publique, sans cookie).
async function resolve(name,http=fetch){
 const r=await http('https://users.roblox.com/v1/usernames/users',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({usernames:[name],excludeBannedUsers:false}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('Roblox ne répond pas ('+r.status+'), réessaie dans un instant.');
 const u=(await r.json()).data?.[0];
 return u?{id:String(u.id),name:u.name}:null;
}
// Compte Discord lié à un compte Roblox (vérification actuelle ou passée).
function discordOf(robloxId,s=a.state()){
 for(const [id,v] of Object.entries(s.schoolEntryVerification||{}))if(String(v?.robloxId)===robloxId)return id;
 for(const v of Object.values(s.schoolVerificationHistory||{}))if(String(v?.robloxId)===robloxId)return v.userId;
 return null;
}
const stage=r=>r.acceptedAt?'✅ accepté dans la famille':r.appliedAt?'📝 a candidaté':r.discordId?'👋 sur le Discord':'⏳ pas encore sur le Discord';

async function note(m,name,extra){
 const author=m.member||await m.guild.members.fetch(m.author.id);
 if(!member(author))return m.reply({content:'Commande réservée au pôle Recrutement IG et à la Direction.',allowedMentions:{parse:[]}});
 if(!/^[A-Za-z0-9_]{3,20}$/.test(name))return m.reply({content:'Utilisation : `=ig PseudoRoblox [note]` (3 à 20 lettres, chiffres ou _).',allowedMentions:{parse:[]}});
 const user=await resolve(name).catch(e=>({error:e.message}));
 if(user?.error)return m.reply({content:user.error,allowedMentions:{parse:[]}});
 if(!user)return m.reply({content:`Aucun compte Roblox nommé **${name}**.`,allowedMentions:{parse:[]}});
 const prior=recruits()[user.id];
 if(prior&&Date.now()-prior.at<DUPLICATE)return m.reply({content:`**${user.name}** a déjà été noté par <@${prior.by}> <t:${Math.floor(prior.at/1000)}:R>.`,allowedMentions:{parse:[]}});
 a.save(s=>{s.schoolIgRecruits||={};s.schoolIgRecruits[user.id]={robloxId:user.id,robloxName:user.name,by:m.author.id,at:Date.now(),note:String(extra||'').slice(0,200)};});
 await sync(m.guild).catch(()=>{});
 const r=recruits()[user.id];
 return m.reply({embeds:[embed('🎮 Joueur noté',`**${user.name}** ([profil](https://www.roblox.com/users/${user.id}/profile)) noté par <@${m.author.id}>.\nÉtat : ${stage(r)}\n-# Tu recevras un MP quand il arrivera sur le Discord, puis s’il est accepté.`)],allowedMentions:{parse:[]}});
}

// Suivi : arrivée sur le Discord, candidature, acceptation. MP à l'exécutant aux étapes importantes.
async function sync(guild,{now=Date.now()}={}){
 const s=a.state();let changed=0;
 for(const r of Object.values(s.schoolIgRecruits||{})){
  if(r.acceptedAt)continue;
  const patch={},discordId=r.discordId||discordOf(r.robloxId,s);
  if(discordId&&!r.discordId){patch.discordId=discordId;patch.joinedAt=now;}
  const id=discordId||r.discordId;
  if(id){
   const app=s.schoolFamilyRecruitment?.[id],membership=s.schoolFamilyMembership?.[id];
   if(!r.appliedAt&&app?.submittedAt&&app.submittedAt>=r.at-DAY)patch.appliedAt=app.submittedAt;
   const accepted=membership?.joinedAt&&membership.joinedAt>=r.at-DAY?membership.joinedAt:app?.status==='accept'&&(app.interviewFinishedAt||app.updatedAt);
   if(accepted)patch.acceptedAt=accepted;
  }
  if(!Object.keys(patch).length)continue;
  a.save(x=>{Object.assign(x.schoolIgRecruits[r.robloxId],patch);});changed++;
  const text=patch.acceptedAt?`🎉 Ta recrue **${r.robloxName}** (<@${id}>) est **acceptée dans la famille** !`:patch.discordId?`👋 Ta recrue **${r.robloxName}** est arrivée sur le Discord : <@${id}>.`:null;
  if(text){const u=await guild.client.users.fetch(r.by).catch(()=>null);await u?.send({embeds:[embed('🎮 Recrutement IG',text)]}).catch(()=>{});}
 }
 return changed;
}

function stats(days=7,to=Date.now()){
 const list=Object.values(recruits()).filter(r=>r.at>=to-days*DAY&&r.at<to),by={};
 for(const r of list){const x=by[r.by]||={noted:0,joined:0,applied:0,accepted:0};x.noted++;if(r.discordId)x.joined++;if(r.appliedAt)x.applied++;if(r.acceptedAt)x.accepted++;}
 const rows=Object.entries(by).sort(([,p],[,q])=>q.accepted-p.accepted||q.noted-p.noted).map(([id,x])=>`<@${id}> — ${x.noted} abordé${x.noted>1?'s':''} · ${x.joined} sur le Discord · ${x.applied} candidature${x.applied>1?'s':''} · **${x.accepted} accepté${x.accepted>1?'s':''}**`);
 const total=k=>list.filter(r=>r[k]).length;
 return embed(`🎮 Recrutement IG · ${days} derniers jours`,[`**${list.length}** joueur${list.length>1?'s':''} abordé${list.length>1?'s':''} · **${total('discordId')}** sur le Discord · **${total('appliedAt')}** candidature${total('appliedAt')>1?'s':''} · **${total('acceptedAt')}** accepté${total('acceptedAt')>1?'s':''}`,'',rows.join('\n')||'Aucun joueur noté sur la période.'].join('\n'));
}
function mine(id){
 const list=Object.values(recruits()).filter(r=>r.by===id).sort((x,y)=>y.at-x.at).slice(0,25);
 return embed('🎮 Tes joueurs notés',list.map(r=>`**${r.robloxName}** <t:${Math.floor(r.at/1000)}:d> — ${stage(r)}${r.discordId?` · <@${r.discordId}>`:''}`).join('\n')||'Aucun joueur noté pour le moment. Utilise `=ig PseudoRoblox`.');
}

async function command(m){
 const match=/^=ig(?:\s+(.+))?$/is.exec(String(m.content||'').trim());
 if(m.guildId!==config.guildId||!match||m.author?.bot)return false;
 const args=(match[1]||'').trim(),[first,...rest]=args.split(/\s+/);
 const author=m.member||await m.guild.members.fetch(m.author.id);
 if(!args){await m.reply({content:'`=ig PseudoRoblox [note]` : noter un joueur abordé en jeu · `=ig liste` : tes joueurs · `=ig stats [jours]` : résultats (responsable).',allowedMentions:{parse:[]}});return true;}
 if(/^liste$/i.test(first)){if(!member(author))await m.reply({content:'Commande réservée au pôle Recrutement IG et à la Direction.',allowedMentions:{parse:[]}});else await m.reply({embeds:[mine(m.author.id)],allowedMentions:{parse:[]}});return true;}
 if(/^stats$/i.test(first)){if(!lead(author))await m.reply({content:'Statistiques réservées au responsable Recrutement IG et à la Direction.',allowedMentions:{parse:[]}});else await m.reply({embeds:[stats(Math.min(365,Math.max(1,Number(rest[0])||7)))],allowedMentions:{parse:[]}});return true;}
 await note(m,first,rest.join(' '));
 return true;
}

// Chaque minute : suivi des joueurs ; chaque lundi à partir de 9 h : bilan dans le journal de la direction.
async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return;
 await sync(guild,{now});
 const p=require('./qgBackup')._test.parisParts(now),weekday=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',weekday:'long'}).format(now),key=`${p.year}-${p.month}-${p.day}`;
 if(weekday!=='Monday'||Number(p.hour)<9||a.state().schoolIgReport===key||!Object.keys(recruits()).length)return;
 a.save(s=>{s.schoolIgReport=key;});
 const ch=await guild.channels.fetch(require('./qgDirectionJournal').CHANNEL).catch(()=>null);
 await ch?.send({embeds:[stats(7,now)],allowedMentions:{parse:[]}}).catch(()=>{});
}
module.exports={command,tick,sync,stats,_test:{resolve,discordOf,stage,note,mine}};
