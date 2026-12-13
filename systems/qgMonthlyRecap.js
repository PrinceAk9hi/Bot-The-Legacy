// Bilan du mois : le 1er de chaque mois à partir de 10 h (Paris), résumé du mois écoulé dans le salon des annonces
// membres (1561157222032212059) : nouvelles recrues, rankups, membres les plus actifs, animations, Recrutement IG,
// casino. Une seule fois par mois.
const {EmbedBuilder}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const CHANNEL='1561157222032212059';
const MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];

// Bornes du mois précédent (heure de Paris approchée à minuit UTC du 1er) : [début, fin[, libellé, préfixe AAAA-MM.
function previousMonth(now=Date.now()){
 const p=require('./qgBackup')._test.parisParts(now),y=Number(p.year),m=Number(p.month);
 const py=m===1?y-1:y,pm=m===1?12:m-1;
 return{from:Date.UTC(py,pm-1,1),to:Date.UTC(y,m-1,1),label:`${MONTHS[pm-1]} ${py}`,prefix:`${py}-${String(pm).padStart(2,'0')}`};
}
function stats(range,s=a.state()){
 const inRange=t=>t>=range.from&&t<range.to;
 const recruits=Object.entries(s.schoolFamilyMembership||{}).filter(([,v])=>inRange(v.joinedAt||0)).map(([id])=>id);
 const rankups=(s.schoolAdminHistory||[]).filter(e=>['rankup','meeting.rankup'].includes(e.action)&&e.result==='success'&&inRange(e.at)).length;
 // Activité du mois : 1 point par minute de vocal, 2 par message.
 const active=Object.entries(s.schoolDailyActivity||{}).map(([id,days])=>{let score=0;for(const [k,r] of Object.entries(days))if(k.startsWith(range.prefix))score+=Math.floor((r.voiceMs||0)/60000)+(r.messages||0)*2;return[id,score];}).filter(([,x])=>x>0).sort((p,q)=>q[1]-p[1]).slice(0,3);
 const events=Object.values(s.schoolAnimations?.events||{}).filter(e=>inRange(e.startAt)&&!['Annulée','Supprimée'].includes(e.status));
 const ig=Object.values(s.schoolIgRecruits||{}).filter(r=>inRange(r.at));
 return{recruits,rankups,active,events:events.length,participants:events.reduce((n,e)=>n+(e.participants?.length||0),0),igNoted:ig.length,igAccepted:ig.filter(r=>r.acceptedAt).length};
}
function payload(range,x,casino={}){
 const medals=['🥇','🥈','🥉'];
 const lines=[
  `🆕 **${x.recruits.length}** nouvelle${x.recruits.length>1?'s':''} recrue${x.recruits.length>1?'s':''}${x.recruits.length?` : ${x.recruits.slice(0,15).map(id=>`<@${id}>`).join(', ')}${x.recruits.length>15?'…':''}`:''}`,
  `📈 **${x.rankups}** rankup${x.rankups>1?'s':''}`,
  `🎉 **${x.events}** animation${x.events>1?'s':''}${x.participants?` · ${x.participants} inscription${x.participants>1?'s':''}`:''}`,
  `🎮 Recrutement IG : **${x.igNoted}** joueur${x.igNoted>1?'s':''} abordé${x.igNoted>1?'s':''} · **${x.igAccepted}** accepté${x.igAccepted>1?'s':''}`,
  casino.jackpots?`💰 Casino : **${casino.jackpots}** jackpot${casino.jackpots>1?'s':''} remporté${casino.jackpots>1?'s':''}`:null,
  x.active.length?`\n**Les plus actifs du mois**\n${x.active.map(([id,sc],n)=>`${medals[n]} <@${id}> — ${sc} pts`).join('\n')}`:null,
 ].filter(Boolean);
 return{embeds:[new EmbedBuilder().setColor(0xd4bd86).setTitle(`📊 Bilan de ${range.label}`).setDescription(lines.join('\n')+'\n\n-# Merci à toute la famille pour ce mois !').setFooter(require('../utils/qgBrand').footer()).setTimestamp()],allowedMentions:{parse:[]}};
}
async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return false;
 const p=require('./qgBackup')._test.parisParts(now),key=`${p.year}-${p.month}`;
 if(p.day!=='01'||Number(p.hour)<10||a.state().schoolMonthlyRecap===key)return false;
 a.save(s=>{s.schoolMonthlyRecap=key;});
 const range=previousMonth(now);
 const jackpots=(require('../utils/recruitmentData').read('qgCasino').jackpotWins||[]).filter(w=>w.at>=range.from&&w.at<range.to).length;
 const ch=await guild.channels.fetch(CHANNEL).catch(()=>null);
 await ch?.send(payload(range,stats(range),{jackpots})).catch(()=>{});
 return true;
}
module.exports={tick,_test:{previousMonth,stats,payload}};
