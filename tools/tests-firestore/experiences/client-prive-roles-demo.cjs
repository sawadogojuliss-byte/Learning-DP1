'use strict';
/* Client STRICTEMENT expérimental pour les règles revocation-DEMO.
 * Émulateur local et projet demo obligatoires ; aucune donnée de production.
 * Le jeton d'affichage est artificiel (génération + époque), pas une date ni
 * le schéma du vrai catalogue. Aucun raccord au site ou à un compte réel. */
const local=s=>/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(s||'');
const jeton=(g,e)=>`generation:${g};epoque:${e}`;
function creerClient({db,auth,doc,runTransaction,setDoc,serverTimestamp}={}){
 if(!local(process.env.FIRESTORE_EMULATOR_HOST)||!/^demo-[a-z0-9-]+$/.test(db?.app?.options?.projectId||''))throw Error('emulateur-demo-obligatoire');
 if(!auth||[doc,runTransaction,setDoc,serverTimestamp].some(f=>typeof f!=='function'))throw Error('configuration-invalide');
 const uid=()=>{const u=auth.currentUser?.uid;if(typeof u!=='string'||!/^admin-[a-z0-9-]{1,50}$/.test(u))throw Error('connexion-demo-requise');return u;};
 const idValide=id=>{if(typeof id!=='string'||!/^video-[a-z0-9-]{1,70}$/.test(id))throw Error('identifiant-demo-invalide');};
 const refs=(id,g,u)=>({demande:doc(db,'videos_generations_demo',id,'generations',String(g),'demande','etat'),vote:doc(db,'videos_generations_demo',id,'generations',String(g),'votes',u),retrait:doc(db,'retraits_generations_demo',id),event:doc(db,'evenements_generations_demo',id),horloge:doc(db,'horloges_roles_demo',u)});
 async function lecture(tx,id,u,attendu){
  if(uid()!==u)throw Error('session-modifiee');
  const [r,v]=await Promise.all([tx.get(doc(db,'config_roles_demo','etat')),tx.get(doc(db,'videos_generations_demo',id))]);
  if(!r.exists()||!Number.isSafeInteger(r.data().epoque)||r.data().epoque<1||r.data().actifs?.[u]!==true)throw Error('administrateur-indisponible');
  if(!v.exists()||!Number.isSafeInteger(v.data().generation)||v.data().generation<1||v.data().generation>1000000||typeof v.data().titre!=='string'||!v.data().titre||typeof v.data().versionAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.data().versionAt))throw Error('catalogue-invalide');
  const date=Date.parse(v.data().versionAt);
  if(!Number.isFinite(date)||new Date(date).toISOString()!==v.data().versionAt)throw Error('catalogue-invalide');
  const e=r.data().epoque,g=v.data().generation,version=jeton(g,e),versionAt=v.data().versionAt;
  if(attendu!==undefined&&attendu!==version)throw Error('confirmation-perimee');
  const chemins=refs(id,g,u),[q,p,s]=await Promise.all([tx.get(chemins.demande),tx.get(chemins.vote),tx.get(chemins.retrait)]);
  if(uid()!==u)throw Error('session-modifiee');
  const demande=q.exists()?q.data():null,vote=p.exists()?p.data():null;
  if(demande&&(!Number.isSafeInteger(demande.epoque)||demande.epoque<1||demande.epoque>e||!Number.isInteger(demande.compteur)||demande.compteur<1||demande.compteur>3))throw Error('demande-invalide');
  if(vote&&(!Number.isSafeInteger(vote.epoque)||vote.epoque<1||vote.epoque>e||vote.confirme!==true))throw Error('vote-invalide');
  const actuel=!!demande&&demande.epoque===e,propre=!!vote&&vote.epoque===e;
  if(propre&&!actuel)throw Error('vote-sans-demande');
  if(s.exists()){
   const x=s.data();if(x.generation!==g||x.retire!==true||!demande||demande.compteur!==3)throw Error('retrait-invalide');
   return {chemins,e,g,version,versionAt,titre:v.data().titre,statut:'supprimee',confirmations:3,aConfirme:propre};
  }
  if(actuel&&demande.compteur===3)throw Error('retrait-manquant');
  const n=actuel?demande.compteur:0;
  return {chemins,e,g,version,versionAt,titre:v.data().titre,statut:n?'en_attente':'aucune',confirmations:n,aConfirme:propre};
 }
 function publicEtat(x){return {statut:x.statut,confirmations:x.confirmations,aConfirme:x.aConfirme,at:x.version,titre:x.titre};}
 async function etatSuppression(id){idValide(id);const u=uid();return runTransaction(db,async tx=>publicEtat(await lecture(tx,id,u)));}
 async function confirmerSuppression({videoId,confirmation,atAttendu}={}){
  idValide(videoId);if(confirmation!==true)throw Error('confirmation-requise');
  if(typeof atAttendu!=='string'||!/^generation:[1-9]\d{0,6};epoque:[1-9]\d{0,15}$/.test(atAttendu))throw Error('version-demo-invalide');
  const u=uid();await setDoc(doc(db,'horloges_roles_demo',u),{at:serverTimestamp()});
  if(uid()!==u)throw Error('session-modifiee');
  return runTransaction(db,async tx=>{
   const x=await lecture(tx,videoId,u,atAttendu);
   if(x.statut==='supprimee'||x.aConfirme)return publicEtat(x);
   const h=await tx.get(x.chemins.horloge);
   if(!h.exists()||!h.data().at||typeof h.data().at.toDate!=='function')throw Error('horloge-indisponible');
   if(uid()!==u)throw Error('session-modifiee');
   const n=x.confirmations+1, dateRetrait=h.data().at.toDate().toISOString();
   if(n===3&&dateRetrait<=x.versionAt)throw Error('version-date-future');
   tx.set(x.chemins.demande,{epoque:x.e,compteur:n});tx.set(x.chemins.vote,{confirme:true,epoque:x.e});
   if(n===3){
    tx.set(x.chemins.retrait,{generation:x.g,retire:true});
    tx.set(x.chemins.event,{generation:x.g,type:'tutoriel',id:videoId,at:dateRetrait,publie:0,retire:1,titre:'',url:''});
   }
   return publicEtat({...x,statut:n===3?'supprimee':'en_attente',confirmations:n,aConfirme:true});
  });
 }
 return Object.freeze({etatSuppression,confirmerSuppression});
}
module.exports=Object.freeze({creerClient});
