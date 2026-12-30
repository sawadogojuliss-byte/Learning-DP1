/* Vérifie que l'emploi du temps reste identique sur deux téléphones du même compte, et que tout
   changement fait sur l'un arrive sur l'autre automatiquement :
   - sans rechargement, quand les deux téléphones sont ouverts (écoute en direct du nuage) ;
   - au rechargement, quand l'autre téléphone a changé pendant que celui-ci était fermé ;
   - une suppression (activité ou cours) ne revient pas ;
   - un téléphone qui reçoit une copie ne la renvoie pas (pas de va-et-vient) ;
   - un téléphone qui a une modification non envoyée la garde.

   Le test charge les vrais fichiers de l'application (même ordre que js/registre.js), avec un faux
   Firestore partagé qui prévient les écoutes comme le fait Firestore. Les gestes sont ceux de
   l'interface : on modifie la liste des cours ou des activités, puis on sauvegarde. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const ROOT = process.env.STUDY_SITE_DIR || path.join(__dirname, '..');

/* ── Harnais : un contexte par appareil ─────────────────────────────── */
function creerContexte(init) {
  const store = Object.assign({}, init || {});
  const ls = {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: k => { delete store[k]; },
    clear: () => { for (const k in store) delete store[k]; },
    key: i => Object.keys(store)[i] || null,
    get length() { return Object.keys(store).length; },
  };
  const el = () => ({ value: '', textContent: '', innerHTML: '', style: {}, dataset: {}, hidden: false, disabled: false, childNodes: [], children: [],
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {}, setAttribute() {}, getAttribute() { return null; }, appendChild() {}, removeChild() {},
    querySelector() { return null; }, querySelectorAll() { return []; }, focus() {}, blur() {}, click() {}, remove() {}, getContext() { return null; } });
  const document = { readyState: 'complete', title: '', body: el(), documentElement: el(), head: el(), getElementById: () => null, querySelector: () => null,
    querySelectorAll: () => [], createElement: el, addEventListener() {}, removeEventListener() {}, createTextNode: () => el() };
  const ctx = {
    console, setTimeout, clearTimeout, setInterval() { return 0; }, clearInterval() {}, Date, Math, JSON, Promise, Object, Array, String, Number, Boolean,
    RegExp, Error, Set, Map, URL, Intl, Symbol, Uint8Array, ArrayBuffer, Buffer,
    localStorage: ls, sessionStorage: ls, document, navigator: { onLine: true, userAgent: 'test' },
    location: { hash: '', href: 'https://test/', search: '', pathname: '/' }, history: { replaceState() {}, pushState() {} },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 0, fetch: () => Promise.reject(new Error('reseau coupe')),
    alert() {}, confirm: () => true, prompt: () => null, getComputedStyle: () => ({}), atob: b => Buffer.from(b, 'base64').toString('binary'),
    btoa: b => Buffer.from(b, 'binary').toString('base64'), TextEncoder, TextDecoder,
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx; ctx.__store = store;
  vm.createContext(ctx);
  return ctx;
}
const PRELUDE = `
(function () {
  var v = { customEvents: [], exercices: [], devoirsStore: {}, emploiFige: null, subjects: [], optionalSubjects: [],
    selectedActivities: [], holidayDates: [], holidayDroppedDates: [], freeTimeByDay: {}, phoneDays: {}, phoneDayDurations: {},
    iaDocs: [], iaPlans: {}, iaLevels: {}, eeDemandes: [], eeVus: [], examens: [], emploiScolaire: null, modifsSemaine: [],
    suppressions: [], joursConnectes: 0, dernierJour: '', ibYear: '', memoirLevel: '', iaLevel: '', memoirPlan: null, currentMood: '',
    transportMode: '', carToSchool: 0, carFromSchool: 0, carDeparture: '', carReturn: '', motoToSchool: 0, motoFromSchool: 0, motoDeparture: '', motoReturn: '',
    userName: '', targetScore: 40, __jourCourantPose: false, __profilComplet: false };
  Object.keys(v).forEach(function (k) { globalThis[k] = v[k]; });
})();
function majClasseAffichage() {} function majApparenceNotes() {} function enforceSubjectRules() {} function appliquerHabitudes() {} function focusReglages() {}
function devoirsEcrireStore() {} function devoirsLireStore() { return {}; } function emploiScolaireLire() { return null; } function emploiScolaireEcrire() {}
function eeNormaliserPlan(p) { return p; } function eeNormaliserPlans(p) { return p; } function reporterModificationsSemaine() {}
function verrouillerSujetsChoisis() {} function eeNettoyerSuivi() {}
`;
function ordreReel() {
  const reg = fs.readFileSync(path.join(ROOT, 'js/registre.js'), 'utf8');
  return [...reg.matchAll(/'(js\/[^']+\.js)'/g)].map(m => m[1]);
}
function charger(ctx) {
  vm.runInContext(PRELUDE, ctx, { filename: 'prelude' });
  const echecs = [];
  for (const f of ordreReel()) {
    const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
    try { vm.runInContext(src, ctx, { filename: f }); } catch (e) { echecs.push(f + ' : ' + e.message); }
  }
  ctx.__echecsChargement = echecs;
  /* L'affichage n'existe pas dans le test : on remplace seulement les fonctions qui dessinent la page. */
  vm.runInContext('if (typeof renderActivities === "function") renderActivities = function () {};', ctx);
  vm.runInContext('if (typeof renderPlanning === "function") renderPlanning = function () {};', ctx);
  return ctx;
}

/* Faux Firestore partagé : fusion superficielle comme merge:true, tableaux imbriqués refusés, et
   écoutes en direct (onSnapshot) prévenues à chaque écriture, comme le fait Firestore. */
function creerNuage() {
  const docs = {}, journal = [], ecoutes = [];
  const cle = (c, id) => c + '/' + id;
  const instantane = (k) => ({ exists: !!docs[k], data: () => (docs[k] ? JSON.parse(JSON.stringify(docs[k])) : undefined),
    metadata: { hasPendingWrites: false, fromCache: false } });
  function prevenir(k) {
    ecoutes.filter(e => e.k === k).forEach(e => setTimeout(() => { if (ecoutes.indexOf(e) !== -1) e.cb(instantane(k)); }, 20));
  }
  function doc(c, id) {
    const k = cle(c, id);
    return {
      get: () => Promise.resolve(instantane(k)),
      set: (obj, opts) => {
        const avant = docs[k] || {};
        const apres = (opts && opts.merge) ? Object.assign({}, avant, obj) : Object.assign({}, obj);
        const imbriques = (v) => Array.isArray(v) && v.some(x => Array.isArray(x));
        const refuse = Object.keys(obj).find(f => imbriques(obj[f]) || (obj[f] && typeof obj[f] === 'object' && !Array.isArray(obj[f]) && Object.values(obj[f]).some(imbriques)));
        if (refuse) { journal.push({ c, id, refus: refuse }); return Promise.reject(new Error('tableau imbrique : ' + refuse)); }
        docs[k] = JSON.parse(JSON.stringify(apres));
        journal.push({ c, id, champs: Object.keys(obj) });
        prevenir(k);
        return Promise.resolve();
      },
      onSnapshot: (cb, erreur) => {
        const e = { k, cb };
        ecoutes.push(e);
        setTimeout(() => { if (ecoutes.indexOf(e) !== -1) cb(instantane(k)); }, 5);
        return () => { const i = ecoutes.indexOf(e); if (i !== -1) ecoutes.splice(i, 1); };
      },
    };
  }
  const db = { collection: (c) => ({ doc: (id) => doc(c, id), get: () => Promise.resolve({ docs: [], empty: true, forEach() {} }),
    where: () => ({ orderBy: () => ({ limit: () => ({ get: () => Promise.resolve({ docs: [], empty: true, forEach() {} }) }) }), get: () => Promise.resolve({ docs: [], empty: true, forEach() {} }) }) }) };
  // Transactions fictives sérialisées : aucune écriture avant succès du callback.
  let fileTransactions = Promise.resolve();
  db.runTransaction = function (callback) {
    const operation = fileTransactions.then(async function () {
      const ecritures = [];
      const tx = { get: ref => ref.get(), set: (ref, data, opts) => { ecritures.push({ref, data, opts}); } };
      const resultat = await callback(tx);
      for (const e of ecritures) await e.ref.set(e.data, e.opts);
      return resultat;
    });
    fileTransactions = operation.catch(() => {});
    return operation;
  };
  return { docs, journal, ecoutes, db };
}
function firebaseFactice(nuage, uid, user) {
  const utilisateur = { uid, email: user.email, displayName: user.name, photoURL: '' };
  const auth = () => ({ currentUser: utilisateur, signInWithCredential: () => Promise.resolve({ user: utilisateur }),
    onAuthStateChanged(cb) { setTimeout(() => cb(utilisateur), 300); } });
  auth.GoogleAuthProvider = { credential: () => ({}) };
  const fs2 = () => nuage.db;
  fs2.FieldValue = { serverTimestamp: () => 'TS' };
  fs2.FieldPath = { documentId: () => '__name__' };
  return { apps: [{}], auth, firestore: fs2 };
}

/* ── Données de départ : même élève, deux activités et deux cours ───── */
const user = { name: 'Sere Farid', email: 'faridsere86@gmail.com' };
const SUB = 'FARID-SUB-123', EMAIL = user.email;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const credential = b64({ alg: 'none' }) + '.' + b64({ sub: SUB, email: EMAIL, name: 'Sere Farid' }) + '.x';
const ev = (id, day, start, end, title, type) => ({ id, day, startTime: start, endTime: end, title, type, source: 'custom', date: '' });
const FULL = {
  v: 1, savedAt: '2026-11-01T10:00:00.000Z', etape: 'planning', profilComplet: true,
  userName: 'Sere Farid', targetScore: 32, ibYear: 'DP2', memoirLevel: 'SL', iaLevel: 'HL',
  subjects: [{ name: 'Chimie', level: 'HL' }, { name: 'Anglais', level: 'SL' }, { name: 'Maths', level: 'SL' }],
  optionalSubjects: [{ name: 'Musique', level: 'SL' }, { name: 'Histoire', level: 'SL' }, { name: 'Biologie', level: 'HL' }],
  weekdayWakeup: '06:30', saturdayWakeup: '07:30', sundayWakeup: '10:00',
  weekdaySleepHours: 8.5, saturdaySleepHours: 8, sundaySleepHours: 9,
  selectedActivities: [
    { name: 'Natation', icon: '🏊', days: [1, 3], sameTime: true, startTime: '17:00', endTime: '18:00', dayTimes: {} },
    { name: 'Piano', icon: '🎹', days: [3], sameTime: true, startTime: '19:00', endTime: '20:00', dayTimes: {} },
  ],
  customEvents: [ev('c1', 1, '17:00', '18:00', 'Natation', 'activity'), ev('c2', 3, '19:00', '20:00', 'Piano', 'activity'), ev('c3', 2, '08:00', '09:00', 'Chimie', 'course')],
  exercices: [{ id: 'x1', matiere: 'Chimie', titre: 'Exo 1', done: false }],
  transportMode: 'car', carToSchool: 30, carFromSchool: 40, phoneDays: ['lundi', 'mardi'], phoneDuration: 45,
  joursConnectes: 4, dernierJour: new Date().toDateString(), google: { sub: SUB, email: EMAIL },
};

/* ── Outils de scénario ─────────────────────────────────────────────── */
const attendre = (ms) => new Promise(r => setTimeout(r, ms));
const verifs = [];
const verif = (nom, obtenu, attendu) => {
  const r = JSON.stringify(obtenu) === JSON.stringify(attendu);
  verifs.push(r);
  console.log((r ? 'OK    ' : 'ECHEC ') + nom + (r ? '' : ' : ' + JSON.stringify(obtenu) + '  (attendu ' + JSON.stringify(attendu) + ')'));
};
function nouvelAppareil(nuage, init) {
  const c = creerContexte(init);
  c.firebase = firebaseFactice(nuage, 'UID-FARID', user);
  charger(c);
  return c;
}
function figer(c) { vm.runInContext('clearTimeout(compteProgressionTimer); compteProgressionTimer = null;', c); }
/* Rechargement : l'ancien appareil est fermé (ses écoutes s'arrêtent), le nouveau reprend son stockage. */
async function recharger(ancien, nuage) {
  if (ancien) { figer(ancien); vm.runInContext('compteEcouterArreter();', ancien); }
  const c = nouvelAppareil(nuage, Object.assign({}, ancien ? ancien.__store : {}));
  await attendre(4500);
  figer(c);
  return c;
}
/* Gestes de l'interface : on modifie la liste puis on sauvegarde, comme le fait l'écran. */
const geste = (c, code) => vm.runInContext(code, c);
const ajouterCours = (c, e) => geste(c, 'customEvents.push(' + JSON.stringify(e) + '); memoireSauvegarder();');
const retirerCours = (c, id) => geste(c, 'customEvents = customEvents.filter(function (e) { return e.id !== ' + JSON.stringify(id) + '; }); memoireSauvegarder();');
const retirerActivite = (c, nom) => geste(c, 'removeActivity(' + JSON.stringify(nom) + '); customEvents = customEvents.filter(function (e) { return !(e.type === "activity" && e.title === ' + JSON.stringify(nom) + '); }); memoireSauvegarder();');
const deplacerActivite = (c, nom, debut, fin) => geste(c, 'selectedActivities.forEach(function (a) { if (a.name === ' + JSON.stringify(nom) + ') { a.startTime = ' + JSON.stringify(debut) + '; a.endTime = ' + JSON.stringify(fin) + '; } });'
  + 'customEvents.forEach(function (e) { if (e.title === ' + JSON.stringify(nom) + ') { e.startTime = ' + JSON.stringify(debut) + '; e.endTime = ' + JSON.stringify(fin) + '; } }); memoireSauvegarder();');
/* Envoi immédiat (au lieu d'attendre les 3 secondes de l'application). */
async function envoyer(c) { figer(c); await c.compteProgressionEnregistrer(); }
/* Emploi du temps tel que l'élève le voit : cours et activités, avec leurs horaires. */
function emploi(c) {
  const e = c.memoireLireEtat();
  return {
    cours: (e.customEvents || []).map(x => [x.id, x.day, x.startTime, x.endTime, x.title]).sort((p, q) => (p[0] < q[0] ? -1 : 1)),
    activites: (e.selectedActivities || []).map(x => [x.name, x.startTime, x.endTime]).sort(),
  };
}
const memes = (x, y) => JSON.stringify(emploi(x)) === JSON.stringify(emploi(y));
function sansEcart(a, b) { return JSON.stringify(emploi(a)) === JSON.stringify(emploi(b)); }

/* Le téléphone reçoit la copie en direct : on attend l'arrivée de l'écoute. */
async function ouvrirEnDirect(c, nuage) {
  /* Une écoute par appareil, comme l'application (compteEcouterNuage). */
  vm.runInContext('compteEcouterNuage();', c);
  await attendre(400);
}

(async () => {
  process.chdir(ROOT);
  const nuage = creerNuage();

  /* Appareil A : premier téléphone, profil envoyé. */
  let a = nouvelAppareil(nuage, {});
  a.compteOnCredential({ credential });
  await attendre(2500);
  a.compteSession = { sub: SUB, email: EMAIL, name: 'Sere Farid' }; a.memoirePret = true;
  a.memoireAppliquer(FULL, { compte: true }); a.memoireSauvegarder();
  await envoyer(a); await attendre(800);

  /* Appareil B : second téléphone, même compte, connexion. */
  let b = nouvelAppareil(nuage, {});
  b.compteOnCredential({ credential });
  await attendre(3500);
  figer(b);
  verif('0 les deux téléphones ont le même emploi après connexion', memes(a, b), true);

  /* Décor choisi sur A : visible sur B en direct et après rechargement. */
  geste(a, "focusPret=true; syncFocusCourant(); focusPoserFond(3);");
  geste(b, "focusPret=true;");
  await envoyer(a); await attendre(1000);
  verif('0c thème reçu sur B sans rechargement', geste(b, 'focusEtat.fond'), 3);
  verif('0d thème conservé localement sur B', geste(b, "localStorage.getItem('studyPlanIB_focusFond')"), '3');
  geste(b, "focusPoserFond(5);");
  await envoyer(b); await attendre(5000);
  verif('0f thème reçu sur A dans le sens inverse', geste(a, 'focusEtat.fond'), 5);
  b = await recharger(b, nuage); await ouvrirEnDirect(b, nuage);
  verif('0e thème conservé après rechargement', geste(b, "localStorage.getItem('studyPlanIB_focusFond')"), '5');

  /* ── 1. En direct : A ajoute un cours, B (ouvert, sans rechargement) le reçoit ── */
  await ouvrirEnDirect(a, nuage); await ouvrirEnDirect(b, nuage);
  ajouterCours(a, ev('c9', 3, '14:00', '15:00', 'Physique', 'course'));
  await envoyer(a); await attendre(800);
  verif('1 en direct : le cours ajouté sur A apparaît sur B sans rechargement', emploi(b).cours.some(x => x[4] === 'Physique'), true);
  verif('1b en direct : B identique à A', memes(a, b), true);

  /* ── 2. En direct : B retire une activité, A le reçoit sans rechargement ── */
  retirerActivite(b, 'Piano');
  await envoyer(b); await attendre(800);
  verif('2 en direct : Piano retiré sur B disparaît sur A', emploi(a).activites.map(x => x[0]), ['Natation']);
  verif('2b en direct : A identique à B', memes(a, b), true);

  /* ── 3. Pas de va-et-vient : après réception, plus aucune écriture ── */
  const avantSilence = nuage.journal.length;
  await attendre(3000);
  verif('3 pas de renvoi après réception (aucune écriture en 3 s)', nuage.journal.length - avantSilence, 0);

  /* ── 4. En direct : B déplace Natation, A le reçoit ── */
  deplacerActivite(b, 'Natation', '16:00', '17:00');
  await envoyer(b); await attendre(800);
  verif('4 en direct : déplacement d\'une activité reçu sur A', emploi(a).activites, [['Natation', '16:00', '17:00']]);
  verif('4b en direct : A identique à B', memes(a, b), true);

  /* ── 5. Rechargement : A fermé, B change, A rouvert reprend le changement ── */
  retirerCours(b, 'c9');
  await envoyer(b); await attendre(500);
  a = await recharger(a, nuage);
  verif('5 rechargement de A : le cours retiré sur B n\'est plus sur A', emploi(a).cours.some(x => x[4] === 'Physique'), false);
  verif('5b rechargement de A : A identique à B', memes(a, b), true);

  /* ── 6. Rechargement de B après un ajout sur A pendant que B était fermé ── */
  ajouterCours(a, ev('c10', 4, '10:00', '11:00', 'Histoire-A', 'course'));
  await envoyer(a); await attendre(500);
  b = await recharger(b, nuage);
  verif('6 rechargement de B : le cours ajouté sur A est là', emploi(b).cours.some(x => x[4] === 'Histoire-A'), true);
  verif('6b rechargement de B : B identique à A', memes(a, b), true);

  /* ── 7. Une suppression ne revient pas : Piano retiré reste retiré après rechargements ── */
  a = await recharger(a, nuage);
  b = await recharger(b, nuage);
  verif('7 après deux rechargements, Piano n\'est pas revenu', emploi(b).activites.map(x => x[0]), ['Natation']);
  verif('7b après deux rechargements, les deux téléphones sont identiques', memes(a, b), true);

  /* ── 8. En direct dans les deux sens, à la suite ── */
  await ouvrirEnDirect(a, nuage); await ouvrirEnDirect(b, nuage);
  ajouterCours(b, ev('c11', 5, '18:00', '19:00', 'Sport-B', 'course'));
  await envoyer(b); await attendre(800);
  ajouterCours(a, ev('c12', 6, '09:00', '10:00', 'Lecture-A', 'course'));
  await envoyer(a); await attendre(800);
  verif('8 en direct dans les deux sens : B a reçu Lecture-A', emploi(b).cours.some(x => x[4] === 'Lecture-A'), true);
  verif('8b en direct dans les deux sens : A a reçu Sport-B', emploi(a).cours.some(x => x[4] === 'Sport-B'), true);
  verif('8c en direct dans les deux sens : emplois identiques', memes(a, b), true);

  /* ── 9. Modification non envoyée : elle reste si une copie arrive pendant l'attente ── */
  ajouterCours(b, ev('c13', 0, '07:00', '07:30', 'Brouillon-B', 'course'));   /* non envoyée (attente de 3 s) */
  ajouterCours(a, ev('c14', 2, '13:00', '14:00', 'Atelier-A', 'course'));
  await envoyer(a); await attendre(300);
  verif('9 modification non envoyée de B conservée pendant l\'arrivée d\'une copie', emploi(b).cours.some(x => x[4] === 'Brouillon-B'), true);

  /* Fin : le nuage et les deux téléphones doivent concorder après un dernier envoi de B. */
  await envoyer(b); await attendre(800);
  verif('10 après envoi, A et B identiques', memes(a, b), true);

  /* ── 11. Le nuage contient exactement l'emploi envoyé ── */
  const enNuage = JSON.parse(nuage.docs['progressions/UID-FARID'].progression);
  verif('11 le nuage porte les cours de l\'emploi', enNuage.customEvents.map(x => x.title).sort().join(','),
    emploi(b).cours.map(x => x[4]).sort().join(','));

  /* Statistiques : deux téléphones, progression partielle et modifications concurrentes. */
  const idFocus = geste(a, "statsEnregistrer({k:'lance'})");
  geste(a, 'statsActualiserLancement(' + JSON.stringify(idFocus) + ', 120);');
  await envoyer(a); await attendre(800);
  verif('12 une concentration interrompue arrive en direct sur B', b.statsLire().find(e => e.u === idFocus).sec, 120);
  geste(a, 'statsActualiserLancement(' + JSON.stringify(idFocus) + ', 600);');
  geste(b, 'statsActualiserLancement(' + JSON.stringify(idFocus) + ', 300);');
  const idB = geste(b, "statsEnregistrer({k:'lance'})");
  geste(b, 'statsActualiserLancement(' + JSON.stringify(idB) + ', 180);');
  await envoyer(a); await envoyer(b); await attendre(1000);
  const journalNuage = JSON.parse(nuage.docs['progressions/UID-FARID'].progression).statsFocus;
  verif('13 une copie ancienne ne diminue pas le temps déjà envoyé', journalNuage.find(e => e.u === idFocus).sec, 600);
  verif('14 les concentrations des deux appareils sont réunies', journalNuage.some(e => e.u === idB && e.sec === 180), true);
  verif('15 B reçoit la durée fusionnée', b.statsLire().find(e => e.u === idFocus).sec, 600);
  const ancien = [{k:'focus', d:'2026-11-04', m:25}, {k:'focus', d:'2026-11-04', m:25}];
  const anciens = a.syncStatsFusionner([ancien, ancien]);
  verif('16 les anciennes copies sans identifiant sont conservées sans doublons', anciens.length, 2);
  verif('17 deux anciens événements identiques restent distincts', anciens[0].u !== anciens[1].u, true);

  /* Une panne transitoire déclenche une nouvelle tentative sans geste de l'élève. */
  const normal = nuage.db.runTransaction;
  let panne = true;
  nuage.db.runTransaction = function (callback) {
    if (panne) { panne = false; return Promise.reject(new Error('panne simulée')); }
    return normal(callback);
  };
  const idRetry = geste(a, "statsEnregistrer({k:'lance'})");
  geste(a, 'statsActualiserLancement(' + JSON.stringify(idRetry) + ', 75);');
  await envoyer(a); await attendre(6500);
  const apresRetry = JSON.parse(nuage.docs['progressions/UID-FARID'].progression).statsFocus;
  verif('18 après une panne transitoire, le renvoi automatique conserve la concentration', apresRetry.some(e => e.u === idRetry && e.sec === 75), true);
  nuage.db.runTransaction = normal;
  /* Une relance déjà programmée ne doit jamais réutiliser un autre compte. */
  figer(a);
  const subAvant = a.compteSession;
  geste(a, `
    var __ancienSetTimeout = setTimeout, __ancienClearTimeout = clearTimeout, __retryCb = null, __appelsRetry = 0;
    setTimeout = function (f) { __retryCb = f; return 937; }; clearTimeout = function () {};
    var __envoiAvant = compteProgressionEnregistrer;
    compteProgressionEnregistrer = function () { __appelsRetry++; return Promise.resolve(); };
    compteProgressionReessayer(${JSON.stringify(SUB)}, 'UID-FARID');
  `);
  a.compteSession = {sub:'AUTRE-COMPTE', email:'autre@example.invalid'};
  geste(a, '__retryCb();');
  verif('19 une tentative différée ne traverse pas les comptes', a.__appelsRetry, 0);
  a.compteSession = subAvant;
  geste(a, 'compteProgressionAnnulerReessai(); setTimeout=__ancienSetTimeout; clearTimeout=__ancienClearTimeout; compteProgressionEnregistrer=__envoiAvant;');

  /* Le changement réel de propriétaire doit isoler le minuteur avant de vider son journal. */
  const autre = nouvelAppareil(nuage, Object.assign({}, a.__store));
  geste(autre, `
    var __isole = 0, __avaitStats = false;
    focusIsolerCompte = function () { __isole++; __avaitStats = !!localStorage.getItem('studyPlanIB_statsFocus'); };
  `);
  await autre.compteRestaurerTout({sub:'AUTRE-COMPTE',email:'autre@example.invalid'}, null, [], {silencieux:true});
  figer(autre);
  verif('20 changement de propriétaire : minuteur isolé avant retrait du journal', [autre.__isole,autre.__avaitStats], [1,true]);
  verif('21 changement de propriétaire : les statistiques précédentes ne suivent pas', geste(autre, 'statsLire().length'), 0);

  /* ── Aucune écriture de test vers Firestore réel : tout est dans le faux nuage ── */
  const tout = verifs.every(Boolean);
  console.log(tout ? 'TEST_OK ' + verifs.length + '/' + verifs.length : 'TEST_ECHEC ' + verifs.filter(x => !x).length + ' échec(s) sur ' + verifs.length);
  process.exit(tout ? 0 : 1);
})().catch(err => { console.log('ERREUR', err.stack); process.exit(2); });
