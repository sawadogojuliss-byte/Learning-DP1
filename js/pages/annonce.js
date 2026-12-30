/* ============================================================
   Annonces
   Quatre comptes admin. Les trois autres doivent accepter
   avant la publication. L'envoi peut être programmé.
   Vue : pages/annonce.html
   ============================================================ */

var ANNONCE_GROUPES = [
    { cle: 'juliss', label: 'Juliss', email: 'sawadogojuliss@gmail.com' },
    { cle: 'farid', label: 'Farid', email: 'faridsere86@gmail.com' },
    { cle: 'ashley', label: 'Ashley', email: 'ashleytamini10@gmail.com' },
    { cle: 'wendsom', label: 'Wendsom', email: 'rayyanouedraogo87@gmail.com' }
];
function annonceLangue(fr, anglais) { return typeof window !== 'undefined' && window.StudyplanI18n && window.StudyplanI18n.langue()==='en' ? anglais : fr; }
var annonceListe = [];
var annonceBranchee = false;
var annonceEnvoiEnCours = false;
var annonceSessionEnvoi = false;
var annonceBrouillons = [];
var annonceBrouillonCourant = '';
var annonceAccordEnCours = false;

/* Le nom affiché est modifiable. L'accord utilise l'adresse Google du
   compte personnel, jamais le champ « Ton nom complet ». */
function annonceGroupeDeSession() {
    var session = typeof boiteSession === 'function' ? boiteSession() : null;
    var email = session && session.email ? String(session.email).trim().toLowerCase() : '';
    if (!email) return null;
    var trouves = ANNONCE_GROUPES.filter(function (groupe) { return groupe.email === email; });
    return trouves.length ? trouves[0] : null;
}

function annonceMoi() {
    var groupe = annonceEstAdmin() ? annonceGroupeDeSession() : null;
    return groupe ? groupe.cle : '';
}

function annonceMots(nom) {
    if (typeof boiteMots === 'function') return boiteMots(nom);
    return String(nom || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
}

function annonceLabel(cle) {
    var i;
    for (i = 0; i < ANNONCE_GROUPES.length; i++) {
        if (ANNONCE_GROUPES[i].cle === cle) return ANNONCE_GROUPES[i].label;
    }
    return cle || '';
}

function annonceCles() {
    return ANNONCE_GROUPES.map(function (groupe) { return groupe.cle; });
}

function annonceEstAdmin() {
    return typeof boiteEstAdmin === 'function' && boiteEstAdmin() && !!annonceGroupeDeSession();
}

function annonceNormaliser(item) {
    var acceptations = {};
    var brut = item && item.acceptations;
    if (brut && typeof brut === 'object') {
        annonceCles().forEach(function (cle) {
            if (brut[cle]) acceptations[cle] = String(brut[cle]);
        });
    }
    var envoyes = [];
    (item && item.envoyes || []).forEach(function (email) {
        var propre = String(email || '').trim().toLowerCase();
        if (propre && envoyes.indexOf(propre) === -1) envoyes.push(propre);
    });
    return {
        type: 'annonce',
        id: String(item && item.id || ''),
        at: String(item && item.at || ''),
        titre: String(item && item.titre || '').slice(0, 80),
        texte: String(item && item.texte || '').slice(0, 1500),
        nom: String(item && item.nom || ''),
        auteurCle: String(item && item.auteurCle || ''),
        programme: String(item && item.programme || ''),
        programmeActif: item && item.programmeActif ? 1 : 0,
        acceptations: acceptations,
        publie: item && item.publie ? 1 : 0,
        publieAt: String(item && item.publieAt || ''),
        envoyeAt: String(item && item.envoyeAt || ''),
        envoyes: envoyes.slice(0, 80),
        envoiVerrou: String(item && item.envoiVerrou || ''),
        retire: item && item.retire ? 1 : 0
    };
}

function annonceFusionner(items) {
    var map = {};
    (items || []).forEach(function (item) {
        if (!item || item.type !== 'annonce' || !item.id) return;
        var copie = annonceNormaliser(item);
        var deja = map[copie.id];
        if (!deja) {
            map[copie.id] = copie;
            return;
        }
        var acceptations = {};
        annonceCles().forEach(function (cle) {
            var a = deja.acceptations[cle] || '';
            var b = copie.acceptations[cle] || '';
            if (a || b) acceptations[cle] = a >= b ? a : b;
        });
        var recent = String(copie.at || '') >= String(deja.at || '') ? copie : deja;
        var autre = recent === copie ? deja : copie;
        var envoyes = deja.envoyes.slice();
        copie.envoyes.forEach(function (email) {
            if (envoyes.indexOf(email) === -1) envoyes.push(email);
        });
        map[copie.id] = annonceNormaliser(Object.assign({}, autre, recent, {
            acceptations: acceptations,
            publie: deja.publie || copie.publie,
            retire: deja.retire || copie.retire,
            programmeActif: deja.programmeActif || copie.programmeActif,
            envoyes: envoyes,
            envoyeAt: deja.envoyeAt || copie.envoyeAt,
            publieAt: deja.publieAt || copie.publieAt,
            envoiVerrou: String(copie.at || '') >= String(deja.at || '') ? copie.envoiVerrou : deja.envoiVerrou
        }));
    });
    return Object.keys(map).map(function (id) { return map[id]; }).filter(function (item) {
        return item.titre && item.texte && !item.retire;
    }).sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); });
}

function annonceManquants(item) {
    if (!item || !item.auteurCle) return annonceCles();
    return annonceCles().filter(function (cle) {
        return cle !== item.auteurCle && !(item.acceptations && item.acceptations[cle]);
    });
}

function annonceValidee(item) {
    if (!item || !item.auteurCle) return false;
    return annonceManquants(item).length === 0 && annonceCles().indexOf(item.auteurCle) !== -1;
}

function annonceCompteBadge(items, admin) {
    var liste = annonceFusionner(items || []);
    if (admin) return liste.length;
    return liste.filter(function (item) { return item.publie; }).length;
}

function annonceHeureProgramme(valeur) {
    if (!valeur) return '';
    var date = new Date(valeur);
    if (!isFinite(date.getTime())) return '';
    return date.toISOString();
}

function annonceEstDue(item, maintenant) {
    if (!item || item.retire || item.publie || !item.programmeActif || !annonceValidee(item)) return false;
    var instant = new Date(item.programme).getTime();
    if (!isFinite(instant)) return false;
    return instant <= (maintenant || Date.now());
}

function annonceTexteMail(item) {
    var titre = String(item && item.titre || '').trim();
    var corps = String(item && item.texte || '').trim();
    var texte = 'Bonjour à toutes et à tous,\n\n';
    if (titre) texte += titre + '\n\n';
    texte += corps + '\n\nÀ bientôt,\nL\'équipe Studyplan';
    return texte.slice(0, 4000);
}

