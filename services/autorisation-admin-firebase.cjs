'use strict';
/* Composant serveur uniquement. N'accepte jamais d'UID ou de rôle du client.
 * auth est une instance Firebase Admin Auth configurée pour le projet voulu.
 * Les listes proviennent d'une configuration serveur revue, pas du client.
 * Aucun endpoint, SDK ou déploiement n'est inclus. */
function creerAutorisationAdmin({auth, uids, emails} = {}) {
  if (!auth || typeof auth.verifyIdToken !== 'function' || typeof auth.getUser !== 'function') throw new Error('auth-indisponible');
  if (!Array.isArray(uids) || !Array.isArray(emails) || (!uids.length && !emails.length)) throw new Error('liste-admin-absente');
  if (uids.some(v => typeof v !== 'string' || !v || v !== v.trim()) || emails.some(v => typeof v !== 'string' || !v || v !== v.trim() || v !== v.toLowerCase())) throw new Error('liste-admin-invalide');
  const comptes = new Set(uids), adresses = new Set(emails);
  return async function autoriser(contexte) {
    if (!contexte || typeof contexte.authorization !== 'string') return null;
    const correspondance = /^Bearer ([^\s]+)$/.exec(contexte.authorization);
    if (!correspondance || correspondance[1].length > 16384) return null;
    try {
      // checkRevoked=true vérifie également les jetons révoqués et comptes désactivés.
      const jeton = await auth.verifyIdToken(correspondance[1], true);
      if (!jeton || typeof jeton.uid !== 'string' || !jeton.uid || jeton.email_verified !== true || typeof jeton.email !== 'string') return null;
      const utilisateur = await auth.getUser(jeton.uid);
      if (!utilisateur || utilisateur.uid !== jeton.uid || utilisateur.disabled !== false || utilisateur.emailVerified !== true || typeof utilisateur.email !== 'string') return null;
      // Un changement d'adresse invalide les anciens jetons, même pour un UID admis.
      if (jeton.email.toLowerCase() !== utilisateur.email.toLowerCase()) return null;
      if (!comptes.has(utilisateur.uid) && !adresses.has(utilisateur.email.toLowerCase())) return null;
      return utilisateur.uid;
    } catch (_) {
      // Pas de divulgation du jeton, de l'identité ou des détails du fournisseur.
      return null;
    }
  };
}
module.exports = Object.freeze({creerAutorisationAdmin});
