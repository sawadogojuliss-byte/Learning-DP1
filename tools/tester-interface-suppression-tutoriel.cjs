'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{for(const width of [320,390,1440]){
  const p=await b.newPage({viewport:{width,height:850}});let demandes=0;await p.route('**/*',route=>{demandes++;return route.abort();});
  await p.setContent('<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="app"></main></body></html>');
  await p.addStyleTag({content:fs.readFileSync(path.join(root,'css/pages/tutoriel-suppression-admin.css'),'utf8')});
  await p.addScriptTag({content:fs.readFileSync(path.join(root,'js/pages/tutoriel-suppression-admin.js'),'utf8')});
  await p.evaluate(()=>{window.appels=[];window.refus=false;window.echantillons=[{id:'v1',at:'v1-date',titre:'<img src=x onerror=alert(1)>',suppression:{statut:'aucune',confirmations:0,aConfirme:false}},{id:'v2',at:'v2-date',titre:'Tutoriel en attente',suppression:{statut:'en_attente',confirmations:2,aConfirme:false}},{id:'v3',at:'v3-date',titre:'Déjà confirmé',suppression:{statut:'en_attente',confirmations:1,aConfirme:true}}];StudyplanTutorielSuppressionAdmin.monter(document.querySelector('#app'),echantillons,async demande=>{appels.push(demande);if(refus)throw Error('erreur');return demande.videoId==='v1'?{statut:'en_attente',confirmations:1,aConfirme:true}:{statut:'supprimee',confirmations:3,aConfirme:true};});});
  assert.equal(await p.locator('#app img').count(),0);
  assert.match(await p.locator('[data-video-id="v2"] .tsa-statut').innerText(),/2 sur 3/);
  assert.equal(await p.locator('[data-video-id="v3"] button').isDisabled(),true);
  await p.locator('[data-video-id="v1"] button').click();assert.equal(await p.locator('dialog[open]').count(),1);
  await p.locator('.tsa-annuler').click();assert.equal(await p.evaluate(()=>appels.length),0,'annuler ne contacte pas le service');
  await p.locator('[data-video-id="v1"] button').click();await p.locator('.tsa-confirmer').click();
  assert.deepEqual(await p.evaluate(()=>appels[0]),{videoId:'v1',confirmation:true,atAttendu:'v1-date'});
  assert.match(await p.locator('[data-video-id="v1"] .tsa-statut').innerText(),/1 sur 3/);
  assert.equal(await p.locator('[data-video-id="v1"] button').isDisabled(),true);
  await p.evaluate(()=>window.refus=true);await p.locator('[data-video-id="v2"] button').click();await p.locator('.tsa-confirmer').click();
  assert.match(await p.locator('[data-video-id="v2"] .tsa-erreur').innerText(),/Vérifie l’état/);
  assert.equal(await p.locator('[data-video-id="v2"] button').isDisabled(),true);
  assert.equal(await p.evaluate(()=>appels.length),2,'pas de répétition après résultat incertain');
  assert.match(await p.locator('[data-video-id="v2"] .tsa-statut').innerText(),/2 sur 3/);
  await p.evaluate(()=>{window.refus=false; StudyplanTutorielSuppressionAdmin.monter(document.querySelector('#app'),[echantillons[1]],async demande=>{appels.push(demande);return {statut:'supprimee',confirmations:3,aConfirme:true};});});await p.locator('[data-video-id="v2"] button').click();await p.locator('.tsa-confirmer').click();
  assert.match(await p.locator('[data-video-id="v2"] .tsa-statut').innerText(),/supprimée · 3 confirmations/);
  assert.equal(await p.locator('[data-video-id="v2"] button').isDisabled(),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.equal(demandes,0,'aucun appel réseau réel');await p.close();console.log(width+' px : confirmation, annulation, compteur et erreurs OK');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
