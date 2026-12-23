#!/usr/bin/env python3
"""One-time roll-out (Dec 23) of the photo split, spec strip and securement strip to the industry and trailer pages,
and the cut of wording repeated between pages. A page that already has the sections is left alone.
Run from the repo root: python3 tools/roll-sections.py"""
import re,glob,html,json,collections,os
TRAILER={'flatbed','step-deck','conestoga','hotshot','rgn'}
IND=[f for f in sorted(glob.glob('*-freight.html')) if f[:-13] not in TRAILER]
ALT={
'aggregates-crushing-equipment':'A mine haul truck chassis riding on a multi-axle trailer',
'agricultural-equipment':'A combine being loaded onto a truck by ramps',
'boats-marine':'A boat sitting on a transport cradle beside the water',
'brick-block-pavers':'Banded stacks of pavers in a yard',
'building-materials':'Roof trusses seen from below against a blue sky',
'containers-storage-units':'A storage container being set onto a trailer by crane',
'conveyors-material-handling':'Roller conveyor sections in a warehouse',
'crane-mats-timber':'Stacked square timbers, end on',
'equipment-rental':'An excavator on a lowbed trailer crossing an intersection',
'formwork-scaffold':'A yard of stacked formwork with a truck loading',
'guardrail-highway-products':'Concrete barrier along a highway',
'hvac-rooftop-units':'Rooftop cooling units with their fans and pipework',
'lumber':'Stacks of square cut lumber, end on',
'machinery':'A roll forming machine line',
'nursery-landscape':'Young trees in pots outside a nursery greenhouse',
'pipe-tube':'Steel pipe stacked in tiers, end on',
'playground-site-furnishings':'Aluminum bleacher rows and handrails',
'precast':'Long precast concrete beams riding on trucks',
'solar-racking':'A truck on the access road of a solar field',
'steel-metals':'A tied bundle of reinforcing bar',
'tanks-vessels':'A large pressure vessel moving as an oversize load on the highway',
'transformers-electrical':'High voltage equipment at a substation',
'truck-bodies-trailers':'Truck cabs and beds stacked on a trailer',
'utility-poles-towers':'Line crew working on a utility pole',
'wind-energy':'A wind tower section on a multi-axle trailer',
}
read=lambda f:open(f,encoding='utf-8').read()
def section(t,sid):
    m=re.search(r'<section [^>]*id="%s">.*?</section>\n'%re.escape(sid),t,re.S);return m
def sub_section(t,sid,fn):
    m=section(t,sid);assert m,sid
    return t[:m.start()]+fn(m.group(0))+t[m.end():]
PT=re.compile(r'<div class="pt">(?:<p class="icite">(.*?)</p>)?<h3>(.*?)</h3><p>(.*?)</p></div>',re.S)
LI=re.compile(r'<li><b>(.*?)</b><span>(.*?)</span></li>',re.S)
# what recurs on three pages or more is boilerplate
count=collections.Counter()
for f in IND:
    t=read(f)
    for _,h,p in PT.findall(t): count[p]+=1;count['h:'+h]+=1
    for b,s in LI.findall(t): count[s]+=1
GENERIC=('Wider than 8\'6" means permits.','Height is set by each state.','Weight is added up for the whole truck.')

def strip_cards(body,slug):
    rows={}
    for m in re.finditer(r'<th role="rowheader" scope="row"><a href="([^"]+)">(.*?)</a></th>(.*?)</tr>',body,re.S):
        rows[m[1]]=(m[2],dict(re.findall(r'data-k="([^"]+)"[^>]*>(.*?)</td>',m[3])))
    SIZE={'flatbed':("48' or 53'","8'6\""),'step-deck':("37' lower, 11' upper","10'"),'rgn':("29' well","11'6\""),'conestoga':("48' or 53'","8'"),'hotshot':("30' to 40'","10'")}
    for k,(a,b) in SIZE.items():
        rows.setdefault(k+'-freight.html',({'rgn':'RGN','step-deck':'Step deck'}.get(k,k.capitalize()),{'Deck length':a,'Freight height':b}))
    listed=set(re.findall(r'<a href="([^"#]+)',body))
    why={h:(w,n) for h,w,n in re.findall(r'<a href="([^"#]+)[^"]*"[^>]*><span>(.*?)</span><b>(.*?)</b></a>',body)}
    cards=[]
    for href in list(why)+[h for h in rows if h not in why and h in listed]:
        name=rows[href][0] if href in rows else why[href][1]
        w=why.get(href,('',''))[0];d=rows.get(href,(None,None))[1]
        dl=''
        if d: dl=('<dl><div><dt>Deck</dt><dd>%s</dd></div><div><dt>Fits</dt><dd>%s tall</dd></div></dl>'
                  %(d['Deck length'],d['Freight height']))
        cards.append('<li><h3><a href="%s">%s</a></h3>%s%s</li>'%(href,name,'<p>%s</p>'%w if w else '',dl))
    return cards

