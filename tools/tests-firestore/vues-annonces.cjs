/* À exécuter uniquement avec l'émulateur Firestore et un projet demo.
   Dépendances : firebase et @firebase/rules-unit-testing. */
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, increment, arrayUnion } = require('firebase/firestore');

(async () => {
  if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Émulateur requis : aucune connexion à un projet réel.');
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host)) throw new Error('Seul un émulateur local est autorisé.');
  const fichier = process.env.RULES_FILE;
  if (!fichier) throw new Error('RULES_FILE doit désigner les règles candidates.');
  const env = await initializeTestEnvironment({projectId:'demo-studyplan-regles',firestore:{rules:fs.readFileSync(fichier,'utf8')}});
  const token = { firebase: { sign_in_provider:'google.com' }, email_verified: true };
  const alice=env.authenticatedContext('alice',token).firestore();
  const bob=env.authenticatedContext('bob',token).firestore();
  const anonyme=env.authenticatedContext('anon',{firebase:{sign_in_provider:'anonymous'}}).firestore();
  const invite=env.unauthenticatedContext().firestore();
  const admin=env.authenticatedContext('116965022060639990571',token).firestore();
  const parent=(db,v)=>doc(db,'tutoriel_vues_uniques',v);
  const preuve=(db,v,u)=>doc(db,'tutoriel_vues_uniques',v,'comptes',u);
  function vue(db,v,u) { const lot=writeBatch(db); lot.set(preuve(db,v,u),{}); lot.set(parent(db,v),{vues:increment(1)},{merge:true}); return lot.commit(); }
  try {
    await env.clearFirestore();
    await assertSucceeds(vue(alice,'v_test','alice'));
    await assertFails(vue(alice,'v_test','alice'));
    await assertSucceeds(vue(bob,'v_test','bob'));
    assert.equal((await assertSucceeds(getDoc(parent(admin,'v_test')))).data().vues,2);
    await assertFails(getDoc(parent(alice,'v_test')));
    await assertFails(getDoc(preuve(admin,'v_test','alice')));
    await assertFails(vue(invite,'v_invite','invite'));
    await assertFails(vue(anonyme,'v_anon','anon'));
    await assertFails(vue(alice,'v_falsifie','bob'));
    await assertFails(vue(alice,'mauvaise-cle','alice'));
    await assertFails(setDoc(preuve(alice,'v_orpheline','alice'),{}));
    await assertFails(setDoc(parent(alice,'v_sans_preuve'),{vues:1}));
    await assertFails(updateDoc(parent(alice,'v_test'),{vues:999}));
    await assertFails(deleteDoc(preuve(alice,'v_test','alice')));
    const etat=(db,uid)=>doc(db,'tutoriel_annonces_lues',uid);
    await assertSucceeds(setDoc(etat(alice,'alice'),{videos:arrayUnion('a','b')},{merge:true}));
    await assertSucceeds(setDoc(etat(alice,'alice'),{videos:arrayUnion('b','c')},{merge:true}));
    assert.deepEqual((await assertSucceeds(getDoc(etat(alice,'alice')))).data().videos,['a','b','c']);
    await assertFails(getDoc(etat(bob,'alice')));
    await assertFails(setDoc(etat(bob,'alice'),{videos:[]}));
    await assertFails(setDoc(etat(anonyme,'anon'),{videos:[]}));
    await assertFails(setDoc(etat(invite,'invite'),{videos:[]}));
    await assertFails(setDoc(etat(alice,'alice'),{videos:[],autre:'interdit'}));
    await assertFails(deleteDoc(etat(alice,'alice')));
    console.log('Émulateur : vues uniques, écritures atomiques et confidentialité des annonces : OK.');
  } finally { await env.cleanup(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
