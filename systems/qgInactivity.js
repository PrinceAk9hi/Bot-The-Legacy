// Suivi d'inactivité des membres de la famille : ni message, ni présence en vocal (systems/qgMemberMetrics), ni temps
// sur SchoolRP (systems/qgPresence).
// - Chaque jour à partir de 18 h (Paris) : alerte dans le journal de la direction pour les membres qui viennent de
//   passer le seuil (config.inactivityDays, 7 jours par défaut). Une seule alerte par période d'inactivité.
// - Les membres en absence déclarée ne sont pas signalés.
// - =inactifs [jours] (Direction et responsables) : liste complète, du plus inactif au moins inactif.
const {EmbedBuilder}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const DAY=86400000;
const threshold=()=>Number(config.inactivityDays)||7;
const embed=(title,text,color=0x95a5a6)=>new EmbedBuilder().setColor(color).setTitle(title).setDescription(String(text).slice(0,4000)).setFooter(require('../utils/qgBrand').footer());

// Dernier jour avec au moins un message ou du vocal (clé AAAA-MM-JJ), sinon null.
function lastActiveDay(id,s=a.state()){
 const days=Object.entries(s.schoolDailyActivity?.[id]||{}).filter(([,r])=>(r.messages||0)>0||(r.voiceMs||0)>0||(r.gameMs||0)>0).map(([k])=>k).sort();
 return days.at(-1)||null;
}
const dayStart=key=>Date.parse(key+'T12:00:00Z');
function absent(id,now,s=a.state()){return Object.values(s.schoolAbsences||{}).some(x=>x.memberId===id&&x.status==='active'&&x.start<=now&&now<=x.end+DAY);}
// Jours d'inactivité : depuis la dernière activité, sinon depuis le début du suivi ou l'arrivée dans la famille.
function inactivity(id,now=Date.now(),s=a.state()){
 const last=lastActiveDay(id,s);
 const since=last?dayStart(last):Math.max(s.schoolActivityStartedAt||0,require('./qgCommunityUpgrade').arrival(id)||0)||null;
 if(!since)return null;
 return{last,since,days:Math.max(0,Math.floor((now-since)/DAY))};
}
function family(m){try{return require('./qgWeeklyReport').family(m);}catch{return false;}}
function grade(m){try{const k=require('./qgUserPanel').rank(m);return{test:'Membre Test',confirmed:'Membre Confirmé',expert:'Membre Expert',senior:'Membre Senior',prestigious:'Membre Prestigieux'}[k]||'sans grade';}catch{return'grades à corriger';}}
// Membres de la famille inactifs depuis au moins `days` jours.
function list(members,{days=threshold(),now=Date.now(),s=a.state()}={}){
 const out=[];
 for(const m of members.values()){
  if(m.user?.bot||!family(m))continue;
  const x=inactivity(m.id,now,s);if(!x||x.days<days)continue;
  out.push({id:m.id,grade:grade(m),absent:absent(m.id,now,s),...x});
 }
 return out.sort((p,q)=>q.days-p.days);
}
const line=x=>`<@${x.id}> · ${x.grade} · **${x.days} j** ${x.last?`(dernière activité <t:${Math.floor(dayStart(x.last)/1000)}:D>)`:'(aucune activité enregistrée)'}`;

async function tick(guild,{now=Date.now()}={}){
 if(guild.id!==config.guildId)return 0;
 const p=require('./qgBackup')._test.parisParts(now),key=`${p.year}-${p.month}-${p.day}`;
 if(Number(p.hour)<18||a.state().schoolInactivityReport===key)return 0;
 a.save(s=>{s.schoolInactivityReport=key;});
 const members=await require('../utils/qgMembers')(guild),seen=a.state().schoolInactivity||{};
 // Nouveaux inactifs : pas encore signalés pour cette période (la clé change dès qu'ils reprennent une activité).
 const fresh=list(members,{now}).filter(x=>!x.absent&&seen[x.id]?.period!==(x.last||'aucune'));
 if(!fresh.length)return 0;
 a.save(s=>{s.schoolInactivity||={};for(const x of fresh)s.schoolInactivity[x.id]={period:x.last||'aucune',alertedAt:now};});
 const ch=await guild.channels.fetch(require('./qgDirectionJournal').CHANNEL).catch(()=>null);
 await ch?.send({embeds:[embed(`💤 Inactivité · ${fresh.length} membre${fresh.length>1?'s':''}`,`Aucun message, ni vocal, ni SchoolRP depuis au moins **${threshold()} jours** :\n\n${fresh.map(line).join('\n')}\n\n-# Absences déclarées non comptées. Liste complète : \`=inactifs\`.`)],allowedMentions:{parse:[]}}).catch(()=>{});
 return fresh.length;
}
async function command(m){
 const match=/^=inactifs?(?:\s+(\d{1,3}))?\s*$/i.exec(String(m.content||'').trim());
 if(m.guildId!==config.guildId||!match)return false;
 const author=m.member||await m.guild.members.fetch(m.author.id);
 const leads=Object.values(a.teams).concat('casinoLead');
 if(!a.isDirection(author)&&!a.has(author,leads)){await m.reply({content:'Commande réservée à la Direction et aux responsables.',allowedMentions:{parse:[]}});return true;}
 const days=Math.max(1,Number(match[1])||threshold());
 const all=list(await require('../utils/qgMembers')(m.guild),{days}),away=all.filter(x=>x.absent),idle=all.filter(x=>!x.absent);
 const text=[idle.map(line).join('\n')||'Personne : toute la famille a été active.',away.length?`\n**En absence déclarée** (${away.length})\n${away.map(line).join('\n')}`:''].join('\n');
 await m.reply({embeds:[embed(`💤 Inactifs depuis ${days} jours ou plus · ${idle.length}`,text)],allowedMentions:{parse:[]}});
 return true;
}
module.exports={tick,command,list,inactivity,_test:{lastActiveDay,absent,line}};
