#!/usr/bin/env python3
"""Ajouter les thèmes à la fin de la liste, sans déplacer les indices enregistrés."""
import json, pathlib, sys
source, travail = map(pathlib.Path, sys.argv[1:])
themes = json.loads((source / 'tools/publication/themes-animes.json').read_text(encoding='utf-8'))
if len(themes) != 11 or len({x['id'] for x in themes}) != 11:
    raise SystemExit('Inventaire de thèmes inattendu')
script = travail / 'js/pages/pomodoro-page.js'
texte = script.read_text(encoding='utf-8')
debut = texte.find('var FOCUS_FONDS = [')
fin = texte.find('\n];', debut)
if debut < 0 or fin < 0 or texte.find('var FOCUS_FONDS = [', debut + 1) != -1:
    raise SystemExit('Liste des thèmes publics inattendue')
if any("'" + t['id'] + "'" in texte[debut:fin] or '\"' + t['id'] + '\"' in texte[debut:fin] for t in themes):
    raise SystemExit('Thèmes animés déjà présents dans la liste')
lignes = []
for theme in themes:
    identifiant = theme['id']
    if not __import__('re').fullmatch(r'video-\d{2}', identifiant):
        raise SystemExit('Identifiant de thème invalide')
    for ext in ('jpg', 'mp4'):
        fichier = source / 'images/pomodoro/nouveaux' / (identifiant + '.' + ext)
        if not fichier.is_file() or not fichier.stat().st_size:
            raise SystemExit('Fichier de thème absent : ' + str(fichier))
    img = 'images/pomodoro/nouveaux/' + identifiant + '.jpg?v=hd202612'
    video = 'images/pomodoro/nouveaux/' + identifiant + '.mp4?v=hd202612'
    ligne = {'id': identifiant, 'cat': 'anime', 'nom': theme['nom'], 'src': img, 'mini': img, 'video': video, 'precharger': False}
    lignes.append('    ' + json.dumps(ligne, ensure_ascii=False) + ',')
avant = texte[:fin].rstrip()
if not avant.endswith(','):
    avant += ','
script.write_text(avant + '\n' + '\n'.join(lignes) + texte[fin:], encoding='utf-8')
