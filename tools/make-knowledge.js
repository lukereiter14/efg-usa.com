// Builds the knowledge center: the question list inside resources.html, the search index, and the three guides written here.
// node tools/make-knowledge.js          writes resources.html (between the know: marks), assets/knowledge-index.json and the guides: tank-shipping-guide.html, port-of-baltimore-pickup.html, open-deck-answers.html
// node tools/make-knowledge.js --check  exits 1 if a file on disk no longer matches
// RUN IT AGAIN after any page is added, renamed or retitled, and after a merge. A page that is in neither GROUPS nor LEFT_OUT stops the build, so no guide gets lost.
// The guides take their head, header and footer from resources.html, so a new version number or menu line there reaches them on the next run.
'use strict';
const fs = require('fs'), path = require('path');
const H = require('./page-parse.js'), T = require('../assets/state-limits.json');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8'), has = f => fs.existsSync(path.join(root, f));
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const TANK = 'tank-shipping-guide.html', ANSWERS = 'open-deck-answers.html', PORT = 'port-of-baltimore-pickup.html', GUIDES = [TANK, PORT, ANSWERS];

// Pages the list leaves out on purpose. Everything else on the site has to be in a group.
const LEFT_OUT = {
  'index.html': 'home', 'resources.html': 'this page', 'privacy.html': 'footer', '404.html': 'error page', 'approved-vendor.html': 'header and footer only (Luke, Dec 23)',
  'carriers.html': 'for carriers, in the footer', 'carrier-list.html': 'for carriers, not in search engines', 'portal.html': 'log in, in the header', 'portal-sample.html': 'log in',
  'luke.html': 'contact card', 'who-we-are.html': 'menu and footer', 'for-your-freight.html': 'made for one reader', 'send-a-load.html': 'in the header'
};
// href, name, one line, extra words people search. A page another branch is still building is listed too; it shows up once its file is here.
const GROUPS = [
  { id: 'know-trailer', q: 'Which trailer does it take?', note: 'Height decides first, then how it loads.', items: [
    ['equipment.html', 'Every open deck trailer', 'Deck heights, lengths and what each one is for', 'trailer types sizes compare lowboy double drop stretch deck height dimensions'],
    ['equipment.html#will-it-fit', 'Will it fit?', 'Up to 10 pieces on one trailer', 'load planner fit calculator pieces tool', 'tool'],
    ['flatbed-freight.html', 'Flatbed', 'Loads from the side, the rear or overhead', '48 53 deck trailer'],
    ['step-deck-freight.html', 'Step deck', 'Taller freight', 'drop deck trailer tall ramps dimensions'],
    ['conestoga-freight.html', 'Conestoga', 'Covered, no tarps on the freight', 'rolling tarp covered dry trailer'],
    ['hotshot-freight.html', 'Hotshot', 'Smaller and short-notice loads', 'expedite small urgent gooseneck trailer'],
    ['rgn-freight.html', 'RGN', 'Equipment that drives on', 'lowboy removable gooseneck double drop drive on trailer'],
    ['heavy-haul.html', 'Heavy haul', 'Over legal size or weight', 'oversize overweight permit multi axle superload']
  ] },
  { id: 'know-legal', q: 'Is it legal, or does it need a permit?', note: 'Every state sets its own height. The lowest one on the route counts.', states: true, items: [
    ['size-weight-limits-by-state.html', 'Size and weight limits by state', 'Every state in one table, each limit linked to its source', 'legal width height length weight 80,000 13\'6 14 8\'6 ALLSTATES'],
    ['size-weight-limits-by-state.html#route', 'Route size check', 'Your load against the limits of each state', 'route legal check tool', 'tool'],
    ['oversize-permits-guide.html', 'Oversize and overweight permits', 'What triggers a permit, and what it takes', 'permit escort pilot car superload width wide michigan route survey frost state permits'],
    ['oversize-permits-guide.html#op-calc', 'Bridge formula check', 'Axles and spacing to pounds', 'axle weight bridge calculator tool', 'tool']
  ] },
  { id: 'know-secure', q: 'How does it get tied down?', note: 'Half the weight in tiedown strength, and a count by length.', items: [
    ['securement-guide.html', 'Cargo securement, rule by rule', 'Working load limits, edge protection, coils, lumber, pipe, machinery', 'tiedown chain strap wll 393 coil securement 392.9 393.110 393.118 393.120 393.124 393.130 393.136 rule cfr'],
    ['securement-guide.html#sg-calc', 'Tiedown check', 'How many, and how strong', 'tiedown count calculator tool', 'tool'],
    [TANK, 'How to ship a tank', 'Diameter, saddles, permits and tiedowns', 'tank vessel silo saddle cradle diameter round'],
    ['load-prep-guide.html', 'Get the load ready', 'Measure it, tarp it, load it, and a ready list to print', 'measure dimensions tarp cover forklift crane dock photo ready list prep tool', 'tool'],
    ['shipper-checklists.html', 'Shipper checklists', 'Steel and precast, one printed page each', 'checklist print pdf dock tool', 'tool']
  ] },
  { id: 'know-plan', q: 'What does it weigh, and how many trucks?', note: 'Work it out before you call.', items: [
    ['steel-weight-calculator.html', 'Steel weight calculator', 'Beams, plate, coil, pipe, tube and bar', 'steel beam plate coil pipe weight calculator tool', 'tool'],
    ['project-freight.html', 'Truck count for a project', 'A piece list in, a likely number of trucks out', 'project truck count jobsite calculator tool', 'tool'],
    ['how-many-per-truck.html', 'How many fit on a flatbed', 'Pipe, beams, plate and bundles, counted for one truck', 'pieces per truck how many bundles flatbed pipe beam plate lumber count full truckload tool', 'tool'],
    ['load-plan.html', 'Open deck load plan', 'Compare four trailers and send one page', 'load plan trailer compare flatbed step deck rgn conestoga print share tool', 'tool'],
    ['crane-day-planner.html', 'Crane day planner', 'A time for every truck and a sheet for the site', 'crane jobsite truck arrival schedule precast steel rooftop unit planner tool', 'tool'],
    ['shutdown-freight-planner.html', 'Shutdown freight planner', 'Count back from the outage to each truck', 'shutdown outage turnaround plant maintenance delivery schedule calendar planner tool', 'tool'],
    ['machine-sizes.html', 'Machine sizes and weights', 'Excavators, dozers, loaders, lifts and forklifts', 'excavator dozer loader forklift lift dimensions weight machine model cat caterpillar deere komatsu tool', 'tool'],
    ['machine-moves.html', 'Moving a machine', 'What to have ready before the truck is booked', 'excavator dozer loader machine move'],
    ['auction-pickup.html', 'Auction pickup', 'Getting a machine off the auction yard', 'auction machine pickup'],
    ['seller-to-buyer.html', 'Seller to buyer', 'A sold machine, from one yard to the other', 'dealer sold machine'],
    ['branch-transfers.html', 'Branch transfers', 'Machines between your own yards', 'dealer rental branch transfer']
  ] },
  { id: 'know-port', q: 'It lands at a port. How does it get inland?', note: 'The gate has its own rules, and they come before the load.', items: [
    [PORT, 'Port of Baltimore pickup', 'Gate rules, permits and what to have ready', 'port baltimore dundalk import machinery roro ro ro breakbulk bill of lading twic escort pickup maryland'],
    ['us-trailer-sizes-metric.html', 'US trailer sizes in metric', 'Meters and kilograms, and the trailer your machine needs', 'metric meters mm cm kg tonnes trailer dimensions converter overseas machine builder export crate ispm 15 2.59 m 36,287 kg tool', 'tool'],
    ['forwarders.html', 'For freight forwarders', 'The inland open deck leg', 'port import export forwarder ocean flat rack inland']
  ] },
  { id: 'know-freight', q: 'How does my kind of freight ship?', note: 'How it rides, what we ask, and the rule that covers it.', industries: true, items: [
    ['data-center-freight.html', 'Data center equipment', 'Generators, chillers, switchgear, transformers and UPS', 'data center datacenter generator genset chiller cooling tower switchgear ups battery power module'],
    ['industries.html', 'All industries', 'Find your freight', 'industry industries freight types']
  ] },
  { id: 'know-work', q: 'Who hauls it, and what if something goes wrong?', note: 'How a load runs with us.', items: [
    [ANSWERS, 'Twelve plain answers', 'Conestoga or tarps, wait time, overhang, price', 'faq question wait time detention price tarp overhang escort container press bill of lading NUMBERS'],
    ['how-we-work.html', 'How we work', 'From your request to delivery', 'process quote service'],
    ['carrier-vetting.html', 'Carrier vetting', 'How every carrier is checked', 'carriers fraud insurance authority vetted'],
    ['when-something-goes-wrong.html', 'When something goes wrong', 'Late truck, breakdown, damage, short count, and a damage note to print', 'damage claim late breakdown short count osd wrong trailer note tool', 'tool'],
    ['truck-canceled.html', 'Your truck canceled', 'Same-day freight', 'canceled cancelled no show same day urgent'],
    ['bids.html', 'Bids and RFPs', 'Lanes and projects out for bid', 'bid rfp lanes contract'],
    ['technology.html', 'Technology', 'The systems behind every load', 'tracking portal technology'],
    ['open-deck-market.html', 'The open deck market', 'Up, down or flat this month', 'market capacity tight loose rates season'],
    ['open-deck-lanes.html', 'Freight lanes by state', 'Where steel, lumber and machinery move by truck', 'lanes map regions']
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
    const h = H.all(a, 'h3')[0], p = H.all(a, 'p')[0];
    if (h && p && !ind.some(x => x[0] === a.attrs.href)) ind.push([a.attrs.href, H.text(h), H.text(p), ALSO[a.attrs.href] || '']);
  }
  const states = Object.keys(T.states).map(c => [ 'size-weight-limits-' + T.states[c].name.toLowerCase().replace(/ /g, '-') + '.html', T.states[c].name, 'Legal width, height, length and weight', c + ' legal size weight height width length permit limit overhang']).filter(s => has(s[0]));
  const allStates = Object.keys(T.states).map(c => c + ' ' + T.states[c].name).join(' ');
  const groups = GROUPS.map(g => Object.assign({}, g, { items: g.items.filter(x => exists(x[0].split('#')[0])).map(x => [x[0], x[1], x[2], (x[3] || '').replace('ALLSTATES', allStates).replace('NUMBERS', faqNumbers()), x[4]]) }));
  const f = groups.find(g => g.industries), l = groups.find(g => g.states);
  f.items = ind.concat(f.items); l.stateItems = states;
  return { groups, get };
}
function lost(groups, files) {
  const seen = new Set(Object.keys(LEFT_OUT));
  for (const g of groups) for (const x of g.items.concat(g.stateItems || [])) seen.add(x[0].split('#')[0]);
  return files.filter(x => !seen.has(x) && !/^(google[0-9a-f]+|portal-tool-[a-z-]+)\.html$/.test(x));      // the portal's tools are found in the portal
}
const siteFiles = () => fs.readdirSync(root).filter(f => /\.html$/.test(f));

function block(groups) {
  const li = x => `<li><a href="${esc(x[0])}"><span>${esc(x[1])}</span><i>${esc(x[2])}</i></a></li>`;
  const tools = groups.flatMap(g => g.items.filter(x => x[4] === 'tool'));
  let s = `<section class="band tight" id="know-search">
  <div class="pad"><div class="in">
    <form class="knf" id="kn-form" role="search" data-index="assets/knowledge-index.json?v=${stamp}" hidden>
      <label for="kn-q">What do you need to know?</label>
      <div class="knb"><input id="kn-q" type="search" maxlength="120" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button class="btn dark" type="submit">Search</button></div>
      <p class="kns" id="kn-say" role="status"></p>
      <ul class="glinks" id="kn-list" hidden></ul>
      <button class="knm" id="kn-more" type="button" hidden>Show all</button>
    </form>
    <nav class="knj" aria-label="Questions on this page"><h2>Or start from the question</h2><div class="gjump">${groups.map(g => `<a href="#${g.id}">${esc(g.q)}</a>`).join('')}</div></nav>
    <nav class="knj" id="free-tools" aria-label="Free tools"><h2>Or go straight to a tool</h2><div class="gjump">${tools.map(x => `<a href="${esc(x[0])}">${esc(x[1])}</a>`).join('')}</div></nav>
  </div></div>
</section>
`;
  groups.forEach((g, i) => {
    s += `
<section class="band${i % 2 ? '' : ' galv'}" id="${g.id}">
  <div class="pad"><div class="in">
    <h2 class="big">${esc(g.q)}</h2>
    <p class="lead">${esc(g.note)}</p>
    <ul class="glinks kng${g.industries ? ' k3' : ''}">
      ${g.items.map(li).join('\n      ')}
    </ul>${g.stateItems ? `
    <div class="kst"><h3>States with their own page</h3><ul>${g.stateItems.map(x => `<li><a href="${x[0]}">${esc(x[1])}</a></li>`).join('')}</ul></div>` : ''}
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
    if (x[4] === 'tool') p.w = 1;
    pages.push(p);
  }
  return { note: 'Built by tools/make-knowledge.js from the pages. Do not edit by hand.', pages };
}

// ---------- the guides ----------
const cfr = (t, s) => `<a href="https://www.ecfr.gov/current/title-${t}/section-${s}" rel="noopener">${t} CFR ${s}</a>`;
const ft = i => Math.floor(i / 12) + "'" + (i % 12) + '"';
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
  return `${head}<main id="main" tabindex="-1">
<section class="phd">
  <div class="pad"><div class="in">
    <div class="label">${esc(p.label)}</div>
    <h1>${esc(p.h1)}</h1>
    <p class="sub">${esc(p.sub)}</p>
  </div></div>
</section>
<nav class="bc" aria-label="Breadcrumb" data-pb><div class="pad"><div class="in"><ol><li><a href="index.html">Home</a></li><li><a href="resources.html">Resources</a></li><li aria-current="page">${esc(p.crumb)}</li></ol></div></div></nav>
${p.body}
</main>${foot}`;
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
  const body = `
<section class="band tight" id="tk-top">
  <div class="pad"><div class="in gtop">
    <p class="fine caveat">A plain-language summary, checked in December 2026. The regulation governs. The carrier and its driver secure the load and decide the final securement.</p>
    <nav class="gjump" aria-label="On this page"><a href="#tk-height">Will it clear?</a><a href="#tk-states">Height by state</a><a href="#tk-width">Width and permits</a><a href="#tk-tie">Saddles and tiedowns</a><a href="#tk-example">A worked example</a><a href="#tk-send">What to have ready</a><a href="#tk-sources">Sources</a></nav>
  </div></div>
</section>

<section class="band galv" id="tk-height">
  <div class="pad"><div class="in">
    <h2 class="big">Will it clear?</h2>
    <p class="lead">Deck, plus saddle, plus diameter. That sum has to stay under the lowest height limit on the route.</p>
    <table class="gtab">
      <caption>Largest tank diameter each height limit allows, with ${SADDLE}" of saddle under it</caption>
      <thead><tr><th scope="col">Trailer</th><th scope="col">Deck off the road</th><th scope="col">At ${ft(162)}</th><th scope="col">At ${ft(168)}</th></tr></thead>
      <tbody>
        ${DECKS.map(d => `<tr><th scope="row"><a href="${d[2]}">${esc(d[0])}</a></th><td>about ${ft(d[1])}</td><td>${ft(biggest(d[1], 162))}</td><td>${ft(biggest(d[1], 168))}</td></tr>`).join('\n        ')}
      </tbody>
    </table>
    <p class="note"><b>Height only.</b> These diameters land right on the limit, with no room to spare. Past 8'6" across it still takes a width permit.</p>
    <p class="note">Typical deck heights, from our <a href="equipment.html">trailer guide</a>. Real decks vary by a few inches, so the trailer gets measured. The saddle is an example. Measure from the bottom of yours to the bottom of the shell, and count any nozzle or manway on top.</p>
  </div></div>
</section>

<section class="band" id="tk-states">
  <div class="pad"><div class="in">
    <h2 class="big">The height limit changes at the state line.</h2>
    <p class="lead">There is no federal height limit. A tank that stands at a legal height in Texas can need a height permit in Tennessee.</p>
    <table class="gtab kn4">
      <caption>Legal height of the loaded truck, ten states</caption>
      <thead><tr><th scope="col">State</th><th scope="col">Height</th><th scope="col">Where it applies</th><th scope="col">Source</th></tr></thead>
      <tbody>
          ${near}
      </tbody>
    </table>
    <a class="more" href="size-weight-limits-by-state.html">Every state, with a route check</a>
  </div></div>
</section>

<section class="band galv" id="tk-width">
  <div class="pad"><div class="in">
    <h2 class="big">Past 8'6" across, it is a permit load.</h2>
    <div class="pts p3">
      <div class="pt"><h3>Width is the diameter.</h3><p>Add anything that sticks out past the shell: nozzles, ladder clips, lift lugs. Wider than 102 inches takes a permit from every state on the route.</p><p>${cfr(23, '658.15')}</p></div>
      <div class="pt"><h3>Turn the nozzles if you can.</h3><p>A tank set on its saddles with the long nozzles up is narrower and taller. With them out to the side it is lower and wider. Pick the one that needs less before the saddles are welded.</p></div>
      <div class="pt"><h3>Ask about escorts early.</h3><p>Escorts, travel hours and route surveys are set by each state's permit office. The widest and tallest tanks take the longest to clear.</p><p><a href="oversize-permits-guide.html">Permits guide</a></p></div>
    </div>
  </div></div>
</section>

<section class="band" id="tk-tie">
  <div class="pad"><div class="in">
    <h2 class="big">Saddles stop the roll. Tiedowns do the rest.</h2>
    <p class="lead">There is no tank section in the federal rules, so the general ones apply. Something has to keep a round piece from rolling: saddles, a cradle, chocks or wedges. Then two checks, and the higher count wins.</p>
    <div class="two gsplit">
      <table class="gtab">
        <caption>Fewest tiedowns for one tank by length, not blocked in front</caption>
        <thead><tr><th scope="col">Tank length</th><th scope="col">Tiedowns</th></tr></thead>
        <tbody>
          ${[10, 20, 30, 40, 50].map(l => `<tr><th scope="row">${l === 10 ? "Over 5' to 10'" : `Over ${l - 10}' to ${l}'`}</th><td>${count(l)}</td></tr>`).join('\n          ')}
        </tbody>
      </table>
      <div>
        <ul class="hexl">
          <li><b>Count.</b> By length, as in the table. ${cfr(49, '393.110')}</li>
          <li><b>Strength.</b> Together the tiedowns are rated for at least half the tank's weight. ${cfr(49, '393.106')}</li>
          <li><b>Half credit.</b> A chain from the trailer to a lug on the tank counts half its rating.</li>
          <li><b>Where.</b> At the saddles or the lift lugs. Never a nozzle.</li>
          <li><b>Coated or thin shells.</b> Say so. Straps with padding mark less than chain.</li>
        </ul>
        <a class="more" href="securement-guide.html#sg-calc">Tiedown check</a>
      </div>
    </div>
  </div></div>
</section>

<section class="band galv" id="tk-example">
  <div class="pad"><div class="in">
    <h2 class="big">One tank, three trailers.</h2>
    <p class="lead">An example, not a real load: ${ft(ex.d)} across, ${ex.len}' long, ${ex.lb.toLocaleString('en-US')} lb empty, on ${SADDLE}" saddles.</p>
    <table class="gtab">
      <caption>How tall it stands on the road</caption>
      <thead><tr><th scope="col">Trailer</th><th scope="col">Height</th><th scope="col">What that means</th></tr></thead>
      <tbody>
        <tr><th scope="row">Flatbed</th><td>${ft(tall[0])}</td><td>Over in every state in the table above</td></tr>
        <tr><th scope="row">Step deck</th><td>${ft(tall[1])}</td><td>Legal height in Texas, 6" over in Michigan</td></tr>
        <tr><th scope="row">RGN or double drop</th><td>${ft(tall[2])}</td><td>Clears, if the well is long enough. Wells run about 24' to 30'</td></tr>
      </tbody>
    </table>
    <p class="note">It is ${ft(ex.d)} wide, so it takes a width permit on all three (${cfr(23, '658.15')}). It takes at least ${count(ex.len)} tiedowns by length (${cfr(49, '393.110')}), rated together for at least ${(ex.lb / 2).toLocaleString('en-US')} lb (${cfr(49, '393.106')}).</p>
  </div></div>
</section>

<section class="band" id="tk-send">
  <div class="pad"><div class="in">
    <h2 class="big">What to have ready.</h2>
    <ul class="hexl">
      <li>Outside diameter, length, and height standing on its saddles</li>
      <li>Empty weight, and that it ships empty and clean</li>
      <li>A drawing with the saddles, lift lugs, nozzles and center of gravity</li>
      <li>Who has the crane at each end, and the ground it stands on</li>
      <li>Whether the saddles stay with the tank or come back</li>
    </ul>
    <div class="gnext"><a class="more" href="tanks-vessels-freight.html">Tank and vessel freight</a><a class="more" href="resources.html">All guides and tools</a></div>
  </div></div>
</section>

<section class="band rule" id="tk-sources">
  <div class="pad"><div class="in">
    <h2 class="big">Where the numbers come from.</h2>
    <table class="gtab gsrc">
      <thead><tr><th scope="col">Source</th><th scope="col">What it covers</th><th scope="col">Link</th></tr></thead>
      <tbody>
        <tr><th scope="row">49 CFR 393.106</th><td>Keeping cargo from rolling, and tiedown strength.</td><td><a href="https://www.ecfr.gov/current/title-49/section-393.106">eCFR 393.106</a></td></tr>
        <tr><th scope="row">49 CFR 393.110</th><td>How many tiedowns by length.</td><td><a href="https://www.ecfr.gov/current/title-49/section-393.110">eCFR 393.110</a></td></tr>
        <tr><th scope="row">23 CFR 658.15</th><td>Federal width, 102 in.</td><td><a href="https://www.ecfr.gov/current/title-23/section-658.15">eCFR 658.15</a></td></tr>
        <tr><th scope="row">State height</th><td>Each state's own page or code, linked in the table.</td><td><a href="size-weight-limits-by-state.html">State table</a></td></tr>
        <tr><th scope="row">Deck heights</th><td>Typical manufacturer figures.</td><td><a href="equipment.html">Trailer guide</a></td></tr>
      </tbody>
    </table>
  </div></div>
</section>
`;
  return { file: TANK, title: 'How to Ship a Tank: Diameter, Saddles, Permits | EFG', desc: 'Will a tank clear on a flatbed, step deck or RGN? Largest diameter by trailer, legal height by state, saddles, tiedown count and permits, with every rule linked.', label: 'Guide: tanks and vessels', crumb: 'How to ship a tank', h1: 'How to ship a tank.', sub: 'The diameter sets the width, the height and the trailer. Do these sums before the saddles are built.', body };
}

// Twelve questions, answer first. "a" and "more" are plain text, so the page and the search data say the same thing.
const E = (s, t) => [`https://www.ecfr.gov/current/title-${t || 49}/section-${s}`, `${t || 49} CFR ${s}`];
const FAQ = [
  { id: 'conestoga-or-tarps', q: 'Conestoga or tarps?', a: "Conestoga when a tarp would mark the freight, or when it loads and unloads often. Tarps when the freight is too tall to fit under the frame, or no Conestoga is nearby.", more: ["A tarp touches the freight. A Conestoga's cover rolls on a frame and doesn't."], src: [['conestoga-freight.html', 'Conestoga freight'], ['equipment.html', 'Trailer guide']] },
  { id: 'press-40000', q: 'What trailer does a 40,000 lb press take?', a: "Its height decides. Up to about 8'6\" it rides a flatbed. Up to about 10', a step deck. Taller than that, an RGN or a double drop.", more: ["The weight is close to what a legal truck can carry, and it sits in one spot. So the carrier also checks the axles and the deck, and on a lower trailer it can need an overweight permit. The federal limits are on the loaded truck, not the freight."], src: [E('658.17', 23), ['machinery-freight.html', 'Machinery freight'], ['equipment.html', 'Trailer guide']] },
  { id: 'wait-time', q: 'Who pays when the truck waits?', a: 'Whoever the written quote says. Wait time is a contract term.', more: ['Before you book, get three things in writing: how long loading is free, when the clock starts, and who signs the times. Then have the driver\'s arrival and departure times written on the bill of lading.'], src: [['how-we-work.html', 'How we work']] },
  { id: 'flatbed-price', q: 'What changes a flatbed price?', a: 'The miles, the trailer, the season, and how many trucks are near your dock that day.', more: ['After that: tarps, permits and escorts, tight appointment times, and a drop in a place trucks have trouble leaving loaded. Room on the pickup date gives more trucks a chance at it.'], src: [['how-we-work.html', 'How we work']] },
  { id: 'how-wide', q: 'How wide can a load be without a permit?', a: "8'6\", which is 102 inches, on the federal truck routes.", more: ['Some local roads allow less. Measure the widest point, including anything that sticks out past the deck.'], src: [E('658.15', 23), ['size-weight-limits-by-state.html', 'Limits by state']] },
  { id: 'how-tall', q: 'How tall can a load be?', a: "It depends on the state. Many stop at 13'6\", measured from the road, and others at 14'.", more: ['There is no federal height limit. The lowest state on the route is the one that counts, not the one you deliver to.'], src: [['size-weight-limits-by-state.html', 'Limits by state, each linked to its source']] },
  { id: 'how-heavy', q: 'How much can one truck carry?', a: 'About 48,000 lb of freight is typical on a flatbed or a step deck.', more: ['The federal limit on the Interstate is 80,000 lb for the loaded truck, with axle limits under that. What is left for freight depends on what the truck and trailer weigh empty.'], src: [E('658.17', 23), ['flatbed-freight.html', 'Flatbed freight']] },
  { id: 'how-many-tiedowns', q: 'How many tiedowns does a load need?', a: "Two for the first 10' of a piece, then one more for every 10' or part of it. A piece blocked in front can take fewer.", more: ['Together they also have to be rated for at least half the weight. Short light pieces, coils, pipe and machines on wheels or tracks have their own counts.'], src: [E('393.110'), E('393.106'), ['securement-guide.html#sg-calc', 'Tiedown check']] },
  { id: 'must-tarp', q: 'Does my freight have to be tarped?', a: 'No federal rule says freight has to be tarped against the weather. You or your customer decide.', more: ['The rule that does apply: nothing may leak, spill, blow off or fall from the truck. Loose or light freight may need a cover for that reason.'], src: [E('393.100')] },
  { id: 'overhang', q: 'How far can freight hang off the back?', a: "Past 4' it needs warning flags. How far it may hang at all is up to each state.", more: ["The flag rule also covers freight more than 4 inches past the side. Give us the length of the piece and we work from there."], src: [E('393.87'), ['size-weight-limits-by-state.html', 'Limits by state']] },
  { id: 'container', q: 'Can a shipping container go on a flatbed?', a: 'Yes, but a tall one is too high for most states.', more: ["A 9'6\" container on a 5' deck stands 14'6\". A step deck, about 3'6\" off the road, brings the same container down to 13'0\". A loaded container has its own tiedown rule."], src: [E('393.126'), ['containers-storage-units-freight.html', 'Container freight']] },
  { id: 'step-deck-or-rgn', q: 'Step deck or RGN for a machine that drives on?', a: "Step deck if it stands under about 10' and can climb ramps. RGN if it is taller, or can't.", more: ['On an RGN the front of the trailer comes off and the machine drives on from the ground. A machine on wheels or tracks that weighs 10,000 lb or more takes at least four tiedowns on either one.'], src: [E('393.130'), ['rgn-freight.html', 'RGN freight'], ['step-deck-freight.html', 'Step deck freight']] }
];
function answers() {
  const body = `
<section class="band tight" id="oa-list">
  <div class="pad"><div class="in">
    <nav class="gjump" aria-label="The questions">${FAQ.map(f => `<a href="#${f.id}">${esc(f.q)}</a>`).join('')}</nav>
    <div class="knan">
      ${FAQ.map(f => `<article id="${f.id}"><h2>${esc(f.q)}</h2><div><p>${esc(f.a)}</p>${(f.more || []).map(m => `<p>${esc(m)}</p>`).join('')}<p class="src">${f.src.map(s => `<a href="${s[0]}"${/^https/.test(s[0]) ? ' rel="noopener"' : ''}>${esc(s[1])}</a>`).join(' ')}</p></div></article>`).join('\n      ')}
    </div>
    <p class="note">Trailer figures are typical ones. Trailers vary, so the truck is checked against your load before we quote. The carrier and its driver decide the final securement.</p>
    <div class="gnext"><a class="more" href="resources.html">All guides and tools</a></div>
  </div></div>
</section>
`;
  return { file: ANSWERS, title: 'Open Deck Shipping Questions, Answered Plainly | EFG', desc: 'Conestoga or tarps, who pays wait time, how wide and how tall without a permit, how many tiedowns. Twelve short answers for shippers, each with its source.', label: 'Plain answers', crumb: 'Plain answers', h1: 'Twelve questions, answered plainly.', sub: 'The answer first, then the reason, then where it comes from.', body, faq: FAQ };
}

// Port of Baltimore. Every fact is from the port's own pages, opened December 23, 2026. Gate hours and phone numbers are left to the port: they change.
const MPA = (f, t) => `<a href="https://mpa.maryland.gov/Pages/${f}.aspx" rel="noopener">${t}</a>`;
function port() {
  const md = T.states.MD.limits, src = T.sources[md.height.src]; if (md.height.federal) throw new Error('no Maryland height');
  const office = `<a href="${esc(T.states.MD.office.url)}" rel="noopener">${esc(T.states.MD.office.name)}</a>`;
  const body = `
<section class="band tight" id="pb-top">
  <div class="pad"><div class="in gtop">
    <p class="fine caveat">Read from the port's own pages in December 2026. We don't speak for the port. Gate rules change, so check with the terminal before a truck is sent.</p>
    <nav class="gjump" aria-label="On this page"><a href="#pb-where">Where it lands</a><a href="#pb-gate">Getting through the gate</a><a href="#pb-permit">Permits out of the port</a><a href="#pb-ready">What to have ready</a><a href="#pb-sources">Sources</a></nav>
  </div></div>
</section>

<section class="band galv" id="pb-where">
  <div class="pad"><div class="in">
    <h2 class="big">Machinery comes in at Dundalk.</h2>
    <p class="lead">Dundalk Marine Terminal takes roll-on machines, breakbulk and project cargo. The port calls itself the leading US port for combines, tractors and hay balers, and for importing excavators and backhoes.</p>
    <table class="gtab">
      <caption>Dundalk Marine Terminal, from the port's page</caption>
      <thead><tr><th scope="col">What</th><th scope="col">Figure</th><th scope="col">Source</th></tr></thead>
      <tbody>
        <tr><th scope="row">To I-695</th><td>1.5 miles</td><td>${MPA('dundalk-marine-terminal', 'Dundalk page')}</td></tr>
        <tr><th scope="row">To I-95</th><td>2.5 miles</td><td>${MPA('dundalk-marine-terminal', 'Dundalk page')}</td></tr>
        <tr><th scope="row">Outside storage, roll-on cargo</th><td>93 acres</td><td>${MPA('dundalk-marine-terminal', 'Dundalk page')}</td></tr>
        <tr><th scope="row">Outside storage, breakbulk</th><td>20.1 acres</td><td>${MPA('dundalk-marine-terminal', 'Dundalk page')}</td></tr>
      </tbody>
    </table>
    <p class="note">The port has other terminals. Get the terminal's name from your forwarder or the ship line before anything else.</p>
  </div></div>
</section>

<section class="band" id="pb-gate">
  <div class="pad"><div class="in">
    <h2 class="big">The driver has to be cleared before the gate.</h2>
    <div class="pts p3">
      <div class="pt"><h3>Registered first.</h3><p>The trucking company and the driver both have to be registered with eModal and Trucker Check before they come in. A driver who isn't gets turned away.</p><p>${MPA('truckers', 'Port page for truckers')}</p></div>
      <div class="pt"><h3>A TWIC card, or an escort.</h3><p>A driver with a TWIC card can go in alone. TWIC is the federal port worker ID. A driver without one needs an escort from a company the port has approved.</p><p>${MPA('port-twic-regulations', 'Port TWIC rules')}</p></div>
      <div class="pt"><h3>The escort is set up ahead.</h3><p>It is arranged straight with the escort company, not at the gate. So the carrier has to know early whether its driver has a card.</p><p>${MPA('port-twic-regulations', 'Approved escort companies')}</p></div>
    </div>
  </div></div>
</section>

<section class="band galv" id="pb-permit">
  <div class="pad"><div class="in">
    <h2 class="big">The port doesn't issue road permits.</h2>
    <p class="lead">An oversize machine needs its permits in hand before it leaves the terminal. The carrier gets them.</p>
    <table class="gtab gsrc">
      <thead><tr><th scope="col">Whose road</th><th scope="col">What to know</th><th scope="col">Link</th></tr></thead>
      <tbody>
        <tr><th scope="row">Maryland</th><td>Legal height is ${ft(md.height.max)} loaded. Taller takes a state permit.</td><td><a href="${esc(src.url)}" rel="noopener">State permit manual</a></td></tr>
        <tr><th scope="row">Federal truck routes</th><td>Legal width is 8'6". Wider takes a permit in every state on the route.</td><td><a href="https://www.ecfr.gov/current/title-23/section-658.15" rel="noopener">23 CFR 658.15</a></td></tr>
        <tr><th scope="row">Baltimore City</th><td>The city has its own hauling permit for its streets.</td><td>${MPA('permit-info', 'Port permit page')}</td></tr>
        <tr><th scope="row">Every state after</th><td>Each one sets its own height, weight and escorts.</td><td><a href="size-weight-limits-by-state.html#route">Route size check</a></td></tr>
      </tbody>
    </table>
    <p class="note">State permits come from ${office}.</p>
  </div></div>
</section>

<section class="band" id="pb-ready">
  <div class="pad"><div class="in">
    <h2 class="big">What to have ready.</h2>
    <ul class="hexl">
      <li>The terminal's name, the ship's name and the bill of lading number</li>
      <li>Whether customs and the ship line have both released it</li>
      <li>The last day it can sit there free, in writing from the terminal or the forwarder</li>
      <li>Length, width, height and weight as it stands, with buckets and blades on or off</li>
      <li>Whether it drives, and who has the key. If not, who lifts it on</li>
      <li>Loose parts and crates that travel with it</li>
      <li>The delivery address, and how it comes off the truck there</li>
    </ul>
    <div class="gnext"><a class="more" href="forwarders.html">For freight forwarders</a><a class="more" href="us-trailer-sizes-metric.html">US trailer sizes in metric</a><a class="more" href="rgn-freight.html">RGN freight</a><a class="more" href="resources.html">All guides and tools</a></div>
  </div></div>
</section>

<section class="band rule" id="pb-sources">
  <div class="pad"><div class="in">
    <h2 class="big">Where this comes from.</h2>
    <table class="gtab gsrc">
      <thead><tr><th scope="col">Source</th><th scope="col">What it covers</th><th scope="col">Link</th></tr></thead>
      <tbody>
        <tr><th scope="row">Port, Dundalk</th><td>What the terminal handles, storage and highway distance.</td><td>${MPA('dundalk-marine-terminal', 'Dundalk Marine Terminal')}</td></tr>
        <tr><th scope="row">Port, roll-on cargo</th><td>Farm and construction machinery.</td><td>${MPA('roro', 'Roll-on cargo')}</td></tr>
        <tr><th scope="row">Port, truckers</th><td>Registration and TWIC.</td><td>${MPA('truckers', 'Truckers')}</td></tr>
        <tr><th scope="row">Port, TWIC rules</th><td>Escorts for drivers without a card.</td><td>${MPA('port-twic-regulations', 'TWIC regulations')}</td></tr>
        <tr><th scope="row">Port, permits</th><td>Who issues road permits. The port doesn't.</td><td>${MPA('permit-info', 'Permit information')}</td></tr>
      </tbody>
    </table>
  </div></div>
</section>
`;
  return { file: PORT, title: 'Port of Baltimore Machinery Pickup: Gate and Permits | EFG', desc: 'Picking up a machine or breakbulk at the Port of Baltimore: driver registration, TWIC cards, who issues the oversize permits, and what to have ready.', label: 'Guide: port pickup', crumb: 'Port of Baltimore pickup', h1: 'Picking up a machine at the Port of Baltimore.', sub: 'What the gate asks of the truck, who issues the permits, and what you need in hand before one is sent.', body };
}

function build() {
  const pages = {};
  let res = read('resources.html');
  const a = res.indexOf('<!-- know:start -->'), b = res.indexOf('<!-- know:end -->');
  if (a < 0 || b < a) throw new Error('resources.html has lost its know: marks');
  pages[TANK] = shell(res, tank()); pages[PORT] = shell(res, port()); pages[ANSWERS] = shell(res, answers());
  const { groups, get } = collect(pages), gone = lost(groups, siteFiles());
  if (gone.length) throw new Error('Not in the knowledge center: ' + gone.join(', ') + '. Add each to GROUPS or LEFT_OUT in tools/make-knowledge.js.');
  const json = JSON.stringify(index(groups, get)).replace('"pages":[', '"pages":[\n').replace(/\},\{/g, '},\n{') + '\n';
  stamp = require('crypto').createHash('sha256').update(json).digest('hex').slice(0, 8);
  res = res.slice(0, a) + '<!-- know:start -->\n' + block(groups) + '\n' + res.slice(b);
  return Object.assign({ 'resources.html': res, 'assets/knowledge-index.json': json }, Object.fromEntries(GUIDES.map(f => [f, pages[f]])));
}
module.exports = { GROUPS, LEFT_OUT, FAQ, DECKS, SADDLE, TANK, PORT, ANSWERS, GUIDES, collect, lost, siteFiles, build, biggest, count, ft };
if (require.main === module) {
  let out; try { out = build(); } catch (e) { console.error(e.message); process.exit(1); }
  const check = process.argv.includes('--check'); let bad = 0;
  for (const f in out) {
    if (check) { if (!has(f) || read(f) !== out[f]) { console.log('OUT OF DATE ' + f); bad++; } } else { fs.writeFileSync(path.join(root, f), out[f]); console.log('wrote ' + f + ' ' + Buffer.byteLength(out[f])); }
  }
  if (check && !bad) console.log('knowledge center matches the pages');
  process.exit(bad ? 1 : 0);
}
