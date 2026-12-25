/* Décors vidéo : aucun compte ni donnée de production requis. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES ? path.resolve(process.env.STUDY_TEST_MODULES,'../package.json') : import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM ? null : require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
try {
 for (const viewport of [{width:320,height:568},{width:1280,height:800}]) {
  const context=await browser.newContext({viewport});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true});
  await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
  await page.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro')});
  for(let i=1;i<=11;i++){
   const id='video-'+String(i).padStart(2,'0');
   const before=await page.evaluate(id=>{const index=focusIndexParId(id);if(index<0)return null;focusPoserFond(index);return {id:FOCUS_FONDS[index].id,source:FOCUS_FONDS[index].video}},id);
   assert.equal(before?.id,id);assert.match(before.source,/\?v=hd202612$/);
   await page.waitForFunction(id=>{const v=document.querySelector('#focusBg .focus-fond-video');return v && v.dataset.fond===id && v.readyState>=1 && v.videoWidth>0},id,{timeout:45000});
   const result=await page.locator('#focusBg .focus-fond-video').evaluate(v=>({width:v.videoWidth,height:v.videoHeight,loop:v.loop,muted:v.muted}));
   assert.deepEqual(result,{width:1920,height:1080,loop:true,muted:true},id);
  }
  assert.deepEqual(errors,[]);await context.close();console.log(`Onze vidéos Full HD : boucle et chargement vérifiés à ${viewport.width} px`);
 }
} finally {await browser.close()}
