/* ESSAI MANUEL PRÉPARATOIRE — NE PAS DÉPLOYER. Accès en lecture uniquement
 * aux métadonnées du projet test ; aucune donnée Firebase ni utilisateur lu.
 * Requiert la portée OAuth firebase.readonly et IAM approprié. Ne jamais
 * journaliser le token OAuth ni la clé API retournée. */
function obtenirCleWebProjetTest() {
 var project='studyplan-test-761b1',base='https://firebase.googleapis.com/v1beta1/projects/'+project+'/webApps';
 var oauth=ScriptApp.getOAuthToken();if(typeof oauth!=='string'||!oauth)throw new Error('autorisation-indisponible');
 function lire(url){
  var r;try{r=UrlFetchApp.fetch(url,{method:'get',headers:{Authorization:'Bearer '+oauth},muteHttpExceptions:true,followRedirects:false});}catch(_){throw new Error('service-indisponible');}
  if(!r)throw new Error('service-indisponible');
  var status=r.getResponseCode();
  if(status!==200)throw new Error('lecture-refusee-http-'+(Number.isInteger(status)?status:'inconnu'));
  try{return JSON.parse(r.getContentText());}catch(_){throw new Error('reponse-invalide');}
 }
 var liste=lire(base+'?pageSize=1');
 if(!liste||!Array.isArray(liste.apps))throw new Error('liste-indisponible');
 if(!liste.apps.length)throw new Error(liste.nextPageToken?'liste-incomplete':'aucune-application-web');
 var app=liste.apps[0];
 if(!app||app.projectId!==project||typeof app.appId!=='string'||!app.appId||app.appId.length>200||!/^[A-Za-z0-9:_-]+$/.test(app.appId))throw new Error('application-invalide');
 var config=lire(base+'/'+encodeURIComponent(app.appId)+'/config');
 if(!config||config.projectId!==project||config.appId!==app.appId||typeof config.apiKey!=='string'||!/^[A-Za-z0-9_-]{20,200}$/.test(config.apiKey))throw new Error('configuration-invalide');
 return config.apiKey;
}
function verifierConfigurationWebProjetTest() {
 try { obtenirCleWebProjetTest();Logger.log('Projet test : application Web et configuration accessibles.'); }
 catch(e) {
  var code=e&&e.message||'';
  if(!/^(autorisation-indisponible|service-indisponible|lecture-refusee-http-(?:[0-9]{3}|inconnu)|reponse-invalide|liste-indisponible|liste-incomplete|aucune-application-web|application-invalide|configuration-invalide)$/.test(code))code='erreur-inconnue';
  Logger.log('Projet test : configuration Web indisponible ou non autorisée ; raison='+code);
 }
}
