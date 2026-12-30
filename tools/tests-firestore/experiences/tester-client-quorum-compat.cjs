'use strict';
/* Client navigateur compatible SDK Firebase historique, règles fictives seules. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const firebase=require('firebase/compat/app');require('firebase/compat/firestore');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const {changer}=require('./gestion-roles-demo.cjs');
const {verifierRetrait}=require('./verifier-lecteurs.cjs');
const {creerClient}=require('../../../js/services/tutoriel-quorum-firestore.js');
const {monter}=require('../../../js/services/tutoriel-quorum-raccord.js');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local obligatoire');
 const env=await initializeTestEnvironment({projectId:'demo-compat-quorum',firestore:{rules:fs.readFileSync(path.join(__dirname,'revocation-DEMO-NE-PAS-PUBLIER.rules'),'utf8')}});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const noms={roles:'config_roles_demo',videos:'videos_generations_demo',retraits:'retraits_generations_demo',evenements:'evenements_generations_demo',horloges:'horloges_roles_demo'};
 function utilisateur(uid){
  const db=env.authenticatedContext(uid,claims).firestore(),auth={currentUser:{uid,isAnonymous:false}};
  const client=creerClient({db,auth,collections:noms,serverTimestamp:()=>firebase.firestore.FieldValue.serverTimestamp()});
  return {db,auth,client};
 }
 const a=utilisateur('admin-a'),b=utilisateur('admin-b'),c=utilisateur('admin-c');
 async function roles(ids){await env.withSecurityRulesDisabled(ctx=>changer(ctx.firestore(),ids));}
 async function video(id,g,titre){const d={generation:g,titre,versionAt:`2020-01-01T00:00:00.${String(g).padStart(3,'0')}Z`},r=a.db.collection(noms.videos).doc(id),batch=a.db.batch();batch.set(r,d);batch.set(r.collection('generations').doc(String(g)),d);await batch.commit();}
 const voter=(u,id,at)=>u.client.confirmerSuppression({videoId:id,atAttendu:at,confirmation:true});
 try{
  await roles(['admin-a','admin-b','admin-c']);await video('video-compat',1,'Titre initial');
  const ancienne=await a.client.etatSuppression('video-compat');
  await assert.rejects(a.client.confirmerSuppression({videoId:'video-compat',atAttendu:ancienne.at,confirmation:false}),/confirmation-requise/);
  await video('video-compat',2,'Titre modifié');
  await assert.rejects(voter(a,'video-compat',ancienne.at),/confirmation-perimee/);
  const nouveau=await a.client.etatSuppression('video-compat');assert.equal(nouveau.titre,'Titre modifié');
  let affiche;
  const ui={monter:(conteneur,liste,confirmer)=>{affiche={conteneur,liste,confirmer};return affiche;}};
  const videos=[{id:'video-compat',titre:'Titre modifié',at:'2020-01-01T00:00:00.002Z'}];
  await assert.rejects(monter({conteneur:{},videos:[{...videos[0],titre:'Ancien titre'}],client:a.client,interfaceSuppression:ui}),/catalogue-perime/);
  await assert.rejects(monter({conteneur:{},videos:[{...videos[0],at:'2020-01-01T00:00:00.001Z'}],client:a.client,interfaceSuppression:ui}),/catalogue-perime/);
  assert.equal(affiche,undefined);
  await monter({conteneur:{},videos,client:a.client,interfaceSuppression:ui});
  assert.equal(affiche.liste[0].at,nouveau.at);
  assert.equal((await affiche.confirmer({videoId:'video-compat',atAttendu:affiche.liste[0].at,confirmation:true})).confirmations,1);
  assert.equal((await voter(a,'video-compat',nouveau.at)).confirmations,1);
  assert.equal((await voter(b,'video-compat',nouveau.at)).confirmations,2);
  assert.equal((await c.client.etatSuppression('video-compat')).aConfirme,false);
  assert.equal((await voter(c,'video-compat',nouveau.at)).statut,'supprimee');
  const publicDb=env.unauthenticatedContext().firestore();
  const event=(await publicDb.collection(noms.evenements).doc('video-compat').get()).data();verifierRetrait(event);
  await assertFails(a.db.collection(noms.videos).doc('video-compat').collection('generations').doc('2').collection('votes').doc('admin-b').get());
  await assert.rejects(a.client.etatSuppression('../mauvais'),/identifiant-incompatible/);
  const ancienUtilisateur=a.auth.currentUser;a.auth.currentUser={uid:'admin-a',isAnonymous:true};
  await assert.rejects(a.client.etatSuppression('video-compat'),/connexion-requise/);a.auth.currentUser=ancienUtilisateur;
  // Trois confirmations déclenchées simultanément : chaque compte ne vote
  // qu'une fois. Un refus de transaction est traité comme résultat incertain,
  // jamais rejoué automatiquement ; on relit avant toute action ultérieure.
  await video('video-course-compat',1,'Vidéo en concurrence');
  const acteurs=[a,b,c],versions=await Promise.all(acteurs.map(u=>u.client.etatSuppression('video-course-compat')));
  const resultats=await Promise.allSettled(acteurs.map((u,i)=>voter(u,'video-course-compat',versions[i].at)));
  const lectures=await Promise.all(acteurs.map(u=>u.client.etatSuppression('video-course-compat')));
  assert(lectures.every(e=>e.confirmations===lectures[0].confirmations));
  assert.equal(lectures.filter(e=>e.aConfirme).length,lectures[0].confirmations);
  for(let i=0;i<3;i++)if(resultats[i].status==='fulfilled')assert.equal(lectures[i].aConfirme,true);
  let nombre=lectures[0].confirmations;
  const referenceCourse=a.db.collection(noms.retraits).doc('video-course-compat');
  assert.equal((await referenceCourse.get()).exists,nombre===3);
  // Le test simule un choix humain explicite après relecture, jamais un retry
  // automatique par le client ou l'interface.
  for(let i=0;i<3;i++)if(!lectures[i].aConfirme){
   const lu=await acteurs[i].client.etatSuppression('video-course-compat');
   assert.equal(lu.aConfirme,false);
   const confirmation=await voter(acteurs[i],'video-course-compat',lu.at);
   assert.equal(confirmation.confirmations,++nombre);
  }
  assert.equal(nombre,3);assert.equal((await referenceCourse.get()).exists,true);
  verifierRetrait((await env.unauthenticatedContext().firestore().collection(noms.evenements).doc('video-course-compat').get()).data());
  await video('video-revocation-compat',1,'Vidéo fictive');
  const avantRevocation=await b.client.etatSuppression('video-revocation-compat');
  assert.equal((await voter(a,'video-revocation-compat',avantRevocation.at)).confirmations,1);
  await roles(['admin-a','admin-c']);
  await assertFails(b.client.etatSuppression('video-revocation-compat'));
  await assert.rejects(voter(c,'video-revocation-compat',avantRevocation.at),/confirmation-perimee/);
  const apresRevocation=await c.client.etatSuppression('video-revocation-compat');assert.equal(apresRevocation.confirmations,0);
  const authChange={currentUser:{uid:'admin-a',isAnonymous:false}},avant=authChange.currentUser;
  const dbChange={collection:a.db.collection.bind(a.db),runTransaction:fn=>a.db.runTransaction(tx=>{authChange.currentUser={uid:'admin-c',isAnonymous:false};return fn(tx);})};
  const clientChange=creerClient({db:dbChange,auth:authChange,collections:noms,serverTimestamp:()=>firebase.firestore.FieldValue.serverTimestamp()});
  await assert.rejects(clientChange.etatSuppression('video-revocation-compat'),/session-modifiee/);authChange.currentUser=avant;
  console.log('Client SDK compatible navigateur : trois confirmations, révocation, confidentialité et lecteurs : OK (émulateur fictif).');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
