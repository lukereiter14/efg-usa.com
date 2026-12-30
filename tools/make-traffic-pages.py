#!/usr/bin/env python3
"""The lane pages and one-question pages. Words live here; run: python3 tools/make-traffic-pages.py"""
import json, re, pathlib, html
R = pathlib.Path(__file__).resolve().parent.parent
base = (R / 'open-deck-answers.html').read_text()
HEADER = base[base.index('<header class="hd">'):base.index('</header>') + 9]
TAIL = base[base.index('<footer'):]
HEADHEAD = base[base.index('<meta name="theme-color"'):base.index('<link rel="stylesheet" href="assets/site.css')]
CSS = ''.join(re.findall(r'<link rel="stylesheet" href="assets/(?:site|look|plain)\.css\?v=\d+">', base))

def a(href, text): return f'<a href="{href}">{text}</a>'
def p(*t): return ''.join(f'<p>{x}</p>' for x in t)
def ul(*t): return '<ul>' + ''.join(f'<li>{x}</li>' for x in t) + '</ul>'
def h(t): return f'<h2>{t}</h2>'
NEED = ul('Each piece: length, width, height and weight', 'How it loads and unloads: forklift, crane or drives on', 'Pickup and delivery cities and the dates', 'Tarps or no tarps')
MI = a('size-weight-limits-michigan.html', 'Michigan size and weight limits')
LIMITS = 'Legal width on the designated highways is 8\'6". Michigan\'s legal height is 13\'6". A typical five-axle rig is limited to 80,000 lb gross, and Michigan\'s axle-by-axle rules can allow more with more axles. Past a legal limit the load needs a permit.'

