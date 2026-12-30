// Reproduction des trois encarts à partir de données fictives, sans envoi réseau.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch({headless:true});
try { for (const width of [320,390,1280]) for (const lang of ['fr','en']) {
 const page=await browser.newPage({viewport:{width,height:850},serviceWorkers:'block'}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'));
 await page.evaluate(lang=>{
  StudyplanI18n.choisir(lang);document.documentElement.dataset.apparence='sombre';
  document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));
  document.getElementById('planningModal').classList.add('active');openSideMenu();
 },lang);
 const check=async (fg,bg)=>{
  const result=await page.evaluate(([a,b])=>{
   const f=document.querySelector(a),back=document.querySelector(b);if(!f||!back)throw Error('missing '+a+' / '+b);
   const rgb=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number);
   const lum=s=>rgb(s).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
   const fc=getComputedStyle(f).color,bc=getComputedStyle(back).backgroundColor, x=lum(fc),y=lum(bc);
   return {ratio:(Math.max(x,y)+.05)/(Math.min(x,y)+.05),background:bc};
  },[fg,bg]);assert.ok(result.ratio>=4.5,`${fg}: ${JSON.stringify(result)}`);return result.background;
 };
 const darkMenu=await check('#menuStatsGrid > div:first-child > p:last-child','#menuStatsGrid > div:first-child');
 await check('#menuStatsGrid > div:nth-child(2) > p:nth-child(2)','#menuStatsGrid > div:nth-child(2)');
 const wrapper=await page.locator('#menuStatsGrid').evaluate(e=>getComputedStyle(e.parentElement).backgroundColor);
 assert.notEqual(wrapper,'rgb(249, 250, 251)');
 await page.evaluate(()=>{
  closeSideMenu();document.getElementById('planningModal').classList.remove('active');document.getElementById('panelDevoirs').classList.add('active');
  ibYear='DP2';devoirsEcrireStore({bac:true,bacDemande:0,devoirs:[],examens:[]},{brut:true});devoirsRendre();
 });
 assert.equal(await page.locator('#devoirsBacReglage').isVisible(),true);
 await check('#devoirsBacReglage strong','#devoirsBacReglage');await check('#devoirsBacReglage button','#devoirsBacReglage button');
 await page.evaluate(()=>{document.getElementById('panelDevoirs').classList.remove('active');document.getElementById('panelFeedback').classList.add('active');initFeedback()});
 await check('#feedbackImages .boite-images-intro strong','#feedbackImages');await check('#feedbackImages .boite-images-conseil','#feedbackImages');
 await check('#feedbackImages .boite-images-selection','#feedbackImages .boite-images-selection');
 const bgDark=await page.locator('#feedbackImages').evaluate(e=>getComputedStyle(e).backgroundColor);
 await page.locator('#feedbackTexte').fill('Texte personnel fictif');
 await page.evaluate(()=>{boiteImagesEtat.feedback.images=[{src:'data:image/jpeg;base64,AAAA',nom:'fichier fictif.jpg'}];boiteImagesPeindre('feedback')});
 await check('#feedbackImages .boite-images-apercu button','#feedbackImages .boite-images-apercu');
 assert.match(await page.locator('#feedbackImages .boite-images-apercu').innerText(),/fichier fictif.jpg/);
 await page.evaluate(()=>document.documentElement.dataset.apparence='clair');
 assert.notEqual(await page.locator('#feedbackImages').evaluate(e=>getComputedStyle(e).backgroundColor),bgDark);
 assert.notEqual(await page.locator('#menuStatsGrid > div').first().evaluate(e=>getComputedStyle(e).backgroundColor),darkMenu);
 assert.equal(await page.locator('#feedbackTexte').inputValue(),'Texte personnel fictif');
 assert.match(await page.locator('#feedbackImages .boite-images-apercu').innerText(),/fichier fictif.jpg/);
 assert.deepEqual(errors,[]);await page.close();console.log(`Encarts sombres FR/EN : ${lang}, ${width} px`);
}} finally {await browser.close()}
