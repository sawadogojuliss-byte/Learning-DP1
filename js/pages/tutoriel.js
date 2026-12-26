/* ============================================================
   PAGE Tutoriel
   Les comptes administrateurs publient des vidéos.
   Les autres ne font que les regarder, et seulement après la première publication.
   Vue : pages/tutoriel.html
   ============================================================ */

var tutorielMessages = {"Pour publier, écris d'abord un titre (entre 2 et 80 lettres).": "To publish, first enter a title (between 2 and 80 letters).", "Pour publier, il manque la vidéo : choisis un fichier ou colle un lien valide (YouTube, Vimeo, Drive ou fichier mp4).": "To publish, add a video: choose a file or paste a valid link (YouTube, Vimeo, Drive or an MP4 file).", "Choisis un fichier vidéo.": "Choose a video file.", "Cette vidéo est trop lourde. Colle un lien YouTube, Drive ou mp4.": "This video is too large. Paste a YouTube, Drive or MP4 link.", "Vidéo choisie": "Video selected", "Colle un lien YouTube, Drive, Vimeo ou un fichier mp4.": "Paste a YouTube, Drive, Vimeo or MP4 file link.", "Aucune vidéo publiée.": "No videos published.", "Écris le titre, puis insère la vidéo.": "Enter the title, then add the video.", "Publication…": "Publishing…", "Vidéo publiée.": "Video published.", "La vidéo n'a pas pu être publiée. Réessaie, ou colle un lien YouTube, Drive ou mp4.": "The video could not be published. Try again, or paste a YouTube, Drive or MP4 link.", "Vidéo retirée.": "Video removed.", "Le retrait n'a pas abouti. Réessaie.": "The removal did not complete. Try again."};
function tutorielTexte(fr) { return typeof window !== 'undefined' && window.StudyplanI18n && window.StudyplanI18n.langue()==='en' && tutorielMessages[fr] ? tutorielMessages[fr] : fr; }
function tutorielBilingue(fr, anglais) { return typeof window !== 'undefined' && window.StudyplanI18n && window.StudyplanI18n.langue()==='en' ? anglais : fr; }
var TUTORIEL_CLE = 'studyPlanIB_tutoriels';
var tutorielListe = [];
var tutorielFichier = null;
var tutorielApercuUrl = '';
var tutorielCharge = false;
var tutorielBranche = false;
var tutorielEcoutePromesse = null;
var tutorielPublicationEnCours = false;
var tutorielDriveSelection = null;
var tutorielDriveJeton = '';
var tutorielDriveExpiration = 0;
var tutorielPickerPromesse = null;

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
    var map = {};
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
    var choisirDrive = document.getElementById('tutorielChoisirDrive');
    var lien = document.getElementById('tutorielLien');
    var publier = document.getElementById('tutorielPublier');
    var section = document.getElementById('tutorielSection');
    var sectionValide = tutorielTitreValide(section ? section.value : '');
    var pret = sectionValide && tutorielPeutInserer(titre ? titre.value : '');
    if (zone) zone.style.opacity = pret ? '1' : '0.45';
    if (choisir) choisir.disabled = !pret;
    if (choisirDrive) choisirDrive.disabled = !pret;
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
                texteManque = tutorielBilingue('Indique d’abord une section (entre 2 et 80 caractères).', 'First enter a section (2 to 80 characters).');
            } else if (!tutorielTitreValide(titre ? titre.value : '')) {
                texteManque = tutorielTexte("Pour publier, écris d'abord un titre (entre 2 et 80 lettres).");
            } else {
                texteManque = tutorielTexte("Pour publier, il manque la vidéo : choisis un fichier ou colle un lien valide (YouTube, Vimeo, Drive ou fichier mp4).");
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
        ? '<iframe src="' + tutorielEchap(embed) + '" title="' + tutorielBilingue('Aperçu','Preview') + '" style="width:100%;aspect-ratio:16/9;border:0;border-radius:0.85rem;" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>'
        : '<video controls playsinline preload="metadata" src="' + tutorielEchap(url) + '" style="width:100%;border-radius:0.85rem;background:#111827;"></video>';
    zone.innerHTML = '<p style="font-size:0.75rem;color:#6b7280;margin-bottom:0.4rem;">' + tutorielBilingue('Aperçu, pas encore publié.','Preview, not yet published.') + '</p>' + cadre;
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
    tutorielDriveSelection = null;
    var nom = document.getElementById('tutorielFichierNom');
    if (!fichier) {
        if (nom) nom.textContent = '';
        tutorielMontrerApercu('');
        tutorielActiverInsertion();
        return;
    }
    if (fichier.type && fichier.type.indexOf('video/') !== 0) {
        tutorielDire(tutorielTexte("Choisis un fichier vidéo."), true);
        tutorielActiverInsertion();
        return;
    }
    if (fichier.size > 100 * 1024 * 1024) {
        tutorielDire(tutorielBilingue('Cette vidéo dépasse la limite de 100 Mo. Utilise une vidéo plus petite ou un lien.', 'This video exceeds the 100 MB limit. Use a smaller video or a link.'), true);
        tutorielActiverInsertion();
        return;
    }
    tutorielFichier = fichier;
    tutorielApercuUrl = URL.createObjectURL(fichier);
    if (nom) nom.textContent = fichier.name || tutorielTexte("Vidéo choisie");
    var lien = document.getElementById('tutorielLien');
    if (lien) lien.value = '';
    tutorielMontrerApercu(tutorielApercuUrl, '');
    tutorielDire('');
    tutorielActiverInsertion();
}

