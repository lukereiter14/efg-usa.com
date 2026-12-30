// Builds the knowledge center: the question list inside resources.html, the search index, and the two guides written here.
// node tools/make-knowledge.js          writes resources.html (between the know: marks), assets/knowledge-index.json and the guides: tank-shipping-guide.html, open-deck-answers.html
// node tools/make-knowledge.js --check  exits 1 if a file on disk no longer matches
// RUN IT AGAIN after any page is added, renamed or retitled, and after a merge. A page that is in neither GROUPS nor LEFT_OUT stops the build, so no guide gets lost.
// The guides take their head, header and footer from resources.html, so a new version number or menu line there reaches them on the next run.
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./page-parse.js'), T = require('../assets/state-limits.json');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const TANK = 'tank-shipping-guide.html', ANSWERS = 'open-deck-answers.html', GUIDES = [TANK, ANSWERS];

// Pages the list leaves out on purpose. Everything else on the site has to be in a group.
const LEFT_OUT = {
  'oversize-machinery-hauling-michigan.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'step-deck-machinery-shipping.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'rgn-equipment-hauling-michigan.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'building-materials-hauling-michigan.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'michigan-to-ohio-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'michigan-to-indiana-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'michigan-to-illinois-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'michigan-to-wisconsin-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'project-freight-michigan.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'steel-flatbed-shipping-michigan.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'step-deck-vs-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'what-is-an-rgn-trailer.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'michigan-oversize-load-limits.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'how-to-measure-equipment-for-shipping.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'what-do-you-need-for-a-flatbed-quote.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'what-is-a-conestoga-trailer.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'who-secures-a-flatbed-load.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'can-drywall-ship-on-a-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'hotshot-vs-flatbed.html': 'listed at the foot of resources.html by make-traffic-pages.py', 'how-to-prepare-machinery-for-shipping.html': 'listed at the foot of resources.html by make-traffic-pages.py',
  'index.html': 'home', 'resources.html': 'this page', 'privacy.html': 'footer', '404.html': 'error page', 'approved-vendor.html': 'header and footer only (Luke, Dec 23)',
  'vendor-file.html': 'linked from the vendor page', 'carriers.html': 'for carriers, in the footer', 'carrier-list.html': 'for carriers, not in search engines', 'portal.html': 'log in, in the header', 'portal-sample.html': 'log in', 'sample.html': 'short address of the sample',
  'l.html': 'the page behind the link in our email', 'load.html': 'leads to l.html',
  'luke.html': 'contact card', 'who-we-are.html': 'menu and footer', 'send-a-load.html': 'in the header'
};
// href, name, one line, extra words people search. A page another branch is still building is listed too; it shows up once its file is here.
const GROUPS = [
  { id: 'know-trailer', q: 'Which trailer does it take?', note: 'Height decides first, then how it loads.', items: [
    ['equipment.html', 'Every open deck trailer', 'Deck heights, lengths and what each one is for', 'trailer types sizes compare lowboy double drop stretch deck height dimensions'],
    ['double-drop-freight.html', 'Double drop', 'Tall pieces set into the well', 'lowboy well tall machinery tank'],
    ['stretch-freight.html', 'Stretch', 'Long loads on a deck that pulls out', 'extendable long beams poles blades'],
    ['flatbed-freight.html', 'Flatbed', 'Loads from the side, the rear or overhead', '48 53 deck trailer'],
    ['step-deck-freight.html', 'Step deck', 'Taller freight', 'drop deck trailer tall ramps dimensions'],
    ['conestoga-freight.html', 'Conestoga', 'Covered, no tarps on the freight', 'rolling tarp covered dry trailer'],
    ['hotshot-freight.html', 'Hotshot', 'Smaller and short-notice loads', 'expedite small urgent gooseneck trailer'],
    ['rgn-freight.html', 'RGN', 'Equipment that drives on', 'lowboy removable gooseneck double drop drive on trailer'],
    ['heavy-haul.html', 'Heavy haul', 'Over legal size or weight', 'oversize overweight permit multi axle superload']
  ] },
  { id: 'know-legal', q: 'Is it legal, or does it need a permit?', note: 'Every state sets its own height. The lowest one on the route counts.', states: true, items: [
    ['size-weight-limits-by-state.html', 'Size and weight limits by state', 'Every state in one table, each limit linked to its source', 'legal width height length weight 80,000 13\'6 14 8\'6 ALLSTATES'],
    ['oversize-permits-guide.html', 'Oversize and overweight permits', 'What triggers a permit, and what it takes', 'permit escort pilot car superload width wide michigan route survey frost state permits']
  ] },
  { id: 'know-secure', q: 'How does it get tied down?', note: 'Half the weight in tiedown strength, and a count by length.', items: [
    ['securement-guide.html', 'Cargo securement, rule by rule', 'Working load limits, edge protection, coils, lumber, pipe, machinery', 'tiedown chain strap wll 393 coil securement 392.9 393.110 393.118 393.120 393.124 393.130 393.136 rule cfr'],
    [TANK, 'How to ship a tank', 'Diameter, saddles, permits and tiedowns', 'tank vessel silo saddle cradle diameter round'],
    ['load-prep-guide.html', 'Get the load ready', 'Measure it, tarp it, load it, and what to have ready', 'measure dimensions tarp cover forklift crane dock photo ready list prep'],
    ['dock-load-sheets.html', 'Load sheets for the dock', 'One printable page for each trailer', 'print printable form checklist load sheet dock pdf blank']
  ] },
  { id: 'know-freight', q: 'How does each kind of freight ship?', note: 'How it rides, what we ask, and the rule that covers it.', industries: true, items: [
    ['data-center-freight.html', 'Data center equipment', 'Generators, chillers, switchgear, transformers and UPS', 'data center datacenter generator genset chiller cooling tower switchgear ups battery power module'],
    ['industries.html', 'All industries', 'Find your freight', 'industry industries freight types']
  ] },
  { id: 'know-work', q: 'Who hauls it, and how does it run?', note: 'How a load runs, from the quote to delivery.', items: [
    [ANSWERS, 'Twelve plain answers', 'Conestoga or tarps, wait time, overhang, price', 'faq question wait time detention price tarp overhang escort container press bill of lading NUMBERS'],
    ['how-we-work.html', 'How we work', 'From your request to delivery', 'process quote service'],
    ['carrier-vetting.html', 'Carrier vetting', 'How every carrier is checked', 'carriers fraud insurance authority vetted'],
    ['how-to-check-its-us.html', 'How to check it\'s really us', 'Our number, our email and what we never ask for', 'scam fraud fake phishing verify impersonate spoof real email phone password payment bank'],
    ['credit.html', 'Set up credit', 'The one step to get set up, on the Resolve Logistics site', 'credit application apply account billing invoice terms resolve new customer setup'],
    ['forwarders.html', 'For freight forwarders', 'The inland open deck leg', 'port import export forwarder ocean flat rack inland'],
    ['bids.html', 'Bids and RFPs', 'Lanes and projects out for bid', 'bid rfp lanes contract'],
    ['technology.html', 'Technology', 'The systems behind every load', 'tracking portal technology'],
    ['open-deck-market.html', 'Open deck market report', 'Steel, machinery, building, trucks and diesel in charts', 'market report insights update trend steel output machinery orders construction housing starts diesel jobs charts cycle capacity tight loose rates season open deck'],
    ['open-deck-lanes.html', 'Freight lanes by state', 'Where steel, lumber and machinery move by truck', 'lanes map regions'],
    ['flatbed-freight-michigan.html', 'Flatbed freight in Michigan', 'What moves in and out, and which roads', 'flatbed lanes'],
    ['flatbed-freight-ohio.html', 'Flatbed freight in Ohio', 'What moves in and out, and the weight rule', 'flatbed lanes'],
    ['flatbed-freight-indiana.html', 'Flatbed freight in Indiana', 'What moves in and out, and the state lines', 'flatbed lanes'],
    ['lane-check.html', 'Lane check', 'Enter your lanes and see how busy each one is, both ways', 'lane lanes check tool backhaul balance busy thin origin destination spreadsheet']
  ] }
];

