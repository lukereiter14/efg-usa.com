#!/usr/bin/env python3
"""Double drop and stretch pages, built on the RGN page's shell. Words live here; run: python3 tools/make-deck-pages.py
The same five figures as equipment.html (tools/test-trailer-pages.js holds the two together)."""
import json, re, html, pathlib
from PIL import Image
R = pathlib.Path(__file__).resolve().parent.parent
base = (R / 'rgn-freight.html').read_text()
HEAD = base[:base.index('<script type="application/ld+json"')]
AFTER = base[base.index('</head>'):base.index('<main')]
TAIL = base[base.index('</main>') + 7:]
esc = html.escape
CFR = lambda t, s: f'<a href="https://www.ecfr.gov/current/title-{t}/section-{s}" rel="noopener">{t} CFR {s}</a>'
BASIS = ('Typical sizes. Freight height is under a 13\'6" limit, with 2" to spare. The carrier\'s own deck height decides. States set the height limit, most of them 13\'6" to 14\'. '
         '<a href="https://ops.fhwa.dot.gov/freight/publications/size_regs_final_rpt/" rel="noopener">FHWA</a>. A load wider than 8\'6" may need escorts, and the permit office decides.')
rows = lambda items, cls='rw': f'<dl class="{cls}">' + ''.join(f'<div><dt>{a}</dt><dd>{b}</dd></div>' for a, b in items) + '</dl>'
def link(f, t): return f'<a href="{f}">{t}</a>'

def build(k, P):
    file = k + '-freight.html'; url = 'https://efg-usa.com/' + file
    head = HEAD.replace('RGN &amp; Lowboy Freight for Equipment and Tall Loads', esc(P['title']))
    head = re.sub(r'(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"', lambda m: m[1] + esc(P['desc']) + '"', head)
    head = re.sub(r'(<meta (?:name|property)="(?:og:image:alt|twitter:image:alt)" content=")[^"]*"', lambda m: m[1] + 'Engineered Freight Group"', head)
    head = head.replace('https://efg-usa.com/rgn-freight.html', url).replace('https://efg-usa.com/assets/og/rgn-freight.png', 'https://efg-usa.com/assets/og.png')
    head = re.sub(r'\n<meta property="og:image:(?:width|height)" content="\d+">', '', head)
    ld = [{'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate([('Home', 'https://efg-usa.com/'), ('Equipment', 'https://efg-usa.com/equipment.html'), (P['h1'], url)])]},
          {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in P['faq']]}]
    head += ''.join(f'<script type="application/ld+json" data-pb>{json.dumps(x)}</script>' for x in ld) + '\n'
    stem, big, jpg, alt = P['photo']; w, h = Image.open(R / f'assets/img/{stem}-{big}.webp').size
    srcset = ', '.join(f'assets/img/{stem}-{n}.webp {n}w' for n in (480, 800, 1100, 1500, big))
    fig = ''.join(f'<div><dt>{a}</dt><dd class="n">{b}</dd>' + (f'<dd>{c}</dd>' if c else '') + '</div>' for a, b, c in P['fig'])
    src = ''.join(f'<tr><th scope="row">{a}</th><td data-h="Figure">{b}</td><td data-h="Source">{c}</td></tr>\n' for a, b, c in P['src'])
    folds = ''.join(f'<details class="f"><summary><h3>{q}</h3></summary><p>{a}</p></details>\n' for q, a in P['faq'])
    main = f'''<main id="main" tabindex="-1" class="sy td">
<section id="{k}-page" class="cv" style="--ar:{w / h:.2f}"><div class="pad"><div class="in"><div class="tx"><h1>{P['h1']}</h1>
<p class="say1">{P['say']}</p></div></div></div>
<div class="cov"><img src="assets/img/{stem}-{jpg}.jpg" srcset="{srcset}" sizes="(max-width:899px) 100vw, 68vw" width="{w}" height="{h}" alt="{alt}" fetchpriority="high"></div></section>

<section id="{k}-freight-load"><div class="pad"><div class="in sec">
<h2 class="bh">What fits</h2>
<dl class="fig">{fig}</dl>
<p class="sm">{BASIS}</p>{P.get('credit', '')}
</div></div></section>

<section id="{k}-freight-fit"><div class="pad"><div class="in sec pr">
<div><h2 class="bh">What rides on it</h2>
{rows(P['rides'])}</div>
<div><h2 class="bh">When to pick another</h2>
{rows(P['other'], 'rw up')}</div>
</div></div></section>

<section id="{k}-freight-tiedowns"><div class="pad"><div class="in sec tie">
<h2 class="bh">How it is tied down</h2>
<div><p class="law">{P['law']}</p>
<p class="sm">{P['lawsrc']} More in the <a href="securement-guide.html">securement guide</a>.</p></div>
</div></div></section>

<section><div class="pad"><div class="in sec pr">
<div id="{k}-freight-ask"><h2 class="bh">What we need to quote it</h2>
<ul class="ned">{''.join(f'<li>{x}</li>' for x in P['need'])}</ul></div>
<div id="{k}-freight-questions"><h2 class="bh">Questions</h2>
<div class="fold">
{folds}<details class="f"><summary><h3>Where the numbers come from</h3></summary><table>
<thead><tr><th scope="col">Item</th><th scope="col">Figure</th><th scope="col">Source</th></tr></thead>
<tbody>
{src}</tbody>
</table></details>
<p class="lnk"><a href="equipment.html">All the trailers</a><a href="oversize-permits-guide.html">Permits guide</a></p>
</div></div>
</div></div></section>
</main>'''
    (R / file).write_text(head + AFTER + main + TAIL)
    sm = (R / 'sitemap.xml').read_text()
    if f'/{file}<' not in sm:
        (R / 'sitemap.xml').write_text(sm.replace('</urlset>', f'  <url><loc>{url}</loc><lastmod>2026-12-30</lastmod></url>\n</urlset>'))

