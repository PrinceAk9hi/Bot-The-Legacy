const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ApplicationCommandOptionType } = require('discord.js');
const { SECURITY, ROLES, IDENTITY } = require('../config/soulSociety');
const { MAIN_RANKS } = require('../config/ranks');
const security = require('../utils/security');

const {
    OWNER_ID, MEMBER_COMMANDS, RECRUITER_COMMANDS, hasBypass, hasAccessPermission, isProtectedUser,
    findProtectedTarget, blockProtectedInteraction, blockUnauthorizedSlash, canUseCommand, isProtectedFrom
} = security;

const STRANGER = '100000000000000001';
const PROTECTED = SECURITY.protectedUserIds[0];
const DENIED = SECURITY.deniedBypassUserIds[0];

function member(id, roleIds = []) {
    return { id, user: { id }, roles: { cache: new Map(roleIds.map(r => [r, { id: r }])) } };
}

// Interaction slash minimale : enregistre ce que le bot répond.
function slash(name, m, { guildId = IDENTITY.guildId, autocomplete = false, perms = [], options = [], deferred = false } = {}) {
    const calls = [];
    return {
        calls,
        commandName: name,
        guildId,
        guild: { id: guildId },
        channelId: 'c1',
        user: m.user,
        member: m,
        options: { data: options },
        deferred,
        replied: false,
        memberPermissions: { has: p => perms.includes(p) },
        isAutocomplete: () => autocomplete,
        isChatInputCommand: () => !autocomplete,
        respond: async v => calls.push(['respond', v]),
        reply: async v => calls.push(['reply', v]),
        editReply: async v => calls.push(['editReply', v]),
        followUp: async v => calls.push(['followUp', v]),
        client: { logs: { emit: async (...a) => { calls.push(['log', a[1]]); } } }
    };
}

test('OWNER_ID vient de la config et le propriétaire a le bypass', () => {
    assert.equal(OWNER_ID, SECURITY.ownerUserId);
    assert.equal(require('../config/qg').ownerId, OWNER_ID);
    assert.equal(require('../utils/lineState').OWNER_ID, OWNER_ID);
    assert.ok(hasBypass(member(OWNER_ID)));
});

test('hasBypass : rôles bypass et fondation, refus explicite prioritaire', () => {
    assert.equal(hasBypass(member(STRANGER)), false);
    assert.ok(hasBypass(member(STRANGER, [SECURITY.bypassRoleIds[0]])));
    assert.ok(hasBypass(member(STRANGER, [ROLES.founderMalach])));
    assert.ok(hasBypass(member(STRANGER, [ROLES.rightHand])));
    assert.ok(hasBypass({ member: member(STRANGER, [ROLES.founderMrLarbi]), user: { id: STRANGER } }), 'accepte une interaction');
    assert.ok(hasBypass({ id: STRANGER, roles: [SECURITY.bypassRoleIds[0]] }), 'accepte une liste de rôles');
    assert.equal(hasBypass(member(DENIED, [SECURITY.bypassRoleIds[0]])), false, 'refus explicite');
    assert.equal(hasBypass(null), false);
});

test('hasAccessPermission : bypass ou permission Discord', () => {
    const withPerm = { ...member(STRANGER), permissions: { has: p => p === 'ManageRoles' } };
    assert.ok(hasAccessPermission(withPerm, 'ManageRoles'));
    assert.equal(hasAccessPermission(withPerm, 'BanMembers'), false);
    assert.ok(hasAccessPermission(member(OWNER_ID), 'BanMembers'));
});

test('isProtectedUser : liste protégée, et le propriétaire seulement contre le derank', () => {
    assert.ok(isProtectedUser(PROTECTED));
    assert.equal(isProtectedUser(STRANGER), false);
    assert.equal(isProtectedUser(null), false);
    assert.equal(isProtectedUser(OWNER_ID, 'rank'), false);
    assert.ok(isProtectedUser(OWNER_ID, 'derank'));
});

test('isProtectedFrom : le propriétaire peut agir sur un compte protégé, personne d’autre', () => {
    assert.ok(isProtectedFrom(STRANGER, PROTECTED));
    assert.equal(isProtectedFrom(OWNER_ID, PROTECTED), false);
    assert.equal(isProtectedFrom(STRANGER, STRANGER), false);
    assert.ok(isProtectedFrom(STRANGER, OWNER_ID, 'derank'));
});

test('findProtectedTarget : cherche aussi dans les sous-commandes', () => {
    const nested = [{ type: ApplicationCommandOptionType.Subcommand, options: [
        { type: ApplicationCommandOptionType.String, value: PROTECTED },
        { type: ApplicationCommandOptionType.User, value: PROTECTED }
    ] }];
    assert.equal(findProtectedTarget(nested), PROTECTED);
    assert.equal(findProtectedTarget([{ type: ApplicationCommandOptionType.String, value: PROTECTED }]), null, 'un texte n’est pas une cible');
    assert.equal(findProtectedTarget([{ type: ApplicationCommandOptionType.User, value: STRANGER }]), null);
    assert.equal(findProtectedTarget(undefined), null);
});

