'use strict';
/* Plan PUR non raccordé : l'appelant doit lire compteur, décor et catalogue
 * dans une même transaction puis créer le décor avec la publication et l'ordre.
 * L'exhaustivité du compteur doit avoir été vérifiée pendant une migration ;
 * ce module ne peut pas prouver son initialisation correcte. */
const {createHash}=require('node:crypto');
function planifier({id,compteur,existant}={}) {
 if(typeof id!=='string'||!id||id.length>128||id!==id.trim()||/[\u0000-\u001f\u007f]/.test(id)||id.startsWith('ordresection_'))throw Error('video-invalide');
 if(!compteur||compteur.schema!==1||!Number.isSafeInteger(compteur.prochain)||compteur.prochain<0||compteur.prochain>14400)throw Error('registre-invalide');
 if(existant!==null)throw Error('decor-deja-present-ou-inconnu');
 if(compteur.prochain===14400)throw Error('decors-epuises');
 const numero=compteur.prochain,cle=createHash('sha256').update(id,'utf8').digest('hex');
 return {cle,decor:{id,numero},prochain:numero+1};
}
module.exports=Object.freeze({planifier});
