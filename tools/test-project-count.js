// The truck count and the mail text of project-freight.html.  node tools/test-project-count.js
// The counts in LISTS were worked out by hand from the planning figures (flatbed 48 ft, 8 ft 2 in, 46,000 lb; step deck 37 + 11 ft, 9 ft 10 in; RGN 24 ft, 35,000 lb).
'use strict';
const p = require('../assets/project-freight.js');
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b));
// "count | length | width | height | weight | s" with s for "can be stacked"
const read = list => list.map((t, i) => { const a = t.split(' | '); const r = p.readRow({ name: 'piece ' + (i + 1), n: a[0], l: a[1], w: a[2], h: a[3], wt: a[4], stack: a[5] === 's' ? 'Yes' : 'No' }, i + 1); if (r.state !== 'ok') throw new Error(t + ' reads as ' + r.state); return r; });
const plan = list => p.plan(read(list).map(r => r.p));

const LISTS = [
  ['ten 20,000 lb coils, two a truck', ['10 | 5 | 5 | 5 | 20,000'], '5 flatbeds', 'weight'],
  ['ten 24,000 lb coils, one a truck', ['10 | 5 | 5 | 5 | 24,000'], '10 flatbeds', 'weight'],
  ['twenty crates 12 x 8 ft, four a deck', ['20 | 12 | 8 | 8 | 5,000'], '5 flatbeds', 'deck length,width'],
  ['forty 2,000 lb pallets: 24 fit, 23 by weight', ['40 | 4 | 4 | 4 | 2,000'], '2 flatbeds', 'weight,deck length'],
  ['sixty 1,000 lb pallets, one high, 24 a deck', ['60 | 4 | 4 | 4 | 1,000'], '3 flatbeds', 'deck length'],
  ['the same pallets two high, 46 by weight', ['60 | 4 | 4 | 4 | 1,000 | s'], '2 flatbeds', null],
  ['a hundred W12x26 at 40 ft, 44 a truck', ['100 | 40 | 6.5 in | 12.25 in | 1,040 | s'], '3 flatbeds', 'weight'],
  ['twelve 30 ft panels, not stacked, one a deck', ['12 | 30 | 8 | 8 in | 15,000'], '12 flatbeds', 'deck length,width'],
  ['the same panels stacked, three by weight', ['12 | 30 | 8 | 8 in | 15,000 | s'], '4 flatbeds', 'weight'],
  ['120 joints of 6 in pipe, 115 by weight', ['120 | 21 | 6.625 in | 6.625 in | 399 | s'], '2 flatbeds', 'weight'],
  ['four 20 ft tanks at 9 ft 6 in, one a lower deck', ['4 | 20 | 8 | 9 6 | 10,000'], '4 step decks', 'deck length,width'],
  ['four 18 ft tanks at 9 ft 6 in, two a lower deck', ['4 | 18 | 8 | 9 6 | 10,000'], '2 step decks', 'deck length,width'],
  ['those tanks and two low crates', ['4 | 18 | 8 | 9 6 | 10,000', '2 | 10 | 8 | 4 | 5,000'], '1 flatbed, 2 step decks', null],
  ['three machines 11 ft tall', ['3 | 20 | 8 | 11 | 30,000'], '3 RGNs', 'weight,deck length,width'],
  ['two machines 28 ft long and 11 ft tall', ['2 | 28 | 8 | 11 | 20,000'], '2 RGNs', null],
  ['two 60,000 lb transformers', ['2 | 14 | 8 | 10 | 60,000'], '2 heavy haul or special trailers', 'the piece itself'],
  ['ten 60 ft beams', ['10 | 60 | 1 | 2 | 3,000 | s'], 'at least 1 stretch flatbed', ''],
  ['three 90 ft poles', ['3 | 90 ft | 1 | 1 | 4,000'], '3 heavy haul or special trailers', 'the piece itself'],
  ['four units 12 ft wide, 40 ft long, 9 ft tall', ['4 | 40 | 12 | 9 | 20,000'], '4 step decks', 'deck length,width'],
  ['thirty 50 ft beams on 53 ft decks, 23 by weight', ['30 | 50 | 1 | 1 | 2,000 | s'], '2 flatbeds', 'weight'],
  ['two long and four short, 80 ft of deck', ['2 | 40 | 4 | 4 | 5,000', '4 | 20 | 4 | 4 | 5,000'], '2 flatbeds', 'deck length'],
  ['two short beside one long', ['1 | 40 | 4 | 4 | 5,000', '2 | 20 | 4 | 4 | 5,000'], '1 flatbed', ''],
  ['thirty 5,000 lb rebar bundles, nine a truck', ['30 | 40 | 1 | 1 | 5,000 | s'], '4 flatbeds', 'weight'],
  ['six rooftop units 8 ft 3 in tall, three a lower deck', ['6 | 10 | 7.5 | 99 in | 4,000'], '2 step decks', 'deck length,width'],
  ['44 barriers at 4,000 lb, eleven a truck', ['44 | 10 | 2 | 32 in | 4,000'], '4 flatbeds', 'weight'],
  ['a hundred light bundles, 24 a deck', ['100 | 8 | 4 | 4 | 200 | s'], '5 flatbeds', 'deck length,height'],
  ['two 46,500 lb pieces', ['2 | 20 | 8 | 6 | 46,500'], '2 flatbeds', 'weight'],
  ['13 + 13 + 10 + 10 ft is 46 ft, so two trucks', ['4 | 13 | 8 | 4 | 2,000', '4 | 10 | 8 | 4 | 2,000'], '2 flatbeds', 'deck length,width'],
  ['22 + 14 + 12 ft is 48 ft, so two trucks', ['2 | 22 | 8 | 4 | 5,000', '2 | 14 | 8 | 4 | 5,000', '2 | 12 | 8 | 4 | 5,000'], '2 flatbeds', 'deck length,width'],
  ['20 + 14 + 12 thousand lb is 46,000, so two trucks', ['2 | 5 | 5 | 4 | 20,000', '2 | 5 | 5 | 4 | 14,000', '2 | 5 | 5 | 4 | 12,000'], '2 flatbeds', 'weight'],
  ['24 + 24 ft down one side, 16 + 16 + 16 ft down the other', ['2 | 24 | 4 | 3 | 2,000', '3 | 16 | 4 | 3 | 2,000'], '1 flatbed', ''],
  ['30 + 18 ft beside 24 + 24 ft', ['1 | 30 | 4 | 3 | 2,000', '1 | 18 | 4 | 3 | 2,000', '2 | 24 | 4 | 3 | 2,000'], '1 flatbed', ''],
  ['22 + 22 ft beside 22 + 8 + 8 + 8 ft', ['3 | 22 | 4 | 3 | 500', '3 | 8 | 4 | 3 | 500'], '1 flatbed', ''],
  ['three 28 ft and two 22 ft: 128 ft of lane, 96 a truck', ['3 | 28 | 4 | 3 | 500', '2 | 22 | 4 | 3 | 500'], '2 flatbeds', 'deck length'],
  ['a full-width crate in front of two uneven lanes', ['1 | 8 | 8 | 3 | 500', '2 | 20 | 4 | 3 | 500', '1 | 24 | 4 | 3 | 500', '1 | 16 | 4 | 3 | 500'], '1 flatbed', ''],
  ['two 24 ft and three 16 ft on one step deck of 37 + 11 ft do not fit', ['2 | 24 | 4 | 9 | 2,000', '3 | 16 | 4 | 9 | 2,000'], '2 step decks', 'deck length'],
  ['one crate', ['1 | 10 | 5 | 5 | 3,000'], '1 flatbed', '']
];
for (const [name, list, want, limit] of LISTS) {
  const r = plan(list);
  eq(p.mix(r), want, name);
  if (limit !== null) eq(r.groups[0].limit.join(), limit, name + ', what ran out');
  ok(r.low <= r.trucks, name + ': best case is not above the count');
}

