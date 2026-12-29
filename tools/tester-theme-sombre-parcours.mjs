/* Parcours de surfaces nocturnes et pages légales ; données uniquement fictives. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM?null:require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(a=>a!=='--single-process')}:{});
const pages=['contextModal','classeModal','objectivesModal','subjectsModal','transportModal','carConfigModal','motoConfigModal','habitsModal','emploiModal','sleepModal','screenTimeModal','freeTimeModal','activitiesModal','planningModal','panelAdmin','panelRetours','panelQuestions','panelEmplois','panelAnnonce','panelTutoriel','panelSeances','panelExercices','panelDevoirs','panelEEia','panelSoutien','panelFeedback','panelAide','panelLegende','panelFeries'];
try { for(const width of [320,1280]) {
 const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;localStorage.setItem('studyPlanIB_apparence','sombre')});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
 // Laisser finir les chargements initiaux avant d'injecter les données fictives.
 await page.waitForTimeout(600);
 for(const id of pages){
  const result=await page.evaluate(id=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));const el=document.getElementById(id);if(!el)return null;el.classList.add('active');return {theme:document.documentElement.dataset.apparence,bg:getComputedStyle(el).backgroundColor}},id);
  assert.ok(result,`Page absente : ${id}`);assert.equal(result.theme,'sombre');
  const rgb=result.bg.match(/\d+/g)?.slice(0,3).map(Number);assert.ok(rgb&&Math.max(...rgb)<100,`${id}: ${result.bg}`);
 }
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('classeModal').classList.add('active');ibYear='DP1';renderClasse()});
 assert.equal(await page.locator('#classeChoices button').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(40, 84, 60)');
 assert.equal(await page.locator('#classeChoices button').first().locator('span span').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(4, 120, 87)');
 await page.evaluate(()=>{document.getElementById('classeModal').classList.remove('active');document.getElementById('panelEEia').classList.add('active');subjects=[];optionalSubjects=[];memoirLevel='plan';memoirPlan=[{id:'fictif',text:'Recherche personnelle',done:false}];renderEEia(true)});
 assert.equal(await page.locator('#panelEEia .eeia-carte').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(24, 48, 37)');
 await page.locator('#eeIn-memoir--1').fill('Brouillon fictif');const draft=await page.locator('#eeIn-memoir--1').inputValue();
 await page.evaluate(()=>{document.querySelector('#sideMenu button[aria-haspopup=dialog]').click()});
 assert.equal(await page.locator('.parametres-navigation').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 38, 28)');
 await page.locator('.parametres-fermer').evaluate(e=>e.click());assert.equal(await page.locator('#eeIn-memoir--1').inputValue(),draft);
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('screenTimeModal').classList.add('active');renderScreenTime()});
 const summary=await page.locator('#weeklySummary > div:nth-child(2) > div').first().evaluate(e=>getComputedStyle(e).backgroundColor);assert.equal(summary,'rgb(40, 92, 64)');
 await page.locator('#phoneDaysGrid button').first().click();await page.locator('#phoneDaysGrid button').first().click();
 await page.evaluate(()=>{document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));navigateTo('pomodoro')});
 assert.equal(await page.locator('#panelPomodoro').evaluate(e=>e.classList.contains('active')),true);assert.ok(await page.locator('#panelPomodoro .focus-page').count()>0,'minuteur et thèmes conservés');
 assert.deepEqual(errors,[]);await context.close();
 const legal=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});const lp=await legal.newPage();
 await lp.addInitScript(()=>localStorage.setItem('studyPlanIB_apparence','sombre'));
 for(const file of ['conditions.html','confidentialite.html']){await lp.goto(site+file);assert.equal(await lp.locator('html').getAttribute('data-apparence'),'sombre');assert.equal(await lp.locator('body').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(13, 27, 22)');assert.ok(await lp.locator('main a').count()>0)}
 await legal.close();const light=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});const lightPage=await light.newPage();await lightPage.goto(site+'conditions.html');assert.notEqual(await lightPage.locator('html').getAttribute('data-apparence'),'sombre');assert.equal(await lightPage.locator('body').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(248, 250, 252)');await light.close();
 console.log(`Parcours sombres et pages légales : ${width} px`);
}} finally {await browser.close()}