function tutorielPoserLien() {
    tutorielDriveSelection = null;
    var lien = document.getElementById('tutorielLien');
    var valeur = lien ? lien.value.trim() : '';
    if (valeur && tutorielFichier) {
        if (tutorielApercuUrl) URL.revokeObjectURL(tutorielApercuUrl);
        tutorielApercuUrl = ''; tutorielFichier = null;
        var ancien = document.getElementById('tutorielFichier');
        if (ancien) ancien.value = '';
        var ancienNom = document.getElementById('tutorielFichierNom');
        if (ancienNom) ancienNom.textContent = '';
    }
    if (!valeur) {
        if (!tutorielFichier) tutorielMontrerApercu('');
        tutorielActiverInsertion();
        return;
    }
    if (!tutorielLienValide(valeur)) {
        tutorielDire(tutorielTexte("Colle un lien YouTube, Drive, Vimeo ou un fichier mp4."), true);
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
        return '<iframe loading="lazy" src="' + tutorielEchap(embed) + '" title="' + tutorielEchap(item.titre) + '" style="width:100%;aspect-ratio:16/9;border:0;border-radius:0.85rem;background:#111827;" allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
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
        if (vide) vide.textContent = admin ? tutorielTexte("Aucune vidéo publiée.") : '';
        return;
    }
    if (vide) vide.textContent = '';
    var groupes = [];
    publies.forEach(function (item) {
        var nom = tutorielTitreValide(item.section) ? tutorielTitrePropre(item.section) : tutorielBilingue('Autres tutoriels', 'Other tutorials');
        var cle = nom.toLocaleLowerCase();
        var groupe = groupes.find(function (g) { return g.cle === cle; });
        if (!groupe) { groupe = { cle: cle, nom: nom, videos: [] }; groupes.push(groupe); }
        groupe.videos.push(item);
    });
    var suggestions = document.getElementById('tutorielSections');
    if (suggestions) suggestions.innerHTML = groupes.map(function (g) { return '<option value="' + tutorielEchap(g.nom) + '"></option>'; }).join('');
    liste.innerHTML = '<div class="tuto-intro"><span class="tuto-kicker">' + tutorielBilingue('APPRENDRE À SON RYTHME', 'LEARN AT YOUR OWN PACE') + '</span><h1>' + tutorielBilingue('La bibliothèque vidéo', 'Video library') + '</h1><p>' + tutorielBilingue('Explore les sections et découvre Studyplan, une vidéo à la fois.', 'Explore the sections and discover Studyplan, one video at a time.') + '</p></div>' + groupes.map(function (groupe) {
      var compte = groupe.videos.length + ' ' + (groupe.videos.length > 1 ? tutorielBilingue('vidéos', 'videos') : tutorielBilingue('vidéo', 'video'));
      return '<section class="tuto-section"><div class="tuto-section-entete"><div><span class="tuto-kicker">' + tutorielBilingue('SECTION', 'SECTION') + '</span><h2>' + tutorielEchap(groupe.nom) + '</h2></div><span class="tuto-compte">' + compte + '</span></div><div class="tuto-grille">' + groupe.videos.map(function (item) {
        var retirer = admin ? '<button type="button" data-tutoriel-retirer="' + tutorielEchap(item.id) + '" class="tuto-retirer">' + tutorielBilingue('Retirer', 'Remove') + '</button>' : '';
        return '<article class="tuto-carte"><div class="tuto-video">' + tutorielLecteur(item) + '</div><div class="tuto-description"><span class="tuto-etiquette">' + tutorielBilingue('TUTORIEL VIDÉO', 'VIDEO TUTORIAL') + '</span><h3>' + tutorielEchap(item.titre) + '</h3>' + retirer + '</div></article>';
      }).join('') + '</div></section>';
    }).join('');
    if (admin) {
        liste.querySelectorAll('[data-tutoriel-retirer]').forEach(function (bouton) {
            bouton.onclick = function () { tutorielRetirer(bouton.getAttribute('data-tutoriel-retirer')); };
        });
    }
}

