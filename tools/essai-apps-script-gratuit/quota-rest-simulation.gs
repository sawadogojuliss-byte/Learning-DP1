/* EXPÉRIENCE DÉMO LOCALE UNIQUEMENT — NE PAS DÉPLOYER.
 * Deux documents de démonstration contiennent chacun un unique champ JSON ; ce
 * schéma n'est PAS celui des services réels. Aucune identité, génération de
 * capacité, vérification de quota fournisseur, ni envoi n'est implémenté ici.
 * db doit être l'adaptateur REST de démonstration et ses transactions doivent
 * lire/écrire les deux documents atomiquement. Aucun retry sur commit incertain. */
function creerQuotaRestSimulation(db, expediteur, destinataireDemo) {
 if (!db || typeof db.transaction !== 'function') throw new Error('service-indisponible');
 var plans=quotaDiffusionExperience(expediteur);
 var base='projects/demo-studyplan-apps-script/databases/(default)/documents/';
 var quotaNom=base+'simulation/quota';
 var nom=destinataireDemo===undefined?'destinataire':destinataireDemo;
 if(!['destinataire','annonce','reponse','tutoriel'].includes(nom))throw new Error('destinataire-demo-invalide');
 var destNom=base+'simulation/'+nom;
 function lire(doc,nom) {
  if(!doc||doc.name!==nom||!doc.fields||Object.keys(doc.fields).length!==1||!doc.fields.plan||typeof doc.fields.plan.stringValue!=='string'||doc.fields.plan.stringValue.length>300000)throw new Error('document-invalide');
  var valeur;
  try{valeur=JSON.parse(doc.fields.plan.stringValue);}catch(_){throw new Error('document-invalide');}
  if(!valeur||typeof valeur!=='object'||Array.isArray(valeur))throw new Error('document-invalide');
  return valeur;
 }
 function ecrire(nom,obj) {
  var texte=JSON.stringify(obj);if(typeof texte!=='string'||texte.length>300000)throw new Error('document-invalide');
  return {update:{name:nom,fields:{plan:{stringValue:texte}}}};
 }
 function appliquer(action, args) {
  var statut;
  var transaction=db.transaction(function(tx){
   var docs=tx.lire([quotaNom,destNom]);
   var q=lire(docs[quotaNom],quotaNom),d=lire(docs[destNom],destNom),r;
   if(action==='reserver')r=plans.reserver(q,d,args.now,args.jeton,args.quotaFournisseur);
   else if(action==='commencer')r=plans.commencerEnvoi(q,d,args.now,args.jeton,args.execution);
   else if(action==='terminer')r=plans.terminer(q,d,args.now,args.jeton,args.resultat,args.execution);
   else if(action==='reporter')r=plans.reporterAvantEnvoi(q,d,args.now,args.jeton);
   else throw new Error('action-invalide');
   statut=r.statut;
   if(!r.quota&&!r.destinataire)return [];
   if(!r.quota||!r.destinataire)throw new Error('plan-invalide');
   return [ecrire(quotaNom,r.quota),ecrire(destNom,r.destinataire)];
  });
  if(!transaction||!['confirme','sans-modification'].includes(transaction.statut)||typeof statut!=='string')throw new Error('transaction-invalide');
  return {statut:statut};
 }
 return {
  reserver:function(args){return appliquer('reserver',args||{});},
  commencer:function(args){return appliquer('commencer',args||{});},
  terminer:function(args){return appliquer('terminer',args||{});},
  reporter:function(args){return appliquer('reporter',args||{});}
 };
}
