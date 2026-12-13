// =enjeu : membres de la famille connectés à Roblox en ce moment (compte Roblox de leur vérification), SchoolRP en tête.
// Présences lues sur l'API Roblox (avec le cookie du bot s'il est configuré, pour voir le jeu en cours).
const {EmbedBuilder}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const SCHOOL=/school/i;

function robloxOf(id,s=a.state()){const v=s.schoolEntryVerification?.[id]?.robloxId;return /^\d+$/.test(String(v||''))?String(v):null;}
// Présences Roblox par lots de 100 ; jeton CSRF demandé par Roblox quand le cookie est utilisé.
async function presences(ids,http=fetch){
 const out=[],cookie=process.env.ROBLOX_COOKIE;let csrf='';
 for(let n=0;n<ids.length;n+=100){
  const body=JSON.stringify({userIds:ids.slice(n,n+100).map(Number)});
  for(let attempt=0;attempt<2;attempt++){
   const headers={'content-type':'application/json',...(cookie?{cookie:'.ROBLOSECURITY='+cookie}:{}),...(csrf?{'x-csrf-token':csrf}:{})};
   const r=await http('https://presence.roblox.com/v1/presence/users',{method:'POST',headers,body,signal:AbortSignal.timeout(10000)});
   if(r.status===403&&r.headers?.get?.('x-csrf-token')&&!csrf){csrf=r.headers.get('x-csrf-token');continue;}
   if(!r.ok)throw Error('Roblox ne répond pas ('+r.status+'), réessaie dans un instant.');
   out.push(...((await r.json()).userPresences||[]));break;
  }
 }
 return out;
}
// Classement : sur SchoolRP, dans un autre jeu, en ligne.
function group(list,members){
 const school=[],game=[],online=[];
 for(const p of list){
  const m=members.get(p.discordId),name=m?`<@${p.discordId}>`:p.discordId;
  const place=Number(config.schoolRpPlaceId);
  if(p.userPresenceType===2&&((place&&Number(p.rootPlaceId)===place)||SCHOOL.test(p.lastLocation||'')))school.push(name);
  else if(p.userPresenceType===2)game.push(`${name}${p.lastLocation?` · ${p.lastLocation}`:''}`);
  else if(p.userPresenceType===1)online.push(name);
 }
 return{school,game,online};
}
function payload(g){
 const block=(t,l)=>l.length?`**${t} (${l.length})**\n${l.join('\n')}`:null;
 const text=[block('🏫 Sur SchoolRP',g.school),block('🎮 Dans un autre jeu',g.game),block('🟢 En ligne sur Roblox',g.online)].filter(Boolean).join('\n\n')||'Personne de la famille n’est connecté à Roblox pour le moment.';
 return new EmbedBuilder().setColor(0x2ecc71).setTitle('🎮 Qui est en jeu ?').setDescription(text.slice(0,4000)).setFooter(require('../utils/qgBrand').footer(' · Comptes Roblox de la vérification')).setTimestamp();
}
async function command(m,{http=fetch}={}){
 if(m.guildId!==config.guildId||!/^=en\s?jeu\s*$/i.test(String(m.content||'').trim()))return false;
 const members=await require('../utils/qgMembers')(m.guild),family=x=>{try{return require('./qgWeeklyReport').family(x);}catch{return false;}};
 const links=[...members.values()].filter(x=>!x.user?.bot&&family(x)).map(x=>[x.id,robloxOf(x.id)]).filter(([,r])=>r);
 try{
  const byRoblox=new Map(links.map(([d,r])=>[r,d]));
  const list=(await presences(links.map(([,r])=>r),http)).map(p=>({...p,discordId:byRoblox.get(String(p.userId))}));
  await m.reply({embeds:[payload(group(list,members))],allowedMentions:{parse:[]}});
 }catch(e){await m.reply({content:e.message,allowedMentions:{parse:[]}});}
 return true;
}
module.exports={command,_test:{presences,group,payload}};
