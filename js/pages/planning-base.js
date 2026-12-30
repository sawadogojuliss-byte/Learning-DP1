/* ============================================================
   PAGE Planning — base
   Création du planning, navigation des jours, ajout d'événements. Surchargé par planning-moteur.js et planning-interface.js.
   Vue : pages/planning.html
   ============================================================ */

var COURS_DEBUT = 7 * 60 + 50;
var COURS_FIN_MATIN = 12 * 60 + 30;
var COURS_DEBUT_APRES = 13 * 60 + 30;
var COURS_FIN = 16 * 60 + 25;

function coursTexte(mins) {
    var total = ((Number(mins) % 1440) + 1440) % 1440;
    var h = Math.floor(total / 60);
    var m = total % 60;
    return h + 'h' + (m < 10 ? '0' : '') + m;
}

function coursHorloge(mins) {
    var total = ((Number(mins) % 1440) + 1440) % 1440;
    var h = Math.floor(total / 60);
    var m = total % 60;
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

function generatePlanning() {
    if (typeof planningDepuisProgression === 'function') {
        try { planningDepuisProgression(); } catch (e) {}
    }
    const screen = document.getElementById('screenTimeModal');
    const holidays = document.getElementById('holidaysModal');
    const libre = document.getElementById('freeTimeModal');
    if (screen) screen.classList.remove('active');
    if (holidays) holidays.classList.remove('active');
    if (libre) libre.classList.remove('active');
    document.getElementById('planningModal').classList.add('active');
    initPlanning();
}

// Page 8: Planning Principal
let selectedDay = 0;
/* La navigation reste locale à la page Planning : Séance et Pomodoro
   utilisent toujours aujourd'hui et jamais la semaine consultée. */
let planningDecalageSemaine = 0;
let customEvents = [];
let showAddModal = false;
let showEditModal = false;
let editingEvent = null;

function planningTr(key, fallback, values) {
    return window.StudyplanI18n ? window.StudyplanI18n.t(key, values) : fallback.replace(/\{(\w+)\}/g, function (_, k) { return values && values[k] != null ? String(values[k]) : _; });
}
function planningTexte(fr, en) { return typeof window !== 'undefined' && window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? en : fr; }

// Translate generated labels for display only; titles remain stable for scheduling and saving.
function planningTitreAffiche(ev) {
    var titre = String(ev && ev.title || '');
    if (!ev || planningTexte('fr', 'en') !== 'en') return titre;
    var id = String(ev.id || '');
    var fixes = { wakeup:['Réveil','Wake up'], sleep:['Coucher','Bedtime'], breakfast:['Petit-déjeuner','Breakfast'], lunch:['Déjeuner','Lunch'], dinner:['Dîner','Dinner'], prep:['Préparation','Getting ready'], prepSoir:['Préparation du soir','Evening routine'], commute1:['Trajet école','Travel to school'], commute2:['Trajet maison','Travel home'], school1:['Cours','Classes'], school2:['Cours','Classes'], phone:['Téléphone','Phone time'], freetime:['Temps libre','Free time'] };
    if (fixes[id] && fixes[id][0] === titre) return fixes[id][1];
    if (/^(devoir-|exam-|devrev-)/.test(id) && ev.devoirsBloc) {
        var ep = titre.match(/^(Devoir|Examen|Révision|Exercices) · (.*)$/);
        if (ep) return ({'Devoir':'Assignment', 'Examen':'Exam', 'Révision':'Study', 'Exercices':'Exercises'})[ep[1]] + ' · ' + ep[2];
    }
    if (ev.source === 'custom') {
        // Only labels marked at creation are generated; custom titles remain untouched.
        if (ev.studySubject && (ev.studyKind === 'revision' || ev.studyKind === 'exercises')) {
            var attendu = (ev.studyKind === 'revision' ? 'Révision ' : 'Exercices ') + ev.studySubject;
            if (titre === attendu) return (ev.studyKind === 'revision' ? 'Study ' : 'Exercises ') +
                (typeof subjectDisplayName === 'function' ? subjectDisplayName(ev.studySubject) : ev.studySubject);
        }
        return titre;
    }
    if (/^libre-autre-/.test(id) && titre === 'Temps libre') return 'Free time';
    if (/^revgap-/.test(id) && titre === 'Révisions') return 'Study';
    var prefixe = titre.match(/^(Révisions?|Exercices|Évaluation interne)( · | )(.+)$/);
    var auto = /^(study|exercises|revgap-|rev-autre-|emploi-rev-|emploi-exo-|ia-page-|ia-)/.test(id);
    if (prefixe && auto) {
        var nom = typeof subjectDisplayName === 'function' ? subjectDisplayName(prefixe[3]) : prefixe[3];
        return (prefixe[1].indexOf('Révision') === 0 ? 'Study' : prefixe[1] === 'Exercices' ? 'Exercises' : 'Internal assessment') + prefixe[2] + nom;
    }
    if (/^(memoir|emploi-memoir)/.test(id) && titre === 'Mémoire') return 'Extended essay';
    if (/^(ia|emploi-ia)/.test(id) && titre === 'Évaluation interne') return 'Internal assessment';
    if (/^emploi-rev-/.test(id) && titre === 'Révisions') return 'Study';
    return titre;
}
function planningSousTitreAffiche(ev) {
    var texte = String(ev && ev.subtitle || '');
    if (planningTexte('fr', 'en') !== 'en') return texte;
    if (ev && ev.devoirsBloc && /^(devoir-|exam-|devrev-)/.test(String(ev.id || ''))) {
        var jours = {'dim.':'Sun','lun.':'Mon','mar.':'Tue','mer.':'Wed','jeu.':'Thu','ven.':'Fri','sam.':'Sat'};
        return texte.replace(/^Composition$/, 'Assignment').replace(/^Épreuve$/, 'Exam').replace(/^Heure à confirmer$/, 'Time to be confirmed')
            .replace(/^Devoir le /, 'Assignment on ').replace(/^Épreuve le /, 'Exam on ')
            .replace(/\b(dim|lun|mar|mer|jeu|ven|sam)\./, function (m) { return jours[m] || m; })
            .replace(/ à /g, ' at ').replace(/aujourd'hui/g, 'today').replace(/demain/g, 'tomorrow')
            .replace(/c'est maintenant/g, 'now').replace(/dans (\d+) j/g, function (_, n) { return 'in ' + n + (n === '1' ? ' day' : ' days'); })
            .replace(/ · séance /g, ' · session ');
    }
    var fixes = { 'Activité':'Activity', 'Cours et exercices':'Classes and exercises', 'Avant le prochain cours':'Before the next class', 'Avancer pendant le creux':'Make progress during the free period' };
    if (Object.prototype.hasOwnProperty.call(fixes, texte)) return fixes[texte];
    return texte.replace(/^(\d+ min) · départ /, '$1 · departure ');
}
function planningLocale() { return window.StudyplanI18n && window.StudyplanI18n.langue() === 'en' ? 'en-GB' : 'fr-FR'; }

function getGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return planningTr('planning.morning', 'Bonjour');
    if (hour < 18) return planningTr('planning.afternoon', 'Bon après-midi');
    return planningTr('planning.evening', 'Bonsoir');
}

function cleJourLocal(date) {
    var d = date || new Date();
    return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
}

function indexJourCourant(date) {
    var jour = (date || new Date()).getDay();
    return jour === 0 ? 6 : jour - 1;
}

function getWeekDates(aujourd, decalageSemaine) {
    const today = aujourd || new Date();
    const lundi = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    lundi.setDate(lundi.getDate() - indexJourCourant(today) + 7 * (Number(decalageSemaine) || 0));
    return Array.from({ length: 7 }, function (_, i) {
        /* Constructeur calendrier : conserve le bon jour autour des
           changements de mois, d'année et d'heure d'été. */
        const date = new Date(lundi.getFullYear(), lundi.getMonth(), lundi.getDate() + i);
        return {
            date: date,
            dayName: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'][i],
            dayNumber: date.getDate(),
            isToday: date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate()
        };
    });
}

function planningDateSelectionnee(day) {
    return getWeekDates(new Date(), planningDecalageSemaine)[day == null ? selectedDay : day].date;
}

function planningCleDate(date) {
    return date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2);
}

/* Une modification future appartient à cette date, pas au modèle du mardi
   ou du mercredi. Aujourd'hui conserve le comportement hebdomadaire. */
function planningDateEdition(day) {
    var date = planningDateSelectionnee(day);
    var aujourdhui = new Date();
    var minuit = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate());
    var cle = planningCleDate(date);
    // Un jour préparé à l'avance garde sa portée datée lorsqu'il arrive.
    // Sans exception enregistrée, les usages hebdomadaires existants restent.
    var dejaDate = typeof customEvents !== 'undefined' && customEvents.some(function (e) {
        return e && e.day === (day == null ? selectedDay : day) && e.date === cle;
    });
    return date > minuit || dejaDate ? cle : '';
}

