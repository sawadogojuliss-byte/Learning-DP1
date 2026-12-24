/* Test réel des modèles OCR locaux, sans document privé ni réseau externe. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
 const browser=await chromium.launch({headless:true});
 try {
  const page=await browser.newPage({serviceWorkers:'block'}), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*', route=>route.request().url().startsWith(base)?route.continue():route.abort());
  await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
  const result=await page.evaluate(async () => {
   async function image(lines) {
    const canvas=document.createElement('canvas'); canvas.width=1800; canvas.height=350;
    const ctx=canvas.getContext('2d'); ctx.fillStyle='white'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='black'; ctx.font='48px Arial'; lines.forEach((line,i)=>ctx.fillText(line,35,75+i*85));
    const blob=await new Promise(r=>canvas.toBlob(r,'image/png'));
    return new File([blob],'test.png',{type:'image/png'});
   }
   const en=await devoirsOcrImage(await image(['Physics 5 December 2028','09:00 - 10:00']),()=>{});
   const fr=await devoirsOcrImage(await image(['Physique 5 décembre 2028','09:00 - 10:00']),()=>{});
   return {en,fr,enParsed:devoirsParserTexte(en,['Physics']),frParsed:devoirsParserTexte(fr,['Physique']),lang:devoirsOcrLangues()};
  });
  assert.equal(result.lang,'fra+eng');
  assert.match(result.en,/Physics/i); assert.match(result.en,/December/i);
  assert.match(result.fr,/Physique/i); assert.match(result.fr,/décembre|decembre/i);
  assert.equal(result.enParsed[0]?.date,'2028-12-05'); assert.equal(result.frParsed[0]?.date,'2028-12-05');
  assert.deepEqual(errors,[]); console.log('OCR local réel : images synthétiques françaises et anglaises, dates et matières reconnues.');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
