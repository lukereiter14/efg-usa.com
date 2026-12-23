// Load cases for the "Will it fit?" engine.  node tools/test-quote-tools.js
// With the freight library present (EFG_LIBRARY=/path/to/logistics-expert) every one-piece case is also
// run through its tools/expert.py and the planning figures are compared with its data/trailers.json.
'use strict';
const q = require('../assets/quote-tools.js');
const fs = require('fs'), path = require('path'), cp = require('child_process');
let fail = 0, n = 0;
function ok(c, msg) { n++; if (!c) { fail++; console.log('FAIL ' + msg); } }
const inch = s => q.parseSize(s).inches;
const piece = s => { const [l, w, h, wt] = s.split(' | '); return { l: inch(l), w: inch(w), h: inch(h), wt: q.parseWeight(wt).lb }; };

// 1. reading sizes and weights
[['12', 144], ['12.5', 150], ["12'6\"", 150], ['12 6', 150], ['12-6', 150], ['12 ft 6 in', 150], ['12’ 6”', 150], ["12'", 144], ['150 in', 150], ['150"', 150], ['6"', 6], ["8'6", 102], ['102 inches', 102], ['1,200 in', 1200]]
  .forEach(([t, v]) => ok(q.parseSize(t) && q.parseSize(t).inches === v, 'size ' + t));
['', 'abc', '-3', '0', '12 14', '12x8'].forEach(t => ok(q.parseSize(t) === null, 'size should not read: ' + t));
[['42,000', 42000], ['42000 lbs', 42000], ['42k', 42000], ['21 tons', 42000], ['1000 kg', 2205], ['10 tonnes', 22046], ['500#', 500]]
  .forEach(([t, v]) => ok(q.parseWeight(t) && q.parseWeight(t).lb === v, 'weight ' + t));
ok(q.slip('length', '480') && q.slip('length', '480').yes === '40 ft', 'length in inches');
ok(q.slip('width', '96'), 'width in inches');
ok(q.slip('height', '102'), 'height in inches');
ok(q.slip('weight', '19000 kg').yes === '41,888', 'kilograms');
ok(q.slip('weight', '22'), 'tons');
ok(q.slip('length', '3 m'), 'metres');
['40', "12'6\"", '150 in', '75'].forEach(t => ok(!q.slip('length', t), 'no slip: length ' + t));
ok(!q.slip('width', '14') && !q.slip('height', '12') && !q.slip('weight', '42,000'), 'no slip on real loads');

