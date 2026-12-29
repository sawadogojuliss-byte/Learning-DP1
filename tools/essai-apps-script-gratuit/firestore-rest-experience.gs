/* EXPÉRIENCE ISOLÉE — NE PAS DÉPLOYER. Base démo locale seulement.
 * Construction des requêtes REST testée avec un faux transport. Aucun appel
 * UrlFetchApp, aucune identification utilisateur, aucun quorum réel ici.
 * Ce module ne doit pas être branché au projet Firebase réel sans revue.
 * transport(requete) retourne {status, json}. Il ne doit pas journaliser
 * les jetons ni les réponses contenant des données privées.
 */
function creerExperienceFirestoreRest(transport) {
  if (typeof transport !== 'function') throw new Error('transport-requis');
  var prefixe = '/v1/projects/demo-studyplan-apps-script/databases/(default)/documents';
  function nomValide(n) {
    return typeof n === 'string' && /^projects\/demo-studyplan-apps-script\/databases\/\(default\)\/documents\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(n);
  }
  function appel(action, corps) {
    return transport({method:'POST', path:prefixe+':'+action, body:corps});
  }
  function transaction(valider) {
    if (typeof valider !== 'function') throw new Error('operation-invalide');
    var debut = appel('beginTransaction', {options:{readWrite:{}}});
    if (!debut || debut.status !== 200 || !debut.json || typeof debut.json.transaction !== 'string' || !debut.json.transaction) throw new Error('debut-impossible');
    var id = debut.json.transaction;
    var phase = 'lecture';
    var facade = {
      lire: function(noms) {
        if (phase !== 'lecture' || !Array.isArray(noms) || !noms.length || noms.length > 100 ||
            noms.some(function(n){return !nomValide(n);}) ||
            new Set(noms).size !== noms.length) throw new Error('lecture-invalide');
        var r = appel('batchGet', {documents:noms.slice(),transaction:id});
        if (!r || r.status !== 200 || !Array.isArray(r.json) || r.json.length !== noms.length) throw new Error('lecture-impossible');
        var vus = Object.create(null), resultat = Object.create(null);
        r.json.forEach(function(ligne){
          if (!ligne || (!!ligne.found === !!ligne.missing)) throw new Error('lecture-invalide');
          var nom = ligne.found ? ligne.found.name : ligne.missing;
          if (typeof nom !== 'string' || noms.indexOf(nom) < 0 || vus[nom]) throw new Error('lecture-invalide');
          vus[nom] = true; resultat[nom] = ligne.found || null;
        });
        return resultat;
      }
    };
    var ecritures;
    try {
      ecritures = valider(facade);
      if (!Array.isArray(ecritures) || ecritures.length > 100 || ecritures.some(function(e) {
        return !e || typeof e !== 'object' || !e.update || !nomValide(e.update.name) || e.delete || e.transform;
      })) throw new Error('ecritures-invalides');
      phase = 'commit';
    } catch (e) {
      phase = 'fin';
      try { appel('rollback',{transaction:id}); } catch (_) {}
      throw e;
    }
    if (ecritures.length === 0) {
      phase='fin';
      try {
        var annulation = appel('rollback',{transaction:id});
        if (!annulation || annulation.status !== 200) throw new Error('rollback');
        return {statut:'sans-modification'};
      } catch (_) {throw new Error('rollback-incertain');}
    }
    try {
      var resultatCommit = appel('commit',{transaction:id,writes:ecritures});
      phase = 'fin';
      // Aucun retry automatique : une réponse absente ou un statut inattendu
      // ne permet pas d'affirmer que le serveur n'a pas appliqué le commit.
      if (!resultatCommit || resultatCommit.status !== 200 || !resultatCommit.json || typeof resultatCommit.json.commitTime !== 'string') throw new Error('incertain');
      return {statut:'confirme',commitTime:resultatCommit.json.commitTime};
    } catch (_) { phase='fin'; throw new Error('commit-resultat-incertain'); }
  }
  return {transaction:transaction};
}