/* Maquette 02 « Annonce à la communauté » (galerie des maquettes de mails) :
   même coquille que les autres courriers — fond gris, carte blanche, bandeau
   vert #059669 avec le logo, salutation en gras, signature verte. */
function annonceHtmlMail(item) {
    var echap = typeof boiteEchap === 'function' ? boiteEchap : function (s) { return String(s || ''); };
    var lignes = typeof boiteEchapHtml === 'function' ? boiteEchapHtml : echap;
    var titre = String(item && item.titre || '').trim();
    var titreHtml = titre
        ? '<p style="margin:0 0 18px;font-size:20px;line-height:1.35;font-weight:700;color:#111827;">' + echap(titre) + '</p>'
        : '';
    var paragraphes = String(item && item.texte || '').split(/\n\s*\n/).filter(function (p) { return p.trim(); })
        .map(function (p) { return '<p style="margin:0 0 18px;">' + lignes(p.trim()) + '</p>'; }).join('');
    if (!paragraphes) paragraphes = '<p style="margin:0;">' + lignes(String(item && item.texte || '')) + '</p>';
    return '<div style="display:none;max-height:0;overflow:hidden;">Annonce — Studyplan</div>'
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;">'
        + '<tr><td align="center" style="padding:24px 12px;">'
        + '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;">'
        + '<tr><td style="background:#059669;padding:22px 28px;">'
        + '<table role="presentation" cellpadding="0" cellspacing="0"><tr>'
        + '<td style="padding-right:14px;vertical-align:middle;"><img src="https://sawadogojuliss-byte.github.io/Learning-DP1/images/logo.png" width="46" height="46" alt="Logo Studyplan" style="display:block;border:0;border-radius:12px;background:#ecfdf5;"></td>'
        + '<td style="vertical-align:middle;">'
        + '<p style="margin:0;font-family:Arial,Helvetica,sans-serif;font-size:12px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#d1fae5;">Studyplan</p>'
        + '<p style="margin:6px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:24px;line-height:1.15;font-weight:700;color:#ffffff;">Annonce</p>'
        + '<p style="margin:4px 0 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.3;color:#d1fae5;">Un message de l’équipe</p>'
        + '</td></tr></table></td></tr>'
        + '<tr><td style="padding:32px 28px 28px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1f2937;">'
        + '<p style="margin:0 0 18px;font-size:18px;font-weight:700;color:#111827;">Bonjour à toutes et à tous,</p>'
        + titreHtml
        + paragraphes
        + '<p style="margin:28px 0 0;">À bientôt,</p>'
        + '<p style="margin:4px 0 0;font-weight:700;color:#047857;">L\'équipe Studyplan</p>'
        + '</td></tr></table></td></tr></table>';
}

function annonceNonce(id, email) {
    var s = String(id || '') + '|' + String(email || '').toLowerCase();
    var h = 2166136261;
    var h2 = 0;
    var i;
    for (i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
        h2 = (h2 * 33 + s.charCodeAt(i)) >>> 0;
    }
    var out = ((h >>> 0).toString(16) + (h2 >>> 0).toString(16) + 'annonceenvoi').replace(/[^a-z0-9]/g, '');
    if (out.length < 16) out = (out + 'annonceenvoiok12').slice(0, 24);
    return out.slice(0, 32);
}

function annonceDire(texte, erreur) {
    if (typeof boiteDire === 'function') boiteDire('annonceStatut', texte, erreur);
}

function annoncePoserBadge(badge, nombre) {
    if (!badge) return;
    if (nombre > 0) {
        badge.hidden = false;
        badge.style.display = 'flex';
        badge.textContent = String(nombre);
    } else {
        badge.hidden = true;
        badge.style.display = 'none';
        badge.textContent = '0';
    }
}

function annonceMajMenu() {
    var bouton = document.getElementById('menuAnnonce');
    var admin = typeof boiteEstAdmin === 'function' && boiteEstAdmin();
    var panneau = document.getElementById('panelAnnonce');
    if (panneau && panneau.classList) panneau.classList.toggle('annonce-public', !admin);
    if (bouton) {
        bouton.style.display = admin ? 'none' : 'flex';
        bouton.style.marginTop = '0';
    }
    var nombre = annonceCompteBadge(annonceListe, admin);
    if (nombre > 0 && bouton && !admin) bouton.style.marginTop = '0.85rem';
    annoncePoserBadge(document.getElementById('annonceBadge'), nombre);
    annoncePoserBadge(document.getElementById('adminAnnonceBadge'), nombre);
    annoncePoserBadge(document.getElementById('adminAnnonceBadgePage'), nombre);
    annoncePoserBadge(document.getElementById('annonceBadgePage'), nombre);
}

