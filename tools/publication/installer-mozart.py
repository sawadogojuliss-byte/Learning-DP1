#!/usr/bin/env python3
"""Ajoute les pistes vérifiées au site assemblé, sans remplacer les autres sons."""
import hashlib
import shutil
import sys
from pathlib import Path

racine = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
fichier = site / 'js/pages/pomodoro-page.js'
texte = fichier.read_text(encoding='utf-8')
ancien = "    { id: 'concentration', nom: 'Concentration', icone: '🧑‍💻', groupe: 'concentration', fichier: 'audio/pomodoro/concentration.mp3?v=20261017k' }\n];"
nouveau = """    { id: 'concentration', nom: 'Concentration', icone: '🧑‍💻', groupe: 'concentration', fichier: 'audio/pomodoro/concentration.mp3?v=20261017k' },
    { id: 'opera-1', nom: 'Opera 1', icone: '🎼', groupe: 'concentration', fichier: 'audio/pomodoro/opera-1.mp3?v=202612' },
    { id: 'opera-2', nom: 'Opera 2', icone: '🎻', groupe: 'concentration', fichier: 'audio/pomodoro/opera-2.mp3?v=202612' }
];"""
if texte.count(ancien) != 1 or 'audio.loop = true;' not in texte or 'function focusNomSon(son)' not in texte:
    raise SystemExit('Liste ou lecteur public différent : réconciliation manuelle nécessaire.')
for nom, somme in [('opera-1.mp3', '50f149a6198494f7d2e2fd6005288eb0'), ('opera-2.mp3', 'bd61b489779584058034bc9a65ac3749')]:
    source = racine / 'audio/pomodoro' / nom
    if hashlib.md5(source.read_bytes()).hexdigest() != somme:
        raise SystemExit('Fichier source modifié : ' + nom)
    destination = site / 'audio/pomodoro' / nom
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, destination)
fichier.write_text(texte.replace(ancien, nouveau), encoding='utf-8')
