'use strict';
/* Protocole serveur isolé : ni écouteur HTTP ni déploiement. Ne pas exposer
 * avant migration, contrôle d'authentification réel, restriction IAM et blocage
 * des anciennes écritures. L'hébergeur doit limiter le corps AVANT son parsing,
 * utiliser HTTPS, ne pas journaliser les jetons et servir la route en même
 * origine. Ne jamais prendre l'identité depuis body ou des cookies. */
const publication=require('./publication-tutoriel-firestore.cjs');
const suppression=require('./suppression-tutoriel.cjs');
const ordre=require('./ordre-tutoriel-firestore.cjs');
const decors=require('./decors-tutoriels-firestore.cjs');
const descriptions=require('./descriptions-tutoriel-firestore.cjs');
const {creerStockage}=require('./stockage-suppression-firestore.cjs');
const {createHash}=require('node:crypto');
const MAX_CORPS=8192;
function headers(){return {'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','X-Content-Type-Options':'nosniff'};}
function reponse(status,body){return {status,headers:headers(),body};}
function objetSimple(v){return !!v && typeof v==='object' && !Array.isArray(v) && (Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);}
function cle(id){return createHash('sha256').update(id,'utf8').digest('hex');}
function idValide(x){return typeof x==='string'&&x.length>0&&x.length<=128&&x===x.trim()&&!/[\u0000-\u001f\u007f]/.test(x);}
function creerApi({db,autoriser,horloge,publicationService,stockageSuppression}={}) {
  if(!db||typeof db.collection!=='function'||typeof db.runTransaction!=='function'||typeof autoriser!=='function') throw Error('service-indisponible');
  if(publicationService!==undefined&&(!publicationService||typeof publicationService.publier!=='function'||typeof publicationService.modifierTitre!=='function'))throw Error('service-indisponible');
  if(stockageSuppression!==undefined&&(!stockageSuppression||typeof stockageSuppression.transaction!=='function'))throw Error('service-indisponible');
  // Dépendances serveur injectées au montage seulement ; jamais depuis HTTP.
  // Les adaptations expérimentales ne rendent pas l'API déployable.
  const pub=publicationService||publication.creerService({db,autoriser,horloge});
  const serviceOrdre=ordre.creerService({db,autoriser,horloge});
  const serviceDecors=decors.creerService({db,autoriser});
  const serviceDescriptions=descriptions.creerService({db,autoriser});
  const supp=suppression.creerService({stockage:stockageSuppression||creerStockage({db,horloge}),autoriser});
  async function etat(uid,id) {
    if(!idValide(id)) throw Error('video-invalide');
    const h=cle(id),cat=db.collection('tutoriel_catalogue_prive').doc(h),dem=db.collection('tutoriel_suppressions').doc(h);
    return db.runTransaction(async tx=>{
      const [c,d]=await Promise.all([tx.get(cat),tx.get(dem)]);
      if(!c.exists) throw Error('video-indisponible');
      const video=c.data();
      if(!video||video.id!==id||typeof video.at!=='string') throw Error('etat-invalide');
      if(!d.exists){
        if(video.publie!==true||video.retire!==false) throw Error('etat-invalide');
        return {statut:'aucune',confirmations:0,aConfirme:false,at:video.at};
      }
      const x=d.data();
      if(!x||x.videoId!==id||!Array.isArray(x.confirmations)||x.confirmations.some(v=>typeof v!=='string'||!v||v.length>128)||new Set(x.confirmations).size!==x.confirmations.length)throw Error('etat-invalide');
      const n=x.confirmations.length;
      if(x.statut==='en_attente'&&n>=1&&n<3&&video.publie===true&&video.retire===false) return {statut:'en_attente',confirmations:n,aConfirme:x.confirmations.includes(uid),at:video.at};
      if(x.statut==='supprimee'&&n===3&&video.publie===false&&video.retire===true) return {statut:'supprimee',confirmations:n,aConfirme:x.confirmations.includes(uid),at:video.at};
      throw Error('etat-invalide');
    });
  }
  return Object.freeze({async traiter(req){
    if(!req||req.method!=='POST')return reponse(405,{erreur:'methode-non-autorisee'});
    const h=req.headers||{},ct=h['content-type']||'';
    if(typeof ct!=='string'||!/^application\/json(?:\s*;|$)/i.test(ct))return reponse(415,{erreur:'format-invalide'});
    const body=req.body;
    if(!objetSimple(body))return reponse(400,{erreur:'requete-invalide'});
    let taille;try{taille=Buffer.byteLength(JSON.stringify(body),'utf8');}catch(_){return reponse(400,{erreur:'requete-invalide'});}
    if(taille>MAX_CORPS) return reponse(413,{erreur:'requete-trop-grande'});
    const contexte={authorization:typeof h.authorization==='string'?h.authorization:''};
    let uid;try{uid=await autoriser(contexte);}catch(_){uid=null;}
    if(typeof uid!=='string'||!uid)return reponse(403,{erreur:'acces-refuse'});
    const schemas={publier:['action','id','titre','section','url'],modifierTitre:['action','id','titre','atAttendu'],modifierOrdre:['action','section','atAttendu','ordreVideos'],etatOrdre:['action','section'],assurerDecor:['action','id'],etatDescription:['action','id'],enregistrerDescription:['action','id','atAttendu','description'],validerDescription:['action','id','atAttendu','descriptionAttendue','confirmation'],confirmerSuppression:['action','id','atAttendu','confirmation'],etatSuppression:['action','id']};
    const schema=Object.prototype.hasOwnProperty.call(schemas,body.action)?schemas[body.action]:null;
    if(!schema||Object.keys(body).length!==schema.length||!schema.every(k=>Object.prototype.hasOwnProperty.call(body,k)))return reponse(400,{erreur:'requete-invalide'});
    try {
      let resultat;
      if(body.action==='publier') resultat=await pub.publier({contexte,id:body.id,titre:body.titre,section:body.section,url:body.url});
      else if(body.action==='modifierTitre') resultat=await pub.modifierTitre({contexte,id:body.id,titre:body.titre,atAttendu:body.atAttendu});
      else if(body.action==='modifierOrdre') resultat=await serviceOrdre.modifier({contexte,section:body.section,atAttendu:body.atAttendu,ordreVideos:body.ordreVideos});
      else if(body.action==='etatDescription') resultat=await serviceDescriptions.etat({contexte,id:body.id});
      else if(body.action==='enregistrerDescription') resultat=await serviceDescriptions.enregistrer({contexte,id:body.id,atAttendu:body.atAttendu,description:body.description});
      else if(body.action==='validerDescription') resultat=await serviceDescriptions.valider({contexte,id:body.id,atAttendu:body.atAttendu,descriptionAttendue:body.descriptionAttendue,confirmation:body.confirmation});
      else if(body.action==='assurerDecor') resultat=await serviceDecors.assurer({contexte,id:body.id});
      else if(body.action==='etatOrdre') resultat=await serviceOrdre.etat({contexte,section:body.section});
      else if(body.action==='confirmerSuppression') resultat=await supp.confirmer({contexte,videoId:body.id,atAttendu:body.atAttendu,confirmation:body.confirmation});
      else resultat=await etat(uid,body.id);
      return reponse(200,resultat);
    }catch(e){
      const erreur=e&&e.message;
      if(erreur==='admin-requis')return reponse(403,{erreur:'acces-refuse'});
      if(['video-invalide','titre-ou-section-invalide','lien-invalide','version-requise','confirmation-requise','section-invalide','ordre-invalide','description-invalide'].includes(erreur))return reponse(400,{erreur:'requete-invalide'});
      if(['identifiant-deja-utilise','version-perimee','suppression-en-cours-ou-terminee','video-indisponible','ordre-non-migre','catalogue-perime','description-perimee'].includes(erreur))return reponse(409,{erreur:'actualisation-requise'});
      return reponse(503,{erreur:'service-indisponible'});
    }
  }});
}
module.exports=Object.freeze({creerApi});
