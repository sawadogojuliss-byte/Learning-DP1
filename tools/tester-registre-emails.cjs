'use strict';
/* Registre emails_utilisateurs : écriture par compte connecté (document par
   UID, creeLe conservé), écriture publique pour un contact laissé dans une
   question, chargement admin dédupliqué, et branchement de boiteEcrireBoite.
   Firestore est simulé ; les règles réelles se valident à l'émulateur. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fauxFirestore() {
    let stock = {};
    let compteur = 0;
    function collectionNom(nom) { return (stock[nom] = stock[nom] || {}); }
    const db = {
        __stock: () => structuredClone(stock),
        collection(nom) {
            return {
                doc(id) {
                    const docId = id || ('auto' + (++compteur));
                    return {
                        id: docId,
                        get() {
                            const data = stock[nom] && stock[nom][docId];
                            return Promise.resolve({exists: !!data, data: () => data ? structuredClone(data) : undefined});
                        },
                        set(data) {
                            collectionNom(nom)[docId] = structuredClone(data);
                            return Promise.resolve();
                        }
                    };
                },
                add(data) {
                    const docId = 'auto' + (++compteur);
                    collectionNom(nom)[docId] = structuredClone(data);
                    return Promise.resolve({id: docId});
                },
                get() {
                    const docs = Object.keys(stock[nom] || {}).map(id => ({id, data: () => structuredClone(stock[nom][id])}));
                    return Promise.resolve({forEach: f => docs.forEach(f), docs});
                }
            };
        }
    };
    return db;
}

const db = fauxFirestore();
let utilisateurFirebase = {uid: 'uidEleve1', email: 'Eleve@Exemple.fr', displayName: 'Eleve Un'};

const c = {
    console, Promise, Date, URL, setTimeout, clearTimeout, structuredClone,
    Set, Map, Object, Array, String, Number, Math, JSON, isFinite, Uint8Array,
    localStorage: {getItem() { return null; }, setItem() {}},
    compteSession: {sub: 'subAdmin', email: 'a@admin.fr', name: 'Admin'},
    compteChargerFirebase() { return Promise.resolve(); },
    firebase: {
        auth() {
            return {
                currentUser: utilisateurFirebase,
                onAuthStateChanged(cb) { cb(utilisateurFirebase); }
            };
        },
        firestore: Object.assign(function () { return db; }, {
            FieldValue: {serverTimestamp: () => ({__heureServeur: Math.random()})}
        })
    }
};
c.window = c;
vm.createContext(c);
vm.runInContext(fs.readFileSync('js/pages/boite.js', 'utf8'), c, {filename: 'boite.js'});
const flush = () => new Promise(r => setImmediate(r));

(async () => {
    /* 1) Compte connecté : document par UID, adresse du compte, creeLe stable. */
    assert.equal(await c.boiteEnregistrerEmailUtilisateur('eleve@exemple.fr', 'Eleve Un'), 'eleve@exemple.fr');
    let stock = db.__stock();
    assert.deepEqual(Object.keys(stock.emails_utilisateurs), ['uidEleve1']);
    const premier = stock.emails_utilisateurs.uidEleve1;
    assert.equal(premier.email, 'eleve@exemple.fr');
    assert.deepEqual(Object.keys(premier).sort(), ['creeLe', 'email', 'majLe', 'nom']);
    await c.boiteEnregistrerEmailUtilisateur('eleve@exemple.fr', 'Eleve Un Renomme');
    stock = db.__stock();
    assert.equal(stock.emails_utilisateurs.uidEleve1.nom, 'Eleve Un Renomme');
    const propre = o => JSON.parse(JSON.stringify(o));
    assert.deepEqual(propre(stock.emails_utilisateurs.uidEleve1.creeLe), propre(premier.creeLe), 'creeLe conservé à la mise à jour');

    /* 2) Sans compte Firebase correspondant : entrée publique aléatoire. */
    utilisateurFirebase = null;
    assert.equal(await c.boiteEnregistrerEmailUtilisateur('Invite@Exemple.fr', 'Invitee'), 'invite@exemple.fr');
    stock = db.__stock();
    const pubs = Object.keys(stock.emails_utilisateurs).filter(id => id.startsWith('pub_'));
    assert.equal(pubs.length, 1);
    assert.match(pubs[0], /^pub_[A-Za-z0-9_-]{8,64}$/);
    assert.equal(stock.emails_utilisateurs[pubs[0]].email, 'invite@exemple.fr');

    /* 3) Adresse invalide : rien n'est écrit. */
    const avant = Object.keys(db.__stock().emails_utilisateurs).length;
    assert.equal(await c.boiteEnregistrerEmailUtilisateur('pas-un-email', 'X'), null);
    assert.equal(Object.keys(db.__stock().emails_utilisateurs).length, avant);

    /* 4) Une question envoyée (même sans compte) alimente le registre. */
    await c.boiteEcrireBoite({
        type: 'question', id: 'q1', at: new Date().toISOString(),
        nom: 'Visiteuse', texte: 'Comment changer de theme ?', z_email_reponse: 'visiteuse@exemple.fr'
    });
    await flush(); await flush();
    stock = db.__stock();
    assert.ok(Object.values(stock.emails_utilisateurs).some(d => d.email === 'visiteuse@exemple.fr'), 'l’email de la question est dans le registre');

    /* 5) Chargement administrateur dédupliqué. */
    c.compteSession.email = c.BOITE_ADMINS_EMAIL[0];
    utilisateurFirebase = {uid: 'uidAdmin', email: c.BOITE_ADMINS_EMAIL[0]};
    const liste = await c.boiteChargerRegistreEmails(true);
    const emails = liste.map(e => e.email).sort();
    assert.deepEqual(propre(emails), ['eleve@exemple.fr', 'invite@exemple.fr', 'visiteuse@exemple.fr']);
    assert.equal(liste.find(e => e.email === 'eleve@exemple.fr').nom, 'Eleve Un Renomme');

    console.log('Registre emails_utilisateurs : compte, contact public, question, chargement admin : OK (Firestore simulé).');
})().catch(e => { console.error(e); process.exitCode = 1; });
