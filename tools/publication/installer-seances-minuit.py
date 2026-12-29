#!/usr/bin/env python3
"""Applique le correctif minuit uniquement à la version assemblée vérifiée."""
import hashlib
import subprocess
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
attendus = {
    'js/synchro.js': 'eae77535f077ae2686be2d2ceddb2faec34857f1910387951dea920f2bdccaa3',
    'js/pages/statistiques.js': 'a847456f589d286e6b02b12af6cb17792a9f43890addec6e8efbae6439499d0f',
    'js/pages/pomodoro-page.js': '3ebefb1fdfa886dc25ab922d9725280da9f28f46d0231b919c389c95e31cda1c',
}
for fichier, attendu in attendus.items():
    cible = site / fichier
    if not cible.is_file() or hashlib.sha256(cible.read_bytes()).hexdigest() != attendu:
        raise SystemExit(f'Version assemblée différente : {fichier}. Réconciliation manuelle nécessaire.')
for dry in (True, False):
    for fichier in attendus:
        patch = root / 'tools/publication/seances-minuit' / (fichier.replace('/', '_') + '.patch')
        subprocess.run(['patch', '--batch', '--forward'] + (['--dry-run'] if dry else []) + ['-p1', '-i', str(patch)], cwd=site, check=True)
