'use strict';
// Simulation locale du catalogue complet et de la source canonique ; aucun réseau.
// Les fichiers de l'application sont extraits de la révision de référence et
// le patch proposé y est appliqué avant de lancer ce test.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const decors = require('../js/services/tutoriel-decors.js');
const mail = require('../js/services/tutoriel-mail-preparation.js');
const base = process.env.TUTORIEL_ESSAI_DIR;
if (!base) throw new Error('TUTORIEL_ESSAI_DIR doit désigner la copie corrigée du site');
const root = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox']});
  try {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({viewport:{width,height:900}});
      await page.goto('file://' + path.join(base, 'pages/tutoriel.html'));
      await page.setContent(fs.readFileSync(path.join(base, 'pages/tutoriel.html'),'utf8'));
      await page.addStyleTag({content:'#panelTutoriel{display:block!important;position:relative!important}'});
      await page.evaluate(() => { window.boiteEstAdmin=()=>false; window.boiteListesCache=null; window.StudyplanI18n={langue:()=> 'fr'}; });
      for (const f of ['js/services/tutoriel-decors.js','js/services/tutoriel-decors-interface.js']) await page.addScriptTag({content:fs.readFileSync(path.join(root,f),'utf8')});
      await page.addScriptTag({content:fs.readFileSync(path.join(base,'js/pages/tutoriel.js'),'utf8')});
      const videos = Array.from({length:12},(_,i)=>({type:'tutoriel',id:'v'+String(i).padStart(2,'0'),titre:'Tutoriel '+i,section:i<6?'Planning':'Révisions',url:'https://example.com/video.mp4',at:'2025-01-01T00:00:00Z',publie:1}));
      const affectations=decors.attribuer(videos.map(v=>v.id),[]);
      await page.evaluate(v => tutorielMemoriser(v), videos);
      // Avant raccordement, pas de faux décor canonique, lecteur inchangé.
      assert.equal(await page.locator('[data-tuto-decor-partage]').count(),0);
      await page.evaluate(a => StudyplanTutorielDecorsInterface.installer(a), affectations);
      assert.equal(await page.locator('[data-tuto-decor-partage]').count(),12);
      const image = async id => page.locator(`[data-tuto-ouvrir="${id}"]`).evaluate(el=>el.style.backgroundImage);
      const original = await image('v04');
      assert.match(await image('v00'), /9, 108, 83|#096c53/i, 'premier vert de la capture');
      assert.match(await image('v01'), /26, 120, 97|#1a7861/i, 'deuxième vert de la capture');
      assert.match(await image('v02'), /52, 123, 96|#347b60/i, 'troisième vert de la capture');
      assert.match(await image('v03'), /9, 110, 88|#096e58/i, 'quatrième vert de la capture');
      assert.equal(new Set(await page.locator('[data-tuto-ouvrir]').evaluateAll(xs=>xs.map(x=>x.style.backgroundImage))).size,12);
      const videosMail=videos.map(v=>({id:v.id,titre:v.titre,description:'Description fictive.',descriptionValidee:true,publie:true,retire:false}));
      const etats=Object.fromEntries(videos.map(v=>[v.id, v.id==='v04'?'non_vu':'vu']));
      const message=mail.composer(videosMail,etats,'Camille',affectations);
      const mp=await browser.newPage();await mp.setContent(message.html);
      const mailImage=await mp.locator('table[style*="background-image"]').evaluate(el=>el.style.backgroundImage);
      assert.equal(mailImage,original,'même mélange dans la carte et le mail');
      const etatsAutre=Object.fromEntries(videos.map(v=>[v.id, ['v00','v04','v10'].includes(v.id)?'non_vu':'vu']));
      const autre=mail.composer(videosMail,etatsAutre,'Alex',affectations);
      await mp.setContent(autre.html);
      const imagesAutre=await mp.locator('table[style*="background-image"]').evaluateAll(els=>els.map(el=>el.style.backgroundImage));
      assert.equal(imagesAutre[1],original,'même décor pour une autre sélection de vidéos');
      await mp.close();
      // Réordonner par événement et filtrer ne change ni l'identité ni le décor.
      await page.evaluate(() => tutorielMemoriser([{type:'tutoriel',id:tutorielIdOrdre(tutorielCleSection('Planning')),section:'Planning',ordreVideos:['v04','v03','v02','v01','v00','v05'],publie:0,at:'2026-01-01'}]));
      assert.equal(await image('v04'),original);
      await page.locator('[data-tuto-filtre="planning"]').click();
      assert.equal(await image('v04'),original);
      await page.locator('[data-tuto-ouvrir="v04"]').click();
      assert.equal(await page.locator('.tuto-video video').count(),1,'lecteur préservé');
      // Une mise à jour du registre ne remplace pas le lecteur déjà ouvert.
      await page.evaluate(a => StudyplanTutorielDecorsInterface.installer(a), affectations);
      assert.equal(await page.locator('.tuto-video video').count(),1);
      await page.evaluate(() => { try {StudyplanTutorielDecorsInterface.installer([{id:'x',numero:0},{id:'y',numero:0}]);} catch(e) {window.erreurDecor=e.message;} });
      assert.equal(await page.evaluate(()=>window.erreurDecor),'affectations-dupliquees');
      assert.equal(await page.locator('.tuto-video video').count(),1);
      // Les administrateurs gardent les couleurs de leur interface d'origine.
      await page.evaluate(()=>{window.boiteEstAdmin=()=>true;tutorielRendre();});
      assert.equal(await page.locator('[data-tuto-decor-partage]').count(),0);
      const adminAvant=await page.locator('[data-tuto-ouvrir="v00"]').evaluate(el=>getComputedStyle(el).backgroundImage);
      await page.evaluate(()=>StudyplanTutorielDecorsInterface.reinitialiser());
      assert.equal(await page.locator('[data-tuto-ouvrir="v00"]').evaluate(el=>getComputedStyle(el).backgroundImage),adminAvant);
      await page.evaluate(a=>{window.boiteEstAdmin=()=>false;tutorielRendre();StudyplanTutorielDecorsInterface.installer(a);},affectations);
      assert.equal(await image('v04'),original,'retour utilisateur : couleur conservée');
      await page.close();
      console.log(width + ' px : verts site/mail, couleurs admin, filtres, ordre et lecteur OK');
    }
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
