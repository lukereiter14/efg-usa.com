// The load plan's sums, words and link.  node tools/test-load-plan.js        no browser, no network
// The deck rule in assets/load-plan.js repeats tryOn in quote-tools.js. Here both run on the same made-up loads and have to agree, trailer by trailer.
'use strict';
const fs = require('fs'), path = require('path');
const q = require('../assets/quote-tools.js'), p = require('../assets/load-plan.js'), T = q.TRAILERS;
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; if (fail < 30) console.log('FAIL ' + m); } };
const row = (i, name, c, l, w, h, wt) => ({ i, name, n: c, l, w, h, wt }), one = (l, w, h, wt) => p.plan([row(1, '', 1, l, w, h, wt)]);
const fit = x => Object.fromEntries(x.all.map(o => [o.key, o.fit]));

// ---- the load in the brief
{ const x = one(144, 96, 112, 28000), f = fit(x);
  ok(f.flatbed === 'no' && f.step_deck === 'yes' && f.rgn === 'yes' && f.conestoga === 'no', 'the load in the brief: ' + JSON.stringify(f));
  ok(x.all[0].why === '8 in too tall for a flatbed.' && x.r.trailer === 'step_deck' && x.pick === 'step_deck', x.all[0].why);
  ok(/^A little too tall for a flatbed: piece 1 by 8 in\. Does something come off, such as a mast, rail, bucket or skid\? Take 8 in off and its height is close\. At 8 ft 2 in or less it can be planned on\.$/.test(x.settle[0].t), x.settle[0].t);
  ok(fit(one(144, 96, 104, 28000)).flatbed === 'judge' && fit(one(144, 96, 98, 28000)).flatbed === 'yes', 'and both of those are so');
  ok(/Flatbed: 8 ft 8 in tall\. Conestoga: 8 ft 2 in tall\.$/.test(p.basis(x.all)), p.basis(x.all)); ok(p.basis(one(144, 96, 90, 9000).all) === '', 'nothing to explain when all four fit');
  ok(p.forQuote(x.ps) === 'send-a-load.html#load=144,96,112,28000', p.forQuote(x.ps)); }

