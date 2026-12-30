# Bascule des tutoriels — état de travail

**Non activée. Ne publier ni règles d'essai, ni assemblage incomplet.**
Ce document décrit les dépendances restantes ; ce n'est pas une procédure de
migration réelle et il ne prouve pas l'accès aux données de production.

## Ce qui est vérifié en essai

- La variante de quorum à client Firestore teste trois comptes distincts,
  l'époque des rôles, l'annulation, la concurrence et un résultat incertain.
- Le bouton de la page peut être relié explicitement à cette variante dans un
  banc de test ; sans configuration il reste indisponible dans la branche.
- Un suivi de retraits publics peut propager un retrait à la page dans un essai
  navigateur ; il signale la disparition ou modification d'un retrait **dans
  la même session**. Il n'est pas chargé sur le site. Une lecture paginée seule
  n'est pas un instantané atomique pendant des écritures concurrentes.
- Un plan local d'index et son vérificateur comparent les générations et les
  retraits sur des données fictives. Ils n'écrivent pas en production.
- Une base de règles fictive complète et des tests de non-régression couvrent
  plusieurs accès de synchronisation, sans démontrer tous les usages réels.

## Incompatibilité à résoudre avant bascule

Deux propositions distinctes coexistent et ne doivent pas être présentées
comme une solution unique :

1. Le quorum par SDK navigateur utilise les collections et les règles de
   `experiences/revocation-DEMO-NE-PAS-PUBLIER.rules`. Son événement de retrait
   public est distinct de `/publie`. La création et l'édition réelles ne
   maintiennent pas encore cet index. Le site ne suit pas encore ces événements.
2. L'autre proposition ferme les écritures clients tutoriel dans `/publie` et
   attend un service privilégié. Le service Node et son assemblage d'émulateur
   ne sont pas hébergés ni autorisés pour la production. Les essais Apps Script
   ne remplacent pas encore ce service et ne prouvent pas la validation réelle
   des identités et de leur révocation.

Ces variantes utilisent des schémas et chemins différents. Appliquer les
règles de l'une avec les clients de l'autre bloquerait des fonctions ou ne
protègerait pas le chemin attendu. Il faut choisir et tester une architecture
cohérente de bout en bout, y compris publication, édition, ordre et décors.

## Conditions minimales avant mise en ligne

- Récupérer et inventorier de manière autorisée les événements et les autres
  données réelles pertinentes, vérifier les caches historiques, les identifiants
  et les métadonnées ; préparer une sauvegarde vérifiable et un retour arrière.
- Geler ou coordonner les anciennes écritures avec la création de l'index,
  les règles définitives et le site, afin de ne perdre aucune modification.
- Relier publication, édition, retrait, ordre, décors et lecteurs à la même
  architecture ; vérifier le retrait en direct et après réouverture, y compris
  hors ligne et avec des onglets anciens. Protéger le rôle privilégié et IAM.
- Préserver et tester les vues individuelles et les annonces déjà lues ; ne pas
  toucher aux règles de synchronisation fonctionnelles.
- Pour les mails, raccorder un seul circuit sous `ibstudyplan@gmail.com`, le
  registre admissible, le quota partagé et le traitement des résultats
  incertains. Les simulations ne démontrent pas l'envoi réel ni l'absence de
  doublons après une réponse perdue.
- Tester les règles complètes réellement destinées au projet, leur absence de
  chevauchement permissif et l'intégration avec l'authentification réelle ;
  obtenir une validation de bout en bout avant de remettre un fichier publiable.

Les tests à eux seuls ne donnent pas accès à Firestore de production. Toute
opération sur les données réelles nécessite un accès autorisé et une procédure
sûre ; aucun mot de passe ou jeton ne doit être communiqué dans la conversation.
