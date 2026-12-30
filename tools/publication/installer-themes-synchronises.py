#!/usr/bin/env python3
"""Applique les changements de décor sur le site assemblé connu."""
import hashlib
import subprocess
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
attendus = {
    'js/synchro.js': 'e581ead334c28dd68b57b49b5c98b46de8a3ee22ec6eb24f8b0e7bc4941c933e',
    'js/pages/pomodoro-page.js': 'e0b899977ca4003b538c92d67e0cd81bfb83dfc9d4fe76b0e01eca479be4fc84',
}
for fichier, attendu in attendus.items():
    cible = site / fichier
    if not cible.is_file() or hashlib.sha256(cible.read_bytes()).hexdigest() != attendu:
        raise SystemExit(f'Version publique différente : {fichier}. Réconciliation manuelle nécessaire.')
for dry in (True, False):
    for fichier in attendus:
        patch = root / 'tools/publication/themes-synchronises' / (fichier.replace('/', '_') + '.patch')
        subprocess.run(['patch', '--batch', '--forward'] + (['--dry-run'] if dry else []) + ['-p1', '-i', str(patch)], cwd=site, check=True)
