const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let admin = true, calls = [], mode = 'ok', callback, tokenCalls = 0;
const session = { email:'admin@example.invalid' };
const window = {requestIdleCallback(){}, compteSession:session};
const google = {accounts:{oauth2:{initTokenClient(config){
  assert.equal(config.scope,'https://www.googleapis.com/auth/drive.file');
  assert.equal(config.include_granted_scopes,false);
  return {requestAccessToken(){tokenCalls++; config.callback(mode==='denied' ? {error:'access_denied'} : {access_token:'test-token',expires_in:3600});}};
}}}};
window.google=google;
const elements = Object.fromEntries(['tutorielSection','tutorielTitre','tutorielLien','tutorielChoisir','tutorielChoisirDrive','tutorielPublier','tutorielInsertion','tutorielManque','tutorielStatut','tutorielListe','tutorielVide','tutorielSections','tutorielCompose','panelTutoriel','menuTutoriel','tutorielFichierNom','tutorielApercu'].map(id=>[id,{value:'',style:{},textContent:'',innerHTML:'',classList:{toggle(){}},querySelectorAll(){return []}}]));
const c={console,Promise,Date,URL,Blob,Math,setTimeout(){},window,google,document:{addEventListener(){},getElementById(id){return elements[id]||null}},localStorage:{getItem(){return null},setItem(){}},boiteEstAdmin(){return admin},boiteListesCache:null,compteClientId(){return 'test-client'},compteChargerGIS(){return Promise.resolve()},fetch(url,opts){calls.push({url,opts}); if (mode==='sharing-fails' && url.includes('/permissions')) return Promise.resolve({ok:false,status:403}); if (url.includes('upload/drive')) return Promise.resolve({ok:true,json:()=>Promise.resolve({id:'video_123'})}); return Promise.resolve({ok:true,json:()=>Promise.resolve({id:'perm'})});}};
vm.createContext(c); vm.runInContext(fs.readFileSync('js/pages/tutoriel.js','utf8'),c);
(async()=>{
 const blob=new Blob(['demo'],{type:'video/mp4'}); blob.name='demo.mp4';
 const url=await c.tutorielDeposerFichier(blob);
 assert.equal(url,'https://drive.google.com/file/d/video_123/view'); assert.equal(calls.length,2);
 assert.match(calls[0].opts.headers['Content-Type'],/^multipart\/related/);
 assert.deepEqual(JSON.parse(calls[1].opts.body),{type:'anyone',role:'reader',allowFileDiscovery:false});
 assert.equal(tokenCalls,1); await c.tutorielDrivePartager('video_123','test-token'); assert.equal(tokenCalls,1);
 await assert.rejects(()=>c.tutorielDrivePartager('../bad','test-token'),/identifiant/);
 mode='sharing-fails'; await assert.rejects(()=>c.tutorielDrivePartager('video_123','test-token'),/partage-drive:403/);
 admin=false; await assert.rejects(()=>c.tutorielDeposerFichier(blob),/admin/); admin=true;
 c.tutorielDriveJeton=''; mode='denied'; await assert.rejects(()=>c.tutorielDriveAutoriser(),/autorisation-drive/);
 console.log('Drive : autorisation séparée, envoi, partage en lecture, erreurs et restriction admin OK (simulés).');
})().catch(e=>{console.error(e);process.exitCode=1});
