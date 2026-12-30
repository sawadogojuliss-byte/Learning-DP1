# Suppression d'un tutoriel avec trois confirmations — en production

## Comportement

1. Dans l'espace admin (section Tutoriel), chaque vidéo publiée affiche un bouton **« Supprimer »**. Cliquer dessus n'efface rien : un panneau « Demandes de suppression » s'ouvre dans la carte, puis une **boîte de dialogue de confirmation** (« Confirmer la suppression » / « Annuler »). Annuler ne contacte pas Firestore.
2. Confirmer enregistre le vote du compte administrateur connecté dans la collection privée `demandes_suppression_tutoriels/{id de la vidéo}`, puis envoie un mail aux autres comptes administrateurs pour leur demander de confirmer à leur tour. La vidéo reste visible, avec le compteur « X sur 3 » sur sa carte.
3. Chaque autre compte administrateur peut appuyer à son tour sur « Supprimer » puis confirmer. Son vote s'ajoute ; un même compte ne compte **qu'une fois**, même après plusieurs clics.
4. Au **troisième vote distinct**, la même transaction Firestore écrit aussi l'événement de retrait dans `publie` (`retire: 1, publie: 0, titre: '', url: ''`) : la vidéo disparaît pour tout le monde. Si l'une des deux écritures échoue, aucune n'est validée.

## Protection côté serveur (firestore.rules)

Le navigateur n'est pas la serrure. Les règles imposent :

- seuls les administrateurs (`estAdmin()`) peuvent lire ou écrire les demandes ;
- une demande naît avec exactement un vote, celui de son créateur ;
- chaque mise à jour ajoute **uniquement** le vote de l'administrateur connecté (`votes.diff(...)` limité à son UID), sans modifier les votes précédents, et le compteur n'avance que d'un pas (2, puis 3) ;
- `statut` ne devient `supprimee` qu'à trois votes ; une demande ne peut jamais être effacée ;
- un événement de retrait de tutoriel dans `publie` n'est accepté que si la demande, **dans la même transaction**, est `supprimee` avec trois votes incluant l'auteur de l'événement, et si sa date est postérieure à la publication ;
- une vidéo dont la demande est `supprimee` ne peut plus être republiée sous le même identifiant.

Le vote d'un administrateur qui arrive après coup (les trois votes sont déjà réunis) est idempotent : aucun écrit, l'interface affiche l'état final.

## Déploiement — étape obligatoire

Ce code ne protège rien tant que les règles du dépôt ne sont pas déployées
dans le projet Firebase **study-plan-ib** : publier le fichier
`firestore.rules` à jour (console Firebase → Firestore → Règles, ou
`firebase deploy --only firestore:rules`). Le site (GitHub Pages) sert le
nouveau code dès la publication du code ; les votes seront refusés tant que
les règles déployées ignorent encore la collection
`demandes_suppression_tutoriels`.

Vérification conseillée après déploiement des règles, avec deux comptes
administrateurs : voter sur une vidéo fictive (compteur 1/3, mail reçu),
confirmer depuis un second compte (2/3), puis un troisième (la vidéo
disparaît). Tenter le même vote deux fois doit rester à 1/3.

## Fichiers

- `js/pages/tutoriel.js` : bouton par vidéo, compteur, client transactionnel
  (`tutorielSuppressionConfirmer`), notification mail aux autres administrateurs.
- `js/pages/tutoriel-suppression-admin.js` + `css/pages/tutoriel-suppression-admin.css` :
  interface de confirmation (boîte de dialogue), chargée par `js/registre.js`.
- `firestore.rules` : collection `demandes_suppression_tutoriels` et condition
  de quorum sur les retraits dans `publie`.
- `services/suppression-tutoriel.cjs` : prototype historique de service de
  confiance, non utilisé par le site déployé (le rôle est tenu par la
  transaction Firestore + les règles ci-dessus).

Tests : `node tools/tester-suppression-video-trois-admins.cjs` (client de
production, Firestore simulé : confirmation obligatoire, mail aux autres
admins, trois votes distincts, rollback, retrait unique) et
`node tools/verifier-tutoriel.js` (garde-fous CI). L'émulateur Firestore
reste recommandé pour valider les règles déployées avant publication.
