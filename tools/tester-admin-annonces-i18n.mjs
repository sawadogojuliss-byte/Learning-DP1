/* Annonces avec identité et données fictives ; aucun envoi ni vote réel. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES?path.resolve(process.env.STUDY_TEST_MODULES,'../package.json'):import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM?null:require('@sparticuz/chromium').default;
const site=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
try {for(const width of [320,1280]){
 const context=await browser.newContext({viewport:{width,height:850}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
 await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
 await page.goto(site,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
 // Laisser finir les chargements initiaux avant d'injecter les données fictives.
 await page.waitForTimeout(600);
 await page.evaluate(()=>{
  window.boiteEstAdmin=()=>true;window.annonceEstAdmin=()=>true;window.annonceMoi=()=> 'farid';
  window.annonceCharger=()=>Promise.resolve([]);window.annonceLireBrouillons=()=>Promise.resolve([]);window.annonceEnvoyerDues=()=>{};window.boiteSignalerOuverture=()=>{};window.__votes=0;
  window.annonceAccepter=()=>{window.__votes++;return Promise.resolve(true)};
  document.querySelectorAll('.app-panel.active,.context-modal.active').forEach(e=>e.classList.remove('active'));
  document.getElementById('panelAnnonce').classList.add('active');
  window.__annonce=annonceNormaliser({type:'annonce',id:'fictive',titre:'Titre personnel',texte:'Message personnel <script>non</script>',nom:'Awa personnelle',at:'2026-12-01T10:00:00Z',auteurCle:'juliss',acceptations:{},publie:0,envoyes:[]});
  annonceListe=[window.__annonce];annonceBrouillons=[{id:'draft',titre:'Brouillon confidentiel',texte:'Contenu personnel'}];initAnnonce();annonceRendre();
  document.getElementById('annonceTitre').value='Texte en cours';document.getElementById('annonceTexte').value='Mon texte en cours';
  window.__mailAvant=annonceTexteMail(window.__annonce);
 });
 await page.evaluate(()=>document.documentElement.dataset.apparence='sombre');
 assert.equal(await page.locator('.annonce-brouillon').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(32, 60, 45)');
 const button=page.locator('[data-annonce-voir="fictive"]');await button.focus();
 await page.evaluate(()=>StudyplanI18n.choisir('en'));
 assert.equal(await button.innerText(),'Read and approve the announcement');
 assert.equal(await button.evaluate(e=>document.activeElement===e),true,'le bouton reste concentré');
 assert.match(await page.locator('#annonceListe').innerText(),/PRIVATE DRAFT · NOT YET SUBMITTED/);
 assert.match(await page.locator('#annonceListe').innerText(),/Awaiting approval/);
 assert.match(await page.locator('#annonceListe').innerText(),/Titre personnel/);assert.match(await page.locator('#annonceListe').innerText(),/Message personnel <script>non<\/script>/);
 assert.equal(await page.locator('#annonceListe script').count(),0);
 assert.equal(await page.locator('#annonceTitre').inputValue(),'Texte en cours');assert.equal(await page.locator('#annonceTexte').inputValue(),'Mon texte en cours');
 assert.equal(await page.evaluate(()=>annonceTexteMail(__annonce)),await page.evaluate(()=>__mailAvant),'le contenu des emails reste inchangé');
 await button.click();assert.equal(await page.locator('#annonceValidationTitre').innerText(),'An announcement needs your approval');
 assert.equal(await page.locator('#annonceAlerte .annonce-validation').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(23, 49, 38)');
 assert.match(await page.locator('#annonceAlerte').innerText(),/Message personnel/);
 await page.locator('[data-annonce-plus-tard]').focus();await page.evaluate(()=>StudyplanI18n.choisir('fr'));
 assert.equal(await page.locator('#annonceValidationTitre').innerText(),'Une annonce attend ta validation');
 assert.equal(await page.locator('[data-annonce-plus-tard]').innerText(),'Plus tard');
 assert.equal(await page.locator('[data-annonce-plus-tard]').evaluate(e=>document.activeElement===e),true);
 assert.equal(await page.evaluate(()=>__votes),0);await page.keyboard.press('Enter');
 assert.equal(await page.evaluate(()=>__votes),0,'fermer ne valide ni ne publie');
 assert.deepEqual(errors,[]);await context.close();console.log(`Annonces FR/EN, brouillons et validation fictive à ${width} px`);
}}finally{await browser.close()}
