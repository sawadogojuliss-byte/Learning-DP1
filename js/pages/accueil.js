/* ============================================================
   PAGE Accueil
   Le mouvement de la page : apparition au défilement, scène
   « comment ça marche » qui change en défilant, jauges, compteurs,
   téléphone qui s'incline, boutons aimantés, lueur sous le curseur.
   Ouverture du parcours (openContextModal / closeContextModal).
   Vue : pages/accueil.html — style : css/accueil.css
   Sans ce script la page reste complète et lisible.
   ============================================================ */

/* « Commencer » : sans compte, on demande le prénom ; connecté, on reprend les informations du compte
   (prénom, classe, matières…) et on ne redemande jamais ce qui est déjà connu. */
function openContextModal() {
    demarrerOnboarding();
}

/* Prénom déjà connu : saisi avant, donné à l'inscription, ou fourni par Google. */
function prenomConnu() {
    var nom = (typeof userName !== 'undefined' && userName) || '';
    var s = window.compteSession;
    if (!nom && s && s.sub) {
        nom = (typeof compteNomLie === 'function' && compteNomLie(s.sub)) || s.given_name || s.name || '';
    }
    return String(nom || '').trim().replace(/\s+/g, ' ');
}

function demarrerOnboarding() {
    var etat = typeof memoireLireEtat === 'function' ? memoireLireEtat() : null;
    /* Profil déjà terminé : rien à redemander, on ouvre le planning. */
    if ((window.__profilComplet || (etat && etat.profilComplet)) && typeof memoireAller === 'function') {
        memoireAller('planning');
        return;
    }
    var nom = prenomConnu();
    if (nom) {
        userName = nom;
        if (typeof compteSaisieNom === 'function') compteSaisieNom(nom);
        classeRetour = '';
        /* On reprend à l'étape où le compte s'était arrêté ; sinon à la classe (les réponses déjà données restent remplies). */
        var reprise = etat && etat.etape;
        if (window.compteSession && window.compteSession.sub && reprise && reprise !== 'accueil' && reprise !== 'prenom' && typeof memoireAller === 'function') {
            memoireAller(reprise);
            return;
        }
        /* Classe déjà choisie mais pas les matières : on va directement aux matières. */
        if (window.compteSession && window.compteSession.sub && etat && (etat.ibYear === 'DP1' || etat.ibYear === 'DP2') &&
            !(Array.isArray(etat.subjects) && etat.subjects.length) && typeof memoireAller === 'function') {
            memoireAller('matieres');
            return;
        }
        showClassePage();
        return;
    }
    document.getElementById('contextModal').classList.add('active');
    setTimeout(() => {
        document.getElementById('nameInput').focus();
    }, 300);
}

function closeContextModal() {
    document.getElementById('contextModal').classList.remove('active');
    document.getElementById('nameInput').value = '';
    document.getElementById('nameError').classList.remove('show');
}

