// Navigation, identité et transport fictifs : aucun appel ni e-mail réel.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire((process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules')+'/package.json');
const {chromium}=require('playwright');
const base=process.env.STUDY_SITE||'http://127.0.0.1:8557/';
const browser=await chromium.launch({headless:true});
try {
 for(const width of [320,1280]) {
  const page=await browser.newPage({viewport:{width,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://example.test/**',route=>route.fulfill({contentType:'text/html',body:'<header><span id="joursFlamme"></span></header><div><button id="salonCreer">Create</button></div>'}));
  await page.goto('https://example.test/?essai-salons=1');
  await page.evaluate(()=>{
   window.language='fr';window.StudyplanI18n={langue:()=>window.language};window.__externalCalls=0;
   window.firebase={apps:[{}],auth:()=>({currentUser:null,onAuthStateChanged:cb=>cb(null)})};
   window.fetch=async url=>{if(url==='data/salons-planifies.json')return {ok:true,json:async()=>({url:''})};window.__externalCalls++;throw Error('Unexpected call');};
  });
  const script=await (await page.request.get(base+'js/pages/salons-planifies.js')).text();await page.addScriptTag({content:script});
  await page.click('#salonsPlanifiesOuvrir');await page.waitForSelector('#salonsEssaiActiver');
  assert.match(await page.locator('.salons-essai p').innerText(),/mails de test sont réels/);
  await page.evaluate(()=>{window.language='en';document.dispatchEvent(new Event('studyplan:langue'));});
  assert.match(await page.locator('.salons-essai p').innerText(),/Test sessions and emails are real/);
  await page.click('#salonsEssaiActiver');
  assert.equal((await page.locator('#salonsEssaiStatut').innerText()).trim(),'Sign in with Google first.');
  await page.evaluate(()=>{window.language='fr';document.dispatchEvent(new Event('studyplan:langue'));});
  assert.match(await page.locator('#salonsEssaiStatut').innerText(),/Connecte-toi d’abord/);
  await page.evaluate(()=>{window.firebase.auth=()=>({currentUser:{uid:'fake',isAnonymous:false,providerData:[{providerId:'google.com'}]}});window.language='en';document.dispatchEvent(new Event('studyplan:langue'));window.confirm=message=>{window.__confirmation=message;return false;};});
  await page.click('#salonsEssaiActiver');
  assert.match(await page.evaluate(()=>window.__confirmation),/reminders will be real/);
  assert.equal(await page.evaluate(()=>window.__externalCalls),0);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('studyPlanIB_essaiSalons')),null);
  assert.deepEqual(errors,[]);await page.close();console.log('Essai privé FR/EN, avertissement et annulation : '+width+' px');
 }
}finally{await browser.close();}
