// Écouteur principal des interactions.
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const { Events, MessageFlags } = require("discord.js");
const { blockUnauthorizedSlash, OWNER_ID } = require("../../utils/security");

module.exports = function (client, core) {
const isAnySelectInteraction = (...args) => core.isAnySelectInteraction(...args);
const checkComponentMaintenance = (...args) => core.checkComponentMaintenance(...args);
const replyMaintenanceBlocked = (...args) => core.replyMaintenanceBlocked(...args);
const handleUserChannelSelect = (...args) => core.handleUserChannelSelect(...args);
const handleUserButton = (...args) => core.handleUserButton(...args);
const routeCommandButton = (...args) => core.routeCommandButton(...args);
const routeCommandSelect = (...args) => core.routeCommandSelect(...args);
const routeCommandModal = (...args) => core.routeCommandModal(...args);
const checkCommandMaintenance = (...args) => core.checkCommandMaintenance(...args);
const findProtectedUserInOptions = (...args) => core.findProtectedUserInOptions(...args);
const replyProtected = (...args) => core.replyProtected(...args);

// ======================================================
// INTERACTIONS
// ======================================================

client.on(
    Events.InteractionCreate,
    async interaction => {
        try {
            if (require('../../systems/journal').owns(interaction)) return await require('../../systems/journal').handle(interaction);
            if (interaction.customId?.startsWith('qgp:')) return await require('../../systems/qgProfileCatchup').handle(interaction);
            if (interaction.customId?.startsWith('ownerDM:')) return await require('../../systems/botOwnerTools').handle(interaction);
            if (interaction.isChatInputCommand() && ['mp','mpall'].includes(interaction.commandName)) return await require('../../systems/botOwnerTools').execute(interaction);
            if (interaction.customId?.startsWith("delc:")) {
                await client.commands.get("delc")?.handleComponent(interaction);
                return;
            }
            if (interaction.isChatInputCommand() && !["rank", "mrankup", "sound", "stopsound", "logs", "delc", "mp", "mpall"].includes(interaction.commandName)) {
                await interaction.reply({ content: 'Les commandes utilisent maintenant le préfixe =. Tape =aide pour les retrouver.', flags: MessageFlags.Ephemeral });
                return;
            }
            if (interaction.customId?.startsWith('prefix-run:') || interaction.customId?.startsWith('prefix-result:')) {
                await client.prefixCommands.handle(interaction);
                return;
            }
            if (await blockUnauthorizedSlash(interaction)) return;
            // ==================================================
            // AUTOCOMPLETE
            // ==================================================

            if (
                interaction.isAutocomplete()
            ) {
                const command =
                    client.commands.get(
                        interaction.commandName
                    );

                if (
                    !command ||
                    typeof command.autocomplete !==
                        "function"
                ) {
                    try {
                        await interaction.respond(
                            []
                        );
                    } catch {}

                    return;
                }

                try {
                    await command.autocomplete(
                        interaction,
                        client
                    );

                } catch (error) {
                    console.error(
                        `❌ Autocomplete =${interaction.commandName} :`,
                        error
                    );

                    try {
                        await interaction.respond(
                            []
                        );
                    } catch {}
                }

                return;
            }

            // ==================================================
            // MAINTENANCE COMPOSANTS
            // ==================================================

            if (
                interaction.isButton() ||
                isAnySelectInteraction(
                    interaction
                ) ||
                interaction.isModalSubmit()
            ) {
                const maintenance =
                    checkComponentMaintenance(
                        interaction
                    );

                if (
                    maintenance.blocked
                ) {
                    await replyMaintenanceBlocked(
                        interaction,
                        maintenance
                    );

                    return;
                }
            }

            if (interaction.customId?.startsWith("music:") || interaction.customId?.startsWith("music-search:")) {
                await client.soulMusic.handle(interaction);
                return;
            }

            if (interaction.customId?.startsWith("conf:") || interaction.customId?.startsWith("confhome:")) {
                await require("../../systems/conferences").handle(interaction);
                return;
            }

            if (interaction.customId?.startsWith("radio:")) {
                await require("../../systems/radioPanel").handle(interaction);
                return;
            }

            if (interaction.customId?.startsWith("userpage:")) {
                await require("../../utils/userPanel").handle(interaction);
                return;
            }

            if (interaction.customId?.startsWith("memberctl:")) {
                await client.userActions(interaction);
                return;
            }

            // ==================================================
            // /USER CHANNEL SELECT
            // ==================================================

            if (
                interaction.isChannelSelectMenu() &&
                interaction.customId.startsWith(
                    "user_move_"
                )
            ) {
                await handleUserChannelSelect(
                    interaction
                );

                return;
            }

            // ==================================================
            // /USER BUTTONS
            // ==================================================

            if (
                interaction.isButton() &&
                interaction.customId.startsWith(
                    "user_"
                )
            ) {
                await handleUserButton(
                    interaction
                );

                return;
            }

            // ==================================================
            // BUTTONS COMMANDES
            // ==================================================

            if (
                interaction.isButton()
            ) {
                const handled =
                    await routeCommandButton(
                        interaction
                    );

                if (
                    handled
                ) {
                    return;
                }
            }

            // ==================================================
            // SELECT MENUS COMMANDES
            // SELECT MENUS DES COMMANDES
            // ==================================================

            if (
                interaction.isStringSelectMenu() ||
                interaction.isUserSelectMenu() ||
                interaction.isRoleSelectMenu()
            ) {
                const handled =
                    await routeCommandSelect(
                        interaction
                    );

                if (
                    handled
                ) {
                    return;
                }
            }

            // ==================================================
            // MODALS COMMANDES
            // ==================================================

            if (
                interaction.isModalSubmit()
            ) {
                const handled =
                    await routeCommandModal(
                        interaction
                    );

                if (
                    handled
                ) {
                    return;
                }
            }

            // ==================================================
            // SLASH UNIQUEMENT
            // ==================================================

            if (
                !interaction.isChatInputCommand()
            ) {
                return;
            }

            const command =
                client.commands.get(
                    interaction.commandName
                );

            if (
                !command
            ) {
                if (
                    !interaction.replied &&
                    !interaction.deferred
                ) {
                    await interaction.reply({
                        content:
                            "❌ Commande introuvable.",

                        flags:
                            MessageFlags.Ephemeral
                    }).catch(
                        () => {}
                    );
                }

                return;
            }

            const startedAt =
                Date.now();

            // ==================================================
            // MAINTENANCE
            // ==================================================

            const maintenance =
                checkCommandMaintenance(
                    interaction.commandName
                );

            if (
                maintenance.blocked
            ) {
                console.log(
                    `🛠️ =${interaction.commandName} bloquée : maintenance`
                );

                await replyMaintenanceBlocked(
                    interaction,
                    maintenance
                );

                await client.logs
                    ?.logCommand(
                        interaction,
                        {
                            status:
                                "blocked",

                            durationMs:
                                Date.now() -
                                startedAt,

                            note:
                                `Maintenance : ${maintenance.serviceLabel || maintenance.service || "service"}`
                        }
                    )
                    .catch(
                        () => {}
                    );

                return;
            }

            // ==================================================
            // PROTECTION COMPTES
            // ==================================================

            const protectedTarget =
                interaction.user.id === OWNER_ID ? null : findProtectedUserInOptions(interaction.options.data, interaction.commandName);

            if (
                protectedTarget
            ) {
                console.log(
                    `🛡️ =${interaction.commandName} bloquée sur ${protectedTarget}`
                );

                await replyProtected(
                    interaction
                );

                await client.logs
                    ?.logCommand(
                        interaction,
                        {
                            status:
                                "blocked",

                            durationMs:
                                Date.now() -
                                startedAt,

                            note:
                                `Cible protégée : ${protectedTarget}`
                        }
                    )
                    .catch(
                        () => {}
                    );

                return;
            }

            console.log(
                `⚡ Commande reçue : =${interaction.commandName} par ${interaction.user.tag}`
            );

            let executionError =
                null;

            // ==================================================
            // EXECUTION
            // ==================================================

            try {
                await command.execute(
                    interaction,
                    client
                );

            } catch (error) {
                executionError =
                    error;

                console.error(
                    `❌ =${interaction.commandName} :`,
                    error
                );

                try {
                    if (
                        interaction.deferred
                    ) {
                        await interaction.editReply({
                            content:
                                "❌ Une erreur est survenue."
                        });

                    } else if (
                        interaction.replied
                    ) {
                        await interaction.followUp({
                            content:
                                "❌ Une erreur est survenue.",

                            flags:
                                MessageFlags.Ephemeral
                        });

                    } else {
                        await interaction.reply({
                            content:
                                "❌ Une erreur est survenue.",

                            flags:
                                MessageFlags.Ephemeral
                        });
                    }

                } catch {}
            }

            // ==================================================
            // LOG AUTOMATIQUE
            // ==================================================

            await client.logs
                ?.logCommand(
                    interaction,
                    {
                        status:
                            executionError
                                ? "error"
                                : "success",

                        error:
                            executionError,

                        durationMs:
                            Date.now() -
                            startedAt
                    }
                )
                .catch(
                    error => {
                        console.error(
                            "❌ Log commande :",
                            error
                        );
                    }
                );

        } catch (error) {
            console.error(
                "❌ Interaction globale :",
                error
            );

            try {
                if (
                    !interaction.replied &&
                    !interaction.deferred
                ) {
                    await interaction.reply({
                        content:
                            "❌ Une erreur interne est survenue.",

                        flags:
                            MessageFlags.Ephemeral
                    });
                }

            } catch {}
        }
    }
);

};
