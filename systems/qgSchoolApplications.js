const { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits: P, MessageFlags } = require('discord.js');
const config = require('../config/qg');
const layout = require('../config/qgSchoolLayout');
const { read, update } = require('../utils/recruitmentData');

const familyQuestions = [
  'Quel est ton pseudo Roblox ?',
  'Présente-toi en quelques lignes.',
  'As-tu des sanctions dans ton casier SchoolRP ? (Si oui, explique-les.)',
  'Pourquoi souhaites-tu rejoindre la famille ? (3 à 5 lignes attendues.)',
  'Quelle expérience as-tu en roleplay ?',
  'As-tu déjà fait partie d’une famille ? (Si oui, explique la raison de ton départ de chacune.)',
  'Quelles sont tes disponibilités au quotidien ?',
  'As-tu la possibilité d’adapter ton quotidien pour le QG ?',
  'Quel point aimerais-tu améliorer chez toi ?',
  'Comment réagirais-tu à un désaccord avec un autre membre ? (3 à 5 lignes attendues.)',
  'Quel engagement souhaites-tu prendre envers la famille ? (3 à 5 lignes attendues.)',
  'Acceptes-tu que ton activité au sein de la famille soit primordiale, et qu’une inactivité puisse entraîner ton derank ? (Réponds par oui ou non.)'
];
// Anciennes questions : pour les candidatures commencées avant le changement (elles gardent leur liste).
const previousQuestions = [
  'Quel est ton pseudo Roblox ?', 'Présente-toi en quelques lignes.', 'Pourquoi souhaites-tu rejoindre la famille ?',
  'Quelle expérience as-tu en roleplay ?', 'As-tu déjà fait partie d’une famille ? Que peux-tu en dire ?',
  'Quelles sont tes disponibilités habituelles ?', 'Quelles sont tes principales qualités ?',
  'Quel point aimerais-tu améliorer chez toi ?', 'Comment réagirais-tu à un désaccord avec un autre membre ?',
  'Quel engagement souhaites-tu prendre envers la famille ?'
];
const state = () => read('qgServer');
const save = fn => update('qgServer', fn);
const familyRoleKeys = ['prestigious', 'senior', 'expert', 'confirmed', 'test'];
const managerFor = { ticketsManagement: 'ticketsLead', recruitmentManagement: 'recruitmentLead', igRecruitmentManagement: 'igRecruitmentLead', animationManagement: 'animationLead', networksManagement: 'networksLead', rpManagement: 'rpLead', casinoOperator: 'casinoLead' };
// Les rôles de gestion s'appellent désormais « Exécutant ».
const teamLabels = { ticketsManagement: 'Exécutant Support', recruitmentManagement: 'Exécutant des Recrutements', igRecruitmentManagement: 'Exécutant Recrutement IG', animationManagement: 'Exécutant des Animations', networksManagement: 'Exécutant des Réseaux', rpManagement: 'Exécutant du RP', casinoOperator: 'Exécutant du Casino' };
const trim = text => String(text ?? '').slice(0, 1000);
const embed = (title, description) => new EmbedBuilder().setFooter(require('../utils/qgBrand').footer()).setColor(0xffffff).setTitle(title).setDescription(description);
function ids() { const s = state(); return { roles: s.schoolRoles || {}, channels: s.schoolChannels || {}, categories: s.schoolCategories || {} }; }
function inFamily(member) { const r = ids().roles; return familyRoleKeys.some(k => r[k] && r[k] !== '1561157108307861574' && member.roles.cache.has(r[k])); }
// Vérifié = rôle communautaire + profil QG accepté avec compte Roblox (ou compte Roblox relié), la direction passant toujours.
// Renvoie la raison précise d'un refus, ou null.
function verificationProblem(member, data = state()) {
  if (member.guild.id !== config.guildId) return 'Action disponible uniquement sur le QG.';
  if (member.pending) return 'Termine d’abord les contrôles d’accueil de Discord.';
  if (require('./qgProfileCatchup').active(member.id, member)) return 'Complète ton profil QG depuis le bouton reçu en MP ou dans le salon règlement.';
  if (require('../utils/qgAdmin').isDirection(member)) return null;
  const v = data.schoolEntryVerification?.[member.id], roleId = data.schoolRoles?.community;
  const profile = v?.stage === 'accepted' && v.robloxId && require('../utils/qgVerificationMembership').current(v, member);
  const linked = !!require('../utils/robloxLinks').getRobloxLink(member.id)?.robloxId;
  if ((profile || linked) && roleId && member.roles.cache.has(roleId)) return null;
  if (profile || linked) return 'Tu n’as pas le rôle Membre Communautaire : contacte la direction.';
  if (!v) return 'Aucune vérification n’est enregistrée pour ton compte.';
  if (!require('../utils/qgVerificationMembership').current(v, member)) return 'Ta vérification date d’un précédent passage sur le serveur : refais-la.';
  if (v.stage !== 'accepted') return 'Ta vérification n’est pas allée jusqu’au bout : il manque la confirmation du règlement.';
  return 'Ton compte Roblox n’est pas enregistré dans ta vérification.';
}
function verifiedForRecruitment(member, data = state()) { return !verificationProblem(member, data); }
function verificationRequired(member) {
  const channelId = state().schoolChannels?.rules, reason = member ? verificationProblem(member) : null;
  return `${reason ? reason + '\n' : ''}Termine d’abord ta vérification${channelId ? ` dans <#${channelId}>` : ' dans le salon règlement'} : confirme ton profil Roblox, puis la lecture du règlement. Tu pourras ensuite déposer ta candidature famille.`;
}

