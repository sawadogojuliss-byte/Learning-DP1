# Suppression d'un tutoriel avec trois confirmations — préparation locale

## Comportement préparé

1. Un administrateur choisit « Supprimer », puis confirme explicitement dans une boîte de dialogue. Annuler ne contacte pas le service. Cette première confirmation crée la demande et compte comme **premier vote**.
2. La demande affiche son compteur dans la liste administrative. Chaque autre compte administrateur peut confirmer à son tour ; un même UID ne compte qu'une fois, même après plusieurs clics ou des requêtes simultanées.
3. À la troisième confirmation distincte, le service enregistre le vote et retire la vidéo dans la même transaction. Si l'une des deux opérations échoue, aucune n'est validée. Le retrait et les votes suivants sont idempotents.

`services/suppression-tutoriel.cjs` contient la logique destinée à un **service de confiance**, avec deux dépendances à fournir :

- `autoriser(contexte)` vérifie l'identité authentifiée côté serveur et renvoie l'UID d'un compte administrateur autorisé. Le navigateur ne doit jamais fournir lui-même l'UID à compter, ni décider qu'il est administrateur.
- `stockage.transaction(callback)` doit être sérialisable et atomique, y compris le retrait effectif. Le callback lit `lireDemande(videoId)` puis `lireVideo(videoId)` avant d'écrire avec `ecrireDemande(demande)` et `retirerVideo(video)`. `lireVideo` doit normaliser le catalogue courant en `{id,publie:true,retire:false}` ; l'adaptateur devra convertir vers le modèle réel d'événements du site. Un retrait d'événement doit avoir un identifiant stable et ne pas être émis en dehors de la transaction. Les adaptateurs et l'endpoint restent à écrire et tester.

`js/pages/tutoriel-suppression-admin.js` et `css/pages/tutoriel-suppression-admin.css` contiennent une interface réutilisable, testée avec un service simulé. Elle accepte une liste de vidéos et d'états autorisés, affiche le compteur et une confirmation explicite, et n'envoie pas d'UID ni de rôle. Elle n'est pas branchée au site ; le service futur doit lui fournir les demandes existantes au chargement et leurs mises à jour. Après une erreur ambiguë, l'interface demande de vérifier l'état avant de réessayer. Les détails d'identité des votants ne doivent pas être exposés publiquement ; un état autorisé par administrateur peut se limiter au total et à son propre vote.

## Obligatoire avant toute activation

- Les règles communiquées par l'utilisateur comme étant en production autorisent actuellement un administrateur à créer directement un événement de type `tutoriel` dans `/publie`. Le client actuel peut donc toujours contourner le quorum avec un événement de retrait : **le prototype ne protège pas la production**. Il faudra bloquer côté serveur/règles toutes les voies de retrait direct et ne permettre le retrait qu'après quorum imposé côté serveur, sans casser les publications et modifications légitimes.
- Vérifier la version effectivement déployée, les règles complètes et les autorisations de service ; tester les accès non autorisés, toutes les variantes d'événements de retrait, les doublons et les accès directs avec l'émulateur et un projet de test avant toute publication.
- Intégrer l'interface à la version actuelle sans changer les lecteurs, filtres, titres et autres fonctionnalités ; vérifier ordinateur et mobile.
- Aucun changement Firebase, aucune suppression réelle, aucune publication et aucune migration n'ont été effectués par ce prototype. La partie Firebase est prévue en dernier, conformément à la demande.

Tests locaux : `node tools/tester-suppression-tutoriel.cjs` et `node tools/tester-interface-suppression-tutoriel.cjs` (ce dernier nécessite Playwright et Chromium). Ils utilisent exclusivement un stockage et des réponses fictifs ; ils ne démontrent pas la sécurité des règles réelles ni l'atomicité d'un futur adaptateur.