function planningJourModifiable(day) {
    if (planningDecalageSemaine === 0) return true;
    var date = planningDateSelectionnee(day);
    var maintenant = new Date();
    var minuit = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
    return date > minuit;
}

function planningChangerSemaine(pas) {
    var suivant = Math.max(-52, Math.min(52, planningDecalageSemaine + Number(pas || 0)));
    if (suivant === planningDecalageSemaine) return;
    planningDecalageSemaine = suivant;
    /* Même jour de semaine lors du passage ; Aujourd'hui revient au
       jour réel. Aucun enregistrement ni modification du profil. */
    renderPlanning();
}

// ═══════════════════════════════════════════════════════════════════════
// HISTORIQUE DE CONCENTRATION — Semaines précédentes
// Calcule et stocke un score de concentration (0-100) pour chaque semaine
// affiché dans le planning, afin de pouvoir les consulter en arrière-plan.
// ═══════════════════════════════════════════════════════════════════════

var historiqueConcentration = {};
try {
    var hc = localStorage.getItem('studyPlanIB_historiqueConcentration');
    if (hc) historiqueConcentration = JSON.parse(hc);
} catch (e) { historiqueConcentration = {}; }

/* Retourne une clé unique ISO (ex: "2026-W46") pour la semaine décalée. */
function getCleSemaineIso(decalage) {
    const dates = getWeekDates(new Date(), decalage);
    const lundi = dates[0].date;
    const jeudi = new Date(lundi.getTime());
    jeudi.setDate(jeudi.getDate() + 3); // jeudi de la semaine ISO
    const annee = jeudi.getFullYear();
    const unJeudi = new Date(annee, 0, 4);
    const decalageJours = Math.round((jeudi - unJeudi) / 86400000);
    const semaine = 1 + Math.floor(decalageJours / 7);
    return annee + '-W' + String(semaine).padStart(2, '0');
}

/* Calcule le score de concentration (0-100) d'une semaine donnée.
   Compte les minutes de type study/exercices (custom + générés). */
function calculerScoreConcentration(decalage) {
    const dates = getWeekDates(new Date(), decalage);
    let totalMinutes = 0;
    for (let i = 0; i < 7; i++) {
        const cleDate = planningCleDate(dates[i].date);
        // Événements personnalisés enregistrés
        const eventsDuJour = (customEvents || []).filter(e =>
            e && e.day === i &&
            (e.type === 'study' || e.type === 'exercices' || e.type === 'revision') &&
            (!e.date || e.date === cleDate)
        );
        eventsDuJour.forEach(e => {
            totalMinutes += Math.max(0, timeToMinutes(e.endTime) - timeToMinutes(e.startTime));
        });
        // Événements générés automatiquement (révisions quotidiennes)
        try {
            const generates = generateDayEvents(i);
            generates.forEach(ev => {
                if (ev && (ev.type === 'study' || ev.type === 'exercices')) {
                    totalMinutes += Math.max(0, timeToMinutes(ev.endTime) - timeToMinutes(ev.startTime));
                }
            });
        } catch (e) {}
    }
    // 10 h de révision dans la semaine = score 100
    const heures = totalMinutes / 60;
    return Math.min(100, Math.round(heures * 10));
}

/* Sauvegarde le score d'une semaine dans localStorage. */
function sauvegarderScoreConcentration(decalage, score) {
    const cle = getCleSemaineIso(decalage);
    historiqueConcentration[cle] = score;
    try { localStorage.setItem('studyPlanIB_historiqueConcentration', JSON.stringify(historiqueConcentration)); } catch (e) {}
}

/* Retourne le score stocké pour une semaine, ou null. */
function getScoreConcentration(decalage) {
    const cle = getCleSemaineIso(decalage);
    return historiqueConcentration[cle] !== undefined ? historiqueConcentration[cle] : null;
}

/* Calcule et stocke les scores pour la semaine en cours et les 8 semaines précédentes. */
function rafraichirHistoriqueConcentration() {
    for (let d = 0; d >= -8; d--) {
        const score = calculerScoreConcentration(d);
        sauvegarderScoreConcentration(d, score);
    }
}

function planningRevenirAujourdhui() {
    planningDecalageSemaine = 0;
    selectedDay = indexJourCourant();
    window.__jourCourantPose = true;
    window.__jourCourantCle = cleJourLocal();
    renderPlanning();
}

function poserJourCourant() {
    var cle = cleJourLocal();
    if (window.__jourCourantPose && window.__jourCourantCle === cle) return;
    window.__jourCourantPose = true;
    window.__jourCourantCle = cle;
    if (planningDecalageSemaine === 0) selectedDay = indexJourCourant();
}

function suivreSemaineCalendrier() {
    var cle = cleJourLocal();
    if (!window.__jourCourantCle || window.__jourCourantCle === cle) return;
    window.__jourCourantPose = false;
    if (typeof renderPlanning !== 'function' || !document.getElementById('dayNavigation')) return;
    try { renderPlanning(); } catch (e) {}
}

if (!window.__suiviSemaine) {
    window.__suiviSemaine = true;
    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) suivreSemaineCalendrier();
    });
    window.addEventListener('focus', suivreSemaineCalendrier);
}

function addMinutes(time, mins) {
    const [h, m] = time.split(':').map(Number);
    const totalMins = h * 60 + m + mins;
    const newH = Math.floor(totalMins / 60) % 24;
    const newM = totalMins % 60;
    return newH.toString().padStart(2, '0') + ':' + newM.toString().padStart(2, '0');
}

// ── MOTEUR DE PLANIFICATION INTELLIGENT ─────────────────────
// Chaque activité commence exactement à la fin de la précédente.
// Après modification d'un créneau, toutes les suivantes se décalent automatiquement.

function cascadeEvents(events) {
    // Re-chain all editable events that are not fixed (school, sleep, wakeup)
    const FIXED_IDS = ['school1','school2','eco','sleep','wakeup'];
    const fixed = events.filter(e => FIXED_IDS.includes(e.id));
    const chainable = events.filter(e => !FIXED_IDS.includes(e.id));

    // Sort chainable by their current startTime
    chainable.sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

    // Re-chain: each starts exactly when the previous ends
    for (let i = 1; i < chainable.length; i++) {
        const prev = chainable[i - 1];
        const dur = timeToMinutes(chainable[i].endTime) - timeToMinutes(chainable[i].startTime);
        chainable[i].startTime = prev.endTime;
        chainable[i].endTime = addMinutes(prev.endTime, Math.max(dur, 1));
    }

    // Merge back and sort all
    const all = [...fixed, ...chainable].sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
    return all;
}

function getStudyColor(grade) {
    if (grade <= 2) return 'critical';
    if (grade <= 4) return 'warning';
    return 'study';
}

/* Les trois repas gardent toujours la même image, même dans un emploi déjà
   enregistré : le croissant pour le petit-déjeuner, l'assiette avec couteau et
   fourchette pour le déjeuner et pour le dîner. */
var V3_ICONES_REPAS = { breakfast: '🥐', lunch: '🍽️', dinner: '🍽️' };

function v3IconesRepas(jour) {
    if (!Array.isArray(jour)) return jour;
    jour.forEach(function (ev) {
        if (!ev || !V3_ICONES_REPAS[ev.id]) return;
        if (ev.type && ev.type !== 'meal') return;
        ev.icon = V3_ICONES_REPAS[ev.id];
    });
    return jour;
}