const DM_CLOSED = '📪 Je ne peux pas t’envoyer de message privé, et la candidature se passe en MP.\n\n**Pour l’activer :** clic droit (ou appui long) sur le serveur → **Paramètres de confidentialité** → active **Messages privés**. Vérifie aussi que tu n’as pas bloqué le bot, puis reclique sur le bouton.';
// Questionnaire ouvert sans aucune réponse (première question jamais reçue, par exemple) : on peut recommencer.
const untouched = app => app?.status === 'in_progress' && !app.step && !app.answers?.length;
async function beginFamilyRecruitment(i) {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  if (i.guildId !== config.guildId) return i.editReply('Action disponible uniquement sur le QG.');
  const server = await i.client.guilds.fetch(config.guildId), member = await server.members.fetch({ user: i.user.id, force: true });
  if (!verifiedForRecruitment(member)) return i.editReply(verificationRequired(member));
  if (inFamily(member)) return i.editReply('Tu fais déjà partie de la famille. Utilise le panel des gestions pour rejoindre une équipe.');
  const active = state().schoolFamilyRecruitment || {};
  if (active[i.user.id] && !untouched(active[i.user.id]) && ['in_progress', 'submitted', 'in_review', 'waiting_interview'].includes(active[i.user.id].status)) return i.editReply('Tu as déjà une candidature active. Vérifie tes MP ou le suivi fourni par l’équipe.');
  if (!require('./qgRecruitmentControl').status().open) return i.editReply(require('./qgRecruitmentControl').CLOSED);
  const dm = await i.user.createDM().catch(() => null);
  if (!dm) return i.editReply(DM_CLOSED);
  if (!require('./qgRecruitmentControl').status().open) return i.editReply(require('./qgRecruitmentControl').CLOSED);
  const app = { applicantId: i.user.id, status: 'in_progress', step: 0, questions: familyQuestions, answers: [], answerDurations: [], questionStartedAt: Date.now(), createdAt: Date.now(), guildId: i.guildId };
  save(s => { s.schoolFamilyRecruitment ||= {}; const previous=s.schoolFamilyRecruitment[i.user.id]; if(previous&&!untouched(previous)){s.schoolFamilyRecruitmentArchive||={};s.schoolFamilyRecruitmentArchive[i.user.id+':'+previous.createdAt]=previous;} s.schoolFamilyRecruitment[i.user.id] = app; });
  try {
    await dm.send({ embeds: [embed(`Candidature famille • 1/${familyQuestions.length}`, require('../config/qgFamily').conditions + '\n\n' + familyQuestions[0] + '\n\nRéponds directement à ce message. Écris `annuler` pour arrêter la candidature.')] });
  } catch (e) {
    // MP refusé : la candidature est annulée, sinon la personne resterait bloquée avec un dossier actif.
    save(s => { const cur = s.schoolFamilyRecruitment?.[i.user.id]; if (cur?.createdAt === app.createdAt && untouched(cur)) delete s.schoolFamilyRecruitment[i.user.id]; });
    if (![50007, 50278].includes(e.code)) throw e;
    return i.editReply(DM_CLOSED);
  }
  return i.editReply('📩 Je t’ai envoyé la première question en message privé.');
}

async function submitFamily(memberId, app, client) {
 const guild = await client.guilds.fetch(config.guildId);
 const candidate = await guild.members.fetch(memberId);
 if (!verifiedForRecruitment(candidate)) throw new Error(verificationRequired(candidate));
 await require('./qgInterviews').submitApplication(guild, app);
 await candidate.send('Ta candidature a été transmise à la Gestion Recrutement. La décision écrite précède l’entretien oral.').catch(() => {});
}