HEIGHT = ('Freight height', '13\'6" less the deck height and 2"', 'The limit is the state\'s, for example <a href="https://www.legislature.mi.gov/Laws/MCL?objectName=mcl-257-719" rel="noopener">MCL 257.719</a> (Michigan)')
WIDTH = ('Freight width', '8\'6". Wider takes a permit from each state', CFR(23, '658.15'))
heavy = (R / 'heavy-haul.html').read_text()
CREDIT = re.search(r'<p class="sm pcr">Cover photo by .*?</p>', heavy, re.S)[0]
build('double-drop', dict(
  title='Double Drop Freight for Tall Machinery and Tanks', h1='Double drop freight',
  desc='Double drop freight for pieces up to about 11\'4" tall, set into a well 24\' to 30\' long by crane or forklift.',
  say='The deck drops between the neck and the axles, and a tall piece is set down into the well.',
  photo=('lead-construction-lowboy', 2400, 900, 'Excavator with its tracks off, chained down on a lowboy trailer'),
  fig=[('Deck length', "24' to 30'", 'in the well'), ('Deck height', "2'", 'off the road, in the well'), ('Freight height', "11'4\"", 'in the well'), ('Freight width', "8'6\"", ''), ('Freight weight', '35,000 to 40,000 <small>lb</small>', 'more takes more axles and a permit')],
  rides=[(link('machinery-freight.html', 'Machinery'), 'Tall machines and presses, set in by crane or forklift'), (link('tanks-vessels-freight.html', 'Tanks'), 'Vessels on saddles'), ('Fabrications', 'Tall welded pieces and process equipment')],
  other=[('It drives on', link('rgn-freight.html', 'RGN')), ('9\'10" tall or lower', link('step-deck-freight.html', 'Step deck')), ('Longer than the well, and taller than 9\'10"', link('equipment.html#stretch', 'Stretch double drop')), ('Over a legal limit', link('heavy-haul.html', 'Heavy haul'))],
  law='A piece over 5\' long takes two tiedowns for the first 10\', then one more for every 10\' or part of it, rated together for at least half its weight. A machine on wheels or tracks, 10,000 lb or more, takes at least four.',
  lawsrc=f'{CFR(49, "393.110")}, {CFR(49, "393.106")} and {CFR(49, "393.130")}.',
  need=['Length, width, height and weight of each piece', 'Where it lifts from and where it sits', 'Crane or forklift at each end', 'What can come off', 'Pickup and delivery, with the dates'],
  faq=[('Double drop or RGN?', 'On an RGN the front comes off and a machine drives on. On a double drop the neck stays on, so a crane or a forklift sets the piece in the well.'),
       ('What if it is longer than the well?', 'Send the exact length. A piece up to 9\'10" tall that fits the lower deck, about 37\', can ride a step deck. A longer or taller one may need a stretch trailer.'),
       ('How much can it carry?', 'About 35,000 to 40,000 lb is typical. A heavier piece goes on more axles, with an overweight permit from each state.')],
  src=[('The well', '24\' to 30\' long, about 2\' off the road', 'Typical. <a href="https://www.globetrailers.com/wp-content/uploads/55LB644459.pdf" rel="noopener">Globe</a> lists 30\' and 22 in'),
       ('Freight weight', 'About 35,000 to 40,000 lb', 'Typical. The legal limit is on the loaded rig: ' + CFR(23, '658.17')), HEIGHT, WIDTH]))
