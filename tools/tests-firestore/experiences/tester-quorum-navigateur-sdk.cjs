'use strict';
/* Firebase SDK exécuté dans Chromium, exclusivement contre l'émulateur local.
 * Les comptes et rôles sont fictifs ; aucun site réel n'est ouvert. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const {changer}=require('./gestion-roles-demo.cjs');
const {preparer}=require('../../../services/preparer-index-quorum.cjs');
const {verifier}=require('../../../services/verifier-index-quorum.cjs');
const root=path.resolve(__dirname,'../../..'),firebaseRoot=path.dirname(require.resolve('firebase/package.json'));
(async()=>{
 const host=process.env.FIRESTORE_EMULATOR_HOST||'';
 if(!/^(localhost|127\.0\.0\.1):\d+$/.test(host))throw Error('émulateur local requis');
 const [hostname,port]=host.split(':'),projectId='demo-quorum-browser-sdk';
 const env=await initializeTestEnvironment({projectId,firestore:{rules:fs.readFileSync(path.join(__dirname,'revocation-DEMO-NE-PAS-PUBLIER.rules'),'utf8')}});
 const serveur=http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="panelTutoriel"><div id="tutorielCompose"><p id="tutorielStatut"></p></div><div id="tutorielListe"></div><p id="tutorielVide"></p></main></body></html>');});
 await new Promise(resolve=>serveur.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{
  // L'index est préparé depuis des événements fictifs au format du site.
  // Le contexte privilégié d'essai ne constitue pas une migration réelle.
  const sources=[{type:'tutoriel',id:'video-browser',at:'2020-01-01T00:00:00.000Z',titre:'Vidéo fictive',section:'Planning',url:'https://example.test/video.mp4',publie:1},{type:'tutoriel',id:'video-retiree',at:'2020-01-02T00:00:00.000Z',publie:0,retire:1,titre:'',url:''}];
  const entree={evenementsFirestore:sources,evenementsFichier:[],inventaireComplet:true,horloge:Date.parse('2020-01-03T00:00:00.000Z')};
  const plan=preparer(entree);
  assert.equal(plan.pretPourMigration,false);
  await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();await changer(db,['admin-a','admin-b','admin-c']);
   const batch=db.batch();
   for(const v of plan.videos)batch.set(db.collection('videos_generations_demo').doc(v.id),v.document);
   for(const g of plan.generations)batch.set(db.collection('videos_generations_demo').doc(g.videoId).collection('generations').doc(g.generation),g.document);
   for(const r of plan.retraits)batch.set(db.collection('retraits_generations_demo').doc(r.id),r.document);
   await batch.commit();
   // Lecture fictive de toutes les générations sous les parents connus ;
   // elle ne prouve pas l'absence de sous-collections orphelines en production.
   const vs=await db.collection('videos_generations_demo').get();
   const videos=vs.docs.map(d=>({id:d.id,document:d.data()})),generations=[];
   for(const v of vs.docs){const gs=await v.ref.collection('generations').get();for(const g of gs.docs)generations.push({videoId:v.id,generation:g.id,document:g.data()});}
   const rs=await db.collection('retraits_generations_demo').get();
   const retraits=rs.docs.map(d=>({id:d.id,document:d.data()}));
   assert.deepEqual(verifier({sources:entree,instantane:{lectureComplete:true,videos,generations,retraits}}),{videos:2,generations:2,retraits:1,pretPourMigration:false});
  });
  // L'index initial conserve aussi les retraits historiques : aucun admin ne
  // peut réutiliser l'identifiant en créant une nouvelle génération.
  const admin=env.authenticatedContext('admin-a',{email_verified:true,firebase:{sign_in_provider:'google.com'}}).firestore();
  const ancienne=admin.collection('videos_generations_demo').doc('video-retiree'),tentative=admin.batch(),reprise={generation:2,titre:'Réutilisation',versionAt:'2020-01-03T00:00:00.000Z'};
  tentative.set(ancienne,reprise);tentative.set(ancienne.collection('generations').doc('2'),reprise);await assertFails(tentative.commit());
  async function pageAdmin(uid,width){
   const page=await browser.newPage({viewport:{width,height:850}}),erreurs=[];
   page.on('pageerror',e=>erreurs.push(e.message));
   await page.route('**/*',route=>{const h=new URL(route.request().url()).hostname;if(h==='127.0.0.1'||h==='localhost')return route.continue();return route.abort();});
   await page.goto(`http://127.0.0.1:${serveur.address().port}/`);
   await page.evaluate(()=>{window.requestIdleCallback=()=>0;window.boiteEstAdmin=()=>true;});
   for(const fichier of [path.join(firebaseRoot,'firebase-app-compat.js'),path.join(firebaseRoot,'firebase-firestore-compat.js'),path.join(root,'js/services/tutoriel-quorum-firestore.js'),path.join(root,'js/services/tutoriel-quorum-raccord.js'),path.join(root,'js/services/tutoriel-retraits-publics.js'),path.join(root,'js/pages/tutoriel-suppression-admin.js'),path.join(root,'js/pages/tutoriel.js')])await page.addScriptTag({content:fs.readFileSync(fichier,'utf8')});
   await page.addStyleTag({content:fs.readFileSync(path.join(root,'css/pages/tutoriel-suppression-admin.css'),'utf8')});
   await page.evaluate(async ({uid,hostname,port,projectId})=>{
    const app=firebase.initializeApp({apiKey:'fictif',projectId,appId:'app-fictive'}),db=app.firestore();window.dbEssai=db;
    db.useEmulator(hostname,Number(port),{mockUserToken:{sub:uid,user_id:uid,email_verified:true,firebase:{sign_in_provider:'google.com'}}});
    const auth={currentUser:{uid,isAnonymous:false}},collections={roles:'config_roles_demo',videos:'videos_generations_demo',retraits:'retraits_generations_demo',evenements:'evenements_generations_demo',horloges:'horloges_roles_demo'};
    window.client=StudyplanTutorielQuorumFirestore.creerClient({db,auth,collections,serverTimestamp:()=>firebase.firestore.FieldValue.serverTimestamp()});
    tutorielListe=[{type:'tutoriel',id:'video-browser',titre:'Vidéo fictive',at:'2020-01-01T00:00:00.000Z',section:'Planning',url:'https://example.test/video.mp4',publie:1}];
    tutorielRendre();
    // Sans configuration explicite, le bouton réel reste bloqué.
    document.querySelector('[data-tutoriel-retirer]').click();
    if (!document.querySelector('#tutorielStatut').textContent.includes('temporairement indisponible')) throw Error('retrait non bloqué');
    tutorielConfigurerQuorumEssai({client:window.client,raccord:StudyplanTutorielQuorumRaccord,interfaceSuppression:StudyplanTutorielSuppressionAdmin});
   },{uid,hostname,port,projectId});
   await page.locator('[data-tutoriel-retirer]').click();
   await page.waitForSelector('#tutorielQuorumEssai .tsa-supprimer');
   return {page,erreurs};
  }
  async function voter(client,n){
   await client.page.locator('.tsa-supprimer').click();await client.page.locator('.tsa-confirmer').click();
   await client.page.waitForFunction(n=>document.querySelector('.tsa-statut').textContent.includes(n===3?'3 confirmations sur 3':`${n} sur 3`),n,{timeout:20000});
   assert.equal(await client.page.locator('.tsa-supprimer').isDisabled(),true);
  }
  const a=await pageAdmin('admin-a',320);await a.page.locator('.tsa-supprimer').click();await a.page.locator('.tsa-annuler').click();
  // Un changement de rôle local après ouverture bloque l'appel au client ; une
  // nouvelle ouverture avec l'état du catalogue est nécessaire.
  await a.page.locator('.tsa-supprimer').click();await a.page.evaluate(()=>{window.boiteEstAdmin=()=>false;});
  await a.page.locator('.tsa-confirmer').click();await a.page.waitForSelector('.tsa-erreur:not(:empty)');
  assert.equal((await a.page.evaluate(()=>window.client.etatSuppression('video-browser'))).confirmations,0);
  await a.page.evaluate(()=>{window.boiteEstAdmin=()=>true;});await a.page.locator('[data-tutoriel-retirer]').click();
  await a.page.waitForFunction(()=>document.querySelector('.tsa-supprimer') && !document.querySelector('.tsa-supprimer').disabled);
  await a.page.evaluate(()=>{
   tutorielListe.push({type:'tutoriel',id:'autre-video',titre:'Autre vidéo',at:'2020-01-01T00:00:00.000Z',section:'Planning',url:'https://example.test/autre.mp4',publie:1});
   window.etatRetraits='attente';
   window.arreterRetraits=StudyplanTutorielRetraitsPublics.suivre({db:window.dbEssai,collection:'evenements_generations_demo',notifier:e=>{
    window.etatRetraits=e.statut;
    if(e.statut==='synchronise'){
     try{tutorielMemoriser(StudyplanTutorielRetraitsPublics.verifierCompatibilite(tutorielLireLocal().concat(tutorielListe),e.retraits));}
     catch(_){window.etatRetraits='cache-incompatible';}
    }
   }});
  });
  await a.page.waitForFunction(()=>window.etatRetraits==='synchronise');
  await voter(a,1);
  const aRecharge=await pageAdmin('admin-a',320);
  assert.equal(await aRecharge.page.locator('.tsa-supprimer').isDisabled(),true);
  assert.match(await aRecharge.page.locator('.tsa-statut').textContent(),/1 sur 3/);
  const b=await pageAdmin('admin-b',390);await voter(b,2);const c=await pageAdmin('admin-c',1440);await voter(c,3);
  // La photographie serveur suivie en direct propage le troisième vote à la
  // vraie page, sans attendre une lecture paginée ou effacer l'autre vidéo.
  await a.page.waitForFunction(()=>window.etatRetraits==='synchronise' && !document.querySelector('[data-tutoriel-retirer="video-browser"]'));
  assert.equal(await a.page.locator('[data-tutoriel-retirer="autre-video"]').count(),1);
  const trouves=await a.page.evaluate(()=>StudyplanTutorielRetraitsPublics.charger({db:window.dbEssai,collection:'evenements_generations_demo',champIdentifiant:firebase.firestore.FieldPath.documentId(),taillePage:1}));
  assert.equal(trouves.length,1);assert.equal(trouves[0].id,'video-browser');
  // Une suppression privilégiée fictive du retrait ne doit pas être
  // interprétée comme un catalogue intact ; signaler l'incohérence.
  await env.withSecurityRulesDisabled(async ctx=>ctx.firestore().collection('evenements_generations_demo').doc('video-browser').delete());
  await a.page.waitForFunction(()=>window.etatRetraits==='invalide');
  assert.equal(await a.page.locator('[data-tutoriel-retirer="video-browser"]').count(),0);
  await env.withSecurityRulesDisabled(async ctx=>ctx.firestore().collection('evenements_generations_demo').doc('video-browser').set(trouves[0]));
  await a.page.waitForFunction(()=>window.etatRetraits==='synchronise');
  await a.page.evaluate(()=>window.arreterRetraits());
  for(const x of [a,aRecharge,b,c]){assert.deepEqual(x.erreurs,[]);assert.equal(await x.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);await x.page.close();}
  const publicDb=env.unauthenticatedContext().firestore(),evenement=(await publicDb.collection('evenements_generations_demo').doc('video-browser').get()).data();
  assert.equal(evenement.id,'video-browser');assert.equal(evenement.retire,1);assert.equal(evenement.publie,0);
  console.log('Page tutoriel réelle + SDK Firestore : annulation puis trois votes, raccord et événement fictifs : OK.');
 }finally{await browser.close();await new Promise(resolve=>serveur.close(resolve));await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
