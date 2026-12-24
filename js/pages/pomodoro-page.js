// Traduire uniquement les libellés d'interface, jamais les titres saisis.
function focusTr(cle, defaut, variables) {
    return window.StudyplanI18n ? window.StudyplanI18n.t(cle, variables) : defaut.replace(/\{(\w+)\}/g, function (_, k) { return variables && variables[k] != null ? String(variables[k]) : _; });
}

/* ============================================================
   PAGE Séance de révision du jour, puis PAGE Pomodoro
   La liste des séances du jour est la page avant le minuteur :
   planning → séance de révision → minuteur. Ouvert à tout le monde.
   Vues : pages/seances.html et pages/pomodoro.html
   ============================================================ */

/* Chaque fond existe en WebP : une version pleine taille pour le décor et une
   petite vignette pour la bande de choix (50 Mo de PNG à l'origine). */
var FOCUS_FONDS = [
    { id: 'lumiere', cat: 'degrades', nom: 'Lumière', src: 'images/pomodoro/lumiere.webp?v=20261015p', mini: 'images/pomodoro/mini/lumiere.webp?v=20261015p' },
    { id: 'kiosque', cat: 'urbain', nom: 'Kiosque', src: 'images/pomodoro/kiosque.webp?v=20261015p', mini: 'images/pomodoro/mini/kiosque.webp?v=20261015p' },
    { id: 'sommets', cat: 'paysages', nom: 'Sommets', src: 'images/pomodoro/sommets.webp?v=20261015p', mini: 'images/pomodoro/mini/sommets.webp?v=20261015p' },
    { id: 'hublot', cat: 'interieur', nom: 'Hublot', src: 'images/pomodoro/hublot.webp?v=20261015p', mini: 'images/pomodoro/mini/hublot.webp?v=20261015p' },
    { id: 'dunes', cat: 'paysages', nom: 'Dunes', src: 'images/pomodoro/dunes.webp?v=20261015p', mini: 'images/pomodoro/mini/dunes.webp?v=20261015p' },
    { id: 'chalet', cat: 'paysages', nom: 'Chalet', src: 'images/pomodoro/chalet.webp?v=20261015p', mini: 'images/pomodoro/mini/chalet.webp?v=20261015p' },
    { id: 'pont', cat: 'urbain', nom: 'Pont', src: 'images/pomodoro/pont.webp?v=20261015p', mini: 'images/pomodoro/mini/pont.webp?v=20261015p' },
    { id: 'riviere', cat: 'nature', nom: 'Rivière', src: 'images/pomodoro/riviere.webp?v=20261015p', mini: 'images/pomodoro/mini/riviere.webp?v=20261015p' },
    { id: 'prairie', cat: 'nature', nom: 'Prairie', src: 'images/pomodoro/prairie.webp?v=20261015p', mini: 'images/pomodoro/mini/prairie.webp?v=20261015p' },
    { id: 'noel', cat: 'urbain', nom: 'Village de Noël', src: 'images/pomodoro/noel.webp?v=20261015p', mini: 'images/pomodoro/mini/noel.webp?v=20261015p' },
    { id: 'cafe', cat: 'urbain', nom: 'Café', src: 'images/pomodoro/cafe.webp?v=20261015p', mini: 'images/pomodoro/mini/cafe.webp?v=20261015p' },
    { id: 'nuit', cat: 'urbain', nom: 'Café de nuit', src: 'images/pomodoro/cafe-nuit.webp?v=20261015p', mini: 'images/pomodoro/mini/cafe-nuit.webp?v=20261015p' },
    { id: 'foret', cat: 'nature', nom: 'Forêt', src: 'images/pomodoro/foret.webp?v=20261015p', mini: 'images/pomodoro/mini/foret.webp?v=20261015p' },
    { id: 'campagne', cat: 'nature', nom: 'Campagne', src: 'images/pomodoro/campagne.webp?v=20261015p', mini: 'images/pomodoro/mini/campagne.webp?v=20261015p' },
    { id: 'tente', cat: 'nature', nom: 'Tente', src: 'images/pomodoro/tente.webp?v=20261015p', mini: 'images/pomodoro/mini/tente.webp?v=20261015p' },
    { id: 'savane', cat: 'paysages', nom: 'Savane', src: 'images/pomodoro/savane.webp?v=20261015p', mini: 'images/pomodoro/mini/savane.webp?v=20261015p' },
    { id: 'recif', cat: 'nature', nom: 'Récif', src: 'images/pomodoro/recif.webp?v=20261015p', mini: 'images/pomodoro/mini/recif.webp?v=20261015p' },
    { id: 'sentier', cat: 'nature', nom: 'Sentier', src: 'images/pomodoro/sentier.webp?v=20261015p', mini: 'images/pomodoro/mini/sentier.webp?v=20261015p' },
    { id: 'pluie-nuit', cat: 'interieur', nom: 'Pluie de nuit', src: 'images/pomodoro/pluie-nuit.webp?v=20261015p', mini: 'images/pomodoro/mini/pluie-nuit.webp?v=20261015p' },
    { id: 'lecture', cat: 'interieur', nom: 'Lecture', src: 'images/pomodoro/lecture.webp?v=20261015p', mini: 'images/pomodoro/mini/lecture.webp?v=20261015p' },
    { id: 'cabine', cat: 'interieur', nom: 'Cabine', src: 'images/pomodoro/cabine.webp?v=20261015p', mini: 'images/pomodoro/mini/cabine.webp?v=20261015p' },
    { id: 'tunnel', cat: 'degrades', nom: 'Tunnel', src: 'images/pomodoro/tunnel.webp?v=20261015p', mini: 'images/pomodoro/mini/tunnel.webp?v=20261015p' },
    { id: 'stade', cat: 'degrades', nom: 'Stade', src: 'images/pomodoro/stade.webp?v=20261015p', mini: 'images/pomodoro/mini/stade.webp?v=20261015p' },
    /* Photos ajoutées en octobre 2026 : fleurs, montagnes, mer. */
    { id: 'geraniums', cat: 'fleurs', nom: 'Géraniums', src: 'images/pomodoro/geraniums.webp?v=20261019d', mini: 'images/pomodoro/mini/geraniums.webp?v=20261019d' },
    { id: 'chrysantheme', cat: 'fleurs', nom: 'Chrysanthème', src: 'images/pomodoro/chrysantheme.webp?v=20261019d', mini: 'images/pomodoro/mini/chrysantheme.webp?v=20261019d' },
    { id: 'lac-montagne', cat: 'paysages', nom: 'Lac de montagne', src: 'images/pomodoro/lac-montagne.webp?v=20261019d', mini: 'images/pomodoro/mini/lac-montagne.webp?v=20261019d' },
    { id: 'arbre-couchant', cat: 'paysages', nom: 'Arbre au couchant', src: 'images/pomodoro/arbre-couchant.webp?v=20261019d', mini: 'images/pomodoro/mini/arbre-couchant.webp?v=20261019d' },
    { id: 'canyon', cat: 'paysages', nom: 'Canyon', src: 'images/pomodoro/canyon.webp?v=20261019d', mini: 'images/pomodoro/mini/canyon.webp?v=20261019d' },
    { id: 'lac-alpin', cat: 'paysages', nom: 'Lac alpin', src: 'images/pomodoro/lac-alpin.webp?v=20261019d', mini: 'images/pomodoro/mini/lac-alpin.webp?v=20261019d' },
    { id: 'plage', cat: 'paysages', nom: 'Plage', src: 'images/pomodoro/plage.webp?v=20261019d', mini: 'images/pomodoro/mini/plage.webp?v=20261019d' },
    { id: 'mer-soleil', cat: 'paysages', nom: 'Mer au soleil', src: 'images/pomodoro/mer-soleil.webp?v=20261019d', mini: 'images/pomodoro/mini/mer-soleil.webp?v=20261019d' },
    { id: 'marguerites', cat: 'fleurs', nom: 'Marguerites', src: 'images/pomodoro/marguerites.webp?v=20261019d', mini: 'images/pomodoro/mini/marguerites.webp?v=20261019d' },
    /* Ajouté à la fin pour conserver les choix existants enregistrés par indice. */
    { id: 'chalet-neige-anime', cat: 'anime', nom: 'Chalet sous la neige', src: 'images/pomodoro/chalet-neige-anime.webp?v=20261107b', mini: 'images/pomodoro/mini/chalet-neige-anime.webp?v=20261107b', video: 'images/pomodoro/chalet-neige-anime.mp4?v=20261107b' },
    /* Photos du dossier StudyPlan / Image. Ajoutées après les anciens indices. */
    { id: 'drive-parc-au-soleil', cat: 'retire', nom: 'Banc au parc', src: 'images/pomodoro/drive-banc-au-parc.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-banc-au-parc.webp?v=20261107c', precharger: false, masque: true, remplacePar: 'drive-banc-au-parc' },
    { id: 'drive-banc-au-parc', cat: 'nature', nom: 'Banc au parc', src: 'images/pomodoro/drive-banc-au-parc.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-banc-au-parc.webp?v=20261107c', precharger: false },
    { id: 'drive-stade-au-couchant', cat: 'sport', nom: 'Stade au couchant', src: 'images/pomodoro/drive-stade-au-couchant.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-stade-au-couchant.webp?v=20261107c', precharger: false },
    { id: 'drive-arbre-et-champs', cat: 'nature', nom: 'Arbre et champs', src: 'images/pomodoro/drive-arbre-et-champs.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-arbre-et-champs.webp?v=20261107c', precharger: false },
    { id: 'drive-profondeurs-colorees', cat: 'degrades', nom: 'Profondeurs colorées', src: 'images/pomodoro/drive-profondeurs-colorees.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-profondeurs-colorees.webp?v=20261107c', precharger: false },
    { id: 'drive-douceur-pastel', cat: 'degrades', nom: 'Douceur pastel', src: 'images/pomodoro/drive-douceur-pastel.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-douceur-pastel.webp?v=20261107c', precharger: false },
    { id: 'drive-aurore-sur-le-lac', cat: 'paysages', nom: 'Aurore sur le lac', src: 'images/pomodoro/drive-aurore-sur-le-lac.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-aurore-sur-le-lac.webp?v=20261107c', precharger: false },
    { id: 'drive-cascade-en-foret', cat: 'nature', nom: 'Cascade en forêt', src: 'images/pomodoro/drive-cascade-en-foret.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-cascade-en-foret.webp?v=20261107c', precharger: false },
    { id: 'drive-clairiere-de-montagne', cat: 'paysages', nom: 'Clairière de montagne', src: 'images/pomodoro/drive-clairiere-de-montagne.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-clairiere-de-montagne.webp?v=20261107c', precharger: false },
    { id: 'drive-voile-boreal', cat: 'paysages', nom: 'Voile boréal', src: 'images/pomodoro/drive-voile-boreal.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-voile-boreal.webp?v=20261107c', precharger: false },
    { id: 'drive-montagnes-bleues', cat: 'paysages', nom: 'Montagnes bleues', src: 'images/pomodoro/drive-montagnes-bleues.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-montagnes-bleues.webp?v=20261107c', precharger: false },
    { id: 'drive-feuilles-de-pluie', cat: 'nature', nom: 'Feuilles de pluie', src: 'images/pomodoro/drive-feuilles-de-pluie.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-feuilles-de-pluie.webp?v=20261107c', precharger: false },
    { id: 'drive-horizon-au-couchant', cat: 'paysages', nom: 'Horizon au couchant', src: 'images/pomodoro/drive-horizon-au-couchant.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-horizon-au-couchant.webp?v=20261107c', precharger: false },
    { id: 'drive-stade-a-la-tombee-du-jour', cat: 'sport', nom: 'Stade à la tombée du jour', src: 'images/pomodoro/drive-stade-a-la-tombee-du-jour.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-stade-a-la-tombee-du-jour.webp?v=20261107c', precharger: false },
    { id: 'drive-soleil-rouge', cat: 'paysages', nom: 'Soleil rouge', src: 'images/pomodoro/drive-soleil-rouge.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-soleil-rouge.webp?v=20261107c', precharger: false },
    { id: 'drive-montagnes-etoilees', cat: 'paysages', nom: 'Montagnes étoilées', src: 'images/pomodoro/drive-montagnes-etoilees.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-montagnes-etoilees.webp?v=20261107c', precharger: false },
    { id: 'drive-aurore-sur-la-rive', cat: 'paysages', nom: 'Aurore sur la rive', src: 'images/pomodoro/drive-aurore-sur-la-rive.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-aurore-sur-la-rive.webp?v=20261107c', precharger: false },
    { id: 'drive-panier-au-couchant', cat: 'sport', nom: 'Panier au couchant', src: 'images/pomodoro/drive-panier-au-couchant.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-panier-au-couchant.webp?v=20261107c', precharger: false },
    { id: 'drive-vallee-dans-les-nuages', cat: 'paysages', nom: 'Vallée dans les nuages', src: 'images/pomodoro/drive-vallee-dans-les-nuages.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-vallee-dans-les-nuages.webp?v=20261107c', precharger: false },
    { id: 'drive-torrent-alpin', cat: 'nature', nom: 'Torrent alpin', src: 'images/pomodoro/drive-torrent-alpin.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-torrent-alpin.webp?v=20261107c', precharger: false },
    { id: 'drive-champ-de-coquelicots', cat: 'fleurs', nom: 'Champ de coquelicots', src: 'images/pomodoro/drive-champ-de-coquelicots.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-champ-de-coquelicots.webp?v=20261107c', precharger: false },
    { id: 'drive-fleurs-en-noir-et-blanc', cat: 'fleurs', nom: 'Fleurs en noir et blanc', src: 'images/pomodoro/drive-fleurs-en-noir-et-blanc.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-fleurs-en-noir-et-blanc.webp?v=20261107c', precharger: false },
    { id: 'drive-lueurs-vives', cat: 'degrades', nom: 'Lueurs vives', src: 'images/pomodoro/drive-lueurs-vives.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-lueurs-vives.webp?v=20261107c', precharger: false },
    { id: 'drive-rose-pourpre', cat: 'fleurs', nom: 'Rose pourpre', src: 'images/pomodoro/drive-rose-pourpre.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-rose-pourpre.webp?v=20261107c', precharger: false },
    { id: 'drive-reflets-du-soir', cat: 'paysages', nom: 'Reflets du soir', src: 'images/pomodoro/drive-reflets-du-soir.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-reflets-du-soir.webp?v=20261107c', precharger: false },
    { id: 'drive-rose-perlee', cat: 'fleurs', nom: 'Rose perlée', src: 'images/pomodoro/drive-rose-perlee.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-rose-perlee.webp?v=20261107c', precharger: false },
    { id: 'drive-passerelle-en-foret', cat: 'nature', nom: 'Passerelle en forêt', src: 'images/pomodoro/drive-passerelle-en-foret.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-passerelle-en-foret.webp?v=20261107c', precharger: false },
    { id: 'drive-ballon-sur-le-terrain', cat: 'sport', nom: 'Ballon sur le terrain', src: 'images/pomodoro/drive-ballon-sur-le-terrain.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-ballon-sur-le-terrain.webp?v=20261107c', precharger: false },
    { id: 'drive-pelouse-du-stade', cat: 'sport', nom: 'Pelouse du stade', src: 'images/pomodoro/drive-pelouse-du-stade.webp?v=20261107c', mini: 'images/pomodoro/mini/drive-pelouse-du-stade.webp?v=20261107c', precharger: false },
    /* Ajout à la fin : les indices sauvegardés des autres thèmes ne changent pas. */
    { id: 'dunes-lagunes-anime', cat: 'anime', nom: 'Dunes et lagunes', src: 'images/pomodoro/dunes-lagunes-anime.webp?v=20261107d', mini: 'images/pomodoro/mini/dunes-lagunes-anime.webp?v=20261107d', video: 'images/pomodoro/dunes-lagunes-anime.mp4?v=20261107d', precharger: false },
    { id: 'pluie-palmes-anime', cat: 'anime', nom: 'Pluie sur les palmes', src: 'images/pomodoro/pluie-palmes-anime.webp?v=20261107e', mini: 'images/pomodoro/mini/pluie-palmes-anime.webp?v=20261107e', video: 'images/pomodoro/pluie-palmes-anime.mp4?v=20261107e', precharger: false },
    { id: 'foret-automne-anime', cat: 'anime', nom: 'Forêt d’automne', src: 'images/pomodoro/foret-automne-anime.webp?v=20261107f', mini: 'images/pomodoro/mini/foret-automne-anime.webp?v=20261107f', video: 'images/pomodoro/foret-automne-anime.mp4?v=20261108a', video4k: 'images/pomodoro/foret-automne-anime-4k.mp4?v=20261108a', videoLeger: 'images/pomodoro/foret-automne-anime-leger.mp4?v=20261108a', precharger: false },
    { id: 'arbres-rivage-anime', cat: 'anime', nom: 'Arbres au bord de l’eau', src: 'images/pomodoro/arbres-rivage-anime.webp?v=20261107g', mini: 'images/pomodoro/mini/arbres-rivage-anime.webp?v=20261107g', video: 'images/pomodoro/arbres-rivage-anime.mp4?v=20261107g', precharger: false },
    {"id": "video-01", "cat": "anime", "nom": "Côte aux palmiers", "src": "images/pomodoro/nouveaux/video-01.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-01.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-01.mp4?v=hd202612", "precharger": false},
    {"id": "video-02", "cat": "anime", "nom": "Palmiers turquoise", "src": "images/pomodoro/nouveaux/video-02.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-02.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-02.mp4?v=hd202612", "precharger": false},
    {"id": "video-03", "cat": "anime", "nom": "Pont au soleil couchant", "src": "images/pomodoro/nouveaux/video-03.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-03.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-03.mp4?v=hd202612", "precharger": false},
    {"id": "video-04", "cat": "anime", "nom": "Papillon et fleurs violettes", "src": "images/pomodoro/nouveaux/video-04.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-04.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-04.mp4?v=hd202612", "precharger": false},
    {"id": "video-05", "cat": "anime", "nom": "Palmeraie tropicale", "src": "images/pomodoro/nouveaux/video-05.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-05.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-05.mp4?v=hd202612", "precharger": false},
    {"id": "video-06", "cat": "anime", "nom": "Vagues dorées", "src": "images/pomodoro/nouveaux/video-06.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-06.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-06.mp4?v=hd202612", "precharger": false},
    {"id": "video-07", "cat": "anime", "nom": "Jardin de fleurs solaires", "src": "images/pomodoro/nouveaux/video-07.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-07.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-07.mp4?v=hd202612", "precharger": false},
    {"id": "video-08", "cat": "anime", "nom": "Ruisseau sur les rochers", "src": "images/pomodoro/nouveaux/video-08.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-08.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-08.mp4?v=hd202612", "precharger": false},
    {"id": "video-09", "cat": "anime", "nom": "Cascade en forêt", "src": "images/pomodoro/nouveaux/video-09.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-09.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-09.mp4?v=hd202612", "precharger": false},
    {"id": "video-10", "cat": "anime", "nom": "Vagues sur les rochers", "src": "images/pomodoro/nouveaux/video-10.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-10.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-10.mp4?v=hd202612", "precharger": false},
    {"id": "video-11", "cat": "anime", "nom": "Forêt ensoleillée", "src": "images/pomodoro/nouveaux/video-11.jpg?v=hd202612", "mini": "images/pomodoro/nouveaux/video-11.jpg?v=hd202612", "video": "images/pomodoro/nouveaux/video-11.mp4?v=hd202612", "precharger": false},
];
function focusNomFond(fond) {
    var anglais = { lumiere: 'Light', kiosque: 'Pavilion', sommets: 'Peaks', hublot: 'Porthole', dunes: 'Dunes', chalet: 'Chalet', pont: 'Bridge', riviere: 'River', prairie: 'Meadow', noel: 'Christmas village', cafe: 'Café', nuit: 'Café at night', foret: 'Forest', campagne: 'Countryside', tente: 'Tent', savane: 'Savanna', recif: 'Reef', sentier: 'Trail', 'pluie-nuit': 'Rain at night', lecture: 'Reading', cabine: 'Cabin', tunnel: 'Tunnel', stade: 'Stadium', geraniums: 'Geraniums', chrysantheme: 'Chrysanthemum', 'lac-montagne': 'Mountain lake', 'arbre-couchant': 'Tree at sunset', canyon: 'Canyon', 'lac-alpin': 'Alpine lake', plage: 'Beach', 'mer-soleil': 'Sea and sun', marguerites: 'Daisies', 'video-01': 'Palm-lined coast', 'video-02': 'Turquoise palms', 'video-03': 'Bridge at sunset', 'video-04': 'Butterfly and purple flowers', 'video-05': 'Tropical palm grove', 'video-06': 'Golden waves', 'video-07': 'Garden of sunlit flowers', 'video-08': 'Stream over rocks', 'video-09': 'Forest waterfall', 'video-10': 'Waves on the rocks', 'video-11': 'Sunlit forest' };
    Object.assign(anglais, {"chalet-neige-anime": "Snowy chalet", "drive-parc-au-soleil": "Park bench", "drive-banc-au-parc": "Park bench", "drive-stade-au-couchant": "Stadium at sunset", "drive-arbre-et-champs": "Tree and fields", "drive-profondeurs-colorees": "Colourful depths", "drive-douceur-pastel": "Soft pastels", "drive-aurore-sur-le-lac": "Dawn over the lake", "drive-cascade-en-foret": "Forest waterfall", "drive-clairiere-de-montagne": "Mountain clearing", "drive-voile-boreal": "Northern lights", "drive-montagnes-bleues": "Blue mountains", "drive-feuilles-de-pluie": "Rain-kissed leaves", "drive-horizon-au-couchant": "Sunset horizon", "drive-stade-a-la-tombee-du-jour": "Stadium at dusk", "drive-soleil-rouge": "Red sun", "drive-montagnes-etoilees": "Starry mountains", "drive-aurore-sur-la-rive": "Dawn on the shore", "drive-panier-au-couchant": "Basketball at sunset", "drive-vallee-dans-les-nuages": "Valley in the clouds", "drive-torrent-alpin": "Alpine stream", "drive-champ-de-coquelicots": "Field of poppies", "drive-fleurs-en-noir-et-blanc": "Flowers in black and white", "drive-lueurs-vives": "Vivid glow", "drive-rose-pourpre": "Crimson rose", "drive-reflets-du-soir": "Evening reflections", "drive-rose-perlee": "Pearl rose", "drive-passerelle-en-foret": "Forest footbridge", "drive-ballon-sur-le-terrain": "Ball on the pitch", "drive-pelouse-du-stade": "Stadium pitch", "dunes-lagunes-anime": "Dunes and lagoons", "pluie-palmes-anime": "Rain on palm leaves", "foret-automne-anime": "Autumn forest", "arbres-rivage-anime": "Trees by the water", "personnel-local": "My photo"});
    return window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? (anglais[fond.id] || fond.nom) : fond.nom;
}
var FOCUS_ASTUCES = {
    focus: 'Range le téléphone. Une seule tâche, jusqu’à la fin du temps.',
    short: 'Lève-toi, bois de l’eau, regarde au loin.',
    long: 'Marche un peu. La pause longue arrive après tes séances de révision.'
};
var focusEtat = {
    mode: 'focus',
    restant: 25 * 60,
    total: 25 * 60,
    running: false,
    fin: 0,
    cycles: 0,
    /* série de révision : séances terminées, et série en cours ou non */
    serie: 0,
    run: false,
    pauseFinale: false,
    objectif: 0,
    transition: '',
    repriseMasquee: false,
    fond: 0,
    son: 'off',
    astuce: false
};
/* Le minuteur est gardé dans le navigateur : un rechargement ne le remet
   plus à zéro. focusEtatRestaure empêche d'écrire avant la lecture. */
