/* ============================================================
   EMPLOI DU TEMPS SCOLAIRE
   L'élève dépose le document de son emploi du temps (PDF ou photo) :
   le site lit ses vrais cours, le planning remplace les créneaux
   « Cours » par les matières réelles, et les heures creuses reçoivent
   du travail (révisions, exercices, mémoire, IA).
   Les cours forment le modèle hebdomadaire ; l'import ajoute par défaut.
   Vue : pages/emploi-temps.html — moteur : js/pages/emploi-temps-moteur.js
   ============================================================ */

var EMPLOI_CLE = 'studyPlanIB_emploiScolaire';
var emploiCacheBrut = null;
var emploiCacheStore = null;
var emploiPropositions = [];
var emploiOcrEnCours = false;
var emploiLectureNumero = 0;
var emploiImportBrut = null;

/* ── Le store ─────────────────────────────────────────────────────── */

function emploiScolaireNormaliser(d) {
    if (!d || !Array.isArray(d.jours) || d.jours.length !== 7) return { at: '', jours: [[], [], [], [], [], [], []] };
    return { at: d.at || '', jours: d.jours.map(function (jour) {
        var vus = {};
        return (Array.isArray(jour) ? jour : []).filter(function (c) {
            return c && c.id && /^\d{2}:\d{2}$/.test(c.debut) && /^\d{2}:\d{2}$/.test(c.fin);
        }).map(function (c) {
            var cours = { id: String(c.id), nom: String(c.nom || '').slice(0, 80),
                matiere: String(c.matiere || '').slice(0, 60), debut: c.debut, fin: c.fin,
                src: c.src === 'doc' || c.src === 'manuel' ? c.src : '' };
            if (c.parallele) cours.parallele = true;
            if (c.modifieAt != null) cours.modifieAt = typeof syncNombre === 'function' ? syncNombre(c.modifieAt) : 0;
            if (c.modifieChamps && typeof c.modifieChamps === 'object') cours.modifieChamps = c.modifieChamps;
            if (c.importId && /^doc:[a-z0-9-]{1,60}$/i.test(String(c.importId))) cours.importId = String(c.importId);
            return cours;
        }).filter(function (c) {
            var cle = c.debut + '|' + c.fin + '|' + c.nom.toLowerCase().replace(/\s+/g, ' ').trim();
            if (vus[cle]) return false;
            vus[cle] = true;
            return true;
        }).sort(function (a, b) { return a.debut.localeCompare(b.debut); });
    }) };
}

function emploiScolaireLireCache() {
    var brut = localStorage.getItem(EMPLOI_CLE);
    if (brut !== emploiCacheBrut || !emploiCacheStore) {
        var data = null;
        try { data = JSON.parse(brut || 'null'); } catch (e) {}
        emploiCacheStore = emploiScolaireNormaliser(data);
        emploiCacheBrut = brut;
    }
    return emploiCacheStore;
}

function emploiScolaireLire() {
    /* Copie indépendante pour les appelants qui modifient le store. */
    var cache = emploiScolaireLireCache();
    return { at: cache.at, jours: cache.jours.map(function (jour) {
        return jour.map(function (cours) { return Object.assign({}, cours); });
    }) };
}

/* Chaque cours modifié ou ajouté est daté, et un cours retiré est noté comme
   supprimé (js/synchro.js). `brut` : restauration d'une sauvegarde, rien n'est daté. */
function emploiScolaireEcrire(data, opts) {
    try {
        var normal = emploiScolaireNormaliser(data);
        if (!(opts && opts.brut) && typeof syncEstampiller === 'function') {
            syncEstampiller('cours', syncAplatirCours(normal), syncAplatirCours(emploiScolaireLire()));
        }
        localStorage.setItem(EMPLOI_CLE, JSON.stringify(normal));
        emploiCacheBrut = null; emploiCacheStore = null;
    } catch (e) { console.error('Enregistrement de l’emploi scolaire impossible', e); return false; }
    try {
        if (!window.compteRestaurationEnCours && typeof boiteApresMemoire === 'function') boiteApresMemoire();
    } catch (e) { console.error('Synchronisation de l’emploi scolaire impossible', e); }
    return true;
}

function emploiScolaireVider() {
    try {
        if (typeof syncEstampiller === 'function') syncEstampiller('cours', [], syncAplatirCours(emploiScolaireLire()));
        localStorage.removeItem(EMPLOI_CLE); emploiCacheBrut = null; emploiCacheStore = null;
        if (!window.compteRestaurationEnCours && typeof boiteApresMemoire === 'function') boiteApresMemoire();
    } catch (e) {}
}

function emploiScolaireCompact() {
    var d = emploiScolaireLire();
    if (!d.jours.some(function (j) { return j.length; })) return null;
    return { at: d.at, jours: d.jours };
}

function emploiScolaireJour(dayIndex) {
    var j = Number(dayIndex);
    if (!(j >= 0 && j <= 6)) return [];
    return emploiScolaireLireCache().jours[j].map(function (c) { return Object.assign({}, c); });
}

function emploiScolaireActif() {
    return emploiScolaireLire().jours.some(function (j) { return j.length; });
}

