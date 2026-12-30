#!/usr/bin/env python3
"""Complète le site public assemblé sans toucher aux autres fonctionnalités."""
import pathlib, shutil, sys

source, site, version = map(pathlib.Path, sys.argv[1:])
version = str(version)

def modifier(rel, ancien, nouveau):
    p = site / rel
    texte = p.read_text(encoding='utf-8')
    if texte.count(ancien) != 1:
        raise SystemExit('Ancre inattendue dans ' + rel)
    p.write_text(texte.replace(ancien, nouveau, 1), encoding='utf-8')

for rel in ('js/pages/parametres.js', 'css/pages/parametres.css'):
    dest = site / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source / rel, dest)
modifier('index.html', '<head>', '''<head>
    <script>try { document.documentElement.dataset.apparence = localStorage.getItem('studyPlanIB_apparence') === 'sombre' ? 'sombre' : 'clair'; } catch (e) {}</script>''')
modifier('index.html', '</head>', '    <link rel="stylesheet" href="css/pages/parametres.css?v=' + version + '">\n</head>')
modifier('js/registre.js', "    'livrables/publication-rappels/rappels.js'\n", "    'livrables/publication-rappels/rappels.js',\n    'js/pages/parametres.js'\n")
modifier('service-worker.js', '    "js/pages/statistiques.js",', '    "js/pages/statistiques.js",\n    "js/pages/parametres.js",')
modifier('service-worker.js', '    "css/pages/focus-parametres.css",', '    "css/pages/focus-parametres.css",\n    "css/pages/parametres.css",')
print('Paramètres installés et versionnés pour le site public.')
