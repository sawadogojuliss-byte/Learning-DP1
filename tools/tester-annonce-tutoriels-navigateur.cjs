const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{let browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});try {
 for(const width of [320,390,1440]){
  let p=await browser.newPage({viewport:{width,height:850}});
  await p.goto('file://' + process.cwd() + '/pages/tutoriel.html');
  await p.setContent('<html><head>'+fs.readFileSync('pages/tutoriel.html','utf8').match(/<style>[\s\S]*?<\/style>/)[0]+'</head><body><div id="planningModal" class="active"><button id="origine">Planning</button></div><div class="app-panel" id="panelTutoriel"></div></body></html>');
  await p.evaluate(()=>{window.state={uid:'alice',isAnonymous:false};window.db={};window.compteSession={sub:'alice'};window.tutorielCharge=true;window.tutorielListe=[{id:'a',titre:'Réviser avec soin',section:'Révisions',publie:1,at:'2026-12-25'},{id:'b',titre:'<img src=x onerror=alert(1)>',section:'Planning',publie:1,at:'2026-12-26'}];window.tutorielPublies=a=>a.filter(v=>v.publie);window.tutorielBilingue=(fr,en)=>window.langue==='en'?en:fr;window.boiteFirebasePret=()=>Promise.resolve();function store(){return{collection:()=>({doc:uid=>({get:()=>Promise.resolve({exists:!!window.db[uid],data:()=>({videos:window.db[uid]||[]})}),set:o=>{window.db[uid]=[...new Set([...(window.db[uid]||[]),...o.videos])];return Promise.resolve()}})})}}store.FieldValue={arrayUnion:(...ids)=>ids};window.firebase={auth:()=>({currentUser:window.state,onAuthStateChanged:cb=>{window.authCb=cb;cb(window.state)}}),firestore:store};window.memoireAller=x=>window.destination=x});
  await p.addScriptTag({content:fs.readFileSync('js/pages/tutoriel-annonce.js','utf8')});await p.waitForSelector('dialog[open]');
  assert.equal(await p.locator('.tuto-nouv-item').count(),2);assert.equal(await p.locator('.tuto-nouv-liste img').count(),0,'titre échappé');
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  if(width===390)await p.screenshot({path:'/tmp/annonce-tutoriel-mobile.png'});if(width===1440)await p.screenshot({path:'/tmp/annonce-tutoriel-desktop.png'});
  await p.locator('.tuto-nouv-voir').click();assert.equal(await p.evaluate(()=>window.destination),'tutoriel');assert.deepEqual((await p.evaluate(()=>window.db.alice)).sort(),['a','b']);
  await p.evaluate(()=>{window.TutorielAnnonce.actualiser()}); await p.waitForTimeout(250);assert.equal(await p.locator('dialog[open]').count(),0);
  await p.evaluate(()=>{window.state={uid:'bob',isAnonymous:false};window.compteSession={sub:'bob'};window.authCb(window.state)});await p.waitForSelector('dialog[open]');
  await p.evaluate(()=>{window.langue='en';document.dispatchEvent(new Event('studyplan:langue'));document.documentElement.dataset.apparence='sombre'});
  assert.match(await p.locator('#tutoNouveautesTitre').innerText(),/discover/i);
  assert.notEqual(await p.locator('dialog').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(245, 250, 247)','mode sombre');
  await p.locator('.tuto-nouv-plus-tard').click();assert.equal(await p.evaluate(()=>window.db.bob),undefined,'plus tard ne marque rien');
  await p.close();
 }
 console.log('Annonce : regroupement, accès, mémorisation par compte, différé, protection HTML et mobile OK (simulé).');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