def industry(f):
    slug=f[:-13];p=slug+'-freight';t=read(f)
    if 'class="sstrip"' in t: return
    noun=re.search(r'aria-current="page">(.*?) freight</li>',t)[1]
    low=noun if noun.startswith('HVAC') else noun[0].lower()+noun[1:]
    rule=re.search(r'<dt>Rule</dt><dd>(.*?)</dd>',t)
    # what moves: the trailer table becomes the spec strip
    m=section(t,p+'-what-moves');sec=m.group(0)
    a=sec.index('<h3 class="ish">The trailers, and why</h3>')
    b=sec.index('</p>',sec.index('<p class="fine caveat">',a))+4
    cards=strip_cards(sec[a:b],slug)
    strip=('<section class="sstrip" id="%s-trailers">\n  <div class="pad"><div class="in">\n    <div class="label">Trailer and size</div>\n'
           '    <h2 class="big">Trailers for %s.</h2>\n    <ul class="scards">%s</ul>\n%s  </div></div>\n</section>\n')%(
        p,low,''.join(cards),('    <p class="ssec"><b>Securement</b> %s</p>\n'%rule[1]) if rule else '')
    t=t[:m.start()]+sec[:a].rstrip()+sec[b:]+'\n'+strip+t[m.end():]
    # rules: keep the cards about this freight, drop the source table that repeated them
    def rules(sec):
        cards=''
        for c,h,x in PT.findall(sec):
            if html.unescape(h) in GENERIC or (count[x]>=3 and count['h:'+h]>=3): continue
            cards+='<div class="pt">%s<h3>%s</h3>%s</div>'%('<p class="icite">%s</p>'%c if c else '',h,'<p>%s</p>'%x if count[x]<2 else '')
        if not cards:
            c,h,x=[z for z in PT.findall(sec) if html.unescape(z[1]) not in GENERIC][0]
            cards='<div class="pt">%s<h3>%s</h3></div>'%('<p class="icite">%s</p>'%c if c else '',h)
        sec=re.sub(r'\s*<p class="lead">.*?</p>','',sec,count=1,flags=re.S)
        sec=re.sub(r'<div class="pts irules">.*?(?=\s*<div class="iguides">)','<div class="pts irules">%s</div>'%cards,sec,count=1,flags=re.S)
        a=sec.index('<h3 class="ish" id="%s-sources">'%p);b=sec.index('</p>',sec.index('<p class="fine caveat">',a))+4
        return sec[:a].rstrip()+sec[b:]
    t=sub_section(t,p+'-rules',rules)
    # fewer than two cards is not a section: the rule and the guide links move into the spec strip
    m=section(t,p+'-rules');got=PT.findall(m.group(0))
    thin=m.group(0).count('<div class="pt">')<2
    if thin:
        guides=re.search(r'<div class="iguides">.*?</div>',m.group(0),re.S)[0]
        c,h=re.search(r'<div class="pt">(?:<p class="icite">(.*?)</p>)?<h3>(.*?)</h3>',m.group(0),re.S).groups()
        t=t[:m.start()]+t[m.end():]
        def into(s):
            line='<p class="ssec"><b>Securement</b> %s%s</p>'%(h,' '+c+'.' if c else '')
            s=re.sub(r'\s*<p class="ssec">.*?</p>','',s,flags=re.S)
            return s.replace('</ul>\n','</ul>\n    %s\n    %s\n'%(line,guides.replace('>Securement guide<','>Securement guide<')),1)
        t=sub_section(t,p+'-trailers',into)
    t=t.replace('Tiedowns have to add up to at least half the cargo weight, with a minimum count by length. Folded parts','Half the cargo weight in tiedown strength, at least. Folded parts')
    # shorter headings, labels and links that every page shared
    if not thin: t=sub_section(t,p+'-rules',lambda s:re.sub(r'<h2 class="big">.*?</h2>','<h2 class="big">Rules for %s.</h2>'%low,s.replace('<div class="label">Securement and permits</div>',''),count=1))
    def moves(s):
        s=s.replace('<div class="label">What moves</div>','').replace('What it is','Freight').replace('How it usually ships','How it ships')
        return re.sub(r'<h2 class="big">.*?</h2>','<h2 class="big">How %s ships.</h2>'%low,s,count=1)
    t=sub_section(t,p+'-what-moves',moves)
    t=t.replace('>The cargo securement guide</a>','>Securement guide</a>').replace('>The oversize and overweight permits guide</a>','>Permits guide</a>')
    t=re.sub(r'\s*<a class="more" href="industries.html">All [^<]*industries</a>','',t)
    t=sub_section(t,p+'-questions',lambda s:re.sub(r'<h2 class="big">.*?</h2>','<h2 class="big">Questions on %s.</h2>'%low,s.replace('<div class="label">Questions</div>',''),count=1))
    t=t.replace('<dt>Rule</dt><dd>%s</dd></div><div>'%(rule[1] if rule else ''),'',1) if rule else t
    # what we ask: beside the second photograph
    def ask(sec):
        ul=re.search(r'<ul class="hexl iask">.*?</ul>',sec,re.S)[0]
        photo=os.path.exists('assets/img/s-%s-1500.jpg'%slug)
        fig=('  <figure><img src="assets/img/s-%s-1500.jpg" srcset="assets/img/s-%s-900.jpg 900w, assets/img/s-%s-1500.jpg 1500w" sizes="(max-width:1100px) 100vw, 56vw" width="1500" height="1000" alt="%s" loading="lazy" decoding="async"></figure>\n'
             %(slug,slug,slug,ALT[slug])) if photo else ''
        return ('<section class="ps%s" id="%s-what-we-ask">\n%s  <div class="pstx">\n    <div class="label">Before we quote</div>\n'
                '    <h2 class="big">Send this about your %s.</h2>\n    %s\n  </div>\n</section>\n')%('' if photo else ' np',p,fig,low,ul)
    t=sub_section(t,p+'-what-we-ask',ask)
    # questions: drop the templated one and answers that repeat across pages, in the page and in its FAQ data
    gone=[]
    def q(sec):
        def one(m):
            h=html.unescape(m[2])
            if h.startswith('How do you ship') or count[m[3]]>=3: gone.append(h);return ''
            return m[0]
        return re.sub(r'\s*'+PT.pattern,lambda m:one(m),sec,flags=re.S)
    t=sub_section(t,p+'-questions',q)
    def ld(m):
        d=json.loads(m[2])
        if d.get('@type')!='FAQPage': return m[0]
        d['mainEntity']=[e for e in d['mainEntity'] if e['name'] not in gone]
        return m[1]+json.dumps(d,ensure_ascii=False)+m[3]
    t=re.sub(r'(<script type="application/ld\+json"[^>]*>)(.*?)(</script>)',ld,t,flags=re.S)
    # load board: drop the notes every page had
    def lbk(m):
        items=[x for x in LI.finditer(m[2]) if count[x[2]]<3]
        return '<ol class="k%d">%s</ol>'%(max(3,len(items)),''.join(x[0] for x in items))
    t=re.sub(r'<ol class="k(\d)">(.*?)</ol>',lbk,t,count=1,flags=re.S)
    if slug=='formwork-scaffold':
        t=t.replace('Banded bundles strapped over each stack.','Panel bundles banded, then strapped down.').replace('Over each stack, with edge guards at the corners.','A strap across every bundle stack, corners guarded.').replace('</b> Bundles follow the general rules.','</b> Forming gear goes by the general rules.')
    open(f,'w',encoding='utf-8').write(t)

