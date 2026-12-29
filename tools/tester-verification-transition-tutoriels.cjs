'use strict';
const assert=require('node:assert/strict');
const {preparer}=require('../services/plan-transition-tutoriels.cjs');
const {verifier}=require('../services/verifier-transition-tutoriels.cjs');
const video=(id,at,extra={})=>({type:'tutoriel',id,at,titre:'Vidéo '+id,section:'Planning',url:'https://example.test/v.mp4',publie:1,...extra});
const sources={evenementsFirestore:[video('actif','2026-01-01T00:00:00.000Z'),video('retire','2026-01-02T00:00:00.000Z',{publie:0,retire:1})],evenementsFichier:[],inventaireComplet:true,horloge:Date.parse('2026-01-10T00:00:00.000Z'),historiqueComplet:true,affectations:[{id:'actif',numero:5},{id:'retire',numero:2}]};
const plan=preparer(sources),destinations={lectureComplete:true,catalogue:[...plan.catalogue,...plan.retraits],ordres:plan.ordres,decors:plan.decors,registre:[{cle:'compteur',document:plan.compteur}]};
const args={sources,destinations},initial=JSON.stringify(args);
assert.deepEqual(verifier(args),{catalogue:1,retraits:1,ordres:1,decors:2,pretPourMigration:false});assert.equal(JSON.stringify(args),initial);
const inverse=structuredClone(args);for(const col of ['catalogue','ordres','decors'])inverse.destinations[col].reverse();assert.deepEqual(verifier(inverse),verifier(args));
assert.throws(()=>verifier({...args,destinations:{...destinations,lectureComplete:false}}),/instantane-incomplet/);
for(const col of ['catalogue','ordres','decors','registre']){
 const manquant=structuredClone(args);manquant.destinations[col].pop();assert.throws(()=>verifier(manquant),/destination-incoherente/);
 const double=structuredClone(args);double.destinations[col].push(double.destinations[col][0]);assert.throws(()=>verifier(double),/instantane-invalide/);
 const modifie=structuredClone(args);modifie.destinations[col][0].document.intrus=true;assert.throws(()=>verifier(modifie),/destination-incoherente/);
}
const mauvaisCompteur=structuredClone(args);mauvaisCompteur.destinations.registre[0].document.prochain--;assert.throws(()=>verifier(mauvaisCompteur),/destination-incoherente/);
const registreSupplementaire=structuredClone(args);registreSupplementaire.destinations.registre.push({cle:'inattendu',document:{prochain:99}});assert.throws(()=>verifier(registreSupplementaire),/destination-incoherente/);
const ancienneForme=structuredClone(args);delete ancienneForme.destinations.registre;ancienneForme.destinations.compteur=plan.compteur;assert.throws(()=>verifier(ancienneForme),/instantane-invalide/);
const nouvelleVideo=structuredClone(args);nouvelleVideo.sources.evenementsFirestore[0].titre='Nouveau titre';assert.throws(()=>verifier(nouvelleVideo),/destination-incoherente/);
assert.throws(()=>verifier({...args,sources:{...sources,inventaireComplet:false}}),/sources-ou-horloge-incompletes/);
console.log('Vérification locale de transition : exactitude, intégrité, refus des écarts et réordonnement : OK.');
