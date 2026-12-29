'use strict';
// Interface + client + règles fictifs sur émulateur local : jamais production.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const {initializeTestEnvironment}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,writeBatch,runTransaction,serverTimestamp}=require('firebase/firestore');
const firebase=require('firebase/compat/app');require('firebase/compat/firestore');
const {creerClient}=require('../../../js/services/tutoriel-quorum-firestore.js'),{changer}=require('./gestion-roles-demo.cjs');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local obligatoire');
 const root=path.resolve(__dirname,'../../..');
 const env=await initializeTestEnvironment({projectId:'demo-ui-roles',firestore:{rules:fs.readFileSync(path.join(__dirname,'revocation-DEMO-NE-PAS-PUBLIER.rules'),'utf8')}});
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const db=u=>env.authenticatedContext(u,claims).firestore();
 const dbA=db('admin-a'),dbB=db('admin-b'),dbC=db('admin-c'),dbD=db('admin-d');
 const collections={roles:'config_roles_demo',videos:'videos_generations_demo',retraits:'retraits_generations_demo',evenements:'evenements_generations_demo',horloges:'horloges_roles_demo'};
 const make=(base,u)=>creerClient({db:base,auth:{currentUser:{uid:u,isAnonymous:false}},collections,serverTimestamp:()=>firebase.firestore.FieldValue.serverTimestamp()});
 const a=make(dbA,'admin-a'),b=make(dbB,'admin-b'),c=make(dbC,'admin-c'),d=make(dbD,'admin-d');
 const id='video-ui',video=(x)=>doc(x,'videos_generations_demo',id),generation=(x,g)=>doc(x,'videos_generations_demo',id,'generations',String(g)),demande=(x,g)=>doc(x,'videos_generations_demo',id,'generations',String(g),'demande','etat'),vote=(x,g,u)=>doc(x,'videos_generations_demo',id,'generations',String(g),'votes',u);
 async function roles(ids){await env.withSecurityRulesDisabled(ctx=>changer(ctx.firestore(),ids));}
 async function modifier(g,titre){const batch=writeBatch(dbA),data={generation:g,titre,versionAt:`2020-01-01T00:00:00.${String(g).padStart(3,'0')}Z`};batch.set(video(dbA),data);batch.set(generation(dbA,g),data);await batch.commit();}
 async function pagePour(cl,width){
  const page=await browser.newPage({viewport:{width,height:850}});let reseau=0,appels=0;
  await page.route('**/*',r=>{reseau++;return r.abort();});
  await page.setContent('<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="app"></main></body></html>');
  await page.addStyleTag({content:fs.readFileSync(path.join(root,'css/pages/tutoriel-suppression-admin.css'),'utf8')});
  await page.addScriptTag({content:fs.readFileSync(path.join(root,'js/pages/tutoriel-suppression-admin.js'),'utf8')});
  await page.exposeBinding('demoConfirmer',async (_source,requete)=>{appels++;return cl.confirmerSuppression(requete);});
  async function remonter(){const etat=await cl.etatSuppression(id);await page.evaluate(({e,id})=>StudyplanTutorielSuppressionAdmin.monter(document.querySelector('#app'),[{id,titre:e.titre,at:e.at,suppression:e}],q=>window.demoConfirmer(q)),{e:etat,id});return etat;}
  return {page,remonter,reseau:()=>reseau,appels:()=>appels};
 }
 async function voter(p,n){await p.locator('.tsa-supprimer').click();await p.locator('.tsa-confirmer').click();await p.waitForFunction(t=>document.querySelector('.tsa-statut').textContent.includes(t),n===3?'3 confirmations sur 3':`${n} sur 3`);assert.equal(await p.locator('.tsa-supprimer').isDisabled(),true);}
 try{
  await roles(['admin-a','admin-b','admin-c','admin-d']);await modifier(1,'Vidéo fictive');
  const pa=await pagePour(a,320);await pa.remonter();
  await pa.page.locator('.tsa-supprimer').click();await pa.page.locator('.tsa-annuler').click();assert.equal(pa.appels(),0);
  await pa.page.locator('.tsa-supprimer').click();await modifier(2,'Vidéo modifiée');await pa.page.locator('.tsa-confirmer').click();
  await pa.page.waitForFunction(()=>document.querySelector('.tsa-erreur').textContent.includes('Vérifie'));
  assert.equal((await getDoc(demande(dbA,1))).exists(),false);assert.equal((await getDoc(demande(dbA,2))).exists(),false);
  await pa.remonter();await voter(pa.page,1);
  const pb=await pagePour(b,390);await pb.remonter();await pb.page.locator('.tsa-supprimer').click();
  await roles(['admin-a','admin-c','admin-d']);await pb.page.locator('.tsa-confirmer').click();
  await pb.page.waitForFunction(()=>document.querySelector('.tsa-erreur').textContent.includes('Vérifie'));
  assert.equal((await getDoc(vote(dbA,2,'admin-a'))).data().epoque,1);
  const pc=await pagePour(c,390);const nouveau=await pc.remonter();assert.equal(nouveau.confirmations,0);await voter(pc.page,1);
  await pa.remonter();await voter(pa.page,2);
  const pd=await pagePour(d,1440);await pd.remonter();await voter(pd.page,3);
  assert.equal((await getDoc(doc(dbA,'retraits_generations_demo',id))).data().retire,true);
  for(const p of [pa,pb,pc,pd]){assert.equal(await p.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.equal(p.reseau(),0);await p.page.close();}
  console.log('Interface fictive : annulation, édition, révocation et trois confirmations privées, 320/390/1440 : OK.');
 }finally{await browser.close();await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
