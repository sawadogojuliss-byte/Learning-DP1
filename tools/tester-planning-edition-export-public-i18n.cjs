/* Planning public : édition FR/EN, brouillon et téléchargement réel du PDF. */
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules','playwright'));
const site=process.env.STUDY_SITE||'http://127.0.0.1:8511/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{for(const width of [320,1280]){
  const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block',acceptDownloads:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
  const result=await page.evaluate(()=>{
   userName='Élève'; ibYear='DP1'; subjects=[{name:'Biologie',icon:'🧬',level:'HL'}];optionalSubjects=[];selectedActivities=[];customEvents=[];
   selectedDay=(new Date().getDay()+6)%7;planningDecalageSemaine=0;
   const events=[{id:'study1',title:'Révisions Biologie',subtitle:'Cours et exercices',type:'study',icon:'📚',startTime:'08:00',endTime:'09:00',editable:true,kind:'flex'}];
   generateDayEvents=()=>events.map(e=>({...e}));
   document.getElementById('planningModal').classList.add('active');
   StudyplanI18n.choisir('fr');renderPlanning();v3OpenEditByIndex(0);
   let field=document.getElementById('editEventTitle');field.value='Mon brouillon';field.focus();field.setSelectionRange(2,5);
   const before=JSON.stringify({events,customEvents,subjects});
   StudyplanI18n.choisir('en');
   const dialog=document.getElementById('editEventModal');
   const en={heading:document.getElementById('editModalTitle').textContent, label:dialog.querySelector('label[for=editEventTitle]').textContent,
     placeholder:field.placeholder,close:dialog.querySelector('.ep-close').getAttribute('aria-label'),reduce:dialog.querySelector('.ep-duration-control button').getAttribute('aria-label'),
     note:document.getElementById('editCascadeInfo').textContent,save:document.getElementById('editSaveButton').textContent,remove:dialog.querySelector('.ep-delete').textContent,
     draft:field.value,focus:document.activeElement===field,start:field.selectionStart,end:field.selectionEnd};
   const after=JSON.stringify({events,customEvents,subjects});
   StudyplanI18n.choisir('fr');const french=document.getElementById('editModalTitle').textContent;
   closeEditModal();StudyplanI18n.choisir('en');return {en,before,after,french};
  });
  assert.equal(result.en.heading,'Edit activity');assert.equal(result.en.label,'Activity name');assert.equal(result.en.placeholder,'Activity name');
  assert.equal(result.en.close,'Close without saving');assert.equal(result.en.reduce,'Decrease duration by 15 minutes');
  assert.match(result.en.note,/For this date only/);assert.equal(result.en.save,'Save for this date');assert.equal(result.en.remove,'Delete for this date');
  assert.equal(result.en.draft,'Mon brouillon');assert.equal(result.en.focus,true);assert.equal(result.en.start,2);assert.equal(result.en.end,5);assert.equal(result.before,result.after);assert.equal(result.french,'Modifier l’activité');
  const [download]=await Promise.all([page.waitForEvent('download'),page.evaluate(()=>telechargerEmploiDuTemps())]);
  assert.equal(await download.failure(),null);const bytes=fs.readFileSync(await download.path());assert.equal(bytes.subarray(0,5).toString(),'%PDF-');assert.ok(bytes.length>1000);
  assert.deepEqual(errors,[]);await page.close();console.log('Édition FR/EN et téléchargement PDF réel : '+width+' px');
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