function annonceDateLisible(iso) {
    if (!iso) return '';
    try {
        return new Date(iso).toLocaleString(annonceLangue('fr-FR','en-GB'), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return '';
    }
}

function annonceCarte(item) {
    var admin = typeof boiteEstAdmin === 'function' && boiteEstAdmin();
    var moi = annonceMoi();
    var echap = typeof boiteEchap === 'function' ? boiteEchap : function (s) { return String(s || ''); };
    var manquants = annonceManquants(item).map(annonceLabel);
    var accords = annonceCles().filter(function (cle) {
        return cle !== item.auteurCle && item.acceptations && item.acceptations[cle];
    }).map(annonceLabel);
    var etat = annonceLangue("Publiée","Published");
    if (!item.publie && item.programmeActif) etat = annonceLangue("Envoi programmé","Scheduled");
    else if (!item.publie && annonceValidee(item)) etat = annonceLangue("Validée · publication en cours","Approved · publishing");
    else if (!item.publie) etat = annonceLangue("En attente de validation","Awaiting approval");
    var actions = '';
    if (admin && !item.publie && !item.programmeActif) {
        if (moi && moi !== item.auteurCle && !(item.acceptations && item.acceptations[moi])) {
            actions += '<button type="button" data-annonce-voir="' + echap(item.id) + '" class="annonce-lire-valider">' + annonceLangue("Lire et valider l’annonce","Read and approve the announcement") + '</button>';
        }

        if (annonceValidee(item)) {
            actions += '<button type="button" data-annonce-publier="' + echap(item.id) + '" class="annonce-reprise">' + annonceLangue("Relancer la publication (3 accords reçus)","Retry publication (3 approvals received)") + '</button>';
        }
        if (moi && moi === item.auteurCle) {
            actions += '<button type="button" data-annonce-retirer="' + echap(item.id) + '" style="width:100%;margin-top:0.55rem;padding:0.7rem 1rem;border:1.5px solid #e5e7eb;border-radius:0.8rem;background:white;color:#6b7280;font-weight:700;cursor:pointer;">' + annonceLangue("Retirer","Remove") + '</button>';
        }
    }
    if (annonceEstAdmin() && item.publie) {
        actions += '<button type="button" data-annonce-renvoyer="' + echap(item.id) + '" style="width:100%;margin-top:0.55rem;padding:0.7rem 1rem;border:1.5px solid #a7f3d0;border-radius:0.8rem;background:white;color:#047857;font-weight:700;cursor:pointer;">' + annonceLangue("Renvoyer les mails manquants","Resend missing emails") + '</button>';
    }
    if (!admin && !item.publie) return '';
    var meta = admin
        ? '<p style="margin:0.35rem 0 0;font-size:0.75rem;color:#6b7280;">' + annonceLangue("Par ","By ") + '' + echap(item.nom || annonceLabel(item.auteurCle)) + ' · ' + echap(etat) + (accords.length ? annonceLangue(" · accords : "," · approvals: ") + echap(accords.join(', ')) : '') + (manquants.length && !item.publie ? annonceLangue(" · il manque : "," · awaiting: ") + echap(manquants.join(', ')) : '') + (item.programme ? ' · ' + echap(annonceDateLisible(item.programme)) : '') + (item.publie ? ' · ' + item.envoyes.length + annonceLangue(" adresse(s) confirmée(s) par le service d’envoi (réception non garantie)"," addresses confirmed by the sending service (delivery not guaranteed)") : '') + '</p>'
        : '<p style="margin:0.35rem 0 0;font-size:0.75rem;color:#6b7280;">' + annonceLangue("De l'équipe Studyplan · ","From the Studyplan team · ") + '' + echap(annonceDateLisible(item.publieAt || item.envoyeAt || item.at)) + '</p>';
    return '<article data-annonce-id="' + echap(item.id) + '" style="background:white;border:1.5px solid #f3f4f6;border-radius:1rem;padding:0.95rem 1rem;margin-bottom:0.75rem;">'
        + '<p style="margin:0;font-size:1.15rem;font-weight:800;color:#059669;">' + annonceLangue("Annonce","Announcement") + '</p>'
        + '<p style="margin:0.35rem 0 0;font-size:0.95rem;font-weight:700;color:#111827;">' + annonceLangue("Chers utilisateurs","Dear users") + '</p>'
        + '<h3 style="margin:0.7rem 0 0;font-size:1rem;color:#111827;">' + echap(item.titre) + '</h3>'
        + meta
        + '<p style="margin:0.7rem 0 0;white-space:pre-wrap;line-height:1.5;color:#1f2937;font-size:0.92rem;">' + echap(item.texte) + '</p>'
        + '<p style="margin:1rem 0 0;color:#1f2937;">' + annonceLangue("À bientôt,","See you soon,") + '</p>'
        + '<p style="margin:0.15rem 0 0;font-weight:800;color:#047857;">' + annonceLangue("L'équipe Studyplan","The Studyplan team") + '</p>'
        + actions
        + '</article>';
}

function annonceRendre() {
    annonceMajMenu();
    var liste = document.getElementById('annonceListe');
    var composer = document.getElementById('annonceComposer');
    if (composer) composer.style.display = annonceEstAdmin() ? 'block' : 'none';
    if (!liste) return;
    var cartes = (annonceEstAdmin() ? annonceBrouillons.map(annonceCarteBrouillon) : []).concat(annonceListe.map(annonceCarte).filter(Boolean)).join('');
    liste.innerHTML = cartes || '<p style="color:#6b7280;font-size:0.9rem;">' + annonceLangue("Aucune annonce pour le moment.","No announcements yet.") + '</p>';
    annonceMajLangue();
}

function annonceDepuisDoc(doc) {
    doc = doc || {};
    return [].concat(doc.annonces || []).filter(function (item) { return item && item.type === 'annonce'; });
}

function annonceLireFichier() {
    var lire = typeof boiteFetch === 'function' ? boiteFetch : function (url) { return fetch(url); };
    return lire('data/annonces.json?t=' + Date.now(), { cache: 'no-store' }, 12000)
        .then(function (res) { return res.ok ? res.json() : {}; })
        .then(annonceDepuisDoc)
        .catch(function () { return []; });
}

function annonceEnAttentePourMoi() {
    if (!annonceEstAdmin()) return [];
    var moi = annonceMoi();
    if (!moi) return [];
    return annonceListe.filter(function (item) {
        return !item.publie && !item.programmeActif && item.auteurCle !== moi && !(item.acceptations && item.acceptations[moi]);
    });
}

function annonceAlerteCle() {
    var session = typeof boiteSession === 'function' ? boiteSession() : null;
    return 'studyPlanIB_annoncesAlerte:' + String(session && session.sub || '');
}

function annonceAlertesVues() {
    try {
        var vus = JSON.parse(sessionStorage.getItem(annonceAlerteCle()) || '[]');
        return Array.isArray(vus) ? vus : [];
    } catch (e) { return []; }
}

function annonceMarquerAlerte(ids) {
    try {
        var vus = annonceAlertesVues();
        (ids || []).forEach(function (id) { if (vus.indexOf(id) === -1) vus.push(id); });
        sessionStorage.setItem(annonceAlerteCle(), JSON.stringify(vus.slice(-40)));
    } catch (e) {}
}

function annonceFermerAlerte() {
    var el = document.getElementById('annonceAlerte');
    if (el) el.remove();
}

function annonceOuvrirAlerte(id) {
    if (typeof document === 'undefined' || !document.body || !annonceEstAdmin()) return;
    var attentes = id ? annonceEnAttentePourMoi().filter(function (item) { return item.id === id; })
        : annonceEnAttentePourMoi().filter(function (item) { return annonceAlertesVues().indexOf(item.id) === -1; });
    if (!attentes.length || (!id && document.getElementById('boiteAlerteRetours'))) return;
    if (!id && document.getElementById('panelAnnonce').classList.contains('active')) return;
    var item = attentes[0];
    annonceFermerAlerte();
    var echap = typeof boiteEchap === 'function' ? boiteEchap : function (s) { return String(s || ''); };
    var el = document.createElement('div');
    el.id = 'annonceAlerte';
    el.className = 'annonce-validation-fond';
    el.__annonceItem = item;
    el.innerHTML = '<section class="annonce-validation" role="dialog" aria-modal="true" aria-labelledby="annonceValidationTitre" tabindex="-1">' +
        '<p class="annonce-validation-surtitre">' + annonceLangue("📣 ANNONCE · VALIDATION","📣 ANNOUNCEMENT · APPROVAL") + '</p>' +
        '<h3 id="annonceValidationTitre">' + annonceLangue("Une annonce attend ta validation","An announcement needs your approval") + '</h3>' +
        '<p class="annonce-validation-auteur">' + annonceLangue("De ","From ") + echap(item.nom || annonceLabel(item.auteurCle)) +
        (item.programme ? annonceLangue(" · envoi prévu "," · scheduled for ") + echap(annonceDateLisible(item.programme)) : '') + '</p>' +
        '<div class="annonce-validation-lecture"><strong>' + echap(item.titre) + '</strong><p>' + echap(item.texte) + '</p></div>' +
        '<p class="annonce-validation-note">' + annonceLangue("Lis l’annonce avant de donner ton accord. Il faut trois accords distincts. Le dernier déclenche la publication ou l’envoi programmé.","Read the announcement before approving it. Three separate approvals are required. The last one triggers publication or the scheduled send.") + '</p>' +
        '<p class="annonce-validation-erreur" role="alert" aria-live="polite"></p>' +
        '<div class="annonce-validation-actions"><button type="button" data-annonce-confirmer>' + annonceLangue("✓ J’ai lu, je valide l’envoi","✓ I have read it and approve sending") + '</button>' +
        '<button type="button" data-annonce-plus-tard>' + annonceLangue("Plus tard","Later") + '</button></div></section>';
    document.body.appendChild(el);
    annonceMarquerAlerte([item.id]);
    var precedent = document.activeElement;
    el.querySelector('[role="dialog"]').focus();
    function fermer() { annonceFermerAlerte(); if (precedent && precedent.isConnected) precedent.focus(); }
    el.querySelector('[data-annonce-plus-tard]').onclick = fermer;
    el.querySelector('[data-annonce-confirmer]').onclick = function () {
        var bouton = this;
        bouton.disabled = true;
        annonceAccepter(item.id).then(function (sauve) {
            if (!sauve) { bouton.disabled = false; return; }
            fermer();
        }).catch(function () {
            el.querySelector('.annonce-validation-erreur').textContent = annonceLangue("L’accord n’a pas été enregistré. Réessaie.","Approval was not saved. Try again.");
            bouton.disabled = false;
        });
    };
    el.onkeydown = function (event) {
        if (event.key === 'Escape') { event.preventDefault(); fermer(); }
        if (event.key === 'Tab') {
            var boutons = Array.from(el.querySelectorAll('button:not(:disabled)'));
            if (event.shiftKey && document.activeElement === boutons[0]) { event.preventDefault(); boutons[boutons.length - 1].focus(); }
            else if (!event.shiftKey && document.activeElement === boutons[boutons.length - 1]) { event.preventDefault(); boutons[0].focus(); }
        }
    };
}

function annonceCharger(force) {
    var distant = (force || !annonceListe.length) && typeof boiteChargerListes === 'function'
        ? boiteChargerListes(!!force).then(function (fusion) { return fusion && fusion.annonces || []; }).catch(function () { return []; })
        : Promise.resolve(annonceListe);
    return Promise.all([annonceLireFichier(), distant]).then(function (parts) {
        annonceListe = annonceFusionner([].concat(parts[0], parts[1]));
        annonceRendre();
        annonceOuvrirAlerte();
        return annonceListe;
    });
}

function annonceSauver(record) {
    var copie = annonceNormaliser(record);
    copie.at = copie.at || new Date().toISOString();
    var precedente = annonceListe.slice();
    annonceListe = annonceFusionner(annonceListe.concat([copie]));
    annonceRendre();
    if (typeof boiteGarderVu === 'function') boiteGarderVu(copie);
    if (typeof boiteListesCache !== 'undefined' && boiteListesCache) {
        boiteListesCache.annonces = annonceFusionner((boiteListesCache.annonces || []).concat([copie]));
    }
    var envoi = typeof boiteEnvoyer === 'function' ? boiteEnvoyer(copie) : Promise.reject(new Error('stockage_indisponible'));
    return envoi.then(function (ok) {
        if (!ok) throw new Error('stockage_indisponible');
        return copie;
    }).catch(function (err) {
        annonceListe = precedente;
        if (typeof boiteListesCache !== 'undefined' && boiteListesCache) boiteListesCache.annonces = precedente;
        annonceRendre();
        throw err;
    });
}

function annonceUtilisateur() {
    if (!annonceEstAdmin()) return Promise.reject(new Error('admin_requis'));
    return boiteFirebasePret().then(function (user) {
        var session = boiteSession();
        var google = user && (user.providerData || []).filter(function (p) { return p.providerId === 'google.com'; })[0];
        if (!user || !google || !session || String(google.uid) !== String(session.sub)) {
            throw new Error('compte_admin_non_confirme');
        }
        return user;
    });
}

/* Un brouillon ne va JAMAIS dans « publie » (lisible par les élèves).
   Il reste dans comptes/{uid}, protégé par les règles déjà en place. */
function annonceLireBrouillons() {
    if (!annonceEstAdmin()) return Promise.resolve([]);
    return annonceUtilisateur().then(function (user) {
        return firebase.firestore().collection('comptes').doc(user.uid).get();
    }).then(function (snap) {
        var map = snap && snap.exists && snap.data().annoncesBrouillons || {};
        annonceBrouillons = Object.keys(map).map(function (id) { return map[id]; }).filter(function (item) {
            return item && item.brouillon === 1 && item.auteurCle === annonceMoi();
        }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); }).slice(0, 10);
        annonceRendre();
        return annonceBrouillons;
    });
}

