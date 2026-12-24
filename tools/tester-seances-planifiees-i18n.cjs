'use strict';
// Comptes et transport fictifs : aucune séance ni notification réelle.
const assert=require('node:assert/strict');
const {chromium}=require((process.env.STUDY_TEST_MODULES||'/home/user/studio-test/node_modules')+'/playwright');
const base=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
(async()=>{
 const browser=await chromium.launch(process.env.STUDY_PLAYWRIGHT_SYSTEM?{headless:true}:{executablePath:process.env.STUDY_CHROMIUM_PATH||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 try {for(const width of [320,1280]){
  const page=await browser.newPage({viewport:{width,height:850}});const erreurs=[];page.on('pageerror',e=>erreurs.push(String(e)));
  await page.setContent('<header><span id="joursFlamme"></span></header><div><button id="salonCreer">Créer</button></div>');
  for(const fichier of ['css/pages/salons-planifies.css','css/pages/parametres.css']){const css=await (await page.request.get(base+fichier)).text();await page.addStyleTag({content:css});}
  await page.evaluate(()=>{document.documentElement.dataset.apparence='sombre'});
  await page.evaluate(()=>{
   window.langue='fr';window.StudyplanI18n={langue:()=>window.langue};window.__calls=[];window.__reponse='attente';window.__erreur='';window.__confirmations=[];
   window.confirm=s=>{window.__confirmations.push(s);return false};
   const user={uid:'fictif',isAnonymous:false,providerData:[{providerId:'google.com'}],getIdToken:async()=> 'faux-jeton'};
   window.firebase={auth:()=>({currentUser:user,onAuthStateChanged:cb=>cb(user)})};
   const maintenant=Date.now();window.__donnees={salons:[
    {id:'i1',nom:'Nom personnel à conserver',organisateurNom:'Awa Personnelle',debut:maintenant+3600000,fin:maintenant+7200000,fuseau:'UTC',role:'invite',reponse:'attente'},
    {id:'i2',nom:'Déjà accepté',organisateurNom:'Léa',debut:maintenant+3600000,fin:maintenant+7200000,fuseau:'UTC',role:'invite',reponse:'accepte',lien:'https://example.org/room'},
    {id:'i3',nom:'Refusé',organisateurNom:'Sam',debut:maintenant+3600000,fin:maintenant+7200000,fuseau:'UTC',role:'invite',reponse:'refuse'},
    {id:'i4',nom:'Annulé',debut:maintenant+3600000,fuseau:'UTC',role:'organisateur',annule:true},
    {id:'i5',nom:'Mon salon',debut:maintenant+3600000,fuseau:'UTC',role:'organisateur'}],
    historique:[{id:'h1',nom:'Titre personnel ancien',organisateurNom:'Awa Personnelle',debut:maintenant-7200000,fin:maintenant-3600000,fuseau:'UTC',role:'invite'},{id:'h2',nom:'Autre séance',debut:maintenant-7200000,fin:maintenant-3600000,fuseau:'UTC',role:'organisateur'}]};
   window.fetch=async(url,opt)=>{
    if(url==='data/salons-planifies.json')return {ok:true,json:async()=>({url:'https://script.google.com/macros/s/AKfycbyj9XN-o0AJa34uk7e98ZTcVNGovwWVcZSeKIitj9iOGPQmjnCCd3_hwApgJXlYAmAqjA/exec'})};
    const d=JSON.parse(opt.body);window.__calls.push(d);if(window.__erreur)return {ok:true,json:async()=>({success:false,error:window.__erreur})};
    if(d.actionSalons==='repondre'){window.__donnees.salons[0].reponse=d.reponse;}
    return {ok:true,json:async()=>({success:true,resultat:d.actionSalons==='liste'?window.__donnees:{}})};
   };
  });
  const js=await (await page.request.get(base+'js/pages/salons-planifies.js')).text();await page.addScriptTag({content:js});
  await page.waitForSelector('#salonsPlanifiesBadge:not([hidden])');
  assert.match(await page.locator('#salonsPlanifiesAnnonce').getAttribute('aria-label'),/1 demande non lue/);
  const nombre=await page.evaluate(()=>__calls.length);
  await page.evaluate(()=>{langue='en';document.dispatchEvent(new Event('studyplan:langue'))});
  assert.equal(await page.evaluate(()=>__calls.length),nombre,'la bascule ne déclenche aucun accès réseau');
  assert.equal(await page.locator('#salonsPlanifiesBadge').innerText(),'1','la bascule ne marque pas la demande comme lue');
  assert.equal(await page.locator('#salonsPlanifiesAnnonce').getAttribute('aria-label'),'Sessions: 1 unread request');
  await page.click('#salonsPlanifiesAnnonce');await page.waitForSelector('#salonsPlanifiesBandeau.active');
  const c=page.locator('[data-salon-id="i1"]');assert.equal(await c.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(24, 48, 37)');await c.getByRole('button',{name:'Accept'}).focus();
  assert.match(await c.innerText(),/REQUEST/);assert.match(await c.innerText(),/Awa Personnelle wants to study with you/);assert.match(await c.innerText(),/Nom personnel à conserver/);
  assert.equal(await page.locator('#salonsOngletavenir').innerText(),'Pomodoro sessions · 5');
  assert.match(await page.locator('[data-salon-id="i2"]').innerText(),/REQUEST ACCEPTED/);assert.match(await page.locator('[data-salon-id="i3"]').innerText(),/REQUEST DECLINED/);
  assert.match(await page.locator('[data-salon-id="i4"]').innerText(),/SESSION CANCELLED/);assert.match(await page.locator('[data-salon-id="i5"]').innerText(),/YOUR ROOM/);
  assert.equal(await page.locator('[data-salon-id="i2"] a').getAttribute('href'),'https://example.org/room');
  await page.evaluate(()=>{langue='fr';document.dispatchEvent(new Event('studyplan:langue'))});
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),'Accepter','le focus et le bouton sont conservés');
  assert.match(await c.innerText(),/Awa Personnelle veut faire une séance/);
  await page.evaluate(()=>{langue='en';document.dispatchEvent(new Event('studyplan:langue'))});
  await c.getByRole('button',{name:'Accept'}).click();await page.waitForFunction(()=>__donnees.salons[0].reponse==='accepte');
  await page.waitForFunction(()=>document.querySelector('[data-salon-id="i1"]').textContent.includes('REQUEST ACCEPTED'));
  await page.locator('[data-salon-id="i5"]').getByRole('button',{name:'Cancel'}).click();
  assert.equal(await page.evaluate(()=>__confirmations.at(-1)),'Cancel this session and close the room?');
  await page.click('#salonsOnglethistoire');assert.equal(await page.locator('#salonsPlanifiesHistorique').isVisible(),true);
  assert.equal(await page.locator('[data-salon-id="h1"]').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(24, 48, 37)');
  assert.match(await page.locator('[data-salon-id="h1"]').innerText(),/ROOM JOINED/);assert.match(await page.locator('[data-salon-id="h1"]').innerText(),/With Awa Personnelle/);assert.match(await page.locator('[data-salon-id="h1"]').innerText(),/Titre personnel ancien/);
  assert.match(await page.locator('[data-salon-id="h2"]').innerText(),/ORGANISED BY YOU/);
  await page.click('#salonsEffacerHistoire');assert.equal(await page.evaluate(()=>__confirmations.at(-1)),'Clear your personal history of scheduled rooms?');
  await page.click('#salonsOngletavenir');await page.evaluate(()=>{__erreur='annuaire-indisponible'});
  await page.locator('[data-salon-id="i1"]').getByRole('button',{name:'Decline'}).click();
  await page.waitForFunction(()=>document.querySelector('#salonsPlanifiesErreur').textContent.includes('Unable to load'));
  assert.equal(await page.locator('#salonsPlanifiesErreur').evaluate(e=>getComputedStyle(e).color),'rgb(255, 191, 182)');
  await page.evaluate(()=>{langue='fr';document.dispatchEvent(new Event('studyplan:langue'))});
  assert.equal(await page.locator('#salonsPlanifiesErreur').innerText(),'Impossible de charger l’annuaire. Réessaie plus tard.');
  await page.evaluate(()=>{__erreur='';__donnees={salons:[],historique:[],limiteAtteinte:true};window.salonsOuvrirPage()});
  await page.waitForFunction(()=>document.querySelector('#salonsOngletavenir').textContent.endsWith('· 0'));
  await page.evaluate(()=>{langue='en';document.dispatchEvent(new Event('studyplan:langue'))});
  assert.match(await page.locator('#salonsPlanifiesListe').innerText(),/Nothing scheduled yet/);
  assert.match(await page.locator('#salonsPlanifiesListe').innerText(),/some sessions are not shown/);
  await page.click('#salonsOnglethistoire');assert.match(await page.locator('#salonsPlanifiesHistoriqueListe').innerText(),/will appear here after they end/);
  assert.deepEqual(erreurs,[]);await page.close();console.log(`Séances planifiées FR/EN, invitations et historique vérifiés à ${width} px`);
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
