/* Tests de sélection sans jouer de son : les langues et les voix ne se mélangent pas. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let langue='en',sexe='masculine',annonces=[],charges=[],lecteurs=[];
const localStorage={getItem:k=>k==='studyPlanIB_voixType'?sexe:k==='studyPlanIB_langueActive'?langue:null};
const window={StudyplanI18n:{langue:()=>langue}};
const c=vm.createContext({window,localStorage,console,setTimeout,clearTimeout,Promise});
vm.runInContext(fs.readFileSync(process.argv[2],'utf8'),c);
c.chronoLancerAnnonce=(n,t,p,s,o)=>annonces.push({nom:n[0],type:t,options:o});
c.chronoVoixCharger=n=>{charges.push(n);return Promise.resolve()};
c.chronoVoixLecteur=n=>lecteurs.push(n);
c.focusDurees=()=>({short:5,long:15});
for(const genre of ['masculine','feminine']){
 sexe=genre;langue='en';const prefix=genre==='feminine'?'anglaise-feminine-':'anglais-';
 for(let n=1;n<=60;n++){
  const fin='pause-'+String(n).padStart(2,'0'); c.chronoAnnoncerPause(n,()=>{},false);
  const a=annonces.pop();assert.equal(a.nom,prefix+fin);assert.equal(a.type,genre);
  assert.equal(c.chronoVoixUrl(prefix+fin),'audio/voix-anglais-'+genre+'/'+fin+'.mp3?v='+(genre==='feminine'?'anglais-feminine-1':'anglais-1'));
 }
 c.chronoAnnoncerPause(0,()=>{},false);assert.equal(annonces.pop().nom,prefix+'pause-05');
 c.chronoAnnoncerPause(5,()=>{},true);assert.equal(annonces.pop().nom,prefix+'fin-serie');
 c.chronoAnnoncerFinSerie(()=>{},true);assert.equal(annonces.pop().nom,prefix+'fin-une');
 c.chronoAnnoncerReprise(()=>{});assert.equal(annonces.pop().nom,prefix+'reprise');
 charges=[];lecteurs=[];c.chronoVoixPreparer([1,60]);
 for(const f of ['pause-01','pause-05','pause-15','pause-60','reprise','fin-une','fin-serie']){
  assert.ok(charges.includes(prefix+f),prefix+f);assert.ok(lecteurs.includes(prefix+f),prefix+f);
 }
 assert.ok(charges.every(x=>x.startsWith(prefix)));
}
langue='fr';for(const genre of ['masculine','feminine']){
 sexe=genre;c.chronoAnnoncerPause(5,()=>{},false);assert.equal(annonces.pop().nom,genre+'-complet-5');
 c.chronoAnnoncerReprise(()=>{});assert.equal(annonces.pop().nom,genre+'-reprise');
}
delete window.StudyplanI18n;langue='en';sexe='feminine';c.chronoAnnoncerPause(5,()=>{},false);assert.equal(annonces.pop().nom,'anglaise-feminine-pause-05');
console.log('Routage et préchargement des 2 voix en FR et EN : OK');