async function beginManagementApplication(i) {
  const member = await i.guild.members.fetch({user:i.user.id,force:true});
  if (!inFamily(member)) return i.reply({ content: 'Cette candidature est réservée aux membres de la famille.', flags: MessageFlags.Ephemeral });
  const team = i.values?.[0];
  if (!managerFor[team]) return i.reply({ content: 'Gestion inconnue.', flags: MessageFlags.Ephemeral });
  const active = state().schoolManagementApplications || {};
  if (active[i.user.id]?.[team] && ['submitted', 'in_review'].includes(active[i.user.id][team].status)) return i.reply({ content: `Tu as déjà une candidature active pour ${teamLabels[team]}.`, flags: MessageFlags.Ephemeral });
  const modal = new ModalBuilder().setCustomId(`qgs:management-modal:${team}`).setTitle(`Candidature ${teamLabels[team]}`.slice(0,45));
  const fields = [['motivation', 'Tes motivations'], ['experience', 'Ton expérience'], ['availability', 'Tes disponibilités'], ['skills', 'Tes compétences'], ['contribution', 'Ta contribution envisagée']];
  modal.addComponents(...fields.map(([id, label]) => new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Paragraph).setMaxLength(800).setRequired(true))));
  await i.showModal(modal);
}

async function submitManagement(i, team) {
  if(!i.deferred)await i.deferReply({ flags: MessageFlags.Ephemeral });
  const guild = await i.client.guilds.fetch(config.guildId), applicant = await guild.members.fetch(i.user.id), { roles, channels, categories } = ids();
  if (!inFamily(applicant)) throw new Error('Tu ne fais pas partie de la famille.');
  if (!managerFor[team]) throw new Error('Gestion invalide.');
  const existing = state().schoolManagementApplications?.[i.user.id]?.[team];
  if (existing && ['submitted', 'in_review'].includes(existing.status)) throw new Error('Tu as déjà une candidature active pour cette gestion.');
  const lead = roles[managerFor[team]], managementRole = roles[team];
  if(!lead||!managementRole)throw Error('Cette gestion doit être configurée par la direction avec /setup-serveur actualiser-qg.');
  // Toutes les candidatures de gestion arrivent dans un seul salon, réservé aux responsables : le candidat n'y a pas accès.
  const ch = await guild.channels.fetch(MANAGEMENT_CHANNEL).catch(() => null);
  if (!ch?.isTextBased?.()) throw new Error('Le salon des candidatures de gestion est introuvable : préviens la direction.');
  const labels = { motivation: 'Motivation', experience: 'Expérience', availability: 'Disponibilités', skills: 'Compétences', contribution: 'Contribution envisagée' };
  const fields = Object.entries(labels).map(([id, label]) => ({ name:label,value:trim(i.fields.getTextInputValue(id))||'Non renseigné' }));
  const app = { applicantId: i.user.id, team, status: 'submitted', channelId: ch.id, createdAt: Date.now(), fields };
  const message = await ch.send(managementPayload(app, { ping: lead }));
  save(s => { s.schoolManagementApplications ||= {}; s.schoolManagementApplications[i.user.id] ||= {}; s.schoolManagementApplications[i.user.id][team] = { ...app, messageId: message.id }; });
  await i.editReply({ content: `✅ Ta candidature pour **${teamLabels[team]}** a été transmise au responsable concerné.` });
}
// Candidatures de gestion : salon des responsables (1572378216960757971) ; acceptation annoncée dans 1561157222032212059.
const MANAGEMENT_CHANNEL = '1572378216960757971', MANAGEMENT_NEWS = '1561157222032212059';
const MANAGEMENT_STATUS = { submitted: ['📥 En attente de décision', 0xffffff], accept: ['✅ Acceptée', 0x2ecc71], refuse: ['⛔ Refusée', 0xd62f2f] };
function managementPayload(app, { ping = null } = {}) {
  const [label, color] = MANAGEMENT_STATUS[app.status] || MANAGEMENT_STATUS.submitted;
  const done = app.status !== 'submitted';
  const card = embed(`Candidature • ${teamLabels[app.team]}`, `Candidat : <@${app.applicantId}>\nStatut : **${label}**${app.updatedBy ? `\nTraitée par <@${app.updatedBy}> • <t:${Math.floor(app.updatedAt / 1000)}:f>` : ''}`).setColor(color).addFields(app.fields || []);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`qgs:management-decision:${app.team}:${app.applicantId}:accept`).setLabel('Accepter').setStyle(ButtonStyle.Success).setDisabled(done),
    new ButtonBuilder().setCustomId(`qgs:management-decision:${app.team}:${app.applicantId}:refuse`).setLabel('Refuser').setStyle(ButtonStyle.Danger).setDisabled(done));
  return { content: ping ? `<@&${ping}>` : null, embeds: [card], components: [row], allowedMentions: { parse: [], roles: ping ? [ping] : [] } };
}

