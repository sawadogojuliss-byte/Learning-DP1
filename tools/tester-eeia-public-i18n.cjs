/* EE/IA public : préservation des plans et du brouillon lors d'une bascule. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8511/';
(async () => {
 const browser=await chromium.launch({headless:true});
 try {
  for(const width of [320,1280]) {
   const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
   await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
   await page.goto(site,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
   const result=await page.evaluate(()=>{
    document.getElementById('panelEEia').classList.add('active');
    subjects=[]; optionalSubjects=[]; memoirLevel='plan'; memoirPlan=[{id:'fictif',text:'Ma recherche personnelle',done:false}];
    StudyplanI18n.choisir('fr'); renderEEia(true);
    const input=document.getElementById('eeIn-memoir--1'); input.value='Mon brouillon'; input.focus(); input.setSelectionRange(2,6);
    const before=JSON.stringify(memoirPlan);
    StudyplanI18n.choisir('en');
    const html=document.getElementById('eeiaBody').textContent;
    const changed=document.getElementById('eeIn-memoir--1');
    const data={html,before,after:JSON.stringify(memoirPlan),draft:changed.value,focused:document.activeElement===changed,start:changed.selectionStart,end:changed.selectionEnd};
    StudyplanI18n.choisir('fr'); data.fr=document.getElementById('eeiaBody').textContent;return data;
   });
   assert.match(result.html,/Your extended essay/);assert.match(result.html,/Sections of your outline/);assert.match(result.html,/Ma recherche personnelle/);
   assert.match(result.fr,/Ton mémoire/);assert.equal(result.before,result.after);assert.equal(result.draft,'Mon brouillon');assert.equal(result.focused,true);assert.equal(result.start,2);assert.equal(result.end,6);
   assert.deepEqual(errors,[]);await page.close();console.log('EE/IA FR/EN : données et brouillon conservés à '+width+' px');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
