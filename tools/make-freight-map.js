// Makes every number of the freight map: assets/freight/*.json, from the official Freight Analysis Framework files named in tools/freight-sources.json.
//   node tools/make-freight-map.js <folder>         reads the three zip files in the folder, checks each against its checksum, writes assets/freight/
//   node tools/make-freight-map.js <folder> --get   downloads the ones that are missing first (about 220 MB)
//   node tools/make-freight-map.js <folder> --check  makes everything again in memory and exits 1 if a file on the site differs
//   node tools/make-freight-map.js --words          rewrites only the group and industry words in first.json, from tools/freight-map-groups.js
//   node tools/test-freight-map.js [folder]         re-adds the totals; with the folder, from the source file again
// What the files hold: tools/FREIGHT-MAP.md. Words: tools/freight-map-groups.js. Dots and outlines: tools/make-freight-areas.js.
'use strict';
const fs = require('fs'), path = require('path'), readline = require('readline'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process');
const W = require('./freight-map-groups.js'), AREAS = require('./freight-areas.json'), SOURCES = require('./freight-sources.json'), FIPS = require('./us-state-codes.js');
const root = path.join(__dirname, '..'), OUT = path.join(root, 'assets', 'freight'), US = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'us-states.json')));
const YEAR = 2022, MIN = .5, TRUCK = '1', WATER = '3', CANADA = '801', MEXICO = '802';
const STATES = Object.values(FIPS).map(s => s[0]).sort(), G = W.GROUPS.map(g => g.id), NG = G.length, CORE = W.GROUPS.map((g, i) => g.core ? i : -1).filter(i => i >= 0);
const groupOf = {}; W.GROUPS.forEach((g, i) => g.codes.forEach(c => { groupOf[c] = i; }));
const areaOf = {}, stateOf = {}; AREAS.forEach((a, i) => a.zones.forEach(z => { areaOf[z] = i; stateOf[z] = STATES.indexOf(FIPS[z.slice(0, 2)][0]); }));
const t1 = v => Math.round(v * 10) / 10, core = r => CORE.reduce((s, i) => s + r[i], 0), OPEN = W.OPEN.groups.map(id => G.indexOf(id)), open = r => OPEN.reduce((s, i) => s + r[i], 0);
// the smallest lane, in thousand tons, that a group file keeps. The first view on Home loads group-open with the page, so it keeps only what the map can draw
const LEAST = { open: { states: 100, areas: 40 } };

async function rows(zip, need, each) {
  const p = spawn('unzip', ['-p', zip, '*.csv'], { stdio: ['ignore', 'pipe', 'inherit'] }), done = new Promise((ok, no) => p.on('close', c => c ? no(new Error('unzip stopped with ' + c)) : ok()));
  let at = null, width = 0, n = 0;
  for await (const raw of readline.createInterface({ input: p.stdout, crlfDelay: Infinity })) {
    if (!raw) continue; if (raw.indexOf('"') >= 0) throw new Error('quotes in row ' + n + ', the file changed shape');
    const r = raw.split(',');
    if (!at) { r[0] = r[0].replace(/^\uFEFF/, ''); at = need.map(k => { const i = r.indexOf(k); if (i < 0) throw new Error(path.basename(zip) + ' has no column ' + k + '. It has: ' + r.join(', ')); return i; }); width = r.length; continue; }
    n++; if (r.length !== width) throw new Error('row ' + n + ' has ' + r.length + ' cells, the heading has ' + width);
    each(at.map(i => r[i]), n);
  }
  await done; if (!n) throw new Error(path.basename(zip) + ' is empty'); return n;
}
const num = (v, n) => { if (v.trim() === '' || !(+v >= 0)) throw new Error('row ' + n + ' has no usable number: "' + v + '"'); return +v; };
const grid = n => Array.from({ length: n * n }, () => new Float64Array(NG));

