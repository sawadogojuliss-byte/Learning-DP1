'use strict';
/* Service serveur de préparation, pas un endpoint déployable seul.
 * Prérequis : migration complète, gel puis blocage des anciennes écritures,
 * IAM restreint, règles compatibles et autorisation vérifiée côté serveur.
 * Toute modification doit sérialiser sur tutoriel_catalogue_prive. Le tri des
 * sections et la migration ne sont pas implémentés : ne pas activer en l'état. */
const {createHash}=require('node:crypto');
function idValide(id) {
  if(typeof id!=='string'||id.length<1||id.length>128||id!==id.trim()||id.startsWith('ordresection_')||/[\u0000-\u001f\u007f]/.test(id)) throw Error('video-invalide');
  return id;
}
function cle(id) { return createHash('sha256').update(idValide(id),'utf8').digest('hex'); }
function texte(v) {
  if(typeof v!=='string') throw Error('titre-ou-section-invalide');
  const x=v.replace(/\s+/g,' ').trim();
  if(x.length<2||x.length>80) throw Error('titre-ou-section-invalide');
  return x;
}
function lien(v) {
  if(typeof v!=='string'||v.length>2048||v!==v.trim()||/[<>"'\s]/.test(v)) throw Error('lien-invalide');
  let u; try {u=new URL(v);} catch(_){throw Error('lien-invalide');}
  if(u.protocol!=='https:'||u.username||u.password) throw Error('lien-invalide');
  const h=u.hostname.toLowerCase();
  const hebergeurs=['youtube.com','youtube-nocookie.com','youtu.be','vimeo.com','drive.google.com','docs.google.com','firebasestorage.googleapis.com'];
  if(!hebergeurs.some(a=>h===a||h.endsWith('.'+a))&&!/\.(mp4|webm|mov|m4v|ogg)$/i.test(u.pathname)) throw Error('lien-invalide');
  return v;
}
function dateSuivante(valeur,precedent) {
  if(!Number.isSafeInteger(valeur)||valeur<0) throw Error('horloge-invalide');
  let date=valeur;
  if(precedent!==null) {
    if(typeof precedent!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(precedent)) throw Error('catalogue-invalide');
    const ms=Date.parse(precedent);
    if(!Number.isFinite(ms)||new Date(ms).toISOString()!==precedent) throw Error('catalogue-invalide');
    if(ms>valeur+300000) throw Error('date-future');
    date=Math.max(valeur,ms+1);
  }
  let iso;try{iso=new Date(date).toISOString();}catch(_){throw Error('horloge-invalide');}
  if(iso.length!==24) throw Error('horloge-invalide');
  return iso;
}
function verifierCatalogue(v,id) {
  if(!v||v.id!==id||v.publie!==true||v.retire!==false||!Number.isSafeInteger(v.revision)||v.revision<1||v.revision>=Number.MAX_SAFE_INTEGER) throw Error('video-indisponible');
  if(texte(v.titre)!==v.titre||texte(v.section)!==v.section||lien(v.url)!==v.url) throw Error('catalogue-invalide');
}
function creerService({db,autoriser,horloge=Date.now}={}) {
  if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof autoriser!=='function'||typeof horloge!=='function') throw Error('service-indisponible');
  async function admin(contexte) {const uid=await autoriser(contexte);if(typeof uid!=='string'||!uid)throw Error('admin-requis');}
  async function publier({contexte,id,titre,section,url}={}) {
    await admin(contexte);
    id=idValide(id);titre=texte(titre);section=texte(section);url=lien(url);
    const h=cle(id),cat=db.collection('tutoriel_catalogue_prive').doc(h),dem=db.collection('tutoriel_suppressions').doc(h);
    return db.runTransaction(async tx=>{
      const c=await tx.get(cat),d=await tx.get(dem);
      if(c.exists||d.exists) throw Error('identifiant-deja-utilise');
      const at=dateSuivante(horloge(),null),revision=1;
      const record={type:'tutoriel',id,at,titre,section,url,publie:1};
      tx.create(cat,{id,at,titre,section,url,publie:true,retire:false,revision});
      tx.create(db.collection('publie').doc('publication_service_'+h+'_1'),record);
      return {id,at,revision};
    });
  }
  async function modifierTitre({contexte,id,titre,atAttendu}={}) {
    await admin(contexte);
    id=idValide(id);titre=texte(titre);
    if(typeof atAttendu!=='string') throw Error('version-requise');
    const h=cle(id),cat=db.collection('tutoriel_catalogue_prive').doc(h),dem=db.collection('tutoriel_suppressions').doc(h);
    return db.runTransaction(async tx=>{
      const c=await tx.get(cat),d=await tx.get(dem);
      if(d.exists) throw Error('suppression-en-cours-ou-terminee');
      if(!c.exists) throw Error('video-indisponible');
      const v=c.data();verifierCatalogue(v,id);
      if(v.at!==atAttendu) throw Error('version-perimee');
      if(v.titre===titre) return {id,at:v.at,revision:v.revision,sansChangement:true};
      const at=dateSuivante(horloge(),v.at),revision=v.revision+1;
      const record={type:'tutoriel',id,at,titre,section:v.section,url:v.url,publie:1};
      tx.update(cat,{titre,at,revision});
      tx.create(db.collection('publie').doc('publication_service_'+h+'_'+revision),record);
      return {id,at,revision,sansChangement:false};
    });
  }
  return Object.freeze({publier,modifierTitre});
}
module.exports=Object.freeze({creerService,normaliserTitre:texte,validerLien:lien});
