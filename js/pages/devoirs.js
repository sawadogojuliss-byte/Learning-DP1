/* ============================================================
   PAGE Devoirs & Examens
   Deux parties :
   - Devoirs : composition à une date précise + heures de révision
     insérées dans les moments où l'élève n'est pas en cours.
   - Examens : le planning des épreuves lu une semaine à l'avance
     déclenche un programme de révisions (semaine avant : révisions et
     exercices sur les matières à examiner, sans CAS, mémoire ni éval
     interne ; semaine des examens : les épreuves + quelques révisions,
     et une matière composée n'est plus jamais révisée).
   La lecture automatique ajoute les lignes complètes : elles restent
   modifiables, et les lignes incomplètes ne sont pas inventées.
   Vue : pages/devoirs.html
   ============================================================ */

var DEVOIRS_CLE = 'studyPlanIB_devoirs';
var DEVOIRS_MAX_SEANCES = 6;
var devoirsOngletActif = 'devoirs';
var devoirsOcrEnCours = false;
var devoirsFileCourant = null;
var devoirsPropositions = [];
var devoirsPropositionsGenre = 'devoirs';

// Traduire les messages d'interface seulement, jamais les données stockées.
function devoirsTr(key, fallback, values) {
    return window.StudyplanI18n ? window.StudyplanI18n.t(key, values) : fallback.replace(/\{(\w+)\}/g, function (_, k) { return values && values[k] != null ? String(values[k]) : _; });
}
function devoirsTrHtml(key, fallback, values) { return devoirsEchap(devoirsTr(key, fallback, values)); }

/* ── Stockage ──────────────────────────────────────────────────────── */

function devoirsLireStore() {
    try {
        var d = JSON.parse(localStorage.getItem(DEVOIRS_CLE) || 'null');
        if (d && typeof d === 'object') {
            return {
                bac: (d.bac === true || d.bac === false) ? d.bac : null,
                bacDemande: d.bacDemande === 2 ? 2 : 0,
                bacModifieAt: Number.isFinite(Number(d.bacModifieAt)) && Number(d.bacModifieAt) > 0 ? Number(d.bacModifieAt) : 0,
                devoirs: Array.isArray(d.devoirs) ? d.devoirs.filter(function (x) { return x && x.id; }) : [],
                examens: Array.isArray(d.examens) ? d.examens.filter(function (x) { return x && x.id; }) : []
            };
        }
    } catch (e) {}
    return { bac: null, bacDemande: 0, bacModifieAt: 0, devoirs: [], examens: [] };
}

/* Chaque écriture date les devoirs modifiés et note les suppressions
   (js/synchro.js). `brut` : restauration d'une sauvegarde, rien n'est daté. */
function devoirsEcrireStore(store, opts) {
    if (!(opts && opts.brut) && store) {
        var avant = devoirsLireStore();
        // La réponse est un champ indépendant des devoirs : dater tout changement
        // pour qu'une ancienne copie du compte ne puisse pas rétablir l'inverse.
        if ((store.bac === true || store.bac === false) && store.bac !== avant.bac)
            store.bacModifieAt = Math.max(Date.now(), avant.bacModifieAt + 1);
        else if (!store.bacModifieAt) store.bacModifieAt = avant.bacModifieAt;
        if (typeof syncEstampiller === 'function') {
            syncEstampiller('devoirs', store.devoirs, avant.devoirs);
            syncEstampiller('examens', store.examens, avant.examens);
        }
    }
    try { localStorage.setItem(DEVOIRS_CLE, JSON.stringify(store)); } catch (e) {}
}

function devoirsFaitBac() {
    return devoirsLireStore().bac === true;
}

function devoirsStoreCompact() {
    var s = devoirsLireStore();
    return { bac: s.bac, bacDemande: s.bacDemande, bacModifieAt: s.bacModifieAt, devoirs: s.devoirs, examens: s.examens };
}

function devoirsId(prefixe) {
    return prefixe + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ── La question du bac national ───────────────────────────────────── */
/* Posée aux DP2 : à l'inscription juste après les matières, et par un
   popup aux élèves déjà inscrits qui n'ont pas encore répondu. */

/* Le popup doit atteindre tous les DP2 déjà connectés : ceux qui n'ont
   jamais répondu, et une fois de plus ceux qui avaient répondu avant
   que la réponse ne s'applique vraiment au planning (version 1). */
function devoirsBacADemander() {
    var s = devoirsLireStore();
    if (s.bac === true || s.bac === false) return s.bacDemande !== 2;
    return true;
}

function devoirsPoserQuestionBac(apres, forcer) {
    var store = devoirsLireStore();
    /* Déjà répondu sous la version actuelle : plus jamais de popup.
       Une réponse plus ancienne (avant que « Oui » n'applique vraiment
       les créneaux du bac) mérite une nouvelle demande. */
    if (!forcer && store.bacDemande === 2 && (store.bac === true || store.bac === false)) {
        if (typeof apres === 'function') apres();
        return;
    }
    var ancien = document.getElementById('bacQuestionModal');
    if (ancien) ancien.remove();
    var voile = document.createElement('div');
    voile.id = 'bacQuestionModal';
    voile.setAttribute('role', 'dialog');
    voile.setAttribute('aria-modal', 'true');
    voile.setAttribute('aria-labelledby', 'bacQuestionTitre');
    voile.style.cssText = 'position:fixed;inset:0;background:rgba(17,24,39,0.55);z-index:320;display:flex;align-items:center;justify-content:center;padding:1rem;';
    voile.innerHTML =
        '<div style="background:white;border-radius:1.25rem;max-width:26rem;width:100%;padding:1.5rem;box-shadow:0 20px 50px rgba(0,0,0,0.25);text-align:center;">' +
        '<div style="font-size:2.2rem;line-height:1;">🎓</div>' +
        '<h3 id="bacQuestionTitre" style="margin:0.6rem 0 0.35rem;font-size:1.15rem;font-weight:800;color:#111827;">' + devoirsTrHtml('work.bacQuestion', 'Fais-tu le bac national ?') + '</h3>' +
        '<p style="margin:0 0 1.1rem;font-size:0.88rem;color:#6b7280;line-height:1.5;">' + devoirsTrHtml('work.bacHelp', 'Si oui, les créneaux réservés au bac entrent dans ton emploi du temps : le vendredi de 14h55 à 16h25 et le samedi de 8h00 à 13h00.') + '</p>' +
        '<div style="display:flex;gap:0.6rem;">' +
        '<button id="bacQuestionNon" style="flex:1;padding:0.8rem;border:1.5px solid #e5e7eb;border-radius:0.8rem;background:#f9fafb;color:#374151;font:inherit;font-weight:700;cursor:pointer;">' + devoirsTrHtml('work.no', 'Non') + '</button>' +
        '<button id="bacQuestionOui" style="flex:1;padding:0.8rem;border:none;border-radius:0.8rem;background:linear-gradient(135deg,#059669,#10b981);color:white;font:inherit;font-weight:800;cursor:pointer;">' + devoirsTrHtml('work.bacYes', 'Oui, je fais le bac') + '</button>' +
        '</div>' + (forcer ? '<button type="button" id="bacQuestionAnnuler" style="margin-top:0.8rem;border:0;background:none;color:#4b5563;font:inherit;cursor:pointer;">' + devoirsTrHtml('work.cancel', 'Annuler') + '</button>' : '') + '</div>';
    document.body.appendChild(voile);
    function repondre(oui) {
        var s = devoirsLireStore();
        s.bac = oui;
        // Même une réponse identique reconfirmée est une décision récente.
        s.bacModifieAt = Math.max(Date.now(), s.bacModifieAt + 1);
        s.bacDemande = 2; /* la réponse s'applique vraiment au planning */
        devoirsEcrireStore(s);
        voile.remove();
        if (typeof apres === 'function') apres();
        else if (typeof generatePlanning === 'function') { try { generatePlanning(); } catch (e) {} }
        if (typeof devoirsRendreSiVisible === 'function') { try { devoirsRendreSiVisible(); } catch (e) {} }
    }
    if (forcer) voile.querySelector('#bacQuestionAnnuler').onclick = function () { voile.remove(); };
    voile.querySelector('#bacQuestionOui').onclick = function () { repondre(true); };
    voile.querySelector('#bacQuestionNon').onclick = function () { repondre(false); };
}

/* Permet de corriger une réponse restaurée incorrectement, sans quitter Devoirs. */
function devoirsModifierBac() {
    devoirsPoserQuestionBac(function () {
        if (typeof memoireSauvegarder === 'function') memoireSauvegarder();
        if (typeof renderPlanning === 'function') { try { renderPlanning(); } catch (e) {} }
    }, true);
}

/* ── Matières connues ──────────────────────────────────────────────── */

var DEVOIRS_MATIERES_DICO = [
    'Mathématiques', 'Physique', 'Chimie', 'Biologie', 'SVT',
    'Français', 'Philosophie', 'Histoire', 'Géographie',
    'Anglais', 'Espagnol', 'Allemand', 'Économie', 'Informatique',
    'ESS', 'Bac national'
];

function devoirsNormaliser(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function devoirsMatieresConnues() {
    var liste = [];
    if (typeof subjects !== 'undefined' && Array.isArray(subjects)) {
        subjects.forEach(function (s) { if (s && s.name) liste.push(s.name); });
    }
    if (typeof optionalSubjects !== 'undefined' && Array.isArray(optionalSubjects)) {
        optionalSubjects.forEach(function (s) { if (s && s.name && liste.indexOf(s.name) === -1) liste.push(s.name); });
    }
    DEVOIRS_MATIERES_DICO.forEach(function (m) { if (liste.indexOf(m) === -1) liste.push(m); });
    return liste;
}

/* ── Les matières de l'élève ───────────────────────────────────────── */
/* Le document ne peut proposer que ce que l'élève suit vraiment. Ses
   matières viennent de son inscription ; une même matière s'écrit de
   plusieurs façons (Maths, Mathematics, Mathématiques AA…), d'où les
   familles. Une famille n'est proposée que si l'élève la suit. */
function devoirsMatieresEleve() {
    var liste = [];
    if (typeof subjects !== 'undefined' && Array.isArray(subjects)) {
        subjects.forEach(function (s) { if (s && s.name && liste.indexOf(s.name) === -1) liste.push(s.name); });
    }
    if (typeof optionalSubjects !== 'undefined' && Array.isArray(optionalSubjects)) {
        optionalSubjects.forEach(function (s) { if (s && s.name && liste.indexOf(s.name) === -1) liste.push(s.name); });
    }
    return liste;
}

var DEVOIRS_FAMILLES = [
    { cles: ['math', 'maths', 'mathematiques', 'mathematics'], canon: 'Mathématiques' },
    { cles: ['phys', 'physics'], canon: 'Physique' },
    { cles: ['chim', 'chem', 'chemistry'], canon: 'Chimie' },
    { cles: ['bio', 'biolog', 'biology'], canon: 'Biologie' },
    { cles: ['svt'], canon: 'SVT' },
    { cles: ['ess'], canon: 'ESS' },
    { cles: ['philo'], canon: 'Philosophie' },
    { cles: ['fr', 'fren', 'french', 'francais'], canon: 'Français' },
    { cles: ['hist', 'history'], canon: 'Histoire' },
    { cles: ['geo', 'geog', 'geography'], canon: 'Géographie' },
    { cles: ['angl', 'engl', 'english'], canon: 'Anglais' },
    { cles: ['espag', 'spanish'], canon: 'Espagnol' },
    { cles: ['allemand', 'german'], canon: 'Allemand' },
    { cles: ['econ', 'economics'], canon: 'Économie' },
    { cles: ['info', 'informatique', 'computer'], canon: 'Informatique' },
    { cles: ['bac'], canon: 'Bac national' }
];

function devoirsMots(norm) {
    return String(norm || '').split(' ').filter(Boolean);
}

/* Les familles que suit l'élève, avec ses propres noms de matières.
   Une matière hors famille (théâtre, arts…) devient sa propre famille. */
function devoirsFamillesEleve() {
    var familles = [];
    devoirsMatieresEleve().forEach(function (nom) {
        var n = devoirsNormaliser(nom);
        if (!n) return;
        var mots = devoirsMots(n);
        var trouve = null;
        DEVOIRS_FAMILLES.forEach(function (f) {
            if (trouve) return;
            for (var i = 0; i < mots.length; i++) {
                for (var j = 0; j < f.cles.length; j++) {
                    if (mots[i].indexOf(f.cles[j]) === 0) { trouve = f; return; }
                }
            }
        });
        if (trouve) {
            var existante = null;
            familles.forEach(function (e) { if (!existante && e.famille === trouve) existante = e; });
            if (existante) existante.noms.push(nom);
            else familles.push({ famille: trouve, noms: [nom] });
        } else if (mots[0] && mots[0].length >= 3) {
            familles.push({ famille: { cles: [mots[0]], canon: nom }, noms: [nom] });
        }
    });
    return familles;
}

/* La matière d'une ligne, parmi celles de l'élève uniquement : le nom
   complet d'abord, puis la famille la plus précise (math → Maths AA). */
function devoirsMatiereLigne(norm, familles) {
    var mots = devoirsMots(norm);
    var meilleure = null, longueur = 0;
    familles.forEach(function (e) {
        for (var i = 0; i < e.noms.length; i++) {
            if (norm.indexOf(devoirsNormaliser(e.noms[i])) !== -1) {
                if (!meilleure || devoirsNormaliser(e.noms[i]).length > longueur) {
                    meilleure = { nom: e.noms[i] };
                    longueur = devoirsNormaliser(e.noms[i]).length;
                }
            }
        }
        e.famille.cles.forEach(function (c) {
            for (var j = 0; j < mots.length; j++) {
                if (mots[j].indexOf(c) === 0 && c.length > longueur) {
                    meilleure = { nom: e.noms[0] };
                    longueur = c.length;
                }
            }
        });
    });
    return meilleure;
}

/* Toutes les matières de l'élève présentes dans une ligne : un
   programme peut annoncer plusieurs compositions le même jour
   (« Maths AA, Physique »). Chaque matière suivie compte, dans son
   ordre d'apparition dans la ligne. */
function devoirsMatieresLigneToutes(norm, familles) {
    var mots = devoirsMots(norm);
    var prises = {};
    var trouvees = [];
    familles.forEach(function (e) {
        if (prises[e.famille.canon]) return;
        var nomTrouve = null;
        for (var i = 0; i < e.noms.length && !nomTrouve; i++) {
            if (norm.indexOf(devoirsNormaliser(e.noms[i])) !== -1) nomTrouve = e.noms[i];
        }
        if (!nomTrouve) {
            e.famille.cles.forEach(function (c) {
                for (var j = 0; j < mots.length && !nomTrouve; j++) {
                    if (mots[j].indexOf(c) === 0) nomTrouve = e.noms[0];
                }
            });
        }
        if (nomTrouve) { prises[e.famille.canon] = 1; trouvees.push(nomTrouve); }
    });
    return trouvees.sort(function (a, b) {
        return norm.indexOf(devoirsNormaliser(a)) - norm.indexOf(devoirsNormaliser(b));
    });
}

/* Sans profil connu (élève pas encore inscrit), toutes les matières
   reconnues dans la ligne restent proposables. */
function devoirsMatieresDicoToutes(norm, connues) {
    var prises = {};
    var trouvees = [];
    (connues || devoirsMatieresConnues()).forEach(function (nom) {
        var n = devoirsNormaliser(nom);
        if (n && norm.indexOf(n) !== -1 && !prises[n]) { prises[n] = 1; trouvees.push(nom); }
    });
    return trouvees;
}

/* Une matière d'école que l'élève ne suit pas : la ligne ne doit pas
   lui être proposée, même avec ses heures. */
function devoirsSujetNonSuivi(norm) {
    var mots = devoirsMots(norm);
    for (var i = 0; i < DEVOIRS_FAMILLES.length; i++) {
        var f = DEVOIRS_FAMILLES[i];
        if (f.canon === 'Bac national') continue;
        for (var j = 0; j < mots.length; j++) {
            for (var k = 0; k < f.cles.length; k++) {
                if (mots[j].indexOf(f.cles[k]) === 0) return true;
            }
        }
    }
    return false;
}

/* Retrouve une matière dans un bout de texte : le nom complet d'abord,
   puis un fragment significatif (math → Mathématiques). */
function devoirsTrouverMatiere(texteNormalise, connues) {
    if (!texteNormalise) return '';
    var meilleure = '';
    var longueur = 0;
    (connues || devoirsMatieresConnues()).forEach(function (nom) {
        var n = devoirsNormaliser(nom);
        if (!n) return;
        if (texteNormalise.indexOf(n) !== -1 && n.length > longueur) { meilleure = nom; longueur = n.length; }
    });
    if (meilleure) return meilleure;
    var fragments = { math: 'Mathématiques', phys: 'Physique', chim: 'Chimie', chem: 'Chimie', bio: 'Biologie', svt: 'SVT', ess: 'ESS', philo: 'Philosophie', fran: 'Français', fren: 'Français', hist: 'Histoire', geo: 'Géographie', geog: 'Géographie', angl: 'Anglais', engl: 'Anglais', espag: 'Espagnol', econ: 'Économie', info: 'Informatique', bac: 'Bac national' };
    var cles = Object.keys(fragments);
    var mots = String(texteNormalise || '').split(' ');
    for (var i = 0; i < cles.length; i++) {
        for (var j = 0; j < mots.length; j++) {
            if (mots[j] && mots[j].indexOf(cles[i]) === 0) return fragments[cles[i]];
        }
    }
    return '';
}

/* ── Analyse d'un texte (OCR ou collé) ─────────────────────────────── */

var DEVOIRS_MOIS = { janvier: 0, fevrier: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, aout: 7, septembre: 8, octobre: 9, novembre: 10, decembre: 11, january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };

function devoirsCle(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
}

function devoirsNormaliserGarde(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[\u2013\u2014]/g, '-') /* tirets longs des documents scolaires */
        .replace(/[^a-z0-9 \/:.\-]/g, ' ').replace(/\s+/g, ' ').trim();
}

/* l'après-midi à l'anglaise : « 1:25 pm » devient « 13:25 » */
function devoirsNormaliserApresMidi(norm) {
    norm = norm.replace(/(\d{1,2})(:\d{2})\s*pm\b/g, function (x, h, mn) { return Number(h) < 1 || Number(h) > 12 ? 'heure invalide' : ((Number(h) % 12) + 12) + mn; });
    norm = norm.replace(/(\d{1,2})\s*pm\b/g, function (x, h) { return Number(h) < 1 || Number(h) > 12 ? 'heure invalide' : ((Number(h) % 12) + 12) + ':00'; });
    norm = norm.replace(/(\d{1,2})(:\d{2})?\s*am\b/g, function (x, h, mn) { return Number(h) < 1 || Number(h) > 12 ? 'heure invalide' : ('0' + (Number(h) % 12)).slice(-2) + (mn || ':00'); });
    return norm;
}

/* une durée (« 01h 30 min ») n'est pas une heure de composition */
function devoirsEstDuree(norm) {
    return /(^|\s)\d{1,2}\s*(h|:)\s*\d{0,2}\s*(min|mn)/.test(norm) && norm.indexOf('paper') === -1;
}

/* Les heures d'un texte : 8h-13h, 8h00 - 13h00, de 8h à 13h,
   8:30/13:45, 14h55 a 16h25 — puis deux heures isolées. */
function devoirsHeuresDansTexte(norm) {
    var m = norm.match(/(\d{1,2})\s*(?:h|:|\.)\s*(\d{2})?\s*(?:-|–|—|a|jusqu a|\/)\s*(\d{1,2})\s*(?:h|:|\.)\s*(\d{2})?/);
    if (m) {
        return {
            debut: ('0' + m[1]).slice(-2) + ':' + (m[2] || '00'),
            fin: ('0' + m[3]).slice(-2) + ':' + (m[4] || '00')
        };
    }
    var isoles = norm.match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/g);
    if (isoles && isoles.length >= 2) {
        var h1 = isoles[0].match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/);
        var h2 = isoles[isoles.length - 1].match(/(\d{1,2})\s*(?:h|:)\s*(\d{2})?/);
        return { debut: ('0' + h1[1]).slice(-2) + ':' + (h1[2] || '00'), fin: ('0' + h2[1]).slice(-2) + ':' + (h2[2] || '00') };
    }
    return null;
}