// ---- 1,200 loads against evaluate: the pick, and each trailer alone
let seed = 20261223; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, any = a => a[Math.floor(rnd() * a.length)], q4 = (lo, hi) => Math.round((lo + rnd() * (hi - lo)) * 4) / 4;
const EDGE = { l: [132, 132.25, 288, 288.25, 444, 444.25, 516, 516.25, 564, 600, 600.25, 624, 636, 636.25, 960, 960.25], w: [48, 51, 51.25, 102, 102.25, 114], h: [96, 96.25, 98, 98.25, 104, 104.25, 118, 118.25, 128, 128.25, 136, 144, 144.25], wt: [35000, 35001, 42000, 44000, 44001, 46000, 46001, 48000, 48001] };
const pick = (k, lo, hi) => rnd() < .35 ? any(EDGE[k]) : k === 'wt' ? Math.round(lo + rnd() * (hi - lo)) : q4(lo, hi);
const seen = {}, g3 = { yes: 0, judge: 0, no: 0 };
// evaluate names one trailer. With the others shut it has to name this one, or say it does not fit.
function alone(key, ps) {
  const keep = JSON.stringify(T); for (const k in T) if (k !== key && k !== 'conestoga') T[k].wt = [0, 0];
  const r = q.evaluate(ps); Object.assign(T, JSON.parse(keep)); return r.trailer === key && !r.trucks && !r.stretch ? r.fit : 'no';
}
// evaluate never tries a conestoga side by side and the page does. So the rule is run by evaluate on a flatbed with a conestoga's figures.
function covered(ps) {
  const keep = JSON.stringify(T); T.flatbed.h = T.conestoga.h; T.flatbed.len = T.conestoga.len; T.flatbed.wt = T.conestoga.wt;
  const f = alone('flatbed', ps); Object.assign(T, JSON.parse(keep)); return ps.some(a => a.w > 102) ? 'no' : f;
}
let beside = 0;
for (let k = 0; k < 1200; k++) {
  const lines = k % 3 ? 1 + Math.floor(rnd() * 5) : 1, rows = [];
  for (let i = 1; i <= lines; i++) rows.push(row(i, '', lines > 1 && rnd() < .4 ? 1 + Math.floor(rnd() * 4) : 1, pick('l', 24, lines > 1 ? 300 : 700), pick('w', 20, 120), pick('h', 12, 150), lines > 1 && rnd() < .8 ? Math.round(300 + rnd() * 9000) : pick('wt', 500, 52000)));
  const x = p.plan(rows), ps = p.each(rows), r = q.evaluate(ps), f = fit(x), at = JSON.stringify(rows.map(a => [a.n, a.l, a.w, a.h, a.wt]));
  ok(JSON.stringify(x.r) === JSON.stringify(r), 'the pick is evaluate itself ' + at);
  const order = ['flatbed', 'step_deck', 'rgn'], mine = order.find(a => f[a] === 'yes') || order.find(a => f[a] === 'judge') || null;
  if (mine) ok(r.trailer === mine && r.fit === f[mine] && !r.trucks, 'our overall pick is ' + mine + ', evaluate says ' + r.trailer + ' ' + r.fit + ' ' + at);
  else ok(r.trucks || r.fit === 'no', 'nothing fits here, evaluate says ' + r.trailer + ' ' + at);
  for (const key of order) ok(alone(key, ps) === f[key], key + ' alone: ' + f[key] + ', evaluate ' + alone(key, ps) + ' ' + at);
  { const c = x.all[3]; ok(covered(ps) === f.conestoga, 'conestoga: ' + f.conestoga + ', the rule says ' + covered(ps) + ' ' + at);
    if (r.conestoga !== c.fit) { beside++; ok(r.conestoga === 'no' && c.fit === 'judge' && c.side && /side by side/.test(c.why) && r.total > T.conestoga.len[1], 'the one way it may differ from evaluate ' + at); } }
  seen[r.name + ' ' + r.fit] = 1; order.forEach(a => g3[f[a]]++);
  for (const o of x.all) {
    ok(o.fit !== 'no' || / too (tall|wide|long|heavy)/.test(o.why), 'a no with its reason: ' + o.why);
    ok(!/NaN|undefined|-\d/.test(o.why + JSON.stringify(o.cells) + JSON.stringify(x.settle)), 'odd number in ' + o.why + ' ' + at);
    // the drawing: everything is on it or named as left off, nothing shares a place, and what fits stays on the deck
    const v = p.layout(o), on = v.items.reduce((a, i) => a + i.set.length, 0); ok(on + v.left.length === ps.length, 'a piece is lost from the drawing on a ' + o.key + ' ' + at);
    const s = v.items.slice().sort((a, b) => a.x - b.x); ok(s.every((i, j) => !j || i.x + 1e-6 >= s[j - 1].x + s[j - 1].l), 'two pieces in one place on a ' + o.key + ' ' + at);
    if (o.len !== 'no') ok(!v.left.length && v.items.every(i => { const d = v.decks.find(d => d.name === i.deck); return i.x >= d.x - 1e-6 && i.x + i.l <= d.x + d.l + 1e-6; }), 'off the deck of a ' + o.key + ' ' + at);
    if (o.h === 'yes' && o.key !== 'conestoga') ok(v.top <= 162, 'fits, and drawn over 13 ft 6 in on a ' + o.key + ' ' + at);
    if (o.h === 'no' && o.key !== 'conestoga' && !v.left.length) ok(v.top > 162, 'too tall, and drawn under 13 ft 6 in on a ' + o.key + ' ' + at);
  }
}
for (let k = 0; k < 400; k++) {   // narrow, low and light, about one trailer long: where side by side decides it
  const rows = [1, 2, 3].map(i => row(i, '', 1 + Math.floor(rnd() * 4), q4(60, 220), pick('w', 30, 60), pick('h', 40, 99), Math.round(500 + rnd() * 4500))), ps = p.each(rows), c = p.check('conestoga', ps), e = q.evaluate(ps).conestoga, at = JSON.stringify(rows.map(a => [a.n, a.l, a.w, a.h, a.wt]));
  ok(covered(ps) === c.fit, 'conestoga: ' + c.fit + ', the rule says ' + covered(ps) + ' ' + at);
  if (e !== c.fit) { beside++; ok(e === 'no' && c.fit === 'judge' && c.side, 'the one way it may differ from evaluate ' + at); }
}
ok(beside >= 40, 'conestogas that only work side by side: ' + beside);
{ const c = rows => p.plan(rows).all[3], a = c([row(1, '', 20, 48, 48, 48, 1000)]), b = c([row(1, '', 2, 576, 48, 48, 9000)]), d = c([row(1, '', 2, 576, 60, 48, 9000)]);
  ok(a.fit === 'judge' && a.why === 'Only with some pieces side by side.' && a.d.total === 480, '20 crates on a conestoga: ' + a.why); ok(b.fit === 'judge' && b.d.total === 576, 'two beams on a conestoga: ' + b.why); ok(d.fit === 'no' && /^44 ft too long/.test(d.why), 'too wide to sit side by side: ' + d.why); }
