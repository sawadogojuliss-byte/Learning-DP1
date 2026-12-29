# Diagnostic des vérifications de la branche de travail

Ce document décrit un diagnostic de développement, **pas une autorisation de publier**.

## Corrigé sur la branche

- `index.html`, `js/boot.js` et `service-worker.js` utilisent la même version de cache. Les vérifications `verifier-chargement.js`, `verifier-hors-ligne.js` et `verifier-parametres-minuteur.js` réussissent localement.
- Les assertions dans `verifier-emploi.js` et `verifier-habitudes.js` correspondent maintenant à la version `20261211a` des règles du planning, introduite par la correction des jours fériés. Ces deux tests et `verifier-feries.js` réussissent localement.

## Blocage de synchronisation identifié

En exécutant les vérifications sur un export propre de la branche, la suite `verifier-synchro-deux-telephones.js` signale des problèmes de thème en direct puis s'arrête car `statsActualiserLancement` manque dans le fichier de statistiques de cette branche. Il ne faut ni supprimer ces assertions ni conclure que la synchronisation fonctionne sur le site depuis ce diagnostic.

Le commit de production connu `a8cc21524cd3a776b2cb483f494220c85a528998` contient des versions différentes de `js/compte.js`, `js/synchro.js`, `js/pages/statistiques.js` et `js/pages/pomodoro-page.js` ; une copie partielle issue de ce commit a déjà réussi la suite de synchronisation. Le déploiement effectif du commit de production n'est pas confirmé.

Un essai **hors du dépôt** de fusion à trois voies, utilisant comme ancêtre `c48f28763cdddbfd0eda054b51e6e928572d94a2`, n'a produit aucun conflit textuel pour les deux premiers fichiers mais a détecté 6 conflits dans `statistiques.js` et 10 dans `pomodoro-page.js`. Aucun fichier fusionné n'a été appliqué au site. Ces conflits mêlent notamment suivi de durée, traduction et fonctions du lecteur ; une fusion manuelle suivie de tests de synchronisation, statistiques, thèmes, langues et navigation est nécessaire. Une absence de conflit textuel ne prouve pas l'absence de régression.

La correction de ces vérifications ne termine pas la migration Firestore, l'identification et la révocation réelles des administrateurs, l'intégration du quorum ni la protection des anciens chemins `/publie`. Les règles de démonstration ne doivent pas être publiées.

## Essais complémentaires isolés

Une nouvelle exécution complète sur un export propre de la branche a donné **57 vérifications réussies sur 58** ; le seul échec était le scénario de synchronisation à deux téléphones cité ci-dessus. Ce résultat porte sur cet export et non sur l'ensemble des modifications locales non committées.

Dans une copie temporaire seulement, cinq fichiers issus ou réconciliés avec le commit de production (`compte`, `synchro`, `memoire`, `statistiques` et `pomodoro-page`) ont permis au scénario deux téléphones de réussir 34/34. Toutefois cette copie n'est pas publiable : d'autres essais signalent des décors manquants, une différence de comportement de reprise du minuteur et d'autres dépendances d'interface. Aucun de ces cinq fichiers n'a été remplacé dans la branche sur la base de ce résultat.

Enfin, une simulation Git de fusion complète avec le commit de production connu a détecté 42 fichiers en conflit. Elle n'a modifié ni la branche ni les fichiers de travail. Il faut réconcilier notamment les pages, les traductions, le minuteur et les tutoriels, puis tester le site assemblé ; recopier quelques fichiers ou ignorer les échecs masquerait des régressions.

### Essai isolé d'une copie historique réduite (quatre fichiers)
Dans un export temporaire propre du commit `bec4f10`, les seuls fichiers historiques `js/compte.js`, `js/synchro.js`, `js/memoire.js` et `js/pages/statistiques.js` ont été copiés depuis l'archive historique déjà étudiée, sans les appliquer à la branche. Le test deux téléphones a réussi 34/34 lorsqu'il a été exécuté seul (environ 57 secondes). Une exploration des autres vérificateurs avec une limite individuelle de 35 secondes a néanmoins produit plusieurs échecs et expirations : les doubles de Firestore de plusieurs tests ne fournissent notamment pas `db.runTransaction`, requis par le `compte.js` historique. Le même plafond de 35 secondes a interrompu le test deux téléphones lors de cette exploration : ce n'est pas une contradiction avec son succès exécuté seul. Ces échecs peuvent tenir aux doubles de test ou à des incompatibilités réelles ; ils ne tranchent pas. Ils ne justifient ni une copie des quatre fichiers en production ni une suppression des transactions. La branche reste inchangée par cet essai.

Dans le même export temporaire à quatre fichiers historiques, un essai supplémentaire a équipé uniquement le faux Firestore de `verifier-activites-autre-appareil.js` d'un double de transaction sérialisé et différant les écritures jusqu'au retour du callback. Le test passe alors. Cela confirme qu'une partie des échecs observés dépend de l'absence de `runTransaction` dans ce double ; cela ne valide ni les conflits et reprises Firestore réels ni les autres tests, et rien n'a été recopié dans les fichiers de production ou les tests de la branche.
