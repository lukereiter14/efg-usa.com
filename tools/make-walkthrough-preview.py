#!/usr/bin/env python3
"""Makes one file that shows the 60-second walkthrough by itself, with fonts, pictures, css and js inside it. For looking at before it goes live.
python3 tools/make-walkthrough-preview.py OUT.html   (run from the repo root)"""
import base64,re,sys
rd=lambda p:open(p,encoding='utf-8').read()
def data(p):
    kind={'jpg':'image/jpeg','woff2':'font/woff2'}[p.rsplit('.',1)[1]]
    return f'data:{kind};base64,'+base64.b64encode(open(p,'rb').read()).decode()
h=rd('how-we-work.html');a=h.index('<section class="band galv wk"');sec=h[a:h.index('</section>',a)+10]
sec=re.sub(r' (?:data-)?srcset="[^"]*" sizes="[^"]*"','',sec)
sec=re.sub(r'assets/img/[a-z0-9-]+\.jpg',lambda m:data(m[0]),sec)
css=''.join(rd(f'assets/{f}.css')+'\n' for f in ('site','motion','look','home'))
css=re.sub(r'url\((?!fonts/overpass-)[^)]*\)','none',css)                      # pictures of other sections
css=re.sub(r'url\((fonts/overpass-[^)]+)\)',lambda m:f"url({data('assets/'+m[1])})",css)+rd('assets/walkthrough.css')
js=rd('assets/walkthrough.js').replace("i.srcset = i.getAttribute('data-srcset'); ",'')
out=f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Preview: 60-second walkthrough, not live</title><style>{css}
body{{background:var(--galv)}}</style></head><body><main>{sec}</main><script>{js}</script></body></html>'''
open(sys.argv[1],'w',encoding='utf-8').write(out);print(len(out)//1024,'KB')
