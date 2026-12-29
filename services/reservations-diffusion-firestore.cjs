'use strict';
/* Prototype de réservations privées, pas un expéditeur ni un planificateur.
 * Ne pas exposer au navigateur. Toutes les voies d'envoi doivent utiliser ce
 * même registre, qui doit être initialisé après inventaire des envois récents.
 * quotaRestant doit interroger le fournisseur du même compte ; le quota peut
 * changer entre la lecture et l'envoi. Une réponse ambiguë n'est jamais
 * renvoyée automatiquement. Une réservation non finalisée ne s'expire pas ;
 * les 24 h ne commencent à courir qu'à la finalisation, après l'envoi. Ce composant n'autorise ni ne compose les mails. */
const {createHash,randomBytes}=require('node:crypto');
const LIMIT=100,WINDOW=24*60*60*1000;
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
function identifiant(x){if(typeof x!=='string'||!x||x.length>128||x!==x.trim()||/[\u0000-\u001f\u007f]/.test(x))throw Error('identifiant-invalide');return x;}
function creerService({db,expediteur,quotaRestant,horloge=Date.now,nouveauJeton=()=>randomBytes(24).toString('hex')}={}){
 if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof quotaRestant!=='function'||typeof horloge!=='function'||typeof nouveauJeton!=='function')throw Error('service-indisponible');
 if(typeof expediteur!=='string'||expediteur!==expediteur.trim().toLowerCase()||expediteur.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(expediteur))throw Error('expediteur-invalide');
 const quotaRef=db.collection('diffusion_quota_prive').doc(hash(expediteur));
 function verifierQuota(qc){
  if(!qc||qc.schema!==2||qc.expediteur!==expediteur||!Array.isArray(qc.tentatives)||qc.tentatives.length>100||!Number.isSafeInteger(qc.dernierInstant)||qc.dernierInstant<0||qc.tentatives.some(t=>!t||typeof t.jeton!=='string'||!/^[0-9a-f]{48}$/.test(t.jeton)||!['reserve','termine'].includes(t.etat)||!Number.isSafeInteger(t.at)||t.at<0||t.at>qc.dernierInstant)||new Set(qc.tentatives.map(t=>t.jeton)).size!==qc.tentatives.length)throw Error('quota-invalide');
 }
 function refs(campagneId,destinataireId){return db.collection('campagnes_mails').doc(hash(identifiant(campagneId))).collection('destinataires').doc(hash(identifiant(destinataireId)));}
 async function reserver({campagneId,destinataireId}={}){
  const dest=refs(campagneId,destinataireId);
  // Aucune réservation si le fournisseur ne sait pas indiquer son quota.
  const quota=await quotaRestant();
  if(!Number.isSafeInteger(quota)||quota<0)throw Error('quota-indisponible');
  if(quota===0)return {statut:'quota-fournisseur'};
  const jeton=nouveauJeton();
  if(typeof jeton!=='string'||!/^[0-9a-f]{48}$/.test(jeton))throw Error('jeton-invalide');
  return db.runTransaction(async tx=>{
   const [q,d]=await Promise.all([tx.get(quotaRef),tx.get(dest)]);
   if(!q.exists)throw Error('quota-non-initialise');
   const qc=q.data();
   verifierQuota(qc);
   if(!d.exists)throw Error('destinataire-introuvable');
   const data=d.data();
   if(!data||data.campagneId!==campagneId||data.destinataireId!==destinataireId||typeof data.email!=='string'||data.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))throw Error('destinataire-invalide');
   if(data.etat!=='attente')return {statut:'deja-traite-ou-reserve'};
   const maintenant=horloge();if(!Number.isSafeInteger(maintenant)||maintenant<qc.dernierInstant)throw Error('horloge-invalide');
   const recentes=qc.tentatives.filter(t=>t.etat==='reserve'||t.at>maintenant-WINDOW);
   if(recentes.length>=LIMIT){
    const terminees=recentes.filter(t=>t.etat==='termine').map(t=>t.at);
    return {statut:'limite',prochainEssai:terminees.length?Math.min(...terminees)+WINDOW:null};
   }
   if(recentes.some(t=>t.jeton===jeton))throw Error('jeton-duplique');
   recentes.push({jeton,etat:'reserve',at:maintenant});
   tx.update(quotaRef,{tentatives:recentes,dernierInstant:maintenant});
   tx.update(dest,{etat:'reserve',reserveLe:maintenant,jetonReservation:jeton});
   return {statut:'reserve',campagneId,destinataireId,email:data.email,jetonReservation:jeton};
  });
 }
 /* Usage privé UNIQUEMENT par le worker avant tout appel d'envoi. Cette
  * méthode ne peut pas prouver elle-même qu'un autre processus n'a pas envoyé ;
  * le protocole d'exécution doit garantir un seul détenteur par réservation. */
 async function reporterSansEnvoi({campagneId,destinataireId,jetonReservation}={}){
  const dest=refs(campagneId,destinataireId);
  if(typeof jetonReservation!=='string'||!/^[0-9a-f]{48}$/.test(jetonReservation))throw Error('reservation-invalide');
  return db.runTransaction(async tx=>{
   const [d,q]=await Promise.all([tx.get(dest),tx.get(quotaRef)]);
   if(!d.exists||!q.exists)throw Error('reservation-invalide');
   const x=d.data(),qc=q.data();
   if(!x||x.campagneId!==campagneId||x.destinataireId!==destinataireId||x.etat!=='reserve'||x.jetonReservation!==jetonReservation)throw Error('reservation-invalide');
   verifierQuota(qc);
   const correspondances=qc.tentatives.filter(t=>t&&t.jeton===jetonReservation);
   if(correspondances.length!==1||correspondances[0].etat!=='reserve')throw Error('reservation-invalide');
   const maintenant=horloge();if(!Number.isSafeInteger(maintenant)||maintenant<qc.dernierInstant)throw Error('horloge-invalide');
   tx.update(quotaRef,{tentatives:qc.tentatives.filter(t=>t.jeton!==jetonReservation),dernierInstant:maintenant});
   tx.update(dest,{etat:'attente',reserveLe:null,jetonReservation:null});
   return {statut:'reporte'};
  });
 }
 /* Transition atomique avant le seul appel fournisseur. Un jeton d'exécution
  * distinct est remis uniquement au gagnant et n'est jamais récupéré après
  * une réponse perdue : dans ce cas on bloque au lieu de renvoyer. */
 async function commencerEnvoi({campagneId,destinataireId,jetonReservation}={}){
  const dest=refs(campagneId,destinataireId);
  if(typeof jetonReservation!=='string'||!/^[0-9a-f]{48}$/.test(jetonReservation))throw Error('reservation-invalide');
  const execution=nouveauJeton();
  if(typeof execution!=='string'||!/^[0-9a-f]{48}$/.test(execution)||execution===jetonReservation)throw Error('jeton-invalide');
  return db.runTransaction(async tx=>{
   const [d,q]=await Promise.all([tx.get(dest),tx.get(quotaRef)]);
   if(!d.exists||!q.exists)throw Error('reservation-invalide');
   const x=d.data(),qc=q.data();
   if(!x||x.campagneId!==campagneId||x.destinataireId!==destinataireId||x.etat!=='reserve'||x.jetonReservation!==jetonReservation)throw Error('reservation-invalide');
   verifierQuota(qc);
   if(qc.tentatives.filter(t=>t.jeton===jetonReservation&&t.etat==='reserve').length!==1)throw Error('quota-invalide');
   const maintenant=horloge();if(!Number.isSafeInteger(maintenant)||maintenant<qc.dernierInstant)throw Error('horloge-invalide');
   tx.update(quotaRef,{dernierInstant:maintenant});
   tx.update(dest,{etat:'envoi',jetonExecution:execution});
   return {statut:'autorise',jetonExecution:execution};
  });
 }
 async function terminer({campagneId,destinataireId,jetonReservation,jetonExecution,resultat}={}){
  const dest=refs(campagneId,destinataireId);
  if(typeof jetonReservation!=='string'||!/^[0-9a-f]{48}$/.test(jetonReservation)||!['accepte','refuse','ignore','resultat_inconnu'].includes(resultat))throw Error('resultat-invalide');
  return db.runTransaction(async tx=>{
   const [d,q]=await Promise.all([tx.get(dest),tx.get(quotaRef)]);
   if(!d.exists)throw Error('destinataire-introuvable');
   if(!q.exists)throw Error('quota-non-initialise');
   const x=d.data(),qc=q.data();
   if(!x||x.campagneId!==campagneId||x.destinataireId!==destinataireId||x.jetonReservation!==jetonReservation)throw Error('reservation-invalide');
   if(x.etat===resultat)return {statut:'deja-termine'};
   if(x.etat==='envoi'){if(typeof jetonExecution!=='string'||x.jetonExecution!==jetonExecution)throw Error('reservation-invalide');}
   else if(x.etat!=='reserve'||!['ignore','resultat_inconnu'].includes(resultat))throw Error('reservation-invalide');
   verifierQuota(qc);
   const indexes=qc.tentatives.map((t,i)=>t&&t.jeton===jetonReservation?i:-1).filter(i=>i>=0);
   if(indexes.length!==1||qc.tentatives[indexes[0]].etat!=='reserve')throw Error('reservation-invalide');
   const maintenant=horloge();if(!Number.isSafeInteger(maintenant)||maintenant<qc.dernierInstant)throw Error('horloge-invalide');
   const tentatives=qc.tentatives.map((t,i)=>i===indexes[0]?{jeton:jetonReservation,etat:'termine',at:maintenant}:t);
   tx.update(quotaRef,{tentatives,dernierInstant:maintenant});
   tx.update(dest,{etat:resultat});return {statut:'termine'};
  });
 }
 return Object.freeze({reserver,commencerEnvoi,terminer,reporterSansEnvoi});
}
module.exports=Object.freeze({creerService,LIMIT,WINDOW});
