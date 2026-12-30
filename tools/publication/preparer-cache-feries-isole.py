#!/usr/bin/env python3
"""Ajuste seulement le cache d'un correctif Jours fériés déjà appliqué.

Aucune publication, aucun commit et aucun accès réseau. À lancer dans la copie
isolée créée par l'utilisateur, jamais dans son arbre de travail habituel.
"""
import re
import subprocess
from datetime import datetime, timezone
from pathlib import Path

BASE = 'a8cc21524cd3a776b2cb483f494220c85a528998'
CORRECTIF = 'ab9d6a7612bf1260fb471d830460beb4b41d20a7'
COEUR = ['js/pages/onboarding-feries.js', 'js/pages/planning-moteur.js', 'tools/verifier-feries.js']
BOOT = 'js/boot.js'
SERVICE = 'service-worker.js'
INDEX = 'index.html'


def remplacer(texte, motif, version):
    resultat, nombre = re.subn(motif, lambda m: m.group(1) + version + m.group(2), texte)
    if nombre != 1:
        raise ValueError('version introuvable ou ambiguë')
    return resultat


def preparer(boot, service, index, boot_base, service_base, index_base, version):
    if not re.fullmatch(r'p-feries-[0-9]{14}', version):
        raise ValueError('version invalide')
    motif_boot = r"(?m)^(var version = ')[^']+(';)$"
    if remplacer(boot, motif_boot, 'VERIFICATION') != remplacer(boot_base, motif_boot, 'VERIFICATION'):
        raise ValueError('modification inattendue de boot.js')
    if service != service_base or index != index_base:
        raise ValueError('modification inattendue de service-worker.js ou index.html')
    return {
        BOOT: remplacer(boot, motif_boot, version),
        SERVICE: remplacer(service, r"(?m)^(const VERSION = ')[^']+(';)$", version),
        INDEX: remplacer(index, r'(src="js/boot\.js\?v=)[^"&]+(")', version),
    }


def git(*args):
    return subprocess.check_output(['git', *args], text=True)


def main():
    if git('rev-parse', 'HEAD').strip() != BASE:
        raise SystemExit('Base différente de la production vérifiée : arrêt.')
    changes = set(git('diff', '--name-only').splitlines())
    if not changes.issubset(set(COEUR + [BOOT])):
        raise SystemExit('Autres modifications détectées : arrêt sans écriture.')
    if git('ls-files', '--others', '--exclude-standard').strip():
        raise SystemExit('Fichiers non suivis détectés : arrêt sans écriture.')
    patch = subprocess.check_output(['git', 'diff', CORRECTIF + '^', CORRECTIF, '--', *COEUR])
    subprocess.run(['git', 'apply', '--reverse', '--check'], input=patch, check=True)
    paths = [BOOT, SERVICE, INDEX]
    actuels = [Path(p).read_text(encoding='utf-8') for p in paths]
    bases = [git('show', 'HEAD:' + p) for p in paths]
    version = 'p-feries-' + datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')
    modifications = preparer(*actuels, *bases, version)
    for nom, contenu in modifications.items():
        Path(nom).write_text(contenu, encoding='utf-8')
    print('Cache préparé :', version)
    print('Aucun commit, push ou déploiement effectué.')


if __name__ == '__main__':
    main()
