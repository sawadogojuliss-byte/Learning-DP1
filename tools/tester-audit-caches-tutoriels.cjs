'use strict';
const assert=require('node:assert/strict');
const {analyser}=require('../services/auditer-caches-tutoriels.cjs');
const date=n=>`2026-01-0${n}T00:00:00.000Z`;
const e=(id,n,extra={})=>({type:'tutoriel',id,at:date(n),publie:1,titre:'Fictif',...extra});
const source=e('video',3),ordre=e('ordresection_planning',3,{ordreVideos:['video']});
const args={evenementsDistants:[source,ordre],evenementsFichier:[],caches:[
 {nom:'appareil-a',evenements:[e('video',2),e('absent',1),e('video',4),e('ordresection_planning',3,{ordreVideos:['autre']})]},
 {nom:'appareil-b',evenements:[source,{type:'tutoriel',id:'invalide',at:'invalide'}]}
]};
const initial=JSON.stringify(args),rapport=analyser(args);
assert.equal(JSON.stringify(args),initial);assert.equal(rapport.recensementExhaustif,false);assert.equal(rapport.pretPourMigration,false);
assert.deepEqual(rapport.alertes.map(x=>x.type).sort(),['absent-des-sources','evenement-local-invalide','ex-aequo-different','local-plus-recent'].sort());
assert.equal(analyser({...args,caches:[]}).pretPourMigration,false);
assert.throws(()=>analyser({...args,caches:null}),/sources-incompletes/);
assert.throws(()=>analyser({...args,caches:[{nom:'x',evenements:[]},{nom:'x',evenements:[]}]}),/cache-invalide/);
assert.throws(()=>analyser({...args,evenementsDistants:[e('x',1,{at:'2026-02-30T00:00:00.000Z'})]}),/evenement-source-invalide/);
for(const id of ['__proto__','constructor','toString','hasOwnProperty','\ud800','\udc00','a\ud800b']){
 assert.throws(()=>analyser({...args,evenementsDistants:[e(id,1)]}),/evenement-source-invalide/);
 assert.deepEqual(analyser({...args,caches:[{nom:'fictif',evenements:[e(id,1)]}]}).alertes,[{cache:'fictif',type:'evenement-local-invalide'}]);
}
const ancien=e('x',1),different=e('x',1,{publie:0,retire:1}),nouveau=e('x',2);
for(const liste of [[ancien,different,nouveau],[nouveau,ancien,different]])assert.throws(()=>analyser({...args,evenementsDistants:liste}),/evenements-source-ex-aequo/);
assert.deepEqual(analyser({...args,evenementsDistants:[...args.evenementsDistants].reverse(),caches:[...args.caches].reverse()}),rapport);
console.log('Audit local des caches : absences, versions futures et conflits repérés sans modifier les données : OK.');