var focusEtatRestaure = false;
var focusEtatSauve = '';
// Identifiant stable d'une phase, conservé à travers pauses et rechargements.
var focusStatsLancement = null;
var focusStatsDerniere = 0;
var focusTaches = [];
var focusAmbianceChoisie = [];
var focusMenuTache = null;
var focusSousCible = null;
var focusEditionTache = null;
var focusTimer = null;
var focusAudio = null;
var focusPip = null;
var focusBruit = null;
var focusTitreOrig = typeof document !== 'undefined' ? document.title : 'Studyplan';
var focusPret = false;
/* Fonds : chaque image est décodée avant d'être posée sans fondu.
   Une miniature rapide peut précéder l'image complète du même décor. */
var focusFondsPrets = {};
var focusFondsEnCours = {};
var focusFondActif = '';
var focusFondDemande = '';
var focusAccueilActif = '';
var focusFondsFile = null;
var focusFondsArret = false;

function focusAfficherEntree() {
    /* Le minuteur et la page des séances sont ouverts à tous : les deux
       entrées du menu restent visibles. */
    ['menuSeances', 'menuMinuteur'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.style.display = 'flex';
    });
}

function focusLireJson(cle, defaut) {
    try {
        var brut = localStorage.getItem(cle);
        if (!brut) return defaut;
        return JSON.parse(brut);
    } catch (e) {
        return defaut;
    }
}

/* Sauvegarde l'état du minuteur. Pendant que le chrono tourne, on garde
   l'heure de fin (et non le temps restant, qui change chaque seconde) :
   la chaîne ne change qu'à chaque vrai changement, donc peu d'écritures. */
function focusSauverEtat() {
    if (!focusEtatRestaure) return;
    var donnees = {
        mode: focusEtat.mode,
        total: focusEtat.total,
        restant: focusEtat.running ? null : focusEtat.restant,
        running: !!focusEtat.running,
        fin: focusEtat.running ? focusEtat.fin : 0,
        cycles: focusEtat.cycles,
        serie: focusEtat.serie,
        run: !!focusEtat.run,
        pauseFinale: !!focusEtat.pauseFinale,
        objectif: focusEtat.objectif,
        transition: focusEtat.transition,
        repriseMasquee: !!focusEtat.repriseMasquee,
        statsLancement: focusStatsLancement,
        date: new Date().toDateString()
    };
    var texte = JSON.stringify(donnees);
    if (texte === focusEtatSauve) return;
    focusEtatSauve = texte;
    try { localStorage.setItem('studyPlanIB_focusEtat', texte); } catch (e) {}
}

/* Relit l'état sauvegardé. Une sauvegarde d'un autre jour est écartée :
   les cycles repartent à zéro chaque jour. Si le chrono tournait et que
   sa fin est passée pendant que la page était fermée, la phase suivante
   est proposée en pause, sans annonce vocale ni son. */
function focusRestaurerEtat() {
    var donnees = focusLireJson('studyPlanIB_focusEtat', null);
    if (!donnees || typeof donnees !== 'object') return false;
    // Un chrono encore récent peut traverser minuit, y compris si la page
    // était fermée à ce moment. Les anciens états restent limités à un jour.
    var finSauvee = Number(donnees.fin);
    var phaseRecente = donnees.mode === 'focus' && donnees.running && donnees.statsLancement &&
        isFinite(finSauvee) && finSauvee > Date.now() - 12 * 3600000 && finSauvee <= Date.now() + 3 * 3600000;
    if (donnees.date !== new Date().toDateString() && !phaseRecente) {
        try { localStorage.removeItem('studyPlanIB_focusEtat'); } catch (e) {}
        return false;
    }
    if (donnees.mode !== 'focus' && donnees.mode !== 'short' && donnees.mode !== 'long') return false;
    var total = Number(donnees.total);
    if (!(total > 0)) return false;
    focusEtat.mode = donnees.mode;
    focusEtat.total = total;
    focusStatsLancement = typeof donnees.statsLancement === 'string' && donnees.statsLancement.length <= 90 ? donnees.statsLancement : null;
    focusStatsDerniere = 0;
    focusEtat.cycles = Math.max(0, Math.floor(Number(donnees.cycles) || 0));
    focusEtat.serie = Math.max(0, Math.floor(Number(donnees.serie) || 0));
    focusEtat.run = !!donnees.run;
    focusEtat.objectif = focusBorner(donnees.objectif || focusDurees().seances, focusDurees().seances, 1, 12);
    focusEtat.pauseFinale = !!donnees.pauseFinale && donnees.mode !== 'focus';
    focusEtat.transition = ['pause-annonce', 'reprise-annonce', 'attente-reprise', 'fin-annonce'].indexOf(donnees.transition) !== -1 ? donnees.transition : '';
    focusEtat.repriseMasquee = !!donnees.repriseMasquee && focusEtat.transition === 'attente-reprise';
    if (donnees.running && Number(donnees.fin) > 0) {
        focusEtat.running = true;
        focusEtat.fin = Number(donnees.fin);
        focusEtat.restant = Math.max(0, Math.round((focusEtat.fin - Date.now()) / 1000));
        if (focusEtat.restant <= 0) {
            focusStatsCheckpoint(true);
            focusEtat.running = false;
            focusEtat.fin = 0;
            focusPhaseSuivante(true);
        }
    } else {
        focusEtat.running = false;
        focusEtat.fin = 0;
        var restant = Number(donnees.restant);
        focusEtat.restant = restant > 0 ? Math.min(restant, total) : total;
    }
    return true;
}

function focusDurees() {
    var sauve = focusLireJson('studyPlanIB_focusDurees', null) || {};
    return {
        focus: focusBorner(sauve.focus, 25, 1, 180),
        short: focusBorner(sauve.short, 5, 1, 60),
        long: focusBorner(sauve.long, 15, 1, 60),
        seances: focusBorner(sauve.seances, 4, 1, 12)
    };
}

function focusBorner(valeur, defaut, min, max) {
    var n = Number(valeur);
    if (!isFinite(n)) return defaut;
    n = Math.round(n);
    if (n < min) return min;
    if (n > max) return max;
    return n;
}

function focusTexte(sec) {
    var total = Math.max(0, Number(sec) || 0);
    var m = Math.floor(total / 60);
    var s = total % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
}

function focusCharger() {
    if (focusPret) return;
    focusPret = true;
    var durees = focusDurees();
    focusEtat.total = durees.focus * 60;
    focusEtat.restant = focusEtat.total;
    var fond = focusIndexParId('lumiere');
    try {
        var choix = localStorage.getItem('studyPlanIB_focusFond');
        if (choix !== null && /^\d+$/.test(choix) && Number(choix) < FOCUS_FONDS.length) fond = Number(choix);
    } catch (e) {}
    // Un ancien choix retiré pointe vers le décor conservé, sans décaler les indices.
    if (FOCUS_FONDS[fond].remplacePar) {
        fond = focusIndexParId(FOCUS_FONDS[fond].remplacePar);
        try { localStorage.setItem('studyPlanIB_focusFond', String(fond)); } catch (e) {}
    }
    focusEtat.fond = fond;
    var tache = '';
    try { tache = localStorage.getItem('studyPlanIB_focusTache') || ''; } catch (e) {}
    var champ = document.getElementById('focusTache');
    if (champ && tache) champ.value = tache;
    focusAmbianceChoisie = focusLireJson('studyPlanIB_focusAmbiance', []);
    if (!Array.isArray(focusAmbianceChoisie)) focusAmbianceChoisie = [];
    if (typeof chronoChargerReglagesVoix === 'function') chronoChargerReglagesVoix();
    focusTaches = focusLireJson('studyPlanIB_focusTaches', []);
    if (!Array.isArray(focusTaches)) focusTaches = [];
    focusObserverVideosFond();
    focusPreparerFonds();
    focusPoserFond(focusEtat.fond, true);
    focusPersonnelInitialiser();
    focusRestaurerEtat();
    focusEtatRestaure = true;
    /* Un rechargement interrompt la lecture audio. On ne laisse jamais une
       transition bloquée : la pause démarre ou la confirmation réapparaît. */
    if (focusEtat.pauseFinale) {
        // Migration des anciennes pauses finales déjà enregistrées : elles ne
        // continuent plus automatiquement après le rechargement.
        focusEtat.running = false;
        focusEtat.fin = 0;
        focusEtat.pauseFinale = false;
        focusEtat.transition = '';
        focusChoisirMode('focus', false);
    } else if (focusEtat.transition === 'pause-annonce') {
        focusEtat.transition = '';
        focusLancerPhase();
    } else if (focusEtat.transition === 'reprise-annonce') {
        focusEtat.transition = focusEtat.run && focusEtat.objectif > 1 && focusEtat.serie < focusEtat.objectif ? 'attente-reprise' : '';
    } else if (focusEtat.transition === 'fin-annonce') {
        focusEtat.transition = ''; // l'audio interrompu n'est pas rejoué
    }
    focusSauverEtat();
    focusBrancher();
    /* un chrono qui tournait avant le rechargement repart tout seul :
       son heure de fin est gardée, il ne recommence pas à zéro */
    if (focusEtat.running) focusLancerIntervalle();
    focusPeindre();
}

function focusIndexParId(id) {
    var i;
    for (i = 0; i < FOCUS_FONDS.length; i++) {
        if (FOCUS_FONDS[i].id === id) return i;
    }
    return 0;
}

/* La page « Séance de révision du jour » : la liste, avant le minuteur. */
function focusOuvrirSeances() {
    if (typeof focusFermerMusique === 'function') { try { focusFermerMusique(); } catch (e) {} }
    focusCharger();
    focusFondsArret = false;
    /* Le minuteur cache la page des séances : on la remontre à chaque retour,
       sinon l'écran restait blanc après un premier passage sur le minuteur. */
    var accueil = document.getElementById('focusAccueil');
    if (accueil) accueil.hidden = false;
    var page = document.getElementById('focusPage');
    if (page) page.hidden = true;
    /* une série en cours garde son lien : un retour à la liste ne l'interrompt pas */
    if (!focusEtat.run) {
        focusSeanceMinuteur = null;
        try { sessionStorage.removeItem('studyPlanIB_focusSeanceEnCours'); } catch (e) {}
    }
    focusPeindreFlamme();
    focusPeindre();
    focusChoisirSeance();
    focusPeindreAccueil();
    focusAmorcerFonds();
    /* Quand une séance commence ou finit pendant que la page est ouverte,
       les boutons suivent l'heure réelle sans exiger un rechargement. */
    if (focusRafraichirSeancesTimer) clearInterval(focusRafraichirSeancesTimer);
    var signature = focusSignatureSeances();
    focusRafraichirSeancesTimer = setInterval(function () {
        var panel = document.getElementById('panelSeances');
        if (!panel || !panel.classList.contains('active')) {
            clearInterval(focusRafraichirSeancesTimer);
            focusRafraichirSeancesTimer = null;
            focusFermerChoixSeance();
            return;
        }
        var suivante = focusSignatureSeances();
        if (suivante !== signature) { signature = suivante; focusPeindreAccueil(); }
        focusActualiserChoixSeance();
    }, 10000);
}

/* La page Pomodoro : le minuteur seul. */
function focusOuvrirMinuteur() {
    if (focusRafraichirSeancesTimer) { clearInterval(focusRafraichirSeancesTimer); focusRafraichirSeancesTimer = null; }
    focusCharger();
    focusFondsArret = false;
    var accueil = document.getElementById('focusAccueil');
    if (accueil) accueil.hidden = true;
    var page = document.getElementById('focusPage');
    if (page) page.hidden = false;
    /* une série en cours (chrono lancé, même après un rechargement) garde son lien */
    if (!focusEntreeDepuisSeance && !focusEtat.run) {
        focusSeanceMinuteur = null;
        try { sessionStorage.removeItem('studyPlanIB_focusSeanceEnCours'); } catch (e) {}
    }
    focusEntreeDepuisSeance = false;
    focusPeindreFlamme();
    focusPeindre();
    focusAmorcerFonds();
}

/* Gardé pour les appels existants : ouvre le minuteur. */
function focusOuvrir() {
    focusOuvrirMinuteur();
}

// ── ACCUEIL : les séances de révision et d'exercices du jour ───────────
var focusRafraichirSeancesTimer = null;
var focusSeanceChoisie = null;
var focusSeanceMinuteur = null;
var focusEntreeDepuisSeance = false;

function focusMinutesMaintenant() {
    var d = new Date();
    return d.getHours() * 60 + d.getMinutes();
}