function devoirsParserTexte(texte, connues) {
    var lignes = String(texte || '').split(/[\n\r]+/);
    var propositions = [];
    var dateCourante = ''; /* dernière date rencontrée : elle vaut pour les lignes suivantes */
    var dateCouranteIncertaine = false; /* le document mentionne une date, mais elle est illisible */
    var i, j;
    /* Les tableaux regroupent parfois les heures et les matières par date.
       Plusieurs colonnes rendent leur association incertaine : demander
       alors les heures au lieu de se fier à l'ordre d'extraction. */
    var blocHeures = [];
    var blocMatieres = [];
    var enPapiers = false;
    var blocRefuse = false; /* le bloc ne parle que de matières non suivies */
    var connuesListe = connues || devoirsMatieresConnues();
    /* les matières de l'élève dirigent la lecture : sans profil connu
       (pas encore inscrit), toutes les matières restent proposables */
    var famillesEleve = devoirsFamillesEleve();
    var profilConnu = famillesEleve.length > 0;

    function devoirsH2Mvalide(h) {
        return h && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.debut) && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.fin) && devoirsH2M(h.fin) > devoirsH2M(h.debut);
    }
    function viderBloc(dernier) {
        var k;
        if (blocHeures.length && blocMatieres.length) {
            /* Dans une lecture en colonnes, l'ordre d'extraction ne prouve
               pas quelle heure appartient à quelle matière. Ne l'associer que
               s'il n'y a qu'une matière et une seule plage dans le bloc. */
            var associationSure = blocHeures.length === 1 && blocMatieres.length === 1 && devoirsH2Mvalide(blocHeures[0]);
            blocMatieres.forEach(function (matiere) {
                propositions.push({ matiere: matiere, date: dateCourante,
                    debut: associationSure ? blocHeures[0].debut : '',
                    fin: associationSure ? blocHeures[0].fin : '', ligne: '' });
            });
        }
        /* Les matières sans heures sont conservées à compléter. */
        if (!blocHeures.length && blocMatieres.length && (dateCourante || dateCouranteIncertaine || (dernier && !propositions.length))) {
            blocMatieres.forEach(function (mm) {
                propositions.push({ matiere: mm, date: dateCourante, debut: '', fin: '', ligne: '' });
            });
        }
        /* des heures sans matière ne sont proposées à compléter que si
           le bloc ne parle pas d'une matière que l'élève ne suit pas */
        if (blocHeures.length && !blocMatieres.length && (dateCourante || dateCouranteIncertaine || (dernier && !propositions.length)) && !blocRefuse) {
            for (k = 0; k < blocHeures.length; k++) {
                if (devoirsH2Mvalide(blocHeures[k])) {
                    propositions.push({ matiere: '', date: dateCourante, debut: blocHeures[k].debut, fin: blocHeures[k].fin, ligne: '' });
                }
            }
        }
        blocHeures = [];
        blocMatieres = [];
        blocRefuse = false;
        enPapiers = false;
    }

    for (i = 0; i < lignes.length; i++) {
        var ligne = lignes[i];
        if (!ligne || !ligne.trim()) continue;
        var norm = devoirsNormaliserGarde(ligne);
        if (!norm) continue;

        norm = devoirsNormaliserApresMidi(norm);

        var estDuree = devoirsEstDuree(norm);
        var heures = devoirsHeuresDansTexte(norm);

        /* date : 23/10, 23-10-2026, lundi 23, 23 octobre */
        var dateTrouvee = '';
        var dateIllisible = false;
        var iso = norm.match(/\b(\d{4})\s*[-\/.]\s*(\d{1,2})\s*[-\/.]\s*(\d{1,2})\b/);
        if (iso) {
            var dateIso = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
            if (dateIso.getFullYear() === Number(iso[1]) && dateIso.getMonth() === Number(iso[2]) - 1 && dateIso.getDate() === Number(iso[3])) dateTrouvee = devoirsCle(dateIso);
            else dateIllisible = true;
        }
        var dm = iso ? null : norm.match(/\b(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?:\s*[\/\-.]\s*(\d{2,4}))?\b/);
        /* « 13:00 - 15:00 » contient « 00 - 15 » : ce n'est pas
           une date erronée, mais une plage d'heures à conserver. */
        if (dm && /\d[:h.]$/.test(norm.slice(0, dm.index).trim())) dm = null;
        if (dm) {
            var an = dm[3] && dm[3].length === 4 ? Number(dm[3]) : 0;
            var jourNumerique = Number(dm[1]), moisNumerique = Number(dm[2]);
            if (jourNumerique <= 12 && moisNumerique > 12) { var tmp = jourNumerique; jourNumerique = moisNumerique; moisNumerique = tmp; }
            var nonAmbigue = Number(dm[1]) > 12 || Number(dm[2]) > 12;
            var dObj = new Date(an, moisNumerique - 1, jourNumerique);
            /* Date() corrige silencieusement « 31/02 » en mars :
               ne jamais inventer un autre jour pour une date illisible. */
            if (an && nonAmbigue && jourNumerique >= 1 && moisNumerique >= 1 && moisNumerique <= 12 &&
                dObj.getFullYear() === an && dObj.getMonth() === moisNumerique - 1 &&
                dObj.getDate() === jourNumerique) dateTrouvee = devoirsCle(dObj);
            else dateIllisible = true;
        }
        if (!dateTrouvee && !iso && !dm) {
            var moisPattern = Object.keys(DEVOIRS_MOIS).join('|');
            var jm = norm.match(new RegExp('\\b(\\d{1,2})(?:er|st|nd|rd|th)?\\s+(' + moisPattern + ')(?:\\s+(\\d{4}))?\\b'));
            var mj = norm.match(new RegExp('\\b(' + moisPattern + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?\\b'));
            if (jm || mj) {
                var jourLu = Number(jm ? jm[1] : mj[2]);
                var moisLu = DEVOIRS_MOIS[jm ? jm[2] : mj[1]];
                var anneeLue = Number((jm || mj)[3]);
                var dateNomme = new Date(anneeLue, moisLu, jourLu);
                if (anneeLue >= 1000 && dateNomme.getFullYear() === anneeLue && dateNomme.getMonth() === moisLu && dateNomme.getDate() === jourLu)
                    dateTrouvee = devoirsCle(dateNomme);
                else dateIllisible = true;
            } else if (/\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+\d{1,2}\b/.test(norm)) {
                /* Un jour et un quantième ne suffisent pas à déterminer le mois. */
                dateIllisible = true;
            }
        }

        if (dateTrouvee) dateIllisible = false;
        if (dateIllisible) {
            /* Une date fausse ne doit pas hériter de la date du bloc
               précédent. Conserver les matières et heures à corriger. */
            viderBloc();
            dateCourante = '';
            dateCouranteIncertaine = true;
        }

        var matieres = profilConnu ? devoirsMatieresLigneToutes(norm, famillesEleve) : devoirsMatieresDicoToutes(norm, connuesListe);
        var matiere = matieres.length ? matieres[0] : '';

        /* une matière d'école que l'élève ne suit pas : la ligne ne lui
           est pas proposée — ni ses heures dans un bloc */
        if (profilConnu && !matieres.length && devoirsSujetNonSuivi(norm)) {
            if (!heures && !dateTrouvee) blocRefuse = true;
            continue;
        }

        /* « Paper 1 - SL » : la colonne des papiers commence, les
           matières du bloc sont déjà toutes lues. */
        if (/paper|papier/.test(norm) && !heures && !dateTrouvee && !matieres.length) { enPapiers = true; continue; }
        if (estDuree && !matieres.length && !dateTrouvee) continue;
        if (enPapiers && !heures && !dateTrouvee) continue;
        if (heures && !devoirsH2Mvalide(heures)) heures = null;

        /* 1) une ligne complète : matière(s), date et heures ensemble.
           Plusieurs matières avec chacune ses heures : chaque morceau de
           la ligne (séparé par une virgule) donne sa proposition. Une
           seule plage d'heures pour toutes : les heures restent à
           remplir — le créneau du jour les donnera. */
        if (heures && matieres.length) {
            viderBloc();
            if (matieres.length === 1) {
                propositions.push({
                    matiere: matieres[0],
                    date: dateTrouvee || dateCourante,
                    debut: heures.debut,
                    fin: heures.fin,
                    ligne: String(ligne).trim().slice(0, 90)
                });
            } else {
                var poseesSeg = 0;
                String(ligne).split(/[,;]/).forEach(function (seg) {
                    var segNorm = devoirsNormaliserApresMidi(devoirsNormaliserGarde(seg));
                    if (!segNorm) return;
                    var segMat = profilConnu ? devoirsMatieresLigneToutes(segNorm, famillesEleve) : devoirsMatieresDicoToutes(segNorm, connuesListe);
                    if (segMat.length !== 1) return;
                    var segHeures = devoirsEstDuree(segNorm) ? null : devoirsHeuresDansTexte(segNorm);
                    if (segHeures && !devoirsH2Mvalide(segHeures)) segHeures = null;
                    propositions.push({
                        matiere: segMat[0],
                        date: dateTrouvee || dateCourante,
                        debut: segHeures ? segHeures.debut : '',
                        fin: segHeures ? segHeures.fin : '',
                        ligne: String(seg).trim().slice(0, 90)
                    });
                    poseesSeg++;
                });
                if (!poseesSeg) {
                    matieres.forEach(function (mm) {
                        propositions.push({ matiere: mm, date: dateTrouvee || dateCourante, debut: '', fin: '', ligne: String(ligne).trim().slice(0, 90) });
                    });
                }
            }
            if (dateTrouvee) { dateCourante = dateTrouvee; dateCouranteIncertaine = false; }
            continue;
        }
        /* 1bis) un jour et ses matières, sans heures : chaque matière
           de l'élève est proposée pour ce jour-là */
        if (dateTrouvee && !heures && matieres.length) {
            viderBloc();
            matieres.forEach(function (mm) {
                propositions.push({ matiere: mm, date: dateTrouvee, debut: '', fin: '', ligne: String(ligne).trim().slice(0, 90) });
            });
            dateCourante = dateTrouvee;
            dateCouranteIncertaine = false;
            continue;
        }
        /* 2) une date seule : un nouveau bloc commence */
        if (dateTrouvee && !heures && !matieres.length) {
            viderBloc();
            dateCourante = dateTrouvee;
            dateCouranteIncertaine = false;
            continue;
        }
        /* 3) des heures seules : elles s'empilent pour le bloc */
        if (heures && !matieres.length && !dateTrouvee) {
            blocHeures.push(heures);
            continue;
        }
        /* 4) des matières seules : elles rejoignent le bloc en cours */
        if (matieres.length && !heures && !dateTrouvee) {
            if (!enPapiers) matieres.forEach(function (mm) { blocMatieres.push(mm); });
            continue;
        }
        /* 5) des heures et une date sans matière */
        if (heures && dateTrouvee && !matieres.length) {
            viderBloc();
            propositions.push({ matiere: '', date: dateTrouvee, debut: heures.debut, fin: heures.fin, ligne: String(ligne).trim().slice(0, 90) });
            dateCourante = dateTrouvee;
            dateCouranteIncertaine = false;
            continue;
        }
    }
    viderBloc(true);
    return propositions;
}

function devoirsH2M(h) {
    var p = String(h || '').split(':');
    var v = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
    if (String(h || '').indexOf('h') !== -1) {
        var q = String(h || '').split('h');
        v = (parseInt(q[0], 10) || 0) * 60 + (parseInt(q[1], 10) || 0);
    }
    return ((v % 1440) + 1440) % 1440;
}

/* ── Lecture automatique du document (OCR embarqué) ────────────────── */

function devoirsChargerTesseract() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = 'lib/ocr/tesseract.min.js?v=' + (typeof version !== 'undefined' ? version : '1');
        s.onload = function () { res(); };
        s.onerror = function () { rej(new Error(devoirsTr('work.ocrLoader', 'Impossible de charger la lecture automatique. Vérifie ta connexion puis réessaie.'))); };
        document.body.appendChild(s);
    });
}

// Documents may mix French and English regardless of the interface language.
function devoirsOcrLangues() { return 'fra+eng'; }

function devoirsOcrOptions() {
    return {
        workerPath: 'lib/ocr/worker.min.js',
        corePath: 'lib/ocr',
        langPath: 'lib/ocr/langs',
        workerBlobURL: false
    };
}

function devoirsEstPdf(fichier) {
    if (!fichier) return false;
    if (fichier.type === 'application/pdf') return true;
    return /\.pdf$/i.test(String(fichier.name || ''));
}

