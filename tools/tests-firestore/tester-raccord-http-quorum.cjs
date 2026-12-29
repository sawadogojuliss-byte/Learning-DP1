'use strict';
/* Intégration STRICTEMENT fictive : émulateur Firestore local, identités
 * simulées, serveur local éphémère. Ne valide ni Auth réelle ni règles/IAM.
 * Aucun envoi, aucune donnée réelle, aucun déploiement. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const {creerApi}=require('../../services/api-tutoriels-securisee.cjs');
const {creerServeur}=require('../../services/transport-http-tutoriels.cjs');
const root=path.resolve(__dirname,'../..');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 const app=initializeApp({projectId:'demo-studyplan-http-quorum'}),db=getFirestore(app);
 const tokens={'Bearer fictif-1':'admin-1','Bearer fictif-2':'admin-2','Bearer fictif-3':'admin-3'};
 const autoriser=async c=>Object.prototype.hasOwnProperty.call(tokens,c.authorization)?tokens[c.authorization]:null;
 const api=creerApi({db,autoriser,horloge:()=>Date.parse('2026-01-01T00:00:00.000Z')});
 const serveur=creerServeur({api});
 await new Promise((resolve,reject)=>{serveur.once('error',reject);serveur.listen(0,'127.0.0.1',resolve);});
 const origin='http://127.0.0.1:'+serveur.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  const poster=async(token,body)=>fetch(origin+'/api/tutoriels',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body)});
  for(const width of [320,390,1440]){
   const id='video-fictive-'+width,cle=createHash('sha256').update(id).digest('hex');
   const cat=db.collection('tutoriel_catalogue_prive').doc(cle),dem=db.collection('tutoriel_suppressions').doc(cle),ret=db.collection('publie').doc('retrait_quorum_'+cle);
   const publie=await poster('fictif-1',{action:'publier',id,titre:'Tutoriel fictif',section:'Planning',url:'https://example.test/video.mp4'});
   assert.equal(publie.status,200);const {at}=await publie.json();
   assert.equal((await poster('intrus',{action:'confirmerSuppression',id,atAttendu:at,confirmation:true})).status,403);
   for(let i=1;i<=3;i++){
    const contexte=await browser.newContext({viewport:{width,height:850}}),p=await contexte.newPage();
    await p.goto(origin+'/'); // 404 volontaire : seule l'origine locale importe.
    await p.setContent('<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="app"></main></body></html>');
    await p.addStyleTag({content:fs.readFileSync(path.join(root,'css/pages/tutoriel-suppression-admin.css'),'utf8')});
    for(const fichier of ['js/services/tutoriel-api-client.js','js/pages/tutoriel-suppression-admin.js','js/services/tutoriel-suppression-raccord.js'])await p.addScriptTag({content:fs.readFileSync(path.join(root,fichier),'utf8')});
    await p.evaluate(async({token,id,at})=>{
      const client=StudyplanTutorielApi.creerClient({getToken:async()=>token,fetcher:window.fetch.bind(window)});
      await StudyplanTutorielSuppressionRaccord.monterSuppression({conteneur:document.querySelector('#app'),videos:[{id,titre:'Tutoriel fictif',at}],api:client,interfaceSuppression:StudyplanTutorielSuppressionAdmin});
    },{token:'fictif-'+i,id,at});
    assert.match(await p.locator('.tsa-statut').innerText(),new RegExp((i-1)+' sur 3'));
    if(i===1){
     await p.locator('.tsa-supprimer').click();await p.locator('.tsa-annuler').click();
     assert.equal((await dem.get()).exists,false,'annulation sans vote');
    }
    await p.locator('.tsa-supprimer').click();await p.locator('.tsa-confirmer').click();
    await p.locator('dialog').waitFor({state:'detached'});
    assert.match(await p.locator('.tsa-statut').innerText(),new RegExp(i+'(?: confirmations)? sur 3'));
    assert.equal((await dem.get()).data().confirmations.length,i);
    assert.equal((await cat.get()).data().retire,i===3);
    assert.equal((await ret.get()).exists,i===3);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await contexte.close();
   }
   const r=await poster('fictif-1',{action:'etatSuppression',id});
   const resultat=await r.json();assert.equal(resultat.statut,'supprimee');assert.equal(resultat.confirmations,3);
   assert(!JSON.stringify(resultat).includes('admin-'));
   console.log(width+' px : interface, HTTP local, authentification fictive et trois votes en transaction : OK');
  }
 }finally{
  if(browser)await browser.close();
  await new Promise(resolve=>serveur.close(resolve));await deleteApp(app);
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
