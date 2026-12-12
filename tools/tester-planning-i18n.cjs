/* Tests du planning interne ; la préférence de langue n'est pas activée publiquement. */
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-test/node_modules', 'playwright'));
const base = process.env.STUDY_SITE || 'http://127.0.0.1:8508/';
(async () => {
 const browser = await chromium.launch({headless:true});
 try {
  for (const width of [320,1280]) {
   const context = await browser.newContext({viewport:{width,height:850}, serviceWorkers:'block'});
   const page = await context.newPage(); const errors = [];
   page.on('pageerror', e => errors.push(e.message));
   await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
   await page.addInitScript(() => { window.__STUDYPLAN_E2E = true; });
   await page.goto(base, {waitUntil:'domcontentloaded'});
   await page.waitForFunction(() => window.__STUDYPLAN_READY && !document.body.classList.contains('booting'));
   const res = await page.evaluate(() => {
    userName='Awa'; ibYear='DP2'; targetScore=36; subjects=[{name:'Biologie', icon:'🧬', level:'HL', grade:5}]; optionalSubjects=[]; selectedActivities=[]; customEvents=[];
    selectedDay=(new Date().getDay()+6)%7; planningDecalageSemaine=0;
    const actualFr=JSON.stringify(generateDayEvents(selectedDay));
    StudyplanI18n.choisir('en'); const actualEn=JSON.stringify(generateDayEvents(selectedDay));
    StudyplanI18n.choisir('fr');
    const events=[{id:'study1',title:'Révisions Biologie',subtitle:'Cours et exercices',type:'study',icon:'📚',startTime:'08:00',endTime:'09:00',editable:true,kind:'flex'},
      {id:'custom-personal',title:'Ma recherche personnelle',subtitle:'',type:'activity',source:'custom',icon:'⭐',startTime:'10:00',endTime:'11:00',editable:true,kind:'pinned'}];
    generateDayEvents=()=>events.map(e=>({...e}));
    document.getElementById('planningModal').classList.add('active');
    renderPlanning(); const before=JSON.stringify({events,customEvents,subjects});
    StudyplanI18n.choisir('en');
    const cards=[...document.querySelectorAll('#eventsContainer h3')].map(x=>x.textContent);
    const subtitle=document.querySelector('#eventsContainer [data-v3-idx="0"] p').textContent;
    v3OpenEditByIndex(0);
    const editTitle=document.getElementById('editEventTitle').value;
    document.getElementById('editEventTitle').value='Brouillon personnel';
    StudyplanI18n.choisir('fr');
    const draft=document.getElementById('editEventTitle').value;
    closeEditModal(); renderPlanning();
    const french=document.querySelector('#eventsContainer h3').textContent;
    const after=JSON.stringify({events,customEvents,subjects});
    StudyplanI18n.choisir('en'); v3OpenEditByIndex(0);
    window.__ignorerChevauchementActivite = true; saveEditedEventCascade(); window.__ignorerChevauchementActivite = false;
    const savedTitle = customEvents.find(e=>e.replacesId === 'study1')?.title;
    v3OuvrirChoixChevauchement({mode:'ajout',day:selectedDay,title:'Mon projet',icon:'⭐',type:'activity',start:'08:00',end:'09:00',excludeIds:[],conflits:[events[0]]});
    const popup=document.getElementById('chevauchementPopup');
    const conflictInitial=popup.textContent; const conflictOption=popup.querySelector('#chevSource').textContent; popup.querySelector('[data-autre-creneau]').click();
    const conflictSuggestions=popup.querySelector('[data-propositions]').textContent;
    v3FermerChoixChevauchement();
    const generated = [planningTitreAffiche({id:'revgap-600',title:'Révisions · Biologie'}), planningTitreAffiche({id:'libre-autre-1',title:'Temps libre'}), planningTitreAffiche({id:'activity-user', title:'Natation', source:'custom'}), planningTitreAffiche({id:'study-custom',title:'Révision Biologie',source:'custom',studySubject:'Biologie',studyKind:'revision'}), planningTitreAffiche({id:'study-custom',title:'Projet personnel',source:'custom',studySubject:'Biologie',studyKind:'revision'})];
    const store={jours:[[{id:'a',nom:'Biologie personnelle',matiere:'',debut:'08:00',fin:'09:00',src:'manuel'}],[],[],[],[],[],[]]};
    emploiScolaireEcrire(store);
    document.getElementById('planningModal').classList.remove('active');
    document.getElementById('emploiModal').classList.add('active');
    emploiEditer('a'); document.getElementById('emploiManuelNom').value='Brouillon cours';
    const original=localStorage.getItem(EMPLOI_CLE);
    StudyplanI18n.choisir('en');
    const school={html:document.getElementById('emploiListe').textContent, draft:document.getElementById('emploiManuelNom').value,
      button:document.getElementById('emploiAjouterBouton').textContent, label:document.querySelector('#emploiListe button[aria-label^="Edit"]').getAttribute('aria-label'),
      same:localStorage.getItem(EMPLOI_CLE)===original, diagnostic:emploiDiagnosticLecture('')};
    emploiImportBrut = localStorage.getItem(EMPLOI_CLE);
    emploiMontrerPropositions({exportSite:false, jours:[[{nom:'Biologie',plage:{debut:'11:00',fin:'12:00'}}],[],[],[],[],[],[]]});
    document.querySelector('.ep-nom').value='Texte corrigé';
    StudyplanI18n.choisir('fr');
    const proposalDraft=document.querySelector('.ep-nom').value;
    return {cards,subtitle,editTitle,draft,french,before,after,school,savedTitle,generated,proposalDraft,conflictInitial,conflictOption,conflictSuggestions,actualFr,actualEn};
   });
   assert.equal(res.actualFr,res.actualEn); assert.ok(JSON.parse(res.actualFr).length > 0);
   assert.deepEqual(res.cards,['Study Biology','Ma recherche personnelle']);
   assert.equal(res.subtitle,'Classes and exercises'); assert.equal(res.editTitle,'Study Biology');
   assert.match(res.conflictInitial,/Two time slots are scheduled at the same time/); assert.match(res.conflictInitial,/Study Biology/); assert.match(res.conflictOption,/Study Biology/); assert.match(res.conflictSuggestions,/Available|activities affected|activity affected/);
   assert.equal(res.savedTitle,'Révisions Biologie'); assert.deepEqual(res.generated,['Study · Biology','Free time','Natation','Study Biology','Projet personnel']); assert.equal(res.proposalDraft,'Texte corrigé');
   assert.equal(res.draft,'Brouillon personnel'); assert.equal(res.french,'Révisions Biologie'); assert.equal(res.before,res.after);
   assert.match(res.school.html,/Monday/); assert.match(res.school.html,/Biologie personnelle/);
   assert.equal(res.school.draft,'Brouillon cours'); assert.equal(res.school.button,'Save class');
   assert.equal(res.school.label,'Edit Biologie personnelle'); assert.equal(res.school.same,true);
   assert.match(res.school.diagnostic,/No classes were added/); assert.deepEqual(errors,[]);
   const pdf = await page.evaluate(async () => {
     const original = CanvasRenderingContext2D.prototype.fillText; let text=[];
     CanvasRenderingContext2D.prototype.fillText=function(str, ...args) { text.push(String(str)); return original.call(this,str,...args); };
     try {
       StudyplanI18n.choisir('en'); let en=await exportPreparerPdf(); const enText=text.slice(); text=[];
       StudyplanI18n.choisir('fr'); let fr=await exportPreparerPdf();
       return {enText,frText:text,enHeader:Array.from(en.slice(0,5)),frHeader:Array.from(fr.slice(0,5)),enSize:en.length,frSize:fr.length};
     } finally { CanvasRenderingContext2D.prototype.fillText=original; }
   });
   assert.equal(Buffer.from(pdf.enHeader).toString(),'%PDF-'); assert.equal(Buffer.from(pdf.frHeader).toString(),'%PDF-');
   assert.ok(pdf.enSize > 1000 && pdf.frSize > 1000);
   assert.ok(pdf.enText.includes('Mon') && pdf.enText.includes('Study Biology'));
   assert.ok(pdf.frText.includes('Lun') && pdf.frText.some(x=>x.startsWith('Révisions')), JSON.stringify(pdf.frText));
   assert.ok(pdf.enText.some(x=>x.startsWith('Ma recherche')) && pdf.frText.some(x=>x.startsWith('Ma recherche')));
   console.log('Planning FR/EN : cartes, édition, emploi scolaire et brouillons — '+width+' px');
   await context.close();
  }
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
