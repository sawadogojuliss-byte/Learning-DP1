/* Paramètres personnels. Le profil utilise les mêmes sauvegardes que l'inscription. */
(function () {
    'use strict';
    var CLE_THEME = 'studyPlanIB_apparence';
    var CLE_LANGUE = 'studyPlanIB_langueChoisie';
    var dernierFocus = null;
    function traduction(cle, defaut) { return window.StudyplanI18n ? window.StudyplanI18n.t(cle) : defaut; }
    function lire(cle, defaut) { try { return localStorage.getItem(cle) || defaut; } catch (e) { return defaut; } }
    function ecrire(cle, valeur) { try { localStorage.setItem(cle, valeur); return true; } catch (e) { return false; } }
    function themeActuel() { return lire(CLE_THEME, 'clair') === 'sombre' ? 'sombre' : 'clair'; }
    function appliquerTheme(theme) {
        document.documentElement.dataset.apparence = theme;
        document.querySelectorAll('[data-theme-choix]').forEach(function (b) {
            b.setAttribute('aria-pressed', String(b.dataset.themeChoix === theme));
        });
    }
    appliquerTheme(themeActuel());
    var bouton = document.querySelector('#sideMenu button[onclick*="goBackFromPlanning"]');
    if (!bouton) return;
    bouton.textContent = '⚙️  Paramètre';
    bouton.setAttribute('data-i18n', 'settings.open');
    bouton.setAttribute('aria-haspopup', 'dialog');
    bouton.onclick = function () { if (typeof closeSideMenu === 'function') closeSideMenu(); ouvrir(); };

    var fond = document.createElement('div');
    fond.className = 'parametres-fond';
    fond.hidden = true;
    fond.innerHTML = '<section class="parametres" role="dialog" aria-modal="true" aria-labelledby="parametresTitre">'
        + '<header class="parametres-entete"><div><span class="parametres-sur-titre" data-i18n="settings.eyebrow">TON ESPACE PERSONNEL</span><h1 id="parametresTitre" data-i18n="settings.title">Paramètre</h1><p data-i18n="settings.subtitle">Un espace qui te ressemble.</p></div><button class="parametres-fermer" type="button" aria-label="Fermer les paramètres" data-i18n-aria="settings.close">×</button></header>'
        + '<div class="parametres-corps"><nav class="parametres-navigation" aria-label="Rubriques des paramètres" data-i18n-aria="settings.sections">'
        + '<button type="button" data-section="profil" aria-current="page"><span>✦</span><span><span data-i18n="settings.profile">Mon profil</span><small data-i18n="settings.profileHint">Ton prénom</small></span><b>›</b></button>'
        + '<button type="button" data-section="apparence"><span>◐</span><span><span data-i18n="settings.appearance">Apparence</span><small data-i18n="settings.appearanceHint">Clair ou sombre</small></span><b>›</b></button>'
        + '<button type="button" data-section="langue"><span>文</span><span><span data-i18n="settings.language">Langue</span><small data-i18n="settings.languageHint">Français & anglais</small></span><b>›</b></button></nav>'
        + '<div class="parametres-contenu"><section data-panneau="profil"><span class="parametres-etiquette" data-i18n="settings.profileLabel">MON PROFIL</span><h2 data-i18n="settings.profileTitle">Faisons connaissance</h2><p class="parametres-description" data-i18n="settings.profileDescription">Choisis le prénom qui apparaîtra dans ton espace Studyplan.</p><form id="parametresProfil"><label for="parametresNom" data-i18n="settings.name">Ton prénom</label><input id="parametresNom" name="prenom" type="text" autocomplete="given-name" maxlength="80" required><button class="parametres-principal" type="submit"><span data-i18n="settings.saveName">Enregistrer mon prénom</span> <span>→</span></button><p class="parametres-message" id="parametresProfilMessage" role="status"></p></form><button type="button" class="parametres-lien" id="parametresHabitudes" data-i18n="settings.editSchedule">Modifier mes habitudes et mon planning →</button></section>'
        + '<section data-panneau="apparence" hidden><span class="parametres-etiquette" data-i18n="settings.appearanceLabel">APPARENCE</span><h2 data-i18n="settings.appearanceTitle">À ta lumière</h2><p class="parametres-description" data-i18n="settings.appearanceDescription">Choisis une ambiance confortable pour travailler, de jour comme de nuit.</p><div class="parametres-choix" role="group" aria-label="Thème du site" data-i18n-aria="settings.siteTheme"><button type="button" data-theme-choix="clair"><span class="parametres-apercu apercu-clair"><i></i><i></i><i></i></span><strong data-i18n="settings.light">☀ Clair</strong><small data-i18n="settings.lightHint">Lumineux et apaisant</small></button><button type="button" data-theme-choix="sombre"><span class="parametres-apercu apercu-sombre"><i></i><i></i><i></i></span><strong data-i18n="settings.dark">☾ Sombre</strong><small data-i18n="settings.darkHint">Tout en douceur</small></button></div><p class="parametres-message" id="parametresThemeMessage" role="status"></p></section>'
        + '<section data-panneau="langue" hidden><span class="parametres-etiquette" data-i18n="settings.languageLabel">LANGUE</span><h2 data-i18n="settings.languageTitle">Parlons ta langue</h2><p class="parametres-description" data-i18n="settings.languageDescription">Choisis ta préférence pour ton espace.</p><div class="parametres-langues" role="group" aria-label="Langue préférée" data-i18n-aria="settings.languageGroup"><button type="button" data-langue="fr"><svg class="parametres-drapeau" viewBox="0 0 60 40" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0h60v40H0z"/><path fill="#002395" d="M0 0h20v40H0z"/><path fill="#ed2939" d="M40 0h20v40H40z"/></svg><span><strong data-i18n="settings.french">Français</strong><small data-i18n="settings.frenchHint">Version française</small></span><b>✓</b></button><button type="button" data-langue="en"><svg class="parametres-drapeau" viewBox="0 0 60 40" aria-hidden="true" focusable="false"><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#c8102e" stroke-width="3" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="7" d="M30 0v40M0 20h60"/></svg><span><strong data-i18n="settings.english">English</strong><small data-i18n="settings.englishHint">Version anglaise</small></span><b>✓</b></button></div><p class="parametres-note" data-i18n="settings.languageNote">La traduction anglaise est en cours : certaines parties restent en français.</p><p class="parametres-message" id="parametresLangueMessage" role="status"></p></section></div></div></section>';
    document.body.appendChild(fond);
    if (window.StudyplanI18n) window.StudyplanI18n.appliquer(document);
    var fermer = fond.querySelector('.parametres-fermer');
    function actualiserLangue() {
        var choix = window.StudyplanI18n ? window.StudyplanI18n.langue() : lire(CLE_LANGUE, 'fr');
        fond.querySelectorAll('[data-langue]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.langue === choix)); });
    }
    function section(id) {
        fond.querySelectorAll('[data-section]').forEach(function (b) {
            if (b.dataset.section === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
        });
        fond.querySelectorAll('[data-panneau]').forEach(function (p) { p.hidden = p.dataset.panneau !== id; });
    }
    function ouvrir() {
        dernierFocus = bouton;
        var nom = document.getElementById('nameInput');
        fond.querySelector('#parametresNom').value = (typeof userName !== 'undefined' && userName) || (nom && nom.value) || '';
        fond.querySelectorAll('.parametres-message').forEach(function (p) { p.textContent = ''; });
        section('profil'); actualiserLangue(); appliquerTheme(themeActuel());
        fond.hidden = false; document.body.classList.add('parametres-ouverts'); fermer.focus();
    }
    function fermerFenetre() { fond.hidden = true; document.body.classList.remove('parametres-ouverts'); if (dernierFocus) dernierFocus.focus(); }
    fermer.addEventListener('click', fermerFenetre);
    fond.addEventListener('click', function (e) { if (e.target === fond) fermerFenetre(); });
    document.addEventListener('keydown', function (e) {
        if (fond.hidden) return;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermerFenetre(); return; }
        if (e.key !== 'Tab') return;
        var elements = Array.prototype.filter.call(fond.querySelectorAll('button, input, a[href]'), function (el) { return !el.disabled && el.offsetParent !== null; });
        if (!elements.length) return;
        var premier = elements[0], dernier = elements[elements.length - 1];
        if (!fond.contains(document.activeElement)) { e.preventDefault(); (e.shiftKey ? dernier : premier).focus(); }
        else if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
        else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
    }, true);
    fond.querySelectorAll('[data-section]').forEach(function (b) { b.addEventListener('click', function () { section(b.dataset.section); }); });
    fond.querySelectorAll('[data-theme-choix]').forEach(function (b) { b.addEventListener('click', function () {
        var theme = b.dataset.themeChoix;
        var sauve = ecrire(CLE_THEME, theme); appliquerTheme(theme);
        fond.querySelector('#parametresThemeMessage').textContent = sauve ? traduction('settings.themeSaved', 'Apparence enregistrée sur cet appareil.') : traduction('settings.themeFailed', 'Apparence appliquée, mais impossible de l’enregistrer sur cet appareil.');
    }); });
    fond.querySelectorAll('[data-langue]').forEach(function (b) { b.addEventListener('click', function () {
        var sauve = window.StudyplanI18n && window.StudyplanI18n.choisir(b.dataset.langue);
        if (sauve) ecrire(CLE_LANGUE, b.dataset.langue);
        actualiserLangue();
        fond.querySelector('#parametresLangueMessage').textContent = sauve ? traduction('settings.languageSaved', 'Langue enregistrée sur cet appareil.') : traduction('settings.languageFailed', 'Impossible d’enregistrer cette langue sur cet appareil.');
    }); });
    fond.querySelector('#parametresProfil').addEventListener('submit', function (e) {
        e.preventDefault();
        var nom = fond.querySelector('#parametresNom').value.trim().replace(/\s+/g, ' ');
        var message = fond.querySelector('#parametresProfilMessage');
        if (!nom || (typeof compteNomInterdit === 'function' && compteNomInterdit(nom))) { message.textContent = traduction('settings.profileInvalid', 'Merci de saisir un prénom valide.'); return; }
        var champ = document.getElementById('nameInput'); if (champ) champ.value = nom;
        if (typeof userName !== 'undefined') userName = nom;
        if (typeof compteSaisieNom === 'function') compteSaisieNom(nom);
        if (typeof memoireSauvegarder === 'function') memoireSauvegarder();
        var salut = document.getElementById('greetingText');
        if (salut) salut.textContent = (typeof getGreeting === 'function' ? getGreeting() : 'Bonjour') + ', ' + nom + ' ! 👋';
        message.textContent = traduction('settings.profileSaved', 'Ton prénom a bien été enregistré.');
    });
    fond.querySelector('#parametresHabitudes').addEventListener('click', function () { fermerFenetre(); if (typeof goBackFromPlanning === 'function') goBackFromPlanning(); });
    document.addEventListener('studyplan:langue', function () {
        actualiserLangue();
        fond.querySelectorAll('.parametres-message').forEach(function (p) { p.textContent = ''; });
    });
    window.addEventListener('storage', function (e) { if (e.key === CLE_THEME) appliquerTheme(themeActuel()); if (e.key === CLE_LANGUE) actualiserLangue(); });
})();
