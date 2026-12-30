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
    // La première photographie et chaque mise à jour portent sur la requête
    // entière, pas sur des pages séparées. L'absence de connexion ou une donnée
    // invalide est signalée : ce module ne décide pas quoi afficher hors ligne.
    function suivre(options) {
        options=options||{};
        var db=options.db, nom=options.collection, notifier=options.notifier;
        if(!db||typeof db.collection!=='function'||typeof nom!=='string'||!/^[A-Za-z0-9_-]{1,100}$/.test(nom)||typeof notifier!=='function')throw new Error('configuration-invalide');
        var arrete=false, precedents=new Map(), ref=db.collection(nom);
        if(!ref||typeof ref.onSnapshot!=='function')throw new Error('configuration-invalide');
        function emettre(e) { if(!arrete)notifier(e); }
        var arreter=ref.onSnapshot({includeMetadataChanges:true},function (snap) {
            if(arrete)return;
            if(!snap||!snap.metadata||snap.metadata.fromCache!==false||snap.metadata.hasPendingWrites!==false) { emettre({statut:'indisponible'});return; }
            var liste;
            try {
                if(!Array.isArray(snap.docs)||snap.docs.length>100000)throw new Error('lecture-invalide');
                var vus=new Set(), nouveaux=new Map();liste=snap.docs.map(function (doc) {
                    var v=verifier(doc);
                    if(vus.has(v.id))throw new Error('retrait-duplique');
                    vus.add(v.id);nouveaux.set(v.id,JSON.stringify(v));return v;
                });
                // Un retrait ne doit jamais disparaître ou changer dans une
                // session, y compris après une reconnexion ou un accès privilégié.
                precedents.forEach(function (v,id) {
                    if(!nouveaux.has(id)||nouveaux.get(id)!==v)throw new Error('retrait-modifie');
                });
                precedents=nouveaux;
            } catch(e) { emettre({statut:'invalide'});return; }
            emettre({statut:'synchronise',retraits:liste});
        },function () { emettre({statut:'indisponible'}); });
        if(typeof arreter!=='function')throw new Error('abonnement-invalide');
        return function () { if(!arrete){arrete=true;arreter();} };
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
    return Object.freeze({charger:charger,suivre:suivre,verifierCompatibilite:verifierCompatibilite});
});
