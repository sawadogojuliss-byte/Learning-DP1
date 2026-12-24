#!/usr/bin/env python3
"""Ajouter uniquement des marqueurs explicites à des textes d'interface publics.

Ne modifie ni les données ni les scripts métier. Les textes autorisés proviennent
uniquement du dictionnaire versionné ; les modèles et scripts sont ignorés.
"""
from html.parser import HTMLParser
from pathlib import Path
import hashlib, html, json, sys

ROOT = Path(__file__).resolve().parents[2]
DICO = json.loads((ROOT / 'tools/publication/i18n/surfaces-complementaires.json').read_text(encoding='utf8'))
PAGES = ('aide','annonce','boite','devoirs','ee-ia','emploi-temps','exercices','feedback','feries','legende','onboarding-habitudes','onboarding-prenom','onboarding-objectif','onboarding-matieres','planning','pomodoro','seances','soutien','tutoriel')
VOID = set('area base br col embed hr img input link meta param source track wbr'.split())
# Les mots isolés ont un sens dépendant du titre : ne jamais les généraliser.
SCOPE = {'Tes': {'onboarding-habitudes'}, 'habitudes': {'onboarding-habitudes'}, 'Ton': {'feedback'},
         'Mes': {'exercices'}, 'Jours': {'feries'}, 'fériés': {'feries'},
         'Légende': {'legende'}, 'des couleurs': {'legende'}, 'et examens': {'devoirs'},
         'd’aide': {'aide'}, 'Ta question': {'aide'}, 'Ta suggestion': {'feedback'},
         'exercices': {'exercices'}, 'Tous': {'exercices'}, 'Faits': {'exercices'},
         'Devoirs': {'devoirs'}, 'Examens': {'devoirs'}, "Ajouter l'examen": {'devoirs'},
         'Bienvenue': {'soutien'}, 'Soutien': {'soutien'}, '& Humeur': {'soutien'},
         'Aujourd’hui': {'planning'}, 'CONCENTRATION': {'pomodoro'}, 'PAUSE COURTE': {'pomodoro'},
         'PAUSE LONGUE': {'pomodoro'}, 'Recommencer': {'pomodoro'}, 'Sons': {'pomodoro'},
         'Volume personnel': {'pomodoro'}, 'Oui, je reprends': {'pomodoro'}, 'Fermer': {'planning', 'pomodoro'}}
ATTRS = {'aria-label':'data-i18n-aria', 'title':'data-i18n-title', 'placeholder':'data-i18n-placeholder'}
def key(s): return 'extra.' + hashlib.sha256(s.encode()).hexdigest()[:12]
class Parser(HTMLParser):
 def __init__(self, source, page):
  super().__init__(convert_charrefs=True); self.source=source; self.page=page; self.stack=[]; self.nodes=[]; self.lines=[0]
  for i,c in enumerate(source):
   if c=='\n': self.lines.append(i+1)
 def pos(self):
  line,col=self.getpos(); return self.lines[line-1]+col
 def start(self,tag,attrs,closed=False):
  if self.stack: self.stack[-1]['children']=True
  node={'tag':tag,'attrs':dict(attrs),'raw':self.get_starttag_text(),'pos':self.pos(),'texts':[],'children':False,
        'excluded':any(n['tag'] in ('script','style') or 'data-i18n' in n['attrs'] for n in self.stack)}
  if tag in VOID or closed: self.nodes.append(node)
  else: self.stack.append(node)
 def handle_starttag(self,tag,attrs): self.start(tag,attrs)
 def handle_startendtag(self,tag,attrs): self.start(tag,attrs,True)
 def handle_endtag(self,tag):
  if self.stack and self.stack[-1]['tag']==tag: self.nodes.append(self.stack.pop())
 def handle_data(self,data):
  if self.stack and data.strip(): self.stack[-1]['texts'].append(' '.join(html.unescape(data).split()))
 def allowed(self,s): return s in DICO and (s not in SCOPE or self.page in SCOPE[s])
 def edits(self):
  result=[]
  for n in self.nodes:
   a=n['attrs']; tag=n['tag']; adds=[]
   if n['excluded'] or tag in ('script','style'): continue
   for attr,marker in ATTRS.items():
    if marker not in a and self.allowed(a.get(attr,'')): adds.append(f' {marker}="{key(a[attr])}"')
   # Les libellés de ces champs étaient créés par accessibilite.js en
   # français uniquement. Les expliciter permet aussi le changement de langue.
   inputs = {'nameInput': 'Ton prénom...', 'scoreValue': 'Objectif IB sur 45 points', 'menuNom': 'Ton nom complet'}
   if a.get('id') in inputs and 'aria-label' not in a and 'data-i18n-aria' not in a:
    label=inputs[a['id']]; adds.append(' aria-label="' + html.escape(label, quote=True) + '" data-i18n-aria="' + key(label) + '"')
   durations = {'preset30': 'Durée de l’exercice : 30 min', 'preset45': 'Durée de l’exercice : 45 min', 'preset60': 'Durée de l’exercice : 1h', 'preset90': 'Durée de l’exercice : 1h30'}
   actions = {'setExoDuration(30)': 'Durée de l’exercice : 30 min', 'setExoDuration(45)': 'Durée de l’exercice : 45 min', 'setExoDuration(60)': 'Durée de l’exercice : 1h', 'setExoDuration(90)': 'Durée de l’exercice : 1h30'}
   if self.page == 'exercices' and a.get('onclick') in actions and 'aria-label' not in a:
    label=actions[a['onclick']]; adds.append(' aria-label="' + html.escape(label, quote=True) + '" data-i18n-aria="' + key(label) + '"')
   # Ces deux éléments affichent un nom et un e-mail, pas des libellés fixes.
   if a.get('id') not in ('menuCompteNom', 'menuCompteDetail') and not any(k in a for k in ('data-i18n','data-i18n-first-text','data-i18n-last-text','data-i18n-fragments')):
    matches=[(i,key(s)) for i,s in enumerate(n['texts']) if self.allowed(s)]
    if matches:
     if not n['children'] and len(n['texts'])==1: adds.append(f' data-i18n="{matches[0][1]}"')
     else: adds.append(' data-i18n-fragments="' + ';'.join(str(i)+':'+k for i,k in matches) + '"')
   if adds: result.append((n['pos']+len(n['raw'])-1,''.join(adds)))
  return result

def main(site):
 total=0
 for name in PAGES:
  p=site/'pages'/f'{name}.html'
  if not p.is_file(): raise SystemExit(f'Page publique absente : {p}')
  text=p.read_text(encoding='utf8'); parser=Parser(text,name); parser.feed(text)
  edits=parser.edits()
  for pos,add in sorted(edits,reverse=True): text=text[:pos]+add+text[pos:]
  p.write_text(text,encoding='utf8');total+=len(edits)
  print(f'{name}: {len(edits)} repères')
 if total<100: raise SystemExit('Trop peu de repères : vérifier la version publique avant publication.')
if __name__=='__main__':
 if len(sys.argv)!=2: raise SystemExit('Usage : annoter-surfaces-i18n.py SITE')
 main(Path(sys.argv[1]).resolve())
