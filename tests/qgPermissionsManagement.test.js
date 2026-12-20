const {test,beforeEach,after}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const data=require('../utils/recruitmentData'),a=require('../utils/qgAdmin'),config=require('../config/qg'),{Collection,PermissionFlagsBits:P,PermissionsBitField,ChannelType:T}=require('discord.js');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'qg-perms-'));data.setDataDirectory(dir);
after(()=>fs.rmSync(dir,{recursive:true,force:true}));
beforeEach(()=>{for(const f of fs.readdirSync(dir))fs.rmSync(path.join(dir,f),{force:true});});
const apps=require('../systems/qgSchoolApplications'),status=require('../systems/qgVoiceStatus');

test('candidature de gestion : salon des responsables, ping du responsable, sans accès du candidat',async()=>{
 a.save(s=>{s.schoolRoles={rpManagement:'exec-rp',rpLead:'resp-rp',confirmed:'conf'};});
 const sent=[],created=[];
 const ch={id:apps.MANAGEMENT_CHANNEL,isTextBased:()=>true,send:async p=>{sent.push(p);return{id:'msg1'};}};
 const applicant={id:'cand',roles:{cache:new Map([['conf',{}]])}};
 const guild={id:config.guildId,channels:{fetch:async id=>id===apps.MANAGEMENT_CHANNEL?ch:null,create:async o=>{created.push(o);return{};}},members:{fetch:async()=>applicant}};
 const replies=[];
 const i={deferred:true,user:{id:'cand',username:'cand'},client:{guilds:{fetch:async()=>guild},user:{id:'bot'}},fields:{getTextInputValue:k=>'Réponse '+k},editReply:async p=>replies.push(p)};
 await apps._test.submitManagement(i,'rpManagement');
 assert.equal(created.length,0,'plus de salon privé créé (le candidat n’a aucun accès)');
 assert.equal(sent[0].content,'<@&resp-rp>');assert.deepEqual(sent[0].allowedMentions,{parse:[],roles:['resp-rp']});
 const ids=sent[0].components[0].toJSON().components.map(c=>c.custom_id);
 assert.deepEqual(ids,['qgs:management-decision:rpManagement:cand:accept','qgs:management-decision:rpManagement:cand:refuse']);
 const app=a.state().schoolManagementApplications.cand.rpManagement;
 assert.equal(app.channelId,apps.MANAGEMENT_CHANNEL);assert.equal(app.messageId,'msg1');assert.equal(app.status,'submitted');
 // Après décision : fiche verte, boutons désactivés.
 const done=apps._test.managementPayload({...app,status:'accept',updatedBy:'resp',updatedAt:Date.now()});
 assert.equal(done.embeds[0].toJSON().color,0x2ecc71);assert.ok(done.components[0].toJSON().components.every(c=>c.disabled));
 assert.equal(done.content,null);
});

test('candidature de gestion acceptée : annonce dans 1561157222032212059 avec le responsable à contacter',async()=>{
 a.save(s=>{s.schoolRoles={rpManagement:'exec-rp',rpLead:'resp-rp',confirmed:'conf'};s.schoolManagementApplications={cand:{rpManagement:{applicantId:'cand',team:'rpManagement',status:'submitted',channelId:apps.MANAGEMENT_CHANNEL,messageId:'msg1',fields:[]}}};});
 const news=[],edits=[],added=[];
 const role=id=>({id,toString:()=>id});
 const cand={id:'cand',user:{bot:false},roles:{cache:new Map([['conf',{}]]),add:async r=>added.push(r)},guild:{ownerId:'x'}};
 const resp={id:'resp',user:{bot:false},roles:{cache:new Map([['resp-rp',{}]]),highest:{comparePositionTo:()=>1}},guild:{id:config.guildId,ownerId:'x'}};
 const members=new Collection([['cand',cand],['resp',resp]]);
 const guild={id:config.guildId,ownerId:'x',members:{cache:members,fetch:async x=>x===undefined?members:members.get(typeof x==='string'?x:x.user),fetchMe:async()=>({permissions:{has:()=>true},roles:{highest:{comparePositionTo:()=>1}}})},roles:{fetch:async id=>role(id)},
  channels:{fetch:async id=>id==='1561157222032212059'?{send:async p=>news.push(p)}:null}};
 const orig=a.hierarchy;a.hierarchy=()=>{};
 try{
  await apps._test.decisionInternal({customId:'qgs:management-decision:rpManagement:cand:accept',guild,channelId:apps.MANAGEMENT_CHANNEL,message:{id:'msg1'},user:{id:'resp'},client:{users:{fetch:async()=>({send:async()=>{}})}},editReply:async p=>edits.push(p),followUp:async p=>{throw Error(p.content);}});
 }finally{a.hierarchy=orig;}
 assert.deepEqual(added,['exec-rp']);
 assert.equal(a.state().schoolManagementApplications.cand.rpManagement.status,'accept');
 assert.match(news[0].embeds[0].data.description,/Conviens d’un horaire avec <@resp>/);
 assert.deepEqual(news[0].allowedMentions.users,['cand','resp']);
 assert.equal(edits[0].embeds[0].toJSON().color,0x2ecc71);
});

function voiceChannel(name,overwrites){
 const cache=new Collection(overwrites.map(([id,type,allow,deny])=>[id,{id,type,allow:new PermissionsBitField(allow),deny:new PermissionsBitField(deny)}]));
 return{name,type:T.GuildVoice,guild:{id:'g'},client:{user:{id:'bot'}},permissionOverwrites:{cache}};
}
test('statut vocal : retiré partout sauf Direction et Responsables ; autorisé dans les bureaux',()=>{
 const allowed=new Set(['dir','resp']);
 const normal=voiceChannel('🔊・Général',[['g',0,P.SetVoiceChannelStatus,0n],['membre',0,P.SetVoiceChannelStatus|P.Connect,0n],['resp',0,0n,P.SetVoiceChannelStatus],['dir',0,P.SetVoiceChannelStatus,0n],['bot',1,P.SetVoiceChannelStatus,0n]]);
 assert.deepEqual(status._test.channelPlan(normal,allowed),[['g',null],['membre',null],['resp',null]]);
 const office=voiceChannel('🔊・Bureau Entretien 01',[['g',0,0n,P.ViewChannel],['membre',0,0n,P.SetVoiceChannelStatus]]);
 assert.ok(status._test.bureau(office));
 assert.deepEqual(status._test.channelPlan(office,allowed),[['g',true],['membre',null]]);
 const ok=voiceChannel('🔊・Bureau Aven',[['g',0,P.SetVoiceChannelStatus,0n]]);
 assert.deepEqual(status._test.channelPlan(ok,allowed),[]);
});

test('réglages manuels conservés : maintenance par séparateurs coupée une seule fois',()=>{
 a.save(s=>{s.schoolSeparatorPermissions={enabled:true};});
 assert.equal(status.preserve(),true);assert.equal(a.state().schoolSeparatorPermissions.enabled,false);
 a.save(s=>{s.schoolSeparatorPermissions.enabled=true;});
 assert.equal(status.preserve(),false);assert.equal(a.state().schoolSeparatorPermissions.enabled,true,'réactivable ensuite volontairement');
});

test('casino ouvert / fermé : seules les permissions qui changent sont modifiées, le reste réglé à la main reste',async()=>{
 const {toggle}=require('../systems/qgCasino')._test,edits=[];
 const ch={permissionOverwrites:{edit:async(id,p)=>edits.push([id,p])}};
 const open=[{id:'g',deny:[P.ViewChannel]},{id:'joueurs',allow:[P.ViewChannel,P.ReadMessageHistory],deny:[P.MentionEveryone]}];
 const closed=[{id:'g',deny:[P.ViewChannel]},{id:'joueurs',deny:[P.ViewChannel,P.Connect,P.MentionEveryone]}];
 await toggle(ch,open,closed,true,'Casino fermé');
 assert.deepEqual(edits,[['joueurs',{ViewChannel:false,ReadMessageHistory:null,Connect:false}]]);
 edits.length=0;await toggle(ch,open,closed,false,'Casino ouvert');
 assert.deepEqual(edits,[['joueurs',{ViewChannel:true,ReadMessageHistory:true,Connect:null}]]);
});

test('salon rank-up : rankup, derank de réunion et avertissements annoncés, sans motif',async()=>{
 const ann=require('../systems/qgRankAnnounce'),sent=[];
 a.save(s=>{s.schoolChannels={rankUp:'rk'};s.schoolRoles={expert:'r-exp'};});
 const member={id:'m1',roles:{cache:new Map([['r-exp',{}]])}};
 const guild={id:config.guildId,members:{fetch:async()=>member},channels:{fetch:async id=>id==='rk'?{isTextBased:()=>true,send:async p=>sent.push(p)}:null}};
 const base={result:'success',targetId:'m1',actorId:'chef',at:1,reason:'Motif privé'};
 assert.equal(await ann.fromAudit(guild,{...base,action:'rankup',before:'test',after:{grade:'confirmed'}}),true);
 assert.match(sent[0].embeds[0].data.description,/<@m1> passe \*\*Membre Confirmé\*\*\.$/);assert.equal(sent[0].content,'<@m1>');
 assert.equal(await ann.fromAudit(guild,{...base,action:'meeting.derank',after:{meetingId:'x'}}),true);
 assert.match(sent[1].embeds[0].data.title,/Derank/);assert.match(sent[1].embeds[0].data.description,/Membre Expert\*\* · décidé en réunion/);
 assert.equal(await ann.fromAudit(guild,{...base,action:'discipline',before:0,after:1}),true);
 assert.match(sent[2].embeds[0].data.description,/reçoit \*\*Avertissement 1\*\*/);
 assert.equal(await ann.fromAudit(guild,{...base,action:'discipline',before:2,after:0}),true);
 assert.match(sent[3].embeds[0].data.title,/levé/);
 // Ignorés : avertissement de réunion (déjà annoncé par la sanction), échec, autre action.
 for(const e of [{...base,action:'meeting.warn'},{...base,action:'rankup',result:'failed'},{...base,action:'note.add'}])assert.equal(await ann.fromAudit(guild,e),false);
 assert.ok(sent.every(p=>!JSON.stringify(p).includes('Motif privé')));
});

