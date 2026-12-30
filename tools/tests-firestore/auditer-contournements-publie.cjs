'use strict';
// Audit uniquement sur émulateur : ne publie ni ne modifie les règles réelles.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {initializeTestEnvironment, assertSucceeds, assertFails} = require('@firebase/rules-unit-testing');
const {doc, setDoc, getDoc} = require('firebase/firestore');
(async () => {
  if (!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST || '')) throw Error('Émulateur local requis');
  if (!process.env.RULES_FILE) throw Error('Copie locale des règles requise');
  const env = await initializeTestEnvironment({projectId:'demo-audit-ancien-publie', firestore:{rules:fs.readFileSync(process.env.RULES_FILE,'utf8')}});
  try {
    const admin = env.authenticatedContext('116965022060639990571', {email_verified:true, firebase:{sign_in_provider:'google.com'}}).firestore();
    const eleve = env.authenticatedContext('eleve', {email_verified:true, firebase:{sign_in_provider:'google.com'}}).firestore();
    const invite = env.unauthenticatedContext().firestore();
    const base = {type:'tutoriel',id:'video-fictive',at:'2026-01-01T00:00:00.000Z'};
    const formes = [
      {...base,retire:1,publie:0},
      {...base,publie:0},
      {...base,publie:1,titre:'',url:''},
      {...base,publie:1,titre:'Publication',url:'https://youtu.be/abc123XYZ'}
    ];
    for (let i=0;i<formes.length;i++) {
      await assertSucceeds(setDoc(doc(admin,'publie','essai-'+i),formes[i]));
      await assertFails(setDoc(doc(eleve,'publie','eleve-'+i),formes[i]));
      await assertFails(setDoc(doc(invite,'publie','invite-'+i),formes[i]));
      await assertSucceeds(getDoc(doc(invite,'publie','essai-'+i)));
    }
    // Vérifie aussi l'effet des deux variantes sur les vrais lecteurs.
    function extraire(fichier, debut, fin) {
      const code=fs.readFileSync(fichier,'utf8'), a=code.indexOf(debut), b=code.indexOf(fin,a+debut.length);
      if (a<0 || b<0) throw Error('Lecteur introuvable');
      return code.slice(a,b);
    }
    const c={boiteQuestionDepuisDocument:x=>x,boiteEmploiDepuisDocument:x=>x,boiteReassemblerEmplois:x=>x,boiteFusionnerPersonnes:x=>x,boitePersonneDepuisMessage:()=>null,boiteNormaliser:x=>String(x||'')};
    vm.createContext(c);
    vm.runInContext(extraire('js/pages/tutoriel.js','function tutorielFusionner(items) {','\nfunction tutorielLireLocal()'),c);
    vm.runInContext(extraire('js/pages/boite.js','function boiteFusionner(items) {','\n/* Relit la boîte'),c);
    const ancien={...formes[3],at:'2025-01-01T00:00:00.000Z'};
    for (const variante of formes.slice(0,3)) {
      for (const liste of [[ancien,variante],[variante,ancien]]) {
        assert.equal(c.tutorielFusionner(liste)[0].at,variante.at);
        assert.equal(c.boiteFusionner(liste).tutoriels[0].at,variante.at);
      }
    }
    console.log('Audit fictif : retrait et versions masquantes acceptés pour un admin ; élèves et invités refusés.');
  } finally { await env.cleanup(); }
})().catch(e => {console.error(e);process.exitCode=1;});
