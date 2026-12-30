/* Réglages Minuteur et formulaire Salon : textes FR/EN et brouillons conservés. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8519/';
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  for (const width of [320,1280]) {
   const page = await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}), errors=[];
   page.on('pageerror', e => errors.push(e.message));
   await page.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
   await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
   await page.goto(site,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
   await page.evaluate(() => {
    document.getElementById('panelPomodoro').classList.add('active');
    document.getElementById('focusPage').hidden=false;
    document.getElementById('focusReglages').hidden=false;
    StudyplanI18n.choisir('fr'); focusChoisirOnglet('minuteur');
    focusEtat.restant=123; focusMessageReglage('Notifications activées.');
   });
   await page.locator('#focusDureeFocus').fill('37');
   await page.evaluate(() => {document.getElementById('focusDureeFocus').focus(); StudyplanI18n.choisir('en');});
   assert.equal(await page.locator('#focusDureeFocus').inputValue(),'37');
   assert.equal(await page.evaluate(() => document.activeElement.id),'focusDureeFocus');
   assert.equal(await page.locator('#focusSeancesQuestion').textContent(),'How many sessions would you like to do?');
   assert.equal(await page.locator('[onclick="focusAjusterSeances(-1)"]').getAttribute('aria-label'),'One fewer session');
   assert.equal(await page.locator('#focusStatutReglage').textContent(),'Notifications enabled.');
   assert.match(await page.locator('[data-page=minuteur]').textContent(),/Start focus automatically after a manual break/);
   assert.equal(await page.evaluate(() => focusEtat.restant),123);
   await page.evaluate(() => {StudyplanI18n.choisir('fr'); focusChoisirOnglet('salon');});
   await page.locator('#salonNom').fill('Révisions de Zoé');
   await page.locator('[name=salonPartage][value=theme]').check();
   await page.locator('[name=salonPartage][value=citations]').check();
   await page.evaluate(() => StudyplanI18n.choisir('en'));
   assert.equal(await page.locator('#salonNom').inputValue(),'Révisions de Zoé');
   assert.equal(await page.locator('#salonNom').getAttribute('placeholder'),'e.g. Maths revision');
   assert.equal(await page.locator('#salonFormTitre').textContent(),'Create a room');
   assert.match(await page.locator('#salonSelectionResume').textContent(),/2 additional items shared/);
   assert.equal(await page.locator('[name=salonPartage]:checked').count(),2);
   assert.match(await page.locator('[data-page=salon]').textContent(),/Personal images stay on your device/);
   assert.equal(await page.locator('#salonBtnMicro').getAttribute('aria-label'),'Turn on microphone');
   assert.equal(await page.locator('#salonChatTexte').getAttribute('placeholder'),'Write a message…');
   assert.equal(await page.locator('[data-page=voix] legend').textContent(),'Choose your voice');
   assert.match(await page.locator('[data-page=voix]').textContent(),/Feminine voice/);
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.match(await page.locator('#salonSelectionResume').textContent(),/2 éléments partagés/);
   assert.equal(await page.locator('#salonNom').inputValue(),'Révisions de Zoé');
   assert.deepEqual(errors,[]); await page.close();
   console.log(`Réglages Minuteur et formulaire Salon FR/EN à ${width} px : brouillons, choix et minuteur préservés`);
  }
 } finally { await browser.close(); }
})().catch(e => {console.error(e);process.exitCode=1});