function focusMinutesHeure(texte) {
    if (typeof timeToMinutes === 'function') {
        var n = Number(timeToMinutes(texte));
        if (isFinite(n)) return n;
    }
    var parts = String(texte || '').split(':');
    if (parts.length < 2) return -1;
    return (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
}

function focusDureeTexte(mins) {
    var total = Math.max(0, Math.round(Number(mins) || 0));
    var h = Math.floor(total / 60);
    var m = total % 60;
    if (h > 0 && m > 0) return h + ' h ' + (m < 10 ? '0' : '') + m;
    if (h > 0) return h + ' h';
    return m + ' min';
}

/* Nombre de concentrations complètes possibles, pauses comprises. */
function focusPossibilites(minutes) {
    var d = focusDurees(), restant = Math.max(0, minutes), n = 0, utilise = 0;
    while (n < 12) {
        var pause = n ? d[focusPauseApres(n)] : 0;
        if (utilise + pause + d.focus > restant) break;
        utilise += pause + d.focus;
        n++;
    }
    return { nombre: n || (restant >= 1 ? 1 : 0),
        minutes: n ? d.focus : Math.min(d.focus, Math.floor(restant)),
        raccourcie: !n && restant >= 1 };
}
function focusMinutesDisponibles(seance) {
    var maintenant = focusMinutesMaintenant() + (new Date().getSeconds() + new Date().getMilliseconds() / 1000) / 60;
    return Math.max(0, seance.fin - Math.max(seance.debut, maintenant));
}
function focusNombrePomodoros(mins) { return focusPossibilites(mins).nombre; }
function focusPomodorosTexte(mins) {
    var p = focusPossibilites(mins);
    return p.nombre ? p.nombre + ' × ' + p.minutes + ' min' : 'moins d’une minute';
}

function focusJourIndex() {
    /* Le jour sélectionné dans le planning n'est jamais le jour de la séance. */
    if (typeof indexJourCourant === 'function') return indexJourCourant();
    return (new Date().getDay() + 6) % 7;
}

// Séances de révision et d'exercices prévues aujourd'hui dans l'emploi du temps.
function focusSeancesJour() {
    var seances = [];
    if (typeof generateDayEvents !== 'function') return seances;
    var evenements = [];
    try { evenements = generateDayEvents(focusJourIndex()) || []; } catch (e) { return seances; }
    evenements.forEach(function (ev) {
        if (!ev || !ev.startTime || !ev.endTime) return;
        var estEtude = (typeof v3IsStudyType === 'function')
            ? v3IsStudyType(ev.type)
            : (ev.type === 'study' || ev.type === 'critical' || ev.type === 'warning');
        if (!estEtude) return;
        var debut = focusMinutesHeure(ev.startTime);
        var fin = focusMinutesHeure(ev.endTime);
        // Une séance qui finit à minuit se termine à la fin de la journée.
        if (fin === 0 && debut > 0 && ev.endTime === '00:00') fin = 24 * 60;
        if (!(fin > debut)) return;
        seances.push({
            id: String(ev.id),
            titre: String(ev.title || focusTr('focus.sessionFallback', 'Séance')),
            sous: String(ev.subtitle || ''),
            // Libellés d'affichage seulement : titre et données d'origine restent intacts.
            titreAffiche: String(ev.title ? (typeof planningTitreAffiche === 'function' ? planningTitreAffiche(ev) : ev.title) : focusTr('focus.sessionFallback', 'Séance')),
            sousAffiche: String(typeof planningSousTitreAffiche === 'function' ? planningSousTitreAffiche(ev) : (ev.subtitle || '')),
            icone: ev.icon || '📚',
            debutTexte: ev.startTime,
            finTexte: ev.endTime,
            debut: debut,
            fin: fin,
            duree: fin - debut
        });
    });
    seances.sort(function (a, b) { return a.debut - b.debut; });
    return seances;
}

function focusEtatSeance(seance) {
    var maintenant = focusMinutesMaintenant();
    if (maintenant >= seance.debut && maintenant < seance.fin) return { cle: 'encours', texte: focusTr('focus.inProgress', 'En cours') };
    if (maintenant < seance.debut) return { cle: 'avenir', texte: focusTr('focus.upcoming', 'À venir') };
    return { cle: 'passee', texte: focusTr('focus.finished', 'Terminée') };
}

function focusDateTexte(index) {
    var texte = '';
    try {
        var date = new Date();
        date.setDate(date.getDate() + (index == null ? focusJourIndex() : index) - ((date.getDay() + 6) % 7));
        texte = date.toLocaleDateString(window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    } catch (e) { texte = ''; }
    if (!texte) return '';
    return texte.charAt(0).toUpperCase() + texte.slice(1);
}

function focusAjouterCarteSeance(seance) {
    var bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'focus-seance' + (focusSeanceChoisie === seance.id ? ' is-on' : '');
    bouton.dataset.seanceId = seance.id;
    var etat = focusEtatSeance(seance);
    bouton.disabled = etat.cle !== 'encours';
    if (bouton.disabled) bouton.title = focusTr('focus.slotOnly', 'Disponible uniquement pendant ce créneau');
    var icone = document.createElement('span');
    icone.className = 'focus-seance-icone';
    icone.textContent = seance.icone;
    var texte = document.createElement('span');
    texte.className = 'focus-seance-texte';
    var titre = document.createElement('strong');
    titre.className = 'focus-seance-titre';
    titre.textContent = seance.titreAffiche;
    var detail = document.createElement('span');
    detail.className = 'focus-seance-detail';
    detail.textContent = (seance.sousAffiche ? seance.sousAffiche + ' · ' : '') + seance.debutTexte + ' → ' + seance.finTexte;
    texte.appendChild(titre);
    texte.appendChild(detail);
    var droite = document.createElement('span');
    droite.className = 'focus-seance-droite';
    var duree = document.createElement('span');
    duree.className = 'focus-seance-duree';
    var disponible = focusMinutesDisponibles(seance);
    duree.textContent = (etat.cle === 'encours' ? focusDureeTexte(Math.floor(disponible)) + (window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? ' remaining' : ' restantes') : focusDureeTexte(seance.duree)) + ' · ' + focusPomodorosTexte(etat.cle === 'passee' ? 0 : disponible);
    var marque = document.createElement('span');
    marque.className = 'focus-seance-etat is-' + etat.cle;
    marque.textContent = etat.texte;
    droite.appendChild(duree);
    droite.appendChild(marque);
    bouton.appendChild(icone);
    bouton.appendChild(texte);
    bouton.appendChild(droite);
    bouton.onclick = function () {
        focusSeanceChoisie = (focusSeanceChoisie === seance.id) ? null : seance.id;
        focusPeindreAccueil();
    };
    return bouton;
}

function focusAjouterStat(valeur, nom, vert) {
    var boite = document.createElement('div');
    boite.className = 'focus-stat';
    var nombre = document.createElement('span');
    nombre.className = 'focus-stat-valeur' + (vert ? ' is-vert' : '');
    nombre.textContent = valeur;
    var libelle = document.createElement('span');
    libelle.className = 'focus-stat-nom';
    libelle.textContent = nom;
    boite.appendChild(nombre);
    boite.appendChild(libelle);
    return boite;
}

function focusPeindreAccueil() {
    var liste = document.getElementById('focusAccueilListe');
    if (!liste) return;
    var seances = focusSeancesJour();
    focusChoisirSeance();

    var fond = document.getElementById('focusAccueilFond');
    if (fond) focusFondAccueil((FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0]).src);
    if (typeof accueilPeindreFonds === 'function') accueilPeindreFonds();

    var bonjour = document.getElementById('focusAccueilBonjour');
    if (bonjour) {
        var heure = new Date().getHours();
        var mot = heure < 18 ? focusTr('focus.hello', 'Bonjour') : focusTr('focus.evening', 'Bonsoir');
        var nom = (typeof userName !== 'undefined' && userName) ? String(userName) : '';
        bonjour.textContent = mot + (nom ? ' ' + nom : '');
    }

    var total = 0;
    var pomodoros = 0;
    seances.forEach(function (s) {
        var disponible = focusMinutesDisponibles(s);
        total += Math.floor(disponible);
        pomodoros += focusNombrePomodoros(disponible);
    });

    var stats = document.getElementById('focusAccueilStats');
    if (stats) {
        stats.innerHTML = '';
        stats.appendChild(focusAjouterStat(String(seances.length), seances.length > 1 ? focusTr('focus.sessionMany', 'séances') : focusTr('focus.sessionOne', 'séance'), false));
        stats.appendChild(focusAjouterStat(focusDureeTexte(total), focusTr('focus.available', 'disponibles'), false));
        stats.appendChild(focusAjouterStat(String(pomodoros), focusTr('focus.possibleSessions', 'sessions possibles'), true));
    }

    liste.innerHTML = '';
    if (!seances.length) {
        var vide = document.createElement('p');
        vide.className = 'focus-accueil-vide';
        vide.textContent = focusTr('focus.noSessions', "Aucune séance de révision ou d'exercices n'est prévue aujourd'hui. Ajoute une séance dans ton emploi du temps.");
        liste.appendChild(vide);
    } else {
        seances.forEach(function (s) { liste.appendChild(focusAjouterCarteSeance(s)); });
    }

    var note = document.getElementById('focusAccueilNote');
    if (note) {
        var choisie = null;
        seances.forEach(function (s) { if (s.id === focusSeanceChoisie) choisie = s; });
        if (choisie) note.textContent = focusTr('focus.activeSession', 'Séance en cours : « {title} » de {start} à {end}.', { title: choisie.titreAffiche, start: choisie.debutTexte, end: choisie.finTexte });
        else if (seances.length) note.textContent = focusTr('focus.noneActive', 'Aucune séance en cours. Les séances passées ou à venir ne peuvent pas être lancées.');
        else note.textContent = focusTr('focus.noneAvailable', 'Aucune séance ne peut être lancée pour le moment.');
        var continuer = document.getElementById('focusAccueilContinuer');
        if (continuer) continuer.disabled = !choisie || focusEtatSeance(choisie).cle !== 'encours';
    }
}

function focusSignatureSeances() {
    return new Date().toDateString() + '|' + JSON.stringify(focusDurees()) + '|' + focusSeancesJour().map(function (s) {
        return [s.id, s.titreAffiche, s.sousAffiche, s.debut, s.fin, focusEtatSeance(s).cle, Math.floor(focusMinutesDisponibles(s))].join(':');
    }).join('|');
}

/* Seule une séance qui a commencé et n'est pas finie est sélectionnable. */
function focusChoisirSeance() {
    var seances = focusSeancesJour().filter(function (s) { return focusEtatSeance(s).cle === 'encours'; });
    if (seances.some(function (s) { return s.id === focusSeanceChoisie; })) return;
    focusSeanceChoisie = seances.length ? seances[0].id : null;
}

// De la liste au minuteur : une nouvelle étape dans l'historique, donc le
// bouton retour du navigateur ramène d'abord sur la séance de révision.
var focusChoixSeanceEnCours = null;
function focusSeanceActualisee(id, date) {
    if (date !== new Date().toDateString()) return null;
    return focusSeancesJour().filter(function (s) { return s.id === id && focusEtatSeance(s).cle === 'encours'; })[0] || null;
}
function focusActualiserChoixSeance() {
    var dialog = document.getElementById('focusChoixSeance');
    if (!dialog || !dialog.open || !focusChoixSeanceEnCours) return;
    var s = focusSeanceActualisee(focusChoixSeanceEnCours.id, focusChoixSeanceEnCours.date);
    var p = s ? focusPossibilites(focusMinutesDisponibles(s)) : { nombre: 0 };
    var champ = document.getElementById('focusChoixNombre');
    var detail = document.getElementById('focusChoixDetail');
    var ligne = document.getElementById('focusChoixLigne');
    var bouton = document.getElementById('focusChoixLancer');
    if (!p.nombre) {
        detail.textContent = focusTr('focus.slotTooShort', 'Ce créneau ne permet plus de lancer une minute complète. Reviens aux séances pour choisir un autre créneau.');
        ligne.hidden = true; bouton.disabled = true; return;
    }
    bouton.disabled = false;
    ligne.hidden = p.raccourcie || p.nombre === 1;
    champ.max = String(p.nombre);
    if (!champ.value || Number(champ.value) > p.nombre) champ.value = String(p.nombre);
    if (p.raccourcie) detail.textContent = focusTr('focus.shortSession', 'Il reste peu de temps : une séance de {minutes} min est possible.', {minutes: p.minutes});
    else if (p.nombre === 1) detail.textContent = focusTr('focus.onePossible', 'Une séance de {minutes} min est possible dans le temps restant.', {minutes: p.minutes});
    else detail.textContent = focusTr('focus.manyPossible', 'Jusqu’à {count} séances de {minutes} min sont possibles, pauses comprises.', {count: p.nombre, minutes: p.minutes});
}
function focusFermerChoixSeance() {
    var dialog = document.getElementById('focusChoixSeance');
    if (dialog && dialog.open) dialog.close();
    focusChoixSeanceEnCours = null;
}
function focusEntrerPiece(libre) {
    if (libre) return;
    focusChoisirSeance();
    var choisie = focusSeancesJour().filter(function (s) {
        return s.id === focusSeanceChoisie && focusEtatSeance(s).cle === 'encours';
    })[0];
    if (!choisie) { focusPeindreAccueil(); return; }
    // Retour à un minuteur existant : ne jamais le remplacer ni le réinitialiser.
    if (focusEtat.running || focusEtat.transition || focusEtat.run) {
        focusEntreeDepuisSeance = true;
        if (typeof memoireAller === 'function') memoireAller('pomodoro');
        else if (typeof navigateTo === 'function') navigateTo('pomodoro');
        if (!focusEtat.running && !focusEtat.transition) focusBasculer();
        return;
    }
    focusChoixSeanceEnCours = { id: choisie.id, date: new Date().toDateString() };
    var dialog = document.getElementById('focusChoixSeance');
    document.getElementById('focusChoixNombre').value = '';
    dialog.showModal();
    focusActualiserChoixSeance();
}
function focusConfirmerChoixSeance() {
    if (!focusChoixSeanceEnCours) return;
    var choisie = focusSeanceActualisee(focusChoixSeanceEnCours.id, focusChoixSeanceEnCours.date);
    var p = choisie ? focusPossibilites(focusMinutesDisponibles(choisie)) : { nombre: 0 };
    var nombre = Number(document.getElementById('focusChoixNombre').value);
    if (!p.nombre || !Number.isInteger(nombre) || nombre < 1 || nombre > p.nombre) {
        focusActualiserChoixSeance(); return;
    }
    // Un autre minuteur a pu démarrer pendant l'ouverture du dialogue.
    if (focusEtat.running || focusEtat.transition || focusEtat.run) { focusFermerChoixSeance(); return; }
    focusFermerChoixSeance();
    var champ = document.getElementById('focusTache');
    var objectif = champ && champ.value.trim() ? champ.value.trim() : choisie.titre;
    focusValiderSeance(choisie, objectif, nombre, p.minutes);
}
function focusValiderSeance(choisie, objectif, nombre, minutes) {
    if (!focusSeanceActualisee(choisie.id, new Date().toDateString())) { focusPeindreAccueil(); return; }
    focusSeanceMinuteur = { id: choisie.id, debut: choisie.debut, fin: choisie.fin, date: new Date().toDateString() };
    focusEntreeDepuisSeance = true;
    try { sessionStorage.setItem('studyPlanIB_focusSeanceEnCours', JSON.stringify(focusSeanceMinuteur)); } catch (e) {}
    var champ = document.getElementById('focusTache');
    if (champ) { champ.value = objectif; focusMemoriserObjectif(); }
    focusChoisirMode('focus', false);
    focusEtat.total = minutes * 60;
    focusEtat.restant = focusEtat.total;
    focusEtat.run = true;
    focusEtat.serie = 0;
    focusEtat.objectif = nombre;
    focusPeindre();
    if (typeof memoireAller === 'function') memoireAller('pomodoro');
    else if (typeof navigateTo === 'function') navigateTo('pomodoro');
    else focusOuvrirMinuteur();
    if (!focusEtat.running && !focusEtat.transition) focusBasculer();
}

function focusDecoderImage(src, suite) {
    if (!src) {
        if (suite) suite(false);
        return;
    }
    if (focusFondsPrets[src]) {
        if (suite) suite(true);
        return;
    }
    /* Une image demandée simultanément par les deux pages ou par le
       préchargement n'est téléchargée et décodée qu'une seule fois. */
    if (focusFondsEnCours[src]) {
        if (suite) focusFondsEnCours[src].push(suite);
        return;
    }
    focusFondsEnCours[src] = suite ? [suite] : [];
    var img = new Image();
    var fait = false;
    var finir = function (ok) {
        if (fait) return;
        fait = true;
        if (ok) focusFondsPrets[src] = img;
        var suites = focusFondsEnCours[src] || [];
        delete focusFondsEnCours[src];
        suites.forEach(function (rappel) { try { rappel(!!ok); } catch (e) {} });
    };
    img.onload = function () {
        if (img.decode) img.decode().then(function () { finir(true); }, function () { finir(true); });
        else finir(true);
    };
    img.onerror = function () { finir(false); };
    img.src = src;
}

function focusAmorcageUtile() {
    try {
        if (typeof navigator === 'undefined') return true;
        var reseau = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (!reseau) return true;
        if (reseau.saveData) return false;
        var type = String(reseau.effectiveType || '');
        return type !== 'slow-2g' && type !== '2g' && type !== '3g';
    } catch (e) {
        return true;
    }
}

/* Prépare les images en avance, une par une, pour que le clic soit instantané. */
function focusAmorcerFonds() {
    if (focusFondsFile || focusFondsArret || !focusAmorcageUtile()) return;
    var ordre = [];
    var i;
    for (i = 0; i < FOCUS_FONDS.length; i++) ordre.push((focusEtat.fond + i) % FOCUS_FONDS.length);
    var rang = 0;
    var suivant = function () {
        if (rang >= ordre.length) {
            focusFondsFile = null;
            return;
        }
        var fond = FOCUS_FONDS[ordre[rang]];
        rang += 1;
        if (!fond || fond.precharger === false || focusFondsPrets[fond.src]) {
            suivant();
            return;
        }
        focusFondsFile = setTimeout(function () {
            focusFondsFile = null;
            focusDecoderImage(fond.src, suivant);
        }, 200);
    };
    suivant();
}

function focusArreterFonds() {
    focusFondsArret = true;
    if (focusFondsFile) {
        clearTimeout(focusFondsFile);
        focusFondsFile = null;
    }
}

function focusPeindreCalque(el, src) {
    if (!el || !src) return;
    el.style.backgroundImage = 'url("' + src + '")';
    el.style.backgroundPosition = 'center center';
    el.style.backgroundSize = 'cover';
    el.style.backgroundRepeat = 'no-repeat';
}

/* Change le décor sans fondu ni fond transparent : une miniature décodée
   précède si possible l'image complète, sans écraser un choix plus récent. */
function focusFondPage(src) {
    if (!src) return;
    if (src === focusFondActif) {
        focusFondDemande = '';
        /* Annule aussi l'aperçu provisoire d'un autre choix. */
        focusPeindreCalque(document.getElementById('focusBg'), src);
        focusPeindreFonds();
        return;
    }
    var bg = document.getElementById('focusBg');
    if (!bg) {
        focusFondActif = src;
        return;
    }
    focusFondDemande = src;
    focusPeindreFonds();
    /* La petite image déjà visible dans la galerie donne un retour rapide,
       tout en gardant l'ancien décor jusqu'à ce qu'elle soit décodée. */
    var fond = FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0];
    if (fond.mini && fond.mini !== src) focusDecoderImage(fond.mini, function (ok) {
        if (ok && focusFondDemande === src && (FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0]).src === src) focusPeindreCalque(bg, fond.mini);
    });
    focusDecoderImage(src, function (ok) {
        /* Un décodage plus ancien ne doit pas écraser le dernier choix. */
        if ((FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0]).src !== src) return;
        focusFondDemande = '';
        focusPeindreFonds();
        if (!ok) return;
        /* L'image est déjà décodée : le navigateur la peint dans la même image
           (au sens écran), sans passer par l'ancienne. */
        focusPeindreCalque(bg, src);
        focusFondActif = src;
        focusPipMaj();
    });
}

function focusFondAccueil(src) {
    var el = document.getElementById('focusAccueilFond');
    if (!el || !src) return;
    if (focusAccueilActif === src) { focusPeindreCalque(el, src); return; }
    var fond = FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0];
    if (fond.mini && fond.mini !== src) focusDecoderImage(fond.mini, function (ok) {
        if (ok && focusAccueilActif !== src && (FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0]).src === src) focusPeindreCalque(el, fond.mini);
    });
    focusDecoderImage(src, function (ok) {
        if (!ok || (FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0]).src !== src) return;
        focusAccueilActif = src;
        focusPeindreCalque(el, src);
    });
}

/* En cas d'autoplay refusé, de réseau coupé ou de chargement trop long, ne
   pas laisser une image fixe sans explication. Le bouton fournit aussi un
   vrai geste utilisateur aux navigateurs qui exigent une interaction. */
function focusVideoRetirerAide(panel) {
    if (!panel) return;
    var aide = panel.querySelector('.focus-video-reessayer');
    if (aide) aide.remove();
}
function focusVideoAide(video, texte) {
    if (!video.isConnected) return;
    var panel = video.closest('.app-panel');
    if (!panel) return;
    var aide = panel.querySelector('.focus-video-reessayer');
    if (!aide) {
        aide = document.createElement('button');
        aide.type = 'button';
        aide.className = 'focus-video-reessayer';
        aide.onclick = function () { focusVideoLancer(video, true); };
        panel.appendChild(aide);
    }
    aide.dataset.videoUnavailable = texte === 'Décor animé indisponible — réessayer' ? 'oui' : 'non';
    aide.textContent = aide.dataset.videoUnavailable === 'oui' ? focusTr('focus.videoUnavailable', 'Décor animé indisponible — réessayer') : focusTr('focus.videoPaused', 'Décor animé en pause — réessayer');
}
/* La 4K agrandie est réservée aux grands écrans et aux bonnes connexions ;
   le mobile et les réseaux limités reçoivent une version plus légère. */
