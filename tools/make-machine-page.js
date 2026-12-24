// Builds machine-sizes.html from assets/machine-sizes.json, with the trailer rules in assets/quote-tools.js.
// node tools/make-machine-page.js          writes the page
// node tools/make-machine-page.js --check  says whether the page is up to date
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const Q = require('../assets/quote-tools.js'), M = require('../assets/machine-sizes.js');
const D = JSON.parse(fs.readFileSync(path.join(root, 'assets/machine-sizes.json'), 'utf8')).machines;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FILE = 'machine-sizes.html', URL = 'https://efg-usa.com/' + FILE;
const TITLE = 'Excavator and Equipment Dimensions and Weights | EFG';
const DESC = 'Length, width, height and weight for ' + D.length + ' excavators, dozers, loaders, lifts and forklifts, read from the makers. See the likely trailer and what needs a permit.';

// the header, footer and scripts come from a page that is already right
const src = fs.readFileSync(path.join(root, 'steel-weight-calculator.html'), 'utf8');
const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw Error('steel-weight-calculator.html no longer has ' + a); return src.slice(i, j); };
const v = f => { const m = src.match(new RegExp('assets/' + f.replace('.', '\\.') + '\\?v=(\\d+)')); return 'assets/' + f + (m ? '?v=' + m[1] : ''); };
const TRACK = cut('<script>(function(ss,ex)', '<link rel="stylesheet" href="assets/quote-tools.css').trim();
const TOP = cut('<a class="skip"', '<main'), FOOT = cut('<footer class="ft">', '<script src="assets/quote-tools.js'), BEACON = cut('<!-- Cloudflare Web Analytics -->', '</body>').trim();

const nb = s => String(s).replace(/ (?=ft|in\b|lb|\d)/g, '&nbsp;').replace(/&nbsp;in&nbsp;/g, '&nbsp;in ');
const PLURAL = { excavator: 'Excavators', dozer: 'Dozers', 'wheel loader': 'Wheel loaders', 'skid steer': 'Skid steers', 'track loader': 'Compact track loaders', telehandler: 'Telehandlers', 'boom lift': 'Boom lifts', 'scissor lift': 'Scissor lifts', roller: 'Rollers', forklift: 'Forklifts', tractor: 'Tractors', crane: 'Rough terrain cranes' };
const row = cells => '<tr role="row">' + cells.map((c, i) => `<td role="cell"${c[0] ? ` data-k="${c[0]}"` : ''}>${c[1]}</td>`).join('') + '</tr>';
const table = (heads, rows, cls) => `<table class="itb mz-tab${cls || ''}" role="table"><thead role="rowgroup"><tr role="row">${heads.map(h => `<th scope="col" role="columnheader">${h}</th>`).join('')}</tr></thead><tbody role="rowgroup">${rows.join('')}</tbody></table>`;
const over = r => { const o = ['width', 'height', 'weight'].filter(k => r.over[k]); return o.length ? 'Over ' + (o.length > 1 ? o.slice(0, -1).join(', ') + ' and ' + o[o.length - 1] : o[0]) : ''; };

const groups = Object.keys(PLURAL).map(t => {
  const list = D.filter(m => m.type === t);
  return `<details class="mz-all"><summary>${PLURAL[t]} (${list.length})</summary>${table(['Machine', 'Length', 'Width', 'Height', 'Weight', 'Likely trailer', 'Legal limits', 'Source'], list.map(m => {
    const p = M.piece(m), c = M.checks(m, Q), r = c.r, close = c.rows.filter(x => x.s === 'close').map(x => x.k.toLowerCase());
    return row([['', `<a href="#m=${m.id}">${esc(M.name(m))}</a>`], ['Length', nb(Q.say(p.l))], ['Width', nb(Q.say(p.w))], ['Height', nb(Q.say(p.h))], ['Weight', nb(Q.commas(p.wt) + ' lb')], ['Likely trailer', r.name], ['Legal limits', [over(r), close.length ? 'Check ' + close.join(' and ') : ''].filter(Boolean).join('. ') || 'Inside'], ['Source', `<a href="${esc(m.source)}" target="_blank" rel="noopener" aria-label="Source for ${esc(M.name(m))}">${m.source_kind === 'sheet' ? 'Sheet' : 'Page'}</a>`]]);
  }))}</details>`;
}).join('\n    ');

