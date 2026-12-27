// Makes the two data files behind lane-check.html, from the same official files as the freight map (tools/freight-sources.json, tools/FREIGHT-MAP.md).
//   node tools/make-lane-check.js <folder with FAF6.0.zip and FAF5.7.1_2018-2024.zip>            writes assets/lane-check-data.json: tons both ways between every two federal areas, and the cut lines
//   node tools/make-lane-check.js <folder> --check                                               makes it again in memory and exits 1 if the file on the site differs
//   node tools/make-lane-check.js --towns <folder with FAF6.shp> <npm zipcodes 8> <npm all-the-cities 3, with pbf beside it>   writes assets/lane-check-towns.txt. Needed again whenever assets/city-list.js is
// WHAT IT COUNTS   Freight Analysis Framework 6.0, year 2022, truck, the five open deck groups Home's first map uses (first.open), thousand tons.
// THE RANK         Every ordered pair of two different areas in the lower 48 states, empty ones too. strong = the line above which the busiest tenth lies, some = the busiest quarter. The rules that use them are in assets/lane-check.js, judge().
// NO LEAPS         Where the 2022 survey is more than four times what the older edition gave for the same year and pair, one survey alone does not make it strong: the pair is ranked on four times the older figure, or as Steady at most when that is less (leap). The tons shown stay the official ones. Pairs the older edition cannot be compared with keep their own figure.
'use strict';
const fs = require('fs'), path = require('path'), M = require('./make-freight-map.js'), W = require('./freight-map-groups.js'), root = path.join(__dirname, '..');
const DATA = path.join(root, 'assets/lane-check-data.json'), TOWNS = path.join(root, 'assets/lane-check-towns.txt'), first = JSON.parse(fs.readFileSync(path.join(root, 'assets/freight/first.json')));
const OPEN = W.OPEN.groups.map(id => M.G.indexOf(id)), open = r => OPEN.reduce((s, i) => s + r[i], 0), t1 = v => Math.round(v * 10) / 10, OFF = /^(AK|HI)$/;
// the 27 industries in Luke's order of Dec 27, 2026, with the names the lane map on Home uses
const ORDER = 'steel-metals building-materials lumber machinery equipment-rental agricultural-equipment precast pipe-tube brick-block-pavers truck-bodies-trailers tanks-vessels conveyors-material-handling modular-buildings hvac-rooftop-units containers-storage-units aggregates-crushing-equipment guardrail-highway-products crane-mats-timber formwork-scaffold utility-poles-towers transformers-electrical solar-racking wind-energy data-center nursery-landscape playground-site-furnishings boats-marine'.split(' ');
const cut = (a, share) => { const v = a.slice().sort((x, y) => y - x); return t1(v[Math.floor(v.length * share)]); };
// one layer: every pair's tons in row order, stays on the diagonal; leap: [pair, the figure it is ranked on]
function layer(F, was, n, off) {
  const tons = [], leap = [], rank = [];
  for (let o = 0; o < n; o++) for (let d = 0; d < n; d++) { const v = t1(open(F[o * n + d])); tons.push(v); if (o === d) continue; const w = was(o, d); if (w && v > 4 * open(w) && v >= 1) leap.push([o * n + d, 4 * open(w), v]); if (!off(o) && !off(d)) rank.push(open(F[o * n + d])); }
  const strong = cut(rank, .1), some = cut(rank, .25);
  return { tons, leap: leap.map(([i, w, v]) => [i, t1(Math.max(w, Math.min(v, some)))]).filter(([i, r]) => tons[i] >= some && r < tons[i]), strong, some, pairs: rank.length };
}
async function make(dir, made) {
  const f = await M.flows(await M.source(dir, 'flows')), mi = await M.miles(await M.source(dir, 'miles')), S = require('../assets/front-map.js').SAY;
  const areas = M.AREAS.map((a, i) => { const st = a.st.split('-'); return a.kind === 'metro' ? a.name + ', ' + a.st : a.kind === 'rest' ? 'Rest of ' + first.states.find(s => s[0] === st[0])[1] : a.name; });
  return { about: { source: 'Freight Analysis Framework 6.0, Bureau of Transportation Statistics', url: 'https://www.bts.gov/faf', year: M.YEAR, released: 'July 2026', unit: 'thousand tons, truck', file: M.SOURCES.flows.url, sha256: M.SOURCES.flows.sha256, made },
    areas, states: M.STATES.map(s => first.states.find(x => x[0] === s)).map(s => [s[0], s[1]]),
    area: layer(f.A, mi.was.areas, M.AREAS.length, i => OFF.test(M.AREAS[i].st)), state: layer(f.S, mi.was.states, M.STATES.length, i => OFF.test(M.STATES[i])),
    freight: ORDER.map(k => { const i = first.industries.find(x => x.page === k + '-freight.html'); return [S[k][0], i.trailers]; }) };
}
/* ---- towns: for every town of assets/city-list.js, in the order city-fill.js reads them, five characters: latitude and longitude to a tenth of a degree (two each) and its area among the areas of its state (one). */
const A0 = 35, BASE = 92, two = n => String.fromCharCode(A0 + Math.floor(n / BASE), A0 + n % BASE);
function zones(dir) {      // the federal outlines, straight from the shape file
  const b = fs.readFileSync(path.join(dir, 'FAF6.shp')), d = fs.readFileSync(path.join(dir, 'FAF6.dbf')), hl = d.readUInt16LE(8), rl = d.readUInt16LE(10), cols = []; let at = 1;
  for (let i = 32; d[i] !== 13; i += 32) { const w = d[i + 16]; cols.push([d.toString('latin1', i, i + 11).replace(/\0.*$/, ''), at, w]); at += w; }
  const c = cols.find(x => x[0] === 'FAF6'), out = []; let p = 100, n = 0;
  while (p < b.length) { const len = b.readInt32BE(p + 4) * 2, q = p + 8, parts = b.readInt32LE(q + 36), pts = b.readInt32LE(q + 40), idx = []; for (let i = 0; i < parts; i++) idx.push(b.readInt32LE(q + 44 + i * 4)); idx.push(pts);
    const xy = q + 44 + parts * 4, rings = idx.slice(0, -1).map((s, i) => { const r = new Float64Array((idx[i + 1] - s) * 2); for (let k = 0; k < r.length; k++) r[k] = b.readDoubleLE(xy + s * 16 + k * 8); return r; });
    out.push({ id: d.toString('latin1', hl + n * rl + c[1], hl + n * rl + c[1] + c[2]).trim(), box: [0, 8, 16, 24].map(k => b.readDoubleLE(q + 4 + k)), rings }); n++; p = q + len; }
  if (out.length !== 134) throw new Error('expected 134 zones, got ' + out.length); return out;
}
const inside = (z, x, y) => { if (x < z.box[0] || x > z.box[2] || y < z.box[1] || y > z.box[3]) return false; let on = false; z.rings.forEach(r => { for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) on = !on; }); return on; };
const near = (z, x, y) => { let m = 1e9; z.rings.forEach(r => { for (let i = 0; i < r.length; i += 2) m = Math.min(m, ((r[i] - x) * Math.cos(y * Math.PI / 180)) ** 2 + (r[i + 1] - y) ** 2); }); return m; };
function mine(st) { return M.AREAS.map((a, i) => a.st.split('-').includes(st) ? i : -1).filter(i => i >= 0); }
function towns(shp, Z, C) {
  const F = require('../assets/city-fill.js'), box = {}; new Function('window', fs.readFileSync(path.join(root, 'assets/city-list.js'), 'utf8'))(box);
  const X = F.index(box.EFGCities), codes = require(path.resolve(Z, 'lib/codes.js')).codes, all = require(path.resolve(C, 'index.js')), CA = { '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON', '09': 'PE', 10: 'QC', 11: 'SK', 12: 'YT', 13: 'NT', 14: 'NU' };
  const at = {}, zs = zones(shp), FIPS = require('./us-state-codes.js'), stats = { towns: X.all.length, coast: 0, none: [] };
  all.forEach(c => { const s = c.country === 'US' ? c.adminCode : c.country === 'CA' ? CA[c.adminCode] : ''; if (!s || !/^P/.test(c.featureCode) || c.featureCode === 'PPLX') return; const name = ({ 'New York City': 'New York', 'Washington, D.C.': 'Washington', 'The Bronx': 'Bronx', 'Lexington-Fayette': 'Lexington' }[c.name] || c.name).replace(/^City of /, ''), k = s + F.key(name); if (!at[k] || c.population > at[k][0]) at[k] = [c.population, c.loc.coordinates[1], c.loc.coordinates[0]]; });
  let out = ''; X.all.forEach(e => {
    const g = at[e.st + e.k], z = !(g && g[0]) && F.zips(e).map(c => codes[c]).find(c => c && c.latitude), p = z ? [z.latitude, z.longitude] : g && [g[1], g[2]]; let a = 0; if (!p) { stats.none.push(F.named(e)); out += '#####'; return; }
    const own = mine(e.st); if (F.US.includes(e.st) && own.length) { const c = zs.filter(q => FIPS[q.id.slice(0, 2)][0] === e.st); let hit = c.find(q => inside(q, p[1], p[0])); if (!hit) { stats.coast++; hit = c.map(q => [near(q, p[1], p[0]), q]).sort((x, y) => x[0] - y[0])[0][1]; } a = own.indexOf(M.areaOf[hit.id]); if (a < 0) throw new Error(F.named(e) + ' has no area'); }
    out += two(Math.round(p[0] * 10)) + two(Math.round((p[1] + 180) * 10)) + String.fromCharCode(A0 + a);
  });
  return [out, stats];
}
// the two cut lines, in words on the page
function page(h, d) { const say = k => (Math.round(k) * 1000).toLocaleString('en-US'); return h.replace(/<!--strong-->.*?<!--\/strong-->/, '<!--strong-->' + say(d.area.strong) + '<!--/strong-->').replace(/<!--some-->.*?<!--\/some-->/, '<!--some-->' + say(d.area.some) + '<!--/some-->').replace(/<!--areas-->.*?<!--\/areas-->/, '<!--areas-->' + d.areas.length + '<!--/areas-->'); }
module.exports = { page, PAGE: path.join(root, 'lane-check.html'), make, layer, DATA, TOWNS, ORDER, mine };
if (require.main === module) (async () => {
  const a = process.argv.slice(2);
  if (a[0] === '--towns') { const [t, s] = towns(...a.slice(1)); fs.writeFileSync(TOWNS, t); return console.log(s.towns + ' towns, ' + s.coast + ' set to the nearest area of their state, ' + s.none.length + ' without a place: ' + s.none.slice(0, 20).join('; ')); }
  const check = a.includes('--check'), d = await make(a.find(x => !x.startsWith('--')), check ? JSON.parse(fs.readFileSync(DATA)).about.made : new Date().toISOString().slice(0, 10)), t = JSON.stringify(d) + '\n';
  if (check) { if (t !== fs.readFileSync(DATA, 'utf8')) throw new Error('assets/lane-check-data.json is not what the source gives'); return console.log('matches the source'); }
  fs.writeFileSync(DATA, t); const P = module.exports.PAGE; fs.writeFileSync(P, page(fs.readFileSync(P, 'utf8'), d)); console.log('strong ' + d.area.strong + ', some ' + d.area.some + ' of ' + d.area.pairs + ' area pairs; states ' + d.state.strong + ', ' + d.state.some + ' of ' + d.state.pairs + '; leaps ' + d.area.leap.length + ' and ' + d.state.leap.length);
})().catch(e => { console.error(e.message); process.exit(1); });
