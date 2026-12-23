// The count on how-many-per-truck.html: known answers, published weights, the same count as project-freight.js, and the printed tables.
// node tools/test-truck-full.js
'use strict';
const fs = require('fs');
const t = require('../assets/truck-full.js'), p = require('../assets/project-freight.js'), steel = require('../assets/steel-calc.js'), m = require('./make-truck-tables.js');
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const get = (kind, raw) => { const r = t.piece(kind, raw); return { r, f: r.p && t.fit(r.p) }; };

// known answers, run against the live code before this page was built
let a = get('pipe', { od: '6.625', t: '0.280', l: '21' });
ok(a.r.p.wt === 399 && a.f.n === 115 && a.f.first === 'Weight', '6.625 in pipe: ' + JSON.stringify(a.f));
a = get('pipe', { od: '12.75', t: '0.375', l: '40' });
ok(a.r.p.wt === 1984 && a.f.n === 23 && a.f.first === 'Weight', '12.75 in pipe: ' + JSON.stringify(a.f));
ok(get('pipe', { od: '2.375', t: '0.154', l: '21' }).r.p.wt === 77, '2.375 in pipe');

// Published weights, lb a foot (plate: lb a square foot). Alro structural and plate PDFs and the projectmaterials.com chart as listed in test-steel-weights.js.
// 3-1/2, 10 and 12 in standard wall pipe are not in that list: those three are from the AISC Shapes Database v15 (as packaged in steelpy 1.1.1).
const PLF = { '2 in': 3.65, '2-1/2 in': 5.79, '3 in': 7.58, '3-1/2 in': 9.12, '4 in': 10.79, '5 in': 14.62, '6 in': 18.97, '8 in': 28.55, '10 in': 40.5, '12 in standard wall': 49.6,
  W8x31: 31, W10x49: 49, W12x26: 26, W12x50: 50, W14x90: 90, W16x40: 40, W18x50: 50, W24x76: 76 };
const PSF = { '1/4 in': 10.21, '3/8 in': 15.31, '1/2 in': 20.42, '3/4 in': 30.63, '1 in': 40.84 };
let worst = 0;
for (const tab of t.TABLES) for (const x of m.rows(tab)) {
  const lb = steel.weigh(tab.kind, x.raw).lb, unit = tab.kind === 'plate' ? 160 : x.p.l / 12, pub = (tab.kind === 'plate' ? PSF : PLF)[x.name], off = Math.abs(lb / unit - pub) / pub;
  worst = Math.max(worst, off);
  ok(off <= 0.01, tab.id + ' ' + x.name + ': ' + (lb / unit).toFixed(2) + ', published ' + pub);
  ok(x.f.n > 0 && x.f.n * x.p.wt <= 46000 && x.f.n * lb <= 46000 && x.f.total === x.f.n * x.p.wt, tab.id + ' ' + x.name + ' stays at or under 46,000 lb');
  same(x.p, x.f, tab.id + ' ' + x.name);
  ok(x.f.first === 'Weight', tab.id + ' ' + x.name + ': the page says weight runs out first in every row');
}

// the same count as project-freight.js with stacking set to Yes: n go on one flatbed, one more takes a second, and the same thing runs out
function same(q, f, what) {
  const on = (c, o) => p.count('flatbed', [Object.assign({ i: 1, name: 'x', n: c, stack: true, asked: true }, { l: q.l, w: q.w, h: q.h, wt: q.full || q.wt })]);
  const last = on(f.n), next = on(f.n + 1);
  ok(last.n === 1 && next.n === 2, what + ': project-freight puts ' + f.n + ' on ' + last.n + ' and ' + (f.n + 1) + ' on ' + next.n);
  const out = [next.weight > 1 ? 'Weight' : '', next.room > 1 ? 'Deck room' : ''].filter(Boolean);
  ok(f.first === (out.length === 2 ? 'Both at once' : out[0]), what + ': runs out ' + f.first + ', project-freight says ' + out);
}
const D = p.DECK.flatbed;
ok(t.DECK.len === D.sec[0].len && t.DECK.h === D.sec[0].h && t.DECK.wt === D.wt[0] && t.DECK.long === D.len, 'the same deck');
let seed = 11; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + seed % (b - a + 1); };
const seen = {};
for (let i = 0; i < 400; i++) {
  const q = { l: rnd(24, 636), w: rnd(4, 408) / 4, h: rnd(8, 392) / 4, wt: rnd(100, i % 4 ? 6000 : 46000) }, f = t.fit(q);
  seen[f.first] = 1; same(q, f, JSON.stringify(q));
}
ok(seen.Weight && seen['Deck room'] && seen['Both at once'], 'all three endings were tried');

