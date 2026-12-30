'use strict';
/* Vérifie le format d'un retrait contre les fonctions de fusion du site.
 * Ne lit aucune donnée réelle et ne teste pas la distribution des caches. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
function extraire(fichier,debut,fin){
 const code=fs.readFileSync(path.join(root,fichier),'utf8'),a=code.indexOf(debut),b=code.indexOf(fin,a+debut.length);
 if(a<0||b<0)throw Error('lecteur-introuvable');return code.slice(a,b);
}
function verifierRetrait(retrait){
 assert.equal(retrait.type,'tutoriel');assert.equal(retrait.publie,0);assert.equal(retrait.retire,1);
 assert.equal(typeof retrait.at,'string');assert(Number.isFinite(Date.parse(retrait.at)));
 const contexte={boiteQuestionDepuisDocument:x=>x,boiteEmploiDepuisDocument:x=>x,boiteReassemblerEmplois:x=>x,boiteFusionnerPersonnes:x=>x,boitePersonneDepuisMessage:()=>null,boiteNormaliser:x=>String(x||'')};
 vm.createContext(contexte);
 vm.runInContext(extraire('js/pages/tutoriel.js','function tutorielFusionner(items) {','\nfunction tutorielLireLocal()'),contexte);
 vm.runInContext(extraire('js/pages/boite.js','function boiteFusionner(items) {','\n/* Relit la boîte'),contexte);
 const ancienne={type:'tutoriel',id:retrait.id,at:'2020-01-01T00:00:00.000Z',titre:'Vidéo fictive',section:'Planning',url:'https://example.test/video.mp4',publie:1};
 const autre={...ancienne,id:'autre-video-fictive'};
 assert(ancienne.at<retrait.at,'le retrait doit suivre la publication de cet essai');
 for(const elements of [[ancienne,autre,retrait],[retrait,autre,ancienne]]){
  for(const liste of [contexte.tutorielFusionner(elements),contexte.boiteFusionner(elements).tutoriels]){
   const resultat=liste.find(x=>x.id===retrait.id),autreVideo=liste.find(x=>x.id===autre.id);
   assert(resultat&&resultat.retire===1&&resultat.publie===0,'le retrait doit gagner dans le lecteur');
   assert(autreVideo&&autreVideo.publie===1&&!autreVideo.retire,'les autres vidéos doivent rester visibles');
  }
 }
}
module.exports=Object.freeze({verifierRetrait});
