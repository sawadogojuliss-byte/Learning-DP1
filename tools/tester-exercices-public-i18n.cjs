/* Exercices publics : traduction de la liste sans modifier les données. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules','playwright'));
const site=process.env.STUDY_SITE || 'http://127.0.0.1:8511/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
  for(const width of [320,1280]) {
   const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
   await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
   await page.goto(site,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
   const result=await page.evaluate(()=>{
    exercices=[{id:'exercice-fictif',subject:'Mathématiques',subjectIcon:'📚',text:'Mon texte personnel',duration:30,deadline:'2099-01-01',done:false}];
    let before=JSON.stringify(exercices); StudyplanI18n.choisir('fr');renderExoList();
    let french=document.getElementById('exoListContainer').textContent;
    StudyplanI18n.choisir('en'); renderExoList();
    let english=document.getElementById('exoListContainer').textContent;
    let label=document.querySelector('[data-exo-action="fait"]').getAttribute('aria-label');
    return {before,after:JSON.stringify(exercices),french,english,label};
   });
   assert.equal(result.before,result.after); assert.match(result.french,/Planifier/);assert.match(result.english,/Schedule/);
   assert.match(result.english,/Mon texte personnel/);assert.match(result.label,/Mark/);
   assert.deepEqual(errors,[]);await page.close();console.log('Exercices publics FR/EN : liste et données à '+width+' px');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
