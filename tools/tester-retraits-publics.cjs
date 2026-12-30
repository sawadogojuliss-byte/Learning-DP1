'use strict';
const assert=require('node:assert/strict');
const {charger,suivre,verifierCompatibilite}=require('../js/services/tutoriel-retraits-publics.js');
const data=id=>({type:'tutoriel',id,at:'2026-01-02T00:00:00.000Z',publie:0,retire:1,titre:'',url:'',generation:1});
const documents=['a','b','c'].map(id=>({id,data:()=>data(id)}));
function simulate(docs,erreurPage){let appels=0;return {db:{collection(){let position=0,n=1;return {orderBy(){return this},limit(x){n=x;return this},startAfter(x){position=docs.indexOf(x)+1;return this},async get(o){assert.deepEqual(o,{source:'server'});if(++appels===erreurPage)throw Error('hors-ligne');return {docs:docs.slice(position,position+n)}}}}},appels:()=>appels};}
(async()=>{
 const s=simulate(documents);const options={db:s.db,collection:'retraits_demo',champIdentifiant:'id',taillePage:2};
 const result=await charger(options);assert.deepEqual(result,documents.map(x=>data(x.id)));assert.equal(s.appels(),2);
 const panne=simulate(documents,2);await assert.rejects(charger({...options,db:panne.db}),/hors-ligne/);assert.equal(panne.appels(),2);
 const mauvais=simulate([{id:'x',data:()=>({...data('x'),url:'https://example.test'})}]);await assert.rejects(charger({...options,db:mauvais.db}),/retrait-invalide/);
 const doublon=simulate([documents[0],documents[0]]);await assert.rejects(charger({...options,db:doublon.db}),/retrait-duplique/);
 const ancien={type:'tutoriel',id:'a',at:'2026-01-01T00:00:00.000Z',publie:1};
 assert.equal(verifierCompatibilite([ancien],result).length,4);
 for(const at of ['2026-01-03T00:00:00.000Z','2026-01-02T00:00:00.000Z','invalide'])assert.throws(()=>verifierCompatibilite([{...ancien,at}],result),/cache-incompatible/);
 assert.throws(()=>verifierCompatibilite([],result.concat(result[0])),/retrait-invalide/);
 assert.throws(()=>verifierCompatibilite([],[{...result[0],retire:0}]),/retrait-invalide/);
 const recues=[];let callback,erreur,arrets=0;
 const dbAbonnement={collection(){return {onSnapshot(o,ok,ko){assert.deepEqual(o,{includeMetadataChanges:true});callback=ok;erreur=ko;return ()=>{arrets++}}}}};
 const arreter=suivre({db:dbAbonnement,collection:'retraits_demo',notifier:e=>recues.push(e)});
 callback({metadata:{fromCache:true,hasPendingWrites:false},docs:documents});assert.equal(recues.at(-1).statut,'indisponible');
 callback({metadata:{fromCache:false,hasPendingWrites:true},docs:documents});assert.equal(recues.at(-1).statut,'indisponible');
 callback({metadata:{fromCache:false,hasPendingWrites:false},docs:documents});assert.equal(recues.at(-1).retraits.length,3);
 callback({metadata:{fromCache:false,hasPendingWrites:false},docs:[documents[0],documents[0]]});assert.equal(recues.at(-1).statut,'invalide');
 erreur(Error('hors-ligne'));assert.equal(recues.at(-1).statut,'indisponible');
 arreter();arreter();assert.equal(arrets,1);const n=recues.length;callback({metadata:{fromCache:false,hasPendingWrites:false},docs:[]});assert.equal(recues.length,n);
 console.log('Retraits publics fictifs : pagination serveur complète, erreurs fermées et caches contradictoires : OK.');
})().catch(e=>{console.error(e);process.exitCode=1;});
