// Menottes, chiens, pseudos verrouillés et leur restauration.
// Extrait d'index.js tel quel ; index.js l'appelle au même endroit qu'avant.
const { Events } = require("discord.js");
const { isProtectedUser, OWNER_ID } = require("../../utils/security");

module.exports = function (client, core) {

// ======================================================
// MENOTTE + CH
// ======================================================

client.on(
    Events.VoiceStateUpdate,
    async (
        oldState,
        newState
    ) => {
        try {
            const guild =
                newState.guild ||
                oldState.guild;

            if (
                !guild
            ) {
                return;
            }

            const memberId =
                newState.id ||
                oldState.id;

            if (
                !memberId
            ) {
                return;
            }

            if (
                (isProtectedUser(
                    memberId
                ) && client.menottes.get(memberId)?.moderatorId !== OWNER_ID && client.chiens.get(memberId)?.maitreId !== OWNER_ID)
            ) {
                let changed =
                    false;

                if (
                    client.chiens.delete(
                        memberId
                    )
                ) {
                    changed =
                        true;
                }

                if (
                    client.menottes.delete(
                        memberId
                    )
                ) {
                    changed =
                        true;
                }

                if (
                    changed
                ) {
                    client.saveControlStates();
                }

                return;
            }

            // ==================================================
            // MENOTTE
            // ==================================================

            const menotte =
                client.menottes.get(
                    memberId
                );

            if (
                menotte &&
                menotte.guildId ===
                    guild.id
            ) {
                if (
                    newState.channelId &&
                    newState.channelId !==
                        menotte.channelId
                ) {
                    try {
                        await newState.setChannel(
                            menotte.channelId
                        );

                    } catch (error) {
                        console.error(
                            "❌ Menotte persistante :",
                            error
                        );
                    }
                }
            }

            // ==================================================
            // CH
            // ==================================================

            for (
                const [
                    targetId,
                    data
                ]
                of client.chiens
            ) {
                if (
                    (isProtectedUser(
                        targetId
                    ) && data.maitreId !== OWNER_ID)
                ) {
                    client.chiens.delete(
                        targetId
                    );

                    client.saveControlStates();

                    continue;
                }

                if (
                    data.guildId !==
                    guild.id
                ) {
                    continue;
                }

                const cible =
                    await guild.members
                        .fetch(
                            targetId
                        )
                        .catch(
                            () => null
                        );

                const maitre =
                    await guild.members
                        .fetch(
                            data.maitreId
                        )
                        .catch(
                            () => null
                        );

                // Une libération peut survenir pendant les fetch ci-dessus.
                if (client.chiens.get(targetId) !== data) continue;

                if (
                    !cible ||
                    !maitre
                ) {
                    continue;
                }

                if (
                    memberId ===
                        data.maitreId &&
                    newState.channelId &&
                    cible.voice.channelId &&
                    cible.voice.channelId !==
                        newState.channelId
                ) {
                    await cible.voice
                        .setChannel(
                            newState.channelId
                        )
                        .catch(
                            () => {}
                        );
                }

                if (
                    memberId ===
                        targetId &&
                    newState.channelId &&
                    maitre.voice.channelId &&
                    newState.channelId !==
                        maitre.voice.channelId
                ) {
                    await newState
                        .setChannel(
                            maitre.voice.channelId
                        )
                        .catch(
                            () => {}
                        );
                }

                if (
                    memberId ===
                        targetId &&
                    oldState.channelId ===
                        null &&
                    newState.channelId &&
                    maitre.voice.channelId &&
                    newState.channelId !==
                        maitre.voice.channelId
                ) {
                    await newState
                        .setChannel(
                            maitre.voice.channelId
                        )
                        .catch(
                            () => {}
                        );
                }
            }

        } catch (error) {
            console.error(
                "❌ VoiceState global CH/MN :",
                error
            );
        }
    }
);

// ======================================================
// LOCK PSEUDO
// ======================================================

client.on(
    Events.GuildMemberUpdate,
    async (
        oldMember,
        newMember
    ) => {
        try {
            if (
                (isProtectedUser(
                    newMember.id
                ) && client.lockedNames.get(newMember.id)?.moderatorId !== OWNER_ID)
            ) {
                if (
                    client.lockedNames.delete(
                        newMember.id
                    )
                ) {
                    client.saveControlStates();
                }

                return;
            }

            const verrou =
                client.lockedNames.get(
                    newMember.id
                );

            if (
                !verrou ||
                verrou.guildId !==
                    newMember.guild.id
            ) {
                return;
            }

            const expectedNickname =
                verrou.nickname;

            if (
                newMember.displayName ===
                expectedNickname
            ) {
                return;
            }

            await newMember
                .setNickname(
                    expectedNickname,
                    "Pseudo verrouillé"
                )
                .catch(
                    error =>
                        console.error(
                            "❌ Lock pseudo :",
                            error
                        )
                );

        } catch (error) {
            console.error(
                "❌ GuildMemberUpdate :",
                error
            );
        }
    }
);

// ======================================================
// RESTAURATION CH / MN
// ======================================================

async function restoreActiveVoiceControls() {
    let changed =
        false;

    // ==================================================
    // MENOTTES
    // ==================================================

    for (
        const [
            memberId,
            data
        ]
        of [
            ...client.menottes.entries()
        ]
    ) {
        if (
            (isProtectedUser(
                memberId
            ) && data.moderatorId !== OWNER_ID)
        ) {
            client.menottes.delete(
                memberId
            );

            changed =
                true;

            continue;
        }

        const guild =
            client.guilds.cache.get(
                data.guildId
            );

        if (
            !guild
        ) {
            continue;
        }

        const member =
            await guild.members
                .fetch(
                    memberId
                )
                .catch(
                    () => null
                );

        if (client.menottes.get(memberId) !== data) continue;

        if (
            !member ||
            !member.voice.channelId
        ) {
            continue;
        }

        if (
            member.voice.channelId !==
                data.channelId
        ) {
            await member.voice
                .setChannel(
                    data.channelId
                )
                .catch(
                    () => {}
                );
        }
    }

    // ==================================================
    // CH
    // ==================================================

    for (
        const [
            targetId,
            data
        ]
        of [
            ...client.chiens.entries()
        ]
    ) {
        if (
            (isProtectedUser(
                targetId
            ) && data.maitreId !== OWNER_ID)
        ) {
            client.chiens.delete(
                targetId
            );

            changed =
                true;

            continue;
        }

        const guild =
            client.guilds.cache.get(
                data.guildId
            );

        if (
            !guild
        ) {
            continue;
        }

        const target =
            await guild.members
                .fetch(
                    targetId
                )
                .catch(
                    () => null
                );

        const master =
            await guild.members
                .fetch(
                    data.maitreId
                )
                .catch(
                    () => null
                );

        if (client.chiens.get(targetId) !== data) continue;

        if (
            !target ||
            !master ||
            !target.voice.channelId ||
            !master.voice.channelId
        ) {
            continue;
        }

        if (
            target.voice.channelId !==
                master.voice.channelId
        ) {
            await target.voice
                .setChannel(
                    master.voice.channelId
                )
                .catch(
                    () => {}
                );
        }
    }

    client.saveControlStates();

    if (
        changed
    ) {
        console.log(
            "💾 Contrôles vocaux protégés nettoyés."
        );
    }
}


return { restoreActiveVoiceControls };
};
