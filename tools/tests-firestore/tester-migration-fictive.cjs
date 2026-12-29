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
 // Même une collection sans écriture prévue fait partie du contrôle initial.
 const collections=['tutoriel_catalogue_prive','tutoriel_ordre_prive','tutoriel_decors','tutoriel_decors_registre'];
 async function simulation(lot=writes){
  const cibles=lot.map(([collection,id])=>db.collection(collection).doc(id));
  return db.runTransaction(async tx=>{
   // Tester toute collection et pas uniquement les clés prévues : un document
   // inattendu doit aussi empêcher l'initialisation, avant toute écriture.
   const scans=await Promise.all(collections.map(nom=>tx.get(db.collection(nom).limit(1))));
   if(scans.some(s=>!s.empty))throw Error('destination-non-vide');
   lot.forEach(([, ,doc],i)=>tx.create(cibles[i],doc));
  });
 }
 try{
  // États de deux comptes fictifs : le plan ne doit pas modifier les vues
  // individuelles ni les annonces déjà présentées.
  const compteurVues=db.collection('tutoriel_vues_uniques').doc('v_fictive');
  const etatsIndividuels=[
   [compteurVues,{vues:2}],
   [compteurVues.collection('comptes').doc('alice-fictive'),{}],
   [compteurVues.collection('comptes').doc('bob-fictif'),{}],
   [db.collection('tutoriel_annonces_lues').doc('alice-fictive'),{videos:['fictive']}],
   [db.collection('tutoriel_annonces_lues').doc('bob-fictif'),{videos:[]}]
  ];
  for(const [ref,data] of etatsIndividuels)await ref.create(data);
  async function verifierEtatsIndividuels(){for(const [ref,data] of etatsIndividuels)assert.deepEqual((await ref.get()).data(),data);}
  // Toute clé hors plan, dans chacune des collections, bloque le lot entier.
  for(const nom of collections){
   const inconnu=db.collection(nom).doc('document-inattendu-fictif');
   await inconnu.create({id:'document-inattendu-fictif'});
   await assert.rejects(simulation(),/destination-non-vide/);
   // Même si le plan ne prévoit aucune écriture dans cette collection.
   await assert.rejects(simulation(writes.filter(([collection])=>collection!==nom)),/destination-non-vide/);
   for(const ref of refs)assert.equal((await ref.get()).exists,false);
   assert.deepEqual((await inconnu.get()).data(),{id:'document-inattendu-fictif'});
   await inconnu.delete();
  }
  // Conflit préexistant : le lot entier doit rester inchangé.
  await refs[refs.length-1].create({schema:1,prochain:99});
  await assert.rejects(simulation(),/destination-non-vide/);
  for(const ref of refs.slice(0,-1))assert.equal((await ref.get()).exists,false);
  await refs[refs.length-1].delete();
  await simulation();
  await verifierEtatsIndividuels();
  for(let i=0;i<refs.length;i++)assert.deepEqual((await refs[i].get()).data(),writes[i][2]);
  await assert.rejects(simulation(),/destination-non-vide/);
  const lireCollection=async nom=>(await db.collection(nom).get()).docs.map(x=>({cle:x.id,document:x.data()}));
  const lireDestination=async()=>({lectureComplete:true,catalogue:await lireCollection('tutoriel_catalogue_prive'),ordres:await lireCollection('tutoriel_ordre_prive'),decors:await lireCollection('tutoriel_decors'),registre:await lireCollection('tutoriel_decors_registre')});
  assert.equal(verifier({sources:source,destinations:await lireDestination()}).pretPourMigration,false);
  const registreInconnu=db.collection('tutoriel_decors_registre').doc('document-inattendu');
  await registreInconnu.create({prochain:999});
  const registreAltere=await lireDestination();
  assert.throws(()=>verifier({sources:source,destinations:registreAltere}),/destination-incoherente/);
  await registreInconnu.delete();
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
  await verifierEtatsIndividuels();
  console.log('Migration fictive : destination vide, rollback, reprise refusée, publication, décor et états individuels préservés : OK.');
 }finally{await deleteApp(app);}
})().catch(e=>{console.error(e);process.exitCode=1;});
