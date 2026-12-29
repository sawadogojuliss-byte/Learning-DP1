'use strict';
/* Diagnostic hors ligne, sans lecture de navigateur ou Firebase. Une liste
 * fournie ne prouve jamais que tous les appareils ont été recensés. */
const {isDeepStrictEqual}=require('node:util');
function evenementValide(e){
 if(!e||typeof e!=='object'||Array.isArray(e)||e.type!=='tutoriel'||typeof e.id!=='string'||!e.id||e.id!==e.id.trim()||e.id.length>128||/[\u0000-\u001f\u007f]/.test(e.id)||/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(e.id)||Object.prototype.hasOwnProperty.call(Object.prototype,e.id)||typeof e.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(e.at))return false;
 const temps=Date.parse(e.at);return Number.isFinite(temps)&&new Date(temps).toISOString()===e.at;
}
function analyser({evenementsDistants,evenementsFichier,caches}={}){
 if(!Array.isArray(evenementsDistants)||!Array.isArray(evenementsFichier)||!Array.isArray(caches))throw Error('sources-incompletes');
 const sources=new Map(),historiques=new Map();
 for(const e of [...evenementsDistants,...evenementsFichier]){
  if(!e||e.type!=='tutoriel')continue;
  if(!evenementValide(e))throw Error('evenement-source-invalide');
  let h=historiques.get(e.id);if(!h){h=new Map();historiques.set(e.id,h);}
  if(h.has(e.at)&&!isDeepStrictEqual(h.get(e.at),e))throw Error('evenements-source-ex-aequo');
  h.set(e.at,e);
  const s=sources.get(e.id);
  if(!s||s.at<e.at)sources.set(e.id,e);
 }
 const alertes=[],cachesVus=new Set();
 for(const cache of caches){
  if(!cache||typeof cache.nom!=='string'||!cache.nom||cache.nom.length>80||cachesVus.has(cache.nom)||!Array.isArray(cache.evenements))throw Error('cache-invalide');
  cachesVus.add(cache.nom);
  for(const e of cache.evenements){
   if(!e||e.type!=='tutoriel')continue;
   if(!evenementValide(e)){alertes.push({cache:cache.nom,type:'evenement-local-invalide'});continue;}
   const s=sources.get(e.id);
   if(!s)alertes.push({cache:cache.nom,id:e.id,type:'absent-des-sources'});
   else if(e.at>s.at)alertes.push({cache:cache.nom,id:e.id,type:'local-plus-recent'});
   else if(e.at===s.at&&!isDeepStrictEqual(e,s))alertes.push({cache:cache.nom,id:e.id,type:'ex-aequo-different'});
  }
 }
 alertes.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 return {nombreCaches:caches.length,alertes,recensementExhaustif:false,pretPourMigration:false};
}
module.exports=Object.freeze({analyser});