// 2. one piece: length | width | height | weight, trailer, then flags: W H LBS over, J judgment, L long, S stretch
const ONE = [
  ['40 | 8 | 5 | 20,000', 'flatbed', ''],
  ['48 | 8 6 | 8 2 | 46,000', 'flatbed', 'J'],          // over 40,000 lb in one piece: axle weights
  ['53 | 8 | 4 | 30,000', 'flatbed', ''],
  ['20 | 6 | 8 | 8,000', 'flatbed', ''],
  ['40 | 8 | 8 2 | 46,500', 'flatbed', 'J'],
  ['30 | 8 | 8 3 | 20,000', 'step_deck', ''],
  ['40 | 8 | 8 3 | 20,000', 'flatbed', 'J'],            // too long for a 37 ft lower deck: measured flatbed
  ['30 | 8 | 9 | 30,000', 'step_deck', ''],
  ['36 | 8 6 | 9 10 | 40,000', 'step_deck', ''],
  ['40 | 8 | 9 | 20,000', 'step_deck', 'J'],
  ['43 | 8 | 9 | 20,000', 'step_deck', 'J'],
  ['30 | 8 | 10 | 30,000', 'step_deck', 'J'],
  ['30 | 8 | 10 8 | 30,000', 'step_deck', 'J'],
  ['20 | 8 | 10 9 | 30,000', 'rgn', ''],
  ['24 | 8 | 11 4 | 35,000', 'rgn', ''],
  ['28 | 8 | 11 | 30,000', 'rgn', 'J'],
  ['20 | 8 | 11 8 | 30,000', 'rgn', 'J'],
  ['20 | 8 | 12 | 30,000', 'rgn', 'J'],
  ['20 | 8 | 12 1 | 30,000', 'rgn', 'HJ'],
  ['20 | 10 | 13 | 30,000', 'rgn', 'WHJ'],
  ['45 | 8 | 11 | 20,000', 'rgn', 'J'],
  ['12 | 8 6 | 6 | 10,000', 'flatbed', ''],
  ['12 | 8 7 | 6 | 10,000', 'flatbed', 'W'],
  ['40 | 12 | 8 | 30,000', 'flatbed', 'W'],
  ['30 | 14 | 10 | 40,000', 'step_deck', 'WJ'],
  ['24 | 16 | 11 | 34,000', 'rgn', 'W'],
  ['40 | 8 | 6 | 48,000', 'flatbed', 'J'],
  ['40 | 8 | 6 | 48,001', 'rgn', 'TJ'],
  ['20 | 8 | 8 | 60,000', 'rgn', 'TJ'],
  ['20 | 10 | 10 | 90,000', 'rgn', 'WTJ'],
  ['20 | 8 | 11 | 40,000', 'rgn', 'J'],
  ['20 | 8 | 11 | 46,000', 'rgn', 'TJ'],
  ['6 | 4 | 4 | 32,000', 'flatbed', 'J'],
  ['10 | 8 | 7 | 41,000', 'flatbed', 'J'],
  ['60 | 8 | 4 | 20,000', 'flatbed', 'LSJ'],
  ['80 | 8 | 8 | 40,000', 'flatbed', 'LSJ'],
  ['90 | 8 | 4 | 20,000', null, 'LJ'],
  ['60 | 8 | 10 | 20,000', null, 'LJ'],
  ["480 in | 96 in | 60 in | 40000 lbs", 'flatbed', ''],
  ['39 4 | 8 6 | 9 10 | 21 tons', 'step_deck', 'J'],
  ['22 | 8.5 | 11.5 | 19000 kg', 'rgn', 'J'],
  ['16 | 7 | 9.5 | 12,500', 'step_deck', ''],
  ['52 | 8 | 8 | 44,000', 'flatbed', 'J'],
];
ONE.forEach(([s, trailer, flags]) => {
  const r = q.evaluate([piece(s)]);
  ok(r.trailer === trailer, s + ': trailer ' + r.trailer + ', expected ' + trailer);
  const got = (r.over.width ? 'W' : '') + (r.over.height ? 'H' : '') + (r.over.weight ? 'T' : '') + (r.longLoad ? 'L' : '') + (r.stretch ? 'S' : '') + (r.judgment ? 'J' : '');
  ok(got === flags, s + ': flags "' + got + '", expected "' + flags + '"');
});

// 3. several pieces
function many(list, trailer, test, label) {
  const r = q.evaluate(list.map(piece));
  ok(r.trailer === trailer, label + ': trailer ' + r.trailer);
  ok(test(r), label + ': ' + JSON.stringify({ fit: r.fit, over: r.over, used: r.deckUsed, trucks: r.trucks, why: r.why, calls: r.calls }));
}
const x = (k, s) => Array(k).fill(s);
many(x(4, '10 | 8 | 4 | 8,000'), 'flatbed', r => r.fit === 'yes' && r.deckUsed === 480 && r.weight === 32000, 'four crates');
many(x(10, '5 | 4 | 4 | 4,000'), 'flatbed', r => r.fit === 'yes' && r.deckUsed === 600, 'ten pallets');
many(x(10, '10 | 4 | 4 | 4,000'), 'flatbed', r => r.side && r.judgment && r.deckUsed === 600, 'side by side only');
many(x(3, '20 | 8 | 6 | 10,000'), 'flatbed', r => r.trucks && r.judgment, 'too much deck');
many(x(3, '12 | 8 | 4 | 20,000'), 'flatbed', r => r.over.weight && r.trucks && /more than one truck/.test(r.why.join()), 'too heavy together');
many(['30 | 8 | 9 6 | 25,000', '10 | 8 | 5 | 8,000'], 'step_deck', r => r.fit === 'yes' && r.deckUsed === 480, 'tall below, short up top');
many(['30 | 8 | 9 6 | 25,000', '12 | 8 | 9 | 8,000'], 'step_deck', r => r.fit === 'judge', 'two tall pieces past the lower deck');
many(['20 | 8 | 5 | 8,000', '15 | 10 | 5 | 8,000'], 'flatbed', r => r.over.width && /piece 2/.test(r.why.join()), 'names the wide piece');
many(['10 | 8 | 11 | 12,000', '12 | 8 | 7 | 9,000'], 'rgn', r => r.fit === 'yes', 'machine and attachment');
many(x(2, '12 | 8 | 6 | 50,000'), 'rgn', r => r.over.weight && r.trucks && /piece 1, 2/.test(r.why.join()), 'two very heavy pieces');
ok(q.evaluate([piece('40 | 8 | 8 | 40,000')]).conestoga === 'yes', 'conestoga fits');
ok(q.evaluate([piece('40 | 8 | 8 2 | 40,000')]).conestoga === 'judge', 'conestoga tight');
ok(q.evaluate([piece('40 | 8 | 9 | 40,000')]).conestoga === 'no', 'conestoga too tall');
ok(q.evaluate([piece('40 | 10 | 6 | 40,000')]).conestoga === 'no', 'conestoga too wide');
// nothing the engine says reads as money
ok(!/\$|\bprice[ds]? (is|at|of)\b|\brate\b|\bcost/i.test(JSON.stringify(ONE.map(c => q.evaluate([piece(c[0])])))), 'no money words');

