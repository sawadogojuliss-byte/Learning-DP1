#!/usr/bin/env python3
"""Révèle le formulaire d’édition, sans défilement pour les mouvements réduits."""
import sys
from pathlib import Path
p = Path(sys.argv[1]) / 'js/pages/pomodoro-page.js'
s = p.read_text(encoding='utf-8')
ancien = '''        var edition = document.querySelector('#focusListe .focus-edition-tache input');
        if (edition) { edition.focus(); edition.select(); }
        return;
'''
nouveau = '''        var edition = document.querySelector('#focusListe .focus-edition-tache input');
        if (edition) {
            // Ne pas provoquer un saut immédiat avant le défilement animé.
            try { edition.focus({ preventScroll: true }); } catch (e) { edition.focus(); }
            edition.select();
            var formulaire = edition.closest('.focus-edition-tache');
            if (formulaire) requestAnimationFrame(function () {
                if (!formulaire.isConnected || focusEditionTache !== tache.id) return;
                var reduire = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                formulaire.scrollIntoView({ behavior: reduire ? 'instant' : 'smooth', block: 'nearest', inline: 'nearest' });
            });
        }
        return;
'''
if s.count(ancien) != 1:
    raise SystemExit('Le formulaire d’édition des tâches a changé : réconciliation nécessaire.')
p.write_text(s.replace(ancien, nouveau), encoding='utf-8')