// lumber: the mill's own numbers, 2 across x 3 high x 3 along
const L = { w: '48', h: '32', l: '16', wt: '2,000' };
a = get('lumber', L); ok(a.f.room === 18 && a.f.n === 18 && a.f.first === 'Deck room' && a.f.total === 36000, 'light bundles fill the deck: ' + JSON.stringify(a.f));
ok(get('lumber', Object.assign({}, L, { wt: '4,000' })).f.n === 11, 'heavy bundles stop at the weight');
ok(t.piece('lumber', Object.assign({}, L, { wt: '3' })).ask && t.piece('lumber', Object.assign({}, L, { l: '192' })).key === 'l', 'a 3 lb bundle and a 192 ft bundle are asked about');
ok(t.piece('lumber', Object.assign({}, L, { l: '192' }), { l: '192' }).p.l === 2304, 'and kept when the visitor says so');
ok(t.piece('lumber', {}).missing.join() === 'w,h,l,wt', 'what is missing');
ok(t.piece('beam', { name: 'W40x149', l: '40' }).missing.join() === 'bf,d', 'a beam we have no sizes for asks for them');
ok(t.piece('pipe', { od: '4', t: '2', l: '20' }).bad[0] === 't', 'wall too thick');
// not counted, with the reason
[[{ l: 700, w: 6, h: 6, wt: 500 }, /53 ft deck/], [{ l: 240, w: 120, h: 1, wt: 5000 }, /oversize/], [{ l: 240, w: 96, h: 99, wt: 5000 }, /too tall/], [{ l: 240, w: 96, h: 40, wt: 46001 }, /own look/], [{ l: 240, w: 1, h: 1, wt: 19 }, /bundles/]]
  .forEach(([q, re]) => ok(re.test(t.fit(q).no), 'not counted: ' + JSON.stringify(q)));
ok(t.fit({ l: 600, w: 6, h: 6, wt: 1000 }).deck === 636, 'a 50 ft piece is counted on a 53 ft deck');
// every beam size offered is a name in the shape table, and its depth is near the name
for (const k in t.BEAMS) ok(steel.parseShape(k).listed && Math.abs(t.BEAMS[k][1] - steel.parseShape(k).depth) < 1, 'beam ' + k);

// the hand-over is numbers only
a = get('pipe', { od: '6.625', t: '0.280', l: '21' });
ok(t.forQuote(a.r, 115) === 'send-a-load.html#load=4,115,252,6.625,6.625,399,6.625,0.28,0', t.forQuote(a.r, 115));
// bundles stay out of the hand-over, and get a line to copy
a = get('lumber', L);
ok(t.forQuote(a.r, 18) === 'send-a-load.html#message', 'no bundle list goes to the form');
ok(t.lineFor(a.r, a.f) === '18 bundles, 48 in wide x 32 in high x 16 ft long, 2,000 lb each, 36,000 lb in all, stacked, one flatbed', t.lineFor(a.r, a.f));
a = get('lumber', Object.assign({}, L, { l: '50', wt: '30,000' }));
ok(/^1 bundle, .*30,000 lb in all, one 53 ft flatbed$/.test(t.lineFor(a.r, a.f)), t.lineFor(a.r, a.f));
// messages: the kind's own word, light pipe, a plate typed the wrong way round, a bundle typed in feet
ok(/^One bundle is 50,000 lb/.test(get('lumber', Object.assign({}, L, { wt: '50,000' })).f.no), 'a heavy bundle is called a bundle');
ok(/"Lumber or other bundle"/.test(get('pipe', { od: '1', t: '0.065', l: '20' }).f.no), 'light pipe is sent to a choice that is not only lumber');
ok(/whole bundle/.test(t.fit({ l: 192, w: 48, h: 32, wt: 10, one: 'bundle' }).no), 'a light bundle is not told to pick bundle');
a = get('plate', { t: '1/4', w: '240', l: '8' });
ok(/swapped.*type 8 ft for the width and 20 ft for the length/.test(a.f.no), 'a swapped plate: ' + a.f.no);
ok(get('plate', { t: '1/4', w: '8 ft', l: '20 ft' }).f.n === get('plate', { t: '1/4', w: '96', l: '20' }).f.n, 'and the advice counts when typed');
ok(/oversize/.test(get('plate', { t: '1/4', w: '120', l: '20' }).f.no), 'a plate wide both ways is still oversize');
for (const k of ['w', 'h']) {
  const four = Object.assign({}, L, { [k]: '4' });
  a = t.piece('lumber', four); ok(a.key === k && a.ask.opts[0][1] === '4 ft', 'a bare 4 in ' + k + ' is asked about');
  ok(t.piece('lumber', Object.assign({}, four, { [k]: '4 ft' })).p[k] === 48 && t.piece('lumber', four, { [k]: '4' }).p[k] === 4 && t.piece('lumber', Object.assign({}, four, { [k]: '4 in' })).p[k] === 4, 'feet, kept, and plain inches in ' + k);
}

// the page
const page = fs.readFileSync(m.PAGE, 'utf8');
ok(m.put(page) === page, 'the printed tables equal a fresh run of make-truck-tables.js');
const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
ok(!/\$|\bprice|\bsav(e|es|ing|ings)\b|\bcheap|guarantee|\u2014/i.test(main), 'no price, no savings');
ok(!/steelpy/i.test(page) && (page.match(/<caption>[^<]*12 in is standard wall/g) || []).length === 2, 'no package name; both pipe tables carry the 12 in exception');
ok(/planning count/i.test(main) && /not a promise/.test(main), 'called a planning count');
console.log('published weights: worst ' + (worst * 100).toFixed(2) + '% off; ' + n + ' checks, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