# ---------- trailer pages ----------
HALF=('Securement','Tiedown strength adds up to at least half the cargo weight, 49 CFR 393.106(d)')
LOAD={
'flatbed':('A flatbed, loaded','Structural steel chained down on an open deck.','Structural steel chained to a flatbed trailer',
    [('Deck','48\' or 53\', about 5\' high'),('Freight up to','8\'6" tall, 48,000 lb'),HALF]),
'step-deck':('A step deck, loaded','Two travel trailers on a step deck. The neck rides high over the tractor, the main deck sits low behind it.','Two travel trailers loaded on a step deck behind a tractor',
    [('Lower deck','about 3\'6" off the road'),('Freight up to','10\' tall on the lower deck, 48,000 lb'),HALF]),
'hotshot':('A hotshot, loaded','Logs on a gooseneck flatbed behind a heavy pickup.','A pickup and gooseneck trailer loaded with logs',
    [('Deck','30\' to 40\', about 3\'6" high'),('Freight up to','10\' tall, 8,000 to 10,000 lb with no CDL'),('Securement','Logs have their own rule, 49 CFR 393.116')]),
'rgn':('A lowbed, loaded','An excavator riding low behind the gooseneck, marked as an oversize load.','An excavator on a lowbed gooseneck trailer with an oversize load sign',
    [('Well','about 29\' long, about 2\' off the road'),('Freight up to','11\'6" tall, 36,000 to 40,000 lb'),('Securement','Wheels or tracks, 10,000 lb or more: at least four tiedowns, 49 CFR 393.130')]),
'conestoga':('Under the cover','The tarp system rolls back to load and closes over the freight for the road.',None,
    [('Deck','48\' or 53\', about 5\' high'),('Freight up to','8\' tall, 44,000 lb'),HALF]),
}
STRIP=('<section class="sstrip" id="%s-freight-securement">\n  <div class="pad"><div class="in">\n    <div class="label">Securement</div>\n    <h2 class="big">Three numbers to know.</h2>\n'
  '    <ul class="snums"><li><b>1/2</b><p>The working load limits of the tiedowns add up to at least half the cargo weight. 49 CFR 393.106(d).</p></li>'
  '<li><b>4\'</b><p>A load reaching more than 4 feet past the rear is flagged. 49 CFR 393.87.</p></li>'
  '<li><b>4"</b><p>So is one reaching more than 4 inches past the side. 49 CFR 393.87.</p></li></ul>\n  </div></div>\n</section>\n')
