'use strict';
/* CORS expérimental en local : ce n'est pas une authentification ni un hébergement. */
const assert=require('node:assert/strict');
const {creerServeur}=require('../services/transport-http-tutoriels.cjs');
const {creerClient}=require('../js/services/tutoriel-api-client.js');
(async()=>{
 const origine='https://site.example',autre='https://intrus.example';let appels=0;
 const api={traiter:async()=>{appels++;return {status:200,body:{ok:true}};}};
 for(const x of [[],['*'],['null'],['http://site.example'],['https://site.example/'],['https://site.example/path'],['https://u:p@site.example']])assert.throws(()=>creerServeur({api,originesNavigateur:x}),/origines-invalides/);
 const serveur=creerServeur({api,originesNavigateur:[origine]});await new Promise((ok,ko)=>serveur.once('error',ko).listen(0,'127.0.0.1',ok));
 const url='http://127.0.0.1:'+serveur.address().port+'/api/tutoriels';
 async function request(method,origin,extra={},body){const headers={...extra};if(origin!==null)headers.origin=origin;return fetch(url,{method,headers,body});}
 try{
  const h={'access-control-request-method':'POST','access-control-request-headers':'authorization,content-type'};
  let r=await request('OPTIONS',origine,h);assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),origine);assert.equal(r.headers.get('access-control-allow-credentials'),null);assert.match(r.headers.get('vary'),/Origin/);
  for(const bad of [autre,'null',null,'https://site.example.evil.test']){r=await request('OPTIONS',bad,h);assert.equal(r.status,403);assert.equal(r.headers.get('access-control-allow-origin'),null);}
  for(const bad of [{...h,'access-control-request-method':'DELETE'},{...h,'access-control-request-headers':'authorization,x-evil'},{...h,'access-control-request-headers':'authorization,authorization'},{'access-control-request-method':'POST'}]){r=await request('OPTIONS',origine,bad);assert.equal(r.status,403);}
  r=await request('POST',autre,{'content-type':'application/json'},'{}');assert.equal(r.status,403);assert.equal(appels,0);
  r=await request('POST',null,{'content-type':'application/json'},'{}');assert.equal(r.status,403);assert.equal(appels,0);
  r=await request('POST',origine,{'content-type':'application/json'},'{}');assert.equal(r.status,200);assert.equal(r.headers.get('access-control-allow-origin'),origine);assert.equal(appels,1);
  const requetes=[];const options={getToken:async()=> 'jeton-fictif',fetcher:async(url,opts)=>{requetes.push({url,opts});return {ok:true,json:async()=>({ok:true})};}};
  for(const bad of ['http://api.example','https://api.example/','https://u:p@api.example','https://api.example/x','https://api.example?q=x','null','*'])assert.throws(()=>creerClient({...options,origineApi:bad}),/origine-api-invalide/);
  const client=creerClient({...options,origineApi:'https://api.example'});await client.etatSuppression('fictive');
  assert.equal(requetes[0].url,'https://api.example/api/tutoriels');assert.equal(requetes[0].opts.mode,'cors');assert.equal(requetes[0].opts.redirect,'error');assert.equal(requetes[0].opts.credentials,'omit');
  await creerClient(options).etatSuppression('fictive');assert.equal(requetes[1].url,'/api/tutoriels');assert.equal(requetes[1].opts.mode,'same-origin');
  console.log('Transport expérimental : origines exactes, preflight, refus, client et configuration initiale : OK.');
 }finally{await new Promise(ok=>serveur.close(ok));}
})().catch(e=>{console.error(e);process.exitCode=1;});