// reads the flows. A row is one kind of goods from one zone to another by one way of moving. Imports and exports count for the part of the trip inside the country.
async function flows(zip) {
  const na = AREAS.length, ns = STATES.length, A = grid(na), S = grid(ns), byCode = {}, seen = { zones: new Set(), codes: new Set(), modes: new Set() };
  const land = { [CANADA]: [], [MEXICO]: [] }, sea = [];
  const n = await rows(zip, ['fr_orig', 'dms_orig', 'dms_dest', 'fr_dest', 'fr_inmode', 'dms_mode', 'fr_outmode', 'sctg2', 'trade_type', 'tons_' + YEAR], ([fo, o, d, fd, im, mode, om, code, trade, tons], i) => {
    seen.zones.add(o).add(d); seen.codes.add(code); seen.modes.add(mode); if (areaOf[o] == null || areaOf[d] == null) throw new Error('row ' + i + ' has a zone we do not know: ' + o + ' to ' + d);
    const g = groupOf[code]; if (mode !== TRUCK || g == null) return;
    const t = num(tons, i), a = areaOf[o], b = areaOf[d], s = stateOf[o], e = stateOf[d];
    A[a * na + b][g] += t; S[s * ns + e][g] += t; byCode[code] = (byCode[code] || 0) + t;
    // across the land border on a truck on both legs: the zone of entry or exit is the side it crosses on
    if (trade === '2' && im === TRUCK && land[fo]) land[fo].push(['in', a, b, e, g, t]);
    if (trade === '3' && om === TRUCK && land[fd]) land[fd].push(['out', b, a, s, g, t]);
    // by ship on the foreign leg, over the sea or the Great Lakes, and by truck on ours: the zone of entry or exit is the port side
    if (trade === '2' && im === WATER) sea.push(['in', a, g, t]);
    if (trade === '3' && om === WATER) sea.push(['out', b, g, t]);
  });
  if (seen.zones.size !== 134 || seen.codes.size !== 42 || seen.modes.size < 7) throw new Error('this is not the whole file: ' + seen.zones.size + ' zones, ' + seen.codes.size + ' kinds of goods, ' + seen.modes.size + ' ways of moving');
  return { A, S, byCode, land, sea, rows: n };
}
// The source's own state file is a separate download. Our state tons have to be the same.
async function against(zip, S) {
  const ns = STATES.length, C = grid(ns);
  await rows(zip, ['dms_origst', 'dms_destst', 'dms_mode', 'sctg2', 'tons_' + YEAR], ([o, d, mode, code, tons], i) => { const g = groupOf[code]; if (mode !== TRUCK || g == null) return; C[STATES.indexOf(FIPS[o][0]) * ns + STATES.indexOf(FIPS[d][0])][g] += num(tons, i); });
  let worst = 0; S.forEach((r, i) => r.forEach((v, g) => { worst = Math.max(worst, Math.abs(v - C[i][g])); }));
  if (worst > .05) throw new Error('our state tons differ from the official state file by ' + worst + ' thousand tons');
  return worst;
}
// Average road miles of a lane: ton-miles divided by tons, truck, the core goods, version 5.7.1. Version 6 has no ton-miles yet.
// was: the older edition's tons for the same lane, group and year, only to mark lanes where the new survey is far above it.
async function miles(zip) {
  const na = AREAS.length, ns = STATES.length, wA = grid(na), wS = grid(ns), A = new Float64Array(na * na * 2), S = new Float64Array(ns * ns * 2), no = new Set(W.NO_MILES), cores = new Set(CORE.flatMap(i => W.GROUPS[i].codes));
  await rows(zip, ['dms_orig', 'dms_dest', 'dms_mode', 'sctg2', 'tons_' + YEAR, 'tmiles_' + YEAR], ([o, d, mode, code, tons, tm], i) => {
    const g = groupOf[code]; if (mode !== TRUCK || g == null) return; const t = num(tons, i), m = num(tm, i), st = z => STATES.indexOf(FIPS[z.slice(0, 2)][0]), k = (st(o) * ns + st(d)) * 2, held = !(no.has(o) || no.has(d) || areaOf[o] == null || areaOf[d] == null);
    wS[k / 2][g] += t; if (held) wA[areaOf[o] * na + areaOf[d]][g] += t; if (!cores.has(code)) return; S[k] += t; S[k + 1] += m; if (!held) return; const j = (areaOf[o] * na + areaOf[d]) * 2; A[j] += t; A[j + 1] += m;
  });
  const cut = AREAS.map(a => a.zones.some(z => no.has(z))), av = (M, i) => M[i * 2] > 0 ? Math.round(M[i * 2 + 1] / M[i * 2] * 1000) || null : null;
  return { areas: (a, b) => cut[a] || cut[b] ? null : av(A, a * na + b), states: (a, b) => av(S, a * ns + b), was: { areas: (a, b) => cut[a] || cut[b] ? null : wA[a * na + b], states: (a, b) => wS[a * ns + b] } };
}
function straight(a, b) { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 7917.6 * Math.asin(Math.sqrt(h)); }

