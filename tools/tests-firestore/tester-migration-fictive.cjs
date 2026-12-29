'use strict';
/* Banc d'essai uniquement : sources codées en dur et projet demo. Ne pas
 * adapter pour la production : ni gel, ni sauvegarde, ni bascule implémentés. */
const assert=require('node:assert/strict');
const {initializeApp,deleteApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {preparer}=require('../../services/plan-transition-tutoriels.cjs');
const {verifier}=require('../../services/verifier-transition-tutoriels.cjs');
const {creerService}=require('../../services/publication-atomique-experience.cjs');
(async()=>{
 if(!/^(127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 const app=initializeApp({projectId:'demo-migration-fictive'}),db=getFirestore(app);
 const section='Planning',at='2026-01-01T00:00:00.000Z',now=Date.parse('2026-01-03T00:00:00.000Z');
 const source={evenementsFirestore:[{type:'tutoriel',id:'fictive',at,titre:'Vidéo fictive',section,url:'https://example.test/video.mp4',publie:1}],evenementsFichier:[],inventaireComplet:true,horloge:now,historiqueComplet:true,affectations:[{id:'fictive',numero:4}]};
 const plan=preparer(source);assert.equal(plan.pretPourMigration,false);
 const writes=[...plan.catalogue.map(x=>['tutoriel_catalogue_prive',x.cle,x.document]),...plan.retraits.map(x=>['tutoriel_catalogue_prive',x.cle,x.document]),...plan.ordres.map(x=>['tutoriel_ordre_prive',x.cle,x.document]),...plan.decors.map(x=>['tutoriel_decors',x.cle,x.document]),['tutoriel_decors_registre','compteur',plan.compteur]];
 const refs=writes.map(([collection,id])=>db.collection(collection).doc(id));
 async function simulation(){
  return db.runTransaction(async tx=>{
   const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
   if(snapshots.some(s=>s.exists))throw Error('destination-non-vide');
   writes.forEach(([, ,doc],i)=>tx.create(refs[i],doc));
  });
 }
 try{
  // Conflit préexistant : le lot entier doit rester inchangé.
  await refs[refs.length-1].create({schema:1,prochain:99});
  await assert.rejects(simulation(),/destination-non-vide/);
  for(const ref of refs.slice(0,-1))assert.equal((await ref.get()).exists,false);
  await refs[refs.length-1].delete();
  await simulation();
  for(let i=0;i<refs.length;i++)assert.deepEqual((await refs[i].get()).data(),writes[i][2]);
  await assert.rejects(simulation(),/destination-non-vide/);
  const lireCollection=async nom=>(await db.collection(nom).get()).docs.map(x=>({cle:x.id,document:x.data()}));
  const lireDestination=async()=>({lectureComplete:true,catalogue:await lireCollection('tutoriel_catalogue_prive'),ordres:await lireCollection('tutoriel_ordre_prive'),decors:await lireCollection('tutoriel_decors'),compteur:(await db.collection('tutoriel_decors_registre').doc('compteur').get()).data()});
  assert.equal(verifier({sources:source,destinations:await lireDestination()}).pretPourMigration,false);
  // Une altération, même sur un document existant, doit être détectée.
  await refs[0].update({titre:'Altération fictive'});
  const instantaneAlt=await lireDestination();
  assert.throws(()=>verifier({sources:source,destinations:instantaneAlt}),/destination-incoherente/);
  await refs[0].update({titre:'Vidéo fictive'});
  assert.equal(verifier({sources:source,destinations:await lireDestination()}).catalogue,1);
  const service=creerService({db,autoriser:async()=> 'admin-fictif',horloge:()=>now});
  const result=await service.publier({id:'nouvelle-fictive',titre:'Autre vidéo',section,url:'https://example.test/autre.mp4'});
  assert.equal(result.decor,5);assert.equal(result.ordreRevision,2);
  const ordre=plan.ordres[0];
  assert.deepEqual((await db.collection('tutoriel_ordre_prive').doc(ordre.cle).get()).data().ordreVideos,['fictive','nouvelle-fictive']);
  assert.equal((await db.collection('tutoriel_decors_registre').doc('compteur').get()).data().prochain,6);
  console.log('Migration fictive : destination vide, rollback, reprise refusée, publication et décor préservés : OK.');
 }finally{await deleteApp(app);}
})().catch(e=>{console.error(e);process.exitCode=1;});
