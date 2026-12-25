// Builds size-weight-limits-by-state.html and one page per state that earns it, from assets/state-limits.json.
// node tools/make-state-pages.js          writes the pages
// node tools/make-state-pages.js --check  exits 1 if a page on disk no longer matches the table
// Legal limits only. Nothing here states an escort, police or travel-hour rule. What was collected is not verified and is kept outside this folder, which is the website.
// A state gets a page only when all four legal numbers are the state's own and it has three or more sourced notes the main table doesn't show.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const T = require('../assets/state-limits.json'), R = require('../assets/state-limits-check.js');
// the shared files carry the version Home carries, so raising one (vers.py) never leaves this builder behind
const HOME = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ver = f => { const m = HOME.match(new RegExp('assets/' + f.replace('.', '\\.') + '\\?v=(\\d+)')); if (!m) throw Error('Home does not load ' + f); return m[1]; };
const V = { site: ver('site.css'), motion: ver('motion.css'), look: ver('look.css'), own: 3, js: 2, siteJs: ver('site.js'), motionJs: ver('motion.js') };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const txt = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const date = d => { const [y, m, n] = d.split('-').map(Number); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1] + ' ' + n + ', ' + y; };
const slug = c => 'size-weight-limits-' + T.states[c].name.toLowerCase().replace(/ /g, '-') + '.html';
const KIND = { width: 'Width', height: 'Height', trailer: 'Trailer length', overall: 'Truck and trailer together', gross: 'Gross weight' };
const ESCORT = 'Oversize loads may also need escorts, police or set travel hours here. The permit office decides.';
const complete = c => {
  const s = T.states[c], l = s.limits, own = x => x && !x.federal;
  return !!(own(l.width) && own(l.height) && (own(l.trailer) || own(l.overall) && l.overall.max) && own(l.gross) && s.notes.length > 2 && TRUCK[c]);
};

