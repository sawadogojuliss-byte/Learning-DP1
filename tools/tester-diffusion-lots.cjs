'use strict';
const assert=require('node:assert/strict');
const {creerService,FENETRE}=require('../services/diffusion-lots.cjs');
function stockage() {
 let etat={campagnes:[]}, queue=Promise.resolve(), echecFinalisation=false;
 return {
  lire:()=>structuredClone(etat),echouerFinalisation:()=>{echecFinalisation=true;},
  transaction(callback){
   const travail=queue.then(()=>{
    const copie=structuredClone(etat), resultat=callback(copie);
    if (echecFinalisation && copie.campagnes.some(c=>c.destinataires.some(d=>d.etat==='accepte'))) {echecFinalisation=false;throw Error('stockage-indisponible');}
    etat=copie;return resultat;
   });queue=travail.catch(()=>{});return travail;
  }
 };
}
function campagne(id,n){return {id,confirmee:true,listeComplete:true,sujet:'Annonce Studyplan',texte:'Le même texte.',html:'<p>Le même texte.</p>',destinataires:Array.from({length:n},(_,i)=>({id:id+'-'+i,email:id+i+'@example.test',autorise:true}))};}
(async()=>{
 for (const nombre of [200,300]) {
  let maintenant=1000000000;const depot=stockage(), messages=[];
  const fournisseur={quotaRestant:async()=>100,envoyer:async m=>{messages.push(m);return {accepte:true};}};
  const s=creerService({depot,fournisseur,verifierEligibilite:async()=>true,horloge:()=>maintenant});
  await s.enregistrer(campagne('campagne',nombre));
  for (let jour=0;jour<nombre/100;jour++) {
   const lot=await s.executer();assert.equal(lot.acceptes,100,`jour ${jour+1}`);
   const verrouille=await s.executer();assert.equal(verrouille.acceptes,0);
   if(jour<nombre/100-1){assert.equal(verrouille.raison,'limite');assert.equal(verrouille.prochainEssai,maintenant+FENETRE);}else assert.equal(verrouille.raison,'termine');
   maintenant+=FENETRE;
  }
  assert.equal((await s.executer()).raison,'termine');
  assert.equal(messages.length,nombre);assert.equal(new Set(messages.map(m=>m.to)).size,nombre);
  assert.equal(new Set(messages.map(m=>m.texte)).size,1,'même message');
  console.log(nombre+' destinataires : 100 par période de 24 h, sans doublon : OK');
 }
 let maintenant=5000000000,quota=0;const depot=stockage(), envoyes=[];
 const s=creerService({depot,verifierEligibilite:async()=>true,horloge:()=>maintenant,fournisseur:{quotaRestant:async()=>quota,envoyer:async m=>{envoyes.push(m.to);return {accepte:true};}}});
 const c=campagne('partage',130);c.destinataires[0].autorise=false;
 assert.deepEqual(await s.enregistrer(c),{en_attente:129});
 assert.equal((await s.executer()).raison,'quota');assert.equal(envoyes.length,0);
 quota=100;const [a,b]=await Promise.all([s.executer(),s.executer()]);
 assert.equal(a.acceptes+b.acceptes,100,'limite partagée par les workers');
 assert.equal(new Set(envoyes).size,100);assert.equal(envoyes.includes('partage0@example.test'),false);
 maintenant+=FENETRE;assert.equal((await s.executer()).acceptes,29);
 await assert.rejects(s.enregistrer({...campagne('partage',1)}),/existante/);
 await assert.rejects(s.enregistrer({...campagne('nonconfirme',1),confirmee:false}),/non-confirmee/);
 await assert.rejects(s.enregistrer({...campagne('incomplet',1),listeComplete:false}),/incomplete/);
 const doublon=campagne('doublon',2);doublon.destinataires[1].email=doublon.destinataires[0].email.toUpperCase();
 await assert.rejects(s.enregistrer(doublon),/dupliquee/);
 const depotQuota=stockage();let reste=7, appeles=0;
 const limiteQuota=creerService({depot:depotQuota,horloge:()=>maintenant,verifierEligibilite:async()=>true,fournisseur:{quotaRestant:async()=>reste,envoyer:async()=>{reste--;appeles++;return {accepte:true};}}});
 await limiteQuota.enregistrer(campagne('quota-faible',20));const resultQuota=await limiteQuota.executer();
 assert.equal(resultQuota.acceptes,7);assert.equal(resultQuota.raison,'quota');assert.equal(appeles,7);
 const depotGlobal=stockage();const global=creerService({depot:depotGlobal,horloge:()=>maintenant,verifierEligibilite:async()=>true,fournisseur:{quotaRestant:async()=>100,envoyer:async()=>({accepte:true})}});
 await global.enregistrer(campagne('premiere',80));await global.enregistrer(campagne('seconde',80));
 assert.equal((await global.executer()).acceptes,100);assert.equal((await global.executer()).raison,'limite');
 maintenant+=FENETRE;assert.equal((await global.executer()).acceptes,60);
 const autre=stockage();let appels=0;
 const incertain=creerService({depot:autre,verifierEligibilite:async()=>true,horloge:()=>maintenant,fournisseur:{quotaRestant:async()=>100,envoyer:async()=>{appels++;throw Error('timeout');}}});
 await incertain.enregistrer(campagne('incertain',1));assert.equal((await incertain.executer()).inconnus,1);
 maintenant+=2*FENETRE;assert.equal((await incertain.executer()).raison,'verification_requise');assert.equal(appels,1,'ne pas renvoyer après résultat inconnu');
 const depotPanne=stockage();let tentatives=0;
 const panne=creerService({depot:depotPanne,verifierEligibilite:async()=>true,horloge:()=>maintenant,fournisseur:{quotaRestant:async()=>100,envoyer:async()=>{tentatives++;return {accepte:true};}}});
 await panne.enregistrer(campagne('panne',1));depotPanne.echouerFinalisation();await assert.rejects(panne.executer(),/stockage-indisponible/);
 maintenant+=2*FENETRE;assert.equal((await panne.executer()).raison,'verification_requise');assert.equal(tentatives,1,'réservation bloquée après panne');
 const depotPreference=stockage();let envoyesPreference=0;
 const preference=creerService({depot:depotPreference,horloge:()=>maintenant,verifierEligibilite:async()=>false,fournisseur:{quotaRestant:async()=>100,envoyer:async()=>{envoyesPreference++;return {accepte:true};}}});
 await preference.enregistrer(campagne('retrait-accord',1));assert.equal((await preference.executer()).ignores,1);assert.equal(envoyesPreference,0);
 const depotIncertitude=stockage();let envoyesIncertitude=0;
 const incertitude=creerService({depot:depotIncertitude,horloge:()=>maintenant,verifierEligibilite:async()=>{throw Error('lecture impossible');},fournisseur:{quotaRestant:async()=>100,envoyer:async()=>{envoyesIncertitude++;return {accepte:true};}}});
 await incertitude.enregistrer(campagne('lecture-impossible',1));assert.equal((await incertitude.executer()).inconnus,1);assert.equal(envoyesIncertitude,0);
 const mauvaisQuota=creerService({depot:stockage(),verifierEligibilite:async()=>true,horloge:()=>maintenant,fournisseur:{quotaRestant:async()=>NaN,envoyer:async()=>{throw Error('interdit');}}});
 await assert.rejects(mauvaisQuota.executer(),/quota-indisponible/);
 console.log('Quota, refus, concurrence, liste complète et pannes : OK (aucun réseau ni envoi).');
})().catch(e=>{console.error(e);process.exitCode=1;});
