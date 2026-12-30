# Préparation des mails de tutoriels — prototype non connecté

Le module `js/services/tutoriel-mail-preparation.js` prépare un mail pour **un seul compte**. Il n'envoie rien, ne lit aucune base et ne déduit jamais qu'une vidéo est nouvelle à partir d'une erreur de lecture.

- La suggestion est fondée uniquement sur le titre, sans supposer le contenu : `À découvrir : …`. Une description doit ensuite être explicitement validée par l'administration avant d'entrer dans le catalogue utilisable.
- Le catalogue fourni doit déjà contenir uniquement les vidéos actuellement publiées. Les identifiants doivent être uniques et les descriptions validées.
- Pour chaque vidéo et pour chaque compte, la source de confiance doit fournir `vu`, `non_vu` ou `inconnu`. `vu` signifie lecteur ouvert avec le compte, pas vidéo regardée en entier. Un état absent, inconnu ou refusé bloque la préparation de ce destinataire ; il ne devient jamais `non_vu` par défaut.
- Aucune vidéo à proposer : aucun mail. Les vidéos d'un autre compte ne sont jamais insérées dans le mail du compte courant. Le modèle intègre un bouton vers `/#tutoriel`, les formules et le logo.
- Les tests `node tools/tester-preparation-mails-tutoriels.cjs` n'utilisent que des données fictives et ne lancent aucun envoi.

## Avant toute activation

Cette préparation n'est **pas** le bouton d'envoi. Il reste à concevoir et vérifier avec les règles Firestore réellement déployées :

1. Un registre fiable des comptes et des adresses autorisées, ainsi que les préférences d'e-mail ; les invités ne sont pas des comptes destinataires. Le circuit actuel des annonces n'est pas exhaustif et s'arrête à 40 adresses.
2. Un service de confiance, hors navigateur, qui lit les preuves de vues sans les rendre publiques, traite tous les comptes et toutes les vidéos sans plafond caché, et distingue une preuve absente d'une lecture impossible. Les règles communiquées et confirmées par l’utilisateur comme étant en production interdisent la lecture des preuves aux clients, y compris les admins : ne pas les affaiblir simplement pour cet envoi.
3. Une interface de proposition, édition et validation des descriptions à la publication, puis un déclenchement admin avec aperçu, confirmation, journal de campagne par destinataire, gestion des erreurs et prévention des doublons côté serveur. L'envoi doit revérifier les vues au moment opportun et ne pas promettre qu'un fournisseur a livré un mail simplement parce qu'il a accepté une requête.
4. Un lien de destination vérifié dans la version réellement déployée. La prise en charge de `#tutoriel` existe dans le code examiné de la branche de production, mais pas dans la version publique reconstruite pour la galerie. La présence d'un bouton dans la maquette ne prouve pas que la redirection fonctionne actuellement.
5. Des tests d'intégration avec données fictives, règles de sécurité réellement en vigueur et un fournisseur d'e-mail simulé. Aucun changement de règles, déploiement ou envoi réel ne doit être fait avant revue.

