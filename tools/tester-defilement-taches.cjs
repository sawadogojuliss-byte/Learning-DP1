/* Tester l'ouverture du formulaire par le crayon et le menu, puis l'enregistrement. */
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
   const bouton=document.querySelector('#focusListe > li:last-child .focus-tache-modifier');
   bouton.scrollIntoView({behavior:'instant',block:'end'});bouton.click();
  });
  await page.waitForFunction(()=>{
   const form=document.querySelector('#focusListe .focus-edition-tache'), panneau=document.getElementById('focusTaches');
   if(!form||!panneau)return false;
   const m=form.getBoundingClientRect(),p=panneau.getBoundingClientRect();
   return m.bottom<=Math.min(p.bottom,innerHeight)+2 && m.top>=Math.max(p.top,0)-2;
  },null,{timeout:7000});
  await page.locator('#focusListe .focus-edition-tache input').fill('Tâche modifiée');
  await page.locator('#focusListe .focus-edition-tache button[type=submit]').click();
  assert.equal(await page.evaluate(()=>focusTaches[14].texte),'Tâche modifiée');
  await page.evaluate(()=>{
   const row=document.querySelector('#focusListe > li:last-child .focus-ligne');
   row.querySelector('.focus-tache-menu:not(.focus-tache-modifier)').click();
   document.querySelector('#focusListe .focus-menu-item:nth-child(2)').click();
  });
  assert.equal(await page.locator('#focusListe .focus-edition-tache input').count(),1);
  assert.deepEqual(errors,[]);await context.close();console.log('Édition des tâches OK',largeur,reducedMotion);
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
