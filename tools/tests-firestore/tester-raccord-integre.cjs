'use strict';
/* Test isolé : HTTP local, identités fictives et Firestore d'émulateur.
 * Ce service expérimental n'est ni déployable ni raccordé au site réel. */
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const {creerApi}=require('../../services/api-tutoriels-securisee.cjs');
const {creerServeur}=require('../../services/transport-http-tutoriels.cjs');
const {creerService:publication}=require('../../services/publication-atomique-experience.cjs');
const {creerService:publicationAnterieure}=require('../../services/publication-tutoriel-firestore.cjs');
const {creerStockage}=require('../../services/stockage-suppression-ordre-experience.cjs');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 const app=initializeApp({projectId:'demo-raccord-integre'}),db=getFirestore(app),now=Date.parse('2026-01-02T00:00:00.000Z'),section='Planning';
 const autoriser=async c=>({'Bearer a':'a','Bearer b':'b','Bearer c':'c'})[c.authorization]||null;
 const options={db,autoriser,horloge:()=>now};
 const p=publication(options),historique=publicationAnterieure(options);
 const api=creerApi({...options,publicationService:{publier:p.publier,modifierTitre:historique.modifierTitre},stockageSuppression:creerStockage(options)});
 const serveur=creerServeur({api});await new Promise((resolve,reject)=>{serveur.once('error',reject);serveur.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+serveur.address().port;
 const envoyer=async(token,body)=>{const res=await fetch(base+'/api/tutoriels',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(body)});return {status:res.status,body:await res.json()};};
 try{
  const oid='ordresection_'+encodeURIComponent(section.toLowerCase()),ordre=db.collection('tutoriel_ordre_prive').doc(hash(oid));
  await ordre.set({id:oid,section,at:'2026-01-01T00:00:00.000Z',revision:1,ordreVideos:[]});
  await db.collection('tutoriel_decors_registre').doc('compteur').set({schema:1,prochain:0});
  const id='video-fictive',publication=await envoyer('a',{action:'publier',id,titre:'Vidéo fictive',section,url:'https://example.test/video.mp4'});
  assert.equal(publication.status,200);assert.equal(publication.body.decor,0);const at=publication.body.at;
  assert.deepEqual((await ordre.get()).data().ordreVideos,[id]);
  const get=()=>db.collection('tutoriel_catalogue_prive').doc(hash(id)).get();
  const doc=()=>db.collection('tutoriel_decors').doc(hash(id)).get();
  const retrait=()=>db.collection('publie').doc('retrait_quorum_'+hash(id)).get();
  const vote=token=>envoyer(token,{action:'confirmerSuppression',id,atAttendu:at,confirmation:true});
  assert.equal((await vote('intrus')).status,403);assert.equal((await vote('a')).body.confirmations,1);
  assert.equal((await vote('a')).body.dejaConfirme,true);assert.equal((await vote('b')).body.confirmations,2);
  assert.equal((await retrait()).exists,false);assert.equal((await get()).data().retire,false);
  assert.equal((await vote('c')).body.statut,'supprimee');assert.equal((await retrait()).exists,true);
  assert.equal((await get()).data().retire,true);assert.deepEqual((await ordre.get()).data().ordreVideos,[]);
  assert.equal((await doc()).data().numero,0);
  assert.equal((await envoyer('a',{action:'publier',id,titre:'Autre',section,url:'https://example.test/video.mp4'})).status,409);
  console.log('API HTTP expérimentale : publication, décor, ordre et quorum atomiques sur données fictives : OK.');
 }finally{await new Promise(resolve=>serveur.close(resolve));await deleteApp(app);}
})().catch(e=>{console.error(e);process.exitCode=1;});
