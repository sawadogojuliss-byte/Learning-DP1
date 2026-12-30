'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const context = {
    console: console,
    localStorage: { getItem: function () { return '[]'; }, setItem: function () {} },
    URL: { revokeObjectURL: function () {}, createObjectURL: function () { return ''; } }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'js/pages/tutoriel.js'), 'utf8'), context, { filename: 'tutoriel.js' });

var echecs = 0;
function attendre(nom, cond) {
    if (!cond) {
        echecs += 1;
        console.log('ECHEC', nom);
    }
}

attendre('titre vide', !context.tutorielTitreValide('  '));
attendre('titre court', !context.tutorielTitreValide('A'));
attendre('titre ok', context.tutorielTitreValide('Première vidéo'));
attendre('insertion bloquée', !context.tutorielPeutInserer(''));
attendre('insertion ouverte', context.tutorielPeutInserer('Comment utiliser le planning'));
attendre('publier sans vidéo', !context.tutorielPeutPublier('Comment utiliser le planning', '', null));
attendre('lien refusé', !context.tutorielLienValide('javascript:alert(1)'));
attendre('http refusé', !context.tutorielLienValide('http://example.com/video.mp4'));
attendre('youtube accepté', context.tutorielLienValide('https://youtu.be/abc123XYZ'));
attendre('publier avec lien', context.tutorielPeutPublier('Comment utiliser le planning', 'https://www.youtube.com/watch?v=abc123XYZ', null));
attendre('fichier trop vague', !context.tutorielPeutPublier('Comment utiliser le planning', 'https://example.com/page', null));
attendre('admin sans vidéo', context.tutorielSectionVisible(true, []));
attendre('élève sans vidéo', !context.tutorielSectionVisible(false, []));
var publiee = [{ type: 'tutoriel', id: 't1', titre: 'Bienvenue', url: 'https://youtu.be/abc123XYZ', publie: 1, at: '2026-10-12T10:00:00Z' }];
attendre('élève après publication', context.tutorielSectionVisible(false, publiee));
var fusion = context.tutorielFusionner(publiee.concat([{ type: 'tutoriel', id: 't1', retire: 1, at: '2026-10-12T11:00:00Z' }]));
attendre('retrait garde le dernier', fusion.length === 1 && fusion[0].retire);
attendre('retrait cache la section', !context.tutorielSectionVisible(false, fusion));
attendre('ordre du menu', fs.readFileSync(path.join(root, 'pages/planning.html'), 'utf8').indexOf('menuTutoriel') < fs.readFileSync(path.join(root, 'pages/planning.html'), 'utf8').indexOf('menuAide'));
var page = fs.readFileSync(path.join(root, 'pages/tutoriel.html'), 'utf8');
attendre('titre avant insertion', page.indexOf('tutorielTitre') < page.indexOf('tutorielChoisir'));
attendre('publier présent', page.indexOf('tutorielPublier') > page.indexOf('tutorielChoisir'));
attendre('compose caché', page.indexOf('id="tutorielCompose"') !== -1 && page.indexOf('style="display:none;') !== -1);
attendre('accès admin', fs.readFileSync(path.join(root,'pages/boite.html'),'utf8').includes("navigateTo('tutoriel')"));
attendre('lecture élèves', fs.readFileSync(path.join(root,'js/pages/tutoriel.js'),'utf8').includes('!tutorielEstAdmin() && tutorielSectionVisible()'));

/* Suppression : confirmation puis trois administrateurs distincts, imposés
   côté client (transaction) ET côté serveur (règles). */
var codeTutoriel = fs.readFileSync(path.join(root, 'js/pages/tutoriel.js'), 'utf8');
var regles = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
var registre = fs.readFileSync(path.join(root, 'js/registre.js'), 'utf8');
attendre('registre charge la confirmation avant tutoriel', registre.indexOf('tutoriel-suppression-admin.js') !== -1 && registre.indexOf('tutoriel-suppression-admin.js') < registre.indexOf('js/pages/tutoriel.js'));
attendre('quorum de trois dans le client', context.TUTORIEL_SUPPRESSION_QUORUM === 3);
attendre('confirmation explicite exigée', codeTutoriel.includes("demande.confirmation !== true"));
attendre('vote dans une transaction', codeTutoriel.includes('db.runTransaction'));
attendre('retrait seulement au troisième vote', codeTutoriel.includes("n === TUTORIEL_SUPPRESSION_QUORUM ? 'supprimee'") && codeTutoriel.includes("retire: 1"));
attendre('collection de demandes dans les règles', regles.includes('match /demandes_suppression_tutoriels/{videoId}'));
attendre('un vote par compte admin dans les règles', regles.includes('votes.diff(resource.data.votes)'));
attendre('compteur borné à trois dans les règles', regles.includes('request.resource.data.compteur >= 2 && request.resource.data.compteur <= 3'));
attendre('demande jamais effacée', /match \/demandes_suppression_tutoriels\/\{videoId\} \{[\s\S]*?allow delete: if false;/.test(regles));
attendre('retrait public seulement après quorum', regles.includes("getAfter(/databases/$(database)/documents/demandes_suppression_tutoriels/$(request.resource.data.id)).data.statut == 'supprimee'"));
attendre('publication directe d’un retrait interdite', regles.includes("request.resource.data.retire != 1"));
attendre('vidéo supprimée non republiable', regles.includes("data.statut == 'supprimee'"));
attendre('bouton supprimer avec compteur', codeTutoriel.includes('Confirmer la suppression') && codeTutoriel.includes('Déjà confirmé par toi'));

console.log('échecs', echecs);
if (echecs) process.exit(1);
