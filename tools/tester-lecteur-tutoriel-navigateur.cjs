const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:400,height:800}});
  await page.route('https://drive.google.com/**', route=>route.fulfill({status:200,contentType:'text/html',body:'<html><body>Lecteur simulé</body></html>'}));
  await page.goto('data:text/html,<html><body></body></html>');
  await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
  await page.evaluate(()=>{window.requestIdleCallback=()=>{};window.boiteEstAdmin=()=>false;window.boiteListesCache=null});
  await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
  await page.evaluate(()=>{
   window.exampleVideo={type:'tutoriel',id:'v1',titre:'Révisions',section:'Planning',url:'https://drive.google.com/file/d/video_test/view',at:'2026-01-01',publie:1};
   tutorielMemoriser([window.exampleVideo]);

  });
  await page.locator('[data-tuto-ouvrir]').click();
  await page.evaluate(()=>{document.querySelector('.tuto-video iframe').dataset.marqueur='present'});
  assert.equal(await page.locator('.tuto-video iframe').getAttribute('allowfullscreen'),'');
  assert.match(await page.locator('.tuto-video iframe').getAttribute('allow'),/fullscreen/);
  assert.match(await page.locator('.tuto-video iframe').getAttribute('src'),/drive\.google\.com\/file\/d\/video_test\/preview/);
  await page.evaluate(()=>{tutorielMemoriser([window.exampleVideo]);tutorielRendre();});
  assert.equal(await page.locator('.tuto-video iframe').getAttribute('data-marqueur'),'present','un résultat inchangé ne recharge pas le lecteur');
  await page.evaluate(()=>{window.__pleinEcran=0;document.querySelector('.tuto-video').requestFullscreen=()=>{window.__pleinEcran++;return Promise.resolve()}});
  await page.locator('[data-tutoriel-plein-ecran]').click(); assert.equal(await page.evaluate(()=>window.__pleinEcran),1);
  await page.locator('.tuto-fermer-lecteur').click();
  await page.evaluate(()=>{document.querySelector('.tuto-video').requestFullscreen=()=>Promise.reject(new Error('refus'))});
  await page.locator('[data-tutoriel-plein-ecran]').click();
  assert.equal(await page.locator('.tuto-video-agrandie').count(),1,'fallback intégré après refus');
  await page.locator('.tuto-fermer-lecteur').click();
  console.log('Lecteur : iframe intégré, contrôle plein écran, erreurs et absence de rechargement inutile OK (navigateur simulé).');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
