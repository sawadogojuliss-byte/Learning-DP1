'use strict';
const assert=require('node:assert/strict');
const {analyser}=require('../services/preparer-migration-catalogue.cjs');
const now=Date.parse('2026-01-10T00:00:00.000Z'),dt=n=>`2026-01-0${n}T00:00:00.000Z`;
const video=(id,n,more={})=>({type:'tutoriel',id,at:dt(n),titre:'Titre '+id,section:'Révisions',url:'https://example.test/a.mp4',publie:1,...more});
const ordre={type:'tutoriel',id:'ordresection_'+encodeURIComponent('révisions'),at:dt(5),section:'Révisions',ordreVideos:['v2','ancien','v1','v2'],publie:0};
const v1=video('v1',1),v2=video('v2',2),v3=video('v3',3),retire=video('retire',4,{retire:1,publie:0});
const options={evenementsFirestore:[v1,v2,v3,retire,ordre],evenementsFichier:[],inventaireComplet:true,horloge:now};
const p=analyser(options);
assert.equal(p.pretPourMigration,false);assert.equal(p.catalogue.length,3);assert.equal(p.retraits.length,1);
assert.deepEqual(p.ordres[0].document.ordreVideos,['v2','v1','v3']);assert.equal(p.ordres[0].document.at,dt(5));
assert.equal(p.catalogue[0].document.revision,1);
assert.throws(()=>analyser({...options,inventaireComplet:false}),/incompletes/);
assert.throws(()=>analyser({...options,evenementsFirestore:[v1,{...v1,titre:'Différent'}]}),/ex-aequo/);
assert.throws(()=>analyser({...options,evenementsFirestore:[v1,video('autre',1)]}),/ordre-initial-ambigu/);
// Un index fusionné ne doit pas masquer des libellés que le futur service
// comparera strictement ; les deux sens d'inventaire doivent être refusés.
const casse=video('autre',2,{section:'RÉVISIONS'});
for(const source of [[v1,casse],[casse,v1]])
 assert.throws(()=>analyser({...options,evenementsFirestore:source}),/sections-collision/);
assert.throws(()=>analyser({...options,evenementsFirestore:[v1,video('futur',9,{at:'2026-01-11T00:00:00.000Z'})]}),/date-future/);
assert.throws(()=>analyser({...options,evenementsFirestore:[{...v1,url:'https://youtube.com.evil.test/mauvais'}]}),/lien-ancien-a-revoir/);
assert.throws(()=>analyser({...options,evenementsFirestore:[{...v1,titre:'  Espaces  '}]}),/video-invalide/);
assert.throws(()=>analyser({...options,evenementsFirestore:[{...v1,id:'ordresection_fictif'}]}),/identifiant-reserve/);
// Les lecteurs historiques utilisent des dictionnaires dont les clés héritées
// peuvent empêcher l'affichage ou manipuler le prototype : pas de migration.
for(const id of ['__proto__','constructor','toString','hasOwnProperty'])
 assert.throws(()=>analyser({...options,evenementsFirestore:[video(id,1)]}),/evenement-invalide/);
assert.throws(()=>analyser({...options,evenementsFirestore:[{...v1,retire:1,publie:1}]}),/etat-contradictoire/);
for(const e of [{...v1,publie:'false'},{...v1,publie:2},{...v1,retire:'false'},{...v1,retire:-1}])
 assert.throws(()=>analyser({...options,evenementsFirestore:[e]}),/etat-invalide/);
assert.throws(()=>analyser({...options,evenementsFirestore:[{...v1,ordreVideos:['v2']}]}),/ordre-identifiant-invalide/);
assert.throws(()=>analyser({...options,evenementsFirestore:[{...v1,ordreVideos:'v2'}]}),/ordre-invalide/);
const ancienRetrait=video('v1',2,{publie:0,retire:1});
assert.throws(()=>analyser({...options,evenementsFirestore:[video('v1',3),ancienRetrait,v1]}),/identifiant-reutilise-apres-retrait/);
assert.throws(()=>analyser({...options,evenementsFirestore:[ancienRetrait,video('v1',3,{publie:0,retire:1})]}),/identifiant-reutilise-apres-retrait/);
console.log('Plan de migration hors ligne : ordre, versions, ambiguïtés et refus prudents : OK.');