function focusVideoSource(fond) {
    if (!fond.videoLeger) return fond.video;
    var connexion = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if ((connexion && (connexion.saveData || (connexion.downlink && connexion.downlink < 5))) || window.innerWidth <= 768) return fond.videoLeger;
    var pixels = (window.screen && window.screen.width || window.innerWidth) * (window.devicePixelRatio || 1);
    if (fond.video4k && pixels >= 3000 && (!connexion || !connexion.downlink || connexion.downlink >= 15)) return fond.video4k;
    return fond.video;
}

function focusVideoLancer(video, reessai) {
    if (!video || !video.isConnected) return;
    if (reessai && video.error) video.load();
    video.muted = true;
    try {
        var source = video.getAttribute('src');
        var lecture = video.play();
        if (lecture && lecture.catch) lecture.catch(function (err) {
            if (!video.isConnected || source !== video.getAttribute('src') || (err && err.name === 'AbortError')) return;
            focusVideoAide(video, 'Décor animé en pause — réessayer');
        });
    } catch (e) { focusVideoAide(video, 'Décor animé en pause — réessayer'); }
}

/* Le poster reste visible tant que la vidéo ne joue pas (chargement, hors ligne,
   navigateur incompatible). Une seule vidéo tourne, uniquement sur la page
   visible ; elle est muette, sans commandes, et boucle indépendamment du chrono. */
function focusSynchroniserVideosFond() {
    var fond = FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0];
    [
        { panneau: 'panelPomodoro', page: 'focusPage', calque: 'focusBg' },
        { panneau: 'panelSeances', page: 'focusAccueil', calque: 'focusAccueilFond' }
    ].forEach(function (cible) {
        var panel = document.getElementById(cible.panneau);
        var page = document.getElementById(cible.page);
        var calque = document.getElementById(cible.calque);
        if (!calque) return;
        var video = calque.querySelector('.focus-fond-video');
        var visible = !!fond.video && !!panel && panel.classList.contains('active') &&
            !!page && !page.hidden && !document.hidden;
        if (!visible) {
            if (video) {
                focusVideoRetirerAide(panel);
                video.pause();
                video.removeAttribute('src');
                video.load();
                video.remove();
            }
            return;
        }
        if (video && video.getAttribute('data-fond') === fond.id) return;
        if (video) { focusVideoRetirerAide(panel); video.pause(); video.remove(); }
        video = document.createElement('video');
        video.className = 'focus-fond-video';
        video.setAttribute('data-fond', fond.id);
        video.muted = true;
        video.defaultMuted = true;
        video.loop = true;
        video.autoplay = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.poster = fond.src;
        video.setAttribute('playsinline', '');
        video.setAttribute('aria-hidden', 'true');
        video.setAttribute('tabindex', '-1');
        var attente;
        function passerPlusLeger() {
            if (!video.isConnected) return false;
            var source = video.getAttribute('src');
            var suivante = source === fond.video4k ? fond.video : (source === fond.video ? fond.videoLeger : null);
            if (!suivante) return false;
            var temps = video.currentTime || 0;
            video.pause(); video.src = suivante;
            video.addEventListener('loadedmetadata', function reprendrePosition() {
                if (video.getAttribute('src') !== suivante) return;
                try { if (temps > 0 && temps < video.duration) video.currentTime = temps; } catch (e) {}
            }, { once: true });
            video.load(); surveillerAttente(); focusVideoLancer(video, false);
            return true;
        }
        function surveillerAttente() {
            clearTimeout(attente);
            attente = setTimeout(function () {
                if (video.isConnected && (video.paused || video.readyState < 3)) {
                    // Le poster reste visible pendant le chargement : pas de
                    // message de relance pour une simple attente réseau.
                    passerPlusLeger();
                }
            }, 5000);
        }
        var mesureVideo;
        video.addEventListener('playing', function () {
            clearTimeout(attente);
            video.classList.add('is-visible');
            focusVideoRetirerAide(panel);
            clearTimeout(mesureVideo);
            if (fond.videoLeger && video.getVideoPlaybackQuality) {
                var avant = video.getVideoPlaybackQuality();
                mesureVideo = setTimeout(function () {
                    if (!video.isConnected || video.paused) return;
                    var apres = video.getVideoPlaybackQuality();
                    var total = apres.totalVideoFrames - avant.totalVideoFrames;
                    var perdu = apres.droppedVideoFrames - avant.droppedVideoFrames;
                    if (total >= 45 && perdu / total > 0.3) passerPlusLeger();
                }, 6000);
            }
        });
        video.addEventListener('waiting', surveillerAttente);
        video.addEventListener('error', function () {
            clearTimeout(attente);
            video.classList.remove('is-visible');
            if (!passerPlusLeger()) focusVideoAide(video, 'Décor animé indisponible — réessayer');
        });
        video.src = focusVideoSource(fond);
        calque.appendChild(video);
        surveillerAttente();
        focusVideoLancer(video, false);
    });
}

function focusObserverVideosFond() {
    if (focusObserverVideosFond.pret) return;
    focusObserverVideosFond.pret = true;
    if (typeof MutationObserver === 'function') {
        var observateur = new MutationObserver(focusSynchroniserVideosFond);
        ['panelPomodoro', 'panelSeances'].forEach(function (id) {
            var panneau = document.getElementById(id);
            if (panneau) observateur.observe(panneau, { attributes: true, attributeFilter: ['class'] });
        });
    }
    document.addEventListener('visibilitychange', function () {
        focusSynchroniserVideosFond();
        focusPipMaj();
    });
    window.addEventListener('online', function () {
        var video = document.querySelector('.app-panel.active .focus-fond-video');
        if (video && (video.paused || video.error)) focusVideoLancer(video, true);
    });
}

function focusPreparerFonds() {
    var bande = document.getElementById('focusFonds');
    if (bande && !bande.childNodes.length) {
        FOCUS_FONDS.forEach(function (fond, i) {
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'focus-vignette';
            btn.hidden = !!fond.masque; // conserve les indices des galeries historiques
            btn.setAttribute('aria-label', focusNomFond(fond));
            btn.style.backgroundImage = 'url("' + (fond.mini || fond.src) + '")';
            btn.style.backgroundPosition = 'center center';
            btn.style.backgroundSize = 'cover';
            btn.style.backgroundRepeat = 'no-repeat';
            var amorcer = function () { focusDecoderImage(fond.src); };
            btn.onclick = function () { focusPoserFond(i); };
            btn.onmouseenter = amorcer;
            btn.onfocus = amorcer;
            btn.ontouchstart = amorcer;
            bande.appendChild(btn);
        });
    }
    focusAmorcerFonds();
}

/* Le second paramètre reste accepté ; les images sont posées après décodage
   sans jamais créer de trou transparent dans le décor. */
function focusPoserFond(index, immediat) {
    if (index < 0 || index >= FOCUS_FONDS.length) return;
    if (FOCUS_FONDS[index].remplacePar) index = focusIndexParId(FOCUS_FONDS[index].remplacePar);
    focusEtat.fond = index;
    var fond = FOCUS_FONDS[index];
    // Le voile flou de l'accueil rendait les photos personnelles peu nettes,
    // alors que le fichier lui-même est conservé sans compression.
    var accueil = document.getElementById('focusAccueil');
    if (accueil) accueil.classList.toggle('focus-photo-personnelle', fond.id === 'personnel-local');
    if (fond.id === 'personnel-local') {
        try { localStorage.setItem('studyPlanIB_themePersonnelActif', '1'); } catch (e) {}
    } else {
        if (!immediat) {
            focusPersonnelSelectionRevision++;
            try { localStorage.removeItem('studyPlanIB_themePersonnelActif'); } catch (e) {}
        }
        // L'initialisation et la réception distante ne constituent pas un nouveau choix.
        if (!immediat) {
            if (typeof syncFocusCourant === 'function') syncFocusCourant();
            try { localStorage.setItem('studyPlanIB_focusFond', String(index)); } catch (e) {}
            if (typeof syncFocusNotifier === 'function') syncFocusNotifier();
        }
    }
    focusPersonnelPeindre();
    focusPeindreFonds();
    focusFondPage(fond.src);
    focusFondAccueil(fond.src);
    focusSynchroniserVideosFond();
    focusPipMaj();
}

function focusChoisirMode(mode, enchainement) {
    if (mode !== 'focus' && mode !== 'short' && mode !== 'long') return;
    focusStatsCheckpoint(true);
    focusStatsLancement = null;
    focusStatsDerniere = 0;
    if (enchainement !== false && focusEtat.transition) focusAnnulerTransition();
    if (!enchainement && focusEtat.running && focusEtat.mode !== mode) focusPause();
    // Un choix manuel ouvre une nouvelle phase ; il ne prolonge pas une fin de série.
    if (enchainement !== false) focusEtat.pauseFinale = false;
    focusEtat.mode = mode;
    var minutes = focusDurees()[mode];
    focusEtat.total = minutes * 60;
    focusEtat.restant = focusEtat.total;
    if (enchainement && focusEtat.running) focusEtat.fin = Date.now() + focusEtat.restant * 1000;
    focusPeindre();
    if (enchainement !== false) {
        var statut = document.getElementById('focusModeStatut');
        if (statut) statut.textContent = mode === 'focus' ? focusTr('focus.selectedFocus', 'Concentration sélectionnée') : mode === 'short' ? focusTr('focus.selectedShort', 'Pause courte sélectionnée') : focusTr('focus.selectedLong', 'Pause longue sélectionnée');
    }
}

/* Le lancement existe immédiatement ; son temps réel augmente en cours de phase. */
function focusCompterLancement() {
    if (typeof statsEnregistrer !== 'function') return;
    if (focusEtat.mode === 'focus' && focusEtat.restant >= focusEtat.total && !focusStatsLancement) {
        focusStatsLancement = statsEnregistrer({ k: 'lance' });
        focusStatsDerniere = 0;
    }
}

function focusStatsCheckpoint(force) {
    if (window.compteRestaurationEnCours || !focusStatsLancement || focusEtat.mode !== 'focus' || typeof statsActualiserLancement !== 'function') return;
    var restant = focusEtat.running && focusEtat.fin ? Math.max(0, (focusEtat.fin - Date.now()) / 1000) : focusEtat.restant;
    var ecoule = Math.max(0, Math.min(focusEtat.total, Math.floor(focusEtat.total - restant)));
    if (!force && ecoule < focusStatsDerniere + 30) return;
    var finIntervalle = focusEtat.running && focusEtat.fin ? Math.min(Date.now(), focusEtat.fin) : Date.now();
    statsActualiserLancement(focusStatsLancement, ecoule, finIntervalle);
    focusStatsDerniere = Math.max(focusStatsDerniere, ecoule);
}

var focusAutoriserRepriseConfirmee = false;
function focusBasculer() {
    var panel = document.getElementById('panelPomodoro');
    if (!panel || !panel.classList.contains('active')) return;
    focusCharger();
    if (focusEtat.transition === 'attente-reprise') { focusConfirmerReprise(); return; }
    if (focusEtat.transition) return; /* ne pas couper l'annonce en cours */
    if (focusEtat.running) {
        focusPause();
        return;
    }
    if (!focusAutoriserRepriseConfirmee && focusEtat.mode === 'focus' && focusSeanceMinuteur &&
        (focusSeanceMinuteur.date !== new Date().toDateString() ||
         focusMinutesMaintenant() < focusSeanceMinuteur.debut ||
         focusMinutesMaintenant() >= focusSeanceMinuteur.fin)) {
        focusSeanceMinuteur = null;
        focusEtat.run = false;
        focusEtat.serie = 0;
        try { sessionStorage.removeItem('studyPlanIB_focusSeanceEnCours'); } catch (e) {}
        if (typeof memoireAller === 'function') memoireAller('seances');
        else if (typeof navigateTo === 'function') navigateTo('seances');
        return;
    }
    if (focusEtat.restant <= 0) focusEtat.restant = focusEtat.total;
    /* une série (compteurs) commence à la première concentration lancée ;
       l'enchaînement automatique, lui, n'existe que pour une séance de révision */
    if (focusEtat.mode === 'focus' && !focusEtat.run) {
        focusEtat.run = true;
        focusEtat.serie = 0;
        focusEtat.objectif = focusDurees().seances;
    }
    focusCompterLancement();
    focusEtat.running = true;
    focusEtat.fin = Date.now() + focusEtat.restant * 1000;
    focusLancerIntervalle();
    focusInitAudio();
    /* la musique d'ambiance que la pause avait arrêtée revient pour ce
       temps de concentration, pas avant */
    if (focusEtat.mode === 'focus' && typeof chronoRendreMusique === 'function') {
        try { chronoRendreMusique(); } catch (e) {}
    }
    /* le geste de départ autorise le son : les morceaux de la fin de
       séance se chargent maintenant, pas au moment de parler */
    if (typeof chronoVoixPreparer === 'function') {
        try { chronoVoixPreparer([focusDurees().short, focusDurees().long]); } catch (e) {}
    }
    focusPeindre();
}

function focusPause() {
    if (focusEtat.running) {
        focusEtat.restant = Math.max(0, Math.round((focusEtat.fin - Date.now()) / 1000));
    }
    focusStatsCheckpoint(true);
    focusEtat.running = false;
    focusStopIntervalle();
    focusTitre();
    focusPeindre();
}

function focusRecommencer() {
    if (focusEtat.transition) focusAnnulerTransition();
    focusPause();
    focusStatsLancement = null;
    focusStatsDerniere = 0;
    focusEtat.restant = focusDurees()[focusEtat.mode] * 60;
    focusEtat.total = focusEtat.restant;
    focusPeindre();
}

/* Lors d'un changement de propriétaire, ni le chrono ni sa fin ne peuvent
   rejoindre le journal du nouveau compte, y compris après un rechargement. */
function focusIsolerCompte() {
    focusAnnulerTransition();
    focusStopIntervalle();
    focusEtat.running = false;
    focusEtat.fin = 0;
    focusEtat.mode = 'focus';
    focusEtat.total = focusDurees().focus * 60;
    focusEtat.restant = focusEtat.total;
    focusEtat.cycles = 0;
    focusEtat.objectif = 0;
    focusStatsLancement = null;
    focusStatsDerniere = 0;
    focusSeanceMinuteur = null;
    focusEtatSauve = '';
    try { localStorage.removeItem('studyPlanIB_focusEtat'); sessionStorage.removeItem('studyPlanIB_focusSeanceEnCours'); } catch (e) {}
    if (focusEtatRestaure) focusPeindre();
}

/* Les callbacks audio ne peuvent agir après une action manuelle. */
var focusTransitionGeneration = 0;
function focusAnnulerTransition() {
    ++focusTransitionGeneration;
    if (typeof chronoInterrompreAnnonce === 'function') chronoInterrompreAnnonce(false);
    focusEtat.transition = '';
    focusEtat.repriseMasquee = false;
    focusEtat.run = false;
    focusEtat.serie = 0;
    focusEtat.pauseFinale = false;
}

/* Garde la fenêtre juste au-dessus des outils, y compris en plein écran et
   lorsque la barre se replie sur téléphone. Hors minuteur, position normale. */
function focusPlacerReprise() {
    var panel = document.getElementById('panelPomodoro');
    var page = document.getElementById('focusPage');
    var pied = page && page.querySelector ? page.querySelector('.focus-bottom') : null;
    var bas = null;
    if (panel && panel.classList.contains('active') && page && !page.hidden && pied && pied.getBoundingClientRect) {
        var rect = pied.getBoundingClientRect();
        if (rect.height > 0 && rect.top >= 0 && rect.top < window.innerHeight) {
            bas = Math.ceil(window.innerHeight - rect.top + 12);
        }
    }
    ['focusReprise', 'focusRepriseRappel'].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el || !el.style || !el.style.setProperty) return;
        if (bas === null) el.style.removeProperty('--focus-reprise-bas');
        else el.style.setProperty('--focus-reprise-bas', bas + 'px');
    });
}

function focusPeindreReprise() {
    var fenetre = document.getElementById('focusReprise');
    var rappel = document.getElementById('focusRepriseRappel');
    /* Hors plein écran, la fenêtre suit le minuteur sur tout le site. En
       plein écran, les éléments hors de ce sous-arbre ne sont pas rendus,
       quel que soit leur z-index : les placer DANS le panneau agrandi. */
    var pleinEcran = document.fullscreenElement || document.webkitFullscreenElement;
    var panel = document.getElementById('panelPomodoro');
    var cible = pleinEcran === panel ? panel : document.body;
    if (cible && cible.appendChild) {
        if (fenetre && fenetre.parentNode !== cible) cible.appendChild(fenetre);
        if (rappel && rappel.parentNode !== cible) cible.appendChild(rappel);
    }
    var attend = focusEtat.transition === 'attente-reprise';
    if (fenetre) fenetre.hidden = !attend || focusEtat.repriseMasquee;
    if (rappel) rappel.hidden = !attend || !focusEtat.repriseMasquee;
    focusPlacerReprise();
    if (!attend) return;
    var total = focusEtat.objectif || focusDurees().seances;
    var numero = Math.min(total, focusEtat.serie + 1);
    var compte = document.getElementById('focusRepriseCompte');
    if (compte) compte.textContent = focusTr('focus.resumeCount', 'Séance {number} sur {total}', {number: numero, total: total});
    var barres = document.getElementById('focusRepriseBarres');
    if (barres) {
        barres.innerHTML = '';
        for (var i = 0; i < total; i++) {
            var barre = document.createElement('i');
            if (i < numero) barre.className = 'is-on';
            barres.appendChild(barre);
        }
    }
}
function focusReporterReprise() {
    if (focusEtat.transition !== 'attente-reprise') return;
    focusEtat.repriseMasquee = true;
    focusPeindre();
    var rappel = document.getElementById('focusRepriseRappel');
    if (rappel && rappel.focus) rappel.focus();
}
function focusMontrerReprise() {
    if (focusEtat.transition !== 'attente-reprise') return;
    focusEtat.repriseMasquee = false;
    focusPeindre();
    var bouton = document.querySelector('#focusReprise .focus-reprise-oui');
    if (bouton && bouton.focus) bouton.focus();
}
function focusConfirmerReprise() {
    if (focusEtat.transition !== 'attente-reprise') return;
    var panel = document.getElementById('panelPomodoro');
    if (panel && !panel.classList.contains('active')) {
        if (typeof memoireAller === 'function') memoireAller('pomodoro');
        else if (typeof navigateTo === 'function') navigateTo('pomodoro');
        if (!panel.classList.contains('active')) return;
    }
    focusEtat.transition = '';
    focusEtat.repriseMasquee = false;
    focusPeindre();
    /* Le créneau a pu expirer pendant une pause ou une attente volontaire.
       Une série déjà commencée reste reprenable sur confirmation explicite. */
    focusAutoriserRepriseConfirmee = true;
    try { focusBasculer(); } finally { focusAutoriserRepriseConfirmee = false; }
}

/* Une série de révision est en cours : le type de pause reste celui prévu. */
function focusEnchainementSeance() {
    return !!(focusEtat.run && focusSeanceMinuteur);
}

/* Lance la phase en cours (sa durée) tout de suite. */
function focusLancerPhase() {
    focusEtat.running = true;
    focusEtat.fin = Date.now() + focusEtat.restant * 1000;
    focusLancerIntervalle();
}

/* Arrête la série sans lancer de pause. Un changement de réglage pendant
   une annonce invalide son callback avant d'annoncer la fin de série. */
