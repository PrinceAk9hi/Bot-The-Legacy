// Panel /user : boutons et menu vocal.
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const { MessageFlags } = require("discord.js");
const { hasBypass: soulHasBypass, isProtectedFrom } = require("../../utils/security");
const { RANK_ALLOWED_ROLES: SOUL_CONTROL_ROLES } = require("../../config/ranks");

module.exports = function (client, core) {
const replyProtected = (...args) => core.replyProtected(...args);

// ======================================================
// HELPER /USER
// ======================================================

async function getUserPanelMembers(
    interaction,
    ownerId,
    targetId
) {
    if (!soulHasBypass(interaction) && !SOUL_CONTROL_ROLES.some(id => interaction.member.roles.cache.has(id))) {
        return { success: false, error: "NOT_AUTHORIZED" };
    }
    if (
        interaction.user.id !==
        ownerId
    ) {
        return {
            success:
                false,

            error:
                "NOT_OWNER"
        };
    }

    if (
        isProtectedFrom(interaction.user.id, targetId)
    ) {
        return {
            success:
                false,

            error:
                "PROTECTED_USER"
        };
    }

    const owner =
        await interaction.guild.members
            .fetch(
                ownerId
            )
            .catch(
                () => null
            );

    const target =
        await interaction.guild.members
            .fetch(
                targetId
            )
            .catch(
                () => null
            );

    if (
        !owner ||
        !target
    ) {
        return {
            success:
                false,

            error:
                "MEMBER_NOT_FOUND"
        };
    }

    return {
        success:
            true,

        owner,
        target
    };
}

// ======================================================
// BOUTONS /USER
// ======================================================

async function handleUserButton(
    interaction
) {
    if (
        !interaction.customId.startsWith(
            "user_"
        )
    ) {
        return false;
    }

    const parts =
        interaction.customId.split(
            "_"
        );

    const action =
        parts[1];

    const ownerId =
        parts[2];

    const targetId =
        parts[3];

    if (
        !action ||
        !ownerId ||
        !targetId
    ) {
        await interaction.reply({
            content:
                "❌ Bouton invalide.",

            flags:
                MessageFlags.Ephemeral
        }).catch(
            () => {}
        );

        return true;
    }

    if (
        isProtectedFrom(interaction.user.id, targetId)
    ) {
        await replyProtected(
            interaction
        );

        return true;
    }

    await interaction.deferUpdate();

    const result =
        await getUserPanelMembers(
            interaction,
            ownerId,
            targetId
        );

    if (
        !result.success
    ) {
        if (
            result.error ===
            "NOT_OWNER"
        ) {
            await interaction.followUp({
                content:
                    "❌ Seule la personne ayant ouvert ce panel peut utiliser ces boutons.",

                flags:
                    MessageFlags.Ephemeral
            }).catch(
                () => {}
            );

            return true;
        }

        if (
            result.error ===
            "PROTECTED_USER"
        ) {
            await interaction.followUp({
                content:
                    "🛡️ Ce membre est protégé.",

                flags:
                    MessageFlags.Ephemeral
            }).catch(
                () => {}
            );

            return true;
        }

        await interaction.followUp({
            content:
                "❌ Impossible de récupérer le membre.",

            flags:
                MessageFlags.Ephemeral
        }).catch(
            () => {}
        );

        return true;
    }

    const {
        owner,
        target
    } =
        result;

    // ==================================================
    // BRING
    // ==================================================

    if (
        action ===
        "bring"
    ) {
        if (
            !owner.voice.channelId
        ) {
            await interaction.followUp({
                content:
                    "❌ Tu dois être connecté dans un salon vocal.",

                flags:
                    MessageFlags.Ephemeral
            });

            return true;
        }

        if (
            !target.voice.channelId
        ) {
            await interaction.followUp({
                content:
                    "❌ Ce membre n'est pas en vocal.",

                flags:
                    MessageFlags.Ephemeral
            });

            return true;
        }

        client.previousVoice.set(
            target.id,
            {
                guildId:
                    interaction.guild.id,

                channelId:
                    target.voice.channelId
            }
        );

        try {
            await target.voice.setChannel(
                owner.voice.channelId
            );

            await interaction.followUp({
                content:
                    `✅ <@${target.id}> a été déplacé dans ton vocal.`,

                flags:
                    MessageFlags.Ephemeral
            });

        } catch (error) {
            await interaction.followUp({
                content:
                    `❌ Impossible de déplacer ce membre.\n\`${error.message}\``,

                flags:
                    MessageFlags.Ephemeral
            });
        }

        return true;
    }

    // ==================================================
    // BACK
    // ==================================================

    if (
        action ===
        "back"
    ) {
        const previous =
            client.previousVoice.get(
                target.id
            );

        if (
            !previous ||
            previous.guildId !==
                interaction.guild.id ||
            !previous.channelId
        ) {
            await interaction.followUp({
                content:
                    "❌ Aucun ancien vocal enregistré.",

                flags:
                    MessageFlags.Ephemeral
            });

            return true;
        }

        const previousChannel =
            interaction.guild.channels.cache.get(
                previous.channelId
            );

        if (
            !previousChannel
        ) {
            client.previousVoice.delete(
                target.id
            );

            await interaction.followUp({
                content:
                    "❌ L'ancien vocal n'existe plus.",

                flags:
                    MessageFlags.Ephemeral
            });

            return true;
        }

        const currentChannelId =
            target.voice.channelId;

        try {
            await target.voice.setChannel(
                previous.channelId
            );

            if (
                currentChannelId &&
                currentChannelId !==
                    previous.channelId
            ) {
                client.previousVoice.set(
                    target.id,
                    {
                        guildId:
                            interaction.guild.id,

                        channelId:
                            currentChannelId
                    }
                );

            } else {
                client.previousVoice.delete(
                    target.id
                );
            }

            await interaction.followUp({
                content:
                    `↩️ <@${target.id}> a été remis dans son ancien vocal.`,

                flags:
                    MessageFlags.Ephemeral
            });

        } catch (error) {
            await interaction.followUp({
                content:
                    `❌ Impossible de déplacer le membre.\n\`${error.message}\``,

                flags:
                    MessageFlags.Ephemeral
            });
        }

        return true;
    }

    // ==================================================
    // DISCONNECT
    // ==================================================

    if (
        action ===
        "disconnect"
    ) {
        if (
            !target.voice.channelId
        ) {
            await interaction.followUp({
                content:
                    "⚠️ Ce membre n'est pas en vocal.",

                flags:
                    MessageFlags.Ephemeral
            });

            return true;
        }

        client.previousVoice.set(
            target.id,
            {
                guildId:
                    interaction.guild.id,

                channelId:
                    target.voice.channelId
            }
        );

        try {
            await target.voice.disconnect();

            await interaction.followUp({
                content:
                    `☎️ <@${target.id}> a été déconnecté.`,

                flags:
                    MessageFlags.Ephemeral
            });

        } catch (error) {
            await interaction.followUp({
                content:
                    `❌ Impossible de déconnecter ce membre.\n\`${error.message}\``,

                flags:
                    MessageFlags.Ephemeral
            });
        }

        return true;
    }

    // ==================================================
    // MN
    // ==================================================

    if (
        action ===
        "mn"
    ) {
        if (
            !target.voice.channelId
        ) {
            await interaction.followUp({
                content:
                    "❌ Le membre doit être dans un vocal.",

                flags:
                    MessageFlags.Ephemeral
            });

            return true;
        }

        client.menottes.set(
            target.id,
            {
                guildId:
                    interaction.guild.id,

                channelId:
                    target.voice.channelId,

                moderatorId:
                    interaction.user.id
            }
        );

        client.saveControlStates();

        await interaction.followUp({
            content:
                `🔒 <@${target.id}> est menotté dans <#${target.voice.channelId}>.`,

            flags:
                MessageFlags.Ephemeral
        });

        return true;
    }

    // ==================================================
    // DMN
    // ==================================================

    if (
        action ===
        "dmn"
    ) {
        const existed =
            client.menottes.delete(
                target.id
            );

        client.saveControlStates();

        await interaction.followUp({
            content:
                existed
                    ? `🔓 <@${target.id}> a été démenotté.`
                    : "⚠️ Ce membre n'était pas menotté.",

            flags:
                MessageFlags.Ephemeral
        });

        return true;
    }

    // ==================================================
    // CH
    // ==================================================

    if (
        action ===
        "ch"
    ) {
        client.chiens.set(
            target.id,
            {
                guildId:
                    interaction.guild.id,

                maitreId:
                    owner.id
            }
        );

        client.saveControlStates();

        if (
            owner.voice.channelId &&
            target.voice.channelId &&
            target.voice.channelId !==
                owner.voice.channelId
        ) {
            await target.voice
                .setChannel(
                    owner.voice.channelId
                )
                .catch(
                    () => {}
                );
        }

        await interaction.followUp({
            content:
                `🐕 <@${target.id}> est maintenant en CH avec <@${owner.id}>.`,

            flags:
                MessageFlags.Ephemeral
        });

        return true;
    }

    // ==================================================
    // UCH
    // ==================================================

    if (
        action ===
        "uch"
    ) {
        const existed =
            client.chiens.delete(
                target.id
            );

        client.saveControlStates();

        await interaction.followUp({
            content:
                existed
                    ? `🦴 <@${target.id}> n'est plus en CH.`
                    : "⚠️ Ce membre n'était pas en CH.",

            flags:
                MessageFlags.Ephemeral
        });

        return true;
    }

    // ==================================================
    // LOCK NAME
    // ==================================================

    if (
        action ===
        "lockname"
    ) {
        client.lockedNames.set(
            target.id,
            {
                guildId:
                    interaction.guild.id,

                nickname:
                    target.displayName,

                moderatorId:
                    interaction.user.id
            }
        );

        client.saveControlStates();

        await interaction.followUp({
            content:
                `🔐 Le pseudo de <@${target.id}> est verrouillé sur **${target.displayName}**.`,

            flags:
                MessageFlags.Ephemeral
        });

        return true;
    }

    // ==================================================
    // UNLOCK NAME
    // ==================================================

    if (
        action ===
        "unlockname"
    ) {
        const existed =
            client.lockedNames.delete(
                target.id
            );

        client.saveControlStates();

        await interaction.followUp({
            content:
                existed
                    ? `🔑 Le pseudo de <@${target.id}> est déverrouillé.`
                    : "⚠️ Ce pseudo n'était pas verrouillé.",

            flags:
                MessageFlags.Ephemeral
        });

        return true;
    }

    await interaction.followUp({
        content:
            "❌ Action inconnue.",

        flags:
            MessageFlags.Ephemeral
    }).catch(
        () => {}
    );

    return true;
}

// ======================================================
// MENU VOCAL /USER
// ======================================================

async function handleUserChannelSelect(
    interaction
) {
    if (
        !interaction.customId.startsWith(
            "user_move_"
        )
    ) {
        return false;
    }

    const parts =
        interaction.customId.split(
            "_"
        );

    const ownerId =
        parts[2];

    const targetId =
        parts[3];

    if (
        !ownerId ||
        !targetId
    ) {
        return true;
    }

    if (
        isProtectedFrom(interaction.user.id, targetId)
    ) {
        await replyProtected(
            interaction
        );

        return true;
    }

    await interaction.deferUpdate();

    const result =
        await getUserPanelMembers(
            interaction,
            ownerId,
            targetId
        );

    if (
        !result.success
    ) {
        if (
            result.error ===
            "NOT_OWNER"
        ) {
            await interaction.followUp({
                content:
                    "❌ Seule la personne ayant ouvert ce panel peut utiliser ce menu.",

                flags:
                    MessageFlags.Ephemeral
            }).catch(
                () => {}
            );
        }

        return true;
    }

    const target =
        result.target;

    const channelId =
        interaction.values?.[
            0
        ];

    if (
        !channelId
    ) {
        return true;
    }

    if (
        target.voice.channelId
    ) {
        client.previousVoice.set(
            target.id,
            {
                guildId:
                    interaction.guild.id,

                channelId:
                    target.voice.channelId
            }
        );
    }

    try {
        await target.voice.setChannel(
            channelId
        );

        await interaction.followUp({
            content:
                `✅ <@${target.id}> déplacé dans <#${channelId}>.`,

            flags:
                MessageFlags.Ephemeral
        });

    } catch (error) {
        await interaction.followUp({
            content:
                `❌ ${error.message}`,

            flags:
                MessageFlags.Ephemeral
        });
    }

    return true;
}


return { getUserPanelMembers, handleUserButton, handleUserChannelSelect };
};
