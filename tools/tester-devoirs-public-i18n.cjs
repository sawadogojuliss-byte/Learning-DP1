/* Grille publique : indices et dates demeurent modifiables sans écriture. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules','playwright'));
const site=process.env.STUDY_SITE||'http://127.0.0.1:8511/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {for(const width of [320,1280]){
  const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
  const result=await page.evaluate(()=>{
   const avant=JSON.stringify(devoirsLireStore());
   StudyplanI18n.choisir('en');
   devoirsMontrerPropositions('', 'examens', true,[{matiere:'Mathématiques',date:'',debut:'',fin:'',indice:'Exam session',plageSession:['08:00','10:00']}],true);
   const zone=document.getElementById('devoirsConfirmation');
   const text=zone.textContent, year=!!document.getElementById('devoirsAnneeGrille');
   devoirsUtiliserPlage('prop0');
   return {avant,apres:JSON.stringify(devoirsLireStore()),text,year,debut:zone.querySelector('.prop-debut').value,fin:zone.querySelector('.prop-fin').value};
  });
  assert.equal(result.avant,result.apres);assert.match(result.text,/Table detected/);assert.match(result.text,/indicative only/);assert.match(result.text,/Use these times/);assert.equal(result.year,true);assert.equal(result.debut,'08:00');assert.equal(result.fin,'10:00');assert.deepEqual(errors,[]);
  await page.close();console.log('Devoirs : grille et confirmation FR/EN, sans écriture, '+width+' px');
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
