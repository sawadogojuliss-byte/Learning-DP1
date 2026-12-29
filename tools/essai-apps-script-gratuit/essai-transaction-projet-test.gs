/* ESSAI MANUEL PRÉPARATOIRE — NE PAS DÉPLOYER.
 * Ne l'ajouter qu'à un projet Apps Script d'essai séparé, après accord explicite.
 * Utilise exclusivement studyplan-test-761b1. Crée deux documents fictifs dans
 * essai_transactions_apps_script, les lit et les supprime avec préconditions.
 * Aucun email. Aucun accès au projet de production. En cas de réponse perdue,
 * ne pas répéter automatiquement et conserver les références pour vérification.
 * Les droits OAuth et IAM de l'exécutant peuvent être beaucoup plus larges que
 * ce code : ils ne sont pas confinés au projet de test par ce fichier.
 */
function essaiTransactionProjetTest() {
  var projet = 'studyplan-test-761b1';
  var base = 'projects/' + projet + '/databases/(default)/documents/';
  var api = 'https://firestore.googleapis.com/v1/' + base.slice(0, -1);
  var uuid = Utilities.getUuid();
  if (typeof uuid !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) throw new Error('identifiant-invalide');
  var noms = [base+'essai_transactions_apps_script/'+uuid+'-a', base+'essai_transactions_apps_script/'+uuid+'-b'];
  var token = ScriptApp.getOAuthToken();
  if (typeof token !== 'string' || !token) throw new Error('autorisation-indisponible');
  function appel(action, objet) {
    var r = UrlFetchApp.fetch(api+':'+action, {method:'post', contentType:'application/json', headers:{Authorization:'Bearer '+token}, payload:JSON.stringify(objet), muteHttpExceptions:true});
    var status = r.getResponseCode(), json;
    try { json=JSON.parse(r.getContentText()); } catch (_) { throw new Error('reponse-invalide'); }
    if (status !== 200) throw new Error('requete-refusee-http-'+status);
    return json;
  }
  function journal(message) { Logger.log(message+' ; essai='+uuid); }
  var tx, commitCommence=false, etape='debut';
  try {
    var debut=appel('beginTransaction',{options:{readWrite:{}}});
    if (!debut || typeof debut.transaction !== 'string' || !debut.transaction) throw new Error('transaction-invalide');
    tx=debut.transaction;
    etape='lecture-initiale';
    var lecture=appel('batchGet',{documents:noms,transaction:tx});
    if (!Array.isArray(lecture) || lecture.length!==2 || lecture.some(function(x){return !x || typeof x.missing!=='string' || noms.indexOf(x.missing)<0;}) || lecture[0].missing===lecture[1].missing) throw new Error('documents-non-libres');
    var writes=noms.map(function(n,i){return {update:{name:n,fields:{essai:{stringValue:'donnee-fictive'},numero:{integerValue:String(i+1)}}},currentDocument:{exists:false}};});
    commitCommence=true; etape='creation';
    var resultat=appel('commit',{transaction:tx,writes:writes});
    if (!resultat || typeof resultat.commitTime!=='string' || !Array.isArray(resultat.writeResults) || resultat.writeResults.length!==2 || resultat.writeResults.some(function(w){return !w || typeof w.updateTime!=='string' || !w.updateTime;})) throw new Error('commit-reponse-incomplete');
    var versions=resultat.writeResults.map(function(w){return w.updateTime;});
    etape='verification';
    var verification=appel('batchGet',{documents:noms});
    if (!Array.isArray(verification) || verification.length!==2) throw new Error('verification-impossible');
    var trouves=Object.create(null);
    verification.forEach(function(x){
      if (!x || !x.found || noms.indexOf(x.found.name)<0 || trouves[x.found.name] || !x.found.fields || !x.found.fields.essai || x.found.fields.essai.stringValue!=='donnee-fictive') throw new Error('verification-impossible');
      trouves[x.found.name]=true;
    });
    if (!trouves[noms[0]] || !trouves[noms[1]]) throw new Error('verification-impossible');
    // Préconditions sur les versions issues du commit : ne jamais supprimer un
    // document qui aurait été modifié depuis l'essai.
    var nettoyage=noms.map(function(n,i){return {delete:n,currentDocument:{updateTime:versions[i]}};});
    etape='nettoyage';
    var supprime=appel('commit',{writes:nettoyage});
    if (!supprime || typeof supprime.commitTime!=='string' || !Array.isArray(supprime.writeResults) || supprime.writeResults.length!==2) throw new Error('nettoyage-incertain');
    journal('Essai réussi : deux documents fictifs créés, lus et supprimés');
  } catch (e) {
    if (tx && !commitCommence) { try { appel('rollback',{transaction:tx}); } catch (_) {} }
    journal((commitCommence ? 'Essai interrompu après demande de création : résultat ou nettoyage à vérifier manuellement' : 'Essai interrompu avant demande de création')+' ; étape='+etape);
    // Ne jamais journaliser le jeton, les corps de réponse ni des données privées.
    throw new Error('essai-interrompu');
  }
}
