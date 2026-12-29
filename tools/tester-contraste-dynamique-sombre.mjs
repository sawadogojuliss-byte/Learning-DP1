// Mesure du contraste de trois états ; aucun compte ni donnée réelle.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch({headless:true});
try {for(const width of [320,1280]) for(const lang of ['fr','en']) {
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 await page.evaluate(lang=>{StudyplanI18n.choisir(lang);document.documentElement.dataset.apparence='sombre';document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelAdmin').classList.add('active')},lang);
 async function contraste(selector) { return await page.locator(selector).evaluate(e=>{
  const parse=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
  const lum=s=>parse(s).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,b,i)=>a+b*[.2126,.7152,.0722][i],0);
  let p=e,bg;do{bg=getComputedStyle(p).backgroundColor;p=p.parentElement}while(p&&bg==='rgba(0, 0, 0, 0)');
  const fg=getComputedStyle(e).color,a=lum(fg),b=lum(bg);return {ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),fg,bg};
 }); }
 const admin=await contraste('#panelAdmin .admin-atelier-surtitre');assert.ok(admin.ratio>=4.5,JSON.stringify(admin));
 await page.evaluate(()=>{document.getElementById('panelAdmin').classList.remove('active');document.getElementById('panelExercices').classList.add('active');exercices=[{id:'fictif',subject:'Mathématiques AA',subjectIcon:'📚',text:'Exercice fictif',duration:60,deadline:'2099-01-01',done:false}];initExercices();switchExoTab('planifier');exoPlanAction('ouvrir','fictif')});
 const exo=await contraste('#panelExercices .epn-selected small');assert.ok(exo.ratio>=4.5,JSON.stringify(exo));
 await page.evaluate(()=>{document.getElementById('panelExercices').classList.remove('active');document.getElementById('panelDevoirs').classList.add('active');devoirsEcrireStore({bac:null,bacDemande:0,devoirs:[{id:'fictif',matiere:'Projet fictif',date:'2099-04-12',debut:'08:00',fin:'10:00',seances:2}],examens:[]},{brut:true});devoirsEditer('devoirs','fictif')});
 const work=await contraste('#devoirsEditSauver');assert.ok(work.ratio>=4.5,JSON.stringify(work));assert.deepEqual(errors,[]);
 await page.close();console.log(`Contraste admin, exercice et devoir ${lang}, ${width} px : ${admin.ratio.toFixed(2)}, ${exo.ratio.toFixed(2)}, ${work.ratio.toFixed(2)}:1`);
}}finally{await browser.close()}