function focusTerminerSerie(silencieux) {
    var uneSeance = (focusEtat.objectif || focusDurees().seances) === 1;
    var generation = ++focusTransitionGeneration;
    if (typeof chronoInterrompreAnnonce === 'function') chronoInterrompreAnnonce(false);
    focusEtat.running = false;
    focusEtat.fin = 0;
    focusStopIntervalle();
    focusEtat.run = false;
    focusEtat.pauseFinale = false;
    focusEtat.repriseMasquee = false;
    focusChoisirMode('focus', false);
    focusEtat.transition = 'fin-annonce';
    focusPeindre();
    function terminer() {
        if (generation !== focusTransitionGeneration || focusEtat.transition !== 'fin-annonce') return;
        focusEtat.transition = '';
        focusPeindre();
    }
    if (silencieux) terminer();
    else if (typeof chronoAnnoncerFinSerie === 'function') chronoAnnoncerFinSerie(terminer, uneSeance);
    else { focusBip(1); setTimeout(terminer, 800); }
}

function focusPhaseSuivante(silencieux) {
    var fini = focusEtat.mode;
    focusStatsCheckpoint(true);
    if (typeof statsEnregistrer === 'function') {
        statsEnregistrer({ k: fini, m: Math.round(focusEtat.total / 60),
            lien: fini === 'focus' ? focusStatsLancement : null,
            u: fini === 'focus' && focusStatsLancement ? focusStatsLancement + ':fin' : null,
            s: fini === 'focus' && focusSeanceMinuteur ? focusSeanceMinuteur.id : null });
    }
    focusEtat.running = false;
    focusEtat.fin = 0;
    focusStopIntervalle();
    var chaine = focusEnchainementSeance();
    var generation = ++focusTransitionGeneration;

    if (fini === 'focus') {
        focusEtat.cycles += 1;
        var serieEnCours = focusEtat.run;
        var objectif = focusEtat.objectif || focusDurees().seances;
        if (serieEnCours) focusEtat.serie += 1;
        if (serieEnCours && focusEtat.serie >= objectif) {
            focusTerminerSerie(silencieux);
        } else {
            var modePause = chaine ? focusPauseApres(focusEtat.serie) :
                (focusEtat.cycles % objectif === 0 ? 'long' : 'short');
            var minutesPause = focusDurees()[modePause];
            focusChoisirMode(modePause, false);
            focusEtat.pauseFinale = false;
            focusEtat.transition = 'pause-annonce';
            focusEtat.repriseMasquee = false;
            focusPeindre();
            function demarrerPause() {
                if (generation !== focusTransitionGeneration || focusEtat.transition !== 'pause-annonce') return;
                focusEtat.transition = '';
                focusLancerPhase();
                focusPeindre();
            }
            if (silencieux) demarrerPause();
            else if (typeof chronoAnnoncerPause === 'function') chronoAnnoncerPause(minutesPause, demarrerPause, false);
            else { focusBip(2); setTimeout(demarrerPause, 800); }
        }
    } else {
        var pauseFinale = focusEtat.pauseFinale;
        focusEtat.pauseFinale = false;
        focusChoisirMode('focus', false);
        focusEtat.transition = 'reprise-annonce';
        focusEtat.repriseMasquee = false;
        focusPeindre();
        function reprisePrete() {
            if (generation !== focusTransitionGeneration || focusEtat.transition !== 'reprise-annonce') return;
            // L'objectif a pu changer pendant la voix de reprise.
            var demander = focusEtat.run && focusEtat.serie < focusEtat.objectif && !pauseFinale;
            focusEtat.transition = demander ? 'attente-reprise' : '';
            focusPeindre();
            if (!demander && !pauseFinale && !focusEtat.run && !silencieux &&
                typeof focusLireReglages === 'function' && focusLireReglages().auto &&
                typeof focusDemarrerEnchainement === 'function') focusDemarrerEnchainement();
        }
        if (silencieux) reprisePrete();
        else if (pauseFinale) { focusBip(1); reprisePrete(); }
        else if (typeof chronoAnnoncerReprise === 'function') chronoAnnoncerReprise(reprisePrete);
        else { focusBip(1); setTimeout(reprisePrete, 800); }
    }
    focusTitre();
    if (!silencieux && typeof focusNotifierFin === 'function') focusNotifierFin(fini);
}

function focusTick() {
    if (!focusEtat.running) {
        focusStopIntervalle();
        return;
    }
    var rem = Math.max(0, Math.round((focusEtat.fin - Date.now()) / 1000));
    focusEtat.restant = rem;
    focusStatsCheckpoint();
    if (rem <= 0) focusPhaseSuivante();
    focusPeindre();
}

if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', function () { focusStatsCheckpoint(true); });
}

function focusLancerIntervalle() {
    if (focusTimer) return;
    focusTimer = setInterval(focusTick, 250);
}

function focusStopIntervalle() {
    if (!focusTimer) return;
    clearInterval(focusTimer);
    focusTimer = null;
}

function focusPeindre() {
    var time = document.getElementById('focusTime');
    if (time) time.textContent = focusTexte(focusEtat.restant);
    ['focus', 'short', 'long'].forEach(function (mode) {
        var btn = document.getElementById(mode === 'focus' ? 'focusModeFocus' : mode === 'short' ? 'focusModeShort' : 'focusModeLong');
        if (btn) { btn.classList.toggle('is-on', focusEtat.mode === mode); btn.setAttribute('aria-pressed', String(focusEtat.mode === mode)); }
    });
    var iconePlay = document.getElementById('focusIconPlay');
    var iconePause = document.getElementById('focusIconPause');
    if (iconePlay) iconePlay.style.display = focusEtat.running ? 'none' : 'block';
    if (iconePause) iconePause.style.display = focusEtat.running ? 'block' : 'none';
    var bouton = document.getElementById('focusPlay');
    if (bouton) bouton.setAttribute('aria-label', focusEtat.running ? focusTr('focus.pause', 'Pause') : focusTr('focus.start', 'Démarrer'));
    var astuce = document.getElementById('focusAstuce');
    var ampoule = document.getElementById('focusBtnAstuce');
    if (astuce) {
        astuce.hidden = !focusEtat.astuce;
        astuce.textContent = focusTr(focusEtat.mode === 'short' ? 'focus.tipShort' : focusEtat.mode === 'long' ? 'focus.tipLong' : 'focus.tipFocus', FOCUS_ASTUCES[focusEtat.mode] || '');
    }
    if (ampoule) ampoule.classList.toggle('is-on', !!focusEtat.astuce);
    focusPeindreFonds();
    focusTitre();
    focusPipMaj();
    if (typeof focusPeindreCompteur === 'function') focusPeindreCompteur();
    focusPeindreReprise();
    if (typeof planningMinuteurEntete === 'function') planningMinuteurEntete();
    focusSauverEtat();
    /* style d'affichage, police, heure et citation : js/pages/pomodoro-parametres.js */
    if (typeof focusPeindreParametres === 'function') focusPeindreParametres();
}

function focusPeindreFonds() {
    var vignettes = document.querySelectorAll('#focusFonds .focus-vignette');
    vignettes.forEach(function (btn, i) {
        var fond = FOCUS_FONDS[i];
        var enAttente = !!fond && fond.src === focusFondDemande && fond.src !== focusFondActif;
        btn.classList.toggle('is-on', i === focusEtat.fond);
        btn.classList.toggle('is-chargement', enAttente);
        if (enAttente) btn.setAttribute('aria-busy', 'true');
        else btn.removeAttribute('aria-busy');
    });
}

function focusTitre() {
    if (typeof document === 'undefined') return;
    if (focusEtat.running) document.title = focusTexte(focusEtat.restant) + ' · focus';
    else if (document.title.indexOf(' · focus') !== -1) document.title = focusTitreOrig;
}

function focusPeindreFlamme() {
    var el = document.getElementById('focusFlamme');
    if (!el) return;
    var n = 0;
    try { n = parseInt(localStorage.getItem('studyPlanIB_flamme') || '0', 10) || 0; } catch (e) {}
    if (typeof boiteFlammes === 'function') n = boiteFlammes();
    el.textContent = String(n);
}

function focusBasculerTaches() {
    if (typeof focusFermerMusique === 'function') { try { focusFermerMusique(); } catch (e) {} }
    focusFermer('focusReglages');
    focusFermer('focusFonds');
    focusFermer('focusSons');
    var panneau = document.getElementById('focusTaches');
    if (!panneau) return;
    panneau.hidden = !panneau.hidden;
    if (panneau.hidden) {
        focusMenuTache = null;
        focusSousCible = null;
        focusEditionTache = null;
        focusAdapterClavier();
    }
    var bouton = document.getElementById('focusBtnTaches');
    if (bouton) bouton.classList.toggle('is-on', !panneau.hidden);
    if (!panneau.hidden) focusPeindreTaches();
}

function focusBasculerReglages() {
    focusFermer('focusTaches');
    focusFermer('focusFonds');
    focusFermer('focusSons');
    var panneau = document.getElementById('focusReglages');
    if (!panneau) return;
    if (panneau.hidden) focusRemplirDurees();
    panneau.hidden = !panneau.hidden;
}

function focusBasculerFonds() {
    focusFermer('focusTaches');
    focusFermer('focusReglages');
    focusFermer('focusSons');
    var bande = document.getElementById('focusFonds');
    if (!bande) return;
    focusPreparerFonds();
    bande.hidden = !bande.hidden;
    focusPeindreFonds();
}

function focusBasculerAstuce() {
    focusEtat.astuce = !focusEtat.astuce;
    focusPeindre();
}

function focusFermer(id) {
    var el = document.getElementById(id);
    if (el) el.hidden = true;
    if (id === 'focusTaches') {
        focusEditionTache = null;
        focusAdapterClavier();
        var bouton = document.getElementById('focusBtnTaches');
        if (bouton) bouton.classList.remove('is-on');
    }
}

function focusAjouterDepuisBouton() {
    var champ = document.getElementById('focusNouvelle');
    if (!champ) return;
    focusAjouterTache({ preventDefault: function () {} });
}

function focusAjouterTache(event) {
    if (event) event.preventDefault();
    var champ = document.getElementById('focusNouvelle');
    var texte = champ ? champ.value.trim() : '';
    if (!texte) return false;
    focusTaches.push({ id: Date.now(), texte: texte, fait: false });
    if (champ) champ.value = '';
    focusSauverTaches();
    var objectif = document.getElementById('focusTache');
    var ecranSalon = document.getElementById('salonEcran');
    // Dans le Pomodoro personnel, la tâche qu'on vient d'ajouter devient
    // immédiatement l'objectif affiché. La séance et le salon gardent leur comportement.
    if (objectif && (!objectif.value.trim() || (!focusSeanceMinuteur && (!ecranSalon || ecranSalon.hidden)))) objectif.value = texte;
    focusMemoriserObjectif();
    focusPeindreTaches();
    return false;
}

function focusTacheParId(id) {
    var i, j, sous;
    for (i = 0; i < focusTaches.length; i++) {
        if (focusTaches[i] && focusTaches[i].id === id) return focusTaches[i];
        sous = focusSousTaches(focusTaches[i]);
        for (j = 0; j < sous.length; j++) {
            if (sous[j] && sous[j].id === id) return sous[j];
        }
    }
    return null;
}

function focusSousTaches(tache) {
    if (!tache) return [];
    if (!Array.isArray(tache.sous)) tache.sous = [];
    return tache.sous;
}

function focusNouvelId() {
    return Date.now() + Math.floor(Math.random() * 100000);
}

function focusCocherTache(id) {
    var tache = focusTacheParId(id);
    if (tache) tache.fait = !tache.fait;
    if (tache && typeof statsEnregistrer === 'function') {
        if (tache.fait) statsEnregistrer({ k: 'tache', id: tache.id });
        else if (typeof statsRetirerTache === 'function') statsRetirerTache(tache.id);
    }
    focusSauverTaches();
    focusPeindreTaches();
}

function focusChoisirTache(id) {
    var trouve = focusTacheParId(id);
    var champ = document.getElementById('focusTache');
    if (trouve && champ) {
        champ.value = trouve.texte;
        focusMemoriserObjectif();
    }
}

function focusSauverTaches() {
    if (typeof syncFocusCourant === 'function') syncFocusCourant();
    try { localStorage.setItem('studyPlanIB_focusTaches', JSON.stringify(focusTaches.slice(-40))); } catch (e) {}
    if (typeof syncFocusNotifier === 'function') syncFocusNotifier();
}

function focusPeindreTaches() {
    var liste = document.getElementById('focusListe');
    if (!liste) return;
    liste.innerHTML = '';
    if (!focusTaches.length) return;
    focusTaches.forEach(function (tache) {
        liste.appendChild(focusLigneTache(tache, null));
    });
}

function focusBoutonTache(tache, parent) {
    var bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'focus-tache-menu' + (focusMenuTache === tache.id ? ' is-on' : '');
    bouton.setAttribute('aria-label', 'Options');
    bouton.setAttribute('aria-haspopup', 'menu');
    bouton.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>';
    bouton.onclick = function (event) {
        if (event) { event.preventDefault(); event.stopPropagation(); }
        focusMenuTache = focusMenuTache === tache.id ? null : tache.id;
        focusSousCible = null;
        focusEditionTache = null;
        focusPeindreTaches();
    };
    return bouton;
}

function focusOptionTache(action, libelle, icone, danger, tache, parent) {
    var bouton = document.createElement('button');
    bouton.type = 'button';
    bouton.className = 'focus-menu-item' + (danger ? ' is-danger' : '');
    bouton.setAttribute('role', 'menuitem');
    bouton.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + icone + '</svg><span>' + libelle + '</span>';
    bouton.onclick = function (event) {
        if (event) { event.preventDefault(); event.stopPropagation(); }
        focusActionTache(action, tache, parent);
    };
    return bouton;
}

function focusOptionsTache(tache, parent) {
    var menu = document.createElement('div');
    menu.className = 'focus-menu';
    menu.setAttribute('role', 'menu');
    if (!parent) {
        menu.appendChild(focusOptionTache('sous', focusTr('focus.addSubtask', 'Ajouter une sous-tâche'), '<path d="M12 5v14M5 12h14"/>', false, tache, parent));
    }
    menu.appendChild(focusOptionTache('modifier', focusTr('focus.edit', 'Modifier'), '<path d="M4 20l4-.8L19 8.2 15.8 5 4.8 16zM13.8 7l3.2 3.2"/>', false, tache, parent));
    menu.appendChild(focusOptionTache('dupliquer', focusTr('focus.duplicate', 'Dupliquer'), '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5h10"/>', false, tache, parent));
    menu.appendChild(focusOptionTache('supprimer', parent ? focusTr('focus.deleteSubtask', 'Supprimer la sous-tâche') : focusTr('focus.deleteTask', 'Supprimer la tâche'), '<path d="M6 6l12 12M18 6 6 18"/>', true, tache, parent));
    return menu;
}

function focusActionTache(action, tache, parent) {
    var cible = parent ? focusSousTaches(parent) : focusTaches;
    var index = cible.indexOf(tache);
    if (action === 'modifier') {
        focusMenuTache = null;
        focusSousCible = null;
        focusEditionTache = tache.id;
        focusPeindreTaches();
        var edition = document.querySelector('#focusListe .focus-edition-tache input');
        if (edition) {
            // Ne pas provoquer un saut immédiat avant le défilement animé.
            try { edition.focus({ preventScroll: true }); } catch (e) { edition.focus(); }
            edition.select();
            var formulaire = edition.closest('.focus-edition-tache');
            if (formulaire) requestAnimationFrame(function () {
                if (!formulaire.isConnected || focusEditionTache !== tache.id) return;
                var reduire = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                formulaire.scrollIntoView({ behavior: reduire ? 'instant' : 'smooth', block: 'nearest', inline: 'nearest' });
            });
        }
        return;
    }
    if (action === 'sous') {
        focusMenuTache = null;
        focusSousCible = tache.id;
        focusPeindreTaches();
        var champ = document.querySelector('#focusListe .focus-sous-form input');
        if (champ) champ.focus();
        return;
    }
    if (action === 'dupliquer' && index !== -1) {
        var copie = { id: focusNouvelId(), texte: tache.texte, fait: false, sous: [] };
        focusSousTaches(tache).forEach(function (sous) {
            copie.sous.push({ id: focusNouvelId(), texte: sous.texte, fait: false });
        });
        cible.splice(index + 1, 0, copie);
    } else if (action === 'supprimer' && index !== -1) {
        cible.splice(index, 1);
    }
    focusMenuTache = null;
    focusSousCible = null;
    focusSauverTaches();
    focusPeindreTaches();
}

function focusAjouterSousTache(event, id) {
    if (event) event.preventDefault();
    var tache = focusTacheParId(id);
    var champ = document.querySelector('#focusListe .focus-sous-form input');
    var texte = champ ? champ.value.trim() : '';
    if (!tache || !texte) return false;
    focusSousTaches(tache).push({ id: focusNouvelId(), texte: texte, fait: false });
    focusSousCible = id;
    focusSauverTaches();
    focusPeindreTaches();
    var suivant = document.querySelector('#focusListe .focus-sous-form input');
    if (suivant) suivant.focus();
    return false;
}

