/* Réconciliation des cinq fichiers : comparer avec le site public assemblé.
   Usage : node tools/tester-cinq-integrations.cjs PUBLIC RESULTAT */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');
const [publicDir, resultDir] = process.argv.slice(2);
if (!publicDir || !resultDir) throw new Error('Deux dossiers sont nécessaires : public puis résultat');
const read = (dir, rel) => fs.readFileSync(path.join(dir, rel), 'utf8');
function registry(dir) {
 const c = {window:{}}; vm.runInNewContext(read(dir,'js/registre.js'),c); return c.window.STUDYPLAN_SCRIPTS;
}
const original = registry(publicDir), merged = registry(resultDir);
assert.deepEqual(Array.from(merged).filter(x => x !== 'js/pages/i18n.js' && x !== 'js/pages/soutien-en.js'), Array.from(original), 'ordre et scripts publics conservés');
assert(merged.indexOf('js/pages/i18n.js') < merged.indexOf('js/pages/planning-base.js'));
assert(merged.indexOf('js/pages/soutien-en.js') < merged.indexOf('js/pages/soutien.js'));
const boot = read(resultDir,'js/boot.js');
assert.equal(boot, read(publicDir,'js/boot.js'), 'version de publication et bootstrap public inchangés');
const publicPlanning = read(publicDir,'js/pages/planning-base.js');
const planning = read(resultDir,'js/pages/planning-base.js');
assert(publicPlanning.includes("(s.level || '')") && planning.includes("(s.level || '')"), 'matière sans niveau protégée');
assert(planning.includes('subjectDisplayName(s.name)') && planning.includes('planningTitreAffiche'));
const music = read(resultDir,'js/pages/musique.js');
assert(music.includes('btn.hidden = !!fond.masque'), 'thèmes masqués restent masqués');
for (const event of ['pointerenter','pointerdown','focus']) assert(music.includes("addEventListener('"+event+"', anticiper)"), 'préchargement préservé : '+event);
assert(music.includes("focusNomFond(fond)"));
const param = read(resultDir,'js/pages/pomodoro-parametres.js');
for (const event of ['pointerenter','pointerdown','focus']) assert(param.includes("addEventListener('"+event+"', anticiper)"));
function declaration(src, name) {
 const start=src.indexOf('var '+name+' = {'); assert(start>=0,name);
 const end=src.indexOf('\n};',start); assert(end>=0,name); return src.slice(start,end+3);
}
function func(src, name) {
 const start=src.indexOf('function '+name+'('); assert(start>=0,name);
 const end=src.indexOf('\n}',start); assert(end>=0,name); return src.slice(start,end+2);
}
const ctx={window:{StudyplanI18n:{langue:()=> 'en'}}}; vm.createContext(ctx);
vm.runInContext(declaration(param,'FOCUS_CITATIONS')+'\n'+declaration(param,'FOCUS_CITATIONS_EN_PAR_TEXTE')+'\n'+func(param,'focusParamEn')+'\n'+func(param,'focusCitationAffichee'),ctx);
const publicCtx={};vm.createContext(publicCtx);vm.runInContext(declaration(read(publicDir,'js/pages/pomodoro-parametres.js'),'FOCUS_CITATIONS'),publicCtx);
assert.equal(JSON.stringify(ctx.FOCUS_CITATIONS),JSON.stringify(publicCtx.FOCUS_CITATIONS),'les citations publiques et leur ordre sont inchangés');
for(const list of Object.values(ctx.FOCUS_CITATIONS)) for(const q of list) {
 const expected = Object.prototype.hasOwnProperty.call(ctx.FOCUS_CITATIONS_EN_PAR_TEXTE,q.t) ? ctx.FOCUS_CITATIONS_EN_PAR_TEXTE[q.t] : q.t;
 assert.equal(ctx.focusCitationAffichee(q),expected,'une citation ne doit jamais recevoir la traduction d’une autre');
}
assert.equal(ctx.focusCitationAffichee({t:'Le hasard ne favorise que les esprits préparés'}),'Chance favours the prepared mind');
assert.equal(ctx.focusCitationAffichee({t:'Citation personnelle'}),'Citation personnelle');
console.log('Cinq fichiers : ordre, cache, matières, thèmes et citations préservés.');