{ // the arithmetic does not claim more than was tried
  const t = plan(['2 | 22 | 8 | 4 | 5,000', '2 | 14 | 8 | 4 | 5,000', '2 | 12 | 8 | 4 | 5,000']).groups[0].steps.map(s => s.text).join(' ');
  ok(/loaded this way, the deck takes 2\./.test(t) && !/alone takes/.test(t), 'the room line: ' + t);
}

// what is on the trucks is the whole list, and no truck is over its payload or its deck
let seed = 7; const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + seed % (b - a + 1); };
for (let k = 0; k < 400; k++) {
  const ps = Array.from({ length: rnd(1, 6) }, (_, i) => ({ i: i + 1, name: 'x' + i, n: rnd(1, 60), l: rnd(12, 700), w: rnd(3, 150), h: rnd(2, 150), wt: rnd(20, 52000), stack: rnd(0, 1) === 1 }));
  const r = p.plan(ps);
  let bad = '';
  for (const g of r.groups) {
    if (!g.bins) continue;
    const on = {}; g.bins.forEach(b => {
      let lb = 0; for (const i in b.n) { on[i] = (on[i] || 0) + b.n[i]; lb += b.n[i] * ps[i - 1].wt; }
      if (Math.abs(lb - b.wt) > 1 || b.wt > b.cap + 1) bad = 'weight';
      b.sec.forEach(s => { if (s.used > s.len + 0.01 || s.spots.some(x => (x.lanes.length > 1 && x.w > 102.01) || x.lanes.some(y => y.used > x.len + 0.01))) bad = 'deck'; });
    });
    g.rows.forEach(x => { if (on[x.i] !== x.n) bad = 'lost pieces of line ' + x.i; });
    if (g.n < Math.max(g.weight, g.room) || g.n < g.lb / Math.max(...g.bins.map(b => b.cap)) - 1e-6) bad = 'below the floor';
  }
  if (r.groups.reduce((t, g) => t + g.rows.length, 0) !== ps.length) bad = 'a line has no trailer';
  ok(!bad, 'random list ' + k + ': ' + bad + ' ' + JSON.stringify(ps));
}
// full-width pieces, not stacked: the count is the fewest trucks there can be, found here by trying every way
function fewest(ps) {
  const seen = {};
  return (function f(left) {
    const a = left.findIndex(Boolean), k = left.join(); if (a < 0) return 0; if (seen[k]) return seen[k];
    let best = Infinity;
    (function g(j, on, len, lb) {
      if (j === ps.length) { if (on[a]) best = Math.min(best, 1 + f(left.map((c, i) => c - on[i]))); return; }
      for (let c = 0; c <= left[j] && len + c * ps[j].l <= 576 && lb + c * ps[j].wt <= 46000; c++) g(j + 1, on.concat(c), len + c * ps[j].l, lb + c * ps[j].wt);
    })(0, [], 0, 0);
    return seen[k] = best;
  })(ps.map(x => x.n));
}
for (let k = 0; k < 900; k++) {
  const heavy = k % 2, ps = Array.from({ length: 2 + k % 3 }, (_, i) => ({ i: i + 1, name: 'x', n: rnd(1, 4), l: rnd(6, 30) * 12, w: 96, h: 40, wt: heavy ? rnd(2000, 20000) : 500, stack: false }));
  const got = p.count('flatbed', ps).n, want = fewest(ps); ok(got === want, 'fewest trucks: got ' + got + ', want ' + want + ' ' + JSON.stringify(ps));
}
// narrow pieces, two lanes down the deck: again the fewest there can be. A truck's list fits when some part of it fills one lane and what is left fits the other.
function fewestLanes(ps) {
  const fits = {}, seen = {}, len = on => on.reduce((t, c, i) => t + c * ps[i].l, 0);
  const two = on => { const k = on.join(); if (k in fits) return fits[k]; const all = len(on); return fits[k] = all <= 1152 && (function g(j, one) { if (one > 576) return false; if (j === ps.length) return all - one <= 576; for (let c = 0; c <= on[j]; c++) if (g(j + 1, one + c * ps[j].l)) return true; return false; })(0, 0); };
  return (function f(left) {
    const a = left.findIndex(Boolean), k = left.join(); if (a < 0) return 0; if (seen[k]) return seen[k];
    let best = Infinity;
    (function g(j, on) { if (j === ps.length) { if (on[a] && two(on)) best = Math.min(best, 1 + f(left.map((c, i) => c - on[i]))); return; } for (let c = left[j]; c >= 0; c--) g(j + 1, on.concat(c)); })(0, []);
    return seen[k] = best;
  })(ps.map(x => x.n));
}
for (let k = 0; k < 1000; k++) {
  const ps = Array.from({ length: 2 + k % 2 }, (_, i) => ({ i: i + 1, name: 'x', n: rnd(1, 6), l: rnd(6, 30) * 12, w: 48, h: 36, wt: 500, stack: false }));
  const c = p.count('flatbed', ps), want = fewestLanes(ps); ok(c.n === want && c.room === want && c.low <= want, 'fewest trucks, two lanes: got ' + [c.n, c.room, c.low] + ', want ' + want + ' ' + JSON.stringify(ps));
}
{ const t = Date.now(); plan(Array.from({ length: 20 }, (_, i) => (900 + i) + ' | ' + (4 + i) + ' | ' + (2 + i % 5) + ' | 3 | ' + (300 + 170 * i) + (i % 2 ? ' | s' : ''))); ok(Date.now() - t < 5000, 'twenty lines of 900 in ' + (Date.now() - t) + ' ms'); }
{ const t = Date.now(); plan(['9,999 | 40 | 1 | 1 | 1,000 | s', '9,999 | 4 | 4 | 4 | 900']); ok(Date.now() - t < 1500, 'twenty thousand pieces in ' + (Date.now() - t) + ' ms'); }

