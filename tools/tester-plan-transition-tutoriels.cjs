'use strict';
/* Tests purement locaux, aucun compte et aucune écriture. */
const assert=require('node:assert/strict');
const {preparer}=require('../services/plan-transition-tutoriels.cjs');
const video=(id,at,extra={})=>({type:'tutoriel',id,at,titre:'Vidéo fictive '+id,section:'Planning',url:'https://example.test/video.mp4',publie:1,...extra});
const actif=video('actif','2026-01-01T00:00:00.000Z');
const retire=video('retire','2026-01-02T00:00:00.000Z',{publie:0,retire:1});
const opt={evenementsFirestore:[actif,retire],evenementsFichier:[],inventaireComplet:true,horloge:Date.parse('2026-01-10T00:00:00.000Z'),historiqueComplet:true,affectations:[{id:'retire',numero:1},{id:'actif',numero:3}]};
const avant=JSON.stringify(opt),p=preparer(opt);
assert.equal(JSON.stringify(opt),avant);
assert.equal(p.pretPourMigration,false);
assert.equal(p.catalogue.length,1);assert.equal(p.retraits.length,1);
assert.deepEqual(p.decors.map(x=>x.document),[{id:'retire',numero:1},{id:'actif',numero:3}]);
assert.deepEqual(p.ordres[0].document.ordreVideos,['actif']);
// Les chaînes Unicode mal formées ne doivent pas être normalisées silencieusement.
for(const id of ['\ud800','\udc00','a\ud800b']){
 assert.throws(()=>preparer({...opt,evenementsFirestore:[video(id,'2026-01-01T00:00:00.000Z')],affectations:[]}),/evenement-invalide/);
 assert.throws(()=>preparer({...opt,affectations:[{id,numero:0}]}),/affectations-invalides/);
}
assert.throws(()=>preparer({...opt,inventaireComplet:false}),/sources-ou-horloge-incompletes/);
assert.throws(()=>preparer({...opt,historiqueComplet:false}),/historique-incomplet/);
assert.throws(()=>preparer({...opt,affectations:[{id:'actif',numero:3}]}),/decor-historique-retrait-manquant/);
assert.throws(()=>preparer({...opt,affectations:[{id:'retire',numero:1},{id:'actif',numero:1}]}),/affectations-invalides/);
assert.throws(()=>preparer({...opt,evenementsFirestore:[retire,video('retire','2026-01-03T00:00:00.000Z')]}),/identifiant-reutilise-apres-retrait/);
const nouveau=preparer({...opt,affectations:[{id:'retire',numero:1}]});
assert.equal(nouveau.decors.find(x=>x.document.id==='actif').document.numero,2);
assert.equal(nouveau.compteur.prochain,3);
// L'ordre des documents renvoyés par une source ne doit pas changer le plan.
let seed=13579;function alea(){seed=(seed*16807)%2147483647;return seed;}
for(let tour=0;tour<100;tour++){
 const evenements=Array.from({length:12},(_,i)=>video('v'+i,new Date(Date.parse('2026-01-01T00:00:00.000Z')+i*1000).toISOString()));
 const affectations=evenements.slice(0,6).map((v,i)=>({id:v.id,numero:i*2}));
 const opts={...opt,evenementsFirestore:evenements,evenementsFichier:[],affectations};
 const attendu=JSON.stringify(preparer(opts));
 for(let i=evenements.length-1;i>0;i--){const j=alea()%(i+1);[evenements[i],evenements[j]]=[evenements[j],evenements[i]];}
 for(let i=affectations.length-1;i>0;i--){const j=alea()%(i+1);[affectations[i],affectations[j]]=[affectations[j],affectations[i]];}
 assert.equal(JSON.stringify(preparer(opts)),attendu,'plan identique après permutation des sources');
}
console.log('Transition catalogue/décors : plan local, stabilité, retrait connu et refus prudents : OK. Aucune écriture.');
