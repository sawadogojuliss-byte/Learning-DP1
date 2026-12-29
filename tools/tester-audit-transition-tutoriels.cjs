'use strict';
const assert=require('node:assert/strict');
const {auditer}=require('../services/auditer-plan-transition-tutoriels.cjs');
const date=n=>`2026-01-0${n}T00:00:00.000Z`;
const video=(id,n,section='Planning')=>({type:'tutoriel',id,at:date(n),titre:'Vidéo '+id,section,url:'https://example.test/video.mp4',publie:1});
const ordre=(section,ids)=>({type:'tutoriel',id:'ordresection_'+encodeURIComponent(section.toLowerCase()),at:date(5),section,ordreVideos:ids,publie:0});
const options={evenementsFirestore:[video('a',1),video('b',2),video('c',3,'x'),ordre('Planning',['b','disparu','b']),ordre('Vide',['absent'])],evenementsFichier:[],inventaireComplet:true,horloge:Date.parse(date(9)),historiqueComplet:true,affectations:[{id:'a',numero:0},{id:'b',numero:1}]};
const initial=JSON.stringify(options),resultat=auditer(options);
assert.equal(JSON.stringify(options),initial);
assert.equal(resultat.pretPourMigration,false);
assert.deepEqual(resultat.comptes,{catalogue:3,retraits:0,ordres:2,decors:3});
for(const type of ['ordre-doublon','ordre-element-absent-ou-autre-section','ordre-element-ajoute','ordre-sans-section-active','ordre-cree','section-par-defaut','decor-attribue']) assert(resultat.anomalies.some(x=>x.type===type),type);
const inverse={...options,evenementsFirestore:[...options.evenementsFirestore].reverse(),affectations:[...options.affectations].reverse()};
assert.deepEqual(auditer(inverse),resultat);
// Le site calcule ses clés avec la locale du navigateur : une section comme
// « INTRO » ne produit pas la même clé en français et en turc.
const locale=auditer({...options,evenementsFirestore:[video('a',1,'INTRO')],affectations:[{id:'a',numero:0}]});
assert(locale.anomalies.some(x=>x.type==='section-cle-depend-de-langue'));
// Les champs non recopiés doivent être visibles dans le rapport, sans valeurs.
const avecMetadonnees={...video('a',1),nom:'Nom fictif confidentiel',description:'Texte fictif confidentiel'};
const metadonnees=auditer({...options,evenementsFirestore:[avecMetadonnees],affectations:[{id:'a',numero:0}]});
assert.deepEqual(metadonnees.anomalies.find(x=>x.type==='champs-non-repris'),{type:'champs-non-repris',id:'a',champs:['description','nom']});
assert(!JSON.stringify(metadonnees).includes('fictif confidentiel'));
// La borne du lecteur concerne la clé encodée, pas la longueur brute de l'ID.
for(const id of ['é'.repeat(51),'😀'.repeat(26)]){
 const rapport=auditer({...options,evenementsFirestore:[video(id,1)],affectations:[{id,numero:0}]});
 assert(rapport.anomalies.some(x=>x.type==='cle-vues-indisponible'&&x.id===id));
}
const idUnicode='é'.repeat(50);
assert(!auditer({...options,evenementsFirestore:[video(idUnicode,1)],affectations:[{id:idUnicode,numero:0}]}).anomalies.some(x=>x.type==='cle-vues-indisponible'));
const retrait={type:'tutoriel',id:'r',at:date(2),publie:0,retire:1,titre:'',url:''};
const auditRetrait=auditer({...options,evenementsFirestore:[retrait],affectations:[{id:'r',numero:0}]});
assert.deepEqual(auditRetrait.anomalies.find(x=>x.type==='champs-non-repris').champs,['titre','url']);
assert.throws(()=>auditer({...options,inventaireComplet:false}),/sources-ou-horloge-incompletes/);
assert.throws(()=>auditer({...options,historiqueComplet:false}),/historique-incomplet/);
assert.throws(()=>auditer({...options,evenementsFirestore:[video('a',1),{...video('a',1),titre:'Différent'}]}),/evenements-ex-aequo/);
console.log('Audit local : anomalies de transition détectées, sources inchangées, aucune écriture.');