const decisionQueues = new Map();
async function decision(i) {
  const key = i.customId.split(':')[2];
  await i.deferUpdate();
  const next = (decisionQueues.get(key) || Promise.resolve()).catch(()=>{}).then(()=>decisionInternal(i));
  decisionQueues.set(key,next);try{return await next;}finally{if(decisionQueues.get(key)===next)decisionQueues.delete(key);}
}
async function decisionInternal(i) {
  const parts = i.customId.split(':');
  const isFamily = parts[1] === 'family-decision';
  const memberId = isFamily ? parts[2] : parts[3], action = parts.at(-1), team = isFamily ? null : parts[2];
  const { roles } = ids(), reviewer = await i.guild.members.fetch(i.user.id);
  const leadKey = isFamily ? 'recruitmentLead' : managerFor[team];
  if (!require('../utils/qgAdmin').isDirection(reviewer) && !reviewer.roles.cache.has(roles[leadKey]) && !reviewer.roles.cache.has(roles[isFamily ? 'recruitmentManagement' : team])) return i.followUp({ content: 'Seule la gestion concernée peut traiter cette candidature.', flags: MessageFlags.Ephemeral });
  const table = isFamily ? 'schoolFamilyRecruitment' : 'schoolManagementApplications';
  const app = isFamily ? state()[table]?.[memberId] : state()[table]?.[memberId]?.[team];
  if (!app || app.channelId !== i.channelId || (app.messageId && app.messageId !== i.message?.id) || !['submitted', 'in_review'].includes(app.status)) return i.followUp({ content: 'Cette candidature a déjà été traitée ou son dossier est introuvable.', flags: MessageFlags.Ephemeral });
  const status = { accept: 'acceptée', refuse: 'refusée', interview: 'entretien demandé', details: 'précisions demandées' }[action];
  if (!status) return i.followUp({ content: 'Action invalide.', flags: MessageFlags.Ephemeral });
  if (isFamily && action === 'accept') {
    const candidate = await i.guild.members.fetch(memberId);
    if (!verifiedForRecruitment(candidate)) return i.followUp({ content: 'Ce candidat doit terminer sa vérification et accepter le règlement avant de pouvoir rejoindre la famille.', flags: MessageFlags.Ephemeral });
    if (inFamily(candidate)) return i.followUp({ content: 'Cette personne possède déjà un grade familial ; vérifie son dossier avant de valider.', flags: MessageFlags.Ephemeral });
    if (!roles.test) throw new Error('Le rôle Membre Test n’est pas configuré.');
    await candidate.roles.add(roles.test, 'Candidature famille acceptée');
  }
  if (!isFamily && action === 'accept') {
    const candidate = await i.guild.members.fetch(memberId);
    if (!roles[team]) throw new Error(`Le rôle ${teamLabels[team]} n’est pas configuré.`);
    if(!inFamily(candidate))throw Error('Ce candidat ne fait plus partie de la famille.');
    require('../utils/qgAdmin').hierarchy(reviewer,candidate,await i.guild.members.fetchMe(),[await i.guild.roles.fetch(roles[team])]);
    const members = await require('../utils/qgMembers')(i.guild);
    const occupied = [...members.values()].filter(m=>!m.user.bot&&m.roles.cache.has(roles[team])&&!m.roles.cache.has(roles[managerFor[team]])).length;
    if (occupied >= 2 && !candidate.roles.cache.has(roles[team])) return i.followUp({content:'Cette gestion possède déjà ses deux membres (hors responsable). Libère une place avant de valider.',flags:MessageFlags.Ephemeral});
    if (!candidate.roles.cache.has(roles[team])) await candidate.roles.add(roles[team], `Candidature acceptée : ${teamLabels[team]}`);
  }
  app.status = action === 'interview' || action === 'details' ? 'in_review' : action;
  app.updatedAt = Date.now(); app.updatedBy = i.user.id;
  if (!isFamily && app.messageId) {
    save(s => { s[table][memberId][team] = app; });
    await i.editReply(managementPayload(app));
    const user = await i.client.users.fetch(memberId);
    if (action === 'accept') {
      const leads = [...(await require('../utils/qgMembers')(i.guild)).values()].filter(m => !m.user.bot && m.roles.cache.has(roles[managerFor[team]])).map(m => m.id);
      const news = await i.guild.channels.fetch(MANAGEMENT_NEWS).catch(() => null);
      const contact = leads.length ? leads.map(id => `<@${id}>`).join(', ') : `le <@&${roles[managerFor[team]]}>`;
      await news?.send({ content: `<@${memberId}>`, embeds: [embed('🎉 Candidature acceptée', `Félicitations <@${memberId}>, ta candidature **${teamLabels[team]}** est acceptée !\n\nConviens d’un horaire avec ${contact} pour ta prise de poste.`).setColor(0x2ecc71)], allowedMentions: { parse: [], users: [memberId, ...leads] } }).catch(() => {});
    } else await user.send(`Ta candidature pour ${teamLabels[team]} a été **refusée** par l’équipe.`).catch(() => {});
    return;
  }
  if (isFamily) save(s => { s[table][memberId] = app; }); else save(s => { s[table][memberId][team] = app; });
  const user = await i.client.users.fetch(memberId);
  await user.send(`Ta candidature${team ? ` pour ${teamLabels[team]}` : ''} a été **${status}** par l’équipe. ${action === 'interview' ? 'La gestion te contactera pour organiser un entretien.' : action === 'details' ? 'Réponds à l’équipe via le dossier pour fournir les précisions demandées.' : ''}`).catch(() => {});
  await i.editReply({ embeds: [embed('Candidature mise à jour', `Décision : **${status}**\nTraitée par <@${i.user.id}> • <t:${Math.floor(Date.now() / 1000)}:f>`)], components: [] });
}

