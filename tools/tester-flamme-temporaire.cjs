/* Test hors réseau : identité vérifiée, transaction unique, autres comptes et échéance. */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const {webcrypto} = require('node:crypto');
const root=process.env.STUDY_SITE_DIR || 'site';
const texte=fs.readFileSync(root+'/js/compte.js','utf8');
const debut=texte.indexOf('function compteCorrectionCible('),fin=texte.indexOf('/* Changement de série de flammes',debut);
assert.ok(debut>=0&&fin>debut);
let instant=Date.parse('2026-12-15T10:00:00Z');
class Horloge extends Date {constructor(...args){super(...(args.length?args:[instant]));}static now(){return instant;}}
const documents={compte:{},progression:{progression:JSON.stringify({userName:'Test',profilComplet:true,flammes:12,flammeJour:'2026-12-14',exercices:[{id:'conserve'}]})}};
const refs={compte:{nom:'compte'},progression:{nom:'progression'}};
const db={collection:n=>({doc:()=>n==='comptes'?refs.compte:refs.progression}),runTransaction:async f=>{
 let writes=[];let result=await f({get:async ref=>({exists:true,data:()=>structuredClone(documents[ref.nom])}),set:(ref,v)=>writes.push([ref.nom,v])});
 for(const [nom,val] of writes)Object.assign(documents[nom],val);return result;
}};
const utilisateur={uid:'uid-test',email:'doriilboudo235@gmail.com',emailVerified:true,providerData:[{providerId:'google.com',uid:'sub-test'}]};
const session={sub:'sub-test',email:utilisateur.email};
const valeurs=new Map();
const localStorage={getItem:k=>valeurs.get(k)||null,setItem:(k,v)=>valeurs.set(k,String(v)),key:i=>[...valeurs.keys()][i]||null,get length(){return valeurs.size}};
const auth={currentUser:utilisateur};const firestore=()=>db;firestore.FieldValue={serverTimestamp:()=>null};
const c={Date:Horloge,Promise,Math,Number,String,Array,Object,Uint8Array,TextEncoder,crypto:webcrypto,localStorage,console,document:{getElementById:()=>null},firebase:{auth:()=>auth,firestore},compteEmailCle:v=>String(v||'').toLowerCase().trim(),compteUtile:v=>!!v.userName,boiteJourCle:()=> '2026-12-15',compteMemeCompte:(a,b)=>a===b,comptePeutJoindreLocal:()=>true,memoireSauvegarder(){}};
c.window=c;c.compteSession=session;vm.createContext(c);vm.runInContext(texte.slice(debut,fin),c);
(async()=>{
 assert.equal(await c.compteCorrectionFlamme30(session,utilisateur),true);
 assert.equal(JSON.parse(documents.progression.progression).flammes,30);
 assert.equal(JSON.parse(documents.progression.progression).exercices[0].id,'conserve');
 assert.equal(documents.compte.correctionFlamme30.version,1);
 let p=JSON.parse(documents.progression.progression);p.flammes=33;documents.progression.progression=JSON.stringify(p);
 valeurs.clear();await c.compteCorrectionFlamme30(session,utilisateur);
 assert.equal(JSON.parse(documents.progression.progression).flammes,33,'un nouvel appareil ne remet pas à 30');
 const autre={...utilisateur,email:'autre@example.invalid'}, autreSession={...session,email:autre.email};
 c.compteSession=autreSession;auth.currentUser=autre;await c.compteCorrectionFlamme30(autreSession,autre);
 assert.equal(JSON.parse(documents.progression.progression).flammes,33,'autre compte inchangé');
 const nonVerifie={...utilisateur,emailVerified:false};c.compteSession=session;auth.currentUser=nonVerifie;
 await c.compteCorrectionFlamme30(session,nonVerifie);assert.equal(JSON.parse(documents.progression.progression).flammes,33,'adresse non vérifiée refusée');
 const mauvaisGoogle={...utilisateur,providerData:[{providerId:'google.com',uid:'autre-sub'}]};auth.currentUser=mauvaisGoogle;
 await c.compteCorrectionFlamme30(session,mauvaisGoogle);assert.equal(JSON.parse(documents.progression.progression).flammes,33,'identité Google discordante refusée');
 c.compteSession=session;auth.currentUser=utilisateur;instant=Date.parse('2026-12-16T21:35:00Z');delete documents.compte.correctionFlamme30;
 await c.compteCorrectionFlamme30(session,utilisateur);assert.equal(documents.compte.correctionFlamme30,undefined,'expiration respectée');
 assert.equal(JSON.parse(documents.progression.progression).flammes,33);
 console.log('Correction temporaire : identité, application unique, conservation et expiration OK');
})().catch(e=>{console.error(e);process.exit(1)});