// oversize, the other trailers, doubtful lines
const wide = plan(['4 | 40 | 12 | 9 | 20,000']);
ok(/12 ft wide, over 8 ft 6 in/.test(wide.over[0].text) && wide.notes.some(x => /longer lower deck/.test(x)), 'a wide piece is named, and the deck it needs');
ok(/on the trailer/.test(plan(['1 | 20 | 8 | 13 | 20,000']).over[0].text), 'too tall for any trailer');
ok(/80,000/.test(plan(['1 | 20 | 8 | 8 | 52,000']).over[0].text), 'too heavy in one piece');
ok(/53 ft/.test(plan(['1 | 60 | 1 | 1 | 2,000']).over[0].text), 'too long');
eq(plan(['4 | 40 | 8 | 4 | 20,000']).over, [], 'a legal load has nothing over');
eq(plan(['4 | 18 | 8 | 9 6 | 10,000', '2 | 10 | 8 | 4 | 5,000']).one.n, 2, 'the low crates ride the upper decks');
eq(plan(['4 | 18 | 8 | 9 6 | 10,000']).types.map(t => [t.key, t.n, t.no.map(x => x.why).join()]), [['flatbed', 0, 'too tall'], ['step_deck', 2, ''], ['conestoga', 0, 'too tall'], ['rgn', 0, '']], 'the count for each trailer');
ok(plan(['100 | 40 | 6.625 | 6.625 | 399']).notes.some(x => /very light/.test(x)), 'pipe typed in feet is questioned');
ok(plan(['1 | 10 | 1 | 1 | 9,000']).notes.some(x => /heavier than solid steel/.test(x)), 'impossible weight is questioned');

