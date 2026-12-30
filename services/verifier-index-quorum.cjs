'use strict';
/* Diagnostic hors ligne, sans lecture ni écriture Firebase. Une déclaration de
 * lecture complète ne prouve ni l'exhaustivité réelle ni l'absence de course.
 * Ne valide pas les rôles, règles, caches, sauvegardes ou activation. */
const {isDeepStrictEqual}=require('node:util');
const {preparer}=require('./preparer-index-quorum.cjs');
function indexer(liste,cle){
 if(!Array.isArray(liste))throw Error('instantane-index-invalide');
 const index=new Map();
 for(const entree of liste){
  if(!entree||typeof entree!=='object'||Array.isArray(entree)||!entree.document||typeof entree.document!=='object'||Array.isArray(entree.document))throw Error('instantane-index-invalide');
  const id=cle(entree);
  if(typeof id!=='string'||!id||index.has(id))throw Error('instantane-index-invalide');
  index.set(id,entree.document);
 }
 return index;
}
function comparer(attendu,reel,cle){
 const a=indexer(attendu,cle),b=indexer(reel,cle);
 if(a.size!==b.size)throw Error('index-quorum-incoherent');
 for(const [id,document] of a)if(!b.has(id)||!isDeepStrictEqual(document,b.get(id)))throw Error('index-quorum-incoherent');
}
function verifier({sources,instantane}={}){
 if(!sources||!instantane||instantane.lectureComplete!==true)throw Error('instantane-index-incomplet');
 const plan=preparer(sources);
 const id=x=>typeof x.id==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x.id)?x.id:null;
 const generation=x=>typeof x.videoId==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(x.videoId)&&typeof x.generation==='string'&&/^[1-9]\d{0,6}$/.test(x.generation)?x.videoId+'/'+x.generation:null;
 comparer(plan.videos,instantane.videos,id);
 comparer(plan.generations,instantane.generations,generation);
 comparer(plan.retraits,instantane.retraits,id);
 return {videos:plan.videos.length,generations:plan.generations.length,retraits:plan.retraits.length,pretPourMigration:false};
}
module.exports=Object.freeze({verifier});
