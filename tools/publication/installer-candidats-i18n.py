#!/usr/bin/env python3
"""Appliquer des candidats réconciliés pour ESSAI LOCAL, jamais pour publier.

Vérifie tous les hashes avant toute modification. Les candidats doivent encore
être testés avec tous les autres fichiers intégrés. Usage : script SITE.
"""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
site = Path(sys.argv[1]).resolve()
repertoire = Path(__file__).resolve().parent / 'i18n'
inventaire = json.loads((repertoire / 'candidats.json').read_text())
for nom, details in inventaire.items():
    cible = site / nom
    if not cible.is_file() or hashlib.sha256(cible.read_bytes()).hexdigest() != details['sha256']:
        raise SystemExit('Base publique différente : ' + nom)
for nom, details in inventaire.items():
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(repertoire / details['patch'])], cwd=site, check=True)
for nom, details in inventaire.items():
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(repertoire / details['patch'])], cwd=site, check=True)
print('Candidats installés localement. Tests et réconciliation complète requis avant publication.')
