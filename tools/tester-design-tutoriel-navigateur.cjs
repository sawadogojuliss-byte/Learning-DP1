const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:375,height:800}});
 await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
 await page.evaluate(()=>{window.requestIdleCallback=()=>{};window.boiteEstAdmin=()=>true;window.boiteListesCache=null;window.boiteEcrireBoite=r=>{window.saved=r;return Promise.resolve(true)}});
 await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
 await page.evaluate(()=>tutorielMemoriser([{type:'tutoriel',id:'a',titre:'Vidéo A',section:'Planning',url:'https://drive.google.com/file/d/aaa/view',at:'2026-01-01',publie:1},{type:'tutoriel',id:'b',titre:'Vidéo B',section:'Planning',url:'https://drive.google.com/file/d/bbb/view',at:'2026-01-02',publie:1},{type:'tutoriel',id:'c',titre:'Vidéo C',section:'Révisions',url:'https://drive.google.com/file/d/ccc/view',at:'2026-01-03',publie:1}]));
 assert.equal(await page.locator('.tuto-section').count(),2);
 await page.locator('[data-tuto-choix="Planning"]').click();assert.equal(await page.locator('#tutorielSection').inputValue(),'Planning');
 await page.locator('[data-tuto-filtre="révisions"]').click();assert.equal(await page.locator('.tuto-section:visible').count(),1);
 await page.locator('[data-tuto-filtre=""]').click();
 await page.locator('[data-tuto-descendre="a"]').click(); await page.waitForFunction(()=>window.saved);
 assert.deepEqual(await page.evaluate(()=>window.saved.ordreVideos),['b','a']);
 assert.deepEqual(await page.evaluate(()=>tutorielGroupes().find(g=>g.cle==='planning').videos.map(v=>v.id)),['b','a']);
 assert.equal(await page.locator('[data-tuto-section="révisions"] .tuto-carte').count(),1);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 console.log('Design mobile : sections, choix, filtre, ordre dans la section et débordement OK (navigateur simulé).');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
