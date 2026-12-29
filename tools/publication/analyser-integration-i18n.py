#!/usr/bin/env python3
"""Rapport de fusion à trois voies, sans modifier le site public.

Usage : python3 tools/publication/analyser-integration-i18n.py SITE SORTIE
SITE doit être un assemblage du site public exact. SORTIE doit être absente.
Les fichiers conflictuels sont placés dans SORTIE pour réconciliation manuelle.
Ce programme ne publie rien et ne certifie pas l'intégrité de SITE.
"""
import json
import hashlib
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
if len(sys.argv) != 3:
    raise SystemExit(__doc__)
site, sortie = (Path(x).resolve() for x in sys.argv[1:])
if not site.is_dir() or sortie.exists() or site == sortie or site in sortie.parents:
    raise SystemExit('Le site doit exister et la sortie être absente et extérieure au site.')
inventaire = json.loads((ROOT / 'tools/publication/i18n-inventaire.json').read_text())
sortie.mkdir(parents=True)
rapport = {'fusionnes': [], 'reconcilies': [], 'conflits': [], 'absents': [], 'nouveaux': [], 'conserves': [], 'collision': []}
with tempfile.TemporaryDirectory() as tmp:
    for rel in inventaire['modified']:
        source, public = ROOT / rel, site / rel
        ref = inventaire.get('base_overrides', {}).get(rel, inventaire['base'])
        base = subprocess.run(['git', 'show', ref + ':' + rel], cwd=ROOT, capture_output=True)
        if not source.is_file() or not public.is_file() or base.returncode:
            rapport['absents'].append(rel)
            continue
        # L'index public contient déjà le thème et toutes les feuilles récentes.
        # Ne conserver que cet index, et enrichir le cache public des modules
        # i18n : ne pas remplacer la liste des actifs publics par celle de la branche.
        if rel in ('index.html', 'service-worker.js'):
            hashes = {'index.html': 'b337cf0d312a053cc7bcb96623b5516d2077890102861f1d036d1c30531763be',
                      'service-worker.js': 'f4170fff019e180edb0505c0fde6dc0b2ad335518fbaf3d4a6927a0bc4a7145e'}
            boot = site / 'js/boot.js'
            match = re.search(rb"var version = '([A-Za-z0-9-]+)';", boot.read_bytes()) if boot.is_file() else None
            brut = public.read_bytes()
            if match and hashlib.sha256(brut.replace(match.group(1), b'<VERSION>')).hexdigest() == hashes[rel]:
                if rel == 'service-worker.js':
                    ancres = [(b'    "js/pages/soutien.js",', b'    "js/pages/soutien-en.js",\n'),
                              (b'    "js/pages/statistiques.js",', b'    "js/pages/i18n.js",\n')]
                    for ancre, ajout in ancres:
                        if brut.count(ancre) != 1 or ajout.rstrip() in brut:
                            raise SystemExit('Liste de cache inattendue : ' + rel)
                        brut = brut.replace(ancre, ajout + ancre, 1)
                destination = sortie / rel
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(brut)
                rapport['reconcilies'].append(rel)
                continue
        # Le numéro du cache est propre à chaque assemblage. Conserver le
        # bootstrap public et sa version seulement si les trois composants
        # portent bien la même version et que la branche ne change rien d'autre.
        if rel == 'js/boot.js':
            motif = rb"var version = '[A-Za-z0-9-]+';"
            branche = re.sub(motif, b'var version = VERSION;', source.read_bytes())
            historique = re.sub(motif, b'var version = VERSION;', base.stdout)
            match = re.search(rb"var version = '([A-Za-z0-9-]+)';", public.read_bytes())
            sw = site / 'service-worker.js'
            index = site / 'index.html'
            if (branche == historique and match and sw.is_file() and index.is_file()
                    and b"const VERSION = '" + match.group(1) + b"';" in sw.read_bytes()
                    and b'js/boot.js?v=' + match.group(1) in index.read_bytes()):
                destination = sortie / rel
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(public.read_bytes())
                rapport['reconcilies'].append(rel)
                continue
        # Candidats réconciliés : appliquer séparément sur une copie et
        # uniquement si le hash de chaque fichier public est connu.
        candidats = json.loads((ROOT / 'tools/publication/i18n/candidats.json').read_text())
        candidats.update(json.loads((ROOT / 'tools/publication/i18n/pages-candidats.json').read_text()))
        if rel in candidats and hashlib.sha256(public.read_bytes()).hexdigest() == candidats[rel]['sha256']:
            candidat = Path(tmp) / 'site-candidat'
            cible = candidat / rel
            cible.parent.mkdir(parents=True, exist_ok=True)
            cible.write_bytes(public.read_bytes())
            patch = ROOT / 'tools/publication/i18n' / candidats[rel]['patch']
            application = subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch)], cwd=candidat, capture_output=True)
            if application.returncode == 0:
                destination = sortie / rel
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(cible.read_bytes())
                rapport['reconcilies'].append(rel)
                continue
        # Un correctif validé ne vaut que pour son exact fichier public.
        # Ne pas considérer une fusion automatique sur une version inconnue
        # comme une réconciliation fiable, même si elle n'a pas de marqueurs.
        if rel in candidats:
            destination = sortie / rel
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(public.read_bytes())
            rapport['conflits'].append(rel)
            continue
        # Le patch réconcilié conserve la synchronisation du site public.
        # Il ne s'applique qu'au fichier public dont le hash est connu.
        if rel == 'js/pages/statistiques.js':
            candidat = Path(tmp) / 'site-statistiques'
            cible = candidat / rel
            cible.parent.mkdir(parents=True, exist_ok=True)
            cible.write_bytes(public.read_bytes())
            application = subprocess.run(
                [sys.executable, str(ROOT / 'tools/publication/installer-statistiques-i18n.py'), str(candidat)],
                capture_output=True)
            if application.returncode == 0 and cible.read_bytes() == source.read_bytes():
                destination = sortie / rel
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(cible.read_bytes())
                rapport['reconcilies'].append(rel)
                continue
        ancien = Path(tmp) / 'base'
        ancien.write_bytes(base.stdout)
        merged = subprocess.run(['git', 'merge-file', '-p', '-L', 'traduction', '-L', 'base', '-L', 'public',
                                 str(source), str(ancien), str(public)], capture_output=True)
        if merged.returncode < 0 or merged.returncode > 127:
            raise SystemExit('Erreur de fusion : ' + rel)
        destination = sortie / rel
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(merged.stdout)
        (rapport['fusionnes'] if merged.returncode == 0 else rapport['conflits']).append(rel)
    for rel in inventaire['added']:
        source, public = ROOT / rel, site / rel
        if not source.is_file():
            rapport['absents'].append(rel)
        elif public.exists():
            # Le site public dispose déjà de l'OCR anglais. Ne pas remplacer
            # son modèle par celui de la branche même s'ils diffèrent.
            hash_public = '45b4cb346724ac1774f1c36f42f182b887bcdb28ebe63e6fff90ac41f3fcff91'
            if (rel == 'lib/ocr/langs/eng.traineddata.gz' and public.is_file()
                    and hashlib.sha256(public.read_bytes()).hexdigest() == hash_public):
                rapport['conserves'].append(rel)
            else:
                rapport['collision'].append(rel)
        else:
            destination = sortie / rel
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(source.read_bytes())
            rapport['nouveaux'].append(rel)
(sortie / 'rapport.json').write_text(json.dumps(rapport, ensure_ascii=False, indent=2) + '\n')
for key, paths in rapport.items():
    print(f'{key}: {len(paths)}')
    if key in ('conflits', 'absents', 'collision'):
        for rel in paths:
            print('  ' + rel)
if rapport['conflits'] or rapport['absents'] or rapport['collision']:
    raise SystemExit('Réconciliation nécessaire : aucune publication possible.')
print('Fusion textuelle sans conflit ; tests complets toujours nécessaires avant publication.')
