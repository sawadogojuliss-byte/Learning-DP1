/* EXPÉRIENCE PURE — NE PAS DÉPLOYER. Ne lit/écrit aucun document, ne lance
 * aucun envoi et ne vérifie ni identité ni fournisseur. Les plans doivent être
 * appliqués dans une transaction Firestore atomique UNIQUE sur quota+destinataire.
 * Le démarrage unique nécessite une transaction réellement atomique et des
 * jetons générés de façon sûre par le futur exécuteur. Aucune intégration réelle. */
function quotaDiffusionExperience(expediteurAttendu) {
 if(typeof expediteurAttendu!=='string'||expediteurAttendu!==expediteurAttendu.trim().toLowerCase()||expediteurAttendu.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(expediteurAttendu))throw new Error('expediteur-invalide');
 var LIMITE=100,FENETRE=24*60*60*1000;
 function jetonValide(s){return typeof s==='string'&&/^[0-9a-f]{48}$/.test(s);}
 function instant(n){return Number.isSafeInteger(n)&&n>=0;}
 function verifier(q,d,now){
  if(!q||q.schema!==2||typeof q.expediteur!=='string'||q.expediteur!==expediteurAttendu||q.expediteur!==q.expediteur.trim().toLowerCase()||q.expediteur.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q.expediteur)||!Array.isArray(q.tentatives)||q.tentatives.length>LIMITE||!instant(q.dernierInstant)||!instant(now)||now<q.dernierInstant||
     q.tentatives.some(function(t){return !t||!jetonValide(t.jeton)||!['reserve','termine'].includes(t.etat)||!instant(t.at)||t.at>q.dernierInstant;})||
     new Set(q.tentatives.map(function(t){return t.jeton;})).size!==q.tentatives.length)throw new Error('quota-invalide');
  if(!d||typeof d.etat!=='string')throw new Error('destinataire-invalide');
 }
 function copier(q,d){return {quota:Object.assign({},q,{tentatives:q.tentatives.map(function(t){return {jeton:t.jeton,etat:t.etat,at:t.at};})}),destinataire:Object.assign({},d)};}
 function reserver(q,d,now,jeton,quotaFournisseur){
  verifier(q,d,now);
  if(!Number.isSafeInteger(quotaFournisseur)||quotaFournisseur<0)throw new Error('quota-fournisseur-indisponible');
  if(quotaFournisseur===0)return {statut:'quota-fournisseur'};
  if(!jetonValide(jeton))throw new Error('jeton-invalide');
  if(d.etat!=='attente')return {statut:'deja-traite-ou-reserve'};
  var r=copier(q,d),actuelles=r.quota.tentatives.filter(function(t){return t.etat==='reserve'||t.at>now-FENETRE;});
  if(actuelles.some(function(t){return t.jeton===jeton;}))throw new Error('jeton-duplique');
  if(actuelles.length>=LIMITE)return {statut:'limite'};
  actuelles.push({jeton:jeton,etat:'reserve',at:now});r.quota.tentatives=actuelles;r.quota.dernierInstant=now;
  r.destinataire.etat='reserve';r.destinataire.reserveLe=now;r.destinataire.jetonReservation=jeton;
  r.statut='reserve';return r;
 }
 function reservation(q,d,now,jeton){
  verifier(q,d,now);if(!jetonValide(jeton)||d.etat!=='reserve'||d.jetonReservation!==jeton)throw new Error('reservation-invalide');
  var i=q.tentatives.findIndex(function(t){return t.jeton===jeton;});
  if(i<0||q.tentatives[i].etat!=='reserve')throw new Error('reservation-invalide');return i;
 }
 function commencerEnvoi(q,d,now,jeton,execution){
  reservation(q,d,now,jeton);
  if(!jetonValide(execution)||execution===jeton)throw new Error('execution-invalide');
  var r=copier(q,d);r.quota.dernierInstant=now;r.destinataire.etat='envoi';r.destinataire.jetonExecution=execution;r.statut='autorise';return r;
 }
 function terminer(q,d,now,jeton,resultat,execution){
  if(!['accepte','refuse','ignore','resultat_inconnu'].includes(resultat))throw new Error('resultat-invalide');
  verifier(q,d,now);
  if(!jetonValide(jeton)||d.jetonReservation!==jeton)throw new Error('reservation-invalide');
  if(d.etat==='envoi'){
   if(!jetonValide(execution)||d.jetonExecution!==execution)throw new Error('execution-invalide');
  }else if(d.etat!=='reserve'||!['ignore','resultat_inconnu'].includes(resultat))throw new Error('reservation-invalide');
  var i=q.tentatives.findIndex(function(t){return t.jeton===jeton;});
  if(i<0||q.tentatives[i].etat!=='reserve')throw new Error('reservation-invalide');
  var r=copier(q,d);
  r.quota.tentatives[i]={jeton:jeton,etat:'termine',at:now};r.quota.dernierInstant=now;r.destinataire.etat=resultat;r.statut='termine';return r;
 }
 function reporterAvantEnvoi(q,d,now,jeton){
  // Sûr uniquement si ce plan et commencerEnvoi sont appliqués atomiquement.
  var i=reservation(q,d,now,jeton),r=copier(q,d);
  r.quota.tentatives.splice(i,1);r.quota.dernierInstant=now;
  r.destinataire.etat='attente';r.destinataire.reserveLe=null;r.destinataire.jetonReservation=null;r.statut='reporte';return r;
 }
 return {reserver:reserver,commencerEnvoi:commencerEnvoi,terminer:terminer,reporterAvantEnvoi:reporterAvantEnvoi};
}
