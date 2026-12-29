// Diagnostic non destructif : profils et stockage isolés, aucune connexion réelle.
// Quitte avec le code 1 si des messages affichés ne suivent pas la langue.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire((process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules')+'/package.json');
const {chromium}=require('playwright');
const site=process.env.STUDY_SITE||'http://127.0.0.1:8557/';
const browser=await chromium.launch({headless:true}), manques=[];
try {
 for (const width of [320,1280]) {
  const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
  for (const cas of ['temps-libre-maximum','sommeil-minimum','coucher-minimum','coucher-maximum']) {
   const result=await page.evaluate(cas=>{
    document.querySelectorAll('.context-modal.active,.app-panel.active').forEach(e=>e.classList.remove('active'));
    StudyplanI18n.choisir('fr');
    let id,key;
    if(cas==='temps-libre-maximum'){
     document.getElementById('freeTimeModal').classList.add('active');
     setSameFreeTime(true);freeTimeMinutes=180;adjustFreeTime(null,30);
     id='freeTimeError';key='onboarding.freeMaximum';
    } else {
     document.getElementById('sleepModal').classList.add('active');
     weekdayWakeup='06:00';
     if(cas==='sommeil-minimum'){setSleepHours('weekday',5);adjustSleepHours('weekday',-0.5);key='sleep.minimum';}
     if(cas==='coucher-minimum'){setBedtimeFromInput('weekday','03:00');key='sleep.minimumAdjusted';}
     if(cas==='coucher-maximum'){setBedtimeFromInput('weekday','12:00');key='sleep.maximumAdjusted';}
     id='weekdaySleepError';
    }
    const el=document.getElementById(id),fr=el.textContent,expectedFr=StudyplanI18n.t(key);
    const stateBefore={freeTimeMinutes,weekdaySleepHours,weekdayWakeup};
    StudyplanI18n.choisir('en');
    const en=el.textContent,expectedEn=StudyplanI18n.t(key),stateAfter={freeTimeMinutes,weekdaySleepHours,weekdayWakeup};
    StudyplanI18n.choisir('fr');
    const retour=el.textContent;
    StudyplanI18n.choisir('en');
    if(cas==='temps-libre-maximum'){adjustFreeTime(null,-30);adjustFreeTime(null,60);}
    else if(cas==='sommeil-minimum'){setSleepHours('weekday',5);adjustSleepHours('weekday',-0.5);}
    else if(cas==='coucher-minimum')setBedtimeFromInput('weekday','03:00');
    else setBedtimeFromInput('weekday','12:00');
    const enNatif=el.textContent;
    StudyplanI18n.choisir('fr');const frApresEn=el.textContent;
    if(cas==='temps-libre-maximum')adjustFreeTime(null,-30);else showSleepError('weekday','');
    StudyplanI18n.choisir('en');
    return {fr,expectedFr,en,expectedEn,stateBefore,stateAfter,retour,enNatif,frApresEn,efface:el.textContent,visible:el.style.display!=='none'};
   },cas);
   assert.equal(result.fr,result.expectedFr,cas+': déclenchement français incorrect');
   assert.equal(result.visible,false,cas+': message effacé toujours visible');
   assert.equal(result.efface,'',cas+': un message effacé réapparaît');
   assert.equal(result.retour,result.expectedFr,cas+': retour FR incorrect');
   assert.equal(result.enNatif,result.expectedEn,cas+': déclenchement en anglais incorrect');
   assert.equal(result.frApresEn,result.expectedFr,cas+': bascule EN vers FR incorrecte');
   assert.deepEqual(result.stateAfter,result.stateBefore,cas+': la bascule modifie les données');
   if(result.en!==result.expectedEn)manques.push({width,cas,observe:result.en,attendu:result.expectedEn});
   console.log((result.en===result.expectedEn?'OK':'MANQUE')+' '+cas+' '+width+' px : '+result.en);
  }
  assert.deepEqual(errors,[],'exceptions navigateur');await page.close();
 }
}finally{await browser.close();}
console.log(JSON.stringify({nombreCas:8,manques},null,2));
if(manques.length)process.exitCode=1;
