/* Calendrier admin fictif : lecture seule, données personnelles inchangées. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM?null:require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
try{for(const width of [320,1280]){
 const context=await browser.newContext({viewport:{width,height:850}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
 await page.evaluate(()=>{window.boiteEstAdmin=()=>true;window.boiteChargerListes=()=>new Promise(()=>{});boiteListesCache=null;document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelEmplois').classList.add('active');document.getElementById('emploisDetail').innerHTML=boiteCalendrierAtelier({jours:[{j:'Lundi',s:[{d:'08:00',f:'09:00',t:'Cours personnel <privé>'}]},{j:'Mardi',s:[]}]});});
 const grid=page.locator('.emploi-atelier-calendrier-scroll');await grid.focus();await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.equal(await grid.getAttribute('aria-label'),'Weekly timetable, horizontally scrollable');assert.equal(await page.locator('[data-emploi-jour="Lundi"]').textContent(),'Monday');assert.equal(await page.locator('[data-emploi-jour="Mercredi"]').textContent(),'Wednesday');
 assert.equal(await page.locator('[data-emploi-vide="aucun"]').textContent(),'No time slots received.');assert.equal(await page.locator('[data-emploi-vide="non-transmis"]').first().textContent(),'Day not included in this version.');
 assert.match(await grid.textContent(),/Cours personnel <privé>/);assert.equal(await grid.locator('privé').count(),0);assert.equal(await grid.evaluate(e=>document.activeElement===e),true);
 await page.evaluate(()=>{boiteListesCache=null;StudyplanI18n.choisir('fr')});assert.equal(await page.locator('[data-emploi-jour="Lundi"]').textContent(),'Lundi');assert.match(await grid.textContent(),/Aucun créneau reçu/);
 assert.deepEqual(errors,[]);await context.close();console.log(`Calendrier admin FR/EN lecture seule à ${width} px`);
}}finally{await browser.close()}
