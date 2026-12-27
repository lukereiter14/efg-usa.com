// The permit and oversize center (Tools in the portal): the sums on loads worked by hand, the escort lines, the likely states, and the page itself.
// node tools/test-permit-center.js   (the last part needs Playwright and Chromium; nothing leaves this folder). SHOTS=folder saves pictures.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
if (!global.window) global.window = {};
require('../assets/load-map-data.js');
const towns = window.EFGMapData.towns, C = require('../assets/permit-check.js'), W = require('../assets/permit-route.js'), T = require('../assets/state-limits.json'), L = require('../assets/permit-lines.json');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' should be ' + JSON.stringify(b));
const ft = x => x == null ? null : Math.round(x * 12 * 100) / 100, codes = Object.keys(T.states);
const run = (at, l, w, h, wt) => C.check(T, L, at.split(' '), { l: ft(l), w: ft(w), h: ft(h), wt: wt == null ? null : wt });
const V = r => r.verdict + (r.escort ? r.escort.r === 'likely' ? '+likely' : '+ask' : '');

/* ---- loads worked by hand. l w h in feet, pounds, then what each state should say */
const CASES = [
  ['legal', 20, 8, 8, 40000, { OH: 'within', IN: 'within', MI: 'within', TX: 'within', TN: 'within', PA: 'within', NY: 'within', AL: 'within' }],
  ['legal, states with a missing figure', 20, 8, 8, 40000, { IL: 'confirm', CA: 'confirm', KS: 'confirm', AK: 'confirm', NV: 'confirm', DC: 'confirm', HI: 'confirm', MD: 'confirm', NJ: 'confirm', WY: 'confirm' }],
  ['one inch wide', 20, 8 + 7 / 12, 8, 40000, { OH: 'permit+ask', IL: 'permit+ask', KS: 'permit+ask', CA: 'permit+ask' }],
  ['12 ft wide exactly', 20, 12, 8, 40000, { OH: 'permit+ask', KY: 'permit+ask', NC: 'permit+ask', AL: 'permit+ask' }],
  ['12 ft 6 in wide', 20, 12.5, 8, 40000, { OH: 'permit+ask', IN: 'permit+likely', KY: 'permit+likely', TN: 'permit+ask', GA: 'permit+ask', MO: 'permit+ask', TX: 'permit+ask', MI: 'permit+ask' }],
  ['13 ft wide: Ohio and Pennsylvania ask past it, Mississippi at it', 20, 13, 8, 40000, { OH: 'permit+ask', PA: 'permit+ask', MS: 'permit+likely', TN: 'permit+likely', MO: 'permit+likely' }],
  ['13 ft 1 in wide', 20, 13 + 1 / 12, 8, 40000, { OH: 'permit+likely', PA: 'permit+likely', IL: 'permit+ask', AR: 'permit+ask' }],
  ['15 ft wide', 20, 15, 8, 40000, { IL: 'permit+likely', TX: 'permit+likely', AR: 'permit+likely', WA: 'permit+likely', MN: 'permit+ask', NM: 'permit+ask', MI: 'permit+ask', CO: 'permit+ask' }],
  ['heavy, 60,000 lb', 20, 8, 8, 60000, { OH: 'permit+ask', IN: 'permit+ask', NE: 'permit+ask', OK: 'permit+ask', MI: 'confirm', WA: 'confirm', KS: 'confirm' }],
  ['heavy, 47,000 lb: the empty truck decides', 40, 8, 8, 47000, { OH: 'confirm', AL: 'confirm', NE: 'confirm' }],
  ['heavy, 46,000 lb', 40, 8, 8, 46000, { OH: 'within', AL: 'within' }],
  ['very heavy', 25, 10, 9, 130000, { NC: 'permit+likely', OH: 'permit+ask' }],
  ['tall, 13 ft: past everything', 20, 8, 13, 30000, { OH: 'permit+ask', TX: 'permit+ask', CO: 'confirm', IL: 'confirm' }],
  ['tall, 14 ft 6 in', 20, 8, 14.5, 30000, { OH: 'permit+likely', IN: 'permit+likely', PA: 'permit+likely', TX: 'permit+ask' }],
  ['tall, 10 ft: the deck decides at 13 ft 6 in and not at 14 ft', 20, 8, 10, 40000, { OH: 'confirm', TX: 'within', AZ: 'confirm', MO: 'confirm', NE: 'within' }],
  ['9 ft on a step deck', 20, 8, 9, 40000, { OH: 'within', AZ: 'within', MO: 'within' }],
  ['long, 80 ft', 80, 8, 4, 30000, { OH: 'permit+ask', PA: 'permit+ask', TX: 'permit+ask', TN: 'confirm+ask', AK: 'permit+ask' }],
  ['long, 95 ft', 95, 8, 4, 30000, { OH: 'permit+likely', PA: 'permit+likely', IL: 'confirm', TX: 'permit+ask' }],
  ['50 ft on a 53 ft trailer', 50, 8, 8, 40000, { OH: 'within', TN: 'confirm', IA: 'within' }],
  ['57 ft in Texas', 57, 8, 4, 30000, { TX: 'confirm+ask', OH: 'permit+ask' }],
  ['no weight', 20, 8, 8, null, { OH: 'confirm', TX: 'confirm' }], ['width only', null, 12.5, null, null, { OH: 'permit+ask', KY: 'permit+likely' }], ['weight only', null, null, null, 60000, { OH: 'permit+ask', MI: 'confirm' }], ['height only, any trailer', null, null, 9, null, { OH: 'confirm', CO: 'confirm' }]
];
for (const [name, l, w, h, wt, want] of CASES) { const at = Object.keys(want), r = run(at.join(' '), l, w, h, wt); at.forEach((c, i) => same(V(r.states[i]), want[c], name + ', ' + c)); }