function annonceSauverBrouillon(record) {
    if (!annonceEstAdmin() || !annonceMoi() || annonceTrouver(record.id) ||
        (!annonceBrouillonCourant && annonceBrouillons.length >= 10)) return Promise.reject(new Error('brouillons_limite'));
    return annonceUtilisateur().then(function (user) {
        var data = { annoncesBrouillons: {} };
        data.annoncesBrouillons[record.id] = record;
        return firebase.firestore().collection('comptes').doc(user.uid).set(data, { merge: true });
    }).then(function () {
        annonceBrouillonCourant = record.id;
        annonceBrouillons = [record].concat(annonceBrouillons.filter(function (b) { return b.id !== record.id; })).slice(0, 10);
        annonceRendre();
        return record;
    });
}

function annonceEffacerBrouillon(id) {
    if (!id) return Promise.resolve();
    return annonceUtilisateur().then(function (user) {
        var champ = new firebase.firestore.FieldPath('annoncesBrouillons', id);
        return firebase.firestore().collection('comptes').doc(user.uid).update(champ, firebase.firestore.FieldValue.delete());
    }).then(function () {
        annonceBrouillons = annonceBrouillons.filter(function (b) { return b.id !== id; });
        annonceBrouillonCourant = '';
        annonceRendre();
    });
}

