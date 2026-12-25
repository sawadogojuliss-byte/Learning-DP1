/* Vérifie la version publique du soutien et la persistance à la bascule FR/EN. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8511/';
(async () => {
 const browser = await chromium.launch({headless: true});
 try {
  for (const width of [320, 1280]) {
   const page = await browser.newPage({viewport: {width, height: 800}, serviceWorkers: 'block'}), errors = [];
   page.on('pageerror', e => errors.push(e.message));
   await page.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
   await page.addInitScript(() => {window.__STUDYPLAN_E2E = true;});
   await page.goto(site, {waitUntil: 'domcontentloaded'});
   await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
   const result = await page.evaluate(() => {
    document.getElementById('panelSoutien').classList.add('active');
    StudyplanI18n.choisir('fr'); initSoutien(); selectMood('fatigue');
    const pressed = document.querySelector('#panelSoutien [data-mood="fatigue"]').getAttribute('aria-pressed');
    const fr = document.getElementById('encouragementCard').textContent;
    const quote = document.getElementById('quoteText').textContent;
    const author = document.getElementById('quoteAuthor').textContent;
    const index = soutienCitationIndex;
    StudyplanI18n.choisir('en');
    const en = document.getElementById('encouragementCard').textContent;
    const indexEn = soutienCitationIndex;
    const authorEn = document.getElementById('quoteAuthor').textContent;
    StudyplanI18n.choisir('fr');
    const restored = document.getElementById('quoteText').textContent;
    initSoutien();
    return {pressed, fr, en, quote, restored, author, authorEn, index, indexEn, mood: currentMood, indexAfter: soutienCitationIndex};
   });
   assert.equal(result.pressed, 'true'); assert.match(result.fr, /fatigu/i); assert.match(result.en, /tired/i);
   assert.equal(result.mood, 'fatigue'); assert.equal(result.index, result.indexEn); assert.equal(result.index, result.indexAfter);
   assert.equal(result.quote, result.restored); assert.equal(result.author, result.authorEn);
   assert.deepEqual(errors, []); await page.close(); console.log('Soutien FR/EN : humeur, citation et accessibilité conservées à '+width+' px');
  }
 } finally {await browser.close();}
})().catch(e => {console.error(e); process.exitCode = 1;});
