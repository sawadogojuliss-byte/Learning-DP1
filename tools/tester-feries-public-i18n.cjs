/* Jours fériés sur l'assemblage public : langue et données fictives. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules','playwright'));
const site = process.env.STUDY_SITE || 'http://127.0.0.1:8510/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
  for(const width of [320,1280]) {
   const page=await browser.newPage({viewport:{width,height:800},serviceWorkers:'block'}), errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.route('**/*',r=>r.request().url().startsWith(site)?r.continue():r.abort());
   await page.addInitScript(()=>{window.__STUDYPLAN_E2E=true;});
   await page.goto(site,{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
   const result=await page.evaluate(()=>{
    document.getElementById('panelFeries').classList.add('active');
    holidayDates={}; holidayDroppedDates={}; holidayVersions={};
    let date=holidayDateDuJour((new Date().getDay()+6)%7,0), cle=holidayCleDate(date);
    holidayPoserDate(cle,'free'); renderHolidays();
    let before=JSON.stringify({holidayDates,holidayDroppedDates,holidayVersions});
    StudyplanI18n.choisir('en');
    let english=document.getElementById('holidayDaysGrid').textContent;
    let enCards=document.getElementById('holidayCartes').textContent;
    let after=JSON.stringify({holidayDates,holidayDroppedDates,holidayVersions});
    StudyplanI18n.choisir('fr');
    return {before,after,english,enCards,french:document.getElementById('holidayDaysGrid').textContent,frCards:document.getElementById('holidayCartes').textContent};
   });
   assert.equal(result.before,result.after,'la langue ne doit pas modifier les données');
   assert.match(result.english,/This week/);assert.match(result.enCards,/Free time all day/);
   assert.match(result.french,/Cette semaine/);assert.match(result.frCards,/Temps libre toute la journée/);
   assert.deepEqual(errors,[]);await page.close();
   console.log('Jours fériés FR/EN, données conservées : '+width+' px');
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
