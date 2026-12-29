'use strict';
/* Simulations locales seulement ; le SDK Admin contourne les règles. */
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const {creerService:publication}=require('../../services/publication-atomique-experience.cjs');
const {creerService:suppression}=require('../../services/suppression-tutoriel.cjs');
const {creerStockage}=require('../../services/stockage-suppression-ordre-experience.cjs');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 const app=initializeApp({projectId:'demo-suppression-ordre'}),db=getFirestore(app),section='Planning',now=Date.parse('2026-01-02T00:00:00.000Z');
 const idOrdre='ordresection_'+encodeURIComponent(section.toLocaleLowerCase()),ordre=db.collection('tutoriel_ordre_prive').doc(hash(idOrdre));
 const compteur=db.collection('tutoriel_decors_registre').doc('compteur'),cat=id=>db.collection('tutoriel_catalogue_prive').doc(hash(id)),dem=id=>db.collection('tutoriel_suppressions').doc(hash(id)),ret=id=>db.collection('publie').doc('retrait_quorum_'+hash(id)),decor=id=>db.collection('tutoriel_decors').doc(hash(id));
 const autoriser=async c=>['a','b','c','d'].includes(c)?c:null;
 const pub=publication({db,autoriser,horloge:()=>now}),service=suppression({autoriser,stockage:creerStockage({db,horloge:()=>now})});
 const publier=id=>pub.publier({contexte:'a',id,titre:'Vidéo fictive',section,url:'https://example.test/video.mp4'});
 try{
  await ordre.set({id:idOrdre,section,at:'2026-01-01T00:00:00.000Z',revision:1,ordreVideos:[]});await compteur.set({schema:1,prochain:0});
  const x=await publier('x');await publier('y');
  const vote=uid=>service.confirmer({contexte:uid,videoId:'x',atAttendu:x.at,confirmation:true});
  await assert.rejects(vote('intrus'),/admin-requis/);
  assert.equal((await vote('a')).confirmations,1);assert.equal((await vote('a')).dejaConfirme,true);assert.equal((await vote('b')).confirmations,2);
  assert.equal((await ret('x').get()).exists,false);assert.deepEqual((await ordre.get()).data().ordreVideos,['x','y']);
  await cat('y').update({retire:true,publie:false});await assert.rejects(vote('c'),/catalogue-perime/);
  assert.equal((await dem('x').get()).data().confirmations.length,2);assert.equal((await ret('x').get()).exists,false);assert.equal((await cat('x').get()).data().retire,false);
  await cat('y').update({retire:false,publie:true});
  const resultats=await Promise.all([vote('c'),vote('d')]);assert(resultats.every(r=>r.statut==='supprimee'));
  const o=(await ordre.get()).data();assert.deepEqual(o.ordreVideos,['y']);assert.equal(o.revision,4);
  assert.equal((await dem('x').get()).data().confirmations.length,3);
  assert.equal((await cat('x').get()).data().retire,true);assert.equal((await ret('x').get()).exists,true);
  assert.deepEqual((await db.collection('publie').doc('ordre_service_'+hash(idOrdre)+'_4').get()).data().ordreVideos,['y']);
  assert.equal((await decor('x').get()).data().numero,x.decor);assert.equal((await compteur.get()).data().prochain,2);
  console.log('Quorum expérimental : retrait et ordre atomiques, doublon, concurrence et rollback : OK.');
 }finally{await deleteApp(app);}
})().catch(e=>{console.error(e);process.exitCode=1;});
