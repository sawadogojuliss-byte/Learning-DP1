/* Paramètres personnels. Le profil utilise les mêmes sauvegardes que l'inscription. */
(function () {
    'use strict';
    var CLE_THEME = 'studyPlanIB_apparence';
    var CLE_LANGUE = 'studyPlanIB_langueChoisie';
    var dernierFocus = null;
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
    bouton.textContent = '⚙️  Paramètres';
    bouton.setAttribute('aria-haspopup', 'dialog');
    bouton.onclick = function () { if (typeof closeSideMenu === 'function') closeSideMenu(); ouvrir(); };

    var fond = document.createElement('div');
    fond.className = 'parametres-fond';
    fond.hidden = true;
    fond.innerHTML = '<section class="parametres" role="dialog" aria-modal="true" aria-labelledby="parametresTitre">'
        + '<header class="parametres-entete"><div><span class="parametres-sur-titre">TON ESPACE PERSONNEL</span><h1 id="parametresTitre">Paramètres</h1><p>Un espace qui te ressemble.</p></div><button class="parametres-fermer" type="button" aria-label="Fermer les paramètres">×</button></header>'
        + '<div class="parametres-corps"><nav class="parametres-navigation" aria-label="Rubriques des paramètres">'
        + '<button type="button" data-section="profil" aria-current="page"><span>✦</span><span>Mon profil<small>Ton prénom</small></span><b>›</b></button>'
        + '<button type="button" data-section="apparence"><span>◐</span><span>Apparence<small>Clair ou sombre</small></span><b>›</b></button>'
        + '<button type="button" data-section="langue"><span>文</span><span>Langue<small>Français & anglais</small></span><b>›</b></button></nav>'
        + '<div class="parametres-contenu"><section data-panneau="profil"><span class="parametres-etiquette">MON PROFIL</span><h2>Faisons connaissance</h2><p class="parametres-description">Choisis le prénom qui apparaîtra dans ton espace Studyplan.</p><form id="parametresProfil"><label for="parametresNom">Ton prénom</label><input id="parametresNom" name="prenom" type="text" autocomplete="given-name" maxlength="80" required><button class="parametres-principal" type="submit">Enregistrer mon prénom <span>→</span></button><p class="parametres-message" id="parametresProfilMessage" role="status"></p></form><button type="button" class="parametres-lien" id="parametresHabitudes">Modifier mes habitudes et mon planning →</button></section>'
        + '<section data-panneau="apparence" hidden><span class="parametres-etiquette">APPARENCE</span><h2>À ta lumière</h2><p class="parametres-description">Choisis une ambiance confortable pour travailler, de jour comme de nuit.</p><div class="parametres-choix" role="group" aria-label="Thème du site"><button type="button" data-theme-choix="clair"><span class="parametres-apercu apercu-clair"><i></i><i></i><i></i></span><strong>☀ Clair</strong><small>Lumineux et apaisant</small></button><button type="button" data-theme-choix="sombre"><span class="parametres-apercu apercu-sombre"><i></i><i></i><i></i></span><strong>☾ Sombre</strong><small>Tout en douceur</small></button></div><p class="parametres-message" id="parametresThemeMessage" role="status"></p></section>'
        + '<section data-panneau="langue" hidden><span class="parametres-etiquette">LANGUE</span><h2>Parlons ta langue</h2><p class="parametres-description">Choisis ta préférence pour ton espace.</p><div class="parametres-langues" role="group" aria-label="Langue préférée"><button type="button" data-langue="fr"><span>🇫🇷</span><span><strong>Français</strong><small>Langue actuelle du site</small></span><b>✓</b></button><button type="button" data-langue="en"><span>🇬🇧</span><span><strong>English</strong><small>Préférence enregistrée · traduction à venir</small></span><b>✓</b></button></div><p class="parametres-note">Le site reste en français pour le moment, même si tu choisis English.</p><p class="parametres-message" id="parametresLangueMessage" role="status"></p></section></div></div></section>';
    document.body.appendChild(fond);
    var fermer = fond.querySelector('.parametres-fermer');
    function actualiserLangue() {
        var choix = lire(CLE_LANGUE, 'fr');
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
        fond.querySelector('#parametresThemeMessage').textContent = sauve ? 'Apparence enregistrée sur cet appareil.' : 'Apparence appliquée, mais impossible de l’enregistrer sur cet appareil.';
    }); });
    fond.querySelectorAll('[data-langue]').forEach(function (b) { b.addEventListener('click', function () {
        var sauve = ecrire(CLE_LANGUE, b.dataset.langue); actualiserLangue();
        fond.querySelector('#parametresLangueMessage').textContent = sauve ? 'Préférence enregistrée sur cet appareil.' : 'Impossible d’enregistrer cette préférence sur cet appareil.';
    }); });
    fond.querySelector('#parametresProfil').addEventListener('submit', function (e) {
        e.preventDefault();
        var nom = fond.querySelector('#parametresNom').value.trim().replace(/\s+/g, ' ');
        var message = fond.querySelector('#parametresProfilMessage');
        if (!nom || (typeof compteNomInterdit === 'function' && compteNomInterdit(nom))) { message.textContent = 'Merci de saisir un prénom valide.'; return; }
        var champ = document.getElementById('nameInput'); if (champ) champ.value = nom;
        if (typeof userName !== 'undefined') userName = nom;
        if (typeof compteSaisieNom === 'function') compteSaisieNom(nom);
        if (typeof memoireSauvegarder === 'function') memoireSauvegarder();
        var salut = document.getElementById('greetingText');
        if (salut) salut.textContent = (typeof getGreeting === 'function' ? getGreeting() : 'Bonjour') + ', ' + nom + ' ! 👋';
        message.textContent = 'Ton prénom a bien été enregistré.';
    });
    fond.querySelector('#parametresHabitudes').addEventListener('click', function () { fermerFenetre(); if (typeof goBackFromPlanning === 'function') goBackFromPlanning(); });
    window.addEventListener('storage', function (e) { if (e.key === CLE_THEME) appliquerTheme(themeActuel()); if (e.key === CLE_LANGUE) actualiserLangue(); });
})();
