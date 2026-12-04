const { normalizeComponentId, migrateDataDirectory } = require("./utils/soulMigration");
migrateDataDirectory(require("path").join(__dirname, "data"));

const { isProtectedUser } = require("./utils/security");

require("dotenv").config();

// ======================================================
// VÉRIFICATION ENV
// ======================================================

console.log(
    "TOKEN DISCORD :",
    process.env.TOKEN
        ? "✅ chargé"
        : "❌ absent"
);

console.log(
    "ROBLOX COOKIE :",
    process.env.ROBLOX_COOKIE
        ? "✅ chargé"
        : "❌ absent"
);

console.log(
    "ROBLOX GROUP :",
    process.env.ROBLOX_GROUP_ID
        ? `✅ ${process.env.ROBLOX_GROUP_ID}`
        : "❌ absent"
);

// ======================================================
// IMPORTS
// ======================================================

const {
    Client,
    Collection,
    GatewayIntentBits,
    Partials,
    Events
} = require("discord.js");

// ======================================================
// SYSTÈMES PRINCIPAUX
// ======================================================

const registerLogsSystem =
    require("./systems/logs");

const registerRecruitmentSystem =
    require("./systems/recrutement");

const registerRecruitmentVoiceSystem =
    require("./systems/recrutementVocal");

const registerTempVoiceSystem =
    require("./systems/tempVoice");

const registerRobloxLinkPanel =
    require("./systems/robloxLinkPanel");

const registerActivityStats =
    require("./systems/activityStats");

// ======================================================
// PANEL CANDIDATURE DYNAMIQUE
// ======================================================

const registerCandidaturePanelWatch =
    require("./systems/candidaturePanelWatch");

// ======================================================
// SYSTÈME TICKETS
// ======================================================

const registerTicketSystem =
    require("./systems/tickets");

// ======================================================
// MANAGE ROLE
// ======================================================



// ======================================================
// PERSISTANCE
// ======================================================

const {
    loadControlStates,
    saveControlStates
} =
    require("./utils/controlStates");

// ======================================================
// COMPTES PROTÉGÉS
// ======================================================

const PROTECTED_USER_IDS = new Set(require("./config/soulSociety").SECURITY.protectedUserIds);

// ======================================================
// CLIENT
// ======================================================

const client =
    new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMembers,
            GatewayIntentBits.GuildVoiceStates,
            GatewayIntentBits.GuildModeration,
            GatewayIntentBits.GuildInvites,
            GatewayIntentBits.GuildWebhooks,
            GatewayIntentBits.GuildScheduledEvents,
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.DirectMessages,
            GatewayIntentBits.GuildMessageReactions,
            GatewayIntentBits.MessageContent,
            GatewayIntentBits.GuildPresences
        ],

        partials: [Partials.Message, Partials.Channel, Partials.Reaction],
        presence: {
            status:
                "dnd"
        }
    });

// ======================================================
// STOCKAGES
// ======================================================

client.prependListener(Events.InteractionCreate, interaction => {
    if (interaction.customId) interaction.customId = normalizeComponentId(interaction.customId);
});

require("./systems/lineControl")(client);

client.commands =
    new Collection();

client.chiens =
    new Map();

client.menottes =
    new Map();

client.previousVoice =
    new Map();

client.lockedNames =
    new Map();

// ======================================================
// PROTECTION
// ======================================================

client.protectedUserIds =
    PROTECTED_USER_IDS;

client.isProtectedUser =
    isProtectedUser;

// ======================================================
// PERSISTANCE CH / MN / PSEUDO
// ======================================================

loadControlStates(
    client
);

client.saveControlStates =
    function () {
        return saveControlStates(
            client
        );
    };

// ======================================================
// MODULES DU NOYAU (systems/core)
// ======================================================

// Chaque module reçoit le client et « core », qui regroupe les fonctions de tous les modules.
const core = {};
Object.assign(core, require("./systems/core/commandLoader")(client, core));
Object.assign(core, require("./systems/core/interactionGuards")(client, core));
Object.assign(core, require("./systems/core/userPanel")(client, core));
Object.assign(core, require("./systems/core/commandRouter")(client, core));
const { loadCommands, registerCommandSystems } = core;

