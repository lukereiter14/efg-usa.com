// The machine list and the lookup's logic.  node tools/test-machine-sizes.js
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const raw = read('assets/machine-sizes.json'), file = JSON.parse(raw), L = file.machines;
const M = require('../assets/machine-sizes.js'), Q = require('../assets/quote-tools.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };

// [length, width, height in inches, weight in lb], the least and the most each kind can sanely be
const SANE = {
  excavator: [[100, 480], [36, 150], [80, 150], [2000, 1e5]], dozer: [[120, 300], [75, 175], [90, 150], [8000, 1e5]],
  'wheel loader': [[180, 400], [70, 140], [90, 150], [8000, 1e5]], 'skid steer': [[70, 160], [34, 90], [65, 95], [2000, 12000]],
  'track loader': [[90, 170], [50, 95], [70, 95], [3500, 16000]], telehandler: [[150, 300], [70, 110], [75, 120], [9000, 4e4]],
  'boom lift': [[150, 500], [45, 105], [70, 130], [5000, 6e4]], 'scissor lift': [[55, 200], [28, 100], [65, 130], [1500, 2e4]],
  roller: [[90, 260], [35, 100], [70, 130], [3000, 4e4]], forklift: [[60, 200], [35, 100], [75, 130], [4000, 4e4]],
  tractor: [[90, 300], [45, 200], [70, 160], [1500, 5e4]], crane: [[350, 650], [96, 140], [120, 165], [4e4, 2e5]]
};
// the maker's own sites
const HOSTS = { Cat: 'www.cat.com', Bobcat: 'www.bobcat.com', 'John Deere': 'www.deere.com', Komatsu: 'www.komatsu.com', Volvo: 'www.volvoce.com', Kubota: 'www.kubotausa.com', Genie: 'www.genielift.com', JLG: 'dam.jlg.com', Skyjack: 'www.skyjack.com', Hamm: 'www.wirtgen-group.com', Toyota: 'www.toyotaforklift.com', Tadano: 'mediahub.tadano.com' };
ok(L.length >= 50 && L.length <= 100, 'between 50 and 100 rows: ' + L.length);
const ids = new Set(), names = new Set();
for (const m of L) {
  const s = SANE[m.type], d = [m.length_in, m.width_in, m.height_in, m.weight_lb], mm = m.maker_metric;
  ok(s, m.id + ': unknown kind ' + m.type);
  if (s) d.forEach((x, i) => ok(typeof x === 'number' && x >= s[i][0] && x <= s[i][1], `${m.id}: ${['length', 'width', 'height', 'weight'][i]} ${x} is not sane for a ${m.type}`));
  ok(m.length_in > m.width_in, m.id + ': longer than wide');
  ok(/^[a-z0-9-]+$/.test(m.id) && !ids.has(m.id), m.id + ': id used twice or not plain'); ids.add(m.id);
  const key = M.norm(m.make + m.model); ok(!names.has(key), m.id + ': machine listed twice'); names.add(key);
  let u = null; try { u = new URL(m.source); } catch (e) {}
  ok(u && u.protocol === 'https:' && [HOSTS[m.make], HOSTS[m.make].replace(/^www\./, '')].includes(u.hostname), m.id + ': source is not the maker\'s own site: ' + m.source);
  ok(['page', 'sheet'].includes(m.source_kind), m.id + ': source kind');
  ok(/^\d{4}-\d\d-\d\d$/.test(m.date_read) && m.date_read <= file.updated, m.id + ': date read');
  ok(m.measured_as.length > 10 && typeof m.left_out === 'string', m.id + ': says what build it is');
  // where the maker prints both units, they have to agree: that is how a misread digit shows
  [['length', m.length_in, mm.length_mm], ['width', m.width_in, mm.width_mm], ['height', m.height_in, mm.height_mm]].forEach(([k, inch, x]) => {
    if (x) ok(Math.abs(inch - x / 25.4) <= (x % 100 === 0 ? 2 : 1.25), `${m.id}: ${k} ${inch} in is not ${x} mm`);
  });
  if (mm.weight_kg) ok(Math.abs(m.weight_lb / (mm.weight_kg * 2.20462) - 1) < 0.005, `${m.id}: ${m.weight_lb} lb is not ${mm.weight_kg} kg`);
  // the numbers put in the boxes are read back the same, never smaller than the sheet, and lead to the same trailer
  const p = M.piece(m), b = M.boxes(m, Q), raw1 = { l: m.length_in, w: m.width_in, h: m.height_in, wt: m.weight_lb };
  ok(p.l >= m.length_in - .01 && p.w >= m.width_in - .01 && p.h >= m.height_in - .01 && p.l - m.length_in < .26, m.id + ': rounded up by less than a quarter inch');
  ok(Q.parseSize(b.length_ft).inches === p.l && Q.parseSize(b.width_ft).inches === p.w && Q.parseSize(b.height_ft).inches === p.h && Q.parseWeight(b.weight_lb).lb === p.wt, m.id + ': boxes read back: ' + JSON.stringify(b));
  ['length', 'width', 'height', 'weight'].forEach((k, i) => ok(!Q.fixFor(k, b[Object.keys(b)[i]]), m.id + ': the form would question the ' + k));
  const e1 = Q.evaluate([p]), e2 = Q.evaluate([raw1]); ok(e1.name === e2.name && JSON.stringify(e1.over) === JSON.stringify(e2.over) && JSON.stringify(e1.close) === JSON.stringify(e2.close), m.id + ': rounding changes the trailer');
  // found by make and model, by model, and by the full name
  ok(M.exact(L, M.name(m)) === m && M.search(L, M.name(m))[0] === m && M.search(L, M.full(m)).includes(m), m.id + ': found by name');
  const c = M.checks(m, Q); ok(c.rows[0].s === (p.w > 102 ? 'over' : /width|blade/.test(m.left_out) ? 'close' : 'ok'), m.id + ': width verdict');
  ok(Q.loadKind(M.full(m)) === 'drive' || ['roller', 'crane'].includes(m.type), m.id + ': the form knows it is a machine');
}
const first = q => (M.search(L, q)[0] || {}).id;
ok(first('320') === 'cat-320' && first('caterpillar 320 gc') === 'cat-320-gc' && first('cat320') === 'cat-320', 'cat 320');
ok(first('JD 850k lgp') === 'john-deere-850k-lgp' && first('8fgu25') === 'toyota-50-8fgu25' && first('gs1930') === 'genie-gs-1930' && first('kx040') === 'kubota-kx040-5', 'other ways to type it');
ok(first('deere 644') === 'john-deere-644-p-tier' && first('deere644') === 'john-deere-644-p-tier' && first('jd644') === 'john-deere-644-p-tier' && first('john deere 6') && first('cat 3'), 'make run into the model');
for (const q of ['T-650', 'T650', 't 650', 'Bobcat T-650']) ok(M.search(L, q).map(m => m.id).join() === 'bobcat-t650', 'an exact model shows only that machine: ' + q + ': ' + M.search(L, q).map(m => m.id));
ok(M.search(L, '320').map(m => m.id).join() === 'cat-320,cat-320-gc', '320 still offers the GC build');
ok(/11 ft 9\.5 in/.test(L.find(m => m.id === 'cat-336').measured_as) && /11 ft 9\.5 in on 33 in shoes/.test(read('machine-sizes.html').replace(/&nbsp;/g, ' ')), 'the Cat 336 wide shoes read the same in both places');
ok(M.search(L, 'mini excavators').length === L.filter(m => m.type === 'excavator').length, 'by kind');
for (const q of ['D6', 'Cat D6', 'catd6', 'Cat 999', 'Case 580', 'zz', '', '   ', '???']) ok(M.search(L, q).length === 0 && M.exact(L, q) === null, 'unknown stays empty: ' + q);
ok(M.exact(L, 'cat') === null && M.exact(L, 'SJ4740').id === 'skyjack-sj4740', 'a make alone is not a machine');
// a loader that is legal only because its bucket is off is never called legal
const d = M.checks(L.find(m => m.id === 'john-deere-544-p-tier'), Q); ok(d.rows[0].s === 'close' && /without the bucket/.test(d.rows[0].t), 'bucket width is asked about');
const c320 = M.checks(L.find(m => m.id === 'cat-320'), Q); ok(c320.rows[0].s === 'over' && c320.rows[2].s === 'over' && c320.r.name === 'RGN', 'Cat 320 is over width and weight');
for (const m of L) {
  const t = M.note(m, Q), w = /bucket.*width/.test(m.left_out) ? 'bucket' : m.left_out === 'blade' ? 'blade' : '';
  ok(w ? M.measureIt(m).includes('with the ' + w + ' on') && t.endsWith('Still to be measured: the width with the ' + w + ' on.') && !/ships this way/.test(t) : !M.measureIt(m) && t.endsWith('ships this way.'), m.id + ': the note says what is still to be measured');
  ok(M.strip('A\n\n' + t + '\n\nB') === 'A\n\nB', m.id + ': note strips clean');
}
// the note comes off again without touching what the person wrote
const nt = M.note(L[0], Q); ok(M.strip('Hello\n\n' + nt) === 'Hello' && M.strip('A\n\n' + nt + '\n\nB') === 'A\n\nB' && M.strip('plain') === 'plain', 'note strips clean');
// words and files
const page = read('machine-sizes.html'), js = read('assets/machine-sizes.js'), main = page.slice(page.indexOf('<main'), page.indexOf('</main>'));
for (const [f, t] of [['page', main], ['script', js], ['data', raw]]) { ok(!/[\u2014]|\$\d|\bbroker|\bpartner|\bdesk\b|founder|\bprice of\b|\bcheap/i.test(t), f + ': a banned word, dash or price'); }
ok(!/<img/.test(main), 'no maker pictures or logos');
for (const m of L) ok(main.includes('#m=' + m.id + '"'), m.id + ' is in the table');
ok(L.every(m => !fs.existsSync(path.join(root, m.id + '.html'))), 'no page per machine');
ok(read('sitemap.xml').includes('/machine-sizes.html') && read('resources.html').includes('machine-sizes.html') && read('send-a-load.html').includes('assets/machine-sizes.js'), 'linked');
try { execFileSync('node', [path.join(__dirname, 'make-machine-page.js'), '--check']); ok(true); } catch (e) { ok(false, 'machine-sizes.html is out of date'); }
console.log(L.length + ' machines, ' + (n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
