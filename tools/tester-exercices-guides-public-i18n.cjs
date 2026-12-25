/* Planification guidée publique en FR/EN sans données réelles. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules','playwright'));
const site=process.env.STUDY_SITE||'http://127.0.0.1:8515/';
(async()=>{const browser=await chromium.launch({headless:true});try{
for(const width of [320,1280]) for(const lang of ['fr','en']){
 const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});await page.goto(site,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 await page.evaluate(lang=>{
  localStorage.clear();StudyplanI18n.choisir(lang);document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));
  document.getElementById('planningModal').classList.add('active');subjects=[{name:'Mathématiques',icon:'🔢',level:'HL'}];optionalSubjects=[];navigateTo('exercices');
  exercices=[{id:'test-exo',subject:'Mathématiques',subjectIcon:'🔢',text:'Texte personnel',duration:75,deadline:exoDateLocale(new Date(Date.now()+8*86400000)),done:false}];
  exoSauvegarder();customEvents=[];generateDayEvents=(day,date)=>customEvents.filter(e=>e && e.date && date && e.date===exoDateLocale(date) && e.day===day && !e.deleted);
  switchExoTab('planifier');exoPlanAction('ouvrir','test-exo');
 },lang);
 const content=page.locator('#planifierContent');assert.match(await content.innerText(),lang==='en'?/How would you like to make progress\?/ : /Comment veux-tu avancer/);
 assert.match(await content.innerText(),lang==='en'?/Number of sessions/ : /Nombre de séances/);
 assert.match(await content.innerText(),/Texte personnel/);
 const before=await page.evaluate(()=>({exos:JSON.stringify(exercices),events:JSON.stringify(customEvents),saved:localStorage.getItem('studyPlanIB_exercices')}));
 await page.evaluate(()=>document.documentElement.dataset.apparence='sombre');
 await content.locator('[data-exo-action=auto]').click();assert.ok(await content.locator('[data-exo-action=choisir]').count()>0);
 assert.equal(await content.locator('.ed-slot-part').first().evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(16, 41, 29)');
 assert.match(await content.innerText(),lang==='en'?/Here are your suggestions/ : /Voici tes propositions/);
 assert.match(await content.innerText(),lang==='en'?/Nothing changes until you confirm/ : /Rien ne change avant confirmation/);
 assert.deepEqual(await page.evaluate(()=>({exos:JSON.stringify(exercices),events:JSON.stringify(customEvents),saved:localStorage.getItem('studyPlanIB_exercices')})),before);
 await content.locator('[data-exo-action=choisir]').first().click();
 assert.match(await content.innerText(),lang==='en'?/All set!/ : /Tout est prêt/);
 const saved=await page.evaluate(()=>({records:JSON.parse(localStorage.getItem('studyPlanIB_exercices')),events:customEvents.filter(e=>e.exoId==='test-exo')}));
 assert.equal(saved.records[0].text,'Texte personnel');assert.equal(saved.records[0].duration,75);assert.ok(saved.records[0].scheduledSlot);assert.ok(saved.events.length>0);
 assert.deepEqual(errors,[]);await page.close();console.log('Exercices planification '+lang+' : '+width+' px');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