function generateDayEvents(dayIndex) {
    const isWeekend = dayIndex >= 5;
    const isSaturday = dayIndex === 5;
    const isSunday = dayIndex === 6;
    const wakeupTime = isWeekend ? (isSaturday ? saturdayWakeup : sundayWakeup) : weekdayWakeup;
    const bedtime = (typeof bedtimeForDay === 'function') ? bedtimeForDay(dayIndex) : calculateBedtime(wakeupTime);

    const events = [];
    let cursor = wakeupTime; // pointer that advances with each event

    // Load saved events
    const savedEvents = localStorage.getItem('studyPlanIB_customEvents_juliss');
    if (savedEvents && customEvents.length === 0) {
        try { customEvents = JSON.parse(savedEvents); } catch(e) {}
    }

    // Helper: chain an event starting exactly at cursor
    function chain(id, title, subtitle, duration, type, icon, editable) {
        const startTime = cursor;
        const endTime = addMinutes(startTime, duration);
        events.push({ id, title, subtitle, startTime, endTime, type, icon, editable });
        cursor = endTime;
        return endTime;
    }

    // Helper: insert a fixed-time event (school, etc.) and reset cursor
    function fixed(id, title, subtitle, start, end, type, icon) {
        events.push({ id, title, subtitle, startTime: start, endTime: end, type, icon, editable: false });
        cursor = end; // cursor advances to end of fixed block
    }

    // Subjects sorted weakest → strongest
    const allSubj = [...subjects, ...optionalSubjects];

    // Check if a custom override exists for an event id on this day
    function getCustomOverride(id) {
        return customEvents.find(e => e.replacesId === id && e.day === dayIndex);
    }
    function getDuration(id, defaultDur) {
        const ov = getCustomOverride(id);
        if (ov) return timeToMinutes(ov.endTime) - timeToMinutes(ov.startTime);
        return defaultDur;
    }

    // ── RÉVEIL (toujours premier, non chainé) ──
    events.push({ id: 'wakeup', title: 'Réveil', subtitle: '', startTime: wakeupTime, endTime: addMinutes(wakeupTime, 10), type: 'wakeup', icon: '🌅', editable: false });
    cursor = addMinutes(wakeupTime, 10);

    // ── PETIT-DÉJEUNER ──
    chain('breakfast', 'Petit-déjeuner', '', getDuration('breakfast', 30), 'meal', '🥐', true);

    if (isSunday) {
        chain('prep', 'Préparation', '', getDuration('prep', 30), 'prep', '🚿', true);
        const s1 = allSubj[0];
        if (s1) chain('study1', 'Révisions ' + s1.name, s1.level + ' · ' + s1.grade + '/7', getDuration('study1', s1.level === 'HL' ? 90 : 60), getStudyColor(s1.grade), s1.icon, true);
        chain('lunch', 'Déjeuner', '', getDuration('lunch', 60), 'meal', '🍽️', true);
        const s2 = allSubj[1];
        if (s2) chain('study2', 'Révisions ' + s2.name, s2.level + ' · ' + s2.grade + '/7', getDuration('study2', s2.level === 'HL' ? 90 : 60), getStudyColor(s2.grade), s2.icon, true);
        // Free time until 19:00
        const freeMins = Math.max(0, 19 * 60 - timeToMinutes(cursor));
        if (freeMins > 0) chain('freetime', 'Temps libre', '', freeMins, 'free', '🎮', true);
        chain('dinner', 'Dîner', '', getDuration('dinner', 45), 'meal', '🍽️', true);
        const phoneTime = phoneDays.includes(dayIndex) ? (samePhoneDuration ? phoneDuration : phoneDayDurations[dayIndex] || 60) : 0;
        if (phoneTime > 0) chain('phone', 'Téléphone', formatDuration(phoneTime), phoneTime, 'phone', '📱', true);

    } else if (isSaturday) {
        chain('prep', 'Préparation', '', getDuration('prep', 30), 'prep', '🚿', true);
        const s1 = allSubj[0];
        if (s1) chain('study1', 'Révisions ' + s1.name, s1.level + ' · ' + s1.grade + '/7', getDuration('study1', s1.level === 'HL' ? 90 : 60), getStudyColor(s1.grade), s1.icon, true);
        chain('lunch', 'Déjeuner', '', getDuration('lunch', 60), 'meal', '🍽️', true);
        const s2 = allSubj[1];
        if (s2) chain('study2', 'Révisions ' + s2.name, s2.level + ' · ' + s2.grade + '/7', getDuration('study2', s2.level === 'HL' ? 90 : 60), getStudyColor(s2.grade), s2.icon, true);
        const freeMins = Math.max(0, 19 * 60 - timeToMinutes(cursor));
        if (freeMins > 0) chain('freetime', 'Temps libre', '', freeMins, 'free', '🎮', true);
        chain('dinner', 'Dîner', '', getDuration('dinner', 45), 'meal', '🍽️', true);
        const phoneTime = phoneDays.includes(dayIndex) ? (samePhoneDuration ? phoneDuration : phoneDayDurations[dayIndex] || 60) : 0;
        if (phoneTime > 0) chain('phone', 'Téléphone', formatDuration(phoneTime), phoneTime, 'phone', '📱', true);

    } else {
        // ── SEMAINE Lun-Ven ──
        const trajetMoto = typeof transportMode !== 'undefined' && transportMode === 'moto';
        const commuteToSchool = Math.max(5, Number(trajetMoto ? motoToSchool : carToSchool) || (trajetMoto ? 25 : 30));
        const commuteFromSchool = Math.max(5, Number(trajetMoto ? motoFromSchool : carFromSchool) || (trajetMoto ? 25 : 40));
        chain('prep', 'Préparation', '', getDuration('prep', 30), 'prep', '🚿', true);
        chain('commute1', 'Trajet école', commuteToSchool + ' min', getDuration('commute1', commuteToSchool), 'transport', '🚗', true);
        // Cours fixes
        fixed('school1', 'Cours', coursTexte(COURS_DEBUT) + ' → ' + coursTexte(COURS_FIN_MATIN), coursHorloge(COURS_DEBUT), coursHorloge(COURS_FIN_MATIN), 'school', '🏫');
        fixed('lunch', 'Déjeuner', '', '12:30', '13:30', 'meal', '🍽️');
        fixed('school2', 'Cours', '13h30 → ' + coursTexte(COURS_FIN), '13:30', coursHorloge(COURS_FIN), 'school', '🏫');
        // Retour maison (chaîné depuis la fin des cours)
        chain('commute2', 'Trajet maison', commuteFromSchool + ' min', getDuration('commute2', commuteFromSchool), 'transport', '🚗', true);
        // Révision principale (matière la + faible, tourne chaque jour)
        const mainSubj = allSubj[dayIndex % allSubj.length];
        if (mainSubj) chain('study1', 'Révisions ' + mainSubj.name, mainSubj.level + ' · ' + mainSubj.grade + '/7', getDuration('study1', mainSubj.level === 'HL' ? 90 : 60), getStudyColor(mainSubj.grade), mainSubj.icon, true);
        // Session science si principale n'est pas une science
        const sciNames = ['Mathématiques', 'Physique', 'Chimie', 'Biologie'];
        const sciSubj = allSubj.filter(s => sciNames.some(n => s.name.includes(n)));
        const mainIsSci = mainSubj && sciNames.some(n => mainSubj.name.includes(n));
        if (sciSubj.length > 0 && !mainIsSci) {
            const exSubj = sciSubj[dayIndex % sciSubj.length];
            chain('exercises', 'Exercices ' + exSubj.name, exSubj.level + ' · ' + exSubj.grade + '/7', getDuration('exercises', exSubj.level === 'HL' ? 45 : 30), getStudyColor(exSubj.grade), '✏️', true);
        }
        chain('dinner', 'Dîner', '', getDuration('dinner', 45), 'meal', '🍽️', true);
        const phoneTime = phoneDays.includes(dayIndex) ? (samePhoneDuration ? phoneDuration : phoneDayDurations[dayIndex] || 60) : 0;
        if (phoneTime > 0) chain('phone', 'Téléphone', formatDuration(phoneTime), Math.min(phoneTime, 60), 'phone', '📱', true);
    }

    // ── ACTIVITÉS EXTRASCOLAIRES (insérées à leur heure configurée) ──
    selectedActivities.forEach(activity => {
        if (activity.days.includes(dayIndex)) {
            const startTime = activity.sameTime ? activity.startTime : (activity.dayTimes[dayIndex] ? activity.dayTimes[dayIndex].start : '17:00');
            const endTime = activity.sameTime ? activity.endTime : (activity.dayTimes[dayIndex] ? activity.dayTimes[dayIndex].end : '19:00');
            events.push({ id: 'activity-' + activity.name, title: activity.name, subtitle: 'Activité', startTime, endTime, type: 'activity', icon: activity.icon, editable: true });
        }
    });

    // ── ÉVÉNEMENTS PERSONNALISÉS (custom events sans replacesId) ──
    customEvents.filter(e => e.day === dayIndex && !e.replacesId).forEach(event => {
        events.push({ id: event.id, title: event.title, subtitle: '', startTime: event.startTime, endTime: event.endTime, type: event.type, icon: event.icon || '📌', editable: true });
    });

    // ── COUCHER (toujours dernier) ──
    events.push({ id: 'sleep', title: 'Coucher', subtitle: '', startTime: bedtime, endTime: wakeupTime, type: 'sleep', icon: '😴', editable: false });

    // Tri final : wakeup d'abord, sleep en dernier, reste par heure de début
    const wakeupEvt = events.find(e => e.id === 'wakeup');
    const sleepEvt = events.find(e => e.id === 'sleep');
    const middle = events.filter(e => e.id !== 'wakeup' && e.id !== 'sleep').sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));

    // RE-CHAIN : chaque activité commence exactement quand la précédente se termine
    // (sauf les fixes : school, eco)
    const FIXED_IDS = new Set(['school1','school2','eco','sleep','wakeup','commute1','commute2']);
    let runCursor = wakeupEvt ? wakeupEvt.endTime : wakeupTime;
    const reChained = [];
    for (const ev of middle) {
        if (FIXED_IDS.has(ev.id)) {
            // Fixed block — cursor jumps to its end
            reChained.push(ev);
            runCursor = ev.endTime;
        } else {
            const dur = Math.max(1, timeToMinutes(ev.endTime) - timeToMinutes(ev.startTime));
            const newStart = runCursor;
            const newEnd = addMinutes(newStart, dur);
            reChained.push({ ...ev, startTime: newStart, endTime: newEnd });
            runCursor = newEnd;
        }
    }

    var resultat = wakeupEvt ? [wakeupEvt, ...reChained, sleepEvt] : [...reChained, sleepEvt];
    if (dayIndex < 5) {
        resultat.forEach(function (ev) {
            if (!ev || ev.id !== 'commute2') return;
            var debut = timeToMinutes(ev.startTime);
            if (debut < COURS_FIN) {
                var dur = Math.max(5, timeToMinutes(ev.endTime) - debut);
                if (!(dur > 0)) dur = 40;
                ev.startTime = addMinutes('00:00', COURS_FIN);
                ev.endTime = addMinutes(ev.startTime, dur);
            }
        });
    }
    if (typeof verrouillerTrajets === 'function') return v3IconesRepas(verrouillerTrajets(resultat, dayIndex));
    return v3IconesRepas(resultat);
}