# (file, title, description, h1, lead, body, related)
LANES = [
 ('oversize-machinery-hauling-michigan.html', 'Oversize Machinery Hauling in Michigan', 'Hauling machines that are too wide, tall or heavy for a legal load, from and into Michigan.', 'Oversize machinery hauling in Michigan',
  'A machine that is too wide, too tall or too heavy for a legal load moves on a permit, on a trailer picked from its real measurements.',
  h('When it is oversize') + p(LIMITS, 'Off the designated highways the width limit drops to 8\'. ' + MI + '.') + h('Picking the trailer') + p('Height usually decides. Up to about 9\'10" can ride a ' + a('step-deck-freight.html', 'step deck') + '. Taller pieces and machines that drive on go on an ' + a('rgn-freight.html', 'RGN') + '.') + h('What we need') + NEED + p('A side photo and the spec plate help. The permit is applied for on the real dimensions, so a tape measure beats a brochure.'),
  ['heavy-haul.html|Heavy haul', 'oversize-permits-guide.html|Oversize permits guide', 'michigan-oversize-load-limits.html|What counts as oversize in Michigan?']),
 ('step-deck-machinery-shipping.html', 'Step Deck Shipping for Machinery', 'When a machine belongs on a step deck, and what to measure before asking for a quote.', 'Step deck shipping for machinery',
  'A step deck carries a machine that is too tall for a flatbed but still fits under the common 13\'6" height limit, up to about 9\'10" tall.',
  h('Why the lower deck matters') + p('A flatbed deck sits about 5\' off the road. A step deck\'s lower deck sits about 3\'6", which buys about 18 inches of freight height.') + h('Good fits') + ul('CNC machines and presses within the height', 'Crated equipment', 'Tanks and tall fabrications', 'Skidded machinery set on by forklift or crane') + h('Watch for') + p('The upper deck is shorter and higher, so tell us the length of the tallest piece. A heavy machine in one spot also has to work with the axle weights.') + h('What we need') + NEED,
  ['step-deck-freight.html|Step deck freight', 'machinery-freight.html|Machinery freight', 'step-deck-vs-flatbed.html|Step deck or flatbed?']),
 ('rgn-equipment-hauling-michigan.html', 'RGN Equipment Hauling in Michigan', 'RGN trailers for excavators, dozers, pavers and other equipment that drives on, moving from and into Michigan. What to send for a quote.', 'RGN equipment hauling in Michigan',
  'An RGN is the trailer for equipment that drives or tracks on: the front neck comes off and the machine goes over the front into a low well.',
  h('Good fits') + ul('Excavators, dozers and wheel loaders', 'Pavers, crushers and screeners', 'Farm equipment too tall for a step deck') + h('At the site') + p('The front has to detach, so the truck needs level room ahead of the trailer. Say so if the site is tight, soft or on a slope.') + h('Before pickup') + p('Tell us if the machine runs, if it drives and if any part comes off for transport. ' + LIMITS) + h('What we need') + NEED,
  ['rgn-freight.html|RGN freight', 'agricultural-equipment-freight.html|Farm equipment', 'what-is-an-rgn-trailer.html|What is an RGN?']),
 ('building-materials-hauling-michigan.html', 'Building Materials Hauling in Michigan', 'Open-deck trucks for building materials moving in Michigan and to the states around it.', 'Building materials hauling in Michigan',
  'Block, trusses, lumber, steel and wallboard each load differently, so the trailer is picked from the product and how the site unloads it.',
  h('Which trailer') + ul('Block, brick and pavers: ' + a('flatbed-freight.html', 'flatbed'), 'Lumber and engineered wood: flatbed with tarps, or ' + a('conestoga-freight.html', 'conestoga'), 'Finished or coated product: conestoga', 'Tall packs: step deck') + h('Job sites') + p('Tell us how it comes off: forklift on site, crane, or a truck that brings its own forklift. Give the site contact and the hours. A tight street or a muddy lot changes which truck can get in.') + h('Spring weights') + p('In spring, axle weights drop on seasonal routes in Michigan. All-season routes keep full weight. ' + MI + '.') + h('What we need') + NEED,
  ['building-materials-freight.html|Building materials', 'brick-block-pavers-freight.html|Block and pavers', 'can-drywall-ship-on-a-flatbed.html|Can drywall go on a flatbed?']),
 ('michigan-to-ohio-flatbed.html', 'Michigan to Ohio Flatbed Shipping', 'Flatbed, step deck and conestoga freight from Michigan to Ohio: the usual roads, the height and width limits and what to send for a quote.', 'Michigan to Ohio flatbed shipping',
  'Open-deck freight from Michigan to Ohio, quoted on your pickup, delivery, dates and freight.',
  h('The usual roads') + p('I-75 and US-23 run south into Toledo. I-69 and the Indiana Toll Road or Ohio Turnpike can serve western Ohio. The route on an oversize load is set by the permit, not by the fastest map.') + h('Height and width') + p('Check the lowest limit on the whole route. See ' + MI + ' and ' + a('size-weight-limits-ohio.html', 'Ohio limits') + '.') + h('Short lane tips') + p('On a shorter run, loading and unloading time matters as much as miles. Give dock hours and whether it is first come or by appointment.') + h('What we need') + NEED,
  ['flatbed-freight-ohio.html|Flatbed freight in Ohio', 'open-deck-lanes.html|Lane map']),
 ('michigan-to-indiana-flatbed.html', 'Michigan to Indiana Flatbed Shipping', 'Flatbed, step deck and hotshot freight from Michigan to Indiana: the usual roads, which trailer fits and what to send for a quote.', 'Michigan to Indiana flatbed shipping',
  'Open-deck freight from Michigan into Indiana, from one crate on a hotshot to full truckloads on repeat.',
  h('The usual roads') + p('I-69 runs south toward Fort Wayne and Indianapolis. US-131 and I-94 serve the Elkhart, South Bend and northwest Indiana side.') + h('Trailer') + p('A full legal load typically goes on a flatbed or conestoga. A small or short-notice piece can go on a ' + a('hotshot-freight.html', 'hotshot') + '.') + h('Repeat lanes') + p('If this ships every week, say how many loads and on which days, so trucks can be lined up ahead.') + h('What we need') + NEED,
  ['flatbed-freight-indiana.html|Flatbed freight in Indiana', 'hotshot-vs-flatbed.html|Hotshot or flatbed?']),
 ('michigan-to-illinois-flatbed.html', 'Michigan to Illinois Flatbed Shipping', 'Open-deck freight from Michigan to Chicago and the rest of Illinois: the usual roads, city delivery windows and what to send for a quote.', 'Michigan to Illinois flatbed shipping',
  'Open-deck freight from Michigan to Illinois, including job sites and plants around Chicago.',
  h('The usual roads') + p('I-94 around the bottom of Lake Michigan is the main way in. I-80 carries freight on toward the rest of the state.') + h('City deliveries') + p('Around Chicago, ask early about site access, delivery windows and where a truck can wait. Oversize loads can also face travel time limits, which come with the permit.') + h('Michigan side') + p(MI + '.') + h('What we need') + NEED,
  ['open-deck-lanes.html|Lane map', 'flatbed-freight-michigan.html|Flatbed freight in Michigan']),
 ('michigan-to-wisconsin-flatbed.html', 'Michigan to Wisconsin Flatbed Shipping', 'Open-deck freight from Michigan to Wisconsin, through Chicago or across the Upper Peninsula.', 'Michigan to Wisconsin flatbed shipping',
  'From the Lower Peninsula, freight to Wisconsin usually goes around through Chicago. From the Upper Peninsula it goes straight across.',
  h('The usual roads') + p('Lower Peninsula: I-94 through Chicago and up to Milwaukee. Upper Peninsula: US-2 and US-41.') + h('Two states or four') + p('Going through Chicago puts Indiana and Illinois on an oversize permit too. See ' + MI + ' and ' + a('size-weight-limits-wisconsin.html', 'Wisconsin limits') + '.') + h('What we need') + NEED,
  ['open-deck-lanes.html|Lane map', 'oversize-permits-guide.html|Oversize permits guide']),
 ('project-freight-michigan.html', 'Project Freight Out of Michigan', 'Multi-load project and plant-move freight out of Michigan on open-deck trailers: what gets planned, what to send and where waiting time comes from.', 'Project and plant-move freight out of Michigan',
  'A plant move or equipment install is many loads that have to arrive in an order, so it is planned as one job instead of one truck at a time.',
  h('What gets planned') + ul('The list of pieces with sizes and weights', 'Which pieces are permit loads', 'The order the other end needs them', 'Crane and rigger times at both ends') + h('Send it as you have it') + p('An equipment list, drawings or photos are enough to start. Gaps are fine, we ask about them.') + h('Where the risk is') + p('A truck that arrives before the crane waits, and waiting is usually billed. Agree the free time and the start of the clock before the first load.'),
  ['heavy-haul.html|Heavy haul', 'machinery-freight.html|Machinery freight', 'how-to-prepare-machinery-for-shipping.html|Preparing machinery']),
 ('steel-flatbed-shipping-michigan.html', 'Steel Flatbed Shipping in Michigan', 'Flatbed and conestoga freight for coil, plate, beams and tube in Michigan.', 'Steel flatbed shipping in Michigan',
  'Coil, plate, beams and tube all ride open deck, and each one is secured its own way.',
  h('Which trailer') + ul('Beams, plate and tube: flatbed', 'Coated or surface-sensitive steel: conestoga', 'Long pieces past 53\': stretch trailer') + h('Coil') + p('Give each coil\'s weight, width and diameter, and whether it loads eye to the side, front or sky. Coil needs the right racks and securement, so say it up front.') + h('Weight') + p(LIMITS) + h('What we need') + NEED,
  ['steel-metals-freight.html|Steel and metals', 'flatbed-freight.html|Flatbed freight']),
]
QA = [
 ('step-deck-vs-flatbed.html', 'Step deck or flatbed: which one fits?', 'Height decides. Freight up to about 8\'4" tall rides a flatbed. From there to about 9\'10", it needs a step deck.', p('A flatbed deck is about 5\' off the road and a step deck\'s lower deck about 3\'6". Both figures assume a 13\'6" overall height limit, and the truck\'s own deck height decides.'), ['step-deck-freight.html|Step deck freight', 'flatbed-freight.html|Flatbed freight']),
 ('what-is-an-rgn-trailer.html', 'What is an RGN trailer?', 'RGN means removable gooseneck: the front of the trailer detaches so equipment can drive on into a low well.', p('The well sits about 2\' off the road, which leaves room for freight up to about 11\'4" under a 13\'6" limit. It is the usual pick for excavators, dozers and other machines that move themselves.'), ['rgn-freight.html|RGN freight', 'equipment.html|All trailers']),
 ('michigan-oversize-load-limits.html', 'What counts as an oversize load in Michigan?', 'In Michigan a load is oversize when it is over 8\'6" wide on designated highways or over 13\'6" tall. Off the designated highways the width limit is 8\'.', p('A typical five-axle rig is limited to 80,000 lb gross, and Michigan\'s axle-by-axle rules can allow more with more axles. Trailer length, load included, is 53\' on designated highways and 50\' off them. Permits come from ' + a('https://www.michigan.gov/mdot/business/permits/oversize-overweight', 'MDOT Transport Permits') + '.'), ['size-weight-limits-michigan.html|Michigan limits', 'size-weight-limits-by-state.html|Limits by state']),
 ('how-to-measure-equipment-for-shipping.html', 'How to measure a machine for a freight quote', 'Measure the longest, widest and tallest points as it will ship, including anything that sticks out, and get the weight from the spec plate.', ul('Measure height from the floor or the bottom of the skid', 'Note what can be removed or folded and the size without it', 'Take a side photo and a front photo', 'Say where the heavy end is'), ['equipment.html|Trailer sizes', 'machinery-freight.html|Machinery freight']),
 ('what-do-you-need-for-a-flatbed-quote.html', 'What information is needed for a flatbed quote?', 'Pickup and delivery cities, dates, what the freight is, its size and weight, and how it loads and unloads.', p('Add tarps or no tarps, and any appointment or site rules. A pasted email or load sheet with those facts is enough.'), ['load-prep-guide.html|Load prep guide']),
 ('what-is-a-conestoga-trailer.html', 'What is a conestoga trailer?', 'A conestoga is a flatbed or step deck with a rolling tarp cover on a frame, so freight stays covered without a tarp touching it.', p('It loads from the side, top or rear with the cover rolled back. Room under the cover is about 8\' tall and 8\' wide, and freight weight is about 44,000 lb, so taller or heavier loads use a tarped flatbed.'), ['conestoga-freight.html|Conestoga freight']),
 ('who-secures-a-flatbed-load.html', 'Who secures the load on a flatbed?', 'The carrier and its driver secure the load and decide the final securement. The shipper loads it and gives true weights and dimensions.', p('Federal cargo securement rules are in ' + a('https://www.ecfr.gov/current/title-49/subtitle-B/chapter-III/subchapter-B/part-393/subpart-I', '49 CFR 393') + '. If your product needs edge protectors, dunnage or a set number of straps, say so before the truck is booked.'), ['securement-guide.html|Securement guide']),
 ('can-drywall-ship-on-a-flatbed.html', 'Can drywall ship on a flatbed?', 'Yes, if it is kept dry: under a sound tarp or a conestoga cover, with edges protected from the straps.', p('A conestoga avoids tarp contact. Tell us how it is packaged and how the site unloads it.'), ['building-materials-freight.html|Building materials', 'what-is-a-conestoga-trailer.html|What is a conestoga?']),
 ('hotshot-vs-flatbed.html', 'Hotshot or flatbed: what is the difference?', 'A hotshot is a heavy pickup pulling a gooseneck for smaller or urgent loads. A flatbed is a semi trailer for full-size loads.', p('A hotshot that needs no CDL typically carries about 8,000 lb of freight on a 30\' to 40\' deck. A flatbed typically takes about 48,000 lb on 48\' or 53\'.'), ['hotshot-freight.html|Hotshot freight', 'flatbed-freight.html|Flatbed freight']),
 ('how-to-prepare-machinery-for-shipping.html', 'How to prepare a machine for shipping', 'Secure or remove loose parts, drain or cap what can leak, mark lift and tie-down points, and have the right loading equipment ready.', ul('Photograph it before it loads', 'Protect glass, screens and controls from road spray', 'Confirm the forklift or crane can lift the real weight', 'Put the weight and size on the bill of lading'), ['heavy-haul.html|Heavy haul', 'machinery-freight.html|Machinery freight']),
]

