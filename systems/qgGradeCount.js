// Commandes =test, =confirmé, =expert, =senior, =prestigieux (et =grades pour tous) : nombre de membres par grade de
// la famille, avec chaque membre en petit et la date où il a reçu ce grade.
const {EmbedBuilder}=require('discord.js');
const a=require('../utils/qgAdmin'),config=require('../config/qg');
const GRADES=[['test','Membre Test',['test']],['confirmed','Membre Confirmé',['confirme','confirmé','confirmer']],['expert','Membre Expert',['expert']],['senior','Membre Senior',['senior']],['prestigious','Membre Prestigieux',['prestigieux','prestige']]];
const plain=t=>String(t||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase();

// Grade demandé par la commande : clé du grade, 'all' pour =grades, sinon null.
function parse(content){
 const m=/^=(\S+)\s*$/.exec(String(content||'').trim());if(!m)return null;
 const word=plain(m[1]);
 if(['grades','grade','effectif'].includes(word))return'all';
 return GRADES.find(([,,names])=>names.map(plain).includes(word))?.[0]||null;
}
function lines(guild,members,key){
 const roleId=a.state().schoolRoles?.[key];if(!roleId)return{roleId:null,list:[]};
 const since=id=>require('./qgRoleSince').since(id,roleId)||require('./qgCommunityUpgrade').arrival(id);
 const list=[...members.values()].filter(m=>!m.user.bot&&m.roles.cache.has(roleId)).map(m=>[m.id,since(m.id)]).sort((x,y)=>(x[1]||Infinity)-(y[1]||Infinity));
 return{roleId,list};
}
function payload(guild,members,key){
 const e=new EmbedBuilder().setColor(0xd4bd86).setFooter(require('../utils/qgBrand').footer());
 if(key==='all'){
  const rows=[...GRADES].reverse().map(([k,label])=>{const {roleId,list}=lines(guild,members,k);return`${roleId?`<@&${roleId}>`:label} — **${list.length}** membre${list.length>1?'s':''}`;});
  const total=GRADES.reduce((n,[k])=>n+lines(guild,members,k).list.length,0);
  return e.setTitle('🎖️ Grades de la famille').setDescription(`${rows.join('\n')}\n\n**Total : ${total} membre${total>1?'s':''}**`);
 }
 const [,label]=GRADES.find(([k])=>k===key),{roleId,list}=lines(guild,members,key);
 if(!roleId)return e.setTitle(`🎖️ ${label}`).setDescription('Ce grade n’est pas configuré.');
 const body=list.map(([id,at])=>`-# <@${id}>${at?` - <t:${Math.floor(at/1000)}:d>`:''}`).join('\n');
 return e.setTitle(`🎖️ ${label} · ${list.length}`).setDescription(`<@&${roleId}> — **${list.length}** membre${list.length>1?'s':''}\n\n${body||'Aucun membre pour le moment.'}`.slice(0,4000));
}
async function command(m){
 if(m.guildId!==config.guildId||m.author?.bot)return false;
 const key=parse(m.content);if(!key)return false;
 const members=await require('../utils/qgMembers')(m.guild);
 await m.reply({embeds:[payload(m.guild,members,key)],allowedMentions:{parse:[]}});
 return true;
}
module.exports={command,_test:{parse,payload}};
