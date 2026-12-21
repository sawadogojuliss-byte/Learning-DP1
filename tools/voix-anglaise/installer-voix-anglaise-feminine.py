#!/usr/bin/env python3
"""Complète les voix anglaises sans modifier les enregistrements français."""
from hashlib import sha256
from pathlib import Path
import shutil
import sys

root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
source = root / 'audio/voix-anglais-feminine'
noms = [f'pause-{i:02}.mp3' for i in range(1, 61)] + ['reprise.mp3', 'fin-une.mp3', 'fin-serie.mp3']
manquants = [nom for nom in noms if not (source / nom).is_file() or (source / nom).stat().st_size < 1000]
if manquants:
    raise SystemExit('Voix anglaises féminines incomplètes : ' + ', '.join(manquants))
cible = site / 'js/pages/chrono-voix.js'
attendu = 'ad5ac2b31d48dd33238d3bd3fef1d32a7d9761d6043bc1ffea46663fe8665046'
if not cible.is_file() or sha256(cible.read_bytes()).hexdigest() != attendu:
    raise SystemExit('Version de la voix publique différente : réconciliation nécessaire.')
s = cible.read_text(encoding='utf-8')

def remplacer(avant, apres, compte=1):
    global s
    if s.count(avant) != compte:
        raise SystemExit('Point d’intégration ambigu : arrêt sans changement.')
    s = s.replace(avant, apres)

remplacer("return langue === 'en' && chronoVoixType() === 'masculine';", "return langue === 'en';")
remplacer('function chronoVoixUrl(nom) {\n', '''function chronoNomVoixAnglaise(nom) {
    return (chronoVoixType() === 'feminine' ? 'anglaise-feminine-' : 'anglais-') + nom;
}
function chronoVoixUrl(nom) {
    var anglaisFeminine = /^anglaise-feminine-(pause-(?:0[1-9]|[1-5][0-9]|60)|reprise|fin-une|fin-serie)$/.exec(nom);
    if (anglaisFeminine) return 'audio/voix-anglais-feminine/' + anglaisFeminine[1] + '.mp3?v=anglais-feminine-1';
''')
remplacer("var aPreparer = ['anglais-reprise', 'anglais-fin-une', 'anglais-fin-serie'];", "var aPreparer = ['reprise', 'fin-une', 'fin-serie'].map(chronoNomVoixAnglaise);")
remplacer("aPreparer.push('anglais-pause-' + String(n).padStart(2, '0'));", "aPreparer.push(chronoNomVoixAnglaise('pause-' + String(n).padStart(2, '0')));")
remplacer("chronoLancerAnnonce([uneSeance ? 'anglais-fin-une' : 'anglais-fin-serie'], 'masculine', '', suite, {sansSynthese: true});", "chronoLancerAnnonce([chronoNomVoixAnglaise(uneSeance ? 'fin-une' : 'fin-serie')], chronoVoixType(), '', suite, {sansSynthese: true});")
remplacer("chronoLancerAnnonce(['anglais-pause-' + String(n).padStart(2, '0')], 'masculine', '', suite, {sansSynthese: true});", "chronoLancerAnnonce([chronoNomVoixAnglaise('pause-' + String(n).padStart(2, '0'))], chronoVoixType(), '', suite, {sansSynthese: true});")
remplacer("chronoLancerAnnonce(['anglais-reprise'], 'masculine', '', suite, {sansSynthese: true});", "chronoLancerAnnonce([chronoNomVoixAnglaise('reprise')], chronoVoixType(), '', suite, {sansSynthese: true});")
dest = site / 'audio/voix-anglais-feminine'
dest.mkdir(parents=True, exist_ok=True)
for nom in noms:
    shutil.copy2(source / nom, dest / nom)
cible.write_text(s, encoding='utf-8')