const sorted = (list, k) => list.sort((a, b) => k(b) - k(a) || a.o - b.o || a.d - b.d);
function lanes(M, n, mi) { const out = []; for (let o = 0; o < n; o++) for (let d = 0; d < n; d++) if (o !== d) out.push({ o, d, r: M[o * n + d], mi: mi(o, d) }); return out; }
function sums(M, n) {
  const z = () => G.map(() => new Array(n).fill(0)), L = z(), I = z(), H = z();
  M.forEach((r, i) => { const o = Math.floor(i / n), d = i % n; r.forEach((v, g) => { if (o === d) H[g][o] += v; else { L[g][o] += v; I[g][d] += v; } }); });
  return { leaves: L, arrives: I, stays: H };
}
const pack = s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Object.fromEntries(G.map((g, i) => [g, v[i].map(t1)]))]));
const words = () => ({ groups: W.GROUPS.map(g => ({ id: g.id, name: g.name, label: g.label, codes: g.codes, official: g.official, core: g.core, holds: g.holds })), all: W.ALL, open: W.OPEN, industries: W.INDUSTRIES });

function make(f, mi, made) {
  const files = {}, na = AREAS.length, ns = STATES.length, SL = lanes(f.S, ns, mi.states), AL = lanes(f.A, na, mi.areas), metro = i => AREAS[i].kind === 'metro';
  AL.forEach(l => { l.far = straight(AREAS[l.o], AREAS[l.d]); });
  const PLACE = [['all', core]].concat(G.map((id, i) => [id, r => r[i]])), V = PLACE.concat([['open', open]]), totals = {}; V.forEach(([id, k]) => { totals[id] = t1(f.S.reduce((s, r) => s + k(r), 0)); });
  const about = { source: 'Freight Analysis Framework, Bureau of Transportation Statistics', version: '6.0', year: YEAR, survey: true, unit: 'thousand tons, truck', milesFrom: 'Freight Analysis Framework 5.7.1, ton-miles divided by tons, truck, ' + YEAR, files: ['flows', 'miles'].map(k => ({ url: SOURCES[k].url, sha256: SOURCES[k].sha256 })), made };
  // ---- first.json: the first view, every group's busiest lanes, every place's totals
  const top = (list, k, n, share) => sorted(list.filter(l => k(l.r) >= MIN), l => k(l.r)).slice(0, n).map(l => [l.o, l.d, t1(k(l.r)), l.mi].concat(share ? [CORE.map(i => t1(l.r[i]))] : []));
  const first = {}; V.forEach(([id, k]) => { const n = id === 'all' || id === 'open' ? 80 : 30, s = id === 'all'; first[id] = { states: top(SL, k, n, s), areas: top(AL, k, n, s), metros: top(AL.filter(l => metro(l.o) && metro(l.d)), k, n, s), long: top(AL.filter(l => metro(l.o) && metro(l.d) && l.far >= 250), k, n, s) }; });
  // lanes where the 2022 survey shows more than four times what the older edition gave for the same year, or where the older edition had none. null: the areas cannot be compared, see notCompared
  const jump = (was, o, d, k, v) => { const w = was(o, d); return !!w && v > 4 * k(w); };
  const jumps = {}; V.forEach(([id, k]) => { const f1 = (rows, was) => rows.filter(r => jump(was, r[0], r[1], k, r[2])).map(r => [r[0], r[1]]), L = first[id], seen = new Set(); jumps[id] = { states: f1(L.states, mi.was.states), areas: f1(L.areas.concat(L.metros, L.long), mi.was.areas).filter(r => !seen.has(r.join()) && seen.add(r.join())) }; });
  files['first.json'] = Object.assign({ about }, words(), {
    totals, states: STATES.map(s => [s, US[s][0], US[s][1], US[s][2]]), areas: AREAS.map(a => [a.id, a.name, a.st, a.kind, a.x, a.y]),
    sums: { states: pack(sums(f.S, ns)), areas: pack(sums(f.A, na)) }, lanes: first, jumps, notCompared: AREAS.map((a, i) => a.zones.some(z => W.NO_MILES.includes(z)) ? i : -1).filter(i => i >= 0)
  });
  // ---- group-<id>.json: every lane of one group
  V.forEach(([id, k]) => {
    const part = (list, n, min) => { const by = Array.from({ length: n }, () => []); let small = 0, count = 0; list.forEach(l => { const v = k(l.r); if (v >= min) by[l.o].push(l); else if (v > 0) { small += v; count++; } }); return { from: by.map(x => sorted(x, l => k(l.r)).flatMap(l => [l.d, t1(k(l.r)), l.mi])), small: { lanes: count, tons: t1(small) } }; };
    const stays = (M, n) => t1(STATES.length && Array.from({ length: n }, (_, i) => k(M[i * n + i])).reduce((a, b) => a + b, 0));
    files['group-' + id + '.json'] = { id, year: YEAR, total: totals[id], states: Object.assign(part(SL, ns, LEAST[id] ? LEAST[id].states : MIN), { stays: stays(f.S, ns) }), areas: Object.assign(part(AL, na, LEAST[id] ? LEAST[id].areas : MIN * 2), { stays: stays(f.A, na) }) };
  });
  // ---- place-<id>.json: one state or one area
  const place = (list, M, n, i, id, layer) => {
    const pick = (mine, other) => { const keep = new Set(), add = (k, c) => sorted(mine.filter(l => k(l.r) >= MIN), l => k(l.r)).slice(0, c).forEach(l => keep.add(l)); add(core, 12); G.forEach((_, g) => add(r => r[g], 5)); return sorted([...keep], l => core(l.r)).map(l => [l[other], l.mi].concat(Array.from(l.r, t1))); };
    const out = list.filter(l => l.o === i), into = list.filter(l => l.d === i), tot = x => G.map((_, g) => t1(x.reduce((s, l) => s + l.r[g], 0)));
    files['place-' + id + '.json'] = { id, layer, year: YEAR, groups: G, leaves: tot(out), arrives: tot(into), stays: Array.from(M[i * n + i], t1), to: pick(out, 'd'), from: pick(into, 'o') };
    // the marked lanes of this place, by group: rows of the other place
    const p = files['place-' + id + '.json'], mark = (mine, other, rows) => { const has = new Set(rows.map(r => r[0])), by = {}; PLACE.forEach(([g, k]) => { const m = mine.filter(l => has.has(l[other]) && k(l.r) >= MIN && jump(mi.was[layer], l.o, l.d, k, t1(k(l.r)))).map(l => l[other]); if (m.length) by[g] = m; }); return by; };
    p.jumps = { to: mark(out, 'd', p.to), from: mark(into, 'o', p.from) };
  };
  STATES.forEach((s, i) => place(SL, f.S, ns, i, s.toLowerCase(), 'states')); AREAS.forEach((a, i) => place(AL, f.A, na, i, a.id, 'areas'));
  // ---- border.json: Canada and Mexico by truck, and freight that arrives or leaves by ship
  const add = (m, k, g, v) => { (m[k] = m[k] || new Float64Array(NG))[g] += v; }, table = m => Object.entries(m).filter(([, r]) => r.some(v => v >= .05)).sort((a, b) => core(b[1]) - core(a[1]) || (a[0] < b[0] ? -1 : 1)).map(([k, r]) => [k].concat(Array.from(r, t1)));
  const country = rs => { const o = {}; ['in', 'out'].forEach(w => { const sides = {}, states = {}, areas = {}, ln = {}, total = new Float64Array(NG); rs.filter(r => r[0] === w).forEach(([, side, other, st, g, t]) => { total[g] += t; add(sides, AREAS[side].id, g, t); add(states, STATES[st], g, t); add(areas, AREAS[other].id, g, t); add(ln, AREAS[side].id + ' ' + STATES[st], g, t); }); o[w] = { total: Array.from(total, t1), sides: table(sides), states: table(states), areas: table(areas).slice(0, 40), lanes: table(ln).slice(0, 80).map(r => r[0].split(' ').concat(r.slice(1))) }; }); return o; };
  const ports = {}; ['in', 'out'].forEach(w => { const m = {}, total = new Float64Array(NG); f.sea.filter(r => r[0] === w).forEach(([, a, g, t]) => { add(m, AREAS[a].id, g, t); total[g] += t; }); ports[w] = { total: Array.from(total, t1), sides: table(m) }; });
  files['border.json'] = { year: YEAR, groups: G, canada: country(f.land[CANADA]), mexico: country(f.land[MEXICO]), ports };
  return files;
}
const text = o => JSON.stringify(o) + '\n';
const hash = f => new Promise((ok, no) => { const h = crypto.createHash('sha256'); fs.createReadStream(f).on('data', b => h.update(b)).on('end', () => ok(h.digest('hex'))).on('error', no); });
async function source(dir, k, get) {
  const s = SOURCES[k], f = path.join(dir, s.file);
  if (!fs.existsSync(f)) { if (!get) throw new Error(f + ' is missing. Add --get to download it from ' + s.url); console.log('getting ' + s.url); if (spawnSync('curl', ['-sSf', '-o', f, s.url], { stdio: 'inherit' }).status) throw new Error('download failed'); }
  const h = await hash(f); if (h !== s.sha256) throw new Error(s.file + ' is not the file this map was made from (' + h + '). If the source has a new edition, read what changed and put the new checksum in tools/freight-sources.json.');
  return f;
}
module.exports = { rows, flows, miles, STATES, AREAS, G, CORE, OUT, YEAR, groupOf, areaOf, stateOf, SOURCES, source, straight, core };