test('rattrapage rank-up : décisions de la dernière réunion, avec sa date, une seule fois',async()=>{
 const ann=require('../systems/qgRankAnnounce'),sent=[],start=Date.UTC(2026,10,10,19);
 a.save(s=>{s.schoolChannels={rankUp:'rk'};s.schoolRoles={};
  s.schoolMeetings={old:{id:'old',status:'finished',start:start-30*86400000,actions:{z:{action:'rankup'}},results:{z:{status:'done'}}},
   m1:{id:'m1',name:'Réunion',status:'finished',start,actions:{a1:{action:'rankup'},a2:{action:'warn'},a3:{action:'derank',choice:'test'},a4:{action:'rankup'}},results:{a1:{status:'done'},a2:{status:'done'},a3:{status:'done'},a4:{status:'blocked'}}}};
  s.schoolAdminHistory=[{action:'meeting.rankup',targetId:'a1',result:'success',after:{meetingId:'m1',grade:'expert'}}];
  s.discipline={cases:{c:{sourceKey:'meeting:m1:a2',level:1,before:0}}};});
 const guild={id:config.guildId,members:{fetch:async()=>null},channels:{fetch:async id=>id==='rk'?{isTextBased:()=>true,send:async p=>sent.push(p)}:null}};
 assert.match((await ann.backfill(guild)).detail,/3 annonce/);
 const texts=sent.map(p=>p.embeds[0].data.description),date=`<t:${start/1000}:D>`;
 assert.deepEqual(texts,[`<@a1> passe **Membre Expert** · décidé en réunion du ${date}.`,`<@a2> reçoit **Avertissement 1** · décidé en réunion du ${date}.`,`<@a3> passe **Membre Test** · décidé en réunion du ${date}.`]);
 assert.equal(sent[0].embeds[0].data.timestamp,new Date(start).toISOString());
 assert.match((await ann.backfill(guild)).detail,/déjà fait/);assert.equal(sent.length,3);
});

test('effectif : date à laquelle le rôle a été mis (événement, journal d’audit), sinon arrivée',async()=>{
 const since=require('../systems/qgRoleSince'),upgrade=require('../systems/qgCommunityUpgrade');
 a.save(s=>{s.schoolRoles={test:'t',rpLead:'l'};s.schoolRoleSince={};delete s.schoolRoleSinceBackfill;});
 // Journal d'audit : du plus récent au plus ancien ; le plus récent ajout est gardé.
 const entry=(id,target,role,at)=>[id,{id,targetId:target,createdTimestamp:at,changes:[{key:'$add',new:[{id:role}]}]}];
 const pages=[new Collection([entry('3','B1','t',3000),entry('2','B1','t',2000),entry('1','B2','l',1000)])];
 const guild={id:config.guildId,fetchAuditLogs:async()=>({entries:pages.shift()||new Collection()})};
 assert.match((await since.backfill(guild)).detail,/2 reprise/);
 assert.equal(since.since('B1','t'),3000);assert.equal(since.since('B2','l'),1000);
 assert.match((await since.backfill(guild)).detail,/déjà/);
 // Nouvel ajout : date de l'événement.
 const old={roles:{cache:new Map()}},neu={id:'B3',guild:{id:config.guildId},roles:{cache:new Map([['t',{}]])}};
 assert.equal(since.record(old,neu,5000),1);assert.equal(since.since('B3','t'),5000);
 const m=(id,joined,...ids)=>({id,joinedTimestamp:joined,roles:{cache:new Collection(ids.map(x=>[x,{}]))}});
 const g={roles:{cache:new Collection([['t',{id:'t',name:'Membre Test'}],['l',{id:'l',name:'Responsable RP'}]])},emojis:{cache:new Collection()}};
 const parts=upgrade._test.fullRoster(g,[m('B1',9e12,'t'),m('B3',9e12,'t'),m('B4',7000,'t')],new Map(),{details:true});
 const lines=parts.find(p=>p.title.includes('Grades')).lines[0].split('\n').slice(1);
 assert.deepEqual(lines,['-# <@B1> - <t:3:d>','-# <@B3> - <t:5:d>','-# <@B4> - <t:7:d>']);
});

test('tranche d’âge : reprise de la dernière vérification quand la fiche actuelle l’a perdue',()=>{
 const {bracket}=require('../systems/qgAgeProfiles');
 a.save(s=>{s.schoolEntryVerification={x:{stage:'profile',resetAt:1},y:{ageBracket:'13'},z:{stage:'accepted'}};
  s.schoolVerificationHistory={'x:1':{userId:'x',acceptedAt:1,ageBracket:'13'},'x:2':{userId:'x',acceptedAt:2,ageBracket:'18'},'y:1':{userId:'y',acceptedAt:1,ageBracket:'18'}};
  s.schoolAgeProfiles={z:{ageBracket:'18'}};});
 assert.equal(bracket('x'),'18','la vérification la plus récente');
 assert.equal(bracket('y'),'13','la fiche actuelle passe en premier');
 assert.equal(bracket('z'),'18','ancien rôle de vérification');
 assert.equal(bracket('inconnu'),null);
});

test('panneaux : supprimé à la main → jamais republié ; panneau des notifications retiré → message supprimé',async()=>{
 const {panels}=require('../systems/qgMaintenance'),sent=[],deleted=[];
 a.save(s=>{s.schoolChannels={rules:'c1',notifications:'c2'};s.schoolPanels={rules:{channelId:'c1',messageId:'gone'},notifications:{channelId:'c2',messageId:'n1'}};});
 const notif={id:'n1',author:{id:'bot'},delete:async()=>deleted.push('n1')};
 const ch=id=>({id,guildId:config.guildId,isTextBased:()=>true,send:async p=>{sent.push(p);return{id:'new'};},messages:{fetch:async x=>{if(typeof x==='object')return new Collection();if(x==='n1')return notif;const e=Error('Unknown Message');e.code=10008;throw e;}}});
 const guild={id:config.guildId,client:{user:{id:'bot'}},channels:{fetch:async id=>ch(id)}};
 const r=await panels(guild);
 assert.equal(sent.length,0,'aucun panneau republié');
 assert.deepEqual(deleted,['n1']);
 assert.deepEqual(Object.keys(a.state().schoolPanels),[]);
 assert.equal(a.state().schoolPanelArchives.rules.reason,'Supprimé à la main');
 assert.ok(r.notices.some(n=>/supprimé à la main/.test(n)));
});

test('panel des gestions : rôle d’exécutant puis ses membres et les places libres',async()=>{
 const panels=require('../systems/qgPanels');
 a.save(s=>{s.schoolRoles={rpManagement:'exec-rp',rpLead:'resp-rp'};s.schoolRoleBadgeEmojis={};});
 const m=(id,...r)=>({id,user:{bot:false},roles:{cache:new Map(r.map(x=>[x,{}]))}});
 const members=new Collection([['m1',m('m1','exec-rp')],['chef',m('chef','exec-rp','resp-rp')]]);
 const guild={id:config.guildId,roles:{cache:new Collection([['exec-rp',{id:'exec-rp',icon:null}]])},emojis:{cache:new Collection()},members:{cache:members,fetch:async()=>members}};
 const p=await panels.management(guild);
 const rp=p.embeds[0].toJSON().fields.find(f=>f.name.includes('Exécutant du RP'));
 assert.match(rp.value,/<@&exec-rp>\n> -# <@m1>\n> -# Place libre$/);
 assert.ok(!rp.value.includes('<@chef>'),'le responsable n’occupe pas de place');
 assert.deepEqual(p.allowedMentions,{parse:[]});
});

test('maintenance : la présentation du QG (publiée par son module) n’est ni supprimée ni republiée',async()=>{
 const {panels}=require('../systems/qgMaintenance'),deleted=[],sent=[];
 a.save(s=>{s.schoolChannels={};s.schoolPanels={communityHelp:{channelId:'pres',messageId:'p1'}};});
 const msg={id:'p1',author:{id:'bot'},delete:async()=>deleted.push('p1'),edit:async()=>{}};
 const guild={id:config.guildId,client:{user:{id:'bot'}},channels:{fetch:async()=>({id:'pres',guildId:config.guildId,isTextBased:()=>true,send:async p=>sent.push(p),messages:{fetch:async()=>msg}})}};
 await panels(guild);
 assert.deepEqual(deleted,[]);assert.equal(sent.length,0);assert.ok(a.state().schoolPanels.communityHelp);
});

test('salons de réunion : déplacés dans la catégorie, Direction et rôle famille seulement, une fois',async()=>{
 const meetings=require('../systems/qgMeetings'),{PermissionFlagsBits:P2}=require('discord.js'),edits=[];
 a.save(s=>{s.schoolRoles={creator:'dir'};s.schoolChannels={meetingChat:'chat'};s.schoolMeetings={};delete s.schoolMeetingChannels;});
 const ch=id=>({id,edit:async o=>edits.push([id,o])});
 const guild={id:config.guildId,client:{user:{id:'bot'}},channels:{fetch:async id=>id===meetings.MEETING_CATEGORY?{id}:id==='1562077941469552680'?ch(id):id==='chat'?ch('chat'):null}};
 assert.match((await meetings.setupChannels(guild)).detail,/refaits/);
 assert.deepEqual(edits.map(e=>[e[0],e[1].parent]),[['1562077941469552680',meetings.MEETING_CATEGORY],['chat',meetings.MEETING_CATEGORY]]);
 const o=edits[0][1].permissionOverwrites,find=id=>o.find(x=>x.id===id);
 assert.deepEqual(find(config.guildId).deny,[P2.ViewChannel]);
 assert.ok(find('dir').allow.includes(P2.ViewChannel));assert.ok(find('1561363081018474626').deny.includes(P2.ViewChannel),'fermé hors réunion');
 assert.match((await meetings.setupChannels(guild)).detail,/déjà/);assert.equal(edits.length,2);
});

test('vocal temporaire : réglages appliqués sur le panel, menu unique des autorisations, nom en 🌲・',async()=>{
 const vc=require('../systems/qgVoiceControls');
 assert.equal(vc.voiceName('Salon de Sakura'),'🌲・Salon de Sakura');assert.equal(vc.voiceName('🌲・ Chill'),'🌲・Chill');assert.equal(vc.voiceName('🌲 Chill'),'🌲・Chill');
 a.save(s=>{s.schoolRoles={community:'comm'};s.schoolTemporaryVoices={v1:{ownerId:'own',kind:'community',locked:false,allowed:['old']}};});
 const overw=[],deleted=[];
 const room={id:'v1',userLimit:0,isVoiceBased:()=>true,permissionOverwrites:{cache:new Collection(),edit:async(id,p)=>overw.push(id),delete:async id=>deleted.push(id)},setName:async n=>{room.name=n;}};
 const mem=(id,roles=['comm'])=>({id,user:{bot:false,tag:id},guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map(roles.map(r=>[r,{}]))},voice:{channelId:'v1'}});
 const members={own:mem('own'),new1:mem('new1'),stranger:mem('stranger',[])};
 const guild={id:config.guildId,ownerId:'x',emojis:{cache:new Collection([['5',{id:'5',name:'padlock_crown',available:true}]])},roles:{cache:new Map()},channels:{fetch:async()=>room},members:{fetch:async x=>members[typeof x==='string'?x:x.user]}};
 const calls=[];
 const i=(customId,extra={})=>({customId,guildId:config.guildId,guild,user:{id:'own'},message:{id:'panel1'},deferUpdate:async()=>calls.push('deferUpdate'),deferReply:async()=>calls.push('deferReply'),editReply:async p=>calls.push(['edit',p]),followUp:async p=>calls.push(['followUp',p.content]),...extra});
 await vc.handle(i('qgs:voice:members:v1',{values:['new1','stranger']}));
 assert.ok(calls.includes('deferUpdate')&&!calls.includes('deferReply'),'pas de copie privée du panel');
 assert.deepEqual(overw,['new1']);assert.deepEqual(deleted,['old']);
 assert.deepEqual(a.state().schoolTemporaryVoices.v1.allowed,['new1']);assert.equal(a.state().schoolTemporaryVoices.v1.panelId,'panel1');
 assert.ok(calls.some(c=>c[0]==='followUp'&&/stranger/.test(c[1])));
 const panel=calls.find(c=>c[0]==='edit')[1],json=JSON.stringify(panel.components[0].toJSON());
 assert.ok(json.includes('<:padlock_crown:5>'));assert.match(json,/"default_values":\[\{"id":"new1","type":"user"\}\]/);
 await vc.handle(i('qgs:voice-form:rename:v1',{fields:{getTextInputValue:()=>'Chill'}}));assert.equal(room.name,'🌲・Chill');
});

