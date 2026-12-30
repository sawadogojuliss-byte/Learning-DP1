'use strict';
/* Plan local de l'index de quorum, sans lecture ni écriture distante.
 * Ce n'est PAS un outil de migration : l'exhaustivité, le gel des écritures,
 * l'authentification et l'activation des nouvelles règles restent à prouver. */
const {analyser}=require('./preparer-migration-catalogue.cjs');
function preparer({evenementsFirestore,evenementsFichier,inventaireComplet,horloge}={}){
 const catalogue=analyser({evenementsFirestore,evenementsFichier,inventaireComplet,horloge});
 const videos=[],generations=[],retraits=[];
 function ajouter(id,titre,versionAt,retire){
  // Correspond exactement au client navigateur : ne pas inventer une clé ou
  // la transformer, car l'ID est également utilisé par les lecteurs publics.
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw Error('identifiant-incompatible-quorum');
  const document={generation:1,titre,versionAt};
  videos.push({id,document});generations.push({videoId:id,generation:'1',document:{...document}});
  if(retire)retraits.push({id,document:{generation:1,retire:true}});
 }
 for(const x of catalogue.catalogue)ajouter(x.document.id,x.document.titre,x.document.at,false);
 // Un ancien retrait reste interdit à la réutilisation du même identifiant.
 // L'intitulé n'est jamais injecté dans le catalogue public.
 for(const x of catalogue.retraits)ajouter(x.document.id,'Vidéo retirée',x.document.at,true);
 videos.sort((a,b)=>a.id.localeCompare(b.id));
 generations.sort((a,b)=>a.videoId.localeCompare(b.videoId));
 retraits.sort((a,b)=>a.id.localeCompare(b.id));
 return {videos,generations,retraits,pretPourMigration:false};
}
module.exports=Object.freeze({preparer});
