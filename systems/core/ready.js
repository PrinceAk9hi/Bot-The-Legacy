// Démarrage du bot (ClientReady).
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const PROTECTED_USER_IDS = new Set(require("../../config/soulSociety").SECURITY.protectedUserIds);
const { Events } = require("discord.js");
const { startServerTagWatch } = require("../../systems/serverTagWatch");

module.exports = function (client, core) {
const restoreActiveVoiceControls = (...args) => core.restoreActiveVoiceControls(...args);

// ======================================================
// READY
// ======================================================

client.once(
    Events.ClientReady,
    async readyClient => {
        try {
            if(await require('../../utils/qgGuildPolicy').leaveSoulSociety(readyClient))console.log('✅ Bot de gestion : Soul Society quitté, activité centrée sur le QG.');
        } catch(error) { console.warn('Départ de Soul Society impossible :',error.code||error.name); }
        console.log("");

        console.log(
            "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        );

        console.log(
            `✅ ${readyClient.user.tag} est connecté !`
        );

        console.log(
            `🛡️ ${PROTECTED_USER_IDS.size} compte(s) protégé(s)`
        );

        console.log(
            "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
        );

        try {
            // ==================================================
            // ENREGISTREMENT COMMANDES
            // ==================================================

            const result =
                await client.reloadCommands();

            console.log(
                `✅ ${result.commands} commande(s) = chargée(s) ; /rank, /mrankup, /sound et /stopsound publiées sur ${result.guilds} serveur(s) !`
            );

            console.log("");

            console.log(
                "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
            );

            // ==================================================
            // COMMANDES PRINCIPALES
            // ==================================================

            console.log(
                "🔎 =rank autocomplete :",
                typeof client.commands
                    .get(
                        "rank"
                    )
                    ?.autocomplete ===
                    "function"
                    ? "✅ présent"
                    : "❌ absent"
            );

            console.log(
                "👤 =user :",
                client.commands.has(
                    "user"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "🐕 /ch :",
                client.commands.has(
                    "ch"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "🔒 /mn :",
                client.commands.has(
                    "mn"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "📜 =setuplogs :",
                client.commands.has(
                    "setuplogs"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            // ==================================================
            // CANDIDATURES
            // ==================================================

            console.log(
                "📨 =candidature :",
                client.commands.has(
                    "candidature"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "📝 =setupcandidature :",
                client.commands.has(
                    "setupcandidature"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            // ==================================================
            // TICKETS
            // ==================================================

            console.log(
                "🎫 =setuptickets :",
                client.commands.has(
                    "setuptickets"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            // ==================================================
            // MANAGE ROLE
            // ==================================================

            

            // ==================================================
            // AUTRES SYSTÈMES
            // ==================================================

            console.log(
                "🛠️ Maintenance :",
                client.commands.has(
                    "maintenance"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "↩️ Rollback :",
                client.commands.has(
                    "rollback"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "👁️ Surveillance :",
                client.commands.has(
                    "surveillance"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            

            console.log(
                "🎮 Soul Games :",
                client.commands.has(
                    "soulgames"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "🕵️ Imposteur :",
                client.commands.has(
                    "imposteur"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "🐺 Loup-Garou :",
                client.commands.has(
                    "loupgarou"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "🎯 Wanted :",
                client.commands.has(
                    "wanted"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "💘 Ship :",
                client.commands.has(
                    "ship"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "💍 Union :",
                client.commands.has(
                    "union"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "💔 DelUnion :",
                client.commands.has(
                    "delunion"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log(
                "📊 Analyse :",
                client.commands.has(
                    "analyse"
                )
                    ? "✅ chargé"
                    : "❌ absent"
            );

            console.log("");

            console.log(
                "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
            );

            // ==================================================
            // SYSTÈMES DE BASE
            // ==================================================

            console.log(
                "🎙️ Recrutement vocal : ✅ actif"
            );

            console.log(
                "🏢 Salons vocaux temporaires :",
                client.tempVoiceSystem
                    ? "✅ actif"
                    : "❌ absent"
            );

            console.log(
                "🔗 Changement Roblox : ✅ actif"
            );

            console.log(
                "📊 Statistiques Discord :",
                client.activityStats
                    ? "✅ actif"
                    : "❌ absent"
            );

            console.log(
                "📜 Logs complets :",
                client.logs
                    ? "✅ actif"
                    : "❌ absent"
            );

            console.log(
                "💾 Persistance CH/MN : ✅ active"
            );

            console.log(
                "🛡️ Protection comptes : ✅ active"
            );

            console.log(
                "👁️ Activités Discord : ✅ intent chargé"
            );

            console.log(
                "📨 Panel candidature dynamique : ✅ actif"
            );

            console.log(
                "🎫 Système tickets : ✅ actif"
            );

            

            // ==================================================
            // SURVEILLANCE TAG SERVEUR
            // ==================================================

            startServerTagWatch(
                client
            );

            console.log(
                "🏷️ Surveillance tag serveur : ✅ active"
            );

            console.log(
                "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
            );

            // ==================================================
            // RESTAURATION CH/MN
            // ==================================================

            await restoreActiveVoiceControls();

        } catch (error) {
            console.error(
                "❌ Synchronisation :",
                error
            );
        }
    }
);

};
