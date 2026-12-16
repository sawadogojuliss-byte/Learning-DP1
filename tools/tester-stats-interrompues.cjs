/* Minuteur réel dans Chromium : interruptions, reprises, restauration et doublons. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules','playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8742/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {
  for (const largeur of [390,1280]) {
   const ctx=await browser.newContext({viewport:{width:largeur,height:850},serviceWorkers:'block'});
   const page=await ctx.newPage(), erreurs=[];
   page.on('pageerror',e=>erreurs.push(String(e)));
   await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
   await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
   await page.goto(base); await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
   await page.evaluate(()=>{
    document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));
    document.getElementById('planningModal').classList.add('active');
    userName='Test'; subjects=[];optionalSubjects=[];navigateTo('pomodoro');focusCharger();
    localStorage.removeItem(STATS_CLE); focusRecommencer(); focusBasculer();
   });
   let etat=await page.evaluate(()=>({liste:statsLire(),semaine:statsSemaine(new Date(),statsLire()).find(j=>j.aujourdhui)}));
   assert.equal(etat.liste.filter(e=>e.k==='lance').length,1);
   assert.equal(etat.semaine.lances,1); assert.equal(etat.semaine.minutes,0);
   await page.evaluate(()=>{focusEtat.fin -= 310000; focusPause();});
   etat=await page.evaluate(()=>({liste:statsLire(),resume:statsResume('jour',new Date(),statsLire()),semaine:statsSemaine(new Date(),statsLire()).find(j=>j.aujourdhui)}));
   assert.equal(etat.liste.filter(e=>e.k==='lance').length,1);
   assert.ok(etat.resume.minutesFocus>=5 && etat.resume.minutesFocus<5.3,JSON.stringify(etat));
   assert.ok(etat.semaine.minutes>=5 && etat.semaine.minutes<5.3,JSON.stringify(etat));
   assert.equal(etat.resume.minuteurs,0); assert.equal(etat.resume.score,0);
   await page.evaluate(()=>{focusBasculer();focusEtat.fin-=120000;focusPause();});
   etat=await page.evaluate(()=>({liste:statsLire(),resume:statsResume('jour',new Date(),statsLire())}));
   assert.equal(etat.liste.filter(e=>e.k==='lance').length,1); assert.ok(etat.resume.minutesFocus>=7 && etat.resume.minutesFocus<7.3);
   const uid=etat.liste.find(e=>e.k==='lance').u;
   await page.reload(); await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
   await page.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusCharger();});
   assert.equal(await page.evaluate(()=>focusStatsLancement),uid,'l’identifiant survit au rechargement');
   await page.evaluate(()=>{focusBasculer();focusEtat.fin-=focusEtat.total*1000; focusTick();});
   etat=await page.evaluate(()=>({liste:statsLire(),resume:statsResume('jour',new Date(),statsLire()),semaine:statsSemaine(new Date(),statsLire()).find(j=>j.aujourdhui)}));
   assert.equal(etat.liste.filter(e=>e.k==='lance').length,1); assert.equal(etat.liste.filter(e=>e.k==='focus').length,1);
   assert.equal(etat.liste.find(e=>e.k==='focus').lien,uid);
   assert.equal(etat.resume.minutesFocus,25,'la fin ne doit pas compter la durée deux fois');
   assert.equal(etat.semaine.minutes,25); assert.equal(etat.resume.score,100);
   await page.evaluate(()=>statsEnregistrer({k:'focus',m:25,lien:focusStatsLancement,u:statsLire().find(e=>e.k==='focus').u}));
   assert.equal(await page.evaluate(()=>statsLire().filter(e=>e.k==='focus').length),1,'fin répétée sans doublon');
   const fusion=await page.evaluate(()=>{
    const d=statsCleJour(new Date()), x={u:'x',k:'lance',d,sec:45},y={u:'x',k:'lance',d,sec:137};
    return [syncStatsFusionner([[x],[y]])[0],syncStatsFusionner([[y],[x]])[0]];
   });
   assert.equal(fusion[0].sec,137);assert.equal(fusion[1].sec,137);
   await page.evaluate(()=>{ focusChoisirMode('focus',false); focusRecommencer(); focusBasculer(); focusEtat.fin -= 12000; focusChoisirMode('short',false); });
   const interruption=await page.evaluate(()=>statsLire().filter(e=>e.k==='lance').at(-1));
   assert.ok(interruption.sec>=11 && interruption.sec<=13,'changement de mode avant 30 secondes conserve la durée');
   const retard = await page.evaluate(()=>{
    const d=statsCleJour(new Date()), data=[{u:'r',k:'lance',d,sec:4},{u:'r:fin',k:'focus',d,m:25,lien:'r'}];
    return {resume:statsResume('jour',new Date(),data),jour:statsSemaine(new Date(),data).find(j=>j.aujourdhui)};
   });
   assert.equal(retard.resume.minutesFocus,25,'une fin arrivée avant son pointage porte toute la durée');
   assert.equal(retard.jour.minutes,25);
   const minuit=await page.evaluate(()=>{
    const fin=new Date(), avant=new Date(fin); avant.setDate(avant.getDate()-1);
    const donnees=[{u:'nuit',k:'lance',d:statsCleJour(avant),sec:1200},{u:'nuit:fin',k:'focus',d:statsCleJour(fin),m:25,lien:'nuit'}];
    return {tout:statsResume('tout',fin,donnees),hier:statsResume('jour',avant,donnees),aujourdhui:statsResume('jour',fin,donnees)};
   });
   assert.equal(minuit.tout.minutesFocus,25,'la fin après minuit ne double pas la durée');
   assert.equal(minuit.hier.minutesFocus,25,'les anciennes séances sans détail restent attribuées au jour de départ');
   assert.equal(minuit.aujourdhui.minutesFocus,0);
   assert.equal(minuit.aujourdhui.minuteurs,1,'la fin est comptée au jour où elle a lieu');
   await page.evaluate(()=>{
    focusChoisirMode('focus',false); focusRecommencer(); focusBasculer();
    focusEtat.fin -= 90000; window.dispatchEvent(new Event('pagehide'));
   });
   let sauvegarde=await page.evaluate(()=>({id:focusStatsLancement,liste:statsLire()}));
   assert.ok(sauvegarde.liste.find(e=>e.u===sauvegarde.id).sec>=89,'page fermée : durée écoulée sauvée');
   await page.reload(); await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
   await page.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusCharger();focusPause();});
   assert.equal(await page.evaluate(()=>focusStatsLancement),sauvegarde.id,'le minuteur actif est repris sans nouveau départ');
   assert.equal(await page.evaluate(id=>statsLire().filter(e=>e.u===id).length,sauvegarde.id),1);
   await page.evaluate(()=>{focusBasculer();focusIsolerCompte();});
   const isole=await page.evaluate(()=>({running:focusEtat.running,id:focusStatsLancement,etat:JSON.parse(localStorage.getItem('studyPlanIB_focusEtat')||'null')}));
   assert.equal(isole.running,false,'un chrono actif est arrêté au changement de compte');
   assert.equal(isole.id,null); assert.ok(!isole.etat || !isole.etat.statsLancement,'la sauvegarde ne peut restaurer le départ du compte précédent');
   await page.reload(); await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
   assert.equal(await page.evaluate(()=>focusStatsLancement),null,'le chrono précédent ne revient pas après rechargement');
   assert.deepEqual(erreurs,[]); console.log('Statistiques interrompues et fusion OK',largeur);
   await ctx.close();
  }
  // Un autre onglet modifie le journal : l'affichage ouvert se met à jour.
  const onglets=await browser.newContext({serviceWorkers:'block'});
  const premier=await onglets.newPage(), second=await onglets.newPage();
  await premier.goto(base+'conditions.html'); await second.goto(base+'conditions.html');
  await premier.setContent('<main><div id="statsPeriodes"></div><p id="statsVide"></p><div id="statsCartes"></div><div id="statsSemaine"></div></main>');
  await premier.addScriptTag({url:base+'js/pages/statistiques.js'});
  await premier.evaluate(()=>{localStorage.removeItem(STATS_CLE);statsPeindre();});
  await second.evaluate(()=>{
    const d=new Date(), jour=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    localStorage.setItem('studyPlanIB_statsFocus',JSON.stringify([{u:'autre-onglet',k:'lance',d:jour,sec:120}]));
  });
  await premier.waitForFunction(()=>document.querySelector('.stats-carte-focus').textContent.includes('2 min'),null,{timeout:10000});
  console.log('Actualisation des statistiques entre onglets OK');
  await onglets.close();
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
