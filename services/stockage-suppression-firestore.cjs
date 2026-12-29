'use strict';
/* Adaptateur serveur de préparation : ne pas déployer seul.
 * Prérequis impératifs : catalogue migré et fiable ; toutes les modifications
 * et publications passent par un serveur qui sérialise avec ce catalogue ;
 * anciennes écritures client et autres services privilégiés bloqués ; les ID
 * de vidéos retirées ne sont jamais réutilisés. Une repub. reçoit un nouvel ID.
 * Le SDK Admin contourne les règles. Pas d'endpoint ou d'activation ici. */
const {createHash} = require('node:crypto');
function cle(id) {
  if (typeof id !== 'string' || !id || id.length > 128 || id !== id.trim() || /[\u0000-\u001f\u007f]/.test(id)) throw new Error('video-invalide');
  return createHash('sha256').update(id,'utf8').digest('hex');
}
function creerStockage({db, horloge=Date.now}={}) {
  if (!db || typeof db.collection !== 'function' || typeof db.runTransaction !== 'function' || typeof horloge !== 'function') throw new Error('stockage-indisponible');
  return Object.freeze({
    transaction(operation) {
      if (typeof operation !== 'function') throw new Error('operation-invalide');
      return db.runTransaction(async t => {
        let videoChargee=null, demandeChargee=false, idLu=null, ecrit=false;
        const ref=(collection,id)=>db.collection(collection).doc(cle(id));
        const facade={
          async lireDemande(id) {
            if (demandeChargee || idLu !== null || ecrit) throw new Error('ordre-transaction-invalide');
            idLu=id;demandeChargee=true;
            const snap=await t.get(ref('tutoriel_suppressions',id));
            return snap.exists?snap.data():null;
          },
          async lireVideo(id) {
            if (!demandeChargee || id!==idLu || videoChargee!==null || ecrit) throw new Error('ordre-transaction-invalide');
            const snap=await t.get(ref('tutoriel_catalogue_prive',id));
            if (!snap.exists) return null;
            const v=snap.data();
            if (!v || v.id!==id || typeof v.at!=='string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v.at)) throw new Error('catalogue-invalide');
            const ms=Date.parse(v.at);
            if (!Number.isFinite(ms) || new Date(ms).toISOString()!==v.at) throw new Error('catalogue-invalide');
            if (v.publie !== true || v.retire !== false) return null;
            videoChargee={id:v.id,publie:true,retire:false,at:v.at};
            return {...videoChargee};
          },
          async ecrireDemande(d) {
            if (!videoChargee || ecrit || !d || d.videoId!==idLu) throw new Error('ordre-transaction-invalide');
            ecrit=true;
            t.set(ref('tutoriel_suppressions',idLu),d);
          },
          async retirerVideo(v) {
            if (!ecrit || !videoChargee || !v || v.id!==idLu || v.at!==videoChargee.at) throw new Error('ordre-transaction-invalide');
            const maintenant=horloge();
            if (!Number.isSafeInteger(maintenant) || maintenant < 0) throw new Error('horloge-invalide');
            const dernier=Date.parse(videoChargee.at);
            if (dernier > maintenant+300000) throw new Error('date-future');
            const millis=Math.max(maintenant,dernier+1);
            let at;
            try { at=new Date(millis).toISOString(); } catch (_) { throw new Error('horloge-invalide'); }
            if (at.length!==24) throw new Error('horloge-invalide');
            const retrait={type:'tutoriel',id:idLu,at,retire:1,publie:0,titre:'',url:''};
            // ID déterministe : l'événement ne peut jamais être émis deux fois.
            t.create(db.collection('publie').doc('retrait_quorum_'+cle(idLu)),retrait);
            t.update(ref('tutoriel_catalogue_prive',idLu),{publie:false,retire:true,at});
          }
        };
        return operation(facade);
      });
    }
  });
}
module.exports=Object.freeze({creerStockage});
