/* Machine à états pure pour un destinataire. Ne contacte aucun fournisseur.
   Le service de confiance doit appliquer chaque transition atomiquement dans
   un stockage durable. Après un résultat ambigu : jamais de renvoi automatique. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.StudyplanTutorielCampagneJournal = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    var transitions = Object.freeze({
        attente: Object.freeze(['reserve','sans_video','historique_indisponible']),
        reserve: Object.freeze(['accepte','refuse','resultat_inconnu']),
        sans_video: Object.freeze([]), historique_indisponible: Object.freeze([]),
        accepte: Object.freeze([]), refuse: Object.freeze([]), resultat_inconnu: Object.freeze([])
    });
    function initial() { return {etat:'attente',revision:0}; }
    function avancer(entree, prochain) {
        if (!entree || typeof entree !== 'object' || !Object.prototype.hasOwnProperty.call(transitions,entree.etat)
            || !Number.isSafeInteger(entree.revision) || entree.revision < 0 || entree.revision >= Number.MAX_SAFE_INTEGER) throw new Error('journal-invalide');
        if (!transitions[entree.etat].includes(prochain)) throw new Error('transition-interdite');
        return {etat:prochain,revision:entree.revision+1};
    }
    return {initial:initial,avancer:avancer};
});
