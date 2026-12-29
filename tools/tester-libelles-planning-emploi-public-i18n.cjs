/* Libellés statiques publics, structure et brouillon pendant la bascule FR/EN. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules','playwright'));
const site=process.env.STUDY_SITE||'http://127.0.0.1:8514/';
(async()=>{const browser=await chromium.launch({headless:true});try{for(const width of [320,1280]){
 const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 const data=await page.evaluate(()=>{
  StudyplanI18n.choisir('fr');document.getElementById('activityNameInput').value='Brouillon personnel';
  const header=document.querySelector('#emploiModal .routine-hero h1'),em=header.querySelector('em');
  const eyebrow=document.querySelector('#emploiModal .routine-eyebrow'),symbol=eyebrow.querySelector('span');
  const preset=document.querySelector('[data-name="Natation"]');
  const before={count:document.querySelectorAll('#emploiModal *').length,handler:preset.getAttribute('onclick'),name:preset.dataset.name};
  StudyplanI18n.choisir('en');
  const english={header:header.textContent,eyebrow:eyebrow.textContent,section:document.querySelector('#emploiModal .routine-section-heading span').textContent,
   footer:document.querySelector('#emploiModal .routine-footer').textContent,preset:preset.textContent,confirm:document.getElementById('btnConfirmStudy').textContent,
   revise:document.getElementById('btnRevision').textContent,back:document.querySelector('#addStep2Activite .add-back').textContent,
   draft:document.getElementById('activityNameInput').value,sameEm:header.querySelector('em')===em,sameSymbol:eyebrow.querySelector('span')===symbol,
   count:document.querySelectorAll('#emploiModal *').length,handler:preset.getAttribute('onclick'),name:preset.dataset.name};
  StudyplanI18n.choisir('fr');return {before,english,fr:{header:header.textContent,preset:preset.textContent,draft:document.getElementById('activityNameInput').value}};
 });
 assert.equal(data.english.header,'School timetable');assert.match(data.english.eyebrow,/YOUR ORGANISATION SPACE/);assert.equal(data.english.section,'01 · YOUR CLASSES');
 assert.match(data.english.footer,/Together, one step at a time/);assert.match(data.english.preset,/Swimming/);assert.equal(data.english.confirm,'Add to schedule');
 assert.equal(data.english.revise,'Revision');assert.equal(data.english.back,'Back');assert.equal(data.english.draft,'Brouillon personnel');
 assert.ok(data.english.sameEm&&data.english.sameSymbol);assert.equal(data.english.count,data.before.count);assert.equal(data.english.handler,data.before.handler);assert.equal(data.english.name,data.before.name);
 assert.equal(data.fr.header,'Emploi du temps');assert.match(data.fr.preset,/Natation/);assert.equal(data.fr.draft,'Brouillon personnel');assert.deepEqual(errors,[]);
 await page.close();console.log('Libellés planning/emploi FR/EN : '+width+' px');
}}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