function devoirsChargerPdfJs() {
    if (window.pdfjsLib) return Promise.resolve();
    return new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = 'lib/pdf/pdf.min.js?v=' + (typeof version !== 'undefined' ? version : '1');
        s.onload = function () {
            try {
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf/pdf.worker.min.js?v=' + (typeof version !== 'undefined' ? version : '1');
                res();
            } catch (e) { rej(e); }
        };
        s.onerror = function () { rej(new Error(devoirsTr('work.pdfLoader', 'Impossible de charger le lecteur de PDF. Vérifie ta connexion puis réessaie.'))); };
        document.body.appendChild(s);
    });
}

/* Lecture PDF locale : limite explicite pour éviter de bloquer un téléphone.
   Si le document est trop long, on ne produit pas un résultat partiel trompeur. */
var DEVOIRS_PDF_MAX_PAGES = 20;

/* Reconstruit les lignes par leurs positions visuelles, même si le PDF
   stocke les cellules dans un autre ordre ou sépare chaque mot. */
function devoirsPdfItemsVisuels(page, tc) {
    var vp = page.getViewport({ scale: 1 });
    var util = window.pdfjsLib && window.pdfjsLib.Util;
    return (tc.items || []).filter(function (it) { return it.str && it.str.trim() && it.transform; }).map(function (it) {
        var t = util && util.transform ? util.transform(vp.transform, it.transform) : it.transform;
        return { str: it.str.trim(), x: t[4], y: -t[5], hauteur: Math.max(1, Math.hypot(t[2], t[3])), largeur: Math.abs(Number(it.width) || 0) };
    });
}

function devoirsPdfTexteVisuel(items) {
    var lignes = [];
    items.slice().sort(function (a, b) { return b.y - a.y || a.x - b.x; }).forEach(function (it) {
        var ligne = lignes.find(function (l) { return Math.abs(l.y - it.y) <= Math.max(2, Math.min(8, Math.max(l.h, it.hauteur) * 0.4)); });
        if (!ligne) { ligne = { y: it.y, h: it.hauteur, items: [] }; lignes.push(ligne); }
        ligne.items.push(it);
    });
    return lignes.sort(function (a, b) { return b.y - a.y; }).map(function (l) {
        return l.items.sort(function (a, b) { return a.x - b.x; }).map(function (it) { return it.str; }).join(' ');
    }).join('\n');
}

/* Détecte une image occupant une partie notable de la page : une couche
   texte (par ex. un titre) peut masquer une grille ou un scan en dessous. */
function devoirsPdfImageImportante(page) {
    if (!page.getOperatorList || !window.pdfjsLib || !window.pdfjsLib.OPS) return Promise.resolve(false);
    return page.getOperatorList().then(function (liste) {
        var ops = window.pdfjsLib.OPS, pile = [], matrice = [1, 0, 0, 1, 0, 0];
        var v = page.getViewport({ scale: 1 }), aire = Math.max(1, v.width * v.height);
        for (var i = 0; i < liste.fnArray.length; i++) {
            var op = liste.fnArray[i], a = liste.argsArray[i];
            if (op === ops.save) pile.push(matrice.slice());
            else if (op === ops.restore) { if (pile.length) matrice = pile.pop(); }
            else if (op === ops.transform && a && a.length >= 6) {
                var m = matrice;
                matrice = [m[0]*a[0]+m[2]*a[1],m[1]*a[0]+m[3]*a[1],m[0]*a[2]+m[2]*a[3],m[1]*a[2]+m[3]*a[3],m[0]*a[4]+m[2]*a[5]+m[4],m[1]*a[4]+m[3]*a[5]+m[5]];
            } else if ((op === ops.paintImageXObject || op === ops.paintInlineImageXObject || op === ops.paintJpegXObject) &&
                       Math.abs(matrice[0]*matrice[3]-matrice[1]*matrice[2]) / aire >= 0.12) return true;
        }
        return false;
    }).catch(function () { return false; });
}

/* Plafonner la surface, pas seulement la largeur : les PDF très hauts ne
   doivent pas épuiser la mémoire du navigateur. */
function devoirsPdfCanvas(page) {
    var vp = page.getViewport({ scale: 1 });
    var echelle = Math.min(2.5, 2200 / Math.max(1, vp.width), Math.sqrt(5000000 / Math.max(1, vp.width * vp.height)));
    var vue = page.getViewport({ scale: echelle }), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vue.width)); canvas.height = Math.max(1, Math.floor(vue.height));
    return page.render({ canvasContext: canvas.getContext('2d'), viewport: vue }).promise.then(function () { return canvas; });
}

/* Analyse positionnelle prudente des grilles d'examens. Les coordonnées
   restent propres à chaque page ; aucune association entre pages n'est faite. */
var DEVOIRS_JOURS_GRILLE = {
    lundi: 1, monday: 1, mardi: 2, tuesday: 2, mercredi: 3, wednesday: 3,
    jeudi: 4, thursday: 4, vendredi: 5, friday: 5, samedi: 6, saturday: 6,
    dimanche: 0, sunday: 0
};
function devoirsMotsPdfGrille(items) {
    var mots = [];
    (items || []).forEach(function (it) {
        var s = String(it.str || ''), re = /\S+/g, m;
        while ((m = re.exec(s))) {
            var largeur = Math.max(1, it.largeur || (it.hauteur * s.length * 0.5));
            mots.push({ texte: m[0], x: it.x + largeur * (m.index + m[0].length / 2) / s.length,
                y: -it.y - (it.hauteur || 10), h: it.hauteur || 10, w: largeur * m[0].length / s.length });
        }
    });
    return mots;
}
function devoirsMotsOcrGrille(data) {
    return ((data && data.words) || []).filter(function (w) {
        return w && w.text && w.bbox && isFinite(w.bbox.x0) && isFinite(w.bbox.y0) && isFinite(w.bbox.x1) && isFinite(w.bbox.y1);
    }).map(function (w) {
        return { texte: String(w.text).trim(), x: (w.bbox.x0 + w.bbox.x1) / 2,
            y: w.bbox.y0, h: Math.max(1, w.bbox.y1 - w.bbox.y0), w: Math.max(1,w.bbox.x1-w.bbox.x0) };
    });
}
function devoirsMotSimple(s) {
    return devoirsNormaliser(s).replace(/\s+/g, ' ').trim();
}
function devoirsDateGrille(s, jour) {
    var mois = Object.keys(DEVOIRS_MOIS).join('|');
    var norm = devoirsNormaliserGarde(s);
    var dm = norm.match(new RegExp('\\b(\\d{1,2})(?:er|st|nd|rd|th)?\\s+(' + mois + ')(?:\\s+(\\d{4}))?\\b'));
    var md = norm.match(new RegExp('\\b(' + mois + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{4}))?\\b'));
    if (!dm && !md) return { date: '', jour: jour };
    var d = Number(dm ? dm[1] : md[2]), m = DEVOIRS_MOIS[dm ? dm[2] : md[1]], a = Number((dm || md)[3]);
    var essai = new Date(2000, m, d);
    if (essai.getMonth() !== m || essai.getDate() !== d) return { date: '', jour: jour };
    var resultat = { date: '', jour: jour, numero: d, mois: m, anneeSource: a || null };
    var date = new Date(a, m, d);
    if (a >= 1000 && date.getFullYear() === a && date.getMonth() === m && date.getDate() === d && date.getDay() === jour) resultat.date = devoirsCle(date);
    return resultat;
}
/* Un même en-tête peut être lu avec un quantième ou un jour erroné.
   Les colonnes datées du même tableau doivent être cohérentes entre elles ;
   en cas de contradiction, on s'abstient plutôt que corriger soi-même. */
function devoirsDatesGrilleCompatibles(a, b) {
    if (!a || !b || a.numero == null || b.numero == null) return true;
    var bases = a.anneeSource && b.anneeSource ? [[a.anneeSource,b.anneeSource]] : [[2000,2000],[2001,2001]];
    if (!a.anneeSource && !b.anneeSource && Math.abs(a.mois-b.mois) > 6) bases = [[2000,2001],[2001,2000],[2001,2002],[2002,2001]];
    var attendu = (b.jour-a.jour+7)%7;
    return bases.some(function (years) {
        var da = new Date(Date.UTC(years[0],a.mois,a.numero));
        var db = new Date(Date.UTC(years[1],b.mois,b.numero));
        if (da.getUTCMonth() !== a.mois || da.getUTCDate() !== a.numero || db.getUTCMonth() !== b.mois || db.getUTCDate() !== b.numero) return false;
        var jours = Math.round((db-da)/86400000);
        return (jours%7+7)%7 === attendu;
    });
}
function devoirsDispositionGrille(mots) {
    var jours = (mots || []).map(function (m) {
        return { mot: m, jour: DEVOIRS_JOURS_GRILLE[devoirsMotSimple(m.texte)] };
    }).filter(function (a) { return a.jour !== undefined; });
    var bandes = [];
    jours.forEach(function (j) {
        var ligne = bandes.find(function (b) { return Math.abs(b.y - j.mot.y) <= Math.max(8, Math.min(18, j.mot.h)); });
        if (!ligne) { ligne = { y: j.mot.y, jours: [] }; bandes.push(ligne); }
        if (!ligne.jours.some(function (x) { return x.jour === j.jour; })) ligne.jours.push(j);
    });
    bandes = bandes.filter(function (b) { return b.jours.length >= 2; }).sort(function (a,b) { return a.y - b.y; });
    bandes.forEach(function (b) {
        b.jours.sort(function (a,c) { return a.mot.x - c.mot.x; });
        /* Le mot du jour est souvent centré avec le quantième et le mois :
           calculer le centre de toute l'en-tête, pas celui de « Monday ». */
        b.jours.forEach(function (j, i) {
            var prochain = b.jours[i+1];
            var fragments = mots.filter(function (m) {
                return m.x >= j.mot.x - 3 && (!prochain || m.x < prochain.mot.x - 3) &&
                    Math.abs(m.y - b.y) <= Math.max(10, Math.min(20, m.h));
            }).sort(function (a,c) { return a.x - c.x; });
            j.centre = fragments.length ? (j.mot.x + fragments[fragments.length-1].x) / 2 : j.mot.x;
            j.libelle = fragments.map(function (m) { return m.texte; }).join(' ');
            /* Plusieurs quantièmes dans une seule en-tête indiquent des
               colonnes fusionnées par l'OCR : ne pas attribuer leurs cases. */
            j.fiable = (j.libelle.match(/\d{1,2}/g) || []).length <= 1 || /\b\d{4}\b/.test(j.libelle) && (j.libelle.match(/\d+/g) || []).length <= 2;
            j.fusion = !j.fiable;
            j.dateLue = devoirsDateGrille(j.libelle, j.jour);
            /* Un quantième illisible ou impossible ne doit pas être présenté
               comme un jour fiable (ex. « 70 October » lu au lieu de 20).
               Il faut saisir cette épreuve manuellement. */
            if (/\b\d{1,2}\b/.test(j.libelle) && j.dateLue.numero == null) j.fiable = false;
            j.date = j.dateLue.date;
        });
        var dates = b.jours.filter(function (j) { return j.fiable && j.dateLue && j.dateLue.numero != null; });
        dates.forEach(function (j) {
            var contradictions = dates.filter(function (autre) { return autre !== j && !devoirsDatesGrilleCompatibles(j.dateLue, autre.dateLue); }).length;
            if (contradictions && (dates.length <= 3 || contradictions >= 2)) j.fiable = false;
        });
        /* Une fusion fausse aussi le centre et les frontières des colonnes
           immédiatement voisines. Mieux vaut les omettre que leur attribuer
           une matière située dans une colonne disparue. */
        b.jours.forEach(function (j, i) {
            if ((i && b.jours[i-1].fusion) || (i+1 < b.jours.length && b.jours[i+1].fusion)) j.fiable = false;
        });
        var ecarts = b.jours.slice(1).map(function (j,i) { return j.centre-b.jours[i].centre; }).sort(function(a,c) { return a-c; });
        /* Un en-tête manquant ne doit pas étirer une colonne voisine.
           La plus petite distance limite l'association aux zones sûres ;
           cela peut omettre des cellules, à ajouter manuellement. */
        var demi = ecarts[0] * 0.6;
        b.jours.forEach(function (j, i) {
            j.gauche = Math.max(j.centre-demi, i ? (b.jours[i-1].centre + j.centre)/2 : -Infinity);
            j.droite = Math.min(j.centre+demi, i+1 < b.jours.length ? (j.centre + b.jours[i+1].centre)/2 : Infinity);
        });
    });
    var etiquettes = (mots || []).filter(function (m) { return /^(?:subject|subiect|matiere)/.test(devoirsMotSimple(m.texte)); })
        .sort(function (a,b) { return a.y - b.y; });
    var papiers = (mots || []).filter(function (m) { return /^(?:paper|papier|epreuve)/.test(devoirsMotSimple(m.texte)); });
    var surveillants = (mots || []).filter(function (m) { return /^(?:supervisor|surveillant)/.test(devoirsMotSimple(m.texte)); });
    var lignes = [];
    etiquettes.forEach(function (e, i) {
        var suivant = etiquettes[i+1];
        var papier = papiers.filter(function (p) { return Math.abs(p.x - e.x) < Math.max(50, e.h * 5) && p.y > e.y && (!suivant || p.y < suivant.y); })
            .sort(function (a,b) { return a.y - b.y; })[0];
        var entete = bandes.filter(function (b) { return b.y < e.y; }).slice(-1)[0];
        if (!papier) {
            var sup = surveillants.filter(function (p) { return Math.abs(p.x - e.x) < Math.max(50, e.h * 5) && p.y > e.y && (!suivant || p.y < suivant.y); }).sort(function (a,b) { return a.y-b.y; })[0];
            if (sup && sup.y-e.y > 20 && sup.y-e.y < 250) papier = { y: e.y + (sup.y-e.y)*0.62 };
        }
        if (!papier || !entete) return;
        var ecart = papier.y - e.y;
        if (ecart < 8 || ecart > 180) return;
        lignes.push({ etiquette: e, papier: papier, bande: entete,
            haut: Math.max(entete.y + 12, e.y - ecart * 0.72),
            bas: e.y + ecart * 0.55,
            finBloc: suivant ? suivant.y - ecart * 0.72 : Infinity });
    });
    return { bandes: bandes, lignes: lignes };
}
function devoirsFamilleMotGrille(mot) {
    var n = devoirsMotSimple(mot);
    if (!n || n.indexOf(' ') !== -1) return null;
    return DEVOIRS_FAMILLES.find(function (f) {
        if (f.canon === 'Bac national') return false;
        return f.cles.some(function (c) { return c.length >= 3 && n.indexOf(c) === 0; });
    }) || null;
}
function devoirsHeuresGrille(mots, ligne) {
    var limiteX = ligne.etiquette.x - (ligne.etiquette.w || ligne.etiquette.h * 3)/2 - Math.max(3, ligne.etiquette.h * 0.12);
    var choix = [];
    mots.filter(function (m) { return m.x < limiteX && m.y >= ligne.haut && m.y < ligne.finBloc; })
        .sort(function (a,b) { return a.y - b.y || a.x - b.x; }).forEach(function (m) {
            var re = /\b(\d{1,2})\s*[:h]\s*(\d{2})\b/gi, v;
            while ((v = re.exec(m.texte))) {
                var h = Number(v[1]), mn = Number(v[2]);
                if (h < 24 && mn < 60) choix.push(('0' + h).slice(-2) + ':' + ('0' + mn).slice(-2));
            }
        });
    return choix.length === 2 && choix[0] < choix[1] && devoirsH2M(choix[1]) - devoirsH2M(choix[0]) <= 480 ? choix : [];
}
function devoirsPropositionsGrille(mots, disposition, heuresParLigne) {
    var famillesEleve = devoirsFamillesEleve();
    var propositions = [];
    disposition.lignes.forEach(function (ligne, index) {
        var heures = (heuresParLigne && heuresParLigne[index]) || devoirsHeuresGrille(mots, ligne);
        var cellules = mots.filter(function (m) { return m.y + Math.min(8, m.h * 0.4) >= ligne.haut && m.y < ligne.bas; })
            .map(function (m) { return { mot: m, famille: devoirsFamilleMotGrille(m.texte) }; })
            .filter(function (v) { return v.famille; });
        cellules.forEach(function (v) {
            var col = ligne.bande.jours.find(function (j) { return j.fiable && v.mot.x >= j.gauche && v.mot.x < j.droite; });
            if (!col) return;
            var famille = famillesEleve.find(function (f) { return f.famille === v.famille; });
            if (famillesEleve.length && !famille) return;
            var nombreMemeFamille = cellules.filter(function (c) { return c.famille === v.famille && c.mot.x >= col.gauche && c.mot.x < col.droite; }).length;
            var proches = mots.filter(function (m) {
                var autres = cellules.filter(function (c) { return c !== v && c.mot.x >= col.gauche && c.mot.x < col.droite; });
                var proche = autres.every(function (c) { return Math.abs(m.x-v.mot.x) < Math.abs(m.x-c.mot.x); });
                return m.y + Math.min(8, m.h * 0.4) >= ligne.haut && m.y < ligne.bas && m.x >= col.gauche && m.x < col.droite && proche;
            }).sort(function (a,b) { return a.x - b.x || a.y - b.y; }).map(function (m) { return m.texte; }).join(' ');
            /* Une plage de session peut être plus longue qu'une épreuve.
               Montrer la plage comme indice, jamais comme horaire établi. */
            propositions.push({ matiere: nombreMemeFamille > 1 || (famille && famille.noms.length > 1) ? '' : (famille ? famille.noms[0] : v.famille.canon),
                date: col.date, debut: '', fin: '', ligne: '', dateLue: col.dateLue, plageSession: heures,
                indice: [col.libelle, proches || v.mot.texte, heures.length === 2 ? 'Plage de la session : ' + heures[0] + '–' + heures[1] : 'Plage de session à vérifier'].filter(Boolean).join(' · ') });
        });
    });
    return propositions;
}

