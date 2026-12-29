/* Raccordement optionnel des décors canoniques aux cartes du catalogue.
   La source de confiance appellera installer() avec le même registre complet
   que pour les mails. Aucune base, aucun cache local et aucun accès réseau ici. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./tutoriel-decors.js'));
    else root.StudyplanTutorielDecorsInterface = factory(root.StudyplanTutorielDecors);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (decors) {
    'use strict';
    var numeros = null;
    var derniereListe = null;
    function appliquer(liste) {
        if (!liste || typeof liste.querySelectorAll !== 'function') return;
        derniereListe = liste;
        // Les comptes administrateurs conservent leurs aperçus existants.
        var panneau = typeof liste.closest === 'function' ? liste.closest('#panelTutoriel') : null;
        var publicActif = !!panneau && !panneau.classList.contains('tutoriel-admin');
        liste.querySelectorAll('[data-tuto-ouvrir]').forEach(function (bouton) {
            var id = bouton.getAttribute('data-tuto-ouvrir');
            if (publicActif && numeros && numeros.has(id)) {
                var decor = decors.style(numeros.get(id));
                bouton.style.background = decor.fond;
                bouton.style.backgroundImage = decor.image;
                bouton.setAttribute('data-tuto-decor-partage', '');
            } else if (bouton.hasAttribute('data-tuto-decor-partage')) {
                bouton.style.removeProperty('background');
                bouton.style.removeProperty('background-image');
                bouton.removeAttribute('data-tuto-decor-partage');
            }
        });
    }
    function installer(affectations) {
        if (!decors) throw new Error('module-decors-indisponible');
        // Valider l'ensemble avant de modifier l'interface ; conserver une copie.
        var validees = decors.attribuer([], affectations);
        numeros = new Map(validees.map(function (item) { return [item.id, item.numero]; }));
        appliquer(derniereListe);
    }
    function reinitialiser() {
        numeros = null;
        appliquer(derniereListe);
    }
    return {installer: installer, appliquer: appliquer, reinitialiser: reinitialiser};
});
