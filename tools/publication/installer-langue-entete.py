#!/usr/bin/env python3
"""Installe les sélecteurs dans l'assemblage contrôlé, sans remplacer l'en-tête public."""
import re
import shutil
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
flags = '''<div class="langue-entete" role="group" aria-label="Choisir la langue">
<button type="button" data-langue-entete="fr" aria-label="Français" title="Français" aria-pressed="false"><svg viewBox="0 0 60 40" aria-hidden="true" focusable="false"><path fill="#fff" d="M0 0h60v40H0z"/><path fill="#002395" d="M0 0h20v40H0z"/><path fill="#ed2939" d="M40 0h20v40H40z"/></svg></button>
<button type="button" data-langue-entete="en" aria-label="English" title="English" aria-pressed="false"><svg viewBox="0 0 60 40" aria-hidden="true" focusable="false"><path fill="#012169" d="M0 0h60v40H0z"/><path stroke="#fff" stroke-width="8" d="M0 0l60 40M60 0L0 40"/><path stroke="#c8102e" stroke-width="3" d="M0 0l60 40M60 0L0 40"/><path stroke="#fff" stroke-width="13" d="M30 0v40M0 20h60"/><path stroke="#c8102e" stroke-width="7" d="M30 0v40M0 20h60"/></svg></button></div>'''
def remplacer(path, old, new):
    text = path.read_text(encoding='utf-8')
    if text.count(old) != 1:
        raise SystemExit(f'Ancre inattendue dans {path}: {old[:80]}')
    path.write_text(text.replace(old, new, 1), encoding='utf-8')
planning = site / 'pages/planning.html'
remplacer(planning, '<div style="display: flex; align-items: center; justify-content: space-between;">', '<div class="langue-ligne-entete" style="display: flex; align-items: center; justify-content: space-between;">')
remplacer(planning, '<div style="display: flex; align-items: center; gap: 0.75rem;">', '<div class="langue-marque-entete" style="display: flex; align-items: center; gap: 0.75rem;">')
remplacer(planning, '<div style="display:flex;align-items:center;gap:0.45rem;">\n                    <span id="joursFlamme"', '<div class="langue-actions-entete" style="display:flex;align-items:center;gap:0.45rem;">\n                    ' + flags + '\n                    <span id="joursFlamme"')
accueil = site / 'pages/accueil.html'
remplacer(accueil, '<div class="nav-actions">', '<div class="nav-actions">\n                ' + flags)
index = site / 'index.html'
version = re.search(r"var version = '([^']+)'", (site / 'js/boot.js').read_text())
if not version:
    raise SystemExit('Version du site absente.')
remplacer(index, '</head>', '    <link rel="stylesheet" href="css/pages/langue-entete.css?v=' + version.group(1) + '">\n</head>')
registre = site / 'js/registre.js'
remplacer(registre, "    'js/pages/i18n.js',", "    'js/pages/i18n.js',\n    'js/pages/langue-entete.js',")
for rel in ['css/pages/langue-entete.css', 'js/pages/langue-entete.js']:
    cible = site / rel
    cible.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(root / rel, cible)
