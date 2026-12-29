/* Décors partagés entre catalogue et mails. Aucune lecture réseau.
   Les affectations doivent être conservées par une source commune : ne jamais
   les recalculer à partir d'une liste filtrée ou personnalisée. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.StudyplanTutorielDecors = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    // Palette publique verte de la page Tutoriel ; les quatre premiers
    // mélanges reprennent les couleurs de l'aperçu existant.
    var palettes = [
        ['#073f35','#096c53','#0e5a52','#78e4b943',78],
        ['#10473c','#1a7861','#315e5a','#8dd8bc42',80],
        ['#204e41','#347b60','#246451','#a9debd45',80],
        ['#10483c','#096e58','#2a635b','#75dfb642',80],
        ['#0c493b','#25765a','#285e4d','#98e2bc42',76],
        ['#164a40','#24735e','#165b55','#8fddc142',82],
        ['#15463a','#2d7056','#20594c','#a4dfb842',75],
        ['#0d443d','#16705d','#305d53','#7edbb842',84]
    ];
    function verifierNumero(n) {
        if (!Number.isSafeInteger(n) || n < 0 || n > 14399) throw new Error('numero-decor-invalide');
    }
    function verifierId(id) {
        if (typeof id !== 'string' || !id || id !== id.trim() || id.length > 300) throw new Error('identifiant-video-invalide');
    }
    // Tableau de paires, plutôt qu'objet indexé par des entrées non fiables.
    // Les anciennes affectations restent réservées même après retrait d'une vidéo.
    function attribuer(ids, precedentes) {
        if (!Array.isArray(ids) || !Array.isArray(precedentes)) throw new Error('affectations-invalides');
        var parId = new Map(), occupes = new Set();
        precedentes.forEach(function (entree) {
            if (!entree || typeof entree !== 'object') throw new Error('affectations-invalides');
            verifierId(entree.id); verifierNumero(entree.numero);
            if (parId.has(entree.id) || occupes.has(entree.numero)) throw new Error('affectations-dupliquees');
            parId.set(entree.id, entree.numero); occupes.add(entree.numero);
        });
        var vus = new Set();
        ids.forEach(function (id) { verifierId(id); if (vus.has(id)) throw new Error('identifiant-video-duplique'); vus.add(id); });
        var prochain = 0;
        ids.slice().sort().forEach(function (id) {
            if (parId.has(id)) return;
            while (occupes.has(prochain)) prochain++;
            verifierNumero(prochain);
            parId.set(id, prochain); occupes.add(prochain);
        });
        return Array.from(parId, function (paire) { return {id: paire[0], numero: paire[1]}; })
            .sort(function (a,b) { return a.numero - b.numero; });
    }
    function style(numero) {
        verifierNumero(numero);
        var p = palettes[numero % palettes.length], tour = Math.floor(numero / palettes.length);
        // La variation de direction et de point lumineux évite une répétition
        // exacte après épuisement de la palette, sans garantir une perception unique.
        var angle = tour === 0 ? 135 : (135 + (tour * 37) % 360) % 360;
        var x = tour === 0 ? p[4] : 62 + (tour * 7) % 30;
        var y = tour === 0 ? 5 : 6 + (tour * 11) % 24;
        var stop = tour === 0 ? 60 : 46 + (tour * 13) % 25;
        return {
            fond: p[0],
            image: 'radial-gradient(ellipse at ' + x + '% ' + y + '%,' + p[3] + ',transparent 42%),linear-gradient(' + angle + 'deg,' + p[0] + ' 0%,' + p[1] + ' ' + stop + '%,' + p[2] + ' 100%)'
        };
    }
    function pourId(id, affectations) {
        verifierId(id);
        var verifiees = attribuer([], affectations);
        var entree = verifiees.find(function (item) { return item.id === id; });
        if (!entree) throw new Error('decor-manquant');
        return style(entree.numero);
    }
    return {attribuer: attribuer, style: style, pourId: pourId};
});