def page(f, title, desc, h1, lead, body, related, faq):
    url = 'https://efg-usa.com/' + f; esc = html.escape
    ld = [{'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': u} for i, (n, u) in enumerate([('Home', 'https://efg-usa.com/'), ('Guides', 'https://efg-usa.com/resources.html'), (h1, url)])]}]
    if faq: ld.append({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': h1, 'acceptedAnswer': {'@type': 'Answer', 'text': html.unescape(re.sub(r'<[^>]+>', ' ', lead + ' ' + body)).strip()}}]})
    rel = '<h2>Related</h2>' + ul(*[a(*r.split('|')) for r in related])
    full = title + ' | EFG'
    head = (f'<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<title>{esc(full)}</title>\n<meta name="description" content="{esc(desc)}">\n<link rel="canonical" href="{url}">\n'
      f'<meta property="og:type" content="website">\n<meta property="og:site_name" content="Engineered Freight Group">\n<meta property="og:title" content="{esc(full)}">\n<meta property="og:description" content="{esc(desc)}">\n<meta property="og:url" content="{url}">\n<meta property="og:image" content="https://efg-usa.com/assets/og.png">\n'
      + HEADHEAD + CSS + '<link rel="stylesheet" href="assets/answer.css?v=1">\n' + ''.join(f'<script type="application/ld+json">{json.dumps(x)}</script>' for x in ld) + '\n</head>\n<body class="pl">\n<a class="skip" href="#main">Skip to the page</a>\n')
    main = f'\n<main id="main" tabindex="-1"><article class="an"><p class="up"><a href="resources.html">Guides</a></p><h1>{h1}</h1><p class="lead">{lead}</p>{body}{rel}</article></main>\n'
    (R / f).write_text(head + HEADER + main + TAIL)

for f, t, d, h1, lead, body, rel in LANES: page(f, t, d, h1, lead, body, rel, False)
for f, q, ans, body, rel in QA: page(f, q, ans, q, ans, body, rel, True)

new = [(f, h1) for f, _, _, h1, *_ in LANES] + [(q[0], q[1]) for q in QA]
sm = (R / 'sitemap.xml').read_text()
add = ''.join(f'  <url><loc>https://efg-usa.com/{f}</loc><lastmod>2026-12-30</lastmod></url>\n' for f, _ in new if f'/{f}<' not in sm)
(R / 'sitemap.xml').write_text(sm.replace('</urlset>', add + '</urlset>'))
block = ('<!-- traffic pages --><section class="an"><h2>Michigan lanes and trailer pages</h2>' + ul(*[a(f, t) for f, t in new[:len(LANES)]]) + '<h2>Quick answers</h2>' + ul(*[a(f, t) for f, t in new[len(LANES):]]) + '</section><!-- /traffic pages -->\n')
rs = (R / 'resources.html').read_text()
rs = re.sub(r'<!-- traffic pages -->.*?<!-- /traffic pages -->\n', '', rs, flags=re.S)
if 'answer.css' not in rs: rs = rs.replace('</head>', '<link rel="stylesheet" href="assets/answer.css?v=1">\n</head>')
(R / 'resources.html').write_text(rs.replace('</main>', block + '</main>', 1))
print(len(new), 'pages')
