'use strict';
/* Auth et Firestore d'émulateurs locaux EXCLUSIVEMENT, aucune donnée réelle.
 * Le SDK Admin contourne les règles : cet essai ne valide pas IAM ni les
 * règles de production, ni une implémentation d'authentification Apps Script. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {getAuth}=require('firebase-admin/auth');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const {creerApi}=require('../../services/api-tutoriels-securisee.cjs');
const {creerServeur}=require('../../services/transport-http-tutoriels.cjs');
const {creerAutorisationAdmin}=require('../../services/autorisation-admin-firebase.cjs');
const root=path.resolve(__dirname,'../..');
const local=h=>/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(h||'');
(async()=>{
 const authHost=process.env.FIREBASE_AUTH_EMULATOR_HOST;
 if(!local(authHost)||!local(process.env.FIRESTORE_EMULATOR_HOST))throw Error('émulateurs locaux requis');
 const app=initializeApp({projectId:'demo-studyplan-auth-http'}),db=getFirestore(app),auth=getAuth(app);
 const autoriser=creerAutorisationAdmin({auth,uids:['admin-a','admin-b','admin-c'],emails:[]});
 const api=creerApi({db,autoriser,horloge:()=>Date.parse('2026-01-01T00:00:00.000Z')});
 const serveur=creerServeur({api});await new Promise((resolve,reject)=>{serveur.once('error',reject);serveur.listen(0,'127.0.0.1',resolve);});
 const origin='http://127.0.0.1:'+serveur.address().port;
 let browser;
 try{
  const jetons=[];
  for(const uid of ['admin-a','admin-b','admin-c','intrus']){
   const email=uid+'@example.test',password='fictif-test-123';
   await auth.createUser({uid,email,emailVerified:true,password});
   const r=await fetch('http://'+authHost+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
   assert.equal(r.status,200);const body=await r.json();assert.equal(typeof body.idToken,'string');jetons.push(body.idToken);
  }
  const poster=(jeton,body)=>fetch(origin+'/api/tutoriels',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+jeton},body:JSON.stringify(body)});
  const id='video-auth-fictive',cle=createHash('sha256').update(id).digest('hex'),ret=db.collection('publie').doc('retrait_quorum_'+cle);
  const publication=await poster(jetons[0],{action:'publier',id,titre:'Tutoriel fictif',section:'Planning',url:'https://example.test/video.mp4'});
  assert.equal(publication.status,200);const {at}=await publication.json();
  assert.equal((await poster(jetons[3],{action:'etatSuppression',id})).status,403);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
  for(let i=0;i<3;i++){
   const ctx=await browser.newContext({viewport:{width:390,height:850}}),p=await ctx.newPage();
   await p.goto(origin+'/');await p.setContent('<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="app"></main></body></html>');
   await p.addStyleTag({content:fs.readFileSync(path.join(root,'css/pages/tutoriel-suppression-admin.css'),'utf8')});
   for(const f of ['js/services/tutoriel-api-client.js','js/pages/tutoriel-suppression-admin.js','js/services/tutoriel-suppression-raccord.js'])await p.addScriptTag({content:fs.readFileSync(path.join(root,f),'utf8')});
   await p.evaluate(async({jeton,id,at})=>{const api=StudyplanTutorielApi.creerClient({getToken:async()=>jeton,fetcher:fetch.bind(window)});await StudyplanTutorielSuppressionRaccord.monterSuppression({conteneur:document.querySelector('#app'),videos:[{id,titre:'Tutoriel fictif',at}],api,interfaceSuppression:StudyplanTutorielSuppressionAdmin});},{jeton:jetons[i],id,at});
   assert.match(await p.locator('.tsa-statut').innerText(),new RegExp(i+' sur 3'));
   await p.locator('.tsa-supprimer').click();await p.locator('.tsa-confirmer').click();await p.locator('dialog').waitFor({state:'detached'});
   assert.equal((await ret.get()).exists,i===2);await ctx.close();
  }
  const etat=await poster(jetons[0],{action:'etatSuppression',id});assert.equal(etat.status,200);assert.equal((await etat.json()).confirmations,3);
  await auth.updateUser('admin-a',{disabled:true});
  assert.equal((await poster(jetons[0],{action:'etatSuppression',id})).status,403,'compte désactivé refusé');
  console.log('Raccord HTTP avec Auth/Firestore officiels ou indépendants : trois comptes fictifs, intrus et compte désactivé : OK. Aucun déploiement.');
 }finally{if(browser)await browser.close();await new Promise(resolve=>serveur.close(resolve));await deleteApp(app);}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
