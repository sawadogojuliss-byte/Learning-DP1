'use strict';
/* Inventaire serveur préparatoire, sans accès Firebase direct ni écriture.
 * La source doit être Firebase Authentication côté serveur, avec pagination
 * complète ; les données ne doivent jamais transiter par le navigateur.
 * Le résultat n'est pas une liste d'envoi : préférences, révocations et statut
 * actuel doivent encore être vérifiés par un service de confiance. */
function normaliserEmail(valeur) {
  if (typeof valeur !== 'string') return '';
  const adresse=valeur.trim().toLowerCase();
  return adresse.length<=254 && /^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@(gmail\.com|googlemail\.com)$/.test(adresse) ? adresse : '';
}
function uidValide(uid) {
  return typeof uid==='string' && uid.length>0 && uid.length<=128 && uid===uid.trim() && !/[\u0000-\u001f\u007f]/.test(uid);
}
function classifier(compte) {
  if (!compte || !uidValide(compte.uid)) throw new Error('compte-invalide');
  const uid=compte.uid;
  if (compte.disabled === true) return {uid,statut:'ignore',raison:'compte-desactive'};
  if (compte.disabled !== false || typeof compte.emailVerified !== 'boolean') return {uid,statut:'a_verifier',raison:'etat-compte-incomplet'};
  if (typeof compte.email !== 'string' || !compte.email.trim()) return {uid,statut:'a_verifier',raison:'adresse-absente'};
  const email=normaliserEmail(compte.email);
  if (!email) return {uid,statut:'ignore',raison:'adresse-non-gmail'};
  if (!compte.emailVerified) return {uid,statut:'a_verifier',raison:'adresse-non-verifiee'};
  if (!Array.isArray(compte.providerData)) return {uid,statut:'a_verifier',raison:'fournisseur-inconnu'};
  const google=compte.providerData.filter(p=>p && p.providerId==='google.com');
  if (!google.length) return {uid,statut:'ignore',raison:'connexion-google-absente'};
  if (!google.some(p=>normaliserEmail(p.email)===email)) return {uid,statut:'a_verifier',raison:'adresse-google-incertaine'};
  const derniereConnexion=compte.metadata && compte.metadata.lastSignInTime;
  if (typeof derniereConnexion!=='string' || !derniereConnexion.trim() || !Number.isFinite(Date.parse(derniereConnexion))) return {uid,statut:'a_verifier',raison:'connexion-anterieure-non-verifiable'};
  return {uid,statut:'eligible_inventaire',email};
}
async function inventorier(auth) {
  if (!auth || typeof auth.listUsers!=='function') throw new Error('source-auth-indisponible');
  const comptes=[],aVerifier=[],ignores={},uids=new Set(),emails=new Map(),jetons=new Set();
  let jeton;
  for (;;) {
    const page=await auth.listUsers(1000,jeton);
    if (!page || !Array.isArray(page.users)) throw new Error('page-auth-invalide');
    for (const compte of page.users) {
      const fiche=classifier(compte);
      if (uids.has(fiche.uid)) throw new Error('uid-auth-duplique');
      uids.add(fiche.uid);
      if (fiche.statut==='eligible_inventaire') {
        if (emails.has(fiche.email)) throw new Error('adresse-gmail-dupliquee');
        emails.set(fiche.email,fiche.uid);comptes.push({uid:fiche.uid,email:fiche.email});
      } else if (fiche.statut==='a_verifier') aVerifier.push({uid:fiche.uid,raison:fiche.raison});
      else ignores[fiche.raison]=(ignores[fiche.raison]||0)+1;
    }
    if (page.pageToken === undefined || page.pageToken === null || page.pageToken === '') break;
    if (typeof page.pageToken!=='string' || jetons.has(page.pageToken)) throw new Error('pagination-auth-invalide');
    jetons.add(page.pageToken);jeton=page.pageToken;
  }
  return {comptes,aVerifier,ignores,listeParcourue:true,pretPourEnvoi:false};
}
module.exports=Object.freeze({classifier,inventorier});