(function () {
    'use strict';

    var reduit = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var fin = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };

    function demarrer() {
        var lp = document.getElementById('lp');
        if (!lp || lp.__pret) return !!lp;
        lp.__pret = true;

        var vh = function () { return window.innerHeight || document.documentElement.clientHeight; };

        /* ---------- Icônes (sans émoji) ---------- */
        function poserIcones() {
            if (!(window.StudyplanIcones && StudyplanIcones.svg)) return false;
            lp.querySelectorAll('[data-ico]').forEach(function (el) {
                if (!el.firstChild) el.innerHTML = StudyplanIcones.svg(el.getAttribute('data-ico'));
            });
            return true;
        }
        if (!poserIcones()) {
            var essai = 0, t = setInterval(function () { if (poserIcones() || ++essai > 40) clearInterval(t); }, 100);
        }

        /* ---------- Titre : mot après mot ---------- */
        var titre = document.getElementById('lpTitre');
        if (titre) {
            titre.querySelectorAll('.lp-mot').forEach(function (m, i) { m.style.setProperty('--i', i); });
            requestAnimationFrame(function () { setTimeout(function () { titre.classList.add('pret'); }, 60); });
        }

        /* ---------- Apparition au défilement ---------- */
        var animer = !reduit && 'IntersectionObserver' in window;
        if (animer) document.documentElement.classList.add('lp-js');
        var compteursFaits = new WeakSet();

        function compter(zone) {
            zone.querySelectorAll('[data-count]').forEach(function (n) {
                if (compteursFaits.has(n)) return;
                compteursFaits.add(n);
                var cible = parseInt(n.getAttribute('data-count'), 10) || 0;
                if (!animer || cible === 0) { n.textContent = cible; return; }
                var debut = performance.now(), duree = 1500;
                (function pas(now) {
                    var p = fin((now - debut) / duree);
                    n.textContent = Math.round(cible * (1 - Math.pow(1 - p, 4)));
                    if (p < 1) requestAnimationFrame(pas);
                })(debut);
            });
        }

        var elements = lp.querySelectorAll('.lp-rev');
        if (animer) {
            var vigie = new IntersectionObserver(function (entrees) {
                entrees.forEach(function (e) {
                    if (!e.isIntersecting) return;
                    e.target.classList.add('vu');
                    compter(e.target);
                    vigie.unobserve(e.target);
                });
            }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
            elements.forEach(function (el) {
                var d = el.getAttribute('data-d');
                if (d) el.style.setProperty('--d', d);
                vigie.observe(el);
            });
        } else {
            elements.forEach(function (el) { el.classList.add('vu'); });
            compter(lp);
        }

        /* ---------- Éléments liés au défilement ---------- */
        var barre = document.getElementById('lpProgress');
        var nav = document.getElementById('lpNav');
        var hero = document.getElementById('lpHero');
        var telHero = document.getElementById('lpTelHero');
        var pile = document.getElementById('lpPile');
        var etapes = Array.prototype.slice.call(lp.querySelectorAll('#lpEtapes li'));
        var scenes = Array.prototype.slice.call(lp.querySelectorAll('.ph-scene'));
        var trait = document.getElementById('lpTrait');
        var grilleBa = lp.querySelector('.lp-ba-grille');
        var prodFill = document.getElementById('prodFill');
        var prodValue = document.getElementById('prodValue');
        var blobs = Array.prototype.slice.call(lp.querySelectorAll('.lp-blob'));
        var etapeActive = -1;
        var souris = { x: 0, y: 0 };

        /* ---------- Onglet actif dans la barre du haut ---------- */
        var liensNav = Array.prototype.slice.call(lp.querySelectorAll('.lp-liens a[href^="#"]'));
        function majLienActif(y, h, total) {
            var repere = h * 0.35;
            var actif = null;
            liensNav.forEach(function (a) {
                var section = document.getElementById(a.getAttribute('href').slice(1));
                if (!section) return;
                var r = section.getBoundingClientRect();
                if (r.top <= repere && r.bottom > repere) actif = a;
            });
            /* En bas de page, le dernier onglet (la section finale peut être plus courte que l'écran). */
            if (total > 0 && y >= total - 4 && liensNav.length) actif = liensNav[liensNav.length - 1];
            liensNav.forEach(function (a) {
                var on = a === actif;
                a.classList.toggle('actif', on);
                if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
            });
        }

        function choisirEtape(i) {
            if (i === etapeActive) return;
            etapeActive = i;
            etapes.forEach(function (li, k) { li.classList.toggle('on', k === i); });
            scenes.forEach(function (s, k) { s.classList.toggle('on', k === i); });
        }

        function incliner(p) {
            if (!telHero || reduit) return;
            var ry = -9 + p * 9 + souris.x * 7;
            var rx = 5 - p * 5 - souris.y * 5;
            telHero.style.transform = 'rotateY(' + ry.toFixed(2) + 'deg) rotateX(' + rx.toFixed(2) + 'deg) translateY(' + (-p * 36).toFixed(1) + 'px)';
        }

        var planifie = false;
        function maj() {
            planifie = false;
            var y = window.pageYOffset || document.documentElement.scrollTop || 0;
            var h = vh();
            var total = document.documentElement.scrollHeight - h;

            if (barre) barre.style.transform = 'scaleX(' + (total > 0 ? fin(y / total) : 0).toFixed(4) + ')';
            if (nav) nav.classList.toggle('sur', y > 24);
            majLienActif(y, h, total);

            if (!reduit) {
                blobs.forEach(function (b) {
                    var zone = b.parentElement.getBoundingClientRect();
                    if (zone.bottom < -200 || zone.top > h + 200) return;
                    b.style.transform = 'translate3d(0,' + (-zone.top * parseFloat(b.getAttribute('data-vitesse') || '0.1')).toFixed(1) + 'px,0)';
                });
            }

            if (hero) {
                var rh = hero.getBoundingClientRect();
                if (rh.bottom > 0) incliner(fin(-rh.top / Math.max(rh.height, 1)));
            }

            if (grilleBa && prodFill) {
                var rb = grilleBa.getBoundingClientRect();
                var p = animer ? fin((h * 0.92 - rb.top) / (h * 0.75)) : 1;
                var valeur = Math.round(20 + 70 * p);
                prodFill.style.setProperty('--v', (valeur / 100).toFixed(3));
                if (prodValue) prodValue.textContent = valeur + '%';
            }

            if (pile) {
                var rp = pile.getBoundingClientRect();
                var scene = pile.firstElementChild;
                var course = Math.max(rp.height - (scene ? scene.offsetHeight : h), 1);
                var avance = fin(-rp.top / course);
                if (rp.top < h && rp.bottom > 0) {
                    choisirEtape(Math.min(etapes.length - 1, Math.floor(avance * etapes.length * 0.999)));
                    if (trait) trait.style.transform = 'scaleX(' + avance.toFixed(4) + ')';
                }
            }
        }
        function demander() { if (!planifie) { planifie = true; requestAnimationFrame(maj); } }
        window.addEventListener('scroll', demander, { passive: true });
        window.addEventListener('resize', demander, { passive: true });
        maj();

        /* ---------- Souris : inclinaison, lueur, boutons aimantés ---------- */
        if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches && !reduit) {
            if (hero) {
                hero.addEventListener('pointermove', function (e) {
                    var r = hero.getBoundingClientRect();
                    souris.x = (e.clientX - r.left) / r.width - 0.5;
                    souris.y = (e.clientY - r.top) / r.height - 0.5;
                    demander();
                }, { passive: true });
                hero.addEventListener('pointerleave', function () { souris.x = 0; souris.y = 0; demander(); });
            }
            lp.querySelectorAll('.lp-cellule').forEach(function (c) {
                c.addEventListener('pointermove', function (e) {
                    var r = c.getBoundingClientRect();
                    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
                    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
                }, { passive: true });
            });
            lp.querySelectorAll('.lp-mag').forEach(function (b) {
                b.addEventListener('pointermove', function (e) {
                    var r = b.getBoundingClientRect();
                    var dx = (e.clientX - (r.left + r.width / 2)) * 0.18;
                    var dy = (e.clientY - (r.top + r.height / 2)) * 0.25;
                    b.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
                });
                b.addEventListener('pointerleave', function () { b.style.transform = ''; });
            });
        }

        /* ---------- Liens internes : défilement doux, sans recharger la page ---------- */
        lp.addEventListener('click', function (ev) {
            var a = ev.target.closest && ev.target.closest('a[href^="#"]');
            if (!a) return;
            var id = a.getAttribute('href').slice(1);
            ev.preventDefault();
            var cible = id && id !== 'lp' ? document.getElementById(id) : null;
            if (cible) cible.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
            else window.scrollTo({ top: 0, behavior: reduit ? 'auto' : 'smooth' });
        });

        return true;
    }

    if (!demarrer()) {
        var tentatives = 0;
        var attente = setInterval(function () { if (demarrer() || ++tentatives > 100) clearInterval(attente); }, 100);
    }
})();
