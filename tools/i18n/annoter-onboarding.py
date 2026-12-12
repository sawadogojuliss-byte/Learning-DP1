#!/usr/bin/env python3
"""Marque uniquement les textes statiques de fragments choisis, jamais les valeurs utilisateur."""
import hashlib
import html
import json
from html.parser import HTMLParser
from pathlib import Path

root = Path(__file__).resolve().parents[2]
translations = json.loads((root / 'tools/i18n/onboarding-static.json').read_text(encoding='utf8'))
files = sorted((root / 'pages').glob('*.html')) + [root / 'conditions.html', root / 'confidentialite.html']
void = {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
class Parser(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.lines = [0]
        for i, c in enumerate(source):
            if c == '\n': self.lines.append(i + 1)
        self.stack = []
        self.edits = []
    def pos(self):
        line, col = self.getpos()
        return self.lines[line - 1] + col
    def handle_starttag(self, tag, attrs):
        if self.stack: self.stack[-1]['child'] = True
        raw = self.get_starttag_text()
        attrs = dict(attrs)
        additions = []
        for original, marker in [('placeholder', 'data-i18n-placeholder'), ('aria-label', 'data-i18n-aria'), ('title', 'data-i18n-title')]:
            text = attrs.get(original)
            if text in translations and marker not in attrs:
                key = 'static.' + hashlib.sha256(text.encode()).hexdigest()[:12]
                additions.append(f' {marker}="{key}"')
        if additions:
            self.edits.append((self.pos() + len(raw) - 1, ''.join(additions)))
        if tag not in void:
            self.stack.append({'tag': tag, 'start': self.pos(), 'raw': raw, 'attrs': attrs, 'child': False, 'text': []})
    def handle_startendtag(self, tag, attrs):
        if self.stack: self.stack[-1]['child'] = True
    def handle_data(self, data):
        if self.stack: self.stack[-1]['text'].append(data)
    def handle_entityref(self, name):
        if self.stack: self.stack[-1]['text'].append('&' + name + ';')
    def handle_charref(self, name):
        if self.stack: self.stack[-1]['text'].append('&#' + name + ';')
    def handle_endtag(self, tag):
        if not self.stack or self.stack[-1]['tag'] != tag: return
        el = self.stack.pop()
        text = ' '.join(html.unescape(''.join(el['text'])).split())
        if (not el['child'] and text in translations and el['tag'] in {'p','span','button','h1','h2','h3','h4','label','div','small','strong','a','li','option','title'}
            and (el['tag'] != 'option' or 'value' in el['attrs']) and 'data-i18n' not in el['attrs'] and el['attrs'].get('id') not in {'subjectsSubtitle', 'validationMsg'}):
            key = 'static.' + hashlib.sha256(text.encode()).hexdigest()[:12]
            start = el['start'] + len(el['raw']) - 1
            self.edits.append((start, f' data-i18n="{key}"'))

used = set()
for path in files:
    with path.open(encoding='utf8', newline='') as f: source = f.read()
    p = Parser(source); p.feed(source)
    for offset, value in reversed(p.edits): source = source[:offset] + value + source[offset:]
    if p.edits:
        with path.open('w', encoding='utf8', newline='') as f: f.write(source)
        used.update(value.split('"')[1] for _, value in p.edits)
    print(f'{path.relative_to(root)}: {len(p.edits)}')
# Deterministic catalogue: include all entries, including already annotated ones on reruns.
entries = [(f'static.{hashlib.sha256(fr.encode()).hexdigest()[:12]}', fr, en) for fr, en in translations.items()]
out = '    // Textes statiques explicitement marqués dans les vues.\n'
for lang, i in [('fr', 1), ('en', 2)]:
    out += f'    Object.assign(DICTIONNAIRES.{lang}, ' + json.dumps({e[0]:e[i] for e in entries}, ensure_ascii=False, indent=8) + ');\n'
path = root / 'js/pages/i18n.js'; source = path.read_text(encoding='utf8')
start = '    // Textes statiques explicitement marqués dans les vues.\n'
end = '    function langue() {'
if start in source: source = source[:source.index(start)] + source[source.index(end, source.index(start)):]
source = source.replace(end, out + end, 1)
path.write_text(source, encoding='utf8')
