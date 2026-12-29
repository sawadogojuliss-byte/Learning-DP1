/* Horloge du navigateur contrôlée : durée réelle des deux côtés de minuit. */
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-parametres-test/node_modules','playwright'));
const base=process.env.STUDY_SITE||'http://127.0.0.1:8742/';
(async()=>{
 for(const width of (process.env.STUDY_TEST_WIDTH ? [Number(process.env.STUDY_TEST_WIDTH)] : [390,1280])) for(const scenario of ['continu','pause','rechargement','fermeture']){
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try { const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'UTC',serviceWorkers:'block'}),errors=[]; let page=await ctx.newPage();
  page.on('pageerror',e=>errors.push(String(e)));
  await ctx.route('**/*',r=>r.request().url().startsWith(base) && !['image','media','font'].includes(r.request().resourceType()) ? r.continue() : r.abort());
  await page.clock.install({time:new Date('2031-06-15T23:50:00Z')});
  await ctx.addInitScript(()=>window.__STUDYPLAN_E2E=true);await page.goto(base);
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
  const ouvrir=()=>page.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusCharger();});
  await ouvrir();
  await page.evaluate(()=>{localStorage.removeItem(STATS_CLE);focusRecommencer();focusBasculer()});
  const avancer=async ms=>{const maintenant=await page.evaluate(()=>Date.now());await page.clock.setSystemTime(new Date(maintenant+ms));};
  if(scenario==='pause'){
   await avancer(8*60000);await page.evaluate(()=>focusPause());
   await avancer(4*60000);await page.evaluate(()=>focusBasculer());
   await avancer(17*60000+1000); await page.evaluate(()=>focusTick());
  }else if(scenario==='fermeture'){
   await avancer(4*60000); await page.evaluate(()=>focusTick());
   await page.close(); page=await ctx.newPage(); page.on('pageerror',e=>errors.push(String(e)));
   await page.clock.setSystemTime(new Date('2031-06-16T00:16:00Z'));
   await page.goto(base); await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000}); await ouvrir();
  }else{
   await avancer(12*60000); await page.evaluate(()=>focusTick());
   if(scenario==='rechargement'){
    await page.reload();await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});await ouvrir();
    assert.equal(await page.evaluate(()=>focusEtat.running),true,'la séance continue après minuit et rechargement');
   }
   await avancer(13*60000+1000); await page.evaluate(()=>focusTick());
  }
  const data=await page.evaluate(()=>{
   const liste=statsLire(), entree=liste.find(e=>e.k==='lance');
   const veille=statsResume('jour',new Date('2031-06-15T12:00:00Z'),liste),jour=statsResume('jour',new Date('2031-06-16T12:00:00Z'),liste);
   const index=statsIndexerSemaines(liste);
   return {entree,veille,jour,index:index.jours,focus:liste.filter(e=>e.k==='focus').length};
  });
  let avant=scenario==='pause'?8:10,apres=scenario==='pause'?17:15;
  assert.ok(Math.abs(data.veille.minutesFocus-avant)<0.05,JSON.stringify(data));
  assert.ok(Math.abs(data.jour.minutesFocus-apres)<0.05,JSON.stringify(data));
  assert.ok(Math.abs(data.index['2031-06-15'].minutes-avant)<0.05,JSON.stringify(data));
  assert.ok(Math.abs(data.index['2031-06-16'].minutes-apres)<0.05,JSON.stringify(data));
  assert.equal(data.focus,1);assert.ok(Math.abs(data.veille.minutesFocus+data.jour.minutesFocus-25)<0.05);
  const fusions=await page.evaluate(()=>{
   const ancien={u:'fusion-test',k:'lance',d:'2031-06-15',sec:600,jours:{'2031-06-15':600}};
   const recent={u:'fusion-test',k:'lance',d:'2031-06-15',sec:1500,jours:{'2031-06-15':600,'2031-06-16':900}};
   return [syncStatsFusionner([[ancien],[recent]])[0],syncStatsFusionner([[recent],[ancien]])[0]];
  });
  for(const f of fusions){assert.equal(f.sec,1500); assert.equal(f.jours['2031-06-15'],600);assert.equal(f.jours['2031-06-16'],900);}
  assert.deepEqual(errors,[]);await ctx.close();console.log('Minuit',width,scenario,'OK');
  } finally {await browser.close()}
 }
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {
  const ctx=await browser.newContext({timezoneId:'Europe/Paris',serviceWorkers:'block'}),page=await ctx.newPage();
  await ctx.route('**/*',r=>r.request().url().startsWith(base) && !['image','media','font'].includes(r.request().resourceType()) ? r.continue() : r.abort());
  await ctx.addInitScript(()=>window.__STUDYPLAN_E2E=true); await page.goto(base);
  await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
  const changements=await page.evaluate(()=>({
   printemps:statsDecouperIntervalle(new Date(2025,2,30).getTime(),new Date(2025,2,31).getTime()),
   automne:statsDecouperIntervalle(new Date(2025,9,26).getTime(),new Date(2025,9,27).getTime())
  }));
  assert.equal(changements.printemps['2025-03-30'],23*3600);assert.equal(changements.automne['2025-10-26'],25*3600);
  await ctx.close();console.log('Changements d’heure locaux OK');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
