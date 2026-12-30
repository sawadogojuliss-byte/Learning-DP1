'use strict';
/* Audit isolé sur émulateur d'une copie de règles candidates. Ne publie rien.
 * Vérifie quelques propriétés, pas l'exhaustivité ni la préparation production. */
const fs=require('node:fs');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,updateDoc,deleteDoc,serverTimestamp}=require('firebase/firestore');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 if(!process.env.RULES_FILE)throw Error('copie locale RULES_FILE requise');
 const env=await initializeTestEnvironment({projectId:'demo-regles-completes-audit',firestore:{rules:fs.readFileSync(process.env.RULES_FILE,'utf8')}});
 const claims={email_verified:true,firebase:{sign_in_provider:'google.com'}};
 const admin=env.authenticatedContext('admin-fictif',claims).firestore();
 const alice=env.authenticatedContext('alice-fictive',claims).firestore();
 const bob=env.authenticatedContext('bob-fictif',claims).firestore();
 const invite=env.unauthenticatedContext().firestore();
 try{
  const record={id:'fictive',at:'2026-01-01T00:00:00.000Z'};
  await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'publie','ancienne'),{...record,type:'tutoriel',publie:1}));
  await assertSucceeds(getDoc(doc(invite,'publie','ancienne')));
  await assertSucceeds(setDoc(doc(admin,'publie','annonce'),{...record,type:'annonce'}));
  await assertFails(setDoc(doc(alice,'publie','annonce-interdite'),{...record,type:'annonce'}));
  for(const [n,champs] of Object.entries({retrait:{retire:1,publie:0},masquage:{publie:0},titre:{publie:1,titre:'',url:''},publication:{publie:1}}))
   await assertFails(setDoc(doc(admin,'publie',n),{...record,type:'tutoriel',...champs}));
  await assertFails(updateDoc(doc(admin,'publie','ancienne'),{retire:1}));
  await assertFails(deleteDoc(doc(admin,'publie','ancienne')));
  for(const nom of ['tutoriel_catalogue_prive','tutoriel_ordre_prive','tutoriel_suppressions','diffusion_quota_prive','campagnes_mails','annuaire_mails']){
   await assertFails(setDoc(doc(admin,nom,'injection'),{id:'fictive'}));
   await assertFails(getDoc(doc(admin,nom,'injection')));
  }
  // Les règles de synchronisation fournies restent fonctionnelles pour le
  // propriétaire, et privées face à un autre compte et à un administrateur.
  const synchro={uid:'alice-fictive',semaine:'2026-01-05',emploi:'alice-fictive',effaceParEleve:true};
  await assertSucceeds(setDoc(doc(alice,'synchronisation','alice-fictive'),synchro));
  await assertSucceeds(getDoc(doc(alice,'synchronisation','alice-fictive')));
  for(const autre of [bob,admin,invite]){
   await assertFails(getDoc(doc(autre,'synchronisation','alice-fictive')));
   await assertFails(setDoc(doc(autre,'synchronisation','alice-fictive'),synchro));
  }
  await assertSucceeds(setDoc(doc(alice,'synchronisation','alice-fictive','historique','h1'),{semaine:'2026-01-05',emploi:'alice-fictive',action:'creation',at:serverTimestamp()}));
  await assertFails(getDoc(doc(bob,'synchronisation','alice-fictive','historique','h1')));
  await assertSucceeds(setDoc(doc(alice,'progressions','alice-fictive'),{progression:'{}'}));
  await assertSucceeds(getDoc(doc(alice,'progressions','alice-fictive')));
  await assertFails(getDoc(doc(admin,'progressions','alice-fictive')));
  console.log('Audit fictif : ancien circuit fermé, annonces et quelques droits de synchronisation préservés.');
 }finally{await env.cleanup();}
})().catch(e=>{console.error(e);process.exitCode=1;});
