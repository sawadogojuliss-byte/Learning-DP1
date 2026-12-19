#!/usr/bin/env python3
"""Ajoute le défilement du menu de tâche au site assemblé et contrôlé."""
import sys
from pathlib import Path
p = Path(sys.argv[1]) / 'js/pages/pomodoro-page.js'
s = p.read_text(encoding='utf-8')
ancien = '''        focusMenuTache = focusMenuTache === tache.id ? null : tache.id;
        focusSousCible = null;
        focusPeindreTaches();
'''
nouveau = '''        focusMenuTache = focusMenuTache === tache.id ? null : tache.id;
        focusSousCible = null;
        focusPeindreTaches();
        if (focusMenuTache === tache.id) {
            // Le menu vient d'être créé : attendre son placement avant de le révéler.
            var menu = document.querySelector('#focusListe .focus-menu');
            if (menu) requestAnimationFrame(function () {
                if (!menu.isConnected || focusMenuTache !== tache.id) return;
                var reduire = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                menu.scrollIntoView({ behavior: reduire ? 'instant' : 'smooth', block: 'nearest', inline: 'nearest' });
            });
        }
'''
if s.count(ancien) != 1:
    raise SystemExit('Le menu des tâches a changé : réconciliation nécessaire.')
p.write_text(s.replace(ancien, nouveau), encoding='utf-8')