test('appeler un gérant : notification dans gestion requête, réponses, abus = exclusion 6 h',async()=>{
 const vc=require('../systems/qgVoiceControls');
 a.save(s=>{s.schoolRoles={};s.schoolTemporaryVoices={v1:{ownerId:'own',kind:'community',locked:false,panelId:'p1'}};});
 const sent=[],panelEdits=[];let timeout=null;
 const req={id:vc.REQUEST_CHANNEL,isTextBased:()=>true,send:async p=>{sent.push(p);return{id:'n1'};}};
 const room={id:'v1',userLimit:0,isVoiceBased:()=>true,permissionOverwrites:{cache:new Collection()},messages:{fetch:async()=>({edit:async p=>panelEdits.push(p)})}};
 const member={id:'own',user:{bot:false,tag:'own'},guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map()},voice:{channelId:'v1'},moderatable:true,timeout:async ms=>{timeout=ms;}};
 const guild={id:config.guildId,ownerId:'x',client:{user:{id:'bot'}},emojis:{cache:new Collection()},roles:{cache:new Map()},channels:{fetch:async id=>id===vc.REQUEST_CHANNEL?req:room},members:{fetch:async()=>member}};
 const base={guildId:config.guildId,guild,user:{id:'own',tag:'own'},message:{id:'p1'},deferUpdate:async()=>{},editReply:async()=>{},followUp:async()=>{},reply:async()=>{}};
 await vc.handle({...base,customId:'qgs:voice-form:call:v1',fields:{getTextInputValue:()=>'Un membre crie'}});
 assert.match(sent[0].embeds[0].data.description,/<#v1>[\s\S]*<@own>[\s\S]*Un membre crie[\s\S]*En attente/);
 const edits=[];const ans=(op,uid)=>vc.handle({...base,user:{id:uid,tag:uid},customId:`qgs:vcall:${op}:v1`,editReply:async p=>edits.push(p)});
 await ans('busy','g1');await ans('eta10','g2');
 const call=a.state().schoolTemporaryVoices.v1.call;assert.equal(call.claimedBy,'g2');assert.equal(call.eta,10);assert.deepEqual(call.unavailable,['g1']);
 assert.match(edits.at(-1).embeds[0].data.description,/<@g2> arrive dans \*\*10 min\*\*[\s\S]*Pas disponible : <@g1>/);
 assert.match(JSON.stringify(panelEdits.at(-1).components[0].toJSON()),/<@g2> arrive dans \*\*10 min\*\*.*pas disponible : <@g1>/);
 // Deuxième appel trop tôt : refusé.
 const errors=[];await vc.handle({...base,customId:'qgs:voice-form:call:v1',fields:{getTextInputValue:()=>'Encore'},followUp:async p=>errors.push(p.content)});
 assert.match(errors[0],/moins de 10 minutes/);
 await ans('abuse','g2');assert.equal(timeout,6*3600000);assert.equal(a.state().schoolTemporaryVoices.v1.call.closed,'abuse');
 assert.ok(edits.at(-1).components[0].toJSON().components.every(c=>c.disabled));
});

test('vocal temporaire : bloquer, expulser, caméra et stream, récupérer la propriété',async()=>{
 const vc=require('../systems/qgVoiceControls'),voice=require('../systems/qgSchoolVoice');
 a.save(s=>{s.schoolRoles={community:'comm'};s.schoolTemporaryVoices={v1:{ownerId:'own',kind:'community',locked:true,allowed:['ami','bad']}};});
 const edits=[],deleted=[],disc=[],sent=[];
 const members=new Collection();
 const {PermissionsBitField:PB}=require('discord.js'),sets=[];
 const room={id:'v1',userLimit:0,isVoiceBased:()=>true,members,permissionOverwrites:{cache:new Collection([['comm',{id:'comm',type:0,allow:new PB(0n),deny:new PB(0n)}]]),edit:async(id,p)=>edits.push([id,p]),delete:async id=>deleted.push(id),set:async list=>sets.push(list)},send:async p=>{sent.push(p);return{id:'np'};}};
 const mem=(id,inVoice=true)=>{const m={id,user:{bot:false,tag:id},guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map([['comm',{}]])},voice:{channelId:inVoice?'v1':null,disconnect:async()=>disc.push(id)}};if(inVoice)members.set(id,m);return m;};
 const all={own:mem('own',false),ami:mem('ami'),bad:mem('bad'),troll:mem('troll')};
 const guild={id:config.guildId,ownerId:'x',emojis:{cache:new Collection()},roles:{cache:new Map()},channels:{fetch:async()=>room,cache:new Map([['v1',room]])},members:{fetch:async x=>all[typeof x==='string'?x:x.user]}};
 const i=(customId,user='own',extra={})=>({customId,guildId:config.guildId,guild,user:{id:user},message:{id:'panel'},deferUpdate:async()=>{},editReply:async()=>{},followUp:async p=>sent.push(['err',p.content]),...extra});
 // Bloquer : déconnecté, ne peut plus entrer, retiré des autorisés.
 await vc.handle(i('qgs:voice:blocked:v1','own',{values:['bad']}));
 assert.deepEqual(edits.at(-1),['bad',{Connect:false}]);assert.ok(disc.includes('bad'));
 assert.deepEqual(a.state().schoolTemporaryVoices.v1.blocked,['bad']);assert.deepEqual(a.state().schoolTemporaryVoices.v1.allowed,['ami']);
 // Expulser (vocal privé) : déconnecté et autorisation retirée.
 await vc.handle(i('qgs:voice:kick:v1','own',{values:['ami']}));
 assert.ok(disc.includes('ami'));assert.ok(deleted.includes('ami'));assert.deepEqual(a.state().schoolTemporaryVoices.v1.allowed,[]);
 // Caméra et stream désactivés pour tous sauf le propriétaire.
 await vc.handle(i('qgs:voice:stream-off:v1'));
 const {PermissionFlagsBits:PF}=require('discord.js'),list=sets.at(-1),o=id=>list.find(x=>x.id===id);
 assert.equal(sets.length,1,'une seule requête');
 assert.ok(o(config.guildId).deny&PF.Stream);assert.ok(o('comm').deny&PF.Stream);assert.ok(o('own').allow&PF.Stream);assert.equal(o('own').type,1);
 assert.equal(a.state().schoolTemporaryVoices.v1.noStream,true);
 // Récupérer : refusé tant que le propriétaire n'est pas parti depuis 5 minutes.
 await vc.handle(i('qgs:voice:claim:v1','troll'));assert.match(sent.at(-1)[1],/quitté le vocal depuis 5 minutes/);
 // Le propriétaire quitte la voc : l'absence est notée ; après 5 minutes, un membre présent récupère.
 await voice.voice({channelId:'v1',guild,member:all.own},{channelId:null,guild,member:all.own},{user:{id:'bot'}});
 assert.ok(a.state().schoolTemporaryVoices.v1.ownerLeftAt);
 a.save(s=>{s.schoolTemporaryVoices.v1.ownerLeftAt=Date.now()-6*60000;});
 await vc.handle(i('qgs:voice:claim:v1','troll'));
 assert.equal(a.state().schoolTemporaryVoices.v1.ownerId,'troll');assert.equal(a.state().schoolTemporaryVoices.v1.ownerLeftAt,undefined);
});

test('appel d’un gérant : mention des rôles Directeur et Superviseur',async()=>{
 const vc=require('../systems/qgVoiceControls');
 const roles=new Collection([['r1',{id:'r1',name:'👔・Directeur',managed:false}],['r2',{id:'r2',name:'Superviseur',managed:false}],['r3',{id:'r3',name:'✦・DIRECTION',managed:false}],['r4',{id:'r4',name:'Membre',managed:false}]]);
 assert.deepEqual(vc._test.callRoles({roles:{cache:roles}}),['r1','r2']);
 a.save(s=>{s.schoolRoles={};s.schoolTemporaryVoices={v1:{ownerId:'own',kind:'community',locked:false}};});
 const sent=[];const req={isTextBased:()=>true,send:async p=>{sent.push(p);return{id:'n1'};}};
 const member={id:'own',user:{bot:false,tag:'own'},guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map()},voice:{channelId:'v1'}};
 const room={id:'v1',userLimit:0,isVoiceBased:()=>true,permissionOverwrites:{cache:new Collection()}};
 const guild={id:config.guildId,ownerId:'x',emojis:{cache:new Collection()},roles:{cache:roles},channels:{fetch:async id=>id===vc.REQUEST_CHANNEL?req:room},members:{fetch:async()=>member}};
 await vc.handle({customId:'qgs:voice-form:call:v1',guildId:config.guildId,guild,user:{id:'own'},message:{id:'p'},fields:{getTextInputValue:()=>'Bruit'},deferUpdate:async()=>{},editReply:async()=>{},followUp:async()=>{}});
 assert.equal(sent[0].content,'<@&r1> <@&r2>');assert.deepEqual(sent[0].allowedMentions,{parse:[],roles:['r1','r2']});
});

