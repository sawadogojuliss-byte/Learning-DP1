const fs = require('node:fs');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
(async()=>{
 const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,headless:true,args:['--no-sandbox']});
 try {
  const page = await browser.newPage({viewport:{width:400,height:850}});
  await page.goto('data:text/html,<html><head></head><body></body></html>');
  await page.setContent(fs.readFileSync('pages/tutoriel.html','utf8'));
  await page.evaluate(()=>{
    window.requestIdleCallback=()=>{}; window.boiteEstAdmin=()=>true; window.boiteListesCache=null;
    window.compteClientId=()=> 'client-test'; window.compteChargerGIS=()=>Promise.resolve();
    window.__writes=[]; window.__calls=[]; window.boiteEcrireBoite=r=>{window.__writes.push(r);return Promise.resolve(true)};
    window.STUDYPLAN_FIREBASE_CONFIG={apiKey:'firebase-autre-projet',messagingSenderId:'203767781568'};
    window.STUDYPLAN_PICKER_API_KEY='picker-test'; window.STUDYPLAN_PICKER_PROJECT_NUMBER='775918983331';
    class View {setMimeTypes(){return this}}
    class Picker {setDeveloperKey(v){window.__pickerKey=v;return this} setAppId(v){window.__pickerApp=v;return this} setOAuthToken(){return this} addView(){return this} setCallback(cb){this.cb=cb;return this} build(){const cb=this.cb;return {setVisible(){cb({action:'picked',docs:[{id:'picked_123',name:'Vidéo sélectionnée'}]})}}}}
    window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'mock',expires_in:3600})})}},picker:{DocsView:View,PickerBuilder:Picker,ViewId:{DOCS:'docs'},Action:{PICKED:'picked'}}};
    window.fetch=(url,options)=>{window.__calls.push({url,body:options && options.body});return Promise.resolve({ok:true,status:200,json:()=>Promise.resolve(url.includes('upload/drive')?{id:'uploaded_123'}:{id:'permission'})})};
  });
  await page.addScriptTag({content:fs.readFileSync('js/pages/tutoriel.js','utf8')});
  await page.evaluate(()=>{tutorielDepuisFichier=()=>Promise.resolve([]);tutorielDepuisNtfy=()=>Promise.resolve([]);tutorielDepuisCoffres=()=>Promise.resolve([]);initTutoriel()});
  await page.locator('#tutorielSection').fill('Pomodoro'); await page.locator('#tutorielTitre').fill('Statistiques');
  await page.locator('#tutorielChoisirDrive').click();
  assert.match(await page.locator('#tutorielFichierNom').innerText(),/sélectionnée/);
  assert.deepEqual(await page.evaluate(()=>[window.__pickerKey,window.__pickerApp]),['picker-test','775918983331']);
  await page.locator('#tutorielPublier').click(); await page.waitForFunction(()=>window.__writes.length===1);
  let data=await page.evaluate(()=>({w:window.__writes[0],calls:window.__calls}));
  assert.equal(data.w.url,'https://drive.google.com/file/d/picked_123/view'); assert.equal(data.w.section,'Pomodoro'); assert.match(data.calls[0].url,/permissions/);
  await page.locator('#tutorielTitre').fill('Vidéo téléphone');
  await page.locator('#tutorielFichier').setInputFiles({name:'test.mp4',mimeType:'video/mp4',buffer:Buffer.from('video fictive')});
  await page.locator('#tutorielLien').fill('lien non valide');
  assert.equal(await page.locator('#tutorielPublier').isDisabled(),true,'un lien invalide ne doit pas publier le fichier choisi auparavant');
  await page.locator('#tutorielLien').fill('');
  await page.locator('#tutorielFichier').setInputFiles({name:'test.mp4',mimeType:'video/mp4',buffer:Buffer.from('video fictive')});
  await page.locator('#tutorielPublier').click(); await page.waitForFunction(()=>window.__writes.length===2);
  data=await page.evaluate(()=>({w:window.__writes[1],calls:window.__calls}));
  assert.equal(data.w.url,'https://drive.google.com/file/d/uploaded_123/view'); assert(data.calls.some(c=>c.url.includes('upload/drive')));
  console.log('Navigateur mobile : sélection Drive, fichier, partage et publication simulés : OK.');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