// taller than any trailer takes: the headline, the table and the mail say the same
for (const h of ['12 6', '14']) {
  const list = read(['2 | 20 | 9 | ' + h + ' | 20,000']), r = p.plan(list.map(x => x.p)), t = r.types.find(x => x.key === 'rgn');
  eq([p.mix(r), t.n, t.no, t.high], ['2 RGNs', 2, [], [1]], h + ' tall on an RGN');
  ok(/; RGN 2, line 1 over height, needs a permit$/m.test(p.mail(list, {})), h + ' tall in the mail');
}
for (const l of [60, 300, 450, 640, 900]) for (const w of [40, 120]) for (const h of [40, 100, 120, 140, 150, 170]) for (const wt of [900, 40000, 46500, 47500]) {
  const r = p.plan([{ i: 1, name: 'x', n: 3, l, w, h, wt, stack: false }]), t = r.types.find(x => x.key === r.groups[0].key); ok(!t || t.n === r.trucks, 'one line, headline and table agree: ' + [l, w, h, wt]);
}

// a line as typed
const st = o => p.readRow(o, 1);
eq(st({}).state, 'empty', 'empty'); eq(st({ n: '4', l: '40' }).missing, ['width', 'height', 'weight'], 'missing');
eq(st({ n: '2.5', l: '40', w: '4', h: '4', wt: '900' }).bad, ['count'], 'half a piece');
for (const [t, want] of [['10,000', 0], ['12,500', 0], ['10,00', 0], ['12,50', 0], ['1,2', 0], [',900', 0], ['0', 0], ['10000', 0], ['1,000', 1000], ['9,999', 9999], ['1000', 1000], ['40', 40]]) { const x = st({ n: t, l: '4', w: '4', h: '4', wt: '900' }); eq([x.state, x.p.n], want ? ['ok', want] : ['bad', 0], 'the count ' + t); }
eq(p.check(['weight']), 'Check the weight. Type pounds, like 1,040.', 'only the weight is wrong');
ok(/9,999/.test(p.check(['count', 'width'])) && /Type sizes/.test(p.check(['count', 'width'])) && !/pounds/.test(p.check(['count', 'width'])), 'count and width are wrong');
eq(st({ n: '4', l: '480', w: '4', h: '4', wt: '900' }).state, 'ask', 'a length that looks like inches waits for an answer');
eq(st({ n: '4', l: '4', w: '4', h: '4', wt: '42' }).state, 'ask', '42 may be 42,000');
eq(st({ n: '4', l: '4', w: '4', h: '4', wt: '42', kept: { wt: '42' } }).state, 'ok', '42 lb once said');
for (const [o, state] of [[{ wt: '1.040' }, 'ask'], [{ wt: '1.040 lb' }, 'ask'], [{ wt: '12.500' }, 'ask'], [{ wt: '1' }, 'ask'], [{ wt: '1.5' }, 'ask'], [{ wt: '1.040', kept: { wt: '1.040' } }, 'ok'], [{ wt: '1040.5' }, 'ok'], [{ wt: '1.040k' }, 'ok'],
  [{ l: '10', w: '40 ft' }, 'ask'], [{ l: '10', w: '40', kept: { w: '40' } }, 'ask'], [{ l: '8', w: '12' }, 'ask'], [{ l: '30', w: '17 ft' }, 'ask'], [{ l: '8', w: '12', kept: { lw: '8 x 12' } }, 'ok'], [{ l: '9', w: '12', kept: { lw: '8 x 12' } }, 'ask'], [{ l: '4', w: '8' }, 'ok'], [{ l: '40', w: '12' }, 'ok']])
  eq(st(Object.assign({ n: '5', l: '20', w: '4', h: '4', wt: '900' }, o)).state, state, 'held for an answer: ' + JSON.stringify(o));
