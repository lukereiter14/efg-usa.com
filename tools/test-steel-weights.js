// The steel calculator against published tables: every weight within 1 percent.  node tools/test-steel-weights.js
'use strict';
const c = require('../assets/steel-calc.js'), q = require('../assets/quote-tools.js');
let fail = 0, n = 0, worst = 0;
function ok(cond, msg) { n++; if (!cond) { fail++; console.log('FAIL ' + msg); } }
function near(shape, raw, want, what) {
  const r = c.weigh(shape, raw), off = r.lb ? Math.abs(r.lb - want) / want : 1;
  worst = Math.max(worst, off);
  ok(off <= 0.01, what + ': got ' + (r.lb && r.lb.toFixed(1)) + ', table says ' + want);
}

// Alro Steel, structural catalog, wide flange weight per foot (opened Dec 23, 2026)
// https://www.alro.com/Resources/WebResources/AlroCom/MetalsGuideCatalog/PDFs/002-Steel-Structural.pdf
[['W6x15', 15], ['W8x18', 18], ['W8x31', 31], ['W10x49', 49], ['W12x26', 26], ['W12x50', 50], ['W14x90', 90], ['W16x40', 40], ['W18x50', 50], ['W24x76', 76]]
  .forEach(([name, plf]) => near('beam', { name, l: '20' }, plf * 20, 'beam ' + name));

// Alro Steel, plate catalog, pounds per square foot (opened Dec 23, 2026)
// https://www.alro.com/Resources/WebResources/AlroCom/MetalsGuideCatalog/PDFs/003-Steel-Plate-Sht.pdf
[['3/16', 7.66], ['1/4', 10.21], ['3/8', 15.31], ['1/2', 20.42], ['5/8', 25.52], ['3/4', 30.63], ['1', 40.84], ['1-1/2', 61.26], ['2', 81.50], ['4', 163.36]]
  .forEach(([t, psf]) => near('plate', { t, w: '96', l: '20' }, psf * 8 * 20, 'plate ' + t));

// Pipe weight chart, Sch 40 pounds per foot: https://blog.projectmaterials.com/charts/pipe-weight-chart/
// Walls: Wheatland A53 Schedule 40 sheet: https://www.wheatland.com/wp-content/uploads/2017/12/ASTM-A53-Schedule-40-Submittal-Sheet.pdf
[['2.375', '0.154', 3.65], ['2.875', '0.203', 5.79], ['3.5', '0.216', 7.58], ['4.5', '0.237', 10.79], ['5.563', '0.258', 14.62], ['6.625', '0.280', 18.97], ['8.625', '0.322', 28.55]]
  .forEach(([od, t, plf]) => near('pipe', { od, t, l: '21' }, plf * 21, 'pipe ' + od));

// Tempered Metals, weight per inch of width: https://temperedmetals.com/piw-conversion-chart/
[[36, 16, 233], [36, 20, 201], [40, 16, 302], [40, 20, 269], [48, 16, 459], [48, 20, 426], [56, 16, 640], [60, 16, 744], [60, 20, 711], [66, 20, 880], [70, 16, 1034], [70, 20, 1001]]
  .forEach(([od, id, piw]) => near('coil', { od: String(od), id: String(id), w: '1' }, piw, 'coil ' + od + '/' + id + ' per inch'));

// Fission Logistics, coil weights rounded to 100 lb: https://www.fissionlogistics.com/news/how-much-does-a-steel-coil-weigh/
[[48, 20, 36, 15300], [60, 24, 48, 32300], [72, 24, 48, 49300], [72, 24, 60, 61600], [72, 20, 72, 76700]]
  .forEach(([od, id, w, lb]) => near('coil', { od: String(od), id: String(id), w: String(w) }, lb, 'coil ' + od + 'x' + id + 'x' + w));