function emploiId() {
    return 'ec' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ── Heures : am/pm, nettoyage des noms ───────────────────────────── */

function emploiH2M(h) {
    var p = String(h || '').split(':');
    return ((parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0)) % 1440;
}

function emploiM2H(m) {
    m = ((Math.round(m) % 1440) + 1440) % 1440;
    return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
}

/* « 8:00 am - 9:30 am », « 1:25 pm - 2:55 pm », « 8h00 - 9h30 » → {debut, fin} */
function emploiLirePlage(s) {
    var t = String(s || '').toLowerCase().replace(/[\u2013\u2014]/g, '-');
    var m = t.match(/(\d{1,2})\s*[:h.]?\s*(\d{2})?\s*(am|pm|h)?\s*(?:-|–|—|to|à|a)\s*(\d{1,2})\s*[:h.]?\s*(\d{2})?\s*(am|pm|h)?/);
    if (!m) return null;
    function convertir(hh, mm, suffixe, autre) {
        var h = parseInt(hh, 10), min = mm ? parseInt(mm, 10) : 0;
        if (min > 59 || h > 23 || ((suffixe === 'am' || suffixe === 'pm') && (h < 1 || h > 12))) return NaN;
        if (suffixe === 'pm') { if (h < 12) h += 12; }
        else if (suffixe === 'am') { if (h === 12) h = 0; }
        return h * 60 + min;
    }
    if ((m[3] === 'am' || m[3] === 'pm' || m[6] === 'am' || m[6] === 'pm') && !(m[3] && m[6])) return null;
    var d = convertir(m[1], m[2], m[3], m[6]);
    var f = convertir(m[4], m[5], m[6], m[3]);
    if (!Number.isFinite(d) || !Number.isFinite(f) || f <= d || f >= 1440) return null;
    return { debut: emploiM2H(d), fin: emploiM2H(f) };
}

function emploiContientPlage(s) {
    return /\d{1,2}\s*(?:[:.]\s*\d{2}|h\s*\d{0,2}|\s*(?:am|pm))\s*(?:am|pm)?\s*(?:-|–|—|to|à|a)\s*\d{1,2}\s*(?:[:.]\s*\d{2}|h\s*\d{0,2}|\s*(?:am|pm))/i.test(String(s || ''));
}

/* Le nom de cours, nettoyé : préfixe de classe et niveaux retirés,
   le nom d'affichage reste lisible. */
function emploiNettoyerNom(nom) {
    var n = String(nom || '').replace(/\s+/g, ' ').trim()
        .replace(/^dp\s*\d?\s*[-–—:]?\s*/i, '')
        .replace(/\s*(sl\s*&?\s*hl|hl\s*&?\s*sl|sl|hl)\s*$/i, '')
        .trim();
    return n || String(nom || '').trim();
}

/* La matière de l'élève correspondant à ce cours, si elle existe :
   « DP2 Maths AA SL » → « Maths AA » (le nom de l'élève). */
function emploiMatiereDe(nom) {
    if (typeof devoirsFamillesEleve !== 'function' || typeof devoirsMatiereLigne !== 'function') return '';
    var familles = devoirsFamillesEleve();
    if (!familles.length) return '';
    var nettoye = emploiNettoyerNom(nom);
    var norm = String(nettoye).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    var trouve = devoirsMatiereLigne(norm, familles);
    return trouve ? trouve.nom : '';
}

/* ── Lecture du document ──────────────────────────────────────────── */

var EMPLOI_JOURS = [
    { mots: ['mon', 'lun', 'lundi', 'monday'], idx: 0 },
    { mots: ['tue', 'mar', 'mardi', 'tuesday'], idx: 1 },
    { mots: ['wed', 'mer', 'mercredi', 'wednesday'], idx: 2 },
    { mots: ['thu', 'jeu', 'jeudi', 'thursday'], idx: 3 },
    { mots: ['fri', 'ven', 'vendredi', 'friday'], idx: 4 },
    { mots: ['sat', 'sam', 'samedi', 'saturday'], idx: 5 },
    { mots: ['sun', 'dim', 'dimanche', 'sunday'], idx: 6 }
];

function emploiMotJour(s) {
    var t = String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    for (var i = 0; i < EMPLOI_JOURS.length; i++) {
        for (var j = 0; j < EMPLOI_JOURS[i].mots.length; j++) {
            if (t === EMPLOI_JOURS[i].mots[j]) return EMPLOI_JOURS[i].idx;
        }
    }
    return -1;
}

/* Les cours d'un document avec positions (pdf.js) : les colonnes de
   jours sont repérées par l'en-tête (Mon Tue Wed…), chaque entrée est
   un nom (une ou deux lignes) suivi de sa plage horaire. Ce qui n'est
   dans aucune colonne de jour (événements de l'école) est ignoré. */
function emploiParseItems(items) {
    var ents = (items || []).filter(function (it) { return it && it.str && it.str.trim() && typeof it.x === 'number'; });
    if (!ents.length) return { jours: [[], [], [], [], [], [], []], colonnes: 0 };

    /* l'en-tête : la bande horizontale qui porte le plus de noms de
       jours (les pieds de page du document ne sont pas des jours) */
    var candidats = [];
    ents.forEach(function (it) {
        var idx = emploiMotJour(it.str.replace(/[^A-Za-zÀ-ÿ]+/g, ' ').trim());
        if (idx >= 0) candidats.push({ idx: idx, x: it.x, y: it.y });
    });
    if (!candidats.length) return { jours: [[], [], [], [], [], [], []], colonnes: 0 };
    var meilleureBande = null, meilleurScore = -1;
    candidats.forEach(function (ref) {
        var bande = candidats.filter(function (c) { return Math.abs(c.y - ref.y) <= 6; });
        var joursDistincts = {};
        bande.forEach(function (c) { joursDistincts[c.idx] = 1; });
        var score = Object.keys(joursDistincts).length;
        if (score > meilleurScore) { meilleurScore = score; meilleureBande = bande; }
    });
    var anchors = [];
    meilleureBande.forEach(function (c) {
        var deja = anchors.filter(function (a) { return a.idx === c.idx; })[0];
        if (!deja) anchors.push(c);
    });
    if (!anchors.length) return { jours: [[], [], [], [], [], [], []], colonnes: 0 };

    var jours = [[], [], [], [], [], [], []];
    var limiteY = Math.max.apply(null, anchors.map(function (a) { return a.y; })) - 5;

    /* chaque colonne de jour : les items de haut en bas ; un item
       horaire prend comme nom les lignes juste au-dessus de lui (un nom
       peut se couper en deux lignes). Ce qui est trop loin au-dessus
       (les événements de l'école) ne lui est jamais rattaché. */
    anchors.forEach(function (ancre) {
        var colonne = ents.filter(function (it) {
            if (it.y >= limiteY) return false;
            var dist = Math.abs(ancre.x - it.x);
            var autre = 1e9;
            anchors.forEach(function (a2) { autre = Math.min(autre, Math.abs(a2.x - it.x)); });
            return dist <= autre + 1; /* cette colonne est la plus proche */
        }).sort(function (a, b) { return (b.y - a.y) || (a.x - b.x); });
        colonne.forEach(function (it, i) {
            if (!emploiContientPlage(it.str)) return;
            var plage = emploiLirePlage(it.str);
            if (!plage) return;
            /* Certaines écoles mettent la matière et l'horaire sur la
               même ligne, plutôt que dans deux cellules distinctes. */
            var avantHeure = String(it.str).split(/\d{1,2}\s*(?:[:.]\s*\d{2}|h\s*\d{0,2}|\s*(?:am|pm))\s*(?:am|pm)?\s*(?:-|–|—|to|à|a)/i)[0]
                .replace(/^p\d+\s*[·:\-–]?\s*/i, '').trim();
            var nomSurLigne = emploiNomPotentiel(avantHeure);
            var morceaux = nomSurLigne ? [avantHeure] : [];
            var yRef = it.y;
            for (var k = i - 1; k >= 0 && !nomSurLigne && morceaux.length < 2; k--) {
                var auDessus = colonne[k];
                if (auDessus.y < yRef) break; /* en dessous : autre chose */
                /* Le premier nom peut être espacé de son horaire (PDF ou
                   photo) ; la 2e ligne du nom doit rester beaucoup plus
                   proche, sinon on avale l'événement du bloc précédent. */
                var ecartMax = morceaux.length ? (it.ocrPos ? Math.max(18, it.hauteur * 1.5) : 18)
                    : (it.ocrPos ? Math.max(45, it.hauteur * 2.2) : 45);
                if (auDessus.y - yRef > ecartMax) break;
                if (emploiContientPlage(auDessus.str)) break;
                morceaux.unshift(String(auDessus.str).trim());
                yRef = auDessus.y;
            }
            var nom = morceaux.length ? morceaux.join(' ').replace(/\s+/g, ' ').trim() : '';
            if (nom && !emploiNomGenerique(nom)) jours[ancre.idx].push({ nom: nom, plage: plage });
        });
        jours[ancre.idx].sort(function (a, b) { return a.plage.debut < b.plage.debut ? -1 : 1; });
    });
    return { jours: jours, colonnes: anchors.length };
}

function emploiNomGenerique(nom) {
    return /^(?:dp\s*\d?\s*[-–:]?\s*)?(?:cours|class|classe)\s*$/i.test(String(nom || '').trim());
}

/* Une matière absente du profil peut figurer sur le vrai document. Ne la
   perdre ni la deviner : n'accepter son nom que sous un jour explicite et
   avec une plage complète juste après. Écarter les blocs du planning. */
function emploiNomPotentiel(t) {
    var n = String(t || '').replace(/^dp\s*\d?\s*[-–:]?\s*/i, '').trim();
    return !/^(?:classes|wake up|breakfast|lunch|dinner|travel to school|travel home|getting ready|evening routine|phone time|free time|bedtime|study|exercises|extended essay|internal assessment)\b/i.test(n) && /[A-Za-zÀ-ÿ]{3}/.test(n) && n.length <= 80 && !/\d{1,2}\s*[:h.]\s*\d{2}/.test(n) &&
        !/^(?:cours|study plan|reveil|réveil|petit.déjeuner|déjeuner|dîner|diner|trajet|préparation|téléphone|temps libre|coucher|révisions?|exercices?|mémoire|évaluation)/i.test(n);
}

/* Repli sans positions (photo lue par l'OCR, texte collé) : les entrées
   suivent leurs en-têtes de jours explicites. Sans jours, ne pas attribuer
   arbitrairement des cours au lundi. */
function emploiParseTexte(texte) {
    var lignes = String(texte || '').split(/[\n\r]+/);
    var jours = [[], [], [], [], [], [], []];
    var jourCourant = 0;
    var entetesPresents = false;
    var buf = [];
    lignes.forEach(function (ligne) {
        var t = String(ligne || '').trim();
        if (!t) return;
        var mot = (t.match(/^[A-Za-zÀ-ÿ]+/) || [])[0] || '';
        var idx = emploiMotJour(mot);
        /* Un en-tête (Lundi, lun., Mardi 14…) n'est jamais une matière.
           Le retour à une heure plus tôt ne change plus de jour si le
           document donne explicitement ses en-têtes. */
        if (idx >= 0 && !emploiContientPlage(t) &&
            /^[A-Za-zÀ-ÿ]+\.?\s*(?:\d{1,2}(?:\s+[A-Za-zÀ-ÿ]+)?|[,.:–-])?\s*$/.test(t)) {
            jourCourant = idx;
            entetesPresents = true;
            buf = [];
            return;
        }
        if (emploiContientPlage(t)) {
            /* Exemple : « Mardi Chimie 08:00 - 09:00 » sur une seule ligne. */
            if (idx >= 0) {
                jourCourant = idx; entetesPresents = true; buf = [];
                t = t.slice(mot.length).replace(/^[\s.,:;–-]+/, '');
            }
            var plage = emploiLirePlage(t);
            var nom = buf.length ? buf.join(' ').replace(/\s+/g, ' ').trim() :
                t.replace(/^p\d+\s*[·:\-–]\s*/i, '').replace(/\d{1,2}\s*(?:[:.]\s*\d{2}|h\s*\d{0,2}|\s*(?:am|pm)).*$/i, '').trim();
            buf = [];
            /* Sans en-tête de jour explicite, l'ordre des heures ne permet
               pas de déterminer le lundi ou le mardi : ne rien inventer. */
            if (plage && nom && !emploiNomGenerique(nom) && entetesPresents) {
                jours[jourCourant].push({ nom: nom, plage: plage });
            }
        } else if (!/^p\d+$/i.test(t)) {
            var connu = emploiMatiereDe(t) ||
                /^(?:dp\s*\d\s*[-–:]?\s*)?(?:th[eé]orie de la connaissance|theory of knowledge|tok)\b/i.test(t);
            if (connu) buf.push(t);
            else if (entetesPresents && emploiNomPotentiel(t)) {
                /* Une nouvelle ligne inconnue remplace l'éventuel pied de
                   page précédent ; elle n'est retenue qu'avec l'heure suivante. */
                if (buf.length && /^(?:literature|littérature|langue|and|et)\b/i.test(t)) buf.push(t);
                else buf = [t];
            }
        }
    });
    return { jours: jours, colonnes: 0 };
}

/* L'OCR d'une photo lit souvent la grille ligne par ligne :
   « Lundi Mardi », puis « Maths Chimie », puis deux horaires sur la même
   ligne. Garder les positions des mots permet de reconstituer chaque
   colonne ; le texte brut reste disponible si la grille est absente. */
function emploiOcrItems(data) {
    var items = [];
    var mots = (data && Array.isArray(data.words) ? data.words : []).filter(function (mot) {
        return mot && mot.text && mot.text.trim() && mot.bbox &&
            isFinite(mot.bbox.x0) && isFinite(mot.bbox.y0) && isFinite(mot.bbox.y1);
    }).sort(function (a, b) { return a.bbox.y0 - b.bbox.y0; });
    /* Une même plage horaire peut être répartie entre deux lignes OCR
       (08:00 sur une ligne, « - 09:00 » juste en dessous). On regroupe
       par hauteur de caractères avant de séparer les colonnes. */
    var lignes = [];
    mots.forEach(function (mot) {
        var hauteur = Math.max(1, mot.bbox.y1 - mot.bbox.y0);
        var ligne = lignes.find(function (l) {
            return Math.abs(mot.bbox.y0 - l.y) <= Math.max(12, Math.min(75, Math.max(hauteur, l.hauteur) * 0.7));
        });
        if (!ligne) { ligne = { y: mot.bbox.y0, hauteur: hauteur, mots: [] }; lignes.push(ligne); }
        ligne.mots.push(mot);
    });
    lignes.forEach(function (ligne) {
        var mots = ligne.mots.sort(function (a, b) { return a.bbox.x0 - b.bbox.x0; });
        var groupe = [];
        function ajouter() {
            if (!groupe.length) return;
            var premier = groupe[0];
            var hauteur = Math.max.apply(null, groupe.map(function (m) { return m.bbox.y1 - m.bbox.y0; }));
            items.push({ str: groupe.map(function (m) { return m.text; }).join(' '),
                x: premier.bbox.x0, y: -premier.bbox.y0,
                ocrPos: true, hauteur: Math.max(15, hauteur) });
            groupe = [];
        }
        mots.forEach(function (mot) {
            var precedent = groupe[groupe.length - 1];
            var hauteur = mot.bbox.y1 - mot.bbox.y0;
            var hauteurPrecedente = precedent ? precedent.bbox.y1 - precedent.bbox.y0 : 0;
            var seuil = Math.max(20, Math.min(70, Math.max(hauteur, hauteurPrecedente) * 0.9));
            if (precedent && mot.bbox.x0 - precedent.bbox.x1 > seuil) ajouter();
            groupe.push(mot);
        });
        ajouter();
    });
    return items;
}

/* Autre présentation courante : horaires dans la première colonne et
   matières placées à leur hauteur sous les jours. Rien n'est déduit si
   les jours ou les plages ne sont pas explicites. */
function emploiParseGrille(items) {
    var vide = function () { return [[], [], [], [], [], [], []]; };
    var ents = (items || []).filter(function (it) { return it && it.str && Number.isFinite(it.x) && Number.isFinite(it.y); });
    var candidats = ents.map(function (it) { return { idx: emploiMotJour(String(it.str).replace(/[^A-Za-zÀ-ÿ]+/g, ' ').trim()), x: it.x, y: it.y }; })
        .filter(function (it) { return it.idx >= 0; });
    var anchors = [], score = 0;
    candidats.forEach(function (ref) {
        var bande = candidats.filter(function (it) { return Math.abs(it.y - ref.y) <= 8; });
        var uniques = [];
        bande.forEach(function (a) { if (!uniques.some(function (b) { return b.idx === a.idx; })) uniques.push(a); });
        if (uniques.length > score) { anchors = uniques; score = uniques.length; }
    });
    if (anchors.length < 2) return { jours: vide(), colonnes: 0 };
    anchors.sort(function (a, b) { return a.x - b.x; });
    var distance = anchors[1].x - anchors[0].x;
    if (distance < 10) return { jours: vide(), colonnes: 0 };
    var limite = anchors[0].x - Math.max(8, distance * 0.18);
    var yEntete = Math.min.apply(null, anchors.map(function (a) { return a.y; }));
    var lignes = ents.filter(function (it) { return it.x < limite && it.y < yEntete - 3 && emploiLirePlage(it.str); })
        .map(function (it) { return { y: it.y, plage: emploiLirePlage(it.str) }; })
        .sort(function (a, b) { return b.y - a.y; });
    if (!lignes.length) return { jours: vide(), colonnes: anchors.length };
    var cellules = {};
    ents.forEach(function (it) {
        if (it.x < limite || it.y >= yEntete - 3 || emploiLirePlage(it.str) || emploiMotJour(it.str) >= 0 || !emploiNomPotentiel(it.str)) return;
        var col = anchors.reduce(function (a, b) { return Math.abs(b.x - it.x) < Math.abs(a.x - it.x) ? b : a; });
        if (Math.abs(col.x - it.x) > distance * 0.65) return;
        var ligne = lignes.reduce(function (a, b) { return Math.abs(b.y - it.y) < Math.abs(a.y - it.y) ? b : a; });
        var index = lignes.indexOf(ligne), ecart = Infinity;
        if (index > 0) ecart = Math.min(ecart, Math.abs(ligne.y - lignes[index-1].y));
        if (index + 1 < lignes.length) ecart = Math.min(ecart, Math.abs(ligne.y - lignes[index+1].y));
        if (Math.abs(ligne.y - it.y) > Math.min(45, ecart / 2)) return;
        var key = col.idx + ':' + index;
        (cellules[key] || (cellules[key] = [])).push(it);
    });
    var jours = vide();
    Object.keys(cellules).forEach(function (cle) {
        var parts = cle.split(':'), jour = Number(parts[0]), ligne = lignes[Number(parts[1])];
        var nom = cellules[cle].sort(function (a,b) { return b.y - a.y || a.x - b.x; }).map(function (it) { return it.str.trim(); }).join(' ');
        if (nom && !emploiNomGenerique(nom)) jours[jour].push({ nom: nom, plage: ligne.plage });
    });
    jours.forEach(function (liste) { liste.sort(function (a,b) { return a.plage.debut.localeCompare(b.plage.debut); }); });
    return { jours: jours, colonnes: anchors.length };
}

/* Choisir la source qui contient effectivement des cours. Un PDF peut avoir
   une couche texte partielle (en-tête, date, heure isolée) au-dessus d'une
   grille scannée : elle ne doit pas empêcher la lecture de l'image. */
function emploiChoisirLecture(lisibles, ocr) {
    var essais = [
        emploiParseItems(lisibles),
        emploiParseItems(ocr.filter(function (it) { return it.ocrPos; })),
        emploiParseTexte(lisibles.map(function (it) { return it.str; }).join('\n')),
        emploiParseTexte(ocr.filter(function (it) { return !it.ocrPos; }).map(function (it) { return it.str; }).join('\n'))
    ];
    if (typeof devoirsPdfTexteVisuel === 'function') essais.push(emploiParseTexte(devoirsPdfTexteVisuel(lisibles)));
    essais.push(emploiParseGrille(lisibles));
    essais.push(emploiParseGrille(ocr.filter(function (it) { return it.ocrPos; })));
    /* Priorité à la couche native à égalité ; ne jamais mélanger deux
       interprétations contradictoires sans demander à l'élève. */
    return essais.reduce(function (meilleur, candidat) {
        function score(r) { return r.jours.reduce(function (n, liste) { return n + liste.length; }, 0); }
        return score(candidat) > score(meilleur) ? candidat : meilleur;
    }, essais[0]);
}

// Remember exact fixed phrases only in memory so already visible status text can
// follow a language switch without translating filenames or entered content.
var emploiPhrases = [];
// Refresh planning data without opening it over the timetable being edited.
function emploiActualiserPlanning() {
    if (typeof generatePlanning !== 'function') return;
    var emploi=document.getElementById('emploiModal'), planning=document.getElementById('planningModal');
    var garderFerme=!!(emploi && emploi.classList.contains('active') && planning && !planning.classList.contains('active'));
    try { generatePlanning(); }
    finally { if (garderFerme) planning.classList.remove('active'); }
}
function emploiTr(fr, en) {
    if (typeof fr === 'string' && typeof en === 'string' && !emploiPhrases.some(function(p){return p[0]===fr && p[1]===en;})) {
        emploiPhrases.push([fr,en]); if (emploiPhrases.length > 200) emploiPhrases.shift();
    }
    return typeof planningTexte === 'function' ? planningTexte(fr, en) : fr;
}
function emploiActualiserPropositions() {
    var zone=document.getElementById('emploiConfirmation');
    if (!zone || !emploiPropositions.length || !zone.querySelector('[data-eprop]')) return;
    var titre=zone.querySelector('[data-emploi-prop-titre]'), n=emploiPropositions.length;
    if(titre) titre.textContent=n+emploiTr(' cours détecté'+(n>1?'s':'')+' — vérifie chaque ligne (jour, nom, heures) avant d’enregistrer :',(n===1?' class detected':' classes detected')+' — check every row (day, name, times) before saving:');
    var summary=zone.querySelector('[data-emploi-prop-summary]'); if(summary)summary.textContent=emploiTr('Remplacer certains cours déjà importés (facultatif)','Replace some previously imported classes (optional)');
    var aide=zone.querySelector('[data-emploi-prop-aide]'); if(aide)aide.textContent=emploiTr('Aucun ancien cours ne sera retiré sans case cochée. Les cours ajoutés à la main restent inchangés.','No previous class will be removed unless checked. Classes added manually will stay unchanged.');
    var effacer=zone.querySelector('[data-emploi-prop-annuler]');if(effacer)effacer.textContent=emploiTr('Tout effacer','Clear all');
    var sauver=zone.querySelector('[data-emploi-prop-sauver]');if(sauver)sauver.textContent=emploiTr('Enregistrer mes cours','Save my classes');
    var accord=zone.querySelector('#emploiConflitsAccordLabel');
    if(accord && accord.lastChild && accord.lastChild.nodeType===3)accord.lastChild.nodeValue=' '+emploiTr('J’ai vérifié les horaires qui se chevauchent et je veux conserver ces cours en parallèle.','I have checked the overlapping times and want to keep these classes in parallel.');
    zone.querySelectorAll('[data-eprop]').forEach(function(ligne){
        var nom=ligne.querySelector('.ep-nom'), jour=ligne.querySelector('.ep-jour');
        if(jour){jour.setAttribute('aria-label',emploiTr('Jour du cours ','Day of class ')+(nom ? nom.value : '')); Array.from(jour.options).forEach(function(o,i){o.textContent=emploiJours(false)[i];});}
        if(nom){nom.setAttribute('aria-label',emploiTr('Nom du cours','Class name'));nom.placeholder=emploiTr('Cours','Class');}
        var debut=ligne.querySelector('.ep-debut'), fin=ligne.querySelector('.ep-fin'), retirer=ligne.querySelector('button');
        if(debut)debut.setAttribute('aria-label',emploiTr('Début du cours','Class start'));
        if(fin)fin.setAttribute('aria-label',emploiTr('Fin du cours','Class end'));
        if(retirer)retirer.setAttribute('aria-label',emploiTr('Retirer la proposition ','Remove suggestion ')+(nom ? nom.value : ''));
    });
    zone.querySelectorAll('[data-ep-ancien-jour]').forEach(function(el){
        var noeud=el.lastChild, idx=Number(el.getAttribute('data-ep-ancien-jour'));
        if(noeud && noeud.nodeType===3 && idx>=0 && idx<7){var texte=noeud.nodeValue, pos=texte.trimStart().indexOf(' ');if(pos>=0)noeud.nodeValue=' '+emploiJours(true)[idx]+texte.trimStart().slice(pos);}
    });
    emploiActualiserConflits();
}

function emploiActualiserSuppressions() {
    var confirmation=document.getElementById('confirmationAction');
    if(confirmation && Number.isInteger(confirmation.__emploiNombre)) {
        var nombre=confirmation.__emploiNombre, titre=confirmation.querySelector('#confirmationActionTitre');
        if(titre)titre.textContent=emploiTr('Effacer les ','Clear ')+nombre+emploiTr(' cours de l’emploi du temps ?',nombre === 1 ? ' class from the timetable?' : ' classes from the timetable?');
        var detail=confirmation.querySelector('p');if(detail)detail.textContent=emploiTr('Le modèle hebdomadaire et ses révisions générées disparaîtront. Tu peux télécharger tes cours avant de confirmer.','The weekly template and its generated study sessions will be removed. You can download your classes before confirming.');
        var boutons=confirmation.querySelectorAll('button');
        if(boutons[0])boutons[0].textContent=emploiTr('Annuler','Cancel');
        if(boutons[1])boutons[1].textContent=emploiTr('Télécharger mes données','Download my data');
        if(boutons[2])boutons[2].textContent=emploiTr('Effacer les cours','Clear classes');
    }
    document.querySelectorAll('.suppression-toast').forEach(function(toast){
        var donnees=toast.__emploiSuppression;if(!donnees)return;
        var message=toast.querySelector('span'), boutons=toast.querySelectorAll('button');
        if(message) {
            if(message.textContent==='Révisions déplacées — tu peux encore annuler.' || message.textContent==='Study sessions moved — you can still undo.')
                message.textContent=emploiTr('Révisions déplacées — tu peux encore annuler.','Study sessions moved — you can still undo.');
            else message.textContent=emploiTr('Cours « ','Class “')+donnees.nom+emploiTr(' » supprimé','” deleted')+(donnees.liees ? ' · '+donnees.liees+emploiTr(' révision'+(donnees.liees>1?'s':'')+' liée'+(donnees.liees>1?'s':'')+'. Annuler pour les retrouver.',donnees.liees===1?' linked study session. Undo to restore it.':' linked study sessions. Undo to restore them.') : '.');
        }
        if(boutons[0])boutons[0].textContent=emploiTr('Annuler','Undo');
        if(boutons[1])boutons[1].textContent=emploiTr('Déplacer les révisions','Move study sessions');
    });
}

function emploiActualiserStatuts() {
    ['emploiOcrStatut','emploiAjoutStatut','emploiErreurImport'].forEach(function(id) {
        var el=document.getElementById(id); if (!el || !el.textContent) return;
        var paire=emploiPhrases.find(function(p){return el.textContent===p[0] || el.textContent===p[1];});
        if (paire) el.textContent=emploiTr(paire[0],paire[1]);
    });
    var ocr=document.getElementById('emploiOcrStatut');
    if (ocr && ocr.textContent) {
        var texte=ocr.textContent, m;
        m=texte.match(/^(\d+)(?: cours ajouté\(s\) automatiquement\. Tu peux les modifier dans la liste ; complète les cours manquants à la main\.| class\(es\) added automatically\. You can edit them in the list; add missing classes manually\.)$/);
        if(m) ocr.textContent=m[1]+emploiTr(' cours ajouté(s) automatiquement. Tu peux les modifier dans la liste ; complète les cours manquants à la main.',' class(es) added automatically. You can edit them in the list; add missing classes manually.');
        m=texte.match(/^(?:Page (\d+)(?: sur | of )(\d+) — )?(?:Lecture de la photo : |Reading photo: )(\d+) %$/);
        if(m) ocr.textContent=(m[1] ? 'Page '+m[1]+emploiTr(' sur ',' of ')+m[2]+' — ' : '')+emploiTr('Lecture de la photo : ','Reading photo: ')+m[3]+' %';
        m=texte.match(/^(?:Lecture locale du document \(page |Reading the document locally \(page )(\d+)(?: sur | of )(\d+)\)\u2026$/);
        if(m) ocr.textContent=emploiTr('Lecture locale du document (page ','Reading the document locally (page ')+m[1]+emploiTr(' sur ',' of ')+m[2]+')…';
        m=texte.match(/^(?:Ce PDF contient |This PDF contains )(\d+)(?: pages\. Pour protéger ton appareil, sépare-le en documents de 20 pages maximum, puis réessaie\.| pages\. To protect your device, split it into documents of no more than 20 pages and try again\.)$/);
        if(m) ocr.textContent=emploiTr('Ce PDF contient ','This PDF contains ')+m[1]+emploiTr(' pages. Pour protéger ton appareil, sépare-le en documents de 20 pages maximum, puis réessaie.',' pages. To protect your device, split it into documents of no more than 20 pages and try again.');
    }
    var raison=document.querySelector('#emploiConfirmation [data-emploi-diagnostic]');
    if(raison && typeof raison.__emploiDiagnostic==='string') {
        var initial=raison.__emploiDiagnostic;
        var pair=emploiPhrases.find(function(p){return initial===p[0] || initial===p[1];});
        raison.textContent=(pair ? emploiTr(pair[0],pair[1]) : initial)+emploiTr(' Complète les informations manquantes avec le formulaire « Ajouter un cours à la main » ci-dessous.',' Complete the missing information using the Add a class manually form below.');
    }
    var fichier=document.getElementById('emploiFichier'), nom=document.getElementById('emploiNomFichier');
    if (fichier && fichier.files && fichier.files[0] && nom) {
        var nomFichier=fichier.files[0].name;
        if (nom.textContent==='Document sélectionné : '+nomFichier || nom.textContent==='Selected document: '+nomFichier)
            nom.textContent=emploiTr('Document sélectionné : ','Selected document: ')+nomFichier;
    }
}
function emploiJours(court) {
    if (typeof window !== 'undefined' && window.StudyplanI18n) return window.StudyplanI18n.jours(court ? 'short' : undefined);
    return court ? ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] : ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
}

function emploiEstExportSite(texte) {
    var t = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return /study\s*plan(?:\s*i[b8])?/.test(t) && /(?:reveil|petit.dejeuner|temps libre|telephone|wake up|breakfast|free time|phone time)/.test(t) && /\b(?:cours|classes)\b/.test(t);
}

function emploiDiagnosticLecture(texte) {
    var t = String(texte || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (emploiEstExportSite(t)) {
        return emploiTr('Ce document semble être un planning exporté par Studyplan : ses blocs « Cours » ne donnent ni les matières ni les heures de fin. Choisis l’emploi du temps fourni par l’école, avec jours, matières et horaires de début et de fin. Aucun cours n’a été ajouté.', 'This looks like a timetable exported by Studyplan: its “Classes” blocks do not include subjects or end times. Choose the timetable provided by your school, with days, subjects and start and end times. No classes were added.');
    }
    if (t.trim().length < 15) return emploiTr('Le document ne contient pas assez de texte lisible. Essaie une photo nette, bien cadrée et à l’endroit, ou un PDF de l’école. Aucun cours n’a été ajouté.', 'The document does not contain enough readable text. Try a clear, correctly oriented photo or a school PDF. No classes were added.');
    var jours = EMPLOI_JOURS.some(function (j) { return j.mots.some(function (m) { return new RegExp('\\b' + m + '\\b').test(t); }); });
    if (!jours) return emploiTr('Du texte a été lu, mais aucun jour de cours identifiable (lundi, mardi…) n’a été trouvé. Choisis l’emploi du temps de l’école indiquant les jours, ou renseigne chaque jour dans l’ajout manuel. Aucun cours n’a été ajouté.', 'Text was read, but no identifiable school day was found. Choose a school timetable showing the days, or enter each day manually. No classes were added.');
    if (!emploiContientPlage(t)) return emploiTr('Les jours sont lisibles, mais aucune plage complète début–fin (ex. 08:00–09:00) n’a été trouvée. Il manque les heures de fin : utilise un document qui les indique, ou saisis les horaires à la main. Aucun cours n’a été ajouté.', 'The days are readable, but no complete start–end time range was found. Use a document that includes end times, or enter the times manually. No classes were added.');
    return emploiTr('Du texte et des horaires ont été lus, mais les matières n’ont pas pu être reliées avec certitude à leurs jours et horaires. Essaie un PDF de l’école ou une photo nette de la grille complète. Aucun cours n’a été ajouté.', 'Text and times were read, but subjects could not be reliably matched to days and times. Try a school PDF or a clear photo of the complete timetable. No classes were added.');
}

function emploiAnalyserLecture(items) {
    var jours = [[], [], [], [], [], [], []];
    var pages = {};
    (items || []).forEach(function (it) {
        var num = Number(it.page) || 1;
        (pages[num] || (pages[num] = [])).push(it);
    });
    Object.keys(pages).forEach(function (numero) {
        var page = pages[numero];
        var lisibles = page.filter(function (it) { return !it.ocr; });
        var ocr = page.filter(function (it) { return it.ocr; });
        emploiChoisirLecture(lisibles, ocr).jours.forEach(function (liste, idx) {
            jours[idx] = jours[idx].concat(liste);
        });
    });
    jours = jours.map(function (liste) {
        var vus = {};
        return liste.filter(function (c) {
            var cle = c.plage.debut + '|' + c.plage.fin + '|' + String(c.nom).toLowerCase().replace(/\s+/g, ' ').trim();
            if (vus[cle]) return false;
            vus[cle] = true;
            return true;
        });
    });
    var texteLu = (items || []).map(function (it) { return it.str; }).join(' ');
    return { jours: jours, diagnostic: emploiDiagnosticLecture(texteLu), exportSite: emploiEstExportSite(texteLu) };
}

/* ── Le document devient des propositions ─────────────────────────── */

function emploiDire(texte, erreur) {
    var el = document.getElementById('emploiOcrStatut');
    if (!el) return;
    el.textContent = texte || '';
    el.style.color = erreur ? '#b45309' : '#047857';
}

function emploiAnnulerLecture() {
    if (!emploiOcrEnCours) return;
    emploiLectureNumero++;
    emploiOcrEnCours = false;
    var bouton = document.getElementById('emploiAnnulerLecture');
    if (bouton) bouton.hidden = true;
    emploiDire(emploiTr('Lecture annulée. Aucun cours n’a été enregistré.', 'Reading cancelled. No classes were saved.'), false);
}

function emploiProgression(info, page, total, actif) {
    if (!actif() || !info || typeof info.progress !== 'number') return;
    var pct = Math.round(Math.max(0, Math.min(1, info.progress)) * 100);
    emploiDire((page ? 'Page ' + page + emploiTr(' sur ', ' of ') + total + ' — ' : '') + emploiTr('Lecture de la photo : ', 'Reading photo: ') + pct + ' %', false);
}

function emploiPdfItems(fichier, dire, actif) {
    return devoirsChargerPdfJs().then(function () { return fichier.arrayBuffer(); }).then(function (tampon) {
        return window.pdfjsLib.getDocument({ data: tampon }).promise;
    }).then(function (doc) {
        var pages = doc.numPages, items = [];
        if (pages > DEVOIRS_PDF_MAX_PAGES) {
            if (doc.destroy) doc.destroy();
            throw new Error(emploiTr('Ce PDF contient ', 'This PDF contains ') + pages + emploiTr(' pages. Pour protéger ton appareil, sépare-le en documents de 20 pages maximum, puis réessaie.', ' pages. To protect your device, split it into documents of no more than 20 pages and try again.'));
        }
        function pageSuivante(n) {
            if (!actif() || n > pages) return items;
            if (dire) dire(emploiTr('Lecture locale du document (page ', 'Reading the document locally (page ') + n + emploiTr(' sur ', ' of ') + pages + ')…');
            return doc.getPage(n).then(function (page) {
                return page.getTextContent().then(function (tc) {
                    var coucheTexte = devoirsPdfItemsVisuels(page, tc).map(function (it) { return Object.assign({ page: n }, it); });
                    coucheTexte.forEach(function (it) { items.push(it); });
                    return devoirsPdfImageImportante(page).then(function (image) {
                        var cours = emploiChoisirLecture(coucheTexte, []).jours.some(function (liste) { return liste.length; });
                        if (!actif() || (cours && !image)) return;
                        return devoirsPdfCanvas(page).then(function (canvas) {
                            return devoirsChargerTesseract().then(function () {
                                if (!actif()) return null;
                                return window.Tesseract.recognize(canvas, 'fra+eng', Object.assign({}, devoirsOcrOptions(), {
                                    logger: function (info) { emploiProgression(info, n, pages, actif); }
                                }));
                            }).then(function (res) {
                                if (!actif() || !res) return;
                                emploiOcrItems(res.data).forEach(function (it) { items.push(Object.assign({ ocr: true, page: n }, it)); });
                                String((res.data && res.data.text) || '').split(/[\n\r]+/).forEach(function (l) {
                                    if (l && l.trim()) items.push({ str: l, x: 0, y: 0, ocr: true, page: n });
                                });
                            }).finally(function () { canvas.width = 1; canvas.height = 1; });
                        });
                    }).then(function () { return pageSuivante(n + 1); });
                });
            });
        }
        return Promise.resolve().then(function () { return pageSuivante(1); }).finally(function () { if (doc.destroy) doc.destroy(); });
    });
}

function emploiLireDocument() {
    var input = document.getElementById('emploiFichier');
    var fichier = input && input.files && input.files[0];
    if (!fichier) {
        emploiDire(emploiTr('Choisis le document de ton emploi du temps (PDF ou photo).', 'Choose your timetable document (PDF or photo).'), true);
        return;
    }
    if (emploiOcrEnCours) return;
    var nomFichier = document.getElementById('emploiNomFichier');
    if (nomFichier) { nomFichier.textContent = emploiTr('Document sélectionné : ', 'Selected document: ') + fichier.name; nomFichier.hidden = false; }
    var numero = ++emploiLectureNumero;
    var actif = function () { return numero === emploiLectureNumero; };
    emploiOcrEnCours = true;
    emploiImportBrut = localStorage.getItem(EMPLOI_CLE);
    emploiPropositions = [];
    var zone = document.getElementById('emploiConfirmation');
    if (zone) zone.innerHTML = '';
    var annuler = document.getElementById('emploiAnnulerLecture');
    if (annuler) annuler.hidden = false;
    emploiDire(emploiTr('Lecture du document…', 'Reading document…'), false);
    var promesse;
    if (typeof devoirsEstPdf === 'function' && devoirsEstPdf(fichier)) {
        promesse = emploiPdfItems(fichier, function (m) { if (actif()) emploiDire(m, false); }, actif)
            .then(emploiAnalyserLecture);
    } else {
        promesse = devoirsChargerTesseract().then(function () {
            if (!actif()) return '';
            return window.Tesseract.recognize(fichier, 'fra+eng', Object.assign({}, devoirsOcrOptions(), {
                logger: function (info) { emploiProgression(info, 1, 1, actif); }
            })).then(function (res) {
                var items = emploiOcrItems(res && res.data);
                var texte = String((res && res.data && res.data.text) || '');
                var lignes = texte.split(/[\n\r]+/).filter(function (l) { return l.trim(); })
                    .map(function (l) { return { str: l, ocr: true }; });
                var lecture = emploiChoisirLecture([], items.concat(lignes));
                lecture.diagnostic = emploiDiagnosticLecture(texte);
                lecture.exportSite = emploiEstExportSite(texte);
                return lecture;
            });
        });
    }
    promesse.then(function (res) {
        if (!actif()) return;
        emploiOcrEnCours = false;
        if (annuler) annuler.hidden = true;
        emploiImporterLecture(res);
    }).catch(function (e) {
        if (!actif()) return;
        emploiOcrEnCours = false;
        if (annuler) annuler.hidden = true;
        emploiDire((e && e.message) || emploiTr('La lecture a échoué. Ajoute les cours à la main ci-dessous.', 'Reading failed. Add the classes manually below.'), true);
    });
}

/* Les cours lus sont ajoutés au modèle courant, sans effacer les anciens. */
function emploiImporterLecture(res) {
    var store = emploiScolaireLire(), ajoutes = 0, doublons = 0;
    var importId = 'doc:' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    if (!res || res.exportSite) {
        emploiDire((res && res.diagnostic) || emploiTr('Aucun cours reconnu. Ajoute les cours manuellement.', 'No classes recognised. Add the classes manually.'), true); return;
    }
    (res.jours || []).forEach(function (liste, jour) {
        if (jour > 6 || !Array.isArray(liste)) return;
        liste.forEach(function (c) {
            var nom = emploiNettoyerNom(c.nom), plage = c.plage || {};
            if (!nom || !/^\d{2}:\d{2}$/.test(plage.debut || '') || !/^\d{2}:\d{2}$/.test(plage.fin || '') || plage.fin <= plage.debut) return;
            var existant = store.jours[jour].some(function (e) {
                return e.debut === plage.debut && e.fin === plage.fin && e.nom.toLowerCase().replace(/\s+/g, ' ').trim() === nom.toLowerCase().replace(/\s+/g, ' ').trim();
            });
            if (existant) { doublons++; return; }
            var parallele = false;
            store.jours[jour].forEach(function (e) { if (plage.debut < e.fin && plage.fin > e.debut) { e.parallele = true; parallele = true; } });
            store.jours[jour].push({id:emploiId(), nom:nom.slice(0,80), matiere:emploiMatiereDe(nom), debut:plage.debut, fin:plage.fin, src:'doc', importId:importId, parallele:parallele});
            ajoutes++;
        });
    });
    if (!ajoutes) { emploiDire(doublons ? emploiTr('Ces cours sont déjà enregistrés.', 'These classes are already saved.') : ((res.diagnostic || emploiTr('Aucun cours reconnu.', 'No classes recognised.')) + emploiTr(' Ajoute les cours manquants à la main.', ' Add missing classes manually.')), !doublons); return; }
    store.jours.forEach(function (liste) { liste.sort(function (a,b) { return a.debut.localeCompare(b.debut); }); });
    store.at = new Date().toISOString();
    if (!emploiScolaireEcrire(store)) { emploiDire(emploiTr('Enregistrement impossible sur cet appareil. Les anciens cours sont conservés.', 'Unable to save on this device. Existing classes have been kept.'), true); return; }
    emploiPropositions = []; emploiImportBrut = null;
    emploiRendre();
    try { emploiActualiserPlanning(); } catch (e) { console.error('Planning après import', e); }
    emploiDire(ajoutes + emploiTr(' cours ajouté(s) automatiquement. Tu peux les modifier dans la liste ; complète les cours manquants à la main.', ' class(es) added automatically. You can edit them in the list; add missing classes manually.'), false);
}

function emploiMontrerPropositions(res) {
    var propositions = [];
    if (!res.exportSite) res.jours.forEach(function (liste, idx) {
        liste.forEach(function (c) {
            propositions.push({ jour: idx, nom: emploiNettoyerNom(c.nom), matiere: emploiMatiereDe(c.nom), debut: c.plage.debut, fin: c.plage.fin });
        });
    });
    var zone = document.getElementById('emploiConfirmation');
    if (!zone) return;
    if (!propositions.length) {
        emploiPropositions = [];
        var raison = document.createElement('div');
        raison.style.cssText = 'background:#fffbeb;border:1.5px solid #fde68a;border-radius:1rem;padding:0.9rem 1rem;font-size:0.85rem;color:#92400e;';
        raison.setAttribute('data-emploi-diagnostic','');
        raison.__emploiDiagnostic = ((res && res.diagnostic) || emploiDiagnosticLecture(''));
        raison.textContent = raison.__emploiDiagnostic + emploiTr(' Complète les informations manquantes avec le formulaire « Ajouter un cours à la main » ci-dessous.', ' Complete the missing information using the Add a class manually form below.');
        zone.replaceChildren(raison);
        emploiDire(emploiTr('Aucun cours ajouté. La raison est indiquée ci-dessous.', 'No classes added. The reason is shown below.'), true);
        return;
    }
    if (emploiImportBrut === null) emploiImportBrut = localStorage.getItem(EMPLOI_CLE);
    emploiPropositions = propositions.map(function (p, i) { p.cle = 'ep' + i; return p; });
    var lignes = emploiPropositions.map(function (p) {
        return '<div data-eprop="' + p.cle + '" class="ep-ligne" style="display:flex;gap:0.45rem;align-items:center;flex-wrap:wrap;background:#f9fafb;border:1.5px solid #e5e7eb;border-radius:0.8rem;padding:0.55rem;">' +
            '<select class="ep-jour" aria-label="' + emploiTr('Jour du cours ', 'Day of class ') + '' + emploiEchap(p.nom) + '" style="flex:1 1 5.5rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.4rem;font:inherit;font-size:0.8rem;">' +
            emploiJours(false).map(function (j, ji) {
                return '<option value="' + ji + '"' + (ji === p.jour ? ' selected' : '') + '>' + j + '</option>';
            }).join('') + '</select>' +
            '<input class="ep-nom" aria-label="' + emploiTr('Nom du cours', 'Class name') + '" value="' + emploiEchap(p.nom) + '" placeholder="' + emploiTr('Cours', 'Class') + '" style="flex:2 1 9rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.4rem;font:inherit;font-size:0.8rem;">' +
            '<input class="ep-debut" aria-label="' + emploiTr('Début du cours', 'Class start') + '" type="time" value="' + p.debut + '" style="flex:1 1 5rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.4rem;font:inherit;font-size:0.8rem;">' +
            '<span style="color:#56665e;">→</span>' +
            '<input class="ep-fin" aria-label="' + emploiTr('Fin du cours', 'Class end') + '" type="time" value="' + p.fin + '" style="flex:1 1 5rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.4rem;font:inherit;font-size:0.8rem;">' +
            '<button type="button" aria-label="' + emploiTr('Retirer la proposition ', 'Remove suggestion ') + '' + emploiEchap(p.nom) + '" onclick="emploiRetirerProposition(\'' + p.cle + '\')" style="border:none;background:none;color:#dc2626;cursor:pointer;font-size:0.95rem;">✕</button>' +
            '</div>';
    }).join('');
    var anciens = emploiScolaireLire().jours.flatMap(function (liste, jour) {
        return liste.filter(function (c) { return c.src === 'doc'; }).map(function (c) {
            return '<label data-ep-ancien-jour="' + jour + '" style="display:block;padding:0.4rem 0;cursor:pointer;"><input type="checkbox" class="ep-remplacer" value="' + emploiEchap(c.id) + '"> ' +
                emploiJours(true)[jour] + ' ' + c.debut + '–' + c.fin + ' · ' + emploiEchap(c.nom) + '</label>';
        });
    }).join('');
    zone.innerHTML =
        '<div style="background:#f0fdf4;border:1.5px solid #a7f3d0;border-radius:1rem;padding:0.9rem 1rem;">' +
        '<p data-emploi-prop-titre style="margin:0 0 0.6rem;font-size:0.85rem;font-weight:700;color:#065f46;">' + emploiPropositions.length + emploiTr(' cours détecté' + (emploiPropositions.length > 1 ? 's' : '') + ' — vérifie chaque ligne (jour, nom, heures) avant d’enregistrer :', (emploiPropositions.length === 1 ? ' class detected' : ' classes detected') + ' — check every row (day, name, times) before saving:') + '</p>' +
        '<p id="emploiConflitsImport" role="status" style="margin:0.4rem 0;font-weight:800;color:#9a3412;"></p>' +
        '<div style="display:flex;flex-direction:column;gap:0.45rem;">' + lignes + '</div>' +
        (anciens ? '<details style="margin-top:0.8rem;padding:0.7rem;background:#fff;border-radius:0.7rem;"><summary data-emploi-prop-summary>' + emploiTr('Remplacer certains cours déjà importés (facultatif)', 'Replace some previously imported classes (optional)') + '</summary><p data-emploi-prop-aide style="font-size:0.78rem;">' + emploiTr('Aucun ancien cours ne sera retiré sans case cochée. Les cours ajoutés à la main restent inchangés.', 'No previous class will be removed unless checked. Classes added manually will stay unchanged.') + '</p>' + anciens + '</details>' : '') +
        '<label id="emploiConflitsAccordLabel" hidden style="display:block;margin-top:0.7rem;font-size:0.83rem;"><input type="checkbox" id="emploiConflitsAccord"> ' + emploiTr('J’ai vérifié les horaires qui se chevauchent et je veux conserver ces cours en parallèle.', 'I have checked the overlapping times and want to keep these classes in parallel.') + '</label>' +
        '<p id="emploiErreurImport" role="status" style="color:#9a3412;font-size:0.83rem;"></p>' +
        '<div style="display:flex;gap:0.6rem;margin-top:0.7rem;">' +
        '<button type="button" onclick="emploiViderPropositions()" data-emploi-prop-annuler style="flex:1;padding:0.65rem;border:1.5px solid #e5e7eb;border-radius:0.75rem;background:white;color:#374151;font:inherit;font-weight:700;cursor:pointer;">' + emploiTr('Tout effacer', 'Clear all') + '</button>' +
        '<button type="button" onclick="emploiConfirmerPropositions()" data-emploi-prop-sauver style="flex:2;padding:0.65rem;border:none;border-radius:0.75rem;background:linear-gradient(135deg,#059669,#10b981);color:white;font:inherit;font-weight:800;cursor:pointer;">' + emploiTr('Enregistrer mes cours', 'Save my classes') + '</button>' +
        '</div></div>';
    if (zone.addEventListener && !zone.emploiEcoute) {
        zone.addEventListener('input', emploiChangementPropositions);
        zone.addEventListener('change', emploiChangementPropositions);
        zone.emploiEcoute = true;
    }
    emploiActualiserConflits();
    if (typeof window.annoncer === 'function') window.annoncer(emploiPropositions.length + emploiTr(' cours détectés. Vérifie les jours et les heures avant d’enregistrer.', ' classes detected. Check the days and times before saving.'));
    emploiDire('', false);
}

function emploiEchap(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function emploiLirePropositionsCorrigees() {
    return emploiPropositions.map(function (p) {
        var el = document.querySelector('[data-eprop="' + p.cle + '"]');
        return { cle: p.cle, jour: el ? Number(el.querySelector('.ep-jour').value) : p.jour,
            nom: el ? el.querySelector('.ep-nom').value.trim() : p.nom,
            debut: el ? el.querySelector('.ep-debut').value : p.debut,
            fin: el ? el.querySelector('.ep-fin').value : p.fin };
    });
}

function emploiConflitsPropositions(propositions, anciens) {
    var remplaces = Array.from(document.querySelectorAll('.ep-remplacer:checked')).map(function (el) { return el.value; });
    var anciensParJour = (anciens || emploiScolaireLire()).jours.map(function (liste) {
        return liste.filter(function (c) { return remplaces.indexOf(c.id) === -1; });
    });
    var enConflit = {}, total = 0;
    propositions.forEach(function (p, i) {
        if (!(p.jour >= 0 && p.jour <= 6) || !p.debut || !p.fin || p.fin <= p.debut) return;
        anciensParJour[p.jour].forEach(function (c) {
            if (p.debut < c.fin && p.fin > c.debut &&
                !(p.debut === c.debut && p.fin === c.fin && p.nom.toLowerCase() === c.nom.toLowerCase())) {
                enConflit[p.cle] = true; total++;
            }
        });
        propositions.slice(0, i).forEach(function (autre) {
            if (autre.jour === p.jour && p.debut < autre.fin && p.fin > autre.debut &&
                !(p.debut === autre.debut && p.fin === autre.fin && p.nom.toLowerCase() === autre.nom.toLowerCase())) {
                enConflit[p.cle] = true; enConflit[autre.cle] = true; total++;
            }
        });
    });
    return { total: total, lignes: enConflit };
}

function emploiChangementPropositions(event) {
    if (!event.target || event.target.id !== 'emploiConflitsAccord') {
        var accord = document.getElementById('emploiConflitsAccord');
        if (accord) accord.checked = false;
    }
    emploiActualiserConflits();
}

function emploiActualiserConflits() {
    var zone = document.getElementById('emploiConfirmation');
    if (!zone || !emploiPropositions.length) return;
    var resultat = emploiConflitsPropositions(emploiLirePropositionsCorrigees());
    emploiPropositions.forEach(function (p) {
        var el = document.querySelector('[data-eprop="' + p.cle + '"]');
        if (!el) return;
        el.style.background = resultat.lignes[p.cle] ? '#fff7ed' : '#f9fafb';
        el.style.borderColor = resultat.lignes[p.cle] ? '#ea580c' : '#e5e7eb';
    });
    var message = document.getElementById('emploiConflitsImport');
    if (message) message.textContent = resultat.total ? resultat.total + emploiTr(' conflit' + (resultat.total > 1 ? 's' : '') + ' horaire' + (resultat.total > 1 ? 's' : '') + ' — les vérifier avant d’enregistrer.', resultat.total === 1 ? ' scheduling conflict — check it before saving.' : ' scheduling conflicts — check them before saving.') : emploiTr('Aucun conflit horaire détecté.', 'No scheduling conflicts detected.');
    var label = document.getElementById('emploiConflitsAccordLabel');
    if (label) label.hidden = !resultat.total;
    return resultat;
}

function emploiRetirerProposition(cle) {
    emploiPropositions = emploiPropositions.filter(function (p) { return p.cle !== cle; });
    var el = document.querySelector('[data-eprop="' + cle + '"]');
    if (el) el.remove();
    if (!emploiPropositions.length) emploiViderPropositions();
    else emploiChangementPropositions({});
}

function emploiViderPropositions() {
    emploiPropositions = [];
    emploiImportBrut = null;
    var zone = document.getElementById('emploiConfirmation');
    if (zone) zone.innerHTML = '';
    var f = document.getElementById('emploiFichier');
    if (f) f.value = '';
}

function emploiConfirmerPropositions() {
    var erreur = document.getElementById('emploiErreurImport');
    function refuser(message) { if (erreur) erreur.textContent = message; emploiDire(message, true); }
    if (!emploiPropositions.length) return refuser(emploiTr('Aucun cours à enregistrer.', 'No classes to save.'));
    if (localStorage.getItem(EMPLOI_CLE) !== emploiImportBrut) {
        return refuser(emploiTr('Ton emploi du temps a changé pendant la lecture. Relis le document avant de confirmer. Rien n’a été effacé.', 'Your timetable changed while reading. Read the document again before confirming. Nothing was deleted.'));
    }
    var propositions = emploiLirePropositionsCorrigees();
    var vues = {}, invalides = false;
    propositions = propositions.filter(function (p) {
        if (!Number.isInteger(p.jour) || p.jour < 0 || p.jour > 6 || !p.nom ||
            !/^\d{2}:\d{2}$/.test(p.debut) || !/^\d{2}:\d{2}$/.test(p.fin) || p.fin <= p.debut) {
            invalides = true; return false;
        }
        var cle = [p.jour, p.debut, p.fin, p.nom.toLowerCase().replace(/\s+/g, ' ').trim()].join('|');
        if (vues[cle]) return false;
        vues[cle] = true;
        return true;
    });
    if (invalides) return refuser(emploiTr('Corrige les lignes incomplètes ou les horaires invalides avant d’enregistrer. Rien n’a changé.', 'Correct incomplete rows or invalid times before saving. Nothing has changed.'));
    if (!propositions.length) return refuser(emploiTr('Aucun cours valide à enregistrer. Rien n’a changé.', 'No valid classes to save. Nothing has changed.'));
    var store = emploiScolaireLire();
    var conflits = emploiConflitsPropositions(propositions, store);
    var accord = document.getElementById('emploiConflitsAccord');
    if (conflits.total && (!accord || !accord.checked)) {
        return refuser(conflits.total + emploiTr(' conflit(s) horaire(s) : vérifie les lignes orange et confirme explicitement si ces cours sont parallèles. Rien n’a changé.', ' scheduling conflict(s): check the orange rows and explicitly confirm if these classes are simultaneous. Nothing has changed.'));
    }
    /* Ancien import sans empreinte : aucun retrait automatique. Seules les
       cases cochées par l'élève peuvent retirer des cours src=doc. */
    var ids = Array.from(document.querySelectorAll('.ep-remplacer:checked')).map(function (el) { return el.value; });
    var retires = 0;
    store.jours = store.jours.map(function (liste) { return liste.filter(function (c) {
        if (c.src === 'doc' && ids.indexOf(c.id) !== -1) { retires++; return false; }
        return true;
    }); });
    if (conflits.total) propositions.forEach(function (p) {
        store.jours[p.jour].forEach(function (c) {
            if (p.debut < c.fin && p.fin > c.debut &&
                !(p.debut === c.debut && p.fin === c.fin && p.nom.toLowerCase() === c.nom.toLowerCase())) c.parallele = true;
        });
    });
    var importId = 'doc:' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    var ajoutes = 0;
    propositions.forEach(function (p) {
        if (store.jours[p.jour].some(function (c) {
            return c.debut === p.debut && c.fin === p.fin &&
                c.nom.toLowerCase().replace(/\s+/g, ' ').trim() === p.nom.toLowerCase().replace(/\s+/g, ' ').trim();
        })) return; /* une ligne déjà enregistrée reste intacte */
        store.jours[p.jour].push({ id: emploiId(), nom: p.nom.slice(0, 80), matiere: emploiMatiereDe(p.nom),
            debut: p.debut, fin: p.fin, src: 'doc', importId: importId, parallele: !!conflits.lignes[p.cle] });
        ajoutes++;
    });
    if (!ajoutes && !retires) return refuser(emploiTr('Ces cours sont déjà enregistrés. Rien n’a changé.', 'These classes are already saved. Nothing has changed.'));
    store.jours.forEach(function (liste) { liste.sort(function (a, b) { return a.debut.localeCompare(b.debut); }); });
    store.at = new Date().toISOString();
    if (!emploiScolaireEcrire(store)) return refuser(emploiTr('Enregistrement impossible sur cet appareil. Les anciens cours sont conservés.', 'Unable to save on this device. Existing classes have been kept.'));
    emploiViderPropositions();
    emploiRendre();
    try { emploiActualiserPlanning(); } catch (e) { console.error('Planning après import', e); }
    emploiDire(ajoutes + emploiTr(' cours ajouté' + (ajoutes > 1 ? 's' : ''), ajoutes === 1 ? ' class added' : ' classes added') + (retires ? ', ' + retires + emploiTr(' ancien(s) cours remplacé(s) après ton choix', ' previous class(es) replaced as selected') : '') + '.', false);
}

/* ── Ajout manuel, liste, effacement ──────────────────────────────── */

var emploiEditionId = '';

function emploiEditionFinir() {
    emploiEditionId = '';
    var bouton = document.getElementById('emploiAjouterBouton');
    if (bouton) bouton.textContent = emploiTr('Ajouter le cours', 'Add class');
    var annuler = document.getElementById('emploiAnnulerEdition');
    if (annuler) annuler.hidden = true;
}

function emploiEditer(id) {
    var store = emploiScolaireLire();
    for (var jour = 0; jour < 7; jour++) {
        var cours = store.jours[jour].find(function (c) { return c.id === id; });
        if (!cours) continue;
        emploiEditionId = id;
        ['Jour', 'Nom', 'Debut', 'Fin'].forEach(function (champ) {
            var el = document.getElementById('emploiManuel' + champ);
            if (el) el.value = champ === 'Jour' ? String(jour) : cours[champ.toLowerCase()];
        });
        var bouton = document.getElementById('emploiAjouterBouton');
        if (bouton) bouton.textContent = emploiTr('Enregistrer le cours', 'Save class');
        var annuler = document.getElementById('emploiAnnulerEdition');
        if (annuler) annuler.hidden = false;
        var nom = document.getElementById('emploiManuelNom');
        if (nom && nom.focus) nom.focus();
        return;
    }
}

function emploiChoisirConflit(conflits, suite) {
    var zone = document.getElementById('emploiConflit');
    var texte = document.getElementById('emploiConflitTexte');
    if (!zone || !texte) return; /* Jamais de remplacement implicite. */
    texte.textContent = emploiTr('Ce créneau chevauche : ', 'This time slot overlaps: ') + conflits.map(function (c) {
        return '« ' + c.nom + ' » (' + c.debut + '–' + c.fin + ')';
    }).join(', ') + '.';
    zone.hidden = false;
    ['remplacer', 'garder', 'annuler'].forEach(function (choix) {
        var bouton = document.getElementById('emploiConflit' + choix.charAt(0).toUpperCase() + choix.slice(1));
        if (!bouton) return;
        bouton.onclick = function () {
            zone.hidden = true;
            var ajout = document.getElementById('emploiAjouterBouton');
            if (ajout && ajout.focus) ajout.focus();
            suite(choix);
        };
        if (choix === 'annuler' && bouton.focus) bouton.focus();
    });
}

function emploiAjouterManuel() {
    var jourLu = (document.getElementById('emploiManuelJour') || {}).value;
    var jour = jourLu === '' || jourLu == null ? NaN : Number(jourLu);
    var nom = String((document.getElementById('emploiManuelNom') || {}).value || '').trim();
    var debut = (document.getElementById('emploiManuelDebut') || {}).value || '';
    var fin = (document.getElementById('emploiManuelFin') || {}).value || '';
    var zone = document.getElementById('emploiAjoutStatut');
    function dire(t, err) { if (zone) { zone.textContent = t; zone.style.color = err ? '#b45309' : '#047857'; } }
    if (!Number.isInteger(jour) || jour < 0 || jour > 6 || !nom || !/^\d{2}:\d{2}$/.test(debut) || !/^\d{2}:\d{2}$/.test(fin) || fin <= debut) {
        dire(emploiTr('Jour, nom et heures (fin après le début) sont nécessaires.', 'A day, name and times (end after start) are required.'), true);
        return;
    }
    var brutAvant = localStorage.getItem(EMPLOI_CLE);
    var store = emploiScolaireLire();
    var ancien = null;
    var ancienJour = -1;
    if (emploiEditionId) for (var j = 0; j < 7; j++) {
        ancien = store.jours[j].find(function (c) { return c.id === emploiEditionId; });
        if (ancien) { ancienJour = j; break; }
    }
    if (emploiEditionId && !ancien) { emploiEditionFinir(); dire(emploiTr('Ce cours n’existe plus. Réessaie.', 'This class no longer exists. Try again.'), true); return; }
    var conflits = store.jours[jour].filter(function (c) {
        return c.id !== emploiEditionId && debut < c.fin && fin > c.debut;
    });
    if (conflits.length) {
        emploiChoisirConflit(conflits, appliquer);
        return;
    }
    appliquer('aucun');

    function appliquer(choix) {
    if (choix === 'annuler') { dire(emploiTr('Modification annulée.', 'Change cancelled.'), true); return; }
    if (localStorage.getItem(EMPLOI_CLE) !== brutAvant) {
        dire(emploiTr('L’emploi du temps a changé. Réessaie sans perdre les nouveaux cours.', 'The timetable has changed. Try again without losing the new classes.'), true); return;
    }
    var parallele = ancien ? !!ancien.parallele : false;
    if (choix === 'remplacer') {
        var ids = conflits.map(function (c) { return c.id; });
        store.jours[jour] = store.jours[jour].filter(function (c) { return ids.indexOf(c.id) === -1; });
        parallele = false;
    } else if (choix === 'garder') {
        parallele = true;
        conflits.forEach(function (c) { c.parallele = true; });
    }
    if (ancien) store.jours[ancienJour] = store.jours[ancienJour].filter(function (c) { return c.id !== emploiEditionId; });
    store.jours[jour].push({ id: ancien ? ancien.id : emploiId(), nom: nom.slice(0, 80),
        matiere: emploiMatiereDe(nom), debut: debut, fin: fin, src: ancien ? ancien.src : 'manuel',
        importId: ancien ? ancien.importId : undefined, parallele: parallele });
    store.jours[jour].sort(function (a, b) { return a.debut.localeCompare(b.debut); });
    store.at = new Date().toISOString();
    if (!emploiScolaireEcrire(store)) {
        dire(emploiTr('Enregistrement impossible sur cet appareil. Tes modifications sont conservées dans le formulaire.', 'Unable to save on this device. Your changes remain in the form.'), true);
        return;
    }
    ['emploiManuelNom', 'emploiManuelDebut', 'emploiManuelFin'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.value = '';
    });
    dire(ancien ? emploiTr('Cours modifié ✓', 'Class updated ✓') : emploiTr('Cours ajouté ✓', 'Class added ✓'), false);
    emploiEditionFinir();
    emploiRendre();
    try { emploiActualiserPlanning(); } catch (e) {}
    }
}

function emploiSupprimer(id) {
    var store = emploiScolaireLire();
    var jour = store.jours.findIndex(function (liste) {
        return liste.some(function (c) { return c.id === id; });
    });
    if (jour < 0) return;
    if (emploiEditionId === id) emploiEditionFinir();
    var index = store.jours[jour].findIndex(function (c) { return c.id === id; });
    if (index < 0) return;
    var cours = store.jours[jour][index];
    var options = typeof emploiScolaireOptionsJour === 'function' ? emploiScolaireOptionsJour() : {};
    var liees = typeof emploiScolaireTrous === 'function' && typeof emploiScolaireBlocsTravail === 'function'
        ? emploiScolaireTrous(store.jours[jour]).filter(function (trou) { return trou.avant.id === id; })
            .reduce(function (blocs, trou) {
                return blocs.concat(emploiScolaireBlocsTravail(trou, options).filter(function (b) { return b.id.indexOf('emploi-rev-') === 0; }));
            }, []) : [];
    var restantes = store.jours[jour].filter(function (c) { return c.id !== id; });
    var trous = typeof emploiScolaireTrous === 'function' ? emploiScolaireTrous(restantes, 60) : [];
    var deplaces = [];
    function actualiser() {
        emploiRendre();
        try { emploiActualiserPlanning(); } catch (e) {}
    }
    suppressionAvecAnnulation({
        message: emploiTr('Cours « ', 'Class “') + cours.nom + emploiTr(' » supprimé', '” deleted') + (liees.length ? ' · ' + liees.length + emploiTr(' révision' + (liees.length > 1 ? 's' : '') + ' liée' + (liees.length > 1 ? 's' : '') + '. Annuler pour les retrouver.', liees.length === 1 ? ' linked study session. Undo to restore it.' : ' linked study sessions. Undo to restore them.') : '.'),
        retirer: function () {
            var courant = emploiScolaireLire();
            courant.jours[jour] = courant.jours[jour].filter(function (c) { return c.id !== id; });
            courant.at = new Date().toISOString();
            emploiScolaireEcrire(courant);
        },
        restaurer: function () {
            if (deplaces.length && typeof customEvents !== 'undefined') {
                customEvents = customEvents.filter(function (e) { return !e || deplaces.indexOf(e.id) === -1; });
                if (typeof v3Save === 'function') v3Save();
            }
            var courant = emploiScolaireLire();
            if (!courant.jours[jour].some(function (c) { return c.id === id; })) {
                courant.jours[jour].splice(Math.min(index, courant.jours[jour].length), 0, cours);
                emploiScolaireEcrire(courant);
            }
        },
        deplacer: liees.length && trous.length ? function () {
            if (typeof customEvents === 'undefined') return;
            /* Uniquement dans un creux encore libre entre deux cours ; le
               moteur adapte les autres études autour de ce bloc fixé. */
            liees.forEach(function (bloc) {
                var place = trous.filter(function (t) { return t.fin - t.debut >= bloc.duree + 15; })[0];
                if (!place) return;
                var debut = place.debut + 5;
                var identifiant = 'emploi-rev-deplace-' + id + '-' + Date.now() + '-' + deplaces.length;
                customEvents.push({ id: identifiant, day: jour, title: bloc.titre,
                    startTime: emploiM2H(debut), endTime: emploiM2H(debut + bloc.duree),
                    type: 'study', icon: bloc.icone, pinned: true, source: 'emploi-deplace', timestamp: Date.now() });
                deplaces.push(identifiant);
                place.debut = debut + bloc.duree + 10;
            });
            if (typeof v3Save === 'function') v3Save();
        } : null,
        actualiser: actualiser
    });
    var toasts = document.querySelectorAll('.suppression-toast');
    var dernierToast = toasts[toasts.length - 1];
    if (dernierToast) dernierToast.__emploiSuppression = {nom:cours.nom, liees:liees.length};
}

function emploiRendre() {
    var zone = document.getElementById('emploiListe');
    if (!zone) return;
    var store = emploiScolaireLire();
    var nomsJours = emploiJours(false);
    var total = 0;
    var html = nomsJours.map(function (nom, idx) {
        var liste = store.jours[idx];
        if (!liste.length) return '';
        total += liste.length;
        return '<div class="emploi-jour" style="margin-bottom:0.6rem;"><p class="emploi-jour-titre" style="margin:0 0 0.3rem;font-size:0.8rem;font-weight:800;color:#374151;">' + nom + '</p>' +
            liste.map(function (c) {
                return '<div class="emploi-cours" style="display:flex;align-items:center;gap:0.5rem;background:#f9fafb;border:1.5px solid #e5e7eb;border-radius:0.7rem;padding:0.45rem 0.6rem;margin-bottom:0.3rem;">' +
                    '<span style="font-size:0.95rem;">🏫</span>' +
                    '<div style="flex:1;min-width:0;"><p style="margin:0;font-weight:700;color:#111827;font-size:0.82rem;">' + emploiEchap(c.nom) + (c.matiere && c.matiere !== c.nom ? ' <span style="font-weight:600;color:#059669;font-size:0.72rem;">· ' + emploiEchap(c.matiere) + '</span>' : '') + '</p>' +
                    '<p style="margin:0;font-size:0.72rem;color:#6b7280;">' + c.debut + ' → ' + c.fin + '</p></div>' +
                    '<button type="button" aria-label="' + emploiTr('Modifier ', 'Edit ') + '' + emploiEchap(c.nom) + '" onclick="emploiEditer(' + emploiEchap(JSON.stringify(c.id)) + ')" style="border:none;background:none;color:#047857;cursor:pointer;font-size:0.9rem;">✏️</button>' +
                    '<button type="button" aria-label="' + emploiTr('Supprimer ', 'Delete ') + '' + emploiEchap(c.nom) + '" onclick="emploiSupprimer(' + emploiEchap(JSON.stringify(c.id)) + ')" style="border:none;background:none;color:#dc2626;cursor:pointer;font-size:0.9rem;">🗑️</button></div>';
            }).join('') + '</div>';
    }).join('');
    var contenu = total
        ? '<div class="emploi-resume" style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.6rem;">' +
            '<p style="margin:0;font-size:0.82rem;font-weight:700;color:#065f46;">' + total + emploiTr(' cours enregistré' + (total > 1 ? 's' : '') + ' — modèle appliqué chaque semaine', (total === 1 ? ' class saved' : ' classes saved') + ' — template applied every week') + '</p>' +
            '<button type="button" onclick="emploiToutEffacer()" style="border:1px solid #fca5a5;background:#fff;color:#b91c1c;border-radius:0.5rem;padding:0.4rem;font:inherit;font-weight:700;font-size:0.78rem;cursor:pointer;white-space:nowrap;">' + emploiTr('Tout effacer', 'Clear all') + '</button></div>' + html
        : '<p class="emploi-vide" style="margin:0;font-size:0.82rem;color:#56665e;">' + emploiTr('Aucun cours pour l’instant : sans emploi du temps, le planning garde des créneaux « Cours » génériques.', 'No classes yet: without a timetable, the schedule keeps generic “Classes” time slots.') + '</p>';
    // When only labels change, update existing nodes instead of losing keyboard focus.
    var copie = document.createElement('div'); copie.innerHTML = contenu;
    function compatible(a,b) {
        if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName || a.childNodes.length !== b.childNodes.length) return false;
        if (a.nodeType === 1) {
            var aa=Array.from(a.attributes).filter(function(x){return x.name !== 'aria-label';});
            var bb=Array.from(b.attributes).filter(function(x){return x.name !== 'aria-label';});
            if (aa.length !== bb.length || aa.some(function(x){return b.getAttribute(x.name) !== x.value;})) return false;
        }
        for (var i=0;i<a.childNodes.length;i++) if (!compatible(a.childNodes[i],b.childNodes[i])) return false;
        return true;
    }
    function mettreAJour(a,b) {
        if (a.nodeType===3) { a.nodeValue=b.nodeValue; return; }
        if (a.nodeType===1 && b.hasAttribute('aria-label')) a.setAttribute('aria-label',b.getAttribute('aria-label'));
        for(var i=0;i<a.childNodes.length;i++) mettreAJour(a.childNodes[i],b.childNodes[i]);
    }
    if (zone.childNodes.length === copie.childNodes.length && Array.from(zone.childNodes).every(function(n,i){return compatible(n,copie.childNodes[i]);})) { Array.from(zone.childNodes).forEach(function(n,i){mettreAJour(n,copie.childNodes[i]);}); } else zone.innerHTML=contenu;
}

function emploiExporterAvantEffacement() {
    var blob = new Blob([JSON.stringify(emploiScolaireLire(), null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var lien = document.createElement('a');
    lien.href = url;
    lien.download = 'studyplan-emploi-du-temps.json';
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function emploiToutEffacer() {
    var nombre = emploiScolaireLire().jours.reduce(function (n, liste) { return n + liste.length; }, 0);
    if (!nombre) return;
    confirmerAction({
        titre: emploiTr('Effacer les ', 'Clear ') + nombre + emploiTr(' cours de l’emploi du temps ?', nombre === 1 ? ' class from the timetable?' : ' classes from the timetable?'),
        detail: emploiTr('Le modèle hebdomadaire et ses révisions générées disparaîtront. Tu peux télécharger tes cours avant de confirmer.', 'The weekly template and its generated study sessions will be removed. You can download your classes before confirming.'),
        action: emploiTr('Effacer les cours', 'Clear classes'),
        exporter: emploiExporterAvantEffacement,
        confirmer: function () {
            emploiScolaireVider();
            emploiEditionFinir();
            emploiRendre();
            try { emploiActualiserPlanning(); } catch (e) {}
        }
    });
    var confirmation = document.getElementById('confirmationAction');
    if (confirmation) confirmation.__emploiNombre = nombre;
}

/* ── Navigation dans le parcours ──────────────────────────────────── */

function showEmploiPage(mode) {
    emploiAccessibiliteLangue();
    /* Le parcours de profil reste blanc même si le compte est déjà complet. */
    var libre = document.getElementById('freeTimeModal');
    if (mode !== 'profil' && mode !== 'section') {
        mode = (libre && libre.classList.contains('active')) || !window.__profilComplet ? 'profil' : 'section';
    }
    if (typeof routineChangerVue === 'function') routineChangerVue('emploi', mode === 'profil');
    document.querySelectorAll('.context-modal').forEach(function (el) {
        if (el.id !== 'emploiModal') el.classList.remove('active');
    });
    document.querySelectorAll('.app-panel').forEach(function (el) { el.classList.remove('active'); });
    var modal = document.getElementById('emploiModal');
    if (modal) modal.classList.add('active');
    emploiRendre();
    if (typeof memoireMarquerEtape === 'function') { try { memoireMarquerEtape('emploi'); } catch (e) {} }
    if (typeof boiteVerifierReceptionEmploi === 'function') boiteVerifierReceptionEmploi();
}

function goBackFromEmploi() {
    var modal = document.getElementById('emploiModal');
    if (modal) modal.classList.remove('active');
    /* Le retour dépend du parcours affiché, pas de l'état du compte. */
    var mode = modal && modal.dataset && modal.dataset.routineMode;
    if (mode === 'section' || (!mode && window.__profilComplet)) {
        if (typeof generatePlanning === 'function') generatePlanning();
        else { var planning = document.getElementById('planningModal'); if (planning) planning.classList.add('active'); }
        return;
    }
    if (typeof goToFreeTime === 'function') goToFreeTime();
}

function validateEmploiTemps() {
    /* Continuer referme la page Emploi du temps puis ouvre le
       planning : avant, la page restait affichée par-dessus et le
       bouton semblait ne rien faire. */
    function versLePlanning() {
        var modal = document.getElementById('emploiModal');
        if (modal) modal.classList.remove('active');
        if (typeof generatePlanning === 'function') generatePlanning();
    }
    /* En DP2, juste après l'insertion de l'emploi du temps scolaire, on
       demande si l'élève fait le bac national (les créneaux du bac sont
       réservés : samedi 8h00-13h00, vendredi 14h55-16h25). */
    if (typeof ibYear !== 'undefined' && ibYear === 'DP2' && typeof devoirsPoserQuestionBac === 'function' &&
        typeof devoirsBacADemander === 'function' && devoirsBacADemander()) {
        devoirsPoserQuestionBac(function () {
            versLePlanning();
        });
        return;
    }
    versLePlanning();
}

function emploiAccessibiliteLangue() {
    var modal = document.getElementById('emploiModal');
    var retour = modal && modal.querySelector('.study-back');
    if (retour) retour.setAttribute('aria-label', emploiTr('Revenir à la page précédente','Return to the previous page'));
    var bouton = document.getElementById('emploiAjouterBouton');
    if (bouton) bouton.textContent = emploiEditionId ? emploiTr('Enregistrer le cours', 'Save class') : emploiTr('Ajouter le cours', 'Add class');
}
function initEmploiTemps() {
    emploiAccessibiliteLangue();
    emploiRendre();
}

// Refresh the saved list, not the import form: it may contain unsaved corrections.
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('studyplan:langue', function () {
    var modal = document.getElementById('emploiModal');
    if (!modal || !modal.classList.contains('active')) return;
    emploiAccessibiliteLangue();
    emploiActualiserStatuts();
    emploiActualiserPropositions();
    emploiActualiserSuppressions();
    var conflit=document.getElementById('emploiConflitTexte');
    if(conflit) {
        var texte=conflit.textContent, fr='Ce créneau chevauche : ', en='This time slot overlaps: ';
        if(texte.indexOf(fr)===0 || texte.indexOf(en)===0)conflit.textContent=emploiTr(fr,en)+texte.slice(texte.indexOf(fr)===0 ? fr.length : en.length);
    }
    emploiRendre();
    var bouton = document.getElementById('emploiAjouterBouton');
    if (bouton) bouton.textContent = emploiEditionId ? emploiTr('Enregistrer le cours', 'Save class') : emploiTr('Ajouter le cours', 'Add class');
});
