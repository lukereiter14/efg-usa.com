#!/usr/bin/env python3
"""Fails if any photograph is used on more than one page head, or a referenced image is missing.
Run from the repo root before every release: python3 tools/check-photos.py"""
import re,glob,os,sys
css=open('assets/site.css').read()
def last_rule(sel_re):
    ms=[m for m in re.finditer(sel_re+r'\{[^}]*--ph:url\((img/[^)]+)\)',css)]
    return ms[-1].group(1) if ms else None
def stem(p): return re.sub(r'-\d+(\.jpg)$','',os.path.basename(p))
used={}
bad=0
for f in sorted(glob.glob('*.html')):
    t=open(f).read()
    if f=='index.html':
        ms=re.findall(r'\.hero\{background-image:url\((img/[^)]+)\)',css)
        p=ms[-1] if ms else None
        if p: used.setdefault(stem(p),[]).append(f)
        continue
    m=re.search(r'<section[^>]*\bphd\b[^>]*>',t)
    if not m or re.search(r'\bbare\b',m.group(0)): continue
    k=re.search(r'data-photo="([a-z0-9]+)"',m.group(0))
    if not k: continue
    p=last_rule(r'\.phd\[data-photo='+k.group(1)+r'\]')
    if not p: print('NO PHOTO RULE',f,k.group(1));bad+=1;continue
    if not os.path.exists('assets/'+p): print('MISSING FILE',p,f);bad+=1
    used.setdefault(stem(p),[]).append(f)
for s,fs in used.items():
    if len(fs)>1: print('REPEATED PHOTO',s,fs);bad+=1
print('photos in use:',len(used),'| problems:',bad)
sys.exit(1 if bad else 0)
