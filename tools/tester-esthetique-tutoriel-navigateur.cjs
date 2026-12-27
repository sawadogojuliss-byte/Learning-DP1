const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});try{
 for(const width of [375,1440]){
  const page=await browser.newPage({viewport:{width,height:900}});
  await page.route('https://drive.google.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'lecteur simulé'}));
  await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
  await page.addStyleTag({content:fs.readFileSync('css/pages/admin-atelier.css','utf8')});
  await page.addStyleTag({content:'#panelTutoriel{display:block!important;position:relative!important}body{margin:0}'});
  await page.evaluate(()=>{document.querySelector('#panelTutoriel').classList.add('active');window.requestIdleCallback=()=>{};window.boiteEstAdmin=()=>false;window.boiteListesCache=null;window.langueTest='fr';window.StudyplanI18n={langue:()=>window.langueTest};});
  await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
  await page.evaluate(()=>{window.exemple={type:'tutoriel',id:'v1',titre:'Révisions',section:'Planning',url:'https://drive.google.com/file/d/video_test/view',at:'2026-01-01',publie:1};tutorielMemoriser([window.exemple]);});
  assert.equal(await page.locator('.tuto-intro-public h1').innerText(),'Tes tutoriels');
  assert.equal(await page.locator('.tuto-banniere-public').isVisible(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'pas de débordement horizontal');
  await page.locator('[data-tuto-ouvrir]').click();
  await page.evaluate(()=>{document.querySelector('.tuto-video iframe').dataset.test='stable';window.langueTest='en';document.dispatchEvent(new Event('studyplan:langue'))});
  assert.equal(await page.locator('.tuto-intro-public h1').innerText(),'Your tutorials');
  assert.equal(await page.locator('.tuto-video iframe').getAttribute('data-test'),'stable','changement de langue ne recharge pas la vidéo');
  await page.evaluate(()=>{document.documentElement.dataset.apparence='sombre'});
  assert.notEqual(await page.locator('.tuto-section').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(255, 255, 255)');
  await page.close();
 }
 console.log('Présentation publique : mobile, grand écran, sombre, traduction et conservation du lecteur OK (navigateur simulé).');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
