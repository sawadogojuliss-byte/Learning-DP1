#!/usr/bin/env python3
"""Applique la traduction des statistiques uniquement sur la base publique vérifiée.

Usage : python3 tools/publication/installer-statistiques-i18n.py SITE
Ce script ne publie rien et ne modifie aucun autre fichier de SITE.
"""
import hashlib
import subprocess
import sys
from pathlib import Path

if len(sys.argv) != 2:
    raise SystemExit(__doc__)
site = Path(sys.argv[1]).resolve()
cible = site / 'js/pages/statistiques.js'
patch = Path(__file__).resolve().parent / 'i18n/statistiques.patch'
attendu = 'f402d897549b62645c1d012d730c2f746a23f34677c86bd341481317da56b51d'
if not cible.is_file() or hashlib.sha256(cible.read_bytes()).hexdigest() != attendu:
    raise SystemExit('Statistiques publiques différentes : réconciliation manuelle obligatoire.')
for options in (['--dry-run'], []):
    subprocess.run(['patch', '--batch', '--forward', '-p1', *options, '-i', str(patch)], cwd=site, check=True)
print('Statistiques traduites, fonctionnalités publiques conservées ; autres fichiers inchangés.')
