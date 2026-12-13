// Présence aux réunions : dès qu'une réunion est programmée, chaque membre de la famille reçoit un MP avec
// « Je serai là », « Absent » ou « Peut-être » (réponse modifiable jusqu'au début). Les réponses apparaissent sur la fiche
// de la réunion dans le journal de la direction (comptes, absents, peut-être, sans réponse).
// Envoi progressif : 10 MP par minute, chaque membre une seule fois par réunion.
const {EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const ANSWERS={yes:['✅','Je serai là',ButtonStyle.Success],no:['❌','Absent',ButtonStyle.Danger],maybe:['❔','Peut-être',ButtonStyle.Secondary]};
const PER_TICK=10;
const meetings=()=>require('./qgMeetings');

function dmPayload(r,answer=null){
 const ts=Math.floor(r.start/1000),closed=Date.now()>=r.start;
 const e=new EmbedBuilder().setColor(0xd4bd86).setTitle('📅 Réunion du QG').setFooter(require('../utils/qgBrand').footer())
  .setDescription(`**${r.name}**\n<t:${ts}:F> (<t:${ts}:R>) · ${r.duration} minutes\n\n${closed?'La réunion a commencé : les réponses sont closes.':'Seras-tu présent ?'}${answer?`\n\nTa réponse : **${ANSWERS[answer][0]} ${ANSWERS[answer][1]}**${closed?'':' (tu peux la changer jusqu’au début)'}`:''}`);
 return{embeds:[e],components:[new ActionRowBuilder().addComponents(...Object.entries(ANSWERS).map(([k,[emoji,label,style]])=>new ButtonBuilder().setCustomId(`qgmr:${r.id}:${k}`).setLabel(label).setEmoji(emoji).setStyle(answer===k?ButtonStyle.Primary:style).setDisabled(closed)))]};
}
// Réunions à venir (programmées, pas annulées) : MP aux membres de la famille qui ne l'ont pas encore reçu.
async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return 0;
 const open=Object.values(a.state().schoolMeetings||{}).filter(r=>r.eventId&&!['setup','creating','cancelled'].includes(r.status)&&r.start>now+15*60000);
 if(!open.length)return 0;
 const members=await require('../utils/qgMembers')(guild),family=m=>{try{return require('./qgWeeklyReport').family(m);}catch{return false;}};
 let sent=0;
 for(const r of open){
  const todo=[...members.values()].filter(m=>!m.user?.bot&&family(m)&&!r.rsvpSent?.[m.id]).slice(0,PER_TICK-sent);
  for(const m of todo){
   const ok=await m.send(dmPayload(r)).then(()=>true,()=>false);
   meetings().save(r.id,p=>{p.rsvpSent||={};p.rsvpSent[m.id]=ok?'sent':'failed';});
   sent++;
  }
  if(sent>=PER_TICK)break;
 }
 return sent;
}
async function handle(i){
 if(!i.customId?.startsWith('qgmr:'))return false;
 const [,id,answer]=i.customId.split(':'),r=meetings().get(id);
 if(!r||r.status==='cancelled'||!ANSWERS[answer]){await i.reply({content:'Cette réunion n’existe plus ou a été annulée.'});return true;}
 if(Date.now()>=r.start){await i.update(dmPayload(r,r.rsvp?.[i.user.id]?.answer));return true;}
 meetings().save(id,p=>{p.rsvp||={};p.rsvp[i.user.id]={answer,at:Date.now()};});
 await i.update(dmPayload(meetings().get(id),answer));
 // Fiche de la réunion dans le journal de la direction tenue à jour.
 const guild=i.client.guilds.cache.get(config.guildId);
 if(guild)await require('./qgDirectionJournal').meetingSync(guild,meetings().get(id)).catch(()=>{});
 return true;
}
// Résumé pour la fiche du journal : comptes, puis absents et peut-être nommés, et nombre sans réponse.
function summary(r){
 const by=k=>Object.entries(r.rsvp||{}).filter(([,v])=>v.answer===k).map(([id])=>id);
 const asked=Object.keys(r.rsvpSent||{}).length;if(!asked)return null;
 const yes=by('yes'),no=by('no'),maybe=by('maybe'),none=asked-yes.length-no.length-maybe.length;
 const names=l=>l.map(x=>`<@${x}>`).join(', ');
 return[`📋 Présence : ✅ ${yes.length} · ❔ ${maybe.length} · ❌ ${no.length} · sans réponse ${Math.max(0,none)}`,no.length&&`❌ Absents : ${names(no)}`,maybe.length&&`❔ Peut-être : ${names(maybe)}`].filter(Boolean).join('\n');
}
module.exports={tick,handle,summary,dmPayload,ANSWERS};
