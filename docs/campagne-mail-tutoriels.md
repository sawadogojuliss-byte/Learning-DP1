# Mail « nouvelle vidéo » aux utilisateurs — campagne par lots de 100

## Parcours administrateur

1. **Publication d'une vidéo** (espace admin → Tutoriel) : le mail est
   préparé en arrière-plan. Une campagne `preparee` est créée dans Firestore
   (`campagnes_tutoriels/{id}`) avec les vidéos non encore annoncées et la
   liste figée des destinataires : toutes les adresses du registre
   `emails_utilisateurs` (comptes connectés et contacts laissés dans la
   boîte privée, adresses triées et dédupliquées, comptes administrateurs
   exclus de l'envoi).
2. **Bouton « Déclencher l'envoi de mail aux utilisateurs »** (carte
   « Informer la communauté » dans la section Tutoriel, maquette 04) :
   la liste des destinataires est rafraîchie une dernière fois, figée, puis
   le **premier lot de 100** part immédiatement.
3. **Lots suivants** : 100 par jour (J+1, J+2…) jusqu'au dernier destinataire.
   À l'ouverture de la page Tutoriel par un administrateur, les lots dus sont
   repris automatiquement ; le bouton affiche « Prochain lot demain » quand
   le lot du jour est épuisé. Chaque mail réussi est inscrit dans `envoyes`
   avant le suivant : fermer la page en cours de route ne provoque aucun
   doublon.
4. Quand tout le monde a reçu le mail, la campagne passe à `terminee` et le
   bouton devient « Mail déjà envoyé aux utilisateurs ».

Le mail lui-même suit la maquette 03 : en-tête vert avec le logo, cartes
vidéo « GUIDE VIDÉO » avec bouton lecture, description courte, lien « Voir
les nouvelles vidéos ». Le sujet est « Des tutoriels à découvrir — Studyplan ».

## Règles Firestore

La collection `campagnes_tutoriels` (administrateurs seulement, aucune
suppression) impose : création en `preparee` avec `envoyes` vide ; liste des
destinataires et vidéos immuables après déclenchement ; `envoyes` qui ne peut
que grandir ; passage à `terminee` seulement quand tout le monde a reçu le
mail. Voir le bloc commenté dans `firestore.rules`.

## Registre des adresses (`emails_utilisateurs`)

Collection ajoutée aux règles : un document par compte connecté
(identifiant = UID Firebase, adresse lue dans le jeton vérifié), alimenté à
la connexion ; plus une entrée publique aléatoire (`pub_…`) quand une
adresse est laissée dans une question, un retour ou un profil sans compte
Google correspondant. Lecture : administrateurs seulement ; aucune
suppression. L'envoi des annonces lit aussi ce registre (en plus des
sources habituelles de la boîte privée).

## Expéditeur

Tous les mails partent du compte `ibstudyplan@gmail.com` : c'est la
constante `BOITE_EXPEDITEUR` côté site (champ `replyTo` de chaque envoi) et
`EXPEDITEUR` côté script Apps Script, qui refuse d'envoyer si le compte
propriétaire du déploiement est différent ou si un envoi déclare un autre
`replyTo`. Le déploiement Apps Script doit donc appartenir au compte
`ibstudyplan@gmail.com` (« Exécuter en tant que : Moi ») — redéployer le
script après tout changement de `tools/envoi-mail.gs`.

## Limites connues

- Les destinataires proviennent du registre `emails_utilisateurs` et des
  adresses lues dans la boîte privée (profils, questions, retours, emplois
  du temps) : un compte qui n'a jamais laissé d'adresse dans ces listes ne
  recevra pas le mail.
- L'envoi passe par le script Apps Script existant, un mail à la fois
  (quota Gmail : 100/jour et par compte expéditeur, d'où les lots de 100).
  Le lot du jour peut donc prendre quelques minutes depuis la page admin ;
  garder l'onglet ouvert pendant l'envoi.
- Les annonces partagent le même quota d'envoi quotidien.

Tests : `node tools/tester-campagne-mail-tutoriel.cjs` (250 destinataires
simulés : 100 le jour J, 100 le lendemain, 50 le surlendemain, aucun doublon).
