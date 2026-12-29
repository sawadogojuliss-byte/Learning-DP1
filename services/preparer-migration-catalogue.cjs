'use strict';
/* Analyse entièrement locale et sans écriture. N'applique jamais la migration.
 * Même si les drapeaux sont vrais, l'exhaustivité, le gel des écritures et la
 * protection contre les versions locales restent à vérifier séparément. */
const {createHash}=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const {validerLien}=require('./publication-tutoriel-firestore.cjs');
const hash=x=>createHash('sha256').update(x,'utf8').digest('hex');
const propre=x=>String(x||'').replace(/\s+/g,' ').trim();
// Les lecteurs historiques utilisent des objets simples comme dictionnaires.
// Ces clés héritées peuvent être masquées ou modifier le prototype au lieu
// d'identifier une vidéo. Ne pas les migrer sans réconciliation explicite.
function idOK(x){return typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim()&&!/[\u0000-\u001f\u007f]/.test(x)&&!/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(x)&&!Object.prototype.hasOwnProperty.call(Object.prototype,x);}
function dateOK(x){if(typeof x!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(x))return false;const d=Date.parse(x);return Number.isFinite(d)&&new Date(d).toISOString()===x;}
function lienOK(x){
 if(typeof x!=='string'||!/^https:\/\/\S+$/i.test(x)||/[<>"']/.test(x))return false;
 const low=x.toLowerCase();
 return /youtu\.be|youtube\.com|youtube-nocookie\.com|vimeo\.com|drive\.google\.com|docs\.google\.com/.test(low)||/ntfy\.sh\/file\//.test(low)||/firebasestorage\.googleapis\.com/.test(low)||/\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/.test(low);
}
function analyser({evenementsFirestore,evenementsFichier,inventaireComplet,horloge}={}){
 if(inventaireComplet!==true||!Array.isArray(evenementsFirestore)||!Array.isArray(evenementsFichier)||!Number.isSafeInteger(horloge)||horloge<0)throw Error('sources-ou-horloge-incompletes');
 const actuels=new Map(),historiques=new Map();
 for(const e of [...evenementsFichier,...evenementsFirestore]){
  if(!e||e.type!=='tutoriel')continue;
  if(!idOK(e.id)||!dateOK(e.at))throw Error('evenement-invalide');
  if(Date.parse(e.at)>horloge)throw Error('date-future');
  let temps=historiques.get(e.id);if(!temps){temps=new Map();historiques.set(e.id,temps);}
  if(temps.has(e.at)&&!isDeepStrictEqual(temps.get(e.at),e))throw Error('evenements-ex-aequo');
  temps.set(e.at,e);
  if(!actuels.has(e.id)||actuels.get(e.id).at<e.at)actuels.set(e.id,e);
 }
 // Un identifiant déjà retiré ne peut pas être réutilisé silencieusement :
 // les anciens votes, vues et décors pourraient sinon concerner une autre vidéo.
 for(const [id,versions] of historiques){
  if(id.startsWith('ordresection_'))continue;
  let retraitVu=false;
  for(const e of [...versions.values()].sort((a,b)=>a.at.localeCompare(b.at))){
   if(retraitVu)throw Error('identifiant-reutilise-apres-retrait');
   if(e.retire===1||e.retire===true)retraitVu=true;
  }
 }
 const groupes=new Map(),catalogue=[],retraits=[];
 for(const e of [...actuels.values()].sort((a,b)=>a.at.localeCompare(b.at))){
  if(e.ordreVideos!==undefined&&!Array.isArray(e.ordreVideos))throw Error('ordre-invalide');
  if(Array.isArray(e.ordreVideos)){
   if(!e.id.startsWith('ordresection_'))throw Error('ordre-identifiant-invalide');
   continue;
  }
  if(e.id.startsWith('ordresection_'))throw Error('identifiant-reserve');
  // Ne jamais interpréter une chaîne ou un autre nombre par simple vérité JS.
  // Une valeur inattendue doit être revue avant toute migration.
  if(![0,1,false,true].includes(e.publie)||
     (e.retire!==undefined&&![0,1,false,true].includes(e.retire)))throw Error('etat-invalide');
  if(e.retire){
   if(e.publie)throw Error('etat-contradictoire');
   retraits.push({cle:hash(e.id),document:{id:e.id,at:e.at,publie:false,retire:true}});continue;
  }
  const titre=propre(e.titre);
  if(!e.publie||titre.length<2||titre.length>80||titre!==e.titre||!lienOK(e.url))throw Error('video-invalide');
  try{validerLien(e.url);}catch(_){throw Error('lien-ancien-a-revoir');}
  const brut=propre(e.section),section=brut.length>=2&&brut.length<=80?brut:'Autres tutoriels',cle=section.toLocaleLowerCase();
  const doc={id:e.id,at:e.at,titre,section,url:e.url,publie:true,retire:false,revision:1};
  catalogue.push({cle:hash(e.id),document:doc});
  if(!groupes.has(cle))groupes.set(cle,{section,videos:[]});
  // L'index utilise la section en minuscules, mais les opérations futures
  // comparent la section originale exactement. Ne pas mélanger des libellés
  // qui produiraient un index inutilisable ou modifieraient l'affichage.
  if(groupes.get(cle).section!==section)throw Error('sections-collision');
  groupes.get(cle).videos.push(doc);
 }
 const ordres=[];
 for(const [cle,g] of groupes){
  const id='ordresection_'+encodeURIComponent(cle),precedent=actuels.get(id);
  if(precedent&&!Array.isArray(precedent.ordreVideos))throw Error('conflit-ordre-video');
  if(precedent&&(precedent.ordreVideos.some(x=>typeof x!=='string')||precedent.ordreVideos.length>10000))throw Error('ordre-invalide');
  // L'ordre initial égal en date dépend de l'ordre de lecture Firestore :
  // refuser cette ambiguïté au lieu d'inventer une disposition.
  const dates=new Set();for(const v of g.videos){if(dates.has(v.at))throw Error('ordre-initial-ambigu');dates.add(v.at);}
  const initial=g.videos.slice().sort((a,b)=>a.at.localeCompare(b.at));
  const rangs=new Map();if(precedent)precedent.ordreVideos.forEach((v,i)=>{if(!rangs.has(v))rangs.set(v,i);});
  const index=new Map(initial.map((v,i)=>[v.id,i]));
  initial.sort((a,b)=>{const x=rangs.get(a.id),y=rangs.get(b.id);if(x===undefined&&y===undefined)return index.get(a.id)-index.get(b.id);if(x===undefined)return 1;if(y===undefined)return -1;return x-y;});
  if(initial.length>100)throw Error('section-trop-grande');
  const at=precedent?precedent.at:new Date(horloge).toISOString();
  if(!dateOK(at))throw Error('horloge-invalide');
  ordres.push({cle:hash(id),document:{id,section:g.section,at,revision:1,ordreVideos:initial.map(v=>v.id)}});
 }
 catalogue.sort((a,b)=>a.document.id.localeCompare(b.document.id));retraits.sort((a,b)=>a.document.id.localeCompare(b.document.id));ordres.sort((a,b)=>a.document.id.localeCompare(b.document.id));
 return {catalogue,retraits,ordres,pretPourMigration:false};
}
module.exports=Object.freeze({analyser});
