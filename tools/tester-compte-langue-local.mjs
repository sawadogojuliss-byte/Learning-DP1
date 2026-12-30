// Simulation locale : aucune authentification ni lecture de données réelles.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire((process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules') + '/package.json');
const {chromium} = require('playwright');
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8557/';
const browser=await chromium.launch({headless:true});
try {
  for(const width of [320,1280]) {
    const page=await browser.newPage({viewport:{width,height:850}, serviceWorkers:'block'}), errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', r => r.request().url().startsWith(site) ? r.continue() : r.abort());
    await page.addInitScript(() => {window.__STUDYPLAN_E2E=true;});
    await page.goto(site,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
    const result=await page.evaluate(()=>{
      window.compteSession=null; StudyplanI18n.choisir('fr'); compteRafraichir();
      compteMessage('Réponse Google illisible.');
      const input=document.getElementById('nameInput'); input.value='un brouillon privé';
      StudyplanI18n.choisir('en');
      const guest={name:document.getElementById('menuCompteNom').textContent,detail:document.getElementById('menuCompteDetail').textContent,
        invite:document.getElementById('compteInviteTexte').textContent,message:document.getElementById('compteMessage').textContent,input:input.value};
      // Un nom ressemblant à un libellé ne doit jamais être traduit comme tel.
      userName='Se connecter'; window.compteSession={sub:'compte-fictif-123',given_name:'Se connecter',email:'fixture@example.invalid'};
      compteRafraichir();
      const dataBefore=JSON.stringify({userName,session:window.compteSession});
      StudyplanI18n.choisir('fr'); StudyplanI18n.choisir('en');
      return {guest,name:document.getElementById('menuCompteNom').textContent,after:JSON.stringify({userName,session:window.compteSession}),dataBefore,input:input.value};
    });
    assert.deepEqual(result.guest,{name:'My account',detail:'Google sign-in',invite:'Sign in with Google again to restore your timetable and information.',message:'The response from Google could not be read.',input:'un brouillon privé'});
    assert.equal(result.name,'Se connecter'); assert.equal(result.after,result.dataBefore); assert.equal(result.input,'un brouillon privé');
    const confirmation=await page.evaluate(()=>{
      localStorage.setItem('studyPlanIB_exercices','donnees fictives à préserver');
      StudyplanI18n.choisir('fr'); memoireEffacer();
      const dlg=document.getElementById('confirmationAction');
      const premier=dlg.querySelector('button'); premier.focus();
      StudyplanI18n.choisir('en');
      const en={titre:dlg.querySelector('h3').textContent, detail:dlg.querySelector('p').textContent, buttons:Array.from(dlg.querySelectorAll('button')).map(b=>b.textContent), focus:document.activeElement===premier};
      StudyplanI18n.choisir('fr');
      const fr=dlg.querySelector('h3').textContent;
      premier.click();
      return {en,fr,donnees:localStorage.getItem('studyPlanIB_exercices'),ferme:!document.getElementById('confirmationAction')};
    });
    assert.equal(confirmation.en.titre,'Delete progress from this device?');
    assert.match(confirmation.en.detail,/cannot be undone/);
    assert.deepEqual(confirmation.en.buttons,['Cancel','Delete my progress']);
    assert.equal(confirmation.en.focus,true);
    assert.equal(confirmation.fr,'Effacer la progression de cet appareil ?');
    assert.equal(confirmation.donnees,'donnees fictives à préserver'); assert.equal(confirmation.ferme,true);
    assert.deepEqual(errors,[]); await page.close(); console.log('Compte fictif FR/EN, identité et brouillon préservés : '+width+' px');
  }
} finally {await browser.close();}
