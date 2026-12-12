/* Les dix pages réconciliées gardent la structure publique et les saisies. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules','jsdom'));
const [original, merged] = process.argv.slice(2);
if (!original || !merged) throw Error('Usage : node tools/tester-dix-pages-i18n.cjs SITE RESULTAT');
const files=process.env.STUDY_QUATRE_VUES === '1' ? ['devoirs.html','exercices.html','planning.html','pomodoro.html'] : ['aide.html','annonce.html','boite.html','ee-ia.html','feedback.html','feries.html','legende.html','soutien.html','tutoriel.html','emploi-temps.html'];
const script=fs.readFileSync('js/pages/i18n.js','utf8');
const marker=/ data-i18n(?:-aria|-title|-placeholder|-first-text|-last-text)?="[^"]+"/g;
for (const file of files) {
 const orig=fs.readFileSync(path.join(original,'pages',file),'utf8').replace(/\r\n/g,'\n');
 const text=fs.readFileSync(path.join(merged,'pages',file),'utf8').replace(/\r\n/g,'\n');
 assert.equal(text.replace(marker,''),orig, file+' : seules des annotations doivent être ajoutées');
 const dom=new JSDOM('<!doctype html><html><body>'+text+'</body></html>',{url:'https://studyplan.test/',runScripts:'outside-only'});
 const w=dom.window,d=w.document; w.eval(script);
 const annotated=[...d.querySelectorAll('[data-i18n],[data-i18n-aria],[data-i18n-placeholder],[data-i18n-title],[data-i18n-first-text],[data-i18n-last-text]')];
 assert(annotated.length>0,file+' : aucune traduction');
 for(const el of annotated) for(const attr of ['data-i18n','data-i18n-aria','data-i18n-placeholder','data-i18n-title','data-i18n-first-text','data-i18n-last-text']) {
  const key=el.getAttribute(attr); if(!key) continue;
  assert.notEqual(w.StudyplanI18n.t(key),key,file+' : clé française manquante '+key);
  if(attr==='data-i18n') assert.equal(el.children.length,0,file+' : un contenu imbriqué ne doit pas être effacé');
 }
 const elements=d.querySelectorAll('*').length;
 const fields=[...d.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=radio]),textarea')];
 fields.forEach(el=>{ if(!['date','time','number','email','datetime-local'].includes(el.type)) el.value='Brouillon personnel'; });
 const values=fields.map(el=>el.value);
 const opts=[...d.querySelectorAll('select')].map(el=>Array.from(el.options,option=>option.value));
 w.StudyplanI18n.choisir('en');
 for(const el of annotated) for(const attr of ['data-i18n','data-i18n-aria','data-i18n-placeholder','data-i18n-title','data-i18n-first-text','data-i18n-last-text']) {
  const key=el.getAttribute(attr);if(key)assert.notEqual(w.StudyplanI18n.t(key),key,file+' : clé anglaise manquante '+key);
 }
 assert.equal(d.querySelectorAll('*').length,elements,file+' : structure modifiée');
 assert.deepEqual(fields.map(el=>el.value),values,file+' : saisies modifiées');
 assert.deepEqual([...d.querySelectorAll('select')].map(el=>Array.from(el.options,option=>option.value)),opts,file+' : valeurs modifiées');
 w.StudyplanI18n.choisir('fr');
 assert.deepEqual(fields.map(el=>el.value),values,file+' : saisies modifiées au retour');
 dom.window.close();
 console.log(file+' : structure, textes et brouillons OK');
}
