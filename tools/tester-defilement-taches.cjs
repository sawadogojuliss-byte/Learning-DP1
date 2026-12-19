/* Vérifie le défilement du vrai panneau, sa fermeture et le mouvement réduit. */
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/task-test/node_modules','playwright'));
const base=process.env.STUDY_SITE||'http://127.0.0.1:8742/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{for(const largeur of [390,1280]) for(const reducedMotion of ['no-preference','reduce']){
  const context=await browser.newContext({viewport:{width:largeur,height:700},reducedMotion,serviceWorkers:'block'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await context.route('**/*',r=>r.request().url().startsWith(base)&&!['image','media','font'].includes(r.request().resourceType())?r.continue():r.abort());
  await context.addInitScript(()=>window.__STUDYPLAN_E2E=true);await page.goto(base);
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
  await page.evaluate(()=>{
   document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));
   document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusCharger();
   focusTaches=Array.from({length:15},(_,i)=>({id:i+1,texte:'Tâche '+(i+1),fait:false}));
   document.getElementById('focusTaches').hidden=false;focusPeindreTaches();
   const bouton=document.querySelector('#focusListe > li:last-child .focus-tache-menu');
   bouton.scrollIntoView({behavior:'instant',block:'end'});bouton.click();
  });
  await page.waitForFunction(()=>{
   const menu=document.querySelector('#focusListe .focus-menu'), panneau=document.getElementById('focusTaches');
   if(!menu||!panneau)return false;
   const m=menu.getBoundingClientRect(), p=panneau.getBoundingClientRect();
   return m.bottom<=Math.min(p.bottom,innerHeight)+2 && m.top>=Math.max(p.top,0)-2;
  },null,{timeout:7000});
  assert.equal(await page.locator('#focusListe .focus-menu-item').count(),3);
  await page.evaluate(()=>document.querySelector('#focusListe > li:last-child .focus-tache-menu').click());
  assert.equal(await page.locator('#focusListe .focus-menu').count(),0);
  assert.deepEqual(errors,[]);await context.close();console.log('Défilement tâches OK',largeur,reducedMotion);
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
