#!/usr/bin/env python3
"""Ajoute les styles mobiles à la feuille publiée, sans toucher aux autres vues."""
from hashlib import sha256
from pathlib import Path
import sys

root = Path(__file__).resolve().parent
site = Path(sys.argv[1]).resolve()
fichier = site / 'livrables/publication-pomodoro/reprise.css'
attendu = 'fbfed39f74d69dce0467b2d039c6de6f83691393fb1d713e1ced44ffa453c3c2'
if not fichier.is_file() or sha256(fichier.read_bytes()).hexdigest() != attendu:
    raise SystemExit('Feuille Pomodoro différente : réconciliation nécessaire avant publication.')
styles = (root / 'ameliorations.css').read_bytes()
if not styles.strip():
    raise SystemExit('Styles mobiles absents.')
fichier.write_bytes(fichier.read_bytes() + b'\n' + styles)