eq(st({ n: '5', l: '20', w: '4', h: '4', wt: '1.040' }).ask.s.opts[0][1], '1,040', '1.040 is offered as 1,040');
{ const t = v => p.mail([p.readRow({ n: '5', l: '20', w: '4', h: '4', wt: '900', stack: v }, 1)], {}); ok(/stacking not answered \(counted one high\)/.test(t('')) && !/not stacked/.test(t('')) && /, not stacked/.test(t('No')) && /can be stacked/.test(t('Yes')), 'the mail says what was answered about stacking'); }
eq(p.days(7, '3'), '7 trucks at 3 a day is 3 days of unloading.', 'unloading days'); eq(p.days(1, '3'), '1 truck at 3 a day is 1 day of unloading.', 'one day'); eq(p.days(5, ''), '', 'no rate, no days');

// examples: weights from the steel calculator, all marked, none counted until they are the visitor's
for (const k of ['steel', 'pipe', 'solar']) { const s = p.starter(k); ok(s.length === 2 && s.every((r, i) => p.readRow(r, i + 1).state === 'example' && p.readRow(Object.assign({}, r, { ex: false }), i + 1).state === 'ok'), 'example ' + k); }
eq(p.starter('steel').map(r => r.wt), ['1,040', '3,267'], 'steel example weights');

