'use strict';
/* Moteur de diffusion générique, sans fournisseur ou stockage réels.
 * Ne pas exposer directement au navigateur : la confirmation admin, la
 * source exhaustive et les préférences doivent être vérifiées côté serveur.
 * depot.transaction(callback) doit être atomique/sérialisable entre tous les
 * workers du compte expéditeur et exécuter callback(etat) sur un état durable :
 * {campagnes:[]}. Un résultat ambigu ou une réservation abandonnée n'est jamais
 * renvoyé automatiquement. Les contenus et destinataires restent privés. */
const LIMITE = 100;
const FENETRE = 24 * 60 * 60 * 1000;
function instant(valeur) {
  if (!Number.isSafeInteger(valeur) || valeur < 0) throw new Error('horloge-invalide');
  return valeur;
}
function copier(x) { return JSON.parse(JSON.stringify(x)); }
function verifierTexte(x, max, erreur) {
  if (typeof x !== 'string' || !x.trim() || x.length > max) throw new Error(erreur);
  return x;
}
function creerService({depot, fournisseur, verifierEligibilite, horloge} = {}) {
  if (!depot || typeof depot.transaction !== 'function' || !fournisseur || typeof fournisseur.quotaRestant !== 'function'
      || typeof fournisseur.envoyer !== 'function' || typeof verifierEligibilite !== 'function' || typeof horloge !== 'function') throw new Error('service-indisponible');
  async function enregistrer(campagne) {
    if (!campagne || campagne.listeComplete !== true || campagne.confirmee !== true || !Array.isArray(campagne.destinataires)) throw new Error('campagne-non-confirmee-ou-liste-incomplete');
    const id=verifierTexte(campagne.id,128,'campagne-invalide');
    if (id !== id.trim()) throw new Error('campagne-invalide');
    const sujet=verifierTexte(campagne.sujet,180,'message-invalide');
    const texte=verifierTexte(campagne.texte,100000,'message-invalide');
    const html=verifierTexte(campagne.html,400000,'message-invalide');
    const ids=new Set(), emails=new Set(), destinataires=[];
    campagne.destinataires.forEach(d=>{
      if (!d || typeof d.id !== 'string' || !d.id.trim() || d.id !== d.id.trim() || d.id.length > 128 || ids.has(d.id) || typeof d.autorise !== 'boolean') throw new Error('destinataire-invalide');
      ids.add(d.id);
      if (!d.autorise) return;
      const email=typeof d.email === 'string'?d.email.trim().toLowerCase():'';
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || emails.has(email)) throw new Error('adresse-invalide-ou-dupliquee');
      emails.add(email);
      destinataires.push({id:d.id,email,etat:'attente',tentativeLe:null});
    });
    const nouveau={id,sujet,texte,html,destinataires};
    return depot.transaction(etat=>{
      if (!etat || !Array.isArray(etat.campagnes)) throw new Error('stockage-invalide');
      if (etat.campagnes.some(c=>c.id === id)) throw new Error('campagne-existante');
      etat.campagnes.push(copier(nouveau));
      return {en_attente:destinataires.length};
    });
  }
  async function reserver(maintenant) {
    return depot.transaction(etat=>{
      if (!etat || !Array.isArray(etat.campagnes)) throw new Error('stockage-invalide');
      const tentatives=[]; let enAttente=false, aVerifier=false;
      for (const c of etat.campagnes) {
        if (!Array.isArray(c.destinataires)) throw new Error('stockage-invalide');
        for (const d of c.destinataires) {
          if (!['attente','reserve','accepte','refuse','resultat_inconnu','ignore'].includes(d.etat)) throw new Error('stockage-invalide');
          if (d.etat !== 'attente') {
            if (d.etat !== 'accepte' && d.etat !== 'ignore') aVerifier=true;
            instant(d.tentativeLe);
            if (d.tentativeLe > maintenant - FENETRE) tentatives.push(d.tentativeLe);
          } else {
            if (d.tentativeLe !== null) throw new Error('stockage-invalide');
            enAttente=true;
          }
        }
      }
      if (!enAttente) return {statut:aVerifier?'verification_requise':'termine'};
      if (tentatives.length >= LIMITE) return {statut:'limite',prochainEssai:Math.min(...tentatives)+FENETRE};
      for (const c of etat.campagnes) {
        const d=c.destinataires.find(x=>x.etat==='attente');
        if (d) {
          d.etat='reserve';d.tentativeLe=maintenant;
          return {statut:'reserve',campagneId:c.id,destinataireId:d.id,email:d.email,sujet:c.sujet,texte:c.texte,html:c.html,tentativeLe:maintenant};
        }
      }
      return {statut:'termine'};
    });
  }
  async function terminer(reservation, resultat) {
    return depot.transaction(etat=>{
      if (!etat || !Array.isArray(etat.campagnes)) throw new Error('stockage-invalide');
      const c=etat.campagnes.find(x=>x.id===reservation.campagneId);
      const d=c && Array.isArray(c.destinataires) && c.destinataires.find(x=>x.id===reservation.destinataireId);
      if (!d || d.etat!=='reserve' || d.tentativeLe!==reservation.tentativeLe) throw new Error('reservation-invalide');
      d.etat=resultat;
    });
  }
  async function executer() {
    const bilan={acceptes:0,refuses:0,inconnus:0,ignores:0,raison:'',prochainEssai:null};
    for (let i=0;i<LIMITE;i++) {
      const quota=await fournisseur.quotaRestant();
      if (!Number.isInteger(quota) || quota < 0) throw new Error('quota-indisponible');
      if (quota===0) {bilan.raison='quota';return bilan;}
      const r=await reserver(instant(horloge()));
      if (r.statut!=='reserve') {bilan.raison=r.statut;bilan.prochainEssai=r.prochainEssai||null;return bilan;}
      let resultat;
      try {
        // La préférence peut avoir changé depuis la création de la campagne.
        // Une réponse incertaine interrompt ce destinataire sans envoi.
        const eligible=await verifierEligibilite({id:r.destinataireId,email:r.email});
        if (eligible === false) resultat='ignore';
        else if (eligible !== true) resultat='resultat_inconnu';
        else {
          const reponse=await fournisseur.envoyer({to:r.email,sujet:r.sujet,texte:r.texte,html:r.html});
          resultat=reponse && reponse.accepte===true?'accepte':reponse && reponse.refuse===true && reponse.certain===true?'refuse':'resultat_inconnu';
        }
      } catch (_) { resultat='resultat_inconnu'; }
      // Si ce stockage échoue ou si le worker s'arrête, la réservation reste
      // bloquée pour vérification humaine, jamais remise en attente aveuglément.
      await terminer(r,resultat);
      if (resultat==='accepte') bilan.acceptes++;
      else if (resultat==='refuse') bilan.refuses++;
      else if (resultat==='ignore') bilan.ignores++;
      else bilan.inconnus++;
    }
    bilan.raison='lot';return bilan;
  }
  return Object.freeze({enregistrer,executer});
}
module.exports=Object.freeze({creerService,LIMITE,FENETRE});