async function main(args) {
  if (args[0] === '--words') { const p = path.join(OUT, 'first.json'), d = JSON.parse(fs.readFileSync(p)); if (JSON.stringify(d.groups.map(g => [g.id, g.codes, g.core])) !== JSON.stringify(words().groups.map(g => [g.id, g.codes, g.core])) || JSON.stringify(d.open.groups) !== JSON.stringify(W.OPEN.groups)) throw new Error('groups or codes changed, the numbers have to be made again'); fs.writeFileSync(p, text(Object.assign(d, words()))); return console.log('words written'); }
  const dir = args.find(a => !a.startsWith('--')); if (!dir) throw new Error('say which folder holds the source files');
  const get = args.includes('--get'), p = { flows: await source(dir, 'flows', get), check: await source(dir, 'check', get), miles: await source(dir, 'miles', get) };
  const f = await flows(p.flows), off = await against(p.check, f.S), mi = await miles(p.miles), check = args.includes('--check'), old = path.join(OUT, 'first.json');
  const made = check ? JSON.parse(fs.readFileSync(old)).about.made : new Date().toISOString().slice(0, 10), files = make(f, mi, made), names = Object.keys(files), mine = n => /^(first|border|group-.+|place-.+)\.json$/.test(n);
  if (check) { const bad = names.filter(n => !fs.existsSync(path.join(OUT, n)) || fs.readFileSync(path.join(OUT, n), 'utf8') !== text(files[n])).concat(fs.readdirSync(OUT).filter(n => mine(n) && !files[n])); if (bad.length) throw new Error('not what the source gives: ' + bad.join(', ')); return console.log(names.length + ' files match the source'); }
  fs.mkdirSync(OUT, { recursive: true }); fs.readdirSync(OUT).filter(mine).forEach(n => fs.unlinkSync(path.join(OUT, n))); names.forEach(n => fs.writeFileSync(path.join(OUT, n), text(files[n])));
  console.log(f.rows + ' rows read. Furthest from the official state file: ' + off.toFixed(4) + ' thousand tons. ' + names.length + ' files.'); console.log(files['first.json'].totals);
}
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exit(1); });
