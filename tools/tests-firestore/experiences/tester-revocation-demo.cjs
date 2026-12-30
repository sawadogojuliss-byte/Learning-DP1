'use strict';
// Essai uniquement sur émulateur et comptes fictifs. La gestion de rôles est simulée.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,getDoc,setDoc,deleteDoc,writeBatch,runTransaction,serverTimestamp,Timestamp}=require('firebase/firestore');
const {changer}=require('./gestion-roles-demo.cjs');
const {verifierRetrait}=require('./verifier-lecteurs.cjs');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local obligatoire');
 const env=await initializeTestEnvironment({projectId:'demo-revocation-quorum',firestore:{rules:fs.readFileSync(path.join(__dirname,'revocation-DEMO-NE-PAS-PUBLIER.rules'),'utf8')}});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}},admin=u=>env.authenticatedContext(u,claims).firestore();
 const a=admin('admin-a'),b=admin('admin-b'),c=admin('admin-c'),d=admin('admin-d'),x=admin('intrus'),anon=env.unauthenticatedContext().firestore();
 const config=db=>doc(db,'config_roles_demo','etat'),video=db=>doc(db,'videos_generations_demo','video'),gen=db=>doc(db,'videos_generations_demo','video','generations','1');
 const demande=db=>doc(db,'videos_generations_demo','video','generations','1','demande','etat'),vote=(db,u)=>doc(db,'videos_generations_demo','video','generations','1','votes',u),retrait=db=>doc(db,'retraits_generations_demo','video'),event=db=>doc(db,'evenements_generations_demo','video'),horloge=(db,u)=>doc(db,'horloges_roles_demo',u);
 async function roles(epoque,actifs){let resultat;await env.withSecurityRulesDisabled(async ctx=>{resultat=await changer(ctx.firestore(),actifs);});assert.equal(resultat.epoque,epoque);return resultat;}
 async function confirmer(db,u){await setDoc(horloge(db,u),{at:serverTimestamp()});return runTransaction(db,async tx=>{const [r,v,p,h]=await Promise.all([tx.get(config(db)),tx.get(demande(db)),tx.get(vote(db,u)),tx.get(horloge(db,u))]);const e=r.data().epoque;if(p.exists()&&p.data().epoque===e)return v.data().compteur;const n=v.exists()&&v.data().epoque===e?v.data().compteur+1:1;tx.set(demande(db),{compteur:n,epoque:e});tx.set(vote(db,u),{confirme:true,epoque:e});if(n===3){tx.set(retrait(db),{generation:1,retire:true});tx.set(event(db),{generation:1,type:'tutoriel',id:'video',at:h.data().at.toDate().toISOString(),publie:0,retire:1,titre:'',url:''});}return n;});}
 try{
  assert.deepEqual(await roles(1,['admin-a','admin-b','admin-c','admin-d']),{epoque:1,modifie:true});
  assert.deepEqual(await roles(1,['admin-d','admin-b','admin-a','admin-c']),{epoque:1,modifie:false});
  await assert.rejects(env.withSecurityRulesDisabled(ctx=>changer(ctx.firestore(),['admin-a','admin-a'])),/identite-fictive-invalide/);
  await assert.rejects(env.withSecurityRulesDisabled(ctx=>changer(ctx.firestore(),['utilisateur-reel'])),/identite-fictive-invalide/);
  await assertFails(getDoc(config(anon)));await assertFails(getDoc(config(x)));
  await assertFails(getDoc(doc(a,'config_roles_demo','garde')));
  await assertFails(setDoc(config(a),{epoque:2,actifs:{'admin-a':true}}));
  const init=writeBatch(a);init.set(video(a),{generation:1,titre:'Vidéo fictive',versionAt:'2020-01-01T00:00:00.000Z'});init.set(gen(a),{generation:1,titre:'Vidéo fictive',versionAt:'2020-01-01T00:00:00.000Z'});await assertSucceeds(init.commit());
  assert.equal(await assertSucceeds(confirmer(a,'admin-a')),1);
  assert.equal(await assertSucceeds(confirmer(b,'admin-b')),2);
  // Une confirmation commencée avant la révocation ne doit pas retirer après
  // changement d'époque ; un éventuel retry ne confirme pas silencieusement.
  await assertSucceeds(setDoc(horloge(c,'admin-c'),{at:serverTimestamp()}));
  let lectureFaite,reprendre;const lu=new Promise(resolve=>lectureFaite=resolve),pause=new Promise(resolve=>reprendre=resolve);
  const concurrent=runTransaction(c,async tx=>{
   const [r,q,p,h]=await Promise.all([tx.get(config(c)),tx.get(demande(c)),tx.get(vote(c,'admin-c')),tx.get(horloge(c,'admin-c'))]);
   if(r.data().epoque!==1)throw Error('époque modifiée : nouvelle confirmation nécessaire');
   assert.equal(q.data().compteur,2);assert.equal(p.exists(),false);lectureFaite();await pause;
   tx.set(demande(c),{epoque:1,compteur:3});tx.set(vote(c,'admin-c'),{confirme:true,epoque:1});
   tx.set(retrait(c),{generation:1,retire:true});tx.set(event(c),{generation:1,type:'tutoriel',id:'video',at:h.data().at.toDate().toISOString(),publie:0,retire:1,titre:'',url:''});
  });
  await lu;
  // Simulation d'une révocation gérée par un opérateur fiable hors de ce prototype.
  await roles(2,['admin-a','admin-c','admin-d']);reprendre();
  await assertFails(concurrent);
  assert.equal((await getDoc(retrait(a))).exists(),false);
  await assertFails(getDoc(config(b)));await assertFails(confirmer(b,'admin-b'));
  // Un état ancien, ou un compteur forgé sans nouveaux votes, ne doit rien retirer.
  const vieux=writeBatch(c);vieux.set(demande(c),{epoque:1,compteur:3});vieux.set(vote(c,'admin-c'),{confirme:true,epoque:1});vieux.set(retrait(c),{generation:1,retire:true});vieux.set(event(c),{generation:1,type:'tutoriel',id:'video',at:serverTimestamp(),publie:0,retire:1,titre:'',url:''});await assertFails(vieux.commit());
  assert.equal(await assertSucceeds(confirmer(c,'admin-c')),1);
  assert.equal(await assertSucceeds(confirmer(a,'admin-a')),2);
  assert.equal(await assertSucceeds(confirmer(a,'admin-a')),2);
  assert.equal((await getDoc(retrait(a))).exists(),false);
  await assertFails(setDoc(horloge(d,'admin-c'),{at:serverTimestamp()}));
  await assertFails(setDoc(horloge(d,'admin-d'),{at:Timestamp.fromMillis(0)}));
  await assertFails(getDoc(horloge(anon,'admin-d')));
  await setDoc(horloge(d,'admin-d'),{at:serverTimestamp()});
  const dateServeur=(await getDoc(horloge(d,'admin-d'))).data().at.toDate().toISOString();
  const corpsRetrait={generation:1,type:'tutoriel',id:'video',at:dateServeur,publie:0,retire:1,titre:'',url:''};
  await assertFails(setDoc(event(d),corpsRetrait));
  const sansVote=writeBatch(d);sansVote.set(demande(d),{epoque:2,compteur:3});sansVote.set(retrait(d),{generation:1,retire:true});sansVote.set(event(d),corpsRetrait);await assertFails(sansVote.commit());
  const sansCompteur=writeBatch(d);sansCompteur.set(vote(d,'admin-d'),{confirme:true,epoque:2});sansCompteur.set(retrait(d),{generation:1,retire:true});sansCompteur.set(event(d),corpsRetrait);await assertFails(sansCompteur.commit());
  const voteAutre=writeBatch(d);voteAutre.set(demande(d),{epoque:2,compteur:3});voteAutre.set(vote(d,'admin-a'),{confirme:true,epoque:2});voteAutre.set(retrait(d),{generation:1,retire:true});voteAutre.set(event(d),corpsRetrait);await assertFails(voteAutre.commit());
  const mauvaiseGeneration=writeBatch(d);mauvaiseGeneration.set(demande(d),{epoque:2,compteur:3});mauvaiseGeneration.set(vote(d,'admin-d'),{confirme:true,epoque:2});mauvaiseGeneration.set(retrait(d),{generation:1,retire:true});mauvaiseGeneration.set(event(d),{...corpsRetrait,generation:2});await assertFails(mauvaiseGeneration.commit());
  assert.equal((await getDoc(demande(a))).data().compteur,2);assert.equal((await getDoc(retrait(a))).exists(),false);
  const mauvaiseVideo=writeBatch(d);mauvaiseVideo.set(demande(d),{epoque:2,compteur:3});mauvaiseVideo.set(vote(d,'admin-d'),{confirme:true,epoque:2});mauvaiseVideo.set(retrait(d),{generation:1,retire:true});mauvaiseVideo.set(event(d),{generation:1,type:'tutoriel',id:'autre',at:dateServeur,publie:0,retire:1,titre:'',url:''});await assertFails(mauvaiseVideo.commit());
  const sansEvenement=writeBatch(d);sansEvenement.set(demande(d),{epoque:2,compteur:3});sansEvenement.set(vote(d,'admin-d'),{confirme:true,epoque:2});sansEvenement.set(retrait(d),{generation:1,retire:true});await assertFails(sansEvenement.commit());
  const fauxTemps=writeBatch(d);fauxTemps.set(demande(d),{epoque:2,compteur:3});fauxTemps.set(vote(d,'admin-d'),{confirme:true,epoque:2});fauxTemps.set(retrait(d),{generation:1,retire:true});fauxTemps.set(event(d),{generation:1,type:'tutoriel',id:'video',at:'2099-01-01T00:00:00.000Z',publie:0,retire:1,titre:'',url:''});await assertFails(fauxTemps.commit());
  await env.withSecurityRulesDisabled(async ctx=>{await setDoc(horloge(ctx.firestore(),'admin-d'),{at:Timestamp.fromMillis(Date.now()-120000)});});
  const ancienneDate=(await getDoc(horloge(d,'admin-d'))).data().at.toDate().toISOString();
  const tropAncien=writeBatch(d);tropAncien.set(demande(d),{epoque:2,compteur:3});tropAncien.set(vote(d,'admin-d'),{confirme:true,epoque:2});tropAncien.set(retrait(d),{generation:1,retire:true});tropAncien.set(event(d),{generation:1,type:'tutoriel',id:'video',at:ancienneDate,publie:0,retire:1,titre:'',url:''});await assertFails(tropAncien.commit());
  assert.equal((await getDoc(demande(a))).data().compteur,2);
  assert.equal(await assertSucceeds(confirmer(d,'admin-d')),3);
  assert.deepEqual((await getDoc(retrait(a))).data(),{generation:1,retire:true});
  const evenementPublic=(await getDoc(event(anon))).data();
  assert.equal(evenementPublic.at,(await getDoc(horloge(d,'admin-d'))).data().at.toDate().toISOString());
  assert.deepEqual(evenementPublic,{generation:1,type:'tutoriel',id:'video',at:evenementPublic.at,publie:0,retire:1,titre:'',url:''});
  verifierRetrait(evenementPublic);
  await assertFails(setDoc(config(a),{epoque:1,actifs:{'admin-a':true,'admin-b':true}}));
  // Les mises à jour privilégiées concurrentes ne doivent pas réutiliser
  // la même époque. Une transaction peut échouer et doit alors être revue.
  const resultats=[];
  await env.withSecurityRulesDisabled(async ctx=>{
   const db=ctx.firestore();
   resultats.push(...await Promise.allSettled([
    changer(db,['admin-a','admin-c']),changer(db,['admin-a','admin-d'])
   ]));
   const accomplies=resultats.filter(r=>r.status==='fulfilled').map(r=>r.value);
   assert(accomplies.length>=1);assert.equal(new Set(accomplies.map(r=>r.epoque)).size,accomplies.length);
   const actuel=(await getDoc(config(db))).data();assert.equal(actuel.epoque,Math.max(...accomplies.map(r=>r.epoque)));
   await setDoc(config(db),{...actuel,epoque:actuel.epoque-1});
   await assert.rejects(changer(db,['admin-a','admin-c']),/historique-roles-incoherent/);
   await assertFails(getDoc(config(a)));
   await setDoc(config(db),{epoque:0,actifs:{'admin-a':true}});
   await assert.rejects(changer(db,['admin-a','admin-c']),/etat-roles-invalide/);
   await deleteDoc(config(db));
   await assert.rejects(changer(db,['admin-a','admin-c']),/historique-roles-incoherent/);
   await setDoc(config(db),actuel);
   await deleteDoc(doc(db,'config_roles_demo','garde'));
   await assert.rejects(changer(db,['admin-a','admin-c']),/historique-roles-incoherent/);
   await assertFails(getDoc(config(a)));
  });
  console.log('Révocation fictive : changement d’époque, refus ancien quorum et trois nouveaux votes : OK.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
