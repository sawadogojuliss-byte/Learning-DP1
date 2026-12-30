/* Raccord préparatoire, non inséré dans la page et non activé en production. */
(function (root,factory) {
    if (typeof module==='object' && module.exports) module.exports=factory();
    else root.StudyplanTutorielQuorumRaccord=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function () {
    'use strict';
    async function monter(options) {
        options=options||{};
        var conteneur=options.conteneur,videos=options.videos,client=options.client,ui=options.interfaceSuppression;
        if(!conteneur||!Array.isArray(videos)||!client||typeof client.etatSuppression!=='function'||typeof client.confirmerSuppression!=='function'||!ui||typeof ui.monter!=='function')throw new Error('interface-indisponible');
        var vus=new Set();
        videos.forEach(function (v) {
            if(!v||typeof v.id!=='string'||!v.id||vus.has(v.id)||typeof v.titre!=='string'||!v.titre||typeof v.at!=='string'||!v.at)throw new Error('catalogue-invalide');
            vus.add(v.id);
        });
        var etats=await Promise.all(videos.map(function (v) {return client.etatSuppression(v.id);}));
        var elements=videos.map(function (v,i) {
            var e=etats[i];
            if(!e||!['aucune','en_attente','supprimee'].includes(e.statut)||!Number.isInteger(e.confirmations)||typeof e.aConfirme!=='boolean'||typeof e.at!=='string')throw new Error('etat-invalide');
            // La date et le titre affichés doivent correspondre à l'index fiable.
            // La version signale aussi tout changement de génération ou de rôles.
            if(e.statut==='supprimee'||e.versionAt!==v.at||e.titre!==v.titre)throw new Error('catalogue-perime');
            return {id:v.id,titre:e.titre,at:e.at,suppression:{statut:e.statut,confirmations:e.confirmations,aConfirme:e.aConfirme}};
        });
        return ui.monter(conteneur,elements,function (demande) {return client.confirmerSuppression(demande);});
    }
    return Object.freeze({monter:monter});
});