async function handle(i) {
 if (i.customId?.startsWith('qgs:family-decision:')) return require('./qgInterviews').legacy(i);
  if (i.isModalSubmit() && i.customId.startsWith('qgs:management-modal:')) {await i.deferReply({flags:MessageFlags.Ephemeral});return require('../utils/qgAdmin').serial('qg-management-apply:'+i.user.id,()=>submitManagement(i,i.customId.split(':')[2]));}
  if (i.isButton() && (i.customId.startsWith('qgs:management-decision:') || i.customId.startsWith('qgs:family-decision:'))) return decision(i);
  if (!i.isModalSubmit() && !i.isButton()) return false;
  return false;
}

async function directMessage(message) {
  if (message.author.bot || message.guildId) return false;
  const all = state().schoolFamilyRecruitment || {}, app = all[message.author.id];
  if (!app || app.status !== 'in_progress') return false;
  const text = message.content.trim();
  if (text.toLowerCase() === 'annuler') { save(s => { s.schoolFamilyRecruitment[message.author.id].status = 'cancelled'; s.schoolFamilyRecruitment[message.author.id].updatedAt = Date.now(); }); await message.reply('Candidature annulée. Tu pourras recommencer depuis le panel.'); return true; }
  const guild = await message.client.guilds.fetch(config.guildId);
  const member = await guild.members.fetch({ user: message.author.id, force: true }).catch(() => null);
  if (!member || !verifiedForRecruitment(member)) { await message.reply(verificationRequired(member)); return true; }
  if (!text && !message.attachments.size) return message.reply('Envoie une réponse écrite pour continuer.');
  const questions = app.questions ||= previousQuestions;
  app.answers[app.step] = (text || '[Pièce jointe fournie]').slice(0, 1500);
  app.answerDurations ||= [];
  app.answerDurations[app.step] = app.questionStartedAt ? Math.max(0, Date.now() - app.questionStartedAt) : null;
  app.questionStartedAt = Date.now();
  app.step++;
  if (app.step >= questions.length) {
    app.status = 'submitted';
    await submitFamily(message.author.id, app, message.client);
    return true;
  }
  save(s => { s.schoolFamilyRecruitment[message.author.id] = app; });
  await message.reply({ embeds: [embed(`Candidature famille • ${app.step + 1}/${questions.length}`, questions[app.step] + '\n\nRéponds directement. Écris `annuler` pour arrêter.')] });
  return true;
}

module.exports = { handle, directMessage, beginFamilyRecruitment, beginManagementApplication, familyQuestions, MANAGEMENT_CHANNEL, _test: { managementPayload, submitManagement, decisionInternal, inFamily, managerFor, verifiedForRecruitment, verificationProblem } };