test('vocaux déjà ouverts : ancien panel remplacé, panel récent actualisé ; actions mises en file',async()=>{
 const vc=require('../systems/qgVoiceControls'),{MessageFlags:F,MessageFlagsBitField}=require('discord.js');
 a.save(s=>{s.schoolRoles={};s.schoolTemporaryVoices={old:{ownerId:'o',kind:'community'},fresh:{ownerId:'o',kind:'community',panelId:'pf'}};});
 const deleted=[],sent=[],edited=[];
 const oldMsg={author:{id:'bot'},components:[{toJSON:()=>({components:[{custom_id:'qgs:voice:rename:old'}]})}],delete:async()=>deleted.push('oldpanel')};
 const freshMsg={flags:new MessageFlagsBitField(F.IsComponentsV2),components:vc.controls('fresh',{ownerId:'o'}).components,edit:async()=>edited.push('pf')};
 const room=id=>({id,userLimit:0,isVoiceBased:()=>true,send:async p=>{sent.push(id);return{id:'new'};},messages:{fetch:async x=>typeof x==='object'?new Collection([['m',oldMsg]]):x==='pf'?freshMsg:null}});
 const guild={id:config.guildId,client:{user:{id:'bot'}},emojis:{cache:new Collection()},channels:{fetch:async id=>room(id)}};
 assert.match((await vc.refreshAll(guild)).detail,/1 actualisé\(s\), 1 remplacé\(s\)/);
 assert.deepEqual(deleted,['oldpanel']);assert.deepEqual(sent,['old']);assert.deepEqual(edited,['pf']);
 assert.equal(a.state().schoolTemporaryVoices.old.panelId,'new');
});

test('panel du vocal : deux actions rapprochées passent l’une après l’autre, sans refus',async()=>{
 const vc=require('../systems/qgVoiceControls');
 a.save(s=>{s.schoolRoles={community:'comm'};s.schoolTemporaryVoices={v1:{ownerId:'own',kind:'community',locked:false}};});
 const room={id:'v1',userLimit:0,isVoiceBased:()=>true,permissionOverwrites:{cache:new Collection(),edit:async()=>{},set:async()=>{await new Promise(r=>setTimeout(r,30));},delete:async()=>{}},setUserLimit:async n=>{room.userLimit=n;}};
 const own={id:'own',user:{bot:false,tag:'own'},guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map([['comm',{}]])},voice:{channelId:'v1'}};
 const guild={id:config.guildId,ownerId:'x',emojis:{cache:new Collection()},roles:{cache:new Map()},channels:{fetch:async()=>room},members:{fetch:async()=>own}};
 const errors=[],edits=[];
 const i=(customId,extra)=>({customId,guildId:config.guildId,guild,user:{id:'own'},message:{id:'p'},deferUpdate:async()=>{},editReply:async()=>edits.push(customId),followUp:async p=>errors.push(p.content),...extra});
 await Promise.all([vc.handle(i('qgs:voice:lock:v1')),vc.handle(i('qgs:voice-form:limit:v1',{fields:{getTextInputValue:()=>'5'}}))]);
 assert.deepEqual(errors,[]);assert.equal(edits.length,2);assert.equal(room.userLimit,5);assert.equal(a.state().schoolTemporaryVoices.v1.locked,true);
});

test('panel du vocal : panel impossible à modifier remplacé par un neuf ; erreur toujours signalée',async()=>{
 const vc=require('../systems/qgVoiceControls');
 a.save(s=>{s.schoolRoles={};s.schoolTemporaryVoices={v1:{ownerId:'own',kind:'community',locked:false}};});
 const sent=[],deleted=[],notes=[];
 const room={id:'v1',userLimit:0,isVoiceBased:()=>true,permissionOverwrites:{cache:new Collection(),edit:async()=>{},set:async()=>{}},send:async p=>{sent.push(p);return{id:'np'};}};
 const own={id:'own',user:{bot:false,tag:'own'},guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map()},voice:{channelId:'v1'}};
 const guild={id:config.guildId,ownerId:'x',emojis:{cache:new Collection()},roles:{cache:new Map()},channels:{fetch:async()=>room},members:{fetch:async()=>own}};
 const base={guildId:config.guildId,guild,user:{id:'own'},deferUpdate:async()=>{},followUp:async p=>notes.push(p.content)};
 await vc.handle({...base,customId:'qgs:voice:lock:v1',message:{id:'oldpanel',delete:async()=>deleted.push('oldpanel')},editReply:async()=>{throw Object.assign(Error('Cannot edit'),{code:50035});}});
 assert.equal(sent.length,1);assert.deepEqual(deleted,['oldpanel']);assert.equal(a.state().schoolTemporaryVoices.v1.panelId,'np');assert.deepEqual(notes,[]);
 // Erreur réelle : message privé à l’utilisateur.
 room.isVoiceBased=()=>false;
 await vc.handle({...base,customId:'qgs:voice:unlock:v1',message:{id:'np'},editReply:async()=>{}});
 assert.match(notes.at(-1),/n’existe plus/);
});

test('XP vocal : 15 XP, +10 en stream ou caméra, plafond 800 ; /profil compte depuis l’arrivée dans la famille',()=>{
 const levels=require('../systems/qgLevels');
 fs.rmSync(path.join(dir,'qgXp.json'),{force:true});
 assert.equal(levels.award('a','voice',1e12),15);
 assert.equal(levels.award('b','voice',1e12,null,{stream:true}),25);
 // Plafond vocal de 800 XP par jour.
 let t=1e12,total=0;for(let n=0;n<60;n++){t+=120000;total+=levels.award('c','voice',t,null,{stream:true});}
 assert.equal(total,800);
 // Profil : ancienneté depuis l’entrée dans la famille, pas depuis l’arrivée sur le serveur.
 const now=Date.UTC(2026,10,24);
 a.save(s=>{s.schoolFamilyMembership={m:{active:true,joinedAt:now-3*86400000}};});
 assert.equal(require('../systems/qgCommunityUpgrade').arrival('m'),now-3*86400000);
});

