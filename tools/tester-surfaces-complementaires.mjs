// Essai local uniquement : vérifie les marqueurs ajoutés et la préservation du DOM.
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(process.env.STUDY_TEST_MODULES + '/package.json');
const { chromium } = require('playwright');
const browser = await chromium.launch({headless:true, args:['--no-sandbox']});
try {
  const page = await browser.newPage();
  await page.goto(process.env.STUDY_SITE || 'http://127.0.0.1:8551/', {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.StudyplanI18n && document.querySelector('#habitsModal h1'));
  const result = await page.evaluate(() => {
    const heading = document.querySelector('#habitsModal h1');
    const em = heading.querySelector('em');
    const draft = document.querySelector('#nameInput');
    draft.value = 'Donnée élève à conserver';
    StudyplanI18n.choisir('en');
    const en = {heading: heading.textContent.trim(), aria: heading.getAttribute('aria-label'), same: heading.querySelector('em') === em, value: draft.value};
    StudyplanI18n.choisir('fr');
    const fr = {heading: heading.textContent.trim(), aria: heading.getAttribute('aria-label'), same: heading.querySelector('em') === em, value: draft.value};
    return {en,fr};
  });
  assert.equal(result.en.heading, 'Your routines');
  assert.equal(result.en.aria, 'Your routines');
  assert.equal(result.fr.heading, 'Tes habitudes');
  assert.equal(result.fr.aria, 'Tes habitudes');
  assert.ok(result.en.same && result.fr.same);
  assert.equal(result.en.value, 'Donnée élève à conserver');
  assert.equal(result.fr.value, 'Donnée élève à conserver');
  await page.waitForFunction(() => typeof showHabitsPage === 'function');
  const dynamic = await page.evaluate(() => {
    StudyplanI18n.choisir('en');
    showHabitsPage('transport');
    const legacy = document.querySelector('#habitsModal h1').textContent.trim();
    habitudesErreur("Indique l'heure du petit-déjeuner, ou choisis Aucun.");
    const enError = document.querySelector('#habitsError').textContent;
    const input = document.querySelector('#prepMatinDebutInput');
    input.value = '06:12';
    StudyplanI18n.choisir('fr');
    const frError = document.querySelector('#habitsError').textContent;
    const preserved = input.value;
    StudyplanI18n.choisir('en');
    const retranslated = document.querySelector('#habitsError').textContent;
    showHabitsPage('planning');
    return { legacy, enError, frError, preserved, retranslated, section: document.querySelector('#habitsModal h1').textContent.trim(), end: document.querySelector('#petitDejFinLabel').textContent };
  });
  assert.equal(dynamic.legacy, 'Your routines');
  assert.equal(dynamic.enError, 'Set a breakfast time or choose None.');
  assert.match(dynamic.frError, /petit-déjeuner/);
  assert.equal(dynamic.retranslated, dynamic.enError);
  assert.equal(dynamic.preserved, '06:12');
  assert.equal(dynamic.section, 'Your routines');
  assert.match(dynamic.end, /^ends /);
  console.log('FR → EN → FR : titres, éléments imbriqués et brouillon conservés.');
} finally { await browser.close(); }
