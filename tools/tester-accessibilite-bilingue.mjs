// Validation locale des libellés générés et du clavier, sans compte réel.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire((process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules')+'/package.json');
const {chromium}=require('playwright');
const site=process.env.STUDY_SITE||'http://127.0.0.1:8557/';
const browser=await chromium.launch({headless:true});
try {
 for (const width of [320,1280]) {
  const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
  const before=await page.evaluate(()=>{
   StudyplanI18n.choisir('fr');
   let b=document.querySelector('[onclick="adjustSleepHours(\'weekday\', -1)"]');
   return {label:b.getAttribute('aria-label'), score:document.querySelector('[onclick="adjustScore(1)"]').getAttribute('aria-label')};
  });
  assert.equal(before.label,'Réduire la durée de sommeil en semaine');
  assert.equal(before.score,'Augmenter l’objectif IB');
  await page.evaluate(()=>StudyplanI18n.choisir('en'));
  assert.equal(await page.locator('[onclick="adjustSleepHours(\'weekday\', -1)"]').getAttribute('aria-label'),'Decrease sleep duration on weekdays');
  assert.equal(await page.locator('[onclick="adjustScore(1)"]').getAttribute('aria-label'),'Increase IB target');
  const dynamic=await page.evaluate(()=>{
   const b=document.createElement('button');b.id='test-accessibility-generated';b.textContent='+';b.setAttribute('onclick','adjustEditDuration(15)');document.getElementById('app-pages').appendChild(b);return true;
  });
  assert.ok(dynamic); await page.waitForFunction(()=>document.getElementById('test-accessibility-generated').getAttribute('aria-label'));
  assert.equal(await page.locator('#test-accessibility-generated').getAttribute('aria-label'),'Increase time slot duration');
  await page.evaluate(()=>StudyplanI18n.choisir('fr'));
  assert.equal(await page.locator('#test-accessibility-generated').getAttribute('aria-label'),'Augmenter la durée du créneau');
  await page.evaluate(()=>{
   StudyplanI18n.choisir('en');document.querySelectorAll('.context-modal.active,.app-panel.active').forEach(e=>e.classList.remove('active'));
   const dialog=document.createElement('div');dialog.id='test-dialog';dialog.setAttribute('role','dialog');dialog.style.cssText='position:fixed;inset:10px;background:white;z-index:9999';
   const b=document.createElement('button');b.textContent='Close';b.onclick=()=>dialog.remove();dialog.appendChild(b);document.getElementById('app-pages').appendChild(dialog);
  });
  await page.waitForFunction(()=>document.getElementById('test-dialog').contains(document.activeElement));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#test-dialog').count(),0);
  assert.deepEqual(errors,[]);await page.close();console.log('Accessibilité FR/EN : libellés et Échap vérifiés à '+width+' px');
 }
} finally {await browser.close();}