test('=test, =confirmé… : membres et nombre par grade ; =grades : tous les grades',()=>{
 const gc=require('../systems/qgGradeCount');
 assert.equal(gc._test.parse('=test'),'test');assert.equal(gc._test.parse('=Confirmé'),'confirmed');assert.equal(gc._test.parse('=confirme'),'confirmed');
 assert.equal(gc._test.parse('=prestigieux'),'prestigious');assert.equal(gc._test.parse('=grades'),'all');assert.equal(gc._test.parse('=clear 5'),null);assert.equal(gc._test.parse('=autre'),null);
 a.save(s=>{s.schoolRoles={test:'rt',confirmed:'rc'};s.schoolRoleSince={m1:{rt:2000},m2:{rt:1000}};});
 const m=(id,...r)=>({id,user:{bot:false},roles:{cache:new Map(r.map(x=>[x,{}]))}});
 const members=new Collection([['m1',m('m1','rt')],['m2',m('m2','rt')],['m3',m('m3','rc')]]);
 const e=gc._test.payload({},members,'test').toJSON();
 assert.equal(e.title,'🎖️ Membre Test · 2');assert.match(e.description,/<@&rt> — \*\*2\*\* membres\n\n-# <@m2> - <t:1:d>\n-# <@m1> - <t:2:d>/);
 const all=gc._test.payload({},members,'all').toJSON().description;
 assert.match(all,/<@&rc> — \*\*1\*\* membre\n<@&rt> — \*\*2\*\* membres/);assert.match(all,/Total : 3 membres/);
});

test('Recrutement IG : =ig note un joueur Roblox, suivi jusqu’à l’acceptation, MP à l’exécutant, stats',async()=>{
 const ig=require('../systems/qgIgRecruitment');
 a.save(s=>{s.schoolRoles={igRecruitmentManagement:'exec-ig'};s.schoolIgRecruits={};s.schoolEntryVerification={};s.schoolFamilyRecruitment={};s.schoolFamilyMembership={};});
 const http=async(url,o)=>({ok:true,json:async()=>({data:JSON.parse(o.body).usernames[0]==='Inconnu'?[]:[{id:777,name:'CoolPlayer'}]})});
 assert.deepEqual(await ig._test.resolve('coolplayer',http),{id:'777',name:'CoolPlayer'});
 // Note directe (sans réseau) puis suivi.
 a.save(s=>{s.schoolIgRecruits={'777':{robloxId:'777',robloxName:'CoolPlayer',by:'exec',at:1000}};});
 const dms=[];const guild={client:{users:{fetch:async()=>({send:async p=>dms.push(p.embeds[0].data.description)})}}};
 assert.equal(await ig.sync(guild,{now:2000}),0);
 a.save(s=>{s.schoolEntryVerification={disc1:{robloxId:'777'}};});
 assert.equal(await ig.sync(guild,{now:3000}),1);assert.equal(a.state().schoolIgRecruits['777'].discordId,'disc1');assert.match(dms[0],/arrivée sur le Discord : <@disc1>/);
 a.save(s=>{s.schoolFamilyRecruitment={disc1:{submittedAt:4000,status:'submitted'}};});
 await ig.sync(guild,{now:5000});assert.equal(a.state().schoolIgRecruits['777'].appliedAt,4000);
 a.save(s=>{s.schoolFamilyMembership={disc1:{active:true,joinedAt:6000}};});
 await ig.sync(guild,{now:7000});assert.equal(a.state().schoolIgRecruits['777'].acceptedAt,6000);assert.match(dms.at(-1),/acceptée dans la famille/);
 const st=ig.stats(7,8000).toJSON().description;
 assert.match(st,/\*\*1\*\* joueur abordé · \*\*1\*\* sur le Discord · \*\*1\*\* candidature · \*\*1\*\* accepté/);assert.match(st,/<@exec> — 1 abordé/);
 // Doublon refusé ; commande réservée au pôle.
 const replies=[];const m=(id,roles,content)=>({guildId:config.guildId,content,author:{id,bot:false},member:{id,guild:{id:config.guildId,ownerId:'x'},roles:{cache:new Map(roles.map(r=>[r,{}]))}},guild:{id:config.guildId},reply:async p=>replies.push(p.content||p.embeds?.[0]?.data?.description)});
 await ig.command(m('other',[],'=ig CoolPlayer'));assert.match(replies.at(-1),/réservée au pôle/);
 const realFetch=global.fetch;global.fetch=http;
 try{a.save(s=>{s.schoolIgRecruits['777'].at=Date.now();});await ig.command(m('exec2',['exec-ig'],'=ig CoolPlayer'));assert.match(replies.at(-1),/déjà été noté par <@exec>/);
  await ig.command(m('exec2',['exec-ig'],'=ig Inconnu'));assert.match(replies.at(-1),/Aucun compte Roblox/);}
 finally{global.fetch=realFetch;}
});

test('=diagnostic : permissions, rôles au-dessus du bot, rôles non mentionnables, salons introuvables',async()=>{
 const diag=require('../systems/qgDiagnostic'),{PermissionsBitField:PB,PermissionFlagsBits:PF}=require('discord.js');
 a.save(s=>{s.schoolRoles={test:'rt',confirmed:'rc',recruitmentLead:'rl'};s.schoolChannels={rankUp:'rk',old:'123456789012345678'};delete s.schoolBackupChannelId;});
 const role=(id,pos,mentionable=true)=>({id,position:pos,mentionable});
 const roles=new Collection([['rt',role('rt',1)],['rc',role('rc',9)],['rl',role('rl',2,false)],['1561363081018474626',role('1561363081018474626',1,true)]]);
 const me={permissions:new PB(PF.ManageRoles|PF.ManageChannels),roles:{highest:{comparePositionTo:r=>5-r.position}}};
 const okText={type:0,permissionsFor:()=>new PB(PF.ViewChannel|PF.SendMessages|PF.EmbedLinks|PF.ReadMessageHistory)};
 const cache=new Collection([['rk',okText]]);
 const guild={members:{fetchMe:async()=>me},roles:{cache},channels:{cache,fetch:async id=>cache.get(id)||null}};
 guild.roles={cache:roles};
 const r=await diag.report(guild),all=r.problems.join('\n');
 assert.match(all,/Permissions du bot manquantes.*Expulser des membres/);
 assert.match(all,/Rôles au-dessus du rôle du bot.*<@&rc>/);assert.ok(!/<@&rt>/.test(all.split('\n').find(l=>/au-dessus/.test(l))));
 assert.match(all,/Rôles non mentionnables.*<@&rl>/);
 assert.match(all,/Journal de la direction\*\* : salon introuvable/);
 assert.match(all,/Salons de la configuration supprimés.*`old`/);
 assert.ok(r.ok.some(o=>/Salons utilisés/.test(o))===false);
 assert.match(diag.payload(r).toJSON().title,/points? à corriger/);
});

test('Roblox : grades de la communauté selon le grade, la gestion (après une semaine) et le recrutement',()=>{
 const rbx=require('../utils/qgRoblox'),day=86400000,now=100*day;
 a.save(s=>{s.schoolRoles={confirmed:'rc',test:'rt',expert:'re',prestigious:'rp',senior:'rs',rpManagement:'exec',rpLead:'lead',recruitmentManagement:'rec',igRecruitmentManagement:'ig'};
  s.schoolRoleSince={nouveau:{exec:now-2*day},ancien:{exec:now-8*day},mixte:{exec:now-30*day,rec:now-2*day}};});
 const m=(id,...r)=>({id,roles:{cache:new Map(r.map(x=>[x,{}]))}}),t=(id,...r)=>rbx.target(m(id,...r),now);
 assert.equal(t('x','rc'),'confirmed');
 for(const grade of ['re','rp','rs'])assert.equal(t('x',grade),'expert');
 assert.equal(t('x','rc','re'),'expert','le grade le plus haut compte');
 assert.equal(t('nouveau','rc','exec'),'confirmed','moins d’une semaine : sans gestion');
 assert.equal(rbx.target(m('nouveau','rc','exec'),now+6*day),'confirmedManagement');
 assert.equal(t('ancien','rc','exec'),'confirmedManagement');assert.equal(t('ancien','re','exec'),'expertManagement');
 assert.equal(t('inconnu','re','lead'),'expertManagement','responsable, date inconnue : immédiat');
 assert.equal(t('inconnu','rc','rec'),'confirmedRecruiter');assert.equal(t('inconnu','re','ig'),'expertRecruiter');
 assert.equal(t('mixte','re','exec','rec'),'expertManagement','recruteur depuis peu : gestion seulement');
 assert.equal(rbx.target(m('mixte','re','exec','rec'),now+6*day),'expertRecruiter');
 assert.equal(t('inconnu','rt','exec'),null,'Membre Test : en attente');
});

test('Roblox : rang trouvé par identifiant même renommé, Manager et Fondateur intouchables',async()=>{
 const rbx=require('../utils/qgRoblox'),nob=require('noblox.js'),old={...nob},cookie=process.env.ROBLOX_COOKIE,set=[];
 const ranks={1:3,2:9,3:10};
 Object.assign(nob,{setCookie:async()=>({}),getRoles:async()=>[{id:929272006,name:'Nom changé',rank:8},{id:916428040,name:'Membre confirmé',rank:3}],getRankInGroup:async(g,u)=>ranks[u],setRank:async(g,u,r)=>{set.push([u,r]);}});
 process.env.ROBLOX_COOKIE='c';
 a.save(s=>{s.schoolRoles={expert:'re',recruitmentManagement:'rec'};s.schoolRoleSince={};s.schoolEntryVerification={u1:{robloxId:'1'},u2:{robloxId:'2'},u3:{robloxId:'3'}};});
 const m=id=>({id,guild:{id:config.guildId},user:{bot:false,username:id},roles:{cache:new Map([['re',{}],['rec',{}]])}});
 try{
  assert.equal((await rbx.sync(m('u1'))).status,'synced');
  assert.equal((await rbx.sync(m('u2'))).status,'protected');assert.equal((await rbx.sync(m('u3'))).status,'protected');
  assert.deepEqual(set,[[1,8]]);
 }finally{Object.assign(nob,old);if(cookie===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=cookie;}
});

test('casino : jackpot alimenté par les pertes, duel atomique, classement de la semaine',()=>{
 const st=require('../utils/casinoStore').createStore('qgCasinoTest',{currency:'jetons'});
 fs.rmSync(path.join(dir,'qgCasinoTest.json'),{force:true});
 assert.equal(st.jackpot(),st.JACKPOT_BASE);
 // Une partie de roulette perdue verse 5 % de la mise dans la cagnotte.
 let lost=false;for(let n=0;n<40&&!lost;n++){const r=st.start('j1','roulette',100,'0','t'+n);lost=r.last.payout===0;}
 assert.ok(lost);assert.ok(st.jackpot()>=st.JACKPOT_BASE+5);
 // Duel : mises débitées, le gagnant prend tout, une seule fois par jeton.
 const before={a:st.snapshot('a').balance,b:st.snapshot('b').balance};
 const res=st.duel('a','b',200,'d1');
 assert.equal(st.snapshot(res.winner).balance,before[res.winner]+200);assert.equal(st.snapshot(res.loser).balance,before[res.loser]-200);
 assert.throws(()=>st.duel('a','b',200,'d1'),/déjà été joué/);
 assert.throws(()=>st.duel('a','a',200),/soi-même/);
 assert.throws(()=>st.duel('a','b',999999),/Mise/);
 const week=st.weekly().filter(([id])=>['a','b'].includes(id));assert.equal(week[0][0],res.winner);assert.equal(week[0][1].net,200);
});

test('roi du casino : le lundi à 10 h, meilleur gain net de la semaine passée, rôle et annonce une fois',async()=>{
 const extras=require('../systems/qgCasinoExtras'),games=require('../systems/qgCasinoGames');
 const monday=Date.UTC(2026,11,14,9,30);// lundi 10 h 30 à Paris
 const last=games.store.weekKey(monday-7*86400000);
 fs.rmSync(path.join(dir,'qgCasino.json'),{force:true});
 data.update('qgCasino',s=>{s.accounts={w:{balance:1500,history:[],used:[],week:{key:last,net:500,played:4}},l:{balance:500,history:[],used:[],week:{key:last,net:-500,played:4}}};s.jackpotWins=[{id:'w',amount:7000,at:1}];});
 a.save(s=>{s.schoolRoles={casinoKing:'king'};s.schoolChannels={casinoHome:'home',casinoBoard:'board'};delete s.schoolCasinoKing;});
 const sent=[],added=[],removed=[];
 const old={id:'old',roles:{remove:async()=>removed.push('old')}};
 const role={id:'king',members:new Map([['old',old]])};
 const ch=id=>({isTextBased:()=>true,send:async p=>sent.push([id,p])});
 const guild={id:config.guildId,roles:{cache:new Map([['king',role]]),fetch:async()=>role},channels:{fetch:async id=>ch(id)},members:{fetch:async()=>({roles:{add:async()=>added.push('w')}})}};
 await extras.tick(guild,{now:monday});
 assert.match(sent[0][1].embeds[0].data.description,/<@w> aligne trois 7 et remporte le jackpot de \*\*7[\s  ]000 jetons\*\*/);
 assert.equal(sent[1][0],'board');assert.match(sent[1][1].embeds[0].data.description,/<@w> termine la semaine avec \*\*\+500 jetons\*\*/);
 assert.deepEqual(added,['w']);assert.deepEqual(removed,['old']);
 await extras.tick(guild,{now:monday+3600000});assert.equal(sent.length,2,'une seule fois par semaine');
});

test('Recrutement IG : rôle existant reconnu (pluriel compris), doublon du bot remplacé puis supprimé, jamais recréé',async()=>{
 const up=require('../systems/qgCommunityUpgrade');
 a.save(s=>{s.schoolRoles={igRecruitmentManagement:'dup'};});
 const deleted=[],added=[];
 const role=(id,name)=>({id,name,managed:false,delete:async()=>{deleted.push(id);roles.delete(id);}});
 const roles=new Collection([['real',role('real','👮・Exécutant des Recrutements IG')],['dup',role('dup','🎮・Exécutant Recrutement IG')],['other',role('other','Exécutant des Recrutements')]]);
 const holder={id:'m1',user:{bot:false},roles:{cache:new Map([['dup',{}]]),add:async r=>added.push(r.id)}};
 const members=new Collection([['m1',holder]]);
 const guild={roles:{cache:roles},members:{cache:members,fetch:async()=>members}};
 await up.igRoles(guild);
 assert.equal(a.state().schoolRoles.igRecruitmentManagement,'real');
 assert.deepEqual(added,['real']);assert.deepEqual(deleted,['dup']);
 // Responsable absent : rien n'est créé.
 assert.equal(a.state().schoolRoles.igRecruitmentLead,undefined);
});

test('Recrutement IG : identifiants des rôles donnés par la direction, doublons du bot supprimés',async()=>{
 const up=require('../systems/qgCommunityUpgrade'),ids=up.IG_ROLE_IDS;
 a.save(s=>{s.schoolRoles={igRecruitmentManagement:'dupE',igRecruitmentLead:'dupR'};});
 const deleted=[];const role=(id,name)=>({id,name,managed:false,delete:async()=>{deleted.push(id);roles.delete(id);}});
 const roles=new Collection([[ids.igRecruitmentManagement,role(ids.igRecruitmentManagement,'Nom quelconque')],[ids.igRecruitmentLead,role(ids.igRecruitmentLead,'Autre nom')],['dupE',role('dupE','🎮・Exécutant Recrutement IG')],['dupR',role('dupR','🎮・Responsable Recrutement IG')]]);
 const members=new Collection();
 await up.igRoles({roles:{cache:roles},members:{cache:members,fetch:async()=>members}});
 assert.equal(a.state().schoolRoles.igRecruitmentManagement,'1579281810658173143');assert.equal(a.state().schoolRoles.igRecruitmentLead,'1579281923505913936');
 assert.deepEqual(deleted.sort(),['dupE','dupR']);
});

test('inactivité : ni message ni vocal depuis 7 jours, absences exclues, alerte une fois par période',async()=>{
 const ina=require('../systems/qgInactivity');
 const now=Date.UTC(2026,11,20,18);// 19 h à Paris
 const day=k=>({[k]:{messages:1,voiceMs:0}});
 a.save(s=>{s.schoolRoles={test:'rt'};s.schoolActivityStartedAt=Date.UTC(2026,10,1);
  s.schoolDailyActivity={actif:day('2026-12-19'),dormeur:day('2026-12-05'),absent:day('2026-12-01'),vocal:{'2026-12-06':{messages:0,voiceMs:60000}}};
  s.schoolAbsences={x:{memberId:'absent',status:'active',start:Date.UTC(2026,11,1),end:Date.UTC(2026,11,30)}};
  delete s.schoolInactivityReport;delete s.schoolInactivity;});
 const m=id=>({id,user:{bot:false},roles:{cache:new Map([['rt',{}],['1561363081018474626',{}]])}});
 const members=new Collection(['actif','dormeur','absent','vocal','nouveau'].map(id=>[id,m(id)]));
 const all=ina.list(members,{now});
 assert.deepEqual(all.map(x=>[x.id,x.days,x.absent]),[['nouveau',49,false],['absent',19,true],['dormeur',15,false],['vocal',14,false]]);
 const sent=[];const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async()=>({send:async p=>sent.push(p)})}};
 assert.equal(await ina.tick(guild,{now}),3);
 const text=sent[0].embeds[0].data.description;assert.match(text,/<@dormeur> · Membre Test · \*\*15 j\*\*/);assert.ok(!text.includes('<@absent>'));assert.ok(!text.includes('<@actif>'));
 // Le lendemain : déjà signalés, pas de nouvelle alerte.
 assert.equal(await ina.tick(guild,{now:now+86400000}),0);
 // Reprise puis nouvelle inactivité : signalé à nouveau.
 a.save(s=>{s.schoolDailyActivity.dormeur={'2026-12-21':{messages:2,voiceMs:0}};});
 // 9 jours plus tard : dormeur (nouvelle période) et actif (inactif depuis le 19) sont signalés.
 assert.equal(await ina.tick(guild,{now:now+9*86400000}),2);assert.match(sent.at(-1).embeds[0].data.description,/<@dormeur>[sS]*|<@actif>/);
});

