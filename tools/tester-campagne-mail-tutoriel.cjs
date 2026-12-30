'use strict';
/* Campagne de mail « nouvelle vidéo » : préparation en arrière-plan,
   déclenchement admin, lots de 100 par jour (100 / 100 / reste), reprise
   les jours suivants sans doublon. Firestore et l'envoi de mail sont simulés ;
   le composeur et les décors réels sont chargés (maquette 03). */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function fauxFirestore() {
    let stock = {campagnes_tutoriels: {}, publie: {}};
    let compteur = 0;
    const db = {
        __stock: () => structuredClone(stock),
        __ecrire(collection, id, data) { stock[collection][id] = structuredClone(data); },
        collection(nom) {
            return {
                doc(id) {
                    const docId = id || ('doc' + (++compteur));
                    return {
                        id: docId, __collection: nom,
                        get() {
                            const data = stock[nom] && stock[nom][docId];
                            return Promise.resolve({exists: !!data, data: () => data ? structuredClone(data) : undefined});
                        },
                        set(data) {
                            stock[nom] = stock[nom] || {};
                            stock[nom][docId] = structuredClone(data);
                            return Promise.resolve();
                        }
                    };
                },
                get() {
                    const docs = Object.keys(stock[nom] || {}).map(id => ({id, data: () => structuredClone(stock[nom][id])}));
                    return Promise.resolve({forEach: f => docs.forEach(f), docs});
                }
            };
        },
        runTransaction() { return Promise.reject(new Error('inutilise')); }
    };
    return db;
}

const db = fauxFirestore();
let admin = true;
const mels = [];
const profils = [];
for (let i = 1; i <= 250; i++) {
    profils.push({google: 'eleve' + String(i).padStart(3, '0') + '@exemple.fr', nom: 'Eleve ' + i});
}
profils.push({google: 'a@admin.fr', nom: 'Admin A'});
profils.push({google: 'Eleve001@exemple.fr', nom: 'Doublon casse'});

function fauxElement() {
    return {
        value: '', style: {}, textContent: '', innerHTML: '', disabled: false, isConnected: true,
        setAttribute() {}, appendChild() {}, remove() {}, scrollIntoView() {},
        querySelectorAll() { return []; },
        classList: {toggle() {}, add() {}, remove() {}, contains() { return false; }}
    };
}
const elements = {};
['tutorielSection','tutorielTitre','tutorielLien','tutorielChoisir','tutorielPublier','tutorielInsertion','tutorielManque','tutorielStatut','tutorielListe','tutorielVide','tutorielSections','tutorielCompose','panelTutoriel','menuTutoriel','tutorielFichierNom','tutorielApercu','tutorielMailApercu','tutorielMailDeclencher','tutorielMailStatut'].forEach(id => { elements[id] = fauxElement(); });

const c = {
    console, Promise, Date, URL, setTimeout, clearTimeout, structuredClone,
    document: {
        addEventListener: function () {},
        getElementById(id) { return elements[id] || null; },
        createElement() { return fauxElement(); }
    },
    localStorage: {__d: {}, getItem(k) { return this.__d[k] || null; }, setItem(k, v) { this.__d[k] = v; }},
    boiteEstAdmin() { return admin; },
    boiteFirebasePret() { return Promise.resolve(admin ? {uid: 'uidAdminA'} : {uid: 'uidEleve'}); },
    boiteSession() { return {email: 'a@admin.fr', sub: 's1', name: 'Admin A'}; },
    boiteNom() { return 'Admin A'; },
    boiteEmailValide(s) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(s || '').trim()); },
    boiteListesCache: {profils, questions: [], feedbacks: [], emplois: [], comptes: []},
    BOITE_ADMINS_EMAIL: ['a@admin.fr', 'b@admin.fr', 'c@admin.fr', 'd@admin.fr'],
    BOITE_PUBLIE: 'publie',
    boiteUrlScript() { return Promise.resolve('https://script.google.com/macros/s/faux/exec'); },
    boiteSecretMail() { return Promise.resolve('secret-fictif'); },
    boiteMailAccepte(data, nonce) { return !!data && String(data.id || '') === String(nonce); },
    firebase: Object.assign(function () { return db; }, {
        firestore: Object.assign(function () { return db; }, {
            FieldValue: {serverTimestamp: () => ({__heureServeur: true})}
        })
    }),
    fetch(url, options) {
        if (String(url).indexOf('tutoriels.json') !== -1) {
            return Promise.resolve({ok: true, json: () => Promise.resolve({tutoriels: []})});
        }
        const charge = JSON.parse(options.body);
        mels.push(charge);
        return Promise.resolve({ok: true, json: () => Promise.resolve({id: charge.nonce})});
    }
};
c.window = c;
c.window.requestIdleCallback = function () {};
const bouton = {closest: () => fauxElement(), parentNode: fauxElement(), getAttribute: () => 'v1'};