// Sugar Steel square tubing table, pounds per foot: https://sugarsteel.com/wp-content/uploads/SquareTubingFull.pdf
[['2', '1/4', 5.41], ['3', '1/4', 8.81], ['3', '3/8', 12.16], ['4', '1/4', 12.21], ['4', '3/8', 17.27], ['4', '1/2', 21.63], ['6', '1/4', 19.02], ['6', '3/8', 27.48], ['6', '1/2', 35.24], ['8', '1/2', 48.85], ['12', '1/2', 76.07]]
  .forEach(([s, t, plf]) => near('tube', { a: s, b: s, t, l: '20' }, plf * 20, 'square tube ' + s + 'x' + s + 'x' + t));
// Same table, light walls (0.120 in and thinner are square-cornered there), and the first walls above that line.
// 1/8 rows from 3 to 4-1/2 in: the table calls them 11 gauge (0.120) but its weights are for a 1/8 in wall with rounded corners.
[['1/2', '.049', 0.3005], ['1/2', '.065', 0.3845], ['3/4', '.120', 1.028], ['1', '.065', 0.826], ['1', '.083', 1.035], ['1', '.120', 1.44], ['1-1/2', '.083', 1.6], ['1-1/2', '.120', 2.252],
  ['2', '.065', 1.711], ['2', '.120', 3.07], ['2-1/2', '.120', 3.9], ['3', '.083', 3.293], ['3', '1/8', 4.75], ['4', '1/8', 6.46], ['4-1/2', '1/8', 7.31], ['5', '1/8', 8.16],
  ['1-1/4', '3/16', 2.4], ['2', '3/16', 4.32], ['4', '3/16', 9.42], ['5', '3/16', 11.97]]
  .forEach(([s, t, plf]) => near('tube', { a: s, b: s, t, l: '20' }, plf * 20, 'square tube ' + s + 'x' + s + 'x' + t));

// Carpenter Technology, weight of bar steel per lineal foot: https://www.carpentertechnology.com/hubfs/PDFs/WeightofBarSteelPerLinealFoot.pdf
[['1/2', 0.6676, 0.85], ['1', 2.67, 3.4], ['2', 10.68, 13.6], ['3', 24.03, 30.6], ['6', 96.14, 122.4]].forEach(([d, round, square]) => {
  near('round', { d, l: '20' }, round * 20, 'round bar ' + d);
  near('square', { s: d, l: '20' }, square * 20, 'square bar ' + d);
});
const tables = n;

// reading what people type
['w12x26', 'W 12 X 26', 'W12×26'].forEach(t => ok(c.parseShape(t) && c.parseShape(t).plf === 26, 'shape ' + t));
['L4x4x1/4', 'HSS4x4', 'W12', '12x26', 'W12x0'].forEach(t => ok(c.parseShape(t) === null, 'not a weight name: ' + t));
ok(c.weigh('plate', { t: '1/2', w: "8'", l: '240 in' }).lb === c.weigh('plate', { t: '.5', w: '96', l: '20' }).lb, 'same plate typed two ways');
ok(c.weigh('plate', { t: '1/2', w: '96', l: '20' }).readAs === 'thickness 0.5 in, width 96 in, length 20 ft', 'units said back');
ok(c.weigh('coil', { od: '24', id: '60', w: '48' }).bad[0] === 'id', 'inside bigger than outside');
ok(c.weigh('pipe', { od: '4', t: '2', l: '20' }).bad[0] === 't', 'wall too thick');
ok(c.weigh('beam', { name: 'W12x26' }).missing[0] === 'l', 'length missing');

// names not in the shape table are weighed, with a caution
['W12x27', 'W13x26', 'W44x3'].forEach(t => ok(/Not a size/.test(c.weigh('beam', { name: t, l: '40' }).note), 'caution for ' + t));
['W12x26', 'W 6 x 8.5', 'S24x121', 'C12x20.7', 'MC6x6.5', 'HP14x73', 'M12.5x12.4', 'WT6x13'].forEach(t => ok(c.weigh('beam', { name: t, l: '40' }).note === '', 'no caution for ' + t));

// a bare length over 80 is asked about before a weight is given
let asked = c.weigh('beam', { name: 'W14x30', l: '480' });
ok(!asked.lb && asked.key === 'l' && /Is the length of 480 in inches/.test(asked.ask.q) && asked.ask.opts[0][1] === '40 ft', 'bare 480 asked');
ok(c.weigh('beam', { name: 'W14x30', l: '480' }, { l: '480' }).lb === 14400, 'kept as feet');
ok(c.weigh('beam', { name: 'W14x30', l: '480 in' }).lb === 1200 && c.weigh('beam', { name: 'W14x30', l: '80' }).lb === 2400, 'units given, or short enough');

