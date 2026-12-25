/* Statistiques FR/EN : périodes, courbe, navigation et conservation du journal. */
const assert = require('assert');
const path = require('path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || 'playwright', process.env.STUDY_TEST_MODULES ? 'playwright' : ''));
(async () => {
 const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
 try {
  for (const width of [320,1280]) {
   const page = await browser.newPage({viewport:{width,height:800}});
   const errors=[]; page.on('pageerror', e => errors.push(e.message));
   await page.goto((process.env.STUDY_SITE || 'http://127.0.0.1:8508/') + 'conditions.html');
   await page.setContent('<main><div id="statsPeriodes"></div><p id="statsVide"></p><div id="statsCartes"></div><div id="statsSemaine"></div></main>');
   await page.addScriptTag({path: process.env.STUDY_I18N_SCRIPT || path.join(__dirname, '../js/pages/i18n.js')});
   await page.addScriptTag({path: process.env.STUDY_STATS_SCRIPT || path.join(__dirname, '../js/pages/statistiques.js')});
   const journal = await page.evaluate(() => {
    StudyplanI18n.choisir('fr');
    let today = new Date(), old = new Date(); old.setDate(old.getDate()-14);
    let items = [{k:'lance',d:statsCleJour(today)},{k:'focus',d:statsCleJour(today),m:25},{k:'short',d:statsCleJour(today),m:5},{k:'tache',d:statsCleJour(today),id:'test'},{k:'focus',d:statsCleJour(old),m:30}];
    localStorage.setItem(STATS_CLE,JSON.stringify(items)); statsPeindre(); return localStorage.getItem(STATS_CLE);
   });
   assert.match(await page.locator('#statsCartes').innerText(), /Temps de concentration/);
   await page.getByRole('button',{name:'Tout',exact:true}).click();
   await page.getByRole('button',{name:'← Semaine précédente'}).click();
   await page.evaluate(() => StudyplanI18n.choisir('en'));
   assert.equal(await page.getByRole('button',{name:'All time'}).getAttribute('aria-pressed'),'true');
   assert.match(await page.locator('#statsCartes').innerText(), /Focus time/);
   assert.match(await page.locator('#statsSemaine svg[role=img]').getAttribute('aria-label'), /^Focus by day: Mon/);
   assert.match(await page.locator('.stats-semaine-sous').innerText(), /^Week/);
   assert.equal(await page.evaluate(() => localStorage.getItem(STATS_CLE)),journal);
   await page.getByRole('button',{name:'Next week →'}).click();
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.match(await page.locator('#statsSemaine svg[role=img]').getAttribute('aria-label'), /^Concentration par jour : Lun/);
   assert.equal(await page.evaluate(() => localStorage.getItem(STATS_CLE)),journal);
   assert.deepEqual(errors,[]); await page.close();
  }
  console.log('Statistiques FR/EN : OK (320 et 1280 px).');
 } finally { await browser.close(); }
})().catch(e => {console.error(e); process.exitCode=1});