// excavators by weight: what each class turns into on a trailer, worked out from the rows above
const range = (a, f) => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? nb(f(lo)) : nb(f(lo)) + ' to ' + nb(f(hi)); };
const EX = D.filter(m => m.type === 'excavator');
const CLASSES = [['Under 10,000 lb', 0, 1e4], ['10,000 to 25,000 lb', 1e4, 25e3], ['25,000 to 48,000 lb', 25e3, 48e3], ['Over 48,000 lb', 48e3, 1e9]].map(c => {
  const list = EX.filter(m => m.weight_lb >= c[1] && m.weight_lb < c[2]), rs = list.map(m => Q.evaluate([M.piece(m)])), n = k => rs.filter(r => r.over[k]).length, of = x => x === list.length ? 'all' : x + ' of ' + list.length;
  const names = [...new Set(rs.map(r => r.name))], lines = ['width', 'height', 'weight'].filter(n), every = lines.filter(k => n(k) === list.length), some = lines.filter(k => n(k) < list.length).map(k => `${of(n(k))} over ${k}`), said = (every.length ? ['All over ' + every.join(' and ')] : []).concat(some).join(', ');
  return row([['', c[0]], ['In the list', list.length], ['Width', range(list.map(m => M.piece(m).w), Q.say)], ['Height', range(list.map(m => M.piece(m).h), Q.say)], ['Likely trailer', names.join(' or ')], ['Legal limits', said || 'All inside']]);
});

const crumbs = [['Home', 'https://efg-usa.com/'], ['Resources', 'https://efg-usa.com/resources.html'], ['Machine sizes', URL]];
const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] })) };
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<!-- Made by tools/make-machine-page.js from assets/machine-sizes.json. Change those, not this file. -->
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<link rel="canonical" href="${URL}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Engineered Freight Group">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(DESC)}">
<meta property="og:url" content="${URL}">
<meta property="og:image" content="https://efg-usa.com/assets/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Engineered Freight Group.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(TITLE)}">
<meta name="twitter:description" content="${esc(DESC)}">
<meta name="twitter:image" content="https://efg-usa.com/assets/og.png">
<meta name="twitter:image:alt" content="Engineered Freight Group.">
<meta name="theme-color" content="#1F2328">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="assets/fonts/overpass-900.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/overpass-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/overpass-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/overpass-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${v('site.css')}">
<link rel="stylesheet" href="${v('motion.css')}"><link rel="stylesheet" href="${v('look.css')}">
${TRACK}
<link rel="stylesheet" href="${v('quote-tools.css')}"><link rel="stylesheet" href="assets/machine-sizes.css?v=4">
<script type="application/ld+json" data-pb>${JSON.stringify(ld)}</script>
</head>
<body>
${TOP}<main id="main" tabindex="-1">
<section class="phd">
  <div class="pad"><div class="in">
    <div class="label">Machine sizes</div>
    <h1>Machine sizes and weights.</h1>
    <p class="sub">Type the make and model. You get its size and weight, a likely trailer, and whether it is over a legal limit.</p>
  </div></div>
</section>
<nav class="bc" aria-label="Breadcrumb" data-pb><div class="pad"><div class="in"><ol><li><a href="index.html">Home</a></li><li><a href="resources.html">Resources</a></li><li aria-current="page">Machine sizes</li></ol></div></div></nav>

<section class="band galv tight" id="find">
  <div class="pad"><div class="in">
    <noscript><p class="lead">The lookup needs JavaScript. Every machine is in the tables below.</p></noscript>
    <div class="mz" id="mz" hidden><div class="mz-in"></div></div>
  </div></div>
