// Vérification locale : aucune donnée d'élève ni service externe.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const site=process.env.STUDY_SITE||'http://127.0.0.1:8557/';
const browser=await chromium.launch({headless:true});
try {for(const width of [320,1280]) {
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;localStorage.setItem('studyPlanIB_apparence','sombre');});
 await page.goto(site,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 await page.evaluate(()=>{
  document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));
  StudyplanI18n.choisir('fr'); subjects=[{name:'Biologie',icon:'📚',level:'HL'}];optionalSubjects=[];
  devoirsEcrireStore({bac:null,bacDemande:0,devoirs:[{id:'d1',matiere:'Mon projet personnel',date:'2099-04-12',debut:'08:00',fin:'10:00',seances:2}],examens:[]},{brut:true});
  document.getElementById('panelDevoirs').classList.add('active');devoirsRendre();devoirsEditer('devoirs','d1');
 });
 const devoir=page.locator('#devoirsEditMatiere');await devoir.fill('Brouillon personnel');await devoir.focus();
 const initial=await page.evaluate(()=>localStorage.getItem(DEVOIRS_CLE));
 const dlg=page.locator('#devoirsEditionModal .devoirs-dialogue');
 assert.equal(await dlg.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(23, 49, 38)');
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.equal(await devoir.inputValue(),'Brouillon personnel');
 assert.equal(await devoir.evaluate(e=>document.activeElement===e),true);
 assert.equal(await page.evaluate(()=>localStorage.getItem(DEVOIRS_CLE)),initial);
 assert.match(await dlg.textContent(),/Edit assignment/);
 await page.locator('#devoirsEditAnnuler').click();
 await page.evaluate(()=>{document.getElementById('panelDevoirs').classList.remove('active');showEmploiPage('section');emploiRendre();});
 await page.locator('#emploiManuelNom').fill('Brouillon de cours');
 const form=page.locator('#emploiManuelNom');
 assert.notEqual(await form.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
 await page.evaluate(()=>StudyplanI18n.choisir('fr'));assert.equal(await form.inputValue(),'Brouillon de cours');
 await page.evaluate(()=>StudyplanI18n.choisir('en'));assert.equal(await form.inputValue(),'Brouillon de cours');
 assert.equal(await page.locator('#emploiAjouterBouton').textContent(),'Add class');
 await page.evaluate(()=>{
  document.getElementById('emploiModal').classList.remove('active');document.getElementById('panelEEia').classList.add('active');
  // Isoler ce test du dialogue de suivi déclenché selon l'heure du runner.
  eeSuiviPlanning=()=>{};window.__profilComplet=false;eeVus={};eeDemandes={};memoirLevel='plan';memoirPlan=[{id:'p1',text:'Texte personnel',done:false}];StudyplanI18n.choisir('fr');renderEEia(true);
 });
 const progress=page.locator('#eeiaBody .eeia-progress').first();
 assert.equal(await progress.getAttribute('aria-label'),'Avancement du plan');
 const input=page.locator('#eeIn-memoir--1');await input.fill('Mon brouillon privé');await input.focus();
 await page.evaluate(()=>planningActualiser());
 assert.equal(await input.inputValue(),'Mon brouillon privé');
 assert.equal(await input.evaluate(e=>document.activeElement===e),true);
 const before=await page.evaluate(()=>memoirPlan.map(({id,text,done})=>({id,text,done})));
 assert.notEqual(await page.locator('#eeiaBody .eeia-carte').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.equal(await page.locator('#eeiaBody .eeia-progress').first().getAttribute('aria-label'),'Outline progress');
 assert.equal(await input.inputValue(),'Mon brouillon privé');assert.equal(await input.evaluate(e=>document.activeElement===e),true);
 assert.deepEqual(await page.evaluate(()=>memoirPlan.map(({id,text,done})=>({id,text,done}))),before);
 await page.evaluate(()=>StudyplanI18n.choisir('fr'));
 assert.equal(await page.locator('#eeiaBody .eeia-progress').first().getAttribute('aria-label'),'Avancement du plan');
 assert.equal(await input.inputValue(),'Mon brouillon privé');
 assert.deepEqual(errors,[]);await page.close();console.log('Devoirs, emploi et EE/IA FR/EN sombre : '+width+' px');
}}finally{await browser.close();}
