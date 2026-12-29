'use strict';
// Test isolé : pas de connexion ni d'écriture sur un projet réel.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,runTransaction,serverTimestamp,Timestamp}=require('firebase/firestore');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local obligatoire');
 const env=await initializeTestEnvironment({projectId:'demo-generations-quorum',firestore:{rules:fs.readFileSync(path.join(__dirname,'generations-DEMO-NE-PAS-PUBLIER.rules'),'utf8')}});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const admin=u=>env.authenticatedContext(u,claims).firestore();
 const a=admin('admin-a'),b=admin('admin-b'),c=admin('admin-c'),intrus=admin('intrus'),anon=env.unauthenticatedContext().firestore();
 const video=db=>doc(db,'videos_generations_demo','video');
 const gen=(db,g)=>doc(db,'videos_generations_demo','video','generations',String(g));
 const demande=(db,g)=>doc(db,'videos_generations_demo','video','generations',String(g),'demande','etat');
 const vote=(db,g,u)=>doc(db,'videos_generations_demo','video','generations',String(g),'votes',u);
 async function editer(db,n,titre){const batch=writeBatch(db),data={generation:n,titre};batch.set(video(db),data);batch.set(gen(db,n),data);return batch.commit();}
 const retrait=db=>doc(db,'retraits_generations_demo','video'),event=db=>doc(db,'evenements_generations_demo','video');
 async function confirmer(db,g,u){return runTransaction(db,async tx=>{const [v,d,p]=await Promise.all([tx.get(video(db)),tx.get(demande(db,g)),tx.get(vote(db,g,u))]);if(v.data().generation!==g)throw Error('version modifiée');if(p.exists())return d.data().compteur;const n=(d.exists()?d.data().compteur:0)+1;tx.set(demande(db,g),{compteur:n});tx.set(vote(db,g,u),{confirme:true});if(n===3){tx.set(retrait(db),{generation:g,retire:true});tx.set(event(db),{generation:g,retire:true,at:serverTimestamp()});}return n;});}
 try {
  await assertFails(setDoc(video(a),{generation:1,titre:'Première'}));
  await assertFails(setDoc(gen(a,1),{generation:1,titre:'Première'}));
  await assertFails(editer(intrus,1,'Première'));
  await assertSucceeds(editer(a,1,'Première'));
  assert.equal(await assertSucceeds(confirmer(a,1,'admin-a')),1);
  assert.equal(await assertSucceeds(confirmer(a,1,'admin-a')),1);
  await assertFails(getDoc(vote(b,1,'admin-a')));
  await assertFails(getDocs(collection(b,'videos_generations_demo','video','generations','1','votes')));
  await assertFails(getDoc(video(anon)));
  await assertFails(editer(a,1,'Retour'));
  await assertFails(editer(a,3,'Saut'));
  await assertFails(updateDoc(gen(a,1),{titre:'Falsifié'}));
  await assertFails(deleteDoc(gen(a,1)));
  // Un vote et une édition de l'ancienne génération ne peuvent être groupés.
  const mix=writeBatch(b);mix.set(video(b),{generation:2,titre:'Deuxième'});mix.set(gen(b,2),{generation:2,titre:'Deuxième'});mix.set(demande(b,1),{compteur:2});mix.set(vote(b,1,'admin-b'),{confirme:true});await assertFails(mix.commit());
  assert.equal((await getDoc(video(a))).data().generation,1);
  await assertSucceeds(editer(a,2,'Deuxième'));
  const ancien=writeBatch(b);ancien.set(demande(b,1),{compteur:2});ancien.set(vote(b,1,'admin-b'),{confirme:true});await assertFails(ancien.commit());
  assert.equal((await getDoc(demande(a,1))).data().compteur,1);
  assert.equal((await getDoc(vote(b,1,'admin-b'))).exists(),false);
  assert.equal(await assertSucceeds(confirmer(a,2,'admin-a')),1);
  assert.equal(await assertSucceeds(confirmer(b,2,'admin-b')),2);
  await assertFails(setDoc(retrait(c),{generation:2,retire:true}));
  await assertFails(setDoc(event(c),{generation:2,retire:true,at:serverTimestamp()}));
  const sansEvent=writeBatch(c);sansEvent.set(demande(c,2),{compteur:3});sansEvent.set(vote(c,2,'admin-c'),{confirme:true});sansEvent.set(retrait(c),{generation:2,retire:true});await assertFails(sansEvent.commit());
  const dateFausse=writeBatch(c);dateFausse.set(demande(c,2),{compteur:3});dateFausse.set(vote(c,2,'admin-c'),{confirme:true});dateFausse.set(retrait(c),{generation:2,retire:true});dateFausse.set(event(c),{generation:2,retire:true,at:Timestamp.fromMillis(0)});await assertFails(dateFausse.commit());
  assert.equal((await getDoc(demande(a,2))).data().compteur,2);
  await assertFails(editer(a,1,'Première'));
  // Deux éditeurs utilisant la même génération ne peuvent pas écraser
  // silencieusement l'historique : au plus un des deux lots est accepté.
  const edits=await Promise.allSettled([editer(a,3,'Édition A'),editer(b,3,'Édition B')]);
  assert.equal(edits.filter(x=>x.status==='fulfilled').length,1);
  const etat=(await getDoc(video(a))).data(),historique=(await getDoc(gen(a,3))).data();
  assert.deepEqual(etat,historique);assert.equal(etat.generation,3);
  assert.equal(await assertSucceeds(confirmer(c,3,'admin-c')),1);
  assert.equal((await getDoc(demande(a,2))).data().compteur,2);
  assert.equal(await assertSucceeds(confirmer(a,3,'admin-a')),2);
  assert.equal(await assertSucceeds(confirmer(b,3,'admin-b')),3);
  assert.deepEqual((await getDoc(retrait(a))).data(),{generation:3,retire:true});
  const publicEvent=(await getDoc(event(anon))).data();assert.equal(publicEvent.generation,3);assert.equal(publicEvent.retire,true);assert(publicEvent.at instanceof Timestamp);
  await assertFails(confirmer(admin('admin-d'),3,'admin-d'));
  await assertFails(editer(a,4,'Réouverture non autorisée'));
  await assertFails(updateDoc(event(a),{retire:false}));await assertFails(deleteDoc(retrait(a)));
  console.log('Générations fictives : édition, quorum et retrait horodaté atomique : OK.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
