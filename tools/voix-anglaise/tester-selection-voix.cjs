/* Tester le routage sans fichiers réels ni lecture audio. */
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
let langue = 'en', genre = 'masculine', appels = [], charges = [], lecteurs = [];
const storage = { getItem: k => k === 'studyPlanIB_voixType' ? genre : k === 'studyPlanIB_langueActive' ? langue : null };
const win = { StudyplanI18n: { langue: () => langue } };
const c = vm.createContext({window:win, localStorage:storage, console, setTimeout, clearTimeout, Number, Promise});
vm.runInContext(fs.readFileSync(process.argv[2] || '/tmp/essai-voix-anglais/js/pages/chrono-voix.js', 'utf8'), c);
c.chronoLancerAnnonce = (n, t, p, s, o) => appels.push({n:Array.from(n), t, o});
c.chronoVoixCharger = nom => { charges.push(nom); return Promise.resolve(); };
c.chronoVoixLecteur = nom => { lecteurs.push(nom); };
c.focusDurees = () => ({short:5,long:15});
for (let i=1; i<=60; i++) {
  c.chronoAnnoncerPause(i, ()=>{}, false);
  const nom = 'anglais-pause-' + String(i).padStart(2, '0');
  assert.equal(appels.pop().n[0], nom);
  assert.equal(c.chronoVoixUrl(nom), 'audio/voix-anglais-masculine/pause-' + String(i).padStart(2,'0') + '.mp3?v=anglais-1');
}
c.chronoAnnoncerPause(0,()=>{},false);assert.equal(appels.pop().n[0],'anglais-pause-05');
c.chronoAnnoncerFinSerie(()=>{},true); assert.equal(appels.pop().n[0], 'anglais-fin-une');
c.chronoAnnoncerFinSerie(()=>{},false); assert.equal(appels.pop().n[0], 'anglais-fin-serie');
c.chronoAnnoncerPause(5,()=>{},true); assert.equal(appels.pop().n[0], 'anglais-fin-serie');
c.chronoAnnoncerReprise(()=>{}); assert.equal(appels.pop().n[0], 'anglais-reprise');
c.chronoVoixPreparer([1,60]);
for (const nom of ['anglais-pause-01','anglais-pause-05','anglais-pause-15','anglais-pause-60','anglais-reprise','anglais-fin-une','anglais-fin-serie']) {
  assert.ok(charges.includes(nom), nom); assert.ok(lecteurs.includes(nom), nom);
}
assert.ok(charges.every(n=>n.startsWith('anglais-')));
langue='fr'; genre='masculine';
c.chronoAnnoncerPause(5,()=>{},false); assert.equal(appels.pop().n[0], 'masculine-complet-5');
c.chronoAnnoncerReprise(()=>{}); assert.equal(appels.pop().n[0], 'masculine-reprise');
langue='en'; genre='feminine';
c.chronoAnnoncerPause(5,()=>{},false); assert.equal(appels.pop().n[0], 'feminine-complet-5');
c.chronoAnnoncerReprise(()=>{}); assert.equal(appels.pop().n[0], 'feminine-reprise');
genre='masculine'; delete win.StudyplanI18n;
c.chronoAnnoncerPause(5,()=>{},false); assert.equal(appels.pop().n[0], 'anglais-pause-05');
langue='fr';c.chronoAnnoncerPause(5,()=>{},false);assert.equal(appels.pop().n[0],'masculine-complet-5');
console.log('Routage FR/EN, préchargement, 60 durées et messages : OK (audio factice)');
