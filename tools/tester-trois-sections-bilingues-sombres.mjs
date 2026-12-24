// Comptes et créneaux fictifs ; aucun service externe ni donnée réelle.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire((process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules')+'/package.json');
const {chromium}=require('playwright');
const site=process.env.STUDY_SITE||'http://127.0.0.1:8557/';
const browser=await chromium.launch({headless:true});
try {
 for(const width of [320,1280]) {
  const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;localStorage.setItem('studyPlanIB_apparence','sombre');});
  await page.goto(site,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
  await page.clock.setFixedTime(new Date('2030-03-11T12:00:00'));
  await page.evaluate(()=>{
   document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));
   document.getElementById('planningModal').classList.add('active');userName='Révision personnelle';
   StudyplanI18n.choisir('fr');planningActualiserSalutation();
  });
  assert.match(await page.locator('#greetingText').textContent(),/Révision personnelle/);
  await page.evaluate(()=>StudyplanI18n.choisir('en'));
  assert.match(await page.locator('#greetingText').textContent(),/Good afternoon, Révision personnelle/);
  assert.equal(await page.evaluate(()=>userName),'Révision personnelle');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.apparence),'sombre');
  await page.evaluate(()=>{
   window.__fakeEvents=[
    {id:'study-1',title:'Révision Chimie',subtitle:'Cours et exercices',type:'study',startTime:'11:45',endTime:'12:30',icon:'📚'},
    {id:'personnel',title:'Révision personnelle',subtitle:'Sous-titre personnel',type:'study',source:'custom',startTime:'13:00',endTime:'14:00',icon:'📚'}];
   generateDayEvents=()=>window.__fakeEvents;
   document.getElementById('planningModal').classList.remove('active');
   document.getElementById('panelSeances').classList.add('active');
   StudyplanI18n.choisir('fr');focusOuvrirSeances();
  });
  const first=page.locator('#focusAccueilListe .focus-seance').first();
  assert.match(await first.innerText(),/Révision Chimie/);await first.focus();
  const avant=await page.evaluate(()=>JSON.stringify(window.__fakeEvents));
  await page.evaluate(()=>StudyplanI18n.choisir('en'));
  assert.match(await page.locator('#focusAccueilListe .focus-seance').first().innerText(),/Study Chemistry/);
  assert.match(await page.locator('#focusAccueilListe .focus-seance').first().innerText(),/Classes and exercises/);
  assert.match(await page.locator('#focusAccueilListe .focus-seance').first().innerText(),/remaining/);
  assert.match(await page.locator('#focusAccueilListe .focus-seance').last().innerText(),/Révision personnelle/);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.seanceId),'study-1');
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__fakeEvents)),avant);
  const styling=await page.locator('#focusAccueilListe .focus-seance').last().evaluate(el=>({opacity:getComputedStyle(el).opacity,titleWrap:getComputedStyle(el.querySelector('.focus-seance-titre')).whiteSpace,overflow:el.scrollWidth>el.clientWidth}));
  assert.equal(styling.opacity,'0.82');assert.equal(styling.titleWrap,'normal');assert.equal(styling.overflow,false);
  await page.evaluate(()=>{focusEntrerPiece(false);});
  assert.equal(await page.locator('#focusChoixSeance').evaluate(el=>el.open),true);
  const max=await page.locator('#focusChoixNombre').getAttribute('max');
  const avantDialog=await page.locator('#focusChoixNombre').inputValue();
  await page.evaluate(()=>StudyplanI18n.choisir('fr'));
  assert.equal(await page.locator('#focusChoixSeance').evaluate(el=>el.open),true);
  assert.equal(await page.locator('#focusChoixNombre').inputValue(),avantDialog);
  assert.equal(await page.locator('#focusChoixNombre').getAttribute('max'),max);
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__fakeEvents)),avant);
  await page.evaluate(()=>focusFermerChoixSeance());
  await page.evaluate(()=>StudyplanI18n.choisir('fr'));
  assert.match(await page.locator('#focusAccueilListe .focus-seance').first().innerText(),/Révision Chimie/);
  await page.evaluate(()=>{
   document.getElementById('panelSeances').classList.remove('active');
   document.getElementById('panelExercices').classList.add('active');subjects=[];optionalSubjects=[];initExercices();
   StudyplanI18n.choisir('en');
  });
  const empty=await page.locator('#exoSubjectGrid').evaluate(el=>({text:getComputedStyle(el,'::after').content,color:getComputedStyle(el,'::after').color}));
  assert.match(empty.text,/Add your subjects to your profile first/);
  assert.equal(empty.color,'rgb(192, 216, 201)');
  await page.locator('#exoTextInput').fill('Mon brouillon personnel');
  await page.evaluate(()=>StudyplanI18n.choisir('fr'));
  assert.match(await page.locator('#exoSubjectGrid').evaluate(el=>getComputedStyle(el,'::after').content),/Ajoute d’abord/);
  assert.equal(await page.locator('#exoTextInput').inputValue(),'Mon brouillon personnel');
  assert.deepEqual(errors,[]);await page.close();
  console.log('Planning, séances et exercices FR/EN sombre, données protégées : '+width+' px');
 }
}finally{await browser.close();}
