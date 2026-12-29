'use strict';
/* Vérification hors ligne d'instantanés fournis, aucune lecture ni écriture.
 * Recalcule le plan depuis les sources ; ni les tableaux déclarés exhaustifs,
 * ni l'identité de ces sources ne peuvent être prouvés par cette fonction.
 * Ce diagnostic n'autorise jamais l'activation ou la migration réelle. */
const {isDeepStrictEqual}=require('node:util');
const {preparer}=require('./plan-transition-tutoriels.cjs');
function indexer(entrees,registre=false){
 if(!Array.isArray(entrees))throw Error('instantane-invalide');
 const m=new Map();
 for(const e of entrees){
  if(!e||typeof e!=='object'||Array.isArray(e)||typeof e.cle!=='string'||!(registre ? e.cle.length>0 && !e.cle.includes('/') : /^[a-f0-9]{64}$/.test(e.cle))||!e.document||typeof e.document!=='object'||Array.isArray(e.document)||m.has(e.cle))throw Error('instantane-invalide');
  m.set(e.cle,e.document);
 }
 return m;
}
function comparer(attendu,reel,registre=false){
 const a=indexer(attendu,registre),b=indexer(reel,registre);
 if(a.size!==b.size)throw Error('destination-incoherente');
 for(const [cle,doc] of a)if(!b.has(cle)||!isDeepStrictEqual(doc,b.get(cle)))throw Error('destination-incoherente');
}
function verifier({sources,destinations}={}){
 if(!sources||!destinations||destinations.lectureComplete!==true)throw Error('instantane-incomplet');
 const plan=preparer(sources);
 comparer([...plan.catalogue,...plan.retraits],destinations.catalogue);
 comparer(plan.ordres,destinations.ordres);
 comparer(plan.decors,destinations.decors);
 // Lire tout le registre, et non seulement le document attendu : une clé
 // supplémentaire doit être signalée, même si le compteur est exact.
 comparer([{cle:'compteur',document:plan.compteur}],destinations.registre,true);
 return {catalogue:plan.catalogue.length,retraits:plan.retraits.length,ordres:plan.ordres.length,decors:plan.decors.length,pretPourMigration:false};
}
module.exports=Object.freeze({verifier});
