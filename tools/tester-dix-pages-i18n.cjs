/* Les dix pages réconciliées gardent la structure publique et les saisies. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require(path.join(process.env.STUDY_TEST_MODULES || '/tmp/study-parametres-test/node_modules','jsdom'));
const [original, merged] = process.argv.slice(2);
if (!original || !merged) throw Error('Usage : node tools/tester-dix-pages-i18n.cjs SITE RESULTAT');
const files=process.env.STUDY_QUATRE_VUES === '1' ? ['devoirs.html','exercices.html','planning.html','pomodoro.html'] : ['aide.html','annonce.html','boite.html','ee-ia.html','feedback.html','feries.html','legende.html','soutien.html','tutoriel.html','emploi-temps.html'];
const script=fs.readFileSync('js/pages/i18n.js','utf8');
const marker=/ data-i18n(?:-aria|-title|-placeholder|-first-text|-last-text|-fragments)?="[^"]+"/g;
for (const file of files) {
 const orig=fs.readFileSync(path.join(original,'pages',file),'utf8').replace(/\r\n/g,'\n');
 const text=fs.readFileSync(path.join(merged,'pages',file),'utf8').replace(/\r\n/g,'\n');
 let structure=text.replace(marker,'');
 if (file==='exercices.html') {
  // Quatre libellés accessibles sont ajoutés à des boutons qui n'en avaient pas.
  for (const [minutes,libelle] of [[30,'30 min'],[45,'45 min'],[60,'1h'],[90,'1h30']]) {
   const suffix=' aria-label="Durée de l’exercice : '+libelle+'"';
   const regex=new RegExp('(<button[^>]*onclick="setExoDuration\\('+minutes+'\\)"[^>]*?)'+suffix+'(>)');
   assert(regex.test(structure),file+' : libellé accessible attendu pour '+minutes+' min');
   structure=structure.replace(regex,'$1$2');
  }
 }
 if (file==='planning.html') {
  const regex=/(<input id="menuNom"[^>]*?) aria-label="Ton nom complet"(>)/;
  assert(regex.test(structure),file+' : libellé accessible du nom attendu');
  structure=structure.replace(regex,'$1$2');
 }
 assert.equal(structure,orig, file+' : seules les annotations et les libellés accessibles autorisés doivent être ajoutés');
 const dom=new JSDOM('<!doctype html><html><body>'+text+'</body></html>',{url:'https://studyplan.test/',runScripts:'outside-only'});
 const w=dom.window,d=w.document; w.eval(script);
 const annotated=[...d.querySelectorAll('[data-i18n],[data-i18n-aria],[data-i18n-placeholder],[data-i18n-title],[data-i18n-first-text],[data-i18n-last-text]')];
 assert(annotated.length>0,file+' : aucune traduction');
 for(const el of annotated) for(const attr of ['data-i18n','data-i18n-aria','data-i18n-placeholder','data-i18n-title','data-i18n-first-text','data-i18n-last-text']) {
  const key=el.getAttribute(attr); if(!key) continue;
  assert.notEqual(w.StudyplanI18n.t(key),key,file+' : clé française manquante '+key);
  if(attr==='data-i18n') assert.equal(el.children.length,0,file+' : un contenu imbriqué ne doit pas être effacé');
 }
 const fragments=[...d.querySelectorAll('[data-i18n-fragments]')];
 for(const el of fragments) {
  const nodes=[...el.childNodes].filter(node=>node.nodeType===3 && node.nodeValue.trim());
  for(const entry of el.getAttribute('data-i18n-fragments').split(';')) {
   const match=/^(\d+):([\w.-]+)$/.exec(entry); assert(match,file+' : marqueur fragment invalide');
   assert(nodes[Number(match[1])],file+' : fragment de texte introuvable');
   assert.equal(nodes[Number(match[1])].nodeValue.trim(),w.StudyplanI18n.t(match[2]),file+' : texte français du fragment incorrect');
  }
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
 for(const el of fragments) for(const entry of el.getAttribute('data-i18n-fragments').split(';')) {
  const [index,key]=entry.split(':'), nodes=[...el.childNodes].filter(node=>node.nodeType===3 && node.nodeValue.trim());
  assert.notEqual(w.StudyplanI18n.t(key),key,file+' : clé anglaise du fragment manquante');
  assert.equal(nodes[Number(index)].nodeValue.trim(),w.StudyplanI18n.t(key),file+' : fragment non traduit');
 }
 assert.equal(d.querySelectorAll('*').length,elements,file+' : structure modifiée');
 assert.deepEqual(fields.map(el=>el.value),values,file+' : saisies modifiées');
 assert.deepEqual([...d.querySelectorAll('select')].map(el=>Array.from(el.options,option=>option.value)),opts,file+' : valeurs modifiées');
 w.StudyplanI18n.choisir('fr');
 assert.deepEqual(fields.map(el=>el.value),values,file+' : saisies modifiées au retour');
 dom.window.close();
 console.log(file+' : structure, textes et brouillons OK');
}
