/* ============================================================
   PAGE Tutoriel
   Les comptes administrateurs publient des vidéos.
   Les autres ne font que les regarder, et seulement après la première publication.
   Vue : pages/tutoriel.html
   ============================================================ */

var TUTORIEL_CLE = 'studyPlanIB_tutoriels';
var TUTORIEL_SUPPRESSIONS_COLLECTION = 'demandes_suppression_tutoriels';
var TUTORIEL_SUPPRESSION_QUORUM = 3;
var TUTORIEL_MAIL_COLLECTION = 'campagnes_tutoriels';
var TUTORIEL_MAIL_LOT = 100;
var tutorielSuppressions = {};
var tutorielMailCampagne = null;
var tutorielMailEnvoiEnCours = false;
var tutorielListe = [];
var tutorielFichier = null;
var tutorielApercuUrl = '';
var tutorielCharge = false;
var tutorielBranche = false;
var tutorielPublicationEnCours = false;

function tutorielEstAdmin() {
    return typeof boiteEstAdmin === 'function' && boiteEstAdmin();
}

function tutorielTitrePropre(titre) {
    return String(titre || '').replace(/\s+/g, ' ').trim();
}

function tutorielTitreValide(titre) {
    var texte = tutorielTitrePropre(titre);
    return texte.length >= 2 && texte.length <= 80;
}

