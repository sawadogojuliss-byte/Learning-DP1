/* Citations et statistiques du Pomodoro : version publique FR/EN, sans toucher aux données. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8518/';
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  for (const width of [320, 1280]) {
   const page = await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}), errors=[];
   page.on('pageerror', e => errors.push(e.message));
   await page.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
   await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
   await page.goto(site, {waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
   const audit = await page.evaluate(() => {
    document.getElementById('panelPomodoro').classList.add('active');
    document.getElementById('focusPage').hidden = false;
    document.getElementById('focusReglages').hidden = false;
    StudyplanI18n.choisir('fr'); focusChoisirOnglet('citations');
    const all = Object.values(FOCUS_CITATIONS).flat();
    const before = all.map(c => ({fr:c.t,shown:focusCitationAffichee(c)}));
    StudyplanI18n.choisir('en');
    const after = all.map(c => ({fr:c.t,en:focusCitationAffichee(c)}));
    const cats = [...document.querySelector('#focusCategorieCitation').options].map(o=>[o.value,o.textContent]);
    return {before,after,cats};
   });
   assert.equal(audit.after.length,102);
   for(const pair of audit.before) assert.equal(pair.fr,pair.shown);
   for(const pair of audit.after) assert(pair.en && pair.en!==pair.fr, 'Citation non traduite : '+pair.fr);
   assert.deepEqual(audit.cats.map(x=>x[0]),['toutes','motivation','inspiration','bien-etre','personnelle']);
   assert.equal(audit.cats.at(-1)[1],'My quote');
   assert.equal(await page.locator('label[for=focusCitationPersonnelle]').textContent(),'My quote');
   assert.equal(await page.locator('#focusCitationPersonnelle').getAttribute('placeholder'),'Write your quote here…');
   await page.locator('#focusCitationPersonnelle').fill('Ma phrase personnelle — ne pas traduire');
   const before = await page.evaluate(() => ({value:document.querySelector('#focusCitationPersonnelle').value, saved:focusLireReglages().citationPersonnelle,cat:focusLireReglages().citationCategorie, quote:focusCitationDuJour(), rest:focusEtat.restant}));
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   const fr = await page.evaluate(() => ({value:document.querySelector('#focusCitationPersonnelle').value, saved:focusLireReglages().citationPersonnelle,cat:focusLireReglages().citationCategorie, quote:focusCitationDuJour(), rest:focusEtat.restant}));
   assert.deepEqual(fr,before); assert.equal(fr.cat,'personnelle'); assert.equal(fr.quote,'“Ma phrase personnelle — ne pas traduire”');
   await page.evaluate(() => {StudyplanI18n.choisir('en'); focusChoisirOnglet('statistiques');});
   assert.equal(await page.locator('#statsPeriodes').getAttribute('aria-label'),'Period');
   assert.match(await page.locator('[data-page=statistiques] header p').textContent(),/across your signed-in devices/);
   assert.match(await page.locator('#statsVide').textContent(),/No timers completed/);
   assert.match(await page.locator('#statsCartes').textContent(),/Focus time/);
   const journal = await page.evaluate(() => localStorage.getItem(STATS_CLE));
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.match(await page.locator('#statsVide').textContent(),/Aucun minuteur/);
   assert.equal(await page.evaluate(() => localStorage.getItem(STATS_CLE)),journal);
   assert.deepEqual(errors,[]); await page.close();
   console.log(`Citations et statistiques FR/EN : 102 citations, données et brouillon préservés à ${width} px`);
  }
 } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
