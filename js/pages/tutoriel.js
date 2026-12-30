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
var TUTORIEL_SUPPRESSIONS_COLLECTION = 'demandes_suppression_tutoriels';
var TUTORIEL_SUPPRESSION_QUORUM = 3;
var TUTORIEL_MAIL_COLLECTION = 'campagnes_tutoriels';
var TUTORIEL_MAIL_LOT = 100;
var tutorielSuppressions = {};
var tutorielQuorumOuverture = 0;
var tutorielMailCampagne = null;
var tutorielMailEnvoiEnCours = false;
var tutorielListe = [];
var tutorielFichier = null;
var tutorielApercuUrl = '';
var tutorielCharge = false;
var tutorielBranche = false;
var tutorielEcoutePromesse = null;
var tutorielRenduCle = null;
var tutorielRenduCible = null;
var tutorielFiltreActif = '';
var tutorielDeplacementEnCours = false;
var tutorielCompteurs = Object.create(null);
var tutorielCompteursDisponibles = false;
var tutorielCompteursEcoute = false;
var tutorielOuvertsSession = Object.create(null);
var tutorielPublicationEnCours = false;
var tutorielDriveSelection = null;
var tutorielDriveJeton = '';
var tutorielDriveExpiration = 0;
var tutorielPickerPromesse = null;
var tutorielPickerEnCours = false;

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
    if (choisirDrive) choisirDrive.disabled = !pret || tutorielPickerEnCours;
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
        ? '<iframe src="' + tutorielEchap(embed) + '" title="' + tutorielBilingue('Aperçu','Preview') + '" style="width:100%;aspect-ratio:16/9;border:0;border-radius:0.85rem;" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen webkitallowfullscreen></iframe>'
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
        return '<iframe' + (/^https:\/\/drive\.google\.com\//.test(embed) ? ' class="tuto-lecteur-drive"' : '') + ' loading="lazy" src="' + tutorielEchap(embed) + '" title="' + tutorielEchap(item.titre) + '" style="width:100%;aspect-ratio:16/9;border:0;border-radius:0.85rem;background:#111827;" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen webkitallowfullscreen></iframe>';
    }
    return '<video controls playsinline preload="metadata" src="' + tutorielEchap(item.url) + '" style="width:100%;border-radius:0.85rem;background:#111827;"></video>';
}

