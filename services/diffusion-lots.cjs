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
  function messageValide(m) {
    if (!m || typeof m !== 'object') throw new Error('message-invalide');
    return {sujet:verifierTexte(m.sujet,180,'message-invalide'),texte:verifierTexte(m.texte,100000,'message-invalide'),html:verifierTexte(m.html,400000,'message-invalide')};
  }
  async function enregistrer(campagne) {
    if (!campagne || campagne.listeComplete !== true || campagne.confirmee !== true || !Array.isArray(campagne.destinataires)) throw new Error('campagne-non-confirmee-ou-liste-incomplete');
    const id=verifierTexte(campagne.id,128,'campagne-invalide');
    if (id !== id.trim()) throw new Error('campagne-invalide');
    const type=campagne.type === undefined ? 'annonce' : campagne.type;
    const mode=campagne.mode === undefined ? 'commun' : campagne.mode;
    if (!['annonce','tutoriel','reponse','autre'].includes(type) || !['commun','personnalise','recontrole'].includes(mode)) throw new Error('type-ou-mode-invalide');
    // Les tutoriels doivent être recomposés après revérification des vues ;
    // une réponse privée ne doit jamais être diffusée à plusieurs personnes.
    if (type==='tutoriel' && mode!=='recontrole') throw new Error('recontrole-tutoriel-requis');
    if (type==='reponse' && mode!=='personnalise') throw new Error('reponse-individuelle-requise');
    if (mode==='recontrole' && typeof fournisseur.preparerMessage!=='function') throw new Error('composition-indisponible');
    const message=mode==='commun' ? messageValide(campagne) : null;
    const ids=new Set(), emails=new Set(), destinataires=[];
    campagne.destinataires.forEach(d=>{
      if (!d || typeof d.id !== 'string' || !d.id.trim() || d.id !== d.id.trim() || d.id.length > 128 || ids.has(d.id) || typeof d.autorise !== 'boolean') throw new Error('destinataire-invalide');
      ids.add(d.id);
      if (!d.autorise) return;
      const email=typeof d.email === 'string'?d.email.trim().toLowerCase():'';
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || emails.has(email)) throw new Error('adresse-invalide-ou-dupliquee');
      emails.add(email);
      const contenu=mode==='personnalise' ? messageValide(d.message) : null;
      destinataires.push({id:d.id,email,message:contenu,etat:'attente',tentativeLe:null});
    });
    if (type==='reponse' && destinataires.length!==1) throw new Error('reponse-individuelle-requise');
    const nouveau={id,type,mode,message,destinataires};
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
        if (!Array.isArray(c.destinataires) || !['annonce','tutoriel','reponse','autre'].includes(c.type)
            || !['commun','personnalise','recontrole'].includes(c.mode)
            || (c.type==='tutoriel' && c.mode!=='recontrole')
            || (c.type==='reponse' && (c.mode!=='personnalise' || c.destinataires.length!==1))) throw new Error('stockage-invalide');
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
          return {statut:'reserve',campagneId:c.id,type:c.type,mode:c.mode,destinataireId:d.id,email:d.email,message:c.mode==='commun'?copier(c.message):copier(d.message),tentativeLe:maintenant};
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
        const eligible=await verifierEligibilite({id:r.destinataireId,email:r.email,type:r.type});
        if (eligible === false) resultat='ignore';
        else if (eligible !== true) resultat='resultat_inconnu';
        else {
          // L'adaptateur serveur recompose après lecture fiable et actuelle des
          // vues ; null signifie qu'aucune vidéo ne reste à annoncer.
          const brut=r.mode==='recontrole' ? await fournisseur.preparerMessage({campagneId:r.campagneId,destinataireId:r.destinataireId,email:r.email,type:r.type}) : r.message;
          if (brut===null && r.mode==='recontrole') resultat='ignore';
          else {
            const m=messageValide(brut);
            const reponse=await fournisseur.envoyer({to:r.email,sujet:m.sujet,texte:m.texte,html:m.html});
            resultat=reponse && reponse.accepte===true?'accepte':reponse && reponse.refuse===true && reponse.certain===true?'refuse':'resultat_inconnu';
          }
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
