'use strict';
/* Diagnostic purement local. Aucune lecture distante, aucun fichier, aucune
 * écriture et aucune validation de l'exhaustivité des sources. Les anomalies
 * doivent être examinées avant toute migration ; ce rapport n'autorise rien. */
const {preparer}=require('./plan-transition-tutoriels.cjs');

function auditer(options){
 const plan=preparer(options);
 const actuels=new Map();
 for(const e of [...options.evenementsFichier,...options.evenementsFirestore]){
  if(e && e.type==='tutoriel' && (!actuels.has(e.id)||actuels.get(e.id).at<e.at)) actuels.set(e.id,e);
 }
 const ordrePlan=new Map(plan.ordres.map(x=>[x.document.id,x.document]));
 const affectes=new Set(options.affectations.map(x=>x.id));
 const anomalies=[];
 // Le plan reconstruit des documents limités, il ne recopie pas toutes les
 // métadonnées. Signaler les champs absents sans recopier leurs valeurs.
 for(const e of actuels.values()){
  const ordre=Array.isArray(e.ordreVideos);
  const retenus=new Set(ordre ? ['type','id','at','section','ordreVideos'] :
   e.retire ? ['type','id','at','publie','retire'] : ['type','id','at','titre','section','url','publie','retire']);
  const champs=Object.keys(e).filter(cle=>!retenus.has(cle)).sort();
  if(champs.length)anomalies.push({type:'champs-non-repris',id:e.id,champs});
 }
 for(const e of actuels.values()){
  if(!e.id.startsWith('ordresection_')||!Array.isArray(e.ordreVideos))continue;
  const cible=ordrePlan.get(e.id);
  if(!cible){anomalies.push({type:'ordre-sans-section-active',id:e.id});continue;}
  const attendus=new Set(cible.ordreVideos),vus=new Set();
  for(const id of e.ordreVideos){
   if(vus.has(id)) anomalies.push({type:'ordre-doublon',ordre:e.id,id});
   else if(!attendus.has(id)) anomalies.push({type:'ordre-element-absent-ou-autre-section',ordre:e.id,id});
   vus.add(id);
  }
  for(const id of cible.ordreVideos) if(!vus.has(id)) anomalies.push({type:'ordre-element-ajoute',ordre:e.id,id});
 }
 for(const x of plan.ordres){
  if(!actuels.has(x.document.id)) anomalies.push({type:'ordre-cree',ordre:x.document.id});
  // Le site historique emploie toLocaleLowerCase() sans locale explicite.
  // Comparer quelques locales ne couvre pas toutes les configurations, mais
  // permet de signaler une clé dont la valeur changerait selon l'appareil.
  const variantes=new Set(['fr','en','tr','az'].map(langue=>x.document.section.toLocaleLowerCase(langue)));
  if(variantes.size>1) anomalies.push({type:'section-cle-depend-de-langue',ordre:x.document.id});
 }
 for(const x of plan.catalogue){
  // Reproduire la clé utilisée par le lecteur historique pour les vues. Une
  // chaîne mal formée ou trop longue ne doit pas être supposée compatible.
  let cleVues='';
  try{cleVues='v_'+encodeURIComponent(x.document.id).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16).toUpperCase());}catch(_){}
  if(!/^v_[A-Za-z0-9_.%~-]{1,300}$/.test(cleVues))anomalies.push({type:'cle-vues-indisponible',id:x.document.id});
  if(!affectes.has(x.document.id)) anomalies.push({type:'decor-attribue',id:x.document.id});
  const source=actuels.get(x.document.id);
  const section=typeof source.section==='string'?source.section.replace(/\s+/g,' ').trim():'';
  if(section.length<2||section.length>80) anomalies.push({type:'section-par-defaut',id:x.document.id});
 }
 anomalies.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
 return {comptes:{catalogue:plan.catalogue.length,retraits:plan.retraits.length,ordres:plan.ordres.length,decors:plan.decors.length},anomalies,pretPourMigration:false};
}
module.exports=Object.freeze({auditer});
