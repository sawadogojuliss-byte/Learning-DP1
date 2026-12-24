/* ============================================================
   Studyplan : client de l'API (backend Node + MongoDB)

   Deux rôles :
   1. StudyplanApi : connexion Google -> jetons, appels avec
      renouvellement automatique du jeton d'accès.
   2. Le pont Firestore : tant que la boîte (emplois partagés,
      messages) reste sur Firebase, les trois collections de
      l'élève (comptes, progressions, documents) sont servies par
      l'API à la place de Firestore. Le reste passe tel quel.

   Actif seulement si window.STUDYPLAN_API_URL est renseigné
   (config.js). Sinon rien ne change : Firebase reste utilisé.
   ============================================================ */
(function () {
    'use strict';

    var CLE_JETONS = 'studyPlanIB_apiJetons';
    var SONDAGE_MS = 20000;
    var jetons = lireJetons();
    var renouvellement = null;

    function lireJetons() {
        try { return JSON.parse(localStorage.getItem(CLE_JETONS) || 'null') || {}; } catch (e) { return {}; }
    }
    function ecrireJetons(t) {
        jetons = t || {};
        try {
            if (t && t.refreshToken) localStorage.setItem(CLE_JETONS, JSON.stringify({ accessToken: t.accessToken, refreshToken: t.refreshToken, finAcces: t.finAcces }));
            else localStorage.removeItem(CLE_JETONS);
        } catch (e) {}
    }
    function actif() { return !!window.STUDYPLAN_API_URL; }
    function base() { return String(window.STUDYPLAN_API_URL || '').replace(/\/+$/, ''); }

    function brut(methode, chemin, corps, jeton) {
        var entetes = { 'Accept': 'application/json' };
        if (corps !== undefined) entetes['Content-Type'] = 'application/json';
        if (jeton) entetes['Authorization'] = 'Bearer ' + jeton;
        return fetch(base() + chemin, {
            method: methode,
            headers: entetes,
            body: corps === undefined ? undefined : JSON.stringify(corps)
        }).then(function (rep) {
            if (rep.status === 204) return { status: 204, data: null };
            return rep.json().catch(function () { return {}; }).then(function (json) {
                if (!rep.ok) {
                    var e = new Error((json.error && json.error.message) || ('HTTP ' + rep.status));
                    e.status = rep.status;
                    e.code = json.error && json.error.code;
                    throw e;
                }
                return { status: rep.status, data: json.data };
            });
        });
    }

    function garder(session) {
        ecrireJetons({
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
            finAcces: Date.now() + (session.expiresInSec || 900) * 1000 - 30000
        });
        return session;
    }

    /* Un seul renouvellement à la fois : le jeton de renouvellement ne sert qu'une fois. */
    function renouveler() {
        if (!jetons.refreshToken) return Promise.reject(new Error('non connecté'));
        if (renouvellement) return renouvellement;
        renouvellement = brut('POST', '/auth/refresh', { refreshToken: jetons.refreshToken })
            .then(function (r) { return garder(r.data); })
            .catch(function (e) {
                if (e.status === 401 || e.status === 403) ecrireJetons(null);
                throw e;
            })
            .then(function (r) { renouvellement = null; return r; }, function (e) { renouvellement = null; throw e; });
        return renouvellement;
    }

    function jetonValide() {
        if (jetons.accessToken && jetons.finAcces && Date.now() < jetons.finAcces) return Promise.resolve(jetons.accessToken);
        return renouveler().then(function (s) { return s.accessToken; });
    }

    function appeler(methode, chemin, corps) {
        if (!actif()) return Promise.reject(new Error('API non configurée'));
        return jetonValide().then(function (jeton) {
            return brut(methode, chemin, corps, jeton).catch(function (e) {
                if (e.status !== 401) throw e;
                return renouveler().then(function (s) { return brut(methode, chemin, corps, s.accessToken); });
            });
        }).then(function (r) { return r.data; });
    }

    var Api = {
        actif: actif,
        connecte: function () { return actif() && !!jetons.refreshToken; },
        /* idToken : le jeton rendu par le bouton Google. */
        connexion: function (idToken) {
            if (!actif() || !idToken) return Promise.resolve(null);
            return brut('POST', '/auth/google', { idToken: idToken }).then(function (r) { return garder(r.data); });
        },
        /* Email + mot de passe : la session est ouverte par le backend seul (sans Google ni Firebase). */
        inscription: function (email, motDePasse, nom) {
            if (!actif()) return Promise.reject(new Error('API non configurée'));
            return brut('POST', '/auth/register', { email: email, password: motDePasse, name: nom || '' }).then(function (r) { return garder(r.data); });
        },
        connexionEmail: function (email, motDePasse) {
            if (!actif()) return Promise.reject(new Error('API non configurée'));
            return brut('POST', '/auth/login', { email: email, password: motDePasse }).then(function (r) { return garder(r.data); });
        },
        deconnexion: function () {
            var rt = jetons.refreshToken;
            ecrireJetons(null);
            if (!actif() || !rt) return Promise.resolve();
            return brut('POST', '/auth/logout', { refreshToken: rt }).catch(function () {});
        },
        moi: function () { return appeler('GET', '/me'); },
        etat: function () { return appeler('GET', '/me/state'); },
        sauverEtat: function (etat) { return appeler('PUT', '/me/state', etat); },
        profil: function (patch) { return appeler('PATCH', '/me/profile', patch); },
        synchroniser: function (since, changes) { return appeler('POST', '/me/sync', { since: since || 0, changes: changes || [] }); },
        documents: function () { return appeler('GET', '/me/documents'); },
        semaines: function () { return appeler('GET', '/me/weekplans'); },
        envoyerSemaine: function (semaine) { return appeler('POST', '/me/weekplans', semaine); },
        accuse: function (id) { return appeler('GET', '/me/weekplans/receipt/' + encodeURIComponent(id)); },
        messages: function () { return appeler('GET', '/me/messages'); },
        /* Un message part même sans compte ; connecté, il est rattaché à l'élève. */
        envoyerMessage: function (m) {
            if (!actif()) return Promise.reject(new Error('API non configurée'));
            if (jetons.refreshToken) return appeler('POST', '/messages', m);
            return brut('POST', '/messages', m).then(function (r) { return r.data; });
        },
        /* Équipe : toutes les pages d'une liste (messages ou semaines). */
        toutesPagesAdmin: function (chemin, params) {
            var sortie = [];
            function page(n) {
                var q = Object.keys(params || {}).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).concat(['limit=100', 'page=' + n]).join('&');
                return appeler('GET', chemin + '?' + q).then(function (r) {
                    var items = (r && r.items) || [];
                    sortie = sortie.concat(items);
                    var total = (r && r.total) || 0;
                    return items.length === 100 && sortie.length < total ? page(n + 1) : sortie;
                });
            }
            return page(1);
        },
        repondre: function (id, texte) { return appeler('POST', '/admin/messages/' + encodeURIComponent(id) + '/reply', { texte: texte }); },
        marquerLu: function (id) { return appeler('PATCH', '/admin/messages/' + encodeURIComponent(id) + '/read'); },
        contenu: function (type) { return appeler('GET', '/content' + (type ? '?type=' + encodeURIComponent(type) : '')); }
    };
    window.StudyplanApi = Api;

    /* ---------- Pont Firestore -> API ---------- */

    var ETAT_CHAMPS_VIDES = ['customEvents', 'exercices', 'memoirPlan', 'selectedActivities', 'devoirs', 'examens', 'cours', 'iaDocs'];

    function etatExiste(etat) {
        if (!etat || typeof etat !== 'object') return false;
        return Object.keys(etat).some(function (k) {
            var v = etat[k];
            if (ETAT_CHAMPS_VIDES.indexOf(k) !== -1) return Array.isArray(v) && v.length > 0;
            return v !== null && v !== undefined && v !== '' && !(typeof v === 'object' && !Object.keys(v).length);
        });
    }

    function instantiel(date) {
        return { toDate: function () { return date; }, toMillis: function () { return date.getTime(); } };
    }

    function cliche(existe, donnees) {
        return {
            exists: existe,
            id: 'moi',
            metadata: { hasPendingWrites: false, fromCache: false },
            data: function () { return existe ? donnees : undefined; }
        };
    }

    function empreinte(texte) {
        var h = 5381;
        for (var i = 0; i < texte.length; i++) h = ((h << 5) + h + texte.charCodeAt(i)) | 0;
        return String(h);
    }

    var pontProgressions = {
        get: function () {
            return Api.etat().then(function (etat) {
                if (!etatExiste(etat)) return cliche(false);
                var iaDocs = etat.iaDocs; delete etat.iaDocs;
                void iaDocs;
                return cliche(true, { progression: JSON.stringify(etat), progressionLe: instantiel(new Date(etat.savedAt || Date.now())) });
            });
        },
        set: function (donnees) {
            var etat = null;
            if (donnees && typeof donnees.progression === 'string') { try { etat = JSON.parse(donnees.progression); } catch (e) { etat = null; } }
            if (!etat) return Promise.resolve();
            delete etat.iaDocs;
            return Api.sauverEtat(etat).then(function () {});
        },
        onSnapshot: function (suite, erreur) {
            var dernier = '';
            var arrete = false;
            function tour() {
                if (arrete) return;
                if (document.hidden || !Api.connecte()) return;
                pontProgressions.get().then(function (snap) {
                    var texte = snap.exists ? snap.data().progression : '';
                    if (texte && empreinte(texte) !== dernier) {
                        var premier = dernier === '';
                        dernier = empreinte(texte);
                        /* Le premier passage pose la référence : l'appli a déjà lu cet état. */
                        if (!premier) suite(snap);
                    }
                }).catch(function (e) { if (erreur && e && e.status === 401) erreur(e); });
            }
            var minuteur = setInterval(tour, SONDAGE_MS);
            tour();
            return function () { arrete = true; clearInterval(minuteur); };
        }
    };

    var pontDocuments = {
        get: function () {
            return Api.documents().then(function (liste) {
                var docs = (liste || []).slice().reverse().map(function (d) {
                    return { nom: d.nom, texte: d.texte, quand: d.quand, type: d.type, taille: d.taille };
                });
                return cliche(docs.length > 0, { iaDocs: JSON.stringify(docs) });
            });
        },
        set: function (donnees) {
            if (!donnees || typeof donnees.iaDocs !== 'string') return Promise.resolve();
            var docs = [];
            try { docs = JSON.parse(donnees.iaDocs); } catch (e) { docs = []; }
            if (!Array.isArray(docs) || !docs.length) return Promise.resolve();
            return Api.sauverEtat({ iaDocs: docs }).then(function () {});
        }
    };

    var pontComptes = {
        get: function () {
            return Api.moi().then(function (u) {
                return cliche(true, { email: u.email, nom: u.name, googleNom: u.name, photo: u.picture, fournisseur: 'google', role: u.role });
            });
        },
        set: function (donnees) {
            var nom = donnees && typeof donnees.nom === 'string' ? donnees.nom.trim() : '';
            if (!nom) return Promise.resolve();
            return Api.profil({ userName: nom }).then(function () {});
        }
    };

    var PONTS = { progressions: pontProgressions, documents: pontDocuments, comptes: pontComptes };

    function refDoc(pont) {
        function garde(f) {
            return function () {
                if (!Api.connecte()) return Promise.reject(new Error('API : non connecté'));
                return f.apply(null, arguments);
            };
        }
        return {
            get: garde(pont.get),
            set: garde(pont.set),
            update: garde(function (d) { return pont.set(d); }),
            onSnapshot: function (a, b) { return pont.onSnapshot ? pont.onSnapshot(a, b) : function () {}; }
        };
    }

    /* Remplace firebase.firestore() par une version qui route les trois collections vers l'API. */
    Api.brancherFirestore = function (firebase) {
        if (!actif() || !firebase || !firebase.firestore || firebase.firestore.__pontApi) return;
        var original = firebase.firestore;
        function habille() {
            var db = original.apply(firebase, arguments);
            return new Proxy(db, {
                get: function (cible, nom) {
                    if (nom === 'collection') {
                        return function (chemin) {
                            var pont = PONTS[chemin];
                            if (!pont) return cible.collection(chemin);
                            return { doc: function () { return refDoc(pont); } };
                        };
                    }
                    var v = cible[nom];
                    return typeof v === 'function' ? v.bind(cible) : v;
                }
            });
        }
        Object.keys(original).forEach(function (k) { habille[k] = original[k]; });
        habille.__pontApi = true;
        firebase.firestore = habille;
    };
})();