function getEventColor(type) {
    const colors = {
        sleep:    'border-indigo-400 bg-indigo-50',
        school:   'border-blue-400 bg-blue-50',
        study:    'border-orange-400 bg-orange-50',
        critical: 'border-red-500 bg-red-50',
        warning:  'border-amber-400 bg-amber-50',
        activity: 'border-purple-400 bg-purple-50',
        transport:'border-cyan-400 bg-cyan-50',
        meal:     'border-gray-400 bg-gray-50',
        phone:    'border-pink-400 bg-pink-50',
        free:     'border-green-400 bg-green-50',
        ia:       'border-rose-400 bg-rose-50',
        memoir:   'border-violet-400 bg-violet-50',
        prep:     'border-yellow-400 bg-yellow-50',
        wakeup:   'border-amber-400 bg-amber-50'
    };
    return colors[type] || 'border-gray-400 bg-gray-50';
}

function getNextActivity() {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const today = now.getDay();
    const dayIndex = today === 0 ? 6 : today - 1;
    
    const events = generateDayEvents(dayIndex);
    
    for (let i = 0; i < events.length; i++) {
        const event = events[i];
        const [h, m] = event.startTime.split(':').map(Number);
        const eventMinutes = h * 60 + m;
        if (eventMinutes > currentMinutes) {
            const diff = eventMinutes - currentMinutes;
            const hours = Math.floor(diff / 60);
            const mins = diff % 60;
            return {
                ...event,
                countdown: planningTexte('Dans ', 'In ') + (hours > 0 ? hours + 'h ' : '') + mins + 'min'
            };
        }
    }
    return null;
}

function selectDay(index) {
    window.__jourCourantPose = true;
    window.__jourCourantCle = cleJourLocal();
    selectedDay = index;
    renderPlanning();
}

function compterJourConnecte() {
    var n = 1;
    try {
        var cleN = 'studyPlanIB_joursConnectes';
        var cleD = 'studyPlanIB_dernierJour';
        var aujourd = new Date().toDateString();
        n = parseInt(localStorage.getItem(cleN) || '0', 10);
        if (!isFinite(n) || n < 0) n = 0;
        if (localStorage.getItem(cleN) == null) {
            var ancien = parseInt(localStorage.getItem('studyPlanIB_streak') || '0', 10);
            if (isFinite(ancien) && ancien > 0) n = ancien;
        }
        var dernier = localStorage.getItem(cleD) || '';
        if (!dernier && localStorage.getItem('studyPlanIB_lastVisit') === aujourd && n > 0) dernier = aujourd;
        if (dernier !== aujourd) {
            n += 1;
            localStorage.setItem(cleN, String(n));
            localStorage.setItem(cleD, aujourd);
        }
        if (!n) n = 1;
    } catch (e) {
        n = 1;
    }
    var el = document.getElementById('joursCompte');
    var serie = typeof boiteFlammes === 'function' ? boiteFlammes() : n;
    if (el) el.textContent = String(serie);
    var flamme = document.getElementById('joursFlamme');
    if (flamme) flamme.style.display = 'inline-flex';
    var soutien = document.getElementById('streakCount');
    if (soutien) soutien.textContent = serie + ' jour' + (serie > 1 ? 's' : '');
    return n;
}

function initPlanning() {
    // Set greeting with user name
    const greeting = getGreeting();
    document.getElementById('greetingText').textContent = greeting + ', ' + (userName || planningTr('planning.someone', 'là')) + ' ! 👋';
    if (typeof compterJourConnecte === 'function') compterJourConnecte();
    if (typeof reporterModificationsSemaine === 'function' && reporterModificationsSemaine() && typeof v3Save === 'function') v3Save();
    renderPlanning();
    // Refresh next activity banner every minute
    if (typeof boitePublierEmploi === 'function') boitePublierEmploi();
    if (!window.__planningTicker) window.__planningTicker = setInterval(function() {
        if (typeof suivreSemaineCalendrier === 'function') suivreSemaineCalendrier();
        const nextActivity = getNextActivity();
        if (nextActivity) {
            document.getElementById('nextActivityBanner').style.display = 'block';
            document.getElementById('nextActivityBanner').innerHTML = buildNextActivityHTML(nextActivity);
        } else {
            document.getElementById('nextActivityBanner').style.display = 'none';
        }
    }, 60000);
}

function buildNextActivityHTML(nextActivity) {
    return '<div style="max-width: 56rem; margin: 0 auto; display: flex; align-items: center; justify-content: space-between; padding: 0 1rem;">'
        + '<div style="display: flex; align-items: center; gap: 0.75rem;">'
        + '<div style="width: 2.5rem; height: 2.5rem; background: rgba(255,255,255,0.2); border-radius: 0.75rem; display: flex; align-items: center; justify-content: center;"><span style="font-size: 1.25rem;">' + iconeHtml(nextActivity.icon, '1.35rem') + '</span></div>'
        + '<div><p style="font-weight: 600; font-size: 0.95rem;">⏰ ' + planningTexte('Prochaine aujourd’hui : ', 'Next today: ') + (typeof v3Escape === 'function' ? v3Escape(planningTitreAffiche(nextActivity)) : planningTitreAffiche(nextActivity)) + '</p>'
        + '<p style="font-size: 0.8rem; color: rgba(255,255,255,0.85);">' + nextActivity.startTime + ' → ' + nextActivity.endTime + '</p></div></div>'
        + '<div style="background: rgba(255,255,255,0.2); border-radius: 0.5rem; padding: 0.375rem 0.75rem;"><p style="font-weight: 700; font-size: 0.9rem;">' + nextActivity.countdown + '</p></div>'
        + '</div>';
}

