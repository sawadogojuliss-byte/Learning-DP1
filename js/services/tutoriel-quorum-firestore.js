/* Client de préparation du quorum Firestore, non raccordé au site.
 * Les règles Firestore doivent appliquer toutes les garanties : ce code
 * navigateur n'est pas une barrière de sécurité. Ne pas activer avant migration,
 * blocage des anciennes écritures et validation des règles complètes. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.StudyplanTutorielQuorumFirestore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    function creerClient(options) {
        options = options || {};
        var db = options.db, auth = options.auth, noms = options.collections;
        if (!db || typeof db.collection !== 'function' || typeof db.runTransaction !== 'function' ||
            !auth || !noms || typeof options.serverTimestamp !== 'function') throw new Error('configuration-invalide');
        var requis = ['roles','videos','retraits','evenements','horloges'];
        if (Object.keys(noms).length !== requis.length || requis.some(function (k) {
            return typeof noms[k] !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(noms[k]);
        }) || new Set(requis.map(function (k) { return noms[k]; })).size !== requis.length) throw new Error('configuration-invalide');
        noms = Object.freeze(Object.assign({},noms));
        function session() {
            var u = auth.currentUser;
            if (!u || u.isAnonymous || typeof u.uid !== 'string' || !u.uid || u.uid.length > 128 || u.uid.indexOf('/') !== -1) throw new Error('connexion-requise');
            return u;
        }
        function identique(u) { if (session() !== u) throw new Error('session-modifiee'); }
        function verifierId(id) {
            // La correspondance aux anciens identifiants doit être auditée avant toute migration.
            if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new Error('identifiant-incompatible');
        }
        function dateIso(s) {
            if (typeof s !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)) return false;
            var t = Date.parse(s);
            return Number.isFinite(t) && new Date(t).toISOString() === s;
        }
        function ref(nom, id) { return db.collection(noms[nom]).doc(id); }
        function references(id, generation, uid) {
            var version = ref('videos',id).collection('generations').doc(String(generation));
            return {demande:version.collection('demande').doc('etat'),vote:version.collection('votes').doc(uid),
                retrait:ref('retraits',id),evenement:ref('evenements',id),horloge:ref('horloges',uid)};
        }
        async function lecture(tx, id, u, attendu) {
            identique(u);
            var lectures = await Promise.all([tx.get(ref('roles','etat')),tx.get(ref('videos',id))]);
            var r=lectures[0], v=lectures[1], role=r.exists?r.data():null, video=v.exists?v.data():null;
            if (!role || !Number.isSafeInteger(role.epoque) || role.epoque<1 || !role.actifs || role.actifs[u.uid]!==true) throw new Error('administrateur-indisponible');
            if (!video || !Number.isSafeInteger(video.generation) || video.generation<1 || video.generation>1000000 ||
                typeof video.titre!=='string' || !video.titre || !dateIso(video.versionAt)) throw new Error('catalogue-invalide');
            var e=role.epoque,g=video.generation,version='generation:'+g+';epoque:'+e;
            if (attendu!==undefined && attendu!==version) throw new Error('confirmation-perimee');
            var chemins=references(id,g,u.uid), etats=await Promise.all([tx.get(chemins.demande),tx.get(chemins.vote),tx.get(chemins.retrait)]);
            identique(u);
            var demande=etats[0].exists?etats[0].data():null, vote=etats[1].exists?etats[1].data():null, retrait=etats[2].exists?etats[2].data():null;
            if (demande && (!Number.isSafeInteger(demande.epoque) || demande.epoque<1 || demande.epoque>e || !Number.isInteger(demande.compteur) || demande.compteur<1 || demande.compteur>3)) throw new Error('demande-invalide');
            if (vote && (!Number.isSafeInteger(vote.epoque) || vote.epoque<1 || vote.epoque>e || vote.confirme!==true)) throw new Error('vote-invalide');
            var actuel=!!demande && demande.epoque===e, propre=!!vote && vote.epoque===e;
            if (propre&&!actuel) throw new Error('vote-sans-demande');
            if (retrait) {
                if (retrait.generation!==g || retrait.retire!==true || !demande || demande.compteur!==3) throw new Error('retrait-invalide');
                return {chemins:chemins,epoque:e,generation:g,version:version,versionAt:video.versionAt,titre:video.titre,statut:'supprimee',confirmations:3,aConfirme:propre};
            }
            if (actuel && demande.compteur===3) throw new Error('retrait-manquant');
            var n=actuel?demande.compteur:0;
            return {chemins:chemins,epoque:e,generation:g,version:version,versionAt:video.versionAt,titre:video.titre,statut:n?'en_attente':'aucune',confirmations:n,aConfirme:propre};
        }
        function resultat(x) { return {statut:x.statut,confirmations:x.confirmations,aConfirme:x.aConfirme,at:x.version,versionAt:x.versionAt,titre:x.titre}; }
        async function etatSuppression(id) {
            verifierId(id); var u=session();
            return db.runTransaction(async function (tx) { return resultat(await lecture(tx,id,u)); });
        }
        async function confirmerSuppression(requete) {
            if (!requete || requete.confirmation!==true) throw new Error('confirmation-requise');
            var id=requete.videoId;verifierId(id);
            if (typeof requete.atAttendu!=='string' || !/^generation:[1-9]\d{0,6};epoque:[1-9]\d{0,15}$/.test(requete.atAttendu)) throw new Error('version-invalide');
            var u=session();
            await ref('horloges',u.uid).set({at:options.serverTimestamp()});
            identique(u);
            return db.runTransaction(async function (tx) {
                var x=await lecture(tx,id,u,requete.atAttendu);
                if (x.statut==='supprimee' || x.aConfirme) return resultat(x);
                var h=await tx.get(x.chemins.horloge);
                if (!h.exists || !h.data().at || typeof h.data().at.toDate!=='function') throw new Error('horloge-indisponible');
                identique(u);
                var n=x.confirmations+1,date=h.data().at.toDate().toISOString();
                if (n===3 && date<=x.versionAt) throw new Error('version-date-future');
                tx.set(x.chemins.demande,{epoque:x.epoque,compteur:n});
                tx.set(x.chemins.vote,{epoque:x.epoque,confirme:true});
                if (n===3) {
                    tx.set(x.chemins.retrait,{generation:x.generation,retire:true});
                    tx.set(x.chemins.evenement,{generation:x.generation,type:'tutoriel',id:id,at:date,publie:0,retire:1,titre:'',url:''});
                }
                return resultat(Object.assign({},x,{statut:n===3?'supprimee':'en_attente',confirmations:n,aConfirme:true}));
            });
        }
        return Object.freeze({etatSuppression:etatSuppression,confirmerSuppression:confirmerSuppression});
    }
    return Object.freeze({creerClient:creerClient});
});
