/* Le moteur ne traduit que les éléments explicitement marqués. */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { JSDOM } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules', 'jsdom'));
const dom = new JSDOM('<html lang="fr"><body><span data-i18n="settings.profile">Mon profil</span><button data-i18n-aria="settings.close"></button><input value="My name"><p id="user">Mon profil</p><p id="fallback" data-i18n="missing.key"></p></body></html>', { url: 'https://example.test', runScripts: 'outside-only' });
const w = dom.window;
w.localStorage.setItem('studyPlanIB_langueChoisie', 'en');
w.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
assert.equal(w.document.documentElement.lang, 'fr', 'une ancienne préférence ne doit pas activer une traduction incomplète');
assert.equal(w.StudyplanI18n.choisir('en'), true);
assert.equal(w.document.querySelector('[data-i18n]').textContent, 'My profile');
assert.equal(w.document.querySelector('button').getAttribute('aria-label'), 'Close settings');
assert.equal(w.document.querySelector('#user').textContent, 'Mon profil', 'les données non marquées ne sont pas traduites');
assert.equal(w.document.querySelector('input').value, 'My name');
assert.equal(w.document.querySelector('#fallback').textContent, 'missing.key');
assert.equal(w.StudyplanI18n.choisir('xx'), false);
assert.equal(w.document.documentElement.lang, 'en');
assert.equal(w.StudyplanI18n.choisir('fr'), true);
assert.equal(w.document.querySelector('[data-i18n]').textContent, 'Mon profil');
assert.equal(w.document.documentElement.lang, 'fr');
console.log('i18n : sélection, retour français, accessibilité et protection des données OK.');

