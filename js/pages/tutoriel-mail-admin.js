/* Interface de préparation locale. Aucun envoi, aucun accès réseau.
   Une validation ici reste un brouillon jusqu'à vérification serveur. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('../services/tutoriel-descriptions.js'));
    else root.StudyplanTutorielMailAdmin = factory(root.StudyplanTutorielDescriptions);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (descriptions) {
    'use strict';
    var sequenceChamps = 0;
    function monter(conteneur, videos) {
        if (!conteneur || !conteneur.ownerDocument || !descriptions) throw new Error('interface-indisponible');
        var doc = conteneur.ownerDocument, modele = descriptions.creer(videos);
        function noeud(tag, classe, texte) {
            var el = doc.createElement(tag); if (classe) el.className = classe;
            if (texte !== undefined) el.textContent = texte;
            return el;
        }
        var zone = noeud('section','tma');
        var titre = noeud('h2','tma-titre','Préparer les mails des tutoriels');
        var intro = noeud('p','tma-intro','Vérifie chaque description. La validation ci-dessous est locale : aucun mail n’est envoyé.');
        var liste = noeud('div','tma-liste');
        var statut = noeud('p','tma-statut'); statut.setAttribute('role','status');
        var boutonEnvoi = noeud('button','tma-declencher','Déclencher l’envoi');
        boutonEnvoi.type = 'button'; boutonEnvoi.disabled = true;
        var explication = noeud('p','tma-note','Envoi indisponible : la liste des destinataires et le service sécurisé ne sont pas raccordés.');
        zone.append(titre,intro,liste,statut,boutonEnvoi,explication);
        conteneur.replaceChildren(zone);
        function actualiserStatut() {
            var fiches = modele.liste(), valides = fiches.filter(function (f) { return f.descriptionValidee; }).length;
            statut.textContent = valides + ' description' + (valides > 1 ? 's' : '') + ' validée' + (valides > 1 ? 's' : '') + ' sur ' + fiches.length + '.';
        }
        modele.liste().forEach(function (fiche) {
            var carte = noeud('section','tma-carte');
            carte.setAttribute('data-video-id',fiche.id);
            var nom = noeud('h3','tma-nom',fiche.titre);
            var label = noeud('label','tma-label','Description courte');
            var champ = noeud('textarea','tma-description');
            var champId = 'tma-description-' + (++sequenceChamps); champ.id = champId; label.htmlFor = champId;
            champ.rows = 3; champ.maxLength = 180; champ.value = fiche.description;
            var aide = noeud('p','tma-aide','Proposition fondée sur le titre : vérifie qu’elle décrit bien la vidéo.');
            var ligne = noeud('div','tma-actions');
            var valider = noeud('button','tma-valider','Valider la description'); valider.type = 'button';
            var etat = noeud('span','tma-etat'); etat.setAttribute('aria-live','polite');
            function peindre() {
                var courante = modele.liste().find(function (f) { return f.id === fiche.id; });
                etat.textContent = courante.descriptionValidee ? 'Validée localement' : 'À valider';
                valider.disabled = courante.descriptionValidee || courante.description.replace(/\s+/g,' ').trim().length < 2;
                carte.setAttribute('data-validee', courante.descriptionValidee ? 'true' : 'false');
                actualiserStatut();
            }
            champ.addEventListener('input', function () { modele.modifier(fiche.id,champ.value); peindre(); });
            valider.addEventListener('click', function () { modele.valider(fiche.id); champ.value = modele.liste().find(function (f) { return f.id === fiche.id; }).description; peindre(); });
            ligne.append(valider,etat); carte.append(nom,label,champ,aide,ligne); liste.appendChild(carte); peindre();
        });
        if (!modele.liste().length) liste.appendChild(noeud('p','tma-vide','Aucune vidéo publiée à préparer.'));
        actualiserStatut();
        return {lireBrouillon:modele.liste, detruire:function () { if (zone.parentNode === conteneur) zone.remove(); }};
    }
    return {monter:monter};
});
