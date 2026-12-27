const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
 await page.addStyleTag({content:fs.readFileSync('css/pages/planning-panels.css','utf8')});
 await page.evaluate(()=>{
  document.querySelector('#panelTutoriel').classList.add('active');window.requestIdleCallback=()=>{};window.boiteEstAdmin=()=>true;window.boiteListesCache=null;
  window.compteClientId=()=> 'client-test';window.compteChargerGIS=()=>Promise.resolve();window.STUDYPLAN_PICKER_API_KEY='fake-key';window.STUDYPLAN_PICKER_PROJECT_NUMBER='123';window.__autorisations=0;
  class Vue{setMimeTypes(){return this}}
  class Picker{setDeveloperKey(){return this}setAppId(){return this}setOAuthToken(){return this}addView(){return this}setCallback(cb){window.__pickerCallback=cb;return this}build(){return{setVisible(){let fond=document.createElement('div');fond.className='picker-dialog-bg';fond.style.cssText='position:fixed;inset:0;z-index:1000;background:#0008';document.body.append(fond);let p=document.createElement('div');p.className='picker-dialog';p.style.cssText='position:fixed;top:100px;left:50px;width:260px;height:160px;z-index:1001;background:white';p.textContent='Fenêtre Drive simulée';document.body.append(p)}}}}
  window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>{window.__autorisations++;setTimeout(()=>o.callback({access_token:'test',expires_in:3600}),30)}})}},picker:{DocsView:Vue,PickerBuilder:Picker,ViewId:{DOCS:'docs'},Action:{PICKED:'picked'}}};
 });
 await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
 await page.evaluate(()=>{tutorielDepuisFichier=()=>Promise.resolve([]);tutorielDepuisNtfy=()=>Promise.resolve([]);tutorielDepuisCoffres=()=>Promise.resolve([]);initTutoriel()});
 await page.locator('#tutorielSection').fill('Planning');await page.locator('#tutorielTitre').fill('Ma vidéo');await page.locator('#tutorielChoisirDrive').click();
 await page.waitForSelector('.picker-dialog');
 assert.equal(await page.evaluate(()=>document.elementFromPoint(100,130).className),'picker-dialog','la fenêtre Drive doit être au-dessus du panneau admin');
 assert.equal(await page.locator('#tutorielChoisirDrive').isDisabled(),true,'pas de seconde ouverture');
 assert.equal(await page.evaluate(()=>window.__autorisations),1);
 await page.evaluate(()=>{window.__pickerCallback({action:'cancel'});document.querySelector('.picker-dialog').remove();document.querySelector('.picker-dialog-bg').remove()});
 assert.equal(await page.locator('#tutorielChoisirDrive').isEnabled(),true,'nouvel essai possible après annulation');
 assert.equal(await page.evaluate(()=>document.body.classList.contains('tutoriel-picker-ouvert')),false);
 await page.locator('#tutorielChoisirDrive').click();await page.waitForSelector('.picker-dialog');
 await page.evaluate(()=>{window.__pickerCallback({action:'picked',docs:[{id:'video_test',name:'Vidéo fictive',mimeType:'video/mp4'}]});document.querySelector('.picker-dialog').remove();document.querySelector('.picker-dialog-bg').remove()});
 assert.equal(await page.locator('#tutorielLien').inputValue(),'https://drive.google.com/file/d/video_test/view');
 assert.equal(await page.evaluate(()=>document.body.classList.contains('tutoriel-picker-ouvert')),false);
 await page.evaluate(()=>{window.STUDYPLAN_PICKER_API_KEY=''});
 await page.locator('#tutorielChoisirDrive').click();
 await page.waitForFunction(()=>document.getElementById('tutorielStatut').textContent.includes('Configure'));
 assert.equal(await page.locator('#tutorielChoisirDrive').isEnabled(),true,'nouvel essai possible après erreur de configuration');
 assert.equal(await page.evaluate(()=>document.body.classList.contains('tutoriel-picker-ouvert')),false);
 console.log('Picker simulé : après autorisation, fenêtre au-dessus du panneau, annulation, erreur et sélection OK.');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
