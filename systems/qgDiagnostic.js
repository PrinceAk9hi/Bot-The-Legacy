// =diagnostic (Direction) : vérifie en une fois ce qui peut empêcher le bot de fonctionner.
// - Permissions générales du bot.
// - Rôles que le bot doit donner ou retirer mais qui sont au-dessus de son rôle.
// - Rôles que le bot doit mentionner mais qui ne sont pas mentionnables (sans la permission de tout mentionner).
// - Salons utilisés par le bot : introuvables, ou sans les permissions nécessaires (voir, écrire, se connecter…).
// - Salons enregistrés dans la configuration qui ont été supprimés.
// - Compte Roblox du bot : cookie valide, nom du compte, jeu SchoolRP reconnu.
const {EmbedBuilder,PermissionFlagsBits:P,ChannelType:T}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');

const GUILD_PERMS=[['ManageRoles','Gérer les rôles'],['ManageChannels','Gérer les salons'],['KickMembers','Expulser des membres'],['ModerateMembers','Exclure temporairement des membres'],['MoveMembers','Déplacer des membres'],['MuteMembers','Rendre muet'],['ViewAuditLog','Voir les logs du serveur'],['ManageMessages','Gérer les messages'],['ManageWebhooks','Gérer les webhooks'],['MentionEveryone','Mentionner @everyone et tous les rôles']];
const MANAGED_ROLES=['test','confirmed','expert','senior','prestigious','ticketsManagement','recruitmentManagement','igRecruitmentManagement','animationManagement','networksManagement','rpManagement','casinoOperator','warning1','warning2','lastChance','interviewWaiting','recruitmentRefused','community','memberOfWeek','separatorGrade','absent','casinoKing'];
const PING_ROLES=[['1561363081018474626','Rôle de la famille (annonces d’animation, réunions)'],...['ticketsLead','recruitmentLead','igRecruitmentLead','animationLead','networksLead','rpLead','casinoLead','interviewWaiting'].map(k=>[k,null])];
// Salons utilisés par le bot : [id ou clé de configuration, nom, type attendu].
const text='text',voice='voice';
function channels(){
 const c=a.state().schoolChannels||{};
 return[
  [require('./qgDirectionJournal').CHANNEL,'Journal de la direction',text],
  [c.rankUp,'Rank-up',text],
  [require('./qgAnimations').NEWS,'Annonces d’animation',text],
  ['1562845037799280650','Planning des animations',text],
  ['1562885442745929758','Panel animations',text],
  [require('./qgAnimationLive').CONFIRM_CHANNEL,'Confirmations d’animation',text],
  [require('./qgAnimationLive').WAIT_ROOM,'Vocal d’attente (aide / déplacement)',voice],
  [require('./qgRecruitmentLive').WAIT,'Vocal d’attente entretien',voice],
  [require('./qgVoiceControls').REQUEST_CHANNEL,'Gestion requête (appels de gérant)',text],
  [require('./qgSchoolApplications').MANAGEMENT_CHANNEL,'Candidatures de gestion',text],
  ['1561157222032212059','Annonces membres (membre de la semaine, gestions acceptées)',text],
  [require('./qgTestPeriod').CHANNEL,'Fins de période de test',text],
  [require('./qgMeetings').voiceId(),'Réunion (vocal)',voice],
  [c.meetingChat,'Discussion de réunion',text],
  [a.state().schoolBackupChannelId,'Sauvegardes',text],
 ].filter(([id])=>id);
}