// 4. against the freight library
const lib = process.env.EFG_LIBRARY;
if (lib && fs.existsSync(path.join(lib, 'tools', 'expert.py'))) {
  const rows = {}; JSON.parse(fs.readFileSync(path.join(lib, 'data', 'trailers.json'))).rows.forEach(r => { rows[r.id] = r; });
  const T = q.TRAILERS;
  ok(T.flatbed.len[0] === rows.flatbed_53.deck_length_in.typical, 'data: flatbed length');
  ok(T.flatbed.h[1] === 162 - rows.flatbed_53.deck_height_in.min, 'data: flatbed height');
  ok(T.step_deck.len[0] === rows.step_deck_48.lower_deck.length_in.typical, 'data: step lower deck');
  ok(T.step_deck.len[1] === rows.step_deck_53.lower_deck.length_in.max, 'data: step lower deck max');
  ok(T.step_deck.h[1] === 162 - rows.step_deck_48.lower_deck.height_in.min, 'data: step height');
  ok(T.rgn.h[1] === 162 - rows.rgn.well_deck.height_in.min, 'data: rgn height');
  ok(T.rgn.len[0] === rows.rgn.well_deck.length_in.min && T.rgn.len[1] === rows.rgn.well_deck.length_in.max, 'data: rgn well');
  ok(T.conestoga.h[0] === rows.conestoga.max_legal_cargo_height_in.min && T.conestoga.h[1] === rows.conestoga.max_legal_cargo_height_in.max, 'data: conestoga height');
  let runs = 0;
  ONE.forEach(([s]) => {
    const p = piece(s), r = q.evaluate([p]);
    if (!r.trailer) return;
    const id = r.stretch ? 'extendable_flatbed' : r.trailer === 'rgn' ? 'rgn' : r.trailer + (p.l > (r.trailer === 'step_deck' ? T.step_deck.len[0] : 576) ? '_53' : '_48');
    const out = cp.execFileSync('python3', [path.join(lib, 'tools', 'expert.py'), 'check', '--route', 'MI,OH,PA', '--trailer', id,
      '--cargo', String(p.wt), '--width', String(p.w / 12), '--height', String(p.h / 12), '--length', String(p.l / 12)], { encoding: 'utf8' });
    runs++;
    ok(r.over.width === /Width: OVER/.test(out), s + ' expert width');
    const tall = /OVER: height permit/.test(out), close = /TOO CLOSE/.test(out);
    ok(r.over.height ? tall : !tall || r.close.height, s + ' expert height (' + id + ')');
    ok(!close || r.close.height || r.over.height, s + ' expert height too close (' + id + ')');
    const heavy = /WEIGHT IS A PROBLEM/.test(out);
    // the library weighs a heavy four-axle RGN; up to 44,000 lb it points to a lighter two-axle one, which we show as a judgment call
    ok(r.over.weight ? p.wt > 44000 && (heavy || p.wt > 48000) : !heavy || (r.trailer === 'rgn' && p.wt <= 44000 && /lighter 2-axle/.test(out)), s + ' expert weight (' + id + ')');
    if (/TOO LONG/.test(out)) ok(r.longLoad || r.close.length, s + ' expert length (' + id + ')');
  });
  console.log('expert.py runs: ' + runs);
} else console.log('Freight library not set (EFG_LIBRARY): expert.py cross-check skipped.');

console.log(ONE.length + ' one-piece and 10 multi-piece load cases, ' + n + ' checks, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
