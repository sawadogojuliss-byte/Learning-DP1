'use strict';
/* Registre de décors serveur : préparation uniquement. Le compteur doit être
 * initialisé par une migration vérifiée, supérieur à tous les numéros déjà
 * attribués. Ne jamais initialiser automatiquement ni recycler un numéro. */
const {createHash}=require('node:crypto');
const hash=id=>createHash('sha256').update(id,'utf8').digest('hex');
function idOK(id){return typeof id==='string'&&id.length>0&&id.length<=128&&id===id.trim()&&!/[\u0000-\u001f\u007f]/.test(id);}
function creerService({db,autoriser}={}){
 if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof autoriser!=='function')throw Error('service-indisponible');
 async function assurer({contexte,id}={}){
  const uid=await autoriser(contexte);if(typeof uid!=='string'||!uid)throw Error('admin-requis');
  if(!idOK(id))throw Error('video-invalide');
  const h=hash(id),compteur=db.collection('tutoriel_decors_registre').doc('compteur'),decor=db.collection('tutoriel_decors').doc(h),catalogue=db.collection('tutoriel_catalogue_prive').doc(h);
  return db.runTransaction(async tx=>{
   const [c,d,v]=await Promise.all([tx.get(compteur),tx.get(decor),tx.get(catalogue)]);
   if(!c.exists)throw Error('registre-non-initialise');
   const compte=c.data();
   if(!compte||compte.schema!==1||!Number.isSafeInteger(compte.prochain)||compte.prochain<0||compte.prochain>14400)throw Error('registre-invalide');
   if(d.exists){const x=d.data();if(!x||x.id!==id||!Number.isSafeInteger(x.numero)||x.numero<0||x.numero>=compte.prochain||x.numero>14399||Object.keys(x).some(k=>!['id','numero'].includes(k)))throw Error('decor-invalide');return {id,numero:x.numero,nouveau:false};}
   if(!v.exists)throw Error('video-indisponible');
   const video=v.data();if(!video||video.id!==id||video.publie!==true||video.retire!==false)throw Error('video-indisponible');
   if(compte.prochain===14400)throw Error('decors-epuises');
   const numero=compte.prochain;
   tx.create(decor,{id,numero});tx.update(compteur,{prochain:numero+1});
   return {id,numero,nouveau:true};
  });
 }
 return Object.freeze({assurer});
}
module.exports=Object.freeze({creerService});
