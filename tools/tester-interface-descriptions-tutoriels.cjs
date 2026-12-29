'use strict';
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const root=path.resolve(__dirname,'..');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{for(const width of [320,390,1440]){
  const p=await b.newPage({viewport:{width,height:850}});let demandes=0;await p.route('**/*',route=>{demandes++;return route.abort();});
  await p.setContent('<!doctype html><html lang="fr"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main id="app"></main><div id="autre"></div></body></html>');
  await p.addStyleTag({content:fs.readFileSync(path.join(root,'css/pages/tutoriel-mail-admin.css'),'utf8')});
  for(const f of ['js/services/tutoriel-decors.js','js/services/tutoriel-mail-preparation.js','js/services/tutoriel-descriptions.js','js/pages/tutoriel-mail-admin.js'])await p.addScriptTag({content:fs.readFileSync(path.join(root,f),'utf8')});
  await p.evaluate(()=>{window.interfaceTest=StudyplanTutorielMailAdmin.monter(document.querySelector('#app'),[{id:'v1',titre:'<img src=x onerror=alert(1)>',publie:true,retire:false},{id:'v2',titre:'Mes exercices',publie:true,retire:false}]);StudyplanTutorielMailAdmin.monter(document.querySelector('#autre'),[{id:'x',titre:'Autre',publie:true,retire:false}]);});
  assert.equal(await p.locator('#app img').count(),0,'titre interprété comme texte');
  assert.equal(await p.locator('#app .tma-carte').count(),2);
  assert.equal(await p.locator('#app .tma-declencher').isDisabled(),true);
  assert.equal(await p.locator('textarea').evaluateAll(els=>new Set(els.map(e=>e.id)).size),3,'identifiants uniques');
  const carte=p.locator('#app .tma-carte').nth(0),zone=carte.locator('textarea');
  await zone.fill('Apprendre à modifier son planning.');await carte.locator('.tma-valider').click();
  assert.equal(await carte.getAttribute('data-validee'),'true');assert.match(await p.locator('#app .tma-statut').innerText(),/1 description validée sur 2/);
  await zone.fill('Autre présentation.');assert.equal(await carte.getAttribute('data-validee'),'false','une modification annule la validation');
  await zone.fill(' ');assert.equal(await carte.locator('.tma-valider').isDisabled(),true);
  assert.equal(await p.locator('#app .tma-declencher').isDisabled(),true);
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'aucun débordement horizontal');
  assert.equal(demandes,0,'aucune requête réseau');
  await p.close();console.log(width+' px : édition, validation, sécurité et bouton bloqué OK');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
