#!/usr/bin/env python3
"""Right-sized, well compressed copies of the photos the pages use, and the srcset and sizes that pick them.
Run from the repo root after a photo is added or cut again:   python3 tools/make-photos.py          (needs Pillow, opencv and numpy)
                                                              python3 tools/make-photos.py --check  (exits 1 if a page or a copy is behind)
The largest jpg of a photo is the master and is never touched. Each copy is a WebP cut from it at the lowest quality that still measures like
the master at that size (SSIM), so a busy photo gets more bytes than a plain one. Never over 190 KB up to 1500 wide (340 KB for the few wider ones, which only large screens load),
and never bigger than the master. The jpg in src is for a browser too old for WebP: one that knows srcset picks a
WebP all the same, so assets/site.js takes srcset off a photo that failed. Every page with a photo needs site.js.
A copy is made again when its master changes (assets/img/copies.json holds what each was cut from). A master cut again under the same name: raise its V here."""
import glob, hashlib, io, json, os, re, sys
IMG = 'assets/img/'; BOOK = IMG + 'copies.json'; CHECK = '--check' in sys.argv
GOAL = .94; STEPS = [44, 50, 56, 62, 68, 74]; MOST = 190 * 1024; WIDEST = 340 * 1024
V = {'b-excavator-rgn': 2, 'trailer-hotshot': 2, 'home-container': 2, 'b-open-deck': 2, 'b-dump-trailer': 2, 'home-scraper': 2, 'h-send-a-load': 3, 'h-forwarders': 5, 'h-truck-bodies-trailers': 3, 'h-conveyors-material-handling': 4}   # stem -> number, for a copy whose picture changed under the same address
# how wide a photo is drawn, by the kind of place it sits in: name start, sizes. Measured at 390 to 2560 with tools/page-weight.js. First match wins.
SIZES = [('guide-', '(max-width:899px) 100vw, 64vw'), ('lead-tanks-shell', '(max-width:899px) 100vw, 53vw'), ('lead-tanks-road', '(max-width:899px) 100vw, 68vw'), ('lead-containers-corner', '(max-width:899px) 100vw, 53vw'), ('lead-containers-row', '(max-width:899px) 100vw, 68vw'), ('equipment-rig', '100vw'), ('trailer-flatbed', '100vw'), ('trailer-', '(max-width:899px) 100vw, 68vw'), ('b-excavator-rgn', '(max-width:899px) 100vw, 68vw'), ('lead-pipe-bundle', '100vw'), ('lead-pipe-tube', '(max-width:899px) 100vw, 44vw'), ('lead-farm-', '(max-width:899px) 100vw, 52vw'), ('lead-farm-planter', '(max-width:899px) 100vw, 68vw'), ('lead-machinery-', '(max-width:899px) 100vw, 53vw'), ('lead-precast-pipe', '(max-width:899px) 100vw, 46vw'), ('lead-precast-yard', '(max-width:599px) 100vw, (max-width:999px) and (max-height:599px) 58vw, (max-width:899px) 100vw, 55vw'), ('lead-construction-', '(max-width:899px) 100vw, 52vw'), ('lead-construction-lowboy', '(max-width:899px) 100vw, 68vw'), ('lead-building-forklift', '(max-width:899px) 100vw, 52vw'), ('lead-building-site', '(max-width:599px) 100vw, (max-width:999px) and (max-height:599px) 58vw, (max-width:899px) 100vw, 68vw'), ('lead-lumber-truck', '(max-width:899px) 100vw, 52vw'), ('lead-steel-beams', '(max-width:899px) 100vw, 68vw'), ('b-lumber', '(max-width:899px) 100vw, 72vw'), ('lead-lumber-line', '(max-width:899px) 100vw, 60vw'), 
         ('b-open-deck', '100vw'), ('b-dump-trailer', '(max-width:900px) 100vw, 55vw'),
         ('b-coil-plant', '(max-width:899px) 125vw, 75vw'), ('b-lowboy', '(max-width:900px) 100vw, 63vw'),
         ('b-heavy-blade', '(max-width:599px) 100vw, (max-width:999px) and (max-height:599px) 58vw, (max-width:899px) 100vw, 68vw'), ('b-heavy-', '100vw'), ('b-grand-rapids', '(max-width:700px) 50vw, (max-width:1000px) 46vw, 32vw'), 
         ('b-crusher', '(max-width:900px) 100vw, 47vw'), ('b-boats', '(max-width:900px) 100vw, 47vw'), ('b-block', '(max-width:900px) 100vw, 47vw'), ('b-conveyor', '(max-width:900px) 100vw, 78vw'), ('b-timber', '(max-width:900px) 100vw, 47vw'), ('b-cooling', '(max-width:900px) 100vw, 47vw'), ('b-modular', '(max-width:900px) 100vw, 78vw'), ('b-nursery', '(max-width:900px) 100vw, 47vw'), ('b-playground', '(max-width:900px) 100vw, 47vw'), ('b-solar', '(max-width:900px) 100vw, 78vw'), ('b-pole', '(max-width:900px) 100vw, 47vw'), ('b-tower', '(max-width:900px) 100vw, 78vw'),
         ('b-transformers', '(max-width:900px) 100vw, 78vw'), 
         ('h-bids', '(max-width:900px) 100vw, 55vw'), 
         ('b-scaffold', '(max-width:900px) 100vw, 47vw'),
         ('b-loader-lowboy', '(max-width:900px) 100vw, 54vw'),
         ('b-', '(max-width:900px) 100vw, 93vw'),
         ('home-scraper', '100vw'), ('home-tank-truck', '100vw'), ('home-lumber-truck', '(max-width:700px) 100vw, 61vw'), ('home-building-site', '(max-width:700px) 100vw, 54vw'), ('home-farm', '(max-width:700px) 100vw, 38vw'), ('home-container', '(max-width:700px) 100vw, 30vw'),
         ('luke-reiter', None), ('h-send-a-load', '(max-width:900px) 100vw, 37vw'), ('h-approved-vendor', '(max-width:880px) 1px, 38vw'), ('h-technology', '(max-width:900px) 120vw, 60vw'),
         ('h-', '(max-width:900px) 100vw, 64vw'), ('p-lumber', '(max-width:900px) 100vw, 64vw'),
         ('s-precast', '(max-width:900px) 100vw, 90vw'), ('s-', '(max-width:900px) 100vw, 77vw'),
         ('u-steel2', '(max-width:900px) 120vw, 89vw'), ('u-pipe2', '(max-width:900px) 120vw, 89vw'), ('u-', '(max-width:900px) 120vw, 107vw'), ('heavy2b', '(max-width:900px) 120vw, 105vw'), 
         ('w-crane-site', '(max-width:900px) 100vw, 50vw'), ('w-red-conventional', '(max-width:900px) 100vw, 54vw'),
         ('i-container-office', '(max-width:700px) 112px, 28vw'), ('i-hvac-units', '(max-width:700px) 112px, 32vw'), ('i-playground', '(max-width:700px) 112px, 38vw'), ('i-substation', '(max-width:700px) 112px, 28vw'), ('i-truck-body', '(max-width:700px) 112px, 24vw'), ('i-conveyors', '(max-width:700px) 112px, 39vw'), ('i-excavator', '(max-width:700px) 112px, 39vw'),
         ('i-machinery', '(max-width:700px) 112px, 44vw'), ('i-pole-line', '(max-width:700px) 112px, 17vw'), ('i-scaffold', '(max-width:700px) 112px, 38vw'), ('i-crusher', '(max-width:700px) 112px, 32vw'), ('i-modular', '(max-width:700px) 112px, 32vw'), ('i-nursery', '(max-width:700px) 112px, 18vw'), ('i-precast', '(max-width:700px) 112px, 46vw'),
         ('i-vessels', '(max-width:700px) 112px, 21vw'), ('i-joists', '(max-width:700px) 112px, 47vw'), ('i-lumber', '(max-width:700px) 112px, 49vw'), ('i-timber', '(max-width:700px) 112px, 34vw'), ('i-boats', '(max-width:700px) 112px, 37vw'), ('i-brick', '(max-width:700px) 112px, 33vw'), ('i-solar', '(max-width:700px) 112px, 48vw'),
         ('i-steel', '(max-width:700px) 112px, 46vw'), ('i-farm', '(max-width:700px) 112px, 54vw'), ('i-pipe', '(max-width:700px) 112px, 47vw'), ('i-rail', '(max-width:700px) 112px, 59vw'), ('i-wind', '(max-width:700px) 112px, 46vw'),
         ('vendor-flatbed', '(max-width:899px) 100vw, 68vw'),
         ('i-', '(max-width:700px) 112px, 47vw'), ('', '100vw')]
