'use strict';
/* Service de confiance indépendant de Firestore.
   autoriser(contexte) doit vérifier une identité authentifiée côté serveur et
   retourner son UID d'admin, ou null. Ne jamais utiliser un UID fourni par le
   navigateur comme identité. stockage.transaction(f) doit exécuter f dans une
   transaction sérialisable et atomique ; ses méthodes sont documentées ci-dessous.
   Aucun accès réseau ni adaptateur réel n'est inclus. */
const QUORUM = 3;
function identifiant(valeur, erreur) {
  if (typeof valeur !== 'string' || valeur.length < 1 || valeur.length > 128 || valeur.trim() !== valeur || /[\u0000-\u001f\u007f]/.test(valeur)) throw new Error(erreur);
  return valeur;
}
function validerDemande(demande, videoId) {
  if (!demande || demande.videoId !== videoId || !Array.isArray(demande.confirmations)
      || !['en_attente','supprimee'].includes(demande.statut)) throw new Error('demande-invalide');
  demande.confirmations.forEach(uid => identifiant(uid,'demande-invalide'));
  if (new Set(demande.confirmations).size !== demande.confirmations.length
      || (demande.statut === 'en_attente' && (demande.confirmations.length < 1 || demande.confirmations.length >= QUORUM))
      || (demande.statut === 'supprimee' && demande.confirmations.length !== QUORUM)) throw new Error('demande-invalide');
}
function creerService({autoriser, stockage} = {}) {
  if (typeof autoriser !== 'function' || !stockage || typeof stockage.transaction !== 'function') throw new Error('service-indisponible');
  async function confirmer({contexte, videoId, confirmation, atAttendu} = {}) {
    // L'interface confirme explicitement avant l'appel ; l'autorisation réelle
    // et l'identité proviennent exclusivement du service d'authentification.
    identifiant(videoId,'video-invalide');
    if (confirmation !== true) throw new Error('confirmation-requise');
    if (typeof atAttendu !== 'string' || !atAttendu || atAttendu.length > 50) throw new Error('version-requise');
    const uid = await autoriser(contexte);
    if (!uid) throw new Error('admin-requis');
    identifiant(uid,'identite-admin-invalide');
    return stockage.transaction(async tx => {
      // Toutes les lectures précèdent les écritures pour les transactions Firestore.
      const ancienne = await tx.lireDemande(videoId);
      if (ancienne) {
        validerDemande(ancienne,videoId);
        if (ancienne.statut === 'supprimee') return {statut:'supprimee',confirmations:QUORUM,dejaConfirme:ancienne.confirmations.includes(uid)};
      }
      const video = await tx.lireVideo(videoId);
      if (!video || video.id !== videoId || video.publie !== true || video.retire !== false) throw new Error('video-indisponible');
      if (video.at !== atAttendu) throw new Error('version-perimee');
      const confirmations = ancienne ? ancienne.confirmations.slice() : [];
      if (confirmations.includes(uid)) return {statut:'en_attente',confirmations:confirmations.length,dejaConfirme:true};
      confirmations.push(uid);
      const suppression = confirmations.length === QUORUM;
      const prochaine = {videoId,statut:suppression?'supprimee':'en_attente',confirmations};
      // L'écriture du quorum ET le retrait doivent réussir ou échouer ensemble.
      await tx.ecrireDemande(prochaine);
      if (suppression) await tx.retirerVideo(video);
      return {statut:prochaine.statut,confirmations:confirmations.length,dejaConfirme:false};
    });
  }
  return Object.freeze({confirmer});
}
module.exports = Object.freeze({creerService,QUORUM});
