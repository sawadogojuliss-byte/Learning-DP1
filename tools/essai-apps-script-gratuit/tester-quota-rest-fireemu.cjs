'use strict';
/* Émulateur local uniquement, données fictives, aucun appel fournisseur.
 * Bearer owner est un identifiant spécial d'émulateur, JAMAIS pour production ;
 * ce test contourne les règles et ne valide ni règles, ni IAM réels. */
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process');
const host=process.env.FIRESTORE_EMULATOR_HOST||'';if(!/^(localhost|127\.0\.0\.1):\d+$/.test(host))throw Error('émulateur local requis');
const ctx={};vm.createContext(ctx);for(const f of ['firestore-rest-experience.gs','quota-diffusion-experience.gs','quota-rest-simulation.gs'])vm.runInContext(fs.readFileSync(path.join(__dirname,f),'utf8'),ctx);
const base='projects/demo-studyplan-apps-script/databases/(default)/documents/',names=[base+'simulation/quota',base+'simulation/destinataire'];
function transport(r){if(!/^\/v1\/projects\/demo-studyplan-apps-script\/databases\/\(default\)\/documents:(beginTransaction|batchGet|commit|rollback)$/.test(r.path))throw Error('chemin interdit');const x=spawnSync('curl',['--silent','--show-error','--max-time','10','--header','Content-Type: application/json','--header','Authorization: Bearer owner','--data-binary',JSON.stringify(r.body),'--write-out','\n%{http_code}','http://'+host+r.path],{encoding:'utf8'});if(x.status!==0)throw Error('transport');const i=x.stdout.lastIndexOf('\n');return {status:Number(x.stdout.slice(i+1)),json:JSON.parse(x.stdout.slice(0,i))};}
const db=ctx.creerExperienceFirestoreRest(transport),now=1000000,t=n=>n.toString(16).padStart(48,'0');
const initial=[{schema:2,expediteur:'e@example.test',dernierInstant:now,tentatives:[]},{etat:'attente',campagneId:'c',destinataireId:'d'}];
db.transaction(tx=>{const docs=tx.lire(names);assert.equal(docs[names[0]],null);assert.equal(docs[names[1]],null);return names.map((name,i)=>({update:{name,fields:{plan:{stringValue:JSON.stringify(initial[i])}}}}));});
const s=ctx.creerQuotaRestSimulation(db,'e@example.test');
assert.equal(s.reserver({now,jeton:t(1),quotaFournisseur:1}).statut,'reserve');
assert.throws(()=>s.commencer({now:now-1,jeton:t(1),execution:t(2)}),/quota-invalide/);
assert.equal(s.commencer({now:now+1,jeton:t(1),execution:t(2)}).statut,'autorise');
assert.throws(()=>s.terminer({now,jeton:t(1),execution:t(2),resultat:'accepte'}),/quota-invalide/);
assert.throws(()=>s.commencer({now:now+1,jeton:t(1),execution:t(3)}),/reservation-invalide/);
assert.throws(()=>s.reporter({now:now+1,jeton:t(1)}),/reservation-invalide/);
assert.equal(s.terminer({now:now+1,jeton:t(1),execution:t(2),resultat:'resultat_inconnu'}).statut,'termine');
assert.equal(s.reserver({now:now+2,jeton:t(4),quotaFournisseur:1}).statut,'deja-traite-ou-reserve');
// Simule une réponse de commit perdue APRES application côté émulateur.
db.transaction(tx=>{tx.lire(names);return names.map((name,i)=>({update:{name,fields:{plan:{stringValue:JSON.stringify(initial[i])}}}}));});
let commits=0;const dbPerte=ctx.creerExperienceFirestoreRest(r=>{const reponse=transport(r);if(r.path.endsWith(':commit')){commits++;throw Error('réponse perdue');}return reponse;});
const simPerte=ctx.creerQuotaRestSimulation(dbPerte,'e@example.test');
assert.throws(()=>simPerte.reserver({now,jeton:t(5),quotaFournisseur:1}),/commit-resultat-incertain/);assert.equal(commits,1);
assert.throws(()=>db.transaction(tx=>{const docs=tx.lire(names),dest=JSON.parse(docs[names[1]].fields.plan.stringValue);assert.equal(dest.etat,'reserve');assert.equal(dest.jetonReservation,t(5));throw Error('fin-controle');}),/fin-controle/);
assert.equal(s.reserver({now,jeton:t(6),quotaFournisseur:1}).statut,'deja-traite-ou-reserve');
console.log('Quota REST sur émulateur local : transaction, non-renvoi et réponse de commit perdue après application OK ; aucun envoi.');