function focusLigneTache(tache, parent) {
    var li = document.createElement('li');
    li.dataset.tacheId = String(tache.id);
    var ligne = document.createElement('div');
    ligne.className = 'focus-ligne' + (parent ? ' is-sous' : '');
    var check = document.createElement('button');
    check.type = 'button';
    check.className = 'focus-check' + (tache.fait ? ' is-on' : '');
    check.setAttribute('aria-label', focusTr('focus.mark', 'Marquer'));
    check.textContent = tache.fait ? '✓' : '';
    check.onclick = function () { focusCocherTache(tache.id); };
    var nom = document.createElement('button');
    nom.type = 'button';
    nom.className = 'focus-tache' + (tache.fait ? ' is-fait' : '');
    nom.textContent = tache.texte;
    nom.onclick = function () { focusChoisirTache(tache.id); };
    var modifier = document.createElement('button');
    modifier.type = 'button';
    modifier.className = 'focus-tache-menu focus-tache-modifier';
    modifier.setAttribute('aria-label', parent ? focusTr('focus.editSubtaskLabel', 'Modifier la sous-tâche') : focusTr('focus.editTaskLabel', 'Modifier la tâche'));
    modifier.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-.8L19 8.2 15.8 5 4.8 16zM13.8 7l3.2 3.2"/></svg>';
    modifier.onclick = function (event) {
        if (event) { event.preventDefault(); event.stopPropagation(); }
        focusActionTache('modifier', tache, parent);
    };
    ligne.appendChild(check);
    ligne.appendChild(nom);
    ligne.appendChild(modifier);
    ligne.appendChild(focusBoutonTache(tache, parent));
    li.appendChild(ligne);
    if (focusMenuTache === tache.id) li.appendChild(focusOptionsTache(tache, parent));
    if (focusEditionTache === tache.id) {
        var edition = document.createElement('form');
        edition.className = 'focus-edition-tache';
        var champEdition = document.createElement('input');
        champEdition.type = 'text';
        champEdition.maxLength = 120;
        champEdition.value = tache.texte;
        champEdition.setAttribute('aria-label', parent ? focusTr('focus.editSubtaskLabel', 'Modifier la sous-tâche') : focusTr('focus.editTaskLabel', 'Modifier la tâche'));
        champEdition.autocomplete = 'off';
        var erreur = document.createElement('p');
        erreur.className = 'focus-edition-erreur';
        erreur.setAttribute('role', 'alert');
        var actions = document.createElement('div');
        actions.className = 'focus-edition-actions';
        var enregistrer = document.createElement('button');
        enregistrer.type = 'submit'; enregistrer.textContent = focusTr('focus.save', 'Enregistrer');
        var annuler = document.createElement('button');
        annuler.type = 'button'; annuler.textContent = focusTr('focus.cancel', 'Annuler');
        function fermerEdition() {
            focusEditionTache = null;
            focusPeindreTaches();
            var retour = Array.from(document.querySelectorAll('#focusListe li')).find(function (el) {
                return el.dataset.tacheId === String(tache.id);
            });
            var bouton = retour && retour.querySelector(':scope > .focus-ligne .focus-tache-modifier');
            if (bouton) bouton.focus();
        }
        annuler.onclick = fermerEdition;
        edition.onkeydown = function (event) {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); fermerEdition(); }
        };
        edition.onsubmit = function (event) {
            event.preventDefault();
            var texte = champEdition.value.trim();
            var actuelle = focusTacheParId(tache.id);
            if (!texte) { erreur.textContent = focusTr('focus.emptyTaskName', 'Écris un nom pour la tâche.'); champEdition.focus(); return false; }
            if (!actuelle) { fermerEdition(); return false; }
            var ancien = actuelle.texte;
            actuelle.texte = texte;
            var objectif = document.getElementById('focusTache');
            if (objectif && objectif.value === ancien) { objectif.value = texte; focusMemoriserObjectif(); }
            focusSauverTaches();
            fermerEdition();
            return false;
        };
        actions.appendChild(enregistrer); actions.appendChild(annuler);
        edition.appendChild(champEdition); edition.appendChild(erreur); edition.appendChild(actions);
        li.appendChild(edition);
    }
    if (!parent) {
        var sous = focusSousTaches(tache);
        if (sous.length) {
            var ul = document.createElement('ul');
            ul.className = 'focus-sous';
            sous.forEach(function (item) {
                ul.appendChild(focusLigneTache(item, tache));
            });
            li.appendChild(ul);
        }
        if (focusSousCible === tache.id) {
            var form = document.createElement('form');
            form.className = 'focus-sous-form';
            form.onsubmit = function (event) { return focusAjouterSousTache(event, tache.id); };
            var champ = document.createElement('input');
            champ.type = 'text';
            champ.maxLength = 120;
            champ.placeholder = focusTr('focus.newSubtask', 'Nouvelle sous-tâche');
            champ.setAttribute('aria-label', focusTr('focus.newSubtask', 'Nouvelle sous-tâche'));
            champ.autocomplete = 'off';
            form.appendChild(champ);
            li.appendChild(form);
            setTimeout(function () { champ.focus(); }, 0);
        }
    }
    return li;
}

function focusRemplirDurees() {
    var durees = focusDurees();
    var focus = document.getElementById('focusDureeFocus');
    var courte = document.getElementById('focusDureeShort');
    var longue = document.getElementById('focusDureeLong');
    if (focus) focus.value = String(durees.focus);
    if (courte) courte.value = String(durees.short);
    if (longue) longue.value = String(durees.long);
    focusPeindreSeances(durees.seances);
}

/* Texte de la question : rappelle le nombre choisi. */
function focusPeindreSeances(n) {
    var champ = document.getElementById('focusDureeSeances');
    var nombre = focusBorner(n === undefined ? (champ && champ.value) : n, 4, 1, 12);
    if (champ && champ.value !== String(nombre)) champ.value = String(nombre);
}

/* Boutons − et + : un pas à la fois, entre 1 et 12. */
function focusAjusterSeances(pas) {
    var champ = document.getElementById('focusDureeSeances');
    if (!champ) return;
    champ.value = String(focusBorner(Number(champ.value) + pas, 4, 1, 12));
    focusSauverDurees();
}

function focusSauverDurees() {
    var anciennes = focusDurees();
    var durees = {
        focus: focusBorner(document.getElementById('focusDureeFocus') && document.getElementById('focusDureeFocus').value, 25, 1, 180),
        short: focusBorner(document.getElementById('focusDureeShort') && document.getElementById('focusDureeShort').value, 5, 1, 60),
        long: focusBorner(document.getElementById('focusDureeLong') && document.getElementById('focusDureeLong').value, 15, 1, 60),
        seances: focusBorner(document.getElementById('focusDureeSeances') && document.getElementById('focusDureeSeances').value, 4, 1, 12)
    };
    if (typeof syncFocusCourant === 'function') syncFocusCourant();
    try { localStorage.setItem('studyPlanIB_focusDurees', JSON.stringify(durees)); } catch (e) {}
    if (typeof syncFocusNotifier === 'function') syncFocusNotifier();
    focusPeindreSeances(durees.seances);
    if (typeof chronoVoixPreparer === 'function') {
        try { chronoVoixPreparer([durees.short, durees.long]); } catch (e) {}
    }
    if (focusEtat.run) {
        focusEtat.objectif = durees.seances;
        // Si les séances déjà achevées suffisent, une pause en cours ou une
        // reprise en attente n'a plus lieu d'être. Une concentration déjà
        // commencée reste cependant intacte jusqu'à sa fin.
        var entreSeances = focusEtat.mode !== 'focus' ||
            focusEtat.transition === 'reprise-annonce' || focusEtat.transition === 'attente-reprise';
        if (entreSeances && focusEtat.serie >= focusEtat.objectif) {
            focusTerminerSerie(false);
            return;
        }
    }
    if (!focusEtat.running && !focusEtat.transition && anciennes[focusEtat.mode] !== durees[focusEtat.mode]) {
        focusEtat.total = durees[focusEtat.mode] * 60;
        focusEtat.restant = focusEtat.total;
    }
    focusPeindre(); // conserve aussi l'objectif actualisé au rechargement
}

function focusMemoriserObjectif() {
    var champ = document.getElementById('focusTache');
    try { localStorage.setItem('studyPlanIB_focusTache', champ ? champ.value.trim() : ''); } catch (e) {}
}

function focusMaison() {
    focusSortirPleinEcran();
    focusArreterSon();
    focusArreterFonds();
    focusFermerPip();
    focusFermer('focusTaches');
    focusFermer('focusReglages');
    focusFermer('focusFonds');
    focusFermer('focusSons');
    /* Le bouton maison du minuteur ramène au planning. */
    if (typeof memoireAller === 'function') memoireAller('planning');
    else if (typeof navigateTo === 'function') navigateTo('planning');
}

function focusFondAbsolu() {
    var src = focusFondActif;
    if (!src) {
        var fond = FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0];
        src = fond && fond.src ? fond.src : '';
    }
    try { return new URL(src, location.href).href; } catch (e) { return src; }
}

function focusPipHtml() {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Studyplan</title><style>' +
        'html,body{margin:0;height:100%;background:#111;color:#fff;font-family:Inter,system-ui,sans-serif;user-select:none;caret-color:transparent;overflow:hidden;}' +
        '.scene{position:relative;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#111 center/cover no-repeat;}' +
        '.pip-video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;}' +
        '.time,#pipPlay,.coin{position:relative;z-index:1}' +
        '.pip-video-reessayer{position:absolute;z-index:2;left:50%;bottom:.4rem;transform:translateX(-50%);width:auto;height:auto;min-height:32px;margin:0;padding:.35rem .55rem;font:600 .7rem system-ui;background:#173f2e;border-radius:.5rem;white-space:nowrap}' +
        '.time{margin:0;font-size:clamp(2.6rem,17vw,5.2rem);font-weight:800;letter-spacing:-.045em;line-height:.9;text-shadow:0 2px 18px rgba(0,0,0,.35);}' +
        'button{margin-top:.7rem;width:2.7rem;height:2.45rem;border-radius:.65rem;border:1px solid rgba(255,255,255,.18);background:rgba(8,12,20,.55);color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;}' +
        'button:hover{background:#10b981;border-color:#059669;}' +
        '.coin{position:absolute;right:.85rem;bottom:.65rem;display:flex;flex-direction:column;align-items:flex-end;gap:.28rem;}' +
        '.dots{display:flex;gap:.28rem;}' +
        '.dots i{width:.32rem;height:.32rem;border-radius:50%;background:#fff;display:block;}' +
        '</style></head><body><div class="scene" id="pipScene">' +
        '<p class="time" id="pipTime">25:00</p>' +
        '<button type="button" id="pipPlay" aria-label="Démarrer">' +
        '<svg class="pip-ico-play" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg>' +
        '<svg class="pip-ico-pause" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" style="display:none"><rect x="6" y="5" width="4.2" height="14" rx="1"/><rect x="13.8" y="5" width="4.2" height="14" rx="1"/></svg>' +
        '</button><span class="coin"><svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="#f59e0b" d="M13 2 3.5 13.5h7.2L9.2 22 20.5 9.8h-7.2L13 2z"/></svg>' +
        '<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></span></div></body></html>';
}

function focusPipPeindreBouton(bouton) {
    if (!bouton) return;
    var enCours = !!focusEtat.running;
    var play = bouton.querySelector('.pip-ico-play');
    var pause = bouton.querySelector('.pip-ico-pause');
    if (play) play.style.display = enCours ? 'none' : 'block';
    if (pause) pause.style.display = enCours ? 'block' : 'none';
    bouton.setAttribute('aria-label', enCours ? focusTr('focus.pause', 'Pause') : focusTr('focus.start', 'Démarrer'));
}

/* Le petit écran possède son propre lecteur : la vidéo de la page principale
   peut être arrêtée lorsque son onglet est masqué, sans figer celle du PiP. */
function focusPipVideo(scene, fond, actif) {
    if (!scene) return;
    var video = scene.querySelector('.pip-video');
    var aide = scene.querySelector('.pip-video-reessayer');
    if (!actif || !fond || !fond.video) {
        if (aide) aide.remove();
        if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); }
        return;
    }
    if (video && video.getAttribute('data-fond') === fond.id) return;
    if (aide) aide.remove();
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); video.remove(); }
    var doc = scene.ownerDocument;
    video = doc.createElement('video');
    video.className = 'pip-video';
    video.setAttribute('data-fond', fond.id);
    video.setAttribute('aria-hidden', 'true');
    video.setAttribute('playsinline', '');
    video.setAttribute('tabindex', '-1');
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true; video.preload = 'auto';
    try { video.poster = new URL(fond.src, location.href).href; } catch (e) { video.poster = fond.src; }
    // Le petit écran n'a pas besoin de télécharger la variante 4K.
    var source = fond.videoLeger || fond.video;
    try { source = new URL(source, location.href).href; } catch (e) {}
    function masquerAide() { var n = scene.querySelector('.pip-video-reessayer'); if (n) n.remove(); }
    function proposerReessai() {
        if (!video.isConnected || scene.querySelector('.pip-video-reessayer')) return;
        var bouton = doc.createElement('button');
        bouton.type = 'button'; bouton.className = 'pip-video-reessayer';
        bouton.textContent = focusTr('focus.pipVideoPaused', 'Vidéo en pause · Réessayer');
        bouton.onclick = function () { if (video.error) video.load(); lire(); };
        scene.appendChild(bouton);
    }
    function lire() {
        try {
            var lecture = video.play();
            if (lecture && lecture.catch) lecture.catch(function (e) {
                if (!e || e.name !== 'AbortError') proposerReessai();
            });
        } catch (e) { proposerReessai(); }
    }
    var attente = setTimeout(function () {
        if (video.isConnected && (video.paused || video.readyState < 3)) proposerReessai();
    }, 10000);
    video.addEventListener('playing', function () { clearTimeout(attente); masquerAide(); });
    video.addEventListener('error', function () { clearTimeout(attente); proposerReessai(); });
    video.src = source;
    scene.insertBefore(video, scene.firstChild);
    lire();
}

function focusPipMaj() {
    var temps = focusTexte(focusEtat.restant);
    var fond = 'url("' + focusFondAbsolu() + '")';
    var decor = FOCUS_FONDS[focusEtat.fond] || FOCUS_FONDS[0];
    var localTemps = document.getElementById('focusPipTemps');
    var localScene = document.getElementById('focusPipScene');
    if (localTemps) localTemps.textContent = temps;
    if (localScene) {
        localScene.style.backgroundImage = fond;
        localScene.style.backgroundPosition = 'center center';
        localScene.style.backgroundSize = 'cover';
        var local = document.getElementById('focusPipLocal');
        focusPipVideo(localScene, decor, !!local && !local.hidden && !document.hidden);
    }
    focusPipPeindreBouton(document.getElementById('focusPipPlay'));
    if (!focusPip || focusPip.closed) return;
    try {
        var doc = focusPip.document;
        var el = doc.getElementById('pipTime');
        var scene = doc.getElementById('pipScene');
        if (el) el.textContent = temps;
        if (scene) {
            scene.style.backgroundImage = fond;
            scene.style.backgroundPosition = 'center center';
            scene.style.backgroundSize = 'cover';
            focusPipVideo(scene, decor, true);
        }
        focusPipPeindreBouton(doc.getElementById('pipPlay'));
    } catch (e) {}
}

function focusPeindrePipBouton() {
    var bouton = document.getElementById('focusBtnPip');
    var ouvert = (focusPip && !focusPip.closed) || (function () {
        var local = document.getElementById('focusPipLocal');
        return local && !local.hidden;
    })();
    if (bouton) bouton.classList.toggle('is-on', !!ouvert);
}

function focusFermerPip() {
    var local = document.getElementById('focusPipLocal');
    if (local) local.hidden = true;
    focusPipVideo(document.getElementById('focusPipScene'), null, false);
    if (focusPip && !focusPip.closed) {
        try { focusPip.close(); } catch (e) {}
    }
    focusPip = null;
    focusPeindrePipBouton();
}

function focusOuvrirPipLocal() {
    var local = document.getElementById('focusPipLocal');
    if (!local) return;
    local.hidden = false;
    focusPipMaj();
    focusPeindrePipBouton();
}

function focusImageDansImage() {
    var local = document.getElementById('focusPipLocal');
    if ((focusPip && !focusPip.closed) || (local && !local.hidden)) {
        focusFermerPip();
        return;
    }
    if (window.documentPictureInPicture && documentPictureInPicture.requestWindow) {
        documentPictureInPicture.requestWindow({ width: 384, height: 216 }).then(function (win) {
            focusPip = win;
            win.document.open();
            win.document.write(focusPipHtml());
            win.document.close();
            var play = win.document.getElementById('pipPlay');
            if (play) play.onclick = function () { focusBasculer(); };
            win.addEventListener('pagehide', function () {
                focusPipVideo(win.document.getElementById('pipScene'), null, false);
                focusPip = null;
                focusPeindrePipBouton();
            });
            focusPipMaj();
            focusPeindrePipBouton();
        }).catch(function () { focusOuvrirPipLocal(); });
        return;
    }
    focusOuvrirPipLocal();
}

function focusPleinEcran() {
    var el = document.getElementById('panelPomodoro');
    if (!el) return;
    var actif = document.fullscreenElement || document.webkitFullscreenElement;
    if (actif) {
        focusSortirPleinEcran();
        return;
    }
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
        try { req.call(el); } catch (e) {}
    }
}

function focusSortirPleinEcran() {
    var sortir = document.exitFullscreen || document.webkitExitFullscreen;
    if ((document.fullscreenElement || document.webkitFullscreenElement) && sortir) {
        try { sortir.call(document); } catch (e) {}
    }
}

var FOCUS_SONS = [
    { id: 'pluie', nom: 'Pluie', icone: '☂️', groupe: 'nature', fichier: 'audio/pomodoro/pluie.mp3?v=20261017h' },
    { id: 'ocean', nom: 'Océan', icone: '🌊', groupe: 'nature', fichier: 'audio/pomodoro/ocean.mp3?v=20261017h' },
    { id: 'cafe', nom: 'Café animé', icone: '☕', groupe: 'ville', fichier: 'audio/pomodoro/cafe.mp3?v=20261017h' },
    { id: 'train', nom: 'Train', icone: '🚆', groupe: 'ville', fichier: 'audio/pomodoro/train.mp3?v=20261017k' },
    { id: 'bibliotheque', nom: 'Bibliothèque', icone: '📚', groupe: 'ville', fichier: 'audio/pomodoro/bibliotheque.mp3?v=20261017j' },
    { id: 'matin', nom: 'Matin en ville', icone: '🚕', groupe: 'ville', fichier: 'audio/pomodoro/matin.mp3?v=20261017h' },
    { id: 'orage', nom: 'Orage', icone: '⛈️', groupe: 'nature', fichier: 'audio/pomodoro/orage.mp3?v=20261017j' },
    { id: 'piano', nom: 'Piano', icone: '🎹', groupe: 'ville', fichier: 'audio/pomodoro/piano.mp3?v=20261017h' },
    { id: 'vent', nom: 'Vent', icone: '🌬️', groupe: 'nature', fichier: 'audio/pomodoro/vent.mp3?v=20261017h' },
    { id: 'gamma', nom: 'Binaural gamma', icone: '😵', groupe: 'concentration', fichier: 'audio/pomodoro/gamma.mp3?v=20261017h' },
    { id: 'concentration', nom: 'Concentration', icone: '🧑‍💻', groupe: 'concentration', fichier: 'audio/pomodoro/concentration.mp3?v=20261017k' },
    { id: 'opera-1', nom: 'Opera 1', icone: '🎼', groupe: 'concentration', fichier: 'audio/pomodoro/opera-1.mp3?v=202612' },
    { id: 'opera-2', nom: 'Opera 2', icone: '🎻', groupe: 'concentration', fichier: 'audio/pomodoro/opera-2.mp3?v=202612' }
];
// Les identifiants des sons et des listes restent inchangés.
function focusNomSon(son) {
    var anglais = { pluie: 'Rain', ocean: 'Ocean', cafe: 'Busy café', train: 'Train', bibliotheque: 'Library', matin: 'City morning', orage: 'Thunderstorm', piano: 'Piano', vent: 'Wind', gamma: 'Binaural gamma', concentration: 'Focus' };
    return window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? (anglais[son.id] || son.nom) : son.nom;
}
var focusLecteurs = {};
var focusSonAmorce = null;
var focusVolumes = {};
var focusListeEdition = null;

function focusSonParId(id) {
    var i;
    for (i = 0; i < FOCUS_SONS.length; i++) {
        if (FOCUS_SONS[i].id === id) return FOCUS_SONS[i];
    }
    return null;
}

function focusVolume(id) {
    if (focusVolumes[id] == null) {
        var v = 0.55;
        try {
            var lu = parseFloat(localStorage.getItem('studyPlanIB_focusVol_' + id));
            if (isFinite(lu)) v = lu;
        } catch (e) {}
        focusVolumes[id] = Math.min(1, Math.max(0, v));
    }
    return focusVolumes[id];
}

function focusSauverVolume(id) {
    if (typeof syncFocusCourant === 'function') syncFocusCourant();
    try { localStorage.setItem('studyPlanIB_focusVol_' + id, String(focusVolumes[id])); } catch (e) {}
    if (typeof syncFocusNotifier === 'function') syncFocusNotifier();
}

function focusLireListes() {
    var listes = focusLireJson('studyPlanIB_focusListes', []);
    return Array.isArray(listes) ? listes : [];
}

function focusSauverListes(listes) {
    try { localStorage.setItem('studyPlanIB_focusListes', JSON.stringify(listes.slice(0, 24))); } catch (e) {}
}

function focusSonActif(id) {
    var audio = focusLecteurs[id];
    return !!(audio && !audio.paused);
}

/* Ne prépare que le son que l'élève survole, touche ou atteint au clavier.
   Aucun son ne démarre sans clic et les réseaux économes sont respectés. */