function devoirsPdfFusionnerTexte(natif, ocr) {
    var lignes = String(natif || '').split(/\n+/), deja = {};
    function cle(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
    lignes.forEach(function (l) { if (cle(l)) deja[cle(l)] = true; });
    String(ocr || '').split(/\n+/).forEach(function (l) { var k = cle(l); if (k && !deja[k]) { lignes.push(l); deja[k] = true; } });
    return lignes.filter(function (l) { return l.trim(); }).join('\n');
}

function devoirsPdfEnTexte(fichier, dire) {
    return devoirsChargerPdfJs().then(function () { return fichier.arrayBuffer(); }).then(function (tampon) {
        return window.pdfjsLib.getDocument({ data: tampon }).promise;
    }).then(function (doc) {
        var pages = doc.numPages, morceaux = [];
        if (pages > DEVOIRS_PDF_MAX_PAGES) {
            if (doc.destroy) doc.destroy();
            throw new Error('Ce PDF contient ' + pages + ' pages. Pour protéger ton appareil, sépare-le en documents de 20 pages maximum, puis réessaie.');
        }
        function pageSuivante(n) {
            if (n > pages) return morceaux.join('\n');
            if (dire) dire(devoirsTr('work.readLocalPage', 'Lecture locale du document (page {page} sur {total})…', {page:n, total:pages}));
            return doc.getPage(n).then(function (page) {
                return page.getTextContent().then(function (tc) {
                    var natif = devoirsPdfTexteVisuel(devoirsPdfItemsVisuels(page, tc));
                    return devoirsPdfImageImportante(page).then(function (image) {
                        if (natif.length >= 40 && !image) return natif;
                        return devoirsPdfCanvas(page).then(function (canvas) {
                            return devoirsChargerTesseract().then(function () { return window.Tesseract.recognize(canvas, 'fra+eng', devoirsOcrOptions()); })
                                .then(function (res) { return devoirsPdfFusionnerTexte(natif, res && res.data && res.data.text); })
                                .finally(function () { canvas.width = 1; canvas.height = 1; });
                        });
                    }).then(function (texte) { morceaux.push(texte); return pageSuivante(n + 1); });
                });
            });
        }
        return Promise.resolve().then(function () { return pageSuivante(1); }).finally(function () { if (doc.destroy) doc.destroy(); });
    });
}

function devoirsOcrImage(fichier, dire) {
    /* Le moteur OCR est chargé seulement si une page ou photo en a besoin. */
    if (devoirsEstPdf(fichier)) return devoirsPdfEnTexte(fichier, dire);
    return devoirsChargerTesseract().then(function () {
        return window.Tesseract.recognize(fichier, 'fra+eng', devoirsOcrOptions()).then(function (res) {
            return (res && res.data && res.data.text) || '';
        });
    });
}

/* Une seconde lecture cible les horaires sur fond sombre. Les créneaux
   détectés restent des indices : ils ne sont jamais enregistrés seuls. */
function devoirsLireHeuresColonne(worker, canvas, ligne, echelle) {
    var ratio = echelle || 1;
    var xFin = Math.max(1, Math.min(canvas.width, (ligne.etiquette.x - (ligne.etiquette.w || ligne.etiquette.h * 3)/2 - Math.max(3, ligne.etiquette.h * 0.12)) * ratio));
    var haut = Math.max(0, Math.floor(ligne.haut * ratio));
    var bas = Math.min(canvas.height, Math.ceil(ligne.finBloc * ratio));
    if (!(bas > haut + 10) || xFin < 15 || (bas-haut)*xFin > 3000000) return Promise.resolve([]);
    var crop = document.createElement('canvas'), facteur = Math.min(3, Math.sqrt(3000000 / Math.max(1, xFin*(bas-haut))));
    crop.width = Math.max(1, Math.floor(xFin * facteur)); crop.height = Math.max(1, Math.floor((bas-haut) * facteur));
    var ctx = crop.getContext('2d');
    ctx.drawImage(canvas, 0, haut, xFin, bas-haut, 0, 0, crop.width, crop.height);
    var data = ctx.getImageData(0, 0, crop.width, crop.height), echantillon = [];
    for (var y = 0; y < crop.height; y += Math.max(1, Math.floor(crop.height/20))) {
        for (var x = 0; x < crop.width; x += Math.max(1, Math.floor(crop.width/20))) {
            var i = (y * crop.width + x) * 4;
            echantillon.push((data.data[i] + data.data[i+1] + data.data[i+2])/3);
        }
    }
    echantillon.sort(function(a,b) { return a-b; });
    var fondSombre = echantillon[Math.floor(echantillon.length/2)] < 150;
    for (var p = 0; p < data.data.length; p += 4) {
        var lum = (data.data[p] + data.data[p+1] + data.data[p+2]) / 3;
        var val = fondSombre ? (lum > 190 ? 0 : 255) : (lum < 125 ? 0 : 255);
        data.data[p] = val; data.data[p+1] = val; data.data[p+2] = val;
    }
    ctx.putImageData(data,0,0);
    function lire(mode) {
        return worker.setParameters({ tessedit_pageseg_mode: mode, tessedit_char_whitelist: '0123456789:h-' })
            .then(function () { return worker.recognize(crop); }).then(function (res) {
                var words = devoirsMotsOcrGrille(res && res.data);
                return devoirsHeuresGrille(words, { etiquette: { x: crop.width + 100, h: 10 }, haut: 0, finBloc: crop.height });
            });
    }
    /* Deux segmentations indépendantes : une divergence ou une plage trop
       longue reste à vérifier au lieu d'être présentée comme une heure sûre. */
    return lire('6').then(function (a) {
        return lire('11').then(function (b) { return a.length === 2 && a.join('-') === b.join('-') ? a : []; });
    }).finally(function () { crop.width = 1; crop.height = 1; });
}

/* Repère les bandeaux sombres très larges, souvent des en-têtes à texte
   clair. Leur OCR séparé est un second regard, non une preuve absolue. */
function devoirsBandeauxSombres(canvas) {
    var ctx = canvas.getContext('2d'), pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    var runs = [], debut = -1, w = canvas.width, h = canvas.height, pas = Math.max(1,Math.floor(w/100));
    for (var y=0; y<h; y++) {
        var sombre=0,total=0;
        for (var x=0; x<w; x+=pas) {
            var i=(y*w+x)*4;
            if ((pixels[i]+pixels[i+1]+pixels[i+2])/3 < 175) sombre++;
            total++;
        }
        var ligne = sombre/total >= 0.45;
        if (ligne && debut < 0) debut = y;
        if ((!ligne || y === h-1) && debut >= 0) {
            var fin = ligne ? y+1 : y;
            if (fin-debut >= Math.max(8,h*0.008) && fin-debut <= h*0.15) runs.push({ haut: debut, bas: fin });
            debut = -1;
        }
    }
    var fusion = [];
    runs.forEach(function (r) {
        var precedent = fusion[fusion.length-1];
        if (precedent && r.haut - precedent.bas <= Math.max(20, h*0.025) && r.bas - precedent.haut <= h*0.16) precedent.bas = r.bas;
        else fusion.push(r);
    });
    return fusion.slice(0,8);
}
function devoirsLireBandeaux(worker, canvas) {
    var bandes = devoirsBandeauxSombres(canvas), mots = [], i = 0;
    function prochaine() {
        if (i >= bandes.length) return Promise.resolve(mots);
        var b = bandes[i++], crop = document.createElement('canvas');
        var original = canvas.getContext('2d').getImageData(0,b.haut,canvas.width,b.bas-b.haut);
        var gauche = -1, droite = -1, hauteur = b.bas-b.haut;
        for (var x=0; x<canvas.width; x++) {
            var sombre=0, nombre=0;
            for (var y=0; y<hauteur; y+=Math.max(1,Math.floor(hauteur/10))) {
                var q=(y*canvas.width+x)*4;
                if ((original.data[q]+original.data[q+1]+original.data[q+2])/3 < 175) sombre++;
                nombre++;
            }
            if (sombre/nombre > 0.55) { if (gauche < 0) gauche=x; droite=x+1; }
        }
        if (gauche < 0 || droite-gauche < canvas.width*0.3) return prochaine();
        var facteur = Math.min(2, 3000/(droite-gauche)), marge=12;
        crop.width = Math.max(1,Math.floor((droite-gauche)*facteur)+marge*2);
        crop.height = Math.max(1,Math.floor(hauteur*facteur)+marge*2);
        var ctx=crop.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,crop.width,crop.height);
        ctx.drawImage(canvas,gauche,b.haut,droite-gauche,hauteur,marge,marge,crop.width-2*marge,crop.height-2*marge);
        var image=ctx.getImageData(marge,marge,crop.width-2*marge,crop.height-2*marge);
        for(var p=0;p<image.data.length;p+=4){var lum=(image.data[p]+image.data[p+1]+image.data[p+2])/3;var val=lum>190?0:255;image.data[p]=val;image.data[p+1]=val;image.data[p+2]=val;}
        ctx.putImageData(image,marge,marge);
        return worker.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:''}).then(function(){return worker.recognize(crop);})
            .then(function(res){
                devoirsMotsOcrGrille(res && res.data).forEach(function(m){m.x=gauche+(m.x-marge)/facteur;m.y=b.haut+(m.y-marge)/facteur;m.h/=facteur;m.w/=facteur;mots.push(m);});
            }).finally(function(){crop.width=1;crop.height=1;}).then(prochaine);
    }
    return prochaine();
}

function devoirsCanvasImage(fichier) {
    var url = URL.createObjectURL(fichier), image = new Image();
    return new Promise(function (resolve, reject) {
        image.onload = function () {
            try {
                var echelle = Math.min(1.6, 2400 / Math.max(1,image.width), Math.sqrt(5000000 / Math.max(1,image.width*image.height)));
                var canvas = document.createElement('canvas');
                canvas.width = Math.max(1,Math.floor(image.width*echelle)); canvas.height = Math.max(1,Math.floor(image.height*echelle));
                var ctx = canvas.getContext('2d'); ctx.fillStyle = 'white'; ctx.fillRect(0,0,canvas.width,canvas.height);
                ctx.drawImage(image,0,0,canvas.width,canvas.height); resolve(canvas);
            } catch (e) { reject(e); }
            URL.revokeObjectURL(url);
        };
        image.onerror = function () { URL.revokeObjectURL(url); reject(new Error('Cette image ne peut pas être ouverte.')); };
        image.src = url;
    });
}

/* Chaque page est analysée seule pour éviter qu'une date d'une page soit
   attribuée à une épreuve d'une autre. L'OCR est local et séquentiel. */
function devoirsAnalyserFichier(fichier, dire) {
    var worker = null, textes = [], propositions = [], grilles = 0;
    function chargerWorker() {
        if (worker) return Promise.resolve(worker);
        return devoirsChargerTesseract().then(function () { return window.Tesseract.createWorker('fra+eng', 1, devoirsOcrOptions()); })
            .then(function (w) { worker = w; return w; });
    }
    function analyser(mots, texte, canvas, ratio, natif) {
        var disposition = devoirsDispositionGrille(mots);
        var ressemble = /subject|subiect|matiere/i.test(devoirsNormaliser(texte)) && (disposition.bandes.length || /paper|papier|supervisor|surveillant/i.test(devoirsNormaliser(texte)));
        if (!disposition.lignes.length) {
            /* Ne pas aplatir une grille reconnue mais incomplète : cela peut
               relier des matières à de mauvais jours. */
            if (ressemble) { grilles++; return Promise.resolve(); }
            textes.push(texte); return Promise.resolve();
        }
        grilles++;
        var heures = [], n = 0;
        function lireLigne() {
            if (n >= disposition.lignes.length) {
                propositions.push.apply(propositions, devoirsPropositionsGrille(mots, disposition, heures));
                return Promise.resolve();
            }
            var i = n++, l = disposition.lignes[i];
            heures[i] = devoirsHeuresGrille(mots, l);
            if (!canvas || (natif && heures[i].length === 2)) return lireLigne();
            if (dire) dire('Lecture approfondie locale : vérification de la colonne des horaires…');
            return chargerWorker().then(function (w) { return devoirsLireHeuresColonne(w, canvas, l, ratio); })
                .then(function (h) {
                    if (heures[i].length === 2 && h.length === 2 && heures[i].join('-') !== h.join('-')) heures[i] = [];
                    else heures[i] = h;
                    return lireLigne();
                });
        }
        return lireLigne();
    }
    function reconnaitre(canvas, natif) {
        return chargerWorker().then(function (w) {
            return w.setParameters({ tessedit_pageseg_mode: '6', tessedit_char_whitelist: '' }).then(function () { return w.recognize(canvas); });
        }).then(function (r) {
            var data = r && r.data || {}, texte = devoirsPdfFusionnerTexte(natif || '', data.text || '');
            var mots = devoirsMotsOcrGrille(data);
            if (devoirsDispositionGrille(mots).bandes.length) return analyser(mots, texte, canvas, 1);
            if (dire) dire('Lecture approfondie locale : vérification des en-têtes…');
            return devoirsLireBandeaux(worker, canvas).then(function (entetes) {
                return analyser(mots.concat(entetes), texte, canvas, 1);
            });
        });
    }
    var travail;
    if (devoirsEstPdf(fichier)) {
        travail = devoirsChargerPdfJs().then(function () { return fichier.arrayBuffer(); }).then(function (b) { return window.pdfjsLib.getDocument({data:b}).promise; })
            .then(function (doc) {
                if (doc.numPages > DEVOIRS_PDF_MAX_PAGES) {
                    if (doc.destroy) doc.destroy();
                    throw new Error('Ce PDF contient ' + doc.numPages + ' pages. Pour protéger ton appareil, sépare-le en documents de 20 pages maximum, puis réessaie.');
                }
                function prochaine(n) {
                    if (n > doc.numPages) return Promise.resolve();
                    if (dire) dire('Lecture approfondie locale : page ' + n + ' sur ' + doc.numPages + '…');
                    return doc.getPage(n).then(function (page) {
                        return page.getTextContent().then(function (tc) {
                            var items = devoirsPdfItemsVisuels(page,tc), natif = devoirsPdfTexteVisuel(items);
                            var mots = devoirsMotsPdfGrille(items), grille = devoirsDispositionGrille(mots);
                            return devoirsPdfImageImportante(page).then(function (image) {
                                if (grille.lignes.length && !image) {
                                    /* On conserve la précision de la couche texte mais
                                       on rend la page pour relire les heures difficiles. */
                                    return devoirsPdfCanvas(page).then(function (canvas) {
                                        var ratio = canvas.width / page.getViewport({scale:1}).width;
                                        return analyser(mots, natif, canvas, ratio, true).finally(function () { canvas.width=1; canvas.height=1; });
                                    });
                                }
                                if (natif.length >= 40 && !image) return analyser(mots,natif,null,1);
                                return devoirsPdfCanvas(page).then(function (canvas) {
                                    return reconnaitre(canvas,natif).finally(function () { canvas.width=1; canvas.height=1; });
                                });
                            });
                        });
                    }).then(function () { return prochaine(n+1); });
                }
                return Promise.resolve().then(function () { return prochaine(1); }).finally(function () { if (doc.destroy) doc.destroy(); });
            });
    } else {
        travail = devoirsCanvasImage(fichier).then(function (canvas) {
            return reconnaitre(canvas,'').finally(function () { canvas.width=1; canvas.height=1; });
        });
    }
    return travail.then(function () {
        textes.forEach(function (texte) { propositions.push.apply(propositions, devoirsParserTexte(texte)); });
        return { propositions: propositions, grille: !!grilles };
    }).finally(function () { if (worker) return worker.terminate(); });
}

