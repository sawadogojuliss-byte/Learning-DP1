/* Thèmes publics : FR/EN, décor personnel et conservation de la sélection. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8517/';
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
   await page.evaluate(() => {
    document.getElementById('panelPomodoro').classList.add('active');
    StudyplanI18n.choisir('fr'); focusChoisirOnglet('themes'); focusPeindreParametres();
   });
   const info = await page.evaluate(() => {
    const fr = FOCUS_FONDS.map(f => ({id:f.id, name:focusNomFond(f)}));
    const before = {id:FOCUS_FONDS[focusEtat.fond].id, restant:focusEtat.restant};
    StudyplanI18n.choisir('en');
    const en = FOCUS_FONDS.map(f => ({id:f.id, name:focusNomFond(f), mapped:focusNomFond({id:f.id, nom:'__missing__'}) !== '__missing__'}));
    return {fr,en,before,after:{id:FOCUS_FONDS[focusEtat.fond].id, restant:focusEtat.restant}, cats:[...document.querySelectorAll('#focusFiltresFonds button')].map(x=>x.textContent)};
   });
   assert.deepEqual(info.before,info.after);
   assert(info.cats.includes('Flowers')); assert(info.cats.includes('Animated'));
   for (const item of info.en) assert(item.mapped && item.name && !/^video[- ]\d/i.test(item.name), `Missing translation or name: ${item.id}`);
   for (const [id,name] of [['drive-voile-boreal','Northern lights'],['chalet-neige-anime','Snowy chalet'],['video-11','Sunlit forest']]) assert.equal(info.en.find(f=>f.id===id).name,name);
   assert.equal(await page.locator('#focusFiltresFonds').getAttribute('aria-label'),'Theme categories');
   assert.equal(await page.locator('#focusPersonnelBoutonTexte').textContent(),'Choose a photo');
   assert.equal(await page.locator('#focusPersonnelErreurTitre').textContent(),'This photo cannot be used');
   assert.equal(await page.locator('.focus-perso-dialog-conseil').textContent(),'Choose a landscape photo (wider than it is tall), in JPG, PNG or WebP format, up to 10 MB.');
   assert.equal(await page.locator('.focus-perso-dialog-conseil strong').count(),3);
   assert.match(await page.locator('.focus-perso-confidentialite').textContent(),/Saved only on this device/);
   await page.evaluate(() => focusPersonnelAfficherErreur('Cette photo est verticale ou carrée.'));
   assert.equal(await page.locator('#focusPersonnelErreurTexte').textContent(),'This photo is portrait or square.');
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.equal(await page.locator('#focusPersonnelErreurTexte').textContent(),'Cette photo est verticale ou carrée.');
   await page.evaluate(() => { focusPersonnelFermerErreur(); StudyplanI18n.choisir('en'); });
   const png = await page.evaluate(() => { let c=document.createElement('canvas'); c.width=400; c.height=200; c.getContext('2d').fillRect(0,0,400,200); return c.toDataURL('image/png').split(',')[1]; });
   await page.locator('#focusPersonnelFichier').setInputFiles({name:'landscape.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
   await page.waitForFunction(() => typeof focusPersonnelUrl === 'string' && focusPersonnelUrl && !focusPersonnelOccupe);
   assert.equal(await page.locator('#focusPersonnelBoutonTexte').textContent(),'Change photo');
   assert.equal(await page.locator('#focusPersonnelStatut').textContent(),'Your photo is now your background.');
   await page.evaluate(() => StudyplanI18n.choisir('fr'));
   assert.equal(await page.locator('#focusPersonnelBoutonTexte').textContent(),'Changer de photo');
   assert.equal(await page.locator('#focusPersonnelStatut').textContent(),'Ta photo est maintenant utilisée comme décor.');
   assert.equal(await page.evaluate(() => FOCUS_FONDS[focusEtat.fond].id),'personnel-local');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => window.__STUDYPLAN_READY && typeof focusPersonnelUrl === 'string' && focusPersonnelUrl && !focusPersonnelOccupe);
   assert.equal(await page.evaluate(() => FOCUS_FONDS[focusEtat.fond].id),'personnel-local');
   await page.evaluate(() => { StudyplanI18n.choisir('en'); focusPersonnelSupprimer(); });
   await page.waitForFunction(() => !focusPersonnelOccupe && !focusPersonnelUrl);
   assert.equal(await page.locator('#focusPersonnelStatut').textContent(),'Photo deleted from this device.');
   assert.deepEqual(errors,[]); await page.close();
   console.log(`Thèmes FR/EN : noms, photo personnelle et conservation à ${width} px`);
  }
 } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
