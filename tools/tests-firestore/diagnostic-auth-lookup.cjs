'use strict';
/* Diagnostic uniquement : émulateur Auth LOCAL, comptes fictifs et aucun
 * déploiement. N'utiliser ni compte ni jeton réel, et ne jamais journaliser les
 * jetons ou les réponses Auth entières. Ce diagnostic ne valide pas Apps Script. */
const assert=require('node:assert/strict');
const {initializeApp:adminApp,deleteApp:deleteAdmin}=require('firebase-admin/app');
const {getAuth:getAdminAuth}=require('firebase-admin/auth');
const {initializeApp:clientApp,deleteApp:deleteClient}=require('firebase/app');
const {getAuth,connectAuthEmulator,signInWithEmailAndPassword}=require('firebase/auth');
(async()=>{
 const h=process.env.FIREBASE_AUTH_EMULATOR_HOST||'';
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(h))throw Error('émulateur Auth local obligatoire');
 const projectId='demo-studyplan-diagnostic-auth';
 const a=adminApp({projectId}),auth=getAdminAuth(a),b=clientApp({apiKey:'fake-api-key',projectId}),client=getAuth(b);
 connectAuthEmulator(client,'http://'+h,{disableWarnings:true});
 async function lookup(token){
  const r=await fetch('http://'+h+'/identitytoolkit.googleapis.com/v1/accounts:lookup?key=fake-api-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({idToken:token})});
  const body=await r.json();return {status:r.status,users:Array.isArray(body.users)?body.users:[]};
 }
 try {
  await auth.createUser({uid:'test-admin-auth',email:'admin@example.test',emailVerified:true,password:'test-password-123'});
  const utilisateur=await signInWithEmailAndPassword(client,'admin@example.test','test-password-123');
  const token=await utilisateur.user.getIdToken();
  const initial=await lookup(token);assert.equal(initial.status,200);assert.equal(initial.users.length,1);assert.equal(initial.users[0].localId,'test-admin-auth');assert.equal(initial.users[0].emailVerified,true);
  console.log('Lookup initial : identité et adresse vérifiée reçues.');
  const claims=await auth.verifyIdToken(token,false);
  await new Promise(resolve=>setTimeout(resolve,1200));
  await auth.revokeRefreshTokens('test-admin-auth');
  const revoque=await lookup(token);
  console.log('Après révocation, lookup HTTP='+revoque.status+' ; validSince présent='+(revoque.users[0]&&typeof revoque.users[0].validSince==='string'?'oui':'non')+'.');
  await assert.rejects(auth.verifyIdToken(token,true));
  if(revoque.status===200 && revoque.users[0] && typeof revoque.users[0].validSince==='string') {
   const validSince=Number(revoque.users[0].validSince);
   console.log('Temps de connexion antérieur à validSince='+(Number.isFinite(validSince) && claims.auth_time < validSince?'oui':'non')+'.');
  }
  console.log('SDK Admin : session révoquée refusée.');
  await auth.createUser({uid:'test-admin-disabled',email:'disabled@example.test',emailVerified:true,password:'test-password-123'});
  const compte2=await signInWithEmailAndPassword(client,'disabled@example.test','test-password-123');
  const token2=await compte2.user.getIdToken();
  await auth.verifyIdToken(token2,true);
  await auth.updateUser('test-admin-disabled',{disabled:true});
  const desactive=await lookup(token2);
  console.log('Après désactivation, lookup HTTP='+desactive.status+' ; indicateur disabled présent='+(desactive.users[0]&&typeof desactive.users[0].disabled==='boolean'?'oui':'non')+'.');
  await assert.rejects(auth.verifyIdToken(token2,true));
  console.log('SDK Admin : accès refusé au compte désactivé. Diagnostic terminé.');
 }finally{await deleteClient(b);await deleteAdmin(a);}
})().catch(e=>{console.error('Diagnostic interrompu :',e.message);process.exitCode=1;});