test('rôle Absent : retiré à la fin de l’absence, même pour un membre pas en mémoire, malgré une erreur sur un autre',async()=>{
 const fam=require('../systems/qgSchoolFamily'),day=86400000,now=Date.now();
 a.save(s=>{s.schoolRoles={absent:'abs'};s.schoolAbsences={
  fini:{memberId:'fini',status:'active',start:now-10*day,end:now-2*day},
  encours:{memberId:'encours',status:'active',start:now-day,end:now+3*day}};});
 const removed=[],added=[];
 const mem=(id,has,fail=false)=>({id,roles:{cache:new Map(has?[['abs',{}]]:[]),add:async()=>added.push(id),remove:async()=>{if(fail)throw Error('boom');removed.push(id);}}});
 // « oublie » a le rôle sans absence ; « casse » provoque une erreur.
 const members=new Collection([['casse',mem('casse',true,true)],['fini',mem('fini',true)],['encours',mem('encours',false)],['oublie',mem('oublie',true)]]);
 const guild={id:config.guildId,roles:{fetch:async()=>({id:'abs',editable:true,members:new Map()})},members:{cache:members,fetch:async x=>x===undefined?members:members.get(x)}};
 await fam.syncAbsenceRoles(guild);
 assert.deepEqual(removed.sort(),['fini','oublie']);assert.deepEqual(added,['encours']);
 assert.equal(a.state().schoolAbsences.fini.status,'ended');
});

test('=enjeu : présences Roblox (jeton CSRF), SchoolRP en tête, autres jeux, en ligne',async()=>{
 const pr=require('../systems/qgPresence');
 const calls=[];const http=async(url,o)=>{calls.push(o.headers['x-csrf-token']||null);if(!o.headers['x-csrf-token']&&process.env.ROBLOX_COOKIE)return{status:403,ok:false,headers:{get:()=>'tok'}};
  return{ok:true,status:200,json:async()=>({userPresences:[{userId:1,userPresenceType:2,lastLocation:'School RP 🏫'},{userId:2,userPresenceType:2,lastLocation:'Brookhaven'},{userId:3,userPresenceType:1},{userId:4,userPresenceType:0}]})};};
 const old=process.env.ROBLOX_COOKIE;process.env.ROBLOX_COOKIE='c';
 try{const list=await pr._test.presences(['1','2','3','4'],http);assert.equal(list.length,4);assert.deepEqual(calls,[null,'tok']);
  const members=new Map([['a',{}],['b',{}],['c',{}]]);
  const g=pr._test.group(list.map((p,n)=>({...p,discordId:['a','b','c','d'][n]})),members);
  assert.deepEqual(g,{school:['<@a>'],game:['<@b> · Brookhaven'],hidden:[],online:['<@c>']});
  assert.match(pr._test.payload(g).toJSON().description,/🏫 Sur SchoolRP \(1\)\*\*\n<@a>/);}
 finally{if(old===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=old;}
});

test('présence aux réunions : MP aux membres, réponse modifiable, résumé sur la fiche du journal',async()=>{
 const rsvp=require('../systems/qgMeetingRsvp'),now=Date.now();
 a.save(s=>{s.schoolRoles={test:'rt'};s.schoolMeetings={m1:{id:'m1',name:'Réunion mensuelle',eventId:'ev',status:'waiting',start:now+2*86400000,duration:60}};});
 const sent=[];const m=id=>({id,user:{bot:false},roles:{cache:new Map([['1561363081018474626',{}]])},send:async p=>sent.push([id,p])});
 const members=new Collection([['a',m('a')],['b',m('b')],['c',m('c')]]);
 const guild={id:config.guildId,members:{cache:members,fetch:async()=>members}};
 assert.equal(await rsvp.tick(guild,{now}),3);assert.equal(await rsvp.tick(guild,{now}),0,'une seule fois par membre');
 assert.deepEqual(sent[0][1].components[0].toJSON().components.map(c=>c.custom_id),['qgmr:m1:yes','qgmr:m1:no','qgmr:m1:maybe']);
 const updates=[];const click=(user,ans)=>rsvp.handle({customId:`qgmr:m1:${ans}`,user:{id:user},client:{guilds:{cache:new Map()}},update:async p=>updates.push(p),reply:async()=>{}});
 await click('a','yes');await click('b','no');await click('b','maybe');
 assert.match(updates.at(-1).embeds[0].data.description,/Ta réponse : \*\*❔ Peut-être\*\*/);
 const sum=rsvp.summary(require('../systems/qgMeetings').get('m1'));
 assert.match(sum,/✅ 1 · ❔ 1 · ❌ 0 · sans réponse 1/);assert.match(sum,/❔ Peut-être : <@b>/);
 const sheet=require('../systems/qgDirectionJournal')._test.meetingPayloads(require('../systems/qgMeetings').get('m1'))[0].embeds[0].data.description;
 assert.match(sheet,/📋 Présence/);
});

test('avis sur les tickets : MP à la fermeture, note 1 à 5 une fois, moyennes par membre de l’équipe',async()=>{
 const tr=require('../systems/qgTicketRating'),now=Date.now();
 a.save(s=>{s.schoolTicketRatings={};});
 const dms=[];const client={users:{fetch:async()=>({send:async p=>{dms.push(p);return{};}})}};
 assert.equal(await tr.request(client,'t1',{ownerId:'u1',claimedBy:'s1',type:'questions',label:'Questions/Aide'},{now}),true);
 await tr.request(client,'t2',{ownerId:'u2',claimedBy:'s1'},{now});await tr.request(client,'t3',{ownerId:'u3',claimedBy:'s2'},{now});
 assert.match(dms[0].embeds[0].data.description,/Questions\/Aide[\s\S]*<@s1>/);assert.equal(dms[0].components[0].toJSON().components.length,5);
 const ups=[];const rate=(id,user,n)=>tr.handle({customId:`qgtr:${id}:${n}`,user:{id:user},update:async p=>ups.push(p),reply:async p=>ups.push(p)});
 await rate('t1','u1',5);await rate('t2','u2',3);await rate('t3','u3',2);await rate('t1','u1',1);
 assert.equal(a.state().schoolTicketRatings.t1.rating,5,'note définitive');
 await rate('t1','intrus',4);assert.match(ups.at(-1).content,/plus disponible/);
 const rep=tr.report(7,now+1000).toJSON().description;
 assert.match(rep,/Moyenne générale : \*\*3\.3\/5\*\*/);assert.match(rep,/<@s1> — \*\*4\.0\/5\*\*[\s\S]*<@s2> — \*\*2\.0\/5\*\*/);
});

test('bilan du mois : le 1er à 10 h, recrues, rankups, plus actifs, animations, Recrutement IG, une fois',async()=>{
 const mr=require('../systems/qgMonthlyRecap'),now=Date.UTC(2027,0,1,10);// 1er janvier, 11 h à Paris
 const range=mr._test.previousMonth(now);assert.equal(range.label,'décembre 2026');assert.equal(range.prefix,'2026-12');
 a.save(s=>{delete s.schoolMonthlyRecap;s.schoolFamilyMembership={r1:{joinedAt:Date.UTC(2026,11,5)},old:{joinedAt:Date.UTC(2026,10,5)}};
  s.schoolAdminHistory=[{action:'rankup',result:'success',at:Date.UTC(2026,11,10)},{action:'meeting.rankup',result:'success',at:Date.UTC(2026,11,11)},{action:'rankup',result:'failed',at:Date.UTC(2026,11,12)}];
  s.schoolDailyActivity={top:{'2026-12-03':{messages:10,voiceMs:600000}},low:{'2026-12-04':{messages:1,voiceMs:0}},avant:{'2026-11-30':{messages:99,voiceMs:0}}};
  s.schoolAnimations={events:{e:{startAt:Date.UTC(2026,11,20),status:'Terminée',participants:['x','y']},c:{startAt:Date.UTC(2026,11,21),status:'Annulée'}}};
  s.schoolIgRecruits={k:{at:Date.UTC(2026,11,2),acceptedAt:Date.UTC(2026,11,9)}};});
 const sent=[];const guild={id:config.guildId,channels:{fetch:async()=>({send:async p=>sent.push(p)})}};
 assert.equal(await mr.tick(guild,{now}),true);assert.equal(await mr.tick(guild,{now:now+3600000}),false);
 const d=sent[0].embeds[0].data;assert.equal(d.title,'📊 Bilan de décembre 2026');
 for(const x of ['**1** nouvelle recrue : <@r1>','**2** rankups','**1** animation · 2 inscriptions','**1** joueur abordé · **1** accepté','🥇 <@top> — 30 pts','🥈 <@low> — 2 pts'])assert.ok(d.description.includes(x),x);
 assert.ok(!d.description.includes('<@avant>'));
});

test('SchoolRP : panel en direct dans le salon dédié, temps de jeu compté comme activité',async()=>{
 const pr=require('../systems/qgPresence'),inact=require('../systems/qgInactivity'),now=Date.now();pr._test.reset();
 a.save(s=>{s.schoolEntryVerification={a:{robloxId:'1',robloxName:'Joueur1'},b:{robloxId:'2'},c:{robloxId:'3'}};delete s.schoolRpPresence;s.schoolDailyActivity={};});
 const http=async()=>({ok:true,status:200,json:async()=>({userPresences:[{userId:1,userPresenceType:2,lastLocation:'School RP'},{userId:2,userPresenceType:2,lastLocation:'Brookhaven'},{userId:3,userPresenceType:1}]})});
 const m=id=>({id,user:{bot:false},roles:{cache:id==='c'?new Map():new Map([['1561363081018474626',{}]])}});
 const members=new Collection([['a',m('a')],['b',m('b')],['c',m('c')]]);
 const posts=[],edits=[];const ch={isTextBased:()=>true,send:async p=>{posts.push(p);return{id:'msg'};},messages:{fetch:async()=>({edit:async p=>edits.push(p)})}};
 const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async id=>{assert.equal(id,'1581474135530279032');return ch;}}};
 const first=await pr.tick(guild,{now,http});assert.deepEqual(first.map(p=>p.discordId),['a']);
 assert.equal(posts.length,1);assert.match(posts[0].embeds[0].data.title,/SchoolRP · 1/);assert.match(posts[0].embeds[0].data.description,/<@a> · `Joueur1`/);
 assert.equal(await pr.tick(guild,{now:now+10000,http}),null,'pas plus souvent que toutes les 30 secondes');
 await pr.tick(guild,{now:now+30000,http});assert.equal(edits.length,1,'panel modifié, pas republié');assert.equal(posts.length,1);
 const day=require('../systems/qgMemberMetrics').day(now+30000);
 assert.equal(a.state().schoolDailyActivity.a[day].gameMs,30000);assert.equal(a.state().schoolDailyActivity.b,undefined);
 assert.equal(a.state().schoolRpPresence.since.a,now,'heure d’arrivée conservée');
 assert.ok(require('fs').readFileSync(require.resolve('../systems/qgInactivity'),'utf8').includes('(r.gameMs||0)>0'));
});

