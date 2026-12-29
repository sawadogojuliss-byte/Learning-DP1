'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const decors=require('../js/services/tutoriel-decors.js');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
 try{for(const width of [390,1440]){
  const p=await b.newPage({viewport:{width,height:900}});
  await p.goto('file://'+path.resolve(__dirname,'../livrables/galerie-maquettes-mails.html'));
  const iframe=p.locator('#maquette-03 iframe');const frame=p.frames()[3];
  assert.equal(await frame.getByText('OUVRIR LA VIDÉO').count(),4);
  assert.equal(await frame.getByText('GUIDE VIDÉO').count(),4);
  assert.equal(await frame.getByText('Voir les nouvelles vidéos →').count(),1);
  const images=await frame.locator('table[style*="background-image"]').evaluateAll(els=>els.map(el=>el.style.backgroundImage));
  const attendus=await frame.evaluate(styles=>styles.map(s=>{const t=document.createElement('div');t.style.backgroundImage=s;return t.style.backgroundImage;}),Array.from({length:4},(_,i)=>decors.style(i).image));
  assert.deepEqual(images,attendus);
  const h=await iframe.evaluate(el=>el.clientHeight);
  const taille=await frame.evaluate(()=>({hauteur:document.documentElement.scrollHeight,largeur:document.documentElement.scrollWidth,client:document.documentElement.clientWidth}));
  assert.ok(taille.hauteur<=h,'contenu non tronqué');assert.ok(taille.largeur<=taille.client,'sans débordement');
  await p.close();console.log(width+' px : quatre aperçus verts partagés, marque et bouton OK');
 }}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
