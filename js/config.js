/* ============================================================
   Configuration
   Colle ici l'ID client OAuth Google (application Web), ou
   renseigne-le dans Mon compte. Vide = mémoire de l'appareil seule.
   ============================================================ */

window.STUDYPLAN_GOOGLE_CLIENT_ID = '775918983331-8igka68v1a6otqudt6nqr2ab1qtqiehj.apps.googleusercontent.com';
window.STUDYPLAN_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCip0suxr92DLM6Cx5pX0z_SjWEKYWR23E',
    authDomain: 'study-plan-ib.firebaseapp.com',
    projectId: 'study-plan-ib',
    storageBucket: 'study-plan-ib.firebasestorage.app',
    messagingSenderId: '203767781568',
    appId: '1:203767781568:web:c2bcf12433c0e1aa73b525',
    measurementId: 'G-N4N8Z2BWY4'
};

/* Backend Studyplan (Node + MongoDB). Vide = Firebase seul.
   En local (localhost), le backend du dossier ../backend est utilisé. */
window.STUDYPLAN_API_URL = (function () {
    var h = location.hostname;
    if (h === 'localhost' || h === '127.0.0.1') return 'http://localhost:4000/api/v1';
    /* Test depuis un téléphone ou un autre PC du même réseau (ex. http://192.168.1.20:8080) :
       le backend tourne sur la machine qui sert le site, port 4000. */
    if (/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)) return 'http://' + h + ':4000/api/v1';
    if (h === 'studyplanib.com' || h === 'www.studyplanib.com' || h === 'fasoviva.com' || h === 'www.fasoviva.com') return location.origin + '/api/v1';   /* production : l'API est derrière le même domaine */
    if (h === '178.238.230.82') return 'http://178.238.230.82:4000/api/v1';   /* serveur actuel, avant le nom de domaine */
    return '';   /* en production : colle ici l'adresse https de ton backend */
})();

function iconeDrapeau(icon) {
    var s = String(icon || '');
    if (s.indexOf('\uD83C\uDDEB\uD83C\uDDF7') !== -1) return 'fr';
    if (s.indexOf('\uD83C\uDDEC\uD83C\uDDE7') !== -1) return 'gb';
    return '';
}

function iconeEchap(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function iconeHtml(icon, taille) {
    var code = iconeDrapeau(icon);
    if (!code) return iconeEchap(icon);
    var largeur = taille || '1.45rem';
    var alt = code === 'fr' ? 'Français' : 'Anglais';
    var src = code === 'fr' ? 'images/drapeau-fr.svg' : 'images/drapeau-gb.svg';
    return '<img class="drapeau-matiere" alt="' + alt + '" src="' + src + '" style="width:' + largeur + ';height:calc(' + largeur + ' * 0.67);display:inline-block;vertical-align:-0.12em;border-radius:3px;object-fit:cover;box-shadow:0 0 0 1px rgba(17,24,39,0.12);">';
}
