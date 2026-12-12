/* Minuteur public : traduction des commandes sans réinitialiser la session. */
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
    document.getElementById('panelPomodoro').classList.add('active');
    StudyplanI18n.choisir('fr');
    focusEtat.restant=123; focusEtat.total=1500; focusEtat.objectif=3; focusEtat.serie=1;
    const before=JSON.stringify({restant:focusEtat.restant,total:focusEtat.total,objectif:focusEtat.objectif,serie:focusEtat.serie});
    const fr=focusOptionsTache({id:'test',text:'Fictif'},null).textContent;
    StudyplanI18n.choisir('en');
    const en=focusOptionsTache({id:'test',text:'Fictif'},null).textContent;
    const detail=focusTr('focus.manyPossible','', {count:2,minutes:25});
    const after=JSON.stringify({restant:focusEtat.restant,total:focusEtat.total,objectif:focusEtat.objectif,serie:focusEtat.serie});
    return {before,after,fr,en,detail};
   });
   assert.match(result.fr,/Modifier/);assert.match(result.en,/Edit/);assert.match(result.en,/Duplicate/);assert.match(result.detail,/2 sessions of 25 minutes/);assert.equal(result.before,result.after);
   assert.deepEqual(errors,[]);await page.close();console.log('Minuteur public FR/EN : commandes et état conservés à '+width+' px');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