vm.createContext(c);
for (const f of ['js/services/tutoriel-decors.js', 'js/services/tutoriel-mail-preparation.js', 'js/pages/tutoriel.js']) {
    vm.runInContext(fs.readFileSync(f, 'utf8'), c, {filename: f});
}
const flush = () => new Promise(r => setImmediate(r));
const video1 = {type: 'tutoriel', id: 'v1', at: '2026-01-01T00:00:00.000Z', titre: 'Modifier son planning', section: 'Planning', url: 'https://youtu.be/abc123XYZ', publie: 1};
function campagneUnique() {
    const docs = Object.values(db.__stock().campagnes_tutoriels);
    assert.equal(docs.length, 1, 'une seule campagne pour l’instant');
    return docs[0];
}
function jourIso(offset) {
    const d = new Date(Date.now() + offset * 86400000);
    return d.toISOString().slice(0, 10);
}
function decaleDeclenchement(jours) {
    const camp = campagneUnique();
    db.__ecrire('campagnes_tutoriels', camp.campagneId, Object.assign({}, camp, {declencheeLe: jourIso(-jours)}));
}

(async () => {
    c.tutorielMemoriser([video1]);

    /* Préparation en arrière-plan : campagne preparee, destinataires figés. */
    const dest = c.tutorielMailDestinataires();
    assert.equal(dest.length, 250, '250 comptes connus, admins exclus');
    assert.ok(!dest.some(d => d.email === 'a@admin.fr'));
    assert.equal(dest.filter(d => d.email === 'eleve001@exemple.fr').length, 1, 'doublon majuscules dédupliqué');

    /* Jour J : déclenchement du bouton admin → lot de 100. */
    await c.tutorielMailDeclencher();
    await flush();
    assert.equal(mels.length, 100, '100 mails le jour J');
    assert.equal(new Set(mels.map(m => m.to)).size, 100, 'aucun doublon dans le lot');
    assert.equal(mels[0].to, 'eleve001@exemple.fr', 'premier destinataire : ordre stable');
    assert.equal(mels[99].to, 'eleve100@exemple.fr');
    assert.equal(mels[0].subject, 'Des tutoriels à découvrir — Studyplan');
    assert.match(mels[0].text, /^Bonjour Eleve 1,/);
    assert.ok(mels[0].html.includes('GUIDE VIDÉO') && mels[0].html.includes('OUVRIR LA VIDÉO'), 'maquette 03 : carte vidéo');
    assert.ok(mels[0].html.includes('Modifier son planning'));
    assert.ok(mels[0].html.includes('Voir les nouvelles vidéos'));
    assert.ok(/^[a-z0-9]{16,40}$/.test(mels[0].nonce), 'nonce accepté par le script mail');
    let camp = campagneUnique();
    assert.equal(camp.statut, 'en_cours');
    assert.equal(camp.envoyes.length, 100);
    assert.deepEqual(Object.keys(camp).sort(), ['campagneId', 'creeLe', 'declencheeLe', 'destinataires', 'envoyes', 'majLe', 'statut', 'videos']);
    assert.equal(elements.tutorielMailDeclencher.disabled, true, 'plus de lot aujourd’hui : bouton en attente de demain');
    assert.match(elements.tutorielMailDeclencher.textContent, /Prochain lot demain/);

    /* Même jour : un second déclenchement n’envoie rien de plus. */
    await c.tutorielMailDeclencher();
    assert.equal(mels.length, 100);

    /* Jour J+1 : reprise automatique à l’ouverture admin → 100 suivants. */
    decaleDeclenchement(1);
    await c.tutorielMailDemarrer();
    assert.equal(mels.length, 200, '100 mails le lendemain');
    assert.equal(mels[100].to, 'eleve101@exemple.fr');
    assert.equal(mels[199].to, 'eleve200@exemple.fr');

    /* Jour J+2 (« après-demain ») : les 50 derniers, campagne terminée. */
    decaleDeclenchement(2);
    await c.tutorielMailDemarrer();
    assert.equal(mels.length, 250);
    assert.equal(new Set(mels.map(m => m.to)).size, 250, '250 destinataires uniques au total');
    camp = campagneUnique();
    assert.equal(camp.statut, 'terminee');
    assert.match(elements.tutorielMailStatut.textContent, /Mail envoyé à tout le monde/);

    /* Ne jamais renvoyer. */
    await c.tutorielMailDeclencher();
    await c.tutorielMailDemarrer();
    assert.equal(mels.length, 250, 'aucun renvoi après terminaison');

    /* Un élève ne peut ni préparer ni déclencher. */
    admin = false;
    const avant = mels.length;
    assert.equal(await c.tutorielMailDeclencher(), null);
    assert.equal(mels.length, avant);
    admin = true;

    /* Nouvelle vidéo après la campagne : nouvelle préparation en arrière-plan. */
    const video2 = {type: 'tutoriel', id: 'v2', at: '2026-01-02T00:00:00.000Z', titre: 'Mes exercices', section: 'Exercices', url: 'https://youtu.be/def456XYZ', publie: 1};
    c.tutorielMemoriser([video2]);
    const camp2 = await c.tutorielMailPreparer();
    assert.ok(camp2 && camp2.statut === 'preparee' && camp2.videos.length === 1 && camp2.videos[0].id === 'v2', 'seule la nouvelle vidéo est préparée');
    assert.equal(elements.tutorielMailDeclencher.disabled, false, 'bouton réactivé pour la nouvelle vidéo');

    console.log('Campagne mail tutoriel : préparation, lots 100/100/50 sur 3 jours, aucun doublon, reprise automatique : OK (envois simulés).');
})().catch(e => { console.error(e); process.exitCode = 1; });
