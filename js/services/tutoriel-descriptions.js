/* Brouillon local uniquement : le service de confiance devra vérifier et
   conserver chaque validation avant qu'elle ne soit utilisée pour un envoi. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./tutoriel-mail-preparation.js'));
    else root.StudyplanTutorielDescriptions = factory(root.StudyplanTutorielMailPreparation);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (mail) {
    'use strict';
    function nettoyer(value) { return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''; }
    function creer(videos) {
        if (!mail || !Array.isArray(videos)) throw new Error('catalogue-invalide');
        var ids = new Set();
        var fiches = videos.map(function (video) {
            if (!video || typeof video.id !== 'string' || !video.id.trim() || video.id !== video.id.trim() || ids.has(video.id)) throw new Error('identifiant-video-invalide');
            ids.add(video.id);
            if (video.publie !== true || video.retire !== false) throw new Error('video-non-publiee');
            var titre = nettoyer(video.titre);
            var proposition = mail.proposerDescription(titre);
            var description = typeof video.description === 'string' ? video.description : proposition;
            if (description.length > 180) throw new Error('description-invalide');
            var validee = video.descriptionValidee === true;
            if (validee && nettoyer(description).length < 2) throw new Error('description-invalide');
            return {id:video.id, titre:titre, description:description, descriptionValidee:validee, publie:true, retire:false};
        });
        function trouver(id) {
            var item = fiches.find(function (fiche) { return fiche.id === id; });
            if (!item) throw new Error('video-inconnue');
            return item;
        }
        function liste() { return fiches.map(function (item) { return Object.assign({}, item); }); }
        function modifier(id, valeur) {
            if (typeof valeur !== 'string' || valeur.length > 180) throw new Error('description-invalide');
            var item = trouver(id);
            if (item.description !== valeur) { item.description = valeur; item.descriptionValidee = false; }
            return liste();
        }
        function valider(id) {
            var item = trouver(id), description = nettoyer(item.description);
            if (description.length < 2 || description.length > 180) throw new Error('description-invalide');
            item.description = description;
            item.descriptionValidee = true;
            return liste();
        }
        return {liste:liste, modifier:modifier, valider:valider};
    }
    return {creer:creer};
});