// ======================================================
// LANCEMENT SYSTÈMES PRINCIPAUX
// ======================================================

// Logs
registerLogsSystem(
    client
);

require("./systems/memberOnboarding")(client);
require("./systems/interviewPanel")(client);
require("./systems/memberCare")(client);
require("./systems/userActions")(client);
require("./systems/familyLife")(client);
require("./systems/music")(client);
require("./systems/soundboard")(client);
require("./systems/radio")(client);
require("./systems/accessControls")(client);
require("./systems/entryVerification")(client);
require("./systems/prefixCommands")(client);
require("./systems/soulActivity")(client);
require("./systems/managementApplications")(client);

// Candidatures
registerRecruitmentSystem(
    client
);

// Panel candidature dynamique
registerCandidaturePanelWatch(
    client
);

// Tickets
registerTicketSystem(
    client
);

// ManageRole


// Vocal recrutement
registerRecruitmentVoiceSystem(
    client
);

// Salons temporaires
registerTempVoiceSystem(
    client
);

// Roblox
// Panel Roblox désactivé ; liaison par commandes conservée.

// Stats
registerActivityStats(
    client
);

// ======================================================
// PREMIER CHARGEMENT LOCAL DES COMMANDES
// ======================================================

try {
    loadCommands();

    registerCommandSystems();

} catch (error) {
    console.error(
        "❌ Préchargement commandes :",
        error
    );
}

require("./systems/core/interactions")(client, core);

Object.assign(core, require("./systems/core/controlEnforcement")(client, core));

require("./systems/core/ready")(client, core);

// ======================================================
// ARRÊT PROPRE
// ======================================================

function saveBeforeExit() {
    try { client.soulActivity?.save(); } catch { console.error("❌ Sauvegarde activité datée impossible."); }
    try {
        client.saveControlStates();

    } catch (error) {
        console.error(
            "❌ Sauvegarde ControlStates :",
            error
        );
    }

    try {
        client.soulActivity?.save();
        if (
            typeof client.activityStats
                ?.save ===
                "function"
        ) {
            client.activityStats.save();

        } else if (
            typeof client.activityStats
                ?.saveStats ===
                "function"
        ) {
            client.activityStats.saveStats();
        }

    } catch (error) {
        console.error(
            "❌ Sauvegarde ActivityStats :",
            error
        );
    }

    console.log(
        "💾 États sauvegardés avant arrêt."
    );
}

// ======================================================
// SIGINT
// ======================================================

process.on(
    "SIGINT",
    () => {
        saveBeforeExit();

        client.destroy();

        process.exit(
            0
        );
    }
);

// ======================================================
// SIGTERM
// ======================================================

process.on(
    "SIGTERM",
    () => {
        saveBeforeExit();

        client.destroy();

        process.exit(
            0
        );
    }
);

// ======================================================
// ERREURS
// ======================================================

process.on(
    "unhandledRejection",
    error => {
        console.error(
            "❌ Unhandled rejection :",
            error
        );
    }
);

process.on(
    "uncaughtException",
    error => {
        console.error(
            "❌ Uncaught exception :",
            error
        );
    }
);

// ======================================================
// CONNEXION
// ======================================================

if (
    !process.env.TOKEN
) {
    console.error(
        "❌ Impossible de lancer le bot : TOKEN absent."
    );

    process.exit(
        1
    );
}

require("./systems/botOwnerTools").register(client);
require("./systems/qgServer")(client);

client.on(Events.GuildCreate, async guild => {
    if(guild.id!==require('./utils/qgGuildPolicy').SOUL_SOCIETY_ID)return;
    try { await guild.leave(); console.log('Bot de gestion : départ de Soul Society après réinvitation.'); }
    catch(error) { console.warn('Départ de Soul Society impossible :',error.code||error.name); }
});
client.login(
    process.env.TOKEN
);
