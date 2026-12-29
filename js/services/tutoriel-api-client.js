/* Client préparatoire non déployé. Par défaut il utilise la même origine ; une
   origine HTTPS exacte peut être fournie par configuration de confiance pour
   des essais d'hébergement séparé. Ne jamais dériver cette adresse d'une URL,
   d'un paramètre utilisateur ou d'un document : elle reçoit le jeton. */
(function(root,factory){
  if(typeof module==='object'&&module.exports) module.exports=factory();
  else root.StudyplanTutorielApi=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  function creerClient(options){
    options=options||{};
    if(typeof options.getToken!=='function'||typeof options.fetcher!=='function') throw new Error('service-indisponible');
    var adresse='/api/tutoriels',mode='same-origin';
    if(options.origineApi!==undefined){
      var u;try{u=new URL(options.origineApi);}catch(_){throw new Error('origine-api-invalide');}
      if(typeof options.origineApi!=='string'||u.protocol!=='https:'||u.origin!==options.origineApi||u.username||u.password)throw new Error('origine-api-invalide');
      adresse=options.origineApi+'/api/tutoriels';mode='cors';
    }
    async function appeler(corps){
      var token=await options.getToken();
      if(typeof token!=='string'||!token||/\s/.test(token))throw new Error('connexion-requise');
      var response=await options.fetcher(adresse,{
        method:'POST',mode:mode,redirect:'error',credentials:'omit',cache:'no-store',
        headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify(corps)
      });
      if(!response||!response.ok)throw new Error('actualisation-ou-connexion-requise');
      var resultat=await response.json();
      if(!resultat||typeof resultat!=='object'||Array.isArray(resultat))throw new Error('reponse-invalide');
      return resultat;
    }
    return Object.freeze({
      etatSuppression:function(id){return appeler({action:'etatSuppression',id:id});},
      confirmerSuppression:function(requete){
        if(!requete||requete.confirmation!==true||typeof requete.videoId!=='string'||typeof requete.atAttendu!=='string')return Promise.reject(new Error('requete-invalide'));
        return appeler({action:'confirmerSuppression',id:requete.videoId,atAttendu:requete.atAttendu,confirmation:true});
      },
      publier:function(v){if(!v)return Promise.reject(new Error('requete-invalide'));return appeler({action:'publier',id:v.id,titre:v.titre,section:v.section,url:v.url});},
      etatDescription:function(id){return appeler({action:'etatDescription',id:id});},
      enregistrerDescription:function(v){if(!v)return Promise.reject(new Error('requete-invalide'));return appeler({action:'enregistrerDescription',id:v.id,atAttendu:v.atAttendu,description:v.description});},
      validerDescription:function(v){if(!v)return Promise.reject(new Error('requete-invalide'));return appeler({action:'validerDescription',id:v.id,atAttendu:v.atAttendu,descriptionAttendue:v.descriptionAttendue,confirmation:v.confirmation});},
      assurerDecor:function(id){return appeler({action:'assurerDecor',id:id});},
      etatOrdre:function(section){return appeler({action:'etatOrdre',section:section});},
      modifierOrdre:function(v){if(!v)return Promise.reject(new Error('requete-invalide'));return appeler({action:'modifierOrdre',section:v.section,atAttendu:v.atAttendu,ordreVideos:v.ordreVideos});},
      modifierTitre:function(v){if(!v)return Promise.reject(new Error('requete-invalide'));return appeler({action:'modifierTitre',id:v.id,titre:v.titre,atAttendu:v.atAttendu});}
    });
  }
  return Object.freeze({creerClient:creerClient});
});
