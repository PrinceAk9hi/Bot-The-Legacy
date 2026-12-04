// Chargement des commandes, systèmes exportés par les commandes et /update.
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const fs = require("fs");
const path = require("path");
const { Collection, REST, Routes } = require("discord.js");

module.exports = function (client, core) {

// ======================================================
// DOSSIER COMMANDES
// ======================================================

const commandsPath =
    path.join(__dirname, "..", "..",
        "commandes"
    );

// ======================================================
// CHARGEMENT COMMANDES
// ======================================================

function loadCommands() {
    const collection =
        new Collection();

    const commandsJSON =
        [];

    let files =
        [];

    try {
        files =
            fs.readdirSync(
                commandsPath
            )
                .filter(
                    file =>
                        file.endsWith(
                            ".js"
                        )
                )
                .sort();

    } catch (error) {
        console.error(
            "❌ Impossible de lire le dossier commandes :",
            error
        );

        client.commands =
            collection;

        return commandsJSON;
    }

    console.log("");

    console.log(
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    );

    console.log(
        "🔄 Chargement des commandes..."
    );

    for (
        const file
        of files
    ) {
        const filePath =
            path.join(
                commandsPath,
                file
            );

        try {
            delete require.cache[
                require.resolve(
                    filePath
                )
            ];

            const command =
                require(
                    filePath
                );

            if (
                !command?.data ||
                typeof command.execute !==
                    "function"
            ) {
                console.log(
                    `❌ Commande invalide : ${file}`
                );

                continue;
            }

            if (
                !command.data.name
            ) {
                console.log(
                    `❌ Nom de commande absent : ${file}`
                );

                continue;
            }

            collection.set(
                command.data.name,
                command
            );

            commandsJSON.push(
                { ...command.data.toJSON(), default_member_permissions: null }
            );

            console.log(
                `✅ Commande chargée : ${file} → /${command.data.name}`
            );

            if (
                typeof command.autocomplete ===
                    "function"
            ) {
                console.log(
                    `   ↳ 🔎 Autocomplete détecté pour /${command.data.name}`
                );
            }

        } catch (error) {
            console.error(
                `❌ ${file} :`,
                error
            );
        }
    }

    client.commands =
        collection;

    console.log(
        `📦 ${commandsJSON.length} commande(s) chargée(s)`
    );

    console.log(
        "━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    );

    console.log("");

    return commandsJSON;
}

// ======================================================
// RÉCUPÉRATION MODULE COMMANDE
// ======================================================

function getCommandModule(
    name
) {
    return (
        client.commands.get(
            name
        ) ||
        null
    );
}

// ======================================================
// SYSTÈMES EXPORTÉS PAR LES COMMANDES
// ======================================================

function registerCommandSystems() {
    // ==================================================
    // MAINTENANCE
    // ==================================================

    try {
        const maintenance =
            getCommandModule(
                "maintenance"
            )
                ?.maintenanceSystem;

        maintenance
            ?.register
            ?.(client);

        if (
            maintenance
        ) {
            client.maintenanceSystem =
                maintenance;
        }

    } catch (error) {
        console.error(
            "❌ Register Maintenance :",
            error
        );
    }

    // ==================================================
    // SURVEILLANCE
    // ==================================================

    try {
        const surveillance =
            getCommandModule(
                "surveillance"
            )
                ?.surveillanceSystem;

        surveillance
            ?.register
            ?.(client);

        if (
            surveillance
        ) {
            client.surveillanceSystem =
                surveillance;
        }

    } catch (error) {
        console.error(
            "❌ Register Surveillance :",
            error
        );
    }

    // ==================================================
    // TRIBUNAL
    // ==================================================



    // ==================================================
    // SOUL GAMES
    // ==================================================

    try {
        const soulGames =
            getCommandModule(
                "soulgames"
            )
                ?.soulGamesSystem;

        soulGames
            ?.register
            ?.(client);

        if (
            soulGames
        ) {
            client.soulGamesSystem =
                soulGames;
        }

    } catch (error) {
        console.error(
            "❌ Register Soul Games :",
            error
        );
    }

    // ==================================================
    // IMPOSTEUR
    // ==================================================

    try {
        const imposteur =
            getCommandModule(
                "imposteur"
            )
                ?.imposteurSystem;

        imposteur
            ?.register
            ?.(client);

        if (
            imposteur
        ) {
            client.imposteurSystem =
                imposteur;
        }

    } catch (error) {
        console.error(
            "❌ Register Imposteur :",
            error
        );
    }

    // ==================================================
    // LOUP-GAROU
    // ==================================================

    try {
        const loupgarou =
            getCommandModule(
                "loupgarou"
            )
                ?.loupgarouSystem;

        loupgarou
            ?.register
            ?.(client);

        if (
            loupgarou
        ) {
            client.loupgarouSystem =
                loupgarou;
        }

    } catch (error) {
        console.error(
            "❌ Register Loup-Garou :",
            error
        );
    }
}

// ======================================================
// /UPDATE
// ======================================================

client.reloadCommands =
    async function () {
        const commands =
            loadCommands();

        registerCommandSystems();

        const rest =
            new REST({
                version:
                    "10"
            }).setToken(
                process.env.TOKEN
            );

        // ==================================================
        // SUPPRESSION COMMANDES GLOBALES
        // ==================================================

        await rest.put(
            Routes.applicationCommands(
                client.user.id
            ),
            {
                // Seule commande globale : /journal (installable sur un compte, « User Install »).
                body:
                    [require("../../systems/journal").data.toJSON()]
            }
        );

        let guildCount =
            0;

        // ==================================================
        // COMMANDES SERVEUR
        // ==================================================

        for (
            const guild
            of client.guilds.cache.values()
        ) {
            try {
                await rest.put(
                    Routes.applicationGuildCommands(
                        client.user.id,
                        guild.id
                    ),
                    {
                        body:
                            guild.id === require("../../config/qg").guildId
                            ? commands.filter(c => ["casino", "sc", "musique", "profil", "delc", "sync", "cd", "user", "support", "sp", "réunion", "notesmp", "entretien", "mp", "mpall", "rankup", "derank", "effectif", "note", "pdt", "recrutement-stats", "classement", "testanim"].includes(c.name)).map(c => c.name === 'casino' ? {...c,description:'Casino QG • Jeux et jetons fictifs'} : c.name === 'derank' ? require('../../systems/qgGrades').schema('derank').toJSON() : c.name === 'user' ? require('../../systems/qgUserPanel').data.toJSON() : c.name === 'support' ? {...c,options:c.options.filter(o=>o.name!=='installer')} : c.name === 'entretien' ? {...require('../../systems/qgInterviews').data.toJSON(),options:require('../../systems/qgInterviews').data.toJSON().options.filter(o=>o.name!=='installer')} : c.name === 'réunion' ? require('../../systems/qgMeetings').data.toJSON() : c)
                            : guild.id === require("../../config/soulSociety").IDENTITY.guildId
                                ? commands.filter(c => ["rank", "mrankup", "sound", "stopsound", "logs", "delc", "mp", "mpall"].includes(c.name)) : []
                    }
                );

                guildCount++;

            } catch (error) {
                console.error(
                    `❌ Update ${guild.name} :`,
                    error
                );
            }
        }

        // Soul Society is intentionally left; do not publish commands there.
        const qgGuildId = require("../../config/qg").guildId;
        if (!client.guilds.cache.has(qgGuildId)) {
            try {
                await rest.put(Routes.applicationGuildCommands(client.user.id, qgGuildId), { body: commands.filter(command => ["casino", "sc", "musique", "profil", "delc", "sync", "cd", "user", "support", "sp", "réunion", "notesmp", "entretien", "mp", "mpall", "rankup", "derank", "effectif", "note", "pdt", "recrutement-stats", "classement", "testanim"].includes(command.name)).map(c => c.name === 'casino' ? {...c,description:'Casino QG • Jeux et jetons fictifs'} : c.name === 'derank' ? require('../../systems/qgGrades').schema('derank').toJSON() : c.name === 'user' ? require('../../systems/qgUserPanel').data.toJSON() : c.name === 'support' ? {...c,options:c.options.filter(o=>o.name!=='installer')} : c.name === 'entretien' ? {...require('../../systems/qgInterviews').data.toJSON(),options:require('../../systems/qgInterviews').data.toJSON().options.filter(o=>o.name!=='installer')} : c.name === 'réunion' ? require('../../systems/qgMeetings').data.toJSON() : c) });
                guildCount++;
            } catch (error) {
                console.error(`❌ Enregistrement de /setup-serveur sur le QG (${qgGuildId}) :`, error.code || error.message);
                throw error;
            }
        }

        return {
            commands:
                commands.length,

            guilds:
                guildCount
        };
    };


return { loadCommands, getCommandModule, registerCommandSystems };
};
