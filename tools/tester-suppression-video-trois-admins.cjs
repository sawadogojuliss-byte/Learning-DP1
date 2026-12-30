'use strict';
/* Suppression d'un tutoriel : confirmation explicite puis trois comptes
   administrateurs distincts. Firestore est simulé (transaction atomique avec
   rollback) : ce test vérifie le client de production, pas les règles réelles
   (celles-ci se testent avec l'émulateur Firebase). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fauxFirestore() {
    let stock = {demandes_suppression_tutoriels: {}, publie: {}};
    let queue = Promise.resolve();
    let compteurDocs = 0;
    const db = {
        __failRetrait: false,
        __stock: () => structuredClone(stock),
        collection(nom) {
            return {
                doc(id) {
                    const docId = id || ('doc' + (++compteurDocs));
                    return {
                        __collection: nom, id: docId,
                        get() {
                            const data = stock[nom] && stock[nom][docId];
                            return Promise.resolve({exists: !!data, data: () => data ? structuredClone(data) : undefined});
                        }
                    };
                },
                get() {
                    const docs = Object.keys(stock[nom] || {}).map(id => ({
                        id, data: () => structuredClone(stock[nom][id])
                    }));
                    return Promise.resolve({forEach: f => docs.forEach(f), docs});
                }
            };
        },
        runTransaction(fn) {
            const t = queue.then(async () => {
                const brouillon = structuredClone(stock);
                const tx = {
                    get(ref) {
                        const data = brouillon[ref.__collection] && brouillon[ref.__collection][ref.id];
                        return Promise.resolve({exists: !!data, data: () => data ? structuredClone(data) : undefined});
                    },
                    set(ref, data) {
                        if (db.__failRetrait && ref.__collection === 'publie') {
                            db.__failRetrait = false;
                            throw new Error('echec-retrait-simule');
                        }
                        brouillon[ref.__collection] = brouillon[ref.__collection] || {};
                        brouillon[ref.__collection][ref.id] = structuredClone(data);
                    }
                };
                const resultat = await fn(tx);
                stock = brouillon;
                return resultat;
            });
            queue = t.catch(() => {});
            return t;
        }
    };
    return db;
}

const db = fauxFirestore();
let admin = true;
let utilisateur = {uid: 'uidA'};
let courriels = [];
let capture = null;

function fauxElement() {
    return {
        value: '', style: {}, textContent: '', innerHTML: '', isConnected: true,
        setAttribute() {}, appendChild() {}, remove() {}, scrollIntoView() {},
        querySelectorAll() { return []; },
        classList: {toggle() {}, add() {}, remove() {}, contains() { return false; }}
    };
}
const elements = {};
['tutorielSection','tutorielTitre','tutorielLien','tutorielChoisir','tutorielPublier','tutorielInsertion','tutorielManque','tutorielStatut','tutorielListe','tutorielVide','tutorielSections','tutorielCompose','panelTutoriel','menuTutoriel','tutorielFichierNom','tutorielApercu'].forEach(id => { elements[id] = fauxElement(); });

const c = {
    console, Promise, Date, URL, setTimeout, clearTimeout, structuredClone,
    document: {
        addEventListener: function () {},
        getElementById(id) { return elements[id] || null; },
        createElement() { return fauxElement(); }
    },
    localStorage: {__d: {}, getItem(k) { return this.__d[k] || null; }, setItem(k, v) { this.__d[k] = v; }},
    boiteEstAdmin() { return admin; },
    boiteFirebasePret() { return Promise.resolve(utilisateur); },
    boiteSession() { return {email: utilisateur && utilisateur.email || '', sub: 'sub'}; },
    boiteLireBoite: undefined,
    boiteEcrireBoite() { return Promise.resolve(true); },
    boiteFetch() { return Promise.reject(new Error('hors-ligne')); },
    boiteListesCache: null,
    boiteUrlScript() { return Promise.resolve('https://script.google.com/macros/s/faux/exec'); },
    boiteSecretMail() { return Promise.resolve('secret-fictif'); },
    boiteMailAccepte(data, nonce) { return !!data && String(data.id || '') === String(nonce); },
    BOITE_ADMINS_EMAIL: ['a@exemple.fr', 'b@exemple.fr', 'c@exemple.fr', 'd@exemple.fr'],
    BOITE_PUBLIE: 'publie',
    firebase: Object.assign(function () { return db; }, {
        firestore: Object.assign(function () { return db; }, {
            FieldValue: {serverTimestamp: () => ({__heureServeur: true})}
        })
    }),
    fetch(url, options) {
        if (String(url).indexOf('script.google.com') !== -1) {
            const charge = JSON.parse(options.body);
            courriels.push(charge);
            return Promise.resolve({ok: true, json: () => Promise.resolve({id: charge.nonce})});
        }
        return Promise.resolve({ok: true, json: () => Promise.resolve({tutoriels: []})});
    },
    StudyplanTutorielSuppressionAdmin: {
        monter(conteneur, videos, confirmer) {
            capture = {videos, confirmer};
            return {detruire() {}};
        }
    }
};
c.window = c;
c.window.requestIdleCallback = function () {};
const carte = fauxElement();
const bouton = {closest: () => carte, parentNode: carte, getAttribute: () => 'v1'};

vm.createContext(c);
vm.runInContext(fs.readFileSync('js/pages/tutoriel.js', 'utf8'), c);
const flush = () => new Promise(r => setImmediate(r));
const video = {type: 'tutoriel', id: 'v1', at: '2026-01-01T00:00:00.000Z', titre: 'Vidéo test', section: 'Planning', url: 'https://youtu.be/abc123XYZ', publie: 1};
const propre = o => JSON.parse(JSON.stringify(o));
function egalProfond(actuel, attendu, message) { assert.deepEqual(propre(actuel), attendu, message); }
function demandeConfirmer() {
    return {videoId: 'v1', confirmation: true, atAttendu: video.at};
}
function passeAdmin(uid, email) {
    utilisateur = {uid, email};
}

(async () => {
    c.tutorielMemoriser([video]);
    assert.ok(c.tutorielPublies(c.tutorielListe).some(v => v.id === 'v1'));

    /* Administrateur A : clic, vérification, puis confirmation explicite. */
    passeAdmin('uidA', 'a@exemple.fr');
    await c.tutorielRetirer('v1', bouton);
    await flush();
        assert.ok(capture, 'le panneau de confirmation doit être monté');
    egalProfond(capture.videos[0].suppression, {statut: 'aucune', confirmations: 0, aConfirme: false});
    await assert.rejects(capture.confirmer({videoId: 'v1', confirmation: false, atAttendu: video.at}), /confirmation-invalide/);
    await assert.rejects(capture.confirmer({videoId: 'v1', confirmation: true, atAttendu: 'ancienne-version'}), /confirmation-invalide/);
    egalProfond(db.__stock().demandes_suppression_tutoriels, {}, 'aucun vote sans confirmation explicite');
    egalProfond(await capture.confirmer(demandeConfirmer()), {statut: 'en_attente', confirmations: 1, aConfirme: true});
    await flush();
    let stock = db.__stock();
    assert.equal(stock.demandes_suppression_tutoriels.v1.compteur, 1);
    assert.equal(stock.demandes_suppression_tutoriels.v1.statut, 'en_attente');
    egalProfond(Object.keys(stock.demandes_suppression_tutoriels.v1).sort(),
        ['compteur', 'videoAt', 'videoId', 'votes', 'titre', 'premierVoteAt', 'misAJourLe', 'statut'].sort());
    egalProfond(Object.keys(stock.publie), [], 'la vidéo n’est pas retirée au premier vote');
    assert.ok(c.tutorielPublies(c.tutorielListe).some(v => v.id === 'v1'), 'la vidéo reste visible à 1 sur 3');
    egalProfond(courriels.map(m => m.to).sort(), ['b@exemple.fr', 'c@exemple.fr', 'd@exemple.fr'],
        'les trois autres administrateurs reçoivent la demande de confirmation');
    assert.match(courriels[0].subject, /1 sur 3/);

    /* Le même compte ne compte qu'une fois. */
    egalProfond(await capture.confirmer(demandeConfirmer()), {statut: 'en_attente', confirmations: 1, aConfirme: true});
    assert.equal(Object.keys(db.__stock().demandes_suppression_tutoriels.v1.votes).length, 1);

    /* Administrateur B : deuxième vote distinct. */
    passeAdmin('uidB', 'b@exemple.fr');
    egalProfond(await c.tutorielSuppressionEtat(video), {statut: 'en_attente', confirmations: 1, aConfirme: false});
    const nbCourriels = courriels.length;
    egalProfond(await capture.confirmer(demandeConfirmer()), {statut: 'en_attente', confirmations: 2, aConfirme: true});
    egalProfond(Object.keys(db.__stock().publie), [], 'la vidéo n’est pas retirée à 2 sur 3');
    assert.ok(c.tutorielPublies(c.tutorielListe).some(v => v.id === 'v1'));
    assert.equal(courriels.length, nbCourriels, 'pas de nouveau mail au deuxième vote');

    /* Un non-administrateur ne peut ni ouvrir ni voter. */
    admin = false;
    await assert.rejects(c.tutorielSuppressionConfirmer(video, demandeConfirmer()), /admin/);
    assert.equal(Object.keys(db.__stock().demandes_suppression_tutoriels.v1.votes).length, 2);
    admin = true;

    /* Administrateur C : le troisième vote doit retirer dans la même
       transaction. Si le retrait échoue, le vote est annulé aussi. */
    passeAdmin('uidC', 'c@exemple.fr');
    db.__failRetrait = true;
    await assert.rejects(capture.confirmer(demandeConfirmer()), /echec-retrait-simule/);
    stock = db.__stock();
    assert.equal(stock.demandes_suppression_tutoriels.v1.compteur, 2, 'rollback : le vote ne reste pas enregistré');
    egalProfond(Object.keys(stock.publie), []);
    egalProfond(await capture.confirmer(demandeConfirmer()), {statut: 'supprimee', confirmations: 3, aConfirme: true});
    await flush();
    stock = db.__stock();
    assert.equal(stock.demandes_suppression_tutoriels.v1.statut, 'supprimee');
    assert.equal(stock.demandes_suppression_tutoriels.v1.compteur, 3);
    egalProfond(Object.keys(stock.demandes_suppression_tutoriels.v1.votes).sort(), ['uidA', 'uidB', 'uidC']);
    const retraits = Object.values(stock.publie);
    assert.equal(retraits.length, 1, 'un seul événement de retrait');
    egalProfond(Object.keys(retraits[0]).sort(), ['at', 'id', 'publie', 'retire', 'titre', 'type', 'url'].sort());
    assert.equal(retraits[0].retire, 1);
    assert.equal(retraits[0].publie, 0);
    assert.ok(retraits[0].at > video.at, 'le retrait est postérieur à la publication');
    assert.ok(!c.tutorielPublies(c.tutorielListe).some(v => v.id === 'v1'), 'la vidéo disparaît à 3 sur 3');
    assert.ok(courriels.some(m => /Vidéo supprimée/.test(m.subject)), 'les autres administrateurs sont prévenus de la suppression');

    /* Quatrième administrateur (en retard) : état final idempotent. */
    passeAdmin('uidD', 'd@exemple.fr');
    egalProfond(await capture.confirmer(demandeConfirmer()), {statut: 'supprimee', confirmations: 3, aConfirme: true});
    stock = db.__stock();
    assert.equal(Object.values(stock.publie).length, 1);
    assert.equal(Object.keys(stock.demandes_suppression_tutoriels.v1.votes).length, 3);

    /* Le bouton d'un visiteur ne déclenche rien. */
    admin = false;
    capture = null;
    c.tutorielRetirer('v1', bouton);
    await flush();
    assert.equal(capture, null);
    admin = true;

    console.log('Suppression vidéo : confirmation, mail aux autres admins, 3 votes distincts, rollback, retrait unique : OK (Firestore simulé).');
})().catch(e => { console.error(e); process.exitCode = 1; });