function annonceCarteBrouillon(item) {
    var echap = typeof boiteEchap === 'function' ? boiteEchap : function (s) { return String(s || ''); };
    return '<article data-annonce-id="' + echap(item.id) + '" class="annonce-brouillon"><span class="annonce-brouillon-tag">' + annonceLangue("BROUILLON PRIVÉ · PAS ENCORE SOUMIS","PRIVATE DRAFT · NOT YET SUBMITTED") + '</span>' +
        '<h4>' + echap(item.titre) + '</h4><p>' + echap(item.texte) + '</p>' +
        '<button type="button" data-annonce-reprendre="' + echap(item.id) + '">' + annonceLangue("Reprendre la rédaction","Continue editing") + '</button>' +
        '<button type="button" data-annonce-supprimer-brouillon="' + echap(item.id) + '">' + annonceLangue("Supprimer ce brouillon","Delete this draft") + '</button></article>';
}

function annonceReprendreBrouillon(id) {
    if (!annonceEstAdmin()) return;
    var item = annonceBrouillons.find(function (b) { return b.id === id; });
    if (!item) return;
    annonceBrouillonCourant = id;
    document.getElementById('annonceTitre').value = item.titre;
    document.getElementById('annonceTexte').value = item.texte;
    var date = document.getElementById('annonceProgramme');
    if (date) {
        var quand = new Date(item.programme);
        date.value = item.programme && isFinite(quand.getTime())
            ? new Date(quand.getTime() - quand.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
    }
    document.getElementById('annonceComposer').scrollIntoView({ block: 'start' });
    document.getElementById('annonceTitre').focus();
    annonceDire(annonceLangue("Brouillon chargé. Enregistre-le ou soumets-le aux autres administrateurs.","Draft loaded. Save it or submit it to the other administrators."), false);
}

function annonceDestinataires(fusion, comptes) {
    var map = {};
    function ajouter(email, nom) {
        var propre = String(email || '').trim().toLowerCase();
        if (typeof boiteEmailValide === 'function' && !boiteEmailValide(propre)) return;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(propre)) return;
        if (propre === 'ibstudyplan@gmail.com') return;
        if (!map[propre]) map[propre] = { email: propre, nom: String(nom || '').trim() };
        else if (nom && !map[propre].nom) map[propre].nom = String(nom).trim();
    }
    (comptes || []).forEach(function (compte) {
        ajouter(compte && (compte.email || compte.google), compte && compte.nom);
    });
    ['emplois', 'questions', 'feedbacks', 'profils'].forEach(function (cle) {
        ((fusion && fusion[cle]) || []).forEach(function (item) {
            ajouter(item && (item.google || item.email), item && (item.nom || item.googleNom));
        });
    });
    var session = typeof boiteSession === 'function' ? boiteSession() : null;
    if (session) ajouter(session.email, typeof boiteNom === 'function' ? boiteNom() : session.name);
    return Object.keys(map).map(function (email) { return map[email]; }).slice(0, 40);
}

function annonceLireComptes() {
    /* Les destinataires viennent de la boîte privée, que seuls les
       admins peuvent lire : plus de fichier de comptes public. */
    return Promise.resolve([]);
}

function annoncePosterMail(email, nom, item) {
    var quand = new Date();
    var sujet = ('Annonce — ' + String(item.titre || 'Studyplan') + ' — Studyplan').slice(0, 180);
    var nonce = annonceNonce(item.id, email);
    return Promise.all([
        boiteUrlScript(),
        typeof boiteSecretMail === 'function' ? boiteSecretMail() : Promise.reject(new Error('script'))
    ]).then(function (prets) {
        var url = prets[0];
        var payload = {
            secret: prets[1],
            nonce: nonce,
            to: email,
            replyTo: typeof BOITE_EXPEDITEUR !== 'undefined' ? BOITE_EXPEDITEUR : 'ibstudyplan@gmail.com',
            subject: sujet,
            text: annonceTexteMail(item, nom, quand),
            html: annonceHtmlMail(item, nom, quand)
        };
        function secours() {
            if (typeof boitePosterChamps === 'function') {
                return boitePosterChamps(url, payload).catch(function () {
                    return boitePosterFormulaire(url, payload);
                });
            }
            return Promise.reject(new Error('mail'));
        }
        return fetch(url, {
            method: 'POST',
            redirect: 'follow',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payload)
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                if (res.ok && typeof boiteMailAccepte === 'function' && boiteMailAccepte(data, nonce)) return data;
                return secours();
            });
        }).catch(secours);
    });
}

function annonceEnvoyerMails(item) {
    var fusion = typeof boiteListesCache !== 'undefined' ? boiteListesCache : null;
    var registre = typeof boiteChargerRegistreEmails === 'function' ? boiteChargerRegistreEmails(true) : Promise.resolve([]);
    return registre.then(function (emailsRegistre) {
    return annonceLireComptes().then(function (comptes) {
        var destinataires = annonceDestinataires(fusion, (comptes || []).concat(emailsRegistre || [])).filter(function (personne) {
            return item.envoyes.indexOf(personne.email) === -1;
        });
        return destinataires.reduce(function (chaine, personne) {
            return chaine.then(function (etat) {
                return annoncePosterMail(personne.email, personne.nom, item).then(function () {
                    etat.ok.push(personne.email);
                    return etat;
                }).catch(function () {
                    etat.ko.push(personne.email);
                    return etat;
                });
            });
        }, Promise.resolve({ ok: [], ko: [], total: destinataires.length }));
    });
    });
}

function annonceMarquerEnvoyee(item, resultat) {
    var envoyes = item.envoyes.slice();
    (resultat.ok || []).forEach(function (email) {
        if (envoyes.indexOf(email) === -1) envoyes.push(email);
    });
    var maintenant = new Date().toISOString();
    return annonceSauver(Object.assign({}, item, {
        at: maintenant,
        publie: 1,
        publieAt: item.publieAt || maintenant,
        envoyeAt: resultat.ok && resultat.ok.length ? maintenant : item.envoyeAt,
        envoyes: envoyes,
        envoiVerrou: ''
    })).then(function (sauve) {
        return { item: sauve, resultat: resultat };
    });
}

function annoncePublierMaintenant(item) {
    if (!annonceEstAdmin() || !annonceValidee(item) || item.publie) return Promise.resolve(null);
    annonceDire(annonceLangue("Publication et envoi vers les boîtes mail…","Publishing and sending emails…"), false);
    var maintenant = new Date().toISOString();
    var pret = Object.assign({}, item, { publie: 1, publieAt: maintenant, at: maintenant, programmeActif: item.programme ? 1 : 0 });
    return annonceSauver(pret).then(function (sauve) {
        return annonceEnvoyerMails(sauve).then(function (resultat) {
            return annonceMarquerEnvoyee(sauve, resultat);
        });
    }).then(function (etat) {
        var ko = etat && etat.resultat ? etat.resultat.ko.length : 0;
        var ok = etat && etat.resultat ? etat.resultat.ok.length : 0;
        if (!ok && !ko) annonceDire(annonceLangue("Annonce publiée sur le site. Aucune adresse mail connue, donc aucun mail n'est parti.","Announcement published on the site. No email addresses are known, so no emails were sent."), true);
        else if (!ok && ko) annonceDire(annonceLangue("L'annonce est publiée sur le site, mais le mail n'a pas pu partir. Réessaie depuis un compte admin.","The announcement is published on the site, but the email could not be sent. Try again from an admin account."), true);
        else if (ko) annonceDire(annonceLangue('Annonce publiée. ' + ok + ' mail' + (ok > 1 ? 's' : '') + ' parti' + (ok > 1 ? 's' : '') + ', ' + ko + ' en échec.', 'Announcement published. ' + ok + ' email' + (ok === 1 ? '' : 's') + ' sent, ' + ko + ' failed.'), true);
        else annonceDire(annonceLangue("Annonce publiée. Elle est partie dans les boîtes mail.","Announcement published and sent to the email addresses."), false);
        return etat;
    });
}

