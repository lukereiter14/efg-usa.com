// Live deck: fit, legal limits and tie-downs against the site's own checker and the freight library.
//   node tools/test-live-deck.js            EFG_LIBRARY=/path/to/logistics-expert adds the check against tools/expert.py
'use strict';
const d = require('../assets/live-deck.js'), q = require('../assets/quote-tools.js'), s = require('../assets/steel-calc.js');
const fs = require('fs'), path = require('path'), cp = require('child_process');
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; if (fail < 30) console.log('FAIL ' + m); } };
const root = path.join(__dirname, '..');

// 1. the trailer table is the site's
for (const k of Object.keys(q.TRAILERS)) for (const f of ['h', 'len', 'wt']) ok(String(d.TRAILERS[k][f]) === String(q.TRAILERS[k][f]), k + ' ' + f);

// 2. one piece at a time, over the whole range of the sliders: same trailer, same limits as "Will it fit?"
const same = p => {
  const a = d.fit(p, false), b = q.evaluate([p]), m = JSON.stringify(p) + ' ' + JSON.stringify(a);
  const want = k => b.over[k] ? 'permit' : b.close[k] ? 'close' : 'legal';
  ok(a.key === b.trailer, 'trailer ' + b.trailer + ' ' + m);
  for (const k of ['height', 'width', 'weight']) ok(a[k] === want(k), k + ' ' + want(k) + ' ' + m);
  ok((a.length === 'close') === !!b.close.length, 'length ' + m);
  ok((a.conestoga === 'close' ? 'judge' : a.conestoga) === b.conestoga, 'conestoga ' + b.conestoga + ' ' + m);
};
for (let l = 48; l <= 636; l += 12) for (let h = 12; h <= 156; h += 2) for (const w of [24, 96, 102, 104, 168]) for (const wt of [500, 34000, 35100, 42100, 44100, 46000, 47900, 48100, 80000]) same({ l, w, h, wt });
for (const x of [444, 445, 516, 517, 600, 601, 636]) for (const h of [96, 98, 99, 104, 105, 118, 119, 128, 129, 136, 144, 145]) same({ l: x, w: 100, h, wt: 30000 });

// 3. the eight examples: trailer, limits and count, worked by hand
const HAND = { coils: ['flatbed', 6], beams: ['flatbed', 5], lumber: ['flatbed', 9], precast: ['step_deck', 3], pipe: ['flatbed', 5], machine: ['conestoga', 4], tall: ['rgn', 4], oversize: ['rgn', 4] };
for (const f of d.FREIGHT) {
  const r = d.fit(f, f.cover), over = f.id === 'oversize' ? 'permit' : 'legal';
  ok(r.key === HAND[f.id][0], f.id + ' rides ' + r.key); ok(d.tieCount(f) === HAND[f.id][1], f.id + ' ties ' + d.tieCount(f));
  ok(r.height === over && r.width === over && r.weight === 'legal', f.id + ' limits ' + JSON.stringify(r));
  ok((r.loaded > 162) === (r.height === 'permit'), f.id + ' loaded height matches its label');
  const each = f.wt / f.arts, full = f.tie === 'corner' ? 0.5 : 1;
  ok(d.tieCount(f) / f.arts * d.HOLD[f.gear] * full >= each / 2, f.id + ' holds half the weight');
  ok(fs.existsSync(path.join(root, f.page)), f.id + ' page ' + f.page);
  if (f.arts > 1) { const b = q.evaluate(Array.from({ length: f.arts }, () => ({ l: f.al, w: f.w, h: f.h, wt: each }))); ok(b.trailer === r.key && !b.over.weight && !b.over.height, f.id + ' piece by piece'); }
}

// 4. example weights against the steel calculator's own density
const F = Object.fromEntries(d.FREIGHT.map(f => [f.id, f])), near = (a, b, t) => Math.abs(a - b) / b < t;
ok(near(F.coils.wt / 3, Math.PI / 4 * (44 * 44 - 24 * 24) * 48 * s.LB_IN3, 0.03), 'coil weight');
ok(F.beams.wt === 12 * 90 * 40, 'beam weight');
ok(near(F.pipe.wt, 20 * Math.PI / 4 * (12.75 ** 2 - 12 ** 2) * 480 * s.LB_IN3, 0.02), 'pipe weight');

// 5. counts over 393.110's own table, as printed in securement-guide.html
[[60, 1100, 1], [60, 1101, 2], [61, 500, 2], [120, 9000, 2], [121, 9000, 3], [240, 9000, 3], [241, 9000, 4], [288, 36000, 4], [360, 9000, 4], [480, 9000, 5], [600, 9000, 6]]
  .forEach(([l, w, c]) => ok(d.ties(l, w, 'chain') === c, 'ties ' + l + ' in ' + w + ' lb'));
ok(d.ties(100, 34000, 'chain', true) === 6 && d.ties(240, 45600, 'strap') === 6, 'weight sets the count');

// 6. the library's own calculator
const lib = process.env.EFG_LIBRARY;
if (lib) for (const [l, w] of [[44, 14500], [480, 43200], [192, 14400], [240, 30500], [480, 39700], [168, 22000], [120, 26000], [312, 30000], [600, 9000], [48, 900]]) {
  const o = cp.execFileSync('python3', [path.join(lib, 'tools/expert.py'), 'tiedowns', '--length', String(l / 12), '--weight', String(w)], { encoding: 'utf8' });
  const c = +/At least (\d+)/.exec(o)[1], half = +/at least ([\d,]+) lb/.exec(o)[1].replace(/,/g, '');
  ok(d.ties(l, w, 'chain') === Math.max(c, Math.ceil(half / 6600)), 'expert.py ' + l + ' ' + w + ': ' + c + ', ' + half);
} else console.log('EFG_LIBRARY not set: expert.py not checked');

// 7. size and words
const js = fs.readFileSync(path.join(root, 'assets/live-deck.js'), 'utf8'), css = fs.readFileSync(path.join(root, 'assets/live-deck.css'), 'utf8');
ok(Buffer.byteLength(js + css) < 41500, 'under 41.5 KB: ' + Buffer.byteLength(js + css));
ok(!/broker|partner|founder|\u2014|dry van|reefer|https?:\/\/(?!www\.w3\.org)|\$\d/i.test(js + css), 'house words');
console.log(n - fail + ' of ' + n + ' passed'); process.exit(fail ? 1 : 0);