function tutorielMemoriser(liste) {
    tutorielListe = tutorielFusionner(tutorielListe.concat(tutorielLireLocal(), liste || []));
    tutorielEcrireLocal(tutorielListe);
    tutorielMajMenu();
    tutorielRendre();
}

/* Une seule requête et un seul écouteur par session pour les tutoriels.
   Pas de seconde lecture historique ; le filtre exclut les annonces. Les
   retraits sont aussi des documents de type tutoriel, à conserver. */
function tutorielDepuisNtfy() {
    if (typeof boiteFirebasePret !== 'function') {
        if (typeof boiteLireBoite !== 'function') return Promise.resolve([]);
        return boiteLireBoite().then(function (items) { return (items || []).filter(function (item) { return item && item.type === 'tutoriel'; }); });
    }
    if (tutorielEcoutePromesse) return tutorielEcoutePromesse;
    tutorielEcoutePromesse = boiteFirebasePret().then(function () {
        return new Promise(function (resolve, reject) {
            var initial = true;
            firebase.firestore().collection(BOITE_PUBLIE).where('type', '==', 'tutoriel').onSnapshot(function (snapshot) {
                var items = [];
                snapshot.forEach(function (doc) {
                    var item = boiteMessageDepuisFirestore(BOITE_PUBLIE, doc.data(), doc.id);
                    if (item && item.type === 'tutoriel') items.push(item);
                });
                tutorielMemoriser(items);
                if (initial) { initial = false; resolve(items); }
            }, function (err) {
                tutorielEcoutePromesse = null;
                tutorielDire(tutorielBilingue('Actualisation indisponible. Réessaie plus tard.', 'Updates unavailable. Please try again later.'), true);
                if (initial) { initial = false; reject(err); }
            });
        });
    }).catch(function (err) { tutorielEcoutePromesse = null; throw err; });
    return tutorielEcoutePromesse;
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
    }).catch(function () {
        tutorielDire(tutorielBilingue("Impossible d’actualiser les tutoriels. Vérifie ta connexion et réessaie.", "Could not refresh tutorials. Check your connection and try again."), true);
        return tutorielListe;
    });
}

/* Les droits Drive sont demandés séparément de la sauvegarde privée du
   compte. Le jeton reste uniquement en mémoire et ne donne accès qu'aux
   fichiers créés ou sélectionnés par l'application (drive.file). */
