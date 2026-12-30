/* Diagnostic manuel en LECTURE SEULE du projet d'essai, NE PAS DÉPLOYER.
 * Ne journalise ni token OAuth, ni réponse brute, ni configuration d'application. */
function diagnostiquerConfigurationWebProjetTest() {
 var url='https://firebase.googleapis.com/v1beta1/projects/studyplan-test-761b1/webApps?pageSize=1';
 var oauth=ScriptApp.getOAuthToken();
 if(typeof oauth!=='string'||!oauth){Logger.log('Diagnostic : autorisation indisponible.');return;}
 var reponse;
 try{reponse=UrlFetchApp.fetch(url,{method:'get',headers:{Authorization:'Bearer '+oauth},muteHttpExceptions:true,followRedirects:false});}
 catch(_){Logger.log('Diagnostic : service inaccessible.');return;}
 var status=reponse.getResponseCode();
 if(status===200){Logger.log('Diagnostic : accès autorisé.');return;}
 var raison='NON_PRECISEE';
 try{
  var data=JSON.parse(reponse.getContentText());
  var details=data&&data.error&&Array.isArray(data.error.details)?data.error.details:[];
  var permises=['SERVICE_DISABLED','ACCESS_TOKEN_SCOPE_INSUFFICIENT','IAM_PERMISSION_DENIED','API_KEY_SERVICE_BLOCKED','CONSUMER_INVALID','SERVICE_USAGE_DISABLED','USER_PROJECT_DENIED'];
  for(var i=0;i<details.length;i++)if(details[i]&&permises.indexOf(details[i].reason)>=0){raison=details[i].reason;break;}
 }catch(_){}
 Logger.log('Diagnostic : HTTP '+(Number.isInteger(status)?status:'inconnu')+' ; raison='+raison);
}