function devoirsDire(id, texte, erreur) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = texte;
    el.style.color = erreur ? '#b45309' : '#047857';
}

/* Toutes les annonces OCR suivent le genre du document, même si
   l'utilisateur change d'onglet pendant la lecture. */
function devoirsDireOcr(genre, texte, erreur) {
    devoirsDire(genre === 'examens' ? 'exaOcrStatut' : 'devoirsOcrStatut', texte, erreur);
}

function devoirsLireDocument(genreChoisi) {
    var genre = genreChoisi === 'examens' || genreChoisi === 'devoirs' ? genreChoisi : devoirsOngletActif;
    var suffixe = genre === 'devoirs' ? '' : 'Exam';
    var input = document.getElementById('devoirsFichier' + suffixe);
    var fichier = input && input.files && input.files[0];
    var zoneTexte = document.getElementById('devoirsTexteColle' + suffixe);
    var colle = zoneTexte ? zoneTexte.value.trim() : '';
    if (fichier) {
        if (devoirsOcrEnCours) return;
        devoirsOcrEnCours = true;
        devoirsDireOcr(genre, devoirsTr('work.reading', 'Lecture du document… Premier usage : le lecteur se télécharge une fois, puis reste dans le navigateur.'), false);
        devoirsAnalyserFichier(fichier, function (message) { devoirsDireOcr(genre, message, false); }).then(function (resultat) {
            devoirsOcrEnCours = false;
            devoirsImporterLecture(resultat.propositions, genre);
        }).catch(function (e) {
            devoirsOcrEnCours = false;
            devoirsDireOcr(genre, (e && e.message) || devoirsTr('work.readFailed', 'La lecture a échoué. Ajoute les créneaux à la main ci-dessous.'), true);
        });
    } else if (colle) {
        devoirsImporterLecture(devoirsParserTexte(colle), genre);
    } else {
        devoirsDireOcr(genre, devoirsTr('work.choosePhoto', 'Choisis une photo du document, ou colle son texte dans la zone.'), true);
    }
}

/* Import direct des seules lignes complètes : ne jamais inventer une date,
   une matière ou des heures, ni écraser une saisie existante. */
function devoirsImporterLecture(propositions, genre) {
    genre = genre === 'examens' ? 'examens' : 'devoirs';
    var ajoutes = 0, ignores = 0, doublons = 0, passes = 0, sessions = 0;
    (propositions || []).forEach(function (p) {
        var plage = p && Array.isArray(p.plageSession) && p.plageSession.length === 2 ? p.plageSession : null;
        var entree = Object.assign({}, p || {});
        if ((!entree.debut || !entree.fin) && plage) { entree.debut = plage[0]; entree.fin = plage[1]; }
        var champs = devoirsValider(entree, genre);
        if (champs.erreur || !champs.debut || !champs.fin) { ignores++; return; }
        if (devoirsEstPasse(champs.date, champs.fin)) { passes++; return; }
        if (devoirsChercherDoublon(devoirsLireStore(), genre, champs)) { doublons++; return; }
        var id = devoirsAjouter(genre, Object.assign({}, champs, genre === 'devoirs' ? {seances:'auto'} : {}));
        if (id) { ajoutes++; if (plage && (!p.debut || !p.fin)) sessions++; } else ignores++;
    });
    devoirsPropositions = [];
    var zone = document.getElementById('devoirsConfirmation');
    if (zone) zone.innerHTML = '';
    devoirsRendre();
    if (ajoutes) {
        devoirsRecalculerPlanning();
        devoirsActualiserPlanning();
        if (typeof memoireSauvegarder === 'function') memoireSauvegarder();
    }
    devoirsDireOcr(genre, ajoutes + ' créneau(x) ajouté(s) automatiquement.' +
        (!(propositions || []).length ? ' Aucune ligne reconnue : essaie un document plus lisible ou saisis les créneaux à la main.' : '') +
        (doublons ? ' ' + doublons + ' déjà enregistré(s), conservé(s) sans modification.' : '') +
        (passes ? ' ' + passes + ' déjà passé(s), ignoré(s).' : '') +
        (sessions ? ' ' + sessions + ' horaire(s) repris des plages de session ; ils peuvent différer des heures exactes des épreuves.' : '') +
        (ignores ? ' ' + ignores + ' ligne(s) incomplète(s) ou incertaine(s) non ajoutée(s) : tu peux les saisir à la main.' : '') +
        ' Tu peux modifier les créneaux dans la liste.', !ajoutes && !!ignores);
}

/* Le créneau des devoirs d'un jour dans l'emploi du temps scolaire de
   l'élève (l'entrée « DEVOIR DE NIVEAU »), s'il est chargé. */
function devoirsCreneauDunJour(dateCle) {
    if (typeof emploiScolaireLire !== 'function') return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateCle || ''))) return null;
    var d = new Date(dateCle + 'T12:00:00');
    var jours = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    var idx = (d.getDay() + 6) % 7;
    var entrees;
    try { entrees = emploiScolaireLire().jours[idx] || []; } catch (e) { return null; }
    var creneau = null;
    entrees.forEach(function (c) {
        if (!c || !c.debut || !c.fin) return;
        var t = String(c.nom || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!creneau && t.indexOf('devoir') !== -1) creneau = c;
    });
    return creneau;
}

function devoirsMH(m) {
    m = ((Math.round(Number(m) || 0) % 1440) + 1440) % 1440;
    return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2);
}

/* Fonction historique pour les anciens usages, non utilisée par l'import.
   Les propositions sans heures reçoivent celles du créneau du jour :
   une matière prend le créneau entier, plusieurs se le partagent avec
   une pause entre deux. L'élève peut tout corriger avant de confirmer. */
function devoirsRemplirCreneaux(propositions) {
    var parDate = {};
    (propositions || []).forEach(function (p) {
        if (p && !p.debut && !p.fin && p.date) (parDate[p.date] = parDate[p.date] || []).push(p);
    });
    Object.keys(parDate).forEach(function (dateCle) {
        var creneau = devoirsCreneauDunJour(dateCle);
        if (!creneau) return;
        var s = devoirsH2M(creneau.debut), e = devoirsH2M(creneau.fin);
        if (!(e > s)) return;
        var liste = parDate[dateCle];
        var part = Math.max(40, Math.floor((e - s - 15 * (liste.length - 1)) / liste.length));
        var cur = s;
        liste.forEach(function (p) {
            p.debut = devoirsMH(cur);
            p.fin = devoirsMH(Math.min(e, cur + part));
            cur = Math.min(e, cur + part) + 15;
        });
    });
    return propositions;
}

function devoirsMontrerPropositions(texte, genre, estOcr, propositionsLues, grille) {
    genre = genre === 'examens' ? 'examens' : 'devoirs';
    devoirsPropositionsGenre = genre;
    var propositions = Array.isArray(propositionsLues) ? propositionsLues : devoirsParserTexte(texte);
    var rienReconnu = !propositions.length;
    /* Même si la photo n'a rien donné, l'élève peut remplir la ligne
       sous le document : l'OCR ne crée jamais une date ou un cours. */
    if (rienReconnu) propositions = [{ matiere: '', date: '', debut: '', fin: '', ligne: '' }];
    /* Les heures manquantes ne viennent pas du document : ne pas les inventer. */
    devoirsPropositions = propositions.map(function (p, i) {
        p.cle = 'prop' + i;
        return p;
    });
    var zone = document.getElementById('devoirsConfirmation');
    if (!zone) return;
    if (!devoirsPropositions.length) {
        zone.innerHTML = '<div style="background:#fffbeb;border:1.5px solid #fde68a;border-radius:1rem;padding:0.9rem 1rem;font-size:0.85rem;color:#92400e;">' +
            (estOcr ? devoirsTrHtml('work.noRecognised', "La lecture n'a rien reconnu de sûr dans ce document.") : devoirsTrHtml('work.noDecoded', "Aucun créneau décodé dans ce texte.")) +
            devoirsTrHtml('work.checkPhoto', ' Vérifie la photo (lumière, netteté) ou ajoute les créneaux à la main ci-dessous.') + '</div>';
        devoirsDireOcr(genre, devoirsTr('work.noDetected', 'Aucun créneau détecté. Vérifie le document ou ajoute-le à la main.'), true);
        return;
    }
    var sansDate = devoirsPropositions.filter(function (p) { return !p.date; }).length;
    var sansMatiere = devoirsPropositions.filter(function (p) { return !p.matiere; }).length;
    var sansHeures = devoirsPropositions.filter(function (p) { return !p.debut || !p.fin; }).length;
    var lignes = devoirsPropositions.map(function (p) {
        var passe = p.date && devoirsEstPasse(p.date, p.fin);
        var doublon = p.matiere && p.date && devoirsChercherDoublon(devoirsLireStore(), genre, p);
        return '<div data-prop="' + p.cle + '" style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;background:#f9fafb;border:1.5px solid #e5e7eb;border-radius:0.8rem;padding:0.6rem;' + (passe ? 'opacity:0.55;' : '') + '">' +
            (p.indice ? '<span style="flex:1 0 100%;font-size:0.75rem;color:#92400e;">' + devoirsEchap(p.indice) + '' + devoirsTrHtml('work.gridHint', ' — repère à vérifier ; indique les heures exactes de ton épreuve.') + '</span>' +
                (p.plageSession && p.plageSession.length === 2 ? '<button type="button" onclick="devoirsUtiliserPlage(\'' + p.cle + '\')" style="font:inherit;font-size:0.73rem;">' + devoirsTrHtml('work.useSessionHours', 'Utiliser ces heures si elles correspondent à mon épreuve') + '</button>' : '') : '') +
            (passe ? '<span style="font-size:0.7rem;font-weight:800;color:#56665e;border:1px solid #e5e7eb;border-radius:0.5rem;padding:0.15rem 0.4rem;white-space:nowrap;">' + devoirsTrHtml('work.pastItem', 'Passé') + '</span>' : '') +
            (doublon ? '<span style="font-size:0.72rem;font-weight:800;color:#065f46;">' + devoirsTrHtml('work.updateExisting', 'Mettre à jour le créneau existant') + '</span>' : '') +
            (!p.date ? '<span style="font-size:0.72rem;font-weight:800;color:#92400e;">' + devoirsTrHtml('work.missingDate', 'Date à préciser') + '</span>' : '') +
            (!p.matiere ? '<span style="font-size:0.72rem;font-weight:800;color:#92400e;">' + devoirsTrHtml('work.missingSubject', 'Matière à préciser') + '</span>' : '') +
            ((!p.debut || !p.fin) ? '<span style="font-size:0.72rem;font-weight:800;color:#92400e;">' + devoirsTrHtml('work.missingTimes', 'Heures à préciser') + '</span>' : '') +
            '<input class="prop-matiere" aria-label="' + devoirsTrHtml('work.slotSubject', 'Matière du créneau') + '" list="devoirsMatiereListe" value="' + devoirsEchap(p.matiere) + '" placeholder="' + devoirsTrHtml('work.subject', 'Matière') + '" style="flex:2 1 9rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.45rem 0.55rem;font:inherit;font-size:0.85rem;">' +
            '<input class="prop-date" type="date" aria-label="' + devoirsTrHtml('work.slotDate', 'Date à préciser ou à vérifier') + '" value="' + devoirsEchap(p.date) + '" style="flex:1 1 8rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.45rem 0.55rem;font:inherit;font-size:0.85rem;">' +
            '<input class="prop-debut" aria-label="' + devoirsTrHtml('work.startTime', 'Heure de début') + '" type="time" value="' + devoirsEchap(p.debut) + '" style="flex:1 1 6rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.45rem 0.55rem;font:inherit;font-size:0.85rem;">' +
            '<span style="color:#56665e;">→</span>' +
            '<input class="prop-fin" aria-label="' + devoirsTrHtml('work.endTime', 'Heure de fin') + '" type="time" value="' + devoirsEchap(p.fin) + '" style="flex:1 1 6rem;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.45rem 0.55rem;font:inherit;font-size:0.85rem;">' +
            '<button type="button" aria-label="' + devoirsTrHtml('work.removeSuggestion', 'Retirer la proposition pour {subject}', {subject: p.matiere || p.cle}) + '" onclick="devoirsRetirerProposition(\'' + p.cle + '\')" style="border:none;background:none;color:#dc2626;cursor:pointer;font-size:1rem;">✕</button>' +
            '</div>';
    }).join('');
    zone.innerHTML =
        '<div style="background:#f0fdf4;border:1.5px solid #a7f3d0;border-radius:1rem;padding:0.9rem 1rem;">' +
        '<p style="margin:0 0 0.6rem;font-size:0.85rem;font-weight:700;color:#065f46;">' +
        (genre === 'examens' ? devoirsTrHtml('work.reviewExams', 'Examens à vérifier : ') : devoirsTrHtml('work.reviewAssignments', 'Devoirs à vérifier : ')) + (grille ? devoirsTrHtml('work.gridDetected', 'Tableau détecté : les plages sont des repères, pas forcément les heures exactes. ') : '') + devoirsTrHtml(devoirsPropositions.length > 1 ? 'work.detectedMany' : 'work.detectedOne', devoirsPropositions.length > 1 ? '{count} créneaux détectés' : '{count} créneau détecté', {count: devoirsPropositions.length}) + devoirsTrHtml('work.verifyRows', ' — vérifie chaque ligne dans le document et ajoute à la main les lignes manquantes. Les créneaux marqués « Passé » resteront hors du planning :') + '</p>' +
        (grille ? '<div style="margin:0 0 0.7rem;"><label for="devoirsAnneeGrille">' + devoirsTrHtml('work.documentYear', 'Année indiquée dans ton document :') + '</label> <input id="devoirsAnneeGrille" type="number" min="1900" max="2100" placeholder="' + devoirsTrHtml('work.year', 'Année') + '" style="width:6rem;padding:0.35rem;"> <button type="button" onclick="devoirsAppliquerAnneeGrille()">' + devoirsTrHtml('work.applyIncomplete', 'Appliquer aux dates incomplètes') + '</button><p id="devoirsAnneeGrilleStatut" role="status" style="font-size:0.75rem;"></p></div>' : '') +
        '<div style="display:flex;flex-direction:column;gap:0.5rem;">' + lignes + '</div>' +
        '<div style="display:flex;gap:0.6rem;margin-top:0.75rem;">' +
        '<button type="button" onclick="devoirsViderPropositions()" style="flex:1;padding:0.7rem;border:1.5px solid #e5e7eb;border-radius:0.75rem;background:white;color:#374151;font:inherit;font-weight:700;cursor:pointer;">' + devoirsTrHtml('work.clearAll', 'Tout effacer') + '</button>' +
        '<button type="button" onclick="devoirsConfirmerPropositions(\'' + genre + '\')" style="flex:2;padding:0.7rem;border:none;border-radius:0.75rem;background:linear-gradient(135deg,#059669,#10b981);color:white;font:inherit;font-weight:800;cursor:pointer;">' + devoirsTrHtml('work.addToSchedule', 'Ajouter au planning') + '</button>' +
        '</div></div>';
    devoirsDireOcr(genre,
        (rienReconnu ? devoirsTr('work.noCertainExam', 'Aucun créneau reconnu avec certitude. Complète la ligne ci-dessous : matière, date et heures.') :
            devoirsTr(devoirsPropositions.length > 1 ? 'work.detectedMany' : 'work.detectedOne', devoirsPropositions.length > 1 ? '{count} créneaux détectés' : '{count} créneau détecté', {count: devoirsPropositions.length}) + '.' +
            (sansDate ? devoirsTr(sansDate > 1 ? 'work.dateCountMany' : 'work.dateCountOne', sansDate > 1 ? ' Date à préciser pour {count} lignes.' : ' Date à préciser pour {count} ligne.', {count: sansDate}) : '') +
            (sansMatiere ? devoirsTr('work.subjectHint', ' Matière à préciser.') : '') +
            (sansHeures ? devoirsTr('work.timesHint', ' Heures à préciser.') : '')),
        !!(rienReconnu || sansDate || sansMatiere || sansHeures));
    /* L'aperçu commun se trouve après les onglets : l'afficher vraiment
       sous les yeux de l'élève, puis l'amener au premier champ manquant. */
    if (typeof zone.scrollIntoView === 'function') zone.scrollIntoView({ block: 'start', behavior: 'auto' });
    var selecteurManquant = sansMatiere ? '.prop-matiere' : sansDate ? '.prop-date' : sansHeures ? '.prop-debut' : '';
    var premierChamp = selecteurManquant && zone.querySelector ? zone.querySelector(selecteurManquant) : null;
    if (premierChamp && typeof premierChamp.focus === 'function') premierChamp.focus();
}

