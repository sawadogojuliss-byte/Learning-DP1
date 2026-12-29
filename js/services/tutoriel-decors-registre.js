/* Registre canonique des décors : aucune dépendance à Firebase ou au réseau.
   Adaptateur obligatoire :
     lire() -> {revision: valeur opaque, affectations: [{id, numero}, ...]}
     comparerEtEcrire(revision, affectations) -> Promise<boolean>
   comparerEtEcrire doit comparer ET écrire atomiquement côté stockage.
   Une erreur ou une absence de registre n'est jamais assimilée à un registre vide. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./tutoriel-decors.js'));
    else root.StudyplanTutorielRegistreDecors = factory(root.StudyplanTutorielDecors);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (decors) {
    'use strict';
    async function assurer(ids, stockage) {
        if (!decors || !stockage || typeof stockage.lire !== 'function' || typeof stockage.comparerEtEcrire !== 'function') throw new Error('stockage-decors-indisponible');
        for (var tentative = 0; tentative < 20; tentative++) {
            var etat = await stockage.lire();
            if (!etat || !Object.prototype.hasOwnProperty.call(etat, 'revision') || etat.revision === undefined || !Array.isArray(etat.affectations)) throw new Error('registre-decors-indisponible');
            // Validation complète, y compris les numéros des vidéos retirées.
            var existantes = decors.attribuer([], etat.affectations);
            var completees = decors.attribuer(ids, existantes);
            if (completees.length === existantes.length) return completees;
            if (await stockage.comparerEtEcrire(etat.revision, completees.map(function (x) { return {id:x.id, numero:x.numero}; }))) return completees;
        }
        throw new Error('conflit-registre-decors');
    }
    return {assurer: assurer};
});
