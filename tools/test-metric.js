// us-trailer-sizes-metric.html: known answers for the reading, the units and the table.   node tools/test-metric.js
'use strict';
const fs = require('fs'), path = require('path'), M = require('../assets/metric.js'), q = require('../assets/quote-tools.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, is = (a, b, m) => ok(a === b, m + ': got ' + JSON.stringify(a) + ', wanted ' + JSON.stringify(b));
const go = (l, w, h, wt, size, weight) => M.answer({ l, w, h, wt }, { size: size || 'mm', weight: weight || 'kg' });
const texts = r => (r.opts || []).map(o => o.text).join(' | ');

// the machine in the brief
const a = go('6000', '2500', '2900', '12000');
is(a.us, '19 ft 8.2 in x 8 ft 2.4 in x 9 ft 6.2 in, 26,455 lb', 'US size'); is(a.metric, '6,000 x 2,500 x 2,900 mm, 12,000 kg', 'metric size'); is(a.r.name, 'Step deck', 'trailer');
ok(!a.over.length && a.legal, 'nothing over');
// worked out here by hand, not by the site's parser
[[6000, 19, 8.2], [2500, 8, 2.4], [2900, 9, 6.2]].forEach(([mm, f, i]) => ok(Math.abs(mm / 25.4 - (f * 12 + i)) <= 0.05, mm + ' mm by hand'));
is(Math.round(12000 / 0.45359237), 26455, '12,000 kg by hand');

// one machine, every way to type it
for (const b of [go('600', '250', '290', '12', 'cm', 't'), go('6', '2.5', '2.9', '12', 'm', 't'), go('6', '2,5', '2,9', '12,0', 'm', 't'), go('6 m', '250 cm', '2900 mm', '12 t'), go('6 000', '2500', "2'900", '12 000'), go('6.000,0', '2.500,0', '2.900,0', '12.000,0'), go('6000 mm', '2500mm', '2900 MM', '12 tonnes', 'm', 't')]) {
  is(JSON.stringify([b.p, b.us, b.metric, b.r && b.r.name, b.quote]), JSON.stringify([a.p, a.us, a.metric, a.r.name, a.quote]), 'same machine');
}
is(JSON.stringify(M.read('w', '2,5 m', 'mm')), JSON.stringify(M.read('w', '2.5 m', 'mm')), '2,5 m and 2.5 m');
is(M.read('w', '2,5 m', 'mm').v.mm, 2500, '2,5 m is 2500 mm');

// two ways to read it: asked, never guessed
for (const [k, t, u, want] of [['wt', '1.200 kg', 'kg', '1200 kg | 1.2 kg'], ['wt', '1.200', 'kg', '1200 kg | 1.2 kg'], ['wt', '1,200', 'kg', '1200 kg | 1.2 kg'], ['wt', '2.500 t', 't', '2500 t | 2.5 t'], ['l', '6.000', 'mm', '6000 mm | 6 mm'], ['l', '6,000', 'mm', '6000 mm | 6 mm'],
  ['l', '6', 'mm', '600 cm | 60 cm | 6 m | 6 mm'], ['l', '2500', 'm', '2500 mm | 2500 cm'], ['wt', '12', 'kg', '12 t | 12 kg'], ['wt', '12000', 't', '12000 kg'], ['wt', '12 tons', 'kg', '12 t | 10886.217 kg'], ['wt', '12 T', 'kg', '12 t | 10886.217 kg']]) {
  const r = M.read(k, t, u); is(r.state, 'ask', t + ' in ' + u); r.want = want;
  if (k === 'l' && t === '6') ok(/6 m/.test(texts(r)) && /6 mm/.test(texts(r)), '6 on mm offers 6 m: ' + texts(r)); else if (t === '12000') ok(texts(r).startsWith('12000 kg'), texts(r)); else is(texts(r), want, 'choices for ' + t);
}
ok(!go('6000', '2500', '2900', '1.200 kg').r, 'no trailer while it is open');
is(M.read('wt', '12 tons', 'kg').opts[1].v.lb, 24000, '12 US tons'); is(M.read('wt', '12 tons', 'kg').opts[0].v.lb, 26455, '12 tonnes');
// a choice put back in the box is not asked about again
['1.200 kg', '6', '12 tons', '2.500 t'].forEach(t => { const k = t === '6' ? 'l' : 'wt'; M.read(k, t, k === 'l' ? 'mm' : 'kg').opts.forEach(o => is(JSON.stringify(M.read(k, o.text, k === 'l' ? 'mm' : 'kg').v), JSON.stringify(o.v), 'picked ' + o.text)); });
// only one reading: not asked
for (const [k, t, u, v] of [['l', '2.500', 'm', 2500], ['l', '0,500', 'm', 500], ['l', '1.234,5', 'mm', 1234.5], ['l', '1,234.5', 'mm', 1234.5], ['l', '12000', 'mm', 12000], ['w', '2,59', 'm', 2590], ['l', '1200.500', 'mm', 1200.5]]) { const r = M.read(k, t, u); is(r.state, 'ok', t + ' ' + u); is(r.v && r.v.mm, v, t + ' ' + u); }
is(M.read('wt', '1.200.000', 'kg').state, 'ok', 'two marks is thousands');
['abc', '-5', '8 ft 6 in', '12 lb', '1,23,456', '6000x2500', '1.2.3', '6000 kg', '0', '1e5'].forEach(t => is(M.read('l', t, 'mm').state, 'bad', t)); is(M.read('wt', '900 lb', 'kg').state, 'bad', 'pounds are not guessed at'); is(M.read('l', '  ', 'mm').state, 'empty', 'blank');

// limits: cut down, never up
is(M.metres(102), '2.59 m', '102 in'); is(M.metres(162), '4.11 m', '162 in'); is(M.kilos(46000), '20,865 kg', '46,000 lb'); is(M.kilos(80000), '36,287 kg', '80,000 lb');
is(M.feet(143.98), '12 ft', 'no 11 ft 12 in'); is(M.feet(102), '8 ft 6 in', '102 in');

// over the width by a millimeter counts, and the figure in our own table does not
const w1 = go('6000', '2591', '2400', '9000'), w0 = go('6000', '2590', '2400', '9000');
ok(w1.r.over.width && /^The width is 1 mm over\. Wider than 2\.59 m \(8 ft 6 in\)/.test(w1.over[0]) && !w0.r.over.width, '2591 is over, 2590 is not: ' + w1.over);
const h = go('6000', '2500', '4000', '40000'); ok(h.r.over.height && h.r.over.weight && /4\.11 m \(13 ft 6 in\)/.test(h.over.join()) && /36,287 kg \(80,000 lb\) gross/.test(h.over.join()) && !h.legal, 'height and weight: ' + h.over);
const lg = go('18000', '2500', '2400', '15000'); is(lg.r.name, 'Stretch flatbed', '18 m'); ok(/16\.15 m \(53 ft\) deck/.test(lg.over.join()), 'long: ' + lg.over);
ok(/Many flatbeds are 48 ft/.test(go('15000', '2400', '2400', '9000').line) && !/48 ft/.test(go('14000', '2400', '2400', '9000').line), 'a 53 ft deck is said');

const big = go('19500', '3650', '4200', '48500'); is(big.r.trailer, null, 'past every trailer'); ok(!/work out the trailer/.test(big.calls.join()) && big.calls.length === big.r.calls.length - 1, 'said once');

// rounding up to the quarter inch, for the quote form, never changes what the engine says
for (let i = 0; i < 20000; i++) {
  const r = (k, lo, hi) => Math.round(lo + (Math.imul(i * 7 + k, 2654435761) >>> 0) / 4294967296 * (hi - lo)), v = [r(1, 300, 20000), r(2, 300, 4000), r(3, 300, 4200), r(4, 100, 30000)], b = go(v[0] + ' mm', v[1] + ' mm', v[2] + ' mm', v[3] + ' kg');
  const per = v[3] / (v[0] * v[1] * v[2] / 1e6); if (!!b.dense !== per > 11.4) { ok(false, 'too heavy for its size: ' + v); break; } if (b.dense) continue;
  const e = q.evaluate([{ l: v[0] / 25.4, w: v[1] / 25.4, h: v[2] / 25.4, wt: Math.round(v[3] / 0.45359237) }]);
  if (b.r.name !== e.name || b.r.fit !== e.fit || JSON.stringify(b.r.over) !== JSON.stringify(e.over)) { ok(false, 'rounding changed ' + v); break; }
}

// sizes in cm left on mm: heavier than lead, so it asks. Real heavy pieces are never asked about.
const slip = go('600', '250', '290', '12000'); ok(slip.dense && slip.cm && !slip.r && !slip.quote, 'cm left on mm is asked about');
const same = M.answer({ l: '600', w: '250', h: '290', wt: '12000' }, { size: 'cm', weight: 'kg' }); is(same.r.name, go('6000', '2500', '2900', '12000').r.name, 'and in cm it is the machine it was');
ok(go('600 mm', '250 mm', '290 mm', '12000').dense && !go('600 mm', '250 mm', '290 mm', '12000').cm, 'a unit they typed is not talked over');
ok(!go('6000', '2000', '100', '9420').dense && !go('1000', '1000', '1000', '11340').dense, 'solid steel plate and solid lead pass');

// the table on the page against the engine
const html = fs.readFileSync(path.join(__dirname, '../us-trailer-sizes-metric.html'), 'utf8'), T = q.TRAILERS, tab = html.slice(html.indexOf('<table class="gtab mt-tab"'), html.indexOf('</table>'));
const rows = [...tab.matchAll(/<tr><th scope="row">(.*?)<\/th>(.*?)<\/tr>/g)].map(m => [m[1], [...m[2].matchAll(/<b>(.*?)<\/b> <span>(.*?)<\/span>/g)].map(x => [x[1], x[2]])]);
const len = i => [M.metres(i), q.say(i)], kg = l => [M.kilos(l), M.pounds(l)], S = T.step_deck;
const want = [['Flatbed', [len(T.flatbed.len[0]), len(T.flatbed.h[0]), kg(T.flatbed.wt[0])]], ['Step deck', [len(S.len[0]), len(S.upper), len(S.h[0]), len(T.flatbed.h[0]), kg(S.wt[0])]], ['RGN', [len(T.rgn.len[0]), len(T.rgn.h[0]), kg(T.rgn.wt[0])]], ['Conestoga', [len(T.conestoga.len[0]), len(T.conestoga.h[0]), kg(T.conestoga.wt[0])]]];
is(JSON.stringify(rows), JSON.stringify(want), 'the table');
const inch = s => { const m = /^(?:(\d+) ft)? ?(?:([\d.]+) in)?$/.exec(s); return (+m[1] || 0) * 12 + (+m[2] || 0); }, num = s => parseFloat(s.replace(/,/g, ''));
rows.forEach(([name, c]) => c.forEach(([m, us]) => ok(/ m$/.test(m) ? num(m) * 1000 <= inch(us) * 25.4 && num(m) * 1000 > inch(us) * 25.4 - 10 : num(m) <= num(us) * 0.45359237 && num(m) > num(us) * 0.45359237 - 1, name + ': ' + m + ' is larger than ' + us)));
ok(html.includes('14.63 m (48 ft)') && M.metres(576) === '14.63 m', '48 ft');
const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
for (const s of ['2.59 m', '4.11 m', '36,287 kg', '80,000 lb', '13 ft 6 in', '8 ft 6 in', 'the truck, the trailer and the freight together']) ok(main.includes(s), 'page says ' + s);

console.log(fail ? fail + ' of ' + n + ' failed' : 'All ' + n + ' metric checks pass.'); process.exit(fail ? 1 : 0);
