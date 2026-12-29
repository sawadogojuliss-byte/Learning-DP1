'use strict';
/* Émulateur LOCAL uniquement ; SDK Admin contourne règles et IAM. */
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore');
const {creerService}=require('../../services/publication-atomique-experience.cjs');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
(async()=>{
 if(!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST||''))throw Error('émulateur local requis');
 const app=initializeApp({projectId:'demo-publication-atomique'}),db=getFirestore(app),section='Planning',now=Date.parse('2026-01-02T00:00:00.000Z');
 const ordreId='ordresection_'+encodeURIComponent(section.toLocaleLowerCase()),or=db.collection('tutoriel_ordre_prive').doc(hash(ordreId));
 const cp=db.collection('tutoriel_decors_registre').doc('compteur'),cat=id=>db.collection('tutoriel_catalogue_prive').doc(hash(id)),decor=id=>db.collection('tutoriel_decors').doc(hash(id));
 const service=creerService({db,autoriser:async c=>c==='fictif-admin'?'uid-fictif':null,horloge:()=>now});
 const args=id=>({contexte:'fictif-admin',id,titre:'Tutoriel fictif',section,url:'https://example.test/video.mp4'});
 try{
  await assert.rejects(service.publier({...args('x'),contexte:'intrus'}),/admin-requis/);
  await assert.rejects(service.publier(args('x')),/ordre-non-migre/);
  await or.set({id:ordreId,section,at:'2026-01-01T00:00:00.000Z',revision:1,ordreVideos:[]});
  await assert.rejects(service.publier(args('x')),/registre-invalide/);
  assert.equal((await cat('x').get()).exists,false);
  await cp.set({schema:1,prochain:5});
  const simultanes=await Promise.allSettled([service.publier(args('a')),service.publier(args('b'))]);
  assert.equal(simultanes.filter(x=>x.status==='fulfilled').length,2);
  const etat=(await or.get()).data();assert.deepEqual([...etat.ordreVideos].sort(),['a','b']);assert.equal(etat.revision,3);
  assert.deepEqual([(await decor('a').get()).data().numero,(await decor('b').get()).data().numero].sort((a,b)=>a-b),[5,6]);
  assert.equal((await cp.get()).data().prochain,7);
  for(const id of ['a','b']){
   assert.equal((await cat(id).get()).data().publie,true);
   assert.equal((await db.collection('publie').doc('publication_service_'+hash(id)+'_1').get()).exists,true);
  }
  assert.equal((await db.collection('publie').doc('ordre_service_'+hash(ordreId)+'_2').get()).exists,true);
  assert.equal((await db.collection('publie').doc('ordre_service_'+hash(ordreId)+'_3').get()).exists,true);
  const doubles=await Promise.allSettled([service.publier(args('c')),service.publier(args('c'))]);
  assert.equal(doubles.filter(x=>x.status==='fulfilled').length,1);assert.equal(doubles.filter(x=>x.status==='rejected').length,1);
  const avant=(await cp.get()).data().prochain;await cp.update({prochain:14400});
  await assert.rejects(service.publier(args('d')),/decors-epuises/);
  assert.equal((await cat('d').get()).exists,false);assert.equal((await decor('d').get()).exists,false);
  assert(!((await or.get()).data().ordreVideos.includes('d')));
  await cp.update({prochain:avant});await cat('a').update({retire:true,publie:false});
  await assert.rejects(service.publier(args('e')),/catalogue-perime/);
  assert.equal((await cat('e').get()).exists,false);assert.equal((await decor('e').get()).exists,false);
  console.log('Publication atomique expérimentale : ordre, décor, concurrence et refus sans écritures partielles : OK.');
 }finally{await deleteApp(app);}
})().catch(e=>{console.error(e);process.exitCode=1;});
