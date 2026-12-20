// Cookie du compte Roblox du bot (variable ROBLOX_COOKIE), nettoyé des erreurs de copier-coller : guillemets,
// « .ROBLOSECURITY= » devant, « ; » ou texte après, espaces et retours à la ligne. Ne jamais l'afficher ni l'enregistrer.
function cookie(env=process.env){
 const raw=String(env.ROBLOX_COOKIE||'').replace(/\s+/g,'').replace(/^["']+|["']+$/g,'').replace(/^\.ROBLOSECURITY=/i,'').replace(/^["']+/,'');
 return raw.split(/[;"']/)[0];
}
// Compte connecté : {status:'missing'|'refused'|'ok'|'unknown', name}.
async function check(http=fetch){
 const value=cookie();if(!value)return{status:'missing'};
 try{
  const r=await http('https://users.roblox.com/v1/users/authenticated',{headers:{cookie:'.ROBLOSECURITY='+value},signal:AbortSignal.timeout(10000)});
  if(r.status===401)return{status:'refused'};
  if(!r.ok)return{status:'unknown',error:'réponse '+r.status};
  return{status:'ok',name:(await r.json()).name};
 }catch(e){return{status:'unknown',error:e.name||'erreur réseau'};}
}
module.exports={cookie,check};
