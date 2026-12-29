'use strict';
/* Navigation et authentification fictives ; aucun service exposé ou déployé. */
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),https=require('node:https');
const {creerServeur}=require('../services/transport-http-tutoriels.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
(async()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'origines-test-'));let browser,serveur;
 try{
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',path.join(d,'key.pem'),'-out',path.join(d,'cert.pem'),'-days','1','-subj','/CN=localhost'],{stdio:'ignore'});
  let appels=0;
  const api={traiter:async req=>{appels++;assert.equal(req.headers.authorization,'Bearer fictif');return {status:200,body:{ok:true}};}};
  const adapter=creerServeur({api,originesNavigateur:['https://site.example']});
  serveur=https.createServer({key:fs.readFileSync(path.join(d,'key.pem')),cert:fs.readFileSync(path.join(d,'cert.pem'))},adapter.listeners('request')[0]);
  await new Promise((ok,ko)=>serveur.once('error',ko).listen(0,'127.0.0.1',ok));
  // Le service de test est en loopback, contrairement à un hébergeur public.
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-features=LocalNetworkAccessChecks']});
  const context=await browser.newContext({ignoreHTTPSErrors:true});
  const page=await context.newPage();
  page.on('console',msg=>{if(msg.type()==='error')console.error('Navigateur:',msg.text());});
  page.on('requestfailed',req=>console.error('Requête fictive échouée:',req.failure()?.errorText));
  await page.route('https://site.example/',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Test fictif</title>'}));
  await page.goto('https://site.example/');
  await page.addScriptTag({path:path.resolve(__dirname,'../js/services/tutoriel-api-client.js')});
  const origineApi='https://localhost:'+serveur.address().port;
  const r=await page.evaluate(async origineApi=>{
   const client=StudyplanTutorielApi.creerClient({origineApi,getToken:async()=> 'fictif',fetcher:fetch.bind(window)});
   return client.etatSuppression('video-fictive');
  },origineApi);
  assert.equal(r.ok,true);assert.equal(appels,1);
  const intrus=await context.newPage();
  await intrus.route('https://intrus.example/',r=>r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Intrus fictif</title>'}));
  await intrus.goto('https://intrus.example/');
  const refus=await intrus.evaluate(async url=>{try{await fetch(url+'/api/tutoriels',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer fictif'},body:'{}'});return false;}catch(_){return true;}},origineApi);
  assert.equal(refus,true);assert.equal(appels,1);
  console.log('Navigateur : préflight CORS et requête autorisée, autre origine bloquée : OK.');
 }finally{
  if(browser)await browser.close();if(serveur)await new Promise(ok=>serveur.close(ok));fs.rmSync(d,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