ok(Object.keys(seen).length >= 8 && g3.yes > 200 && g3.judge > 100 && g3.no > 200, 'the made-up loads cover every kind: ' + Object.keys(seen) + JSON.stringify(g3));
{ const src = fs.readFileSync(path.join(__dirname, '../assets/live-deck.js'), 'utf8'); for (const k of p.KEYS) ok(new RegExp(k + ': \\{[^}]*deck: ' + p.ROAD[k] + ' \\}').test(src), 'deck height of a ' + k + ' is the one on the live deck drawing'); }

// ---- the page's own figures are the engine's
{ const html = fs.readFileSync(path.join(__dirname, '../load-plan.html'), 'utf8'), tab = html.slice(html.indexOf('lp-fig'), html.indexOf('</table>')), rows = tab.split('<tr').slice(2).map(r => r.replace(/<[^>]+>/g, '|'));
  p.KEYS.forEach((k, i) => { const r = rows[i], t = T[k]; ok(r.includes(t.name) && r.includes(q.say(t.h[0])) && r.includes(q.commas(t.wt[0]) + ' lb') && r.includes(q.say(k === 'flatbed' ? t.len[1] : t.len[0])), 'the table row for ' + k + ': ' + r); });
  const M = p.KEYS.map(k => Object.values(p.most(k)).join(' / ')).join('; '); ok(M === '8 ft 8 in / 53 ft / 48,000 lb; 10 ft 8 in / 43 ft lower, 53 ft in all / 48,000 lb; 12 ft / 50 ft well / 44,000 lb; 8 ft 2 in / 52 ft / 44,000 lb', 'the second figures: ' + M);
  for (const s of [q.say(T.step_deck.upper), q.say(p.ROAD.step_deck), q.say(p.ROAD.rgn), q.say(p.ROAD.flatbed)]) ok(html.includes(s), 'the formulas say ' + s);
  ok(/ecfr\.gov\/current\/title-23\/section-658\.15/.test(html) && /section-658\.17/.test(html), 'both rules are linked'); }

// ---- reading a line
const R = o => p.readRow(Object.assign({ name: '', n: '', l: '', w: '', h: '', wt: '' }, o), 1);
ok(R({}).state === 'empty' && R({ name: 'x' }).state === 'missing' && R({ l: 'abc' }).state === 'bad', 'states');
{ const r = R({ l: "12' 6\"", w: '8 6', h: '3 m', wt: '12,000 kg' }); ok(r.state === 'ok' && r.p.l === 150 && r.p.w === 102 && r.p.h === 118.25 && r.p.wt === 26455 && r.asks.length === 2, JSON.stringify(r)); }
{ const r = R({ l: '144', w: '8', h: '8', wt: '42' }); ok(r.state === 'hold' && r.asks.length === 2, 'inches and thousands are asked about'); }
ok(p.readRow({ l: '100', w: '8', h: '8', wt: '9000', kept: { l: '100' } }, 1).state === 'ok', 'kept as typed');
for (const c of ['0', '-1', '1.5', 'two', '12345']) ok(R({ n: c, l: '1', w: '1', h: '1', wt: '900' }).state === 'bad', 'count ' + c);
ok(R({ l: '2.4384 m', w: '1', h: '1', wt: '900' }).p.l === 96, 'a metric size that is a whole inch stays one');