</section>

<section class="band" id="what-changes-it">
  <div class="pad"><div class="in">
    <h2 class="big">What changes the numbers.</h2>
    <p class="lead">The list holds one build of each machine. Yours may differ. Measure it the way it will ship.</p>
    <div class="pts"><div class="pt"><h3>Buckets</h3><p>A loader is often listed without its bucket. The bucket adds length, and it can be the widest part.</p></div><div class="pt"><h3>Blades</h3><p>A blade is usually wider than the tracks. A Cat D2 is 6 ft 7.25 in wide without its blade and 9 ft 1.5 in with it.</p></div><div class="pt"><h3>Counterweights</h3><p>They move the weight a lot. On a Tadano GR-1000XL-4 crane the counterweight comes off, and it is 20,100 lb.</p></div><div class="pt"><h3>Track shoes</h3><p>Wide shoes make a wide machine. A Cat 336 goes from 10 ft 5.75 in to 11 ft 9.5 in on 33 in shoes.</p></div><div class="pt"><h3>Forks</h3><p>Forklifts and telehandlers are listed to the face of the forks or the carriage. Forks left on add their own length.</p></div><div class="pt"><h3>Rails, booms and masts</h3><p>Heights are for the lowered or stowed position. Folding the rails on a Skyjack SJ4740 takes it from 8 ft 3.5 in to 6 ft 7.5 in.</p></div></div>
  </div></div>
</section>

<section class="band galv" id="excavators">
  <div class="pad"><div class="in">
    <h2 class="big">Shipping an excavator, by weight.</h2>
    <p class="lead">From the ${EX.length} excavators in the list. Width runs out first, then weight.</p>
    ${table(['Weight', 'In the list', 'Width', 'Height', 'Likely trailer', 'Legal limits'], CLASSES)}
    <p class="note">An excavator drives on, so the deck has to be one it can reach. A step deck needs ramps. On an RGN the front comes off and the machine drives up.</p>
    <div class="iguides"><a class="more" href="rgn-freight.html">RGN freight</a><a class="more" href="step-deck-freight.html">Step deck freight</a><a class="more" href="oversize-permits-guide.html">Permits guide</a></div>
  </div></div>
</section>

<section class="band" id="all-machines">
  <div class="pad"><div class="in">
    <h2 class="big">Every machine in the list.</h2>
    <p class="lead">${D.length} machines. Each one is here because we read all four numbers on the maker&rsquo;s own page or spec sheet, in December 2026. Pick a name to open it in the lookup.</p>
    <div class="mz-lists">
    ${groups}
    </div>
    <p class="note">Sizes are rounded up to a quarter inch. Trailers and limits are worked out on paper from typical decks: 8 ft 6 in wide, 13 ft 6 in tall on the trailer, 80,000 lb gross. &ldquo;Check&rdquo; means it is close to the limit, or the maker&rsquo;s figure leaves out a bucket or blade, so it gets measured. See <a href="size-weight-limits-by-state.html">limits by state</a>.</p>
  </div></div>
</section>
</main>
${FOOT.trim()}

<script src="${v('quote-tools.js')}" defer></script>
<script src="assets/machine-sizes.js?v=4" defer></script>
<script src="${v('site.js')}" defer></script>
<script src="${v('motion.js')}" defer></script>
<script src="assets/visit-log.js" defer></script>
<script src="assets/request-retry.js?v=1" defer></script>
${BEACON}
</body>
</html>
`;
const at = path.join(root, FILE);
if (process.argv.includes('--check')) { const same = fs.existsSync(at) && fs.readFileSync(at, 'utf8') === html; console.log(same ? 'up to date' : FILE + ' is out of date: run node tools/make-machine-page.js'); process.exit(same ? 0 : 1); }
fs.writeFileSync(at, html); console.log('wrote ' + FILE + ', ' + D.length + ' machines, ' + Math.round(html.length / 1024) + ' KB');
