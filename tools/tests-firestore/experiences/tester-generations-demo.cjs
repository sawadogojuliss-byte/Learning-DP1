'use strict';
// Test isolé : pas de connexion ni d'écriture sur un projet réel.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,runTransaction}=require('firebase/firestore');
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
 async function confirmer(db,g,u){return runTransaction(db,async tx=>{const [v,d,p]=await Promise.all([tx.get(video(db)),tx.get(demande(db,g)),tx.get(vote(db,g,u))]);if(v.data().generation!==g)throw Error('version modifiée');if(p.exists())return d.data().compteur;const n=(d.exists()?d.data().compteur:0)+1;tx.set(demande(db,g),{compteur:n});tx.set(vote(db,g,u),{confirme:true});return n;});}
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
  assert.equal(await assertSucceeds(confirmer(c,2,'admin-c')),3);
  await assertFails(confirmer(admin('admin-d'),2,'admin-d'));
  await assertFails(editer(a,1,'Première'));
  // Deux éditeurs utilisant la même génération ne peuvent pas écraser
  // silencieusement l'historique : au plus un des deux lots est accepté.
  const edits=await Promise.allSettled([editer(a,3,'Édition A'),editer(b,3,'Édition B')]);
  assert.equal(edits.filter(x=>x.status==='fulfilled').length,1);
  const etat=(await getDoc(video(a))).data(),historique=(await getDoc(gen(a,3))).data();
  assert.deepEqual(etat,historique);assert.equal(etat.generation,3);
  assert.equal(await assertSucceeds(confirmer(c,3,'admin-c')),1);
  assert.equal((await getDoc(demande(a,2))).data().compteur,3);
  console.log('Générations fictives : édition atomique, invalidation et nouveau quorum : OK.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