// The line under each state page's heading. No numbers here: they belong in the table.
const WORDS = {
  AL: 'Lane width sets the legal width here, and the longest trailers have to stay on designated highways.',
  AR: 'Arkansas looks at the trailer, not the whole rig, and allows a taller load than Tennessee or Mississippi next door.',
  DE: 'Delaware has one set of lengths for Interstates and US routes and a shorter one for everything else.',
  FL: 'Florida cares where the kingpin sits. That distance decides how long the trailer may be.',
  KY: 'Kentucky puts its roads in classes, and the legal weight falls with the class.',
  LA: 'Louisiana allows a very long trailer on its truck routes and a taller load on the Interstate.',
  MI: 'Our home state. Leaving a designated highway makes the legal truck narrower and shorter.',
  MO: 'Missouri lets a load stand taller near the Interstate than it does farther out.',
  NY: 'New York has two sets of lengths: one for its main truck highways and one for ordinary state roads.',
  OH: 'Ohio prints its size law on one form, with the section number next to each limit.',
  OK: 'Oklahoma has different heights for county roads and highways, and two weights.',
  OR: 'Oregon sorts its highways into groups. The group decides how long the whole rig may be.',
  TN: 'Tennessee measures the trailer from the kingpin back, not from its nose, and then measures to the axles.',
  TX: 'Texas is generous: a longer trailer and a taller load than most states.',
  WA: 'Washington sets a high ceiling on weight, then limits it by tires, axles and spacing.',
  WV: 'West Virginia changes the limits by who owns the road: Interstate, state route or county.',
  WI: 'Wisconsin measures tractor and trailer together, except on the highways it has designated.'
};
// One made-up truck for each state with a page, worked by hand from the numbers in the table. A state without one gets no page.
const TRUCK = {
  AL: "Aluminum extrusions fill a 57' trailer. It is legal on a designated highway with the kingpin set right. Deliver to a plant on a county road that nobody designated and the trailer is 3'6\" too long before the weight even comes up.",
  AR: "A skidded pump stands 13'10\" tall on a step deck. Legal in Arkansas with 2\" to spare. Cross into Tennessee, where the line is 13'6\", and the same pump needs a permit without anything on the truck having moved.",
  DE: "Precast steps ride a 48' flatbed behind a day cab, 62' bumper to bumper. No trouble on a US route. Turn onto a state road for the jobsite and the rig is 2' over.",
  FL: "Roof trusses come down on a 53' trailer with the axles slid all the way back, 43' from the kingpin. Too far for Florida. Slide the tandems forward 2' and check the weight again, or the trailer counts as 5' too long.",
  KY: "A coil line drive goes to a shop at the end of a Class A road, 58,000 lb with the truck. That total is far under the Interstate figure. On the last stretch it is 14,000 lb over.",
  LA: "A tank skid measures 13'9\" from the ground. It runs legal across the state on the Interstate and is 3\" too tall the minute it takes the exit.",
  MI: "A stamping press frame, 100\" wide, sits on a 53' trailer. On designated highways both numbers pass. The last few miles aren't designated: now the frame is 4\" too wide and the trailer 3' too long. Ask what road the dock is on.",
  MO: "A switchgear section stands 13'11\" on a lowboy. Near the Interstate it is legal by an inch. More than 10 air miles out it is 5\" too tall, and inside a commercial zone it would have had over a foot to spare.",
  NY: "Structural tube loads on a 53' flatbed for a fabricator upstate. The highway part of the trip can be fine while the village street at the end allows 48'. Give the full street address, not only the city.",
  OH: "A die set weighs enough to put the truck at 83,500 lb. Adding an axle would help in some states. In Ohio the total still stops at 80,000 lb, so it is 3,500 lb over either way.",
  OK: "A separator package comes off the line at 13'8\". By the rule book it passes on a US highway and fails on the county road to the lease. By the permit page it fails on both. That is a phone call, not a guess.",
  OR: "Glulam beams ride a 53' trailer behind a sleeper tractor, 70' in all. On a designated route nobody measures the 70'. On a Group 1 highway it is 10' over with the very same trailer.",
  TN: "Bar joists sit on a 53' trailer. The kingpin is about 3' back from the nose, so kingpin to tail comes to roughly 50'. That is right at the line. Measure the real trailer, to the tail and to the rear axles, before you call it legal.",
  TX: "Drill pipe racked in 58' joints needs a trailer to match. A 59' semitrailer behind a tractor is legal here. In this table only Oklahoma and Louisiana allow more, so check the next state before the truck leaves.",
  WA: "A flatbed carries poles that hang 16' behind the center of the last axle. Width and height both pass. The overhang alone puts it 1' past the line.",
  WV: "A mine conveyor frame is 8'4\" wide. That passes on every numbered highway. The local road up to the portal has 9' lanes, so the limit there is 8' and the frame is 4\" over.",
  WI: "A paper roll cradle rides a 53' trailer behind a long sleeper, 77' in all. On a highway the state has designated, those 77' are nobody's concern. If the mill sits on one it hasn't, the rig is 2' over at the gate."
};
const verified = c => { const l = T.states[c].limits; return !!(l.width && !l.width.federal && l.height && (l.trailer || l.overall && l.overall.max) && l.gross && !l.gross.federal); };
const FULL = Object.keys(T.states).filter(complete);
const NEXT = { AL: 'FL GA MS TN', AK: '', AZ: 'CA CO NV NM UT', AR: 'LA MS MO OK TN TX', CA: 'AZ NV OR', CO: 'AZ KS NE NM OK UT WY', CT: 'MA NY RI', DE: 'MD NJ PA', DC: 'MD VA', FL: 'AL GA', GA: 'AL FL NC SC TN', HI: '', ID: 'MT NV OR UT WA WY', IL: 'IN IA KY MO WI', IN: 'IL KY MI OH', IA: 'IL MN MO NE SD WI', KS: 'CO MO NE OK', KY: 'IL IN MO OH TN VA WV', LA: 'AR MS TX', ME: 'NH', MD: 'DE PA VA WV DC', MA: 'CT NH NY RI VT', MI: 'IN OH WI', MN: 'IA ND SD WI', MS: 'AL AR LA TN', MO: 'AR IL IA KS KY NE OK TN', MT: 'ID ND SD WY', NE: 'CO IA KS MO SD WY', NV: 'AZ CA ID OR UT', NH: 'ME MA VT', NJ: 'DE NY PA', NM: 'AZ CO OK TX', NY: 'CT MA NJ PA VT', NC: 'GA SC TN VA', ND: 'MN MT SD', OH: 'IN KY MI PA WV', OK: 'AR CO KS MO NM TX', OR: 'CA ID NV WA', PA: 'DE MD NJ NY OH WV', RI: 'CT MA', SC: 'GA NC', SD: 'IA MN MT NE ND WY', TN: 'AL AR GA KY MS MO NC VA', TX: 'AR LA NM OK', UT: 'AZ CO ID NV WY', VT: 'MA NH NY', VA: 'KY MD NC TN WV DC', WA: 'ID OR', WV: 'KY MD OH PA VA', WI: 'IL IA MI MN', WY: 'CO ID MT NE SD UT' };
// column, row of each state in the tile map
const TILE = { AK: [1, 1], ME: [11, 1], VT: [10, 2], NH: [11, 2], WA: [1, 3], ID: [2, 3], MT: [3, 3], ND: [4, 3], MN: [5, 3], IL: [6, 3], WI: [7, 3], MI: [8, 3], NY: [9, 3], RI: [10, 3], MA: [11, 3], OR: [1, 4], NV: [2, 4], WY: [3, 4], SD: [4, 4], IA: [5, 4], IN: [6, 4], OH: [7, 4], PA: [8, 4], NJ: [9, 4], CT: [10, 4], CA: [1, 5], UT: [2, 5], CO: [3, 5], NE: [4, 5], MO: [5, 5], KY: [6, 5], WV: [7, 5], VA: [8, 5], MD: [9, 5], DE: [10, 5], AZ: [2, 6], NM: [3, 6], KS: [4, 6], AR: [5, 6], TN: [6, 6], NC: [7, 6], SC: [8, 6], DC: [9, 6], OK: [4, 7], LA: [5, 7], MS: [6, 7], AL: [7, 7], GA: [8, 7], HI: [1, 8], TX: [4, 8], FL: [9, 8] };