def trailer(slug):
    f=slug+'-freight.html';t=read(f)
    if 'class="ps' in t: return
    h,line,alt,spec=LOAD[slug]
    fig=('  <figure><img src="assets/img/s-%s-1500.jpg" srcset="assets/img/s-%s-900.jpg 900w, assets/img/s-%s-1500.jpg 1500w" sizes="(max-width:1100px) 100vw, 56vw" width="1500" height="1000" alt="%s" loading="lazy" decoding="async"></figure>\n'
         %(slug,slug,slug,alt)) if alt else ''
    ps=('<section class="ps%s" id="%s-freight-loaded">\n%s  <div class="pstx">\n    <div class="label">%s</div>\n    <h2 class="big">%s.</h2>\n    <p class="lead">%s</p>\n    <dl>%s</dl>\n  </div>\n</section>\n'
        )%('' if alt else ' np',slug,fig,'The trailer' ,h,line,''.join('<div><dt>%s</dt><dd>%s</dd></div>'%x for x in spec))
    m=section(t,slug+'-freight-load');assert m,f
    t=t[:m.end()]+'\n'+ps+t[m.end():]
    if slug in ('flatbed','hotshot'):
        m=section(t,slug+'-freight-questions');t=t[:m.start()]+STRIP%slug+'\n'+t[m.start():]
    open(f,'w',encoding='utf-8').write(t)

for f in IND: industry(f)
for s in LOAD: trailer(s)