async function report(guild,{http=fetch}={}){
 const me=await guild.members.fetchMe(),problems=[],ok=[];
 // 1. Permissions générales.
 const missing=GUILD_PERMS.filter(([k])=>!me.permissions.has(P[k])).map(([,l])=>l);
 (missing.length?problems:ok).push(missing.length?`**Permissions du bot manquantes :** ${missing.join(', ')}`:'Permissions générales du bot');
 // 2. Rôles au-dessus du bot.
 const r=a.state().schoolRoles||{},above=[];
 for(const k of MANAGED_ROLES){const role=r[k]&&guild.roles.cache.get(r[k]);if(role&&me.roles.highest.comparePositionTo(role)<=0)above.push(`<@&${role.id}>`);}
 (above.length?problems:ok).push(above.length?`**Rôles au-dessus du rôle du bot** (il ne peut pas les donner ni les retirer) : ${above.join(', ')}`:'Position du rôle du bot');
 // 3. Rôles à mentionner.
 if(!me.permissions.has(P.MentionEveryone)){
  const silent=[];
  for(const [key,label] of PING_ROLES){const id=/^\d+$/.test(key)?key:r[key];const role=id&&guild.roles.cache.get(id);if(role&&!role.mentionable)silent.push(`<@&${role.id}>${label?` (${label})`:''}`);}
  (silent.length?problems:ok).push(silent.length?`**Rôles non mentionnables** (leurs pings ne sonneront pas) : ${silent.join(', ')}`:'Rôles à mentionner');
 }else ok.push('Mentions de rôles');
 // 4. Salons utilisés.
 const chanIssues=[];
 for(const [id,label,kind] of channels()){
  const ch=guild.channels.cache.get(id)||await guild.channels.fetch(id).catch(()=>null);
  if(!ch){chanIssues.push(`**${label}** : salon introuvable (\`${id}\`)`);continue;}
  const need=kind===voice?[['ViewChannel','voir'],['Connect','se connecter'],['Speak','parler']]:[['ViewChannel','voir'],['SendMessages','écrire'],['EmbedLinks','intégrer des liens'],['ReadMessageHistory','lire l’historique']];
  const perms=ch.permissionsFor(me),lack=need.filter(([k])=>!perms?.has(P[k])).map(([,l])=>l);
  if(kind===voice&&![T.GuildVoice,T.GuildStageVoice].includes(ch.type))chanIssues.push(`**${label}** <#${id}> : ce n’est pas un salon vocal`);
  else if(lack.length)chanIssues.push(`**${label}** <#${id}> : le bot ne peut pas ${lack.join(', ')}`);
 }
 (chanIssues.length?problems:ok).push(chanIssues.length?chanIssues.join('\n'):`Salons utilisés par le bot (${channels().length})`);
 // 5. Salons de la configuration supprimés.
 const gone=[];
 for(const [key,id] of Object.entries(a.state().schoolChannels||{}))if(/^\d{17,20}$/.test(String(id))&&!guild.channels.cache.has(id))gone.push(`\`${key}\``);
 (gone.length?problems:ok).push(gone.length?`**Salons de la configuration supprimés :** ${gone.join(', ')}`:'Salons de la configuration');
 // 6. Compte Roblox du bot.
 const rbx=await require('../utils/robloxCookie').check(http);
 if(rbx.status==='ok')ok.push(`Compte Roblox du bot connecté : **${rbx.name}**`);
 else problems.push(`**Compte Roblox du bot :** ${{missing:'variable `ROBLOX_COOKIE` absente dans Railway',refused:'cookie refusé (expiré ou mal collé), à remettre dans `ROBLOX_COOKIE` sur Railway'}[rbx.status]||`vérification impossible (${rbx.error})`}`);
 if(rbx.status==='ok'){const g=a.state().schoolRpGame;(g?.placeId||g?.universeId?ok:problems).push(g?.placeId||g?.universeId?'Jeu SchoolRP reconnu':'**Jeu SchoolRP :** lien de partage pas encore converti, reconnu seulement par son nom');
  const n=(await require('./qgPresence').communityMembers(http).catch(()=>[])).length;(n?ok:problems).push(n?`Communauté Roblox lue : ${n} membres`:'**Communauté Roblox :** liste des membres illisible avec ce compte');}
 return{problems,ok};
}
function payload({problems,ok}){
 const e=new EmbedBuilder().setColor(problems.length?0xe67e22:0x2ecc71).setTitle(problems.length?`🩺 Diagnostic · ${problems.length} point${problems.length>1?'s':''} à corriger`:'🩺 Diagnostic · tout est bon').setFooter(require('../utils/qgBrand').footer()).setTimestamp();
 const body=[...problems.map(p=>`⚠️ ${p}`),'',...ok.map(o=>`✅ ${o}`)].join('\n');
 return e.setDescription(body.length>4000?body.slice(0,3990)+'…':body);
}
async function command(m){
 if(m.guildId!==config.guildId||!/^=diagnostic\s*$/i.test(String(m.content||'').trim()))return false;
 const author=m.member||await m.guild.members.fetch(m.author.id);
 if(!a.isDirection(author)){await m.reply({content:'Commande réservée à la Direction.',allowedMentions:{parse:[]}});return true;}
 await m.guild.channels.fetch().catch(()=>null);
 await m.reply({embeds:[payload(await report(m.guild))],allowedMentions:{parse:[]}});
 return true;
}
module.exports={command,report,payload,_test:{channels,GUILD_PERMS,MANAGED_ROLES}};
