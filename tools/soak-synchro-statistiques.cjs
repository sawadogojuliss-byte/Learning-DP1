/* Essai prolongé hors ligne : journaux de trois appareils, fusions et durées.
   STUDY_SITE_DIR désigne le site assemblé, STUDY_SOAK_SECONDS la durée en secondes. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=process.env.STUDY_SITE_DIR || path.join(__dirname,'..');
const duration=Math.max(1,Number(process.env.STUDY_SOAK_SECONDS)||30);
const seed=Number(process.env.STUDY_SOAK_SEED)||123456789; let x=seed>>>0;
function random(){x ^= x<<13;x ^= x>>>17;x ^= x<<5;return (x>>>0)/4294967296}
function n(max){return Math.floor(random()*max)}
const store={};
const c={console,Date,JSON,Math,Number,String,Array,Object,Uint8Array,isFinite,parseInt,
 localStorage:{getItem:k=>store[k]||null,setItem:(k,v)=>store[k]=String(v)},
 document:{getElementById:()=>null,addEventListener(){}},addEventListener(){}};
c.window=c;vm.createContext(c);
for(const f of ['js/synchro.js','js/pages/statistiques.js']) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c,{filename:f});
let cases=0; const debut=Date.now(), limite=debut+duration*1000;
function runCase(){
 const jour=c.statsCleJour(new Date());
 const nombre=1+n(12),copies=[[],[],[]],attendu=Object.create(null);
 for(let i=0;i<nombre;i++){
  const id='c'+cases+'-'+i, complete=random()<.55, duree=60+n(10741);
  let max=0;
  for(let d=0;d<3;d++){
   if(random()<.25 && d>0)continue;
   const sec=n(duree+1); max=Math.max(sec,max);
   copies[d].push({u:id,k:'lance',d:jour,sec});
  }
  if(complete){ max=duree; const d=n(3);copies[d].push({u:id,k:'lance',d:jour,sec:duree},{u:id+':fin',k:'focus',d:jour,m:duree/60,lien:id}); }
  attendu[id]={sec:max,complete};
 }
 const f=c.syncStatsFusionner(copies),inverse=c.syncStatsFusionner(copies.slice().reverse());
 const simp=arr=>arr.map(e=>[e.u,e.sec||0,e.lien||'']);
 assert.deepEqual(simp(f),simp(inverse),'ordre des appareils');
 assert.deepEqual(simp(f),simp(c.syncStatsFusionner([f,f])),'fusion répétée');
 const lance=f.filter(e=>e.k==='lance'),fini=f.filter(e=>e.k==='focus');
 assert.equal(lance.length,nombre); assert.equal(fini.length,Object.values(attendu).filter(e=>e.complete).length);
 for(const e of lance)assert.equal(e.sec,attendu[e.u].sec);
 const resume=c.statsResume('jour',new Date(),f);
 const secondes=Object.values(attendu).reduce((a,e)=>a+e.sec,0);
 assert.ok(Math.abs(resume.minutesFocus-secondes/60)<1e-8);
 assert.equal(resume.lances,nombre); assert.equal(resume.minuteurs,fini.length);
 const semaine=c.statsSemaine(new Date(),f).find(j=>j.aujourdhui);
 assert.ok(Math.abs(semaine.minutes-secondes/60)<1e-8);
 const id='t'+cases,actif={u:id,k:'tache',d:jour,id:'tache'},supprime={...actif,supprime:true};
 assert.equal(c.syncStatsFusionner([[actif],[supprime]])[0].supprime,true);
 assert.equal(c.syncStatsFusionner([[supprime],[actif]])[0].supprime,true);
 const ancien={k:'focus',d:jour,m:25};
 assert.equal(c.syncStatsFusionner([[ancien,ancien],[ancien,ancien]]).length,2);
 cases++;
}
let dernier=Date.now();
function batch(){
 try {
  for(let i=0;i<15;i++)runCase();
  const now=Date.now();
  if(now-dernier>=60000){console.log('Soak',Math.round((now-debut)/1000)+'s',cases,'scénarios OK');dernier=now;}
  if(now<limite) setTimeout(batch,500);
  else console.log('SOAK_OK',cases,'scénarios',Math.round((now-debut)/1000)+'s');
 }catch(e){console.error('SOAK_ECHEC après',cases,'scénarios',e);process.exitCode=1;}
}
batch();
