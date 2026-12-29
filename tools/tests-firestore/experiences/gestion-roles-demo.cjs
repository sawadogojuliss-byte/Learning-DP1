'use strict';
/* Gestion EXCLUSIVEMENT fictive avec contexte privilégié d'émulateur.
 * Le contrôle d'accès au contexte privilégié n'est pas implémenté ici.
 * Ne pas utiliser pour un vrai projet ni avec des identités réelles. */
const {doc,runTransaction}=require('firebase/firestore');
const local=s=>/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(s||'');
function liste(valeur){
 if(!Array.isArray(valeur)||valeur.length>50)throw Error('liste-invalide');
 const seen=new Set();
 for(const uid of valeur){
  if(typeof uid!=='string'||!/^admin-[a-z0-9-]{1,50}$/.test(uid)||seen.has(uid))throw Error('identite-fictive-invalide');
  seen.add(uid);
 }
 return [...seen].sort();
}
async function changer(db,identites){
 if(!local(process.env.FIRESTORE_EMULATOR_HOST)||!db?.app?.options?.projectId?.startsWith('demo-'))throw Error('emulateur-demo-obligatoire');
 const nouvelle=liste(identites),ref=doc(db,'config_roles_demo','etat');
 return runTransaction(db,async tx=>{
  const snap=await tx.get(ref);
  let epoch=0;
  if(snap.exists()){
   const data=snap.data();
   if(!data||!Number.isSafeInteger(data.epoque)||data.epoque<1||data.epoque>=Number.MAX_SAFE_INTEGER||!data.actifs||typeof data.actifs!=='object'||Array.isArray(data.actifs))throw Error('etat-roles-invalide');
   const clefs=Object.keys(data.actifs);
   if(clefs.some(uid=>data.actifs[uid]!==true))throw Error('etat-roles-invalide');
   const ancienne=liste(clefs);
   if(JSON.stringify(ancienne)===JSON.stringify(nouvelle))return {epoque:data.epoque,modifie:false};
   epoch=data.epoque;
  }
  const etat={epoque:epoch+1,actifs:Object.fromEntries(nouvelle.map(uid=>[uid,true]))};
  tx.set(ref,etat);
  return {epoque:etat.epoque,modifie:true};
 });
}
module.exports=Object.freeze({changer});
