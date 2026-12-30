'use strict';
const assert=require('node:assert/strict');
const journal=require('../js/services/tutoriel-campagne-journal.js');
const debut=journal.initial();assert.deepEqual(debut,{etat:'attente',revision:0});
const reserve=journal.avancer(debut,'reserve');assert.deepEqual(reserve,{etat:'reserve',revision:1});assert.equal(debut.etat,'attente');
for(const resultat of ['accepte','refuse','resultat_inconnu']){
 const fin=journal.avancer(reserve,resultat);assert.equal(fin.revision,2);
 assert.throws(()=>journal.avancer(fin,'reserve'),/interdite/,'aucun renvoi automatique');
}
for(const etat of ['sans_video','historique_indisponible'])assert.throws(()=>journal.avancer(journal.avancer(debut,etat),'reserve'),/interdite/);
assert.throws(()=>journal.avancer(debut,'accepte'),/interdite/);
assert.throws(()=>journal.avancer({etat:'__proto__',revision:0},'reserve'),/invalide/);
assert.throws(()=>journal.avancer({etat:'attente',revision:-1},'reserve'),/invalide/);
assert.throws(()=>journal.avancer({etat:'attente',revision:Number.MAX_SAFE_INTEGER},'reserve'),/invalide/);
console.log('Journal de campagne : états terminaux, erreur ambiguë et absence de renvoi automatique : OK.');
