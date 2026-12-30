'use strict';
const assert=require('node:assert/strict');
const {preparer}=require('../services/preparer-index-quorum.cjs');
const actif={type:'tutoriel',id:'video-active',at:'2026-01-01T10:00:00.000Z',titre:'Vidéo fictive',section:'Planning',url:'https://example.test/a.mp4',publie:1};
const retire={type:'tutoriel',id:'video-retiree',at:'2026-01-02T10:00:00.000Z',titre:'',url:'',publie:0,retire:1};
const opt={evenementsFirestore:[actif,retire],evenementsFichier:[],inventaireComplet:true,horloge:Date.parse('2026-01-10T00:00:00.000Z')};
const initial=JSON.stringify(opt),plan=preparer(opt);
assert.equal(JSON.stringify(opt),initial);assert.equal(plan.pretPourMigration,false);
assert.deepEqual(plan.videos,[{id:'video-active',document:{generation:1,titre:'Vidéo fictive',versionAt:actif.at}},{id:'video-retiree',document:{generation:1,titre:'Vidéo retirée',versionAt:retire.at}}]);
assert.deepEqual(plan.generations,[{videoId:'video-active',generation:'1',document:plan.videos[0].document},{videoId:'video-retiree',generation:'1',document:plan.videos[1].document}]);
assert.deepEqual(plan.retraits,[{id:'video-retiree',document:{generation:1,retire:true}}]);
assert.deepEqual(preparer({...opt,evenementsFirestore:[retire,actif]}),plan);
for(const id of ['avec espace','a/b','é','😀'])assert.throws(()=>preparer({...opt,evenementsFirestore:[{...actif,id}]}),/identifiant-incompatible-quorum/);
assert.throws(()=>preparer({...opt,inventaireComplet:false}),/sources-ou-horloge-incompletes/);
assert.throws(()=>preparer({...opt,evenementsFirestore:[retire,{...actif,id:retire.id,at:'2026-01-03T00:00:00.000Z'}]}),/identifiant-reutilise-apres-retrait/);
assert.throws(()=>preparer({...opt,horloge:Date.parse('2025-01-01T00:00:00.000Z')}),/date-future/);
console.log('Index local de quorum : clés inchangées, générations et retraits, refus prudents : OK.');

// Comparer toutes les destinations de l'index à un plan recalculé, sans
// considérer une déclaration de lecture complète comme une preuve réelle.
const {verifier}=require('../services/verifier-index-quorum.cjs');
const snapshot=()=>({lectureComplete:true,videos:structuredClone(plan.videos),generations:structuredClone(plan.generations),retraits:structuredClone(plan.retraits)});
assert.deepEqual(verifier({sources:opt,instantane:snapshot()}),{videos:2,generations:2,retraits:1,pretPourMigration:false});
assert.throws(()=>verifier({sources:opt,instantane:{...snapshot(),lectureComplete:false}}),/instantane-index-incomplet/);
for(const nom of ['videos','generations','retraits']){
 const manque=snapshot();manque[nom].pop();assert.throws(()=>verifier({sources:opt,instantane:manque}),/index-quorum-incoherent/);
 const doublon=snapshot();doublon[nom].push(structuredClone(doublon[nom][0]));assert.throws(()=>verifier({sources:opt,instantane:doublon}),/instantane-index-invalide/);
 const altere=snapshot();altere[nom][0].document.inattendu=true;assert.throws(()=>verifier({sources:opt,instantane:altere}),/index-quorum-incoherent/);
}
const inconnue=snapshot();inconnue.generations.push({videoId:'video-active',generation:'2',document:{...plan.generations[0].document,generation:2}});
assert.throws(()=>verifier({sources:opt,instantane:inconnue}),/index-quorum-incoherent/);
console.log('Vérification locale des trois destinations d’index et refus des écarts : OK.');