const chrome = fs.readFileSync(path.join(root, 'steel-weight-calculator.html'), 'utf8');
const between = (a, b) => { const i = chrome.indexOf(a), j = chrome.indexOf(b, i); if (i < 0 || j < 0) throw Error('steel-weight-calculator.html no longer has ' + a); return chrome.slice(i, j); };
const TOP = between('<a class="skip"', '<main'), FOOT = between('<footer class="ft">', '<script src="assets/quote-tools.js');
const TRACK = between('<script>(function(ss,ex)', '<link rel="stylesheet" href="assets/quote-tools.css'), BEACON = between('<!-- Cloudflare Web Analytics -->', '</body>');

function page(o) {
  const url = 'https://efg-usa.com/' + o.file, crumbs = [['Home', 'https://efg-usa.com/'], ['Oversize permits guide', 'https://efg-usa.com/oversize-permits-guide.html']].concat(o.up || [], [[o.crumb, url]]);
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] })) };
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<!-- Made by tools/make-state-pages.js from assets/state-limits.json. Change those, not this file. -->
<title>${txt(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Engineered Freight Group">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="https://efg-usa.com/assets/og-2.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Engineered Freight Group.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<meta name="twitter:image" content="https://efg-usa.com/assets/og-2.jpg">
<meta name="twitter:image:alt" content="Engineered Freight Group.">
<meta name="theme-color" content="#1F2328">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preload" href="assets/fonts/overpass-900.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/overpass-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/overpass-700.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="assets/fonts/overpass-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/site.css?v=${V.site}">
<link rel="stylesheet" href="assets/motion.css?v=${V.motion}"><link rel="stylesheet" href="assets/look.css?v=${V.look}">
${TRACK.trim()}
<link rel="stylesheet" href="assets/state-limits.css?v=${V.own}">
<script type="application/ld+json" data-pb>${JSON.stringify(ld)}</script>
</head>
<body>
${TOP}<main id="main" tabindex="-1">
<section class="phd">
  <div class="pad"><div class="in">
    <div class="label">${txt(o.label)}</div>
    <h1>${txt(o.h1)}</h1>
    <p class="sub">${txt(o.sub)}</p>
  </div></div>
</section>
<nav class="bc" aria-label="Breadcrumb" data-pb><div class="pad"><div class="in"><ol>${crumbs.slice(0, -1).map(c => `<li><a href="${c[1].replace('https://efg-usa.com/', '') || 'index.html'}">${txt(c[0])}</a></li>`).join('')}<li aria-current="page">${txt(o.crumb)}</li></ol></div></div></nav>

${o.body}
</main>
${FOOT}${o.scripts || ''}<script src="assets/site.js?v=${V.siteJs}" defer></script>
<script src="assets/motion.js?v=${V.motionJs}" defer></script>
<script src="assets/visit-log.js" defer></script>
<script src="assets/request-retry.js?v=1" defer></script>
${BEACON}</body>
</html>
`;
}
const link = (url, t) => `<a href="${esc(url)}" rel="noopener">${txt(t)}</a>`;
const mon = d => date(d).replace(/^(...)[a-z]*/, '$1');
const copy = s => s.savedCopy && s.savedCopy < s.opened ? `, copy of ${mon(s.savedCopy)}` : s.storedCopy ? ', undated copy' : '';
const from = f => { const s = T.sources[f.src]; return `${link(s.url, s.title)}<span class="at">${txt(f.at)}</span><span class="at">Checked ${mon(s.opened)}${copy(s)}</span>`; };
const both = f => [f].concat(f.lower && f.lower.src && f.lower.src !== f.src ? f.lower : [], f.also || []).map(from).join('');
// On a state page the place links to the official page, and the titles are listed once at the end. The day is in the column head.
const cite = (f, refs) => { if (!refs.includes(f.src)) refs.push(f.src); return `${link(T.sources[f.src].url, f.at)}<span class="at rf">[${refs.indexOf(f.src) + 1}]</span>`; };
const ask = c => link(T.states[c].office.url, 'ask the state');
const escort = c => `${ESCORT} ${link(T.states[c].office.url, T.states[c].office.name)}`;
// A number is never printed without its condition, or the words that the page states none. R.when adds the axle clause to every weight.
const lower = (k, l) => l.lower ? `<span class="but">${R.say(k, l.lower.max)} ${k === 'gross' ? 'if:' : 'on'} ${txt(R.when(k, l.lower))}</span>` : '';
const cond = (k, l) => `<span class="but">${R.when(k, l) === R.NONE ? R.NONE[0].toUpperCase() + R.NONE.slice(1) : 'If: ' + txt(R.when(k, l))}</span>${l.counts ? `<span class="but">Counts: ${txt(l.counts)}</span>` : ''}`;
// a limit in words: some states give no overall limit on the better roads and a figure on the rest
const value = (k, l) => (l.max == null ? (l.open ? `<b>No limit</b>${cond(k, l)}${lower(k, l)}` : `<b class="num">${R.say(k, l.lower.max)}</b><span class="but">If: ${txt(l.lower.condition)}</span>`)
  : `<b class="num">${R.say(k, l.max)}</b>${cond(k, l)}${lower(k, l)}`) + (l.measured ? `<span class="but">${txt(l.measured)}</span>` : '');
// A note that names a whole truck's weight, 40,000 lb or more, gets the same clause under it.
const heavy = t => (t.match(/\d{2,3},\d{3}(?= lb)/g) || []).some(x => +x.replace(',', '') >= 40000);
const note = f => `<p>${txt(f.text)}</p>${heavy(f.text) ? `<span class="but">If: ${txt(R.AXLES.state)}${/Interstate/.test(f.text.replace(/[Oo]ff the Interstate/g, '')) ? ', and on Interstates ' + txt(R.AXLES.federal) : ''}</span>` : ''}`;
const missing = s => {
  const l = s.limits, out = [];
  if (!l.width) out.push('legal width'); if (!l.height) out.push('legal height'); if (!l.trailer) out.push('trailer length'); if (!l.gross) out.push('gross weight');
  return out;
};
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

const HEAD = 'Source, checked ' + mon(T.checked);
function statePage(c) {
  const s = T.states[c], n = s.name, l = s.limits, miss = missing(s), refs = [];
  const rows = R.LIMITS.filter(k => l[k]).map(k => `<tr role="row"><td role="cell">${KIND[k]}</td><td role="cell" data-k="Limit">${value(k, l[k])}</td><td role="cell" data-k="${HEAD}">${[l[k]].concat(l[k].lower && l[k].lower.src && l[k].lower.src !== l[k].src ? l[k].lower : []).map(f => cite(f, refs)).join('')}${(l[k].also || []).map(f => `<span class="at">Same figure: ${link(T.sources[f.src].url, /^FHWA/.test(f.src) ? 'FHWA' : f.at)}</span>`).join('')}</td></tr>`).join('');
  const notes = s.notes.map(f => `<li>${note(f)}<p class="from">${cite(f, refs)}</p></li>`).join('');
  const sources = refs.map(k => { const x = T.sources[k]; return `<li>${link(x.url, x.title)}<span class="at">${txt(x.publisher)}${x.dated ? ' · ' + txt(x.dated) : ''}${copy(x)}</span></li>`; }).join('');
  const near = NEXT[c].split(' ').filter(x => FULL.includes(x));
  return page({
    file: slug(c), title: `${n} Legal Truck Size and Weight Limits | EFG`,
    desc: `Legal width, height, length and weight in ${n} without a permit. Every number links to the official page it came from.`,
    label: `Limits by state: ${n}`, h1: `${n} legal size and weight.`, sub: WORDS[c], crumb: n, up: [['Limits by state', 'https://efg-usa.com/size-weight-limits-by-state.html']],
    body: `<section class="band tight" id="limits">
  <div class="pad"><div class="in">
    <h2 class="big">Legal in ${n}</h2>
    <table class="itb mv src srs" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Measure</th><th scope="col" role="columnheader">Limit</th><th scope="col" role="columnheader">${HEAD}</th></tr></thead><tbody role="rowgroup">${rows}</tbody></table>
    ${miss.length ? `<p class="srmiss"><b>Not verified, ${ask(c)}:</b> ${list(miss)}.</p>` : ''}<p class="srcav" id="permit-office">${escort(c)}</p>
  </div></div>
</section>

<section class="band galv tight" id="notes">
  <div class="pad"><div class="in srtwo">
    <div><h2 class="big">${n} fine print</h2><ul class="srf">${notes}</ul></div>
    <div><h2 class="big">A made-up ${n} load</h2><p class="lead">${txt(TRUCK[c])}</p>
    <h2 class="big" id="sources">Sources</h2><ol class="srsl">${sources}</ol>
    <p class="srnav"><a class="more" href="size-weight-limits-by-state.html#route">Route check</a></p>${near.length ? `<p class="srnear">Next door: ${near.map(x => `<a href="${slug(x)}">${T.states[x].name}</a>`).join(', ')}.</p>` : ''}
    <p class="fine">Rules change. Each state's permit office has the last word.</p></div>
  </div></div>
</section>`
  });
}

function chooser() {
  const codes = Object.keys(T.states);
  const tile = c => `<label class="srt-t${verified(c) ? '' : ' part'}" data-s="${c}" style="--c:${TILE[c][0]};--r:${TILE[c][1]}"><input type="checkbox" value="${c}"><span class="vh">${T.states[c].name}</span><b aria-hidden="true">${c}</b><i aria-hidden="true"></i></label>`;
  const nv = c => `<span class="nv">Not verified, ${ask(c)}</span>`;
  const num = (c, k, what) => { const l = T.states[c].limits[k]; if (!l) return nv(c); return `${link(T.sources[l.src].url, R.say(k, l.max))}${what ? ' ' + what : ''}${cond(k, l)}${lower(k, l)}`; };
  // which length it is: the trailer, or truck and trailer together
  const len = c => {
    const l = T.states[c].limits, o = l.overall, out = [];
    if (l.trailer) out.push(`<span class="ln">${num(c, 'trailer', l.trailer.apart ? 'kingpin to rear' : 'trailer')}</span>`);
    if (o && o.max) out.push(`<span class="ln">${num(c, 'overall', 'truck and trailer together')}${o.measured ? '<span class="but">Not for a tractor and one semitrailer on the National Network</span>' : ''}</span>`);
    else if (o && o.lower) out.push(`<span class="ln">${link(T.sources[o.src].url, R.say('overall', o.lower.max))} truck and trailer together<span class="but">If: ${txt(o.lower.condition)}</span></span>`);
    return out.length ? out.join('') : nv(c);
  };
  const name = c => FULL.includes(c) ? `<a href="${slug(c)}">${T.states[c].name}</a>` : `<a href="#s-${c}">${T.states[c].name}</a>`;
  const table = (cap, heads, cells) => `<table class="srtab" role="table"><caption class="vh">${cap}</caption><thead role="rowgroup"><tr role="row">${['State'].concat(heads).map(h => `<th scope="col" role="columnheader">${h}</th>`).join('')}</tr></thead><tbody role="rowgroup">${codes.map(c => `<tr role="row"><th scope="row" role="rowheader">${name(c)}</th>${cells(c).map((v, i) => `<td role="cell" data-k="${heads[i]}">${v}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const part = codes.filter(c => !FULL.includes(c)).map(c => {
    const s = T.states[c], miss = missing(s), f = [];
    for (const k of R.LIMITS) if (s.limits[k]) f.push(`<li><p><b>${KIND[k]}</b></p>${value(k, s.limits[k])}<p class="from">${both(s.limits[k])}</p></li>`);
    for (const x of s.notes) f.push(`<li>${note(x)}<p class="from">${from(x)}</p></li>`);
    return `<details id="s-${c}"><summary>${s.name}</summary>${miss.length ? `<p class="srmiss"><b>Not verified, ${ask(c)}:</b> ${list(miss)}.</p>` : ''}<ul class="srf">${f.join('')}</ul><p class="srmiss esc">${escort(c)}</p></details>`;
  }).join('\n      ');
  return page({
    file: 'size-weight-limits-by-state.html', title: 'Legal Truck Size and Weight Limits by State | EFG',
    desc: 'Legal width, height, length and weight by state without a permit. Check a route against every state it crosses. Official sources only.',
    label: 'Limits by state', h1: 'Legal size and weight, state by state.', crumb: 'Limits by state',
    sub: 'Pick the states a load crosses and type its size. You see which states call it oversize, which limit it passes, and what we could not verify.',
    scripts: `<script src="assets/state-limits-check.js?v=${V.js}" defer></script>\n<script src="assets/state-limits-route.js?v=${V.js}" defer></script>\n`,
    body: `<section class="band galv tight" id="route">
  <div class="pad"><div class="in">
    <noscript><p class="lead">The route check needs JavaScript. The tables below do not.</p></noscript>
    <form class="srr" id="sr" novalidate hidden>
      <fieldset class="srmap"><legend>1. States the load crosses</legend>
        <div class="srt" id="sr-map">${codes.map(tile).join('')}</div>
        <p class="srkey"><span class="k1">All four limits verified</span><span class="k2">Something not verified</span></p>
      </fieldset>
      <div class="srin">
        <fieldset><legend>2. The load on the truck</legend>
          <div class="srflds">
            <div class="srfld"><label for="sr-width">Width</label><input id="sr-width" type="text" autocomplete="off" maxlength="14" placeholder="10' 6&quot;"></div>
            <div class="srfld"><label for="sr-height">Height, ground to top</label><input id="sr-height" type="text" autocomplete="off" maxlength="14" placeholder="13' 6&quot;"></div>
            <div class="srfld"><label for="sr-trailer">Trailer with its load, length</label><input id="sr-trailer" type="text" autocomplete="off" maxlength="14" placeholder="53'"></div>
            <div class="srfld"><label for="sr-overall">Whole truck, length</label><input id="sr-overall" type="text" autocomplete="off" maxlength="14" placeholder="75'"></div>
            <div class="srfld"><label for="sr-gross">Truck and load, weight</label><input id="sr-gross" type="text" autocomplete="off" maxlength="14" placeholder="80,000 lb"></div>
          </div>
          <p class="fine">Feet, or feet and inches. Leave out what you don't know.</p>
          <p class="srerr" id="sr-err" role="status"></p>
          <button class="btn dark" type="submit">Check the route</button> <button class="srclr" type="button" id="sr-clear">Clear</button>
        </fieldset>
      </div>
      <div class="srout" id="sr-out" tabindex="-1" aria-live="polite"></div>
    </form>
    <p class="srcav">Rules change. Every number here was checked ${date(T.checked)}. Each state's permit office has the last word, on size and on anything an oversize load needs.</p>
  </div></div>
</section>

<section class="band tight" id="sizes">
  <div class="pad"><div class="in">
    <h2 class="big">Legal size without a permit</h2>
    <p class="lead">Each number opens the official page it came from. The words under it are its condition: if they don't fit the road or the truck, the number doesn't hold. A total weight also depends on what each axle carries.</p>
    ${table('Legal width, height, length and weight by state', ['Width', 'Height', 'Length', 'Weight', 'Permits'], c => [num(c, 'width'), num(c, 'height'), len(c), num(c, 'gross'), link(T.states[c].office.url, 'Permit office')])}
  </div></div>
</section>

<section class="band galv tight" id="partial">
  <div class="pad"><div class="in">
    <h2 class="big">The other states, with sources</h2>
    <p class="lead">These have a missing number or little to add, so they don't get a page. A federal figure covers the Interstate or the National Network only.</p>
    <div class="srpart">
      ${part}
    </div>
    <div class="iguides"><a class="more" href="oversize-permits-guide.html">Permits guide</a><a class="more" href="heavy-haul.html">Heavy haul</a></div>
  </div></div>
</section>`
  });
}

const out = { 'size-weight-limits-by-state.html': chooser() };
for (const c of FULL) { if (!WORDS[c]) throw Error('no words for ' + c); out[slug(c)] = statePage(c); }
// the route form of the portal's own tool. The hidden list tells its script which states have a page of their own.
const TOOL = 'portal-tool-states.html';
if (fs.existsSync(path.join(root, TOOL))) {
  const was = fs.readFileSync(path.join(root, TOOL), 'utf8'), A = '<!-- route form: written by tools/make-state-pages.js -->', B = '<!-- end route form -->', a = was.indexOf(A), b = was.indexOf(B);
  if (a < 0 || b < a) throw Error(TOOL + ' has lost its two markers');
  const form = require('./route-form.js')(T, verified, date), open = out['size-weight-limits-by-state.html'];
  if (open.includes('id="sr"') && !open.includes(form)) throw Error('the route form on the public page and in tools/route-form.js differ');
  out[TOOL] = was.slice(0, a + A.length) + '\n    ' + form + '\n    <table id="sizes" hidden><tbody>' + FULL.map(c => `<tr><td><a href="${slug(c)}">${T.states[c].name}</a></td></tr>`).join('') + '</tbody></table>\n    ' + was.slice(b);
}
if (require.main === module) {
  let bad = 0;
  const stale = fs.readdirSync(root).filter(f => /^size-weight-limits-(?!by-state).*\.html$/.test(f) && !out[f]);
  for (const f of stale) { bad++; console.log('no longer complete: ' + f); }
  for (const f in out) {
    const p = path.join(root, f);
    if (process.argv.includes('--check')) { if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== out[f]) { bad++; console.log('out of date: ' + f); } }
    else fs.writeFileSync(p, out[f]);
  }
  console.log(Object.keys(out).length + ' pages, ' + FULL.length + ' states with their own');
  process.exitCode = bad ? 1 : 0;
}
module.exports = { FULL, slug, complete, verified, missing, heavy, WORDS, ESCORT };
