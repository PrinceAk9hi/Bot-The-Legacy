// Pont QG -> jeu Roblox « Voix d'Aetheria » : envoie la liste des comptes Roblox vérifiés sur le serveur du QG.
// Dans le jeu, ces joueurs reçoivent automatiquement le badge « Vérifié QG » (ServerScriptService.Badges).
//  - vérifié = membre du serveur QG qui a les rôles d'accès de la vérification ET un compte Roblox lié ;
//  - écrit dans le DataStore QG_Verifies (clé "liste") du jeu Aetheria via Open Cloud, toutes les 10 minutes
//    si la liste a changé, puis prévient les serveurs en ligne (MessagingService "AetheriaBadges").
// Variables (Railway) : AETHERIA_OPEN_CLOUD_KEY (clé API du jeu Aetheria) et AETHERIA_UNIVERSE_ID.
const { IDENTITY } = require('../config/soulSociety');
const { read } = require('../utils/recruitmentData');

const ROLES = ['1502983003616575519', '1468701262102134891']; // rôles d'accès donnés par la vérification (systems/entryVerification.js)
const STORE = 'QG_Verifies', KEY = 'liste', TOPIC = 'AetheriaBadges';
const PERIODE = 10 * 60 * 1000;

const settings = () => ({ key: process.env.AETHERIA_OPEN_CLOUD_KEY, universe: String(process.env.AETHERIA_UNIVERSE_ID || '') });
const configured = () => { const s = settings(); return Boolean(s.key) && /^\d+$/.test(s.universe); };

// même règle que la vérification d'entrée : formulaire confirmé, liaison Roblox, ou profil de bienvenue vérifié
function robloxId(discordId, data) {
    const v = data.entry[discordId];
    if (v?.confirmedAt && /^\d+$/.test(String(v.robloxId || ''))) return String(v.robloxId);
    const link = data.links[discordId];
    if (/^\d+$/.test(String(link?.robloxUserId || ''))) return String(link.robloxUserId);
    const p = data.profiles[discordId];
    if (p?.membershipVerifiedAt && p.membershipRobloxId === p.robloxId && /^\d+$/.test(String(p.robloxId || ''))) return String(p.robloxId);
    return null;
}

async function collecter(client) {
    const guild = client.guilds.cache.get(IDENTITY.guildId);
    if (!guild) return null;
    const data = { entry: read('entryVerification'), links: read('robloxLinks'), profiles: read('welcomeProfiles') };
    const ids = new Set();
    let after;
    do {
        const batch = await guild.members.list({ limit: 1000, ...(after ? { after } : {}) });
        for (const member of batch.values()) {
            if (member.user.bot || !ROLES.every(r => member.roles.cache.has(r))) continue;
            const id = robloxId(member.id, data);
            if (id) ids.add(id);
        }
        if (batch.size < 1000) break;
        after = batch.last().id;
    } while (true);
    return [...ids].sort();
}

async function cloud(method, path, body) {
    const { key, universe } = settings();
    const res = await fetch(`https://apis.roblox.com/cloud/v2/universes/${universe}${path}`, {
        method,
        headers: { 'x-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw Error(`Roblox a répondu ${res.status}${res.status === 403 ? ' (la clé Aetheria n’a pas le droit d’écrire dans les DataStores ou de publier des messages)' : ''}`);
}

module.exports = client => {
    if (!configured()) { console.log('Aetheria : pont des vérifiés inactif (AETHERIA_OPEN_CLOUD_KEY / AETHERIA_UNIVERSE_ID absents).'); return; }
    let dernier = '', enCours = false;
    async function envoyer() {
        if (enCours) return;
        enCours = true;
        try {
            const ids = await collecter(client);
            if (!ids) return;
            const empreinte = ids.join(',');
            if (empreinte === dernier) return;
            await cloud('PATCH', `/data-stores/${STORE}/entries/${KEY}?allowMissing=true`, { value: { ids, at: Math.floor(Date.now() / 1000) } });
            dernier = empreinte;
            await cloud('POST', ':publishMessage', { topic: TOPIC, message: JSON.stringify({ t: 'verifies' }) }).catch(() => {});
            console.log(`Aetheria : ${ids.length} compte(s) vérifié(s) envoyé(s) au jeu.`);
        } catch (e) {
            console.error('Aetheria (vérifiés) :', e.message);
        } finally { enCours = false; }
    }
    const lancer = () => { setTimeout(envoyer, 30000); setInterval(envoyer, PERIODE); };
    if (client.isReady()) lancer(); else client.once('clientReady', lancer);
};
