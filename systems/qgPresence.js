// =enjeu : membres de la famille connectés à Roblox en ce moment (compte Roblox de leur vérification), SchoolRP en tête.
// Présences lues sur l'API Roblox (avec le cookie du bot s'il est configuré, pour voir le jeu en cours).
// Comptes vérifiés : membres de la communauté Roblox du QG + comptes liés (vérification) de la famille, sans passer par les amis.
// Un joueur dont la confidentialité Roblox cache le jeu est signalé « en jeu » par Roblox, mais sans dire lequel.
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
// Membres de la communauté Roblox [{id,name}], relus toutes les 10 minutes. En cas d'échec : dernière liste connue, nouvel essai une minute après.
let community={list:[],at:0};
async function communityMembers(http=fetch,now=Date.now()){
 const cookie=cookieValue();if(!cookie||now-community.at<10*60000)return community.list;
 try{
  const list=[];let cursor='';
  do{
   const r=await http(`https://groups.roblox.com/v1/groups/${config.robloxGroupId}/users?limit=100&sortOrder=Asc${cursor?'&cursor='+encodeURIComponent(cursor):''}`,{headers:{cookie:'.ROBLOSECURITY='+cookie},signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error('réponse '+r.status);
   const d=await r.json();for(const x of d.data||[])if(x.user?.userId)list.push({id:String(x.user.userId),name:x.user.username});
   cursor=d.nextPageCursor||'';
  }while(cursor&&list.length<5000);
  community={list,at:now};
 }catch(e){community={list:community.list,at:now-9*60000};console.error('Communauté Roblox illisible :',e.message);}
 return community.list;
}
// Comptes à vérifier : Map robloxId → {discordId|null, robloxName}. Un compte lié à un membre Discord hors famille est écarté ;
// un compte de la communauté sans lien Discord est gardé sous son pseudo Roblox.
async function targets(members,http=fetch,now=Date.now()){
 const s=a.state(),out=new Map(),outside=new Set();
 for(const m of members.values()){
  const r=!m.user?.bot&&robloxOf(m.id,s);if(!r)continue;
  if(isFamily(m))out.set(r,{discordId:m.id,robloxName:s.schoolEntryVerification[m.id].robloxName||null});else outside.add(r);
 }
 for(const c of await communityMembers(http,now)){const x=out.get(c.id);if(x)x.robloxName||=c.name;else if(!outside.has(c.id))out.set(c.id,{discordId:null,robloxName:c.name});}
 return out;
}
const isFamily=x=>{try{return require('./qgWeeklyReport').family(x);}catch{return false;}};
// En jeu, mais Roblox ne dit pas lequel (confidentialité du joueur).
const isHidden=p=>p.userPresenceType===2&&!p.placeId&&!p.rootPlaceId&&!p.universeId&&!String(p.lastLocation||'').trim();
// Activité Discord du membre (« Joue à … ») qui nomme SchoolRP ; les statuts personnalisés ne comptent pas.
const onDiscord=m=>(m.presence?.activities||[]).some(x=>x.type===0&&/school\s*-?rp/i.test([x.name,x.details,x.state].filter(Boolean).join(' ')));
// Présences Roblox par lots de 50 (Roblox refuse au-delà : erreur 400) ; jeton CSRF demandé par Roblox quand le cookie est utilisé.
// Sans compte connecté, Roblox refuse toujours (401).
async function presences(ids,http=fetch,cookie=cookieValue()){
 const out=[];let csrf='';
 ids=[...new Set(ids)];
 for(let n=0;n<ids.length;n+=50){
  const body=JSON.stringify({userIds:ids.slice(n,n+50).map(Number)});
  for(let attempt=0;attempt<2;attempt++){
   const headers={'content-type':'application/json',...(cookie?{cookie:'.ROBLOSECURITY='+cookie}:{}),...(csrf?{'x-csrf-token':csrf}:{})};
   const r=await http('https://presence.roblox.com/v1/presence/users',{method:'POST',headers,body,signal:AbortSignal.timeout(10000)});
   if(r.status===403&&r.headers?.get?.('x-csrf-token')&&!csrf){csrf=r.headers.get('x-csrf-token');continue;}
   if(r.status===401){presences.cookieRefused=true;throw Error(REFUSED);}
   if(!r.ok)throw Error('Roblox ne répond pas ('+r.status+'), réessaie dans un instant.');
   out.push(...((await r.json()).userPresences||[]));break;
  }
 }
 return out;
}
// Classement : sur SchoolRP, dans un autre jeu, jeu masqué, en ligne.
function group(list,members){
 const school=[],game=[],hidden=[],online=[];
 for(const p of list){
  const m=members.get(p.discordId),name=m?`<@${p.discordId}>`:p.robloxName?`\`${p.robloxName}\``:p.discordId;
  if(isSchool(p)||(m&&onDiscord(m)))school.push(name);
  else if(isHidden(p))hidden.push(name);
  else if(p.userPresenceType===2)game.push(`${name}${p.lastLocation?` · ${p.lastLocation}`:''}`);
  else if(p.userPresenceType===1)online.push(name);
 }
 return{school,game,hidden,online};
}
function payload(g){
 const block=(t,l)=>l.length?`**${t} (${l.length})**\n${l.join('\n')}`:null;
 const text=[block('🏫 Sur SchoolRP',g.school),block('🎮 Dans un autre jeu',g.game),block('🔒 En jeu, jeu masqué',g.hidden),block('🟢 En ligne sur Roblox',g.online)].filter(Boolean).join('\n\n')||'Personne de la famille n’est connecté à Roblox pour le moment.';
 return new EmbedBuilder().setColor(0x2ecc71).setTitle('🎮 Qui est en jeu ?').setDescription(text.slice(0,4000)).setFooter(require('../utils/qgBrand').footer(' · Communauté Roblox et comptes vérifiés')).setTimestamp();
}
async function command(m,{http=fetch}={}){
 if(m.guildId!==config.guildId||!/^=en\s?jeu\s*$/i.test(String(m.content||'').trim()))return false;
 try{
  const members=await require('../utils/qgMembers')(m.guild),accounts=await targets(members,http);
  await resolveGame(http).catch(()=>{});
  presences.cookieRefused=false;
  const list=(await presences([...accounts.keys()],http)).filter(p=>accounts.has(String(p.userId))).map(p=>({...p,...accounts.get(String(p.userId))}));
  await m.reply({embeds:[payload(group(list,members))],allowedMentions:{parse:[]}});
 }catch(e){await m.reply({content:'⚠️ '+e.message,allowedMentions:{parse:[]}});}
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
const label=p=>[p.discordId&&`<@${p.discordId}>`,p.robloxName&&`\`${p.robloxName}\``].filter(Boolean).join(' · ');
function panelPayload(players,now=Date.now(),emoji='🏫',{hidden=[],down=false}={}){
 const lines=players.map(p=>`${label(p)} · depuis <t:${Math.floor(p.since/1000)}:R>`);
 const shown=hidden.slice(0,20),masked=hidden.length?`\n\n**🔒 En jeu, jeu masqué (${hidden.length})**\n${shown.map(label).join('\n')}${hidden.length>20?`\n… et ${hidden.length-20} autres`:''}\n-# Roblox cache leur jeu. Pour être compté : paramètres Roblox → Confidentialité → laisser tout le monde voir ton jeu et te rejoindre.`:'';
 const empty=down?'Roblox ne répond pas pour le moment':hidden.length?'Aucun membre visible sur SchoolRP':'Aucun membre en jeu';
 const foot=`\n\n-# <@&${ROLE}> : XP x2 tant que tu es en jeu · mis à jour <t:${Math.floor(now/1000)}:R>`;
 return{embeds:[new EmbedBuilder().setColor(players.length?0x2ecc71:0x95a5a6).setTitle(`${emoji} En jeu sur SchoolRP · ${players.length}`)
  .setDescription((lines.join('\n')||empty).slice(0,4000-masked.length-foot.length)+masked+foot).setFooter(require('../utils/qgBrand').footer())],allowedMentions:{parse:[]}};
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
 // Famille et communauté Roblox ; rôle XP x2 et activité seulement pour les comptes liés à un membre Discord de la famille.
 const accounts=await targets(members,http,now);presences.cookieRefused=false;
 let note='',list=[];
 try{list=accounts.size?await presences([...accounts.keys()],http):[];}catch(e){note=e.message;}
 const down=!!note;
 if(!accounts.size)note='Aucun compte Roblox à vérifier (communauté et vérification).';
 const found=f=>list.filter(f).map(p=>({...accounts.get(String(p.userId)),robloxId:String(p.userId)})).filter(p=>p.discordId||p.robloxName);
 const playing=found(onSchool),seen=new Set(playing.map(p=>p.discordId));
 // L'activité Discord complète Roblox, même jeu masqué ou compte non lié.
 for(const m of members.values())if(!m.user?.bot&&!seen.has(m.id)&&onDiscord(m)&&isFamily(m)){seen.add(m.id);playing.push({discordId:m.id,robloxId:robloxOf(m.id,s),robloxName:s.schoolEntryVerification?.[m.id]?.robloxName||null});}
 const hidden=found(isHidden).filter(p=>!p.discordId||!seen.has(p.discordId));
 // Heure d'arrivée sur SchoolRP gardée tant que le joueur y reste.
 const prev=s.schoolRpPresence?.since||{},since={};
 const key=p=>p.discordId||'roblox:'+p.robloxId;
 for(const p of playing)since[key(p)]=prev[key(p)]||now;
 a.save(x=>{x.schoolRpPresence={...(x.schoolRpPresence||{}),since,at:now};});
 const ids=playing.map(p=>p.discordId).filter(Boolean);
 credit(ids,elapsed,now);
 const players=playing.map(p=>({...p,since:since[key(p)]})).sort((x,y)=>x.since-y.since);
 if(note)console.warn('SchoolRP :',note);
 if(presences.cookieRefused||list.length)await cookieAlert(guild,presences.cookieRefused).catch(e=>console.error('Alerte cookie Roblox :',e.code||e.message));
 await roles(guild,members,new Set(ids)).catch(e=>console.error('Rôle en jeu SchoolRP :',e.code||e.message));
 await panel(guild,players,now,{hidden,down}).catch(e=>console.error('Panel SchoolRP :',e.code||e.message));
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
async function panel(guild,players,now,extra){
 const ch=await guild.channels.fetch(PANEL_CHANNEL).catch(e=>{console.error('Panel SchoolRP : salon inaccessible',e.code||e.message);return null;});if(!ch?.isTextBased?.())return;
 const p=panelPayload(players,now,gameEmoji(guild),extra),rec=a.state().schoolRpPresence||{};
 let msg=rec.messageId?await ch.messages.fetch(rec.messageId).catch(()=>null):null;
 if(msg)await msg.edit(p);else msg=await ch.send(p);
 a.save(x=>{(x.schoolRpPresence||={}).messageId=msg.id;});
}
module.exports={command,tick,communityMembers,PANEL_CHANNEL,_test:{targets,isHidden,onDiscord,cookieAlert,gameEmoji,resolveGame,isSchool,presences,group,payload,panelPayload,credit,onSchool,reset:()=>{last=0;refusals=0;community={list:[],at:0};}}};