function renderPlanning() {
    injecterStylesGraphiqueSemaine();
    poserJourCourant();
    const weekDates = getWeekDates();
    
    // Render day navigation
    let dayNavHtml = '';
    weekDates.forEach(function(day, index) {
        const isSelected = selectedDay === index;
        const bgClass = isSelected ? 'background: #10b981; color: white; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); transform: scale(1.05);' : (day.isToday ? 'background: #d1fae5; color: #047857;' : 'background: #f3f4f6; color: #4b5563;');
        dayNavHtml += '<button onclick="selectDay(' + index + ')" style="display: flex; flex-direction: column; align-items: center; padding: 0.5rem 0.75rem; border-radius: 0.75rem; min-width: 3.5rem; border: none; cursor: pointer; transition: all 0.3s; ' + bgClass + '"><span style="font-size: 0.75rem; font-weight: 500;">' + day.dayName + '</span><span style="font-size: 1.125rem; font-weight: 700;">' + day.dayNumber + '</span></button>';
    });
    document.getElementById('dayNavigation').innerHTML = dayNavHtml;
    
    // Render timeline de concentration (semaines précédentes)
    renderTimelineConcentration();
    
    // Render next activity banner
    const nextActivity = getNextActivity();
    if (nextActivity) {
        document.getElementById('nextActivityBanner').style.display = 'block';
        document.getElementById('nextActivityBanner').innerHTML = buildNextActivityHTML(nextActivity);
    } else {
        document.getElementById('nextActivityBanner').style.display = 'none';
    }
    
    // Render events with chain connectors
    const events = generateDayEvents(selectedDay);
    let eventsHtml = '';
    const borderColorMap = { indigo:'#818cf8', blue:'#60a5fa', orange:'#fb923c', red:'#ef4444', amber:'#f59e0b', purple:'#a78bfa', cyan:'#22d3ee', gray:'#9ca3af', pink:'#f472b6', green:'#4ade80', yellow:'#facc15' };
    const bgColorMap = { indigo:'#eef2ff', blue:'#eff6ff', orange:'#fff7ed', red:'#fef2f2', amber:'#fffbeb', purple:'#faf5ff', cyan:'#ecfeff', gray:'#f9fafb', pink:'#fdf2f8', green:'#f0fdf4', yellow:'#fefce8' };

    events.forEach(function(event, idx) {
        const colorClass = getEventColor(event.type);
        const [borderColor, bgColor] = colorClass.split(' ');
        const borderStyle = borderColor.replace('border-','').replace('-400','').replace('-500','');
        const bgStyle = bgColor.replace('bg-','').replace('-50','');
        const bColor = borderColorMap[borderStyle] || '#9ca3af';
        const bBg = bgColorMap[bgStyle] || '#f9fafb';

        // Duration label
        const durMins = timeToMinutes(event.endTime) - timeToMinutes(event.startTime);
        const durH = Math.floor(durMins / 60), durM = durMins % 60;
        const durLabel = durMins > 0 ? (durH > 0 ? durH + 'h' : '') + (durM > 0 ? durM + 'min' : '') : '';

        // Chain connector between events (tiny line)
        const isLast = idx === events.length - 1;
        const chainLine = (!isLast && event.id !== 'sleep') ?
            '<div style="display:flex;align-items:center;gap:0.5rem;padding:0 1rem;margin:-0.25rem 0;"><div style="width:3rem;flex-shrink:0;"></div><div style="width:2px;height:0.625rem;background:linear-gradient(to bottom,'+bColor+',#e5e7eb);margin-left:1.375rem;opacity:0.5;border-radius:1px;"></div></div>'
            : '';

        eventsHtml += '<div onclick="' + (event.editable ? 'openEditModal(\'' + event.id + '\',\'' + event.title.replace(/'/g,'\\\'') + '\',\'' + event.startTime + '\',\'' + event.endTime + '\',\'' + event.type + '\')' : '') + '" style="display:flex;align-items:center;gap:0.875rem;padding:0.875rem 1rem;background:'+bBg+';border-radius:0.875rem;border-left:4px solid '+bColor+';box-shadow:0 1px 4px rgba(0,0,0,0.08);cursor:'+(event.editable?'pointer':'default')+';transition:all 0.2s;margin-bottom:0.5rem;" '+(event.editable?'onmouseover="this.style.transform=\'translateX(2px)\';this.style.boxShadow=\'0 4px 12px rgba(0,0,0,0.12)\'" onmouseout="this.style.transform=\'none\';this.style.boxShadow=\'0 1px 4px rgba(0,0,0,0.08)\'"':'')+'>'+
            '<div style="width:2.75rem;height:2.75rem;background:white;border-radius:0.75rem;display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 1px 3px rgba(0,0,0,0.08);border:1.5px solid #f3f4f6;"><span style="font-size:1.375rem;">'+iconeHtml(event.icon, '1.45rem')+'</span></div>'+
            '<div style="flex:1;min-width:0;">'+
                '<h3 style="font-weight:700;color:#111827;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">'+event.title+'</h3>'+
                (event.subtitle ? '<p style="font-size:0.75rem;color:#6b7280;margin-top:0.1rem;">'+event.subtitle+'</p>' : '')+
            '</div>'+
            '<div style="text-align:right;flex-shrink:0;">'+
                '<p style="font-size:0.85rem;font-weight:700;color:#374151;">'+event.startTime+'</p>'+
                '<p style="font-size:0.7rem;color:#56665e;">→ '+event.endTime+'</p>'+
                (durLabel ? '<p style="font-size:0.68rem;color:'+bColor+';font-weight:600;margin-top:0.1rem;">'+durLabel+'</p>' : '')+
            '</div>'+
            (event.editable ? '<div style="color:#d1d5db;flex-shrink:0;margin-left:0.25rem;"><span style="font-size:0.8rem;">✏️</span></div>' : '')+
        '</div>' + chainLine;
    });
    document.getElementById('eventsContainer').innerHTML = eventsHtml;
    
    // Update stats
    document.getElementById('statScore').textContent = targetScore;
    document.getElementById('statSubjects').textContent = subjects.length + optionalSubjects.length;
    document.getElementById('statActivities').textContent = selectedActivities.length;

    // Render graphique de concentration hebdomadaire
    renderGraphiqueConcentration();
}

/* ═══════════════════════════════════════════════════════════════════════
   TIMELINE DE CONCENTRATION — Semaines précédentes
   ═══════════════════════════════════════════════════════════════════════ */

/* Navigue vers une semaine spécifique du passé (décalage négatif). */
function planningAllerSemaine(decalage) {
    planningDecalageSemaine = Math.max(-52, Math.min(52, decalage));
    selectedDay = indexJourCourant();
    window.__jourCourantPose = true;
    window.__jourCourantCle = cleJourLocal();
    renderPlanning();
}

/* Formate les dates d'une semaine (ex: "11-17 nov"). */
function formatPlageSemaine(decalage) {
    const dates = getWeekDates(new Date(), decalage);
    const debut = dates[0].date;
    const fin = dates[6].date;
    const mois = ['jan', 'fév', 'mar', 'avr', 'mai', 'jui', 'jul', 'aoû', 'sep', 'oct', 'nov', 'déc'];
    const d1 = debut.getDate();
    const d2 = fin.getDate();
    const m1 = mois[debut.getMonth()];
    const m2 = mois[fin.getMonth()];
    if (m1 === m2) return d1 + '-' + d2 + ' ' + m1;
    return d1 + ' ' + m1 + ' – ' + d2 + ' ' + m2;
}

/* Retourne une couleur verte selon le score (0-100). */
function couleurConcentration(score) {
    if (score >= 80) return '#047857';
    if (score >= 60) return '#059669';
    if (score >= 40) return '#10b981';
    if (score >= 20) return '#34d399';
    return '#a7f3d0';
}

/* Retourne un fond selon le score. */
function fondConcentration(score) {
    if (score >= 80) return '#ecfdf5';
    if (score >= 60) return '#f0fdf4';
    if (score >= 40) return '#f7fdfa';
    if (score >= 20) return '#fbfdfc';
    return '#fefefe';
}