test('SchoolRP : lien de partage converti en identifiants du jeu, détection exacte même sans « school » dans le nom',async()=>{
 const pr=require('../systems/qgPresence');a.save(s=>{delete s.schoolRpGame;});
 const old=process.env.ROBLOX_COOKIE;process.env.ROBLOX_COOKIE='c';let n=0;
 const http=async(url,o)=>{n++;if(!o.headers['x-csrf-token'])return{status:403,ok:false,headers:{get:()=>'tok'}};assert.match(o.body,/8f4fd72ee5c7be428f075dec47689467/);return{ok:true,status:200,json:async()=>({experienceDetailsInviteData:{placeId:111,universeId:222}})};};
 try{assert.deepEqual(await pr._test.resolveGame(http),{code:'8f4fd72ee5c7be428f075dec47689467',placeId:'111',universeId:'222'});await pr._test.resolveGame(http);assert.equal(n,2,'une seule résolution');}
 finally{if(old===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=old;}
 assert.equal(pr._test.isSchool({userPresenceType:2,rootPlaceId:111,lastLocation:'[🎄] Lycée RP'}),true);
 assert.equal(pr._test.isSchool({userPresenceType:2,universeId:222}),true);
 assert.equal(pr._test.isSchool({userPresenceType:2,rootPlaceId:5,lastLocation:'Brookhaven'}),false);
 assert.equal(pr._test.isSchool({userPresenceType:1,rootPlaceId:111}),false);
 a.save(s=>{delete s.schoolRpGame;});
});

test('panel SchoolRP publié même si le cookie est refusé ou si personne n’a de compte lié',async()=>{
 const pr=require('../systems/qgPresence'),now=Date.now();pr._test.reset();
 a.save(s=>{s.schoolEntryVerification={a:{robloxId:'1'}};delete s.schoolRpPresence;s.schoolRpGame={code:'8f4fd72ee5c7be428f075dec47689467',placeId:'111'};});
 const old=process.env.ROBLOX_COOKIE;process.env.ROBLOX_COOKIE='".ROBLOSECURITY=_|WARNING|abc"';const cookies=[];
 const http=async(url,o)=>{cookies.push(o.headers.cookie||null);return{status:401,ok:false,headers:{get:()=>null}};};
 const members=new Collection([['a',{id:'a',user:{bot:false},roles:{cache:new Map([['1561363081018474626',{}]])}}]]);
 const posts=[];const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async()=>({isTextBased:()=>true,send:async p=>{posts.push(p);return{id:'m'};},messages:{fetch:async()=>null}})}};
 try{await pr.tick(guild,{now,http});}finally{if(old===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=old;}
 assert.equal(cookies[0],'.ROBLOSECURITY=_|WARNING|abc','cookie nettoyé');assert.ok(cookies.every(Boolean),'jamais d’essai sans cookie : Roblox le refuse');
 assert.match(posts[0].embeds[0].data.description,/^Roblox ne répond pas/);assert.doesNotMatch(posts[0].embeds[0].data.description,/cookie/);
 pr._test.reset();a.save(s=>{s.schoolEntryVerification={};delete s.schoolRpPresence;});
 await pr.tick(guild,{now:now+999999,http});assert.match(posts[1].embeds[0].data.description,/^Aucun membre en jeu/);
});

test('SchoolRP : rôle en jeu donné puis retiré, et XP doublée avec ce rôle',async()=>{
 const pr=require('../systems/qgPresence'),lv=require('../systems/qgLevels'),now=Date.now();pr._test.reset();
 a.save(s=>{s.schoolEntryVerification={a:{robloxId:'1'},b:{robloxId:'2'}};delete s.schoolRpPresence;s.schoolRpGame={code:'8f4fd72ee5c7be428f075dec47689467',placeId:'111'};});
 let inGame=[1];const http=async()=>({ok:true,status:200,json:async()=>({userPresences:inGame.map(id=>({userId:id,userPresenceType:2,rootPlaceId:111}))})});
 const mk=(id,has)=>{const cache=new Map([['1561363081018474626',{}],...(has?[[lv.DOUBLE_XP_ROLE,{}]]:[])]);return{id,user:{bot:false},roles:{cache,add:async r=>cache.set(r,{}),remove:async r=>cache.delete(r)}};};
 const members=new Collection([['a',mk('a',false)],['b',mk('b',true)]]);
 const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async()=>({isTextBased:()=>true,send:async()=>({id:'m'}),messages:{fetch:async()=>null}})}};
 await pr.tick(guild,{now,http});
 assert.ok(members.get('a').roles.cache.has('1581477473361723462'));assert.ok(!members.get('b').roles.cache.has('1581477473361723462'),'retiré à b qui n’est pas en jeu');
 inGame=[];await pr.tick(guild,{now:now+180000,http});assert.ok(!members.get('a').roles.cache.has('1581477473361723462'),'retiré en quittant le jeu');
 const t=Date.UTC(2027,1,1,12);
 assert.equal(lv.award('xp-normal','message',t,'h1'),20);assert.equal(lv.award('xp-double','message',t,'h1',{multiplier:2}),40);
 assert.equal(lv.award('xp-double','voice',t,null,{stream:true,multiplier:2}),50);
});

test('présences Roblox : lots de 50 maximum (Roblox refuse 100)',async()=>{
 const pr=require('../systems/qgPresence'),sizes=[];
 const http=async(url,o)=>{const n=JSON.parse(o.body).userIds.length;sizes.push(n);if(n>50)return{ok:false,status:400,headers:{get:()=>null}};return{ok:true,status:200,json:async()=>({userPresences:[]})};};
 const old=process.env.ROBLOX_COOKIE;delete process.env.ROBLOX_COOKIE;
 try{await pr._test.presences(Array.from({length:120},(_,n)=>String(n+1)),http);}finally{if(old!==undefined)process.env.ROBLOX_COOKIE=old;}
 assert.deepEqual(sizes,[50,50,20]);
});

test('panel SchoolRP : uniquement les membres de la famille',async()=>{
 const pr=require('../systems/qgPresence'),now=Date.now();pr._test.reset();
 a.save(s=>{s.schoolEntryVerification={fam:{robloxId:'1'},ext:{robloxId:'2'}};delete s.schoolRpPresence;s.schoolRpGame={code:'8f4fd72ee5c7be428f075dec47689467',placeId:'111'};});
 const asked=[];const http=async(url,o)=>{asked.push(...JSON.parse(o.body).userIds);return{ok:true,status:200,json:async()=>({userPresences:[1,2].map(id=>({userId:id,userPresenceType:2,rootPlaceId:111}))})};};
 const cache=fam=>new Map(fam?[['1561363081018474626',{}]]:[]);const add=async()=>{};
 const members=new Collection([['fam',{id:'fam',user:{bot:false},roles:{cache:cache(true),add,remove:add}}],['ext',{id:'ext',user:{bot:false},roles:{cache:cache(false),add,remove:add}}]]);
 const posts=[];const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async()=>({isTextBased:()=>true,send:async p=>{posts.push(p);return{id:'m'};},messages:{fetch:async()=>null}})}};
 const old=process.env.ROBLOX_COOKIE;delete process.env.ROBLOX_COOKIE;
 try{const res=await pr.tick(guild,{now,http});assert.deepEqual(res.map(p=>p.discordId),['fam']);}finally{if(old!==undefined)process.env.ROBLOX_COOKIE=old;}
 assert.deepEqual(asked,[1]);assert.doesNotMatch(posts[0].embeds[0].data.description,/<@ext>/);
});

test('panel SchoolRP : émoji :announcement: du serveur dans le titre',()=>{
 const pr=require('../systems/qgPresence');
 assert.equal(pr._test.gameEmoji({emojis:{cache:new Map([['9',{id:'9',name:'announcement',animated:false}]])}}),'<:announcement:9>');
 assert.equal(pr._test.gameEmoji({emojis:{cache:new Map()}}),'🏫');
 assert.match(pr._test.panelPayload([],Date.now(),'<:announcement:9>').embeds[0].data.title,/^<:announcement:9> En jeu sur SchoolRP · 0$/);
});