// Words people use for these that the industry page doesn't
const ALSO = {
  'equipment-rental-freight.html': 'cat caterpillar deere komatsu excavator skid steer dozer bulldozer backhoe boom lift scissor lift telehandler forklift', 'containers-storage-units-freight.html': 'conex shipping container pod', 'wind-energy-freight.html': 'wind turbine blade tower',
  'transformers-electrical-freight.html': 'generator genset switchgear substation', 'machinery-freight.html': 'press cnc lathe machine tool mill', 'steel-metals-freight.html': 'coil plate beam rebar sheet', 'tanks-vessels-freight.html': 'silo pressure vessel reactor',
  'precast-freight.html': 'concrete barrier vault culvert', 'agricultural-equipment-freight.html': 'tractor combine farm', 'modular-buildings-freight.html': 'modular home trailer office classroom'
};

// The weights and sizes in the twelve answers, so "40,000 lb press" finds its question
const faqNumbers = () => [...new Set(FAQ.flatMap(f => [f.q, f.a].concat(f.more || []).join(' ').match(/\d[\d,]*\d(?:'\d+)?|\d'\d+/g) || []))].join(' ');

// Everything the page and the index need, read from the pages themselves.
function collect(pages) {
  const get = f => pages[f] || (pages[f] = read(f)), exists = f => f in pages || has(f);
  const ind = [];
  for (const a of H.all(H.parse(get('industries.html')), n => n.tag === 'a' && /-freight\.html$/.test(n.attrs.href || ''))) {
    const h = H.all(a, 'h3')[0] || H.all(a, 'h2')[0], p = H.all(a, 'p')[0];
    if (h && p && !ind.some(x => x[0] === a.attrs.href) && !GROUPS.some(g => g.items.some(x => x[0] === a.attrs.href))) ind.push([a.attrs.href, H.text(h), H.text(p).split(/\.(?:\s|$)/)[0], ALSO[a.attrs.href] || '']);
  }
  const states = Object.keys(T.states).map(c => [ 'size-weight-limits-' + T.states[c].name.toLowerCase().replace(/ /g, '-') + '.html', T.states[c].name, 'Legal width, height, length and weight', c + ' legal size weight height width length permit limit overhang']).filter(s => has(s[0]));
  const allStates = Object.keys(T.states).map(c => c + ' ' + T.states[c].name).join(' ');
  const groups = GROUPS.map(g => Object.assign({}, g, { items: g.items.filter(x => exists(x[0].split('#')[0])).map(x => [x[0], x[1], x[2], (x[3] || '').replace('ALLSTATES', allStates).replace('NUMBERS', faqNumbers())]) }));
  const f = groups.find(g => g.industries), l = groups.find(g => g.states);
  f.items = ind.concat(f.items); l.stateItems = states;
  return { groups, get };
}
function lost(groups, files) {
  const seen = new Set(Object.keys(LEFT_OUT));
  for (const g of groups) for (const x of g.items.concat(g.stateItems || [])) seen.add(x[0].split('#')[0]);
  return files.filter(x => !seen.has(x) && !/^(google[0-9a-f]+|portal-tool-[a-z-]+)\.html$/.test(x));      // the portal's tools are found in the portal
}
const siteFiles = () => fs.readdirSync(root).filter(f => /\.html$/.test(f) && !(f in require('./make-forwards.js').MOVED));   // the forward pages hold nothing to find

function block(groups) {
  const li = x => `<li><a href="${esc(x[0])}">${esc(x[1])}</a><span>${esc(x[2])}</span></li>`;
  let s = `<section id="know-search" class="tp-on">
  <div class="pad"><div class="in sec">
    <form class="knf" id="kn-form" role="search" data-index="assets/knowledge-index.json?v=${stamp}" hidden>
      <label for="kn-q">Search the guides</label>
      <div class="knb"><input id="kn-q" type="search" maxlength="120" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button class="btn dark" type="submit">Search</button></div>
      <p class="kns" id="kn-say" role="status"></p>
      <ul class="glinks" id="kn-list" hidden></ul>
      <button class="knm" id="kn-more" type="button" hidden>Show all</button>
    </form>
    <nav class="jump" aria-label="Questions on this page"><ul>${groups.map(g => `<li><a href="#${g.id}">${esc(g.q)}</a></li>`).join('')}</ul></nav>
  </div></div>
</section>
`;
  groups.forEach(g => {
    s += `
<section id="${g.id}">
  <div class="pad"><div class="in sec">
    <h2>${esc(g.q)}</h2>
    <p>${esc(g.note)}</p>
    <ul class="rl">
      ${g.items.map(li).join('\n      ')}
    </ul>${g.stateItems ? `
    <div class="sts"><h3>States with their own page</h3><ul>${g.stateItems.map(x => `<li><a href="${x[0]}">${esc(x[1])}</a></li>`).join('')}</ul></div>` : ''}
  </div></div>
</section>
`;
  });
  return s;
}
let stamp = '1';

function index(groups, get) {
  const pages = [];
  for (const g of groups) for (const x of g.items.concat(g.stateItems || [])) {
    const [file, hash] = x[0].split('#'), doc = H.parse(get(file)), main = H.all(doc, 'main')[0];
    let heads = '';
    if (main && !hash) {
      const seen = new Set();
      heads = H.all(main, n => /^h[1-3]$/.test(n.tag) || n.tag === 'th' && n.attrs.scope === 'row').map(H.text).join(' ').toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/[^a-z0-9.' ]+/g, ' ').split(/\s+/).filter(w => w.length > 2 && !seen.has(w) && seen.add(w)).join(' ').slice(0, 500);
    }
    if (g.stateItems && file === 'size-weight-limits-by-state.html') heads = '';    // its rows are the states, already in the extra words
    const p = { u: x[0], t: g.stateItems && g.stateItems.includes(x) ? x[1] + ' size and weight limits' : x[1] + (g.industries && file !== 'industries.html' ? ' freight' : ''), d: x[2], g: g.id, k: x[3].toLowerCase(), h: heads };
    if (g.stateItems && g.stateItems.includes(x)) p.s = x[1];
    pages.push(p);
  }
  return { note: 'Built by tools/make-knowledge.js from the pages. Do not edit by hand.', pages };
}

// ---------- the guides ----------
const cfr = (t, s) => `<a href="https://www.ecfr.gov/current/title-${t}/section-${s}" rel="noopener">${t} CFR ${s}</a>`;
const ft = i => Math.floor(i / 12) + "'" + (i % 12) + '"';
// each cell carries its column's name, for the phone view where a row reads as a short list
function labels(html) {
  return html.replace(/<table>[\s\S]*?<\/table>/g, t => {
    const h = [...t.matchAll(/<th scope="col">(.*?)<\/th>/g)].map(m => m[1].replace(/<[^>]+>/g, '').replace(/"/g, '&quot;'));
    return t.replace(/<tr><th scope="row">.*?<\/tr>/g, r => { let i = 0; return r.replace(/<td>/g, () => `<td data-h="${h[++i]}">`); });
  });
}
const MARK = '<svg class="tp-mark" viewBox="0 0 40 56.5" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M20 56.5L3.27 30.959A20 20 0 1 1 36.73 30.959ZM31 20L25.5 10.474L14.5 10.474L9 20L14.5 29.526L25.5 29.526Z"/></svg>';
const MINUTE = (read('securement-guide.html').match(/<link rel="stylesheet" href="assets\/plain\.css.*/) || [])[0];   // the same files, at the same versions, as the other folded guides
function shell(res, p) {
  const url = 'https://efg-usa.com/' + p.file, image = 'https://efg-usa.com/assets/og.png', alt = 'Engineered Freight Group';
  const ld = o => `<script type="application/ld+json" data-pb>${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  let head = res.slice(0, res.indexOf('<main'));
  const put = (re, v) => { if (!re.test(head)) throw new Error('resources.html head changed: ' + re); head = head.replace(re, () => v); };
  put(/<title>[^<]*<\/title>/, `<title>${esc(p.title)}</title>`);
  put(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.desc)}">`);
  put(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}">`);
  for (const n of ['og', 'twitter']) {
    const k = n === 'og' ? 'property' : 'name', m = (f, v) => put(new RegExp(`<meta ${k}="${n}:${f}"[^>]*>`), `<meta ${k}="${n}:${f}" content="${esc(v)}">`);
    m('title', p.title); m('description', p.desc); m('image', image); m('image:alt', alt);
  }
  put(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}">`);
  head = head.replace(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '').replace(' aria-current="page"', '');
  const crumbs = [['Home', ''], ['Resources', 'resources.html'], [p.crumb, p.file]];
  let lds = ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: 'https://efg-usa.com/' + c[1] })) });
  if (p.faq) lds += ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: [f.a].concat(f.more || []).join(' ') } })) });
  head = head.replace('</head>', () => lds + '\n</head>');
  const foot = res.slice(res.indexOf('</main>') + 7).replace(/<script src="assets\/knowledge\.js[^>]*><\/script>\n?/, '');
  if (p.main) {                                                    // a folded guide: assets/minute.css, a photo at the top, the detail one tap away
    put(/<link rel="stylesheet" href="assets\/knowledge\.css.*/, MINUTE);
    put(/<body class="[^"]*"/, '<body class="pl gm"');
    return labels(`${head}<main id="main" tabindex="-1" class="sy ld">\n${p.main}\n</main>${foot.replace(/(<script src="assets\/site\.js[^>]*><\/script>)/, '$1\n<script src="assets/minute.js?v=1" defer></script>')}`);
  }
  return labels(`${head}<main id="main" tabindex="-1">
<section class="tp${p.art ? '' : ' tp-list'}">
${p.art || MARK}
<div class="pad"><div class="in">
<p class="up"><a href="resources.html">Resources</a></p>
<h1>${esc(p.h1)}</h1>
<p>${esc(p.sub)}</p>${p.list || ''}
</div></div></section>
${p.body}
</main>${foot}`);
}

// Tank sums. Deck heights are the ones on equipment.html; the saddle is an example and says so.
const DECKS = [['Flatbed', 60, 'flatbed-freight.html'], ['Step deck, lower deck', 42, 'step-deck-freight.html'], ['RGN or double drop, in the well', 24, 'rgn-freight.html']], SADDLE = 6;
const biggest = (deck, limit) => limit - deck - SADDLE;
// 49 CFR 393.110: one article, not blocked in front
const count = feet => feet <= 5 ? 2 : feet <= 10 ? 2 : 2 + Math.ceil((feet - 10) / 10);
function tank() {
  const near = ['MI', 'OH', 'IN', 'WI', 'PA', 'KY', 'TN', 'TX', 'OK', 'LA'].map(c => {
    const s = T.states[c], h = s.limits.height, src = T.sources[h.src];
    if (!h || h.federal || !src) throw new Error('no sourced height for ' + c);
    return `<tr><th scope="row">${esc(s.name)}</th><td>${ft(h.max)}</td><td>${h.condition === 'no condition stated' ? 'No condition stated' : esc(h.condition[0].toUpperCase() + h.condition.slice(1))}</td><td><a href="${esc(src.url)}" rel="noopener">${esc(src.publisher)}</a></td></tr>`;
  }).join('\n          ');
  const ex = { d: 120, len: 30, lb: 18000 }, tall = DECKS.map(d => d[1] + SADDLE + ex.d);
  const f = (title, body, hint, id) => `<details class="f"${id ? ` id="${id}"` : ''}><summary><h3>${title}</h3>${hint ? `<i>${hint}</i>` : ''}</summary>${body}</details>`;
  const main = `<section class="cv" id="tk-top"><div class="pad"><div class="in"><div class="tx"><p class="up"><a href="resources.html">Resources</a></p>
<h1>How to ship a tank</h1>
<p class="say1">The diameter picks the trailer. Settle it before the saddles are built.</p></div></div></div>
<div class="cov"><img src="assets/img/guide-tank-900.jpg" srcset="assets/img/guide-tank-480.webp 480w, assets/img/guide-tank-800.webp 800w, assets/img/guide-tank-1100.webp 1100w, assets/img/guide-tank-1600.webp 1600w" sizes="(max-width:899px) 100vw, 64vw" width="1600" height="996" alt="A row of tall steel silos against the sky" fetchpriority="high"></div></section>

<section class="jmp"><div class="pad"><div class="in"><nav aria-label="On this page"><ul><li><a href="#tk-height">Will it clear?</a></li><li><a href="#tk-width">Width and permits</a></li><li><a href="#tk-tie">Saddles and tiedowns</a></li><li><a href="#tk-send">What to have ready</a></li><li><a href="#tk-sources">Sources</a></li></ul></nav></div></div></section>

<section id="tk-height"><div class="pad"><div class="in sec">
<div class="duo"><div><h2 class="bh">Will it clear?</h2>
<p>Deck, plus saddle, plus diameter. That sum has to stay under the lowest height limit on the route.</p></div>
<div><table class="k lg">
      <caption>Largest tank diameter each height limit allows, with ${SADDLE}" of saddle under it</caption>
      <thead><tr><th scope="col">Trailer</th><th scope="col">Limit ${ft(162)}</th><th scope="col">Limit ${ft(168)}</th></tr></thead>
      <tbody>
        ${DECKS.map(d => `<tr><th scope="row"><a href="${d[2]}">${esc(d[0])}</a><small>Deck about ${ft(d[1])}</small></th><td>${ft(biggest(d[1], 162))}</td><td>${ft(biggest(d[1], 168))}</td></tr>`).join('\n        ')}
      </tbody>
    </table>
<p class="sm"><b>Height only.</b> These diameters land right on the limit, with no room to spare. Past 8'6" across it still takes a width permit.</p>
<div class="fold">
${f('How to measure yours', `<p>Measure from the bottom of the saddle to the bottom of the shell, and count any nozzle or manway on top. The ${SADDLE}" saddle in the table is an example.</p><p>The deck heights are typical ones, from the <a href="equipment.html">trailer guide</a>. Real decks vary by a few inches, so the trailer gets measured.</p>`, 'Saddle, shell, nozzles')}
${f('A worked example', `<p>An example, not a real load: ${ft(ex.d)} across, ${ex.len}' long, ${ex.lb.toLocaleString('en-US')} lb empty, on ${SADDLE}" saddles.</p>
    <table>
      <caption>How tall it stands on the road</caption>
      <thead><tr><th scope="col">Trailer</th><th scope="col">Height</th><th scope="col">What that means</th></tr></thead>
      <tbody>
        <tr><th scope="row">Flatbed</th><td>${ft(tall[0])}</td><td>Over in all ten states in the list below</td></tr>
        <tr><th scope="row">Step deck</th><td>${ft(tall[1])}</td><td>Legal height in Texas, 6" over in Michigan</td></tr>
        <tr><th scope="row">RGN or double drop</th><td>${ft(tall[2])}</td><td>Clears, if the well is long enough. Wells run about 24' to 30'</td></tr>
      </tbody>
    </table>
    <p>It is ${ft(ex.d)} wide, so it takes a width permit on all three (${cfr(23, '658.15')}). It takes at least ${count(ex.len)} tiedowns by length (${cfr(49, '393.110')}), rated together for at least ${(ex.lb / 2).toLocaleString('en-US')} lb (${cfr(49, '393.106')}).</p>`, `${ft(ex.d)} across`, 'tk-example')}
${f('Height limits in ten states', `<p>There is no federal height limit. A tank that stands at a legal height in Texas can need a height permit in Tennessee.</p>
    <table>
      <caption>Legal height of the loaded truck</caption>
      <thead><tr><th scope="col">State</th><th scope="col">Height</th><th scope="col">Where it applies</th><th scope="col">Source</th></tr></thead>
      <tbody>
          ${near}
      </tbody>
    </table>`, 'Michigan to Texas', 'tk-states')}
</div>
<p class="lnk"><a href="size-weight-limits-by-state.html">Look up any state</a></p></div></div>
</div></div></section>

<section id="tk-width"><div class="pad"><div class="in sec">
<div class="duo"><div><h2 class="bh">Width and permits</h2></div>
<dl class="rw">
<div><dt>Width is the diameter</dt><dd>Add anything that sticks out past the shell: nozzles, ladder clips, lift lugs. Wider than 102 inches takes a permit from every state on the route. ${cfr(23, '658.15').replace('<a', '<a class="src"')}</dd></div>
<div><dt>Turn the nozzles if you can</dt><dd>With the long nozzles up, the tank is narrower and taller. With them out to the side it is lower and wider. Pick the one that needs less before the saddles are welded.</dd></div>
<div><dt>Ask about escorts early</dt><dd>Each state's permit office sets escorts, travel hours and route surveys. The widest and tallest tanks take the longest to clear. <a href="oversize-permits-guide.html">Permits guide</a></dd></div>
</dl></div>
</div></div></section>

<section id="tk-tie"><div class="pad"><div class="in sec">
<div class="duo"><div><h2 class="bh">Saddles and tiedowns</h2>
<p>Something has to keep a round piece from rolling: saddles, a cradle, chocks or wedges. The carrier and its driver decide the final securement.</p></div>
<div><dl class="rw">
<div><dt>Count</dt><dd>By length: 4 for a 30' tank with nothing in front of it. ${cfr(49, '393.110').replace('<a', '<a class="src"')}</dd></div>
<div><dt>Strength</dt><dd>Together the tiedowns are rated for at least half the tank's weight. A chain from the trailer to a lug on the tank counts half its rating. If strength asks for more tiedowns than length, use the higher count. ${cfr(49, '393.106').replace('<a', '<a class="src"')}</dd></div>
<div><dt>Where</dt><dd>At the saddles or the lift lugs. Never a nozzle.</dd></div>
<div><dt>Coated or thin shells</dt><dd>Say so. Straps with padding mark less than chain.</dd></div>
</dl>
<div class="fold">
${f('The count for every length', `<p>There is no tank section in the federal rules, so the general ones apply.</p><table class="k">
        <caption>Fewest tiedowns for one tank by length, not blocked in front</caption>
        <thead><tr><th scope="col">Tank length</th><th scope="col">Tiedowns</th></tr></thead>
        <tbody>
          ${[10, 20, 30, 40, 50].map(l => `<tr><th scope="row">${l === 10 ? "Over 5' to 10'" : `Over ${l - 10}' to ${l}'`}</th><td>${count(l)}</td></tr>`).join('\n          ')}
        </tbody>
      </table><p><a href="securement-guide.html#sg-calc">One article, worked through</a></p>`, "5' to 50'")}
</div></div></div>
</div></div></section>

<section id="tk-send"><div class="pad"><div class="in sec">
<div class="duo"><div><h2 class="bh">What to have ready</h2>
<p class="lnk"><a href="tanks-vessels-freight.html">Tank and vessel freight</a><a href="resources.html">All guides</a></p></div>
<div><ul class="ck">
      <li>Outside diameter, length, and height standing on its saddles</li>
      <li>Empty weight, and that it ships empty and clean</li>
      <li>A drawing with the saddles, lift lugs, nozzles and center of gravity</li>
      <li>Who has the crane at each end, and the ground it stands on</li>
      <li>Whether the saddles stay with the tank or come back</li>
    </ul>
<div class="fold">
${f('Sources', `<table>
      <thead><tr><th scope="col">Source</th><th scope="col">What it covers</th><th scope="col">Link</th></tr></thead>
      <tbody>
        <tr><th scope="row">49 CFR 393.106</th><td>Keeping cargo from rolling, and tiedown strength.</td><td><a href="https://www.ecfr.gov/current/title-49/section-393.106">eCFR 393.106</a></td></tr>
        <tr><th scope="row">49 CFR 393.110</th><td>How many tiedowns by length.</td><td><a href="https://www.ecfr.gov/current/title-49/section-393.110">eCFR 393.110</a></td></tr>
        <tr><th scope="row">23 CFR 658.15</th><td>Federal width, 102 in.</td><td><a href="https://www.ecfr.gov/current/title-23/section-658.15">eCFR 658.15</a></td></tr>
        <tr><th scope="row">State height</th><td>Each state's own page or code, linked in the list of ten states.</td><td><a href="size-weight-limits-by-state.html">State table</a></td></tr>
        <tr><th scope="row">Deck heights</th><td>Typical manufacturer figures.</td><td><a href="equipment.html">Trailer guide</a></td></tr>
      </tbody>
    </table><p class="sm">A plain-language summary, checked in December 2026. The regulation governs.</p>`, 'eCFR and state pages', 'tk-sources')}
</div></div></div>
</div></div></section>`;
  return { main, file: TANK, title: 'How to Ship a Tank: Diameter, Saddles, Permits | EFG', desc: 'Will a tank clear on a flatbed, step deck or RGN? Largest diameter by trailer, legal height by state, saddles, tiedown count and permits, with every rule linked.', label: 'Guide: tanks and vessels', crumb: 'How to ship a tank' };
}


// Twelve questions, answer first. "a" and "more" are plain text, so the page and the search data say the same thing.
const E = (s, t) => [`https://www.ecfr.gov/current/title-${t || 49}/section-${s}`, `${t || 49} CFR ${s}`];
const FAQ = [
  { id: 'conestoga-or-tarps', q: 'Conestoga or tarps?', a: "Conestoga when a tarp would mark the freight, or when it loads and unloads often. Tarps when the freight is too tall to fit under the frame, or no Conestoga is nearby.", more: ["A tarp touches the freight. A Conestoga's cover rolls on a frame and doesn't."], src: [['conestoga-freight.html', 'Conestoga freight'], ['equipment.html', 'Trailer guide']] },
  { id: 'press-40000', q: 'What trailer does a 40,000 lb press take?', a: "Its height decides. Up to about 8'4\" it rides a flatbed. Up to about 9'10\", a step deck. Taller than that, an RGN or a double drop.", more: ["The weight is close to what a legal truck can carry, and it sits in one spot. So the carrier also checks the axles and the deck, and on a lower trailer it can need an overweight permit. The federal limits are on the loaded truck, not the freight."], src: [E('658.17', 23), ['machinery-freight.html', 'Machinery freight'], ['equipment.html', 'Trailer guide']] },
  { id: 'wait-time', q: 'Who pays when the truck waits?', a: 'Whoever the written quote says. Wait time is a contract term.', more: ['Before you book, get three things in writing: how long loading is free, when the clock starts, and who signs the times. Then have the driver\'s arrival and departure times written on the bill of lading.'], src: [['how-we-work.html', 'How we work']] },
  { id: 'flatbed-price', q: 'What changes a flatbed price?', a: 'The miles, the trailer, the season, and how many trucks are near your dock that day.', more: ['After that: tarps, permits and escorts, tight appointment times, and a drop in a place trucks have trouble leaving loaded. Room on the pickup date gives more trucks a chance at it.'], src: [['how-we-work.html', 'How we work']] },
  { id: 'how-wide', q: 'How wide can a load be without a permit?', a: "8'6\", which is 102 inches, on the federal truck routes.", more: ['Some local roads allow less. Measure the widest point, including anything that sticks out past the deck.'], src: [E('658.15', 23), ['size-weight-limits-by-state.html', 'Limits by state']] },
  { id: 'how-tall', q: 'How tall can a load be?', a: "It depends on the state. Many stop at 13'6\", measured from the road, and others at 14'.", more: ['There is no federal height limit. The lowest state on the route is the one that counts, not the one you deliver to.'], src: [['size-weight-limits-by-state.html', 'Limits by state, each linked to its source']] },
  { id: 'how-heavy', q: 'How much can one truck carry?', a: 'About 48,000 lb of freight is typical on a flatbed, and the most on a step deck.', more: ['The federal limit on the Interstate is 80,000 lb for the loaded truck, with axle limits under that. What is left for freight depends on what the truck and trailer weigh empty.'], src: [E('658.17', 23), ['flatbed-freight.html', 'Flatbed freight']] },
  { id: 'how-many-tiedowns', q: 'How many tiedowns does a load need?', a: "Two for the first 10' of a piece, then one more for every 10' or part of it. A piece blocked in front can take fewer.", more: ['Together they also have to be rated for at least half the weight. Short light pieces, coils, pipe and machines on wheels or tracks have their own counts.'], src: [E('393.110'), E('393.106'), ['securement-guide.html', 'Securement guide']] },
  { id: 'must-tarp', q: 'Does freight have to be tarped?', a: 'No federal rule says freight has to be tarped against the weather. You or your customer decide.', more: ['The rule that does apply: nothing may leak, spill, blow off or fall from the truck. Loose or light freight may need a cover for that reason.'], src: [E('393.100')] },
  { id: 'overhang', q: 'How far can freight hang off the back?', a: "Past 4' it needs warning flags. How far it may hang at all is up to each state.", more: ["The flag rule also covers freight more than 4 inches past the side."], src: [E('393.87'), ['size-weight-limits-by-state.html', 'Limits by state']] },
  { id: 'container', q: 'Can a shipping container go on a flatbed?', a: 'Yes, but a tall one is too high for most states.', more: ["A 9'6\" container on a 5' deck stands 14'6\". A step deck, about 3'6\" off the road, brings the same container down to 13'0\". A loaded container has its own tiedown rule."], src: [E('393.126'), ['containers-storage-units-freight.html', 'Container freight']] },
  { id: 'step-deck-or-rgn', q: 'Step deck or RGN for a machine that drives on?', a: "Step deck if it stands under about 9'10\" and can climb ramps. RGN if it is taller, or can't.", more: ['On an RGN the front of the trailer comes off and the machine drives on from the ground. A machine on wheels or tracks that weighs 10,000 lb or more takes at least four tiedowns on either one.'], src: [E('393.130'), ['rgn-freight.html', 'RGN freight'], ['step-deck-freight.html', 'Step deck freight']] }
];
function answers() {
  const body = `
<section id="oa-list">
  <div class="pad"><div class="in sec">
    <div class="rows">
      ${FAQ.map(f => `<article id="${f.id}"><h2 class="q3">${esc(f.q)}</h2><div><p>${esc(f.a)}</p>${(f.more || []).map(m => `<p>${esc(m)}</p>`).join('')}<p class="src">${f.src.map(s => `<a href="${s[0]}"${/^https/.test(s[0]) ? ' rel="noopener"' : ''}>${esc(s[1])}</a>`).join(' ')}</p></div></article>`).join('\n      ')}
    </div>
    <p class="sm">Trailer figures are typical ones. Trailers vary, so the truck is checked against your load before we quote. The carrier and its driver decide the final securement.</p>
    <p class="lnk"><a href="resources.html">All guides</a></p>
  </div></div>
</section>
`;
  return { list: `
<nav class="jump" aria-label="The questions"><ul>${FAQ.map(f => `<li><a href="#${f.id}">${esc(f.q)}</a></li>`).join('')}</ul></nav>`, file: ANSWERS, title: 'Open Deck Shipping Questions, Answered Plainly | EFG', desc: 'Conestoga or tarps, who pays wait time, how wide and how tall without a permit, how many tiedowns. Twelve short answers for shippers, each with its source.', label: 'Plain answers', crumb: 'Plain answers', h1: 'Twelve questions, answered plainly', sub: 'The answer first, then the reason, then where it comes from.', body, faq: FAQ };
}

function build() {
  const pages = {};
  let res = read('resources.html');
  const a = res.indexOf('<!-- know:start -->'), b = res.indexOf('<!-- know:end -->');
  if (a < 0 || b < a) throw new Error('resources.html has lost its know: marks');
  pages[TANK] = shell(res, tank()); pages[ANSWERS] = shell(res, answers());
  const { groups, get } = collect(pages), gone = lost(groups, siteFiles());
  if (gone.length) throw new Error('Not in the knowledge center: ' + gone.join(', ') + '. Add each to GROUPS or LEFT_OUT in tools/make-knowledge.js.');
  const json = JSON.stringify(index(groups, get)).replace('"pages":[', '"pages":[\n').replace(/\},\{/g, '},\n{') + '\n';
  stamp = require('crypto').createHash('sha256').update(json).digest('hex').slice(0, 8);
  res = res.slice(0, a) + '<!-- know:start -->\n' + block(groups) + '\n' + res.slice(b);
  return Object.assign({ 'resources.html': res, 'assets/knowledge-index.json': json }, Object.fromEntries(GUIDES.map(f => [f, pages[f]])));
}
module.exports = { GROUPS, LEFT_OUT, FAQ, DECKS, SADDLE, TANK, ANSWERS, GUIDES, collect, lost, siteFiles, build, biggest, count, ft };
if (require.main === module) {
  let out; try { out = build(); } catch (e) { console.error(e.message); process.exit(1); }
  const check = process.argv.includes('--check'); let bad = 0;
  for (const f in out) {
    if (check) { if (!has(f) || read(f) !== out[f]) { console.log('OUT OF DATE ' + f); bad++; } } else { fs.writeFileSync(path.join(root, f), out[f]); console.log('wrote ' + f + ' ' + Buffer.byteLength(out[f])); }
  }
  if (check && !bad) console.log('knowledge center matches the pages');
  process.exit(bad ? 1 : 0);
}