/* Rendu de la timeline de concentration (semaines précédentes). */
function renderTimelineConcentration() {
    const container = document.getElementById('timelineConcentrationList');
    if (!container) return;

    const semaines = [];
    for (let d = -1; d >= -6; d--) {
        const score = getScoreConcentration(d);
        const dates = getWeekDates(new Date(), d);
        semaines.push({
            decalage: d,
            score: score || 0,
            debut: dates[0].date,
            fin: dates[6].date,
            plage: formatPlageSemaine(d),
            estActuelle: d === 0
        });
    }

    let html = '';
    semaines.forEach(function(s) {
        const estActive = (s.decalage === planningDecalageSemaine);
        const couleur = couleurConcentration(s.score);
        const fond = fondConcentration(s.score);
        const tailleCercle = 40 + Math.round(s.score * 0.35);
        const labelScore = s.score >= 20 ? s.score + 'h' : '—';
        const texteScore = s.score >= 80 ? 'Intense' : s.score >= 60 ? 'Forte' : s.score >= 40 ? 'Modérée' : s.score >= 20 ? 'Légère' : 'Aucune';
        const bordure = estActive ? '3px solid ' + couleur : '2px solid #e5e7eb';
        const ombre = estActive ? '0 4px 12px rgba(16,185,129,0.25)' : 'none';

        html += '<button type="button" onclick="planningAllerSemaine(' + s.decalage + ')" class="timeline-semaine" style="display:flex;flex-direction:column;align-items:center;gap:0.5rem;padding:0.65rem 0.5rem;background:' + fond + ';border:' + bordure + ';border-radius:1rem;cursor:pointer;transition:all 0.25s;min-width:5.5rem;' + (estActive ? 'box-shadow:' + ombre + ';' : '') + '" aria-label="Semaine ' + s.plage + ' - ' + texteScore + '">' +
            '<div style="width:' + tailleCercle + 'px;height:' + tailleCercle + 'px;border-radius:50%;background:' + couleur + ';display:flex;align-items:center;justify-content:center;color:white;font-weight:800;font-size:0.85rem;box-shadow:0 2px 8px rgba(4,120,87,0.2);">' + labelScore + '</div>' +
            '<span style="font-size:0.65rem;font-weight:700;color:#047857;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;">' + s.plage + '</span>' +
            '<span style="font-size:0.55rem;color:#6b7280;margin-top:0.1rem;text-transform:uppercase;letter-spacing:0.05em;">' + texteScore + '</span>' +
        '</button>';
    });

    container.innerHTML = html;
    const timeline = document.getElementById('timelineConcentration');
    if (timeline) timeline.style.display = semaines.length > 0 ? 'flex' : 'none';
}

/* ═══════════════════════════════════════════════════════════════════════
   GRAPHIQUE DE CONCENTRATION HEBDOMADAIRE
   Affiche le temps de révision/exercice par jour (courbe + valeurs)
   ═══════════════════════════════════════════════════════════════════════ */

/* Calcule le temps de concentration (minutes) pour chaque jour de la semaine décalée. */
function calculerConcentrationParJour(decalage) {
    const dates = getWeekDates(new Date(), decalage);
    const jours = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const resultat = [];

    for (let i = 0; i < 7; i++) {
        const cleDate = planningCleDate(dates[i].date);
        let totalMinutes = 0;

        // Événements personnalisés de type study/exercices/revision
        (customEvents || []).forEach(function (e) {
            if (!e) return;
            if ((e.type === 'study' || e.type === 'exercices' || e.type === 'revision') &&
                e.day === i &&
                (!e.date || e.date === cleDate)) {
                totalMinutes += Math.max(0, timeToMinutes(e.endTime) - timeToMinutes(e.startTime));
            }
        });

        // Événements générés automatiquement (révisions quotidiennes du modèle)
        try {
            const generates = generateDayEvents(i);
            generates.forEach(function (ev) {
                if (ev && (ev.type === 'study' || ev.type === 'exercices')) {
                    totalMinutes += Math.max(0, timeToMinutes(ev.endTime) - timeToMinutes(ev.startTime));
                }
            });
        } catch (e) {}

        resultat.push({ jour: jours[i], minutes: totalMinutes, date: dates[i].date });
    }
    return resultat;
}

/* Formate des minutes en "X h YY" ou "ZZ min". */
function formaterConcentration(minutes) {
    if (minutes === 0) return '0 min';
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h > 0 && m > 0) return h + ' h ' + m + ' min';
    if (h > 0) return h + ' h';
    return m + ' min';
}

/* Calcule la date de début et fin de semaine pour l'affichage. */
function getPeriodeSemaine(decalage) {
    const dates = getWeekDates(new Date(), decalage);
    const debut = dates[0].date;
    const fin = dates[6].date;
    const mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const d1 = debut.getDate();
    const d2 = fin.getDate();
    const m1 = mois[debut.getMonth()];
    const m2 = mois[fin.getMonth()];
    if (m1 === m2) return 'du ' + d1 + ' au ' + d2 + ' ' + m1;
    return 'du ' + d1 + ' ' + m1 + ' au ' + d2 + ' ' + m2;
}

/* Génère le chemin SVG d'une courbe lissée à travers les points. */
function genererCheminCourbe(points, largeur, hauteur, margeHaut, margeBas) {
    if (points.length === 0) return '';
    const maxVal = Math.max(...points.map(p => p.val), 1);
    const pasX = largeur / (points.length - 1);
    const chemin = [];

    // Point de départ
    const y0 = hauteur - margeBas - (points[0].val / maxVal) * (hauteur - margeHaut - margeBas);
    chemin.push('M 0 ' + y0);

    // Points intermédiaires avec courbe de Bézier quadratique simple
    for (let i = 1; i < points.length; i++) {
        const x = i * pasX;
        const y = hauteur - margeBas - (points[i].val / maxVal) * (hauteur - margeHaut - margeBas);
        const xPrev = (i - 1) * pasX;
        const yPrev = hauteur - margeBas - (points[i - 1].val / maxVal) * (hauteur - margeHaut - margeBas);
        // Point de contrôle au milieu pour lisser
        const cx = (xPrev + x) / 2;
        chemin.push('Q ' + cx + ' ' + yPrev + ' ' + x + ' ' + y);
    }

    return chemin.join(' ');
}

/* Rendu du graphique de concentration hebdomadaire. */
function renderGraphiqueConcentration() {
    const svg = document.getElementById('graphiqueCourbe');
    const valeurs = document.getElementById('graphiqueValeurs');
    const periode = document.getElementById('graphiquePeriode');
    if (!svg || !valeurs || !periode) return;

    const decalage = graphiqueDecalageSemaine || 0;
    const jours = calculerConcentrationParJour(decalage);

    // Période affichée
    periode.textContent = getPeriodeSemaine(decalage);

    // Valeurs affichées au-dessus du graphique
    valeurs.innerHTML = jours.map(function (j) {
        return '<span>' + formaterConcentration(j.minutes) + '</span>';
    }).join('');

    // Dessine la courbe SVG
    const largeur = 100;
    const hauteur = 60;
    const margeHaut = 6;
    const margeBas = 14;
    const points = jours.map(function (j) { return { val: j.minutes }; });
    const chemin = genererCheminCourbe(points, largeur, hauteur, margeHaut, margeBas);
    const maxVal = Math.max(...points.map(p => p.val), 1);

    // Dégradé vert selon l'inspiration du site
    svg.innerHTML = '' +
        '<defs>' +
        '<linearGradient id="gradConcentration" x1="0" x2="0" y1="0" y2="1">' +
        '<stop offset="0%" stop-color="#10b981" stop-opacity="0.35"/>' +
        '<stop offset="100%" stop-color="#059669" stop-opacity="0.85"/>' +
        '</linearGradient>' +
        '</defs>' +
        '<path d="' + chemin + '" fill="none" stroke="url(#gradConcentration)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        points.map(function (p, i) {
            const x = i * (largeur / (points.length - 1));
            const y = hauteur - margeBas - (p.val / maxVal) * (hauteur - margeHaut - margeBas);
            return '<circle cx="' + x + '" cy="' + y + '" r="2.5" fill="#059669"/>';
        }).join('');
}

/* ═══════════════════════════════════════════════════════════════════════
/* ══════════════════════════════════════════════════════════════════════
   NAVIGATION SEMAINE DU GRAPHIQUE DE CONCENTRATION
   ═══════════════════════════════════════════════════════════════════════ */

/* Injection des styles de navigation semaine via JavaScript
   (contourne le cache CDN de GitHub Pages sur le fichier CSS externe) */
function injecterStylesGraphiqueSemaine() {
    var style = document.createElement('style');
    style.textContent = '' +
    '#planningModal .graphique-semaine-nav {' +
    '  margin: 0.5rem 1rem 0.25rem;' +
    '  max-width: 56rem;' +
    '  display: flex;' +
    '  justify-content: center;' +
    '  gap: 0.5rem;' +
    '}' +
    '#planningModal .graphique-semaine-label {' +
    '  font-size: 0.85rem;' +
    '  font-weight: 800;' +
    '  color: #047857;' +
    '  background: #ecfdf5;' +
    '  border: 1.5px solid #a7f3d0;' +
    '  border-radius: 0.75rem;' +
    '  padding: 0.4rem 0.9rem;' +
    '  white-space: nowrap;' +
    '  cursor: pointer;' +
    '}' +
    '#planningModal .graphique-semaine-label:hover {' +
    '  background: #d1fae5;' +
    '}' +
    '';
    // Supprimer l'ancien style s'il existe
    var ancien = document.getElementById('style-graphique-semaine');
    if (ancien) ancien.remove();
    style.id = 'style-graphique-semaine';
    document.head.appendChild(style);
}

