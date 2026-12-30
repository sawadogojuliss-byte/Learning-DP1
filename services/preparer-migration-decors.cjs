'use strict';
/* Plan hors ligne uniquement. L'appelant doit fournir l'historique complet,
 * y compris les vidéos retirées et tous leurs numéros déjà utilisés. Un
 * booléen ne prouve pas cette exhaustivité. N'écrit rien dans Firebase. */
const {createHash}=require('node:crypto');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
function idOK(id){return typeof id==='string'&&id.length>0&&id.length<=128&&id===id.trim()&&!/[\u0000-\u001f\u007f]/.test(id)&&!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(id);}
function analyser({historiqueComplet,affectations,idsCatalogue}={}){
 if(historiqueComplet!==true||!Array.isArray(affectations)||!Array.isArray(idsCatalogue))throw Error('historique-incomplet');
 const idOccupe=new Set(),numeroOccupe=new Set(),sortie=[];let prochain=0;
 for(const a of affectations){
  if(!a||!idOK(a.id)||!Number.isSafeInteger(a.numero)||a.numero<0||a.numero>14399||idOccupe.has(a.id)||numeroOccupe.has(a.numero))throw Error('affectations-invalides');
  idOccupe.add(a.id);numeroOccupe.add(a.numero);prochain=Math.max(prochain,a.numero+1);
  sortie.push({cle:hash(a.id),document:{id:a.id,numero:a.numero}});
 }
 const vus=new Set();for(const id of idsCatalogue){if(!idOK(id)||vus.has(id))throw Error('catalogue-invalide');vus.add(id);}
 for(const id of [...vus].sort()){
  if(idOccupe.has(id))continue;
  if(prochain>14399)throw Error('decors-epuises');
  sortie.push({cle:hash(id),document:{id,numero:prochain++}});idOccupe.add(id);
 }
 sortie.sort((a,b)=>a.document.numero-b.document.numero);
 return {decors:sortie,compteur:{schema:1,prochain},pretPourMigration:false};
}
module.exports=Object.freeze({analyser});
