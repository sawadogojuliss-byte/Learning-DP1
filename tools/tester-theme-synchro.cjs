/* Deux navigateurs isolés : affichage immédiat, chargement et retour hors ligne. */
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules','playwright'));
const base=process.env.STUDY_SITE || 'http://127.0.0.1:8742/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const width of [390,1280]){
  const a=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'}),b=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'});
  const p=await a.newPage(),q=await b.newPage(),errors=[];
  for(const page of [p,q]) {
   page.on('pageerror',e=>errors.push(String(e)));
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.addInitScript(()=>window.__STUDYPLAN_E2E=true);await page.goto(base);
   await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
   await page.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusCharger();});
  }
  const reg=await p.evaluate(()=>{syncFocusCourant();focusPoserFond(3);return syncFocusCourant()});
  assert.equal(reg.fond,'3');assert.ok(reg.modifieAt>0);
  await q.evaluate(r=>{localStorage.setItem('studyPlanIB_themePersonnelActif','1');syncFocusAppliquer(r)},reg);
  let etat=await q.evaluate(()=>({fond:focusEtat.fond,stock:localStorage.getItem('studyPlanIB_focusFond'),photo:localStorage.getItem('studyPlanIB_themePersonnelActif'),source:FOCUS_FONDS[focusEtat.fond].src,version:syncFocusCourant().modifieAt}));
  assert.equal(etat.fond,3);assert.equal(etat.stock,'3');assert.equal(etat.photo,null);assert.equal(etat.version,reg.modifieAt);
  await q.waitForFunction(src=>document.querySelector('#focusBg').style.backgroundImage.includes(src),etat.source,{timeout:30000});
  await q.evaluate(r=>syncFocusAppliquer({...r,fond:'1',modifieAt:r.modifieAt-1}),reg);
  assert.equal(await q.evaluate(()=>focusEtat.fond),3,'une ancienne copie ne remplace pas le choix');
  await q.evaluate(r=>{localStorage.setItem('studyPlanIB_themePersonnelActif','1');syncFocusAppliquer({...r,modifieAt:r.modifieAt+1,parametres:{style:'defaut'}})},reg);
  assert.equal(await q.evaluate(()=>localStorage.getItem('studyPlanIB_themePersonnelActif')),'1','un autre réglage ne remplace pas une photo personnelle');
  await q.evaluate(()=>localStorage.removeItem('studyPlanIB_themePersonnelActif'));
  await q.reload();await q.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
  await q.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusCharger();});
  assert.equal(await q.evaluate(()=>focusEtat.fond),3,'le décor reste choisi après rechargement');
  assert.deepEqual(errors,[]);await a.close();await b.close();console.log('Thèmes synchronisés : affichage, ancien état et rechargement OK',width);
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
