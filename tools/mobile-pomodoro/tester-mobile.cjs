/* Parcours tactiles sur plusieurs téléphones et contrôle de non-régression. */
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require(path.join(process.env.STUDY_TEST_MODULES||'/tmp/study-test/node_modules','playwright'));
const base=process.env.STUDY_SITE||'http://127.0.0.1:8508/';
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {for(const [width,height] of [[320,568],[375,667],[390,844],[412,915]]) for(const langue of ['fr','en']){
  const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e)));await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await context.addInitScript(langue=>{window.__STUDYPLAN_E2E=true;localStorage.setItem('studyPlanIB_langueActive',langue)},langue);
  await page.goto(base);await page.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),null,{timeout:60000});
  await page.evaluate(()=>navigateTo('pomodoro'));
  await page.waitForFunction(()=>Math.abs(document.querySelector('#panelPomodoro').getBoundingClientRect().left)<1);
  await page.waitForTimeout(350);
  const boutons=page.locator('#focusPage > .focus-bottom button, #focusPage > .focus-center .focus-controls button, #focusPage > .focus-center .focus-modes button');
  for(const btn of await boutons.all()){
   const rect=await btn.boundingBox();assert.ok(rect&&rect.width>=43&&rect.height>=43,`${width}: cible trop petite ${JSON.stringify(rect)}`);
   assert.ok(rect.x>=-1 && rect.x+rect.width<=width+1 && rect.y>=-1 && rect.y+rect.height<=height+1,`${width}: commande hors écran`);
   await btn.evaluate(e=>{const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(!e.contains(hit))throw Error('Commande recouverte '+(e.id||e.textContent)+' par '+(hit ? hit.outerHTML.slice(0,220) : 'hors écran')+' '+JSON.stringify(r.toJSON()));});
  }
  assert.equal(await page.locator('#focusTache').evaluate(e=>getComputedStyle(e).fontSize),'16px');
  await page.locator('#focusTache').fill('Objectif fictif');assert.equal(await page.locator('#focusTache').inputValue(),'Objectif fictif');
  await page.locator('#focusModeShort').click();assert.equal(await page.locator('#focusModeShort').getAttribute('aria-pressed'),'true');
  await page.locator('#focusModeFocus').click();await page.locator('#focusPlay').click();assert.equal(await page.evaluate(()=>focusEtat.running),true);
  await page.locator('#focusPlay').click();assert.equal(await page.evaluate(()=>focusEtat.running),false);
  await page.locator('#focusBtnReglages').click();assert.equal(await page.locator('#focusReglages').isVisible(),true);
  await page.locator('.focus-tiroir-fermer').click();assert.equal(await page.locator('#focusReglages').isVisible(),false);
  for(const style of ['jauge','matrice','camembert']){
   await page.evaluate(style=>{focusMajReglage('style',style);focusPeindre()},style);
   assert.equal(await page.locator('#focusVisuel').isVisible(),true);
   const visuel=page.locator('#focusVisuel'),temps=page.locator('#focusTime');
   await temps.scrollIntoViewIfNeeded();const v=await visuel.boundingBox(),t=await temps.boundingBox();
   assert.ok(v.y+v.height<=t.y+2,`${width} ${style}: le temps doit suivre le visuel`);
   await page.locator('#focusPlay').scrollIntoViewIfNeeded();assert.equal(await page.locator('#focusPlay').isVisible(),true);
  }
  if(width===320){
   await page.evaluate(()=>{document.querySelector('#focusPage > .focus-center').scrollTop=0;focusBasculerAstuce();});
   for(const style of ['jauge','matrice','camembert']){
    await page.evaluate(style=>{focusMajReglage('style',style);focusPeindre();document.querySelector('#focusPage > .focus-center').scrollTop=0;focusEtat.run=true;focusEtat.objectif=4;focusEtat.serie=1;focusEtat.transition='attente-reprise';focusEtat.repriseMasquee=false;focusPeindre();},style);
    const chrono=await page.locator('#focusTime').boundingBox(), popup=await page.locator('#focusReprise').boundingBox();
    assert.ok(chrono.y+chrono.height<=popup.y+1,`${style} : la reprise recouvre le temps`);
    await page.evaluate(()=>{focusEtat.transition='';focusPeindre();});
   }
  }
  assert.deepEqual(errors,[]);await context.close();console.log(`Pomodoro tactile ${width}×${height} ${langue} : OK`);
 }} finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
