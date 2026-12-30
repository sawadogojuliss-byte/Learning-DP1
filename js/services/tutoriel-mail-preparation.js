/* Préparation pure d'une campagne de tutoriels. Aucun accès réseau, aucun envoi.
   Les entrées doivent provenir d'un service de confiance : en particulier,
   « non_vu » doit être établi par une lecture complète des preuves de vues.
   Une lecture impossible ou incomplète doit être signalée « inconnu ». */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./tutoriel-decors.js'));
    else root.StudyplanTutorielMailPreparation = factory(root.StudyplanTutorielDecors);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (decors) {
    'use strict';
    var LIEN_TUTORIELS = 'https://sawadogojuliss-byte.github.io/Learning-DP1/#tutoriel';
    var FORMULE = 'Besoin d’un coup de main supplémentaire ? Tu peux simplement répondre à ce mail. Nous serons ravis de t’aider.';

    function texte(value) { return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''; }
    function echapper(value) {
        return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function proposerDescription(titre) {
        var nom = texte(titre).replace(/[.!?…]+$/, '');
        if (nom.length < 2 || nom.length > 80) throw new Error('titre-invalide');
        return 'À découvrir : ' + nom + '.';
    }
    function validerVideos(videos) {
        if (!Array.isArray(videos)) throw new Error('catalogue-invalide');
        var ids = new Set();
        return videos.map(function (item) {
            if (!item || typeof item.id !== 'string' || !item.id.trim() || item.id !== item.id.trim() || ids.has(item.id)) throw new Error('identifiant-video-invalide');
            ids.add(item.id);
            var titre = texte(item.titre), description = texte(item.description);
            if (item.publie !== true || item.retire !== false) throw new Error('video-non-publiee');
            if (titre.length < 2 || titre.length > 80 || description.length < 2 || description.length > 180 || item.descriptionValidee !== true) {
                throw new Error('description-non-validee');
            }
            return { id: item.id, titre: titre, description: description };
        });
    }
    /* Une seule liste pour un seul compte. Les états explicites évitent de
       confondre « aucune preuve » avec une erreur de lecture ou un accès refusé. */
    function selectionner(videos, etats) {
        var catalogue = validerVideos(videos);
        if (!etats || typeof etats !== 'object' || Array.isArray(etats)) throw new Error('historique-indisponible');
        return catalogue.filter(function (item) {
            if (!Object.prototype.hasOwnProperty.call(etats, item.id)) throw new Error('historique-incomplet');
            if (etats[item.id] === 'vu') return false;
            if (etats[item.id] === 'non_vu') return true;
            throw new Error('historique-indisponible');
        });
    }
    function composer(videos, etats, prenom, affectations) {
        var liste = selectionner(videos, etats);
        if (!liste.length) return null; // Ne pas envoyer de mail vide.
        var nom = texte(prenom);
        if (nom.length > 48) throw new Error('nom-invalide');
        var salutation = nom ? 'Bonjour ' + nom + ',' : 'Bonjour,';
        var intro = 'Voici les nouvelles vidéos tutorielles disponibles sur Studyplan :';
        var lignes = liste.map(function (item) { return '• ' + item.titre + '\n  ' + item.description; }).join('\n\n');
        var text = salutation + '\n\n' + intro + '\n\n' + lignes + '\n\nVoir les nouvelles vidéos : ' + LIEN_TUTORIELS + '\n\n' + FORMULE + '\n\nÀ bientôt,\nL’équipe Studyplan';
        if (!decors) throw new Error('module-decors-indisponible');
        // L'affectation vient du catalogue complet partagé, jamais de la seule
        // sélection personnalisée ; sinon deux comptes verraient des couleurs différentes.
        var numeros = new Map(decors.attribuer([], affectations).map(function (entree) { return [entree.id, entree.numero]; }));
        var cartes = liste.map(function (item) {
            if (!numeros.has(item.id)) throw new Error('decor-manquant');
            var decor = decors.style(numeros.get(item.id));
            return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0 0;border:1px solid #dce8de;border-radius:20px;background:#ffffff;"><tr><td style="padding:16px;">'
                + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:16px;background:' + decor.fond + ';background-image:' + decor.image + ';"><tr><td style="padding:14px 16px 22px;">'
                + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="color:#e2ffec;font:800 11px Arial,sans-serif;letter-spacing:.05em;">✦ &nbsp; STUDYPLAN</td><td align="right" style="color:#e2ffec;font:800 10px Arial,sans-serif;">GUIDE VIDÉO</td></tr></table>'
                + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:12px 0 0;">'
                + '<div style="width:70px;height:70px;line-height:70px;border:6px solid rgba(255,255,255,.15);border-radius:50%;background:#f0f7f3;color:#087654;font-size:25px;text-align:center;">&#9654;</div>'
                + '<p style="margin:14px 0 0;font:800 12px Arial,sans-serif;letter-spacing:0.1em;color:#e6fff0;">OUVRIR LA VIDÉO</p></td></tr></table></td></tr></table>'
                + '<p style="margin:22px 4px 8px;font:700 12px Arial,sans-serif;letter-spacing:0.14em;color:#00835e;">TUTORIEL VIDÉO</p>'
                + '<p style="margin:0 4px;font:700 23px/1.2 Arial,sans-serif;color:#123e34;">' + echapper(item.titre) + '</p>'
                + '<p style="margin:10px 4px 4px;font:15px/1.5 Arial,sans-serif;color:#4b625b;">' + echapper(item.description) + '</p></td></tr></table>';
        }).join('');
        var html = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0">'
            + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;"><tr><td align="center" style="padding:24px 12px;">'
            + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;">'
            + '<tr><td style="background:#059669;padding:22px 28px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>'
            + '<td style="padding-right:14px;vertical-align:middle;"><img src="https://sawadogojuliss-byte.github.io/Learning-DP1/images/logo.png" width="46" height="46" alt="Logo Studyplan" style="display:block;border:0;border-radius:12px;background:#ecfdf5;"></td>'
            + '<td style="vertical-align:middle;"><p style="margin:0;font:700 12px Arial,sans-serif;letter-spacing:0.16em;color:#d1fae5;">STUDYPLAN</p>'
            + '<p style="margin:6px 0 0;font:700 24px/1.15 Arial,sans-serif;color:#ffffff;">Tes tutoriels</p>'
            + '<p style="margin:4px 0 0;font:13px/1.3 Arial,sans-serif;color:#d1fae5;">Des vidéos à découvrir</p></td></tr></table></td></tr>'
            + '<tr><td style="padding:32px 28px 28px;font:16px/1.6 Arial,sans-serif;color:#1f2937;"><p style="margin:0 0 18px;font-size:18px;font-weight:700;color:#111827;">' + echapper(salutation) + '</p>'
            + '<p style="margin:0;">' + echapper(intro) + '</p>' + cartes
            + '<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:24px;"><tr><td style="border-radius:10px;background:#059669;"><a href="' + LIEN_TUTORIELS + '" style="display:inline-block;padding:13px 20px;color:#ffffff;font:700 14px Arial,sans-serif;text-decoration:none;">Voir les nouvelles vidéos →</a></td></tr></table>'
            + '<p style="margin:22px 0 0;">' + echapper(FORMULE) + '</p><p style="margin:28px 0 0;">À bientôt,</p><p style="margin:4px 0 0;font-weight:700;color:#047857;">L’équipe Studyplan</p></td></tr></table></td></tr></table></body></html>';
        return { sujet: 'Des tutoriels à découvrir — Studyplan', text: text, html: html, videoIds: liste.map(function (v) { return v.id; }) };
    }
    return { proposerDescription: proposerDescription, selectionner: selectionner, composer: composer, lienTutoriels: LIEN_TUTORIELS };
});
