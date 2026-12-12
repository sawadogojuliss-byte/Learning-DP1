#!/usr/bin/env python3
"""Assembler une copie locale pour tests ; ne publie jamais le site.

La base doit avoir été construite à partir de la version publique exacte. Les
empreintes de réconciliation sont vérifiées par l'analyseur. Par défaut les
60 annonces vocales publiques doivent être présentes ; l'option explicite
--sans-voix n'autorise qu'un essai incomplet, jamais une publication.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('site', type=Path, help='reconstruction de la base publique')
parser.add_argument('sortie', type=Path, help='nouveau dossier extérieur au dépôt et à la base')
parser.add_argument('--sans-voix', action='store_true', help='autoriser uniquement un essai incomplet')
args = parser.parse_args()
site, sortie = args.site.resolve(), args.sortie.resolve()
if not site.is_dir() or sortie.exists() or sortie == ROOT or ROOT in sortie.parents or site == sortie or site in sortie.parents or sortie in site.parents:
    raise SystemExit('Base absente ou destination non sûre : utiliser un nouveau dossier extérieur au dépôt et à la base.')
voix = site / 'livrables/publication-voix/essai-traitement'
manquantes = [f'annonce-{n:02d}-minutes.mp3' for n in range(1, 61)
              if not (voix / f'annonce-{n:02d}-minutes.mp3').is_file() or (voix / f'annonce-{n:02d}-minutes.mp3').stat().st_size == 0]
if manquantes and not args.sans_voix:
    raise SystemExit(f'{len(manquantes)} annonces vocales publiques absentes ou vides : assemblage complet refusé. --sans-voix est réservé aux essais locaux incomplets.')
with tempfile.TemporaryDirectory(prefix='study-i18n-analyse-') as tmp:
    analyse = Path(tmp) / 'resultat'
    subprocess.run([sys.executable, str(ROOT / 'tools/publication/analyser-integration-i18n.py'), str(site), str(analyse)], check=True)
    rapport = json.loads((analyse / 'rapport.json').read_text(encoding='utf-8'))
    shutil.copytree(site, sortie, symlinks=False)
    for categorie in ('fusionnes', 'reconcilies', 'nouveaux'):
        for nom in rapport[categorie]:
            cible = sortie / nom
            cible.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(analyse / nom, cible)
    # Le salon n'existait pas dans la branche historique : ne réconcilier
    # ce fichier public que sur sa version exacte et sans modifier la base.
    salon = sortie / 'js/pages/salon-focus.js'
    attendu = '73040dbdf919745c67c0069054057c3387c259af5d81ac27ea3b7ffecf90e661'
    if not salon.is_file() or hashlib.sha256(salon.read_bytes()).hexdigest() != attendu:
        raise SystemExit('Version publique du salon différente : réconciliation manuelle obligatoire.')
    patch = ROOT / 'tools/publication/i18n/js_pages_salon-focus.js.patch'
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(patch)], cwd=sortie, check=True)
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch)], cwd=sortie, check=True)
    planification = sortie / 'js/pages/salons-planifies.js'
    attendu_planification = '323d25db6e1740439ed4f8fdcacf4e7e0488dc4e73105a0ea31dce67f3d02259'
    if not planification.is_file() or hashlib.sha256(planification.read_bytes()).hexdigest() != attendu_planification:
        raise SystemExit('Version publique de la planification différente : réconciliation manuelle obligatoire.')
    patch_planification = ROOT / 'tools/publication/i18n/js_pages_salons-planifies.js.patch'
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(patch_planification)], cwd=sortie, check=True)
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch_planification)], cwd=sortie, check=True)
    # La boîte publique contient des parcours sensibles absents de la branche
    # historique : refuser toute version différente avant de traduire ses listes.
    boite = sortie / 'js/pages/boite.js'
    attendu_boite = 'b4fda1042e6744e5bb78c03d587f961d7334db89b7d9c99e6592e53f23d52dc5'
    if not boite.is_file() or hashlib.sha256(boite.read_bytes()).hexdigest() != attendu_boite:
        raise SystemExit('Version publique de la boîte différente : réconciliation manuelle obligatoire.')
    patch_boite = ROOT / 'tools/publication/i18n/js_pages_boite_admin.js.patch'
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(patch_boite)], cwd=sortie, check=True)
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch_boite)], cwd=sortie, check=True)
    annonce = sortie / 'js/pages/annonce.js'
    attendu_annonce = 'bce99fb3b3a90b55d2b6a7bec04856c9854de778f86221b6d237dd6f5d2189a6'
    if not annonce.is_file() or hashlib.sha256(annonce.read_bytes()).hexdigest() != attendu_annonce:
        raise SystemExit('Version publique des annonces différente : réconciliation manuelle obligatoire.')
    patch_annonce = ROOT / 'tools/publication/i18n/js_pages_annonce_admin.js.patch'
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(patch_annonce)], cwd=sortie, check=True)
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch_annonce)], cwd=sortie, check=True)
    tutoriel = sortie / 'js/pages/tutoriel.js'
    attendu_tutoriel = 'cc494554967a3afdc8d64aaf97958b565a51b5fa0e304c4047bb7c3163c2ae44'
    if not tutoriel.is_file() or hashlib.sha256(tutoriel.read_bytes()).hexdigest() != attendu_tutoriel:
        raise SystemExit('Version publique du tutoriel différente : réconciliation manuelle obligatoire.')
    patch_tutoriel = ROOT / 'tools/publication/i18n/js_pages_tutoriel_admin.js.patch'
    subprocess.run(['patch', '--batch', '--forward', '--dry-run', '-p1', '-i', str(patch_tutoriel)], cwd=sortie, check=True)
    subprocess.run(['patch', '--batch', '--forward', '-p1', '-i', str(patch_tutoriel)], cwd=sortie, check=True)
    # Versionner les nouveaux médias seulement après réconciliation de la
    # base historique hashée ; ne pas altérer les thèmes ou leurs indices.
    themes_video = sortie / 'js/pages/pomodoro-page.js'
    texte_video = themes_video.read_text(encoding='utf-8')
    for i in range(1, 12):
        for extension, occurences in (('jpg', 2), ('mp4', 1)):
            ancien = f'images/pomodoro/nouveaux/video-{i:02d}.{extension}'
            if texte_video.count(ancien) != occurences:
                raise SystemExit(f'Références vidéo inattendues : {ancien}')
            texte_video = texte_video.replace(ancien, ancien + '?v=hd202612')
    themes_video.write_text(texte_video, encoding='utf-8')
print(f'Copie locale créée : {sortie}')
if manquantes:
    print(f'ATTENTION : essai incomplet, {len(manquantes)} annonces vocales absentes ou vides. Ne pas publier.')
else:
    print('Annonces présentes ; leur intégrité, les tests complets et la version publique doivent encore être validés avant publication.')