function tutorielCleSection(nom) {
    return tutorielTitrePropre(nom || 'Autres tutoriels').toLocaleLowerCase();
}
function tutorielIdOrdre(cle) { return 'ordresection_' + encodeURIComponent(cle); }
function tutorielCleCompteur(id) {
    var cle = 'v_' + encodeURIComponent(String(id || '')).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); });
    return /^v_[A-Za-z0-9_.%~-]{1,300}$/.test(cle) ? cle : '';
}
function tutorielGroupes() {
    var groupes = [];
    tutorielPublies(tutorielListe).forEach(function (item) {
        var nom = tutorielTitreValide(item.section) ? tutorielTitrePropre(item.section) : 'Autres tutoriels';
        var cle = tutorielCleSection(nom);
        var groupe = groupes.find(function (g) { return g.cle === cle; });
        if (!groupe) { groupe = { cle: cle, nom: nom, videos: [] }; groupes.push(groupe); }
        groupe.videos.push(item);
    });
    groupes.forEach(function (g) {
        var evenement = tutorielListe.find(function (item) { return item && item.id === tutorielIdOrdre(g.cle) && Array.isArray(item.ordreVideos); });
        if (!evenement) return;
        var rangs = Object.create(null);
        evenement.ordreVideos.forEach(function (id, i) { if (typeof id === 'string' && rangs[id] === undefined) rangs[id] = i; });
        var initial = new Map(g.videos.map(function (item, i) { return [item.id, i]; }));
        g.videos.sort(function (a, b) {
            var x = rangs[a.id], y = rangs[b.id];
            if (x === undefined && y === undefined) return initial.get(a.id) - initial.get(b.id);
            if (x === undefined) return 1;
            if (y === undefined) return -1;
            return x - y;
        });
    });
    return groupes;
}
function tutorielAppliquerFiltre() {
    var liste = document.getElementById('tutorielListe');
    if (!liste) return;
    liste.querySelectorAll('[data-tuto-section]').forEach(function (el) { el.hidden = !!tutorielFiltreActif && el.getAttribute('data-tuto-section') !== tutorielFiltreActif; });
    liste.querySelectorAll('[data-tuto-filtre]').forEach(function (el) { el.setAttribute('aria-pressed', el.getAttribute('data-tuto-filtre') === tutorielFiltreActif ? 'true' : 'false'); });
}
function tutorielCompterOuverture(id) {
    var cle = tutorielCleCompteur(id);
    if (!cle || typeof boiteFirebasePret !== 'function') return;
    boiteFirebasePret().then(function () {
        var user = firebase.auth && firebase.auth().currentUser;
        if (!user || user.isAnonymous || !user.uid) return; // Les invités peuvent regarder sans être comptés.
        var session = cle + ':' + user.uid;
        if (tutorielOuvertsSession[session]) return;
        tutorielOuvertsSession[session] = true;
        var db = firebase.firestore();
        var compteur = db.collection('tutoriel_vues_uniques').doc(cle);
        var preuve = compteur.collection('comptes').doc(user.uid);
        var lot = db.batch();
        lot.set(preuve, {});
        lot.set(compteur, {vues: firebase.firestore.FieldValue.increment(1)}, {merge:true});
        return lot.commit().catch(function () { delete tutorielOuvertsSession[session]; });
    }).catch(function () { /* La statistique ne bloque jamais la lecture. */ });
}
function tutorielMajCompteurs() {
    var liste = document.getElementById('tutorielListe');
    if (!liste || !tutorielEstAdmin()) return;
    liste.querySelectorAll('[data-tuto-compteur]').forEach(function (el) {
        var cle = tutorielCleCompteur(el.getAttribute('data-tuto-compteur'));
        var nombre = tutorielCompteursDisponibles && cle ? (tutorielCompteurs[cle] || 0) : '—';
        el.textContent = nombre + ' ' + tutorielBilingue('vue(s)', 'view(s)');
    });
}
function tutorielEcouterCompteursAdmin() {
    if (!tutorielEstAdmin() || tutorielCompteursEcoute || typeof boiteFirebasePret !== 'function') return;
    tutorielCompteursEcoute = true;
    boiteFirebasePret().then(function () {
        if (!tutorielEstAdmin()) { tutorielCompteursEcoute = false; return; }
        firebase.firestore().collection('tutoriel_vues_uniques').onSnapshot(function (snap) {
            tutorielCompteurs = Object.create(null);
            snap.forEach(function (doc) { var data = doc.data(); if (data && Number.isInteger(data.vues) && data.vues >= 0) tutorielCompteurs[doc.id] = data.vues; });
            tutorielCompteursDisponibles = true;
            tutorielMajCompteurs();
        }, function () { tutorielCompteursEcoute = false; tutorielCompteursDisponibles = false; tutorielMajCompteurs(); });
    }).catch(function () { tutorielCompteursEcoute = false; tutorielCompteursDisponibles = false; tutorielMajCompteurs(); });
}
function tutorielDeplacerVideo(id, direction) {
    if (!tutorielEstAdmin() || tutorielDeplacementEnCours || (direction !== -1 && direction !== 1)) return;
    var groupe = tutorielGroupes().find(function (g) { return g.videos.some(function (v) { return v.id === id; }); });
    if (!groupe) return;
    var ids = groupe.videos.map(function (v) { return v.id; });
    var index = ids.indexOf(id), suivant = index + direction;
    if (index < 0 || suivant < 0 || suivant >= ids.length) return;
    var temp = ids[index]; ids[index] = ids[suivant]; ids[suivant] = temp;
    tutorielDeplacementEnCours = true;
    tutorielEnvoyer({type:'tutoriel', id:tutorielIdOrdre(groupe.cle), at:new Date().toISOString(), section:groupe.nom, ordreVideos:ids, publie:0}).then(function () {
        tutorielDeplacementEnCours = false;
        tutorielDire(tutorielBilingue('Ordre enregistré.', 'Order saved.'), false);
    }).catch(function () {
        tutorielDeplacementEnCours = false;
        tutorielDire(tutorielBilingue('L’ordre n’a pas été enregistré. Réessaie.', 'The order was not saved. Try again.'), true);
    });
}
var tutorielLecteurAgrandit = null;
var tutorielRetourFocus = null;
function tutorielFermerPleinEcran() {
    var lecteur = tutorielLecteurAgrandit;
    if (!lecteur) return;
    if (document.fullscreenElement === lecteur && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    else if (document.webkitFullscreenElement === lecteur && document.webkitExitFullscreen) document.webkitExitFullscreen();
    lecteur.classList.remove('tuto-video-agrandie');
    var fermer = lecteur.querySelector('.tuto-fermer-lecteur');
    if (fermer) fermer.remove();
    document.documentElement.classList.remove('tuto-lecteur-ouvert');
    tutorielLecteurAgrandit = null;
    if (tutorielRetourFocus && tutorielRetourFocus.isConnected) tutorielRetourFocus.focus();
    tutorielRetourFocus = null;
}
function tutorielOuvrirPleinEcran(lecteur, bouton) {
    if (tutorielLecteurAgrandit) tutorielFermerPleinEcran();
    tutorielLecteurAgrandit = lecteur; tutorielRetourFocus = bouton;
    var fermer = document.createElement('button');
    fermer.type = 'button'; fermer.className = 'tuto-fermer-lecteur';
    fermer.textContent = tutorielBilingue('✕ Fermer', '✕ Close');
    fermer.setAttribute('aria-label', tutorielBilingue('Fermer le plein écran', 'Close full screen'));
    fermer.onclick = tutorielFermerPleinEcran; lecteur.appendChild(fermer);
    lecteur.classList.add('tuto-video-agrandie');
    document.documentElement.classList.add('tuto-lecteur-ouvert');
    var demande = lecteur.requestFullscreen || lecteur.webkitRequestFullscreen;
    if (demande) {
        try { var resultat = demande.call(lecteur); if (resultat && resultat.catch) resultat.catch(function () {}); } catch (e) {}
    }
    fermer.focus();
}
if (typeof document !== 'undefined') {
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && tutorielLecteurAgrandit && !document.fullscreenElement && !document.webkitFullscreenElement) tutorielFermerPleinEcran(); });
    document.addEventListener('fullscreenchange', function () { if (tutorielLecteurAgrandit && !document.fullscreenElement) tutorielFermerPleinEcran(); });
    document.addEventListener('webkitfullscreenchange', function () { if (tutorielLecteurAgrandit && !document.webkitFullscreenElement) tutorielFermerPleinEcran(); });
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
    var groupes = tutorielGroupes();
    if (tutorielFiltreActif && !groupes.some(function (g) { return g.cle === tutorielFiltreActif; })) tutorielFiltreActif = '';
    var signature = JSON.stringify([admin, tutorielBilingue('fr', 'en'), groupes.map(function (g) { return [g.cle, g.videos.map(function (i) { return [i.id, i.titre, i.url]; })]; })]);
    if (tutorielRenduCible === liste && tutorielRenduCle === signature) { tutorielAppliquerFiltre(); tutorielMajCompteurs(); return; }
    tutorielRenduCible = liste; tutorielRenduCle = signature;
    var suggestions = document.getElementById('tutorielSections');
    if (suggestions) suggestions.innerHTML = groupes.map(function (g) { return '<option value="' + tutorielEchap(g.nom) + '"></option>'; }).join('');
    var choix = document.getElementById('tutorielSectionsChoix');
    if (choix) {
        choix.innerHTML = groupes.map(function (g) { return '<button type="button" class="tuto-section-choix" data-tuto-choix="' + tutorielEchap(g.nom) + '">' + tutorielEchap(g.nom) + '</button>'; }).join('');
        choix.querySelectorAll('[data-tuto-choix]').forEach(function (bouton) { bouton.onclick = function () { var champ = document.getElementById('tutorielSection'); if (champ) { champ.value = bouton.getAttribute('data-tuto-choix'); tutorielActiverInsertion(); champ.focus(); } }; });
    }
    if (!groupes.length) {
        liste.innerHTML = '';
        if (vide) vide.textContent = admin ? tutorielTexte('Aucune vidéo publiée.') : '';
        return;
    }
    if (vide) vide.textContent = '';
    var filtres = '<nav class="tuto-filtres" aria-label="' + tutorielBilingue('Filtrer par section', 'Filter by section') + '"><button type="button" data-tuto-filtre="" aria-pressed="true">' + tutorielBilingue('Tout', 'All') + '</button>' + groupes.map(function (g) { return '<button type="button" data-tuto-filtre="' + tutorielEchap(g.cle) + '" aria-pressed="false">' + tutorielEchap(g.nom === 'Autres tutoriels' ? tutorielBilingue('Autres tutoriels','Other tutorials') : g.nom) + '</button>'; }).join('') + '</nav>';
    var accueil = admin
        ? '<div class="tuto-intro"><div><span class="tuto-kicker">' + tutorielBilingue('UN ESPACE POUR APPRENDRE', 'A SPACE TO LEARN') + '</span><h1>' + tutorielBilingue('Découvre Studyplan', 'Discover Studyplan') + '</h1><p>' + tutorielBilingue('Des vidéos simples, classées par section, pour avancer à ton rythme.', 'Simple videos, organised by section, to learn at your own pace.') + '</p><p class="tuto-confidentialite">' + tutorielBilingue('Une vue par compte connecté et par vidéo, dès l’ouverture du lecteur.', 'One view per signed-in account and video, when the player opens.') + '</p></div><span class="tuto-intro-ornement" aria-hidden="true">▶</span></div>'
        : '<div class="tuto-intro tuto-intro-public"><div class="tuto-intro-titre"><span class="tuto-kicker">' + tutorielBilingue('TON ESPACE STUDYPLAN', 'YOUR STUDYPLAN SPACE') + '</span><h1>' + tutorielBilingue('Tes <em>tutoriels</em>', 'Your <em>tutorials</em>') + '</h1><p>' + tutorielBilingue('Tout pour avancer, une vidéo à la fois.', 'Everything you need, one video at a time.') + '</p></div><aside class="tuto-bienvenue"><span class="tuto-bienvenue-icone" aria-hidden="true">▶</span><div><span class="tuto-bienvenue-kicker">' + tutorielBilingue('DÉCOUVRE À TON RYTHME', 'DISCOVER AT YOUR OWN PACE') + '</span><h2>' + tutorielBilingue('Bienvenue dans ton guide', 'Welcome to your guide') + '</h2><p>' + tutorielBilingue('Choisis une section et découvre les astuces qui te simplifient Studyplan.', 'Choose a section and discover tips to make Studyplan easier.') + '</p><p class="tuto-confidentialite">' + tutorielBilingue('Une vue par compte connecté et par vidéo, dès l’ouverture du lecteur.', 'One view per signed-in account and video, when the player opens.') + '</p></div></aside></div>';
    liste.innerHTML = accueil + filtres + groupes.map(function (groupe) {
      var nom = groupe.nom === 'Autres tutoriels' ? tutorielBilingue('Autres tutoriels','Other tutorials') : groupe.nom;
      var compte = groupe.videos.length + ' ' + (groupe.videos.length > 1 ? tutorielBilingue('vidéos', 'videos') : tutorielBilingue('vidéo', 'video'));
      return '<section class="tuto-section" data-tuto-section="' + tutorielEchap(groupe.cle) + '"><div class="tuto-section-entete"><div><span class="tuto-kicker">' + tutorielBilingue('EXPLORER', 'EXPLORE') + '</span><h2>' + tutorielEchap(nom) + '</h2></div><div class="tuto-section-outils"><span class="tuto-compte">' + compte + '</span><button type="button" class="tuto-voir-tout" data-tuto-tout aria-expanded="false">' + tutorielBilingue('Voir tout','See all') + '</button></div></div><div class="tuto-grille">' + groupe.videos.map(function (item, index) {
        var id = tutorielEchap(item.id), titre = tutorielEchap(item.titre);
        var modifier = admin ? '<button type="button" data-tutoriel-modifier="' + id + '" class="tuto-modifier">' + tutorielBilingue('Modifier le titre', 'Edit title') + '</button>' : '';
        var etatSuppression = admin ? tutorielSuppressions[id] : null;
        var retirer = '';
        if (admin) {
            var libelleSuppression = tutorielBilingue('Supprimer', 'Remove');
            var inactifSuppression = '';
            if (etatSuppression && etatSuppression.statut === 'supprimee') { libelleSuppression = tutorielBilingue('Suppression confirmée · 3 sur 3', 'Deletion confirmed · 3 of 3'); inactifSuppression = ' disabled'; }
            else if (etatSuppression && etatSuppression.aConfirme) { libelleSuppression = tutorielBilingue('Déjà confirmé par toi · ', 'Already confirmed by you · ') + etatSuppression.confirmations + tutorielBilingue(' sur 3', ' of 3'); inactifSuppression = ' disabled'; }
            else if (etatSuppression && etatSuppression.confirmations > 0) { libelleSuppression = tutorielBilingue('Confirmer la suppression · ', 'Confirm deletion · ') + etatSuppression.confirmations + tutorielBilingue(' sur 3', ' of 3'); }
            retirer = '<button type="button" data-tutoriel-retirer="' + id + '"' + inactifSuppression + ' class="tuto-retirer">' + libelleSuppression + '</button>';
        }
        var outils = admin ? '<div class="tuto-admin-outils"><span class="tuto-stats" data-tuto-compteur="' + id + '">— ' + tutorielBilingue('vue(s)','view(s)') + '</span><div class="tuto-ordre"><button type="button" data-tuto-monter="' + id + '" aria-label="' + tutorielBilingue('Déplacer avant','Move earlier') + '"' + (index === 0 ? ' disabled' : '') + '>↑</button><button type="button" data-tuto-descendre="' + id + '" aria-label="' + tutorielBilingue('Déplacer après','Move later') + '"' + (index === groupe.videos.length - 1 ? ' disabled' : '') + '>↓</button></div></div>' : '';
        var habillage = admin ? '' : '<span class="tuto-apercu-haut" aria-hidden="true"><span class="tuto-apercu-marque"><span class="tuto-apercu-symbole">✦</span> STUDYPLAN</span><span class="tuto-apercu-type">' + tutorielBilingue('GUIDE VIDÉO','VIDEO GUIDE') + '</span></span>';
        return '<article class="tuto-carte"><div class="tuto-video"><button type="button" class="tuto-ouvrir" data-tuto-ouvrir="' + id + '" aria-label="' + tutorielBilingue('Ouvrir la vidéo : ','Open video: ') + titre + '"><span class="tuto-video-voile" aria-hidden="true"></span>' + habillage + '<span class="tuto-play" aria-hidden="true">▶</span><span class="tuto-ouvrir-label">' + tutorielBilingue('OUVRIR LA VIDÉO','OPEN VIDEO') + '</span></button></div><div class="tuto-description"><span class="tuto-etiquette">' + tutorielBilingue('TUTORIEL VIDÉO', 'VIDEO TUTORIAL') + '</span><h3>' + titre + '</h3><div class="tuto-actions"><button type="button" class="tuto-plein-ecran" data-tutoriel-plein-ecran>' + tutorielBilingue('Plein écran', 'Full screen') + '</button>' + modifier + retirer + '</div><span class="tuto-plein-ecran-statut" role="status"></span>' + outils + '</div></article>';
      }).join('') + '</div></section>';
    }).join('');
    liste.querySelectorAll('[data-tuto-filtre]').forEach(function (bouton) { bouton.onclick = function () { tutorielFiltreActif = bouton.getAttribute('data-tuto-filtre'); tutorielAppliquerFiltre(); }; });
    liste.querySelectorAll('[data-tuto-tout]').forEach(function (bouton) { bouton.onclick = function () { var section=bouton.closest('.tuto-section'), grille=section && section.querySelector('.tuto-grille'); if (!grille) return; var tout=grille.classList.toggle('tuto-tout'); bouton.setAttribute('aria-expanded', tout ? 'true' : 'false'); bouton.textContent = tout ? tutorielBilingue('Réduire','Show less') : tutorielBilingue('Voir tout','See all'); }; });
    liste.querySelectorAll('[data-tuto-ouvrir]').forEach(function (bouton) { bouton.onclick = function () {
        var id = bouton.getAttribute('data-tuto-ouvrir');
        var item = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
        var zone = bouton.closest('.tuto-video');
        if (!item || !zone) return;
        zone.innerHTML = tutorielLecteur(item);
        tutorielCompterOuverture(id);
    }; });
    liste.querySelectorAll('[data-tutoriel-plein-ecran]').forEach(function (bouton) { bouton.onclick = function () {
        var carte = bouton.closest('.tuto-carte'), lecteur = carte && carte.querySelector('.tuto-video');
        if (!lecteur) return;
        var ouvrir = lecteur.querySelector('[data-tuto-ouvrir]');
        if (ouvrir) ouvrir.click();
        if (!lecteur.querySelector('iframe,video')) return;
        tutorielOuvrirPleinEcran(lecteur, bouton);
    }; });
    if (admin) {
        liste.querySelectorAll('[data-tutoriel-modifier]').forEach(function (bouton) { bouton.onclick = function () { tutorielModifierTitre(bouton.getAttribute('data-tutoriel-modifier')); }; });
        liste.querySelectorAll('[data-tutoriel-retirer]').forEach(function (bouton) { bouton.onclick = function () { tutorielRetirer(bouton.getAttribute('data-tutoriel-retirer'), bouton); }; });
        liste.querySelectorAll('[data-tuto-monter]').forEach(function (bouton) { bouton.onclick = function () { tutorielDeplacerVideo(bouton.getAttribute('data-tuto-monter'), -1); }; });
        liste.querySelectorAll('[data-tuto-descendre]').forEach(function (bouton) { bouton.onclick = function () { tutorielDeplacerVideo(bouton.getAttribute('data-tuto-descendre'), 1); }; });
        tutorielEcouterCompteursAdmin();
        tutorielMajCompteurs();
    }
    tutorielAppliquerFiltre();
}

