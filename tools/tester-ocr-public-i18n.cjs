/* OCR du site assemblé : documents fictifs, sans accès externe. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8510/';
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  const page = await browser.newPage({serviceWorkers:'block'}), errors=[];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
  await page.goto(base, {waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
  const textes = await page.evaluate(async () => {
   async function faire(texte) {
    const c=document.createElement('canvas'); c.width=1800; c.height=300;
    const ctx=c.getContext('2d'); ctx.fillStyle='white'; ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle='black'; ctx.font='48px Arial'; ctx.fillText(texte,30,90); ctx.fillText('09:00 - 10:00',30,180);
    const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
    return devoirsOcrImage(new File([blob],'test.png',{type:'image/png'}),()=>{});
   }
   return [await faire('Physics 5 December 2028'), await faire('Physique 5 décembre 2028')];
  });
  assert.match(textes[0], /Physics/i); assert.match(textes[0], /December/i);
  assert.match(textes[1], /Physique/i); assert.match(textes[1], /décembre|decembre/i);
  assert.deepEqual(errors, []);
  console.log('Modèles OCR publics : images fictives française et anglaise reconnues.');
 } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
