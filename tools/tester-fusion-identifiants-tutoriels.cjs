'use strict';
// Essai hors réseau des deux vrais lecteurs, avec évènements fictifs.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function extraire(fichier,debut,fin){const code=fs.readFileSync(fichier,'utf8'),a=code.indexOf(debut),b=code.indexOf(fin,a+debut.length);if(a<0||b<0)throw Error('fonction introuvable: '+fichier);return code.slice(a,b);}
const c={boiteQuestionDepuisDocument:x=>x,boiteEmploiDepuisDocument:x=>x,boiteReassemblerEmplois:x=>x,boiteFusionnerPersonnes:x=>x,boitePersonneDepuisMessage:()=>null,boiteNormaliser:x=>String(x||'')};
vm.createContext(c);
vm.runInContext(extraire('js/pages/tutoriel.js','function tutorielFusionner(items) {','\nfunction tutorielLireLocal()'),c);
vm.runInContext(extraire('js/pages/boite.js','function boiteFusionner(items) {','\n/* Relit la boîte'),c);
const ids=['__proto__','constructor','toString','hasOwnProperty','video-normale'];
const ancien=ids.map(id=>({type:'tutoriel',id,at:'2026-01-01T00:00:00.000Z',titre:'ancienne'}));
const recent=ids.map(id=>({type:'tutoriel',id,at:'2026-01-02T00:00:00.000Z',titre:'récente'}));
for(const liste of [ancien.concat(recent),recent.concat(ancien)]){
 for(const resultat of [c.tutorielFusionner(liste),c.boiteFusionner(liste).tutoriels]){
  assert.equal(resultat.length,ids.length);
  for(const id of ids){const trouve=resultat.find(x=>x.id===id);assert(trouve,id+' absent');assert.equal(trouve.titre,'récente');}
 }
}
console.log('Fusion tutoriels : identifiants hérités conservés et version récente prioritaire dans les deux lecteurs : OK.');
