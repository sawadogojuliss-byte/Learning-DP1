/* Données et comptes fictifs : aucune lecture, écriture ou suppression réelle. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM?null:require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
try { for(const width of [320,1280]) {
 const context=await browser.newContext({viewport:{width,height:850}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
 await page.evaluate(()=>{
  window.boiteEstAdmin=()=>true;window.__deletes=[];window.boiteSupprimerEmploi=ids=>__deletes.push(ids);window.__reads=0;window.boiteChargerListes=()=>{__reads++;return Promise.resolve(boiteListesCache)};
  document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelEmplois').classList.add('active');
  window.__fixture={type:'emploi',id:'record',docId:'test',docColl:'emplois_du_temps',at:'2026-01-02T10:00:00Z',nom:'Awa <Confidentiel>',firebaseUid:'fake',classe:'DP1 personnel',complet:1,matieres:['math'],jours:[{j:'Lundi',s:[{d:'08:00',f:'09:00',t:'Cours personnel <privé>'}]},{j:'Mardi',s:[]}]};
  boiteListesCache={emplois:[__fixture],emploisVersions:[__fixture],questions:[],feedbacks:[],flammesComptes:{fake:{nombre:3}}};
  boiteBrancherAdmin();boiteRendreEmplois(boiteListesCache);
 });
 await page.locator('#emploisFiltre').fill('Awa');
 // Mesurer la bascule dans la même tâche : la surveillance périodique de
 // l'administration peut autrement lancer sa propre lecture entre deux appels.
 assert.equal(await page.evaluate(()=>{__reads=0;StudyplanI18n.choisir('en');return __reads}),0);
 assert.equal(await page.locator('#emploisFiltre').inputValue(),'Awa');assert.match(await page.locator('#emploisDetail').textContent(),/PRIVATE TIMETABLE · ADMIN VIEW/);assert.match(await page.locator('#emploisDetail').textContent(),/Cours personnel <privé>/);assert.equal(await page.locator('#emploisDetail privé').count(),0);
 assert.match(await page.locator('#emploisStatut').textContent(),/1 person · 1 timetable received/);assert.match(await page.locator('.emploi-atelier-flamme').getAttribute('aria-label'),/3 days streak/);
 assert.equal(await page.locator('[data-emploi-jour="Lundi"]').textContent(),'Monday');assert.equal(await page.locator('[data-emploi-supprimer-demande]').textContent(),'Delete timetable');
 await page.locator('.emploi-atelier-historique summary').click();assert.equal(await page.locator('.emploi-atelier-historique').evaluate(e=>e.open),true);
 await page.evaluate(()=>document.documentElement.dataset.apparence='sombre');
 assert.equal(await page.locator('[data-emploi-supprimer-demande]').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(71, 48, 45)');
 await page.locator('[data-emploi-supprimer-demande]').click();
 assert.equal(await page.locator('p:has(+ [data-emploi-confirmer])').evaluate(e=>getComputedStyle(e).color),'rgb(255, 224, 216)');
 await page.locator('[data-emploi-annuler]').focus();
 await page.evaluate(()=>StudyplanI18n.choisir('fr'));assert.equal(await page.locator('[data-emploi-annuler]').textContent(),'Annuler');assert.equal(await page.locator('[data-emploi-annuler]').evaluate(e=>document.activeElement===e),true);assert.equal(await page.locator('.emploi-atelier-historique').evaluate(e=>e.open),true);assert.equal(await page.evaluate(()=>__deletes.length),0);
 await page.locator('[data-emploi-annuler]').click();assert.equal(await page.evaluate(()=>__deletes.length),0);await page.locator('[data-emploi-version="0"]').click();assert.match(await page.locator('#emploisDetail').textContent(),/Version archivée/);
 await page.evaluate(()=>StudyplanI18n.choisir('en'));assert.match(await page.locator('#emploisDetail').textContent(),/Archived version/);
 await page.locator('[data-emploi-supprimer-demande]').click();assert.match(await page.locator('#emploisDetail').textContent(),/Permanently delete this timetable/);assert.equal(await page.evaluate(()=>__deletes.length),0);
 await page.locator('[data-emploi-confirmer]').click();assert.deepEqual(await page.evaluate(()=>__deletes),[['emplois_du_temps/test']]);
 await page.evaluate(()=>{window.__deletes=[];window.boiteEstAdmin=()=>false});const blocked=await page.evaluate(()=>boiteBoutonSupprimerSemaine(__fixture,true,'badge'));assert.doesNotMatch(blocked,/data-emploi-supprimer/);assert.equal(await page.evaluate(()=>__deletes.length),0);await page.evaluate(()=>window.boiteEstAdmin=()=>true);
 await page.locator('#emploisFiltre').fill('aucun résultat');assert.match(await page.locator('#emploisListe').textContent(),/No students match/);
 await page.evaluate(()=>{boiteListesCache={emplois:[],emploisVersions:[],questions:[],feedbacks:[],personnesMessages:[],partiel:true};document.getElementById('emploisFiltre').value='';boiteRendreEmplois(boiteListesCache)});assert.match(await page.locator('#emploisListe').textContent(),/Incomplete data/);assert.match(await page.locator('#emploisStatut').textContent(),/some records may be missing/);
 await page.evaluate(()=>{boiteListesCache.reconnecter=true;boiteRendreEmplois(boiteListesCache)});assert.match(await page.locator('#emploisListe').textContent(),/Reconnect your admin account/);
 assert.deepEqual(errors,[]);await context.close();console.log(`Emplois admin FR/EN : données, filtres, archives et confirmations à ${width} px`);
}}finally{await browser.close()}
