#!/usr/bin/env python3
"""Entoure certains fragments statiques mêlés à des éléments de présentation."""
from html.parser import HTMLParser
from pathlib import Path
import hashlib, html, json
root = Path(__file__).resolve().parents[2]
translations = json.loads((root / 'tools/i18n/onboarding-static.json').read_text(encoding='utf8'))
selected = {
 'conditions.html': ['Pour une question :'],
 'confidentialite.html': ['Pour une question sur ces informations :'],
 'accueil.html': ["Transforme ta façon de", "L'outil de planification intelligent conçu spécialement pour les", '. Organise, planifie et réussis.', 'Avant vs Après', 'Comment ça', 'Tout ce dont tu as', '© 2026 Studyplan. Tous droits réservés. ·'],
 'annonce.html': ['Des nouvelles,', 'au bon moment.'],
 'boite.html': ['Tes retours,', 'en lumière.', 'Chaque question,', 'une réponse.', 'Une semaine,', 'à la fois.'],
 'devoirs.html': ["Photographie (ou colle le texte de) l'emploi du temps de tes devoirs : les heures de composition entrent dans", ", et des heures de révision se posent dans les moments où tu n'es pas en cours.", "Ajoute les dates et les heures de tes examens dès que tu les connais. Les révisions commencent au plus tôt", '. Pendant la semaine qui précède, ton planning ne contient plus que des', "sur les matières à examiner — plus de CAS, ni mémoire, ni évaluation interne. La semaine des épreuves, chaque examen apparaît à son heure, avec quelques révisions pour ce qui reste à composer :", '. Après la dernière épreuve, ton planning redevient normal tout seul.'],
 'legende.html': ['Légende des couleurs'],
 'onboarding-activites.html': ['Les activités ne peuvent pas être programmées pendant les heures de cours (8h00 - 16h25, lundi au vendredi).'],
 'onboarding-matieres.html': ['Matières'],
 'onboarding-moto.html': ['Heure de départ le matin', '📋 Préparation dès', 'Durée du trajet aller', "Heure de départ de l'école", 'Durée du trajet retour'],
 'onboarding-voiture.html': ['Heure de départ le matin', '📋 Préparation dès', 'Durée du trajet aller', 'Durée du trajet retour'],
 'planning.html': ['les activités suivantes seront décalées en conséquence.'],
 'pomodoro.html': ['Choisi :', 'Afficher une notification à la fin', '(fonction bêta)', 'Lancer automatiquement la phase suivante', '(concentration puis pauses)']
}
void = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
class Parser(HTMLParser):
 def __init__(self, source, allowed):
  super().__init__(convert_charrefs=False); self.source=source; self.allowed=set(allowed); self.stack=[]; self.edits=[]; self.lines=[0]
  for i,c in enumerate(source):
   if c=='\n':self.lines.append(i+1)
 def pos(self):
  line,col=self.getpos();return self.lines[line-1]+col
 def handle_starttag(self,tag,attrs):
  if tag not in void:self.stack.append((tag,dict(attrs)))
 def handle_startendtag(self,tag,attrs):pass
 def handle_endtag(self,tag):
  if self.stack and self.stack[-1][0]==tag:self.stack.pop()
 def handle_data(self,data):
  text=' '.join(html.unescape(data).split())
  if not self.stack or self.stack[-1][1].get('data-i18n') or text not in self.allowed or text not in translations:return
  if self.stack[-1][0] not in {'div','label','p','span','h1','h2','h3','em'}:return
  begin=len(data)-len(data.lstrip()); end=len(data.rstrip())
  if begin>=end:return
  key='static.'+hashlib.sha256(text.encode()).hexdigest()[:12]
  self.edits.append((self.pos()+begin, self.pos()+end, '<span data-i18n="'+key+'">'+data[begin:end]+'</span>'))
for name,allowed in selected.items():
 path=(root/name) if name in {'conditions.html','confidentialite.html'} else (root/'pages'/name)
 with path.open(encoding='utf8',newline='') as f:source=f.read()
 p=Parser(source,allowed);p.feed(source)
 for a,b,value in reversed(p.edits):source=source[:a]+value+source[b:]
 if p.edits:
  with path.open('w',encoding='utf8',newline='') as f:f.write(source)
 print(name,len(p.edits))
