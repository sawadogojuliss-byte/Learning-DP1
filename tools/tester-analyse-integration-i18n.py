#!/usr/bin/env python3
"""Teste le diagnostic sans modifier les fichiers de l'assemblage fourni."""
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
if len(sys.argv) != 2:
    raise SystemExit('Usage : python3 tools/tester-analyse-integration-i18n.py SITE')
public = Path(sys.argv[1]).resolve()
inventaire = json.loads((root / 'tools/publication/i18n-inventaire.json').read_text())
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    site = tmp / 'site'
    for rel in inventaire['modified'] + inventaire['added']:
        src, dst = public / rel, site / rel
        if src.is_file():
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, dst)
    def digest():
        return {str(p.relative_to(site)): hashlib.sha256(p.read_bytes()).hexdigest() for p in site.rglob('*') if p.is_file()}
    def verifier(nom, conflit_attendu=True):
        sortie = tmp / nom
        resultat = subprocess.run([sys.executable, str(root / 'tools/publication/analyser-integration-i18n.py'), str(site), str(sortie)], capture_output=True, text=True)
        assert (resultat.returncode != 0) == conflit_attendu, resultat.stdout + resultat.stderr
        return json.loads((sortie / 'rapport.json').read_text())
    avant = digest()
    rapport = verifier('normal', conflit_attendu=False)
    cinq = {'js/boot.js', 'js/registre.js', 'js/pages/planning-base.js', 'js/pages/musique.js', 'js/pages/pomodoro-parametres.js', 'js/pages/onboarding-feries.js', 'js/pages/emploi-temps.js', 'js/pages/soutien.js', 'js/pages/onboarding-travaux.js', 'js/pages/pomodoro-page.js', 'js/pages/exercices.js', 'js/pages/devoirs.js', 'js/pages/planning-interface.js'}
    assert cinq <= set(rapport['reconcilies']), rapport
    assert len(rapport['conflits']) == 0, rapport['conflits']
    assert 'lib/ocr/langs/eng.traineddata.gz' in rapport['conserves']
    pages = {'pages/' + n for n in ['aide.html','annonce.html','boite.html','ee-ia.html','feedback.html','feries.html','legende.html','soutien.html','tutoriel.html','emploi-temps.html']}
    pages |= {'pages/devoirs.html','pages/exercices.html','pages/planning.html','pages/pomodoro.html'}
    assert pages <= set(rapport['reconcilies']), rapport
    assert {'index.html', 'service-worker.js', 'css/curseur-stable.css'} <= set(rapport['reconcilies'])
    essai = subprocess.run([sys.executable, str(root / 'tools/publication/assembler-essai-i18n.py'), str(site), str(tmp / 'assemblage')], capture_output=True, text=True)
    assert essai.returncode != 0 and '60 annonces vocales' in essai.stderr and not (tmp / 'assemblage').exists(), 'ne jamais produire un assemblage silencieusement sans voix'
    cache = (tmp / 'normal' / 'service-worker.js').read_text()
    assert cache.count('"js/pages/i18n.js"') == 1 and cache.count('"js/pages/soutien-en.js"') == 1
    assert (tmp / 'normal' / 'index.html').read_bytes() == (site / 'index.html').read_bytes()
    assert digest() == avant, "L'analyse ne doit jamais modifier son site d'entrée"
    css = site / 'css/curseur-stable.css'
    css.write_text(css.read_text() + '\n/* évolution publique */\n')
    assert 'css/curseur-stable.css' in verifier('css-change')['conflits'], 'un CSS public différent doit bloquer le correctif'
    sw = site / 'service-worker.js'
    contenu = sw.read_text()
    modifie, nombre = re.subn(r"const VERSION = '[A-Za-z0-9-]+';", "const VERSION = 'different';", contenu, count=1)
    assert nombre == 1 and modifie != contenu, 'version du cache introuvable ou déjà modifiée'
    sw.write_text(modifie)
    assert 'js/boot.js' in verifier('version')['conflits'], 'une version incohérente doit bloquer la réconciliation'
    planning = site / 'js/pages/planning-interface.js'
    planning.write_text(planning.read_text() + '\n// évolution publique inconnue\n')
    assert 'js/pages/planning-interface.js' in verifier('planning-change')['conflits'], 'une nouvelle version publique doit être réexaminée'
    music = site / 'js/pages/musique.js'
    music.write_text(music.read_text() + '\n// changement public inattendu\n')
    assert 'js/pages/musique.js' in verifier('musique')['conflits'], 'un fichier public modifié doit être revu'
print('Analyse : candidats, versions, hashes et absence de modification du site vérifiés ; validation de production distincte.')
