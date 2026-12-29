'use strict';
// Règles et comptes fictifs uniquement, jamais le site ni un projet réel.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,writeBatch,runTransaction,serverTimestamp}=require('firebase/firestore');
const {creerClient}=require('./client-prive-roles-demo.cjs'),{changer}=require('./gestion-roles-demo.cjs');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local obligatoire');
 const env=await initializeTestEnvironment({projectId:'demo-client-roles',firestore:{rules:fs.readFileSync(path.join(__dirname,'revocation-DEMO-NE-PAS-PUBLIER.rules'),'utf8')}});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}},context=u=>env.authenticatedContext(u,claims).firestore();
 const dbA=context('admin-a'),dbB=context('admin-b'),dbC=context('admin-c'),dbD=context('admin-d');
 function client(db,u,supplement={}){return creerClient({db,auth:{currentUser:{uid:u}},doc,runTransaction,setDoc,serverTimestamp,...supplement});}
 const a=client(dbA,'admin-a'),b=client(dbB,'admin-b'),c=client(dbC,'admin-c'),d=client(dbD,'admin-d');
 const video=(db,id)=>doc(db,'videos_generations_demo',id),generation=(db,id,g)=>doc(db,'videos_generations_demo',id,'generations',String(g));
 const demande=(db,id,g)=>doc(db,'videos_generations_demo',id,'generations',String(g),'demande','etat'),vote=(db,id,g,u)=>doc(db,'videos_generations_demo',id,'generations',String(g),'votes',u);
 const retrait=(db,id)=>doc(db,'retraits_generations_demo',id),event=(db,id)=>doc(db,'evenements_generations_demo',id);
 async function roles(ids){await env.withSecurityRulesDisabled(ctx=>changer(ctx.firestore(),ids));}
 async function ecrireVideo(db,id,g,titre,versionAt=`2020-01-01T00:00:00.${String(g).padStart(3,'0')}Z`){const batch=writeBatch(db),data={generation:g,titre,versionAt};batch.set(video(db,id),data);batch.set(generation(db,id,g),data);await batch.commit();}
 const confirmer=(cl,id,at)=>cl.confirmerSuppression({videoId:id,atAttendu:at,confirmation:true});
 try{
  await roles(['admin-a','admin-b','admin-c','admin-d']);
  for(const id of ['video-edit','video-revocation','video-course','video-incertain','video-session'])await ecrireVideo(dbA,id,1,'Vidéo fictive');
  const avant=await a.etatSuppression('video-edit');assert.deepEqual(avant,{statut:'aucune',confirmations:0,aConfirme:false,at:'generation:1;epoque:1',titre:'Vidéo fictive'});
  await assert.rejects(a.confirmerSuppression({videoId:'video-edit',atAttendu:avant.at,confirmation:false}),/confirmation-requise/);
  await assert.rejects(a.etatSuppression('../production'),/identifiant-demo-invalide/);
  await ecrireVideo(dbA,'video-edit',2,'Titre modifié');
  await assert.rejects(confirmer(a,'video-edit',avant.at),/confirmation-perimee/);
  assert.equal((await getDoc(demande(dbA,'video-edit',1))).exists(),false);
  const nouvelle=await a.etatSuppression('video-edit');assert.equal(nouvelle.at,'generation:2;epoque:1');
  assert.equal((await confirmer(a,'video-edit',nouvelle.at)).confirmations,1);
  assert.equal((await confirmer(a,'video-edit',nouvelle.at)).confirmations,1);
  const viewA=await a.etatSuppression('video-revocation'),viewB=await b.etatSuppression('video-revocation');
  assert.equal((await confirmer(a,'video-revocation',viewA.at)).confirmations,1);
  assert.equal((await confirmer(b,'video-revocation',viewB.at)).confirmations,2);
  const vueAncienne=await c.etatSuppression('video-revocation');
  await roles(['admin-a','admin-c','admin-d']);
  await assertFails(b.etatSuppression('video-revocation'));
  await assert.rejects(confirmer(c,'video-revocation',vueAncienne.at),/confirmation-perimee/);
  const vueNouvelle=await c.etatSuppression('video-revocation');assert.equal(vueNouvelle.confirmations,0);assert.equal(vueNouvelle.at,'generation:1;epoque:2');
  assert.equal((await confirmer(c,'video-revocation',vueNouvelle.at)).confirmations,1);
  assert.equal((await confirmer(a,'video-revocation',vueNouvelle.at)).confirmations,2);
  const final=await confirmer(d,'video-revocation',vueNouvelle.at);assert.equal(final.statut,'supprimee');assert.equal(final.confirmations,3);
  assert.equal((await getDoc(retrait(dbA,'video-revocation'))).data().retire,true);
  assert.equal(typeof (await getDoc(event(dbA,'video-revocation'))).data().at,'string');
  assert.equal((await a.etatSuppression('video-revocation')).statut,'supprimee');
  // Une version source dans le futur ne doit pas produire un retrait plus
  // ancien qui serait ensuite masqué par les lecteurs ou un ancien cache.
  await ecrireVideo(dbA,'video-futur',1,'Vidéo fictive','2099-01-01T00:00:00.000Z');
  const futur=await a.etatSuppression('video-futur');
  assert.equal((await confirmer(a,'video-futur',futur.at)).confirmations,1);
  assert.equal((await confirmer(c,'video-futur',futur.at)).confirmations,2);
  await assert.rejects(confirmer(d,'video-futur',futur.at),/version-date-future/);
  // Bypass du client : les règles serveur refusent également le lot complet.
  const hd=await getDoc(doc(dbD,'horloges_roles_demo','admin-d'));
  const contournement=writeBatch(dbD);
  contournement.set(demande(dbD,'video-futur',1),{epoque:2,compteur:3});
  contournement.set(vote(dbD,'video-futur',1,'admin-d'),{epoque:2,confirme:true});
  contournement.set(retrait(dbD,'video-futur'),{generation:1,retire:true});
  contournement.set(event(dbD,'video-futur'),{generation:1,type:'tutoriel',id:'video-futur',at:hd.data().at.toDate().toISOString(),publie:0,retire:1,titre:'',url:''});
  await assertFails(contournement.commit());
  assert.equal((await getDoc(demande(dbA,'video-futur',1))).data().compteur,2);
  assert.equal((await getDoc(retrait(dbA,'video-futur'))).exists(),false);
  assert.equal((await getDoc(event(dbA,'video-futur'))).exists(),false);
  // Une édition ne peut pas faire reculer la date de la version courante.
  await assertFails(ecrireVideo(dbA,'video-edit',3,'Titre périmé','2019-01-01T00:00:00.000Z'));
  assert.equal((await getDoc(video(dbA,'video-edit'))).data().generation,2);
  // Course : un refus est accepté, puis reprise seulement après lecture des votes.
  const course=await a.etatSuppression('video-course');await confirmer(a,'video-course',course.at);
  const simultane=await Promise.allSettled([confirmer(c,'video-course',course.at),confirmer(d,'video-course',course.at)]);assert(simultane.some(x=>x.status==='fulfilled'));
  let vue=await a.etatSuppression('video-course');assert([2,3].includes(vue.confirmations));
  if(vue.confirmations===2){const vc=await c.etatSuppression('video-course');const restant=vc.aConfirme?d:c;vue=await confirmer(restant,'video-course',course.at);}
  assert.equal(vue.statut,'supprimee');
  // Commit accepté mais réponse perdue : l'interface doit relire, pas renvoyer.
  const authA={currentUser:{uid:'admin-a'}};let couper=false,appels=0;
  const doute=creerClient({db:dbA,auth:authA,doc,setDoc,serverTimestamp,runTransaction:async(...args)=>{appels++;const v=await runTransaction(...args);if(couper)throw Error('reponse-perdue');return v;}});
  const etatDoute=await doute.etatSuppression('video-incertain');couper=true;
  await assert.rejects(confirmer(doute,'video-incertain',etatDoute.at),/reponse-perdue/);assert.equal(appels,2);
  couper=false;const apres=await doute.etatSuppression('video-incertain');assert.equal(apres.confirmations,1);assert.equal(apres.aConfirme,true);
  assert.equal((await getDoc(vote(dbA,'video-incertain',1,'admin-a'))).data().epoque,2);
  // Un changement de compte après l'horloge interrompt avant le vote.
  const bascule={currentUser:{uid:'admin-a'}};
  const clientBascule=creerClient({db:dbA,auth:bascule,doc,runTransaction,serverTimestamp,setDoc:async(...args)=>{await setDoc(...args);bascule.currentUser={uid:'admin-c'};}});
  const initial=await clientBascule.etatSuppression('video-session');await assert.rejects(confirmer(clientBascule,'video-session',initial.at),/session-modifiee/);
  assert.equal((await getDoc(demande(dbA,'video-session',1))).exists(),false);
  console.log('Client privé fictif : confirmation, modification, révocation, course et résultat incertain : OK.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
