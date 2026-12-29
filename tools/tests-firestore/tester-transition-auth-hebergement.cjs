'use strict';
/* Parcours fictif intégral. Sources codées en dur, émulateurs locaux requis.
 * Ne déploie rien et n'est pas un programme de migration de production. */
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {getAuth}=require('firebase-admin/auth');
const {preparer}=require('../../services/plan-transition-tutoriels.cjs');
const {creerAutorisationAdmin}=require('../../services/autorisation-admin-firebase.cjs');
const {creerApi}=require('../../services/api-tutoriels-securisee.cjs');
const {creerServeur}=require('../../services/transport-http-tutoriels.cjs');
const {creerService:creerPublication}=require('../../services/publication-atomique-experience.cjs');
const {creerService:creerAnciennePublication}=require('../../services/publication-tutoriel-firestore.cjs');
const {creerStockage}=require('../../services/stockage-suppression-ordre-experience.cjs');
const local=x=>/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(x||'');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
(async()=>{
 if(!local(process.env.FIRESTORE_EMULATOR_HOST)||!local(process.env.FIREBASE_AUTH_EMULATOR_HOST))throw Error('émulateurs locaux requis');
 const app=initializeApp({projectId:'demo-transition-hebergement'}),db=getFirestore(app),auth=getAuth(app);
 const now=Date.parse('2026-01-03T00:00:00.000Z'),section='Planning',id='ancienne-fictive',at='2026-01-01T00:00:00.000Z';
 const origine='https://site.example',autoriser=creerAutorisationAdmin({auth,uids:['fictif-a','fictif-b','fictif-c','fictif-disabled'],emails:[]});
 const opts={db,autoriser,horloge:()=>now},p=creerPublication(opts),ancien=creerAnciennePublication(opts);
 const api=creerApi({...opts,publicationService:{publier:p.publier,modifierTitre:ancien.modifierTitre},stockageSuppression:creerStockage(opts)});
 const serveur=creerServeur({api,originesNavigateur:[origine]});
 await new Promise((ok,ko)=>serveur.once('error',ko).listen(0,'127.0.0.1',ok));
 const endpoint='http://127.0.0.1:'+serveur.address().port+'/api/tutoriels';
 async function requete(token,body,origin=origine){const r=await fetch(endpoint,{method:'POST',headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()};}
 try{
  const tokens={};
  for(const uid of ['fictif-a','fictif-b','fictif-c','fictif-disabled','intrus']){
   const email=uid+'@example.test',password='fictif-12345';await auth.createUser({uid,email,emailVerified:true,password});
   const r=await fetch('http://'+process.env.FIREBASE_AUTH_EMULATOR_HOST+'/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
   assert.equal(r.status,200);tokens[uid]=(await r.json()).idToken;
  }
  await auth.updateUser('fictif-disabled',{disabled:true});
  const plan=preparer({evenementsFirestore:[{type:'tutoriel',id,at,titre:'Ancienne vidéo fictive',section,url:'https://example.test/a.mp4',publie:1}],evenementsFichier:[],inventaireComplet:true,horloge:now,historiqueComplet:true,affectations:[{id,numero:7}]});
  assert.equal(plan.pretPourMigration,false);
  const liste=[...plan.catalogue.map(x=>['tutoriel_catalogue_prive',x.cle,x.document]),...plan.ordres.map(x=>['tutoriel_ordre_prive',x.cle,x.document]),...plan.decors.map(x=>['tutoriel_decors',x.cle,x.document]),['tutoriel_decors_registre','compteur',plan.compteur]];
  await db.runTransaction(async tx=>{const refs=liste.map(([c,k])=>db.collection(c).doc(k));const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));if(snapshots.some(x=>x.exists))throw Error('destination-non-vide');refs.forEach((ref,i)=>tx.create(ref,liste[i][2]));});
  const etat={action:'etatSuppression',id};
  assert.equal((await requete(tokens['fictif-a'],etat,'https://intrus.example')).status,403);
  assert.equal((await requete(tokens.intrus,etat)).status,403);
  assert.equal((await requete(tokens['fictif-disabled'],etat)).status,403);
  assert.equal((await requete(tokens['fictif-a'],etat)).body.confirmations,0);
  const publication=await requete(tokens['fictif-a'],{action:'publier',id:'nouvelle-fictive',titre:'Nouvelle vidéo',section,url:'https://example.test/b.mp4'});
  assert.equal(publication.status,200);assert.equal(publication.body.decor,8);
  const voter=(u,version=at)=>requete(tokens[u],{action:'confirmerSuppression',id,atAttendu:version,confirmation:true});
  assert.equal((await voter('fictif-a','2025-01-01T00:00:00.000Z')).status,409);
  assert.equal((await voter('fictif-a')).body.confirmations,1);
  assert.equal((await voter('fictif-a')).body.dejaConfirme,true);
  assert.equal((await voter('fictif-b')).body.confirmations,2);
  assert.equal((await db.collection('publie').doc('retrait_quorum_'+hash(id)).get()).exists,false);
  assert.equal((await voter('fictif-c')).body.statut,'supprimee');
  assert.equal((await db.collection('publie').doc('retrait_quorum_'+hash(id)).get()).exists,true);
  assert.deepEqual((await db.collection('tutoriel_ordre_prive').doc(plan.ordres[0].cle).get()).data().ordreVideos,['nouvelle-fictive']);
  assert.equal((await db.collection('tutoriel_decors').doc(hash(id)).get()).data().numero,7);
  assert.equal((await db.collection('tutoriel_decors_registre').doc('compteur').get()).data().prochain,9);
  console.log('Transition fictive : migration, origine, Auth, publication et quorum atomiques : OK.');
 }finally{await new Promise(ok=>serveur.close(ok));await deleteApp(app);}
})().catch(e=>{console.error(e);process.exitCode=1;});