build('stretch', dict(
  title='Stretch Trailer Freight for Long Loads', h1='Stretch freight',
  desc='Stretch trailer freight for beams, poles, pipe, trusses and blades. A deck about 48\' closed that pulls out to about 80\'.',
  say='The deck pulls out, so a long piece is held at both ends.',
  photo=('b-heavy-blade', 2560, 900, 'Wind turbine blade on a stretch trailer behind a blue truck with an oversize load banner'),
  credit=CREDIT,
  fig=[('Deck length', "48' to 80'", 'closed, and pulled out'), ('Deck height', "5'", 'off the road, on a flatbed'), ('Freight height', "8'4\"", 'on a flatbed, more on a lower deck'), ('Freight width', "8'6\"", ''), ('Freight weight', '43,000 <small>lb</small>', 'typical')],
  rides=[(link('steel-metals-freight.html', 'Steel'), 'Long beams and girders'), (link('utility-poles-towers-freight.html', 'Poles'), 'Utility poles and tower sections'), (link('pipe-tube-freight.html', 'Pipe'), 'Long pipe and tube'), (link('wind-energy-freight.html', 'Long parts'), 'Trusses and blades')],
  other=[('53\' long or shorter', link('flatbed-freight.html', 'Flatbed')), ('Taller than 8\'4"', link('step-deck-freight.html', 'Step deck')), ('Tall and long', link('heavy-haul.html', 'Stretch step deck or double drop'))],
  law='A piece over 5\' long takes two tiedowns for the first 10\', then one more for every 10\' or part of it, rated together for at least half its weight. Some pieces, such as steel beams, can be outside that count and are secured to suit the load. A load more than 4\' past the rear is flagged.',
  lawsrc=f'{CFR(49, "393.110")}, {CFR(49, "393.106")} and {CFR(49, "393.87")}.',
  need=['The longest piece, measured end to end', 'Width, height and weight', 'Where it can be supported and lifted', 'Room to load and turn at each end', 'Pickup and delivery, with the dates'],
  faq=[('Does a stretch load need a permit?', 'Past a state\'s length limit it does. Each state on the route sets its own limit and travel rules.'),
       ('How long can it go?', 'About 80\' pulled out is typical. Longer pieces are worth sending anyway, with the exact length.'),
       ('Why not let it hang off a flatbed?', 'A short overhang can be fine. A long one puts weight behind the axles, so a stretch deck supports the far end.')],
  src=[('Deck', 'About 48\' closed, out to about 80\'', 'Typical manufacturer figures'),
       ('Freight weight', 'About 43,000 lb', 'Typical. The legal limit is on the loaded rig: ' + CFR(23, '658.17')), HEIGHT, WIDTH]))
