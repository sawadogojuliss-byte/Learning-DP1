# Essai d'hébergement fictif — ne pas déployer

Cet essai ne contient ni service réel ni identifiant de production. Il cible uniquement l'émulateur local `127.0.0.1:8990` et le projet `demo-worker-fictif` ; il ne doit pas être déployé, ni adapté en service public.

## Reproduction réservée au développement

Copier ces deux fichiers dans un dossier temporaire, installer dans ce dossier (ou son parent) `wrangler@4.50.0` et `firebase-admin@13.6.0`. Démarrer Fireemu sur `127.0.0.1:8990`, avec le projet fictif indiqué, puis lancer `wrangler dev --local --ip 127.0.0.1 --port 8991` et appeler `http://127.0.0.1:8991/`. Un `wrangler deploy --dry-run` ne déploie pas ; ne pas retirer `--dry-run`.

## Résultat observé

Le bundling Wrangler réussit (environ 4 009 Kio non compressés) mais la transaction fictive échoue avec HTTP 500 : `Cannot read properties of undefined (reading 'credentials')` dans le chemin d'initialisation gRPC du SDK sur l'émulateur non TLS. `preferRest` ne suffit pas dans cette configuration. Le `Request.cf` local a également généré un avertissement réseau. L'essai ne teste pas le service Firebase réel en TLS et ne prouve donc pas une incompatibilité générale. Il ne teste ni identité réelle, ni CPU Free, ni règles ou déploiement. Ne rien brancher en production sur la base de cet essai.

L'option alternative Render Free exécute Node et peut être utilisée sans moyen de paiement : en cas d'épuisement des limites correspondantes, le service ou les builds sont suspendus au lieu d'être facturés. Render déconseille néanmoins explicitement ses instances gratuites pour la production, elles se mettent en veille et leur système de fichiers est éphémère. Ce n'est pas une solution de production validée. Voir https://render.com/docs/free et https://render.com/docs/faq .