/* L'année n'est fournie que par l'élève ; si le jour de semaine ne
   correspond pas, on laisse le champ vide au lieu de le deviner. */
function devoirsAppliquerAnneeGrille() {
    var anneeEl = document.getElementById('devoirsAnneeGrille');
    var statut = document.getElementById('devoirsAnneeGrilleStatut');
    var annee = Number(anneeEl && anneeEl.value), rempli = 0, incertain = 0;
    if (!Number.isInteger(annee) || annee < 1900 || annee > 2100) {
        if (statut) statut.textContent = devoirsTr('work.fullYear', 'Indique une année complète entre 1900 et 2100.');
        return;
    }
    devoirsPropositions.forEach(function (p) {
        var l = p.dateLue, ligne = document.querySelector('[data-prop="' + p.cle + '"]');
        var champ = ligne && ligne.querySelector('.prop-date');
        if (!l || l.numero == null || l.mois == null || !champ || champ.value) return;
        var date = new Date(annee, l.mois, l.numero);
        if ((l.anneeSource && l.anneeSource !== annee) || date.getFullYear() !== annee || date.getMonth() !== l.mois || date.getDate() !== l.numero || date.getDay() !== l.jour) { incertain++; return; }
        champ.value = devoirsCle(date); rempli++;
    });
    if (statut) statut.textContent = devoirsTr('work.datesCompleted', '{count} date(s) complétée(s).', {count: rempli}) + (incertain ? ' ' + devoirsTr('work.datesUncertain', '{count} date(s) ne correspondent pas au jour indiqué : vérifie-les manuellement.', {count: incertain}) : ' ' + devoirsTr('work.checkDocument', 'Vérifie-les dans le document.'));
}
function devoirsUtiliserPlage(cle) {
    var p = devoirsPropositions.find(function (v) { return v.cle === cle; });
    var ligne = document.querySelector('[data-prop="' + cle + '"]');
    if (!p || !ligne || !p.plageSession || p.plageSession.length !== 2) return;
    var debut = ligne.querySelector('.prop-debut'), fin = ligne.querySelector('.prop-fin');
    if (debut && fin) { debut.value = p.plageSession[0]; fin.value = p.plageSession[1]; }
}

function devoirsRetirerProposition(cle) {
    devoirsPropositions = devoirsPropositions.filter(function (p) { return p.cle !== cle; });
    var el = document.querySelector('[data-prop="' + cle + '"]');
    if (el) el.remove();
    if (!devoirsPropositions.length) devoirsViderPropositions();
}

function devoirsViderPropositions() {
    devoirsPropositions = [];
    var zone = document.getElementById('devoirsConfirmation');
    if (zone) zone.innerHTML = '';
    /* La confirmation est commune, mais n'efface pas un brouillon
       encore saisi dans l'autre onglet. */
    var suffixe = devoirsPropositionsGenre === 'examens' ? 'Exam' : '';
    ['devoirsFichier' + suffixe, 'devoirsTexteColle' + suffixe].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) el.value = '';
    });
}

function devoirsConfirmerPropositions(genre) {
    genre = devoirsPropositionsGenre || genre;
    /* On vérifie toutes les informations indispensables avant la moindre
       écriture : une erreur OCR reste corrigible dans l'aperçu commun. */
    var manque = null;
    devoirsPropositions.some(function (p) {
        var el = document.querySelector('[data-prop="' + p.cle + '"]');
        function champ(classe, repli) {
            var input = el && el.querySelector(classe);
            return { input: input, valeur: input ? String(input.value || '').trim() : String(repli || '').trim() };
        }
        var matiere = champ('.prop-matiere', p.matiere);
        var date = champ('.prop-date', p.date);
        var debut = champ('.prop-debut', p.debut);
        var fin = champ('.prop-fin', p.fin);
        if (!matiere.valeur) manque = { texte: devoirsTr('work.subjectBeforeAdd', 'Matière à préciser avant l’ajout.'), champ: matiere.input };
        else if (!date.valeur) manque = { texte: devoirsTr('work.dateBeforeAdd', 'Date à préciser avant l’ajout au planning.'), champ: date.input };
        else if (!debut.valeur || !fin.valeur) {
            manque = { texte: devoirsTr('work.timesBeforeAdd', 'Heures de début et de fin à préciser pour planifier ce créneau.'), champ: debut.input };
        }
        if (!manque) {
            var valide = devoirsValider({ matiere: matiere.valeur, date: date.valeur, debut: debut.valeur, fin: fin.valeur }, genre);
            if (valide.erreur) manque = { texte: valide.erreur, champ: fin.input || date.input };
        }
        return !!manque;
    });
    if (manque) {
        devoirsDireOcr(genre, manque.texte + devoirsTr('work.completeLine', ' Complète la ligne ci-dessous.'), true);
        if (manque.champ && typeof manque.champ.focus === 'function') manque.champ.focus();
        return;
    }
    var ajoutes = 0;
    var misAJour = 0;
    var refuse = '';
    var passes = 0;
    var idsDevoirs = [];
    var propositions = devoirsPropositions.slice();
    function traiter(index) {
        if (index >= propositions.length) { finir(); return; }
        var p = propositions[index];
        var el = document.querySelector('[data-prop="' + p.cle + '"]');
        var matiere = p.matiere, date = p.date, debut = p.debut, fin = p.fin;
        if (el) {
            matiere = el.querySelector('.prop-matiere').value.trim();
            date = el.querySelector('.prop-date').value.trim();
            debut = el.querySelector('.prop-debut').value.trim();
            fin = el.querySelector('.prop-fin').value.trim();
        }
        var champs = devoirsValider({ matiere: matiere, date: date, debut: debut, fin: fin }, genre);
        if (champs.erreur) { refuse = champs.erreur; traiter(index + 1); return; }
        if (devoirsEstPasse(champs.date, champs.fin)) { passes++; traiter(index + 1); return; }
        var existant = devoirsChercherDoublon(devoirsLireStore(), genre, champs);
        devoirsProposerConflit(champs, existant && existant.id, function () {
        if (existant) {
            var erreur = devoirsModifier(genre, existant.id, champs);
            if (erreur) { refuse = erreur; traiter(index + 1); return; }
            misAJour++;
            traiter(index + 1); return;
        }
        var idAjoute = devoirsAjouter(genre, champs);
        if (!idAjoute) { refuse = devoirsTr('work.slotNotAdded', 'Ce créneau n’a pas été ajouté.'); traiter(index + 1); return; }
        ajoutes++;
        if (genre === 'devoirs' && idAjoute) idsDevoirs.push(idAjoute);
        traiter(index + 1);
        }, function () { /* la proposition reste affichée pour corriger */ });
    }
    function finir() {
    devoirsViderPropositions();
    devoirsRendre();
    if (idsDevoirs.length) devoirsDemanderSeances(idsDevoirs);
    devoirsDireOcr(genre,
        devoirsTr(ajoutes > 1 ? 'work.importAddedMany' : 'work.importAddedOne', ajoutes > 1 ? '{count} créneaux ajoutés au planning.' : '{count} créneau ajouté au planning.', {count: ajoutes}) +
        (passes ? devoirsTr(passes > 1 ? 'work.importPastMany' : 'work.importPastOne', passes > 1 ? ' {count} créneaux déjà passés ignorés.' : ' {count} créneau déjà passé ignoré.', {count: passes}) : '') +
        (misAJour ? devoirsTr(misAJour > 1 ? 'work.importUpdatedMany' : 'work.importUpdatedOne', misAJour > 1 ? ' {count} créneaux mis à jour.' : ' {count} créneau mis à jour.', {count: misAJour}) : '') +
        (refuse ? ' ' + refuse : ''), !!refuse);
    }
    traiter(0);
}

function devoirsEchap(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/* Une validation commune à l'import, à l'ajout manuel et à l'édition.
   Les anciens devoirs sans heure restent compatibles et modifiables. */
function devoirsValider(champs, genre) {
    var matiere = String(champs.matiere || '').trim().slice(0, 60);
    var date = String(champs.date || '').trim();
    var debut = String(champs.debut || '').trim();
    var fin = String(champs.fin || '').trim();
    if (!matiere) return { erreur: devoirsTr('work.subjectRequired', 'Indique la matière.') };
    var jour = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(date);
    var valide = jour && new Date(Number(jour[1]), Number(jour[2]) - 1, Number(jour[3]));
    if (!valide || valide.getFullYear() !== Number(jour[1]) || valide.getMonth() !== Number(jour[2]) - 1 || valide.getDate() !== Number(jour[3]))
        return { erreur: devoirsTr('work.dateRequired', 'Indique une date valide.') };
    if (!!debut !== !!fin || (genre === 'examens' && !debut))
        return { erreur: devoirsTr('work.timeRequired', 'Précise les deux heures de l’épreuve.') };
    if (debut) {
        var heure = /^([0-9]{2}):([0-9]{2})$/;
        var a = heure.exec(debut), b = heure.exec(fin);
        if (!a || !b || Number(a[1]) > 23 || Number(b[1]) > 23 || Number(a[2]) > 59 || Number(b[2]) > 59 ||
            devoirsH2M(fin) <= devoirsH2M(debut)) return { erreur: devoirsTr('work.endAfterStart', 'La fin doit être après le début.') };
    }
    return { matiere: matiere, date: date, debut: debut, fin: fin };
}

/* Le planning est construit à la demande : le rafraîchir ne doit pas
   faire quitter la page Devoirs ni ouvrir une autre fenêtre. */
/* Recalcule les révisions après une suppression (DE-06), sans ouvrir la
   fenêtre du planning. Appelé aussi après l'annulation. */
function devoirsRecalculerPlanning() {
    if (typeof planningDepuisProgression !== 'function') return;
    try { planningDepuisProgression(); } catch (e) { console.error('Recalcul du planning', e); }
}

function devoirsActualiserPlanning() {
    if (typeof renderPlanning === 'function' && document.getElementById('eventsContainer')) {
        try { renderPlanning(); } catch (e) { console.error('Planning des devoirs', e); }
    }
    if (typeof focusPeindreAccueil === 'function' && document.getElementById('panelSeances')?.classList.contains('active')) focusPeindreAccueil();
}

function devoirsChercherDoublon(store, genre, champs) {
    var matiere = devoirsNormaliser(champs.matiere);
    return (store[genre] || []).find(function (d) {
        return d.date === champs.date && devoirsNormaliser(d.matiere) === matiere &&
            (genre !== 'examens' || (!!champs.debut && !!champs.fin && d.debut === champs.debut && d.fin === champs.fin));
    }) || null;
}

function devoirsConflits(champs, saufId) {
    if (!champs.debut || !champs.fin) return [];
    var store = devoirsLireStore();
    return (store.devoirs || []).concat(store.examens || []).filter(function (d) {
        return d.id !== saufId && d.date === champs.date && d.debut && d.fin &&
            devoirsH2M(d.debut) < devoirsH2M(champs.fin) && devoirsH2M(d.fin) > devoirsH2M(champs.debut);
    });
}
function devoirsProposerConflit(champs, saufId, continuer, corriger) {
    var conflits = devoirsConflits(champs, saufId);
    if (!conflits.length) { continuer(); return; }
    confirmerAction({
        titre: devoirsTr('work.overlap', 'Chevauchement avec {subjects}', {subjects: conflits.map(function (x) { return x.matiere; }).join(', ')}),
        detail: devoirsTr('work.overlapDetail', 'Ce créneau recouvre une autre épreuve le {date}. Tu peux corriger les heures ou garder volontairement les deux.', {date: devoirsDateCourte(champs.date)}),
        action: devoirsTr('work.keepBoth', 'Garder les deux'), annulerTexte: devoirsTr('work.correctTimes', 'Corriger les heures'), annuler: corriger,
        confirmer: continuer
    });
}

function devoirsNettoyerRevisions(id) {
    if (typeof customEvents === 'undefined') return;
    var prefixe = 'devrev-' + id + '-';
    var avant = customEvents.length;
    customEvents = customEvents.filter(function (e) {
        return !e || (String(e.id || '').indexOf(prefixe) !== 0 && String(e.replacesId || '').indexOf(prefixe) !== 0);
    });
    if (customEvents.length !== avant && typeof v3Save === 'function') v3Save();
}

/* ── Ajout, suppression, rendu ─────────────────────────────────────── */

/* Un créneau déjà passé n'entre jamais dans le planning : la date (et
   l'heure de fin, quand on la connaît) est comparée à maintenant. */
function devoirsEstPasse(date, fin) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return false;
    var n = new Date();
    var cle = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
    if (String(date) < cle) return true;
    if (String(date) > cle) return false;
    if (!/^\d{2}:\d{2}$/.test(String(fin || ''))) return false;
    return devoirsInstant(date, fin).getTime() <= n.getTime();
}

function devoirsAjouter(genre, champs) {
    var cle = genre === 'examens' ? 'examens' : 'devoirs';
    var valide = devoirsValider(champs, cle);
    if (valide.erreur || devoirsEstPasse(valide.date, valide.fin)) return false;
    var store = devoirsLireStore();
    var entree = Object.assign({ id: devoirsId(cle === 'devoirs' ? 'd' : 'x'), ajouteAt: new Date().toISOString() }, valide);
    if (champs.seances === 'auto' || (Number(champs.seances) >= 0 && Number(champs.seances) <= DEVOIRS_MAX_SEANCES && champs.seances !== '' && champs.seances != null))
        entree.seances = champs.seances === 'auto' ? 'auto' : Math.round(Number(champs.seances));
    store[cle].push(entree);
    devoirsEcrireStore(store);
    devoirsActualiserPlanning();
    return entree.id;
}

function devoirsModifier(genre, id, champs) {
    var cle = genre === 'examens' ? 'examens' : 'devoirs';
    var valide = devoirsValider(champs, cle);
    if (valide.erreur) return valide.erreur;
    var store = devoirsLireStore();
    var cible = store[cle].find(function (d) { return d.id === id; });
    if (!cible) return devoirsTr('work.slotGone', 'Ce créneau n’existe plus.');
    Object.assign(cible, valide);
    /* « Pas encore choisi » (vide) : les séances restent à choisir, rien n'est écrit. */
    if (cle === 'devoirs' && champs.seances !== undefined && champs.seances !== '') {
        cible.seances = champs.seances === 'auto' ? 'auto' : Math.max(0, Math.min(DEVOIRS_MAX_SEANCES, Math.round(Number(champs.seances) || 0)));
    }
    devoirsEcrireStore(store);
    devoirsNettoyerRevisions(id);
    if (typeof memoireSauvegarder === 'function') memoireSauvegarder();
    devoirsApresChangement();
    return '';
}

/* Point de sortie unique après un changement (modification, suppression,
   annulation) : le planning est recalculé, puis la liste et le planning
   sont redessinés. Évite qu'un bloc de révision ne reste affiché (DE-06). */
function devoirsApresChangement() {
    devoirsRendre();
    devoirsRecalculerPlanning();
    devoirsActualiserPlanning();
}


/* ── Combien de séances avant de composer ? ────────────────────────── */
/* Après l'analyse du document, l'élève choisit son nombre de séances
   de révision — une seule question pour toute la fournée, le même
   nombre pour tous les devoirs ajoutés, modifiable un par un ensuite
   depuis la liste. « Propose-moi un planning » laisse le site décider
   (la rampe automatique par deadline). */
function devoirsAppliquerSeances(ids, valeur) {
    if (!Array.isArray(ids) || !ids.length) return;
    if (valeur !== 'auto' && (valeur == null || valeur === '' || !(Number(valeur) >= 0 && Number(valeur) <= DEVOIRS_MAX_SEANCES))) return;
    var st = devoirsLireStore();
    st.devoirs.forEach(function (x) {
        if (ids.indexOf(x.id) !== -1) {
            x.seances = valeur === 'auto' ? 'auto' : Math.round(Number(valeur));
        }
    });
    devoirsEcrireStore(st);
}

/* Le site vient de programmer les devoirs : il annonce tout de suite
   ce qu'il a posé dans l'emploi du temps, pour que l'élève le voie. */
