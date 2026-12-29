'use strict';
/* Service de confiance préparatoire : stocke le texte comme brouillon puis
 * exige une validation explicite liée à la version. Pas d'endpoint public. */
const {createHash}=require('node:crypto');
const mail=require('../js/services/tutoriel-mail-preparation.js');
function hash(x){return createHash('sha256').update(x,'utf8').digest('hex');}
function idOK(id){return typeof id==='string'&&id.length>0&&id.length<=128&&id===id.trim()&&!/[\u0000-\u001f\u007f]/.test(id);}
function texte(x){if(typeof x!=='string')throw Error('description-invalide');x=x.replace(/\s+/g,' ').trim();if(x.length<2||x.length>180)throw Error('description-invalide');return x;}
function creerService({db,autoriser}={}){
 if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof autoriser!=='function')throw Error('service-indisponible');
 async function admin(c){const uid=await autoriser(c);if(typeof uid!=='string'||!uid)throw Error('admin-requis');}
 function ref(id){if(!idOK(id))throw Error('video-invalide');return db.collection('tutoriel_catalogue_prive').doc(hash(id));}
 function active(s,id,at){if(!s.exists)throw Error('video-indisponible');const v=s.data();if(!v||v.id!==id||v.publie!==true||v.retire!==false||typeof v.at!=='string')throw Error('video-indisponible');if(typeof at==='string'&&v.at!==at)throw Error('version-perimee');return v;}
 async function etat({contexte,id}={}){
  await admin(contexte);const v=active(await ref(id).get(),id);
  return {at:v.at,proposition:mail.proposerDescription(v.titre),description:typeof v.description==='string'?v.description:'',validee:v.descriptionValidee===true&&v.descriptionValideePourAt===v.at};
 }
 async function enregistrer({contexte,id,atAttendu,description}={}){
  await admin(contexte);const r=ref(id),d=texte(description);if(typeof atAttendu!=='string')throw Error('version-requise');
  return db.runTransaction(async tx=>{active(await tx.get(r),id,atAttendu);tx.update(r,{description:d,descriptionValidee:false,descriptionValideePourAt:''});return {at:atAttendu,description:d,validee:false};});
 }
 async function valider({contexte,id,atAttendu,descriptionAttendue,confirmation}={}){
  await admin(contexte);const r=ref(id);if(confirmation!==true)throw Error('confirmation-requise');if(typeof atAttendu!=='string')throw Error('version-requise');const d=texte(descriptionAttendue);
  return db.runTransaction(async tx=>{const v=active(await tx.get(r),id,atAttendu);if(v.description!==d)throw Error('description-perimee');tx.update(r,{descriptionValidee:true,descriptionValideePourAt:v.at});return {at:v.at,description:d,validee:true};});
 }
 return Object.freeze({etat,enregistrer,valider});
}
module.exports=Object.freeze({creerService});
