'use strict';
/* EXPÉRIENCE NON DÉPLOYABLE. L'index doit être migré, les anciennes écritures
 * désactivées et l'autorisation vérifiée ailleurs. Ne remplace aucune règle. */
const {createHash}=require('node:crypto');
const {planifier}=require('./ordre-reconciliation.cjs');
const hash=id=>createHash('sha256').update(id,'utf8').digest('hex');
function cle(id){if(typeof id!=='string'||!id||id.length>128||id!==id.trim()||/[\u0000-\u001f\u007f]/.test(id))throw Error('video-invalide');return hash(id);}
function creerStockage({db,horloge=Date.now}={}){
 if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof horloge!=='function')throw Error('stockage-indisponible');
 return Object.freeze({transaction(operation){
  if(typeof operation!=='function')throw Error('operation-invalide');
  return db.runTransaction(async tx=>{
   let idLu=null,demandeChargee=false,video=null,ordre=null,ordreRef=null,ecrit=false;
   const ref=(collection,id)=>db.collection(collection).doc(cle(id));
   return operation({
    async lireDemande(id){
     if(demandeChargee||idLu!==null||ecrit)throw Error('ordre-transaction-invalide');
     idLu=id;demandeChargee=true;const snap=await tx.get(ref('tutoriel_suppressions',id));return snap.exists?snap.data():null;
    },
    async lireVideo(id){
     if(!demandeChargee||id!==idLu||video!==null||ecrit)throw Error('ordre-transaction-invalide');
     const snap=await tx.get(ref('tutoriel_catalogue_prive',id));if(!snap.exists)return null;
     const v=snap.data();
     if(!v||v.id!==id||typeof v.section!=='string'||v.section!==v.section.replace(/\s+/g,' ').trim()||v.section.length<2||v.section.length>80||typeof v.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.at))throw Error('catalogue-invalide');
     const ms=Date.parse(v.at);if(!Number.isFinite(ms)||new Date(ms).toISOString()!==v.at)throw Error('catalogue-invalide');
     if(v.publie!==true||v.retire!==false)return null;
     const ordreId='ordresection_'+encodeURIComponent(v.section.toLocaleLowerCase());ordreRef=db.collection('tutoriel_ordre_prive').doc(hash(ordreId));
     const o=await tx.get(ordreRef);if(!o.exists)throw Error('ordre-non-migre');ordre=o.data();
     // Vérifie forme, appartenance et horloge avant de lire les autres éléments.
     planifier({ordre,section:v.section,videoId:id,operation:'retirer',maintenant:horloge()});
     const autres=ordre.ordreVideos.filter(x=>x!==id);
     const docs=await Promise.all(autres.map(x=>tx.get(ref('tutoriel_catalogue_prive',x))));
     for(let i=0;i<autres.length;i++){
      const d=docs[i].exists?docs[i].data():null;
      if(!d||d.id!==autres[i]||d.section!==v.section||d.publie!==true||d.retire!==false)throw Error('catalogue-perime');
     }
     video={id:v.id,publie:true,retire:false,at:v.at,section:v.section};return {...video};
    },
    async ecrireDemande(d){
     if(!video||ecrit||!d||d.videoId!==idLu)throw Error('ordre-transaction-invalide');ecrit=true;tx.set(ref('tutoriel_suppressions',idLu),d);
    },
    async retirerVideo(v){
     if(!ecrit||!video||!v||v.id!==idLu||v.at!==video.at)throw Error('ordre-transaction-invalide');
     const maintenant=horloge();if(!Number.isSafeInteger(maintenant)||maintenant<0)throw Error('horloge-invalide');
     const dernier=Date.parse(video.at);if(dernier>maintenant+300000)throw Error('date-future');
     let at;try{at=new Date(Math.max(maintenant,dernier+1)).toISOString();}catch(_){throw Error('horloge-invalide');}
     if(at.length!==24)throw Error('horloge-invalide');
     const p=planifier({ordre,section:video.section,videoId:idLu,operation:'retirer',maintenant});
     tx.create(db.collection('publie').doc('retrait_quorum_'+cle(idLu)),{type:'tutoriel',id:idLu,at,retire:1,publie:0,titre:'',url:''});
     tx.update(ref('tutoriel_catalogue_prive',idLu),{publie:false,retire:true,at});
     tx.update(ordreRef,p.ordre);tx.create(db.collection('publie').doc(p.evenementId),p.evenement);
    }
   });
  });
 }});
}
module.exports=Object.freeze({creerStockage});