var graphiqueDecalageSemaine = 0;

function graphiqueChangerSemaine(pas) {
    var nouveau = graphiqueDecalageSemaine + Number(pas || 0);
    if (nouveau < -8) nouveau = -8;
    if (nouveau > 0) nouveau = 0;
    graphiqueDecalageSemaine = nouveau;
    renderGraphiqueConcentration();
    var label = document.getElementById('graphiqueSemaineLabel');
    if (label) {
        if (nouveau === 0) label.textContent = 'Cette semaine';
        else {
            var dates = getWeekDates(new Date(), nouveau);
            var mois = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
            var d1 = dates[0].date.getDate();
            var d2 = dates[6].date.getDate();
            var m1 = mois[dates[0].date.getMonth()];
            var m2 = mois[dates[6].date.getMonth()];
            label.textContent = (m1 === m2 ? d1 + '-' + d2 + ' ' + m1 : d1 + ' ' + m1 + ' – ' + d2 + ' ' + m2);
        }
    }
}

function openAddModal() {
    if (!planningJourModifiable(selectedDay)) return;
    const dayNames = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
    document.getElementById('addModalDayLabel').textContent = window.StudyplanI18n ? window.StudyplanI18n.jours()[selectedDay] : dayNames[selectedDay];
    resetAddWorkflow();
    document.getElementById('addEventModal').style.display = 'flex';
}

function closeAddModal() {
    document.getElementById('addEventModal').style.display = 'none';
    resetAddWorkflow();
}

// ── ADD MODAL WORKFLOW ──────────────────────────────────────────
let newEventStudyType = 'revision';
let newEventSelectedSubject = null;
let newActivityIcon = '✨';

function resetAddWorkflow() {
    newEventStudyType = 'revision';
    newEventSelectedSubject = null;
    newActivityIcon = '✨';
    document.getElementById('addStep1').style.display = 'block';
    document.getElementById('addStep2Matiere').style.display = 'none';
    document.getElementById('addStep2Activite').style.display = 'none';
}

function backToStep1() {
    document.getElementById('addStep1').style.display = 'block';
    document.getElementById('addStep2Matiere').style.display = 'none';
    document.getElementById('addStep2Activite').style.display = 'none';
}

function selectAddType(type) {
    document.getElementById('addStep1').style.display = 'none';
    if (type === 'matiere') {
        document.getElementById('addStep2Matiere').style.display = 'block';
        buildSubjectPicker();
    } else {
        document.getElementById('addStep2Activite').style.display = 'block';
        document.getElementById('activityNameInput').value = '';
        document.getElementById('activityIconPreview').textContent = '✨';
        newActivityIcon = '✨';
        if (typeof activiteEmojiReinit === 'function') activiteEmojiReinit();
        // Pre-fill suggested start time
        const suggested = getSuggestedStartTime();
        document.getElementById('activityStartInput').value = suggested;
        document.getElementById('activityEndInput').value = addMinutes(suggested, 60);
    }
}

function getSuggestedStartTime() {
    const dayEvents = generateDayEvents(selectedDay);
    const lastNonSleep = dayEvents.filter(e => e.id !== 'sleep').pop();
    return lastNonSleep ? lastNonSleep.endTime : (selectedDay < 5 ? '17:00' : '10:00');
}

function buildSubjectPicker() {
    const allSubj = [...subjects, ...optionalSubjects];
    const sorted = typeof sujetsParPriorite === 'function' ? sujetsParPriorite(allSubj) : [...allSubj];
    const suggested = getSuggestedStartTime();

    let html = '';
    sorted.forEach((s, i) => {
        const note = typeof noteMatiere === 'function' ? noteMatiere(s) : null;
        const gradeColor = note == null ? '#059669' : note <= 2 ? '#dc2626' : note <= 4 ? '#d97706' : '#059669';
        const gradeBg = note == null ? '#ffffff' : note <= 2 ? '#fef2f2' : note <= 4 ? '#fff7ed' : '#ecfdf5';
        const gradeBorder = note == null ? '#e5e7eb' : note <= 2 ? '#fecaca' : note <= 4 ? '#fed7aa' : '#a7f3d0';
        const noteHtml = note == null ? '' : '<div style="text-align: right;"><span style="font-size: 1.125rem; font-weight: 700; color: ' + gradeColor + ';">' + note + '/7</span></div>';
        html += '<button onclick="pickSubject(' + i + ')" data-subj-idx="' + i + '" style="display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; background: ' + gradeBg + '; border: 2px solid ' + gradeBorder + '; border-radius: 0.75rem; cursor: pointer; text-align: left; width: 100%; transition: all 0.2s;">'
            + '<div style="display: flex; align-items: center; gap: 0.75rem;">'
            + '<span style="font-size: 1.5rem;">' + iconeHtml(s.icon, '1.5rem') + '</span>'
            + '<div>'
            + '<span style="font-weight: 600; color: #111827; font-size: 0.9rem;">' + (typeof v3Escape === 'function' ? v3Escape(typeof subjectDisplayName === 'function' ? subjectDisplayName(s.name) : s.name) : s.name) + '</span>'
            + '<div style="font-size: 0.75rem; color: #6b7280; margin-top: 0.1rem;">' + s.level + '</div>'
            + '</div></div>'
            + noteHtml
            + '</button>';
    });
    document.getElementById('subjectPickerGrid').innerHTML = html;
    // Store sorted list reference
    document.getElementById('subjectPickerGrid').dataset.sorted = JSON.stringify(sorted.map(s => s.name));
}

function pickSubject(idx) {
    const allSubj = [...subjects, ...optionalSubjects];
    const sorted = typeof sujetsParPriorite === 'function' ? sujetsParPriorite(allSubj) : [...allSubj];
    newEventSelectedSubject = sorted[idx];

    // Highlight selected
    document.querySelectorAll('#subjectPickerGrid button').forEach((btn, i) => {
        btn.style.outline = i === idx ? '3px solid #10b981' : 'none';
    });

    // Show study type + time rows
    document.getElementById('studyTypeRow').style.display = 'block';
    document.getElementById('studyTimeRow').style.display = 'block';
    document.getElementById('btnConfirmStudy').style.display = 'block';

    // Pre-fill times
    const suggested = getSuggestedStartTime();
    const dur = newEventSelectedSubject.level === 'HL' ? 90 : 60;
    document.getElementById('studyStartInput').value = suggested;
    document.getElementById('studyEndInput').value = addMinutes(suggested, dur);
    setStudyType('revision');
}

function setStudyType(type) {
    newEventStudyType = type;
    const btnRev = document.getElementById('btnRevision');
    const btnEx = document.getElementById('btnExercices');
    if (type === 'revision') {
        btnRev.style.border = '1px solid #a7f3d0'; btnRev.style.background = '#ecfdf5'; btnRev.style.color = '#047857';
        btnEx.style.border = '1px solid #e7eeea'; btnEx.style.background = 'white'; btnEx.style.color = '#374151';
    } else {
        btnEx.style.border = '1px solid #a7f3d0'; btnEx.style.background = '#ecfdf5'; btnEx.style.color = '#047857';
        btnRev.style.border = '1px solid #e7eeea'; btnRev.style.background = 'white'; btnRev.style.color = '#374151';
    }
}

function pickActivityPreset(name, icon) {
    document.getElementById('activityNameInput').value = name;
    document.getElementById('activityIconPreview').textContent = icon;
    newActivityIcon = icon;
    if (typeof activiteEmojiReinit === 'function') activiteEmojiReinit();
    document.querySelectorAll('.preset-act-btn').forEach(btn => {
        const on = (btn.getAttribute('data-name') || '') === name;
        btn.style.background = on ? '#f0fdf4' : 'white';
        btn.style.borderColor = on ? '#6ee7b7' : '#e5e7eb';
    });
}