test('modération : droits, hiérarchie, mute, kick, ban temporaire, blacklist rebannie, casier',async()=>{
 const mod=require('../systems/qgModeration'),now=Date.now();
 assert.equal(mod._test.duration('10m'),600000);assert.equal(mod._test.duration('3j'),3*86400000);assert.equal(mod._test.duration('abc'),null);
 a.save(s=>{s.schoolRoles={...(s.schoolRoles||{}),ticketsManagement:'tm',ticketsLead:'tl'};s.schoolSanctions=[];s.schoolBlacklist={};s.schoolTempBans={};});
 const pos={staff:5,lead:6,low:1,high:9};const role=p=>({position:p,comparePositionTo:o=>p-o.position});
 const calls=[];
 const mk=(id,p,roles=[])=>({id,user:{id,bot:false,tag:id,send:async()=>({})},guild:null,roles:{cache:new Map(roles.map(r=>[r,{}])),highest:role(p)},kickable:true,bannable:true,communicationDisabledUntilTimestamp:null,
  timeout:async(ms)=>calls.push(['timeout',id,ms]),kick:async()=>calls.push(['kick',id]),ban:async()=>calls.push(['reban',id])});
 const members={staff:mk('100000000000000001',5,['tm']),lead:mk('100000000000000002',6,['tl']),low:mk('100000000000000003',1),high:mk('100000000000000004',9)};
 const byId=new Map(Object.values(members).map(x=>[x.id,x]));
 const guild={id:config.guildId,ownerId:'999',roles:{everyone:{}},members:{fetch:async id=>byId.get(id)||Promise.reject(Error('x')),ban:async id=>calls.push(['ban',id]),unban:async id=>calls.push(['unban',id])},bans:{fetch:async()=>({})},client:{user:{id:'bot'}}};
 for(const x of byId.values())x.guild=guild;
 const replies=[];const send=(who,content)=>mod.command({guildId:config.guildId,guild,author:who.user,member:who,content,channel:{},reply:async p=>replies.push(p.embeds[0].data.description)});
 const last=()=>replies.at(-1);
 await send(members.low,`=kick <@${members.staff.id}>`);assert.match(last(),/réservée/);
 await send(members.staff,`=mute <@${members.high.id}> 10m`);assert.match(last(),/égal ou supérieur/);
 await send(members.staff,`=mute <@${members.low.id}> 10m spam`);assert.deepEqual(calls.at(-1),['timeout',members.low.id,600000]);assert.match(last(),/10 min/);
 await send(members.staff,`=ban <@${members.low.id}> 1j`);assert.match(last(),/responsable Support/);
 await send(members.lead,`=ban <@${members.low.id}> 1j triche`);assert.deepEqual(calls.at(-1),['ban',members.low.id]);assert.match(last(),/pendant \*\*1 jour\*\*/);
 assert.equal(await mod.tick(guild,{now:now+86400000+1000}),1);assert.deepEqual(calls.at(-1),['unban',members.low.id]);
 await send(members.lead,'=bl 123456789012345678');assert.match(last(),/raison/);
 await send(members.lead,'=bl 123456789012345678 arnaque');assert.ok(a.state().schoolBlacklist['123456789012345678']);
 await send(members.lead,'=unban 123456789012345678');assert.match(last(),/=unbl/);
 assert.equal(await mod.joined({id:'123456789012345678',guild,ban:async()=>calls.push(['reban','123456789012345678'])}),true);assert.deepEqual(calls.at(-1),['reban','123456789012345678']);
 await send(members.lead,'=bl liste');assert.match(last(),/arnaque/);
 await send(members.lead,'=unbl 123456789012345678');assert.ok(!a.state().schoolBlacklist['123456789012345678']);
 await send(members.staff,`=kick <@${members.low.id}> insultes`);assert.deepEqual(calls.at(-1),['kick',members.low.id]);
 await send(members.staff,`=casier <@${members.low.id}>`);assert.match(last(),/👢 Expulsion[\s\S]*insultes/);assert.match(last(),/🔨 Ban/);assert.match(last(),/🔇 Mute/);
});

test('=acp : « Membre confirmé » trouvé malgré les grades + Gestion et + Recruteur',()=>{
 const pick=require('../systems/qgAccept')._test.confirmedRole;
 const roles=[{id:915890053,name:'Membre Confirmé + Gestion',rank:4},{id:928322298,name:'Membre confirmé + Gestion + Recruteur',rank:5},{id:916428040,name:'Membre confirmé',rank:3}];
 assert.equal(pick(roles,{}).rank,3);
 assert.equal(pick(roles.map(r=>r.rank===3?{...r,name:'Renommé'}:r),{}).rank,3,'par identifiant');
 assert.equal(pick(roles.map(r=>({...r,id:r.rank})),{}).rank,3,'par nom exact');
});

test('cookie Roblox : nettoyé, état vérifié, une alerte si refusé puis une quand il remarche',async()=>{
 const rc=require('../utils/robloxCookie'),pr=require('../systems/qgPresence'),V='_|WARNING:-DO-NOT-SHARE-THIS.|_ABC123';
 for(const raw of [V,`"${V}"`,`.ROBLOSECURITY=${V}; path=/`,` ${V.slice(0,12)}\n${V.slice(12)} `,`".ROBLOSECURITY=${V}"`])assert.equal(rc.cookie({ROBLOX_COOKIE:raw}),V);
 assert.equal(rc.cookie({}),'');
 const old=process.env.ROBLOX_COOKIE;pr._test.reset();a.save(s=>{delete s.schoolRobloxCookieAlert;});
 const posts=[],guild={channels:{fetch:async()=>({send:async p=>posts.push(p.embeds[0].data.title)})}};
 try{
  delete process.env.ROBLOX_COOKIE;assert.equal((await rc.check()).status,'missing');
  process.env.ROBLOX_COOKIE=V;
  assert.equal((await rc.check(async()=>({ok:false,status:401}))).status,'refused');
  assert.deepEqual(await rc.check(async()=>({ok:true,status:200,json:async()=>({name:'Compte'})})),{status:'ok',name:'Compte'});
  for(let n=0;n<5;n++)await pr._test.cookieAlert(guild,true);
  for(let n=0;n<3;n++)await pr._test.cookieAlert(guild,false);
 }finally{if(old===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=old;}
 assert.deepEqual(posts,['🍪 Cookie Roblox refusé','🍪 Cookie Roblox de nouveau valide']);
});

test('SchoolRP : membres de la communauté Roblox vérifiés sans passer par les amis, jeu masqué affiché à part',async()=>{
 const pr=require('../systems/qgPresence'),now=Date.now();pr._test.reset();
 a.save(s=>{s.schoolEntryVerification={fam:{robloxId:'1',robloxName:'Fam'},ext:{robloxId:'2'},mask:{robloxId:'3',robloxName:'Mask'},disc:{robloxId:'4',robloxName:'Disc'}};delete s.schoolRpPresence;s.schoolDailyActivity={};s.schoolRpGame={code:'8f4fd72ee5c7be428f075dec47689467',placeId:'111'};});
 const asked=[];let pages=0;
 const http=async(url,o)=>{
  if(url.includes('groups.roblox.com')){pages++;return{ok:true,status:200,json:async()=>url.includes('cursor=')?{data:[{user:{userId:5,username:'SansLien'}},{user:{userId:6,username:'SansLienMasque'}}]}:{data:[{user:{userId:1,username:'Fam'}},{user:{userId:2,username:'Ext'}}],nextPageCursor:'p2'}};}
  asked.push(...JSON.parse(o.body).userIds);
  return{ok:true,status:200,json:async()=>({userPresences:[{userId:1,userPresenceType:2,rootPlaceId:111},{userId:3,userPresenceType:2,lastLocation:'',placeId:null},{userId:4,userPresenceType:2,lastLocation:''},{userId:5,userPresenceType:2,rootPlaceId:111},{userId:6,userPresenceType:2,lastLocation:''}]})};};
 const given=[];const mk=(id,fam,activities=[])=>({id,user:{bot:false},presence:{activities},roles:{cache:new Map(fam?[['1561363081018474626',{}]]:[]),add:async()=>given.push(id),remove:async()=>{}}});
 const members=new Collection([['fam',mk('fam',true)],['ext',mk('ext',false,[{type:0,name:'SchoolRP'}])],['mask',mk('mask',true,[{type:4,name:'Custom Status',state:'SchoolRP'}])],['disc',mk('disc',true,[{type:0,name:'Roblox',details:'SchoolRP'}])]]);
 const posts=[];const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async()=>({isTextBased:()=>true,send:async p=>{posts.push(p);return{id:'m'};},messages:{fetch:async()=>null}})}};
 const old=process.env.ROBLOX_COOKIE;process.env.ROBLOX_COOKIE='c';
 try{await pr.tick(guild,{now,http});await pr.tick(guild,{now:now+30000,http});}finally{if(old===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=old;}
 assert.deepEqual([...new Set(asked)].sort(),[1,3,4,5,6],'famille + communauté, sans le compte lié hors famille');assert.equal(pages,2,'communauté gardée 10 minutes');
 const d=posts[0].embeds[0].data;assert.match(d.title,/SchoolRP · 3$/);
 const [seen,masked]=d.description.split('🔒');
 assert.match(seen,/<@fam> · `Fam`/);assert.match(seen,/<@disc>/);assert.match(seen,/^`SansLien` · depuis/m);assert.doesNotMatch(seen,/<@mask>/);
 assert.match(masked,/jeu masqué \(2\)[\s\S]*<@mask> · `Mask`\n`SansLienMasque`/);assert.doesNotMatch(d.description,/<@ext>/);
 assert.deepEqual([...new Set(given)].sort(),['disc','fam'],'pas de XP x2 pour un jeu masqué');
 assert.deepEqual(Object.keys(a.state().schoolDailyActivity).sort(),['disc','fam']);
 pr._test.reset();a.save(s=>{s.schoolEntryVerification={};delete s.schoolRpPresence;});
});

test('cookie refusé : la direction est alertée même quand aucune présence n’est lisible',async()=>{
 const pr=require('../systems/qgPresence'),now=Date.now();pr._test.reset();
 a.save(s=>{s.schoolEntryVerification={a:{robloxId:'1'}};delete s.schoolRpPresence;delete s.schoolRobloxCookieAlert;});
 const http=async()=>({ok:false,status:401,headers:{get:()=>null}}),posts=[];
 const members=new Collection([['a',{id:'a',user:{bot:false},roles:{cache:new Map([['1561363081018474626',{}]])}}]]);
 const guild={id:config.guildId,members:{cache:members,fetch:async()=>members},channels:{fetch:async()=>({isTextBased:()=>true,send:async p=>{posts.push(p.embeds[0].data.title);return{id:'m'};},messages:{fetch:async()=>null}})}};
 const old=process.env.ROBLOX_COOKIE;process.env.ROBLOX_COOKIE='c';
 try{for(let n=0;n<4;n++)await pr.tick(guild,{now:now+n*30000,http});}finally{if(old===undefined)delete process.env.ROBLOX_COOKIE;else process.env.ROBLOX_COOKIE=old;}
 assert.equal(posts.filter(t=>t==='🍪 Cookie Roblox refusé').length,1);
 pr._test.reset();a.save(s=>{delete s.schoolRobloxCookieAlert;delete s.schoolRpPresence;s.schoolEntryVerification={};});
});