LUKE = {'who-we-are.html': '(max-width:700px) 50vw, (max-width:1000px) 46vw, 32vw'}

def stem(p): return re.sub(r'-\d+(?=\.jpg$)', '', os.path.basename(p))[:-4]
def widths(full):
    ladder = [280, 480, 720] if full <= 720 else [320, 480, 640, 1000] if full <= 1000 else [480, 800, 1100, 1500]
    return [w for w in ladder if w < full * .85] + [full]

def main():
    from PIL import Image
    import numpy as np, cv2
    masters = {}
    for f in glob.glob(IMG + '*.jpg'):
        w = Image.open(f).size; s = stem(f)
        if s not in masters or w[0] > masters[s][1][0]: masters[s] = (f, w)
    def ssim(a, b):
        a, b = a.astype(np.float32), b.astype(np.float32); g = lambda x: cv2.GaussianBlur(x, (11, 11), 1.5)
        ma, mb = g(a), g(b); va, vb, c = g(a * a) - ma * ma, g(b * b) - mb * mb, g(a * b) - ma * mb
        return float((((2 * ma * mb + 6.5025) * (2 * c + 58.5225)) / ((ma * ma + mb * mb + 6.5025) * (va + vb + 58.5225))).mean())
    grey = lambda im: np.asarray(im.convert('L'))
    book = json.load(open(BOOK)) if os.path.exists(BOOK) else {}; behind = 0; used = set(); cv2.setNumThreads(1)
    def copy(s, w):
        nonlocal behind
        m, size = masters[s]; name = '%s-%d.webp' % (s, w); used.add(name); key = hashlib.sha1(open(m, 'rb').read()).hexdigest()[:12]
        if book.get(name, [0])[0] == key and os.path.exists(IMG + name): return
        if CHECK: print('BEHIND', name); behind += 1; return
        im = Image.open(m).convert('RGB')
        if w < size[0]: im = im.resize((w, round(size[1] * w / size[0])), Image.LANCZOS)
        g = grey(im)
        def enc(q):
            b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=4, use_sharp_yuv=True); b = b.getvalue(); return b, q, ssim(g, grey(Image.open(io.BytesIO(b)).convert('RGB')))
        most = min(MOST if w <= 1500 else WIDEST, os.path.getsize(m) * .9)
        lo, hi, best = 0, len(STEPS) - 1, None
        while lo <= hi:
            n = (lo + hi) // 2; e = enc(STEPS[n])
            if e[2] >= GOAL and len(e[0]) <= most or n == 0: best = e
            if e[2] >= GOAL or len(e[0]) > most: hi = n - 1
            else: best = e; lo = n + 1
        q = best[1]
        while len(best[0]) > most and q > 14: q -= 2; best = enc(q)
        open(IMG + name, 'wb').write(best[0]); book[name] = [key, best[1], round(best[2], 3)]
    def address(s, w): return IMG + '%s-%d.webp%s' % (s, w, '?v=%d' % V[s] if s in V else '')
    def fallback(s, src):
        have = sorted((Image.open(f).size[0], f) for f in glob.glob(IMG + s + '*.jpg') if stem(f) == s)
        f = next((f for w, f in have if w >= 640 and w <= 1200), None) or masters[s][0]
        v = re.search(r'\?v=\d+', src); return f + (v[0] if v else '')
    for page in sorted(glob.glob('*.html')):
        old = open(page, encoding='utf-8').read()
        def fix(m):
            tag = m[0]; src = re.search(r' src="(assets/img/[^"]+\.jpg(?:\?v=\d+)?)"', tag)
            if not src or re.search(r'/(fp|t|home-flatbed|efg-portal|sheet)-', src[1]): return tag                     # not one of ours, or one of the four on Home (fp-) or a page opening (t-) or a picture of the portal (efg-portal-), whose copies are cut by hand: PHOTO-SOURCES.md
            s = stem(src[1].split('?')[0])
            full = masters[s][1][0]
            for w in widths(full): copy(s, w)
            if any('%s-%d.webp' % (s, w) not in book for w in widths(full)): return tag
            size = LUKE.get(page) if s == 'luke-reiter' else next(z for n, z in SIZES if s.startswith(n))
            tag = re.sub(r' (srcset|sizes)="[^"]*"', '', tag)
            return tag.replace(src[0], ' src="%s" srcset="%s" sizes="%s"' % (fallback(s, src[1]), ', '.join('%s %dw' % (address(s, w), w) for w in widths(full)), size))
        new = re.sub(r'<img [^>]*>', fix, old)
        if new != old:
            if CHECK: print('BEHIND', page); behind += 1
            else: open(page, 'w', encoding='utf-8').write(new); print('wrote', page)
    if CHECK: sys.exit(1 if behind else 0)
    for n in [n for n in book if n not in used]:     # a photo no page uses any more
        book.pop(n); os.path.exists(IMG + n) and os.remove(IMG + n)
    json.dump(book, open(BOOK, 'w'), indent=0, sort_keys=True); open(BOOK, 'a').write('\n')
    print(len(used), 'copies,', sum(os.path.getsize(IMG + n) for n in used) // 1024, 'KB on disk; lowest measure', min((v[2], k) for k, v in book.items()))
main()
