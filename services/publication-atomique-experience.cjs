'use strict';
/* EXPÉRIENCE NON DÉPLOYABLE. Prépare une publication atomique sur un
 * catalogue, un ordre et un registre de décors préalablement migrés. Cette
 * fonction ne désactive pas les anciennes écritures, ne migre aucune donnée,
 * ne remplace pas les règles et ne prouve pas l'exhaustivité des index. */
const {createHash}=require('node:crypto');
const {normaliserTitre,validerLien}=require('./publication-tutoriel-firestore.cjs');
const {planifier:planifierOrdre}=require('./ordre-reconciliation.cjs');
const {planifier:planifierDecor}=require('./decors-planifier-publication.cjs');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
function identifiant(id){
 if(typeof id!=='string'||!id||id.length>128||id!==id.trim()||id.startsWith('ordresection_')||/[\u0000-\u001f\u007f]/.test(id))throw Error('video-invalide');
 return id;
}
function creerService({db,autoriser,horloge=Date.now}={}){
 if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof autoriser!=='function'||typeof horloge!=='function')throw Error('service-indisponible');
 async function publier({contexte,id,titre,section,url}={}){
  const uid=await autoriser(contexte);if(typeof uid!=='string'||!uid)throw Error('admin-requis');
  id=identifiant(id);titre=normaliserTitre(titre);section=normaliserTitre(section);url=validerLien(url);
  const h=hash(id),ordreId='ordresection_'+encodeURIComponent(section.toLocaleLowerCase());
  const cat=db.collection('tutoriel_catalogue_prive').doc(h),dem=db.collection('tutoriel_suppressions').doc(h),
   ordre=db.collection('tutoriel_ordre_prive').doc(hash(ordreId)),compteur=db.collection('tutoriel_decors_registre').doc('compteur'),
   decor=db.collection('tutoriel_decors').doc(h);
  return db.runTransaction(async tx=>{
   const [c,d,o,cp,dc]=await Promise.all([tx.get(cat),tx.get(dem),tx.get(ordre),tx.get(compteur),tx.get(decor)]);
   if(c.exists||d.exists)throw Error('identifiant-deja-utilise');
   if(!o.exists)throw Error('ordre-non-migre');
   const ov=o.data(),now=horloge();
   const po=planifierOrdre({ordre:ov,section,videoId:id,operation:'ajouter',maintenant:now});
   const pd=planifierDecor({id,compteur:cp.exists?cp.data():null,existant:dc.exists?dc.data():null});
   // S'assurer que chaque vidéo déjà indexée existe encore dans cette section.
   const anciens=await Promise.all(ov.ordreVideos.map(v=>tx.get(db.collection('tutoriel_catalogue_prive').doc(hash(v)))));
   for(let i=0;i<anciens.length;i++){
    if(!anciens[i].exists)throw Error('catalogue-perime');
    const v=anciens[i].data();
    if(!v||v.id!==ov.ordreVideos[i]||v.section!==section||v.publie!==true||v.retire!==false)throw Error('catalogue-perime');
   }
   let at;try{at=new Date(now).toISOString();}catch(_){throw Error('horloge-invalide');}
   if(at.length!==24)throw Error('horloge-invalide');
   tx.create(cat,{id,at,titre,section,url,publie:true,retire:false,revision:1});
   tx.create(db.collection('publie').doc('publication_service_'+h+'_1'),{type:'tutoriel',id,at,titre,section,url,publie:1});
   tx.update(ordre,po.ordre);tx.create(db.collection('publie').doc(po.evenementId),po.evenement);
   tx.create(decor,pd.decor);tx.update(compteur,{prochain:pd.prochain});
   return {id,at,revision:1,decor:pd.decor.numero,ordreRevision:po.ordre.revision};
  });
 }
 return Object.freeze({publier});
}
module.exports=Object.freeze({creerService});
