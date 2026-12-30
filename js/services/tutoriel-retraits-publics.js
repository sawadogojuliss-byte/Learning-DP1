/* Lecteur préparatoire des retraits publics de quorum. Non chargé par le site.
   Aucun résultat partiel en cas d'erreur. Les pages ne sont pas un instantané
   atomique : un retrait concurrent peut être manqué jusqu'au prochain scan.
   Ne pas activer avant stratégie de rattrapage et fermeture des anciens chemins. */
(function (root,factory) {
    if (typeof module==='object' && module.exports) module.exports=factory();
    else root.StudyplanTutorielRetraitsPublics=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function () {
    'use strict';
    function dateIso(s) {
        if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s))return false;
        var t=Date.parse(s);return Number.isFinite(t)&&new Date(t).toISOString()===s;
    }
    function idValide(s) { return typeof s==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(s); }
    function verifier(doc) {
        if(!doc || !idValide(doc.id) || typeof doc.data!=='function')throw new Error('retrait-invalide');
        var d=doc.data();
        if(!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).sort().join(',')!=='at,generation,id,publie,retire,titre,type,url'||
           d.type!=='tutoriel'||d.id!==doc.id||!dateIso(d.at)||d.publie!==0||d.retire!==1||d.titre!==''||d.url!==''||
           !Number.isSafeInteger(d.generation)||d.generation<1||d.generation>1000000)throw new Error('retrait-invalide');
        return {type:d.type,id:d.id,at:d.at,publie:d.publie,retire:d.retire,titre:d.titre,url:d.url,generation:d.generation};
    }
    async function charger(options) {
        options=options||{};
        var db=options.db,nom=options.collection,champ=options.champIdentifiant;
        if(!db||typeof db.collection!=='function'||typeof nom!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(nom)||!champ)throw new Error('configuration-invalide');
        var limite=options.taillePage===undefined?100:options.taillePage;
        if(!Number.isInteger(limite)||limite<1||limite>400)throw new Error('configuration-invalide');
        var resultats=[],deja=new Set(),dernier=null;
        for(;;){
            var q=db.collection(nom).orderBy(champ).limit(limite);
            if(dernier)q=q.startAfter(dernier);
            // Pas de résultat de cache Firestore interprété comme exhaustif.
            var snap=await q.get({source:'server'});
            if(!snap||!Array.isArray(snap.docs)||snap.docs.length>limite)throw new Error('lecture-invalide');
            for(var i=0;i<snap.docs.length;i++){
                var doc=snap.docs[i],item=verifier(doc);
                if(deja.has(item.id))throw new Error('retrait-duplique');
                deja.add(item.id);resultats.push(item);
                if(resultats.length>100000)throw new Error('trop-de-retraits');
            }
            if(snap.docs.length<limite)return resultats;
            var suite=snap.docs[snap.docs.length-1];
            if(!suite||!suite.id||(dernier&&suite.id===dernier.id))throw new Error('pagination-invalide');
            dernier=suite;
        }
    }
    function verifierCompatibilite(caches,retraits) {
        if(!Array.isArray(caches)||!Array.isArray(retraits))throw new Error('liste-invalide');
        var index=new Map();
        retraits.forEach(function (r) {
            if(!r||!idValide(r.id)||index.has(r.id))throw new Error('retrait-invalide');
            var valide=verifier({id:r.id,data:function () {return r;}});
            index.set(valide.id,valide);
        });
        caches.forEach(function (v) {
            if(!v||v.type!=='tutoriel'||!index.has(v.id))return;
            var r=index.get(v.id);
            if(!dateIso(v.at)||v.at>r.at||v.at===r.at&&(!v.retire||v.publie))throw new Error('cache-incompatible');
        });
        return caches.concat(retraits);
    }
    return Object.freeze({charger:charger,verifierCompatibilite:verifierCompatibilite});
});
