/* Conflits et import publics : anglais/français, annulation et conservation. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules','playwright'));
const site=process.env.STUDY_SITE||'http://127.0.0.1:8511/';
(async()=>{const browser=await chromium.launch({headless:true});try{
for(const width of [320,1280]){
 const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 await page.evaluate(()=>{localStorage.clear();StudyplanI18n.choisir('en');document.getElementById('planningModal').classList.add('active');navigateTo('planning');selectedDay=0;planningDecalageSemaine=0;selectedActivities=[{name:'Sport',icon:'⚽',days:[0],sameTime:true,startTime:'18:00',endTime:'19:00'}];customEvents=[];weekdayWakeup='06:00';weekdaySleepHours=8;emploiFige=null;document.getElementById('activityNameInput').value='Reading';document.getElementById('activityStartInput').value='18:15';document.getElementById('activityEndInput').value='18:45';confirmAddActivity()});
 const popup=page.locator('#chevauchementPopup');await page.evaluate(()=>document.documentElement.dataset.apparence='sombre');assert.equal(await popup.locator('.chev-dialogue').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(23, 49, 38)');assert.match(await popup.locator('[data-remplacer]').innerText(),/Remove.*Sport/);await popup.locator('[data-remplacer]').click();await popup.locator('#chevListeRetraits input').check();assert.equal(await popup.locator('.chev-retrait').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(73, 57, 31)');const before=await page.evaluate(()=>JSON.stringify(customEvents));await popup.locator('[data-continuer]').click();assert.match(await popup.locator('#chevauchementApercu').innerText(),/Removed from the schedule/);assert.equal(await page.evaluate(()=>JSON.stringify(customEvents)),before);await popup.locator('#chevauchementApercu [data-annuler]').click();assert.equal(await page.evaluate(()=>JSON.stringify(customEvents)),before);
 // A protected class requires an explicit second consent, even in English.
 await page.evaluate(()=>{
  customEvents=[];selectedActivities=[];window.__testSaves=0;window.__testEvents=[{id:'school1',title:'Cours',type:'school',startTime:'18:00',endTime:'19:00',editable:false}];
  window.generateDayEvents=()=>window.__testEvents.filter(ev=>!customEvents.some(item=>item.deleted&&item.replacesId===ev.id)).concat(customEvents.filter(ev=>!ev.replacesId&&!ev.deleted));
  window.v3Save=()=>{window.__testSaves++};window.renderPlanning=()=>{};window.v3Toast=()=>{};
  v3OuvrirChoixChevauchement({mode:'ajout',day:0,title:'Reading',icon:'📖',start:'18:30',end:'19:00',excludeIds:[],conflits:window.__testEvents});
 });
 await popup.locator('[data-remplacer]').click();await popup.locator('.chev-retrait input').check();await popup.locator('[data-continuer]').click();
 await popup.locator('[data-confirmer]').click();assert.match(await popup.locator('#chevConfirmEssentiels').innerText(),/Second confirmation.*Classes/s);assert.equal(await page.evaluate(()=>window.__testSaves),0);
 await popup.locator('[data-renoncer-essentiel]').click();await popup.locator('#chevauchementApercu [data-annuler]').click();assert.equal(await page.evaluate(()=>window.__testSaves),0);
 await page.evaluate(()=>{document.getElementById('emploiModal').classList.add('active');emploiImporterLecture(null)});assert.match(await page.locator('#emploiOcrStatut').innerText(),/No classes recognised/);assert.equal(await page.locator('#emploiConflitTitre').innerText(),'Overlapping classes');assert.equal(await page.locator('#emploiManuelJour option').first().innerText(),'Choose a day');
 await page.evaluate(()=>{
  localStorage.removeItem(EMPLOI_CLE);emploiScolaireEcrire({at:'test',jours:[[{id:'ancien',nom:'Maths AA',debut:'08:00',fin:'09:00',src:'manuel'}],[],[],[],[],[],[]]});
  document.getElementById('emploiManuelJour').value='0';document.getElementById('emploiManuelNom').value='Physics';document.getElementById('emploiManuelDebut').value='08:30';document.getElementById('emploiManuelFin').value='09:30';emploiAjouterManuel();
 });
 assert.match(await page.locator('#emploiConflitTexte').innerText(),/This time slot overlaps:.*Maths AA/);
 const saved=await page.evaluate(()=>localStorage.getItem(EMPLOI_CLE));await page.locator('#emploiConflitAnnuler').click();assert.match(await page.locator('#emploiAjoutStatut').innerText(),/Change cancelled/);assert.equal(await page.evaluate(()=>localStorage.getItem(EMPLOI_CLE)),saved);
 await page.evaluate(()=>{StudyplanI18n.choisir('fr');emploiImporterLecture(null)});assert.match(await page.locator('#emploiOcrStatut').innerText(),/Aucun cours reconnu/);assert.equal(await page.locator('#emploiConflitTitre').innerText(),'Chevauchement de cours');assert.deepEqual(errors,[]);await page.close();console.log('Conflits et import FR/EN : '+width+' px');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
