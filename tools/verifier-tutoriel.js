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

/* Campagne de mail « nouvelle vidéo » : préparation en arrière-plan, bouton
   admin, lots de 100 par jour, reprise automatique, règles serveur. */
attendre('lot de cent dans le client', context.TUTORIEL_MAIL_LOT === 100);
attendre('collection de campagnes dans les règles', regles.includes('match /campagnes_tutoriels/{campagneId}'));
attendre('campagne jamais effacée', /match \/campagnes_tutoriels\/\{campagneId\} \{[\s\S]*?allow delete: if false;/.test(regles));
attendre('destinataires figés après déclenchement', regles.includes("request.resource.data.destinataires == resource.data.destinataires"));
attendre('règles actuelles complètes fusionnées', regles.includes('match /tutoriel_compteurs/{video}') && regles.includes('match /tutoriel_vues_uniques/{video}') && regles.includes('match /tutoriel_annonces_lues/{uid}') && regles.includes('match /salons_focus/{salonId}'));
attendre('registre charge décors et composeur avant tutoriel', registre.indexOf('tutoriel-decors.js') !== -1 && registre.indexOf('tutoriel-decors.js') < registre.indexOf('js/pages/tutoriel.js') && registre.indexOf('tutoriel-mail-preparation.js') !== -1 && registre.indexOf('tutoriel-mail-preparation.js') < registre.indexOf('js/pages/tutoriel.js'));
attendre('bouton de déclenchement dans la page admin', page.includes('id="tutorielMailDeclencher"') && page.includes('Déclencher l’envoi de mail aux utilisateurs'));
attendre('préparation dès la publication', codeTutoriel.includes('tutorielMailPreparer();'));
attendre('reprise des lots dus à l’ouverture', codeTutoriel.includes('tutorielMailDemarrer'));
attendre('aucun plafond de destinataires', !codeTutoriel.includes('slice(0, 40)'));


/* Registre des emails (emails_utilisateurs) et expediteur force. */
var codeBoite = fs.readFileSync(path.join(root, 'js/pages/boite.js'), 'utf8');
var codeCompte = fs.readFileSync(path.join(root, 'js/compte.js'), 'utf8');
var codeAnnonce = fs.readFileSync(path.join(root, 'js/pages/annonce.js'), 'utf8');
var scriptMail = fs.readFileSync(path.join(root, 'tools/envoi-mail.gs'), 'utf8');
attendre('collection emails_utilisateurs dans les regles', regles.includes('match /emails_utilisateurs/{cle}'));
attendre('registre lisible seulement par les admins', /match \/emails_utilisateurs\/\{cle\} \{\s*allow read: if estAdmin\(\);/.test(regles));
attendre('entrees publiques du registre borness', regles.includes("cle.matches('^pub_[A-Za-z0-9_-]{8,64}$')"));
attendre('enregistrement a la connexion', codeCompte.includes('boiteEnregistrerEmailUtilisateur(user.email'));
attendre('enregistrement depuis les envois boite', codeBoite.includes('boiteEnregistrerEmailDepuisRecord(record)'));
attendre('chargement du registre cote admin', codeBoite.includes('function boiteChargerRegistreEmails'));
attendre('annonces branchees au registre', codeAnnonce.includes('boiteChargerRegistreEmails(true)'));
attendre('campagnes branchees au registre', codeTutoriel.includes('boiteEmailsRegistreCache'));
attendre('expediteur force ibstudyplan dans le script mail', scriptMail.includes("var EXPEDITEUR = 'ibstudyplan@gmail.com';") && scriptMail.includes('replyTo: EXPEDITEUR'));
attendre('script mail refuse un mauvais compte expediteur', scriptMail.includes("'compte-expediteur'") && scriptMail.includes('Session.getEffectiveUser()'));
attendre('tous les envois client declarent BOITE_EXPEDITEUR', codeBoite.includes("replyTo: BOITE_EXPEDITEUR") && codeAnnonce.includes('BOITE_EXPEDITEUR') && codeTutoriel.includes('BOITE_EXPEDITEUR'));

console.log('échecs', echecs);
if (echecs) process.exit(1);
