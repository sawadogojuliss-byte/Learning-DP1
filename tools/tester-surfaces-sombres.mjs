/* Surfaces représentatives et navigation, sans compte ni données réelles. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM?null:require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
try { for(const width of [320,1280]) {
 const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'}),page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
 await page.evaluate(()=>document.documentElement.dataset.apparence='sombre');
 assert.equal(await page.locator('.footer-desc').evaluate(e=>getComputedStyle(e).color),'rgb(187, 209, 194)');
 assert.equal(await page.locator('.welcome-badge').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(35, 73, 54)');
 if(width===320){const boxes=await Promise.all(['.carousel-nav-next','.carousel-slide.active .slide-desc'].map(sel=>page.locator(sel).boundingBox()));assert.ok(boxes[0].y>=boxes[1].y+boxes[1].height,'Le bouton du carrousel masque son texte');}
 await page.locator('.carousel-nav-next').click();await page.waitForFunction(()=>document.querySelector('.carousel-slide.active')?.dataset.index==='1');
 const surfaces=[['planningModal','#planningModal'],['emploiModal','#emploiModal .routine-list-card'],['panelEmplois','#panelEmplois'],['panelExercices','#panelExercices .ed-card'],['panelDevoirs','#panelDevoirs .dd-tabs'],['panelAide','#panelAide .care-card'],['panelLegende','#panelLegende .legend-card'],['panelFeries','#panelFeries .holiday-calendar'],['panelSoutien','#panelSoutien .mood-btn']];
 for(const [id,selector] of surfaces){
  await page.evaluate(id=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById(id).classList.add('active');document.documentElement.dataset.apparence='sombre';},id);
  const style=await page.locator(selector).first().evaluate(el=>{let c=getComputedStyle(el);return {background:c.backgroundColor,image:c.backgroundImage}});
  const values=style.background.match(/\d+/g)?.map(Number)||[];
  assert.ok(values.length>=3&&Math.max(...values.slice(0,3))<150,`${id} : fond ${style.background}`);
  assert.ok(!/rgb\(\s*25[0-5],\s*25[0-5],\s*25[0-5]\)/.test(style.image),`${id} : dégradé ${style.image}`);
 }
 // Les états générés après sélection ne doivent pas revenir au blanc.
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('emploiModal').classList.add('active');emploiRendre()});
 const empty=page.locator('#emploiModal .emploi-vide');if(await empty.count()){assert.equal(await empty.first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 39, 28)');}
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelSoutien').classList.add('active');initSoutien()});
 for(const mood of await page.locator('#panelSoutien .mood-btn').evaluateAll(items=>items.map(e=>e.dataset.mood))){
  await page.evaluate(m=>selectMood(m),mood);
  assert.equal(await page.locator('#panelSoutien [data-mood="'+mood+'"]').getAttribute('aria-pressed'),'true');
  const card=await page.locator('#encouragementCard').evaluate(e=>({image:getComputedStyle(e).backgroundImage,heading:getComputedStyle(e.querySelector('h3')).color}));
  assert.ok(card.image.includes('33, 74, 55'),mood+': '+card.image);assert.equal(card.heading,'rgb(229, 247, 235)');
 }
 const quote=await page.locator('#quoteText').textContent();await page.evaluate(()=>document.documentElement.dataset.apparence='clair');
 assert.equal(await page.locator('#quoteText').textContent(),quote);assert.ok(!(await page.locator('#encouragementCard').evaluate(e=>getComputedStyle(e).backgroundImage)).includes('33, 74, 55'));
 await page.evaluate(()=>document.documentElement.dataset.apparence='sombre');
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelFeries').classList.add('active');renderHolidays()});
 await page.locator('.holiday-day:not(:disabled)').first().click();assert.equal(await page.locator('.holiday-date-card').count(),1);
 const holiday=await page.locator('.holiday-date-card').evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(holiday,'rgb(24, 48, 37)');
 await page.locator('.holiday-choice[data-holiday-mode="free"]').click();assert.equal(await page.locator('.holiday-choice[data-holiday-mode="free"]').getAttribute('aria-pressed'),'true');
 await page.locator('.holiday-day[aria-pressed="true"]').click();assert.equal(await page.locator('.holiday-date-card').count(),0);
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');openAddModal()});
 const eventCards=page.locator('#eventsContainer [data-v3-idx]');
 if(await eventCards.count()){assert.equal(await eventCards.first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(27, 57, 43)');assert.equal(await eventCards.first().locator('h3').evaluate(e=>getComputedStyle(e).color),'rgb(225, 242, 230)');}
 assert.equal(await page.locator('#addEventModal').isVisible(),true);
 const sheet=await page.locator('#addEventModal .add-sheet').evaluate(el=>getComputedStyle(el).backgroundImage);assert.ok(!sheet.includes('251, 252, 251'),sheet);
 await page.locator('#addEventModal .add-choice').last().click();assert.equal(await page.locator('#addStep2Activite').isVisible(),true);
 await page.locator('#addStep2Activite .add-back').click();await page.locator('#addEventModal .add-close').click();assert.equal(await page.locator('#addEventModal').isVisible(),false);
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelExercices').classList.add('active')});
 await page.locator('#tabPlanifier').click();assert.equal(await page.locator('#tabPlanifier').getAttribute('aria-selected'),'true');
 await page.locator('#tabAjouter').click();await page.locator('#exoTextInput').fill('Brouillon fictif');
 await page.evaluate(()=>{document.documentElement.dataset.apparence='clair'});assert.equal(await page.locator('#exoTextInput').inputValue(),'Brouillon fictif');
 const light=await page.locator('#panelExercices .ed-card').first().evaluate(el=>getComputedStyle(el).backgroundColor);assert.equal(light,'rgb(255, 255, 255)');
 assert.deepEqual(errors,[]);await context.close();console.log(`Surfaces sombres, onglets et retour au clair : ${width} px`);
}} finally { await browser.close() }
