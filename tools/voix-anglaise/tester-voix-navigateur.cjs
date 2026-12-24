/* Parcours navigateur : anglais masculin, retour aux voix françaises, décodage des fichiers. */
const assert = require('node:assert/strict'), path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
 const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
 try {
  for (const width of [390, 1280]) {
   const ctx = await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'}), page = await ctx.newPage(), errors=[];
   page.on('pageerror', e => errors.push(String(e)));
   await ctx.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
   await ctx.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
   await page.goto(site); await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'), null, {timeout:60000});
   const selections = await page.evaluate(() => {
    const ancien = chronoLancerAnnonce, resultats = [];
    chronoLancerAnnonce = (n,t,p,s,o) => resultats.push({nom:n[0],type:t});
    try {
     localStorage.setItem('studyPlanIB_langueActive','en'); localStorage.setItem('studyPlanIB_voixType','masculine');
     for(let i=1;i<=60;i++) chronoAnnoncerPause(i,()=>{},false);
     chronoAnnoncerFinSerie(()=>{},true); chronoAnnoncerFinSerie(()=>{},false); chronoAnnoncerReprise(()=>{});
     localStorage.setItem('studyPlanIB_langueActive','fr'); chronoAnnoncerPause(5,()=>{},false); chronoAnnoncerReprise(()=>{});
     localStorage.setItem('studyPlanIB_langueActive','en');localStorage.setItem('studyPlanIB_voixType','feminine'); for(let i=1;i<=60;i++) chronoAnnoncerPause(i,()=>{},false); chronoAnnoncerFinSerie(()=>{},true); chronoAnnoncerFinSerie(()=>{},false); chronoAnnoncerReprise(()=>{}); localStorage.setItem('studyPlanIB_langueActive','fr'); chronoAnnoncerPause(5,()=>{},false); chronoAnnoncerReprise(()=>{});
    } finally {chronoLancerAnnonce=ancien;}
    return resultats;
   });
   for(let i=1;i<=60;i++) assert.equal(selections[i-1].nom, 'anglais-pause-'+String(i).padStart(2,'0'));
   assert.deepEqual(selections.slice(60,65).map(x=>x.nom), ['anglais-fin-une','anglais-fin-serie','anglais-reprise','masculine-complet-5','masculine-reprise']);
   for(let i=1;i<=60;i++) assert.deepEqual(selections[64+i], {nom:'anglaise-feminine-pause-'+String(i).padStart(2,'0'),type:'feminine'});
   assert.deepEqual(selections.slice(125).map(x=>x.nom), ['anglaise-feminine-fin-une','anglaise-feminine-fin-serie','anglaise-feminine-reprise','feminine-complet-5','feminine-reprise']);
   if(width===390){
    const validation=await page.evaluate(async()=>{
     const noms=Array.from({length:60},(_,i)=>'anglais-pause-'+String(i+1).padStart(2,'0')).concat(['anglais-fin-une','anglais-fin-serie','anglais-reprise']);
     noms.push(...Array.from({length:60},(_,i)=>'anglaise-feminine-pause-'+String(i+1).padStart(2,'0')), 'anglaise-feminine-fin-une','anglaise-feminine-fin-serie','anglaise-feminine-reprise');
     const ctx=new (window.AudioContext||window.webkitAudioContext)();
     try {
      for(const nom of noms){
       const reponse=await fetch(chronoVoixUrl(nom)); if(!reponse.ok) throw new Error(nom+': HTTP '+reponse.status);
       const audio=await ctx.decodeAudioData(await reponse.arrayBuffer());
       if(!audio.duration || audio.duration>15) throw new Error(nom+': durée '+audio.duration);
      }
      return noms.length;
     } finally {await ctx.close();}
    });
    assert.equal(validation,126);
   }
   assert.deepEqual(errors,[]);await ctx.close();console.log('Voix anglaise et préservation des voix françaises OK',width);
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
