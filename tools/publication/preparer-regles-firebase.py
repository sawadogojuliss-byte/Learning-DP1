#!/usr/bin/env python3
"""Génère une proposition locale à partir d'une copie exacte fournie des règles.

NE PUBLIE RIEN. Les règles bloquent volontairement les écritures tutoriel des
anciens clients ; elles ne doivent être activées qu'avec le service sécurisé.
"""
import argparse
from pathlib import Path
import re

ancien = """      allow create: if estAdmin() && messageValide()
        && request.resource.data.type in ['annonce', 'tutoriel'];"""
nouveau = """      /* Les événements tutoriel ne sont plus créés par les clients : un
         service de confiance vérifie les droits et, pour les retraits, le quorum.
         NE PAS ACTIVER avant raccordement et tests du service. */
      allow create: if estAdmin() && messageValide()
        && request.resource.data.type == 'annonce';"""
collections = """    /* Nouvelles collections privées : seul le service de confiance via IAM
       peut lire ou écrire. Le SDK Admin contourne les règles ; ses droits et
       sa propre autorisation doivent être contrôlés séparément. */
    match /annuaire_mails/{document=**} {
      allow read, write: if false;
    }
    match /campagnes_mails/{document=**} {
      allow read, write: if false;
    }
    match /tutoriel_catalogue_prive/{document=**} {
      allow read, write: if false;
    }
    match /tutoriel_ordre_prive/{document=**} {
      allow read, write: if false;
    }
    match /tutoriel_decors_registre/{document=**} {
      allow read, write: if false;
    }
    match /diffusion_quota_prive/{document=**} {
      allow read, write: if false;
    }
    /* Les demandes contiennent les identifiants des votants. Le client reçoit
       uniquement le compteur calculé par le service de confiance ; il ne lit
       ni n'écrit les documents bruts, même avec un compte administrateur. */
    match /tutoriel_suppressions/{video} {
      allow read, write: if false;
    }
    /* Uniquement des identifiants publics et des numéros de décor ; le service
       est responsable de n'y placer aucune donnée personnelle. */
    match /tutoriel_decors/{video} {
      allow read: if true;
      allow write: if false;
    }

"""

def preparer(base: str) -> str:
    if base.count(ancien) != 1:
        raise ValueError('Bloc de publication inattendu : ne pas deviner les règles actuelles.')
    # Firestore combine les autorisations correspondantes par OU. Exiger le
    # bloc exact et unique évite de laisser un second allow create/write ou un
    # second match /publie contourner la restriction. Ce n'est pas un parseur
    # complet : une revue indépendante des chevauchements reste obligatoire.
    bloc_publication = """    match /publie/{message} {
      allow read: if true;
""" + ancien + """
      allow update, delete: if false;
    }"""
    # Ignorer les mentions dans les commentaires, tout en préservant les
    # chaînes (les URL et expressions rationnelles peuvent contenir //).
    sans_commentaires = re.sub(
        r"('(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|//[^\n]*|/\*[\s\S]*?\*/)",
        lambda m: m.group(0) if m.group(0)[0] in "'\"" else ' ', base)
    if (base.count(bloc_publication) != 1
            or len(re.findall(r'match\s*/\s*publie\s*/', sans_commentaires)) != 1
            or len(re.findall(r'match\s*/\s*databases\s*/', sans_commentaires)) != 1):
        raise ValueError('Règles de publication supplémentaires ou inattendues : revue manuelle nécessaire.')
    for nom in ('tutoriel_vues_uniques', 'tutoriel_annonces_lues'):
        if len(re.findall(r'match\s*/' + nom + r'\s*/', base)) != 1:
            raise ValueError('Règle existante manquante ou dupliquée : ' + nom)
    for nom in ('annuaire_mails', 'campagnes_mails', 'tutoriel_catalogue_prive', 'tutoriel_ordre_prive', 'tutoriel_decors_registre', 'diffusion_quota_prive', 'tutoriel_suppressions', 'tutoriel_decors'):
        if re.search(r'match\s*/' + nom + r'\s*/', base):
            raise ValueError('Collection déjà présente : revue manuelle nécessaire : ' + nom)
    if re.search(r'match\s*/\s*\{', base):
        raise ValueError('Règle générique existante : revue des chevauchements nécessaire.')
    insertion = '    /* Secret mail : les cinq admins seulement ; écriture dans la console. */'
    if base.count(insertion) != 1:
        raise ValueError('Point d’insertion non reconnu : revue manuelle nécessaire.')
    return base.replace(ancien,nouveau,1).replace(insertion,collections+insertion,1)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',type=Path,required=True,help='copie complète des règles actuelles confirmées')
    parser.add_argument('--sortie',type=Path,required=True,help='nouveau fichier de proposition (jamais la base)')
    args=parser.parse_args()
    if args.base.resolve()==args.sortie.resolve() or args.sortie.name=='firestore.rules':
        parser.error('Refus d’écraser la base ou firestore.rules.')
    base=args.base.read_text(encoding='utf-8')
    try:
        candidat=preparer(base)
    except ValueError as e:
        parser.error(str(e))
    args.sortie.parent.mkdir(parents=True,exist_ok=True)
    with args.sortie.open('x',encoding='utf-8') as fichier:
        fichier.write(candidat)
    print('Proposition créée, non publiée :',args.sortie)
    print('Attention : ne pas déployer avant service, migration et vérification des règles actives.')

if __name__=='__main__':
    main()