// the mail
const rows = read(['100 | 40 | 6.5 in | 12.25 in | 1,040 | s', '4 | 40 | 12 | 9 | 20,000']); rows.push(p.readRow({ name: 'Anchor bolts', n: '6' }, 3), p.readRow({}, 4));
const text = p.mail(rows, { jobsite: 'Toledo, OH', first: '2027-02-01', weeks: '6', sequence: 'Anchor bolts, then columns', perday: '3', unload: 'Crane', laydown: 'Room for one load at a time' });
for (const w of ['Jobsite: Toledo, OH', 'First loads on site: 2027-02-01', 'Weeks of deliveries: 6', 'Has to arrive first: Anchor bolts, then columns', 'Loads a day the site can unload: 3', 'Unloads with: Crane', 'Laydown space: Room for one load at a time',
  '1) 100 x piece 1: 40 ft long x 6.5 in wide x 12.25 in tall, 1,040 lb each, 104,000 lb in all, can be stacked', '3) 6 x Anchor bolts: ? x ? x ?, ? lb each, as typed (PLEASE CHECK, not in the count)',
  'Total: 104 pieces, 184,000 lb', 'LIKELY TRUCKS (website count, not confirmed): 7', '3 flatbeds, 4 step decks', '46,000 lb ÷ 1,040 lb = 44', '104,000 lb in all ÷ 46,000 lb a truck = 2.26', 'Line 2, piece 2: 12 ft wide', '7 trucks at 3 a day is 3 days of unloading.'])
  ok(text.includes(w), 'the mail says: ' + w);
ok(!/4\) /.test(text) && !/\$|undefined|NaN|Infinity|\u2014|broker/i.test(text), 'nothing odd in the mail');
ok(!/LIKELY/.test(p.mail([p.readRow({}, 1)], { jobsite: 'Toledo, OH' })), 'no list, no count');

{ const t = p.mail(read(Array(20).fill('9,999 | 4 | 4 | 4 | 900')), {}); ok(/LIKELY TRUCKS: not counted, too many pieces$/.test(t) && /20\) 9,999 x/.test(t) && /Total: 199,980 pieces/.test(t) && !/website count/.test(t), 'too many pieces: the list goes, no count'); }
{ const g = plan(['60 | 4 | 4 | 4 | 1,000']).groups[0]; ok(/one high, because stacking is set to No\./.test(p.limitOf(g)) && !/you said/.test(p.limitOf(g)), 'stacking left on No: ' + p.limitOf(g)); }

console.log(LISTS.length + ' hand-checked lists, ' + n + ' checks, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
