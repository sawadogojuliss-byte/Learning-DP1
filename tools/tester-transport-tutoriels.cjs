'use strict';
const assert=require('node:assert/strict');
const {creerServeur}=require('../services/transport-http-tutoriels.cjs');
(async()=>{
 const seen=[];const api={traiter:async req=>{seen.push(req);return {status:200,body:{ok:true}};}};
 const serveur=creerServeur({api});await new Promise((resolve,reject)=>serveur.once('error',reject).listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+serveur.address().port;
 try{
  let r=await fetch(url+'/api/tutoriels',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer token-fictif'},body:JSON.stringify({action:'etatSuppression',id:'v'})});
  assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');assert.deepEqual(await r.json(),{ok:true});assert.equal(seen[0].headers.authorization,'Bearer token-fictif');
  r=await fetch(url+'/api/tutoriels');assert.equal(r.status,405);
  r=await fetch(url+'/autre',{method:'POST',body:'{}'});assert.equal(r.status,404);
  r=await fetch(url+'/api/tutoriels',{method:'POST',body:'{'});assert.equal(r.status,400);
  r=await fetch(url+'/api/tutoriels',{method:'POST',body:'x'.repeat(9000)});assert.equal(r.status,413);
  assert.equal(seen.length,1);
  console.log('Transport HTTP isolé : méthode, chemin, taille, JSON et absence de cache : OK.');
 }finally{await new Promise(resolve=>serveur.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