function annonceProgrammer(item) {
    if (!annonceEstAdmin() || !annonceValidee(item) || item.publie) return Promise.resolve(null);
    var quand = new Date(item.programme).getTime();
    if (!item.programme || !isFinite(quand)) return annoncePublierMaintenant(item);
    if (quand <= Date.now()) return annoncePublierMaintenant(item);
    return annonceSauver(Object.assign({}, item, {
        at: new Date().toISOString(),
        programmeActif: 1,
        publie: 0
    })).then(function () {
        annonceDire(annonceLangue('Envoi programmé le ','Scheduled for ') + annonceDateLisible(item.programme) + annonceLangue(', après les trois accords.',', after the three approvals.'), false);
    });
}

function annonceRevendiquer(item) {
    var verrou = new Date().toISOString();
    return annonceSauver(Object.assign({}, item, { at: verrou, envoiVerrou: verrou })).then(function () {
        return new Promise(function (resolve) { setTimeout(resolve, 1200); });
    }).then(function () {
        return annonceCharger(true);
    }).then(function (liste) {
        var frais = null;
        liste.some(function (candidat) {
            if (candidat.id === item.id) { frais = candidat; return true; }
            return false;
        });
        if (!frais || frais.envoiVerrou !== verrou || frais.publie) return null;
        return frais;
    });
}

function annonceEnvoyerDues() {
    if (annonceEnvoiEnCours || annonceSessionEnvoi) return Promise.resolve();
    var dues = annonceListe.filter(function (item) { return annonceEstDue(item); });
    if (!dues.length) return Promise.resolve();
    annonceEnvoiEnCours = true;
    annonceSessionEnvoi = true;
    return dues.reduce(function (chaine, item) {
        return chaine.then(function () {
            return annonceRevendiquer(item).then(function (frais) {
                if (!frais) return null;
                return annonceEnvoyerMails(frais).then(function (resultat) {
                    return annonceMarquerEnvoyee(frais, resultat);
                });
            });
        });
    }, Promise.resolve()).then(function () {
        annonceEnvoiEnCours = false;
        annonceRendre();
    }).catch(function () {
        annonceEnvoiEnCours = false;
    });
}

function annonceTrouver(id) {
    var trouve = null;
    annonceListe.some(function (item) {
        if (item.id === id) { trouve = item; return true; }
        return false;
    });
    return trouve;
}

function annonceAccepter(id) {
    if (!annonceEstAdmin() || annonceAccordEnCours) return Promise.resolve(false);
    var item = annonceTrouver(id);
    var moi = annonceMoi();
    if (!item || item.publie || item.programmeActif || !moi || moi === item.auteurCle ||
        (item.acceptations && item.acceptations[moi])) return Promise.resolve(false);
    annonceAccordEnCours = true;
    var acceptations = Object.assign({}, item.acceptations);
    acceptations[moi] = new Date().toISOString();
    return annonceUtilisateur().then(function () {
        return annonceSauver(Object.assign({}, item, { at: acceptations[moi], acceptations: acceptations }));
    }).then(function (sauve) {
        annonceDire(annonceLangue("Accord enregistré.","Approval saved."), false);
        if (annonceValidee(sauve)) {
            var futur = sauve.programme && new Date(sauve.programme).getTime() > Date.now();
            return (futur ? annonceProgrammer(sauve) : annoncePublierMaintenant(sauve))
                .then(function () { return true; }).catch(function () {
                    annonceDire(annonceLangue("Accord enregistré, mais publication interrompue. Utilise « Relancer la publication » dans la liste.","Approval saved, but publication was interrupted. Use “Retry publication” in the list."), true);
                    return true;
                });
        }
        return true;
    }).catch(function (err) {
        annonceDire(annonceLangue("La validation ou la publication a échoué. Vérifie l’état avant de réessayer.","Approval or publication failed. Check the status before trying again."), true);
        throw err;
    }).then(function (res) { annonceAccordEnCours = false; return res; }, function (err) { annonceAccordEnCours = false; throw err; });
}

function annonceRetirer(id) {
    if (!annonceEstAdmin()) return;
    var item = annonceTrouver(id);
    var moi = annonceMoi();
    if (!item || item.publie || moi !== item.auteurCle) return;
    annonceSauver(Object.assign({}, item, { at: new Date().toISOString(), retire: 1 })).then(function () {
        annonceListe = annonceListe.filter(function (candidat) { return candidat.id !== id; });
        annonceRendre();
        annonceDire(annonceLangue("Annonce retirée.","Announcement removed."), false);
    });
}

function annonceRenvoyer(id) {
    if (!annonceEstAdmin() || annonceEnvoiEnCours) return;
    var item = annonceTrouver(id);
    if (!item || !item.publie) return;
    annonceEnvoiEnCours = true;
    annonceDire(annonceLangue("Nouvel essai vers les adresses qui n'ont pas encore reçu le mail…","Retrying addresses that have not yet received the email…"), false);
    annonceEnvoyerMails(item).then(function (resultat) {
        return annonceMarquerEnvoyee(item, resultat);
    }).then(function (etat) {
        var ok = etat && etat.resultat ? etat.resultat.ok.length : 0;
        var ko = etat && etat.resultat ? etat.resultat.ko.length : 0;
        if (!ok && !ko) annonceDire(annonceLangue("Aucun mail manquant. Les adresses connues ont déjà reçu cette annonce.","No emails are missing. The known addresses have already received this announcement."), false);
        else if (!ok) annonceDire(annonceLangue("Le mail n'a pas pu partir. Réessaie plus tard.","The email could not be sent. Please try again later."), true);
        else if (ko) annonceDire(annonceLangue(ok + ' mail' + (ok > 1 ? 's' : '') + ' parti' + (ok > 1 ? 's' : '') + ', ' + ko + ' encore en échec.', ok + ' email' + (ok === 1 ? '' : 's') + ' sent, ' + ko + ' still failed.'), true);
        else annonceDire(annonceLangue(ok + ' mail' + (ok > 1 ? 's' : '') + ' parti' + (ok > 1 ? 's' : '') + '.', ok + ' email' + (ok === 1 ? '' : 's') + ' sent.'), false);
    }).catch(function () {
        annonceDire(annonceLangue("Le mail n'a pas pu partir. Réessaie plus tard.","The email could not be sent. Please try again later."), true);
    }).then(function () {
        annonceEnvoiEnCours = false;
        annonceRendre();
    });
}

