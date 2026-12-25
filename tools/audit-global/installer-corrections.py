#!/usr/bin/env python3
"""Corrige une traduction tronquée sur la version publique vérifiée."""
from hashlib import sha256
from pathlib import Path
import sys

site = Path(sys.argv[1]).resolve()
html = site / 'pages/feries.html'
i18n = site / 'js/pages/i18n.js'
activites = site / 'pages/onboarding-activites.html'
attendus = {
    html: 'b2e8a9b5a75c05bbf569e30e8a38d8ed14f4975baecf42238e1a158d52f64495',
    i18n: '7c97da02135bc1b4a5c7e1ac0c50c84664a5d3045ef9fd0b5e39bbd246c93d96',
    activites: '32ffe20b785c9bdc9b8a05f726a1b2d9859a743f0fcd73fe25e09d7b2dc46569',
}
for fichier, empreinte in attendus.items():
    if not fichier.is_file() or sha256(fichier.read_bytes()).hexdigest() != empreinte:
        raise SystemExit('La version publique a changé : réconciliation nécessaire pour ' + str(fichier))
h = html.read_text(encoding='utf-8')
ancien = 'data-i18n-fragments="0:extra.adcb75baf809">À chaque journée<br>son rythme.</strong>'
nouveau = 'data-i18n-fragments="0:extra.adcb75baf809;1:audit.feries.rythme">À chaque journée<br>son rythme.</strong>'
s = i18n.read_text(encoding='utf-8')
ancre = '    function t(cle, variables) {\n'
a = activites.read_bytes()
ancien_attr = b'data-i18n-placeholder="static.a71bb7db9b65"'
if h.count(ancien) != 1 or s.count(ancre) != 1 or a.count(ancien_attr) != 1:
    raise SystemExit('Point de correction ambigu : arrêt sans changement.')
s = s.replace(ancre, "    Object.assign(DICTIONNAIRES.fr, { 'audit.feries.rythme': 'son rythme.' });\n    Object.assign(DICTIONNAIRES.en, { 'audit.feries.rythme': 'has its own rhythm.' });\n" + ancre)
html.write_text(h.replace(ancien, nouveau), encoding='utf-8')
i18n.write_text(s, encoding='utf-8')
activites.write_bytes(a.replace(ancien_attr, ancien_attr + b' data-i18n-aria="static.a71bb7db9b65"'))
