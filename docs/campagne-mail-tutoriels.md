# Mail « nouvelle vidéo » aux utilisateurs — campagne par lots de 100

## Parcours administrateur

1. **Publication d'une vidéo** (espace admin → Tutoriel) : le mail est
   préparé en arrière-plan. Une campagne `preparee` est créée dans Firestore
   (`campagnes_tutoriels/{id}`) avec les vidéos non encore annoncées et la
   liste figée des destinataires : tous les comptes connectés connus de la
   boîte privée (adresses triées, comptes administrateurs exclus).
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

## Limites connues

- Les destinataires proviennent des adresses lues dans la boîte privée
  (profils, questions, retours, emplois du temps) : un compte qui n'a jamais
  laissé d'adresse dans ces listes ne recevra pas le mail.
- L'envoi passe par le script Apps Script existant, un mail à la fois
  (quota Gmail : 100/jour et par compte expéditeur, d'où les lots de 100).
  Le lot du jour peut donc prendre quelques minutes depuis la page admin ;
  garder l'onglet ouvert pendant l'envoi.
- Les annonces partagent le même quota d'envoi quotidien.

Tests : `node tools/tester-campagne-mail-tutoriel.cjs` (250 destinataires
simulés : 100 le jour J, 100 le lendemain, 50 le surlendemain, aucun doublon).
