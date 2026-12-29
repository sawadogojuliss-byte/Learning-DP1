# Évaluation de la solution Google gratuite — décision provisoire

## Conclusion

**Utilisable pour des essais et pour les usages déjà en place ; pas encore validée pour activer l'ensemble demandé.** Une architecture utilisant Firebase/Firestore et Google Apps Script pourrait éviter un compte Render et un forfait payant, mais il manque encore une implémentation intégrée et des preuves de sécurité. Ce document n'est pas une autorisation de déployer, de migrer ou de publier des règles.

## Éléments vérifiés

- Une application Web Apps Script fictive a été appelée depuis un navigateur par l'utilisateur ; cela ne garantit pas tous les navigateurs ni l'API finale.
- L'utilisateur a exécuté dans son projet Firebase d'essai Spark une transaction Apps Script qui a créé, lu puis supprimé deux documents fictifs. Aucun test de quorum réel ou de sécurité complète n'en découle.
- L'utilisateur a vérifié que le déploiement Apps Script de réponses correspondant à l'URL du site s'exécute avec le compte d'équipe ; un mail de réponse a été reçu de ce compte. Les autres circuits et les nouveaux envois ne sont pas encore raccordés.
- Les règles et le client de quorum **fictifs** utilisant directement Firestore ont réussi des tests avec l'émulateur Firebase officiel. Ils ne correspondent pas encore aux collections ni aux règles du site réel.
- Lors de cette évaluation, 22 suites Apps Script ont réussi avec des dépendances simulées. Un test REST local a simulé le quota commun et un autre une course entre deux démarrages ; le SDK/contexte privilégié de ces essais ne teste pas les règles de sécurité ou IAM. L'exécution des deux tests dans le même émulateur a d'abord échoué parce qu'ils utilisent les mêmes noms de documents de test ; isolés dans deux émulateurs, ils ont réussi. Aucun message n'a été envoyé.

## Ce qui bloque encore

1. **Autorisation serveur** : le prototype Apps Script Auth utilise un appel REST `accounts:lookup` puis décode des champs du jeton. Il ne vérifie pas lui-même la signature. Les résultats avec faux fournisseurs ou émulateurs ne démontrent pas que cette approche est une vérification Firebase complète et sûre, notamment pour les jetons falsifiés ou révoqués. Ne pas la déployer comme API d'administration. La documentation Firebase décrit une vérification avec le SDK Admin ou une bibliothèque JWT adaptée et une vérification séparée de révocation : https://firebase.google.com/docs/auth/admin/verify-id-tokens et https://firebase.google.com/docs/auth/admin/manage-sessions .
2. **Alternative Firestore** : faire appliquer le quorum par les règles et des transactions côté client pourrait éviter un service privilégié pour cette partie. Les prototypes n'assurent pas encore toute la transition : anciennes écritures `/publie`, synchronisation catalogue/ordre/décors, clients historiques, règles complètes, états des comptes et confidentialité doivent être vérifiés ensemble. Le service Apps Script dédié au courrier resterait distinct. Les SDK Admin ou OAuth de service contournent les règles Firestore : les droits IAM et les autres accès privilégiés doivent aussi être contrôlés.
3. **Diffusion** : les réservations de quota et l'annuaire Gmail restent des prototypes non raccordés aux anciens circuits. L'envoi par MailApp et l'écriture Firestore ne sont pas atomiques ; après une interruption, un résultat incertain doit être traité prudemment, sans réexpédition automatique.
4. **Migration** : aucune sauvegarde ni lecture exhaustive réelle du catalogue, des ordres et des décors ; aucune bascule ou fermeture des anciens chemins. L'hébergement et les règles préparatoires ne résolvent pas ces étapes à eux seuls.
5. **Compte et déploiement** : même si la solution est validée, l'assistant n'a pas d'accès de déploiement direct au projet Apps Script de l'équipe. Une action de l'utilisateur sera nécessaire, sans transmission de mot de passe ou de clé privée.

## Limites de gratuité

Pour un compte Gmail grand public, Google indique actuellement 100 **destinataires** de courriel par jour via Apps Script, 20 000 appels URL Fetch par jour et 6 minutes par exécution. Ces quotas peuvent changer et d'autres usages du même compte peuvent les consommer ; ils ne sont pas équivalents au plafond applicatif souhaité de 100 **tentatives** sur 24 heures. `MailApp.getRemainingDailyQuota()` doit être pris en compte en plus du plafond partagé. Source : https://developers.google.com/apps-script/guides/services/quotas .

Firestore offre un quota gratuit comprenant notamment 50 000 lectures et 20 000 écritures quotidiennes ; d'autres fonctions, dont les exports/sauvegardes gérés, nécessitent la facturation. Les règles qui consultent d'autres documents peuvent consommer des lectures supplémentaires. L'usage réel du projet n'a pas été mesuré ici. Sources : https://firebase.google.com/docs/firestore/quotas et https://firebase.google.com/docs/firestore/pricing . Pas d'activation de facturation sans accord ; un quota épuisé peut rendre le service indisponible.

La documentation précise que le contenu d'une Web App exécutée comme son propriétaire agit avec l'autorité de ce dernier et que le contenu peut être redirigé. Les jetons OAuth de ce compte ne doivent jamais être envoyés au navigateur : https://developers.google.com/apps-script/guides/web et https://developers.google.com/apps-script/guides/content . Le test isolé réussi ne valide pas encore le transport de la solution complète.