function confirmAddStudy() {
    if (!newEventSelectedSubject) return;
    const startTime = document.getElementById('studyStartInput').value;
    const endTime = document.getElementById('studyEndInput').value;
    const errEl = document.getElementById('studyTimeError');

    const validation = validateNewEventTime(startTime, endTime, selectedDay);
    if (!validation.valid) {
        errEl.textContent = validation.error;
        errEl.style.display = 'block';
        return;
    }
    errEl.style.display = 'none';

    const icon = newEventStudyType === 'revision' ? newEventSelectedSubject.icon : '✏️';
    const title = (newEventStudyType === 'revision' ? 'Révision ' : 'Exercices ') + newEventSelectedSubject.name;
    
    customEvents.push({
        id: generateEventId('study', title, selectedDay),
        day: selectedDay,
        title: title,
        startTime: startTime,
        endTime: endTime,
        type: 'study',
        icon: icon,
        subjectGrade: newEventSelectedSubject.grade,
        source: 'custom',
        timestamp: Date.now()
    });
    localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents));
    closeAddModal();
    renderPlanning();
}

function confirmAddActivity() {
    const name = document.getElementById('activityNameInput').value.trim();
    const icon = newActivityIcon;
    const startTime = document.getElementById('activityStartInput').value;
    const endTime = document.getElementById('activityEndInput').value;
    const errEl = document.getElementById('activityTimeError');

    if (!name) {
        errEl.textContent = 'Merci d\'entrer un nom d\'activité.';
        errEl.style.display = 'block';
        return;
    }
    const validation = validateNewEventTime(startTime, endTime, selectedDay);
    if (!validation.valid) {
        errEl.textContent = validation.error;
        errEl.style.display = 'block';
        return;
    }
    errEl.style.display = 'none';

    customEvents.push(Object.assign({
        id: generateEventId('activity', name, selectedDay),
        day: selectedDay,
        title: name,
        startTime: startTime,
        endTime: endTime,
        type: 'activity',
        icon: icon,
        source: 'custom',
        timestamp: Date.now()
    }, planningDateEdition(selectedDay) ? { date: planningDateEdition(selectedDay) } : {}));
    localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents));
    closeAddModal();
    renderPlanning();
}

// ── HELPERS ─────────────────────────────────────────────────────
function generateEventId(type, title, dayIndex) {
    return type + '-' + title.toLowerCase().replace(/\s+/g, '-') + '-' + dayIndex + '-' + Date.now();
}

function validateNewEventTime(startTime, endTime, dayIndex) {
    const startMins = timeToMinutes(startTime);
    const endMins = timeToMinutes(endTime);
    if (endMins <= startMins) return { valid: false, error: planningTexte("L'heure de fin doit être après l'heure de début", "The end time must be after the start time") };
    function coupe(debut, fin) { return startMins < fin && debut < endMins; }
    if (dayIndex < 5) {
        if (coupe(COURS_DEBUT, COURS_FIN_MATIN))
            return { valid: false, error: planningTexte("⏰ Impossible pendant les cours du matin (", "⏰ Not available during morning classes (") + coursTexte(COURS_DEBUT) + "-" + coursTexte(COURS_FIN_MATIN) + ")" };
        if (coupe(13 * 60 + 30, COURS_FIN))
            return { valid: false, error: planningTexte("⏰ Impossible pendant les cours de l'après-midi (13h30-", "⏰ Not available during afternoon classes (13h30-") + coursTexte(COURS_FIN) + ")" };
    }
    if (chevaucheSommeil(startMins, endMins, dayIndex)) {
        var coucher = (typeof bedtimeForDay === 'function') ? bedtimeForDay(dayIndex) : '';
        return { valid: false, error: planningTexte('😴 Ce créneau tombe dans ton temps de sommeil', '😴 This time slot overlaps your sleep') + (coucher ? planningTexte(' (coucher à ', ' (bedtime at ') + coucher + ')' : '') + planningTexte('. Le sommeil garde au minimum 5 h.', '. Sleep must remain at least 5 hours.') };
    }
    return { valid: true, error: '' };
}

/* Fenêtre de sommeil du jour (coucher → réveil). Un créneau ajouté ou
   déplacé dedans repoussait le coucher : certaines journées sont restées
   à 3 h de sommeil. On refuse désormais l'heure, le sommeil ne bouge pas. */
function chevaucheSommeil(startMins, endMins, dayIndex) {
    var wakeup = '';
    var bedtime = '';
    try {
        wakeup = (typeof wakeupOf === 'function') ? wakeupOf(dayIndex === 5 ? 'saturday' : (dayIndex === 6 ? 'sunday' : 'weekday')) : '';
        bedtime = (typeof bedtimeForDay === 'function') ? bedtimeForDay(dayIndex) : '';
    } catch (e) { return false; }
    if (!wakeup || !bedtime) return false;
    var lit = timeToMinutes(bedtime) % 1440;
    var reveil = timeToMinutes(wakeup) % 1440;
    if (lit === reveil) return false;
    var fenetres = lit < reveil ? [[lit, reveil]] : [[lit, 1440], [0, reveil]];
    return fenetres.some(function (f) { return startMins < f[1] && f[0] < endMins; });
}

function timeToMinutes(time) {
    const [h, m] = time.split(':').map(Number);
    return h * 60 + m;
}

// Legacy stubs kept for backward compat
function addStudyEvent() { selectAddType('matiere'); }
function addActivityEvent() { selectAddType('activite'); }

function saveEditedEventWithCheck() {
    if (!editingEvent) return;
    
    const newTitle = document.getElementById('editEventTitle').value;
    const newStart = document.getElementById('editEventStart').value;
    const newEnd = document.getElementById('editEventEnd').value;
    
    // Validate time
    const validation = validateNewEventTime(newStart, newEnd, selectedDay);
    if (!validation.valid) {
        alert(validation.error);
        return;
    }
    
    // Check if this is an existing custom event (update in place)
    const existingIndex = customEvents.findIndex(e => e.id === editingEvent.id);
    
    if (existingIndex !== -1) {
        // UPDATE IN PLACE - no duplicate
        customEvents[existingIndex] = {
            ...customEvents[existingIndex],
            title: newTitle,
            startTime: newStart,
            endTime: newEnd,
            timestamp: Date.now()
        };
    } else {
        // This is a generated event being modified - create new custom event
        customEvents.push({
            id: generateEventId(editingEvent.type, newTitle, selectedDay),
            day: selectedDay,
            title: newTitle,
            startTime: newStart,
            endTime: newEnd,
            type: editingEvent.type,
            icon: '📝',
            source: 'custom',
            replacesId: editingEvent.id,
            timestamp: Date.now()
        });
    }
    
    // Save silently - no notification
    localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents));
    closeEditModal();
    renderPlanning();
}

function openEditModal(id, title, startTime, endTime, type) {
    editingEvent = { id: id, title: title, startTime: startTime, endTime: endTime, type: type };
    document.getElementById('editEventTitle').value = title;
    document.getElementById('editEventStart').value = startTime;
    document.getElementById('editEventEnd').value = endTime;
    document.getElementById('editEventModal').style.display = 'flex';
}

function closeEditModal() {
    document.getElementById('editEventModal').style.display = 'none';
    editingEvent = null;
}

function saveEditedEvent() {
    if (editingEvent) {
        const newTitle = document.getElementById('editEventTitle').value;
        const newStart = document.getElementById('editEventStart').value;
        const newEnd = document.getElementById('editEventEnd').value;
        
        customEvents = customEvents.map(function(e) {
            if (e.id === editingEvent.id) {
                return { ...e, title: newTitle, startTime: newStart, endTime: newEnd };
            }
            return e;
        });
        // Save silently to localStorage - no notification
        localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents));
        closeEditModal();
        renderPlanning(); // Planning updates silently
    }
}

function deleteEditedEvent() {
    if (editingEvent) {
        customEvents = customEvents.filter(function(e) { return e.id !== editingEvent.id; });
        // Save silently to localStorage - no notification
        localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents));
        closeEditModal();
        renderPlanning(); // Planning updates silently
    }
}

function goBackFromPlanning() {
    document.getElementById('planningModal').classList.remove('active');
    document.querySelectorAll('.app-panel').forEach(function (el) { el.classList.remove('active'); });
    const libre = document.getElementById('freeTimeModal');
    if (libre) {
        libre.classList.add('active');
        if (typeof renderFreeTime === 'function') renderFreeTime();
        return;
    }
    const screen = document.getElementById('screenTimeModal');
    if (screen) screen.classList.add('active');
}

function goBackToActivities() {
    document.getElementById('screenTimeModal').classList.remove('active');
    document.getElementById('activitiesModal').classList.add('active');
}

if (typeof compterJourConnecte === 'function') compterJourConnecte();
 
