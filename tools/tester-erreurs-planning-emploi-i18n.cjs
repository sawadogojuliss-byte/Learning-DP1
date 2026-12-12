/* Vérification des erreurs et des données, sur l'assemblage public candidat. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8513/';
(async () => {
 const browser = await chromium.launch({headless:true});
 try { for (const width of [320,1280]) {
  const page = await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}), errors=[];
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
  await page.addInitScript(() => { window.__STUDYPLAN_E2E=true; });
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
  for (const lang of ['fr','en']) {
   const result = await page.evaluate(lang => {
    localStorage.clear(); StudyplanI18n.choisir(lang);
    selectedDay=0; planningDecalageSemaine=0; selectedActivities=[]; customEvents=[]; weekdayWakeup='06:00'; weekdaySleepHours=8; emploiFige=null;
    document.getElementById('planningModal').classList.add('active');
    let name=document.getElementById('activityNameInput'), start=document.getElementById('activityStartInput'), end=document.getElementById('activityEndInput');
    name.value=''; start.value='18:00'; end.value='19:00'; confirmAddActivity();
    const missingName=document.getElementById('activityTimeError').textContent;
    name.value='Élève draft'; end.value='17:00'; confirmAddActivity();
    const invalidTime=document.getElementById('activityTimeError').textContent;
    start.value='02:00'; end.value='03:00'; confirmAddActivity();
    const sleep=document.getElementById('activityTimeError').textContent;
    const events=JSON.stringify(customEvents);
    document.getElementById('emploiModal').classList.add('active');
    const d=document; d.getElementById('emploiManuelJour').value='0';d.getElementById('emploiManuelNom').value='Physics';d.getElementById('emploiManuelDebut').value='08:00';d.getElementById('emploiManuelFin').value='07:00';
    emploiAjouterManuel(); const invalidClass=d.getElementById('emploiAjoutStatut').textContent;
    d.getElementById('emploiManuelFin').value='09:00';
    const before=localStorage.getItem(EMPLOI_CLE), write=Storage.prototype.setItem;
    try { Storage.prototype.setItem=function(k,v) { if (k === EMPLOI_CLE) throw new DOMException('quota','QuotaExceededError'); return write.call(this,k,v); }; emploiAjouterManuel(); } finally { Storage.prototype.setItem=write; }
    const failure=d.getElementById('emploiAjoutStatut').textContent;
    const after=localStorage.getItem(EMPLOI_CLE);
    const draft=[d.getElementById('emploiManuelNom').value,d.getElementById('emploiManuelDebut').value,d.getElementById('emploiManuelFin').value];
    return {missingName,invalidTime,sleep,events,invalidClass,failure,before,after,draft};
   },lang);
   const en=lang==='en';
   assert.match(result.missingName,en?/Enter an activity name/i:/entrer un nom/i);
   assert.match(result.invalidTime,en?/end time.*after/i:/fin.*après/i);
   assert.match(result.sleep,en?/sleep/i:/sommeil/i);
   assert.equal(result.events,'[]');
   assert.match(result.invalidClass,en?/day, name and times/i:/Jour, nom et heures/i);
   assert.match(result.failure,en?/Unable to save.*remain in the form/i:/Enregistrement impossible.*conservées dans le formulaire/i);
   assert.equal(result.before,result.after); assert.deepEqual(result.draft,['Physics','08:00','09:00']);
  }
  assert.deepEqual(errors,[]); await page.close();console.log('Erreurs et brouillons FR/EN : '+width+' px');
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
