// Parcours fictif : brouillons, erreurs et planification restent intacts.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch({headless:true});
try { for(const width of [320,1280]) {
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 await page.evaluate(()=>{
  document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));
  document.getElementById('panelExercices').classList.add('active');StudyplanI18n.choisir('fr');
  subjects=[{name:'Mathématiques AA',icon:'📚',level:'HL'}];optionalSubjects=[];exercices=[];localStorage.removeItem(EXO_DRAFT_KEY);initExercices();addExercice();
 });
 assert.match(await page.locator('#exoSubjectErreur').innerText(),/Choisis une matière/);
 const first=page.locator('#exoSubjectGrid button').first();await first.focus();const button=await first.elementHandle();
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.match(await page.locator('#exoSubjectErreur').innerText(),/Choose a subject/);
 assert.equal(await first.evaluate((e,old)=>e===old && document.activeElement===e,button),true);
 await first.click();await page.locator('#exoTextInput').fill('Texte personnel <privé>');
 await page.evaluate(()=>showUploadedFile({name:'mon fichier privé.pdf'}));
 await page.locator('#uploadedFileName button').focus();
 await page.evaluate(()=>StudyplanI18n.choisir('fr'));
 assert.match(await page.locator('#uploadedFileName').innerText(),/référence, fichier non conservé/);
 assert.equal(await page.locator('#uploadedFileName button').evaluate(e=>document.activeElement===e),true);
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.match(await page.locator('#uploadedFileName').innerText(),/mon fichier privé.pdf/);
 assert.match(await page.locator('#uploadedFileName button').innerText(),/Remove/);
 assert.equal(await page.locator('#exoTextInput').inputValue(),'Texte personnel <privé>');
 await page.evaluate(()=>{
   exercices=[{id:'fictif',subject:'Mathématiques AA',subjectIcon:'📚',text:'Texte personnel <privé>',duration:75,deadline:'2099-01-01',done:false}];
   StudyplanI18n.choisir('fr');switchExoTab('planifier');exoPlanAction('ouvrir','fictif');
 });
 const input=page.locator('#exoPlanNombre');await input.fill('3');await input.focus();
 const before=await page.evaluate(()=>JSON.stringify(exercices.map(({id,subject,text,duration,deadline,done})=>({id,subject,text,duration,deadline,done}))));
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.match(await page.locator('#planifierContent').innerText(),/Number of sessions/);
 assert.match(await page.locator('#planifierContent').innerText(),/Mathematics/);
 assert.match(await page.locator('#planifierContent').innerText(),/Texte personnel <privé>/);
 assert.equal(await input.inputValue(),'3');assert.equal(await input.evaluate(e=>document.activeElement===e),true);
 assert.equal(await page.evaluate(()=>JSON.stringify(exercices.map(({id,subject,text,duration,deadline,done})=>({id,subject,text,duration,deadline,done})))),before);
 await page.evaluate(()=>StudyplanI18n.choisir('fr'));assert.match(await page.locator('#planifierContent').innerText(),/Nombre de séances/);
 assert.equal(await input.inputValue(),'3');assert.equal(await page.locator('#exoTextInput').inputValue(),'Texte personnel <privé>');
 await input.fill('0');await page.locator('#planifierContent [data-exo-action=calcul]').click();
 assert.match(await page.locator('#exoPlanErreur').innerText(),/Choisis entre/);
 await page.evaluate(()=>planningActualiser());
 assert.match(await page.locator('#exoPlanErreur').innerText(),/Choisis entre/);
 assert.equal(await page.locator('#planifierContent [data-exo-action=calcul]').evaluate(e=>document.activeElement===e),true);
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.match(await page.locator('#exoPlanErreur').innerText(),/Choose between/);
 assert.equal(await page.locator('#planifierContent [data-exo-action=calcul]').evaluate(e=>document.activeElement===e),true);
 assert.deepEqual(errors,[]);await page.close();console.log('Mes exercices FR/EN : formulaire et planification, '+width+' px');
}} finally {await browser.close()}
