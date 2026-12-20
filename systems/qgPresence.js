// =enjeu : membres de la famille connectés à Roblox en ce moment (compte Roblox de leur vérification), SchoolRP en tête.
// Présences lues sur l'API Roblox (avec le cookie du bot s'il est configuré, pour voir le jeu en cours).
// Toutes les 30 secondes : panel en direct des membres de la famille connectés à SchoolRP (salon 1581474135530279032), et
// le temps passé sur SchoolRP compte comme activité (suivi d'inactivité).
const {EmbedBuilder}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const SCHOOL=/school/i;
// Lien de partage du jeu SchoolRP donné par la Direction : le bot le convertit une fois (avec son compte Roblox) en
// identifiants du jeu, gardés dans l'état, pour une détection exacte. Le nom du jeu reste la solution de secours.
const SHARE_CODE='8f4fd72ee5c7be428f075dec47689467';
function game(s=a.state()){return s.schoolRpGame||{};}
async function resolveGame(http=fetch){
 if(game().code===SHARE_CODE&&(game().placeId||game().universeId))return game();
 const cookie=cookieValue();if(!cookie)return game();
 const body=JSON.stringify({linkId:SHARE_CODE,linkType:'ExperienceDetails'});let csrf='';
 for(let attempt=0;attempt<2;attempt++){
  const r=await http('https://apis.roblox.com/sharelinks/v1/resolve-link',{method:'POST',headers:{'content-type':'application/json',cookie:'.ROBLOSECURITY='+cookie,...(csrf?{'x-csrf-token':csrf}:{})},body,signal:AbortSignal.timeout(10000)});
  if(r.status===403&&r.headers?.get?.('x-csrf-token')&&!csrf){csrf=r.headers.get('x-csrf-token');continue;}
  if(!r.ok)return game();
  const d=(await r.json()).experienceDetailsInviteData||{};
  if(d.placeId||d.universeId)a.save(s=>{s.schoolRpGame={code:SHARE_CODE,placeId:String(d.placeId||''),universeId:String(d.universeId||'')};});
  return game();
 }
 return game();
}
function isSchool(p,g=game()){
 if(p.userPresenceType!==2)return false;
 if(g.placeId&&(String(p.rootPlaceId)===g.placeId||String(p.placeId)===g.placeId))return true;
 if(g.universeId&&String(p.universeId)===g.universeId)return true;
 return (Number(config.schoolRpPlaceId)&&Number(p.rootPlaceId)===Number(config.schoolRpPlaceId))||SCHOOL.test(p.lastLocation||'');
}