// Tester les trois premiers écrans et leurs libellés générés sans écraser le prénom.
const pages = ['onboarding-prenom', 'onboarding-classe', 'onboarding-objectif'].map(p => fs.readFileSync(path.join(__dirname, '../pages', p + '.html'), 'utf8')).join('\n');
const onboarding = new JSDOM('<html><body>' + pages + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' });
const o = onboarding.window;
o.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
// Évaluer ensemble pour que les variables lexicales globales soient partagées.
o.eval(['onboarding-prenom', 'onboarding-classe', 'onboarding-objectif'].map(p => fs.readFileSync(path.join(__dirname, '../js/pages', p + '.js'), 'utf8')).join('\n') + '\nuserName = "Ariane"; targetScore = 40; updateScoreUI(); renderClasse();');
o.document.getElementById('nameInput').value = 'Ariane';
o.StudyplanI18n.choisir('en');
assert.equal(o.document.querySelector('#contextModal h1').textContent, 'Welcome to StudyPlan IB');
assert.equal(o.document.getElementById('nameInput').placeholder, 'Your first name...');
assert.equal(o.document.getElementById('nameInput').value, 'Ariane');
assert.equal(o.document.getElementById('welcomeName').textContent, 'Great, Ariane! 🎉');
assert.match(o.document.getElementById('classeChoices').textContent, /First year of the Diploma Programme/);
assert.equal(o.document.getElementById('feedbackBadge').textContent, 'An excellent goal! ⭐');
o.StudyplanI18n.choisir('fr');
assert.equal(o.document.getElementById('welcomeName').textContent, 'Super, Ariane ! 🎉');
assert.equal(o.document.getElementById('nameInput').value, 'Ariane');
console.log('i18n : trois premiers écrans et textes dynamiques vérifiés dans les deux langues.');

// Les noms de matières traduits restent des libellés : les clés métier sont inchangées.
const subjectsDom = new JSDOM('<html><body>' + fs.readFileSync(path.join(__dirname, '../pages/onboarding-matieres.html'), 'utf8') + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' });
const sw = subjectsDom.window;
sw.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
sw.iconeHtml = () => '';
sw.iconeEchap = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
sw.StudyplanI18n.choisir('en');
sw.eval(fs.readFileSync(path.join(__dirname, '../js/pages/onboarding-matieres.js'), 'utf8') + `
  subjects = [{name: 'Biologie', icon: '🧬', level: 'HL'}];
  updateSubjectsUI();
  window.testSubjects = subjects;
`);
assert.equal(sw.document.querySelector('.subject-name').textContent, 'Biology');
assert.equal(sw.testSubjects[0].name, 'Biologie');
assert.match(sw.document.querySelector('.subject-card button').getAttribute('onclick'), /Biologie/);
assert.match(sw.document.getElementById('validationMsg').textContent, /incomplete/);
assert.equal(sw.subjectDisplayName('Matière personnelle'), 'Matière personnelle');
sw.StudyplanI18n.choisir('fr');
sw.updateSubjectsUI();
assert.equal(sw.document.querySelector('.subject-name').textContent, 'Biologie');
assert.equal(sw.testSubjects[0].name, 'Biologie');
console.log('i18n : les libellés de matières ne modifient pas les identifiants enregistrés.');

// Les options gardent leurs valeurs métier et les champs leur contenu lors des changements.
const devoirsPage = fs.readFileSync(path.join(__dirname, '../pages/devoirs.html'), 'utf8');
const staticDom = new JSDOM('<html><body>' + devoirsPage + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' });
const st = staticDom.window;
st.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
const option = st.document.querySelector('option[value="avenir"]');
assert(option);
st.StudyplanI18n.choisir('en');
assert.equal(option.value, 'avenir');
assert.equal(option.textContent, 'Upcoming');
st.StudyplanI18n.choisir('fr');
assert.equal(option.value, 'avenir');
assert.equal(option.textContent, 'À venir');

// Les flèches de semaine ne dépendent plus de l'aria-label traduit.
const planPage = fs.readFileSync(path.join(__dirname, '../pages/planning.html'), 'utf8');
const planDom = new JSDOM('<html><body>' + planPage + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' });
const pw = planDom.window;
pw.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
const pi = fs.readFileSync(path.join(__dirname, '../js/pages/planning-interface.js'), 'utf8');
pw.eval("var selectedDay = 0, planningDecalageSemaine = -52; function planningLocale(){return StudyplanI18n.langue() === 'en' ? 'en-GB' : 'fr-FR';} function planningTr(k, fallback){return StudyplanI18n.t(k);}\n" + pi.slice(pi.indexOf('function planningMinuteurEntete()'), pi.indexOf('function renderPlanning()')));
pw.StudyplanI18n.choisir('en');
const dates = Array.from({length: 7}, (_, i) => ({date: new Date(2026, 0, i + 5)}));
pw.planningEnteteSemaine(dates);
assert.equal(pw.document.getElementById('planningSemainePrecedente').disabled, true);
assert.equal(pw.document.getElementById('planningSemaineSuivante').disabled, false);
assert.equal(pw.document.getElementById('planningSemainePrecedente').getAttribute('aria-label'), 'Previous week');
assert.equal(pw.document.getElementById('planningSemaineType').textContent, 'Another week');
console.log('i18n : options métier et limites de navigation hebdomadaire vérifiées.');

// Audit des marqueurs des fragments chargés : aucune clé manquante et aucune valeur de formulaire modifiée.
const allPages = fs.readdirSync(path.join(__dirname, '../pages')).filter(f => f.endsWith('.html')).map(f => fs.readFileSync(path.join(__dirname, '../pages', f), 'utf8')).join('\n');
const audit = new JSDOM('<html><body>' + allPages + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
audit.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
const fields = [...audit.document.querySelectorAll('input, select, textarea, option')];
const initial = fields.map(el => ({ value: el.value, checked: el.checked, selected: el.selected }));
audit.StudyplanI18n.choisir('en');
for (const el of audit.document.querySelectorAll('[data-i18n], [data-i18n-aria], [data-i18n-placeholder], [data-i18n-title]')) {
    for (const attr of ['data-i18n', 'data-i18n-aria', 'data-i18n-placeholder', 'data-i18n-title']) {
        if (el.hasAttribute(attr)) assert.notEqual(audit.StudyplanI18n.t(el.getAttribute(attr)), el.getAttribute(attr), `traduction absente: ${el.getAttribute(attr)}`);
    }
}
assert.deepEqual(fields.map(el => ({ value: el.value, checked: el.checked, selected: el.selected })), initial);
audit.StudyplanI18n.choisir('fr');
assert.deepEqual(fields.map(el => ({ value: el.value, checked: el.checked, selected: el.selected })), initial);
console.log('i18n : tous les marqueurs explicites ont une traduction et les valeurs de formulaires sont préservées.');

// Temps d'écran et temps libre : les indices métier restent lundi=0, dimanche=6.
const routinePages = ['onboarding-ecran', 'onboarding-libre'].map(p => fs.readFileSync(path.join(__dirname, '../pages', p + '.html'), 'utf8')).join('\n');
const routine = new JSDOM('<html><body>' + routinePages + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
routine.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
routine.eval(['onboarding-ecran', 'onboarding-libre'].map(p => fs.readFileSync(path.join(__dirname, '../js/pages', p + '.js'), 'utf8')).join('\n') + `
phoneDays = [0, 6]; phoneDuration = 45; samePhoneDuration = true;
sameFreeTime = false; freeTimeByDay[0] = 90; freeTimeByDay[6] = 120;
window.routineSnapshot = () => JSON.stringify({phoneDays, phoneDuration, samePhoneDuration, sameFreeTime, freeTimeByDay});
renderScreenTime(); renderFreeTime();
`);
const routineBefore = routine.routineSnapshot();
routine.document.getElementById('screenTimeModal').classList.add('active');
routine.document.getElementById('freeTimeModal').classList.add('active');
routine.StudyplanI18n.choisir('en');
assert.equal(routine.document.querySelector('#phoneDaysGrid button').textContent, 'Mon');
assert.match(routine.document.getElementById('weeklySummary').textContent, /Weekly total/);
assert.match(routine.document.getElementById('freeTimeChoices').textContent, /Monday/);
assert.equal(routine.routineSnapshot(), routineBefore);
routine.StudyplanI18n.choisir('fr');
assert.equal(routine.document.querySelector('#phoneDaysGrid button').textContent, 'Lun');
assert.match(routine.document.getElementById('freeTimeChoices').textContent, /Lundi/);
assert.equal(routine.routineSnapshot(), routineBefore);
console.log('i18n : temps libre et temps d’écran traduits sans modifier les jours ni durées.');

// Un changement de langue ne doit pas purger ni modifier les dates ou sélections fériées.
const holidayHtml = fs.readFileSync(path.join(__dirname, '../pages/feries.html'), 'utf8');
const holidays = new JSDOM('<html><body>' + holidayHtml + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
holidays.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
holidays.eval(fs.readFileSync(path.join(__dirname, '../js/pages/onboarding-feries.js'), 'utf8') + `
  holidayDates = {'2020-01-01': 'keep', '2099-01-01': 'light'};
  holidayDroppedDates = {'2099-01-01': ['exemple-personnel']};
  window.holidaySnapshot = () => JSON.stringify({holidayDates, holidayDroppedDates});
`);
holidays.document.getElementById('panelFeries').classList.add('active');
const holidayBefore = holidays.holidaySnapshot();
holidays.StudyplanI18n.choisir('en');
assert.match(holidays.document.getElementById('holidayDaysGrid').textContent, /This week/);
assert.match(holidays.document.getElementById('holidayCartes').textContent, /Reduce activities/);
assert.equal(holidays.holidaySnapshot(), holidayBefore);
holidays.StudyplanI18n.choisir('fr');
assert.match(holidays.document.getElementById('holidayCartes').textContent, /Diminuer les activités/);
assert.equal(holidays.holidaySnapshot(), holidayBefore);
console.log('i18n : jours fériés et activités conservés pendant la bascule.');

// L'indicateur reste accessible et traduit sans réinitialiser la saisie.
o.document.getElementById('contextModal').classList.add('active');
o.onboardingRafraichirBandeau();
o.StudyplanI18n.choisir('en');
assert.equal(o.document.querySelector('#contextModal .progress-indicator').getAttribute('aria-label'), 'Step 1 of 10: First name');
assert.equal(o.document.getElementById('nameInput').value, 'Ariane');
o.StudyplanI18n.choisir('fr');
assert.equal(o.document.querySelector('#contextModal .progress-indicator').getAttribute('aria-label'), 'Étape 1 sur 10 : Prénom');
const sleepHtml = fs.readFileSync(path.join(__dirname, '../pages/onboarding-sommeil.html'), 'utf8');
const sleep = new JSDOM('<html><body>' + sleepHtml + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
sleep.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
sleep.eval(fs.readFileSync(path.join(__dirname, '../js/pages/onboarding-sommeil.js'), 'utf8'));
sleep.StudyplanI18n.choisir('en');
sleep.setBedtimeFromInput('weekday', '05:00');
assert.match(sleep.document.getElementById('weekdaySleepError').textContent, /less than 5 hours/);
console.log('i18n : progression accessible et validation du sommeil vérifiées.');

// EE / IA : traduire les libellés sans traduire ni interpréter les sections saisies.
const eeHtml = fs.readFileSync(path.join(__dirname, '../pages/ee-ia.html'), 'utf8');
const ee = new JSDOM('<html><body>' + eeHtml + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
ee.setInterval = () => 0;
ee.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
ee.iconeHtml = () => '';
ee.eval(fs.readFileSync(path.join(__dirname, '../js/pages/onboarding-travaux.js'), 'utf8') + `
  memoirLevel = 'plan';
  memoirPlan = [{ id: 'p1', text: 'Mon <sujet>', done: false }];
  window.eeSnapshot = () => JSON.stringify({ memoirLevel, memoirPlan, iaLevels, iaPlans });
  renderEEia();
`);
const eeBefore = ee.eeSnapshot();
ee.document.getElementById('panelEEia').classList.add('active');
ee.document.getElementById('eeIn-memoir--1').value = 'Brouillon personnel';
ee.document.getElementById('eeIn-memoir--1').focus();
ee.StudyplanI18n.choisir('en');
assert.equal(ee.document.getElementById('eeIn-memoir--1').value, 'Brouillon personnel');
assert.equal(ee.document.activeElement.id, 'eeIn-memoir--1');
assert.match(ee.document.getElementById('eeiaBody').textContent, /Extended Essay/);
assert.match(ee.document.getElementById('eeiaBody').textContent, /Mon <sujet>/);
assert.equal(ee.document.querySelector('#eeiaBody sujet'), null);
assert.match(ee.eeHtmlQuestion({ kind: 'memoir', text: 'Mon <sujet>', startTime: '10:00', endTime: '11:00' }), /Mon &lt;sujet&gt;/);
assert.equal(ee.eeSnapshot(), eeBefore);
ee.StudyplanI18n.choisir('fr');
assert.equal(ee.document.getElementById('eeIn-memoir--1').value, 'Brouillon personnel');
assert.match(ee.document.getElementById('eeiaBody').textContent, /Mémoire/);
assert.equal(ee.eeSnapshot(), eeBefore);
console.log('i18n : EE/IA et sections personnelles protégées lors du rendu.');

// Toutes les humeurs ont des conseils et les deux citations en anglais, sans changer l'humeur choisie.
const supportHtml = fs.readFileSync(path.join(__dirname, '../pages/soutien.html'), 'utf8');
const support = new JSDOM('<html><body>' + supportHtml + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
support.HTMLElement.prototype.scrollIntoView = function () {};
support.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
support.eval(fs.readFileSync(path.join(__dirname, '../js/pages/soutien-en.js'), 'utf8'));
support.eval(fs.readFileSync(path.join(__dirname, '../js/pages/soutien.js'), 'utf8') + `
 window.getMoodDataForTest = () => moodData;
 window.getMoodForTest = () => currentMood;
 window.getQuoteIndexForTest = () => soutienCitationIndex;
`);
support.document.getElementById('panelSoutien').classList.add('active');
for (const [key, original] of Object.entries(support.getMoodDataForTest())) {
    const translated = support.STUDYPLAN_MOODS_EN[key];
    assert(translated && translated.label && translated.msg);
    assert.equal(translated.tips.length, original.tips.length, key + ': conseils');
    assert.equal(translated.quotes.length, original.quotes.length, key + ': citations');
    assert(translated.tips.every(Boolean) && translated.quotes.every(Boolean));
}
support.selectMood('motive');
const quoteIndex = support.getQuoteIndexForTest();
support.StudyplanI18n.choisir('en');
assert.equal(support.getMoodForTest(), 'motive');
assert.equal(support.getQuoteIndexForTest(), quoteIndex);
assert.match(support.document.getElementById('encouragementCard').textContent, /Highly motivated/);
assert.equal(support.document.getElementById('quoteText').textContent, '" ' + support.STUDYPLAN_MOODS_EN.motive.quotes[quoteIndex] + ' "');
support.StudyplanI18n.choisir('fr');
assert.equal(support.getMoodForTest(), 'motive');
assert.equal(support.getQuoteIndexForTest(), quoteIndex);
assert.match(support.document.getElementById('encouragementCard').textContent, /Super motivé/);
console.log('i18n : douze humeurs, conseils et citations, sélection conservée.');

// Devoirs : listes, validation et édition gardent les valeurs et les identifiants enregistrés.
const work = new JSDOM('<html><body>' + devoirsPage + '</body></html>', { url: 'https://example.test', runScripts: 'outside-only' }).window;
work.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
work.eval(fs.readFileSync(path.join(__dirname, '../js/pages/devoirs.js'), 'utf8'));
const workStore = {bac: null, bacDemande: 0, devoirs: [{id: 'a1', matiere: 'Mon <projet>', date: '2099-04-12', debut: '08:00', fin: '09:00', seances: 2}], examens: []};
work.localStorage.setItem('studyPlanIB_devoirs', JSON.stringify(workStore));
const workBefore = work.localStorage.getItem('studyPlanIB_devoirs');
work.StudyplanI18n.choisir('en');
work.devoirsRendre();
assert.match(work.document.getElementById('devoirsListe').textContent, /Upcoming/);
assert.match(work.document.getElementById('devoirsListe').textContent, /Mon <projet>/);
assert.equal(work.document.querySelector('#devoirsListe projet'), null);
assert.equal(work.devoirsValider({matiere: '', date: ''}, 'devoirs').erreur, 'Enter the subject.');
assert.equal(work.document.querySelector('#devoirsListe button[title="Edit"]').getAttribute('aria-label'), 'Edit Mon <projet> assignment');
work.devoirsEditer('devoirs', 'a1');
assert.equal(work.document.getElementById('devoirsEditTitre').textContent, 'Edit assignment');
assert.equal(work.document.getElementById('devoirsEditMatiere').value, 'Mon <projet>');
assert.equal(work.document.getElementById('devoirsEditNombre').value, '2');
assert.equal(work.localStorage.getItem('studyPlanIB_devoirs'), workBefore);
work.document.getElementById('devoirsEditAnnuler').click();
work.StudyplanI18n.choisir('fr'); work.devoirsRendre();
assert.match(work.document.getElementById('devoirsListe').textContent, /À venir/);
assert.equal(work.localStorage.getItem('studyPlanIB_devoirs'), workBefore);
console.log('i18n : devoirs, édition et validations sans modification des données.');
work.StudyplanI18n.choisir('en');
work.devoirsMontrerPropositions('', 'examens', true);
assert.match(work.document.getElementById('devoirsConfirmation').textContent, /Exams to check/);
assert.equal(work.document.querySelector('.prop-matiere').getAttribute('aria-label'), 'Subject for this time slot');
work.devoirsConfirmerPropositions('examens');
assert.match(work.document.getElementById('exaOcrStatut').textContent, /Enter a subject before adding/);
assert.equal(work.localStorage.getItem('studyPlanIB_devoirs'), workBefore);
console.log('i18n : aperçu OCR et erreurs sans écriture prématurée.');

// Activités : traduction d'affichage, jours et noms personnels sans mutation du modèle.
const actHtml = fs.readFileSync(path.join(__dirname, '../pages/onboarding-activites.html'), 'utf8');
const act = new JSDOM('<html><body>' + actHtml + '</body></html>', {url: 'https://example.test', runScripts: 'outside-only'}).window;
act.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
act.eval(fs.readFileSync(path.join(__dirname, '../js/pages/onboarding-activites.js'), 'utf8') + `
selectedActivities = [
  { name: 'Natation', icon: '🏊', days: [0], sameTime: true, startTime: '17:00', endTime: '18:00', dayTimes: {} },
  { name: 'Club personnel', icon: '✨', days: [1], sameTime: true, startTime: '18:00', endTime: '19:00', dayTimes: {} }
];
window.activitySnapshot = function () { return JSON.stringify(selectedActivities); };
`);
act.document.getElementById('activitiesModal').classList.add('active');
act.document.getElementById('customActivityInput').value = 'Brouillon personnel';
const actBefore = act.activitySnapshot();
act.StudyplanI18n.choisir('en');
assert.match(act.document.getElementById('activitiesConfig').textContent, /Activity settings/);
assert.match(act.document.getElementById('activitiesConfig').textContent, /Swimming/);
assert.match(act.document.getElementById('activitiesConfig').textContent, /Club personnel/);
assert.equal(act.document.getElementById('customActivityInput').value, 'Brouillon personnel');
assert.equal(act.activitySnapshot(), actBefore);
act.StudyplanI18n.choisir('fr');
assert.match(act.document.getElementById('activitiesConfig').textContent, /Natation/);
assert.equal(act.activitySnapshot(), actBefore);
console.log('i18n : activités, jours et brouillon conservés.');

// Les annonces restent en français même lorsque l'interface est en anglais.
const voice = new JSDOM('<html></html>', {url: 'https://example.test', runScripts: 'outside-only'}).window;
voice.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
voice.eval(fs.readFileSync(path.join(__dirname, '../js/pages/chrono-voix.js'), 'utf8'));
let utterances = [];
voice.SpeechSynthesisUtterance = function (text) { this.text = text; };
voice.speechSynthesis = {getVoices: () => [{lang:'fr-FR',name:'Audrey'}, {lang:'en-GB',name:'English'}], cancel: () => {}, speak: u => utterances.push(u), resume: () => {}};
voice.StudyplanI18n.choisir('en');
assert.match(voice.chronoPhrasePause(21), /vingt et une minutes/);
voice.chronoVoixSynthese(voice.chronoPhrasePause(1));
assert.equal(utterances[0].lang, 'fr-FR');
assert.equal(utterances[0].voice.lang, 'fr-FR');
console.log('i18n : annonces du minuteur conservées en français.');

// Les statistiques sont des données locales : traduire l'affichage sans changer le journal ni la période.
const stats = new JSDOM('<html><body><div id="statsPeriodes"></div><p id="statsVide"></p><div id="statsCartes"></div><div id="statsSemaine"></div></body></html>', {url: 'https://example.test', runScripts: 'outside-only'}).window;
stats.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
stats.eval(fs.readFileSync(path.join(__dirname, '../js/pages/statistiques.js'), 'utf8'));
const statsJournal = JSON.stringify([{k:'focus', d:stats.statsCleJour(new Date()), m:25}]);
stats.localStorage.setItem('studyPlanIB_statsFocus', statsJournal);
stats.statsChoisirPeriode('semaine');
stats.StudyplanI18n.choisir('en');
assert.match(stats.document.getElementById('statsCartes').textContent, /Focus time/);
assert.match(stats.document.getElementById('statsSemaine').textContent, /Weekly focus calendar/);
assert.equal(stats.document.querySelector('#statsPeriodes [aria-pressed="true"]').textContent, 'Week');
assert.equal(stats.localStorage.getItem('studyPlanIB_statsFocus'), statsJournal);
stats.StudyplanI18n.choisir('fr');
assert.match(stats.document.getElementById('statsCartes').textContent, /Temps de concentration/);
assert.equal(stats.localStorage.getItem('studyPlanIB_statsFocus'), statsJournal);
console.log('i18n : statistiques, période et journal conservés.');
// Les dates anglaises écrites en toutes lettres gardent l'année explicite ; les dates impossibles ne sont pas inventées.
for (const text of ['Physics 5 December 2028 09:00 - 10:00', 'Physics December 5th, 2028 09:00 - 10:00']) {
    const items = work.devoirsParserTexte(text, ['Physics']);
    assert.equal(items.length, 1, text);
    assert.equal(items[0].date, '2028-12-05', text);
    assert.equal(items[0].matiere, 'Physics');
}
const impossible = work.devoirsParserTexte('Physics 31 February 2028 09:00 - 10:00', ['Physics']);
assert.equal(impossible[0].date, '');
console.log('i18n : dates anglaises explicites et dates impossibles à corriger.');

// Validation planning et messages de conflit : langue d'affichage sans toucher aux titres des élèves.
const planValidation = new JSDOM('<html><body></body></html>', {url:'https://example.test', runScripts:'outside-only'}).window;
planValidation.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
planValidation.eval(fs.readFileSync(path.join(__dirname, '../js/pages/planning-base.js'), 'utf8'));
planValidation.StudyplanI18n.choisir('en');
assert.match(planValidation.validateNewEventTime('10:00','09:00',0).error, /end time must be after/);
assert.match(planValidation.validateNewEventTime('09:00','10:00',0).error, /morning classes/);
planValidation.StudyplanI18n.choisir('fr');
assert.match(planValidation.validateNewEventTime('10:00','09:00',0).error, /fin doit être après/);
console.log('i18n : validations horaires du planning.');

const focusHtml = fs.readFileSync(path.join(__dirname, '../pages/pomodoro.html'), 'utf8');
const focus = new JSDOM('<html><body>' + focusHtml + '</body></html>', {url:'https://example.test', runScripts:'outside-only'}).window;
focus.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
focus.eval(fs.readFileSync(path.join(__dirname, '../js/pages/pomodoro-page.js'), 'utf8'));
focus.StudyplanI18n.choisir('en');
focus.focusPeindreSons();
assert.match(focus.document.getElementById('focusSonsGrille').textContent, /Rain/);
assert.equal(focus.document.querySelector('#focusSonsGrille input').getAttribute('aria-label'), 'Rain volume');
focus.document.body.insertAdjacentHTML('beforeend', '<div id="focusSonsListes"></div>');
focus.focusPeindreListes();
assert.match(focus.document.getElementById('focusSonsListes').textContent, /New playlist/);
focus.focusListeEdition = {id: 1, nom: 'Nom personnel', sons: ['pluie']};
focus.focusPeindreListes();
assert.equal(focus.document.querySelector('.focus-liste-form input').value, 'Nom personnel');
assert.match(focus.document.querySelector('.focus-liste-form').textContent, /Rain/);
focus.StudyplanI18n.choisir('fr');
assert.equal(focus.document.querySelector('.focus-liste-form input').value, 'Nom personnel');
console.log('i18n : sons, listes et brouillon personnel.');

// Tout le menu Pomodoro : thèmes, tailles, polices, styles, compteurs et citations.
const prefs = new JSDOM('<html><body>' + focusHtml + '</body></html>', {url:'https://example.test', runScripts:'outside-only'}).window;
prefs.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
prefs.eval(fs.readFileSync(path.join(__dirname, '../js/pages/minuteur-compteurs.js'), 'utf8'));
prefs.eval(fs.readFileSync(path.join(__dirname, '../js/pages/pomodoro-page.js'), 'utf8'));
const animated = JSON.parse(fs.readFileSync(path.join(__dirname, '../tools/publication/themes-animes.json'), 'utf8'));
animated.forEach(x => prefs.FOCUS_FONDS.push({id:x.id, nom:x.nom, cat:'anime', mini:'example.jpg', src:'example.jpg'}));
prefs.eval(fs.readFileSync(path.join(__dirname, '../js/pages/pomodoro-parametres.js'), 'utf8'));
prefs.focusMajReglage('citationCategorie', 'motivation');
prefs.focusMajReglage('compteur', 'coeurs');
prefs.focusMajReglage('style', 'jauge');
prefs.focusChoisirCategorieFonds('anime');
const originalPrefs = prefs.localStorage.getItem('studyPlanIB_minuteurParametres');
const chosenDay = new Date(2028, 2, 4);
const citationFr = prefs.focusCitationDuJour(chosenDay);
const grid = prefs.document.getElementById('focusThemesCorps');
const gridBefore = grid.firstElementChild;
prefs.StudyplanI18n.choisir('en');
assert.equal(prefs.localStorage.getItem('studyPlanIB_minuteurParametres'), originalPrefs);
assert.equal(grid.firstElementChild, gridBefore, 'la galerie ne doit pas être reconstruite à la bascule');
assert.equal(prefs.focusCategorieFonds, 'anime');
assert.match(grid.textContent, /Palm-lined coast/);
assert.match(grid.textContent, /Sunlit forest/);
assert.equal(grid.querySelectorAll('[data-index]').length, 11);
assert.equal(prefs.document.querySelector('#focusChoixStyle [data-style="jauge"] .focus-tuile-nom').textContent, 'Gauge');
assert.equal(prefs.document.querySelector('#focusChoixPolice [data-police="manuscrite"] .focus-tuile-nom').textContent, 'Handwritten');
assert.equal(prefs.document.querySelector('#focusChoixTaille [data-taille="grande"] .focus-tuile-nom').textContent, 'Large');
assert.equal(prefs.document.querySelector('#focusCompteurStatique [data-compteur="coeurs"] .focus-tuile-nom').textContent, 'Hearts');
assert.equal(prefs.document.getElementById('focusCategorieCitation').value, 'motivation');
assert.notEqual(prefs.focusCitationDuJour(chosenDay), citationFr);
for (const group of ['motivation','inspiration','bien-etre']) {
    assert.equal(prefs.FOCUS_CITATIONS[group].length, prefs.FOCUS_CITATIONS_EN[group].length);
    prefs.FOCUS_CITATIONS[group].forEach((quote,i) => assert.equal(prefs.focusCitationAffichee(quote), prefs.FOCUS_CITATIONS_EN[group][i]));
}
prefs.focusEtat.serie = 1;
prefs.focusPeindreCompteur();
assert.match(prefs.document.getElementById('focusCompteur').getAttribute('aria-label'), /1 timer completed/);
prefs.StudyplanI18n.choisir('fr');
assert.equal(prefs.focusCitationDuJour(chosenDay), citationFr);
assert.match(grid.textContent, /Côte aux palmiers/);
assert.equal(prefs.localStorage.getItem('studyPlanIB_minuteurParametres'), originalPrefs);
console.log('i18n : Pomodoro, 11 thèmes animés, réglages, compteurs et toutes les citations.');

// Le panneau de sons de la page Séance partage les mêmes traductions et choix.
prefs.eval(fs.readFileSync(path.join(__dirname, '../js/pages/musique.js'), 'utf8'));
prefs.StudyplanI18n.choisir('en');
prefs.document.getElementById('accueilSons').hidden = false;
prefs.document.getElementById('accueilFiltreSon').value = 'ville';
prefs.accueilPeindreSons();
assert.equal(prefs.document.getElementById('accueilFiltreSon').value, 'ville');
assert.match(prefs.document.getElementById('accueilSonsGrille').textContent, /Busy café/);
assert.equal(prefs.document.querySelector('#accueilSons [onclick="accueilPauseSon()"]').getAttribute('aria-label'), 'Pause sound');
prefs.accueilVignettesFonds(); // La galerie peut être absente sans bloquer la page.
prefs.StudyplanI18n.choisir('fr');
assert.equal(prefs.document.getElementById('accueilFiltreSon').value, 'ville');
assert.match(prefs.document.getElementById('accueilSonsGrille').textContent, /Café animé/);
assert.equal(prefs.document.querySelector('#accueilSons [onclick="accueilPauseSon()"]').getAttribute('aria-label'), 'Pause du son');
console.log('i18n : sons partagés, filtre et attributs accessibles.');

// Export : les jours et messages changent de langue, pas les données du planning.
const exporter = new JSDOM('<html><body></body></html>', {url:'https://example.test', runScripts:'outside-only'}).window;
exporter.eval(fs.readFileSync(path.join(__dirname, '../js/pages/i18n.js'), 'utf8'));
exporter.eval(fs.readFileSync(path.join(__dirname, '../js/pages/planning-export.js'), 'utf8'));
exporter.StudyplanI18n.choisir('en');
assert.deepEqual(Array.from(exporter.exportDatesSemaine(), x => x.label), ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
assert.equal(exporter.exportTr('export.download', ''), 'Download my timetable');
exporter.StudyplanI18n.choisir('fr');
assert.equal(exporter.exportDatesSemaine()[0].label, 'Lun');
console.log('i18n : jours et messages d’export du planning.');
