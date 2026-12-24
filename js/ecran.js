/* ============================================================
   Écran : adaptation mobile / ordinateur et mouvement
   - barre de navigation en bas sur téléphone (les pages principales),
   - apparition douce des blocs quand on fait défiler,
   - effet d'onde sous le doigt sur les boutons,
   - hauteur d'écran réelle (barres du navigateur mobile).
   Rien ne dépend de ce fichier : s'il ne charge pas, le site reste complet.
   ============================================================ */
(function () {
    'use strict';
    var racine = document.documentElement;
    racine.classList.add('sp-js');
    var reduit = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Hauteur réelle de l'écran ---------- */
    function hauteur() { racine.style.setProperty('--sp-vh', window.innerHeight * 0.01 + 'px'); }
    hauteur();
    window.addEventListener('resize', hauteur, { passive: true });

    /* ---------- Barre du bas (téléphone) ---------- */
    var ONGLETS = [
        { page: 'planning', nom: 'Planning', icone: 'calendrier' },
        { page: 'seances', nom: 'Séances', icone: 'horloge' },
        { page: 'exercices', nom: 'Exercices', icone: 'crayon' },
        { page: 'devoirs', nom: 'Devoirs', icone: 'notes' },
        { page: 'menu', nom: 'Menu', icone: 'reglages' }
    ];
    var PANNEAUX = { seances: 'panelSeances', pomodoro: 'panelSeances', exercices: 'panelExercices', devoirs: 'panelDevoirs' };
    var barre = null;

    function icone(n) {
        return window.StudyplanIcones && StudyplanIcones.svg ? StudyplanIcones.svg(n) : '';
    }

    function construire() {
        if (barre || !document.body) return;
        barre = document.createElement('nav');
        barre.id = 'spBarre';
        barre.className = 'sp-barre';
        barre.setAttribute('aria-label', 'Navigation principale');
        barre.innerHTML = ONGLETS.map(function (o) {
            return '<button type="button" class="sp-onglet" data-page="' + o.page + '">' +
                '<span class="sp-onglet-ico">' + icone(o.icone) + '</span>' +
                '<span class="sp-onglet-nom">' + o.nom + '</span></button>';
        }).join('');
        barre.addEventListener('click', function (ev) {
            var b = ev.target.closest('.sp-onglet');
            if (!b) return;
            var page = b.getAttribute('data-page');
            if (page === 'menu') { if (typeof openSideMenu === 'function') openSideMenu(); return; }
            if (page === 'planning') {
                document.querySelectorAll('.app-panel.active').forEach(function (el) { el.classList.remove('active'); });
            } else if (typeof navigateTo === 'function') navigateTo(page);
            marquer();
        });
        document.body.appendChild(barre);
        marquer();
    }

    function marquer() {
        if (!barre) return;
        var actif = 'planning';
        Object.keys(PANNEAUX).forEach(function (p) {
            var el = document.getElementById(PANNEAUX[p]);
            if (el && el.classList.contains('active')) actif = p === 'pomodoro' ? 'seances' : p;
        });
        barre.querySelectorAll('.sp-onglet').forEach(function (b) {
            var on = b.getAttribute('data-page') === actif;
            b.classList.toggle('sp-onglet-actif', on);
            if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
        });
        /* Une autre page (aide, compte…) est ouverte : aucun onglet n'est actif. */
        var autre = document.querySelector('.app-panel.active:not(#panelSeances):not(#panelExercices):not(#panelDevoirs)');
        if (autre) barre.querySelectorAll('.sp-onglet-actif').forEach(function (b) { b.classList.remove('sp-onglet-actif'); b.removeAttribute('aria-current'); });
        var immersif = document.querySelector('#panelPomodoro.active');
        barre.classList.toggle('sp-barre-cache', !!immersif);
    }

    /* ---------- Apparition au défilement ---------- */
    var CIBLES = '[data-sp-revele]';   /* l'accueil gère son propre défilement (js/pages/accueil.js) */
    var vigie = null;
    function reveler(zone) {
        if (reduit || !('IntersectionObserver' in window)) return;
        if (!vigie) {
            vigie = new IntersectionObserver(function (entrees) {
                entrees.forEach(function (e) {
                    if (e.isIntersecting) { e.target.classList.add('sp-vu'); vigie.unobserve(e.target); }
                });
            }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        }
        (zone || document).querySelectorAll(CIBLES).forEach(function (el) {
            if (el.__spVigie || el.closest('#planningModal') || el.closest('.app-panel')) return;
            var r = el.getBoundingClientRect();
            if (r.top < window.innerHeight * 0.9 && r.bottom > 0) return;   /* déjà visible : pas de clignotement */
            el.__spVigie = true;
            el.classList.add('sp-revele');
            vigie.observe(el);
        });
    }

    /* ---------- Onde sous le doigt ---------- */
    document.addEventListener('pointerdown', function (ev) {
        if (reduit) return;
        var b = ev.target.closest && ev.target.closest('.btn-primary, .btn-hero, .btn-cta, .context-btn, .btn-compte');
        if (!b || b.disabled) return;
        var r = b.getBoundingClientRect();
        var o = document.createElement('span');
        var d = Math.max(r.width, r.height) * 1.6;
        o.className = 'sp-onde';
        o.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (ev.clientX - r.left - d / 2) + 'px;top:' + (ev.clientY - r.top - d / 2) + 'px';
        if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
        b.style.overflow = 'hidden';
        b.appendChild(o);
        setTimeout(function () { if (o.parentNode) o.parentNode.removeChild(o); }, 650);
    }, { passive: true });

    /* ---------- Menu : accueil et déconnexion ---------- */
    window.menuRetourAccueil = function () {
        if (typeof memoireFermerCouches === 'function') { try { memoireFermerCouches(); } catch (e) {} }
        else if (typeof closeSideMenu === 'function') closeSideMenu();
        if (typeof memoireFermerVues === 'function') memoireFermerVues();
        window.scrollTo(0, 0);
    };
    window.menuSeDeconnecter = function () {
        if (typeof compteDeconnecter === 'function') compteDeconnecter();
        window.menuRetourAccueil();
        majDeconnexion();
    };
    function majDeconnexion() {
        var b = document.getElementById('menuDeconnexion');
        if (b) b.hidden = !(window.compteSession && window.compteSession.sub);
    }
    var menuEnveloppe = false;
    function envelopperMenu() {
        if (menuEnveloppe || typeof window.openSideMenu !== 'function') return;
        menuEnveloppe = true;
        var ouvrir = window.openSideMenu;
        window.openSideMenu = function () { var r = ouvrir.apply(this, arguments); majDeconnexion(); return r; };
    }

    /* Échap ferme la fenêtre du dessus (Mon compte, puis le menu). Le bouton Retour du navigateur
       est géré par js/memoire.js : un état d'historique par écran. */
    document.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        var compte = document.getElementById('compteModal');
        if (compte && compte.classList.contains('active') && typeof fermerCompte === 'function') { fermerCompte(); return; }
        var voile = document.getElementById('sideMenuOverlay');
        if (voile && getComputedStyle(voile).display !== 'none' && typeof closeSideMenu === 'function') closeSideMenu();
    });

    /* ---------- Démarrage ---------- */
    var attente = null;
    function surChangement() {
        if (attente) return;
        attente = setTimeout(function () { attente = null; construire(); marquer(); reveler(); envelopperMenu(); majDeconnexion(); }, 120);
    }
    function demarrer() {
        construire();
        reveler();
        new MutationObserver(surChangement).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
    else demarrer();
})();
