from html.parser import HTMLParser
from pathlib import Path
import html,collections,sys,json,hashlib
ROOT=Path(__file__).resolve().parents[2]
if len(sys.argv) != 3: raise SystemExit('Usage: preparer-pages-i18n.py SITE SORTIE')
SITE,OUT=(Path(x).resolve() for x in sys.argv[1:])
if not SITE.is_dir() or OUT.exists() or SITE in OUT.parents: raise SystemExit('Site absent ou sortie non sûre')
OUT.mkdir(parents=True)
PUBLIC=json.loads((ROOT/'tools/publication/i18n/pages-publiques-en.json').read_text(encoding='utf-8'))
files=['aide.html','annonce.html','boite.html','ee-ia.html','feedback.html','feries.html','legende.html','soutien.html','tutoriel.html','emploi-temps.html']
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
  for attr,mark in [('placeholder','data-i18n-placeholder'),('aria-label','data-i18n-aria'),('title','data-i18n-title')]:
   if not n['template'] and mark in a and attr in a:matches[(attr,tag,a[attr],None)].add(a[mark])
 edits=[]; details=[]
 for n in dst:
  a=n['attrs']; tag=n['tag'];txt=' '.join(html.unescape(''.join(n['text'])).split());adds=[]
  if not n['template'] and not n['child'] and txt and 'data-i18n' not in a and a.get('id') not in {'emploiAjouterBouton'}:
   v=matches.get(('text',tag,txt,a.get('value') if tag=='option' else None),set())
   if len(v)==1:
    key=next(iter(v));adds.append(' data-i18n="'+key+'"');details.append(('text',tag,txt,key))
   elif txt in PUBLIC:
    key='public.'+hashlib.sha256(txt.encode()).hexdigest()[:12];adds.append(' data-i18n="'+key+'"');details.append(('text',tag,txt,key))
  for attr,mark in [('placeholder','data-i18n-placeholder'),('aria-label','data-i18n-aria'),('title','data-i18n-title')]:
   if not n['template'] and mark not in a and attr in a:
    v=matches.get((attr,tag,a[attr],None),set())
    if len(v)==1:
     key=next(iter(v));adds.append(' '+mark+'="'+key+'"');details.append((attr,tag,a[attr],key))
  if adds:edits.append((n['start']+len(n['raw'])-1,''.join(adds)))
 for pos,val in sorted(edits,reverse=True):public=public[:pos]+val+public[pos:]
 if f == 'emploi-temps.html':
  debut=public.index('<div class="context-modal routine-page"'); fin=public.index('<template id="emploiAncienModele">',debut)
  zone=public[debut:fin]
  remplacements={
   '<p class="routine-eyebrow"><span></span> TON ESPACE D’ORGANISATION</p>':'<p class="routine-eyebrow" data-i18n-last-text="school.eyebrow"><span></span> TON ESPACE D’ORGANISATION</p>',
   '<h1>Emploi <em>du temps</em></h1>':'<h1 data-i18n-first-text="school.heroStart">Emploi <em data-i18n="school.heroEnd">du temps</em></h1>',
   '<span>01 · TES COURS</span>':'<span data-i18n="school.section">01 · TES COURS</span>',
   '<p class="routine-footer"><span aria-hidden="true">✦</span> Ensemble, un pas à la fois.</p>':'<p class="routine-footer" data-i18n-last-text="school.footer"><span aria-hidden="true">✦</span> Ensemble, un pas à la fois.</p>',
   '<p class="routine-copy">':'<p class="routine-copy" data-i18n="school.importIntro">',
   '<p class="routine-disclaimer">':'<p class="routine-disclaimer" data-i18n="school.importInfo">',
   '<option value="">Choisir un jour</option>':'<option value="" data-i18n="school.chooseDay">Choisir un jour</option>',
   '<strong>Chevauchement de cours</strong>':'<strong data-i18n="school.classOverlap">Chevauchement de cours</strong>',
   'aria-label="Choisir le document de l’emploi du temps"':'aria-label="Choisir le document de l’emploi du temps" data-i18n-aria="school.chooseFile"',
   'placeholder="Ex. : Maths AA"':'placeholder="Ex. : Maths AA" data-i18n-placeholder="school.classExample"'
  }
  for ancien,nouveau in remplacements.items():
   if zone.count(ancien)!=1:raise SystemExit('Emploi public inattendu : '+ancien)
   zone=zone.replace(ancien,nouveau,1)
  public=public[:debut]+zone+public[fin:]
 (OUT/f).write_text(public)
 print(f, len(details))
