'use strict';
// Transport et identité fictifs : aucun message ni séance ne sont créés en production.
const assert=require('node:assert/strict');
const {chromium}=require((process.env.STUDY_TEST_MODULES || '/home/user/studio-test/node_modules')+'/playwright');
const base=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
(async()=>{const browser=await chromium.launch(process.env.STUDY_PLAYWRIGHT_SYSTEM?{headless:true}:{executablePath:process.env.STUDY_CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
try {for(const width of [320,1280]){
 const page=await browser.newPage({viewport:{width,height:800}});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.setContent('<header><span id="joursFlamme"></span></header><div><button id="salonCreer">Create</button></div>');
 await page.evaluate(()=>{
  window.language='fr';window.StudyplanI18n={langue:()=>window.language};window.__requests=[];
  const user={uid:'fake',isAnonymous:false,providerData:[{providerId:'google.com'}],getIdToken:async()=> 'fake'};
  window.firebase={auth:()=>({currentUser:user,onAuthStateChanged:cb=>cb(user)})};
  window.fetch=async(url,opt)=>{if(url==='data/salons-planifies.json')return {ok:true,json:async()=>({url:'https://script.google.com/macros/s/AKfycbyj9XN-o0AJa34uk7e98ZTcVNGovwWVcZSeKIitj9iOGPQmjnCCd3_hwApgJXlYAmAqjA/exec'})};const body=JSON.parse(opt.body);window.__requests.push(body);if(window.__failMembers && body.actionSalons==='membres')return {ok:true,json:async()=>({success:false,error:'annuaire-indisponible'})};return {ok:true,json:async()=>({success:true,resultat:body.actionSalons==='membres'?{eleves:[{id:'a',nom:'Élève personnel',classe:'DP1'}]}:body.actionSalons==='liste'?{salons:[],historique:[]}:{}})}};
 });
 const script=await (await page.request.get(base+'js/pages/salons-planifies.js')).text();await page.addScriptTag({content:script});
 await page.click('#salonsPlanifiesOuvrir');await page.waitForSelector('#salonsPlanifiesForm:not([hidden])');
 // Validation affichée puis traduite sans soumettre au transport.
 await page.evaluate(()=>document.getElementById('salonsPlanifiesForm').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true})));
 assert.match(await page.locator('#salonsPlanifiesStatut').textContent(),/Choisis un nom et une date/);
 await page.fill('#salonsPlanifiesNom','Révisions personnelles');await page.check('input[name=salonsInvite]');
 await page.evaluate(()=>{window.language='en';document.dispatchEvent(new Event('studyplan:langue'));});
 assert.match(await page.locator('#salonsPlanifiesStatut').textContent(),/Choose a name and a date/);
 assert.match(await page.locator('#salonsPlanifiesOuvrir').innerText(),/Schedule a session/);
 assert.equal(await page.locator('label[for=salonsPlanifiesNom]').innerText(),'01 Session name');
 assert.equal(await page.locator('#salonsPlanifiesNom').inputValue(),'Révisions personnelles');
 assert.equal(await page.locator('#salonsPlanifiesSelection').innerText(),'1 / 20 selected');
 assert.equal(await page.locator('input[name=salonsInvite]').isChecked(),true);
 assert.equal(await page.locator('#salonsPlanifiesChoix button').getAttribute('aria-label'),'Remove Élève personnel from the session');
 await page.fill('#salonsPlanifiesRecherche','absent');assert.equal(await page.locator('#salonsPlanifiesResultats').innerText(),'0 classmate found');
 await page.evaluate(()=>{window.language='fr';document.dispatchEvent(new Event('studyplan:langue'));});
 assert.match(await page.locator('#salonsPlanifiesStatut').textContent(),/Choisis un nom et une date/);
 assert.equal(await page.locator('#salonsPlanifiesNom').inputValue(),'Révisions personnelles');
 assert.equal(await page.locator('#salonsPlanifiesSelection').innerText(),'1 / 20 sélectionné');assert.equal(await page.locator('input[name=salonsInvite]').isChecked(),true);
 await page.evaluate(()=>{window.__failMembers=true;});
 await page.click('#salonsPlanifiesOuvrir');
 await page.waitForFunction(()=>document.getElementById('salonsPlanifiesStatut').textContent.includes('Impossible de charger l’annuaire'));
 const nombre=await page.evaluate(()=>window.__requests.length);
 await page.evaluate(()=>{window.language='en';document.dispatchEvent(new Event('studyplan:langue'));});
 assert.match(await page.locator('#salonsPlanifiesStatut').textContent(),/Unable to load the directory/);
 assert.equal(await page.evaluate(()=>window.__requests.length),nombre,'la traduction ne relance aucune requête');
 assert.equal(await page.locator('#salonsPlanifiesNom').inputValue(),'Révisions personnelles');
 assert.deepEqual(errors,[]);await page.close();console.log('Planification FR/EN et données conservées : '+width+' px');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
