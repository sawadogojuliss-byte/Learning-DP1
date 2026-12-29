'use strict';
/* Plan pur pour un futur service transactionnel, NON RACCORDÉ.
 * Le registre doit déjà exister et être migré. L'appelant doit lire et vérifier
 * dans la MÊME transaction le catalogue, l'ordre et toute autre source pertinente,
 * puis appliquer ensemble catalogue, ordre, événements et décors. Ce module ne
 * prouve pas l'exhaustivité de l'index, n'écrit rien et n'autorise personne. */
const {createHash}=require('node:crypto');
function idValide(id){return typeof id==='string' && id.length>0 && id.length<=128 && id===id.trim() && !id.startsWith('ordresection_') && !/[\u0000-\u001f\u007f]/.test(id);}
function planifier({ordre,section,videoId,operation,maintenant}={}) {
 if(typeof section!=='string'||section!==section.replace(/\s+/g,' ').trim()||section.length<2||section.length>80)throw Error('section-invalide');
 if(!idValide(videoId)||!['ajouter','retirer'].includes(operation))throw Error('video-invalide');
 if(!Number.isSafeInteger(maintenant)||maintenant<0)throw Error('horloge-invalide');
 let id;try{id='ordresection_'+encodeURIComponent(section.toLocaleLowerCase());}catch(_){throw Error('section-invalide');}
 const h=createHash('sha256').update(id,'utf8').digest('hex');
 if(!ordre)throw Error('ordre-non-migre');
 if(ordre.id!==id||ordre.section!==section||!Array.isArray(ordre.ordreVideos)||ordre.ordreVideos.length>100||
    ordre.ordreVideos.some(v=>!idValide(v))||new Set(ordre.ordreVideos).size!==ordre.ordreVideos.length||
    !Number.isSafeInteger(ordre.revision)||ordre.revision<1||ordre.revision>=Number.MAX_SAFE_INTEGER||
    typeof ordre.at!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(ordre.at))throw Error('ordre-invalide');
 const ancien=Date.parse(ordre.at);
 if(!Number.isFinite(ancien)||new Date(ancien).toISOString()!==ordre.at||ancien>maintenant+300000)throw Error('ordre-invalide');
 const ancienOrdre=ordre.ordreVideos;
 if(operation==='ajouter'&&(ancienOrdre.includes(videoId)||ancienOrdre.length>=100))throw Error('ordre-incoherent');
 if(operation==='retirer'&&!ancienOrdre.includes(videoId))throw Error('ordre-incoherent');
 const ordreVideos=operation==='ajouter'?ancienOrdre.concat(videoId):ancienOrdre.filter(x=>x!==videoId);
 let at;try{at=new Date(Math.max(maintenant,ancien+1)).toISOString();}catch(_){throw Error('horloge-invalide');}
 if(at.length!==24)throw Error('horloge-invalide');
 const revision=ordre.revision+1;
 return {cleOrdre:h,evenementId:'ordre_service_'+h+'_'+revision,
   ordre:{id,section,at,revision,ordreVideos},
   evenement:{type:'tutoriel',id,at,section,ordreVideos:ordreVideos.slice(),publie:0}};
}
module.exports=Object.freeze({planifier});
