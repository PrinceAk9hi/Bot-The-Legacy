// Comptes protégés, maintenance des commandes et composants.
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const { MessageFlags } = require("discord.js");
const { findProtectedTarget } = require("../../utils/security");

module.exports = function (client, core) {
const getCommandModule = (...args) => core.getCommandModule(...args);

// ======================================================
// PROTECTION OPTIONS SLASH
// ======================================================

function findProtectedUserInOptions(options, action = "") {
    return findProtectedTarget(options, action);
}

// ======================================================
// RÉPONSE PROTECTION
// ======================================================

async function replyProtected(
    interaction
) {
    const content =
        "🛡️ **Ce membre est protégé.** Cette action ne peut pas être utilisée sur ce compte.";

    try {
        if (
            interaction.deferred
        ) {
            await interaction.editReply({
                content
            });

            return;
        }

        if (
            interaction.replied
        ) {
            await interaction.followUp({
                content,

                flags:
                    MessageFlags.Ephemeral
            });

            return;
        }

        await interaction.reply({
            content,

            flags:
                MessageFlags.Ephemeral
        });

    } catch (error) {
        console.error(
            "❌ Réponse protection :",
            error
        );
    }
}

// ======================================================
// MAINTENANCE
// ======================================================

function getMaintenanceSystem() {
    return (
        getCommandModule(
            "maintenance"
        )
            ?.maintenanceSystem ||
        client.maintenanceSystem ||
        null
    );
}

// ======================================================
// RÉPONSE MAINTENANCE
// ======================================================

async function replyMaintenanceBlocked(
    interaction,
    result
) {
    const maintenanceSystem =
        getMaintenanceSystem();

    const embed =
        maintenanceSystem
            ?.buildMaintenanceBlockedEmbed
            ? maintenanceSystem
                .buildMaintenanceBlockedEmbed(
                    result
                )
            : null;

    const payload =
        embed
            ? {
                embeds: [
                    embed
                ],

                flags:
                    MessageFlags.Ephemeral
            }
            : {
                content:
                    `🛠️ Cette fonctionnalité est actuellement en maintenance.\n\n**Raison :** ${result?.reason || "Aucune raison précisée."}`,

                flags:
                    MessageFlags.Ephemeral
            };

    try {
        if (
            interaction.deferred
        ) {
            const editPayload = {
                ...payload
            };

            delete editPayload.flags;

            await interaction.editReply(
                editPayload
            );

            return;
        }

        if (
            interaction.replied
        ) {
            await interaction.followUp(
                payload
            );

            return;
        }

        await interaction.reply(
            payload
        );

    } catch (error) {
        console.error(
            "❌ Réponse maintenance :",
            error
        );
    }
}

// ======================================================
// CHECK MAINTENANCE SLASH
// ======================================================

function checkCommandMaintenance(
    commandName
) {
    const maintenanceSystem =
        getMaintenanceSystem();

    if (
        !maintenanceSystem
    ) {
        return {
            blocked:
                false
        };
    }

    try {
        if (
            typeof maintenanceSystem.checkCommandMaintenance ===
                "function"
        ) {
            return (
                maintenanceSystem
                    .checkCommandMaintenance(
                        commandName
                    ) ||
                {
                    blocked:
                        false
                }
            );
        }

        if (
            typeof maintenanceSystem.check ===
                "function"
        ) {
            return (
                maintenanceSystem.check(
                    commandName
                ) ||
                {
                    blocked:
                        false
                }
            );
        }

    } catch (error) {
        console.error(
            "❌ Check maintenance commande :",
            error
        );
    }

    return {
        blocked:
            false
    };
}

// ======================================================
// CHECK MAINTENANCE COMPONENT
// ======================================================

function checkComponentMaintenance(
    interaction
) {
    const maintenanceSystem =
        getMaintenanceSystem();

    if (
        !maintenanceSystem
    ) {
        return {
            blocked:
                false
        };
    }

    try {
        if (
            typeof maintenanceSystem.checkComponentMaintenance ===
                "function"
        ) {
            return (
                maintenanceSystem
                    .checkComponentMaintenance(
                        interaction
                    ) ||
                {
                    blocked:
                        false
                }
            );
        }

        if (
            typeof maintenanceSystem.check ===
                "function"
        ) {
            return (
                maintenanceSystem.check(
                    interaction
                ) ||
                {
                    blocked:
                        false
                }
            );
        }

    } catch (error) {
        console.error(
            "❌ Check maintenance composant :",
            error
        );
    }

    return {
        blocked:
            false
    };
}

// ======================================================
// IDENTIFICATION SELECT MENU
// ======================================================

function isAnySelectInteraction(
    interaction
) {
    return (
        interaction.isStringSelectMenu?.() ||
        interaction.isUserSelectMenu?.() ||
        interaction.isChannelSelectMenu?.() ||
        interaction.isRoleSelectMenu?.() ||
        interaction.isMentionableSelectMenu?.()
    );
}


return { findProtectedUserInOptions, replyProtected, getMaintenanceSystem, replyMaintenanceBlocked, checkCommandMaintenance, checkComponentMaintenance, isAnySelectInteraction };
};
