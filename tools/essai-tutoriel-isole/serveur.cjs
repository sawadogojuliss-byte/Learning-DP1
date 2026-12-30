// Environnement isole: Firestore est strictement limite au projet de test.
// Les cles saisies dans la page restent dans le navigateur et ne sont pas envoyees au serveur.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const dir = __dirname;
const page = fs.readFileSync(path.join(dir,'tutoriel.html'),'utf8');
const script = fs.readFileSync(path.join(dir,'tutoriel.js'),'utf8');
const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Essai isolé — Studyplan</title><style>
*{box-sizing:border-box}body{margin:0;font:16px system-ui;background:#f1f8f5;color:#163b32}.bar{background:#fff8df;padding:1rem;border-bottom:1px solid #e8d79b;line-height:1.5}.setup{max-width:900px;margin:1rem auto;padding:1.2rem;background:white;border:1px solid #cde5d9;border-radius:1rem}.setup input{display:block;width:100%;padding:.7rem;margin:.4rem 0 1rem}.setup button{padding:.7rem 1rem;border:0;border-radius:.6rem;background:#047857;color:white;cursor:pointer}.tutoriel-cadre{display:flex}.admin-nav{width:60px;background:#154c37;color:white;padding:12px}.admin-nav button{display:none}.tutoriel-contenu{max-width:900px;width:100%;padding:20px;margin:auto}h2,h3,p{margin-top:0}button:disabled{opacity:.55}#panelTutoriel{display:none!important}#panelTutoriel.essai-pret{display:block!important}#etat{white-space:pre-wrap;overflow-wrap:anywhere}
</style></head><body><div class="bar"><strong>ENVIRONNEMENT DE TEST ISOLÉ.</strong> La base utilisée est uniquement <code>studyplan-test-761b1</code>, pas celle du site. Les vidéos envoyées ou sélectionnées sur Drive peuvent être rendues accessibles à toute personne possédant leur lien. Utiliser uniquement une vidéo fictive.</div>
<div class="setup"><h1>Connexion à l’essai</h1><p>Les informations saisies restent dans cet onglet et servent uniquement aux services Google. Ne les envoie pas dans la conversation. Fermer l’onglet les efface.</p><label for="firebaseKey">Clé API de l’application Web Firebase de test</label><input id="firebaseKey" type="password" autocomplete="off"><label for="pickerKey">Clé API Google Picker restreinte</label><input id="pickerKey" type="password" autocomplete="off"><button id="connecter" type="button">Se connecter avec Google</button><p id="etat" role="status">En attente de configuration.</p><p id="identifiant" hidden></p></div>${page}
<script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js"></script><script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js"></script><script src="https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js"></script>
<script>
window.requestIdleCallback=()=>{}; window.boiteListesCache=null; window.BOITE_PUBLIE='publie'; window.__user=null;
window.boiteEstAdmin=()=>!!window.__user && window.__user.uid==='OI2Y87O0w0YdyHxbmhHJxXeTTPm2' && window.__user.emailVerified; window.boiteFirebasePret=()=>Promise.resolve(window.__user);
window.boiteMessageDepuisFirestore=(collection,data)=>data; window.boiteId=(prefix)=>prefix+'-'+crypto.randomUUID(); window.boiteNom=()=>window.__user ? window.__user.displayName : '';
window.boiteEcrireBoite=record=>firebase.firestore().collection('publie').add(record).then(()=>true);
window.compteClientId=()=> '775918983331-8igka68v1a6otqudt6nqr2ab1qtqiehj.apps.googleusercontent.com';
window.compteChargerGIS=()=>new Promise((resolve,reject)=>{if(window.google && google.accounts){resolve();return}const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=resolve;s.onerror=reject;document.head.appendChild(s)});
window.navigateTo=()=>{};
</script><script src="/tutoriel.js"></script><script>
tutorielDepuisFichier=()=>Promise.resolve([]);tutorielDepuisCoffres=()=>Promise.resolve([]);
document.getElementById('connecter').addEventListener('click',async()=>{
 const etat=document.getElementById('etat'), firebaseKey=document.getElementById('firebaseKey').value.trim(), pickerKey=document.getElementById('pickerKey').value.trim();
 if(!firebaseKey||!pickerKey){etat.textContent='Renseigne les deux clés dans cet onglet.';return}
 try{
  window.STUDYPLAN_PICKER_API_KEY=pickerKey;window.STUDYPLAN_PICKER_PROJECT_NUMBER='775918983331';
  if(!firebase.apps.length)firebase.initializeApp({apiKey:firebaseKey,authDomain:'studyplan-test-761b1.firebaseapp.com',projectId:'studyplan-test-761b1'});
  const result=await firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider());window.__user=result.user;
  document.getElementById('firebaseKey').value='';document.getElementById('pickerKey').value='';
  etat.textContent='Connecté au projet de test. Ne publie qu’après configuration des règles Firestore.';
  const id=document.getElementById('identifiant');id.hidden=false;id.textContent='Identifiant Firebase de test : '+result.user.uid;
  document.getElementById('panelTutoriel').classList.add('essai-pret'); initTutoriel();
 }catch(e){etat.textContent='Connexion impossible : '+(e.code||e.message||'erreur inconnue');}
});
</script></body></html>`;
http.createServer((req,res)=>{const p=new URL(req.url,'http://local').pathname;res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');if(p==='/'||p==='/index.html'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html)}else if(p==='/tutoriel.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});res.end(script)}else{res.writeHead(404);res.end('Not found')}}).listen(4187,'0.0.0.0',()=>console.log('Essai isolé : port 4187'));