/* ---- the rules, over every state and many loads */
let seen = 0;
for (const l of [null, 10, 40, 48, 50, 53, 54, 70, 100, 180]) for (const w of [null, 4, 8.5, 8.6, 12.01, 14.5, 17, 21]) for (const h of [null, 3, 8, 8.4, 9.5, 10.5, 11.5, 12.5, 15]) for (const wt of [null, 900, 34000, 45900, 48000, 49000, 90000, 220000]) {
  if (l == null && w == null && h == null && wt == null) continue;
  const r = run(codes.join(' '), l, w, h, wt);
  for (const s of r.states) {
    const lim = T.states[s.code].limits, need = ['width', 'height', 'trailer', 'gross'], typed = l != null && w != null && h != null && wt != null, id = [s.code, l, w, h, wt].join(' '); let bad = '';
    if (s.verdict === 'within' && (!typed || need.some(k => !lim[k]))) bad = 'a missing figure shown as fine';
    if (s.verdict === 'within' && (w > 8.5 || l > 53 || h + 58 / 12 > 14.6 && h > 10.5 || wt > 48000 && !['NE', 'ND', 'WA', 'OK', 'CO', 'HI'].includes(s.code))) bad = 'an oversize load shown as fine';
    if (w > 9 && s.verdict !== 'permit') bad = 'too wide and no permit';
    if (s.escort && s.escort.r === 'likely' && !(L.states[s.code] && s.escort.src && s.escort.src.url)) bad = 'an escort without a source';
    if (s.verdict === 'within' && s.escort) bad = 'an escort on a legal load';
    if (s.verdict === 'permit' && !s.escort) bad = 'a permit load says nothing of escorts';
    if (!s.why.length || s.why.some(t => /undefined|NaN|null|\u2014|  /.test(t)) || s.escort && /undefined|NaN|null/.test(s.escort.text)) bad = 'words: ' + s.why.join(' ');
    if (s.verdict !== 'confirm' && !s.sources.length) bad = 'no source';
    if (s.escort && /^Under/.test(s.escort.text) && (/length figure/.test(s.escort.text) || h == null && /height.* figure/.test(s.escort.text) || w == null && /width.* figure/.test(s.escort.text))) bad = 'under a figure nobody compared';
    if (bad) ok(false, id + ' ' + bad); seen++;
  }
  if (/undefined|NaN|null|Planned on a R/.test(r.truck.say)) ok(false, 'words: ' + r.truck.say);
}
ok(seen > 200000, 'looked at ' + seen + ' answers');
{ const t = run('OH', 20, 8, 8, 40000).truck; same([t.height.lo, t.height.hi, t.gross.lo, t.gross.hi, t.width.lo], [154, 160, 72000, 74000, 102], 'the deck, the empty truck and the 8\'6" deck are counted'); ok(/^Planned on a flatbed, deck about 5' off the road, trailer 48' long\. Loaded, that is about 13' high and 72,000 to 74,000 lb, truck included\.$/.test(t.say), t.say); }
for (const [f, w] of [['flatbed-freight.html', "about 5' off the road"], ['step-deck-freight.html', "about 3'6\" off the road"]]) ok(fs.readFileSync(path.join(root, f), 'utf8').replace(/&quot;/g, '"').includes(w), f + ' still gives the deck as ' + w);

/* ---- the headline names what is open; a row names it too */
const at = (from, to) => W.states(towns, W.place(towns, from), W.place(towns, to)).list.join(' '), head = (...a) => C.sum(run(...a).states), esc = (...a) => run(...a).states.map(r => r.escort ? r.escort.text : ''), why = (...a) => run(...a).states.map(r => r.why.join(' '));
same(head(at('Detroit, MI', 'Pittsburgh, PA'), 20, 8, 8, 60000), 'Permit likely in Ohio and Pennsylvania. We\u2019ll confirm Michigan.', 'headline: permit and confirm');
same(head(at('Little Rock, AR', 'Atlanta, GA'), 105, 8, 4, 30000), 'Permit likely in Arkansas, Mississippi, Alabama and Georgia. Escort likely in all 5 states. We\u2019ll confirm Tennessee.', 'headline: long to Atlanta');
same(head('TN', 95, 8, 4, 30000), 'We\u2019ll confirm this for Tennessee. Escort likely in Tennessee.', 'headline: an escort where the permit is open');
same(C.sum(['permit', 'confirm', 'confirm', 'confirm', 'confirm', 'confirm'].map((v, i) => ({ verdict: v, name: 'S' + i }))), 'Permit likely in S0. We\u2019ll confirm the other 5.', 'headline: many open');
same(C.sum(['permit', 'within', 'confirm', 'confirm', 'confirm', 'confirm', 'confirm'].map((v, i) => ({ verdict: v, name: 'S' + i }))), 'Permit likely in S0. We\u2019ll confirm 5 of 7 states.', 'headline: many open, one within');
{ const t = 'Under the width figure we have for this state. Height is missing, and the whole truck\u2019s length is not checked, so we\u2019ll confirm.'; same(esc('OH PA', null, 11, null, null), [t, t], 'escort: width only'); }
{ const t = 'Under the width and height figures we have for this state. The whole truck\u2019s length is not checked, so we\u2019ll confirm.'; same(esc('KY GA OK', 50, 9, 8, 40000), [t, t, t], 'escort: 50 ft on a 53 ft trailer'); }
same(esc('SD', 20, 9, 8, 40000), ['Under the width figure we have for this state. The state can still ask for one.'], 'escort: every figure compared'); same(esc('NC', null, null, null, 90000), ['Under the weight figure we have for this state. Width and height are missing, and the whole truck\u2019s length is not checked, so we\u2019ll confirm.'], 'escort: weight only');
same(why('AR GA', 105, 8, 4, 30000), ['105\' long. The limit is 53\'6" for the trailer, or 60\' for the whole rig.', '105\' long. The limit is 53\' for the trailer, or 75\' for one that extends.'], 'long freight: no way around the limit');
same(['AR 60', 'AR 61', 'GA 75', 'GA 76'].map(x => run(x.slice(0, 2), +x.slice(3), 8, 4, 30000).states[0].verdict), ['confirm', 'permit', 'confirm', 'permit'], 'long freight: open up to the exception, a permit past it'); ok(/60' or less/.test(T.states.AR.limits.trailer.measured) && /up to 75'/.test(T.states.GA.limits.trailer.measured), 'the two exceptions still say 60\' and 75\''); ok(/^105' long\. Tennessee gives 50', from the kingpin/.test(why('TN', 105, 8, 4, 30000)[0]), 'long freight in Tennessee');
same(why('MI IN', 50, 13 + 1 / 12, 9.5, 46500).map(t => t.split('. ').pop()), ['Trailer length and weight are still to confirm.', 'Trailer length is still to confirm.'], 'a permit row names what is open, and only that'); ok(/Height and trailer length are still to confirm\./.test(why('IL', 20, 10, 8, 40000)[0]), 'Illinois names its two missing figures'); ok(/Height, trailer length and weight are still to confirm\./.test(why('OH', null, 11, null, null)[0]), 'and what was not typed');

/* ---- Virginia asks for one from 90' off the Interstate and 120' on it, and the stricter reading is the one used */
same([130, 121, 120, 100, 95, 91].map(l => V(run('VA', l, 8, 4, 40000).states[0])), ['permit+likely', 'permit+likely', 'permit+ask', 'permit+ask', 'permit+ask', 'permit+ask'], 'Virginia by length');
same([130, 100, 85].map(l => esc('VA', l, 8, 4, 40000)[0]), ['The state asks for one over 120\' long.', 'The state asks for one over 90\' long off the Interstate.', 'The state asks for one over 90\' long, truck included, off the Interstate. That length is still open.'], 'Virginia in words');
ok(/Escort likely in Virginia and North Carolina\./.test(head(at('Norfolk, VA', 'Charlotte, NC'), 130, 8, 4, 40000)), 'headline: 130 ft from Norfolk to Charlotte');
/* ---- the size that is past the limit has no escort figure: the line says so */
{ const u = 'Under the width figure we have for this state. We have no sourced height figure. ', open = 'The whole truck\u2019s length is not checked, so we\u2019ll confirm.'; same(esc('MS MN MD SD', 20, 8, 14.5, 30000), ['The state asks for one over 15\'9" high.', u + open, 'Under the width and weight figures we have for this state. We have no sourced height figure. ' + open, u + 'The state can still ask for one.'], 'escort: tall, and no height figure'); }
for (const c of Object.keys(L.states)) for (const [k, a] of [['width', [20, 9, 8, 40000]], ['height', [20, 8, 14.5, 30000]], ['length', [80, 8, 4, 30000]], ['gross', [20, 8, 8, 70000]]]) { const s = run(c, ...a).states[0], w = k === 'gross' ? 'weight' : k; if (s.verdict !== 'permit' || s.escort.r === 'likely') continue; ok(/no sourced/.test(s.escort.text) === !L.states[c][k] && (L.states[c][k] || s.escort.text.includes('We have no sourced ' + w + ' figure.')), c + ' ' + k + ': ' + s.escort.text); }

/* ---- the escort lines: known states, whole numbers, a source, a day */
const GAPS = ['AZ', 'CA', 'CO', 'CT', 'DC', 'DE', 'HI', 'ID', 'KS', 'MA', 'ME', 'MI', 'NH', 'NJ', 'NM', 'NY', 'RI', 'VT', 'WI', 'WV', 'WY'];
same(codes.filter(c => !L.states[c]).sort(), GAPS, 'states with no escort figure of the kind we show'); ok(GAPS.every(c => L.note.includes(c)), 'the note names them');
for (const c in L.states) { const s = L.states[c]; ok(T.states[c] && /^https:\/\//.test(s.source.url) && s.source.name && /^2026-12-\d\d$/.test(s.source.checked), c + ' source');
  for (const k in s) if (k !== 'source') { ok(['width', 'height', 'length', 'gross'].includes(k) && s[k].length > 0, c + ' ' + k); for (const x of s[k]) { const v = x.over != null ? x.over : x.from; ok(Number.isInteger(v) && (x.over == null) !== (x.from == null) && v > { width: 101, height: 161, length: 635, gross: 80000 }[k] && Object.keys(x).every(y => ['over', 'from', 'where'].includes(y)), c + ' ' + k + ' ' + JSON.stringify(x)); } } }
for (const [c, k, i, v] of [['OH', 'width', 0, 156], ['OH', 'height', 0, 174], ['OH', 'length', 0, 1080], ['IN', 'width', 0, 148], ['IL', 'width', 0, 174], ['PA', 'width', 0, 156], ['VA', 'length', 0, 1440], ['VA', 'length', 1, 1080]]) same(L.states[c][k][i].over, v, c + ' ' + k + ' as the library settled it');

/* ---- the likely states */
for (const r of W.ROADS) { const h = r.replace('~', '').split('|'); h.forEach((k, i) => { ok(W.town(towns, k.slice(0, -3), k.slice(-2)), k + ' is on the map'); if (i) ok(W.touch(h[i - 1].slice(-2), k.slice(-2)), h[i - 1] + ' and ' + k + ' touch'); }); }
for (const c in W.NEXT) for (const d of W.NEXT[c].split(' ').filter(Boolean)) ok(W.touch(d, c), c + ' and ' + d + ' both ways'); same(Object.keys(W.NAMES).map(c => W.NAMES[c] === T.states[c].name).includes(false), false, 'state names');
const way = (a, b) => W.states(towns, W.place(towns, a), W.place(towns, b)).list.join(' ');
for (const [a, b, s] of [['Toledo, OH', 'Atlanta, GA', 'OH KY TN GA'], ['Detroit, MI', 'Chicago, IL', 'MI IN IL'], ['Grand Rapids, MI', 'Milwaukee, WI', 'MI IN IL WI'], ['Escanaba, MI', 'Green Bay, WI', 'MI WI'], ['Houston, TX', 'Los Angeles, CA', 'TX NM AZ CA'], ['Seattle, WA', 'Billings, MT', 'WA ID MT'], ['Las Vegas, NV', 'Salt Lake City, UT', 'NV AZ UT'], ['Salt Lake City, UT', 'Phoenix, AZ', 'UT NV AZ'], ['New York, NY', 'Boston, MA', 'NY CT MA'], ['Camden, NJ', 'Philadelphia, PA', 'NJ PA'], ['Houston, TX', 'Dallas, TX', 'TX'], ['Memphis, TN', 'Atlanta, GA', 'TN MS AL GA'], ['Buffalo, NY', 'Washington, DC', 'NY PA MD DC'], ['Fairbanks, AK', 'Seattle, WA', 'AK WA']]) same(way(a, b), s, a + ' to ' + b);
{ let k = 0; for (const a of codes) for (const b of codes) { const A = { state: a, x: 0, y: 0 }, p = c => { const t = towns[c].split('|'), z = t[Math.floor(t.length / 2)]; return W.place(towns, z.slice(0, -6), c); }, r = W.states(towns, p(a), p(b)); void A; k++; if (r.list[0] !== a || r.list[r.list.length - 1] !== b || new Set(r.list).size !== r.list.length || r.sure && a !== b && !r.list.every((c, i) => !i || r.list.slice(0, i).concat(b).some(d => d !== c && W.touch(c, d))) || r.sure !== (a === b || ![a, b].some(c => c === 'AK' || c === 'HI'))) ok(false, a + ' to ' + b + ': ' + JSON.stringify(r)); } ok(k === 2601, 'every pair of states'); }
const P = t => { const p = W.place(towns, t); return p && [p.city, p.state, p.away ? 'away' : p.bare ? 'bare' : p.ask ? 'ask' : p.rough ? 'rough' : 'found'].join('/'); };
for (const [t, s] of [['Springfield', 'Springfield//ask'], ['Nowhere Junction', 'Nowhere Junction//ask'], ['Nowhere Junction, OH', 'Nowhere Junction/OH/rough'], ['Toronto, ON', 'Toronto, ON//away'], ['Ontario, CA', 'Ontario/CA/found'], ['Ohio', 'Ohio//bare'], ['ft worth texas', 'ft worth/TX/found'], ['Saint Louis, Mo.', 'Saint Louis/MO/found'], ['Sault Sainte Marie MI', 'Sault Sainte Marie/MI/found'], ['Grand Rapids, MI 49503', 'Grand Rapids/MI/found'], ['Washington, D.C.', 'Washington/DC/found'], ['Kansas City', 'Kansas City//ask'], ['Las Vegas, New Mexico', 'Las Vegas/NM/found'], ['49503', '49503//ask'], ['New York', 'New York/NY/found'], ['Indianapolis', 'Indianapolis/IN/found']]) same(P(t), s, t);
same([W.place(towns, ''), W.place(towns, '  ')], [null, null], 'nothing typed'); same(W.put(['OH', 'KY', 'GA'], 'TN'), ['OH', 'KY', 'TN', 'GA'], 'an added state goes beside the ones it touches'); same(W.put(['OH'], 'IN'), ['OH', 'IN'], 'and works from one state');

/* ---- the words on the page and in the scripts */
const doc = fs.readFileSync(path.join(root, 'portal-tool-states.html'), 'utf8'), text = [doc.replace(/<!--[\s\S]*?-->/g, '')].concat(['permit-center.js', 'permit-check.js', 'permit-route.js'].map(f => fs.readFileSync(path.join(root, 'assets', f), 'utf8'))).join('\n');
ok(!/\bbroker|\u2014|\$\d\d|\bfees?\b|\bcosts?\b|\bprices?\b|\bpull(?:s|ed)? (?:the )?permit|we issue|tel:|mailto:|\bcall us\b/i.test(text.replace(/Price UT/g, '')), 'a word we do not use'); ok(doc.includes('We line up the permits and escorts with the carrier that hauls it.') && doc.includes('The state permit office and the final route decide.'), 'the two plain lines');
same([...text.matchAll(/(?:json\(|src = )'([^']+)'/g)].map(m => m[1].split('?')[0]), ['assets/state-limits.json', 'assets/permit-lines.json', 'assets/load-map-data.js'], 'it reads three files of ours');

/* ---- the page, in the sample portal */
(async () => {
  let chromium; try { chromium = require('playwright').chromium; } catch (e) { console.log('Playwright is missing, the page was not opened'); fail++; }
  if (chromium) {
    const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); })); await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], outside = [], shots = process.env.SHOTS;
    const open = async (w, h, o = {}) => { const c = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', ...o }), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => noise.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) noise.push(m.text()); }); await p.route(u => !u.href.startsWith(base) && /^http/.test(u.protocol), r => { outside.push(r.request().url()); return r.abort(); }); if (o.before) await o.before(p); await p.goto(base + '/portal-sample.html#/tools/states'); await p.waitForSelector('.pt-toolframe:not([data-wait])'); return [p, p.frameLocator('.pt-toolframe')]; };
    const fill = async (t, o) => { for (const k in o) await t.locator('#pc-' + k).fill(o[k]); }, go = async t => { if (await t.locator('.cf-list').count()) await t.locator(':focus').press('Escape'); await t.locator('#pc button[type=submit]').click(); }, badges = t => t.locator('#pc-list > li').evaluateAll(a => a.map(e => e.querySelector('h4').textContent + ': ' + [...e.querySelectorAll('.pc-b')].map(b => b.textContent).join(', ')));
    const WIDE = { from: 'Toledo, OH', to: 'Atlanta, GA', l: '24', w: '13 ft 6 in', h: '9', wt: '38,000' };
    let [p, t] = await open(1440, 900);
    same(await p.locator('#pt-view h2').textContent(), 'Permit and oversize center', 'the old key opens it, by its name');
    await go(t); ok(await t.locator('#pc-from-e').isVisible() && await t.locator('#pc-to-e').isVisible() && await t.locator('#pc-out').isHidden(), 'empty: it asks for both cities'); same(await t.locator(':focus').getAttribute('id'), 'pc-from', 'and goes to the first');
    await fill(t, { from: 'Toledo, OH', to: 'Atlanta, GA' }); await go(t); ok(/at least one size/.test(await t.locator('#pc-say').textContent()), 'no size: it says so');
    await fill(t, { w: 'wide' }); await go(t); ok(/Try a size/.test(await t.locator('#pc-w-e').textContent()) && await t.locator('#pc-w').getAttribute('aria-invalid') === 'true', 'a size it cannot read'); await fill(t, { w: '-4' }); await go(t); ok(await t.locator('#pc-w-e').isVisible(), 'a size below nothing');
    await fill(t, { w: '102' }); await go(t); ok(/102 in/.test(await t.locator('#pc-w-e').textContent()) && await t.locator('#pc-out').isHidden(), 'inches typed as feet are asked about'); await fill(t, { w: '8', wt: '42' }); await go(t); ok(/42,000/.test(await t.locator('#pc-wt-e').textContent()), 'thousands typed short are asked about');
    await fill(t, WIDE); await go(t); await t.locator('#pc-list > li').first().waitFor();
    same(await badges(t), ['Ohio: Permit likely, Escort likely', 'Kentucky: Permit likely, Escort likely', 'Tennessee: Permit likely, Escort likely', 'Georgia: Permit likely, Escort: we\u2019ll confirm'], 'a wide load to Atlanta'); same(await t.locator(':focus').getAttribute('id'), 'pc-sum', 'the answer has the focus');
    ok(/likely path, not a legal route/.test(await t.locator('#pc-hint').textContent()), 'the path is called likely'); same(await t.locator('#pc-list > li').evaluateAll(a => a.every(e => e.querySelector('.pc-src a[href^="https://"]'))), true, 'every state shows a source'); if (shots) await p.screenshot({ path: path.join(shots, 'pc-1440.png'), fullPage: true });
    await t.locator('#pc-chips button').first().click(); same((await badges(t)).length, 3, 'a state taken out'); ok(/Kentucky is out/.test(await t.locator('#pc-say2').textContent()), 'and said aloud'); await t.locator('#pc-more').selectOption('IN'); same((await badges(t)).map(x => x.split(':')[0]), ['Ohio', 'Indiana', 'Tennessee', 'Georgia'], 'a state added'); same(await t.locator('#pc-chips button').count(), 2, 'pickup and delivery stay');
    await fill(t, { w: '8' }); ok(await t.locator('#pc-out').isHidden(), 'new numbers take the old answer away'); await go(t); same((await badges(t)).map(x => x.split(':')[0]), ['Ohio', 'Indiana', 'Tennessee', 'Georgia'], 'the same trip keeps the corrected states'); same((await badges(t))[0], 'Ohio: Within the limits we verified', 'a legal load');
    await fill(t, { from: 'Springfield' }); await go(t); ok(await t.locator('#pc-from-s').isVisible(), 'which Springfield'); await p.waitForTimeout(400); same(await t.locator('.cf-note:visible').count(), 0, 'and it is asked once'); same(await t.locator(':focus').getAttribute('id'), 'pc-from-s', 'the focus is on the question'); await t.locator('#pc-from-s').selectOption('MO'); await go(t); await t.locator('#pc-list > li').first().waitFor(); same((await badges(t))[0].split(':')[0], 'Missouri', 'the picked state is used');
    await fill(t, { to: 'Toronto, ON' }); await go(t); ok(/US states/.test(await t.locator('#pc-to-e').textContent()), 'a city outside the US'); await fill(t, { from: 'Zzyzzville, IL', to: 'Honolulu, HI' }); await go(t); await t.locator('#pc-list > li').first().waitFor(); ok(/can\u2019t suggest/.test(await t.locator('#pc-hint').textContent()), 'no path to Hawaii'); same((await badges(t)).map(x => /We\u2019ll confirm/.test(x)), [true, true], 'gap states');
    await fill(t, WIDE); await go(t); await t.locator('.pc-go a').click(); await p.waitForSelector('.pt-carried'); const box = k => p.locator('#pt-qf [name=' + k + ']').inputValue();
    same([await box('pickup_city'), await box('delivery_city'), /Weight: 38,000 lb/.test(await box('description')) && /24 ft x 13' 6" x 9 ft/.test(await box('description'))], ['Toledo, OH', 'Atlanta, GA', true], 'one press fills the request: ' + await box('description')); ok(/Ohio: Permit likely, escort likely/.test(await box('description')), 'with the states in the notes');
    await p.click('.pt-carried a'); await p.waitForSelector('.pt-toolhost:not([hidden])'); same(await t.locator('#pc-w').inputValue(), '13 ft 6 in', 'and back, as it was left'); await p.context().close();

    /* an open state is in the headline, and in what is said aloud after a change */
    for (const w of [393, 1440]) { [p, t] = await open(w, 850); await fill(t, { from: 'Detroit, MI', to: 'Pittsburgh, PA', l: '20', w: '8', h: '8', wt: '60,000' }); await go(t); await t.locator('#pc-list > li').first().waitFor(); same(await t.locator('#pc-sum').textContent(), 'Permit likely in Ohio and Pennsylvania. We\u2019ll confirm Michigan.', w + ': the open state is in the headline'); if (shots) await p.screenshot({ path: path.join(shots, 'pc-' + w + '-open.png'), fullPage: true });
      await t.locator('#pc-more').selectOption('IN'); ok(/We\u2019ll confirm Michigan\.$/.test(await t.locator('#pc-say2').textContent()), w + ': and said aloud after a change'); await p.context().close(); }

    for (const w of [393, 1440]) { [p, t] = await open(w, 850); await fill(t, { from: 'Norfolk, VA', to: 'Charlotte, NC', l: '100 ft', w: '8', h: '4', wt: '40,000' }); await go(t); await t.locator('#pc-list > li').first().waitFor(); ok(/over 90' long off the Interstate/.test(await t.locator('#pc-list > li').first().textContent()), w + ': Virginia on the page'); if (shots) await p.screenshot({ path: path.join(shots, 'pc-' + w + '-va.png'), fullPage: true });
      await fill(t, { from: 'Baltimore, MD', to: 'Pittsburgh, PA', l: '20', h: '14 ft 6 in', wt: '30,000' }); await go(t); await t.locator('#pc-list > li').first().waitFor(); ok(/no sourced height figure/.test(await t.locator('#pc-list > li').first().textContent()), w + ': no height figure, on the page'); if (shots) await p.screenshot({ path: path.join(shots, 'pc-' + w + '-tall.png'), fullPage: true }); await p.context().close(); }

    /* keyboard only */
    [p, t] = await open(1101, 800); await t.locator('#pc-from').focus(); for (const v of ['Toledo, OH', 'Atlanta, GA', '24', '12', '9', '38000']) { await p.keyboard.type(v); await p.keyboard.press('Tab'); } await p.keyboard.press('Enter'); await t.locator('#pc-list > li').first().waitFor(); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); same((await badges(t)).length, 3, 'keyboard: typed, checked and one state taken out'); await p.context().close();
    /* the town list, then the limits, do not load */
    [p, t] = await open(768, 1024, { before: p => p.route(/load-map-data/, r => r.abort()) }); await fill(t, WIDE); await go(t); await t.locator('#pc-list > li').first().waitFor(); same((await badges(t)).length, 2, 'no map: both ends, and it says the rest is missing'); ok(/can\u2019t suggest/.test(await t.locator('#pc-hint').textContent()), 'no map: said'); await p.context().close(); noise.length = 0;
    [p, t] = await open(768, 1024, { before: p => p.route(/permit-lines/, r => r.abort()) }); await fill(t, WIDE); await go(t); await t.locator('#pc-say', { hasText: 'did not load' }).waitFor(); ok(await t.locator('#pc-out').isHidden(), 'no limits: no answer'); await p.context().close(); noise.length = 0;

    for (const w of [360, 393, 768, 1101, 1440]) {
      [p, t] = await open(w, 850); await fill(t, { ...WIDE, to: 'Seattle, WA' }); if (shots && w === 393) await p.screenshot({ path: path.join(shots, 'pc-393-form.png'), fullPage: true }); await go(t); await t.locator('#pc-list > li').first().waitFor(); await t.locator('details summary').first().click(); await p.waitForTimeout(200);
      const m = await p.evaluate(() => { const f = document.querySelector('.pt-toolframe'), d = f.contentDocument, small = [...d.querySelectorAll('a,button,input,select,summary')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.height < 43.9 || b.width < 43.9); }).map(e => e.tagName + ' ' + (e.textContent || e.id).slice(0, 30) + ' ' + e.getBoundingClientRect().height); return { page: document.documentElement.scrollWidth - innerWidth, in: d.documentElement.scrollWidth - f.contentWindow.innerWidth, small, cut: [...d.querySelectorAll('#main *')].filter(e => e.getBoundingClientRect().right > f.contentWindow.innerWidth + 1).length, tall: Math.abs(f.clientHeight - d.body.getBoundingClientRect().height) }; });
      ok(m.page <= 1 && m.in <= 1 && !m.cut, w + ' fits across: ' + JSON.stringify(m)); same(m.small, [], w + ' is easy to press'); ok(m.tall < 3, w + ' is as tall as it is'); if (shots) await p.screenshot({ path: path.join(shots, 'pc-' + w + '-far.png'), fullPage: true }); if (shots && w === 393) { await fill(t, WIDE); await go(t); await p.waitForTimeout(200); await p.screenshot({ path: path.join(shots, 'pc-393-view.png') }); await p.screenshot({ path: path.join(shots, 'pc-393.png'), fullPage: true }); } await p.context().close();
    }
    same(outside.filter(u => !/^https:\/\/(?:fonts|www\.googletagmanager)/.test(u)), [], 'nothing left the page'); same(noise, [], 'no errors in the console');
    await browser.close(); server.close();
  }
  console.log(fail ? fail + ' of ' + n + ' checks failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL stopped: ' + e.stack); process.exit(1); });
