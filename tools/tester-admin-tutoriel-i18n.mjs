/* Tutoriels avec ressources fictives : aucun téléversement ni publication réelle. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM?null:require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
try{for(const width of [320,1280]){
 const context=await browser.newContext({viewport:{width,height:800}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
 await page.evaluate(()=>{window.tutorielEstAdmin=()=>true;window.tutorielCharger=()=>Promise.resolve([]);window.__sends=0;window.tutorielEnvoyer=()=>{__sends++;return Promise.resolve()};document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('panelTutoriel').classList.add('active');tutorielListe=[{type:'tutoriel',id:'faux',titre:'Titre personnel',url:'https://example.org/video.mp4',publie:1,at:'2026-12-01T00:00:00Z'}];tutorielRendre();tutorielActiverInsertion()});
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.match(await page.locator('#tutorielManque').innerText(),/first enter a title/);
 await page.locator('#tutorielTitre').fill('Tutoriel personnel');
 await page.evaluate(()=>tutorielActiverInsertion());assert.match(await page.locator('#tutorielManque').innerText(),/add a video/);
 await page.locator('#tutorielLien').fill('https://example.org/preview.mp4');await page.evaluate(()=>tutorielPoserLien());
 const preview=await page.locator('#tutorielApercu video').elementHandle();const viewer=await page.locator('#tutorielListe video').elementHandle();
 assert.match(await page.locator('#tutorielApercu').innerText(),/Preview, not yet published/);
 assert.equal(await page.locator('[data-tutoriel-retirer]').innerText(),'Remove');
 await page.evaluate(()=>StudyplanI18n.choisir('fr'));
 assert.equal(await page.locator('#tutorielTitre').inputValue(),'Tutoriel personnel');assert.equal(await page.locator('#tutorielLien').inputValue(),'https://example.org/preview.mp4');
 assert.equal(await page.locator('#tutorielApercu video').evaluate((e,old)=>e===old,preview),true,'aperçu conservé');
 assert.equal(await page.locator('#tutorielListe video').evaluate((e,old)=>e===old,viewer),true,'lecteur conservé');
 assert.equal(await page.locator('[data-tutoriel-retirer]').innerText(),'Retirer');assert.equal(await page.evaluate(()=>__sends),0);
 assert.deepEqual(errors,[]);await context.close();console.log(`Tutoriels FR/EN et lecteurs préservés à ${width} px`);
}}finally{await browser.close()}
