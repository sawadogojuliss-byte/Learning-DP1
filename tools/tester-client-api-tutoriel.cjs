'use strict';
const assert=require('node:assert/strict');
const {creerClient}=require('../js/services/tutoriel-api-client.js');
(async()=>{
 const appels=[];
 const client=creerClient({getToken:async()=> 'token-fictif',fetcher:async(url,options)=>{appels.push({url,options});return {ok:true,json:async()=>({statut:'en_attente',confirmations:1})};}});
 await client.confirmerSuppression({videoId:'video-1',atAttendu:'date',confirmation:true,uid:'ignore',admin:true});
 assert.equal(appels[0].url,'/api/tutoriels');assert.equal(appels[0].options.mode,'same-origin');assert.equal(appels[0].options.redirect,'error');assert.equal(appels[0].options.credentials,'omit');
 assert.deepEqual(JSON.parse(appels[0].options.body),{action:'confirmerSuppression',id:'video-1',atAttendu:'date',confirmation:true});
 assert.equal(appels[0].options.headers.Authorization,'Bearer token-fictif');
 await assert.rejects(client.confirmerSuppression({videoId:'v',confirmation:false}),/requete-invalide/);
 const nonConnecte=creerClient({getToken:async()=>'',fetcher:()=>{throw Error('ne doit pas être appelé');}});
 await assert.rejects(nonConnecte.etatSuppression('v'),/connexion-requise/);
 const refuse=creerClient({getToken:async()=> 'token-fictif',fetcher:async()=>({ok:false})});
 await assert.rejects(refuse.etatSuppression('v'),/actualisation-ou-connexion-requise/);
 await client.etatSuppression('video-1');
 assert.deepEqual(JSON.parse(appels[1].options.body),{action:'etatSuppression',id:'video-1'});
 console.log('Client API : même origine, jeton, confirmation, erreurs et confidentialité : OK (réseau simulé).');
})().catch(e=>{console.error(e);process.exitCode=1;});