function focusPrechargerSon(id) {
    if (!focusAmorcageUtile() || focusLecteurs[id] || (focusSonAmorce && focusSonAmorce.id === id)) return;
    var son = focusSonParId(id);
    if (!son) return;
    if (focusSonAmorce) {
        try { focusSonAmorce.audio.removeAttribute('src'); focusSonAmorce.audio.load(); } catch (e) {}
    }
    var audio = new Audio();
    audio.preload = 'metadata';
    audio.src = son.fichier;
    focusSonAmorce = { id: id, audio: audio };
    audio.load();
}

function focusLireSon(id) {
    if (typeof chronoAnnonceEnCours !== 'undefined' && chronoAnnonceEnCours) {
        if (typeof chronoMettreSonEnAttente === 'function') chronoMettreSonEnAttente(id);
        return;
    }
    var son = focusSonParId(id);
    if (!son) return;
    if (!focusLecteurs[id]) {
        var audio = focusSonAmorce && focusSonAmorce.id === id ? focusSonAmorce.audio : new Audio(son.fichier);
        if (focusSonAmorce && focusSonAmorce.id === id) focusSonAmorce = null;
        audio.loop = true;
        audio.preload = 'auto';
        focusLecteurs[id] = audio;
    }
    focusLecteurs[id].volume = focusVolume(id);
    var promesse = focusLecteurs[id].play();
    if (promesse && promesse.catch) promesse.catch(function () {});
}

function focusCouperUnSon(id) {
    var audio = focusLecteurs[id];
    if (!audio) return;
    try { audio.pause(); } catch (e) {}
}

function focusCouperSon() {
    Object.keys(focusLecteurs).forEach(focusCouperUnSon);
    focusBruit = null;
}

function focusArreterSon() {
    focusEtat.son = 'off';
    focusEtat.enPause = false;
    focusCouperSon();
    focusPeindreSonBouton();
    focusPeindreSons();
}

function focusReglerVolume(id, valeur) {
    var v = Math.min(1, Math.max(0, Number(valeur) || 0));
    focusVolumes[id] = v;
    focusSauverVolume(id);
    if (focusLecteurs[id]) focusLecteurs[id].volume = v;
}

function focusPeindreCurseur(input) {
    if (!input) return;
    var v = Number(input.value) || 0;
    input.style.background = 'linear-gradient(90deg, #10b981 ' + v + '%, #e5e7eb ' + v + '%)';
}

function focusBasculerSons() {
    if (typeof focusFermerMusique === 'function') { try { focusFermerMusique(); } catch (e) {} }
    focusFermer('focusTaches');
    focusFermer('focusReglages');
    focusFermer('focusFonds');
    var panneau = document.getElementById('focusSons');
    if (!panneau) return;
    panneau.hidden = !panneau.hidden;
    if (!panneau.hidden) focusPeindreSons();
    focusPeindreSonBouton();
}

function focusFermerSonsSiFond(event) {
    if (event && event.target && event.target.id === 'focusSons') focusFermer('focusSons');
}

function focusFiltrerSons() {
    focusPeindreSons();
}

function focusPeindreSons() {
    var grille = document.getElementById('focusSonsGrille');
    if (!grille || grille.hidden) return;
    var filtre = document.getElementById('focusFiltreSon');
    var groupe = filtre ? filtre.value : 'tous';
    grille.innerHTML = '';
    FOCUS_SONS.forEach(function (son) {
        if (groupe !== 'tous' && son.groupe !== groupe) return;
        var actif = focusSonActif(son.id);
        var boite = document.createElement('div');
        boite.className = 'focus-son-case' + (actif ? ' is-on' : '');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'focus-son' + (actif ? ' is-on' : (focusAmbianceChoisie.includes(son.id) ? ' is-choisi' : ''));
        btn.setAttribute('aria-pressed', String(actif));
        btn.setAttribute('aria-label', focusNomSon(son));
        var icone = document.createElement('span');
        icone.className = 'focus-son-icone';
        icone.textContent = son.icone;
        var nom = document.createElement('span');
        nom.className = 'focus-son-nom';
        nom.textContent = focusNomSon(son);
        btn.appendChild(icone);
        btn.appendChild(nom);
        btn.addEventListener('pointerenter', function () { focusPrechargerSon(son.id); });
        btn.addEventListener('pointerdown', function () { focusPrechargerSon(son.id); });
        btn.addEventListener('focus', function () { focusPrechargerSon(son.id); });
        btn.onclick = function () { focusChoisirSon(son.id); };
        var volume = document.createElement('input');
        volume.type = 'range';
        volume.className = 'focus-volume';
        volume.min = '0';
        volume.max = '100';
        volume.value = String(Math.round(focusVolume(son.id) * 100));
        volume.setAttribute('aria-label', focusTr('focus.volumeOf', 'Volume de {name}', {name: focusNomSon(son)}));
        focusPeindreCurseur(volume);
        volume.addEventListener('click', function (event) { event.stopPropagation(); });
        volume.addEventListener('input', function (event) {
            event.stopPropagation();
            focusReglerVolume(son.id, Number(volume.value) / 100);
            focusPeindreCurseur(volume);
        });
        boite.appendChild(btn);
        boite.appendChild(volume);
        grille.appendChild(boite);
    });
}

function focusChoisirSon(id) {
    if (focusSonActif(id)) focusCouperUnSon(id);
    else {
        focusEtat.son = id;
        focusEtat.enPause = false;
        focusLireSon(id);
    }
    focusAmbianceChoisie = Object.keys(focusLecteurs).filter(focusSonActif);
    if (typeof chronoAnnonceEnCours !== 'undefined' && chronoAnnonceEnCours && focusAmbianceChoisie.indexOf(id) === -1) focusAmbianceChoisie.push(id);
    if (typeof syncFocusCourant === 'function') syncFocusCourant();
    try { localStorage.setItem('studyPlanIB_focusAmbiance', JSON.stringify(focusAmbianceChoisie)); } catch (e) {}
    if (typeof syncFocusNotifier === 'function') syncFocusNotifier();
    focusPeindreSons();
    focusPeindreSonBouton();
}

function focusPauseSon() {
    var actifs = Object.keys(focusLecteurs).filter(focusSonActif);
    if (actifs.length) {
        focusEtat.enPause = true;
        focusEtat.sonPause = actifs;
        actifs.forEach(focusCouperUnSon);
    } else if (focusEtat.enPause && focusEtat.sonPause) {
        focusEtat.enPause = false;
        focusEtat.sonPause.forEach(focusLireSon);
    }
    focusPeindreSons();
    focusPeindreSonBouton();
}

function focusReinitSon() {
    focusArreterSon();
    focusAmbianceChoisie = [];
    try { localStorage.removeItem('studyPlanIB_focusAmbiance'); } catch (e) {}
    var filtre = document.getElementById('focusFiltreSon');
    if (filtre) filtre.value = 'tous';
    focusPeindreSons();
}

function focusPeindreSonBouton() {
    var bouton = document.getElementById('focusBtnSon');
    var panneau = document.getElementById('focusSons');
    var ouvert = panneau && !panneau.hidden;
    var joue = Object.keys(focusLecteurs).some(focusSonActif);
    if (bouton) {
        bouton.classList.toggle('is-on', ouvert || joue);
        bouton.setAttribute('aria-label', joue ? focusTr('focus.soundPlaying', 'Son en cours') : focusTr('focus.sounds', 'Sons'));
    }
}

function focusJouerListe(liste) {
    focusCouperSon();
    (liste.sons || []).forEach(function (id) {
        if (focusSonParId(id)) focusLireSon(id);
    });
    focusAmbianceChoisie = (liste.sons || []).filter(focusSonParId);
    if (typeof syncFocusCourant === 'function') syncFocusCourant();
    try { localStorage.setItem('studyPlanIB_focusAmbiance', JSON.stringify(focusAmbianceChoisie)); } catch (e) {}
    if (typeof syncFocusNotifier === 'function') syncFocusNotifier();
    focusEtat.enPause = false;
    focusPeindreSonBouton();
    focusPeindreListes();
}

function focusPeindreListes() {
    var zone = document.getElementById('focusSonsListes');
    if (!zone) return;
    zone.innerHTML = '';
    var titre = document.createElement('div');
    titre.className = 'focus-listes-haut';
    var creer = document.createElement('button');
    creer.type = 'button';
    creer.className = 'focus-liste-creer';
    creer.textContent = focusTr('focus.newPlaylist', 'Nouvelle playlist');
    creer.onclick = function () {
        focusListeEdition = { id: Date.now(), nom: '', sons: [] };
        focusPeindreListes();
    };
    titre.appendChild(creer);
    zone.appendChild(titre);
    if (focusListeEdition) zone.appendChild(focusFormulaireListe());
    var listes = focusLireListes();
    if (!listes.length && !focusListeEdition) {
        var vide = document.createElement('p');
        vide.className = 'focus-vide';
        vide.textContent = focusTr('focus.emptyPlaylist', 'Aucune playlist. Crée-en une avec les sons déjà là.');
        zone.appendChild(vide);
    }
    listes.forEach(function (liste) {
        var carte = document.createElement('div');
        carte.className = 'focus-liste-carte';
        var nom = document.createElement('strong');
        nom.textContent = liste.nom || 'Playlist';
        var detail = document.createElement('small');
        detail.textContent = (liste.sons || []).map(function (id) {
            var son = focusSonParId(id);
            return son ? focusNomSon(son) : id;
        }).join(' · ') || focusTr('focus.noSounds', 'Aucun son');
        var actions = document.createElement('div');
        actions.className = 'focus-liste-actions';
        var lire = document.createElement('button');
        lire.type = 'button';
        lire.textContent = focusTr('focus.play', 'Lire');
        lire.onclick = function () { focusJouerListe(liste); };
        var retirer = document.createElement('button');
        retirer.type = 'button';
        retirer.textContent = focusTr('focus.remove', 'Supprimer');
        retirer.onclick = function () {
            focusSauverListes(focusLireListes().filter(function (item) { return item.id !== liste.id; }));
            focusPeindreListes();
        };
        actions.appendChild(lire);
        actions.appendChild(retirer);
        carte.appendChild(nom);
        carte.appendChild(detail);
        carte.appendChild(actions);
        zone.appendChild(carte);
    });
}

function focusFormulaireListe() {
    var form = document.createElement('form');
    form.className = 'focus-liste-form';
    form.onsubmit = function (event) {
        event.preventDefault();
        var nom = (focusListeEdition.nom || '').trim();
        if (!nom || !focusListeEdition.sons.length) return false;
        var listes = focusLireListes().filter(function (item) { return item.id !== focusListeEdition.id; });
        listes.unshift({ id: focusListeEdition.id, nom: nom, sons: focusListeEdition.sons.slice() });
        focusSauverListes(listes);
        focusListeEdition = null;
        focusPeindreListes();
        return false;
    };
    var champ = document.createElement('input');
    champ.maxLength = 40;
    champ.placeholder = focusTr('focus.playlistName', 'Nom de la playlist');
    champ.value = focusListeEdition.nom || '';
    champ.oninput = function () { focusListeEdition.nom = champ.value; };
    form.appendChild(champ);
    var choix = document.createElement('div');
    choix.className = 'focus-liste-choix';
    FOCUS_SONS.forEach(function (son) {
        var label = document.createElement('label');
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = focusListeEdition.sons.indexOf(son.id) !== -1;
        box.onchange = function () {
            if (box.checked) {
                if (focusListeEdition.sons.indexOf(son.id) === -1) focusListeEdition.sons.push(son.id);
            } else {
                focusListeEdition.sons = focusListeEdition.sons.filter(function (id) { return id !== son.id; });
            }
        };
        label.appendChild(box);
        label.appendChild(document.createTextNode(' ' + son.icone + ' ' + focusNomSon(son)));
        choix.appendChild(label);
    });
    form.appendChild(choix);
    var bas = document.createElement('div');
    bas.className = 'focus-liste-actions';
    var sauver = document.createElement('button');
    sauver.type = 'submit';
    sauver.textContent = focusTr('focus.save', 'Enregistrer');
    var annuler = document.createElement('button');
    annuler.type = 'button';
    annuler.textContent = focusTr('focus.cancel', 'Annuler');
    annuler.onclick = function () { focusListeEdition = null; focusPeindreListes(); };
    bas.appendChild(sauver);
    bas.appendChild(annuler);
    form.appendChild(bas);
    return form;
}

function focusInitAudio() {
    try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        if (!focusAudio) focusAudio = new AC();
        if (focusAudio.state === 'suspended') focusAudio.resume();
    } catch (e) {}
}

function focusBip(count) {
    try {
        focusInitAudio();
        if (!focusAudio) return;
        var ctx = focusAudio;
        var now = ctx.currentTime;
        var i;
        for (i = 0; i < count; i++) {
            var osc = ctx.createOscillator();
            var gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = i % 2 === 0 ? 880 : 660;
            gain.gain.setValueAtTime(0.0001, now + i * 0.28);
            gain.gain.exponentialRampToValueAtTime(0.2, now + i * 0.28 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.28 + 0.22);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + i * 0.28);
            osc.stop(now + i * 0.28 + 0.24);
        }
    } catch (e) {}
}

function focusDemanderNotif() {
    try {
        if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
    } catch (e) {}
}

function focusNotifier(titre, corps) {
    try {
        if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
            new Notification(titre, { body: corps });
        }
    } catch (e) {}
}

// Sur tablette, le clavier peut recouvrir le bas du viewport de mise en page.
// La taille physique courte reste stable lors de la rotation et du clavier ;
// elle exclut les téléphones même en mode paysage.
function focusAdapterClavier() {
    var page = document.getElementById('focusPage');
    var panneau = document.getElementById('focusTaches');
    if (!page || !panneau) return;
    var champ = document.activeElement;
    var tailleCourte = Math.min(window.screen.width, window.screen.height);
    var tablette = tailleCourte >= 600 && tailleCourte <= 1366 &&
        window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var dansPanneau = tablette && !panneau.hidden && champ && panneau.contains(champ);
    var tache = dansPanneau && champ.tagName === 'INPUT';
    // Un clic sur « Ajouter » ne doit pas déplacer le panneau entre le
    // changement de focus et le clic, sinon la tâche ne s'enregistre pas.
    var garderPanneau = dansPanneau && panneau.classList.contains('focus-saisie-clavier');
    var objectif = tablette && champ && champ.id === 'focusTache' && document.getElementById('panelPomodoro').classList.contains('active');
    panneau.classList.toggle('focus-saisie-clavier', !!(tache || garderPanneau));
    page.classList.toggle('focus-objectif-saisie', !!objectif);
    if (!tache && !garderPanneau && !objectif) {
        page.style.removeProperty('--focus-saisie-haut');
        page.style.removeProperty('--focus-saisie-hauteur');
        return;
    }
    var vue = window.visualViewport;
    var haut = vue ? Math.max(0, vue.offsetTop) : 0;
    var hauteur = vue ? vue.height : window.innerHeight;
    page.style.setProperty('--focus-saisie-haut', Math.round(haut + 8) + 'px');
    page.style.setProperty('--focus-saisie-hauteur', Math.max(48, Math.floor(hauteur - 16)) + 'px');
    if (!tache) return;
    // Dans une liste longue, l'éditeur peut être dans un défileur imbriqué.
    requestAnimationFrame(function () {
        if (document.activeElement !== champ || panneau.hidden) return;
        [document.getElementById('focusListe'), panneau].forEach(function (zone) {
            if (!zone || !zone.contains(champ)) return;
            var c = champ.getBoundingClientRect(), z = zone.getBoundingClientRect();
            if (c.bottom > z.bottom - 8) zone.scrollTop += c.bottom - z.bottom + 8;
            else if (c.top < z.top + 8) zone.scrollTop -= z.top + 8 - c.top;
        });
    });
}

function focusBrancher() {
    if (!window.__focusClavierTaches) {
        window.__focusClavierTaches = true;
        document.addEventListener('focusin', focusAdapterClavier);
        document.addEventListener('focusout', function () { requestAnimationFrame(focusAdapterClavier); });
        window.addEventListener('resize', focusAdapterClavier);
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', focusAdapterClavier);
            window.visualViewport.addEventListener('scroll', focusAdapterClavier);
        }
    }
    var nouvelle = document.getElementById('focusNouvelle');
    if (nouvelle) nouvelle.setAttribute('aria-label', focusTr('focus.newTask', 'Nouvelle tâche'));
    var champ = document.getElementById('focusTache');
    if (champ && !champ.__focus) {
        champ.__focus = true;
        champ.addEventListener('change', focusMemoriserObjectif);
        champ.addEventListener('blur', focusMemoriserObjectif);
    }
    if (!window.__focusMenusTaches) {
        window.__focusMenusTaches = true;
        document.addEventListener('click', function (event) {
            if (focusMenuTache === null) return;
            if (focusSousCible !== null) return;
            var panel = document.getElementById('panelPomodoro');
            if (!panel || !panel.classList.contains('active')) return;
            var cible = event.target;
            if (cible && cible.closest && (cible.closest('.focus-menu') || cible.closest('.focus-tache-menu'))) return;
            focusMenuTache = null;
            focusPeindreTaches();
        });
        document.addEventListener('keydown', function (event) {
            if (event.key !== 'Escape') return;
            if (focusMenuTache === null && focusSousCible === null) return;
            focusMenuTache = null;
            focusSousCible = null;
            focusPeindreTaches();
        });
    }
    if (!window.__focusTouches) {
        window.__focusTouches = true;
        document.addEventListener('keydown', function (event) {
            var panel = document.getElementById('panelPomodoro');
            if (!panel || !panel.classList.contains('active')) return;
            if (event.key !== ' ' && event.code !== 'Space') return;
            var accueil = document.getElementById('focusAccueil');
            if (accueil && !accueil.hidden) return;
            var cible = event.target;
            if (cible && (cible.closest && cible.closest('button, input, textarea, select, a, [contenteditable], [role=button]'))) return;
            event.preventDefault();
            focusBasculer();
        });
    }
}

function focusReprendreApresRafraichissement() {
    if (!window.__memoirePomodoroEnAttente) return;
    window.__memoirePomodoroEnAttente = false;
    /* Une séance planifiée garde sa contrainte après rafraîchissement.
       Le Pomodoro indépendant, lui, n'a pas de séance liée. */
    try {
        var liee = JSON.parse(sessionStorage.getItem('studyPlanIB_focusSeanceEnCours') || 'null');
        if (liee && liee.id) {
            var etatSauve = focusLireJson('studyPlanIB_focusEtat', null);
            var serieDejaCommencee = etatSauve && etatSauve.run && etatSauve.date === new Date().toDateString();
            if (!serieDejaCommencee && (liee.date !== new Date().toDateString() ||
                focusMinutesMaintenant() < liee.debut || focusMinutesMaintenant() >= liee.fin)) {
                sessionStorage.removeItem('studyPlanIB_focusSeanceEnCours');
                if (typeof memoireAller === 'function') memoireAller('seances');
                else if (typeof navigateTo === 'function') navigateTo('seances');
                return;
            }
            focusSeanceMinuteur = liee;
            focusEntreeDepuisSeance = true;
        }
    } catch (e) {}
    /* Un rafraîchissement sur le minuteur y revient directement : la personne
       n'a pas à retraverser la liste des séances. */
    if (typeof memoireAller === 'function') memoireAller('pomodoro');
    else if (typeof navigateTo === 'function') navigateTo('pomodoro');
}

/* Restaurer un chrono actif même si le rechargement rouvre une autre page.
   Sinon il ne repartirait qu'après une nouvelle visite du minuteur. */