function tutorielLienValide(url) {
    var lien = String(url || '').trim();
    if (!/^https:\/\/\S+$/i.test(lien) || /[<>"']/.test(lien)) return false;
    var bas = lien.toLowerCase();
    if (/youtu\.be|youtube\.com|youtube-nocookie\.com|vimeo\.com|drive\.google\.com|docs\.google\.com/.test(bas)) return true;
    if (/ntfy\.sh\/file\//.test(bas) || /firebasestorage\.googleapis\.com/.test(bas)) return true;
    return /\.(mp4|webm|mov|m4v|ogg)(\?|#|$)/.test(bas);
}

function tutorielPeutInserer(titre) {
    return tutorielTitreValide(titre);
}

function tutorielPeutPublier(titre, lien, fichier) {
    return tutorielTitreValide(titre) && (tutorielLienValide(lien) || !!(fichier && fichier.size));
}

function tutorielPublies(liste) {
    return (liste || []).filter(function (item) {
        return item && item.type === 'tutoriel' && item.publie && !item.retire && tutorielTitreValide(item.titre) && tutorielLienValide(item.url);
    });
}

function tutorielSectionVisible(admin, liste) {
    if (arguments.length < 2) {
        admin = tutorielEstAdmin();
        liste = tutorielListe;
    }
    return !!admin || tutorielPublies(liste).length > 0;
}

function tutorielFusionner(items) {
    var map = Object.create(null);
    (items || []).forEach(function (item) {
        if (!item || item.type !== 'tutoriel' || !item.id) return;
        var deja = map[item.id];
        if (!deja || String(item.at || '') >= String(deja.at || '')) map[item.id] = item;
    });
    return Object.keys(map).map(function (id) { return map[id]; }).sort(function (a, b) {
        return String(a.at || '').localeCompare(String(b.at || ''));
    });
}

function tutorielLireLocal() {
    try {
        var liste = JSON.parse(localStorage.getItem(TUTORIEL_CLE) || '[]');
        return Array.isArray(liste) ? liste : [];
    } catch (e) {
        return [];
    }
}

function tutorielEcrireLocal(liste) {
    try { localStorage.setItem(TUTORIEL_CLE, JSON.stringify((liste || []).slice(-40))); } catch (e) {}
}

function tutorielEmbed(url) {
    var lien = String(url || '');
    var youtube = lien.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([A-Za-z0-9_-]{6,})/);
    if (youtube) return 'https://www.youtube-nocookie.com/embed/' + youtube[1];
    var vimeo = lien.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeo) return 'https://player.vimeo.com/video/' + vimeo[1];
    var drive = lien.match(/drive\.google\.com\/file\/d\/([^/?#]+)/) || lien.match(/[?&]id=([^&#]+)/);
    if (drive && /drive\.google\.com|docs\.google\.com/.test(lien)) return 'https://drive.google.com/file/d/' + drive[1] + '/preview';
    return '';
}

function tutorielMajMenu() {
    var bouton = document.getElementById('menuTutoriel');
    if (!bouton) return;
    bouton.style.display = !tutorielEstAdmin() && tutorielSectionVisible() ? 'flex' : 'none';
}

function tutorielDire(texte, erreur) {
    var el = document.getElementById('tutorielStatut');
    if (!el) return;
    el.textContent = texte || '';
    el.style.color = erreur ? '#b45309' : '#047857';
}

function tutorielActiverInsertion() {
    var titre = document.getElementById('tutorielTitre');
    var zone = document.getElementById('tutorielInsertion');
    var choisir = document.getElementById('tutorielChoisir');
    var lien = document.getElementById('tutorielLien');
    var publier = document.getElementById('tutorielPublier');
    var section = document.getElementById('tutorielSection');
    var sectionValide = tutorielTitreValide(section ? section.value : '');
    var pret = sectionValide && tutorielPeutInserer(titre ? titre.value : '');
    if (zone) zone.style.opacity = pret ? '1' : '0.45';
    if (choisir) choisir.disabled = !pret;
    if (lien) lien.disabled = !pret;
    var peut = sectionValide && tutorielPeutPublier(titre ? titre.value : '', lien ? lien.value : '', tutorielFichier) && !tutorielPublicationEnCours;
    if (publier) {
        publier.disabled = !peut;
        publier.style.background = peut ? 'linear-gradient(135deg,#059669,#10b981)' : '#d1d5db';
        publier.style.cursor = peut ? 'pointer' : 'not-allowed';
    }
    var manque = document.getElementById('tutorielManque');
    if (manque) {
        var texteManque = '';
        if (!peut) {
            if (!sectionValide) {
                texteManque = 'Indique d’abord une section (entre 2 et 80 caractères).';
            } else if (!tutorielTitreValide(titre ? titre.value : '')) {
                texteManque = 'Pour publier, écris d\'abord un titre (entre 2 et 80 lettres).';
            } else {
                texteManque = 'Pour publier, il manque la vidéo : choisis un fichier ou colle un lien valide (YouTube, Vimeo, Drive ou fichier mp4).';
            }
        }
        manque.textContent = texteManque;
    }
}

function tutorielMontrerApercu(url, embed) {
    var zone = document.getElementById('tutorielApercu');
    if (!zone) return;
    if (!url) {
        zone.innerHTML = '';
        return;
    }
    var cadre = embed
        ? '<iframe src="' + tutorielEchap(embed) + '" title="Aperçu" style="width:100%;aspect-ratio:16/9;border:0;border-radius:0.85rem;" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'
        : '<video controls playsinline preload="metadata" src="' + tutorielEchap(url) + '" style="width:100%;border-radius:0.85rem;background:#111827;"></video>';
    zone.innerHTML = '<p style="font-size:0.75rem;color:#6b7280;margin-bottom:0.4rem;">Aperçu, pas encore publié.</p>' + cadre;
}

function tutorielEchap(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function tutorielChoisirFichier() {
    var titre = document.getElementById('tutorielTitre');
    var section = document.getElementById('tutorielSection');
    if (!tutorielTitreValide(section ? section.value : '') || !tutorielPeutInserer(titre ? titre.value : '')) return;
    var input = document.getElementById('tutorielFichier');
    if (input) input.click();
}

function tutorielPoserFichier(fichier) {
    if (tutorielApercuUrl) URL.revokeObjectURL(tutorielApercuUrl);
    tutorielApercuUrl = '';
    tutorielFichier = null;
    var nom = document.getElementById('tutorielFichierNom');
    if (!fichier) {
        if (nom) nom.textContent = '';
        tutorielMontrerApercu('');
        tutorielActiverInsertion();
        return;
    }
    if (fichier.type && fichier.type.indexOf('video/') !== 0) {
        tutorielDire('Choisis un fichier vidéo.', true);
        tutorielActiverInsertion();
        return;
    }
    if (fichier.size >= 12 * 1024 * 1024) {
        tutorielDire('Cette vidéo est trop lourde. Colle un lien YouTube, Drive ou mp4.', true);
        tutorielActiverInsertion();
        return;
    }
    tutorielFichier = fichier;
    tutorielApercuUrl = URL.createObjectURL(fichier);
    if (nom) nom.textContent = fichier.name || 'Vidéo choisie';
    var lien = document.getElementById('tutorielLien');
    if (lien) lien.value = '';
    tutorielMontrerApercu(tutorielApercuUrl, '');
    tutorielDire('');
    tutorielActiverInsertion();
}

function tutorielPoserLien() {
    var lien = document.getElementById('tutorielLien');
    var valeur = lien ? lien.value.trim() : '';
    if (!valeur) {
        if (!tutorielFichier) tutorielMontrerApercu('');
        tutorielActiverInsertion();
        return;
    }
    if (!tutorielLienValide(valeur)) {
        tutorielDire('Colle un lien YouTube, Drive, Vimeo ou un fichier mp4.', true);
        tutorielMontrerApercu('');
        tutorielActiverInsertion();
        return;
    }
    if (tutorielApercuUrl) URL.revokeObjectURL(tutorielApercuUrl);
    tutorielApercuUrl = '';
    tutorielFichier = null;
    var nom = document.getElementById('tutorielFichierNom');
    if (nom) nom.textContent = '';
    var input = document.getElementById('tutorielFichier');
    if (input) input.value = '';
    tutorielDire('');
    tutorielMontrerApercu(valeur, tutorielEmbed(valeur));
    tutorielActiverInsertion();
}

function tutorielLecteur(item) {
    var embed = tutorielEmbed(item.url);
    if (embed) {
        return '<iframe src="' + tutorielEchap(embed) + '" title="' + tutorielEchap(item.titre) + '" style="width:100%;aspect-ratio:16/9;border:0;border-radius:0.85rem;background:#111827;" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
    }
    return '<video controls playsinline preload="metadata" src="' + tutorielEchap(item.url) + '" style="width:100%;border-radius:0.85rem;background:#111827;"></video>';
}

function tutorielRendre() {
    var compose = document.getElementById('tutorielCompose');
    var liste = document.getElementById('tutorielListe');
    var vide = document.getElementById('tutorielVide');
    if (!liste) return;
    var admin = tutorielEstAdmin();
    if (compose) compose.style.display = admin ? 'block' : 'none';
    var panneau = document.getElementById('panelTutoriel');
    if (panneau) panneau.classList.toggle('tutoriel-admin', admin);
    var publies = tutorielPublies(tutorielListe);
    if (!publies.length) {
        liste.innerHTML = '';
        if (vide) vide.textContent = admin ? 'Aucune vidéo publiée.' : '';
        return;
    }
    if (vide) vide.textContent = '';
    var groupes = [];
    publies.forEach(function (item) {
        var nom = tutorielTitreValide(item.section) ? tutorielTitrePropre(item.section) : 'Autres tutoriels';
        var cle = nom.toLocaleLowerCase();
        var groupe = groupes.find(function (g) { return g.cle === cle; });
        if (!groupe) { groupe = { cle: cle, nom: nom, videos: [] }; groupes.push(groupe); }
        groupe.videos.push(item);
    });
    var suggestions = document.getElementById('tutorielSections');
    if (suggestions) suggestions.innerHTML = groupes.map(function (g) { return '<option value="' + tutorielEchap(g.nom) + '"></option>'; }).join('');
    liste.innerHTML = groupes.map(function (groupe) {
      return '<section style="margin-bottom:1.5rem;"><h2 style="font-size:1.15rem;font-weight:800;color:#111827;margin:0 0 0.8rem;">' + tutorielEchap(groupe.nom) + '</h2>' + groupe.videos.map(function (item) {
        var etatSuppression = admin ? tutorielSuppressions[item.id] : null;
        var retirer = '';
        if (admin) {
            var libelle = 'Supprimer';
            var inactif = '';
            if (etatSuppression && etatSuppression.statut === 'supprimee') {
                libelle = 'Suppression confirmée · 3 sur 3';
                inactif = ' disabled';
            } else if (etatSuppression && etatSuppression.aConfirme) {
                libelle = 'Déjà confirmé par toi · ' + etatSuppression.confirmations + ' sur 3';
                inactif = ' disabled';
            } else if (etatSuppression && etatSuppression.confirmations > 0) {
                libelle = 'Confirmer la suppression · ' + etatSuppression.confirmations + ' sur 3';
            }
            retirer = '<button type="button" data-tutoriel-retirer="' + tutorielEchap(item.id) + '"' + inactif + ' style="margin-top:0.7rem;background:none;border:none;color:#9b3434;font-size:0.78rem;font-weight:700;cursor:pointer;text-decoration:underline;">' + libelle + '</button>';
        }
        return '<article style="background:white;border:1.5px solid #e5e7eb;border-radius:1.05rem;padding:0.85rem;margin-bottom:0.85rem;">'
            + '<h3 style="font-size:1rem;font-weight:800;color:#111827;margin-bottom:0.65rem;">' + tutorielEchap(item.titre) + '</h3>'
            + tutorielLecteur(item)
            + retirer
            + '</article>';
      }).join('') + '</section>';
    }).join('');
    if (admin) {
        liste.querySelectorAll('[data-tutoriel-retirer]').forEach(function (bouton) {
            bouton.onclick = function () { tutorielRetirer(bouton.getAttribute('data-tutoriel-retirer'), bouton); };
        });
    }
}

function tutorielMemoriser(liste) {
    tutorielListe = tutorielFusionner(tutorielLireLocal().concat(liste || []));
    tutorielEcrireLocal(tutorielListe);
    tutorielMajMenu();
    tutorielRendre();
}

function tutorielDepuisNtfy() {
    if (typeof boiteLireBoite !== 'function') return Promise.resolve([]);
    return boiteLireBoite().then(function (items) {
        return (items || []).filter(function (item) { return item && item.type === 'tutoriel'; });
    }).catch(function () { return []; });
}

function tutorielDepuisFichier() {
    var lire = typeof boiteFetch === 'function' ? boiteFetch : fetch;
    return Promise.resolve(lire('data/tutoriels.json?t=' + Date.now(), { cache: 'no-store' }))
        .then(function (res) { return res && res.ok ? res.json() : {}; })
        .then(function (doc) { return (doc && doc.tutoriels) || []; })
        .catch(function () { return []; });
}

function tutorielDepuisCoffres() {
    /* Plus de coffre externe : les tutoriels publics viennent de la
       collection « publie », déjà lue par tutorielDepuisNtfy. */
    if (boiteListesCache && boiteListesCache.tutoriels) return Promise.resolve(boiteListesCache.tutoriels);
    return Promise.resolve([]);
}

function tutorielCharger() {
    return Promise.all([tutorielDepuisFichier(), tutorielDepuisNtfy(), tutorielDepuisCoffres()]).then(function (lots) {
        tutorielCharge = true;
        tutorielMemoriser([].concat(lots[0], lots[1], lots[2]));
        return tutorielListe;
    });
}

/* Les vidéos sont publiques en lecture, mais seuls les comptes admins de
   BOITE_ADMINS_EMAIL peuvent en envoyer une : Firebase Storage refuse
   toute autre écriture (storage.rules). Plus aucun fil ntfy public. */
function tutorielDeposerFichier(fichier) {
    if (!tutorielEstAdmin()) return Promise.reject(new Error('admin'));
    return boiteFirebasePret().then(function (user) {
        if (!user || !window.firebase || typeof firebase.storage !== 'function') throw new Error('stockage');
        var nom = String(fichier.name || 'video.mp4').replace(/[^\w.\-]+/g, '_').slice(0, 80) || 'video.mp4';
        var chemin = 'tutoriels/' + Date.now().toString(36) + '-' + nom;
        return firebase.storage().ref(chemin).put(fichier, {
            contentType: fichier.type || 'video/mp4'
        });
    }).then(function (tache) {
        return tache.ref.getDownloadURL();
    }).then(function (url) {
        if (!tutorielLienValide(url)) throw new Error('fichier');
        return url;
    });
}

function tutorielEnvoyer(record) {
    // Une publication n'est confirmée qu'après écriture distante : pas de
    // file hors ligne qui pourrait republier une action annoncée en échec.
    // L'ancien chemin ne doit jamais créer un événement de retrait. Ceci ne
    // remplace pas la protection côté serveur, nécessaire pour les anciens clients.
    if (!record || record.type !== 'tutoriel' || record.retire || record.publie !== 1) return Promise.reject(new Error('opération tutoriel interdite'));
    if (typeof boiteEcrireBoite !== 'function') return Promise.reject(new Error('service indisponible'));
    return boiteEcrireBoite(record).then(function (ok) {
        if (!ok) throw new Error('publication non confirmée');
        tutorielMemoriser([record]);
        return true;
    });
}

function tutorielPublier() {
    if (!tutorielEstAdmin() || tutorielPublicationEnCours) return;
    var sectionEl = document.getElementById('tutorielSection');
    var section = tutorielTitrePropre(sectionEl ? sectionEl.value : '');
    var titreEl = document.getElementById('tutorielTitre');
    var lienEl = document.getElementById('tutorielLien');
    var bouton = document.getElementById('tutorielPublier');
    var titre = tutorielTitrePropre(titreEl ? titreEl.value : '');
    var lien = lienEl ? lienEl.value.trim() : '';
    if (!tutorielTitreValide(section) || !tutorielPeutPublier(titre, lien, tutorielFichier)) {
        tutorielDire('Écris le titre, puis insère la vidéo.', true);
        tutorielActiverInsertion();
        return;
    }
    tutorielPublicationEnCours = true;
    if (bouton) bouton.disabled = true;
    tutorielDire('Publication…', false);
    var pret = tutorielFichier ? tutorielDeposerFichier(tutorielFichier) : Promise.resolve(lien);
    pret.then(function (url) {
        if (!tutorielLienValide(url)) throw new Error('lien');
        var record = {
            type: 'tutoriel',
            id: typeof boiteId === 'function' ? boiteId('t') : ('t' + Date.now().toString(16)),
            at: new Date().toISOString(),
            titre: titre,
            section: section,
            url: url,
            nom: typeof boiteNom === 'function' ? boiteNom() : '',
            publie: 1
        };
        return tutorielEnvoyer(record);
    }).then(function () {
        tutorielPublicationEnCours = false;
        tutorielPoserFichier(null);
        if (titreEl) titreEl.value = '';
        if (lienEl) lienEl.value = '';
        tutorielActiverInsertion();
        tutorielDire('Vidéo publiée.', false);
        tutorielMajMenu();
        /* Le mail aux utilisateurs est préparé en arrière-plan dès la publication. */
        tutorielMailPreparer();
    }).catch(function () {
        tutorielPublicationEnCours = false;
        tutorielActiverInsertion();
        tutorielDire('La vidéo n\'a pas pu être publiée. Réessaie, ou colle un lien YouTube, Drive ou mp4.', true);
    });
}

// Raccord injectable pour l'essai uniquement. En production, sans ce raccord,
// tutorielRetirerProduction ci-dessous applique la confirmation puis le vote
// de trois administrateurs (voir firestore.rules, collection
// demandes_suppression_tutoriels).
var tutorielQuorumEssai = null;
var tutorielQuorumOuverture = 0;
function tutorielConfigurerQuorumEssai(options) {
    if (!options || !options.client || !options.raccord || !options.interfaceSuppression ||
        typeof options.client.etatSuppression !== 'function' || typeof options.client.confirmerSuppression !== 'function' ||
        typeof options.raccord.monter !== 'function' || typeof options.interfaceSuppression.monter !== 'function') throw new Error('configuration-quorum-invalide');
    tutorielQuorumEssai = options;
}
function tutorielRetirer(id, bouton) {
    if (!tutorielEstAdmin() || !id) return;
    if (!tutorielQuorumEssai) return tutorielRetirerProduction(id, bouton);
    var options = tutorielQuorumEssai, seq = ++tutorielQuorumOuverture;
    var video = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
    var compose = document.getElementById('tutorielCompose');
    if (!video || !compose) { tutorielDire('Vidéo indisponible. Recharge la page.', true); return; }
    var attendu = {id:video.id,titre:video.titre,at:video.at};
    function identique() {
        var v = tutorielPublies(tutorielListe).find(function (x) { return x.id === id; });
        return tutorielEstAdmin() && seq === tutorielQuorumOuverture && v && v.titre === attendu.titre && v.at === attendu.at;
    }
    var client = {
        etatSuppression:function (cle) { return options.client.etatSuppression(cle); },
        confirmerSuppression:function (demande) {
            if (!identique() || !demande || demande.videoId !== id) return Promise.reject(new Error('catalogue-perime'));
            return options.client.confirmerSuppression(demande);
        }
    };
    var zone = document.createElement('div');
    tutorielDire('Vérification de la demande…', false);
    return options.raccord.monter({conteneur:zone,videos:[attendu],client:client,interfaceSuppression:options.interfaceSuppression}).then(function () {
        if (!identique() || !compose.isConnected) throw new Error('catalogue-perime');
        var ancienne = document.getElementById('tutorielQuorumEssai');
        if (ancienne) ancienne.remove();
        zone.id = 'tutorielQuorumEssai'; compose.appendChild(zone);
        tutorielDire('', false);
    }).catch(function () {
        if (seq === tutorielQuorumOuverture) tutorielDire('Impossible de vérifier la demande. Recharge la page avant de réessayer.', true);
    });
}

/* ============================================================
   Suppression d'une vidéo : confirmation puis trois administrateurs.
   1) L'administrateur appuie sur « Supprimer » et confirme dans la boîte
      de dialogue : son vote est enregistré, la vidéo reste visible.
   2) Les autres administrateurs voient le compteur (X sur 3) et peuvent
      confirmer à leur tour. Un même compte ne compte qu'une fois.
   3) Au troisième vote distinct, la transaction écrit aussi l'événement
      de retrait : la vidéo disparaît. Les règles Firestore imposent ces
      étapes côté serveur (collection demandes_suppression_tutoriels).
   ============================================================ */

function tutorielSuppressionDb() {
    if (typeof window === 'undefined' || !window.firebase || typeof window.firebase.firestore !== 'function') return null;
    return window.firebase.firestore();
}

function tutorielSuppressionUtilisateur() {
    if (!tutorielEstAdmin()) return Promise.reject(new Error('admin'));
    if (typeof boiteFirebasePret !== 'function') return Promise.reject(new Error('connexion'));
    return boiteFirebasePret().then(function (user) {
        if (!user || !user.uid) throw new Error('connexion');
        return user;
    });
}

function tutorielSuppressionEtatDepuis(data, uid) {
    if (!data || typeof data !== 'object') return {statut: 'aucune', confirmations: 0, aConfirme: false};
    var votes = data.votes && typeof data.votes === 'object' ? data.votes : {};
    var n = Object.keys(votes).length;
    if (n > TUTORIEL_SUPPRESSION_QUORUM) n = TUTORIEL_SUPPRESSION_QUORUM;
    return {
        statut: n === TUTORIEL_SUPPRESSION_QUORUM ? 'supprimee' : (n > 0 ? 'en_attente' : 'aucune'),
        confirmations: n,
        aConfirme: !!(uid && votes[uid])
    };
}

function tutorielSuppressionRef(db, videoId) {
    return db.collection(TUTORIEL_SUPPRESSIONS_COLLECTION).doc(videoId);
}

function tutorielSuppressionEtat(video) {
    return tutorielSuppressionUtilisateur().then(function (user) {
        var db = tutorielSuppressionDb();
        if (!db) throw new Error('stockage');
        return tutorielSuppressionRef(db, video.id).get().then(function (snap) {
            var data = snap && snap.exists ? snap.data() : null;
            if (data && (data.videoId !== video.id || data.videoAt !== video.at)) throw new Error('version');
            var etat = tutorielSuppressionEtatDepuis(data, user.uid);
            tutorielSuppressions[video.id] = etat;
            return etat;
        });
    });
}

/* Compteurs affichés sur les cartes (administrateurs seulement). */
function tutorielSuppressionChargerEtats() {
    if (!tutorielEstAdmin()) return Promise.resolve(tutorielSuppressions);
    var db = tutorielSuppressionDb();
    if (!db || typeof boiteFirebasePret !== 'function') return Promise.resolve(tutorielSuppressions);
    return boiteFirebasePret().then(function (user) {
        if (!user || !user.uid || !tutorielEstAdmin()) return tutorielSuppressions;
        return db.collection(TUTORIEL_SUPPRESSIONS_COLLECTION).get().then(function (snap) {
            var frais = {};
            snap.forEach(function (doc) {
                var data = doc.data() || {};
                var video = tutorielPublies(tutorielListe).find(function (v) {
                    return v.id === data.videoId && v.at === data.videoAt;
                });
                if (video) frais[video.id] = tutorielSuppressionEtatDepuis(data, user.uid);
            });
            tutorielSuppressions = frais;
            tutorielRendre();
            return tutorielSuppressions;
        });
    }).catch(function () { return tutorielSuppressions; });
}

function tutorielSuppressionDateApres(iso) {
    var apres = new Date().toISOString();
    if (apres > iso) return apres;
    var base = Date.parse(iso);
    var t = isFinite(base) ? Math.max(Date.now(), base + 1) : Date.now();
    var s = new Date(t).toISOString();
    while (!(s > iso)) { t += 1; s = new Date(t).toISOString(); }
    return s;
}

function tutorielSuppressionNonce(id, email) {
    var s = String(id || '') + '|' + String(email || '').toLowerCase();
    var h = 2166136261;
    var i;
    for (i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    var sortie = (h >>> 0).toString(16) + 'tutorielsuppression3admins' + s.length.toString(16);
    return sortie.replace(/[^a-z0-9]/g, '').slice(0, 32);
}

function tutorielSuppressionPosterMail(email, sujet, texte, videoId) {
    var nonce = tutorielSuppressionNonce(videoId, email);
    return Promise.all([boiteUrlScript(), boiteSecretMail()]).then(function (prets) {
        var url = prets[0];
        var payload = {
            secret: prets[1],
            nonce: nonce,
            to: email,
            replyTo: typeof BOITE_EXPEDITEUR !== 'undefined' ? BOITE_EXPEDITEUR : 'ibstudyplan@gmail.com',
            subject: String(sujet || '').slice(0, 180),
            text: String(texte || '').slice(0, 4000),
            html: '<p style="white-space:pre-wrap;font-family:Arial,Helvetica,sans-serif;line-height:1.5;">' + tutorielEchap(texte) + '</p>'
        };
        function secours() {
            if (typeof boitePosterChamps === 'function') {
                return boitePosterChamps(url, payload).catch(function () {
                    if (typeof boitePosterFormulaire === 'function') return boitePosterFormulaire(url, payload);
                    throw new Error('mail');
                });
            }
            return Promise.reject(new Error('mail'));
        }
        return fetch(url, {
            method: 'POST',
            redirect: 'follow',
            headers: {'Content-Type': 'text/plain;charset=utf-8'},
            body: JSON.stringify(payload)
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                if (res.ok && typeof boiteMailAccepte === 'function' && boiteMailAccepte(data, nonce)) return data;
                return secours();
            });
        }).catch(secours);
    });
}

/* Envoi d'un mail aux autres comptes administrateurs. Sans effet sur le
   vote : si le mail échoue, la confirmation déjà enregistrée reste valable. */
function tutorielSuppressionPrevenir(video, evenement) {
    try {
        if (typeof boiteUrlScript !== 'function' || typeof boiteSecretMail !== 'function'
            || typeof BOITE_ADMINS_EMAIL === 'undefined' || !Array.isArray(BOITE_ADMINS_EMAIL)) return;
        var session = typeof boiteSession === 'function' ? boiteSession() : null;
        var moi = session && session.email ? String(session.email).trim().toLowerCase() : '';
        var autres = BOITE_ADMINS_EMAIL.filter(function (email) {
            return String(email || '').trim().toLowerCase() !== moi;
        });
        if (!autres.length) return;
        var sujet = evenement === 'supprimee'
            ? 'Vidéo supprimée après 3 confirmations — Studyplan'
            : 'Confirmation demandée : suppression d’une vidéo (1 sur 3) — Studyplan';
        var texte = evenement === 'supprimee'
            ? 'La vidéo « ' + video.titre + ' » a été supprimée après confirmation de trois comptes administrateurs distincts.\n\nL’équipe Studyplan'
            : 'Une suppression de vidéo a été demandée pour « ' + video.titre + ' ».\n\nUn premier vote est enregistré. La vidéo sera supprimée seulement après confirmation de trois comptes administrateurs distincts.\n\nOuvre l’espace admin, section Tutoriel, puis appuie sur « Supprimer » et confirme si tu es d’accord.\n\nL’équipe Studyplan';
        autres.forEach(function (email) {
            tutorielSuppressionPosterMail(email, sujet, texte, video.id).catch(function () {});
        });
    } catch (e) {}
}

function tutorielSuppressionConfirmer(video, demande) {
    if (!video || !demande || demande.confirmation !== true || demande.videoId !== video.id || demande.atAttendu !== video.at) {
        return Promise.reject(new Error('confirmation-invalide'));
    }
    if (!tutorielEstAdmin()) return Promise.reject(new Error('admin'));
    return tutorielSuppressionUtilisateur().then(function (user) {
        var db = tutorielSuppressionDb();
        if (!db) throw new Error('stockage');
        if (!window.firebase || !window.firebase.firestore || !window.firebase.firestore.FieldValue) throw new Error('stockage');
        var ref = tutorielSuppressionRef(db, video.id);
        var maintenant = new Date().toISOString();
        var resultat = null;
        return db.runTransaction(function (tx) {
            return tx.get(ref).then(function (snap) {
                var data = snap && snap.exists ? snap.data() : null;
                if (data && (data.videoId !== video.id || data.videoAt !== video.at || data.titre !== video.titre)) {
                    throw new Error('version-perimee');
                }
                var actuel = tutorielSuppressionEtatDepuis(data, user.uid);
                if (actuel.aConfirme) {
                    resultat = {etat: actuel, cree: false, retraitAt: null};
                    return;
                }
                if (actuel.statut === 'supprimee') {
                    /* Déjà supprimée par trois autres votes : l'interface doit
                       afficher l'état final, pas une erreur. */
                    resultat = {etat: {statut: 'supprimee', confirmations: TUTORIEL_SUPPRESSION_QUORUM, aConfirme: true}, cree: false, retraitAt: null};
                    return;
                }
                var votes = {};
                if (data && data.votes && typeof data.votes === 'object') {
                    Object.keys(data.votes).forEach(function (cle) { votes[cle] = data.votes[cle]; });
                }
                votes[user.uid] = maintenant;
                var n = Object.keys(votes).length;
                if (n > TUTORIEL_SUPPRESSION_QUORUM) n = TUTORIEL_SUPPRESSION_QUORUM;
                var prochaine = {
                    videoId: video.id,
                    titre: video.titre,
                    videoAt: video.at,
                    votes: votes,
                    compteur: n,
                    statut: n === TUTORIEL_SUPPRESSION_QUORUM ? 'supprimee' : 'en_attente',
                    premierVoteAt: data && data.premierVoteAt ? data.premierVoteAt : maintenant,
                    misAJourLe: window.firebase.firestore.FieldValue.serverTimestamp()
                };
                tx.set(ref, prochaine);
                var retraitAt = null;
                if (n === TUTORIEL_SUPPRESSION_QUORUM) {
                    retraitAt = tutorielSuppressionDateApres(video.at);
                    var retraitRef = db.collection(typeof BOITE_PUBLIE !== 'undefined' ? BOITE_PUBLIE : 'publie').doc();
                    tx.set(retraitRef, {type: 'tutoriel', id: video.id, at: retraitAt, titre: '', url: '', publie: 0, retire: 1});
                }
                resultat = {
                    etat: {statut: prochaine.statut, confirmations: n, aConfirme: true},
                    cree: !data,
                    retraitAt: retraitAt
                };
            });
        }).then(function () { return resultat; });
    }).then(function (resultat) {
        if (!resultat || !resultat.etat) throw new Error('resultat-invalide');
        tutorielSuppressions[video.id] = resultat.etat;
        if (resultat.cree) tutorielSuppressionPrevenir(video, 'creation');
        if (resultat.etat.statut === 'supprimee') {
            if (resultat.retraitAt) {
                tutorielMemoriser([{type: 'tutoriel', id: video.id, at: resultat.retraitAt, titre: '', url: '', publie: 0, retire: 1}]);
                tutorielSuppressionPrevenir(video, 'supprimee');
            }
            tutorielDire('Vidéo supprimée après trois confirmations d’administrateurs.', false);
        } else {
            tutorielDire('Confirmation enregistrée (' + resultat.etat.confirmations + ' sur 3). La vidéo reste visible tant que les trois confirmations ne sont pas réunies.', false);
            tutorielRendre();
        }
        return resultat.etat;
    });
}

function tutorielRetirerProduction(id, bouton) {
    var video = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
    var carte = null;
    if (bouton) {
        if (bouton.closest) {
            try { carte = bouton.closest('article'); } catch (e) {}
        }
        if (!carte) carte = bouton.parentNode || null;
    }
    var ui = null;
    try {
        ui = typeof StudyplanTutorielSuppressionAdmin !== 'undefined'
            ? StudyplanTutorielSuppressionAdmin
            : (typeof window !== 'undefined' ? window.StudyplanTutorielSuppressionAdmin : null);
    } catch (e) { ui = null; }
    if (!video || !carte || !ui || typeof ui.monter !== 'function' || typeof document === 'undefined' || !document.createElement) {
        tutorielDire('La confirmation de suppression est indisponible pour le moment. Recharge la page ou réessaie plus tard.', true);
        return;
    }
    var seq = ++tutorielQuorumOuverture;
    if (carte.querySelectorAll) {
        var anciennes = carte.querySelectorAll('[data-tutoriel-suppression-zone]');
        for (var i = 0; i < anciennes.length; i++) anciennes[i].remove();
    }
    var zone = document.createElement('div');
    zone.setAttribute('data-tutoriel-suppression-zone', '1');
    carte.appendChild(zone);
    if (zone.scrollIntoView) { try { zone.scrollIntoView({block: 'nearest'}); } catch (e) {} }
    tutorielDire('Vérification de la demande de suppression…', false);
    return tutorielSuppressionEtat(video).then(function (etat) {
        var encore = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
        if (!tutorielEstAdmin() || seq !== tutorielQuorumOuverture || !encore || encore.at !== video.at || !zone.isConnected) {
            throw new Error('perimee');
        }
        /* L'interface affiche la demande et demande une confirmation explicite
           dans une boîte de dialogue avant d'appeler tutorielSuppressionConfirmer. */
        ui.monter(zone, [{id: video.id, titre: video.titre, at: video.at, suppression: etat}], function (demande) {
            return tutorielSuppressionConfirmer(video, demande);
        });
        tutorielDire('', false);
        return true;
    }).catch(function () {
        if (zone.remove) zone.remove();
        if (seq === tutorielQuorumOuverture) {
            tutorielDire('Impossible de vérifier la demande de suppression. Vérifie ta connexion (compte administrateur Google), puis réessaie.', true);
        }
        return false;
    });
}

/* ============================================================
   Mail « nouvelle vidéo » aux utilisateurs (maquette 04 : bouton admin,
   maquette 03 : modèle du mail).
   - Préparation en arrière-plan : dès qu'une vidéo est publiée (et à
     l'ouverture de la page), une campagne « preparee » est créée dans
     campagnes_tutoriels avec la liste figée des destinataires (tous les
     comptes connectés connus, hors comptes administrateurs).
   - Le bouton « Déclencher l'envoi de mail aux utilisateurs » déclenche
     l'envoi : 100 mails le jour J, puis 100 par jour (J+1, J+2…) jusqu'au
     dernier destinataire. Les lots dus sont aussi repris automatiquement
     à l'ouverture de la page par un administrateur.
   - Chaque envoi réussi est inscrit dans « envoyes » avant le suivant :
     jamais de doublon si la page se ferme en cours de route.
   ============================================================ */

function tutorielMailModule(nom) {
    try {
        if (typeof nom !== 'undefined' && nom) return nom;
    } catch (e) {}
    return null;
}

function tutorielMailPreparationModule() {
    var m = tutorielMailModule(typeof StudyplanTutorielMailPreparation !== 'undefined' ? StudyplanTutorielMailPreparation : null);
    if (m) return m;
    return tutorielMailModule(typeof window !== 'undefined' ? window.StudyplanTutorielMailPreparation : null);
}

function tutorielMailDecorsModule() {
    var m = tutorielMailModule(typeof StudyplanTutorielDecors !== 'undefined' ? StudyplanTutorielDecors : null);
    if (m) return m;
    return tutorielMailModule(typeof window !== 'undefined' ? window.StudyplanTutorielDecors : null);
}

function tutorielMailJourActuel() {
    return new Date().toISOString().slice(0, 10);
}

function tutorielMailJoursDepuis(debut) {
    var a = Date.parse(String(debut || '').slice(0, 10) + 'T12:00:00Z');
    var b = Date.parse(tutorielMailJourActuel() + 'T12:00:00Z');
    if (!isFinite(a) || !isFinite(b)) return 0;
    var n = Math.round((b - a) / 86400000);
    return n > 0 ? n : 0;
}

/* Tous les comptes connectés connus : mêmes sources privées que les annonces
   (boîte lue par les administrateurs), adresses triées pour des lots stables,
   comptes administrateurs exclus. Aucun plafond arbitraire. */
function tutorielMailDestinataires() {
    var map = {};
    function ajouter(email, nom) {
        var propre = String(email || '').trim().toLowerCase();
        if (typeof boiteEmailValide === 'function' && !boiteEmailValide(propre)) return;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(propre)) return;
        if (propre === 'ibstudyplan@gmail.com') return;
        if (!map[propre]) map[propre] = {email: propre, nom: String(nom || '').trim()};
        else if (nom && !map[propre].nom) map[propre].nom = String(nom).trim();
    }
    var fusion = typeof boiteListesCache !== 'undefined' ? boiteListesCache : null;
    if (typeof boiteEmailsRegistreCache !== 'undefined' && boiteEmailsRegistreCache) {
        boiteEmailsRegistreCache.forEach(function (entree) { ajouter(entree && entree.email, entree && entree.nom); });
    }
    (fusion && fusion.comptes || []).forEach(function (compte) {
        ajouter(compte && (compte.email || compte.google), compte && compte.nom);
    });
    ['emplois', 'questions', 'feedbacks', 'profils'].forEach(function (cle) {
        ((fusion && fusion[cle]) || []).forEach(function (item) {
            ajouter(item && (item.google || item.email), item && (item.nom || item.googleNom));
        });
    });
    var session = typeof boiteSession === 'function' ? boiteSession() : null;
    if (session) ajouter(session.email, typeof boiteNom === 'function' ? boiteNom() : session.name);
    var exclus = {};
    if (typeof BOITE_ADMINS_EMAIL !== 'undefined' && Array.isArray(BOITE_ADMINS_EMAIL)) {
        BOITE_ADMINS_EMAIL.forEach(function (email) { exclus[String(email).trim().toLowerCase()] = true; });
    }
    return Object.keys(map).filter(function (email) { return !exclus[email]; })
        .sort()
        .map(function (email) { return map[email]; })
        .slice(0, 5000);
}

function tutorielMailDescription(titre) {
    var prep = tutorielMailPreparationModule();
    if (prep && typeof prep.proposerDescription === 'function') {
        try { return prep.proposerDescription(titre); } catch (e) {}
    }
    var nom = String(titre || '').replace(/\s+/g, ' ').trim().replace(/[.!?…]+$/, '');
    return nom ? ('À découvrir : ' + nom + '.') : 'À découvrir sur Studyplan.';
}

function tutorielMailCampagneId(videos) {
    var s = (videos || []).map(function (v) { return v.id; }).sort().join('|');
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'camp-' + (h >>> 0).toString(36) + '-' + (videos || []).length;
}

function tutorielMailRef(db, campagneId) {
    return db.collection(TUTORIEL_MAIL_COLLECTION).doc(campagneId);
}

function tutorielMailChargerCampagnes() {
    var db = tutorielSuppressionDb();
    if (!tutorielEstAdmin() || !db || typeof boiteFirebasePret !== 'function') return Promise.resolve([]);
    return boiteFirebasePret().then(function (user) {
        if (!user || !user.uid) return [];
        return db.collection(TUTORIEL_MAIL_COLLECTION).get().then(function (snap) {
            var out = [];
            snap.forEach(function (doc) {
                var data = doc.data() || {};
                if (data.campagneId) out.push(data);
            });
            return out;
        });
    }).catch(function () { return []; });
}

function tutorielMailVideosNouvelles(campagnes) {
    var couvertes = {};
    (campagnes || []).forEach(function (camp) {
        (camp.videos || []).forEach(function (v) { if (v && v.id) couvertes[v.id] = true; });
    });
    return tutorielPublies(tutorielListe)
        .filter(function (v) { return !couvertes[v.id]; })
        .sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });
}

function tutorielMailHorlogeServeur() {
    return window.firebase.firestore.FieldValue.serverTimestamp();
}

/* Préparation en arrière-plan : crée ou ajuste la campagne « preparee » pour
   les vidéos pas encore annoncées. Ne rejette jamais (appelé en fond). */
function tutorielMailPreparer() {
    if (!tutorielEstAdmin()) return Promise.resolve(null);
    var db = tutorielSuppressionDb();
    if (!db || !window.firebase || !window.firebase.firestore || !window.firebase.firestore.FieldValue) {
        tutorielMailAfficher();
        return Promise.resolve(null);
    }
    var registrePret = typeof boiteChargerRegistreEmails === 'function' ? boiteChargerRegistreEmails(true) : Promise.resolve([]);
    return registrePret.then(function () { return tutorielMailChargerCampagnes(); }).then(function (campagnes) {
        var nouvelles = tutorielMailVideosNouvelles(campagnes);
        var enCours = null;
        var preparee = null;
        campagnes.forEach(function (camp) {
            if (camp.statut === 'en_cours' && !enCours) enCours = camp;
            if (camp.statut === 'preparee' && !preparee) preparee = camp;
        });
        if (!nouvelles.length) {
            tutorielMailCampagne = enCours || preparee || tutorielMailCampagne;
            tutorielMailAfficher();
            return tutorielMailCampagne;
        }
        var videos = nouvelles.map(function (v) {
            return {id: v.id, titre: v.titre, description: tutorielMailDescription(v.titre)};
        });
        var emails = tutorielMailDestinataires().map(function (d) { return d.email; });
        var idsVoulus = videos.map(function (v) { return v.id; }).sort().join('|');
        if (preparee) {
            var idsActuels = (preparee.videos || []).map(function (v) { return v.id; }).sort().join('|');
            if (idsActuels === idsVoulus) {
                tutorielMailCampagne = preparee;
                tutorielMailAfficher();
                return preparee;
            }
            var majCamp = Object.assign({}, preparee, {
                videos: videos, destinataires: emails, majLe: tutorielMailHorlogeServeur()
            });
            return tutorielMailRef(db, preparee.campagneId).set(majCamp).then(function () {
                tutorielMailCampagne = majCamp;
                tutorielMailAfficher();
                return majCamp;
            });
        }
        var campagneId = tutorielMailCampagneId(videos);
        var camp = {
            campagneId: campagneId,
            videos: videos,
            destinataires: emails,
            envoyes: [],
            statut: 'preparee',
            creeLe: new Date().toISOString(),
            declencheeLe: '',
            majLe: tutorielMailHorlogeServeur()
        };
        return tutorielMailRef(db, campagneId).set(camp).then(function () {
            tutorielMailCampagne = camp;
            tutorielMailAfficher();
            return camp;
        }).catch(function () {
            tutorielMailCampagne = null;
            tutorielMailAfficher();
            return null;
        });
    }).catch(function () {
        tutorielMailAfficher();
        return null;
    });
}

function tutorielMailComposer(campagne, prenom) {
    var videos = (campagne.videos || []).map(function (v) {
        return {id: v.id, titre: v.titre, description: v.description, publie: true, retire: false, descriptionValidee: true};
    });
    var prep = tutorielMailPreparationModule();
    if (prep && typeof prep.composer === 'function') {
        var etats = {};
        videos.forEach(function (v) { etats[v.id] = 'non_vu'; });
        var ids = tutorielPublies(tutorielListe).map(function (v) { return v.id; });
        var decors = tutorielMailDecorsModule();
        var affectations = null;
        if (decors && typeof decors.attribuer === 'function') {
            affectations = decors.attribuer(ids, []);
        } else {
            affectations = videos.map(function (v, i) { return {id: v.id, numero: i}; });
        }
        var compose = prep.composer(videos, etats, prenom || '', affectations);
        if (!compose) return null;
        return {sujet: compose.sujet, text: compose.text, html: compose.html};
    }
    var salutation = prenom ? ('Bonjour ' + prenom + ',') : 'Bonjour,';
    var lignesTxt = videos.map(function (v) { return '• ' + v.titre + '\n  ' + v.description; }).join('\n\n');
    var cartes = videos.map(function (v) {
        return '<p style="margin:20px 0 0;font-weight:700;color:#047857;">' + tutorielEchap(v.titre) + '</p>'
            + '<p style="margin:6px 0 0;color:#4b5563;">' + tutorielEchap(v.description) + '</p>';
    }).join('');
    return {
        sujet: 'Des tutoriels à découvrir — Studyplan',
        text: salutation + '\n\nVoici les nouvelles vidéos tutorielles disponibles sur Studyplan :\n\n' + lignesTxt + '\n\nVoir les nouvelles vidéos : https://sawadogojuliss-byte.github.io/Learning-DP1/#tutoriel\n\nÀ bientôt,\nL’équipe Studyplan',
        html: '<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#1f2937;"><p style="font-weight:700;">' + tutorielEchap(salutation) + '</p><p>Voici les nouvelles vidéos tutorielles disponibles sur Studyplan :</p>' + cartes + '<p>À bientôt,<br><strong>L’équipe Studyplan</strong></p></div>'
    };
}

function tutorielMailPoster(email, nom, campagne, compose) {
    var nonce = tutorielSuppressionNonce(campagne.campagneId, email);
    var salutation = String(compose.text || '').split('\n')[0] || 'Bonjour,';
    return Promise.all([boiteUrlScript(), boiteSecretMail()]).then(function (prets) {
        var url = prets[0];
        var payload = {
            secret: prets[1],
            nonce: nonce,
            to: email,
            nom: nom || '',
            salutation: salutation,
            replyTo: typeof BOITE_EXPEDITEUR !== 'undefined' ? BOITE_EXPEDITEUR : 'ibstudyplan@gmail.com',
            subject: String(compose.sujet || 'Des tutoriels à découvrir — Studyplan').slice(0, 180),
            text: String(compose.text || '').slice(0, 4000),
            html: String(compose.html || '').slice(0, 80000)
        };
        function secours() {
            if (typeof boitePosterChamps === 'function') {
                return boitePosterChamps(url, payload).catch(function () {
                    if (typeof boitePosterFormulaire === 'function') return boitePosterFormulaire(url, payload);
                    throw new Error('mail');
                });
            }
            return Promise.reject(new Error('mail'));
        }
        return fetch(url, {
            method: 'POST',
            redirect: 'follow',
            headers: {'Content-Type': 'text/plain;charset=utf-8'},
            body: JSON.stringify(payload)
        }).then(function (res) {
            return res.json().catch(function () { return {}; }).then(function (data) {
                if (res.ok && typeof boiteMailAccepte === 'function' && boiteMailAccepte(data, nonce)) return data;
                return secours();
            });
        }).catch(secours);
    });
}

/* Destinataires dus aujourd'hui pour une campagne en cours (plafond de lots). */
function tutorielMailDestinatairesDus(campagne) {
    if (!campagne || !Array.isArray(campagne.destinataires)) return [];
    var jour = campagne.statut === 'en_cours' ? tutorielMailJoursDepuis(campagne.declencheeLe) : 0;
    var plafond = Math.min(campagne.destinataires.length, (jour + 1) * TUTORIEL_MAIL_LOT);
    var deja = {};
    (campagne.envoyes || []).forEach(function (e) { deja[e] = true; });
    return campagne.destinataires.slice(0, plafond).filter(function (e) { return !deja[e]; }).slice(0, TUTORIEL_MAIL_LOT);
}

function tutorielMailDire(texte, erreur) {
    var el = document.getElementById('tutorielMailStatut');
    if (!el) return;
    el.textContent = texte || '';
    el.style.color = erreur ? '#b45309' : '#047857';
}

function tutorielMailAfficher() {
    var apercu = document.getElementById('tutorielMailApercu');
    var bouton = document.getElementById('tutorielMailDeclencher');
    if (!apercu || !bouton) return;
    var camp = tutorielMailCampagne;
    bouton.style.opacity = '1';
    bouton.style.cursor = 'pointer';
    if (!camp) {
        apercu.textContent = 'Aucune nouvelle vidéo à annoncer pour le moment.';
        bouton.disabled = true;
        bouton.textContent = 'Déclencher l’envoi de mail aux utilisateurs';
        bouton.style.opacity = '0.55';
        bouton.style.cursor = 'not-allowed';
        return;
    }
    apercu.textContent = (camp.videos || []).map(function (v) { return v.titre; }).join(' · ') || '—';
    var reste = (camp.destinataires || []).length - (camp.envoyes || []).length;
    if (tutorielMailEnvoiEnCours) {
        bouton.disabled = true;
        bouton.textContent = 'Envoi en cours…';
        bouton.style.opacity = '0.7';
        bouton.style.cursor = 'wait';
    } else if (camp.statut === 'preparee') {
        bouton.disabled = false;
        bouton.textContent = 'Déclencher l’envoi de mail aux utilisateurs';
    } else if (camp.statut === 'en_cours') {
        var dus = tutorielMailDestinatairesDus(camp).length;
        if (dus > 0) {
            bouton.disabled = false;
            bouton.textContent = 'Envoyer le lot d’aujourd’hui (' + dus + ' mails)';
        } else {
            bouton.disabled = true;
            bouton.textContent = 'Prochain lot demain · reste ' + reste + ' destinataire' + (reste > 1 ? 's' : '');
            bouton.style.opacity = '0.55';
            bouton.style.cursor = 'not-allowed';
        }
    } else {
        bouton.disabled = true;
        bouton.textContent = 'Mail déjà envoyé aux utilisateurs';
        bouton.style.opacity = '0.55';
        bouton.style.cursor = 'not-allowed';
    }
}

function tutorielMailEnvoyerLot(campagne, declencher) {
    if (!campagne || tutorielMailEnvoiEnCours || !tutorielEstAdmin()) return Promise.resolve(campagne);
    var db = tutorielSuppressionDb();
    if (!db) return Promise.resolve(campagne);
    tutorielMailEnvoiEnCours = true;
    tutorielMailCampagne = campagne;
    tutorielMailAfficher();
    var ref = tutorielMailRef(db, campagne.campagneId);
    var camp = Object.assign({}, campagne);
    var chaine = Promise.resolve();
    if (declencher && camp.statut === 'preparee') {
        var emails = tutorielMailDestinataires().map(function (d) { return d.email; });
        if (!emails.length) {
            tutorielMailEnvoiEnCours = false;
            tutorielMailDire('Aucun destinataire connu pour le moment : connecte-toi avec un compte ayant reçu Studyplan, ou réessaie plus tard.', true);
            tutorielMailAfficher();
            return Promise.resolve(camp);
        }
        camp = Object.assign({}, camp, {destinataires: emails, majLe: tutorielMailHorlogeServeur()});
        chaine = chaine.then(function () { return ref.set(camp); }).then(function () {
            camp = Object.assign({}, camp, {
                statut: 'en_cours',
                declencheeLe: tutorielMailJourActuel(),
                majLe: tutorielMailHorlogeServeur()
            });
            return ref.set(camp);
        });
    }
    return chaine.then(function () {
        var lot = tutorielMailDestinatairesDus(camp);
        var noms = {};
        tutorielMailDestinataires().forEach(function (d) { noms[d.email] = d.nom; });
        var bilan = {envoyes: 0, erreur: null};
        return lot.reduce(function (promesse, email) {
            return promesse.then(function () {
                if (bilan.erreur) return;
                var compose = null;
                try { compose = tutorielMailComposer(camp, noms[email] || ''); } catch (e) { bilan.erreur = e; return; }
                if (!compose) return;
                return tutorielMailPoster(email, noms[email] || '', camp, compose).then(function () {
                    bilan.envoyes += 1;
                    camp = Object.assign({}, camp, {envoyes: camp.envoyes.concat([email]), majLe: tutorielMailHorlogeServeur()});
                    return ref.set(camp);
                }).catch(function (e) { bilan.erreur = e; });
            });
        }, Promise.resolve()).then(function () { return bilan; });
    }).then(function (bilan) {
        var terminee = !bilan.erreur && camp.destinataires.length > 0 && camp.envoyes.length >= camp.destinataires.length;
        if (terminee && camp.statut !== 'terminee') {
            camp = Object.assign({}, camp, {statut: 'terminee', majLe: tutorielMailHorlogeServeur()});
            return ref.set(camp).then(function () { return {bilan: bilan, terminee: true}; });
        }
        return {bilan: bilan, terminee: terminee};
    }).then(function (sortie) {
        tutorielMailEnvoiEnCours = false;
        tutorielMailCampagne = camp;
        var bilan = sortie.bilan;
        var reste = camp.destinataires.length - camp.envoyes.length;
        if (bilan.erreur) {
            tutorielMailDire('Envoi interrompu après ' + bilan.envoyes + ' mail' + (bilan.envoyes > 1 ? 's' : '') + ' : vérifie ta connexion puis appuie à nouveau sur le bouton. Les mails déjà partis ne sont pas renvoyés.', true);
        } else if (sortie.terminee) {
            tutorielMailDire('Mail envoyé à tout le monde : ' + camp.destinataires.length + ' destinataires.', false);
        } else if (bilan.envoyes > 0) {
            tutorielMailDire('Lot envoyé : ' + bilan.envoyes + ' mail' + (bilan.envoyes > 1 ? 's' : '') + ' aujourd’hui. Reste ' + reste + ' destinataire' + (reste > 1 ? 's' : '') + ' : prochain lot demain.', false);
        } else if (declencher) {
            tutorielMailDire('Campagne prête : ' + camp.destinataires.length + ' destinataires. Le premier lot partira au prochain déclenchement.', false);
        }
        tutorielMailAfficher();
        return camp;
    }).catch(function () {
        tutorielMailEnvoiEnCours = false;
        tutorielMailCampagne = camp;
        tutorielMailDire('L’envoi n’a pas pu démarrer : vérifie ta connexion administrateur, puis réessaie.', true);
        tutorielMailAfficher();
        return camp;
    });
}

function tutorielMailDeclencher() {
    if (!tutorielEstAdmin() || tutorielMailEnvoiEnCours) return Promise.resolve(null);
    return tutorielMailPreparer().then(function (camp) {
        if (!camp) {
            tutorielMailDire('Aucune nouvelle vidéo à annoncer pour le moment.', false);
            return null;
        }
        if (camp.statut === 'terminee') {
            tutorielMailDire('Ce mail a déjà été envoyé à tous les destinataires.', false);
            return camp;
        }
        return tutorielMailEnvoyerLot(camp, camp.statut === 'preparee');
    });
}

/* Reprise automatique des lots dus (jours suivants) à l'ouverture admin. */
function tutorielMailDemarrer() {
    if (!tutorielEstAdmin()) return Promise.resolve(null);
    return tutorielMailPreparer().then(function (camp) {
        if (camp && camp.statut === 'en_cours') return tutorielMailEnvoyerLot(camp, false);
        return camp;
    }).catch(function () { return null; });
}

function initTutoriel() {
    if (!tutorielSectionVisible()) {
        if (typeof navigateTo === 'function') navigateTo('planning');
        return;
    }
    var compose = document.getElementById('tutorielCompose');
    if (compose) compose.style.display = tutorielEstAdmin() ? 'block' : 'none';
    var panneau = document.getElementById('panelTutoriel');
    if (panneau) panneau.classList.toggle('tutoriel-admin', tutorielEstAdmin());
    tutorielRendre();
    if (!tutorielBranche) {
        tutorielBranche = true;
        var titre = document.getElementById('tutorielTitre');
        var section = document.getElementById('tutorielSection');
        var choisir = document.getElementById('tutorielChoisir');
        var fichier = document.getElementById('tutorielFichier');
        var lien = document.getElementById('tutorielLien');
        var publier = document.getElementById('tutorielPublier');
        if (section) section.addEventListener('input', tutorielActiverInsertion);
        if (titre) titre.addEventListener('input', tutorielActiverInsertion);
        if (choisir) choisir.addEventListener('click', tutorielChoisirFichier);
        if (fichier) fichier.addEventListener('change', function () {
            tutorielPoserFichier(fichier.files && fichier.files[0]);
        });
        if (lien) lien.addEventListener('input', tutorielPoserLien);
        if (publier) publier.addEventListener('click', tutorielPublier);
        var mailDeclencher = document.getElementById('tutorielMailDeclencher');
        if (mailDeclencher) mailDeclencher.onclick = function () { tutorielMailDeclencher(); };
    }
    tutorielActiverInsertion();
    tutorielMailAfficher();
    tutorielCharger().then(function () {
        tutorielSuppressionChargerEtats();
        tutorielMailDemarrer();
    });
}

function tutorielPreparer() {
    tutorielListe = tutorielFusionner(tutorielLireLocal());
    tutorielMajMenu();
    var suite = function () {
        tutorielCharger().then(function () {
            var route = '';
            try { route = typeof memoireEtapeHash === 'function' ? memoireEtapeHash() : ''; } catch (e) {}
            if (route === 'tutoriel' && tutorielSectionVisible() && typeof navigateTo === 'function') navigateTo('tutoriel');
        });
    };
    /* Charger Firebase pendant le démarrage ralentissait tout le site
       pour un visiteur non connecté : on attend que la page soit posée.
       Un compte connecté charge tout de suite : il en a besoin. */
    var connecte = false;
    try { connecte = typeof boiteSession === 'function' && !!boiteSession(); } catch (e) { connecte = false; }
    if (connecte) { suite(); return; }
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(suite, { timeout: 5000 });
    else setTimeout(suite, 3000);
}

if (typeof document !== 'undefined') tutorielPreparer();
