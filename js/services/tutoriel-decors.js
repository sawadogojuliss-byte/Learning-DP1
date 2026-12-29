/* Décors partagés entre catalogue et mails. Aucune lecture réseau.
   Les affectations doivent être conservées par une source commune : ne jamais
   les recalculer à partir d'une liste filtrée ou personnalisée. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.StudyplanTutorielDecors = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    // Fonds foncés pour garder les libellés blancs lisibles, dont rose et violet.
    var palettes = [
        ['#093f3c','#08785d','#1c4d67','#76e4b9'],
        ['#1c3857','#416c88','#173d52','#9dbce3'],
        ['#49334b','#86516d','#4f526e','#e2beae'],
        ['#414a36','#8a6b40','#33564e','#f2d89c'],
        ['#49243b','#923e68','#594058','#ffafd0'],
        ['#30264e','#644b8c','#42335e','#ccb5ff'],
        ['#1e4046','#276b75','#34476a','#a2e6de'],
        ['#4c3434','#885444','#504158','#ffd0a5']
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
        var angle = (135 + (tour * 37) % 360) % 360;
        var x = 62 + (tour * 7) % 30, y = 6 + (tour * 11) % 24;
        var stop = 46 + (tour * 13) % 25;
        return {
            fond: p[0],
            image: 'radial-gradient(ellipse at ' + x + '% ' + y + '%,' + p[3] + '80,transparent 40%),linear-gradient(' + angle + 'deg,' + p[0] + ',' + p[1] + ' ' + stop + '%,' + p[2] + ')'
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
