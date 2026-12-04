// Routage des boutons, menus et modals vers les commandes.
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const { MessageFlags } = require("discord.js");

module.exports = function (client, core) {
const getCommandModule = (...args) => core.getCommandModule(...args);

// ======================================================
// HELPERS ROUTAGE COMPOSANTS
// ======================================================

async function runCommandButtonHandler(
    commandName,
    interaction
) {
    const command =
        getCommandModule(
            commandName
        );

    if (
        !command ||
        typeof command.handleButton !==
            "function"
    ) {
        return false;
    }

    return Boolean(
        await command.handleButton(
            interaction,
            client
        )
    );
}

async function runCommandSelectHandler(
    commandName,
    interaction
) {
    const command =
        getCommandModule(
            commandName
        );

    if (
        !command ||
        typeof command.handleSelect !==
            "function"
    ) {
        return false;
    }

    return Boolean(
        await command.handleSelect(
            interaction,
            client
        )
    );
}

async function runCommandModalHandler(
    commandName,
    interaction
) {
    const command =
        getCommandModule(
            commandName
        );

    if (
        !command ||
        typeof command.handleModal !==
            "function"
    ) {
        return false;
    }

    return Boolean(
        await command.handleModal(
            interaction,
            client
        )
    );
}

// ======================================================
// DÉTECTION DES COMPOSANTS LOUP-GAROU
// ======================================================

function isLoupgarouComponentId(
    customId
) {
    if (
        !customId
    ) {
        return false;
    }

    const prefixes = [
        "lg_info_role_",
        "lg_info_rules_",
        "lg_info_game_",

        "lg_choice_",
        "lg_action_",

        "lg_rules_group_",
        "lg_rules_role_",

        "lg_mayor_join_",
        "lg_mayor_leave_",
        "lg_mayor_vote_",

        "lg_day_vote_",

        "lg_lobby_",
        "lg_join_",
        "lg_leave_",
        "lg_start_",
        "lg_cancel_",
        "lg_config_",
        "lg_preset_",
        "lg_custom_",
        "lg_rule_",
        "lg_role_"
    ];

    return prefixes.some(
        prefix =>
            customId.startsWith(
                prefix
            )
    );
}

// ======================================================
// ROUTEUR BOUTONS COMMANDES
// ======================================================

async function routeCommandButton(
    interaction
) {
    const customId =
        interaction.customId ||
        "";

    // ==================================================
    // LOUP-GAROU PRIORITAIRE
    // ==================================================

    if (
        isLoupgarouComponentId(
            customId
        )
    ) {
        try {
            const handled =
                await runCommandButtonHandler(
                    "loupgarou",
                    interaction
                );

            if (
                handled
            ) {
                return true;
            }

        } catch (error) {
            console.error(
                "❌ Bouton loupgarou :",
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        "❌ Une erreur est survenue.",

                    flags:
                        MessageFlags.Ephemeral
                }).catch(
                    () => {}
                );
            }

            return true;
        }
    }

    // ==================================================
    // AUTRES COMMANDES
    // ==================================================

    const modules = [
        "wanted",
        "ship",
        "union",        "soulgames",
        "imposteur",
        "loupgarou"
    ];

    for (
        const name
        of modules
    ) {
        if (
            name ===
                "loupgarou" &&
            isLoupgarouComponentId(
                customId
            )
        ) {
            continue;
        }

        try {
            const handled =
                await runCommandButtonHandler(
                    name,
                    interaction
                );

            if (
                handled
            ) {
                return true;
            }

        } catch (error) {
            console.error(
                `❌ Bouton ${name} :`,
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        "❌ Une erreur est survenue.",

                    flags:
                        MessageFlags.Ephemeral
                }).catch(
                    () => {}
                );
            }

            return true;
        }
    }

    return false;
}

// ======================================================
// ROUTEUR SELECTS
// ======================================================

async function routeCommandSelect(
    interaction
) {
    const customId =
        interaction.customId ||
        "";

    // ==================================================
    // LOUP-GAROU PRIORITAIRE
    // ==================================================

    if (
        isLoupgarouComponentId(
            customId
        )
    ) {
        try {
            const handled =
                await runCommandSelectHandler(
                    "loupgarou",
                    interaction
                );

            if (
                handled
            ) {
                return true;
            }

        } catch (error) {
            console.error(
                "❌ Select loupgarou :",
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        "❌ Une erreur est survenue.",

                    flags:
                        MessageFlags.Ephemeral
                }).catch(
                    () => {}
                );
            }

            return true;
        }
    }

    // ==================================================
    // AUTRES COMMANDES
    // ==================================================

    const modules = [        "soulgames",
        "imposteur",        "loupgarou"
    ];

    for (
        const name
        of modules
    ) {
        if (
            name ===
                "loupgarou" &&
            isLoupgarouComponentId(
                customId
            )
        ) {
            continue;
        }

        try {
            const handled =
                await runCommandSelectHandler(
                    name,
                    interaction
                );

            if (
                handled
            ) {
                return true;
            }

        } catch (error) {
            console.error(
                `❌ Select ${name} :`,
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        "❌ Une erreur est survenue.",

                    flags:
                        MessageFlags.Ephemeral
                }).catch(
                    () => {}
                );
            }

            return true;
        }
    }

    return false;
}

// ======================================================
// ROUTEUR MODALS
// ======================================================

async function routeCommandModal(
    interaction
) {
    const customId =
        interaction.customId ||
        "";

    // ==================================================
    // LOUP-GAROU PRIORITAIRE
    // ==================================================

    if (
        isLoupgarouComponentId(
            customId
        )
    ) {
        try {
            const handled =
                await runCommandModalHandler(
                    "loupgarou",
                    interaction
                );

            if (
                handled
            ) {
                return true;
            }

        } catch (error) {
            console.error(
                "❌ Modal loupgarou :",
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        "❌ Une erreur est survenue.",

                    flags:
                        MessageFlags.Ephemeral
                }).catch(
                    () => {}
                );
            }

            return true;
        }
    }

    const modules = [
        "soulgames",        "imposteur",
        "loupgarou"
    ];

    for (
        const name
        of modules
    ) {
        if (
            name ===
                "loupgarou" &&
            isLoupgarouComponentId(
                customId
            )
        ) {
            continue;
        }

        try {
            const handled =
                await runCommandModalHandler(
                    name,
                    interaction
                );

            if (
                handled
            ) {
                return true;
            }

        } catch (error) {
            console.error(
                `❌ Modal ${name} :`,
                error
            );

            if (
                !interaction.replied &&
                !interaction.deferred
            ) {
                await interaction.reply({
                    content:
                        "❌ Une erreur est survenue.",

                    flags:
                        MessageFlags.Ephemeral
                }).catch(
                    () => {}
                );
            }

            return true;
        }
    }

    return false;
}


return { runCommandButtonHandler, runCommandSelectHandler, runCommandModalHandler, isLoupgarouComponentId, routeCommandButton, routeCommandSelect, routeCommandModal };
};