function tutorielDriveAutoriser() {
    if (!tutorielEstAdmin()) return Promise.reject(new Error('admin'));
    if (tutorielDriveJeton && Date.now() < tutorielDriveExpiration - 60000) return Promise.resolve(tutorielDriveJeton);
    if (typeof compteChargerGIS !== 'function' || typeof compteClientId !== 'function' || !compteClientId()) return Promise.reject(new Error('google-indisponible'));
    return compteChargerGIS().then(function () {
        return new Promise(function (resolve, reject) {
            try {
                var client = google.accounts.oauth2.initTokenClient({
                    client_id: compteClientId(),
                    scope: 'https://www.googleapis.com/auth/drive.file',
                    include_granted_scopes: false,
                    hint: (window.compteSession && window.compteSession.email) || '',
                    callback: function (r) {
                        if (!r || !r.access_token || r.error) { reject(new Error('autorisation-drive')); return; }
                        tutorielDriveJeton = r.access_token;
                        tutorielDriveExpiration = Date.now() + (Number(r.expires_in) || 3600) * 1000;
                        resolve(tutorielDriveJeton);
                    },
                    error_callback: function () { reject(new Error('autorisation-drive')); }
                });
                client.requestAccessToken({ prompt: 'consent' });
            } catch (e) { reject(new Error('autorisation-drive')); }
        });
    });
}

function tutorielDriveRequete(url, options, etape) {
    return fetch(url, options).then(function (res) {
        if (!res.ok) {
            if (res.status === 401) { tutorielDriveJeton = ''; tutorielDriveExpiration = 0; }
            throw new Error(etape + ':' + res.status);
        }
        return res.json();
    });
}

function tutorielDrivePartager(id, token) {
    if (!/^[A-Za-z0-9_-]+$/.test(String(id || ''))) return Promise.reject(new Error('identifiant-drive'));
    return tutorielDriveRequete('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '/permissions', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'anyone', role: 'reader', allowFileDiscovery: false })
    }, 'partage-drive').then(function () {
        return 'https://drive.google.com/file/d/' + id + '/view';
    });
}

function tutorielDeposerFichier(fichier) {
    if (!tutorielEstAdmin()) return Promise.reject(new Error('admin'));
    return tutorielDriveAutoriser().then(function (token) {
        var boundary = 'studyplan_' + Math.random().toString(36).slice(2);
        var meta = JSON.stringify({ name: String(fichier.name || 'tutoriel.mp4'), mimeType: fichier.type || 'video/mp4' });
        var corps = new Blob(['--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n', meta,
            '\r\n--' + boundary + '\r\nContent-Type: ' + (fichier.type || 'video/mp4') + '\r\n\r\n', fichier,
            '\r\n--' + boundary + '--'], { type: 'multipart/related; boundary=' + boundary });
        return tutorielDriveRequete('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
            method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': corps.type }, body: corps
        }, 'envoi-drive').then(function (data) {
            if (!data || !data.id) throw new Error('envoi-drive');
            return tutorielDrivePartager(data.id, token);
        });
    });
}

function tutorielChargerPicker() {
    if (window.google && google.picker) return Promise.resolve();
    if (tutorielPickerPromesse) return tutorielPickerPromesse;
    tutorielPickerPromesse = new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.onload = function () { window.gapi.load('picker', { callback: resolve, onerror: function () { reject(new Error('picker')); }, timeout: 15000, ontimeout: function () { reject(new Error('picker')); } }); };
        script.onerror = function () { reject(new Error('picker')); };
        document.head.appendChild(script);
    }).catch(function (err) { tutorielPickerPromesse = null; throw err; });
    return tutorielPickerPromesse;
}