const cookieValue=()=>require('../utils/robloxCookie').cookie();
const REFUSED='Le cookie Roblox du bot est refusé (expiré ou mal collé) : il ne voit plus dans quel jeu sont les membres. Remets un cookie valide dans la variable `ROBLOX_COOKIE` de Railway.';
function robloxOf(id,s=a.state()){const v=s.schoolEntryVerification?.[id]?.robloxId;return /^\d+$/.test(String(v||''))?String(v):null;}
// Présences Roblox par lots de 50 (Roblox refuse au-delà : erreur 400) ; jeton CSRF demandé par Roblox quand le cookie est utilisé.
async function presences(ids,http=fetch,cookie=cookieValue()){
 const out=[];let csrf='';
 ids=[...new Set(ids)];
 for(let n=0;n<ids.length;n+=50){
  const body=JSON.stringify({userIds:ids.slice(n,n+50).map(Number)});
  for(let attempt=0;attempt<2;attempt++){
   const headers={'content-type':'application/json',...(cookie?{cookie:'.ROBLOSECURITY='+cookie}:{}),...(csrf?{'x-csrf-token':csrf}:{})};
   const r=await http('https://presence.roblox.com/v1/presence/users',{method:'POST',headers,body,signal:AbortSignal.timeout(10000)});
   if(r.status===403&&r.headers?.get?.('x-csrf-token')&&!csrf){csrf=r.headers.get('x-csrf-token');continue;}
   if(r.status===401&&cookie){presences.cookieRefused=true;return presences(ids,http,'');}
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
  if(isSchool(p))school.push(name);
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
  await resolveGame(http).catch(()=>{});
  presences.cookieRefused=false;
  const list=(await presences(links.map(([,r])=>r),http)).map(p=>({...p,discordId:byRoblox.get(String(p.userId))}));
  await m.reply({...(presences.cookieRefused?{content:'⚠️ '+REFUSED}:{}),embeds:[payload(group(list,members))],allowedMentions:{parse:[]}});
 }catch(e){await m.reply({content:e.message,allowedMentions:{parse:[]}});}
 return true;
}
const PANEL_CHANNEL='1581474135530279032',POLL=30000,ROLE='1581477473361723462';
const onSchool=p=>isSchool(p);
// Temps sur SchoolRP ajouté à l'activité du jour (gameMs), comme les messages et le vocal.
function credit(ids,ms,now=Date.now()){
 if(!ids.length||ms<=0)return;
 const day=require('./qgMemberMetrics').day(now);
 a.save(s=>{s.schoolDailyActivity||={};for(const id of ids){const d=s.schoolDailyActivity[id]||={};const r=d[day]||={voiceMs:0,messages:0};r.gameMs=(r.gameMs||0)+ms;}});
}
// Émoji :announcement: du serveur pour le titre du panel, sinon 🏫.
function gameEmoji(guild){const x=[...(guild?.emojis?.cache?.values?.()||[])].find(e=>e.name?.toLowerCase()==='announcement'&&e.available!==false);return x?`<${x.animated?'a':''}:${x.name}:${x.id}>`:'🏫';}
function panelPayload(players,now=Date.now(),emoji='🏫'){
 const lines=players.map(p=>`<@${p.discordId}>${p.robloxName?` · \`${p.robloxName}\``:''} · depuis <t:${Math.floor(p.since/1000)}:R>`);
 return{embeds:[new EmbedBuilder().setColor(players.length?0x2ecc71:0x95a5a6).setTitle(`${emoji} En jeu sur SchoolRP · ${players.length}`)
  .setDescription(`${lines.join('\n')||'Aucun membre en jeu'}\n\n-# <@&${ROLE}> : XP x2 tant que tu es en jeu · mis à jour <t:${Math.floor(now/1000)}:R>`.slice(0,4000)).setFooter(require('../utils/qgBrand').footer())],allowedMentions:{parse:[]}};
}
// Cookie refusé 3 fois de suite : une seule alerte dans le journal de la direction, puis un message quand il remarche.
let refusals=0;
async function cookieAlert(guild,refused){
 refusals=refused?refusals+1:0;
 const alerted=!!a.state().schoolRobloxCookieAlert;
 if(refused?alerted||refusals<3:!alerted||!cookieValue())return false;
 const ch=await guild.channels.fetch(require('./qgDirectionJournal').CHANNEL).catch(()=>null);if(!ch)return false;
 await ch.send({embeds:[new EmbedBuilder().setColor(refused?0xe74c3c:0x2ecc71).setTitle(refused?'🍪 Cookie Roblox refusé':'🍪 Cookie Roblox de nouveau valide').setDescription(refused?REFUSED+'\n\nEn attendant, le panel SchoolRP, le rôle XP x2, les grades Roblox et `=acp` ne marchent plus.':'Le panel SchoolRP, les grades Roblox et `=acp` peuvent de nouveau fonctionner.').setFooter(require('../utils/qgBrand').footer())],allowedMentions:{parse:[]}});
 a.save(s=>{if(refused)s.schoolRobloxCookieAlert=Date.now();else delete s.schoolRobloxCookieAlert;});
 return true;
}
let last=0;
async function tick(guild,{now=Date.now(),http=fetch}={}){
 if(guild.id!==config.guildId||now-last<POLL-3000)return null;
 const elapsed=last?Math.min(now-last,2*POLL):0;last=now;
 await resolveGame(http).catch(()=>{});
 const s=a.state(),members=await require('../utils/qgMembers')(guild);
 // Uniquement les membres de la famille (panel, rôle XP x2, activité).
 const family=x=>{try{return require('./qgWeeklyReport').family(x);}catch{return false;}};
 const links=[...members.values()].filter(x=>!x.user?.bot&&family(x)).map(x=>[x.id,robloxOf(x.id,s)]).filter(([,r])=>r);
 const byRoblox=new Map(links.map(([d,r])=>[r,d]));presences.cookieRefused=false;
 let note='',list=[];
 try{list=links.length?await presences(links.map(([,r])=>r),http):[];}catch(e){note=e.message;}
 if(!links.length)note='Aucun membre n’a de compte Roblox lié (vérification).';
 else if(presences.cookieRefused)note=REFUSED;
 const playing=list.filter(onSchool).map(p=>({discordId:byRoblox.get(String(p.userId)),robloxId:String(p.userId)})).filter(p=>p.discordId);
 // Heure d'arrivée sur SchoolRP gardée tant que le joueur y reste.
 const prev=s.schoolRpPresence?.since||{},since={};
 for(const p of playing)since[p.discordId]=prev[p.discordId]||now;
 a.save(x=>{x.schoolRpPresence={...(x.schoolRpPresence||{}),since,at:now};});
 credit(playing.map(p=>p.discordId),elapsed,now);
 const players=playing.map(p=>({...p,since:since[p.discordId],robloxName:s.schoolEntryVerification?.[p.discordId]?.robloxName||null})).sort((x,y)=>x.since-y.since);
 if(note)console.warn('SchoolRP :',note);
 if(links.length&&list.length)await cookieAlert(guild,presences.cookieRefused).catch(e=>console.error('Alerte cookie Roblox :',e.code||e.message));
 await roles(guild,members,new Set(players.map(p=>p.discordId))).catch(e=>console.error('Rôle en jeu SchoolRP :',e.code||e.message));
 await panel(guild,players,now).catch(e=>console.error('Panel SchoolRP :',e.code||e.message));
 return players;
}
// Rôle « en jeu » donné aux joueurs sur SchoolRP, retiré dès qu'ils quittent le jeu (XP x2, systems/qgLevels).
async function roles(guild,members,playing){
 for(const m of members.values()){
  const has=m.roles.cache.has(ROLE),should=playing.has(m.id);
  if(should&&!has)await m.roles.add(ROLE,'En jeu sur SchoolRP').catch(e=>console.error('Rôle en jeu :',e.code||e.message));
  if(!should&&has)await m.roles.remove(ROLE,'N’est plus sur SchoolRP').catch(e=>console.error('Rôle en jeu :',e.code||e.message));
 }
}
async function panel(guild,players,now){
 const ch=await guild.channels.fetch(PANEL_CHANNEL).catch(e=>{console.error('Panel SchoolRP : salon inaccessible',e.code||e.message);return null;});if(!ch?.isTextBased?.())return;
 const p=panelPayload(players,now,gameEmoji(guild)),rec=a.state().schoolRpPresence||{};
 let msg=rec.messageId?await ch.messages.fetch(rec.messageId).catch(()=>null):null;
 if(msg)await msg.edit(p);else msg=await ch.send(p);
 a.save(x=>{(x.schoolRpPresence||={}).messageId=msg.id;});
}
module.exports={command,tick,PANEL_CHANNEL,_test:{cookieAlert,gameEmoji,resolveGame,isSchool,presences,group,payload,panelPayload,credit,onSchool,reset:()=>{last=0;refusals=0;}}};