function annonceLancerPublication(id) {
    if (!annonceEstAdmin() || annonceEnvoiEnCours) return;
    var item = annonceTrouver(id);
    if (!item || !annonceValidee(item)) {
        annonceDire(annonceLangue("Les trois autres comptes doivent d'abord accepter.","The other three accounts must approve first."), true);
        return;
    }
    annonceEnvoiEnCours = true;
    var futur = item.programme && new Date(item.programme).getTime() > Date.now();
    var action = futur ? annonceProgrammer(item) : annoncePublierMaintenant(item);
    Promise.resolve(action).catch(function () {
        annonceDire(annonceLangue("La publication n'a pas abouti. Réessaie.","Publication did not complete. Please try again."), true);
    }).then(function () {
        annonceEnvoiEnCours = false;
        annonceRendre();
    });
}

function annonceMontrerAnalyse(texte, erreurs) {
    var zone = document.getElementById('annonceAnalyse');
    if (!zone) return;
    if (!erreurs || !erreurs.length) {
        zone.innerHTML = '';
        return;
    }
    var echap = typeof boiteEchap === 'function' ? boiteEchap : function (s) { return String(s || ''); };
    var lignes = erreurs.map(function (err) {
        var extrait = texte.slice(err.debut, err.fin);
        var suggestion = err.suggestions && err.suggestions.length ? ' Suggestion : « ' + err.suggestions[0] + ' ».' : '';
        return '<li style="margin:0.35rem 0;"><strong>' + echap(err.type || 'À corriger') + '.</strong> « ' + echap(extrait) + ' » — ' + echap(err.message || '') + echap(suggestion) + '</li>';
    }).join('');
    zone.innerHTML = '<div style="margin-top:0.7rem;background:#fffbeb;border:1.5px solid #fcd34d;border-radius:0.8rem;padding:0.75rem 0.8rem;">'
        + '<p style="font-weight:800;color:#92400e;margin:0;">Corrige ces points avant de soumettre.</p>'
        + '<ul style="margin:0.55rem 0 0;padding-left:1.1rem;color:#78350f;font-size:0.84rem;">' + lignes + '</ul>'
        + '<button type="button" id="annonceMalgre" style="width:100%;margin-top:0.7rem;padding:0.7rem 1rem;border:1.5px solid #d97706;border-radius:0.8rem;background:white;color:#92400e;font-weight:800;cursor:pointer;">Soumettre malgré ces remarques</button>'
        + '</div>';
}

function annonceSoumettre(forcer, garder) {
    if (!annonceEstAdmin()) {
        annonceDire(annonceLangue("Seuls les comptes administrateur peuvent écrire une annonce.","Only administrator accounts can write an announcement."), true);
        return;
    }
    var titreEl = document.getElementById('annonceTitre');
    var texteEl = document.getElementById('annonceTexte');
    var programmeEl = document.getElementById('annonceProgramme');
    var titre = titreEl ? titreEl.value.trim() : '';
    var texte = texteEl ? texteEl.value.trim() : '';
    if (titre.length < 3) {
        annonceDire(annonceLangue("Le titre est obligatoire.","A title is required."), true);
        return;
    }
    if (texte.length < 3) {
        annonceDire(annonceLangue("Écris le message avant de le soumettre.","Write the message before submitting it."), true);
        return;
    }
    var auteurCle = annonceMoi();
    if (!auteurCle) {
        annonceDire(annonceLangue("Ce nom n'est pas reconnu comme l'un des quatre comptes admin.","This name is not recognised as one of the four admin accounts."), true);
        return;
    }
    function envoyer() {
        if (annonceBrouillonCourant && annonceTrouver(annonceBrouillonCourant)) {
            annonceDire(annonceLangue("Cette annonce a déjà été soumise. Commence une nouvelle annonce.","This announcement has already been submitted. Start a new announcement."), true);
            return;
        }
        var programme = programmeEl && programmeEl.value ? annonceHeureProgramme(programmeEl.value) : '';
        var record = {
            type: 'annonce',
            id: annonceBrouillonCourant || (typeof boiteId === 'function' ? boiteId('a') : ('a' + Date.now().toString(16))),
            at: new Date().toISOString(),
            titre: titre.slice(0, 80), texte: texte.slice(0, 1500),
            nom: typeof boiteNom === 'function' ? boiteNom() : '', auteurCle: auteurCle,
            programme: programme, programmeActif: 0, acceptations: {},
            publie: 0, retire: 0, envoyes: []
        };
        if (garder) {
            record.brouillon = 1;
            annonceSauverBrouillon(record).then(function () {
                annonceDire(annonceLangue("Brouillon privé enregistré. Aucun accord demandé, aucun envoi.","Private draft saved. No approval requested and nothing sent."), false);
            }).catch(function () { annonceDire(annonceLangue("Brouillon non enregistré. Réessaie une fois connecté.","Draft not saved. Try again after signing in."), true); });
            return;
        }
        annonceDire(annonceLangue("Soumission aux trois autres comptes…","Submitting to the other three accounts…"), false);
        annonceUtilisateur().then(function () { return annonceSauver(record); }).then(function () {
            if (titreEl) titreEl.value = '';
            if (texteEl) texteEl.value = '';
            if (programmeEl) programmeEl.value = '';
            annonceMontrerAnalyse('', []);
            if (!annonceBrouillonCourant) {
                annonceDire(annonceLangue("Annonce soumise. En attente des trois accords.","Announcement submitted. Awaiting three approvals."), false);
                return;
            }
            return annonceEffacerBrouillon(record.id).then(function () {
                annonceDire(annonceLangue("Annonce soumise. En attente des trois accords.","Announcement submitted. Awaiting three approvals."), false);
            }).catch(function () {
                annonceDire(annonceLangue("Annonce soumise, mais le brouillon reste visible. Ne la soumets pas une deuxième fois.","Announcement submitted, but the draft is still visible. Do not submit it again."), true);
            });
        }).catch(function () {
            annonceDire(annonceLangue("L'annonce n'a pas pu être partagée. Réessaie.","The announcement could not be shared. Try again."), true);
        });
    }
    if (garder || forcer || typeof langueAnalyser !== 'function') {
        envoyer();
        return;
    }
    annonceDire(annonceLangue("Vérification de l'orthographe, de la grammaire et de la conjugaison…","Checking spelling, grammar and verb forms…"), false);
    langueAnalyser(texte.slice(0, 1500)).then(function (erreurs) {
        if (erreurs && erreurs.length) {
            annonceDire(annonceLangue("Le message n'a pas été soumis. Les erreurs sont indiquées ci-dessous.","The message was not submitted. The issues are shown below."), true);
            annonceMontrerAnalyse(texte.slice(0, 1500), erreurs);
            var bouton = document.getElementById('annonceMalgre');
            if (bouton) bouton.onclick = function () { annonceSoumettre(true); };
            return;
        }
        envoyer();
    }).catch(function () {
        envoyer();
    });
}