function tutorielChoisirDrive() {
    if (!tutorielEstAdmin()) return;
    var titre = document.getElementById('tutorielTitre');
    var section = document.getElementById('tutorielSection');
    if (!tutorielTitreValide(section && section.value) || !tutorielTitreValide(titre && titre.value)) return;
    // L'autorisation est initiée immédiatement par le clic de l'administrateur.
    tutorielDriveAutoriser().then(function (token) {
        return tutorielChargerPicker().then(function () {
            var clePicker = window.STUDYPLAN_PICKER_API_KEY || '';
            var projetPicker = String(window.STUDYPLAN_PICKER_PROJECT_NUMBER || '');
            if (!clePicker || !/^[0-9]+$/.test(projetPicker)) throw new Error('picker-configuration');
            var vue = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes('video/mp4,video/webm,video/quicktime,video/x-m4v');
            var picker = new google.picker.PickerBuilder().setDeveloperKey(clePicker).setAppId(projetPicker)
                .setOAuthToken(token).addView(vue).setCallback(function (data) {
                    if (data.action !== google.picker.Action.PICKED) return;
                    var doc = data.docs && data.docs[0];
                    if (!doc || !/^[A-Za-z0-9_-]+$/.test(String(doc.id || '')) || (doc.mimeType && doc.mimeType.indexOf('video/') !== 0)) { tutorielDire('Choisis une vidéo valide dans Google Drive.', true); return; }
                    if (tutorielApercuUrl) URL.revokeObjectURL(tutorielApercuUrl);
                    tutorielApercuUrl = ''; tutorielFichier = null; tutorielDriveSelection = { id: doc.id };
                    var lien = document.getElementById('tutorielLien');
                    if (lien) lien.value = 'https://drive.google.com/file/d/' + doc.id + '/view';
                    var nom = document.getElementById('tutorielFichierNom');
                    if (nom) nom.textContent = doc.name || 'Vidéo Drive choisie';
                    tutorielMontrerApercu(lien.value, tutorielEmbed(lien.value));
                    tutorielDire('La vidéo sera accessible à toute personne disposant de son lien après publication.');
                    tutorielActiverInsertion();
                }).build();
            picker.setVisible(true);
        });
    }).catch(function (err) { tutorielDire(err && err.message === 'picker-configuration' ? tutorielBilingue('Configure la clé Google Picker dans js/config.js avant de choisir une vidéo.', 'Configure the Google Picker key in js/config.js before choosing a video.') : tutorielBilingue('Impossible d’ouvrir Google Drive. Vérifie l’autorisation et la configuration Google.', 'Could not open Google Drive. Check the authorization and Google configuration.'), true); });
}

function tutorielEnvoyer(record) {
    // Une publication n'est confirmée qu'après écriture distante : pas de
    // file hors ligne qui pourrait republier une action annoncée en échec.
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
        tutorielDire(tutorielBilingue('Indique la section et le titre, puis insère la vidéo.', 'Enter a section and title, then add the video.'), true);
        tutorielActiverInsertion();
        return;
    }
    tutorielPublicationEnCours = true;
    if (bouton) bouton.disabled = true;
    tutorielDire(tutorielTexte("Publication…"), false);
    var pret = tutorielFichier ? tutorielDeposerFichier(tutorielFichier) : tutorielDriveSelection
        ? tutorielDriveAutoriser().then(function (token) { return tutorielDrivePartager(tutorielDriveSelection.id, token); })
        : Promise.resolve(lien);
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
        tutorielDire(tutorielTexte("Vidéo publiée."), false);
        tutorielMajMenu();
    }).catch(function () {
        tutorielPublicationEnCours = false;
        tutorielActiverInsertion();
        tutorielDire(tutorielBilingue('La publication a échoué. Vérifie Drive et la base de données. La vidéo peut être restée dans Drive et accessible à toute personne disposant du lien.', 'Publication failed. Check Drive and the database. The video may remain on Drive and be accessible to anyone with its link.'), true);
    });
}

