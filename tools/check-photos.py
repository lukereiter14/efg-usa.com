#!/usr/bin/env python3
"""Fails if any photograph appears twice on the site (same file, or two files that look the same), or a referenced image is missing.
Run from the repo root before every release: python3 tools/check-photos.py   (needs Pillow for the look-alike check)"""
import re,glob,os,sys
SKIP=('luke-reiter','resolve-','logo','efg-','qr')          # portrait, marks and the QR code
stem=lambda p:re.sub(r'-\d+(?=\.jpg$)','',os.path.basename(p))
used={};bad=0
for f in sorted(glob.glob('*.html')):
    t=open(f,encoding='utf-8').read()
    for tag in re.findall(r'<img[^>]*>',t):
        for p in set(re.findall(r'assets/[^"\s,]+\.(?:jpg|jpeg|png|webp)',tag)):
            if not os.path.exists(p): print('MISSING FILE',p,f);bad+=1
        m=re.search(r'src="/?(assets/img/[^"?]+\.jpg)(?:\?[^"]*)?"',tag)
        if m and not os.path.basename(m[1]).startswith(SKIP): used.setdefault(stem(m[1]),[]).append((f,m[1]))
for s,fs in used.items():
    if len(fs)>1: print('REPEATED PHOTO',s,[x[0] for x in fs]);bad+=1
# the same stock photo under two names, cut differently: read the credits in PHOTO-SOURCES.md for the photos in use
src={}
for line in open('assets/img/PHOTO-SOURCES.md',encoding='utf-8'):
    m=re.match(r'- ([a-z0-9-]+)\b[^:]*: *(.*)',line)
    if not m: continue
    i=re.search(r'photo-(\d{10,}-[0-9a-f]+)|\b(\d{5,9})\b',m[2])
    if i: src[m[1]]=i[1] or i[2]               # a later line replaces an earlier one
seen={}
for s in used:
    k=s.rsplit('.',1)[0]
    if k in src: seen.setdefault(src[k],[]).append(k)
for i,ss in seen.items():
    if len(ss)>1: print('SAME SOURCE PHOTO',i,ss);bad+=1
try:
    from PIL import Image
    def h(p):
        a=list(Image.open(p).convert('L').resize((9,16)).getdata());return [a[r*9+c]>a[r*9+c+1] for r in range(16) for c in range(8)]
    H=[(s,h(fs[0][1])) for s,fs in used.items()]
    for i,(a,x) in enumerate(H):
        for b,y in H[i+1:]:
            if sum(p!=q for p,q in zip(x,y))<20: print('LOOKS THE SAME',a,b);bad+=1
except ImportError: print('Pillow missing: look-alike check skipped')
print('photos in use:',len(used),'| problems:',bad)
sys.exit(1 if bad else 0)