function tutorielMemoriser(liste) {
    tutorielListe = tutorielFusionner(tutorielListe.concat(tutorielLireLocal(), liste || []));
    tutorielEcrireLocal(tutorielListe);
    tutorielMajMenu();
    tutorielRendre();
    if (window.TutorielAnnonce) window.TutorielAnnonce.actualiser();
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
        script.onload = function () {
            try {
                if (!window.gapi || typeof window.gapi.load !== 'function') throw new Error('picker');
                window.gapi.load('picker', { callback: resolve, onerror: function () { reject(new Error('picker')); }, timeout: 15000, ontimeout: function () { reject(new Error('picker')); } });
            } catch (e) { reject(new Error('picker')); }
        };
        script.onerror = function () { reject(new Error('picker')); };
        document.head.appendChild(script);
    }).catch(function (err) { tutorielPickerPromesse = null; throw err; });
    return tutorielPickerPromesse;
}

function tutorielChoisirDrive() {
    if (!tutorielEstAdmin() || tutorielPickerEnCours) return;
    var titre = document.getElementById('tutorielTitre');
    var section = document.getElementById('tutorielSection');
    if (!tutorielTitreValide(section && section.value) || !tutorielTitreValide(titre && titre.value)) return;
    tutorielPickerEnCours = true;
    tutorielActiverInsertion();
    tutorielDire(tutorielBilingue('Connexion à Google Drive…', 'Connecting to Google Drive…'));
    // Démarrer l'autorisation sur le clic et charger le sélecteur en parallèle.
    Promise.all([tutorielDriveAutoriser(), tutorielChargerPicker()]).then(function (resultats) {
            if (!tutorielEstAdmin()) throw new Error('admin');
            var token = resultats[0];
            var clePicker = window.STUDYPLAN_PICKER_API_KEY || '';
            var projetPicker = String(window.STUDYPLAN_PICKER_PROJECT_NUMBER || '');
            if (!clePicker || !/^[0-9]+$/.test(projetPicker)) throw new Error('picker-configuration');
            var vue = new google.picker.DocsView(google.picker.ViewId.DOCS).setMimeTypes('video/mp4,video/webm,video/quicktime,video/x-m4v');
            var picker = new google.picker.PickerBuilder().setDeveloperKey(clePicker).setAppId(projetPicker)
                .setOAuthToken(token).addView(vue).setCallback(function (data) {
                    tutorielPickerTerminer();
                    if (!data || data.action !== google.picker.Action.PICKED) { tutorielDire(''); return; }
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
            // Le panneau Studyplan est au niveau 99999 : placer aussi les
            // éléments créés par Picker au-dessus, sans changer les autres pages.
            document.body.classList.add('tutoriel-picker-ouvert');
            picker.setVisible(true);
            if (tutorielPickerEnCours) tutorielDire(tutorielBilingue('Choisis une vidéo dans la fenêtre Google Drive.', 'Choose a video in the Google Drive window.'));
    }).catch(function (err) {
        tutorielPickerTerminer();
        tutorielDire(err && err.message === 'picker-configuration' ? tutorielBilingue('Configure la clé Google Picker dans js/config.js avant de choisir une vidéo.', 'Configure the Google Picker key in js/config.js before choosing a video.') : tutorielBilingue('Impossible d’ouvrir Google Drive. Vérifie l’autorisation et la configuration Google, puis réessaie.', 'Could not open Google Drive. Check the authorization and Google configuration, then try again.'), true);
    });
}

function tutorielPickerTerminer() {
    tutorielPickerEnCours = false;
    if (document.body) document.body.classList.remove('tutoriel-picker-ouvert');
    tutorielActiverInsertion();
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

/* Relecture locale : aucune donnée n'est envoyée à un service externe. */
var tutorielRelectureEnCours = false;
function tutorielRelire(champs, action) {
    if (tutorielRelectureEnCours) return Promise.resolve(null);
    var disponibles = typeof langueLocale === 'function' && tutorielBilingue('fr', 'en') === 'fr';
    var valeurs = champs.map(function (c) { return { nom: c.nom, texte: c.texte }; });
    function analyser() {
        return valeurs.map(function (c) {
            if (!disponibles) return [];
            try { return (langueLocale(c.texte) || []).filter(function (e) { return Number.isInteger(e.debut) && Number.isInteger(e.fin) && e.debut >= 0 && e.fin > e.debut && e.fin <= c.texte.length; }); }
            catch (e) { disponibles = false; return []; }
        });
    }
    var erreurs = analyser();
    if (disponibles && !erreurs.some(function (l) { return l.length; })) return Promise.resolve(valeurs);
    if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) {
        tutorielDire(tutorielBilingue('Relecture indisponible sur ce navigateur.', 'Proofreading is unavailable in this browser.'), true);
        return Promise.resolve(null);
    }
    tutorielRelectureEnCours = true;
    return new Promise(function (resolve) {
        var retour = document.activeElement, d = document.createElement('dialog');
        d.className = 'tuto-relecture'; d.setAttribute('aria-labelledby', 'tuto-relecture-titre');
        d.innerHTML = '<div class="tuto-relecture-contenu"><span class="tuto-relecture-sur">✦ ' + tutorielBilingue('UNE DERNIÈRE RELECTURE', 'ONE LAST REVIEW') + '</span><h2 id="tuto-relecture-titre">' + tutorielBilingue('Avant de continuer', 'Before you continue') + '</h2><p class="tuto-relecture-intro"></p><div class="tuto-relecture-champs"></div><p class="tuto-relecture-note">' + tutorielBilingue('Vérification locale, limitée et sans envoi du texte à un service externe. Les suggestions peuvent se tromper.', 'Limited local check; your text is not sent to an external service. Suggestions can be wrong.') + '</p><div class="tuto-relecture-actions"><button type="button" class="tuto-relecture-retour">' + tutorielBilingue('Revenir au texte', 'Back to text') + '</button><button type="button" class="tuto-relecture-continuer"></button></div></div>';
        document.body.appendChild(d);
        function fermer(resultat) { d.close(); d.remove(); tutorielRelectureEnCours = false; if (retour && retour.isConnected) retour.focus(); resolve(resultat); }
        function afficher() {
            erreurs = analyser();
            var nb = erreurs.reduce(function (n, list) { return n + list.length; }, 0);
            d.querySelector('.tuto-relecture-intro').textContent = !disponibles ? tutorielBilingue('La vérification automatique est indisponible. Tu peux relire et continuer.', 'Automatic checking is unavailable. You can review and continue.') : nb ? tutorielBilingue('Des passages méritent peut-être ton attention. Choisis une suggestion ou garde ton texte.', 'Some passages may need attention. Choose a suggestion or keep your text.') : tutorielBilingue('Aucune autre faute détectée. Relis une dernière fois avant de continuer.', 'No further issues found. Review once more before continuing.');
            var corps = d.querySelector('.tuto-relecture-champs'); corps.textContent = '';
            valeurs.forEach(function (champ, ci) {
                var bloc = document.createElement('section'), titre = document.createElement('h3'), texte = document.createElement('p');
                titre.textContent = champ.nom; texte.className = 'tuto-relecture-texte'; bloc.appendChild(titre);
                var curseur = 0;
                erreurs[ci].forEach(function (e, ei) {
                    if (e.debut < curseur) return;
                    texte.appendChild(document.createTextNode(champ.texte.slice(curseur, e.debut)));
                    var marque = document.createElement('span'); marque.className = 'tuto-relecture-souligne'; marque.textContent = champ.texte.slice(e.debut, e.fin); texte.appendChild(marque); curseur = e.fin;
                });
                texte.appendChild(document.createTextNode(champ.texte.slice(curseur))); bloc.appendChild(texte);
                erreurs[ci].forEach(function (e) {
                    var choix = document.createElement('div'); choix.className = 'tuto-relecture-suggestion';
                    var message = document.createElement('span'); message.textContent = champ.texte.slice(e.debut, e.fin) + ' · ' + String(e.message || tutorielBilingue('Suggestion', 'Suggestion')); choix.appendChild(message);
                    (Array.isArray(e.suggestions) ? e.suggestions : []).slice(0, 3).forEach(function (remplacement) {
                        var bouton = document.createElement('button'); bouton.type = 'button'; bouton.textContent = String(remplacement);
                        bouton.onclick = function () { var suivant = champ.texte.slice(0, e.debut) + remplacement + champ.texte.slice(e.fin); if (tutorielTitreValide(suivant)) { champ.texte = suivant; afficher(); } };
                        choix.appendChild(bouton);
                    });
                    bloc.appendChild(choix);
                });
                corps.appendChild(bloc);
            });
            d.querySelector('.tuto-relecture-continuer').textContent = nb ? (action === 'publier' ? tutorielBilingue('Publier quand même', 'Publish anyway') : tutorielBilingue('Enregistrer quand même', 'Save anyway')) : (action === 'publier' ? tutorielBilingue('Continuer la publication', 'Continue publishing') : tutorielBilingue('Continuer', 'Continue'));
        }
        d.querySelector('.tuto-relecture-retour').onclick = function () { fermer(null); };
        d.querySelector('.tuto-relecture-continuer').onclick = function () { fermer(valeurs); };
        d.addEventListener('cancel', function (e) { e.preventDefault(); fermer(null); });
        afficher(); d.showModal(); d.querySelector('.tuto-relecture-retour').focus();
    });
}
function tutorielPublier() {
    if (!tutorielEstAdmin() || tutorielPublicationEnCours || tutorielRelectureEnCours) return;
    var section = document.getElementById('tutorielSection'), titre = document.getElementById('tutorielTitre'), lien = document.getElementById('tutorielLien');
    if (!section || !titre || !tutorielTitreValide(section.value) || !tutorielPeutPublier(titre.value, lien ? lien.value : '', tutorielFichier)) { tutorielPublierSansRelecture(); return; }
    var originalSection = section.value, originalTitre = titre.value, originalLien = lien && lien.value, fichier = tutorielFichier, drive = tutorielDriveSelection;
    tutorielRelire([{nom:tutorielBilingue('Section','Section'),texte:tutorielTitrePropre(section.value)},{nom:tutorielBilingue('Titre de la vidéo','Video title'),texte:tutorielTitrePropre(titre.value)}], 'publier').then(function (resultat) {
        if (!resultat || !tutorielEstAdmin()) return;
        if (section.value !== originalSection || titre.value !== originalTitre || (lien && lien.value !== originalLien) || fichier !== tutorielFichier || drive !== tutorielDriveSelection) { tutorielDire(tutorielBilingue('Le formulaire a changé. Vérifie-le à nouveau.', 'The form changed. Please review it again.'), true); return; }
        section.value = resultat[0].texte; titre.value = resultat[1].texte;
        tutorielPublierSansRelecture();
    });
}
function tutorielPublierSansRelecture() {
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
        /* Le mail aux utilisateurs est préparé en arrière-plan dès la publication. */
        tutorielMailPreparer();
    }).catch(function () {
        tutorielPublicationEnCours = false;
        tutorielActiverInsertion();
        tutorielDire(tutorielBilingue('La publication a échoué. Vérifie Drive et la base de données. La vidéo peut être restée dans Drive et accessible à toute personne disposant du lien.', 'Publication failed. Check Drive and the database. The video may remain on Drive and be accessible to anyone with its link.'), true);
    });
}

