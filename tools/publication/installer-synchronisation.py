#!/usr/bin/env python3
"""Applique des changements limités après l'assemblage de la version publique vérifiée."""
import hashlib
import subprocess
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
attendus = {
    'js/synchro.js': 'b788146caadd7cf0844cd70f9620eae1326c77067198d04c1d0776ac0a6c92a9',
    'js/compte.js': 'a25c2fc98cf059ed543f3d546012497a60e4030c50c1f80f99a10398c78d4b08',
    'js/pages/statistiques.js': '2f7b291a6e5cd4d237fcc9efd70e0c837af574c519cf186ef468d8a11d098261',
    'js/pages/pomodoro-page.js': '87b445ad8fd1e88226d5092f5d850cdbc71fd73d60a80d47e54fa1027553a00a',
}
for fichier, attendu in attendus.items():
    cible = site / fichier
    if not cible.is_file() or hashlib.sha256(cible.read_bytes()).hexdigest() != attendu:
        raise SystemExit(f'Version publique différente : {fichier}. Réconciliation manuelle nécessaire.')
for fichier in attendus:
    patch = root / 'tools/publication/synchronisation' / (fichier.replace('/', '_') + '.patch')
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(patch)], cwd=site, check=True)
for fichier in attendus:
    patch = root / 'tools/publication/synchronisation' / (fichier.replace('/', '_') + '.patch')
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch)], cwd=site, check=True)
