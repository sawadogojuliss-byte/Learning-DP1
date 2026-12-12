/* Test simulé des nouvelles fonctionnalités : ne teste ni Firebase ni ses règles. */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import path from 'node:path';
const require=createRequire(process.env.STUDY_TEST_MODULES ? path.resolve(process.env.STUDY_TEST_MODULES,'../package.json') : import.meta.url);
const {chromium}=require('playwright');
const portable=process.env.STUDY_PLAYWRIGHT_SYSTEM ? null : require('@sparticuz/chromium').default;
const base=process.env.STUDY_SITE||'http://127.0.0.1:8645/';
const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args.filter(x=>x!=='--single-process')}:{});
const id='abcdef0123456789abcdef0123456789abcdef0123456789';
let room, removed;
const clone=v=>structuredClone(v);
function error(code){const e=Error(code);e.code=code;return e;}
async function backend(actor,op,arg={}) {
 if(op==='create'){room={...clone(arg),revision:1,ferme:false,verrouille:false,organisateurUid:actor,membres:[{uid:actor,pseudo:'Organisateur',vuLe:Date.now()}],bilan:{secondes:0,sessions:0}};removed=new Set();return {id,uid:actor,role:'hote'};}
 if(!room || room.ferme)throw error('room-closed');
 if(op==='join'){if(arg.id!==id || room.verrouille || removed.has(actor))throw error('permission-denied');room.membres=room.membres.filter(x=>x.uid!==actor);room.membres.push({uid:actor,pseudo:arg.pseudo,vuLe:Date.now()});return {id,uid:actor,role:actor===room.organisateurUid?'hote':'invite'};}
 if(!room.membres.some(x=>x.uid===actor))throw error('removed');
 if(op==='read')return clone(room);
 if(op==='personal'){Object.assign(room.membres.find(x=>x.uid===actor),clone(arg));return;}
 if(op==='help'){room.membres.find(x=>x.uid===actor).aide=true;return;}
 if(op==='encourage'){let m=room.membres.find(x=>x.uid===arg.uid);if(!m||m.uid===actor||!m.aide)throw error('permission-denied');m.aide=false;m.encouragement='Tu peux le faire !';return;}
 if(op==='leave'){room.membres=room.membres.filter(x=>x.uid!==actor);return;}
 if(actor!==room.organisateurUid)throw error('permission-denied');
 if(op==='modify'){if(room.revision!==arg.revision)throw error('revision-conflict');Object.assign(room,clone(arg.changement));room.revision++;return clone(room);}
 if(op==='lock'){room.verrouille=arg.value;return;}
 if(op==='transfer'){if(!room.membres.some(x=>x.uid===arg.uid))throw error('not-found');room.organisateurUid=arg.uid;return;}
 if(op==='remove'){if(actor===arg.uid)throw error('permission-denied');removed.add(arg.uid);room.membres=room.membres.filter(x=>x.uid!==arg.uid);return;}
 if(op==='close'){room.ferme=true;return;}
 throw Error('operation inconnue');
}
async function newUser(actor,viewport) {
 const context=await browser.newContext({viewport});await context.exposeFunction('__salonBackend',(op,arg)=>backend(actor,op,arg));
 await context.addInitScript(()=>{
  window.__STUDYPLAN_E2E=true;window.__audios=[];const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this instanceof HTMLAudioElement)window.__audios.push(this);return play.call(this)};
  const call=(op,arg)=>window.__salonBackend(op,arg).catch(e=>{let err=Error(e.message);for(const code of ['removed','room-closed','permission-denied','revision-conflict'])if(e.message.includes(code))err.code=code;throw err;});
  const session=s=>({...s,maintenant:()=>Date.now(),observer(cb,err){let fin=false;const read=()=>call('read',{}).then(d=>{if(!fin)cb(d,{connecte:true})},e=>{if(!fin)err(e)});read();const interval=setInterval(read,200);return()=>{fin=true;clearInterval(interval)}},modifier:(revision,changement)=>call('modify',{revision,changement}),personnaliser:data=>call('personal',data),verrouiller:value=>call('lock',{value}),transferer:uid=>call('transfer',{uid}),retirer:uid=>call('remove',{uid}),demanderAide:()=>call('help',{}),encourager:uid=>call('encourage',{uid}),quitter:()=>call('leave',{}),fermer:()=>call('close',{})});
  window.SALON_FOCUS_TRANSPORT={creer:d=>call('create',d).then(session),rejoindre:(id,pseudo)=>call('join',{id,pseudo}).then(session)};
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());return {context,page,errors};
}
try {
 for(const viewport of [{width:320,height:568},{width:1280,height:800}]) {
  room=null;
  const host=await newUser('host',viewport),guest=await newUser('guest',viewport),hp=host.page,gp=guest.page;
  await hp.goto(base,{waitUntil:'domcontentloaded'});
  await hp.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
  await hp.evaluate(()=>{document.querySelectorAll('.context-modal.active').forEach(e=>e.classList.remove('active'));document.getElementById('planningModal').classList.add('active');navigateTo('pomodoro');focusBasculerReglages();focusChoisirOnglet('salon')});
  await hp.locator('#salonNom').fill('Réviser ensemble');await hp.locator('#salonCreer').click();await hp.locator('#salonEcran').waitFor();await hp.locator('.salon-lien-fermer').click();
  await gp.goto(base+'#salon='+id,{waitUntil:'domcontentloaded'});
  await gp.waitForFunction(()=>window.__STUDYPLAN_READY&&!document.body.classList.contains('booting'),{timeout:60000});
  await gp.locator('#salonPseudo').fill('Camille Étudiante');
  await gp.evaluate(()=>StudyplanI18n.choisir('en'));
  assert.equal(await gp.locator('#salonInvitationTitre').textContent(),'Join the room');
  assert.equal(await gp.locator('#salonRejoindreBouton').textContent(),'Enter the room');
  assert.equal(await gp.locator('#salonPseudo').inputValue(),'Camille Étudiante');
  await gp.locator('#salonRejoindreBouton').click();await gp.waitForFunction(()=>!document.getElementById('salonInvitation').open);
  await gp.locator('#salonBtnReglages').click();await gp.locator('[data-onglet="reunion-objectif"]').click();
  assert.equal(await gp.locator('[data-onglet="reunion-objectif"] span').textContent(),'Goal');
  await gp.locator('#salonObjectif').fill('Finir mon devoir personnel');
  await gp.locator('#salonObjectifPartager').check();
  await hp.locator('#salonBtnReglages').click();await hp.locator('[data-onglet="reunion-groupe"]').click();
  await hp.waitForFunction(()=>document.getElementById('salonListeMembres').textContent.includes('Finir mon devoir personnel'));
  await hp.evaluate(()=>StudyplanI18n.choisir('en'));
  assert.equal(await hp.locator('[data-onglet="reunion-groupe"] span').textContent(),'Group');
  assert.match(await hp.locator('#salonListeMembres').innerText(),/Camille Étudiante/);
  assert.match(await hp.locator('#salonListeMembres').innerText(),/Goal: Finir mon devoir personnel/);
  assert.match(await hp.locator('#salonListeMembres').innerText(),/Host/);
  assert.match(await hp.locator('#salonGroupeInfo').textContent(),/2 registered/);
  assert.match(await hp.locator('#salonBilan').textContent(),/0 min of focus/);
  await hp.evaluate(()=>StudyplanI18n.choisir('fr'));
  assert.match(await hp.locator('#salonGroupeInfo').textContent(),/2 inscrits/);
  assert.match(await hp.locator('#salonListeMembres').innerText(),/Objectif : Finir mon devoir personnel/);
  assert.equal(await gp.locator('#salonObjectif').inputValue(),'Finir mon devoir personnel');
  // Simuler une fin de séance sans serveur : le dialogue reste ouvert pendant la bascule.
  room.chrono={mode:'focus',total:60,restant:60,running:true,fin:Date.now()+2000};room.revision++;
  await hp.waitForFunction(()=>document.getElementById('salonCelebrationDialog').open, null, {timeout:10000});
  assert.match(await hp.locator('#salonCelebrationTexte').textContent(),/séance de concentration/);
  await hp.evaluate(()=>StudyplanI18n.choisir('en'));
  assert.match(await hp.locator('#salonCelebrationTexte').textContent(),/focus session of 1 minute/);
  assert.match(await hp.locator('#salonCelebrationProgression').textContent(),/session tracked on this device/);
  assert.match(await hp.locator('#salonCelebrationPersonnes').textContent(),/Camille Étudiante/);
  await hp.evaluate(()=>StudyplanI18n.choisir('fr'));
  assert.match(await hp.locator('#salonCelebrationTexte').textContent(),/séance de concentration de 1 minute/);
  assert.deepEqual(host.errors,[]);assert.deepEqual(guest.errors,[]);
  await host.context.close();await guest.context.close();
  console.log(`Salon invitation et groupe FR/EN : saisies et données protégées à ${viewport.width} px`);
 }
} finally { await browser.close(); }
