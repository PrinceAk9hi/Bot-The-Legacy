// Avis sur les tickets : à la fermeture d'un ticket, son auteur reçoit un MP pour noter la prise en charge de 1 à 5 étoiles.
// Chaque lundi à partir de 9 h (Paris) : moyenne de la semaine par membre de l'équipe dans le journal de la direction.
// =avis [jours] (Direction et responsables) : les mêmes moyennes à la demande.
const {EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const DAY=86400000,stars=n=>'⭐'.repeat(n)+'☆'.repeat(5-n);
const embed=(title,text)=>new EmbedBuilder().setColor(0xd4bd86).setTitle(title).setDescription(String(text).slice(0,4000)).setFooter(require('../utils/qgBrand').footer());

function dmPayload(id,rec){
 const who=rec.staffId?`la prise en charge par <@${rec.staffId}>`:'la prise en charge de ton ticket';
 const text=rec.rating?`Merci pour ton avis : **${stars(rec.rating)}**`:`Ton ticket **${rec.label||'QG'}** est fermé.\nComment s’est passée ${who} ?`;
 return{embeds:[embed('🎫 Ton avis sur le ticket',text)],components:rec.rating?[]:[new ActionRowBuilder().addComponents(...[1,2,3,4,5].map(n=>new ButtonBuilder().setCustomId(`qgtr:${id}:${n}`).setLabel(String(n)).setEmoji('⭐').setStyle(n>=4?ButtonStyle.Success:n<=2?ButtonStyle.Danger:ButtonStyle.Secondary)))]};
}
// Appelé à la fermeture d'un ticket (systems/qgServer).
async function request(client,channelId,ticket,{now=Date.now()}={}){
 if(!ticket?.ownerId)return false;
 const rec={ownerId:ticket.ownerId,staffId:ticket.claimedBy||null,type:ticket.type||'questions',label:ticket.label||null,closedAt:now,rating:null};
 a.save(s=>{s.schoolTicketRatings||={};s.schoolTicketRatings[channelId]=rec;for(const [k,v] of Object.entries(s.schoolTicketRatings))if(now-v.closedAt>120*DAY)delete s.schoolTicketRatings[k];});
 const user=await client.users.fetch(ticket.ownerId).catch(()=>null);
 return!!(await user?.send(dmPayload(channelId,rec)).catch(()=>null));
}
async function handle(i){
 if(!i.customId?.startsWith('qgtr:'))return false;
 const [,id,n]=i.customId.split(':'),rec=a.state().schoolTicketRatings?.[id],note=Number(n);
 if(!rec||rec.ownerId!==i.user.id||!(note>=1&&note<=5)){await i.reply({content:'Cet avis n’est plus disponible.'});return true;}
 if(!rec.rating)a.save(s=>{Object.assign(s.schoolTicketRatings[id],{rating:note,ratedAt:Date.now()});});
 await i.update(dmPayload(id,a.state().schoolTicketRatings[id]));
 return true;
}
function report(days=7,to=Date.now()){
 const list=Object.values(a.state().schoolTicketRatings||{}).filter(r=>r.rating&&r.closedAt>=to-days*DAY&&r.closedAt<to),by={};
 for(const r of list){const k=r.staffId||'none';(by[k]||=[]).push(r.rating);}
 const avg=l=>l.reduce((x,y)=>x+y,0)/l.length;
 const rows=Object.entries(by).sort(([,p],[,q])=>avg(q)-avg(p)||q.length-p.length).map(([id,l])=>`${id==='none'?'*Sans prise en charge*':`<@${id}>`} — **${avg(l).toFixed(1)}/5** ${stars(Math.round(avg(l)))} (${l.length} avis)`);
 const total=Object.values(a.state().schoolTicketRatings||{}).filter(r=>r.closedAt>=to-days*DAY&&r.closedAt<to).length;
 return embed(`🎫 Avis sur les tickets · ${days} derniers jours`,`${list.length?`Moyenne générale : **${avg(list.map(r=>r.rating)).toFixed(1)}/5** · ${list.length} avis sur ${total} ticket${total>1?'s':''} fermé${total>1?'s':''}\n\n${rows.join('\n')}`:`Aucun avis sur la période (${total} ticket${total>1?'s':''} fermé${total>1?'s':''}).`}`);
}
async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return false;
 const p=require('./qgBackup')._test.parisParts(now),weekday=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Paris',weekday:'long'}).format(now),key=`${p.year}-${p.month}-${p.day}`;
 if(weekday!=='Monday'||Number(p.hour)<9||a.state().schoolTicketRatingReport===key)return false;
 a.save(s=>{s.schoolTicketRatingReport=key;});
 if(!Object.values(a.state().schoolTicketRatings||{}).some(r=>r.closedAt>=now-7*DAY))return false;
 const ch=await guild.channels.fetch(require('./qgDirectionJournal').CHANNEL).catch(()=>null);
 await ch?.send({embeds:[report(7,now)],allowedMentions:{parse:[]}}).catch(()=>{});
 return true;
}
async function command(m){
 const match=/^=avis(?:\s+(\d{1,3}))?\s*$/i.exec(String(m.content||'').trim());
 if(m.guildId!==config.guildId||!match)return false;
 const author=m.member||await m.guild.members.fetch(m.author.id);
 if(!a.isDirection(author)&&!a.has(author,[...Object.values(a.teams),'casinoLead'])){await m.reply({content:'Commande réservée à la Direction et aux responsables.',allowedMentions:{parse:[]}});return true;}
 await m.reply({embeds:[report(Math.max(1,Number(match[1])||7))],allowedMentions:{parse:[]}});
 return true;
}
module.exports={request,handle,report,tick,command,_test:{dmPayload}};
