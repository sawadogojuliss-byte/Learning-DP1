#!/usr/bin/env python3
import json, pathlib, sys
source, travail = map(pathlib.Path, sys.argv[1:])
themes = json.loads((source / 'tools/publication/themes-animes.json').read_text(encoding='utf-8'))
# Le test historique doit vérifier la liste complète, pas seulement les cinq anciens thèmes.
test = travail / 'tools/tester-pomodoro-anime.mjs'
texte = test.read_text(encoding='utf-8')
ancre = "{id:'arbres-rivage-anime',nom:'Arbres au bord de l’eau'}];"
if texte.count(ancre) != 1:
    raise SystemExit('Test des thèmes publics inattendu')
extras = ','.join('{id:' + json.dumps(t['id']) + ',nom:' + json.dumps(t['nom'], ensure_ascii=False) + '}' for t in themes)
texte = texte.replace(ancre, "{id:'arbres-rivage-anime',nom:'Arbres au bord de l’eau'}," + extras + '];', 1)
ancien = "assert.equal(await page.locator('#focusThemesCorps .focus-grille-fonds .focus-tuile-theme').count(),5);"
if texte.count(ancien) != 1:
    raise SystemExit('Compteur des thèmes publics inattendu')
test.write_text(texte.replace(ancien, ancien.replace('count(),5)', 'count(),16)'), 1), encoding='utf-8')