// what the list answers on the quote form
const ans = rs => q.steelAnswers(rs);
const one = (s, raw) => c.weigh(s, raw).row;
const beam = one('beam', { name: 'W12x26', l: '40' }), coil = one('coil', { od: '60', id: '24', w: '48' }), plate = one('plate', { t: '1', w: '96', l: '20' });
ok(ans([beam]).first === 'Beam' && ans([beam]).size === '40 ft long' && !ans([beam]).coil, 'beam list');
ok(ans([coil]).first === 'Coil' && ans([coil]).size === '60 in outside, 24 in inside, 48 in wide', 'coil list');
ok(ans([plate, beam]).first === '' && !ans([plate, beam]).coil && ans([plate, coil]).coil, 'mixed lists');

// the list and what it means
const row = (s, raw, count) => { const r = c.weigh(s, raw).row; r[1] = count || 1; return r; };
const notes = rows => c.checks(rows).notes.map(x => x.text).join(' | ');
let rows = [row('beam', { name: 'W12x26', l: '40' }, 10), row('coil', { od: '60', id: '24', w: '48' })];
let s = q.steelLoad(rows);
ok(s.pieces === 11 && Math.round(s.weight) === Math.round(10400 + c.weigh('coil', { od: '60', id: '24', w: '48' }).row[5]), 'totals');
ok(s.longest === 480 && !s.allWidths, 'longest, and a beam width is not known');
ok(/within what a flatbed/.test(notes(rows)) && /393\.120|own securement rule/.test(notes(rows)), 'under payload, coil rule');
const big = row('coil', { od: '72', id: '24', w: '60' });
ok(!/more than one truck|another truck/.test(notes([big])) && /permit look and more axles/.test(notes([big])), 'a 61,000 lb coil cannot be split');
ok(/Plan the other pieces on another truck/.test(notes([big, row('beam', { name: 'W12x26', l: '40' })])), 'a heavy coil and a beam');
ok(/more than one truck/.test(notes([row('coil', { od: '72', id: '24', w: '60' }, 2)])), 'two heavy coils');
// 49 CFR 393.120(a): coils that weigh 5,000 lb or more individually or grouped together
const slit = row('coil', { od: '40', id: '20', w: '12' }, 4);
ok(slit[5] < 5000 && /alone or together/.test(notes([slit])), 'four light coils');
ok(/alone or together/.test(notes([row('coil', { od: '40', id: '20', w: '12' }), row('coil', { od: '40', id: '20', w: '12' })])), 'two lines of light coils');
ok(!/393|securement rule/.test(notes([row('coil', { od: '40', id: '20', w: '12' })])), 'one light coil');
ok(/axle weights/.test(notes([row('coil', { od: '72', id: '24', w: '40' })])), 'a heavy single coil');
ok(/longer than a 53 ft/.test(notes([row('beam', { name: 'W12x26', l: '60' })])), 'long beam');
ok(/needs a 53 ft/.test(notes([row('beam', { name: 'W12x26', l: '50' })])), '50 ft beam');
ok(/over 8 ft 6 in/.test(notes([row('plate', { t: '1', w: '120', l: '20' })])), 'wide plate');
ok(/Step deck look/.test(notes([row('coil', { od: '100', id: '24', w: '12' })])), 'tall coil');
ok(!/\$|price|guarantee/i.test(notes(rows)), 'no price words');
ok(q.steelLine(rows[0]) === '10 x beam, W12x26, 40 ft long, 1,040 lb each', 'the beam name comes through: ' + q.steelLine(rows[0]));
// numbers only in the hand-over
ok(/^[0-9.,;]+$/.test(rows.map(a => a.join(',')).join(';')), 'hand-over is numbers');
console.log(tables + ' published weights, worst ' + (worst * 100).toFixed(2) + '% off; ' + n + ' checks, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
