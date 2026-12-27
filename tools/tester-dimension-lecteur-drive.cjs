const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async () => {
 const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args:['--no-sandbox']});
 try { for (const width of [320, 390, 1440]) {
  const page = await browser.newPage({viewport:{width,height:850}});
  await page.route('https://drive.google.com/**', r => r.fulfill({contentType:'text/html',body:'<div style="min-width:640px;width:100%;height:100%;background:green">Lecteur Drive simulé</div>'}));
  await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
  await page.addStyleTag({content:'#panelTutoriel{display:block!important;position:relative!important}'});
  await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
  await page.evaluate(() => {window.boiteEstAdmin=()=>false; tutorielMemoriser([{type:'tutoriel',id:'v1',titre:'Révisions',section:'Planning',url:'https://drive.google.com/file/d/video_test/view',at:'2026-01-01',publie:1}]); document.querySelector('[data-tuto-ouvrir]').click();});
  const frame=page.locator('.tuto-video iframe'); await frame.waitFor();
  const dims=await frame.evaluate(el=>({w:el.clientWidth, parent:el.parentElement.clientWidth, rect:el.getBoundingClientRect().width}));
  assert.ok(dims.w>=640, 'viewport simulé suffisamment large');
  assert.ok(Math.abs(dims.rect-dims.parent)<2, 'lecteur ajusté au cadre');
  await page.evaluate(()=>document.querySelector('.tuto-video').requestFullscreen=()=>Promise.reject(new Error('simulation')));
  await page.locator('[data-tutoriel-plein-ecran]').click();
  assert.equal(await frame.evaluate(el=>getComputedStyle(el).transform),'none');
  await page.locator('.tuto-fermer-lecteur').click();
  assert.notEqual(await frame.evaluate(el=>getComputedStyle(el).transform),'none');
  await page.close();
 } console.log('Lecteur Drive simulé : dimensions, retour et plein écran OK.'); } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
