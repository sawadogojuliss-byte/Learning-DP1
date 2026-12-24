/* ============================================================
   PAGE Habitudes
   Préparation du matin et du soir, petit-déjeuner et dîner.
   Le planning n'utilise ces faits qu'après validation.
   Vue : pages/onboarding-habitudes.html
   ============================================================ */

var habitudesDefinies = false;
var prepMatinMinutes = 30;
var prepSoirMinutes = 30;
var prepMatinDebut = '';
var prepMatinFin = '';
var prepSoirDebut = '';
var prepSoirFin = '';
var petitDejHeure = '';
var petitDejMinutes = 30;
var dinerHeure = '';
var dinerMinutes = 45;
var habitudesSuite = '';
var habitudesBrouillon = null;

function habitudesVersMinutes(valeur) {
    var parts = String(valeur || '').split(':');
    if (parts.length < 2) return NaN;
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (!isFinite(h) || !isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) return NaN;
    return h * 60 + m;
}

function habitudesHorloge(mins) {
    var total = ((Math.round(Number(mins) || 0) % 1440) + 1440) % 1440;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

function habitudesHeureValide(valeur) {
    return isFinite(habitudesVersMinutes(valeur));
}

function habitudesDuree(valeur, defaut, min, max) {
    var n = Number(valeur);
    if (!isFinite(n)) n = defaut;
    n = Math.round(n);
    if (n < min) n = min;
    if (n > max) n = max;
    return n;
}

function habitudesTexteDuree(mins) {
    mins = Math.round(Number(mins) || 0);
    if (mins < 60) return mins + ' min';
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    return m ? h + ' h ' + String(m).padStart(2, '0') : h + ' h';
}

function habitudesActives() {
    return habitudesDefinies === true;
}

function habitudesRepas(id) {
    if (!habitudesActives()) return { mode: 'defaut' };
    var heure = id === 'dinner' ? dinerHeure : petitDejHeure;
    var duree = id === 'dinner' ? dinerMinutes : petitDejMinutes;
    var defaut = id === 'dinner' ? 45 : 30;
    if (!habitudesHeureValide(heure)) return { mode: 'omis' };
    return { mode: 'fixe', heure: heure, duree: habitudesDuree(duree, defaut, 5, 120) };
}

function habitudesCreneau(debut, fin) {
    if (!habitudesHeureValide(debut) || !habitudesHeureValide(fin)) return null;
    var duree = habitudesVersMinutes(fin) - habitudesVersMinutes(debut);
    if (duree <= 0) return null;
    return { debut: debut, fin: fin, duree: duree };
}

function habitudesDepartTrajet() {
    var mode = typeof transportMode !== 'undefined' ? transportMode : '';
    if (mode === 'moto' && typeof motoDeparture === 'string' && habitudesHeureValide(motoDeparture)) return motoDeparture;
    if (typeof carDeparture === 'string' && habitudesHeureValide(carDeparture)) return carDeparture;
    return '07:20';
}

function habitudesFenetre(quelle) {
    if (quelle === 'soir') {
        var finSoir = 21 * 60 + 30;
        if (typeof bedtimeForDay === 'function') {
            var lit = bedtimeForDay(0);
            if (habitudesHeureValide(lit)) finSoir = habitudesVersMinutes(lit);
        }
        var dureeSoir = habitudesDuree(prepSoirMinutes, 30, 5, 180);
        var debutSoir = finSoir - dureeSoir;
        if (debutSoir < 0) debutSoir = 0;
        return { debut: habitudesHorloge(debutSoir), fin: habitudesHorloge(finSoir) };
    }
    var finMatin = habitudesVersMinutes(habitudesDepartTrajet());
    var dureeMatin = habitudesDuree(prepMatinMinutes, 30, 5, 180);
    var debutMatin = finMatin - dureeMatin;
    if (debutMatin < 0) debutMatin = 0;
    return { debut: habitudesHorloge(debutMatin), fin: habitudesHorloge(finMatin) };
}

function habitudesDureeMatin() {
    if (!habitudesActives()) return { mode: 'defaut', duree: 30 };
    var creneau = habitudesCreneau(prepMatinDebut, prepMatinFin);
    if (creneau) return { mode: 'fixe', heure: creneau.debut, fin: creneau.fin, duree: creneau.duree };
    return { mode: 'fixe', duree: habitudesDuree(prepMatinMinutes, 30, 5, 180) };
}

function habitudesDureeSoir() {
    if (!habitudesActives()) return { mode: 'defaut', duree: 0 };
    var creneau = habitudesCreneau(prepSoirDebut, prepSoirFin);
    if (creneau) return { mode: 'fixe', heure: creneau.debut, fin: creneau.fin, duree: creneau.duree };
    return { mode: 'fixe', duree: habitudesDuree(prepSoirMinutes, 30, 5, 180) };
}

function habitudesChevaucheCours(heure, duree) {
    if (!habitudesHeureValide(heure)) return false;
    var start = habitudesVersMinutes(heure);
    var end = start + habitudesDuree(duree, 30, 1, 240);
    return start < (16 * 60 + 25) && (8 * 60) < end;
}

function habitudesChevauche(aHeure, aDuree, bHeure, bDuree) {
    if (!habitudesHeureValide(aHeure) || !habitudesHeureValide(bHeure)) return false;
    var a0 = habitudesVersMinutes(aHeure);
    var b0 = habitudesVersMinutes(bHeure);
    var a1 = a0 + habitudesDuree(aDuree, 30, 1, 240);
    var b1 = b0 + habitudesDuree(bDuree, 30, 1, 240);
    return a0 < b1 && b0 < a1;
}

function habitudesSuiteEffective() {
    return habitudesSuite === 'planning' ? 'planning' : 'transport';
}

function habitudesAnglais() {
    return !!(window.StudyplanI18n && window.StudyplanI18n.langue() === 'en');
}
function habitudesTraduireMessage(message) {
    if (!habitudesAnglais() || !message) return message;
    var exacts = {
        "Indique les heures de préparation.": "Enter your preparation times.",
        "Les deux préparations se chevauchent. Écarte leurs horaires.": "The two preparation periods overlap. Choose different times.",
        "Indique l'heure du petit-déjeuner, ou choisis Aucun.": "Set a breakfast time or choose None.",
        "Indique l'heure du dîner, ou choisis Aucun.": "Set a dinner time or choose None.",
        "L'heure du petit-déjeuner n'est pas valide.": "The breakfast time is invalid.",
        "L'heure du dîner n'est pas valide.": "The dinner time is invalid.",
        "Le petit-déjeuner dépasse minuit. Avance l'heure ou raccourcis la durée.": "Breakfast ends after midnight. Choose an earlier time or shorten its duration.",
        "Le dîner dépasse minuit. Avance l'heure ou raccourcis la durée.": "Dinner ends after midnight. Choose an earlier time or shorten its duration.",
        "Le petit-déjeuner tombe pendant les cours (8 h 00 – 16 h 25). Choisis une autre heure, ou Aucun.": "Breakfast overlaps with classes (08:00–16:25). Choose another time or None.",
        "Le dîner tombe pendant les cours (8 h 00 – 16 h 25). Choisis une autre heure, ou Aucun.": "Dinner overlaps with classes (08:00–16:25). Choose another time or None.",
        "Le petit-déjeuner et le dîner se chevauchent. Écarte leurs horaires.": "Breakfast and dinner overlap. Choose different times."
    };
    if (exacts[message]) return exacts[message];
    var nom = message.indexOf('du matin') !== -1 ? 'morning' : 'evening';
    if (message.indexOf('Indique une heure de début et une heure de fin pour la préparation ') === 0) return 'Enter a start and end time for your ' + nom + ' preparation. The end must be after the start.';
    if (message.indexOf('La préparation ') === 0 && message.indexOf('au moins 5 minutes') !== -1) return 'Your ' + nom + ' preparation must last at least 5 minutes.';
    if (message.indexOf('La préparation ') === 0 && message.indexOf('dépasser 3 heures') !== -1) return 'Your ' + nom + ' preparation cannot exceed 3 hours.';
    if (message.indexOf('La préparation ') === 0 && message.indexOf('pendant les cours') !== -1) return 'Your ' + nom + ' preparation overlaps with classes (08:00–16:25). Choose different times.';
    return message;
}
function habitudesErreur(message) {
    var statut = document.getElementById('habitsSaved');
    if (statut) statut.textContent = '';
    var el = document.getElementById('habitsError');
    if (!el) return;
    el.style.display = message ? 'block' : 'none';
    el.textContent = habitudesTraduireMessage(message || '');
    el.dataset.habitudesMessage = message || '';
}

function habitudesBrouillonInitial() {
    var petitDejChoix = '';
    var dinerChoix = '';
    if (habitudesDefinies) {
        petitDejChoix = habitudesHeureValide(petitDejHeure) ? 'heure' : 'aucun';
        dinerChoix = habitudesHeureValide(dinerHeure) ? 'heure' : 'aucun';
    }
    var matin = habitudesFenetre('matin');
    var soir = habitudesFenetre('soir');
    return {
        prepMatinDebut: habitudesHeureValide(prepMatinDebut) ? prepMatinDebut : matin.debut,
        prepMatinFin: habitudesHeureValide(prepMatinFin) ? prepMatinFin : matin.fin,
        prepSoirDebut: habitudesHeureValide(prepSoirDebut) ? prepSoirDebut : soir.debut,
        prepSoirFin: habitudesHeureValide(prepSoirFin) ? prepSoirFin : soir.fin,
        petitDejChoix: petitDejChoix,
        petitDejHeure: habitudesHeureValide(petitDejHeure) ? petitDejHeure : '07:00',
        petitDejMinutes: habitudesDuree(petitDejMinutes, 30, 5, 120),
        dinerChoix: dinerChoix,
        dinerHeure: habitudesHeureValide(dinerHeure) ? dinerHeure : '19:00',
        dinerMinutes: habitudesDuree(dinerMinutes, 45, 5, 120)
    };
}

function peindreChoixRepas(cle, choix) {
    var heureBtn = document.getElementById(cle + 'BtnHeure');
    var aucunBtn = document.getElementById(cle + 'BtnAucun');
    var champs = document.getElementById(cle + 'Champs');
    var vide = document.getElementById(cle + 'Vide');
    var actif = choix === 'heure';
    var aucun = choix === 'aucun';
    if (heureBtn) {
        heureBtn.style.background = actif ? '#ecfdf5' : 'white';
        heureBtn.style.borderColor = actif ? '#10b981' : '#a7f3d0';
        heureBtn.style.color = '#065f46';
    }
    if (aucunBtn) {
        aucunBtn.style.background = aucun ? '#f3f4f6' : 'white';
        aucunBtn.style.borderColor = aucun ? '#6b7280' : '#e5e7eb';
        aucunBtn.style.color = aucun ? '#111827' : '#6b7280';
    }
    if (champs) champs.style.display = actif ? 'block' : 'none';
    if (vide) vide.style.display = aucun ? 'block' : 'none';
}

function renderHabitudes() {
    if (!habitudesBrouillon) habitudesBrouillon = habitudesBrouillonInitial();
    var b = habitudesBrouillon;
    var matinDebut = document.getElementById('prepMatinDebutInput');
    var matinFin = document.getElementById('prepMatinFinInput');
    var soirDebut = document.getElementById('prepSoirDebutInput');
    var soirFin = document.getElementById('prepSoirFinInput');
    if (matinDebut && b.prepMatinDebut) matinDebut.value = b.prepMatinDebut;
    if (matinFin && b.prepMatinFin) matinFin.value = b.prepMatinFin;
    if (soirDebut && b.prepSoirDebut) soirDebut.value = b.prepSoirDebut;
    if (soirFin && b.prepSoirFin) soirFin.value = b.prepSoirFin;
    var petitInput = document.getElementById('petitDejHeureInput');
    var dinerInput = document.getElementById('dinerHeureInput');
    if (petitInput && b.petitDejHeure) petitInput.value = b.petitDejHeure;
    if (dinerInput && b.dinerHeure) dinerInput.value = b.dinerHeure;
    var petitDuree = document.getElementById('petitDejDureeLabel');
    var dinerDuree = document.getElementById('dinerDureeLabel');
    if (petitDuree) petitDuree.textContent = habitudesTexteDuree(b.petitDejMinutes);
    if (dinerDuree) dinerDuree.textContent = habitudesTexteDuree(b.dinerMinutes);
    var petitFin = document.getElementById('petitDejFinLabel');
    var dinerFin = document.getElementById('dinerFinLabel');
    if (petitFin) petitFin.textContent = (habitudesAnglais() ? 'ends ' : 'fin ') + habitudesHorloge(habitudesVersMinutes(b.petitDejHeure) + b.petitDejMinutes);
    if (dinerFin) dinerFin.textContent = (habitudesAnglais() ? 'ends ' : 'fin ') + habitudesHorloge(habitudesVersMinutes(b.dinerHeure) + b.dinerMinutes);
    peindreChoixRepas('petitDej', b.petitDejChoix);
    peindreChoixRepas('diner', b.dinerChoix);
}

/* Les deux parcours partagent les mêmes champs, jamais deux formulaires actifs. */
function routineChangerVue(id, ancien) {
    var modal = document.getElementById(id + 'Modal');
    var modele = document.getElementById(id + 'AncienModele');
    if (!modal || !modele) return;
    var mode = ancien ? 'profil' : 'section';
    if (modal.dataset.routineMode === mode) return;
    if (!modal.dataset.routineMode) modal._routineSectionHTML = modal.innerHTML;
    modal.innerHTML = ancien ? modele.innerHTML : modal._routineSectionHTML;
    modal.classList.toggle('routine-page', !ancien);
    modal.dataset.routineMode = mode;
    if (window.StudyplanI18n) window.StudyplanI18n.appliquer(modal);
}

function showHabitsPage(suite) {
    habitudesSuite = suite === 'planning' ? 'planning' : 'transport';
    routineChangerVue('habits', habitudesSuite !== 'planning');
    habitudesBrouillon = habitudesBrouillonInitial();
    document.querySelectorAll('.context-modal').forEach(function (el) {
        if (el.id !== 'habitsModal') el.classList.remove('active');
    });
    document.querySelectorAll('.app-panel').forEach(function (el) { el.classList.remove('active'); });
    var modal = document.getElementById('habitsModal');
    if (modal) modal.classList.add('active');
    var progression = document.getElementById('habitsProgress');
    if (progression) progression.style.display = habitudesSuite === 'planning' ? 'none' : '';
    habitudesErreur('');
    renderHabitudes();
}

function hideHabitsPage() {
    var modal = document.getElementById('habitsModal');
    if (modal) modal.classList.remove('active');
    habitudesBrouillon = null;
    if (habitudesSuiteEffective() === 'planning') {
        var planning = document.getElementById('planningModal');
        if (planning) planning.classList.add('active');
        if (typeof renderPlanning === 'function') renderPlanning();
        return;
    }
    var sleep = document.getElementById('sleepModal');
    if (sleep) sleep.classList.add('active');
    if (typeof updateBedtimes === 'function') updateBedtimes();
}

function ajusterHabitude(cle, delta) {
    if (!habitudesBrouillon) habitudesBrouillon = habitudesBrouillonInitial();
    if (cle === 'petitDej') habitudesBrouillon.petitDejMinutes = habitudesDuree(habitudesBrouillon.petitDejMinutes + delta, 30, 5, 120);
    else if (cle === 'diner') habitudesBrouillon.dinerMinutes = habitudesDuree(habitudesBrouillon.dinerMinutes + delta, 45, 5, 120);
    habitudesErreur('');
    renderHabitudes();
}

function majHeurePreparation(quelle, bord, valeur) {
    if (!habitudesBrouillon) habitudesBrouillon = habitudesBrouillonInitial();
    if (!habitudesHeureValide(valeur)) return;
    if (quelle === 'matin' && bord === 'debut') habitudesBrouillon.prepMatinDebut = valeur;
    else if (quelle === 'matin') habitudesBrouillon.prepMatinFin = valeur;
    else if (bord === 'debut') habitudesBrouillon.prepSoirDebut = valeur;
    else habitudesBrouillon.prepSoirFin = valeur;
    habitudesErreur('');
    renderHabitudes();
}

function choisirRepas(cle, choix) {
    if (!habitudesBrouillon) habitudesBrouillon = habitudesBrouillonInitial();
    if (cle === 'petitDej') habitudesBrouillon.petitDejChoix = choix;
    else habitudesBrouillon.dinerChoix = choix;
    habitudesErreur('');
    renderHabitudes();
}

function majHeureRepas(cle, valeur) {
    if (!habitudesBrouillon) habitudesBrouillon = habitudesBrouillonInitial();
    if (!habitudesHeureValide(valeur)) return;
    if (cle === 'petitDej') {
        habitudesBrouillon.petitDejHeure = valeur;
        habitudesBrouillon.petitDejChoix = 'heure';
    } else {
        habitudesBrouillon.dinerHeure = valeur;
        habitudesBrouillon.dinerChoix = 'heure';
    }
    habitudesErreur('');
    renderHabitudes();
}

function habitudesMessagePreparation(nom, debut, fin) {
    var creneau = habitudesCreneau(debut, fin);
    if (!creneau) return 'Indique une heure de début et une heure de fin pour la préparation ' + nom + '. La fin doit être après le début.';
    if (creneau.duree < 5) return 'La préparation ' + nom + ' doit durer au moins 5 minutes.';
    if (creneau.duree > 180) return 'La préparation ' + nom + ' ne peut pas dépasser 3 heures.';
    if (habitudesChevaucheCours(creneau.debut, creneau.duree)) {
        return 'La préparation ' + nom + ' tombe pendant les cours (8 h 00 – 16 h 25). Choisis d\'autres heures.';
    }
    return '';
}

function habitudesMessageFormulaire(b) {
    if (!b) return 'Indique les heures de préparation.';
    if (b.prepMatinDebut != null || b.prepMatinFin != null || b.prepSoirDebut != null || b.prepSoirFin != null) {
        var matin = habitudesMessagePreparation('du matin', b.prepMatinDebut, b.prepMatinFin);
        if (matin) return matin;
        var soir = habitudesMessagePreparation('du soir', b.prepSoirDebut, b.prepSoirFin);
        if (soir) return soir;
        var creneauMatin = habitudesCreneau(b.prepMatinDebut, b.prepMatinFin);
        var creneauSoir = habitudesCreneau(b.prepSoirDebut, b.prepSoirFin);
        if (creneauMatin && creneauSoir && habitudesChevauche(creneauMatin.debut, creneauMatin.duree, creneauSoir.debut, creneauSoir.duree)) {
            return 'Les deux préparations se chevauchent. Écarte leurs horaires.';
        }
    }
    if (b.petitDejChoix !== 'heure' && b.petitDejChoix !== 'aucun') {
        return 'Indique l\'heure du petit-déjeuner, ou choisis Aucun.';
    }
    if (b.dinerChoix !== 'heure' && b.dinerChoix !== 'aucun') {
        return 'Indique l\'heure du dîner, ou choisis Aucun.';
    }
    if (b.petitDejChoix === 'heure' && !habitudesHeureValide(b.petitDejHeure)) {
        return 'L\'heure du petit-déjeuner n\'est pas valide.';
    }
    if (b.dinerChoix === 'heure' && !habitudesHeureValide(b.dinerHeure)) {
        return 'L\'heure du dîner n\'est pas valide.';
    }
    if (b.petitDejChoix === 'heure' && habitudesVersMinutes(b.petitDejHeure) + b.petitDejMinutes > 1440) {
        return 'Le petit-déjeuner dépasse minuit. Avance l\'heure ou raccourcis la durée.';
    }
    if (b.dinerChoix === 'heure' && habitudesVersMinutes(b.dinerHeure) + b.dinerMinutes > 1440) {
        return 'Le dîner dépasse minuit. Avance l\'heure ou raccourcis la durée.';
    }
    if (b.petitDejChoix === 'heure' && habitudesChevaucheCours(b.petitDejHeure, b.petitDejMinutes)) {
        return 'Le petit-déjeuner tombe pendant les cours (8 h 00 – 16 h 25). Choisis une autre heure, ou Aucun.';
    }
    if (b.dinerChoix === 'heure' && habitudesChevaucheCours(b.dinerHeure, b.dinerMinutes)) {
        return 'Le dîner tombe pendant les cours (8 h 00 – 16 h 25). Choisis une autre heure, ou Aucun.';
    }
    if (b.petitDejChoix === 'heure' && b.dinerChoix === 'heure' && habitudesChevauche(b.petitDejHeure, b.petitDejMinutes, b.dinerHeure, b.dinerMinutes)) {
        return 'Le petit-déjeuner et le dîner se chevauchent. Écarte leurs horaires.';
    }
    return '';
}

function habitudesOublierCorrections() {
    if (typeof customEvents === 'undefined' || !Array.isArray(customEvents)) return;
    var ids = { breakfast: 1, dinner: 1, prep: 1, prepSoir: 1 };
    customEvents = customEvents.filter(function (e) {
        return !(e && ids[e.replacesId]);
    });
    if (typeof v3Save === 'function') {
        try { v3Save(); } catch (e) {}
        return;
    }
    try { localStorage.setItem('studyPlanIB_customEvents_juliss', JSON.stringify(customEvents)); } catch (err) {}
}

function appliquerHabitudes(data) {
    if (!data || typeof data !== 'object') return;
    if (typeof data.habitudesDefinies === 'boolean') habitudesDefinies = data.habitudesDefinies;
    if (data.prepMatinMinutes != null) prepMatinMinutes = habitudesDuree(data.prepMatinMinutes, 30, 5, 180);
    if (data.prepSoirMinutes != null) prepSoirMinutes = habitudesDuree(data.prepSoirMinutes, 30, 5, 180);
    if (typeof data.prepMatinDebut === 'string') prepMatinDebut = habitudesHeureValide(data.prepMatinDebut) ? data.prepMatinDebut : '';
    if (typeof data.prepMatinFin === 'string') prepMatinFin = habitudesHeureValide(data.prepMatinFin) ? data.prepMatinFin : '';
    if (typeof data.prepSoirDebut === 'string') prepSoirDebut = habitudesHeureValide(data.prepSoirDebut) ? data.prepSoirDebut : '';
    if (typeof data.prepSoirFin === 'string') prepSoirFin = habitudesHeureValide(data.prepSoirFin) ? data.prepSoirFin : '';
    if (typeof data.petitDejHeure === 'string') petitDejHeure = habitudesHeureValide(data.petitDejHeure) ? data.petitDejHeure : '';
    if (data.petitDejMinutes != null) petitDejMinutes = habitudesDuree(data.petitDejMinutes, 30, 5, 120);
    if (typeof data.dinerHeure === 'string') dinerHeure = habitudesHeureValide(data.dinerHeure) ? data.dinerHeure : '';
    if (data.dinerMinutes != null) dinerMinutes = habitudesDuree(data.dinerMinutes, 45, 5, 120);
    habitudesBrouillon = null;
}

function validateHabits(rester) {
    if (!habitudesBrouillon) habitudesBrouillon = habitudesBrouillonInitial();
    var matinDebut = document.getElementById('prepMatinDebutInput');
    var matinFin = document.getElementById('prepMatinFinInput');
    var soirDebut = document.getElementById('prepSoirDebutInput');
    var soirFin = document.getElementById('prepSoirFinInput');
    if (matinDebut && habitudesHeureValide(matinDebut.value)) habitudesBrouillon.prepMatinDebut = matinDebut.value;
    if (matinFin && habitudesHeureValide(matinFin.value)) habitudesBrouillon.prepMatinFin = matinFin.value;
    if (soirDebut && habitudesHeureValide(soirDebut.value)) habitudesBrouillon.prepSoirDebut = soirDebut.value;
    if (soirFin && habitudesHeureValide(soirFin.value)) habitudesBrouillon.prepSoirFin = soirFin.value;
    var petitInput = document.getElementById('petitDejHeureInput');
    var dinerInput = document.getElementById('dinerHeureInput');
    if (petitInput && habitudesHeureValide(petitInput.value)) habitudesBrouillon.petitDejHeure = petitInput.value;
    if (dinerInput && habitudesHeureValide(dinerInput.value)) habitudesBrouillon.dinerHeure = dinerInput.value;
    var message = habitudesMessageFormulaire(habitudesBrouillon);
    if (message) {
        habitudesErreur(message);
        return;
    }
    var b = habitudesBrouillon;
    var matin = habitudesCreneau(b.prepMatinDebut, b.prepMatinFin);
    var soir = habitudesCreneau(b.prepSoirDebut, b.prepSoirFin);
    prepMatinDebut = matin.debut;
    prepMatinFin = matin.fin;
    prepSoirDebut = soir.debut;
    prepSoirFin = soir.fin;
    prepMatinMinutes = matin.duree;
    prepSoirMinutes = soir.duree;
    petitDejHeure = b.petitDejChoix === 'heure' ? b.petitDejHeure : '';
    petitDejMinutes = b.petitDejMinutes;
    dinerHeure = b.dinerChoix === 'heure' ? b.dinerHeure : '';
    dinerMinutes = b.dinerMinutes;
    habitudesDefinies = true;
    habitudesBrouillon = null;
    habitudesOublierCorrections();
    if (typeof memoireSauvegarder === 'function') {
        try { memoireSauvegarder(); } catch (e) {}
    }
    if (rester === true && habitudesSuiteEffective() === 'planning') {
        habitudesBrouillon = habitudesBrouillonInitial();
        habitudesErreur('');
        renderHabitudes();
        var statut = document.getElementById('habitsSaved');
        if (statut) statut.textContent = habitudesAnglais() ? 'Your routines have been saved and your schedule is up to date.' : 'Tes habitudes sont enregistrées et ton planning est à jour.';
        return;
    }
    var modal = document.getElementById('habitsModal');
    if (modal) modal.classList.remove('active');
    /* Continuer ouvre toujours l'écran suivant, même pour un profil déjà
       complet. */
    if (typeof showTransportPage === 'function') showTransportPage();
}

// Mettre à jour les indications calculées sans reconstruire le formulaire ni son brouillon.
document.addEventListener('studyplan:langue', function () {
    var modal = document.getElementById('habitsModal');
    if (!modal || !modal.classList.contains('active')) return;
    var erreur = document.getElementById('habitsError');
    if (erreur && erreur.dataset.habitudesMessage) erreur.textContent = habitudesTraduireMessage(erreur.dataset.habitudesMessage);
    var statut = document.getElementById('habitsSaved');
    if (statut && statut.textContent.trim()) statut.textContent = habitudesAnglais() ? 'Your routines have been saved and your schedule is up to date.' : 'Tes habitudes sont enregistrées et ton planning est à jour.';
    ['petitDej', 'diner'].forEach(function (repas) {
        var label = document.getElementById(repas + 'FinLabel');
        var champ = document.getElementById(repas + 'HeureInput');
        if (label && champ && habitudesBrouillon && habitudesHeureValide(champ.value)) {
            var duree = repas === 'petitDej' ? habitudesBrouillon.petitDejMinutes : habitudesBrouillon.dinerMinutes;
            label.textContent = (habitudesAnglais() ? 'ends ' : 'fin ') + habitudesHorloge(habitudesVersMinutes(champ.value) + duree);
        }
    });
});
