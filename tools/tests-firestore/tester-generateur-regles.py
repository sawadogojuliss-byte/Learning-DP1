#!/usr/bin/env python3
"""Vérifie que le générateur ne change rien hors des blocs prévus."""
import importlib.util
import os
from pathlib import Path
root=Path(__file__).resolve().parents[2]
spec=importlib.util.spec_from_file_location('regles',root/'tools/publication/preparer-regles-firebase.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
fixture="""rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function estAdmin() { return false; }
    function messageValide() { return true; }
    match /publie/{message} {
      allow read: if true;
"""+module.ancien+"""
      allow update, delete: if false;
    }
    match /tutoriel_vues_uniques/{video} { allow read: if false; }
    match /tutoriel_annonces_lues/{uid} { allow read: if false; }
    /* Secret mail : les cinq admins seulement ; écriture dans la console. */
    match /config/{doc} { allow read, write: if false; }
  }
}
"""
base=Path(os.environ['RULES_BASE']).read_text(encoding='utf8') if os.environ.get('RULES_BASE') else fixture
candidate=module.preparer(base)
assert candidate.replace(module.nouveau,module.ancien,1).replace(module.collections,'',1)==base
assert candidate.count('match /tutoriel_vues_uniques/')==1
assert candidate.count('match /tutoriel_annonces_lues/')==1
for invalid in [
    base.replace(module.ancien,'inconnu',1),
    base.replace('match /tutoriel_vues_uniques/','match /vues_absentes/',1),
    base+'\nmatch /{tout=**} { allow read: if true; }\n',
    base+'\nmatch /{collection}/{doc} { allow read: if true; }\n',
    base+'\nmatch /annuaire_mails/{uid} { allow read: if true; }\n',
    base+'\nmatch /publie/{autre} { allow create: if true; }\n',
    base.replace(module.ancien, module.ancien+'\n      allow write: if true;',1),
    base+'\nmatch /databases/{database}/documents/{tout=**} { allow write: if true; }\n',
]:
    try:module.preparer(invalid)
    except ValueError:pass
    else:raise AssertionError('une base inattendue aurait dû être refusée')
print('Générateur de règles : changements limités et bases incohérentes refusées : OK.')