function initAnnonce() {
    if (typeof boiteMajMenu === 'function') boiteMajMenu();
    annonceRendre();
    annonceLireBrouillons().catch(function () {});
    annonceCharger(true).then(annonceEnvoyerDues).catch(function () {});
    if (annonceBranchee) return;
    annonceBranchee = true;
    var envoi = document.getElementById('annonceEnvoi');
    if (envoi) envoi.onclick = function () { annonceSoumettre(false, false); };
    var brouillon = document.getElementById('annonceGarderBrouillon');
    if (brouillon) brouillon.onclick = function () { annonceSoumettre(false, true); };
    var nouveau = document.getElementById('annonceNouveau');
    if (nouveau) nouveau.onclick = function () {
        annonceBrouillonCourant = '';
        ['annonceTitre','annonceTexte','annonceProgramme'].forEach(function (id) { document.getElementById(id).value = ''; });
        annonceDire(annonceLangue("Nouvelle annonce vierge. Les brouillons enregistrés restent dans la liste.","New blank announcement. Saved drafts remain in the list."), false);
    };
    var liste = document.getElementById('annonceListe');
    if (liste && !liste.__annonce) {
        liste.__annonce = true;
        liste.addEventListener('click', function (e) {
            var voir = e.target && e.target.closest ? e.target.closest('[data-annonce-voir]') : null;
            var reprendre = e.target && e.target.closest ? e.target.closest('[data-annonce-reprendre]') : null;
            var supprimerBrouillon = e.target && e.target.closest ? e.target.closest('[data-annonce-supprimer-brouillon]') : null;
            var publier = e.target && e.target.closest ? e.target.closest('[data-annonce-publier]') : null;
            var retirer = e.target && e.target.closest ? e.target.closest('[data-annonce-retirer]') : null;
            var renvoyer = e.target && e.target.closest ? e.target.closest('[data-annonce-renvoyer]') : null;
            if (voir) annonceOuvrirAlerte(voir.getAttribute('data-annonce-voir'));
            if (reprendre) annonceReprendreBrouillon(reprendre.getAttribute('data-annonce-reprendre'));
            if (supprimerBrouillon) annonceEffacerBrouillon(supprimerBrouillon.getAttribute('data-annonce-supprimer-brouillon')).catch(function () {
                annonceDire(annonceLangue("Impossible de supprimer ce brouillon. Réessaie.","Unable to delete this draft. Try again."), true);
            });
            if (publier) annonceLancerPublication(publier.getAttribute('data-annonce-publier'));
            if (retirer) annonceRetirer(retirer.getAttribute('data-annonce-retirer'));
            if (renvoyer) annonceRenvoyer(renvoyer.getAttribute('data-annonce-renvoyer'));
        });
    }
}

if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { annonceCharger(false).then(annonceEnvoyerDues).catch(function () {}); });
    } else {
        setTimeout(function () { annonceCharger(false).then(annonceEnvoyerDues).catch(function () {}); }, 400);
    }
}

function annonceMajLangue() {
    var panel=document.getElementById('panelAnnonce'); if(!panel)return;
    var titre=panel.querySelector('.admin-page-entete h2');
    if(titre && titre.firstChild && titre.querySelector('em')) { titre.firstChild.nodeValue=annonceLangue('Des nouvelles, ','News, ');titre.querySelector('em').textContent=annonceLangue('au bon moment.','right on time.'); }
    var liste=document.getElementById('annonceListe');
    if(liste) {
        var contenu=(annonceEstAdmin()?annonceBrouillons.map(annonceCarteBrouillon):[]).concat(annonceListe.map(annonceCarte).filter(Boolean)).join('');
        var copie=document.createElement('div');copie.innerHTML=contenu || '<p style="color:#6b7280;font-size:0.9rem;">'+annonceLangue('Aucune annonce pour le moment.','No announcements yet.')+'</p>';
        function compatible(a,b) {
            if(a.nodeType!==b.nodeType || a.nodeName!==b.nodeName || a.childNodes.length!==b.childNodes.length)return false;
            if(a.nodeType===1 && ['data-annonce-id','data-annonce-voir','data-annonce-reprendre','data-annonce-publier','data-annonce-retirer','data-annonce-renvoyer','data-annonce-supprimer-brouillon'].some(function(x){return a.getAttribute(x)!==b.getAttribute(x);}))return false;
            for(var i=0;i<a.childNodes.length;i++)if(!compatible(a.childNodes[i],b.childNodes[i]))return false;
            return true;
        }
        function textes(a,b) { if(a.nodeType===3){a.nodeValue=b.nodeValue;return;}for(var i=0;i<a.childNodes.length;i++)textes(a.childNodes[i],b.childNodes[i]); }
        if(compatible(liste,copie))textes(liste,copie);
    }
    var alerte=document.getElementById('annonceAlerte');
    if(alerte && alerte.__annonceItem){
        var item=alerte.__annonceItem;
        alerte.querySelector('.annonce-validation-surtitre').textContent=annonceLangue('📣 ANNONCE · VALIDATION','📣 ANNOUNCEMENT · APPROVAL');
        alerte.querySelector('#annonceValidationTitre').textContent=annonceLangue('Une annonce attend ta validation','An announcement needs your approval');
        alerte.querySelector('.annonce-validation-auteur').textContent=annonceLangue('De ','From ')+(item.nom||annonceLabel(item.auteurCle))+(item.programme?annonceLangue(' · envoi prévu ',' · scheduled for ')+annonceDateLisible(item.programme):'');
        alerte.querySelector('.annonce-validation-note').textContent=annonceLangue('Lis l’annonce avant de donner ton accord. Il faut trois accords distincts. Le dernier déclenche la publication ou l’envoi programmé.','Read the announcement before approving it. Three separate approvals are required. The last one triggers publication or the scheduled send.');
        alerte.querySelector('[data-annonce-confirmer]').textContent=annonceLangue('✓ J’ai lu, je valide l’envoi','✓ I have read it and approve sending');
        alerte.querySelector('[data-annonce-plus-tard]').textContent=annonceLangue('Plus tard','Later');
    }
}
if (typeof document !== 'undefined') {
    document.addEventListener('studyplan:langue',annonceMajLangue);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',annonceMajLangue);else annonceMajLangue();
}
