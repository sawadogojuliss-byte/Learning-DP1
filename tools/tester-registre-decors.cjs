'use strict';
const assert=require('node:assert/strict');
const registre=require('../js/services/tutoriel-decors-registre.js');
(async()=>{
 let revision=0, data=[];
 const store={
   async lire(){ const snapshot={revision,affectations:structuredClone(data)}; await Promise.resolve(); return snapshot; },
   async comparerEtEcrire(attendu,nouveau){ await Promise.resolve(); if(attendu!==revision)return false; data=structuredClone(nouveau); revision++; return true; }
 };
 const [a,b]=await Promise.all([registre.assurer(['a','b'],store),registre.assurer(['b','c'],store)]);
 assert.equal(a.length,2);assert.equal(b.length,3);
 assert.equal(new Set(data.map(x=>x.numero)).size,3);
 const avant=structuredClone(data);await registre.assurer(['a'],store);assert.deepEqual(data,avant,'anciennes affectations conservées');
 const redemarre=await registre.assurer(['a','c','d'],store);
 assert.deepEqual(redemarre.filter(x=>x.id!=='d'),avant,'affectations conservées après nouvelle lecture');
 await assert.rejects(registre.assurer(['x'],{lire:async()=>{throw Error('réseau');},comparerEtEcrire:async()=>true}),/réseau/);
 await assert.rejects(registre.assurer(['x'],{lire:async()=>null,comparerEtEcrire:async()=>true}),/indisponible/);
 await assert.rejects(registre.assurer(['x'],{lire:async()=>({revision:0,affectations:[]}),comparerEtEcrire:async()=>false}),/conflit/);
 await assert.rejects(registre.assurer(['x'],{lire:async()=>({revision:0,affectations:[{id:'a',numero:0},{id:'b',numero:0}]}),comparerEtEcrire:async()=>true}),/duplique/);
 await assert.rejects(registre.assurer(['x'],null),/indisponible/);
 console.log('Registre des décors : concurrence, stabilité, erreurs et absence de stockage : OK.');
})().catch(e=>{console.error(e);process.exitCode=1});
