const assert = require('assert/strict');
const path = require('path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8741/';
(async () => {
 const browser = await chromium.launch({headless: true});
 try {
  for (const width of [320, 390, 540, 768, 1280]) for (const theme of ['clair','sombre']) {
   const context = await browser.newContext({viewport:{width,height:850}, serviceWorkers:'block'});
   const page = await context.newPage(); const errors=[];
   page.on('pageerror', e=>errors.push(String(e)));
   await page.route('**/*', r=>r.request().url().startsWith(base) ? r.continue() : r.abort());
   await page.addInitScript(theme => { window.__STUDYPLAN_E2E=true; localStorage.setItem('studyPlanIB_apparence',theme); }, theme);
   await page.goto(base, {waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__STUDYPLAN_READY && !document.body.classList.contains('booting'), null, {timeout:60000});
   const landing=page.locator('.nav-actions .langue-entete');
   assert.equal(await landing.isVisible(),true);
   assert.equal(await landing.locator('[data-langue-entete="fr"]').getAttribute('aria-pressed'),'true');
   await landing.locator('[data-langue-entete="en"]').click();
   assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');
   assert.equal(await page.evaluate(()=>localStorage.getItem('studyPlanIB_langueChoisie')),'en');
   await page.evaluate(() => {
    document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));
    document.getElementById('planningModal').classList.add('active');
    userName='Awa Nom Très Long Pour Vérifier La Présentation'; document.getElementById('nameInput').value=userName;
    subjects=[]; optionalSubjects=[]; navigateTo('planning');
   });
   const bar=page.locator('#planningModal > header .langue-entete');
   assert.equal(await bar.isVisible(),true);
   assert.equal(await bar.locator('[data-langue-entete="en"]').getAttribute('aria-pressed'),'true');
   const positions = await page.locator('#planningModal > header').evaluate(header => {
    const elements = [header.querySelector('.langue-entete'), header.querySelector('#joursFlamme'), header.querySelector('button[onclick="openSideMenu()"]')];
    const rects=elements.map(e=>e.getBoundingClientRect());
    return {width:document.documentElement.clientWidth, rects:rects.map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom}))};
   });
   for(const r of positions.rects) assert(r.left>=0 && r.right<=positions.width+1, JSON.stringify(positions));
   for(let i=0;i<positions.rects.length;i++) for(let j=i+1;j<positions.rects.length;j++) {
    const a=positions.rects[i],b=positions.rects[j];
    assert(!(a.left<b.right && b.left<a.right && a.top<b.bottom && b.top<a.bottom),JSON.stringify(positions));
   }
   await bar.locator('[data-langue-entete="fr"]').focus(); await page.keyboard.press('Enter');
   assert.equal(await page.evaluate(()=>document.documentElement.lang),'fr');
   assert.equal(await bar.locator('[data-langue-entete="fr"]').getAttribute('aria-pressed'),'true');
   assert.match(await page.locator('#greetingText').innerText(),/Bonjour|Bonsoir|Bon après-midi/);
   await page.evaluate(()=>openSideMenu());
   await page.locator('#sideMenu button[aria-haspopup="dialog"]').click();
   await page.locator('[data-section="langue"]').click();
   assert.equal(await page.locator('[data-langue="fr"]').getAttribute('aria-pressed'),'true');
   await page.locator('[data-langue="en"]').click();
   assert.equal(await bar.locator('[data-langue-entete="en"]').getAttribute('aria-pressed'),'true');
   await page.keyboard.press('Escape');
   await page.reload({waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__STUDYPLAN_READY && !document.body.classList.contains('booting'), null, {timeout:60000});
   assert.equal(await page.evaluate(()=>document.documentElement.lang),'en');
   assert.equal(await page.locator('.nav-actions .langue-entete [data-langue-entete="en"]').getAttribute('aria-pressed'),'true');
   assert.deepEqual(errors,[]);
   console.log('Sélecteur OK',width,theme);
   await context.close();
  }
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exit(1)});
