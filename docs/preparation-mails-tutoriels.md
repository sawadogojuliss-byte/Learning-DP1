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
2. Un service de confiance, hors navigateur, qui lit les preuves de vues sans les rendre publiques, traite tous les comptes et toutes les vidéos sans plafond caché, et distingue une preuve absente d'une lecture impossible. Les règles candidates du dépôt interdisent la lecture des preuves aux clients, y compris les admins : ne pas les affaiblir simplement pour cet envoi.
3. Une interface de proposition, édition et validation des descriptions à la publication, puis un déclenchement admin avec aperçu, confirmation, journal de campagne par destinataire, gestion des erreurs et prévention des doublons côté serveur. L'envoi doit revérifier les vues au moment opportun et ne pas promettre qu'un fournisseur a livré un mail simplement parce qu'il a accepté une requête.
4. Un lien de destination vérifié dans la version réellement déployée. La prise en charge de `#tutoriel` existe dans le code examiné de la branche de production, mais pas dans la version publique reconstruite pour la galerie. La présence d'un bouton dans la maquette ne prouve pas que la redirection fonctionne actuellement.
5. Des tests d'intégration avec données fictives, règles de sécurité réellement en vigueur et un fournisseur d'e-mail simulé. Aucun changement de règles, déploiement ou envoi réel ne doit être fait avant revue.

Les comptes sans historique initial vérifiable (par exemple, premières vues avant l'activation du suivi) ne peuvent pas être qualifiés rétrospectivement de « jamais vus » avec certitude.