function focusRestaurerEnArrierePlan() {
    if (focusPret) return;
    var sauve = focusLireJson('studyPlanIB_focusEtat', null);
    if (!sauve || (!sauve.running && !sauve.transition)) return;
    var finSauvee = Number(sauve.fin);
    var phaseRecente = sauve.mode === 'focus' && sauve.running && sauve.statsLancement &&
        isFinite(finSauvee) && finSauvee > Date.now() - 12 * 3600000 && finSauvee <= Date.now() + 3 * 3600000;
    if (sauve.date !== new Date().toDateString() && !phaseRecente) return;
    try {
        var liee = JSON.parse(sessionStorage.getItem('studyPlanIB_focusSeanceEnCours') || 'null');
        if (sauve.run && liee && liee.id) focusSeanceMinuteur = liee;
    } catch (e) {}
    focusCharger();
}

/* Le plein écran peut changer pendant l'attente ; un onglet suspendu doit
   recalculer tout de suite son échéance lorsqu'il revient au premier plan. */
document.addEventListener('fullscreenchange', focusPeindreReprise);
document.addEventListener('webkitfullscreenchange', focusPeindreReprise);
window.addEventListener('resize', focusPlacerReprise);
if (window.visualViewport) window.visualViewport.addEventListener('resize', focusPlacerReprise);
document.addEventListener('visibilitychange', function () {
    if (!document.hidden && focusPret && focusEtat.running) focusTick();
});
window.addEventListener('pageshow', function (event) {
    if (event.persisted && focusPret && focusEtat.running) focusTick();
});
/* Photo personnelle : uniquement dans IndexedDB de cet appareil. Les thèmes
   prédéfinis gardent leurs indices ; l'entrée locale n'existe qu'en mémoire. */
var focusPersonnelRevision = 0;
var focusPersonnelSelectionRevision = 0;
var focusPersonnelOccupe = false;
var focusPersonnelDemarre = false;
var focusPersonnelUrl = '';
var FOCUS_PERSONNEL_MAX = 10 * 1024 * 1024;

function focusPersonnelBase() {
    return new Promise(function (resolve, reject) {
        if (typeof indexedDB === 'undefined') { reject(new Error('stockage indisponible')); return; }
        var req;
        try { req = indexedDB.open('studyplan-themes-personnels', 1); }
        catch (e) { reject(e); return; }
        req.onupgradeneeded = function () { if (!req.result.objectStoreNames.contains('images')) req.result.createObjectStore('images'); };
        req.onerror = function () { reject(req.error || new Error('stockage indisponible')); };
        req.onblocked = function () { reject(new Error('stockage bloqué')); };
        req.onsuccess = function () { resolve(req.result); };
    });
}
function focusPersonnelStocker(action, blob) {
    return focusPersonnelBase().then(function (db) {
        return new Promise(function (resolve, reject) {
            var tx, req, resultat;
            try {
                tx = db.transaction('images', action === 'lire' ? 'readonly' : 'readwrite');
                var store = tx.objectStore('images');
                req = action === 'lire' ? store.get('photo') : action === 'effacer' ? store.delete('photo') : store.put(blob, 'photo');
                req.onsuccess = function () { resultat = req.result; };
                tx.oncomplete = function () { db.close(); resolve(resultat); };
                tx.onerror = tx.onabort = function () { var e = tx.error || new Error('stockage impossible'); db.close(); reject(e); };
            } catch (e) { db.close(); reject(e); }
        });
    });
}
function focusPersonnelVerifierFormat(fichier) {
    return fichier.slice(0, 12).arrayBuffer().then(function (buffer) {
        var b = new Uint8Array(buffer);
        var jpeg = b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
        var png = b.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every(function (n, i) { return b[i] === n; });
        var webp = b.length >= 12 && b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80;
        if (!((fichier.type === 'image/jpeg' && jpeg) || (fichier.type === 'image/png' && png) || (fichier.type === 'image/webp' && webp))) throw new Error('format');
    });
}
function focusPersonnelDecoder(blob) {
    return new Promise(function (resolve, reject) {
        var url;
        try { url = URL.createObjectURL(blob); } catch (e) { reject(e); return; }
        var img = new Image();
        img.onload = function () {
            if (!img.naturalWidth || img.naturalWidth <= img.naturalHeight) {
                URL.revokeObjectURL(url);
                reject(new Error('orientation'));
                return;
            }
            resolve({ url: url, image: img });
        };
        img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('illisible')); };
        img.src = url;
    });
}
function focusPersonnelInstaller(decoded) {
    var ancien = focusPersonnelUrl;
    focusPersonnelUrl = decoded.url;
    var i = focusIndexParId('personnel-local');
    /* focusIndexParId renvoie 0 quand un id est absent : vérifier l'id. */
    if (!FOCUS_FONDS[i] || FOCUS_FONDS[i].id !== 'personnel-local') {
        i = FOCUS_FONDS.length;
        FOCUS_FONDS.push({ id: 'personnel-local', cat: 'personnel', nom: 'Ma photo', src: decoded.url, mini: decoded.url, masque: true, precharger: false });
    } else {
        FOCUS_FONDS[i].src = decoded.url;
        FOCUS_FONDS[i].mini = decoded.url;
    }
    focusFondsPrets[decoded.url] = decoded.image;
    focusPersonnelPeindre();
    return { index: i, ancien: ancien };
}
function focusPersonnelLiberer(url) {
    if (!url || url === focusPersonnelUrl) return;
    delete focusFondsPrets[url];
    try { URL.revokeObjectURL(url); } catch (e) {}
}
function focusPersonnelTraduireConseil() {
    var el = document.querySelector('#focusPersonnelErreur .focus-perso-dialog-conseil');
    if (!el) return;
    var enfants = el.childNodes;
    if (enfants.length !== 7) return;
    enfants[0].nodeValue = focusTr('theme.adviceStart', 'Choisis une photo ');
    enfants[1].textContent = focusTr('theme.adviceLandscape', 'horizontale');
    enfants[2].nodeValue = focusTr('theme.adviceFormat', ' (plus large que haute), au format ');
    enfants[3].textContent = focusTr('theme.adviceTypes', 'JPG, PNG ou WebP');
    enfants[4].nodeValue = focusTr('theme.adviceSize', ', de ');
    enfants[5].textContent = focusTr('theme.adviceMax', '10 Mo maximum');
    enfants[6].nodeValue = '.';
}
function focusPersonnelPeindre() {
    focusPersonnelTraduireConseil();
    var apercu = document.getElementById('focusPersonnelApercu');
    var vide = document.getElementById('focusPersonnelVide');
    var secondaire = document.getElementById('focusPersonnelSecondaires');
    var texte = document.getElementById('focusPersonnelBoutonTexte');
    var utiliser = document.getElementById('focusPersonnelUtiliser');
    var fond = FOCUS_FONDS[focusEtat.fond];
    var actif = !!(fond && fond.id === 'personnel-local' && focusPersonnelUrl);
    if (apercu) {
        apercu.style.backgroundImage = focusPersonnelUrl ? 'url("' + focusPersonnelUrl + '")' : '';
        apercu.classList.toggle('has-image', !!focusPersonnelUrl);
        apercu.setAttribute('aria-label', focusPersonnelUrl ? focusTr('theme.preview', 'Aperçu de ta photo personnelle') : focusTr('theme.noPhoto', 'Aucune photo personnelle importée'));
    }
    if (vide) vide.hidden = !!focusPersonnelUrl;
    if (secondaire) secondaire.hidden = !focusPersonnelUrl;
    if (texte) texte.textContent = focusPersonnelUrl ? focusTr('theme.changePhoto', 'Changer de photo') : focusTr('theme.choosePhoto', 'Choisir une photo');
    if (utiliser) { utiliser.textContent = actif ? focusTr('theme.inUse', 'Décor utilisé ✓') : focusTr('theme.use', 'Utiliser ce décor'); utiliser.disabled = actif || focusPersonnelOccupe; }
}
var FOCUS_PERSONNEL_MESSAGES = {"Photo enregistrée indisponible sur cet appareil.": "savedUnavailable", "Ce format de fichier n’est pas pris en charge.": "unsupported", "Ce fichier est vide ou dépasse la taille autorisée.": "emptyOrLarge", "Préparation de ta photo…": "preparing", "Ta photo est maintenant utilisée comme décor.": "photoInUse", "Ta photo est prête à être utilisée.": "photoReady", "Cette photo est verticale ou carrée.": "orientation", "Cette image ne peut pas être lue.": "unreadable", "La photo n’a pas pu être enregistrée sur cet appareil. Vérifie l’espace disponible et les autorisations de stockage.": "saveError", "Photo supprimée de cet appareil.": "deleted", "La photo n’a pas pu être supprimée sur cet appareil.": "deleteError"};
function focusPersonnelMessage(texte) { var cle = FOCUS_PERSONNEL_MESSAGES[texte]; return cle ? focusTr('theme.' + cle, texte) : texte; }
function focusPersonnelStatut(texte) {
    var el = document.getElementById('focusPersonnelStatut');
    if (el) { el.dataset.messageFr = texte || ''; el.textContent = focusPersonnelMessage(texte || ''); }
}
function focusPersonnelAfficherErreur(texte) {
    var dialog = document.getElementById('focusPersonnelErreur');
    var message = document.getElementById('focusPersonnelErreurTexte');
    if (message) { message.dataset.messageFr = texte || ''; message.textContent = focusPersonnelMessage(texte || ''); }
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
        if (!dialog.open) dialog.showModal();
    } else dialog.setAttribute('open', '');
}
function focusPersonnelFermerErreur() {
    var dialog = document.getElementById('focusPersonnelErreur');
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
}
function focusPersonnelInitialiser() {
    if (focusPersonnelDemarre) return;
    focusPersonnelDemarre = true;
    focusPersonnelOccupe = true;
    var bouton = document.getElementById('focusPersonnelImporter');
    if (bouton) bouton.disabled = true;
    var revision = focusPersonnelRevision;
    var selection = focusPersonnelSelectionRevision;
    focusPersonnelStocker('lire').then(function (blob) {
        if (!blob || revision !== focusPersonnelRevision) return null;
        return focusPersonnelDecoder(blob);
    }).then(function (decoded) {
        if (!decoded) return;
        if (revision !== focusPersonnelRevision) { URL.revokeObjectURL(decoded.url); return; }
        var pose = focusPersonnelInstaller(decoded);
        var actif = false;
        try { actif = localStorage.getItem('studyPlanIB_themePersonnelActif') === '1'; } catch (e) {}
        if (actif && selection === focusPersonnelSelectionRevision) focusPoserFond(pose.index);
        focusPersonnelLiberer(pose.ancien);
    }).catch(function () { focusPersonnelStatut('Photo enregistrée indisponible sur cet appareil.'); }).then(function () { focusPersonnelOccupe = false; if (bouton) bouton.disabled = false; focusPersonnelPeindre(); });
}
function focusPersonnelChoisir(input) {
    var fichier = input && input.files && input.files[0];
    if (input) input.value = ''; // Rechoisir le même fichier reste possible.
    if (!fichier || focusPersonnelOccupe) return;
    var selection = focusPersonnelSelectionRevision;
    var bouton = document.getElementById('focusPersonnelImporter');
    var types = ['image/jpeg', 'image/png', 'image/webp'];
    if (types.indexOf(String(fichier.type).toLowerCase()) === -1) {
        focusPersonnelAfficherErreur('Ce format de fichier n’est pas pris en charge.');
        return;
    }
    if (!fichier.size || fichier.size > FOCUS_PERSONNEL_MAX) {
        focusPersonnelAfficherErreur('Ce fichier est vide ou dépasse la taille autorisée.');
        return;
    }
    var revision = ++focusPersonnelRevision;
    focusPersonnelOccupe = true;
    if (bouton) bouton.disabled = true;
    var supprimer = document.querySelector('#focusPersonnelSecondaires button:last-child');
    if (supprimer) supprimer.disabled = true;
    focusPersonnelPeindre();
    focusPersonnelStatut('Préparation de ta photo…');
    var decoded;
    focusPersonnelVerifierFormat(fichier).then(function () { return focusPersonnelDecoder(fichier); }).then(function (d) {
        decoded = d;
        if (revision !== focusPersonnelRevision) return false;
        return focusPersonnelStocker('ecrire', fichier).then(function () { return true; });
    }).then(function (enregistre) {
        if (!enregistre || revision !== focusPersonnelRevision) {
            if (decoded) URL.revokeObjectURL(decoded.url);
            return;
        }
        var pose = focusPersonnelInstaller(decoded);
        if (selection === focusPersonnelSelectionRevision) focusPoserFond(pose.index);
        focusPersonnelLiberer(pose.ancien);
        if (typeof focusPeindreParametres === 'function') focusPeindreParametres();
        focusPersonnelStatut(selection === focusPersonnelSelectionRevision ? 'Ta photo est maintenant utilisée comme décor.' : 'Ta photo est prête à être utilisée.');
    }).catch(function (e) {
        if (decoded) URL.revokeObjectURL(decoded.url);
        if (revision !== focusPersonnelRevision) return;
        var raison = e && e.message;
        focusPersonnelStatut('');
        focusPersonnelAfficherErreur(raison === 'orientation' ? 'Cette photo est verticale ou carrée.' : raison === 'illisible' ? 'Cette image ne peut pas être lue.' : raison === 'format' ? 'Ce format de fichier n’est pas pris en charge.' : 'La photo n’a pas pu être enregistrée sur cet appareil. Vérifie l’espace disponible et les autorisations de stockage.');
    }).then(function () { focusPersonnelOccupe = false; if (bouton) bouton.disabled = false; if (supprimer) supprimer.disabled = false; focusPersonnelPeindre(); });
}
function focusPersonnelUtiliser() {
    if (focusPersonnelOccupe || !focusPersonnelUrl) return;
    var i = focusIndexParId('personnel-local');
    if (!FOCUS_FONDS[i] || FOCUS_FONDS[i].id !== 'personnel-local') return;
    focusPersonnelRevision++;
    focusPoserFond(i);
    if (typeof focusPeindreParametres === 'function') focusPeindreParametres();
    focusPersonnelStatut('Ta photo est maintenant utilisée comme décor.');
}
function focusPersonnelSupprimer() {
    if (focusPersonnelOccupe) return;
    focusPersonnelOccupe = true;
    var bouton = document.getElementById('focusPersonnelImporter');
    var supprimer = document.querySelector('#focusPersonnelSecondaires button:last-child');
    if (bouton) bouton.disabled = true;
    if (supprimer) supprimer.disabled = true;
    focusPersonnelPeindre();
    var revision = ++focusPersonnelRevision;
    focusPersonnelStocker('effacer').then(function () {
        if (revision !== focusPersonnelRevision) return;
        var fond = FOCUS_FONDS[focusEtat.fond];
        if (fond && fond.id === 'personnel-local') {
            var precedent = 0;
            try { precedent = Number(localStorage.getItem('studyPlanIB_focusFond')) || 0; } catch (e) {}
            if (!FOCUS_FONDS[precedent] || FOCUS_FONDS[precedent].id === 'personnel-local') precedent = 0;
            focusPoserFond(precedent);
        }
        try { localStorage.removeItem('studyPlanIB_themePersonnelActif'); } catch (e) {}
        var ancien = focusPersonnelUrl;
        focusPersonnelUrl = '';
        focusPersonnelPeindre();
        focusPersonnelLiberer(ancien);
        focusPersonnelStatut('Photo supprimée de cet appareil.');
    }).catch(function () { focusPersonnelStatut('La photo n’a pas pu être supprimée sur cet appareil.'); }).then(function () { focusPersonnelOccupe = false; if (bouton) bouton.disabled = false; if (supprimer) supprimer.disabled = false; focusPersonnelPeindre(); });
}

/* Les restaurations peuvent charger le minuteur : initialiser d'abord les variables de la photo. */
focusAfficherEntree();
focusReprendreApresRafraichissement();
focusRestaurerEnArrierePlan();

// Rafraîchir les libellés sans interrompre le minuteur ni effacer un formulaire ouvert.
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('studyplan:langue', function () {
    focusPersonnelPeindre();
    ['focusPersonnelStatut', 'focusPersonnelErreurTexte'].forEach(function (id) { var el = document.getElementById(id); if (el && el.dataset.messageFr) el.textContent = focusPersonnelMessage(el.dataset.messageFr); });
    var fonds = document.querySelectorAll('#focusFonds .focus-vignette');
    fonds.forEach(function (btn, i) { if (FOCUS_FONDS[i]) btn.setAttribute('aria-label', focusNomFond(FOCUS_FONDS[i])); });
    var seances = document.getElementById('panelSeances');
    if (seances && seances.classList.contains('active')) {
        var actif = document.activeElement;
        var carte = actif && actif.closest && actif.closest('.focus-seance');
        var idCarte = carte && carte.dataset.seanceId;
        focusPeindreAccueil();
        if (idCarte) {
            var cible = Array.prototype.find.call(seances.querySelectorAll('.focus-seance'), function (el) { return el.dataset.seanceId === idCarte; });
            if (cible && !cible.disabled) cible.focus();
        }
        if (focusChoixSeanceEnCours) focusActualiserChoixSeance();
    }
    var panel = document.getElementById('panelPomodoro');
    if (panel && panel.classList.contains('active')) {
        focusPeindre();
        focusPeindreSonBouton();
        if (!focusListeEdition) focusPeindreListes();
        focusPeindreSons();
        if (focusSousCible === null && focusEditionTache === null) focusPeindreTaches();
        else {
            // Ne pas détruire les saisies en cours lors du changement de langue.
            var edition = document.querySelector('#focusListe .focus-edition-tache');
            if (edition) {
                var champ = edition.querySelector('input');
                var sous = !!edition.closest('li.is-sous');
                // Le sous-élément est identifiable sur sa ligne, pas sur le LI.
                var li = edition.closest('li');
                sous = !!(li && li.querySelector(':scope > .focus-ligne.is-sous'));
                if (champ) champ.setAttribute('aria-label', sous ? focusTr('focus.editSubtaskLabel', 'Modifier la sous-tâche') : focusTr('focus.editTaskLabel', 'Modifier la tâche'));
                var sauver = edition.querySelector('button[type="submit"]');
                var annuler = edition.querySelector('button[type="button"]');
                if (sauver) sauver.textContent = focusTr('focus.save', 'Enregistrer');
                if (annuler) annuler.textContent = focusTr('focus.cancel', 'Annuler');
                var erreur = edition.querySelector('.focus-edition-erreur');
                if (erreur && erreur.textContent.trim()) erreur.textContent = focusTr('focus.emptyTaskName', 'Écris un nom pour la tâche.');
            }
            var ajout = document.querySelector('#focusListe .focus-sous-form input');
            if (ajout) { ajout.placeholder = focusTr('focus.newSubtask', 'Nouvelle sous-tâche'); ajout.setAttribute('aria-label', ajout.placeholder); }
        }
        var aideVideo = document.querySelector('#panelPomodoro .focus-video-reessayer');
        if (aideVideo) aideVideo.textContent = aideVideo.dataset.videoUnavailable === 'oui' ? focusTr('focus.videoUnavailable', 'Décor animé indisponible — réessayer') : focusTr('focus.videoPaused', 'Décor animé en pause — réessayer');
        var nouvelle = document.getElementById('focusNouvelle');
        if (nouvelle) nouvelle.setAttribute('aria-label', focusTr('focus.newTask', 'Nouvelle tâche'));
    }
});