Les comptes sans historique initial vérifiable (par exemple, premières vues avant l'activation du suivi) ne peuvent pas être qualifiés rétrospectivement de « jamais vus » avec certitude.

## Décors partagés — travail local, pas encore raccordé au site

`js/services/tutoriel-decors.js` contient les palettes vertes publiques inspirées de la capture, leur mélange et un allocateur pur. Les aperçus administrateurs conservent leurs couleurs existantes. L'allocateur conserve toutes les affectations fournies, même pour les vidéos retirées, et attribue un numéro global distinct aux nouvelles vidéos. L'ordre d'affichage, le filtre et la liste de vidéos vue par un destinataire ne doivent jamais servir de source de couleur. Il accepte au maximum 14 400 numéros ; les mélanges sont distincts dans le code, mais leur différence visuelle ne peut pas être garantie à cette échelle.

Le prototype de mail exige désormais ces affectations en quatrième argument de `composer` pour les vidéos sélectionnées ; une affectation manquante bloque la préparation. Le même `style(numero)` devra servir au rendu du catalogue. Ces données ne sont **pas encore partagées ni persistées** : avant de raccorder l'application et l'envoi, prévoir une source canonique fiable, persistante et une attribution atomique évitant les doublons lors de publications simultanées. Ne pas déduire les numéros du seul catalogue personnalisé ou d'un cache navigateur. Une copie locale initialisée à partir d'une liste triée ne suffit pas à garantir la stabilité lorsque le catalogue évolue.

Les dégradés CSS ont une couleur de secours unie pour les logiciels de messagerie qui ne les prennent pas en charge ; l'identité visuelle exacte entre navigateur et messagerie ne peut être promise sans tester les clients ciblés ou fournir une image compatible. Les visuels de la galerie restent fictifs. `node tools/tester-decors-tutoriels.cjs` et `node tools/tester-preparation-mails-tutoriels.cjs` exécutent les tests locaux sans Firebase ni envoi.

## Raccordement au rendu du site préparé hors Firebase

Le patch `tools/publication/decors-tutoriels-site.patch` est préparé contre la révision `a8cc21524cd3a776b2cb483f494220c85a528998` (déploiement de cette révision non confirmé). Il charge les deux modules de décors et applique la même affectation aux cartes du site. Il conserve les anciens aperçus tant qu'aucun registre n'est fourni et ne remplace pas un lecteur déjà ouvert. L'application en production doit être revue sur sa version effectivement publiée : ce patch n'est ni appliqué au site en ligne ni une preuve que les couleurs y sont déjà partagées.

`js/services/tutoriel-decors-registre.js` définit la gestion du registre sans fournisseur : lecture explicite et écriture conditionnelle atomique via un adaptateur à fournir ultérieurement. Les erreurs de lecture bloquent l'attribution, les anciens numéros restent réservés et les modifications concurrentes sont réessayées. L'adaptateur futur doit réellement garantir l'atomicité côté serveur et autoriser les écritures uniquement à un service de confiance. Une fois les affectations lues, appeler `StudyplanTutorielDecorsInterface.installer(affectations)` côté site et passer cette même version à la préparation des mails. Aucun stockage ni synchronisation réelle ne sont installés ici.

Le test `tools/tester-raccord-decors-tutoriels.cjs` vérifie sur une copie de la révision corrigée, avec registre et destinataires fictifs, la concordance du CSS vert site/mail, la conservation des couleurs administrateur, les filtres, le réordonnancement et le lecteur. Il nécessite Playwright et `TUTORIEL_ESSAI_DIR`. Le test `tools/tester-registre-decors.cjs` simule la concurrence et les erreurs du futur stockage. Les exemples de la galerie ne sont pas des affectations réelles du catalogue.

## Préparation administrative et journal — prototypes locaux

`js/services/tutoriel-descriptions.js` gère un brouillon de descriptions : proposition depuis le titre seul, modification, contrôle de longueur et validation. Chaque modification après validation exige une nouvelle validation. `js/pages/tutoriel-mail-admin.js` et `css/pages/tutoriel-mail-admin.css` proposent une interface locale accessible pour ces opérations. **Cette validation n'est pas persistée ni authentifiée et l'interface n'est pas intégrée au site** : le bouton de déclenchement est désactivé en permanence. La future intégration devra établir l'identité et les permissions côté serveur, conserver la description et sa validation ensemble, et invalider la validation lors d'une modification.

`js/services/tutoriel-campagne-journal.js` définit les transitions locales d'un journal par destinataire. Un envoi accepté signifie uniquement accepté par le fournisseur ; un refus et un résultat inconnu sont terminaux et ne provoquent pas de nouvel envoi automatique. Ce module n'envoie aucun mail et ne constitue pas un stockage durable : une réservation atomique par campagne et destinataire, une confirmation administrative vérifiée, un opérateur de reprise et des adaptateurs fiables restent à implémenter côté service de confiance. Même une revérification juste avant l'envoi ne permet pas de garantir qu'un lecteur ne sera pas ouvert entre cette vérification et l'acceptation par le fournisseur.

Tests sans réseau : `node tools/tester-descriptions-tutoriels.cjs`, `node tools/tester-journal-campagne-tutoriels.cjs`, et `node tools/tester-interface-descriptions-tutoriels.cjs` avec Playwright et Chromium. L'interface est testée à 320, 390 et 1440 pixels, avec titre potentiellement malveillant, modification après validation, et vérification qu'aucune requête n'est envoyée.