function devoirsAnnoncerAuto(ids) {
    if (typeof v3Toast !== 'function') return;
    try {
        var st = devoirsLireStore();
        var total = 0;
        (ids || []).forEach(function (id) {
            var d = (st.devoirs || []).filter(function (x) { return x.id === id; })[0];
            if (d && d.seances === 'auto' && typeof devoirsSeancesPrevues === 'function') total += devoirsSeancesPrevues(d);
        });
        if (total) v3Toast(devoirsTr(total > 1 ? 'work.autoScheduledMany' : 'work.autoScheduledOne', total > 1 ? '✨ Le site a programmé {count} séances de révision dans ton emploi du temps' : '✨ Le site a programmé {count} séance de révision dans ton emploi du temps', {count: total}), 'success');
    } catch (e) {}
}

function devoirsDemanderSeances(ids) {
    if (!Array.isArray(ids) || !ids.length) return;
    var store = devoirsLireStore();
    var restants = ids.map(function (id) {
        return (store.devoirs || []).filter(function (d) { return d.id === id; })[0];
    }).filter(Boolean).filter(function (d) { return d.seances == null; });
    if (!restants.length) {
        if (typeof generatePlanning === 'function') { try { generatePlanning(); } catch (e) {} }
        return;
    }
    var plusieurs = restants.length > 1;
    var ancien = document.getElementById('seancesQuestionModal');
    if (ancien) ancien.remove();
    var retourQuestion = document.activeElement;
    var voile = document.createElement('div');
    voile.id = 'seancesQuestionModal';
    voile.setAttribute('role', 'dialog');
    voile.setAttribute('aria-modal', 'true');
    voile.style.cssText = 'position:fixed;inset:0;background:rgba(17,24,39,0.55);z-index:320;display:flex;align-items:center;justify-content:center;padding:1rem;';
    var boutons = '';
    for (var n = 1; n <= DEVOIRS_MAX_SEANCES; n++) {
        boutons += '<button data-n="' + n + '" style="flex:1;padding:0.8rem 0;border:1.5px solid #e5e7eb;border-radius:0.8rem;background:#f9fafb;color:#374151;font:inherit;font-weight:800;cursor:pointer;font-size:1.05rem;">' + n + '</button>';
    }
    var titre = plusieurs
        ? devoirsTrHtml('work.assignmentsAdded', '{count} devoirs ajoutés', {count: restants.length})
        : devoirsEchap(restants[0].matiere) + ' — ' + devoirsDateCourte(restants[0].date);
    var question = plusieurs
        ? devoirsTrHtml('work.sessionsQuestionMany', 'Combien de séances de révision avant chaque devoir ?')
        : devoirsTrHtml('work.sessionsQuestionOne', 'Combien de séances de révision veux-tu avant de composer ce devoir ?');
    voile.innerHTML =
        '<div style="background:white;border-radius:1.25rem;max-width:28rem;width:100%;padding:1.5rem;box-shadow:0 20px 50px rgba(0,0,0,0.25);text-align:center;">' +
        '<div style="font-size:2.2rem;line-height:1;">📚</div>' +
        '<h3 style="margin:0.6rem 0 0.35rem;font-size:1.1rem;font-weight:800;color:#111827;">' + titre + '</h3>' +
        '<p style="margin:0 0 1.1rem;font-size:0.88rem;color:#6b7280;line-height:1.5;">' + question + '</p>' +
        '<div style="display:flex;gap:0.5rem;margin-bottom:0.7rem;">' + boutons + '</div>' +
        '<div class="devoirs-edit-actions"><button type="button" id="seancesQuestionAnnuler">' + devoirsTrHtml('work.cancel', 'Annuler') + '</button><button type="button" id="seancesQuestionAucune">' + devoirsTrHtml('work.noSessions', 'Aucune séance') + '</button></div>' +
        '<button id="seancesQuestionAuto" style="width:100%;padding:0.8rem;border:none;border-radius:0.8rem;background:linear-gradient(135deg,#059669,#10b981);color:white;font:inherit;font-weight:800;cursor:pointer;">' + devoirsTrHtml('work.autoPlan', '✨ Propose-moi un planning pour les devoirs et examens') + '</button>' +
        '<p style="margin:0.55rem 0 0;font-size:0.75rem;color:#6b7280;line-height:1.4;">' + devoirsTrHtml('work.autoPlanHelp', 'Le site choisit le nombre selon l\'urgence et pose les séances dans ton emploi du temps ; tu peux les changer à tout moment.') + '</p></div>';
    document.body.appendChild(voile);
    var idsRestants = restants.map(function (d) { return d.id; });
    function choisir(valeur) {
        devoirsAppliquerSeances(idsRestants, valeur);
        voile.remove();
        if (typeof generatePlanning === 'function') { try { generatePlanning(); } catch (e) {} }
        devoirsRendre();
        if (valeur === 'auto') devoirsAnnoncerAuto(idsRestants);
    }
    voile.querySelectorAll('[data-n]').forEach(function (b) {
        b.onclick = function () { choisir(Number(b.getAttribute('data-n'))); };
    });
    voile.querySelector('#seancesQuestionAuto').onclick = function () { choisir('auto'); };
    voile.querySelector('#seancesQuestionAucune').onclick = function () { choisir(0); };
    function annulerQuestion() { voile.remove(); devoirsActualiserPlanning(); devoirsRendreFocus(retourQuestion); }
    voile.querySelector('#seancesQuestionAnnuler').onclick = annulerQuestion;
    devoirsModalClavier(voile, annulerQuestion);
    voile.querySelector('#seancesQuestionAnnuler').focus();
}

function devoirsAjouterManuel() {
    var genre = devoirsOngletActif;
    var prefixe = genre === 'devoirs' ? 'devManuel' : 'exaManuel';
    var matiere = (document.getElementById(prefixe + 'Matiere') || {}).value || '';
    var autre = (document.getElementById(prefixe + 'Autre') || {}).value || '';
    var date = (document.getElementById(prefixe + 'Date') || {}).value || '';
    var debut = (document.getElementById(prefixe + 'Debut') || {}).value || '';
    var fin = (document.getElementById(prefixe + 'Fin') || {}).value || '';
    if (!matiere && autre) matiere = autre;
    var zone = genre === 'devoirs' ? 'devoirsAjoutStatut' : 'exaAjoutStatut';
    if (!matiere || !date || (genre !== 'devoirs' && (!debut || !fin)) || (!debut !== !fin)) {
        devoirsDire(zone, genre === 'devoirs' ? devoirsTr('work.assignmentRequired', 'Matière et date sont nécessaires.') : devoirsTr('work.examRequired', 'Matière, date et heures sont nécessaires.'), true);
        return;
    }
    if (devoirsEstPasse(date, fin)) {
        devoirsDire(zone, devoirsTr('work.pastError', "Ce créneau est déjà passé : il n'entre pas dans le planning."), true);
        return;
    }
    var champs = devoirsValider({ matiere: matiere, date: date, debut: debut, fin: fin }, genre);
    if (champs.erreur) { devoirsDire(zone, champs.erreur, true); return; }
    devoirsProposerConflit(champs, null, function () { devoirsAjouterManuelConfirme(genre, prefixe, zone, champs); }, function () {
        document.getElementById(prefixe + 'Debut').focus();
    });
}
function devoirsAjouterManuelConfirme(genre, prefixe, zone, champs) {
    var nouvelId = devoirsAjouter(genre, champs);
    if (nouvelId) {
        ['Matiere', 'Autre', 'Date', 'Debut', 'Fin'].forEach(function (suf) {
            var el = document.getElementById(prefixe + suf);
            if (el) el.value = '';
        });
        devoirsDire(zone, devoirsTr('work.added', 'Ajouté au planning ✓'), false);
        devoirsRendre();
        if (genre === 'devoirs') devoirsDemanderSeances([nouvelId]);
    } else {
        devoirsDire(zone, devoirsTr('work.incomplete', 'Ces informations sont incomplètes (la fin doit suivre le début).'), true);
    }
}

function devoirsSupprimer(genre, id) {
    var cle = genre === 'devoirs' ? 'devoirs' : 'examens';
    var liste = devoirsLireStore()[cle];
    var index = liste.findIndex(function (x) { return x.id === id; });
    if (index < 0) return;
    var objet = liste[index];
    var prefix = 'devrev-' + id + '-';
    var lies = typeof customEvents !== 'undefined' ? customEvents.filter(function (e) {
        return e && (String(e.replacesId || '').indexOf(prefix) === 0 || String(e.id || '').indexOf(prefix) === 0);
    }) : [];
    function actualiser() {
        devoirsApresChangement();
    }
    function supprimer() {
        suppressionAvecAnnulation({
            message: devoirsTr(cle === 'examens' ? 'work.deletedExam' : 'work.deletedAssignment', cle === 'examens' ? 'Examen « {subject} » supprimé · Annuler' : 'Devoir « {subject} » supprimé · Annuler', {subject: objet.matiere}),
            retirer: function () {
                var courant = devoirsLireStore();
                courant[cle] = courant[cle].filter(function (x) { return x.id !== id; });
                devoirsEcrireStore(courant);
                if (lies.length && typeof customEvents !== 'undefined') {
                    customEvents = customEvents.filter(function (e) { return lies.indexOf(e) === -1; });
                    if (typeof v3Save === 'function') v3Save();
                }
            },
            restaurer: function () {
                var courant = devoirsLireStore();
                if (!courant[cle].some(function (x) { return x.id === id; })) {
                    courant[cle].splice(Math.min(index, courant[cle].length), 0, objet);
                    devoirsEcrireStore(courant);
                }
                if (lies.length && typeof customEvents !== 'undefined') {
                    lies.forEach(function (e) { if (!customEvents.some(function (x) { return x.id === e.id; })) customEvents.push(e); });
                    if (typeof v3Save === 'function') v3Save();
                }
            },
            actualiser: actualiser
        });
    }
    if (cle === 'examens') {
        confirmerAction({
            titre: devoirsTr('work.deleteConfirm', 'Supprimer l’examen de {subject} ?', {subject: objet.matiere}),
            detail: devoirsTr('work.deleteDetail', 'Les révisions de {subject} disparaîtront aussi. Tu pourras annuler la suppression pendant 8 secondes.', {subject: objet.matiere}),
            action: devoirsTr('work.deleteExam', 'Supprimer cet examen'), confirmer: supprimer
        });
    } else supprimer();
}

/* La même fenêtre corrige un devoir ou un examen, sans changer son id ni
   perdre son choix de révisions. Pas de confirmation native bloquante. */
function devoirsEditer(genre, id) {
    var cle = genre === 'examens' ? 'examens' : 'devoirs';
    var item = devoirsLireStore()[cle].find(function (x) { return x.id === id; });
    if (!item) return;
    var ancien = document.getElementById('devoirsEditionModal');
    if (ancien) ancien.remove();
    var voile = document.createElement('div');
    voile.id = 'devoirsEditionModal';
    voile.dataset.genre = cle;
    voile.className = 'devoirs-voile';
    voile.innerHTML = '<div class="devoirs-dialogue" role="dialog" aria-modal="true" aria-labelledby="devoirsEditTitre">' +
        '<h3 id="devoirsEditTitre">' + devoirsTrHtml(cle === 'examens' ? 'work.editExam' : 'work.editAssignment', cle === 'examens' ? 'Modifier l’examen' : 'Modifier le devoir') + '</h3>' +
        '<label for="devoirsEditMatiere">' + devoirsTrHtml('work.subject', 'Matière') + '</label><input id="devoirsEditMatiere" maxlength="60" list="devoirsMatiereListe" value="' + devoirsEchap(item.matiere) + '">' +
        '<label for="devoirsEditDate">' + devoirsTrHtml('work.date', 'Date') + '</label><input id="devoirsEditDate" type="date" value="' + devoirsEchap(item.date) + '">' +
        '<div class="devoirs-edit-heures"><div><label for="devoirsEditDebut">' + devoirsTrHtml('work.start', 'Début') + '</label><input id="devoirsEditDebut" type="time" value="' + devoirsEchap(item.debut) + '"></div>' +
        '<div><label for="devoirsEditFin">' + devoirsTrHtml('work.end', 'Fin') + '</label><input id="devoirsEditFin" type="time" value="' + devoirsEchap(item.fin) + '"></div></div>' +
        (cle === 'devoirs' ? '<label for="devoirsEditNombre">' + devoirsTrHtml('work.revisionSessions', 'Séances de révision') + '</label><select id="devoirsEditNombre">' +
            (item.seances == null ? '<option value="" selected>' + devoirsTrHtml('work.notChosen', 'Pas encore choisi') + '</option>' : '') +
            '<option value="auto"' + (item.seances === 'auto' ? ' selected' : '') + '>' + devoirsTrHtml('work.siteChooses', 'Le site propose') + '</option>' +
            Array.from({length: DEVOIRS_MAX_SEANCES + 1}, function (_, n) { return '<option value="' + n + '"' + (String(item.seances) === String(n) ? ' selected' : '') + '>' + (n ? devoirsTrHtml(n > 1 ? 'work.sessionMany' : 'work.sessionOne', n > 1 ? '{count} séances' : '{count} séance', {count: n}) : devoirsTrHtml('work.zeroSessions', '0 — aucune séance')) + '</option>'; }).join('') +
            '</select>' : '') +
        '<p id="devoirsEditErreur" role="alert" aria-live="polite"></p>' +
        '<div class="devoirs-edit-actions"><button type="button" id="devoirsEditAnnuler">' + devoirsTrHtml('work.cancel', 'Annuler') + '</button><button type="button" id="devoirsEditSauver">' + devoirsTrHtml('work.save', 'Enregistrer') + '</button></div></div>';
    document.body.appendChild(voile);
    var retour = document.activeElement;
    function fermer() { voile.remove(); if (retour && typeof retour.focus === 'function') retour.focus(); }
    voile.querySelector('#devoirsEditAnnuler').onclick = fermer;
    voile.querySelector('#devoirsEditSauver').onclick = function () {
        var champs = {
            matiere: voile.querySelector('#devoirsEditMatiere').value,
            date: voile.querySelector('#devoirsEditDate').value,
            debut: voile.querySelector('#devoirsEditDebut').value,
            fin: voile.querySelector('#devoirsEditFin').value
        };
        if (cle === 'devoirs') champs.seances = voile.querySelector('#devoirsEditNombre').value;
        var valide = devoirsValider(champs, cle);
        if (valide.erreur) { voile.querySelector('#devoirsEditErreur').textContent = valide.erreur; return; }
        devoirsProposerConflit(champs, id, function () {
            var erreur = devoirsModifier(cle, id, champs);
            if (erreur) { voile.querySelector('#devoirsEditErreur').textContent = erreur; return; }
            fermer();
        }, function () { voile.querySelector('#devoirsEditDebut').focus(); });
    };
    devoirsModalClavier(voile, fermer);
    voile.querySelector('#devoirsEditMatiere').focus();
}

/* Rend le focus à l'élément qui a ouvert une fenêtre (DE-13). */
function devoirsRendreFocus(el) {
    if (el && typeof el.focus === 'function') { try { el.focus(); } catch (e) {} }
}

function devoirsModalClavier(voile, fermer) {
    voile.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.preventDefault(); fermer(); return; }
        if (e.key !== 'Tab') return;
        var els = [...voile.querySelectorAll('button, input, select')].filter(function (x) { return !x.disabled; });
        if (!els.length) return;
        if (e.shiftKey && document.activeElement === els[0]) { e.preventDefault(); els[els.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === els[els.length - 1]) { e.preventDefault(); els[0].focus(); }
    });
}

/* ── Modifier les séances d'un devoir, à tout moment ───────────────── */
/* Depuis la liste des devoirs : le nombre de séances se change quand
   l'élève veut, et un devoir sans heures se complète ici. */