function tutorielModifierTitre(id) {
    if (!tutorielEstAdmin()) return;
    var item = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
    if (!item || typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
    var retour = document.activeElement, d = document.createElement('dialog');
    d.className = 'tuto-edit-dialog';
    d.setAttribute('aria-labelledby', 'tuto-edit-titre');
    d.innerHTML = '<form class="tuto-edit-form"><h2 id="tuto-edit-titre">' + tutorielBilingue('Modifier le titre', 'Edit title') + '</h2><label for="tuto-edit-champ">' + tutorielBilingue('Titre de la vidéo', 'Video title') + '</label><input id="tuto-edit-champ" type="text" spellcheck="true" minlength="2" maxlength="80" required><p class="tuto-edit-aide">' + tutorielBilingue('Entre 2 et 80 caractères.', 'Between 2 and 80 characters.') + '</p><p class="tuto-edit-erreur" role="alert"></p><div class="tuto-edit-actions"><button type="button" class="tuto-edit-annuler">' + tutorielBilingue('Annuler', 'Cancel') + '</button><button type="submit" class="tuto-edit-enregistrer">' + tutorielBilingue('Enregistrer', 'Save') + '</button></div></form>';
    document.body.appendChild(d);
    var champ = d.querySelector('input'), erreur = d.querySelector('.tuto-edit-erreur');
    var enCours = false;
    champ.value = item.titre;
    function fermer() { if (enCours) return; d.close(); d.remove(); if (retour && retour.isConnected) retour.focus(); }
    d.querySelector('.tuto-edit-annuler').onclick = fermer;
    d.addEventListener('cancel', function (e) { e.preventDefault(); fermer(); });
    d.querySelector('form').onsubmit = function (e) {
        e.preventDefault();
        if (enCours || !tutorielEstAdmin()) return;
        var titre = tutorielTitrePropre(champ.value);
        if (!tutorielTitreValide(titre)) { erreur.textContent = tutorielBilingue('Le titre doit contenir entre 2 et 80 caractères.', 'The title must contain between 2 and 80 characters.'); return; }
        var courant = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
        if (!courant || courant.at !== item.at) { erreur.textContent = tutorielBilingue('Cette vidéo a changé. Ferme cette fenêtre et réessaie.', 'This video has changed. Close this window and try again.'); return; }
        if (titre === courant.titre) { fermer(); return; }
        var original = champ.value;
        enCours = true;
        tutorielRelire([{nom:tutorielBilingue('Titre de la vidéo','Video title'),texte:titre}], 'enregistrer').then(function (resultat) {
            enCours = false;
            if (!resultat || !tutorielEstAdmin()) return;
            var actuel = tutorielPublies(tutorielListe).find(function (v) { return v.id === id; });
            if (!actuel || actuel.at !== item.at || champ.value !== original) { erreur.textContent = tutorielBilingue('Cette vidéo a changé. Ferme cette fenêtre et réessaie.', 'This video has changed. Close this window and try again.'); return; }
            titre = resultat[0].texte; champ.value = titre;
            if (titre === actuel.titre) { fermer(); return; }
            var maintenant = Date.now(), precedent = Date.parse(actuel.at);
            if (Number.isFinite(precedent)) maintenant = Math.max(maintenant, precedent + 1);
            var record = Object.assign({}, actuel, {titre: titre, at: new Date(maintenant).toISOString()});
            enCours = true; d.querySelectorAll('button').forEach(function (b) { b.disabled = true; }); champ.disabled = true; erreur.textContent = '';
            tutorielEnvoyer(record).then(function () {
                enCours = false; fermer(); tutorielDire(tutorielBilingue('Titre enregistré.', 'Title saved.'), false);
            }).catch(function () {
                enCours = false; d.querySelectorAll('button').forEach(function (b) { b.disabled = false; }); champ.disabled = false;
                erreur.textContent = tutorielBilingue('Impossible d’enregistrer. Vérifie ta connexion et réessaie.', 'Could not save. Check your connection and try again.');
            });
        });
    };
    d.showModal(); champ.focus(); champ.select();
}

function tutorielRetirer(id, bouton) {
    if (!tutorielEstAdmin() || !id) return;
    return tutorielRetirerProduction(id, bouton);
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
        var mailDeclencher = document.getElementById('tutorielMailDeclencher');
        if (mailDeclencher) mailDeclencher.onclick = function () { tutorielMailDeclencher(); };
    }
    tutorielActiverInsertion();
    if (tutorielEstAdmin() && typeof compteChargerGIS === 'function') {
        compteChargerGIS().catch(function () {});
        tutorielChargerPicker().catch(function () {});
    }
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
    if(intro){
        var publicIntro=intro.classList.contains('tuto-intro-public');
        intro.querySelector('.tuto-kicker').textContent=publicIntro?tutorielBilingue('TON ESPACE STUDYPLAN','YOUR STUDYPLAN SPACE'):tutorielBilingue('UN ESPACE POUR APPRENDRE','A SPACE TO LEARN');
        if(publicIntro){intro.querySelector('h1').innerHTML=tutorielBilingue('Tes <em>tutoriels</em>','Your <em>tutorials</em>');intro.querySelector('.tuto-intro-titre p').textContent=tutorielBilingue('Tout pour avancer, une vidéo à la fois.','Everything you need, one video at a time.');intro.querySelector('.tuto-bienvenue-kicker').textContent=tutorielBilingue('DÉCOUVRE À TON RYTHME','DISCOVER AT YOUR OWN PACE');intro.querySelector('.tuto-bienvenue h2').textContent=tutorielBilingue('Bienvenue dans ton guide','Welcome to your guide');intro.querySelector('.tuto-bienvenue p:not(.tuto-confidentialite)').textContent=tutorielBilingue('Choisis une section et découvre les astuces qui te simplifient Studyplan.','Choose a section and discover tips to make Studyplan easier.');}
        else {intro.querySelector('h1').textContent=tutorielBilingue('Découvre Studyplan','Discover Studyplan');intro.querySelector('p').textContent=tutorielBilingue('Des vidéos simples, classées par section, pour avancer à ton rythme.','Simple videos, organised by section, to learn at your own pace.');}
    }
    panel.querySelectorAll('.tuto-section-entete .tuto-kicker').forEach(function(e){e.textContent=tutorielBilingue('EXPLORER','EXPLORE');});
    panel.querySelectorAll('.tuto-etiquette').forEach(function(e){e.textContent=tutorielBilingue('TUTORIEL VIDÉO','VIDEO TUTORIAL');});
    var introNote=panel.querySelector('.tuto-confidentialite');if(introNote)introNote.textContent=intro.classList.contains('tuto-intro-public')?tutorielBilingue('Une vue par compte connecté et par vidéo, dès l’ouverture du lecteur.','One view per signed-in account and video, when the player opens.'):tutorielBilingue('Une vue par compte connecté et par vidéo, dès l’ouverture du lecteur.','One view per signed-in account and video, when the player opens.');
    panel.querySelectorAll('[data-tuto-ouvrir]').forEach(function(e){var l=e.querySelector('.tuto-ouvrir-label');if(l)l.textContent=tutorielBilingue('OUVRIR LA VIDÉO','OPEN VIDEO');var t=e.querySelector('.tuto-apercu-type');if(t)t.textContent=tutorielBilingue('GUIDE VIDÉO','VIDEO GUIDE');});
    panel.querySelectorAll('[data-tuto-tout]').forEach(function(e){e.textContent=e.getAttribute('aria-expanded')==='true'?tutorielBilingue('Réduire','Show less'):tutorielBilingue('Voir tout','See all');});
    var tous=panel.querySelector('[data-tuto-filtre=""]');if(tous)tous.textContent=tutorielBilingue('Tout','All');
    tutorielMajCompteurs();
    panel.querySelectorAll('[data-tutoriel-plein-ecran]').forEach(function(e){e.textContent=tutorielBilingue('Plein écran','Full screen');});
    panel.querySelectorAll('.tuto-section').forEach(function(e){var n=e.querySelectorAll('.tuto-carte').length;var c=e.querySelector('.tuto-compte');if(c)c.textContent=n+' '+(n>1?tutorielBilingue('vidéos','videos'):tutorielBilingue('vidéo','video'));});
    var statut=document.getElementById('tutorielStatut');
    if(statut){var avant=statut.textContent;Object.keys(tutorielMessages).some(function(fr){if(avant===fr || avant===tutorielMessages[fr]){statut.textContent=tutorielTexte(fr);return true;}return false;});}
    var vide=document.getElementById('tutorielVide');if(vide && vide.textContent)vide.textContent=tutorielTexte('Aucune vidéo publiée.');
    panel.querySelectorAll('[data-tutoriel-retirer]').forEach(function(b){b.textContent=tutorielBilingue('Retirer','Remove');});
    var apercu=document.getElementById('tutorielApercu');
    if(apercu){var p=apercu.querySelector('p');if(p)p.textContent=tutorielBilingue('Aperçu, pas encore publié.','Preview, not yet published.');var cadre=apercu.querySelector('iframe');if(cadre)cadre.title=tutorielBilingue('Aperçu','Preview');}
});
