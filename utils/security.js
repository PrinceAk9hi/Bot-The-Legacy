const { SECURITY, ROLES } = require("../config/soulSociety");
const { MessageFlags, ApplicationCommandOptionType } = require("discord.js");

const FOUNDATION_ROLE_IDS = [ROLES.founderMalach, ROLES.founderMrLarbi, ROLES.rightHand];
const OWNER_ID = SECURITY.ownerUserId;

// Commandes ouvertes aux membres (memberCare.personal) et aux recruteurs (memberCare.recruiter).
// Une seule liste pour les commandes slash et préfixe : ajouter une commande ici l'ouvre des deux côtés.
const MEMBER_COMMANDS = Object.freeze(["bienvenue", "mon-profil", "carte", "absence", "anniversaire", "sound", "stopsound", "play", "musique", "queue", "skip", "casino", "solde", "daily", "slots", "roulette", "blackjack", "mines", "classement-casino", "stats-casino"]);
const RECRUITER_COMMANDS = Object.freeze(["suivi-test", "convocation"]);

function hasBypass(subject) {
    const member = subject?.member || subject;
    const userId = subject?.user?.id || member?.user?.id || member?.id;
    if (userId && SECURITY.deniedBypassUserIds?.includes(String(userId))) return false;
    if (userId && SECURITY.bypassUserIds.includes(String(userId))) return true;
    const roles = member?.roles;
    return [...SECURITY.bypassRoleIds, ...FOUNDATION_ROLE_IDS].some(id =>
        roles?.cache?.has?.(id) || (Array.isArray(roles) && roles.includes(id))
    );
}

function hasAccessPermission(member, permission) {
    return hasBypass(member) || Boolean(member?.permissions?.has?.(permission));
}

function isProtectedUser(userId, action = "") {
    if (!SECURITY.enabled || !userId) return false;
    const id = String(userId);
    return SECURITY.protectedUserIds.includes(id) ||
        (action === "derank" && SECURITY.derankProtectedUserIds.includes(id));
}

// Vrai si la cible est protégée contre cette action, sauf quand c'est le propriétaire qui agit.
function isProtectedFrom(actorId, targetId, action = "") {
    return String(actorId) !== OWNER_ID && isProtectedUser(targetId, action);
}

function findProtectedTarget(options, action = "") {
    if (!Array.isArray(options)) return null;
    for (const option of options) {
        const nested = findProtectedTarget(option.options, action);
        if (nested) return nested;
        if ((option.type === ApplicationCommandOptionType.User ||
             option.type === ApplicationCommandOptionType.Mentionable) &&
            isProtectedUser(option.value, action)) return String(option.value);
    }
    return null;
}

async function blockProtectedInteraction(interaction, action = interaction.commandName) {
    if (interaction.user.id === OWNER_ID) return false;
    const target = findProtectedTarget(interaction.options?.data, action);
    if (!target) return false;
    const payload = { content: "🛡️ Ce compte est protégé contre cette action." };
    if (interaction.deferred) await interaction.editReply(payload);
    else if (interaction.replied) await interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral });
    else await interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
    return true;
}

module.exports = { OWNER_ID, MEMBER_COMMANDS, RECRUITER_COMMANDS, hasBypass, hasAccessPermission, isProtectedUser, isProtectedFrom, findProtectedTarget, blockProtectedInteraction };

// Restriction commune à toutes les commandes slash ; ne bloque pas les panels publics.
async function blockUnauthorizedSlash(interaction) {
    const autocomplete = interaction.isAutocomplete?.();
    if (!autocomplete && !interaction.isChatInputCommand?.()) return false;
    if (interaction.guildId) {
        if (interaction.commandName === 'delc') {
            const allowed = interaction.memberPermissions?.has?.('ManageChannels') || interaction.memberPermissions?.has?.('Administrator');
            if (allowed) return false;
        }
        if (interaction.commandName === 'logs') {
            const allowed = hasBypass(interaction) || interaction.memberPermissions?.has?.('Administrator');
            if (allowed) return false;
            void interaction.client.logs?.emit?.(interaction.guild, { category:'security', type:'unauthorized_logs_access', title:'Tentative non autorisée d’accès à /logs', actor:interaction.user?.id, channel:interaction.channelId, source:'Contrôle d’accès slash', severity:'warning' }).catch(()=>{});
        }
        if (hasBypass(interaction)) return false;
        const { personal, recruiter } = require("./memberCare");
        if (MEMBER_COMMANDS.includes(interaction.commandName) && personal(interaction.member)) return false;
        if (RECRUITER_COMMANDS.includes(interaction.commandName) && recruiter(interaction.member)) return false;
    }
    if (autocomplete) await interaction.respond([]);
    else await interaction.reply({ content: "❌ Les commandes sont réservées à Aven, aux rôles bypass et à la fondation.", flags: MessageFlags.Ephemeral });
    return true;
}
module.exports.blockUnauthorizedSlash = blockUnauthorizedSlash;

function canUseCommand(subject, name) {
    if (['ad', 'line', 'bot'].includes(name)) return (subject?.user?.id || subject?.member?.user?.id || subject?.id) === OWNER_ID;
    if (hasBypass(subject)) return true;
    const member = subject.member || subject;
    const { personal, recruiter } = require('./memberCare');
    if (MEMBER_COMMANDS.includes(name)) return personal(member);
    return RECRUITER_COMMANDS.includes(name) && recruiter(member);
}
module.exports.canUseCommand = canUseCommand;
