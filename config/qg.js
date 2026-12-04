// Configuration propre au serveur QG.
module.exports = {
 guildId: '1558167237200973967',
 invite: 'UEhuBsJdG',
 ownerId: require('./soulSociety').SECURITY.ownerUserId,
 label: 'QG',
 statSuffix: '.gg/QG',
 // Communauté Roblox du QG (utilisée par utils/qgRoblox.js et =acp)
 robloxGroupId: 1031372038,
 robloxGroupUrl: 'https://www.roblox.com/share/g/1031372038',
 // Familles School actives (liste des gérants, 13/11/2026). Une communauté de « schoolfamily »
 // (@colonelrqt2) dont le nom n'est pas ici est une famille inactive : ni signalée ni affichée.
 // Nom affiché tel qu'écrit ici ; comparaison sans accents, espaces ni majuscules.
 activeFamilies: ['Dynasty','Shadow','CATE','NYX','NoName','Delarue','Valhalla','ESP',
  'Diablos','Nemesis','Darkquebs','TMF','Okami','BMF','Soul Society','The Order','AKUMI','BIG','SixSevn',
  'Louboutin','Cartel','Maison Aston','Eclipse','CANARD','LFR','OTF','Les Ténèbres','Brigade fantôme',
  'Nyzora','Corleone','Alone','Crips','Harbat','NIGHTMARE','Synera','Shelby','Dior','Sons Of Tekno',
  'Xo.Xo Gossip Girl','Zenin','Chipie','MS-XIII','Vinland','Jojo','TriNitY','BLM','DELTA','Cry','PINKY DIAMOND'],
 // Communautés Roblox nommées autrement que la famille.
 familyAliases: { NIGHTMARE: ['LA NIGHTMARE'], Crips: ['CRPS'] }
};