function devoirsEditerSeances(id) {
    var store = devoirsLireStore();
    var d = (store.devoirs || []).filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    var ancien = document.getElementById('seancesEditModal');
    if (ancien) ancien.remove();
    var retourSeances = document.activeElement;
    var voile = document.createElement('div');
    voile.id = 'seancesEditModal';
    voile.setAttribute('aria-labelledby', 'seancesEditTitre');
    voile.setAttribute('role', 'dialog');
    voile.setAttribute('aria-modal', 'true');
    voile.style.cssText = 'position:fixed;inset:0;background:rgba(17,24,39,0.55);z-index:320;display:flex;align-items:center;justify-content:center;padding:1rem;';
    var boutons = '';
    for (var n = 0; n <= DEVOIRS_MAX_SEANCES; n++) {
        var actif = d.seances != null && d.seances !== 'auto' && Number(d.seances) === n;
        boutons += '<button data-n="' + n + '" style="flex:1;padding:0.8rem 0;border:1.5px solid ' + (actif ? '#059669' : '#e5e7eb') + ';border-radius:0.8rem;background:' + (actif ? '#ecfdf5' : '#f9fafb') + ';color:' + (actif ? '#065f46' : '#374151') + ';font:inherit;font-weight:800;cursor:pointer;font-size:1.05rem;">' + n + '</button>';
    }
    var champsHeures = '';
    if (!d.debut || !d.fin) {
        champsHeures =
            '<div style="display:flex;gap:0.5rem;align-items:center;margin:0 0 0.8rem;">' +
            '<input id="seancesEditDebut" type="time" aria-label="' + devoirsTrHtml('work.startTime', 'Heure de début') + '" value="' + devoirsEchap(d.debut) + '" style="flex:1;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.5rem;font:inherit;font-size:0.85rem;">' +
            '<span style="color:#56665e;">→</span>' +
            '<input id="seancesEditFin" type="time" aria-label="' + devoirsTrHtml('work.endTime', 'Heure de fin') + '" value="' + devoirsEchap(d.fin) + '" style="flex:1;border:1px solid #e5e7eb;border-radius:0.55rem;padding:0.5rem;font:inherit;font-size:0.85rem;">' +
            '</div>';
    }
    var autoActif = d.seances === 'auto';
    /* ce que le site propose aujourd'hui pour ce devoir */
    var nbAuto = typeof devoirsSeancesPrevues === 'function' ? devoirsSeancesPrevues(d) : 0;
    voile.innerHTML =
        '<div style="background:white;border-radius:1.25rem;max-width:28rem;width:100%;padding:1.5rem;box-shadow:0 20px 50px rgba(0,0,0,0.25);text-align:center;">' +
        '<div style="font-size:2.2rem;line-height:1;">📚</div>' +
        '<h3 id="seancesEditTitre" style="margin:0.6rem 0 0.35rem;font-size:1.1rem;font-weight:800;color:#111827;">' + devoirsEchap(d.matiere) + ' — ' + devoirsDateCourte(d.date) + '</h3>' +
        '<p style="margin:0 0 1.1rem;font-size:0.88rem;color:#6b7280;line-height:1.5;">' + devoirsTrHtml('work.editSessionsQuestion', 'Combien de séances de révision avant ce devoir ?') +
        (autoActif ? '<br><span style="color:#b45309;font-weight:700;">' + devoirsTrHtml('work.autoToday', 'Le site en propose {count} aujourd’hui.', {count: nbAuto}) + '</span>' : '') + '</p>' +
        champsHeures +
        '<div style="display:flex;gap:0.5rem;margin-bottom:0.7rem;">' + boutons + '</div>' +
        '<button id="seancesEditAuto" style="width:100%;padding:0.8rem;border:1.5px solid ' + (autoActif ? '#f59e0b' : '#e5e7eb') + ';border-radius:0.8rem;background:' + (autoActif ? '#fffbeb' : '#f9fafb') + ';color:' + (autoActif ? '#92400e' : '#374151') + ';font:inherit;font-weight:800;cursor:pointer;">' + devoirsTrHtml('work.letSiteSuggest', '✨ Laisse le site proposer') + '</button>' +
        '<p id="seancesEditErreur" role="alert" aria-live="polite"></p><div class="devoirs-edit-actions"><button type="button" id="seancesEditAnnuler">' + devoirsTrHtml('work.cancel', 'Annuler') + '</button></div></div>';
    document.body.appendChild(voile);
    function choisir(valeur) {
        var st = devoirsLireStore();
        var zoneDebut = document.getElementById('seancesEditDebut');
        var zoneFin = document.getElementById('seancesEditFin');
        var nd = zoneDebut ? zoneDebut.value : '';
        var nf = zoneFin ? zoneFin.value : '';
        if (nd || nf) {
            var verif = devoirsValider({matiere: d.matiere, date: d.date, debut: nd, fin: nf}, 'devoirs');
            var erreur = verif.erreur || (devoirsEstPasse(d.date, nf) ? devoirsTr('work.pastError', "Ce créneau est déjà passé : il n'entre pas dans le planning.") : '');
            if (erreur) { voile.querySelector('#seancesEditErreur').textContent = erreur; return; }
        }
        st.devoirs.forEach(function (x) {
            if (x.id !== d.id) return;
            x.seances = valeur === 'auto' ? 'auto' : Math.round(Number(valeur));
            if (nd && nf && devoirsH2M(nf) > devoirsH2M(nd) && !devoirsEstPasse(x.date, nf)) {
                x.debut = nd;
                x.fin = nf;
            }
        });
        devoirsEcrireStore(st);
        voile.remove();
        if (typeof generatePlanning === 'function') { try { generatePlanning(); } catch (e) {} }
        devoirsRendre();
        if (valeur === 'auto') devoirsAnnoncerAuto([d.id]);
    }
    voile.querySelectorAll('[data-n]').forEach(function (b) {
        b.onclick = function () { choisir(Number(b.getAttribute('data-n'))); };
    });
    voile.querySelector('#seancesEditAuto').onclick = function () { choisir('auto'); };
    function annulerEditionSeances() { voile.remove(); devoirsRendreFocus(retourSeances); }
    voile.querySelector('#seancesEditAnnuler').onclick = annulerEditionSeances;
    devoirsModalClavier(voile, annulerEditionSeances);
    voile.querySelector('[data-n]').focus();
}

function devoirsDateCourte(cle) {
    try {
        var d = new Date(cle + 'T12:00:00');
        var jours = window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
        return jours[d.getDay()] + ' ' + d.getDate() + '/' + ('0' + (d.getMonth() + 1)).slice(-2);
    } catch (e) { return cle; }
}

function devoirsDelai(date) {
    var n = new Date(), cible = new Date(date + 'T12:00:00');
    var jours = Math.round((new Date(cible.getFullYear(), cible.getMonth(), cible.getDate()) -
        new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
    return jours === 0 ? devoirsTr('work.today', 'Aujourd’hui') : jours > 0 ? devoirsTr('work.inDays', 'J−{count}', {count: jours}) : devoirsTr('work.daysAgo', 'Il y a {count} j', {count: -jours});
}

function devoirsRendre() {
    var store = devoirsLireStore();
    var bacReglage = document.getElementById('devoirsBacReglage');
    if (bacReglage) {
        bacReglage.hidden = typeof ibYear === 'undefined' || ibYear !== 'DP2';
        var bacEtat = document.getElementById('devoirsBacEtat');
        if (bacEtat) bacEtat.textContent = store.bac === true ? devoirsTr('work.yes', 'Oui') : store.bac === false ? devoirsTr('work.no', 'Non') : devoirsTr('work.notAnswered', 'Pas encore répondu');
    }
    var listeM = document.getElementById('devoirsMatiereListe');
    if (listeM) {
        /* la saisie ne propose que les matières de l'élève (toutes
           seulement s'il n'a pas encore de profil) */
        var matieresProposees = devoirsMatieresEleve();
        if (!matieresProposees.length) matieresProposees = devoirsMatieresConnues();
        if (!devoirsFaitBac()) matieresProposees = matieresProposees.filter(function(m) { return devoirsNormaliser(m) !== 'bac national'; });
        listeM.innerHTML = matieresProposees.map(function (m) {
            return '<option value="' + devoirsEchap(m) + '"></option>';
        }).join('');
    }
    ['devoirs', 'examens'].forEach(function (genre) {
        var zone = document.getElementById(genre === 'devoirs' ? 'devoirsListe' : 'examensListe');
        if (!zone) return;
        var liste = store[genre].slice().sort(function (a, b) { return String(a.date) < String(b.date) ? -1 : 1; });
        var filtre = (document.getElementById(genre + 'Filtre') || {}).value || 'tous';
        var recherche = devoirsNormaliser((document.getElementById(genre + 'Recherche') || {}).value || '');
        liste = liste.filter(function (x) { return !recherche || devoirsNormaliser(x.matiere).indexOf(recherche) !== -1; });
        var aVenir = liste.filter(function (x) { return !devoirsEstPasse(x.date, x.fin); });
        var passes = liste.filter(function (x) { return devoirsEstPasse(x.date, x.fin); });
        function rendreLignes(lignes) {
            return lignes.map(function (x) {
                var horaire = (x.debut && x.fin) ? devoirsDateCourte(x.date) + ' · ' + devoirsEchap(x.debut) + ' → ' + devoirsEchap(x.fin) : devoirsDateCourte(x.date);
                /* le nombre de séances que le devoir porte : le chiffre
                   choisi, ou celui que le site programme selon l'urgence */
                var nbSeances = typeof devoirsSeancesPrevues === 'function'
                    ? devoirsSeancesPrevues(x)
                    : (Number(x.seances) >= 1 ? Math.round(Number(x.seances)) : 0);
                var autoSeances = x.seances === 'auto';
                /* « pas encore choisi », « zéro » et un nombre se distinguent (DE-11) */
                var ligneSeances = (genre === 'devoirs')
                    ? (x.seances == null ? '<p style="margin:0;font-size:0.72rem;color:#92400e;">' + devoirsTrHtml('work.selectSessions', 'Séances à choisir') + '</p>'
                        : (x.seances === 0 ? '<p style="margin:0;font-size:0.72rem;color:#6b7280;">' + devoirsTrHtml('work.noRevision', 'Sans révisions') + '</p>'
                        : '<p style="margin:0;font-size:0.72rem;color:' + (autoSeances ? '#b45309' : '#047857') + ';">' + devoirsTrHtml(nbSeances > 1 ? 'work.sessionsMany' : 'work.sessionsOne', nbSeances > 1 ? '{count} séances de révision' : '{count} séance de révision', {count: nbSeances}) + (autoSeances ? devoirsTrHtml(nbSeances > 1 ? 'work.chosenMany' : 'work.chosenOne', nbSeances > 1 ? ' · choisies par le site' : ' · choisie par le site') : '') + '</p>'))
                    : '';
                var boutonSeances = genre === 'devoirs'
                    ? '<button type="button" onclick="devoirsEditerSeances(\'' + x.id + '\')" title="' + devoirsTrHtml('work.revisionSessions', 'Séances de révision') + (autoSeances ? devoirsTrHtml('work.bySite', ' (par le site)') : '') + '" style="border:none;background:none;cursor:pointer;font-size:0.8rem;font-weight:800;color:' + (autoSeances ? '#b45309' : (nbSeances ? '#059669' : '#9ca3af')) + ';white-space:nowrap;">' + (autoSeances ? (nbSeances ? '✨ ' + nbSeances : '✨') : (nbSeances ? '📚 ' + nbSeances : '📚 +')) + '</button>'
                    : '';
                return '<div style="display:flex;align-items:center;gap:0.6rem;background:#f9fafb;border:1.5px solid #e5e7eb;border-radius:0.8rem;padding:0.55rem 0.75rem;">' +
                    '<span style="font-size:1.1rem;">' + (genre === 'devoirs' ? '📝' : '🎓') + '</span>' +
                    '<div style="flex:1;min-width:0;"><p style="margin:0;font-weight:700;color:#111827;font-size:0.88rem;">' + devoirsEchap(x.matiere) + '</p>' +
                    '<p style="margin:0;font-size:0.75rem;color:#6b7280;">' + horaire +
                    (!x.debut ? devoirsTrHtml('work.timePending', ' · heure à confirmer') : '') + ' · ' + devoirsDelai(x.date) + '</p>' + ligneSeances + '</div>' +
                    '<button type="button" onclick="devoirsEditer(\'' + genre + '\',\'' + x.id + '\')" aria-label="' + devoirsTrHtml(genre === 'examens' ? 'work.editExamFor' : 'work.editAssignmentFor', genre === 'examens' ? 'Modifier l’examen de {subject}' : 'Modifier le devoir de {subject}', {subject: x.matiere}) + '" title="' + devoirsTrHtml('work.edit', 'Modifier') + '" style="border:none;background:none;cursor:pointer;font-size:0.95rem;">✏️</button>' +
                    boutonSeances +
                    '<button type="button" onclick="devoirsSupprimer(\'' + genre + '\',\'' + x.id + '\')" aria-label="' + devoirsTrHtml(genre === 'examens' ? 'work.deleteExamFor' : 'work.deleteAssignmentFor', genre === 'examens' ? 'Supprimer l’examen de {subject}' : 'Supprimer le devoir de {subject}', {subject: x.matiere}) + '" style="border:none;background:none;color:#dc2626;cursor:pointer;font-size:0.95rem;">🗑️</button></div>';
            }).join('');
        }
        zone.innerHTML = (filtre === 'passes' ? '' : '<h3 class="devoirs-groupe">' + devoirsTrHtml('work.upcoming', 'À venir') + ' (' + aVenir.length + ')</h3>' +
            (aVenir.length ? rendreLignes(aVenir) : '<p>' + devoirsTrHtml('work.noUpcoming', 'Aucun créneau à venir.') + '</p>')) +
            (filtre === 'avenir' || !passes.length ? '' : '<details class="devoirs-passes"' + (filtre === 'passes' ? ' open' : '') + '><summary>' + devoirsTrHtml('work.past', 'Passés') + ' (' + passes.length + ')</summary>' + rendreLignes(passes) + '</details>');
        if (!zone.innerHTML) zone.innerHTML = '<p>' + devoirsTrHtml('work.noSlots', 'Aucun créneau trouvé.') + '</p>';
    });

}

function devoirsRendreSiVisible() {
    var panel = document.getElementById('panelDevoirs');
    if (panel && panel.classList.contains('active')) devoirsRendre();
}

function devoirsBasculerOnglet(genre) {
    devoirsOngletActif = genre;
    ['devoirs', 'examens'].forEach(function (g) {
        var zone = document.getElementById('onglet-' + g);
        if (zone) zone.style.display = g === genre ? 'block' : 'none';
        var bouton = document.getElementById('ongletBtn-' + g);
        if (bouton) {
            bouton.setAttribute('aria-selected', g === genre ? 'true' : 'false');
            bouton.style.background = g === genre ? 'linear-gradient(135deg,#059669,#10b981)' : '#f3f4f6';
            bouton.style.color = g === genre ? 'white' : '#374151';
        }
    });
    devoirsDire('devoirsOcrStatut', '', false);
    devoirsDire('exaOcrStatut', '', false);
}

function initDevoirs() {
    devoirsRendre();
    devoirsBasculerOnglet(devoirsOngletActif);
}

// Refresh saved lists only; open dialogues and OCR corrections keep their drafts.
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('studyplan:langue', function () {
    var modal = document.getElementById('devoirsEditionModal');
    if (modal) {
        var exam = modal.dataset.genre === 'examens';
        var textes = [
            ['#devoirsEditTitre', exam ? 'work.editExam' : 'work.editAssignment', exam ? 'Modifier l’examen' : 'Modifier le devoir'],
            ['label[for="devoirsEditMatiere"]', 'work.subject', 'Matière'],
            ['label[for="devoirsEditDate"]', 'work.date', 'Date'],
            ['label[for="devoirsEditDebut"]', 'work.start', 'Début'],
            ['label[for="devoirsEditFin"]', 'work.end', 'Fin'],
            ['label[for="devoirsEditNombre"]', 'work.revisionSessions', 'Séances de révision'],
            ['#devoirsEditAnnuler', 'work.cancel', 'Annuler'], ['#devoirsEditSauver', 'work.save', 'Enregistrer']
        ];
        textes.forEach(function (t) { var el = modal.querySelector(t[0]); if (el) el.textContent = devoirsTr(t[1], t[2]); });
        modal.querySelectorAll('#devoirsEditNombre option').forEach(function (option) {
            var n = Number(option.value);
            option.textContent = option.value === '' ? devoirsTr('work.notChosen', 'Pas encore choisi') : option.value === 'auto' ? devoirsTr('work.siteChooses', 'Le site propose') : n === 0 ? devoirsTr('work.zeroSessions', '0 — aucune séance') : devoirsTr(n > 1 ? 'work.sessionMany' : 'work.sessionOne', n > 1 ? '{count} séances' : '{count} séance', {count:n});
        });
    }
    var panel = document.getElementById('panelDevoirs');
    if (!panel || !panel.classList.contains('active')) return;
    var actif = document.activeElement;
    var liste = actif && actif.closest && actif.closest('#devoirsListe, #examensListe');
    if (!liste) devoirsRendre();
});
