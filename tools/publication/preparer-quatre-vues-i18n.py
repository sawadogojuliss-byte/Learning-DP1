from html.parser import HTMLParser
from pathlib import Path
import html,collections,sys,json,hashlib
ROOT=Path(__file__).resolve().parents[2]
if len(sys.argv) != 3: raise SystemExit('Usage: preparer-pages-i18n.py SITE SORTIE')
SITE,OUT=(Path(x).resolve() for x in sys.argv[1:])
if not SITE.is_dir() or OUT.exists() or SITE in OUT.parents: raise SystemExit('Site absent ou sortie non sûre')
OUT.mkdir(parents=True)
PUBLIC=json.loads((ROOT/'tools/publication/i18n/pages-publiques-en.json').read_text(encoding='utf-8'))
files=['devoirs.html','exercices.html','planning.html','pomodoro.html']
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
class Parser(HTMLParser):
 def __init__(self,content):
  super().__init__(convert_charrefs=False); self.content=content;self.lines=[0];self.stack=[];self.nodes=[]
  for i,c in enumerate(content):
   if c=='\n':self.lines.append(i+1)
 def pos(self):
  l,c=self.getpos();return self.lines[l-1]+c
 def handle_starttag(self,tag,attrs):
  if self.stack:self.stack[-1]['child']=True
  attrs=dict(attrs); raw=self.get_starttag_text(); n={'tag':tag,'attrs':attrs,'raw':raw,'start':self.pos(),'child':False,'text':[],'template':any(x['tag'] in ('template','script','style') for x in self.stack)}
  if tag in VOID:self.nodes.append(n)
  else:self.stack.append(n)
 def handle_startendtag(self,tag,attrs):self.handle_starttag(tag,attrs)
 def handle_data(self,data):
  if self.stack:self.stack[-1]['text'].append(data)
 def handle_entityref(self,name):
  if self.stack:self.stack[-1]['text'].append('&'+name+';')
 def handle_charref(self,name):
  if self.stack:self.stack[-1]['text'].append('&#'+name+';')
 def handle_endtag(self,tag):
  if self.stack and self.stack[-1]['tag']==tag:self.nodes.append(self.stack.pop())
 def parse(self):self.feed(self.content);return self.nodes
for f in files:
 source=(ROOT/'pages'/f).read_text(); public=(SITE/'pages'/f).read_text(); orig=Parser(source).parse(); dst=Parser(public).parse(); matches=collections.defaultdict(set)
 for n in orig:
  a=n['attrs'];text=' '.join(html.unescape(''.join(n['text'])).split());tag=n['tag']
  if not n['template'] and not n['child'] and text and 'data-i18n' in a:
   matches[('text',tag,text,a.get('value') if tag=='option' else None)].add(a['data-i18n'])
  for attr,mark in [('placeholder','data-i18n-placeholder')]:
   if not n['template'] and mark in a and attr in a:matches[(attr,tag,a[attr],None)].add(a[mark])
 edits=[]; details=[]
 for n in dst:
  a=n['attrs']; tag=n['tag'];txt=' '.join(html.unescape(''.join(n['text'])).split());adds=[]
  boutons_planning = f == 'planning.html' and tag == 'button' and (
   a.get('onclick') in {"closeAddModal()", "backToStep1()", "setStudyType('revision')", "setStudyType('exercices')", "confirmAddStudy()", "confirmAddActivity()"}
   or a.get('onclick','').startswith('pickActivityPreset('))
  if not n['template'] and not n['child'] and txt and 'data-i18n' not in a and ((not a.get('id') and tag not in {'button', 'option'}) or boutons_planning):
   v=matches.get(('text',tag,txt,a.get('value') if tag=='option' else None),set())
   if len(v)==1:
    key=next(iter(v));adds.append(' data-i18n="'+key+'"');details.append(('text',tag,txt,key))
   elif txt in PUBLIC:
    key='public.'+hashlib.sha256(txt.encode()).hexdigest()[:12];adds.append(' data-i18n="'+key+'"');details.append(('text',tag,txt,key))
  for attr,mark in [('placeholder','data-i18n-placeholder')]:
   if not n['template'] and mark not in a and attr in a:
    v=matches.get((attr,tag,a[attr],None),set())
    if len(v)==1:
     key=next(iter(v));adds.append(' '+mark+'="'+key+'"');details.append((attr,tag,a[attr],key))
  if adds:edits.append((n['start']+len(n['raw'])-1,''.join(adds)))
 for pos,val in sorted(edits,reverse=True):public=public[:pos]+val+public[pos:]
 # La fenêtre d'édition publique contient des boutons et identifiants que le
 # rapprochement automatique ignore. Annotations explicites sur feuilles uniquement.
 if f == 'planning.html':
  debut=public.index('<div id="editEventModal"'); fin=public.index('</div><!-- fin planningModal -->', debut)
  zone=public[debut:fin]
  remplacements={
   '<p class="ep-kicker">MON PLANNING</p>':'<p class="ep-kicker" data-i18n="planning.editKicker">MON PLANNING</p>',
   '<h3 id="editModalTitle">':'<h3 id="editModalTitle" data-i18n="planning.editHeading">',
   '<p>Adapte ce moment à ton emploi du temps.</p>':'<p data-i18n="planning.editIntro">Adapte ce moment à ton emploi du temps.</p>',
   'aria-label="Fermer sans enregistrer"':'aria-label="Fermer sans enregistrer" data-i18n-aria="planning.editClose"',
   '<label class="ep-label" for="editEventTitle">':'<label class="ep-label" for="editEventTitle" data-i18n="planning.editName">',
   'placeholder="Nom de l’activité"':'placeholder="Nom de l’activité" data-i18n-placeholder="planning.editName"',
   '<span class="ep-label">Durée</span>':'<span class="ep-label" data-i18n="planning.editDuration">Durée</span>',
   'aria-label="Réduire la durée de 15 minutes"':'aria-label="Réduire la durée de 15 minutes" data-i18n-aria="planning.editReduce"',
   'aria-label="Augmenter la durée de 15 minutes"':'aria-label="Augmenter la durée de 15 minutes" data-i18n-aria="planning.editIncrease"',
   'id="editCascadeInfo" class="ep-info"':'id="editCascadeInfo" class="ep-info" data-i18n="planning.editInfo"',
   'id="editSaveButton" class="ep-save"':'id="editSaveButton" class="ep-save" data-i18n="planning.editSave"',
   'class="ep-delete" onclick="deleteEditedEvent()"':'class="ep-delete" onclick="deleteEditedEvent()" data-i18n="planning.editDelete"',
   'class="ep-cancel" onclick="closeEditModal()"':'class="ep-cancel" onclick="closeEditModal()" data-i18n="planning.editCancel"'
  }
  for ancien,nouveau in remplacements.items():
   if zone.count(ancien)!=1:raise SystemExit('Fenêtre d’édition publique inattendue : '+ancien)
   zone=zone.replace(ancien,nouveau,1)
  public=public[:debut]+zone+public[fin:]
 (OUT/f).write_text(public)
 print(f, len(details))
