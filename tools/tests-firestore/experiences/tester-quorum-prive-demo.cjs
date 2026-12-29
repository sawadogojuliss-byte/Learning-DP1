'use strict';
/* Émulateur local et identités fictives exclusivement. Ce n'est pas le site. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,getDocs,collection,setDoc,updateDoc,deleteDoc,writeBatch,runTransaction}=require('firebase/firestore');
const local=s=>/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(s||'');
(async()=>{
 if(!local(process.env.FIRESTORE_EMULATOR_HOST))throw Error('émulateur local obligatoire');
 const rules=fs.readFileSync(path.join(__dirname,'quorum-prive-DEMO-NE-PAS-PUBLIER.rules'),'utf8');
 const env=await initializeTestEnvironment({projectId:'demo-quorum-prive',firestore:{rules}});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const admin=uid=>env.authenticatedContext(uid,claims).firestore();
 const a=admin('admin-a'),b=admin('admin-b'),c=admin('admin-c'),d=admin('admin-d');
 const intrus=admin('intrus'),anonyme=env.unauthenticatedContext().firestore();
 const nonVerifie=env.authenticatedContext('admin-a',{...claims,email_verified:false}).firestore();
 const autreProvider=env.authenticatedContext('admin-a',{email_verified:true,firebase:{sign_in_provider:'anonymous'}}).firestore();
 const video='video-fictive',version='2026-01-01T00:00:00.000Z',dateRetrait='2026-01-02T00:00:00.000Z';
 const counter=(db,id=video)=>doc(db,'demandes_prive_demo',id),vote=(db,uid,id=video)=>doc(db,'demandes_prive_demo',id,'votes',uid),retrait=(db,id=video)=>doc(db,'retraits_prives_demo',id),publie=(db,id=video)=>doc(db,'publie_demo','retrait_'+id);
 const evenement=id=>({type:'tutoriel',id,at:dateRetrait,version,retire:1,publie:0,titre:'',url:''});
 const payload={id:video,version,retire:true};
 async function confirmer(db,uid,id=video){
  return runTransaction(db,async tx=>{
   const [s,v]=await Promise.all([tx.get(counter(db,id)),tx.get(vote(db,uid,id))]);
   if(v.exists())return {compteur:s.data().compteur,deja:true};
   const n=s.exists()?s.data().compteur+1:1;
   tx.set(vote(db,uid,id),{version});tx.set(counter(db,id),{version,compteur:n});
   if(n===3){tx.set(retrait(db,id),{id,version,retire:true});tx.set(publie(db,id),evenement(id));}
   return {compteur:n,deja:false};
  });
 }
 try{
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'catalogue_prive_demo',video),{actif:true,version});});
  await assertFails(setDoc(counter(intrus),{version,compteur:1}));
  await assertFails(setDoc(counter(nonVerifie),{version,compteur:1}));
  await assertFails(setDoc(counter(autreProvider),{version,compteur:1}));
  await assertFails(getDoc(counter(anonyme)));
  await assertFails(setDoc(counter(a),{version,compteur:1})); // compteur sans vote
  await assertFails(setDoc(vote(a,'admin-a'),{version})); // vote sans compteur
  await assertFails(setDoc(retrait(a),payload)); // pas de quorum
  await assertFails(setDoc(publie(a),evenement(video))); // retrait public direct interdit
  await assertFails(setDoc(doc(a,'publie_demo','contournement'),{...evenement(video),retire:0,publie:1}));
  const forge=writeBatch(a);forge.set(counter(a),{version,compteur:1});forge.set(vote(a,'admin-b'),{version});await assertFails(forge.commit());
  const faux=writeBatch(a);faux.set(counter(a),{version:'autre',compteur:1});faux.set(vote(a,'admin-a'),{version:'autre'});await assertFails(faux.commit());
  assert.deepEqual(await assertSucceeds(confirmer(a,'admin-a')),{compteur:1,deja:false});
  assert.deepEqual(await assertSucceeds(confirmer(a,'admin-a')),{compteur:1,deja:true});
  await assertFails(getDoc(vote(b,'admin-a')));await assertFails(getDocs(collection(b,'demandes_prive_demo',video,'votes')));
  assert.equal((await assertSucceeds(getDoc(vote(a,'admin-a')))).exists(),true);
  await assertFails(updateDoc(vote(a,'admin-a'),{version:'autre'}));await assertFails(deleteDoc(vote(a,'admin-a')));
  await assertFails(updateDoc(counter(b),{compteur:3}));
  assert.deepEqual(await assertSucceeds(confirmer(b,'admin-b')),{compteur:2,deja:false});
  const sansRetrait=writeBatch(c);sansRetrait.set(vote(c,'admin-c'),{version});sansRetrait.set(counter(c),{version,compteur:3});await assertFails(sansRetrait.commit());
  await assertFails(setDoc(retrait(c),payload));
  const fauxRetrait=writeBatch(c);fauxRetrait.set(vote(c,'admin-c'),{version});fauxRetrait.set(counter(c),{version,compteur:3});fauxRetrait.set(retrait(c),{...payload,id:'autre'});fauxRetrait.set(publie(c),evenement(video));await assertFails(fauxRetrait.commit());
  const sansPublic=writeBatch(c);sansPublic.set(vote(c,'admin-c'),{version});sansPublic.set(counter(c),{version,compteur:3});sansPublic.set(retrait(c),payload);await assertFails(sansPublic.commit());
  const datePasse=writeBatch(c);datePasse.set(vote(c,'admin-c'),{version});datePasse.set(counter(c),{version,compteur:3});datePasse.set(retrait(c),payload);datePasse.set(publie(c),{...evenement(video),at:version});await assertFails(datePasse.commit());
  assert.deepEqual(await assertSucceeds(confirmer(d,'admin-d')),{compteur:3,deja:false});
  assert.deepEqual((await assertSucceeds(getDoc(publie(anonyme)))).data(),evenement(video));
  await assertFails(updateDoc(publie(a),{retire:0}));await assertFails(deleteDoc(publie(a)));
  assert.equal((await assertSucceeds(getDoc(counter(c)))).data().compteur,3);
  assert.deepEqual((await assertSucceeds(getDoc(retrait(c)))).data(),payload);
  await assertFails(confirmer(c,'admin-c'));
  await assertFails(deleteDoc(counter(a)));await assertFails(deleteDoc(retrait(a)));
  await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();await setDoc(doc(db,'catalogue_prive_demo','video-inactive'),{actif:false,version});
  });
  const inactive=writeBatch(a);inactive.set(doc(a,'demandes_prive_demo','video-inactive'),{version,compteur:1});inactive.set(doc(a,'demandes_prive_demo','video-inactive','votes','admin-a'),{version});await assertFails(inactive.commit());
  // Deux confirmations concurrentes : un conflit peut être refusé et doit
  // alors être rafraîchi ; on ne répète jamais automatiquement un résultat incertain.
  const course='video-course';
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(doc(ctx.firestore(),'catalogue_prive_demo',course),{actif:true,version});});
  await assertSucceeds(confirmer(a,'admin-a',course));
  const resultats=await Promise.allSettled([confirmer(b,'admin-b',course),confirmer(d,'admin-d',course)]);
  assert(resultats.some(x=>x.status==='fulfilled'));
  const n=(await assertSucceeds(getDoc(counter(c,course)))).data().compteur;
  assert(n===2||n===3);
  const fin=await assertSucceeds(getDoc(retrait(c,course)));assert.equal(fin.exists(),n===3);
  const bVote=(await assertSucceeds(getDoc(vote(b,'admin-b',course)))).exists();
  const dVote=(await assertSucceeds(getDoc(vote(d,'admin-d',course)))).exists();
  assert.equal(1+Number(bVote)+Number(dVote),n);
  if(n===2){const restant=bVote?d:b,uid=bVote?'admin-d':'admin-b';assert.equal((await assertSucceeds(confirmer(restant,uid,course))).compteur,3);}
  console.log('Quorum Google fictif : votes individuels privés, compteur, course et retrait atomique : OK.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
