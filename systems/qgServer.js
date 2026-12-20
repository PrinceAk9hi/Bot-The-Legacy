const {Events,ChannelType:T,PermissionFlagsBits:P,MessageFlags,ActionRowBuilder,ButtonBuilder,ButtonStyle,AttachmentBuilder}=require('discord.js');
const config=require('../config/qg'),layout=require('../config/qgLayout');
const {read,update}=require('../utils/recruitmentData');
const locks=new Map();let installing=false;
const seeds=require('../config/qgSeeds');
const saved=()=>{const s=read('qgServer');return {...seeds,...s,roles:{...seeds.roles,...s.roles},levelRoles:{...seeds.levelRoles,...s.levelRoles},categories:{...seeds.categories,...s.categories},channels:{...seeds.channels,...s.channels},panels:{...seeds.panels,...s.panels}};};
const store=fn=>update('qgServer',fn);
const serial=(key,fn)=>{const next=(locks.get(key)||Promise.resolve()).catch(()=>{}).then(fn);locks.set(key,next);next.finally(()=>{if(locks.get(key)===next)locks.delete(key);}).catch(()=>{});return next;};
const allowedMentions={parse:[]};
function checkGuild(guild){if(!config.guildId||guild.id!==config.guildId)throw Error('Installation réservée au serveur QG configuré.');}
async function panel(channel,key,payload,client){
 const s=saved();let message;
 if(s.panels?.[key])message=await channel.messages.fetch(s.panels[key]).catch(e=>{if(e.code!==10008)throw e;return null;});
 if(!message){const recent=await channel.messages.fetch({limit:100});message=recent.find(m=>m.author.id===client.user.id&&m.embeds.some(e=>e.title===payload.embeds[0].data.title));}
 if(message&&message.author.id!==client.user.id)throw Error('Le panel enregistré appartient à un autre bot.');
 message=message?await message.edit(payload):await channel.send(payload);
 store(s=>{s.panels||={};s.panels[key]=message.id;});return message;
}
async function setup(client,guild){
 checkGuild(guild);if(installing)throw Error('Installation déjà en cours.');installing=true;
 try{
  const me=await guild.members.fetchMe();if(!me.permissions.has(P.Administrator))throw Error('Le bot a besoin d’Administrateur pour créer les rôles de direction et configurer les accès.');
  const roles=await guild.roles.fetch(),r={};
  // Create from bottom to top, then enforce the requested order below the bot.
  for(const [key,name,permissions] of [...layout.roles].reverse()){
   let role=roles.get(saved().roles?.[key])||roles.find(x=>x.name===name&&!x.managed);
   if(role){if(!role.editable)throw Error('Place le rôle du bot au-dessus de '+name+'.');await role.edit({name,permissions,hoist:true,mentionable:false});}
   else role=await guild.roles.create({name,permissions,hoist:true,mentionable:false,reason:'Installation QG demandée par le propriétaire'});
   r[key]=role.id;store(s=>{s.roles||={};s.roles[key]=role.id;});
  }
  await guild.roles.setPositions([...layout.roles].reverse().map(([key],index)=>({role:r[key],position:index+1})));
  // XP roles are created highest milestone first; tied bottom positions keep that order below Membre.
  for(const n of [...layout.levelMilestones].reverse()){
   const name='« I Niveau '+n;let role=roles.get(saved().levelRoles?.[n])||roles.find(r=>r.name===name&&!r.managed);
   if(!role)role=await guild.roles.create({name,permissions:[],hoist:false,mentionable:false,reason:'Palier XP QG'});
   else if(role.editable)await role.edit({name,permissions:[],hoist:false,mentionable:false});
   store(s=>{s.levelRoles||={};s.levelRoles[n]=role.id;});
  }
  const owner=await guild.fetchOwner();await owner.roles.add(r.creator,'Creator du serveur QG');
  const all=await guild.channels.fetch(),cats={},c={};
  const existingPublic=[...all.values()].filter(ch=>ch?.permissionsFor(guild.roles.everyone)?.has(P.ViewChannel,false));
  for(const [key,name] of layout.categories){
   let cat=all.get(saved().categories?.[key])||all.find(x=>x?.type===T.GuildCategory&&x.name===name);
   const options={name,permissionOverwrites:layout.overwrites(guild.id,client.user.id,r,key)};
   cat=cat?await cat.edit(options):await guild.channels.create({...options,type:T.GuildCategory});cats[key]=cat.id;
   store(s=>{s.categories||={};s.categories[key]=cat.id;});
  }
  for(const [key,name,parent,type] of layout.channels){
   let ch=all.get(saved().channels?.[key])||all.find(x=>x?.type===type&&x.parentId===cats[parent]&&(x.name===name||(key==='memberCount'&&x.name.endsWith(' • .gg/QG'))));
   if(ch){if(ch.type!==type)throw Error('Type de salon incorrect : '+name);await ch.setParent(cats[parent],{lockPermissions:true});if(key!=='memberCount'&&ch.name!==name)await ch.setName(name);}
   else ch=await guild.channels.create({name,type,parent:cats[parent],permissionOverwrites:layout.overwrites(guild.id,client.user.id,r,parent)});
   c[key]=ch.id;
   if(['rules','tos','arrivals','departures','tickets','announcements','levels','supportApply','supportInfo'].includes(key)){
    await ch.permissionOverwrites.edit(guild.id,{SendMessages:false,CreatePublicThreads:false,CreatePrivateThreads:false,SendMessagesInThreads:false,...(key==='rules'?{AddReactions:true}:{})});
    if(['tickets','announcements','levels','supportApply','supportInfo'].includes(key))await ch.permissionOverwrites.edit(r.member,{SendMessages:false,CreatePublicThreads:false,CreatePrivateThreads:false,SendMessagesInThreads:false});
   }
   if(key==='memberCount')await ch.permissionOverwrites.edit(guild.id,{Connect:false});
   store(s=>{s.channels||={};s.channels[key]=ch.id;});
  }
  // Gate existing public channels and categories; preserve existing private spaces.
  for(const ch of existingPublic){
   if(Object.values(c).includes(ch.id)||Object.values(cats).includes(ch.id))continue;
   const overwrite=ch.permissionOverwrites.cache.get(guild.id);
   if(overwrite?.deny.has(P.ViewChannel))continue;
   await ch.permissionOverwrites.edit(guild.id,{ViewChannel:false});
   await ch.permissionOverwrites.edit(r.member,{ViewChannel:true});
   await ch.permissionOverwrites.edit(client.user.id,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true});
  }
  for(const ch of (await guild.channels.fetch()).values()){
   if(ch&&!ch.name.includes('・')&&[T.GuildText,T.GuildVoice,T.GuildCategory,T.GuildAnnouncement].includes(ch.type))await ch.setName((ch.type===T.GuildCategory?'📁':ch.type===T.GuildVoice?'🔊':'💬')+'・'+ch.name);
  }
  const get=id=>guild.channels.fetch(id);
  const rules=await panel(await get(c.rules),'rules',layout.rules(),client);await rules.react('✅');
  await panel(await get(c.tos),'tos',layout.tos(),client);
  await panel(await get(c.tickets),'tickets',layout.ticket(),client);
  await panel(await get(c.commands),'commands',{embeds:[layout.embed('Commandes du QG','**Membres**\n`=niveau` : ton niveau et ta progression.\n`=classement` : les dix membres les plus actifs.\n`=aide` : consulter cette aide.\n`=suggestion ton idée` : proposer une amélioration dans le salon suggestions.\n\n**Tickets**\nUtilise le bouton du salon tickets. L’équipe peut prendre en charge ou renommer le ticket. Son auteur et l’équipe peuvent le fermer ; un transcript est conservé.\n\n**Vocaux**\nRejoins « ➕ Crée ton vocal » pour créer ton salon temporaire. Il sera supprimé quand il sera vide.\n\n**Installation**\n`=setupqg` est réservé au propriétaire du serveur et à Aven. Les commandes de gestion du QG sont réservées aux personnes autorisées.')],allowedMentions},client);
  await panel(await get(c.levels),'levels',require('./qgLevels').panel(),client);
  await panel(await get(c.supportApply),'supportApply',require('./qgSupport').panel(),client);
  await panel(await get(c.supportInfo),'supportInfo',{embeds:[layout.embed('Besoin d’aide ?',`**Demande privée** : ouvre un ticket dans <#${c.tickets}>.\n**Aide vocale** : rejoins <#${c.waiting}> et attends un membre de l’équipe.\n**Rejoindre le support** : dépose une candidature dans <#${c.supportApply}>.\n\nNe communique jamais de mot de passe ni de token.`)],allowedMentions},client);
  await panel(await get(c.introductions),'introductions',{embeds:[layout.embed('Fais connaissance avec le QG','Présente-toi en quelques mots : le pseudo que tu utilises, tes jeux favoris, tes passions et ce que tu aimerais trouver ici. Tu peux rester discret sur tes informations personnelles.')],allowedMentions},client);
  await panel(await get(c.gaming),'gaming',{embeds:[layout.embed('Trouve des partenaires de jeu','Indique ton jeu, ta plateforme, le nombre de joueurs recherchés et ton créneau. Propose ensuite un vocal pour vous retrouver. Pas de spam ni de mentions massives.')],allowedMentions},client);
  store(s=>{s.guildId=guild.id;s.installedAt=Date.now();s.version=1;});
  await stats(guild,true);
  return {roles:r,channels:c};
 }finally{installing=false;}
}
let lastCountRefresh=0;
async function stats(guild,force=false){
 checkGuild(guild);const s=saved();if(!s.roles?.member||!s.channels?.memberCount||!force&&Date.now()-lastCountRefresh<600000)return;
 let after,count=0;
 for(;;){const members=await guild.members.list({limit:1000,...(after?{after}:{})});count+=members.filter(m=>!m.user.bot&&m.roles.cache.has(s.schoolRoles?.community||s.roles.member)).size;if(members.size<1000)break;after=members.lastKey();}
 const channel=await guild.channels.fetch(s.channels.memberCount);const name=`📊・Membres : ${count} • ${config.statSuffix}`;
 if(channel&&channel.name!==name)await channel.setName(name);lastCountRefresh=Date.now();
}
const qgLog=require('../utils/qgLog'),{AuditLogEvent}=require('discord.js');
// title peut être un embed déjà construit par qgLog.entry, ou un simple titre accompagné d'un texte.
async function logTo(guild,key,title,description,files=[]){const s=saved(),ch=await guild.channels.fetch(s.schoolChannels?.[key]||s.channels.logs).catch(()=>null);if(!ch?.isTextBased())return null;const embed=typeof title==='string'?qgLog.entry({kind:key==='logsTickets'?'ticket':'info',icon:key==='logsTickets'?'🎫':'',title,description}):title;return ch.send({embeds:[embed],files,allowedMentions});}
async function log(guild,title,description,files=[]){const key=/membre|règlement|vérifi|accès/i.test(title)?'logsMembers':'logsTickets';return logTo(guild,key,title,description,files);}
const DAY=86400000;
function joinLog(member){
 const age=Date.now()-member.user.createdTimestamp;
 return qgLog.entry({kind:'join',icon:'📥',title:'Arrivée d’un membre',user:member.user,thumbnail:true,description:`<@${member.id}> a rejoint le QG.`,fields:[
  {name:'Compte créé',value:`${qgLog.time(member.user.createdTimestamp,'D')} (${qgLog.time(member.user.createdTimestamp)})${age<7*DAY?'\n⚠️ Compte de moins de 7 jours':''}`,inline:true},
  {name:'Membres',value:String(member.guild.memberCount),inline:true},
  {name:'Vérification',value:'En attente',inline:true}]});
}
async function leaveLog(member){
 const kick=await qgLog.executor(member.guild,AuditLogEvent.MemberKick,member.id),ban=kick?null:await qgLog.executor(member.guild,AuditLogEvent.MemberBanAdd,member.id,{wait:0});
 const roles=[...member.roles.cache.values()].filter(r=>r.id!==member.guild.id&&!r.managed).sort((a,b)=>b.position-a.position);
 const how=kick?`👢 Expulsé par ${qgLog.who(kick.user)}`:ban?`🔨 Banni par ${qgLog.who(ban.user)}`:'🚪 Départ volontaire';
 return qgLog.entry({kind:'leave',icon:kick?'👢':ban?'🔨':'📤',title:kick?'Membre expulsé':ban?'Membre banni':'Départ d’un membre',user:member.user,thumbnail:true,description:`<@${member.id}> a quitté le QG.`,fields:[
  {name:'Départ',value:how,inline:true},
  {name:'Arrivé',value:qgLog.time(member.joinedTimestamp),inline:true},
  {name:'Membres',value:String(member.guild.memberCount),inline:true},
  (kick||ban)?.reason&&{name:'Motif',value:(kick||ban).reason},
  {name:`Rôles (${roles.length})`,value:roles.slice(0,20).map(r=>`<@&${r.id}>`).join(' ')+(roles.length>20?` … +${roles.length-20}`:'')||'Aucun'}]});
}
function staff(member){const s=saved(),r=s.roles||{},school=s.schoolRoles||{};return member.id===member.guild.ownerId||member.id===config.ownerId||layout.staffKeys.some(k=>r[k]&&member.roles.cache.has(r[k]))||['creator','globalManager','administrator','ticketsLead','ticketsManagement'].some(k=>school[k]&&member.roles.cache.has(school[k]));}
async function reaction(reaction,user,add){
 if(user.bot||reaction.emoji.name!=='✅')return;
 if(reaction.partial)await reaction.fetch();
 const m=reaction.message,s=saved();if(m.guildId!==config.guildId||m.id!==s.panels?.rules||m.channelId!==s.channels?.rules)return;
 if(s.schoolSetup)return; // After SchoolRP setup, only the persistent acceptance button grants verification.
 const member=await m.guild.members.fetch(user.id);if(add)await member.roles.add(s.roles.member,'Règlement QG accepté');
 else await member.roles.remove(s.roles.member,'Réaction au règlement QG retirée');
 await log(m.guild,add?'Accès Membre accordé':'Accès Membre retiré',`<@${user.id}> • ${user.id}`);
}
async function memberEvent(member,joined){
 if(member.user.bot)return;
 const membership=require('../utils/qgVerificationMembership'),previous=saved().schoolEntryVerification?.[member.id];
 if(!joined||previous&&!membership.current(previous,member)){
  membership.invalidate(member,{read,update},!joined);
  await require('./qgProfileCatchup').endMembership(member);
 }
 if(joined)await require('./qgSchoolSeparators').syncMember(member);
 if(joined){await logTo(member.guild,'logsMembers',joinLog(member)).catch(()=>{});return;}
 const s=saved(),school=s.schoolChannels||{},ch=await member.guild.channels.fetch(school[joined?'arrivals':'departures']||s.channels?.[joined?'arrivals':'departures']);if(!ch)return;
 const notice=layout.embed(joined?'✦ Bienvenue au QG':'Départ du serveur',joined?`Bienvenue <@${member.id}> !\n\nUn nouvel espace de rencontres, de discussions et de roleplay t’attend. Prends tes repères et trouve ta place parmi nous.\n\n**01 · Vérifie ton profil**\nRends-toi dans <#${school.rules||s.channels.rules}> et clique sur **Commencer ma vérification**.\n\n**02 · Découvre nos règles**\nAprès confirmation de ton profil Roblox, le règlement s’affichera dans un message visible uniquement par toi.\n\n**03 · Rejoins la communauté**\nConfirme l’avoir lu et accepté pour recevoir le rôle **Membre Communautaire**.\n\nHeure d’arrivée : <t:${Math.floor((member.joinedTimestamp||Date.now())/1000)}:F>`:`**${member.user.username}** a quitté le QG.\nID : ${member.id}`).setColor(0xffffff).setTimestamp(joined?member.joinedTimestamp||Date.now():Date.now());
 if(joined)notice.setThumbnail(member.user.displayAvatarURL({size:256}));
 await ch.send({content:joined?`<@${member.id}>`:undefined,embeds:[notice],allowedMentions:{parse:[],users:joined?[member.id]:[]}});
 await logTo(member.guild,'logsMembers',joined?joinLog(member):await leaveLog(member)).catch(()=>{});
}
async function memberUpdate(oldMember,newMember){
 try{require('./qgRoleSince').record(oldMember,newMember);}catch(e){console.error('Dates des rôles :',e.message);}
 require('./qgCommunityUpgrade').memberChanged(oldMember,newMember);
 require('../utils/qgRoblox').memberChanged(oldMember,newMember);
 await require('./qgUserTools').enforce(oldMember,newMember).catch(e=>console.error('Verrou pseudo QG :',e.code||e.name));
 await require('./qgSupportWorkspace').boost(oldMember,newMember).catch(e=>console.error('Boost QG :',e.code||e.name));
 await require('./qgSchoolSeparators').syncMember(newMember);
 const oldRoles=oldMember.roles.cache,newRoles=newMember.roles.cache;
 const board=require('./qgSchoolManagementBoard');
 if(board.trackRoleChanges(oldMember,newMember))await board.refresh(newMember.guild).catch(e=>console.error('Actualisation suivi gestions :',e.code||e.message));
 const added=[...newRoles.values()].filter(r=>!r.managed&&!oldRoles.has(r.id)),removed=[...oldRoles.values()].filter(r=>!r.managed&&!newRoles.has(r.id));
 const nick=oldMember.nickname!==newMember.nickname,name=oldMember.user.username!==newMember.user.username;
 const oldTimeout=oldMember.communicationDisabledUntilTimestamp||0,newTimeout=newMember.communicationDisabledUntilTimestamp||0,timeout=oldTimeout!==newTimeout&&(oldTimeout>Date.now()||newTimeout>Date.now());
 if(!added.length&&!removed.length&&!nick&&!name&&!timeout)return;
 const by=added.length||removed.length?await qgLog.executor(newMember.guild,AuditLogEvent.MemberRoleUpdate,newMember.id):nick||timeout?await qgLog.executor(newMember.guild,AuditLogEvent.MemberUpdate,newMember.id):null;
 const roleList=roles=>roles.map(r=>`<@&${r.id}>`).join(' ');
 const [kind,icon,title]=timeout?(newTimeout>Date.now()?['danger','🔇','Exclusion temporaire']:['add','🔈','Exclusion temporaire levée']):added.length&&!removed.length&&!nick?['add','➕',added.length>1?'Rôles ajoutés':'Rôle ajouté']:removed.length&&!added.length&&!nick?['remove','➖',removed.length>1?'Rôles retirés':'Rôle retiré']:nick&&!added.length&&!removed.length?['edit','✏️','Surnom modifié']:name?['edit','✏️','Nom Discord modifié']:['edit','🔄','Rôles modifiés'];
 await logTo(newMember.guild,'logsMembers',qgLog.entry({kind,icon,title,user:newMember.user,description:`Membre : <@${newMember.id}>`,fields:[
  added.length&&{name:'Ajouté'+(added.length>1?'s':''),value:roleList(added),inline:true},
  removed.length&&{name:'Retiré'+(removed.length>1?'s':''),value:roleList(removed),inline:true},
  nick&&{name:'Surnom',value:`${oldMember.nickname||'*aucun*'} → **${newMember.nickname||'*aucun*'}**`},
  name&&{name:'Nom Discord',value:`@${oldMember.user.username} → **@${newMember.user.username}**`},
  timeout&&{name:'Jusqu’à',value:newTimeout>Date.now()?`${qgLog.time(newTimeout,'f')} (${qgLog.time(newTimeout)})`:'Levée'},
  !name&&{name:'Par',value:by?qgLog.who(by.user):'*Non déterminé*',inline:true},
  by?.reason&&{name:'Motif',value:by.reason,inline:true}]}));
}
// Journal vocal détaillé : connexions, déconnexions et déplacements (avec le modérateur responsable
// retrouvé dans le journal d'audit), micro et sourdine (personnels ou imposés), caméra, écran, durée passée.
const voiceSince=new Map();
const VOICE_TOGGLES=[
 ['serverMute','🔇 Rendu muet par un modérateur','🔊 Micro rétabli par un modérateur'],
 ['serverDeaf','🔕 Mis en sourdine par un modérateur','🔔 Sourdine retirée par un modérateur'],
 ['selfMute','🎙️ S’est coupé le micro','🎙️ A réactivé son micro'],
 ['selfDeaf','🎧 S’est mis en sourdine','🎧 A retiré sa sourdine'],
 ['selfVideo','📹 A allumé sa caméra','📹 A éteint sa caméra'],
 ['streaming','🖥️ A lancé un partage d’écran','🖥️ A arrêté son partage d’écran']];
