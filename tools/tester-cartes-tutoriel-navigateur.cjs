const fs=require('node:fs'),assert=require('node:assert/strict');const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});try{
 for(const width of [320,390,1440]){
  const page=await browser.newPage({viewport:{width,height:850}});
  await page.route('https://drive.google.com/**',r=>r.fulfill({status:200,contentType:'text/html',body:'lecteur fictif'}));
  await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
  await page.addStyleTag({content:fs.readFileSync('css/pages/admin-atelier.css','utf8')});
  await page.addStyleTag({content:'#panelTutoriel{display:block!important;position:relative!important}body{margin:0}'});
  await page.evaluate(()=>{document.querySelector('#panelTutoriel').classList.add('active');window.requestIdleCallback=()=>{};window.boiteEstAdmin=()=>false;window.boiteListesCache=null;window.langueTest='fr';window.StudyplanI18n={langue:()=>window.langueTest}});
  await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
  await page.evaluate(()=>{window.exemple={type:'tutoriel',id:'v1',titre:'Révisions',section:'Planning',url:'https://drive.google.com/file/d/video_test/view',at:'2026-01-01',publie:1};tutorielMemoriser([window.exemple]);document.querySelector('.tuto-video').requestFullscreen=()=>Promise.reject(new Error('non supporté'))});
  const cadre=await page.locator('.tuto-video').boundingBox(), carte=await page.locator('.tuto-carte').boundingBox();
  assert.ok(Math.abs(cadre.width/cadre.height-16/9)<.03,'format vidéo non recadré');
  assert.ok(Math.abs((cadre.x-carte.x)-(carte.x+carte.width-cadre.x-cadre.width))<3,'cadre centré');
  assert.equal(await page.locator('.tuto-apercu-type').innerText(),'GUIDE VIDÉO');
  await page.evaluate(()=>{window.langueTest='en';document.dispatchEvent(new Event('studyplan:langue'))});
  assert.equal(await page.locator('.tuto-apercu-type').innerText(),'VIDEO GUIDE');
  await page.locator('[data-tutoriel-plein-ecran]').click();
  const plein=await page.locator('.tuto-video-agrandie').boundingBox();
  assert.ok(plein.width>=width-1 && plein.height>=849,'plein écran intégré couvre le viewport même avec la souris sur la carte');
  assert.equal(await page.locator('.tuto-video iframe').count(),1);
  await page.locator('.tuto-fermer-lecteur').click();
  assert.equal(await page.locator('.tuto-video iframe').count(),1,'fermer conserve le lecteur');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.close();
 }
 console.log('Cartes utilisateur : cadre centré 16:9, mobile, traduction et plein écran conservé OK (navigateur simulé).');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
