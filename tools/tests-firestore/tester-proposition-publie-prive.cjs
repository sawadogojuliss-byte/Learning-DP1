'use strict';
/* Tests de règles fictives exclusivement. N'accède jamais à la production. */
const fs=require('node:fs');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,updateDoc,deleteDoc}=require('firebase/firestore');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 if(!process.env.RULES_FILE)throw Error('règles fictives requises');
 const env=await initializeTestEnvironment({projectId:'demo-regles-transition',firestore:{rules:fs.readFileSync(process.env.RULES_FILE,'utf8')}});
 const record=(type,extra={})=>({type,id:'video-fictive',at:'2026-01-01T00:00:00.000Z',...extra});
 try{
  const admin=env.authenticatedContext('admin-fictif',{email_verified:true,email:'admin@example.test',firebase:{sign_in_provider:'google.com'}}).firestore();
  const autre=env.authenticatedContext('eleve-fictif',{email_verified:true,email:'eleve@example.test',firebase:{sign_in_provider:'google.com'}}).firestore();
  const invite=env.unauthenticatedContext().firestore();
  await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();
   await setDoc(doc(db,'publie','ancien'),record('tutoriel'));
   await setDoc(doc(db,'tutoriel_suppressions','demande-fictive'),{confirmations:['admin-fictif'],statut:'en_attente'});
   await setDoc(doc(db,'tutoriel_catalogue_prive','video-fictive'),{id:'video-fictive'});
   await setDoc(doc(db,'tutoriel_decors','video-fictive'),{id:'video-fictive',numero:1});
  });
  await assertSucceeds(getDoc(doc(invite,'publie','ancien')));
  await assertSucceeds(setDoc(doc(admin,'publie','annonce'),record('annonce')));
  await assertFails(setDoc(doc(autre,'publie','annonce-non-admin'),record('annonce')));
  await assertFails(setDoc(doc(admin,'publie','video-nouvelle'),record('tutoriel',{publie:1})));
  await assertFails(setDoc(doc(admin,'publie','retrait'),record('tutoriel',{publie:0,retire:1})));
  await assertFails(updateDoc(doc(admin,'publie','ancien'),{retire:1}));
  await assertFails(deleteDoc(doc(admin,'publie','ancien')));
  for(const db of [admin,autre,invite]){
   await assertFails(getDoc(doc(db,'tutoriel_suppressions','demande-fictive')));
   await assertFails(setDoc(doc(db,'tutoriel_suppressions','autre'),{confirmations:['admin-fictif']}));
   await assertFails(getDoc(doc(db,'tutoriel_catalogue_prive','video-fictive')));
   await assertFails(setDoc(doc(db,'tutoriel_catalogue_prive','autre'),{id:'autre'}));
   await assertSucceeds(getDoc(doc(db,'tutoriel_decors','video-fictive')));
   await assertFails(setDoc(doc(db,'tutoriel_decors','autre'),{id:'autre',numero:2}));
  }
  console.log('Règles fictives : annonce autorisée, écriture tutoriel directe bloquée, votes privés : OK.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
