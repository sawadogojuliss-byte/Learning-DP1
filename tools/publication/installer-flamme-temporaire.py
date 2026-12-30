#!/usr/bin/env python3
"""Ajoute une correction ponctuelle expirant le 16 décembre 2026 à 21 h 35 UTC."""
import hashlib
from pathlib import Path
import sys
p = Path(sys.argv[1]) / 'js/compte.js'
s = p.read_text(encoding='utf-8')
if hashlib.sha256(p.read_bytes()).hexdigest() != '4fe6c3c62dd22fcafdca7b84fb6657c6c783ef87598304a90c39b376a19d20e9':
    raise SystemExit('Compte public différent : réconciliation manuelle nécessaire')
start = s.index('function compteCorrectionFlammeUnique(session, user) {')
end = s.index('\n/* Changement de série de flammes', start)
original = s[start:end]
nouveau = original.replace('compteCorrectionFlammeUnique', 'compteCorrectionFlamme30')
nouveau = nouveau.replace('correctionFlamme18', 'correctionFlamme30').replace('progression.flammes = 18;', 'progression.flammes = 30;')
nouveau = nouveau.replace("    var adresse = compteEmailCle(session && session.email);", "    if (Date.now() >= Date.parse('2026-12-16T21:35:00Z')) return Promise.resolve(false);\n    var adresse = compteEmailCle(session && session.email);", 1)
nouveau = nouveau.replace("            return Promise.all([tx.get(fiche), tx.get(ref)]).then(function (docs) {", "            return Promise.all([tx.get(fiche), tx.get(ref)]).then(function (docs) {\n                if (Date.now() >= Date.parse('2026-12-16T21:35:00Z')) return null;", 1)
assert 'progression.flammes = 30;' in nouveau and 'correctionFlamme18' not in nouveau
s = s[:end] + '\n\n/* Correction exceptionnelle, désactivée après son échéance UTC. */\n' + nouveau + '\n' + s[end:]
needle='return compteCorrectionFlammeUnique(session, user).then(function () {'
assert s.count(needle)==1
s=s.replace(needle,'return compteCorrectionFlammeUnique(session, user).then(function () { return compteCorrectionFlamme30(session, user); }).then(function () {')
needle='return compteCorrectionFlammeUnique(session, user);'
assert s.count(needle)==1
s=s.replace(needle,'return compteCorrectionFlammeUnique(session, user).then(function () { return compteCorrectionFlamme30(session, user); });')
needle="""                    compteFirebaseEcrire(user, compteNomLie(window.compteSession.sub) || user.displayName || '');
                    /* Si Firebase s'est authentifié"""
assert s.count(needle)==1
s=s.replace(needle,"""                    compteFirebaseEcrire(user, compteNomLie(window.compteSession.sub) || user.displayName || '');
                    if (!window.compteRestaurationEnCours && Date.now() < Date.parse('2026-12-16T21:35:00Z') &&
                        user.emailVerified === true && compteEmailCle(user.email) === compteEmailCle(window.compteSession.email) &&
                        localStorage.getItem('studyPlanIB_correctionFlamme18:' + user.uid) === '1' &&
                        localStorage.getItem('studyPlanIB_correctionFlamme30:' + user.uid) !== '1') {
                        var sub30 = window.compteSession.sub;
                        compteCorrectionCible(user.email).then(function (cible) {
                            if (cible && !window.compteRestaurationEnCours && window.compteSession &&
                                window.compteSession.sub === sub30 && firebase.auth().currentUser &&
                                firebase.auth().currentUser.uid === user.uid) compteRetrouverApresChargement(0);
                        });
                    }
                    /* Si Firebase s'est authentifié""")
p.write_text(s, encoding='utf-8')