function spent(ms){const m=Math.round(ms/60000);return m<1?'moins d’une minute':m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0');}
async function voiceLog(oldState,newState){
 const member=newState.member||oldState.member;if(!member||member.user.bot)return;
 const guild=member.guild,from=oldState.channelId,to=newState.channelId,now=Date.now(),since=voiceSince.get(member.id);
 if(to&&to!==from)voiceSince.set(member.id,now);if(!to)voiceSince.delete(member.id);
 const fields=[],lines=[],people=id=>guild.channels.cache.get(id)?.members?.filter(m=>!m.user.bot).size??0;
 let icon,title,kind='voice',by=null;
 if(!from&&to){icon='🟢';title='Connexion vocale';fields.push({name:'Salon',value:`<#${to}> · ${people(to)} présent(s)`,inline:true});}
 else if(from&&!to){
  by=await qgLog.recent(guild,AuditLogEvent.MemberDisconnect,{});
  icon=by?'⛔':'🔴';title=by?'Déconnecté par un modérateur':'Déconnexion vocale';kind='remove';
  fields.push({name:'Salon',value:`<#${from}>`,inline:true},since&&{name:'Durée',value:spent(now-since),inline:true});
 }else if(from!==to){
  by=await qgLog.recent(guild,AuditLogEvent.MemberMove,{match:e=>e.extra?.channel?.id===to});
  icon='🔀';title=by?'Déplacé par un modérateur':'Changement de salon vocal';
  fields.push({name:'De',value:`<#${from}>`,inline:true},{name:'Vers',value:`<#${to}> · ${people(to)} présent(s)`,inline:true},since&&{name:'Durée dans le salon précédent',value:spent(now-since),inline:true});
 }
 const toggles=VOICE_TOGGLES.filter(([key])=>Boolean(oldState[key])!==Boolean(newState[key]));
 for(const [key,on,off]of toggles)lines.push(newState[key]?on:off);
 if(!title){
  if(!toggles.length)return;
  const [key,on,off]=toggles[0];[icon,...title]=(newState[key]?on:off).split(' ');title=title.join(' ');
  kind=key.startsWith('server')?(newState[key]?'remove':'add'):'voice';
  fields.push({name:'Salon',value:to?`<#${to}>`:'—',inline:true});
 }
 if(toggles.some(([key])=>key.startsWith('server'))&&!by)by=await qgLog.executor(guild,AuditLogEvent.MemberUpdate,member.id,{match:e=>e.changes?.some(c=>['mute','deaf'].includes(c.key))});
 if(by&&by.user?.id!==member.id)fields.push({name:'Par',value:qgLog.who(by.user),inline:true},by.reason&&{name:'Motif',value:by.reason,inline:true});
 else if(toggles.some(([key])=>key.startsWith('server'))||title==='Déconnecté par un modérateur')fields.push({name:'Par',value:'*Non déterminé*',inline:true});
 await logTo(guild,'logsVoice',qgLog.entry({kind,icon,title,user:member.user,description:`Membre : <@${member.id}>${lines.length>1||(lines.length&&from!==to)?'\n'+lines.map(l=>'• '+l).join('\n'):''}`,fields:fields.filter(Boolean)}));
}
async function messageChange(oldMessage,newMessage,kind,guard=null){
 const m=kind==='bulk'?oldMessage:(newMessage||oldMessage);if(!m?.guildId||m.guildId!==config.guildId||(m.author?.bot&&!guard?.rec))return;
 const t=saved().tickets?.[m.channelId];const privateTicket=Boolean(t||m.channel?.topic?.startsWith('qg-ticket:'));
 if(kind==='edit'&&oldMessage?.content===newMessage?.content)return; // intégration d'un lien, pas une modification
 const mask=text=>{text=String(text||'');for(const secret of [process.env.TOKEN,process.env.OPENAI_API_KEY,process.env.ROBLOX_COOKIE].filter(Boolean))text=text.split(secret).join('[secret masqué]');return text;};
 const fields=[{name:'Salon',value:`<#${m.channelId}>`,inline:true},{name:'Auteur',value:m.author?`<@${m.author.id}>`:'*Non déterminé*',inline:true}];
 let icon,title,logKind;
 if(kind==='edit'){
  icon='✏️';title='Message modifié';logKind='edit';fields.push({name:'Lien',value:`[Aller au message](${newMessage.url})`,inline:true});
  if(privateTicket)fields.push({name:'Contenu',value:'*Masqué : ticket privé*'});
  else fields.push({name:'Avant',value:qgLog.quote(mask(oldMessage?.content)||'*Non disponible*')},{name:'Après',value:qgLog.quote(mask(newMessage?.content))});
 }else if(kind==='delete'){
  icon='🗑️';title='Message supprimé';logKind='delete';
  const by=guard?guard.by:m.author?await qgLog.recent(m.guild,AuditLogEvent.MessageDelete,{match:x=>x.target?.id===m.author.id&&x.extra?.channel?.id===m.channelId,maxAge:60000}):null;
  if(guard?.rec&&!m.author)fields[1].value=`<@${guard.rec.authorId}>`;
  fields.push({name:'Supprimé par',value:by?qgLog.who(by.user):'Son auteur',inline:true});
  if(guard&&!guard.allowed)fields.push({name:'🛡️ Protection',value:guard.allowed?'Suppression autorisée (propriétaire ou bot)':guard.restored?`Message restauré → [voir](${guard.restored})`:`Restauration impossible : ${guard.error||'contenu inconnu (message envoyé avant le démarrage du bot)'}`,inline:true});
  if(privateTicket)fields.push({name:'Contenu',value:'*Masqué : ticket privé*'});
  else{const content=oldMessage?.content||guard?.rec?.content;fields.push({name:'Contenu',value:content?qgLog.quote(mask(content)):'*Non disponible (message trop ancien)*'});
   const files=[...(oldMessage?.attachments?.values?.()||[])];if(files.length)fields.push({name:'Pièces jointes',value:files.map(f=>`📎 ${f.name}`).join('\n')});}
 }else{
  icon='🧹';title='Messages supprimés en masse';logKind='delete';
  const by=guard?guard.by:await qgLog.recent(m.guild,AuditLogEvent.MessageBulkDelete,{match:x=>x.target?.id===m.channelId,maxAge:60000});
  fields.push({name:'Nombre',value:String(newMessage?.size||0),inline:true},{name:'Par',value:by?qgLog.who(by.user):'*Non déterminé*',inline:true});
  if(guard&&!guard.allowed)fields.push({name:'🛡️ Protection',value:guard.allowed?'Suppression autorisée (propriétaire ou bot)':`${guard.restored} message(s) restauré(s)${guard.failed?` · ${guard.failed} non restauré(s)${guard.error?` (${guard.error})`:''}`:''}`,inline:true});
  fields.splice(1,1);
 }
 await logTo(m.guild,'logsModeration',qgLog.entry({kind:logKind,icon,title,user:kind==='bulk'?null:m.author,fields,footer:kind==='bulk'?'':` · ID ${m.author?.id||'?'} · Message ${m.id}`}));
}
async function transcript(channel){
 let before;const all=[];
 for(let page=0;page<100;page++){
  const batch=await channel.messages.fetch({limit:100,...(before?{before}:{})});all.push(...batch.values());
  if(batch.size<100){const body=Buffer.from(all.sort((a,b)=>a.createdTimestamp-b.createdTimestamp).map(m=>`${new Date(m.createdTimestamp).toISOString()} ${m.author.username} (${m.author.id})\n${m.content||''}\n${m.embeds.map(e=>JSON.stringify(e.toJSON())).join('\n')}\n${[...m.attachments.values()].map(a=>a.url).join('\n')}`).join('\n\n')||'Ticket vide.');if(body.length>7*1024*1024)throw Error('Archive trop volumineuse. Le ticket est conservé.');return body;}
  before=batch.last().id;
 }throw Error('Archive trop longue. Le ticket est conservé.');
}
const ticketTypes={casino:{label:'Support Casino',prefix:'casino',description:'Décris ton problème de jeu ou de solde, avec la date et le jeu concerné. Les jetons sont uniquement fictifs.'},questions:{label:'Questions/Aide',prefix:'aide',description:'Pose ta question ou décris le problème rencontré. Indique les étapes déjà tentées.'},report:{label:'Signaler un comportement',prefix:'signalement',description:'Décris l’incident avec son contexte, la date et l’heure approximatives, les pseudos Roblox et RP concernés, et joins une preuve utile.'},complaint:{label:'Réclamation',prefix:'reclamation',description:'Explique la décision que tu souhaites contester, le contexte et les éléments que la Fondation doit examiner.'},foundation:{label:'Contacter la Fondation',prefix:'fondation',description:'Décris ta demande confidentielle. Seul le demandeur et les rôles Fondation (Créateur et Gérant Global) peuvent consulter ce ticket.'},event:{label:'Demander une animation',prefix:'animation',description:'Précise les familles concernées, le contenu, la date et l’heure, le lieu, le caractère public ou privé et la récompense éventuelle.'},partnership:{label:'Demande de partenariat',prefix:'partenariat',description:'Indique le nom et l’objectif du serveur, le contenu proposé, s’il diffuse du contenu +18 et son lien avec SchoolRP.'}};
function ticketOverwrites(guildId,userId,botId,type,schoolRoles,fallbackRoles={},allRoleIds=[]){
 const foundationKeys=['creator','globalManager'];
 const allowedFoundationIds=new Set(foundationKeys.map(k=>schoolRoles[k]).filter(Boolean));
 const deniedRoleIds=type==='foundation'?allRoleIds.filter(id=>id!==guildId&&!allowedFoundationIds.has(id)):[];
 const staffKeys={event:['animationLead','animationManagement'],partnership:['networksLead','networksManagement']}[type]||['ticketsLead','ticketsManagement'];
 const assignedKeys=type==='foundation'?foundationKeys:(schoolRoles.creator?['creator','globalManager','administrator',...staffKeys]:layout.staffKeys);
 const overwrites=[{id:guildId,deny:[P.ViewChannel]},...deniedRoleIds.map(id=>({id,deny:[P.ViewChannel]})),{id:userId,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles]},{id:botId,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles,P.ManageChannels]},...assignedKeys.map(k=>({id:schoolRoles[k]||fallbackRoles[k],allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]})).filter(x=>x.id)];
 if(overwrites.length>100)throw Error('Trop de rôles pour verrouiller ce ticket Fondation avec les limites de permissions Discord.');
 return overwrites;
}
// Ticket sans responsable : le premier membre de l'équipe qui y écrit le prend en charge automatiquement
// (même effet que le bouton « Prendre en charge »). L'auteur du ticket ne le prend jamais.
async function autoClaim(m){
 const t=saved().tickets?.[m.channelId];
 if(!t||t.claimedBy||m.author.id===t.ownerId)return false;
 const member=m.member||await m.guild.members.fetch(m.author.id).catch(()=>null);
 if(!member||!ticketStaff(member,t.type))return false;
 return serial('channel:'+m.channelId,async()=>{
  const fresh=saved().tickets?.[m.channelId];if(!fresh||fresh.claimedBy)return false;
  store(s=>{s.tickets[m.channelId].claimedBy=m.author.id;s.tickets[m.channelId].claimedAt=Date.now();s.tickets[m.channelId].autoClaimed=true;});
  await m.channel.send({embeds:[layout.embed('Ticket pris en charge',`<@${m.author.id}> s’occupe de ta demande.`)],allowedMentions:{parse:[]}}).catch(()=>{});
  return true;
 });
}
function ticketStaff(member,type){const roles=saved().schoolRoles||{};return member.id===config.ownerId||member.id===member.guild.ownerId||require('./qgTicketRouting').team(type).some(k=>roles[k]&&member.roles.cache.has(roles[k]));}
async function ticket(i,type='questions'){
 const s=saved(),member=await i.guild.members.fetch({user:i.user.id,force:true}),schoolRoles=s.schoolRoles||{},schoolMember=schoolRoles.community&&member.roles.cache.has(schoolRoles.community);
 if(!ticketTypes[type])throw Error('Type de ticket invalide. Choisis un sujet dans le panneau.');
 if(type==='casino'?!require('../utils/qgCasinoAccess').memberAllowed(member):(s.schoolSetup?!schoolMember&&!staff(member):!member.roles.cache.has(s.roles.member)&&!staff(member)))throw Error('Accepte d’abord le règlement pour accéder aux tickets.');
 const channels=await i.guild.channels.fetch();let ch=channels.find(x=>{const data=parseQGTicketTopic(x?.topic);return data?.ownerId===i.user.id&&data.type===type;});
 if(ch){store(x=>{x.tickets||={};x.tickets[ch.id]||={ownerId:i.user.id,type,createdAt:Date.now()};});return i.editReply(`Tu as déjà un ticket de ce type : <#${ch.id}>`);}
 const routing=require('./qgTicketRouting'),parent=await routing.category(i.guild,type),pings=routing.pingRoles(type);
 const overwrites=routing.overwrites(i.guild,i.user.id,type);
 ch=await i.guild.channels.create({name:`${ticketTypes[type].prefix}-${i.user.username}`.replace(/[^a-z0-9-]/gi,'-').slice(0,90),type:T.GuildText,parent,topic:buildQGTicketTopic(i.user.id,type),
 permissionOverwrites:overwrites});
 store(x=>{x.tickets||={};x.tickets[ch.id]={ownerId:i.user.id,type,createdAt:Date.now()};});
 await ch.send({content:[`<@${i.user.id}>`,...pings.map(id=>`<@&${id}>`)].join(' '),embeds:[layout.embed(`Ticket privé · ${ticketTypes[type].label}`,`${ticketTypes[type].description}\n\nLe ticket est accessible à toi et à l’équipe concernée. Il sera archivé à sa fermeture.`)],components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('qg:claim').setLabel('Prendre en charge').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId('qg:rename').setLabel('Renommer').setStyle(ButtonStyle.Secondary),new ButtonBuilder().setCustomId('qg:close').setLabel('Fermer').setStyle(ButtonStyle.Danger))],allowedMentions:{users:[i.user.id],roles:pings,parse:[]}});
 await log(i.guild,'Ticket ouvert',`Type : ${ticketTypes[type].label}\nAuteur : <@${i.user.id}> • <#${ch.id}>`);return i.editReply(`✅ Ton ticket ${ticketTypes[type].label.toLowerCase()} : <#${ch.id}>`);
}
function buildQGTicketTopic(ownerId,type='questions'){return `qg-ticket:${ownerId}:${type}`;}
function parseQGTicketTopic(topic){const match=/^qg-ticket:(\d+)(?::(questions|report|complaint|foundation|event|partnership|casino))?$/.exec(String(topic||''));return match?{ownerId:match[1],type:match[2]||'questions'}:null;}
async function interaction(i){
 if(await require('./qgProfileCatchup').handle(i))return;
 if(!i.customId?.startsWith('qgs:help')&&await require('./qgProfileCatchup').blocked(i))return i.reply({content:'Complète ton profil depuis le bouton du MP ou du règlement pour retrouver tes accès.',flags:MessageFlags.Ephemeral});
 if(i.customId?.startsWith('botpanel:'))return i.client.botPanel.handle(i);
 if(i.customId?.startsWith('qgbk:'))return require('./qgBackup').handle(i);
 if(i.customId?.startsWith('qgduel:'))return require('./qgCasinoExtras').handle(i);
 if(i.customId?.startsWith('qgte'))return require('./qgTestPeriod').handle(i);
 if(i.customId?.startsWith('ownerDM:'))return require('./botOwnerTools').handle(i);
 if(i.isChatInputCommand?.()&&['mp','mpall'].includes(i.commandName))return require('./botOwnerTools').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='entretien')return require('./qgInterviews').execute(i);
 if(i.customId?.startsWith('qgh:'))return require('./qgRecruitmentHub').handle(i);
 if(i.customId?.startsWith('qgr:')){const hub=require('./qgRecruitmentHub');return hub.tokenFrom(i)?hub.action(i,require('./qgInterviews').handle,'recruit'):require('./qgInterviews').handle(i);}
 if(i.isChatInputCommand?.()&&['config','réunion'].includes(i.commandName))return require('./qgMeetings').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='notesmp')return require('./qgMeetingDelivery').execute(i);
 if(i.customId?.startsWith('qgm:'))return require('./qgMeetings').handle(i);
 if(i.customId?.startsWith('qgsd:'))return require('./qgSupportDashboard').handle(i);
 if(i.isChatInputCommand?.()&&i.commandName==='sp')return require('./qgSanctionPanel').execute(i);
 if(i.customId?.startsWith('qgsp:'))return require('./qgSanctionPanel').handle(i);
 if(i.isChatInputCommand?.()&&i.commandName==='support'){
  await require('./qgSupportWorkspace').authorize(i);
  const sub=i.options.getSubcommand();
  if(['suivi','installer'].includes(sub))return require('./qgSupportWorkspace').execute(i);
  if(sub==='fermer')return i.reply({content:'Archiver puis fermer ce ticket ? Cette action supprime son salon après archivage.',components:[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('qg:close').setLabel('Confirmer la fermeture').setStyle(ButtonStyle.Danger))],flags:MessageFlags.Ephemeral});
  i.customId='qg:'+({prendre:'claim',renommer:'rename'}[sub]);
 }
 if(i.isChatInputCommand?.()&&['conference','sc','accueil-vocal','musique'].includes(i.commandName)){require('../utils/qgDurability').assertDurable();return require('./'+({conference:'qgConferences',sc:'qgDiscipline','accueil-vocal':'qgVoiceReception',musique:'qgVoiceReception'})[i.commandName]).execute(i);}
 if(i.customId?.startsWith('qgc:'))return require('./qgConferences').handle(i);
 if(i.customId?.startsWith('qgd:')){const d=require('./qgDiscipline');return i.customId.startsWith('qgd:edit:')?d.editHandle(i):i.customId.startsWith('qgd:revise:')?d.revise(i):d.handle(i);}
 if(i.customId?.startsWith('qgl:'))return require('./qgRecruitmentHub').action(i,require('./qgRecruitmentLive').handle,'voice');
 if(i.customId?.startsWith('qgv:'))return require('./qgRecruitmentHub').action(i,require('./qgVoiceReception').handle,'audio');
 if(i.customId?.startsWith('qgcs:'))return require('./qgCasinoGames').handle(i);
 if(i.customId?.startsWith('qgcasino:'))return require('./qgCasino').handle(i);
 if(i.customId?.startsWith('qgcadm:'))return require('./qgCasinoAdmin').handle(i);
 if(i.customId?.startsWith('qgcmd:'))return require('./qgCommand').handle(i);
 if(i.customId?.startsWith('qgfd:'))return require('./qgFoundation').handle(i);
 if(i.isChatInputCommand?.()&&i.commandName==='casino')return require('./qgCasinoGames').launch(i);
 if(i.isChatInputCommand?.()&&i.commandName==='profil')return require('./qgProfile').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='classement')return require('./qgLeaderboard').execute(i);
 if(i.customId?.startsWith('qgclass:'))return require('./qgLeaderboard').handle(i);
 if(i.isChatInputCommand?.()&&['rankup','derank'].includes(i.commandName))return require('./qgGrades').execute(i);
 if(i.customId?.startsWith('qgg:'))return require('./qgGrades').handle(i);
 if(i.customId?.startsWith('qgx:'))return require('./qgExpel').handle(i);
 if(i.customId?.startsWith('qgref:'))return require('./qgReferent').handle(i);
 if(i.isChatInputCommand?.()&&['effectif','note','pdt','recrutement-stats'].includes(i.commandName))return require('./qgFamilyAdmin').execute(i);
 if(i.customId?.startsWith('qgf:'))return require('./qgFamilyAdmin').handle(i);
 if(i.isChatInputCommand?.()&&i.commandName==='animation')return require('./qgAnimations').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='testanim')return require('./qgAnimationLive').test(i);
 if(i.customId?.startsWith('qgal:'))return require('./qgAnimationLive').handle(i);
 if(i.customId?.startsWith('qgan:'))return require('./qgAnimations').newsHandle(i);
 if(i.customId?.startsWith('qga:'))return require('./qgAnimations').handle(i);
 if(i.isChatInputCommand?.()&&i.commandName==='cd')return require('./qgRecruitmentControl').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='user')return require('./qgUserPanel').execute(i);
 if(i.customId?.startsWith('qgu:'))return require('./qgUserPanel').handle(i);
 if(i.isChatInputCommand?.()&&i.commandName==='setup-serveur')return require('../commandes/setup-serveur').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='delc')return require('../commandes/delc').execute(i);
 if(i.isChatInputCommand?.()&&i.commandName==='sync')return require('../commandes/sync').execute(i);
 if(i.customId?.startsWith('sync:'))return require('../commandes/sync').handleComponent(i);
 if(i.customId?.startsWith('delc:'))return require('../commandes/delc').handleComponent(i);
 if(i.customId?.startsWith('qgs:'))return require('./qgSchoolSetup').handle(i);
 if(await require('./qgSupport').handle(i,saved()))return;
 if(!i.customId?.startsWith('qg:'))return i.isRepliable?.()?i.reply({content:'Cette commande n’est pas disponible ici. Utilise =aide pour consulter les fonctions du QG.',flags:MessageFlags.Ephemeral}):undefined;
 const action=i.customId.split(':')[1];
 if(action==='rename'){
  const member=await i.guild.members.fetch(i.user.id),ticketData=saved().tickets?.[i.channelId];
  if(!ticketData||!ticketStaff(member,ticketData.type))throw Error('Action réservée à l’équipe autorisée dans ce ticket.');
  const {ModalBuilder,TextInputBuilder,TextInputStyle}=require('discord.js');
  return i.showModal(new ModalBuilder().setCustomId('qg:rename-save').setTitle('Renommer le ticket').addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel('Nouveau nom').setStyle(TextInputStyle.Short).setMaxLength(80).setRequired(true))));
 }
 await i.deferReply({flags:MessageFlags.Ephemeral});
 return serial(action==='ticket'||action==='ticket-type'||action==='casino-ticket'?'ticket:'+i.user.id:'channel:'+i.channelId,async()=>{
  if(action==='casino-ticket')return ticket(i,'casino');
  if(action==='ticket')return ticket(i);
  if(action==='ticket-type')return ticket(i,i.values?.[0]);
  const t=saved().tickets?.[i.channelId],member=await i.guild.members.fetch(i.user.id);
  if(!t||parseQGTicketTopic(i.channel.topic)?.ownerId!==t.ownerId)throw Error('Ticket introuvable.');
  if(!ticketStaff(member,t.type)&&!(action==='close'&&t.ownerId===i.user.id))throw Error('Action réservée à l’équipe autorisée dans ce ticket.');
  if(action==='claim'){
   if(t.claimedBy&&t.claimedBy!==i.user.id)throw Error('Ce ticket est déjà pris en charge.');
   store(s=>{s.tickets[i.channelId].claimedBy=i.user.id;});await i.channel.send({embeds:[layout.embed('Ticket pris en charge',`<@${i.user.id}> s’occupe de ta demande.`)],allowedMentions});return i.editReply('✅ Ticket pris en charge.');
  }
  if(action==='rename-save'){const name=i.fields.getTextInputValue('name').trim().replace(/[^\p{L}\p{N}-]/gu,'-').slice(0,80);if(!name)throw Error('Nom invalide.');await i.channel.setName(name);return i.editReply('✅ Ticket renommé.');}
  if(action==='close'){
   const body=await transcript(i.channel);
   const archived=await log(i.guild,'Archive du ticket',`Auteur : <@${t.ownerId}> (${t.ownerId})\nFermé par : <@${i.user.id}>\nSalon : ${i.channel.name}`, [new AttachmentBuilder(body,{name:`ticket-${i.channelId}.txt`})]);
   if(t.type==='casino'&&!archived)throw Error('Archive non enregistrée : le ticket casino reste ouvert. Vérifie le salon des logs.');
   await i.editReply('✅ Archive enregistrée. Fermeture du ticket.');require('./qgTicketRating').request(i.client,i.channelId,{...t,label:ticketTypes[t.type]?.label}).catch(()=>{});await i.channel.delete('Ticket QG archivé');store(s=>{delete s.tickets[i.channelId];});
  }
 });
}
async function voice(oldState,newState){
 if(await serial('school-voice:'+newState.id,()=>require('./qgSchoolVoice').voice(oldState,newState,newState.client)))return;
 const s=saved(),member=newState.member;if(!member||member.user.bot)return;
 if(newState.channelId===s.channels?.createVoice&&oldState.channelId!==newState.channelId)await serial('voice:'+member.id,async()=>{
  const fresh=await newState.guild.members.fetch(member.id);if(fresh.voice.channelId!==s.channels.createVoice||!fresh.roles.cache.has(s.schoolRoles?.community||s.roles.member)&&!staff(fresh))return;
  const existing=Object.entries(saved().temporaryVoices||{}).find(([,r])=>r.ownerId===member.id);
  let ch=existing?await newState.guild.channels.fetch(existing[0]).catch(e=>{if(e.code===10003)return null;throw e;}):null;
  if(!ch){ch=await newState.guild.channels.create({name:`🔊・Vocal de ${member.displayName}`.slice(0,95),type:T.GuildVoice,parent:s.categories.voice,permissionOverwrites:layout.overwrites(newState.guild.id,newState.client.user.id,s.roles,'voice')});store(x=>{x.temporaryVoices||={};x.temporaryVoices[ch.id]={ownerId:member.id};});}
  try{await fresh.voice.setChannel(ch);}catch(e){if(ch.members.size===0){await ch.delete('Déplacement impossible');store(x=>{delete x.temporaryVoices[ch.id];});}throw e;}
 });
 if(oldState.channelId&&saved().temporaryVoices?.[oldState.channelId])await serial('cleanup:'+oldState.channelId,async()=>{
  const ch=oldState.guild.channels.cache.get(oldState.channelId);if(ch&&ch.members.size===0){await ch.delete('Vocal temporaire vide');store(x=>{delete x.temporaryVoices[ch.id];});}
 });
}
// =mv @membre | ID : déplace le membre dans le vocal de l'auteur (permission « Déplacer des membres »).
async function moveCommand(m){
 const say=content=>m.reply({content,allowedMentions:{parse:[]}});
 const id=/^=mv\s+(?:<@!?(\d{17,20})>|(\d{17,20}))\s*$/i.exec(m.content.trim());
 if(!id)return say('Utilisation : `=mv @membre` ou `=mv ID`. Le membre est déplacé dans ton salon vocal.');
 const author=await m.guild.members.fetch(m.author.id),target=await m.guild.members.fetch(id[1]||id[2]).catch(e=>{if(e.code===10007)return null;throw e;});
 const dest=author.voice.channel;
 if(!dest)return say('Rejoins d’abord un salon vocal : le membre y sera déplacé.');
 if(!target)return say('Membre introuvable sur le QG.');
 if(!target.voice.channel)return say(`<@${target.id}> n’est connecté à aucun salon vocal.`);
 if(target.voice.channelId===dest.id)return say(`<@${target.id}> est déjà dans ton salon vocal.`);
 const owner=m.author.id===config.ownerId||m.author.id===m.guild.ownerId;
 if(!owner&&!(dest.permissionsFor(author)?.has(P.MoveMembers)&&target.voice.channel.permissionsFor(author)?.has(P.MoveMembers)))return say('Il te faut la permission « Déplacer des membres » sur les deux salons vocaux.');
 const me=await m.guild.members.fetchMe();
 if(!dest.permissionsFor(me)?.has([P.MoveMembers,P.Connect])||!target.voice.channel.permissionsFor(me)?.has(P.MoveMembers))return say('Le bot n’a pas la permission de déplacer ce membre vers ton salon.');
 const from=target.voice.channelId;
 await target.voice.setChannel(dest,`=mv par ${m.author.username} (${m.author.id})`);
 await log(m.guild,'Membre déplacé',`Par : <@${m.author.id}>\nMembre : <@${target.id}>\nDe : <#${from}> → <#${dest.id}>`).catch(()=>{});
 return say(`✅ <@${target.id}> a été déplacé dans <#${dest.id}>.`);
}
async function message(m){
 await require('./qgPublicThreads').message(m);
 if(await require('./botOwnerTools').message(m))return;
 if(m.author.bot)return;
 if(await require('./qgSecurity').message(m))return;
 require('./qgInterviews').availability(m);
 await autoClaim(m).catch(e=>console.error('Prise en charge automatique :',e.code||e.message));
 require('./qgMemberMetrics').message(m);
 if(await require('./qgCommunityPolicy').message(m))return;
 if(await require('./qgSchoolGiveaways').message(m))return;
 if(await require('./qgSchoolNews').message(m))return;
 if(await require('./qgVoiceTools').message(m))return;
 if(await require('./qgOtherFamilies').command(m))return;
 if(await require('./qgGradeCount').command(m))return;
 if(await require('./qgIgRecruitment').command(m))return;
 if(await require('./qgDiagnostic').command(m))return;
 if(await require('./qgCasinoExtras').command(m))return;
 if(await require('./qgInactivity').command(m))return;
 if(await require('./qgModeration').command(m))return;
 if(await require('./qgPresence').command(m))return;
 if(await require('./qgTicketRating').command(m))return;
 if(await require('./qgBackup').command(m))return;
 if(await require('./qgSecurity').command(m))return;
 if(await require('./qgRecruitmentStats').command(m))return;
 if(/^=mv(\s|$)/i.test(m.content.trim()))return moveCommand(m);
 if(await require('./qgExpel').message(m))return;
 if(await require('./qgAccept').command(m))return;
 if(await require('./qgLevels').command(m,saved()))return;
 await require('./qgLevels').message(m,saved());
 if(m.content.trim()==='=setupqg'){
  if(m.author.id!==config.ownerId&&m.author.id!==m.guild.ownerId)return;
  return m.reply({content:'La mise à jour du QG est désormais automatique à chaque démarrage du bot. `=setupqg` est conservée comme alias historique mais ne lance plus d’installation.',allowedMentions});
 }
 if(['=aide','=help'].includes(m.content.trim()))return m.reply({content:`Lis <#${saved().channels?.commands}> pour les fonctions du QG.`,allowedMentions});
 if(m.content.startsWith('=suggestion ')){
  const s=saved(),familyAccess=s.schoolRoles?.community&&m.member.roles.cache.has(s.schoolRoles.community);
  if(!m.member.roles.cache.has(s.roles?.member)&&!familyAccess&&!staff(m.member))return;
  const text=m.content.slice(12).trim().slice(0,3500);if(!text)return;
  const ch=await m.guild.channels.fetch(s.schoolChannels?.communitySuggestions||s.channels.suggestions),sent=await ch.send({embeds:[layout.embed('Suggestion',text).setAuthor({name:m.author.username})],allowedMentions});await sent.react('👍');await sent.react('👎');if(s.schoolCommunityPolicy?.enabled){const thread=await sent.startThread({name:'Discussion de la suggestion',autoArchiveDuration:1440});const role=s.schoolRoles?.ticketsManagement;if(role)await thread.send({content:`<@&${role}> Nouvelle suggestion : ${sent.url}`,allowedMentions:{parse:[],roles:[role]}});}return m.reply({content:`✅ Suggestion publiée : ${sent.url}`,allowedMentions});
 }
 if([saved().channels?.suggestions,saved().schoolChannels?.communitySuggestions].includes(m.channelId)&&!m.content.startsWith('=')){await m.react('👍');await m.react('👎');}
}
function register(client){
 if(client.qgSystem)return;client.qgSystem=true;
 client.once(Events.ClientReady,()=>{const guild=client.guilds.cache.get(config.guildId);if(guild){require('./qgSchoolManagementBoard').refresh(guild).catch(e=>console.error('Initialisation suivi gestions :',e.code||e.message));require('./qgSchoolSeparators').syncGuild(guild).catch(e=>console.error('Synchronisation initiale des séparateurs :',e.code||e.message));}});
 const report=(e)=>console.error('QG :',e.code||e.message);
 client.on(Events.ShardDisconnect,()=>{try{require('./qgConferences').pause();}catch(e){report(e);}});
 client.on(Events.ShardResume,()=>{const g=client.guilds.cache.get(config.guildId);if(g)require('./qgConferences').recover(g).catch(report);});
 const guarded=(fn,...args)=>Promise.resolve().then(()=>fn(...args)).catch(report);
 // Route only QG events here: handlers belonging to other servers must never moderate QG members.
 // Anti-nuke : journal d'audit du QG (permission « Voir les logs du serveur » nécessaire).
 client.on(Events.GuildAuditLogEntryCreate,(entry,guild)=>{if(guild?.id===config.guildId)guarded(require('./qgSecurity').audit,entry,guild);});
 client.on(Events.UserUpdate,(_old,user)=>{const guild=client.guilds.cache.get(config.guildId),member=guild?.members.cache.get(user.id);if(member)guarded(require('./qgTagWatch').inspect,member);});
 const emit=client.emit;
 client.emit=function(event,...args){
  const first=args[0],guildId=first?.guildId||first?.guild?.id||first?.message?.guildId||args[1]?.guildId||args[1]?.guild?.id;
  if(guildId!==config.guildId)return emit.call(this,event,...args);
  if(event===Events.ChannelCreate){guarded(require('./qgVoiceStatus').created,first);guarded(require('./qgProfileCatchup').created,first);guarded(require('./qgCategoryNames').created,first);guarded(require('./qgRpStatus').reconcile,first.guild);guarded(require('./qgSeparatorPermissions').refresh,first);}
  if(event===Events.ChannelUpdate)guarded(require('./qgSeparatorPermissions').refresh,args[1]);
  if(event===Events.MessageCreate){require('./qgMessageGuard').remember(first);guarded(message,first);return true;}
  if(event===Events.InteractionCreate&&require('./journal').owns(first))return emit.call(this,event,...args);
  if(event===Events.InteractionCreate){interaction(first).catch(async e=>{report(e);const p={content:'❌ '+([50007,50278].includes(e.code)?'Message privé impossible : cette personne a fermé ses MP pour ce serveur, ou n’y est plus.':e.message),flags:MessageFlags.Ephemeral};await(first.deferred&&first.isChatInputCommand?.()&&!first.replied?first.editReply({content:p.content}):first.deferred||first.replied?first.followUp(p):first.reply(p)).catch(report);});return true;}
  if(event===Events.MessageReactionAdd||event===Events.MessageReactionRemove){guarded(()=>serial('reaction:'+args[1].id,async()=>{if(event===Events.MessageReactionAdd&&await require('./qgCommunityPolicy').reaction(first,args[1]))return;await reaction(first,args[1],event===Events.MessageReactionAdd);}));return true;}
  if(event===Events.GuildMemberAdd||event===Events.GuildMemberRemove){if(event===Events.GuildMemberAdd){require('./qgInvites').joined(first);guarded(require('./qgSecurity').joined,first);guarded(require('./qgModeration').joined,first);}guarded(memberEvent,first,event===Events.GuildMemberAdd);return true;}
  if(event===Events.VoiceStateUpdate){guarded(require('./qgConferences').voice,...args);guarded(require('./qgVoiceTools').voice,...args);guarded(require('./qgVoiceReception').voice,...args);guarded(require('./qgAnimationLive').voice,...args);guarded(require('./qgInterviews').tick,first.guild);guarded(require('./qgMemberMetrics').voice,...args);require('./qgLevels').resetVoice(first.id);guarded(voice,...args);guarded(voiceLog,...args);return true;}
  if(event===Events.GuildMemberUpdate){guarded(memberUpdate,...args);return true;}
  if(event===Events.MessageUpdate){guarded(require('./qgSecurity').message,args[1],{edited:true});guarded(require('./qgCommunityPolicy').message,args[1],true);guarded(messageChange,args[0],args[1],'edit');return true;}
  if(event===Events.MessageDelete){guarded(async()=>messageChange(first,null,'delete',await require('./qgMessageGuard').onDelete(first)));return true;}
  if(event===Events.MessageBulkDelete){guarded(async()=>messageChange(first.first(),first,'bulk',await require('./qgMessageGuard').onBulk(first,args[1])));return true;}
  if(event===Events.InviteCreate)require('./qgInvites').created(first);
  if(event===Events.InviteDelete)require('./qgInvites').removed(first);
  if(event===Events.PresenceUpdate)return true;
  return emit.call(this,event,...args);
 };
 // Aperçu d'annonce d'animation, validé en MP.
 // Présence aux réunions et avis sur les tickets : boutons en MP.
 client.on(Events.InteractionCreate,i=>{if(i.guildId)return;const mod=i.customId?.startsWith('qgmr:')?'./qgMeetingRsvp':i.customId?.startsWith('qgtr:')?'./qgTicketRating':null;if(mod)require(mod).handle(i).catch(async e=>{await(i.deferred||i.replied?i.followUp({content:'❌ '+e.message}):i.reply({content:'❌ '+e.message})).catch(report);});});
 client.on(Events.InteractionCreate,i=>{if(!i.guildId&&i.customId?.startsWith('qgan:'))require('./qgAnimations').newsHandle(i).catch(async e=>{await(i.deferred||i.replied?i.followUp({content:'❌ '+e.message}):i.reply({content:'❌ '+e.message})).catch(report);});});
 client.on(Events.InteractionCreate,i=>{if(!i.guildId&&i.customId?.startsWith('qgd:appeal'))require('./qgDiscipline').handle(i).catch(async e=>{await i.reply({content:e.message}).catch(report);});});
 client.on(Events.MessageCreate,m=>{if(!m.guildId)guarded(require('./qgSchoolApplications').directMessage,m);});
 client.once(Events.ClientReady,()=>guarded(async()=>{
  const guild=client.guilds.cache.get(config.guildId);if(!guild)return;
  await guarded(require('./qgInvites').start,guild);
  await guarded(qgLog.prime,guild,[AuditLogEvent.MemberDisconnect,AuditLogEvent.MemberMove,AuditLogEvent.MessageDelete,AuditLogEvent.MessageBulkDelete]);
  require('./qgLevels').migrate();
  await guarded(require('./qgVoiceReception').tick,guild);
  setInterval(()=>guarded(require('./qgVoiceReception').tick,guild),2000).unref();
  try{require('../utils/qgDurability').assertDurable();await require('./qgConferences').recover(guild);await require('./qgRecruitmentLive').recover(guild);await require('./qgDiscipline').recover(guild);
   setInterval(()=>guarded(require('./qgConferences').tick,guild),10000).unref();

   setInterval(()=>guarded(require('./qgDiscipline').tick,guild),60000).unref();
   setInterval(()=>guarded(async()=>{await require('./qgRecruitmentHub').install(guild);}),15000).unref();
   process.once('SIGTERM',()=>require('./qgVoiceReception').shutdown());
  }catch(e){report(e);}

  const meetingTick=async()=>{await guarded(require('./qgProfileCatchup').tick,guild);await guarded(require('./qgCommunityUpgrade').tick,guild);await guarded(require('./qgOtherFamilies').tick,guild);await guarded(require('./qgInterviews').tick,guild);await guarded(require('./qgInterviews').followups,guild);await guarded(require('./qgMeetings').tick,guild);await guarded(require('./qgWeeklyReport').tick,guild);await guarded(require('./qgBackup').tick,guild);await guarded(require('./qgSecurity').tick,guild);await guarded(require('./qgRecruitmentStats').tick,guild);await guarded(require('./qgTestPeriod').tick,guild);await guarded(require('./qgMemberOfWeek').tick,guild);await guarded(require('./qgFamilyAdmin').tick,guild);await guarded(require('./qgAnimations').tick,guild);await guarded(require('../utils/qgRoblox').tick,guild);await guarded(require('./qgReferent').tick,guild);};
  await meetingTick();setInterval(()=>guarded(meetingTick),60000).unref();
  setInterval(()=>guarded(require('./qgSupportDashboard').refresh,guild),60000).unref();
  require('./qgMemberMetrics').start(guild);
  guarded(require('./qgTagWatch').tick,guild);
  setInterval(()=>guarded(require('./qgTagWatch').tick,guild),15*60000).unref();
  setInterval(()=>guarded(require('./qgCasino').tick,guild),60000).unref();
  setInterval(()=>guarded(require('./qgCasinoAdmin').tick,guild),60000).unref();
  // Le centre de commandement est remplacé par le panel d'aide (même salon).
  setInterval(()=>guarded(require('./qgHelp').tick,guild),60000).unref();
  setInterval(()=>guarded(require('./qgIgRecruitment').tick,guild),60000).unref();
  setInterval(()=>guarded(require('./qgInactivity').tick,guild),5*60000).unref();
  setInterval(()=>guarded(require('./qgModeration').tick,guild),60000).unref();
  setInterval(()=>guarded(require('./qgMeetingRsvp').tick,guild),60000).unref();
  setInterval(()=>guarded(require('./qgTicketRating').tick,guild),5*60000).unref();
  setInterval(()=>guarded(require('./qgMonthlyRecap').tick,guild),5*60000).unref();
  // Panel SchoolRP (salon 1581474135530279032) et temps de jeu compté comme activité, toutes les 30 secondes.
  setInterval(()=>guarded(require('./qgPresence').tick,guild),30000).unref();
  setInterval(()=>guarded(require('./qgFoundation').tick,guild),60000).unref();
  setInterval(()=>guarded(require('./qgMemberMetrics').tick),60000).unref();
  // Mise à jour automatique à chaque démarrage : panneaux, rôles, effectifs, support, candidatures…
  guarded(require('./qgMaintenance').refreshAll,guild);
  await guarded(require('./qgRpStatus').ensureRole,guild,'prison');
  await guarded(require('./qgRpStatus').reconcile,guild);
  setInterval(()=>guarded(require('./qgRpStatus').reconcile,guild),60000).unref();
  setInterval(()=>guarded(require('./qgPanels').refreshManagement,guild),60000).unref();
  await require('./qgSchoolFamily').syncAbsenceRoles(guild).catch(e=>console.error('Rôle Absent :',e.code||e.name));
  setInterval(()=>guarded(require('./qgSchoolFamily').syncAbsenceRoles,guild),60000).unref();
  await require('./qgCommunityPolicy').expireBans(guild);
  setInterval(()=>guarded(require('./qgCommunityPolicy').expireBans,guild),60000).unref();
  // Structure changes are explicit and confirmed with /setup-serveur; startup only restores existing state.
  require('./qgSchoolFamily').expireAbsences();
  setInterval(()=>guarded(require('./qgSchoolFamily').expireAbsences),3600000).unref();
  await require('./qgSchoolGiveaways').resume(client,guild);
  setInterval(()=>guarded(require('./qgLevels').voice,guild,saved()),120000).unref();
  const s=saved();
  await require('./qgSchoolVoice').clean(guild);
  if(!s.schoolSetup){
   const rulesChannel=await guild.channels.fetch(s.channels.rules),rulesMessage=await rulesChannel.messages.fetch(s.panels.rules);
   const accept=rulesMessage.reactions.cache.find(r=>r.emoji.name==='✅');
   if(accept){let after;for(;;){const users=await accept.users.fetch({limit:100,...(after?{after}:{})});for(const user of users.values()){
     if(user.bot)continue;const member=await guild.members.fetch(user.id).catch(e=>{if(e.code===10007)return null;throw e;});
     if(member&&!member.roles.cache.has(s.roles.member))await member.roles.add(s.roles.member,'Règlement QG accepté pendant une interruption');
    }if(users.size<100)break;after=users.lastKey();}}
  }
  for(const id of Object.keys(saved().temporaryVoices||{})){const ch=guild.channels.cache.get(id);if(ch&&ch.members.size===0){await ch.delete('Nettoyage vocal temporaire vide après redémarrage');store(s=>{delete s.temporaryVoices[id];});}}
  setInterval(()=>guarded(stats,guild),600000).unref();
 }));
 // GuildCreate does not mutate the QG; the owner runs the preview/install command explicitly.
}
module.exports=register;module.exports.setup=(client,guild)=>require('./qgSchoolSetup').install(guild,client);module.exports._test={autoClaim,reaction,transcript,staff,stats,message,voice,interaction,ticketTypes,ticketOverwrites,parseQGTicketTopic};
