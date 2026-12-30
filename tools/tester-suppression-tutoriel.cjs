'use strict';
const assert = require('node:assert/strict');
const {creerService} = require('../services/suppression-tutoriel.cjs');
function fauxStockage() {
  let etat = {video:{id:'v1',publie:true,retire:false,at:'v1-date'},demande:null,retraits:0};
  let queue = Promise.resolve(), echouer=false;
  return {
    lire:()=>structuredClone(etat), echouer:()=>{echouer=true;},
    transaction(fn) {
      const t=queue.then(async()=>{
        const brouillon=structuredClone(etat);
        const tx={
          async lireDemande(id){return id==='v1'?structuredClone(brouillon.demande):null;},
          async lireVideo(id){return id==='v1'?structuredClone(brouillon.video):null;},
          async ecrireDemande(d){brouillon.demande=structuredClone(d);},
          async retirerVideo(){if(echouer){echouer=false;throw new Error('echec-retrait');}brouillon.video.retire=true;brouillon.retraits++;}
        };
        const resultat=await fn(tx);etat=brouillon;return resultat;
      });
      queue=t.catch(()=>{});return t;
    }
  };
}
(async()=>{
 const stockage=fauxStockage();
 const s=creerService({stockage,autoriser:async contexte=>contexte && contexte.estAdmin===true?contexte.uid:null});
 const demande=(uid,confirmation=true)=>s.confirmer({videoId:'v1',atAttendu:'v1-date',confirmation,contexte:{uid,estAdmin:true}});
 await assert.rejects(demande('a',false),/confirmation-requise/);
 await assert.rejects(s.confirmer({videoId:'v1',atAttendu:'ancienne',confirmation:true,contexte:{uid:'a',estAdmin:true}}),/version-perimee/);
 await assert.rejects(s.confirmer({videoId:'v1',atAttendu:'v1-date',confirmation:true,contexte:{uid:'a',estAdmin:false}}),/admin-requis/);
 assert.equal(stockage.lire().demande,null);
 assert.deepEqual(await demande('a'),{statut:'en_attente',confirmations:1,dejaConfirme:false});
 assert.deepEqual(await demande('a'),{statut:'en_attente',confirmations:1,dejaConfirme:true});
 assert.equal(stockage.lire().video.retire,false);
 assert.deepEqual(await demande('b'),{statut:'en_attente',confirmations:2,dejaConfirme:false});
 stockage.echouer();await assert.rejects(demande('c'),/echec-retrait/);
 assert.equal(stockage.lire().demande.confirmations.length,2,'rollback en cas d’échec du retrait');
 assert.equal(stockage.lire().video.retire,false);
 const [troisieme,simultanee] = await Promise.all([demande('c'),demande('d')]);
 assert.equal(troisieme.statut,'supprimee');assert.equal(simultanee.statut,'supprimee');
 assert.equal(stockage.lire().retraits,1,'un seul retrait atomique');
 assert.equal(stockage.lire().demande.confirmations.length,3);
 assert.deepEqual(await demande('a'),{statut:'supprimee',confirmations:3,dejaConfirme:true});
 await assert.rejects(s.confirmer({videoId:'absente',atAttendu:'v1-date',confirmation:true,contexte:{uid:'a',estAdmin:true}}),/video-indisponible/);
 assert.throws(()=>creerService({}),/indisponible/);
 const autre=fauxStockage();
 const concurrent=creerService({stockage:autre,autoriser:async ctx=>ctx.uid});
 const votes=await Promise.all(['x','x','y','z','z'].map(uid=>concurrent.confirmer({videoId:'v1',atAttendu:'v1-date',confirmation:true,contexte:{uid}})));
 assert.equal(autre.lire().retraits,1);
 assert.equal(new Set(autre.lire().demande.confirmations).size,3);
 assert.equal(votes.filter(v=>v.statut==='supprimee').length,2);
 let ecrit=false;
 const corrompu=creerService({autoriser:async()=> 'admin',stockage:{transaction:fn=>fn({lireDemande:async()=>({videoId:'v1',statut:'en_attente',confirmations:['x','x']}),lireVideo:async()=>({id:'v1',publie:true,retire:false,at:'v1-date'}),ecrireDemande:async()=>{ecrit=true;},retirerVideo:async()=>{ecrit=true;}})}});
 await assert.rejects(corrompu.confirmer({videoId:'v1',atAttendu:'v1-date',confirmation:true}),/demande-invalide/);assert.equal(ecrit,false);
 console.log('Suppression : confirmation, admin, quorum distinct, répétitions, concurrence et rollback : OK (stockage simulé).');
})().catch(e=>{console.error(e);process.exitCode=1;});