// ---- what close means: a tape measure only for height and deck length
{ const V = (k, ...r) => p.verdict(p.plan(r.map((a, i) => row(i + 1, '', ...a))).all[p.KEYS.indexOf(k)]);
  for (const [k, want, ...r] of [
    ['flatbed', 'fits', [1, 240, 96, 90, 20000]], ['flatbed', 'does not fit', [1, 240, 96, 112, 20000]],
    ['flatbed', 'close, needs a measured trailer', [1, 240, 96, 100, 20000]],
    ['conestoga', 'close, needs a measured trailer', [1, 600, 96, 90, 20000]],
    ['flatbed', 'close, needs a light truck and trailer', [1, 240, 96, 90, 47000]],
    ['conestoga', 'close, with pieces side by side', [20, 48, 48, 48, 1000]],
    ['conestoga', 'close, needs a measured trailer, with pieces side by side', [2, 576, 48, 48, 9000]],
    ['flatbed', 'close, needs a measured trailer and a light truck', [1, 240, 96, 100, 47000]],
    ['flatbed', 'close, needs a light truck and trailer, with pieces side by side', [20, 48, 48, 48, 2350]]]) ok(V(k, ...r) === want, k + ' ' + JSON.stringify(r) + ': ' + V(k, ...r) + ', not ' + want);
  const how = fs.readFileSync(path.join(__dirname, '../load-plan.html'), 'utf8'); ok(/Close is one or more of three things\. The height or the deck length is past its planning figure, so it needs a measured trailer\. The weight is past its planning figure, so it needs a light truck and trailer\. Or it only goes on with pieces side by side\./.test(how), 'and the page explains the three'); }

// ---- what to settle
{ // the same amount is said once
  const W = a => { const s = p.plan(a.map((w, i) => row(i + 1, '', 1, 40, w, 60, 900))).settle.map(x => x.t); return [(s.find(t => /^A little over/.test(t)) || '').replace(/^.*wide: |\. Does.*$/g, ''), (s.find(t => /^Wider/.test(t)) || '').replace(/^.*wide: |\. A permit.*$/g, '').replace(/^Wider than 8 ft 6 in: /, '')]; };
  for (const [a, by, who] of [[Array(10).fill(103), 'pieces 1 to 10 by 1 in each', 'pieces 1 to 10'], [[103, 103], 'pieces 1 and 2 by 1 in each', 'pieces 1 and 2'], [[103], 'piece 1 by 1 in', 'piece 1'],
    [[103, 104], 'piece 1 by 1 in and piece 2 by 2 in', 'pieces 1 and 2'], [[103, 103, 103, 96, 103, 105], 'pieces 1 to 3 and 5 by 1 in each; piece 6 by 3 in', 'pieces 1 to 3, 5 and 6'], [[103, 104, 103], 'pieces 1 and 3 by 1 in each; piece 2 by 2 in', 'pieces 1 to 3']]) ok(W(a)[0] === by && W(a)[1] === who, a + ': ' + W(a).join(' | ')); }
