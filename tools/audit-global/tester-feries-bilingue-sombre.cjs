/* Vérifie les deux fragments du titre et la conservation du thème et du calendrier. */
const assert = require('node:assert/strict'), path = require('node:path');
const root = process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules';
const {chromium} = require(path.join(root, 'playwright'));
const portable = process.env.STUDY_PLAYWRIGHT_SYSTEM || process.env.STUDY_CHROMIUM_PATH ? null : require(path.join(root, '@sparticuz/chromium')).default;
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
 const browser = await chromium.launch(process.env.STUDY_CHROMIUM_PATH ? {executablePath:process.env.STUDY_CHROMIUM_PATH,args:['--no-sandbox']} : portable ? {executablePath: await portable.executablePath(), args: portable.args.filter(x => x !== '--single-process')} : {headless:true});
 try {
  for (const width of [320, 1280]) {
   const context = await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'}), page = await context.newPage(), errors=[];
   page.on('pageerror', e => errors.push(e.message));
   await page.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
   await page.addInitScript(() => {window.__STUDYPLAN_E2E=true; localStorage.setItem('studyPlanIB_apparence','sombre');});
   await page.goto(site,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'), null, {timeout:60000});
   await page.evaluate(() => {document.documentElement.dataset.apparence='sombre'; navigateTo('feries'); StudyplanI18n.choisir('en');});
   const titre=page.locator('#panelFeries .holiday-hero-copy strong');
   assert.equal((await titre.innerText()).replace(/\s+/g,' ').trim(), 'Every day has its own rhythm.');
   assert.equal(await titre.locator('br').count(), 1);
   const fond=await page.locator('#panelFeries .holiday-calendar').evaluate(e=>getComputedStyle(e).backgroundColor);
   const rgb=fond.match(/\d+/g).map(Number); assert.ok(rgb.slice(0,3).every(x=>x<150), 'Calendrier clair en mode sombre : '+fond);
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.equal((await titre.innerText()).replace(/\s+/g,' ').trim(), 'À chaque journée son rythme.');
   assert.equal(await page.locator('#panelFeries .holiday-calendar').evaluate(e=>getComputedStyle(e).backgroundColor),fond);
   await page.evaluate(() => {document.getElementById('panelFeries').classList.remove('active'); document.getElementById('activitiesModal').classList.add('active'); StudyplanI18n.choisir('en');});
   const activity = page.locator('#customActivityInput');
   assert.equal(await activity.getAttribute('placeholder'), 'Other activity...');
   assert.equal(await activity.getAttribute('aria-label'), 'Other activity...');
   const champFond = await activity.evaluate(e => getComputedStyle(e).backgroundColor);
   assert.ok(champFond.match(/\d+/g).slice(0,3).map(Number).every(x => x < 150), 'Champ clair en mode sombre : '+champFond);
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.equal(await activity.getAttribute('aria-label'), 'Autre activité...');
   assert.deepEqual(errors, []); await context.close(); console.log('Jours fériés et activités : bilingue et sombre OK', width);
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