test('blockProtectedInteraction : répond en privé, sauf pour le propriétaire', async () => {
    const options = [{ type: ApplicationCommandOptionType.User, value: PROTECTED }];
    const i = slash('avert', member(STRANGER), { options });
    assert.equal(await blockProtectedInteraction(i), true);
    assert.equal(i.calls[0][0], 'reply');
    assert.match(i.calls[0][1].content, /protégé/);

    const deferred = slash('avert', member(STRANGER), { options, deferred: true });
    assert.equal(await blockProtectedInteraction(deferred), true);
    assert.equal(deferred.calls[0][0], 'editReply');

    const owner = slash('avert', member(OWNER_ID), { options });
    assert.equal(await blockProtectedInteraction(owner), false);
    assert.equal(owner.calls.length, 0);
});

const MEMBER_ROLE_SETS = {
    membre: [ROLES.member],
    confirmé: [ROLES.confirmed],
    'rang principal': [Object.values(MAIN_RANKS)[0].roleId]
};

test('blockUnauthorizedSlash : commandes membres ouvertes aux membres, fermées aux autres', async () => {
    for (const [label, roles] of Object.entries(MEMBER_ROLE_SETS)) {
        assert.equal(await blockUnauthorizedSlash(slash('casino', member(STRANGER, roles))), false, label);
    }
    const outsider = slash('casino', member(STRANGER));
    assert.equal(await blockUnauthorizedSlash(outsider), true);
    assert.equal(outsider.calls[0][0], 'reply');
    assert.equal(await blockUnauthorizedSlash(slash('rank', member(STRANGER, [ROLES.member]))), true, 'commande staff');
    assert.equal(await blockUnauthorizedSlash(slash('rank', member(OWNER_ID))), false, 'bypass');
});

test('blockUnauthorizedSlash : commandes recruteur, autocomplétion, /delc, /logs et MP', async () => {
    assert.equal(await blockUnauthorizedSlash(slash('convocation', member(STRANGER, [ROLES.recruitmentManagement]))), false);
    assert.equal(await blockUnauthorizedSlash(slash('convocation', member(STRANGER, [ROLES.member]))), true);

    const auto = slash('rank', member(STRANGER), { autocomplete: true });
    assert.equal(await blockUnauthorizedSlash(auto), true);
    assert.deepEqual(auto.calls[0], ['respond', []]);

    assert.equal(await blockUnauthorizedSlash(slash('delc', member(STRANGER), { perms: ['ManageChannels'] })), false);
    assert.equal(await blockUnauthorizedSlash(slash('delc', member(STRANGER))), true);

    assert.equal(await blockUnauthorizedSlash(slash('logs', member(STRANGER), { perms: ['Administrator'] })), false);
    const logs = slash('logs', member(STRANGER));
    assert.equal(await blockUnauthorizedSlash(logs), true);
    assert.ok(logs.calls.some(([k, v]) => k === 'log' && v.type === 'unauthorized_logs_access'), 'tentative journalisée');

    assert.equal(await blockUnauthorizedSlash(slash('casino', member(STRANGER, [ROLES.member]), { guildId: null })), true, 'en MP');

    const notCommand = { isAutocomplete: () => false, isChatInputCommand: () => false };
    assert.equal(await blockUnauthorizedSlash(notCommand), false, 'boutons et menus non concernés');
});

test('canUseCommand : =line, =ad et =bot réservés au propriétaire', () => {
    for (const name of ['line', 'ad', 'bot']) {
        assert.ok(canUseCommand({ user: { id: OWNER_ID } }, name), name);
        assert.equal(canUseCommand({ user: { id: STRANGER }, member: member(STRANGER, [SECURITY.bypassRoleIds[0]]) }, name), false, name + ' même avec bypass');
    }
});

test('slash et préfixe donnent le même accès pour chaque commande membre ou recruteur', async () => {
    const cases = [
        member(STRANGER),
        member(STRANGER, [ROLES.member]),
        member(STRANGER, [ROLES.recruitmentManagement]),
        member(STRANGER, [SECURITY.bypassRoleIds[0]])
    ];
    for (const name of [...MEMBER_COMMANDS, ...RECRUITER_COMMANDS, 'rank', 'avert']) {
        for (const m of cases) {
            const slashAllowed = !(await blockUnauthorizedSlash(slash(name, m)));
            const prefixAllowed = canUseCommand({ user: m.user, member: m }, name);
            assert.equal(prefixAllowed, slashAllowed, `${name} pour rôles [${[...m.roles.cache.keys()]}]`);
        }
    }
});
