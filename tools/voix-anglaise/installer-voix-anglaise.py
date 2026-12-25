#!/usr/bin/env python3
"""Installation contrôlée des annonces masculines en anglais."""
from hashlib import sha256
from pathlib import Path
import shutil
import sys

root = Path(__file__).resolve().parents[2]
site = Path(sys.argv[1]).resolve()
source = root / 'audio/voix-anglais-masculine'
noms = [f'pause-{i:02}.mp3' for i in range(1, 61)] + ['reprise.mp3', 'fin-une.mp3', 'fin-serie.mp3']
manquants = [nom for nom in noms if not (source / nom).is_file() or (source / nom).stat().st_size < 1000]
if manquants:
    raise SystemExit('Voix anglaises incomplètes : ' + ', '.join(manquants))
cible = site / 'js/pages/chrono-voix.js'
attendu = '5ad1d3f174f718129e9dadf73cb47eca3b785840e45cd206611eb5a37dc56a49'
if not cible.is_file() or sha256(cible.read_bytes()).hexdigest() != attendu:
    raise SystemExit('Version de la voix publique différente : réconciliation nécessaire.')
s = cible.read_text(encoding='utf-8')

def replace(ancien, nouveau):
    global s
    if s.count(ancien) != 1:
        raise SystemExit('Point d’intégration ambigu : arrêt sans changement.')
    s = s.replace(ancien, nouveau, 1)

replace('function chronoVoixUrl(nom) {\n', '''/* La nouvelle voix anglaise ne change pas les prises françaises. */
function chronoVoixAnglaiseActive() {
    try {
        var langue = window.StudyplanI18n && window.StudyplanI18n.langue ? window.StudyplanI18n.langue() : localStorage.getItem('studyPlanIB_langueActive');
        return langue === 'en' && chronoVoixType() === 'masculine';
    } catch (e) { return false; }
}
function chronoVoixUrl(nom) {
    var anglais = /^anglais-(pause-(?:0[1-9]|[1-5][0-9]|60)|reprise|fin-une|fin-serie)$/.exec(nom);
    if (anglais) return 'audio/voix-anglais-masculine/' + anglais[1] + '.mp3?v=anglais-1';
''')
replace('''function chronoVoixPreparer(minutes) {
    chronoVoixContexte();
''', '''function chronoVoixPreparer(minutes) {
    chronoVoixContexte();
    if (chronoVoixAnglaiseActive()) {
        var aPreparer = ['anglais-reprise', 'anglais-fin-une', 'anglais-fin-serie'];
        var anglaisPauses = Array.isArray(minutes) ? minutes.slice() : (minutes == null ? [] : [minutes]);
        try { if (typeof focusDurees === 'function') { var durees = focusDurees(); anglaisPauses.push(durees.short, durees.long); } } catch (e) {}
        anglaisPauses.forEach(function (m) {
            var n = Math.round(Number(m));
            if (isFinite(n) && n >= 1 && n <= 60) aPreparer.push('anglais-pause-' + String(n).padStart(2, '0'));
        });
        aPreparer.forEach(function (nom) { chronoVoixCharger(nom).catch(function () {}); chronoVoixLecteur(nom); });
        return;
    }
''')
replace('''function chronoAnnoncerFinSerie(suite, uneSeance) {
    var type = chronoVoixType();
''', '''function chronoAnnoncerFinSerie(suite, uneSeance) {
    if (chronoVoixAnglaiseActive()) {
        chronoLancerAnnonce([uneSeance ? 'anglais-fin-une' : 'anglais-fin-serie'], 'masculine', '', suite, {sansSynthese: true});
        return;
    }
    var type = chronoVoixType();
''')
replace('''    if (!isFinite(n) || n < 1 || n > 60) n = 5;
    var noms = chronoVoixPhrasePause(n);
''', '''    if (!isFinite(n) || n < 1 || n > 60) n = 5;
    if (chronoVoixAnglaiseActive()) {
        chronoLancerAnnonce(['anglais-pause-' + String(n).padStart(2, '0')], 'masculine', '', suite, {sansSynthese: true});
        return;
    }
    var noms = chronoVoixPhrasePause(n);
''')
replace('''function chronoAnnoncerReprise(suite) {
    var type = chronoVoixType();
''', '''function chronoAnnoncerReprise(suite) {
    if (chronoVoixAnglaiseActive()) {
        chronoLancerAnnonce(['anglais-reprise'], 'masculine', '', suite, {sansSynthese: true});
        return;
    }
    var type = chronoVoixType();
''')
dest = site / 'audio/voix-anglais-masculine'
dest.mkdir(parents=True, exist_ok=True)
for nom in noms:
    shutil.copy2(source / nom, dest / nom)
cible.write_text(s, encoding='utf-8')