const S = x => x.settle.map(s => s.t).join(' ');
ok(/A little over 8 ft 6 in wide: piece 1 by 4 in/.test(S(one(240, 106, 90, 20000))) && /Wider than 8 ft 6 in: piece 1\. A permit is usually needed/.test(S(one(240, 106, 90, 20000))), 'width');
ok(!/little/.test(S(one(240, 140, 90, 20000))) && /Wider/.test(S(one(240, 140, 90, 20000))), 'far too wide is not called a little');
ok(/Nothing stands out/.test(S(one(240, 96, 90, 20000))) && /set by each state/.test(S(one(240, 96, 90, 20000))), 'nothing to settle');
ok(/scale or an estimate/.test(S(one(400, 96, 90, 49000))) && /80,000 lb gross/.test(S(one(400, 96, 90, 49000))), 'weight');
{ const x = one(240, 96, 72, 49000); ok(p.headline(x).name === 'RGN' && x.all.every(o => o.fit === 'no') && /If none is close, a very heavy or very tall piece is named an RGN/.test(fs.readFileSync(path.join(__dirname, '../load-plan.html'), 'utf8')), 'a heavy piece is named an RGN, and the page says why'); }
{ const x = p.plan([row(1, 'a', 3, 400, 96, 90, 20000)]), h = p.headline(x); ok(h.name === 'More than one truck' && h.line.length > 20 && !/more than one truck|one deck|Nothing stands out/i.test(S(x)), 'the second truck is said once, in the headline: ' + S(x)); }
{ const x = p.plan([row(1, 'a', 2, 240, 96, 90, 24300)]); ok(x.r.trucks && x.settle[0].t === 'The weight is only 600 lb past 48,000 lb. Is it from a scale or an estimate?', 'and the weight question stays: ' + S(x)); }
{ // a flatbed is counted at 53 ft, so the page has to say when 48 ft will not do
  const L = 'It needs a 53 ft flatbed. Many are 48 ft.', two = p.plan([row(1, '', 2, 300, 96, 60, 15000)]), h = p.headline(two);
  ok(two.r.trailer === 'flatbed' && two.all[0].fit === 'yes' && two.all[0].why === 'Inside the planning figures. ' + L && two.settle[0].t === L && !/Nothing stands out/.test(S(two)) && h.line.startsWith('It takes these pieces on paper, on a 53 ft deck.'), 'two 25 ft pieces: ' + two.all[0].why + ' ' + S(two) + ' ' + h.line);
  const at = t => { const x = one(t, 96, 60, 15000); return x.all[0].why.includes(L) + ' ' + S(x).includes(L); }; ok(at(576) === 'false false' && at(576.25) === 'true true' && at(636) === 'true true' && at(636.25) === 'false false', 'from 48 ft to 53 ft and no further');
  ok(!S(p.plan([row(1, '', 2, 300, 96, 112, 15000)])).includes(L), 'not said when the trailer is another one');
  ok(/The longest piece needs a 53 ft flatbed/.test(S(p.plan([row(1, '', 2, 600, 96, 60, 15000)]))), 'two trucks, each with a long piece');
  ok(/sec: \[\{ len: 576,/.test(fs.readFileSync(path.join(__dirname, '../assets/project-freight.js'), 'utf8')), 'the common flatbed is the one on the project page'); }
{ // part of a line on the deck, part of it not
  const x = p.plan([row(1, 'A', 2, 576, 96, 48, 20000), row(2, 'B', 1, 40, 96, 48, 900)]), d = p.describe(x.all[0], p.layout(x.all[0])); ok(/Deck, 53 ft: piece 1, A \(1 of 2\) and piece 2, B\. /.test(d) && /No room for piece 1, A \(1 of 2\)\. /.test(d), 'one on and one off: ' + d);
  const y = p.plan([row(1, 'A', 2, 120, 96, 48, 2000)]), e = p.describe(y.all[0], p.layout(y.all[0])); ok(/piece 1, A \(2 of 2\)\. /.test(e), 'both on: ' + e); }
{ const x = p.plan([row(1, '', 1, 700, 96, 60, 20000)]); ok(p.headline(x).name === 'Stretch flatbed' && /Longer than a 53 ft deck: piece 1 by 5 ft 4 in/.test(S(x)), 'stretch: ' + S(x)); }
{ const x = p.plan([row(1, '', 1, 700, 96, 150, 90000)]); ok(p.headline(x).name === 'No standard trailer on paper', 'no trailer'); }
{ // every sentence the page can say
  const all = fs.readFileSync(path.join(__dirname, '../assets/load-plan.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, '') + fs.readFileSync(path.join(__dirname, '../load-plan.html'), 'utf8').replace(/^[\s\S]*<main/, '').replace(/<\/main>[\s\S]*/, '');
  for (const re of [/sav(e|es|ing|ings) (money|cost|you)/i, /\bcosts?\b/i, /\bcheap/i, /\bprice/i, /broker/i, /partner/i, /\bdesk\b/i, /guarante/i, /\u2014/, /sign up/i, /innerHTML|insertAdjacent|document\.write|\beval\b/, /mailto:|tel:/]) ok(!re.test(all), 'must not hold ' + re); }

// ---- the link
const M = { name: 'Línea 2 “pump” <b>', from: 'Dayton, OH', to: 'Tulsa, OK', show: 'rgn', made: '2026-12-23', rows: [row(1, 'Pump <img src=x onerror=alert(1)>', 2, 144, 96, 112.25, 28000), row(2, '', 1, 60, 48, 60, 42)] };
const L = p.pack(M); ok(JSON.stringify(p.unpack('#' + L)) === JSON.stringify(M), 'there and back: ' + JSON.stringify(p.unpack('#' + L)));
ok(/^plan=1\.[0-9a-f]{8}\.[A-Za-z0-9_-]+$/.test(L) && L.length < 400, 'plain characters: ' + L);
for (let i = 0; i < L.length; i++) ok(p.unpack('#' + L.slice(0, i)) === null, 'cut at ' + i);
for (let i = 5; i < L.length; i++) ok(p.unpack('#' + L.slice(0, i) + (L[i] === 'A' ? 'B' : 'A') + L.slice(i + 1)) === null, 'changed at ' + i);
for (const s of ['', '#', '#plan', '#plan=', '#plan=2' + L.slice(6), '#x' + L, '#' + L + '&a=1', '#' + L + ' ', '#' + L + '%20', '#plan=1.00000000.%3Cscript%3E', '#plan=1.' + 'a'.repeat(9000)]) ok(p.unpack(s) === null, 'refused: ' + s.slice(0, 40));
const forge = d => { const b = p.b64(unescape(encodeURIComponent(typeof d === 'string' ? d : JSON.stringify(d)))); return p.unpack('#plan=1.' + p.tally(b) + '.' + b); }, G = ['', '', '', -1, '2026-12-23', [['a', 1, 100, 100, 100, 500]]], alt = (i, v) => { const d = JSON.parse(JSON.stringify(G)); d[i] = v; return d; }, piece = v => alt(5, [v]);
ok(forge(G), 'the plain one reads');
for (const d of ['', 'null', '{}', '[]', '[1', alt(0, 5), alt(0, 'x'.repeat(61)), alt(0, 'a\nb'), alt(1, 'a\u202eb'), alt(3, 4), alt(3, .5), alt(3, 'rgn'), alt(4, '2026-02-30'), alt(4, '2026'), alt(4, 5), alt(5, []), alt(5, {}), alt(5, Array(11).fill(G[5][0])), piece(['a', 0, 1, 1, 1, 1]), piece(['a', 61, 1, 1, 1, 1]), piece(['a', 1, 0, 1, 1, 1]), piece(['a', 1, 1.5, 1, 1, 1]), piece(['a', 1, 48001, 1, 1, 1]), piece(['a', 1, 1, 1, 1, 1e7]), piece(['a', 1, 1, 1, 1, '5']), piece(['a', 1, 1, 1, 1]), piece(['a'.repeat(41), 1, 1, 1, 1, 1]), piece([null, 1, 1, 1, 1, 1]), alt(5, Array(10).fill(['a', 7, 1, 1, 1, 1])), G.concat(1)]) ok(forge(d) === null, 'refused: ' + JSON.stringify(d).slice(0, 70));
{ const big = p.pack({ name: '\u{1F69A}'.repeat(30), from: '長'.repeat(60), to: '長'.repeat(60), show: '', made: '2026-12-23', rows: Array.from({ length: 10 }, (_, i) => row(i + 1, '長'.repeat(40), 6, 12000, 12000, 12000, 9999999)) }); ok(p.unpack('#' + big), 'the biggest plan the boxes allow still reads: ' + big.length); }
for (const t of ['x' + '\u{1F69A}'.repeat(30), 'a'.repeat(59) + ' b', '\ud83d lone']) { const m = Object.assign({}, M, { name: p.tidy(t, 60) }); ok(p.unpack('#' + p.pack(m)), 'a name cut in an odd place'); }
ok(p.day('2026-12-03') === 'Dec 3, 2026' && !p.day('2026-13-01'), 'dates');
// ---- the worst list for speed: 60 pieces of ten odd sizes
{ const t = Date.now(); p.plan(Array.from({ length: 10 }, (_, i) => row(i + 1, '', 6, 6 + i * .25, 90, 20, 100))); ok(Date.now() - t < 1500, 'slow: ' + (Date.now() - t) + ' ms'); }
// ---- the quote page takes ten
{ const s = p.forQuote(p.each([row(1, '', 12, 144, 96, 60.5, 900)])).split('#load=')[1]; ok(s.split(';').length === 10 && /^[0-9.,;]+$/.test(s), s); }

console.log(fail ? fail + ' of ' + n + ' failed' : 'All ' + n + ' load plan checks pass.'); process.exit(fail ? 1 : 0);