function tutorielRetirer(id) {
    if (!tutorielEstAdmin() || !id) return;
    var record = {
        type: 'tutoriel',
        id: id,
        at: new Date().toISOString(),
        retire: 1,
        publie: 0,
        titre: '',
        url: ''
    };
    tutorielEnvoyer(record).then(function () {
        tutorielDire(tutorielTexte("Vidéo retirée."), false);
        tutorielMajMenu();
    }).catch(function () {
        tutorielDire(tutorielTexte("Le retrait n'a pas abouti. Réessaie."), true);
    });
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
        var choisirDrive = document.getElementById('tutorielChoisirDrive');
        var fichier = document.getElementById('tutorielFichier');
        var lien = document.getElementById('tutorielLien');
        var publier = document.getElementById('tutorielPublier');
        if (section) section.addEventListener('input', tutorielActiverInsertion);
        if (titre) titre.addEventListener('input', tutorielActiverInsertion);
        if (choisir) choisir.addEventListener('click', tutorielChoisirFichier);
        if (choisirDrive) choisirDrive.addEventListener('click', tutorielChoisirDrive);
        if (fichier) fichier.addEventListener('change', function () {
            tutorielPoserFichier(fichier.files && fichier.files[0]);
        });
        if (lien) lien.addEventListener('input', tutorielPoserLien);
        if (publier) publier.addEventListener('click', tutorielPublier);
    }
    tutorielActiverInsertion();
    if (tutorielEstAdmin() && typeof compteChargerGIS === 'function') compteChargerGIS().catch(function () {});
    tutorielCharger();
}

function tutorielPreparer() {
    tutorielListe = tutorielFusionner(tutorielLireLocal());
    tutorielMajMenu();
    var suite = function () {
        tutorielCharger().then(function () {
            var hash = '';
            try { hash = location.hash; } catch (e) {}
            if (hash === '#tutoriel' && tutorielSectionVisible() && typeof navigateTo === 'function') navigateTo('tutoriel');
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

// Changer les libellés sans réinitialiser les lecteurs ni les formulaires.
if (typeof document !== 'undefined') document.addEventListener('studyplan:langue', function () {
    var panel=document.getElementById('panelTutoriel');if(!panel)return;
    tutorielActiverInsertion();
    var intro=panel.querySelector('.tuto-intro');
    if(intro){intro.querySelector('.tuto-kicker').textContent=tutorielBilingue('APPRENDRE À SON RYTHME','LEARN AT YOUR OWN PACE');intro.querySelector('h1').textContent=tutorielBilingue('La bibliothèque vidéo','Video library');intro.querySelector('p').textContent=tutorielBilingue('Explore les sections et découvre Studyplan, une vidéo à la fois.','Explore the sections and discover Studyplan, one video at a time.');}
    panel.querySelectorAll('.tuto-section-entete .tuto-kicker').forEach(function(e){e.textContent=tutorielBilingue('SECTION','SECTION');});
    panel.querySelectorAll('.tuto-etiquette').forEach(function(e){e.textContent=tutorielBilingue('TUTORIEL VIDÉO','VIDEO TUTORIAL');});
    panel.querySelectorAll('.tuto-section').forEach(function(e){var n=e.querySelectorAll('.tuto-carte').length;var c=e.querySelector('.tuto-compte');if(c)c.textContent=n+' '+(n>1?tutorielBilingue('vidéos','videos'):tutorielBilingue('vidéo','video'));});
    var statut=document.getElementById('tutorielStatut');
    if(statut){var avant=statut.textContent;Object.keys(tutorielMessages).some(function(fr){if(avant===fr || avant===tutorielMessages[fr]){statut.textContent=tutorielTexte(fr);return true;}return false;});}
    var vide=document.getElementById('tutorielVide');if(vide && vide.textContent)vide.textContent=tutorielTexte('Aucune vidéo publiée.');
    panel.querySelectorAll('[data-tutoriel-retirer]').forEach(function(b){b.textContent=tutorielBilingue('Retirer','Remove');});
    var apercu=document.getElementById('tutorielApercu');
    if(apercu){var p=apercu.querySelector('p');if(p)p.textContent=tutorielBilingue('Aperçu, pas encore publié.','Preview, not yet published.');var cadre=apercu.querySelector('iframe');if(cadre)cadre.title=tutorielBilingue('Aperçu','Preview');}
});
