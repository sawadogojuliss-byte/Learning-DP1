// Essai local du minuteur et des listes vides : aucune donnée de compte requise.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire((process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules') + '/package.json');
const { chromium } = require('playwright');
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8554/';
const browser = await chromium.launch({headless: true});
try {
  for (const width of [320, 1280]) {
    const page = await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'});
    const errors=[]; page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith(site) ? route.continue() : route.abort());
    await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
    await page.goto(site, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
    const result = await page.evaluate(() => {
      exercices = []; localStorage.removeItem('studyPlanIB_exercices');
      StudyplanI18n.choisir('fr'); navigateTo('exercices');
      const draft = document.getElementById('exoTextInput'); draft.value = 'Mon brouillon personnel';
      const frEmpty = document.getElementById('exoListContainer').textContent;
      StudyplanI18n.choisir('en');
      const enEmpty = document.getElementById('exoListContainer').textContent;
      const draftAfter = draft.value;
      navigateTo('pomodoro');
      focusTaches = [{id:'fixture', texte:'Texte privé', fait:false, sous:[]}];
      focusPeindreTaches(); focusActionTache('modifier', focusTaches[0], null);
      let form = document.querySelector('#focusListe .focus-edition-tache');
      const input = form.querySelector('input'); input.value = 'Modification non enregistrée';
      StudyplanI18n.choisir('fr');
      const sameInput = input === document.querySelector('#focusListe .focus-edition-tache input');
      const fr = {value:input.value, label:input.getAttribute('aria-label'), save:form.querySelector('button[type=submit]').textContent};
      StudyplanI18n.choisir('en');
      const en = {value:input.value, label:input.getAttribute('aria-label'), save:form.querySelector('button[type=submit]').textContent};
      focusEtat.transition = 'attente-reprise'; focusEtat.serie = 1; focusEtat.objectif = 4; focusPeindreReprise();
      const resume = document.getElementById('focusRepriseCompte').textContent;
      return {frEmpty,enEmpty,draftAfter,sameInput,fr,en,resume, task:focusTaches[0].texte};
    });
    assert.match(result.frEmpty, /Aucun exercice/); assert.match(result.enEmpty, /No exercises yet/);
    assert.equal(result.draftAfter, 'Mon brouillon personnel'); assert.ok(result.sameInput);
    assert.deepEqual(result.fr,{value:'Modification non enregistrée',label:'Modifier la tâche',save:'Enregistrer'});
    assert.deepEqual(result.en,{value:'Modification non enregistrée',label:'Edit task',save:'Save'});
    assert.equal(result.task,'Texte privé'); assert.equal(result.resume,'Session 2 of 4');
    const messages = await page.evaluate(() => {
      StudyplanI18n.choisir('fr'); initAide();
      const champ = document.getElementById('aideTexte'); champ.value = 'Brouillon à conserver';
      champ.dispatchEvent(new Event('input'));
      boiteDire('aideStatut', "Écris ta question avant de l'envoyer.", true);
      const fr = { counter: document.getElementById('aideCompteur').textContent, status: document.getElementById('aideStatut').textContent,
        images: document.querySelector('#aideImages strong').textContent };
      StudyplanI18n.choisir('en');
      const en = { counter: document.getElementById('aideCompteur').textContent, status: document.getElementById('aideStatut').textContent,
        images: document.querySelector('#aideImages strong').textContent, draft: champ.value,
        label: document.querySelector('#aideImages input').getAttribute('aria-label') };
      return {fr,en};
    });
    assert.match(messages.fr.counter, /3 \/ 1 000 mots/);
    assert.equal(messages.fr.status, "Écris ta question avant de l'envoyer.");
    assert.equal(messages.fr.images, 'Ajouter une image');
    assert.match(messages.en.counter, /3 \/ 1,000 words/);
    assert.equal(messages.en.status, 'Write your question before sending it.');
    assert.equal(messages.en.images, 'Add an image');
    assert.equal(messages.en.label, 'Choose up to two images');
    assert.equal(messages.en.draft, 'Brouillon à conserver');
    const labels = await page.evaluate(() => ({
      help: document.querySelector('#panelAide h2').textContent.trim(),
      filters: Array.from(document.querySelectorAll('#panelExercices [data-exo-filtre]')).map(b => b.textContent),
      support: document.querySelector('#panelSoutien h2').textContent.trim(),
      mode: document.querySelector('#focusModeShort').textContent,
      question: document.querySelector('#panelAide .care-form').getAttribute('aria-label')
    }));
    assert.equal(labels.help, 'A little help');
    assert.deepEqual(labels.filters, ['All','To do','Done']);
    assert.equal(labels.support, 'Support & mood');
    assert.equal(labels.mode, 'SHORT BREAK');
    assert.equal(labels.question, 'Your question');
    const homework = await page.evaluate(() => {
      StudyplanI18n.choisir('en');
      const input = document.createElement('input'); input.id = 'devoirsAnneeGrille'; input.value = '12';
      const status = document.createElement('p'); status.id = 'devoirsAnneeGrilleStatut';
      document.body.append(input,status); devoirsAppliquerAnneeGrille();
      const invalid = status.textContent;
      input.value = '2026'; devoirsPropositions = []; devoirsAppliquerAnneeGrille();
      const completed = status.textContent; input.remove(); status.remove();
      ibYear = 'DP2'; localStorage.setItem('studyPlanIB_devoirs', JSON.stringify({bac:true,devoirs:[],examens:[]}));
      const before = localStorage.getItem('studyPlanIB_devoirs'); devoirsRendre();
      const yes = document.getElementById('devoirsBacEtat').textContent;
      const after = localStorage.getItem('studyPlanIB_devoirs');
      return {invalid,completed,yes,before,after};
    });
    assert.equal(homework.invalid,'Enter a complete year between 1900 and 2100.');
    assert.equal(homework.completed,'0 date(s) completed. Check them against the document.');
    assert.equal(homework.yes,'Yes'); assert.equal(homework.before,homework.after);
    const attachment = await page.evaluate(() => {
      const html = boiteImagesAdmin(['data:image/jpeg;base64,YWJj']);
      const div = document.createElement('div'); div.innerHTML = html;
      return {heading:div.querySelector('p').textContent, label:div.querySelector('a').getAttribute('aria-label'), alt:div.querySelector('img').alt};
    });
    assert.deepEqual(attachment,{heading:'Attached images',label:'Download attached image 1',alt:'Attached image 1'});
    assert.deepEqual(errors,[]); console.log('États exercices et minuteur FR/EN, brouillons préservés : '+width+' px');
    await page.close();
  }
} finally { await browser.close(); }
