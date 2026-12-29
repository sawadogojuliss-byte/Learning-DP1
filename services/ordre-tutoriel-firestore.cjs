'use strict';
/* Prototype d'ordre serveur, non déployable seul. Exige une migration vérifiée
 * des ordres et leur réconciliation transactionnelle avec toute publication
 * ou suppression ; refuse un ordre absent/périmé plutôt que le réinventer. */
const {createHash}=require('node:crypto');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
function titre(x){if(typeof x!=='string')throw Error('section-invalide');x=x.replace(/\s+/g,' ').trim();if(x.length<2||x.length>80)throw Error('section-invalide');return x;}
function idValide(x){return typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim()&&!/[\u0000-\u001f\u007f]/.test(x);}
function dateSuivante(now,at){
 if(!Number.isSafeInteger(now)||now<0||typeof at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(at))throw Error('ordre-invalide');
 const ancien=Date.parse(at);if(!Number.isFinite(ancien)||new Date(ancien).toISOString()!==at||ancien>now+300000)throw Error('ordre-invalide');
 let resultat;try{resultat=new Date(Math.max(now,ancien+1)).toISOString();}catch(_){throw Error('ordre-invalide');}
 if(resultat.length!==24)throw Error('ordre-invalide');return resultat;
}
function creerService({db,autoriser,horloge=Date.now}={}){
 if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof autoriser!=='function'||typeof horloge!=='function')throw Error('service-indisponible');
 async function modifier({contexte,section,atAttendu,ordreVideos}={}){
  const uid=await autoriser(contexte);if(typeof uid!=='string'||!uid)throw Error('admin-requis');
  section=titre(section);
  if(typeof atAttendu!=='string'||!Array.isArray(ordreVideos)||ordreVideos.length<1||ordreVideos.length>100||ordreVideos.some(id=>!idValide(id))||new Set(ordreVideos).size!==ordreVideos.length)throw Error('ordre-invalide');
  const sectionCle=section.toLocaleLowerCase(), idOrdre='ordresection_'+encodeURIComponent(sectionCle),h=hash(idOrdre);
  const ordreRef=db.collection('tutoriel_ordre_prive').doc(h);
  return db.runTransaction(async tx=>{
   const ordreSnap=await tx.get(ordreRef);if(!ordreSnap.exists)throw Error('ordre-non-migre');
   const ancien=ordreSnap.data();
   if(!ancien||ancien.id!==idOrdre||ancien.section!==section||!Array.isArray(ancien.ordreVideos)||ancien.ordreVideos.length!==ordreVideos.length||!Number.isSafeInteger(ancien.revision)||ancien.revision<1||ancien.revision>=Number.MAX_SAFE_INTEGER)throw Error('ordre-invalide');
   if(ancien.at!==atAttendu)throw Error('version-perimee');
   const ensemble=new Set(ancien.ordreVideos);
   if(ensemble.size!==ordreVideos.length||ordreVideos.some(id=>!ensemble.has(id)))throw Error('ordre-invalide');
   const snaps=await Promise.all(ordreVideos.map(id=>tx.get(db.collection('tutoriel_catalogue_prive').doc(hash(id)))));
   for(let i=0;i<snaps.length;i++){
     if(!snaps[i].exists)throw Error('catalogue-perime');
     const v=snaps[i].data();
     if(!v||v.id!==ordreVideos[i]||v.publie!==true||v.retire!==false||typeof v.section!=='string'||titre(v.section).toLocaleLowerCase()!==sectionCle)throw Error('catalogue-perime');
   }
   if(ordreVideos.every((id,i)=>id===ancien.ordreVideos[i]))return {id:idOrdre,at:ancien.at,revision:ancien.revision,sansChangement:true};
   const at=dateSuivante(horloge(),ancien.at),revision=ancien.revision+1;
   tx.update(ordreRef,{at,revision,ordreVideos});
   tx.create(db.collection('publie').doc('ordre_service_'+h+'_'+revision),{type:'tutoriel',id:idOrdre,at,section,ordreVideos,publie:0});
   return {id:idOrdre,at,revision,sansChangement:false};
  });
 }
 async function etat({contexte,section}={}){
  const uid=await autoriser(contexte);if(typeof uid!=='string'||!uid)throw Error('admin-requis');
  section=titre(section);const id='ordresection_'+encodeURIComponent(section.toLocaleLowerCase());
  const snap=await db.collection('tutoriel_ordre_prive').doc(hash(id)).get();
  if(!snap.exists)throw Error('ordre-non-migre');
  const d=snap.data();
  if(!d||d.id!==id||d.section!==section||typeof d.at!=='string'||!Array.isArray(d.ordreVideos)||d.ordreVideos.length>100||d.ordreVideos.some(x=>!idValide(x))||new Set(d.ordreVideos).size!==d.ordreVideos.length)throw Error('ordre-invalide');
  return {section,at:d.at,ordreVideos:d.ordreVideos};
 }
 return Object.freeze({modifier,etat});
}
module.exports=Object.freeze({creerService});
