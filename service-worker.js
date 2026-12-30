/* Coquille hors-ligne : uniquement fichiers publics, jamais les comptes,
   les messages, les documents importés ni les bibliothèques audio/OCR. */
const VERSION = 'p-tutoriel-relecture-12';
const CACHE = 'study-plan-coquille-' + VERSION;
const FICHIERS = [
    "index.html",
    "",
    "js/registre.js",
    "js/boot.js",
    "style_v1.css",
    "style_v2.css",
    "style_v3.css",
    "css/pages/planning-panels.css",
    "livrables/publication-pomodoro/videos.css",
    "livrables/publication-pomodoro/mobile.css",
    "livrables/publication-pomodoro/reprise.css",
    "livrables/publication-rappels/rappels.js",
    "livrables/publication-rappels/rappels.css",
    "livrables/publication-retours/images.css",
    "livrables/publication-planning/planning-design.css",
    "livrables/publication-devoirs/devoirs-design.css",
    "livrables/publication-eeia/design.css",
    "livrables/publication-entetes/entetes.css",
    "css/pages/soutien-aide-feedback.css",
    "css/pages/legende-design.css",
    "css/pages/feries-design.css",
    "css/pages/organisation-personnelle.css",
    "css/pages/exercices-design.css",
    "css/pages/defilement.css",
    "css/pages/salon-focus.css",
    "css/pages/salons-planifies.css",
    "css/curseur-stable.css",
    "js/pages/salon-focus-coeur.js",
    "js/pages/salon-focus-firebase.js",
    "js/pages/salon-voix.js",
    "js/pages/salon-focus.js",
    "js/pages/salons-planifies.js",
    "css/pages/planning-semaines.css",
    "css/pages/retours.css",
    "css/pages/emplois-atelier.css",
    "css/pages/admin-atelier.css",
    "css/pages/focus-parametres.css",
    "css/pages/parametres.css",
    "css/compte.css",
    "css/accessibilite.css",
    "css/pages/tutoriel-suppression-admin.css",
    "js/accessibilite.js",
    "js/pages/tutoriel-suppression-admin.js",
    "js/services/tutoriel-decors.js",
    "js/services/tutoriel-mail-preparation.js",
    "images/logo.png",
    "app.webmanifest",
    "pages/onboarding-prenom.html",
    "pages/onboarding-objectif.html",
    "pages/onboarding-classe.html",
    "pages/onboarding-matieres.html",
    "pages/onboarding-transport.html",
    "pages/onboarding-voiture.html",
    "pages/onboarding-moto.html",
    "pages/onboarding-sommeil.html",
    "pages/onboarding-habitudes.html",
    "pages/accueil.html",
    "pages/onboarding-activites.html",
    "pages/onboarding-ecran.html",
    "pages/onboarding-libre.html",
    "pages/planning.html",
    "pages/seances.html",
    "pages/pomodoro.html",
    "pages/soutien.html",
    "pages/exercices.html",
    "pages/devoirs.html",
    "pages/emploi-temps.html",
    "pages/legende.html",
    "pages/ee-ia.html",
    "pages/feries.html",
    "pages/tutoriel.html",
    "pages/aide.html",
    "pages/feedback.html",
    "pages/annonce.html",
    "pages/boite.html",
    "pages/compte.html",
    "js/config.js",
    "js/pages/accueil.js",
    "js/pages/onboarding-prenom.js",
    "js/pages/onboarding-objectif.js",
    "js/pages/onboarding-sommeil.js",
    "js/pages/onboarding-habitudes.js",
    "js/pages/onboarding-classe.js",
    "js/pages/onboarding-matieres.js",
    "js/pages/onboarding-travaux.js",
    "js/pages/onboarding-transport.js",
    "js/pages/onboarding-activites.js",
    "js/pages/onboarding-ecran.js",
    "js/pages/onboarding-libre.js",
    "js/pages/onboarding-feries.js",
    "js/pages/planning-base.js",
    "js/pages/navigation.js",
    "js/pages/planning-edition.js",
    "js/pages/suppressions.js",
    "js/pages/soutien-en.js",
    "js/pages/soutien.js",
    "js/pages/exercices.js",
    "js/pages/devoirs.js",
    "js/pages/devoirs-moteur.js",
    "js/pages/emploi-temps.js",
    "js/pages/emploi-temps-moteur.js",
    "js/pages/planning-moteur.js",
    "js/pages/chrono-voix.js",
    "livrables/publication-voix/essai-feminine/harmonise/01.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/02.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/03.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/04.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/05.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/06.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/07.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/08.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/09.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/10.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/11.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/12.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/13.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/14.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/15.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/17.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/18.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/19.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/20.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/21.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/22.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/23.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/24.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/25.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/26.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/27.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/28.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/29.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/30.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/31.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/32.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/33.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/34.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/35.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/36.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/37.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/38.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/39.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/40.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/41.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/44.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/45.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/46.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/47.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/48.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/49.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/50.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/52.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/53.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/54.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/55.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/58.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/59.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/60.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/16-sese.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/42-nouvelle.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/43-nouvelle.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/51-cinquante-tiret-une.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/56-nouvelle.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/57-nouvelle.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/fin-une.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/fin-plusieurs.mp3",
    "livrables/publication-voix/essai-feminine/harmonise/reprise.mp3",
    "livrables/stock-voix/messages/fin-une-seance.wav",
    "js/pages/planning-interface.js",
    "js/pages/planning-export.js",
    "js/pages/musique.js",
    "js/synchro.js",
    "js/memoire.js",
    "js/sauvegarde.js",
    "js/compte.js",
    "js/pages/langue.js",
    "js/pages/boite.js",
    "js/pages/annonce.js",
    "js/pages/tutoriel.js",
    "js/pages/i18n.js",
    "js/pages/statistiques.js",
    "js/pages/parametres.js",
    "js/pages/minuteur-compteurs.js",
    "js/pages/pomodoro-page.js",
    "js/pages/pomodoro-parametres.js"
];
function urlDuSite(fichier) {
    var url = new URL(fichier || './', self.registration.scope);
    if (fichier && !['app.webmanifest'].includes(fichier)) url.searchParams.set('v', VERSION);
    return url;
}
self.addEventListener('install', function (event) {
    event.waitUntil(caches.open(CACHE).then(function (cache) {
        /* La page de démarrage doit être présente avant activation.
           Les pages annexes sont indépendantes : une absence ne bloque
           ni l'installation ni le reste du site. */
        return cache.addAll(['', 'index.html', 'js/registre.js', 'js/boot.js',
            'style_v1.css', 'style_v2.css', 'style_v3.css'].map(urlDuSite)).then(function () {
            return Promise.all(FICHIERS.map(function (fichier) {
                return cache.add(urlDuSite(fichier)).catch(function (e) {
                    console.warn('Hors-ligne non préchargé :', fichier, e);
                });
            }));
        });
    }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (event) {
    event.waitUntil(caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) {
            return k.startsWith('study-plan-coquille-') && k !== CACHE;
        }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (event) {
    var req = event.request, url = new URL(req.url);
    if (req.method !== 'GET' || url.origin !== self.location.origin ||
        !url.pathname.startsWith(new URL('./', self.registration.scope).pathname)) return;
    if (url.pathname.includes('/data/') || url.pathname.includes('/api/') ||
        url.pathname.endsWith('.json') || url.pathname.includes('/lib/') ||
        url.pathname.includes('/audio/') ||
        req.destination === 'video' || req.headers.has('range') ||
        /\.(mp4|webm|ogv)$/i.test(url.pathname)) return;
    var navigation = req.mode === 'navigate';
    var versionCheck = url.pathname.endsWith('/js/boot.js') && !url.search;
    if (navigation || versionCheck) {
        event.respondWith(fetch(req, { cache: 'no-store' }).catch(function () {
            return caches.match(navigation ? urlDuSite('index.html') : urlDuSite('js/boot.js'));
        }));
        return;
    }
    /* La version est dans l'URL : cache-first ne masque jamais une mise à jour.
       Si une ancienne page garde un ancien ?v=, sa réponse reste disponible
       jusqu'au chargement de la nouvelle coquille. */
    event.respondWith(caches.match(req).then(function (cache) {
        if (cache) return cache;
        return fetch(req).then(function (res) {
            if (res.ok && (res.type === 'basic' || res.type === 'default')) {
                var copie = res.clone();
                caches.open(CACHE).then(function (c) { c.put(req, copie); }).catch(function () {});
            }
            return res;
        }).catch(function () {
            /* Ancienne URL avec une autre version : le même fichier local
               reste lisible hors connexion, mais jamais une API privée. */
            return caches.match(urlDuSite(url.pathname.slice(new URL('./', self.registration.scope).pathname.length)));
        });
    }));
});

self.addEventListener('notificationclick', function (event) {
    if (!event.notification.tag || !event.notification.tag.startsWith('studyplan-rappel-')) return;
    event.notification.close();
    event.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(function (fenetres) {
        for (var i = 0; i < fenetres.length; i++) {
            if (fenetres[i].url.startsWith(self.registration.scope)) return fenetres[i].focus();
        }
        return clients.openWindow(self.registration.scope);
    }));
});
