// Makes assets/load-track-data.js: the highways a load is drawn along, and the neighbours and lakes behind them. Read only by the map on a load (assets/load-track.js).
// Roads: Natural Earth 1:10m North America roads, public domain. Land and lakes come out of assets/front-land.json (Natural Earth too).
//   mkdir roads && cd roads, then from github.com/nvkelso/natural-earth-vector, 10m_cultural/: ne_10m_roads_north_america.shp and .dbf, saved as r.shp and r.dbf
//   NODE_PATH=<where d3-geo 3 is> node tools/make-track-roads.js roads
// What it does: keeps the numbered highways of the country and southern Canada, ties them where they meet, throws out every road that no sensible trip between two towns uses, thins the lines and packs them.
// The picture is the 4875 by 3050 one of assets/load-map-data.js. The roads are kept at twice that, in whole numbers.
'use strict';
const fs = require('fs'), path = require('path'), dir = process.argv[2], geo = require('d3-geo');
const K = 2, flat = geo.geoAlbers().scale(6500).translate([2437.5, 1525]);
const R = 3958.8, r = Math.PI / 180;
const miles = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2));

// ---- read the shapes
const B = fs.readFileSync(path.join(dir, 'r.dbf')), F = {}; { let o = 1; for (let p = 32; B[p] !== 13; p += 32) { F[B.toString('latin1', p, p + 11).replace(/\0.*/, '')] = [o, B[p + 16]]; o += B[p + 16]; } }
const HL = B.readUInt16LE(8), RL = B.readUInt16LE(10), word = (i, k) => B.toString('latin1', HL + i * RL + F[k][0], HL + i * RL + F[k][0] + F[k][1]).trim();
const S = fs.readFileSync(path.join(dir, 'r.shp')), roads = [];
/* 0 interstate and other freeway, 1 toll road, 2 divided highway, 3 US highway, 4 state highway. The number is how much slower than an interstate a truck gets along it. */
const SLOW = [1, 1.08, 1.22, 1.42, 1.7];
function kind(i) {
  const c = word(i, 'class'), t = word(i, 'type'), us = word(i, 'country'), div = word(i, 'divided') === 'Divided';
  if (!/^(United States|Canada)$/.test(us) || /Ferry|Unpaved|Winter/.test(t)) return -1;
  if (/Tollway/.test(t)) return 1; if (/Freeway/.test(t) || c === 'Interstate') return 0;
  if (t === 'Primary' || c === 'Federal') return div ? 2 : 3; if (t === 'Secondary') return div ? 3 : 4; return -1;
}
for (let p = 100, i = 0; p < S.length; i++) {
  const len = S.readInt32BE(p + 4) * 2, q = p + 8; p = q + len; if (S.readInt32LE(q) === 0) continue; const k = kind(i); if (k < 0) continue;
  const np = S.readInt32LE(q + 36), n = S.readInt32LE(q + 40), at = q + 44 + np * 4, num = word(i, 'number').replace(/\s/g, ''), cls = word(i, 'class'), us = word(i, 'country') === 'United States';
  // the name on the sign, for interstates and US highways only
  const m = /^\d{1,3}/.exec(num), name = !us || !m ? '' : cls === 'Interstate' ? 'I-' + m[0] : cls === 'Federal' ? 'US-' + m[0] : '';
  for (let j = 0; j < np; j++) { const a = S.readInt32LE(q + 44 + j * 4), z = j + 1 < np ? S.readInt32LE(q + 48 + j * 4) : n, L = []; for (let v = a; v < z; v++) L.push([S.readDoubleLE(at + v * 16), S.readDoubleLE(at + v * 16 + 8)]); if (L.length > 1 && L.every(c => c[1] < 56.5 && c[1] > 24 && c[0] > -128)) roads.push({ k, name, L }); }
}
console.log('kept', roads.length, 'of', B.readUInt32LE(4));

// ---- tie them where they meet: shared points, crossings, and an end that stops just short of another road
const segs = [], cell = new Map(), C = .25, ck = (x, y) => Math.floor(x / C) + ',' + Math.floor(y / C);
roads.forEach((o, ri) => { o.cut = []; for (let i = 1; i < o.L.length; i++) { const a = o.L[i - 1], b = o.L[i], s = { ri, i, a, b }; segs.push(s); for (let x = Math.floor(Math.min(a[0], b[0]) / C - .1); x <= Math.floor(Math.max(a[0], b[0]) / C + .1); x++) for (let y = Math.floor(Math.min(a[1], b[1]) / C - .1); y <= Math.floor(Math.max(a[1], b[1]) / C + .1); y++) { const k = x + ',' + y; if (!cell.has(k)) cell.set(k, []); cell.get(k).push(s); } } });
let crossed = 0, tied = 0;
for (const list of cell.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
  const s = list[i], t = list[j]; if (s.ri === t.ri) continue; const [ax, ay] = s.a, bx = s.b[0] - ax, by = s.b[1] - ay, [cx, cy] = t.a, dx = t.b[0] - cx, dy = t.b[1] - cy, d = bx * dy - by * dx; if (!d) continue;
  const u = ((cx - ax) * dy - (cy - ay) * dx) / d, v = ((cx - ax) * by - (cy - ay) * bx) / d; if (u < 0 || u > 1 || v < 0 || v > 1) continue;
  const p = [ax + u * bx, ay + u * by]; roads[s.ri].cut.push([s.i - 1 + u, p]); roads[t.ri].cut.push([t.i - 1 + v, p]); crossed++;
}
roads.forEach((o, ri) => [[0, o.L[0]], [o.L.length - 1, o.L[o.L.length - 1]]].forEach(([w, e]) => {
  let best = .6, hit = null; for (const s of cell.get(ck(e[0], e[1])) || []) { if (s.ri === ri) continue; const c = Math.cos(e[1] * r), vx = (s.b[0] - s.a[0]) * c, vy = s.b[1] - s.a[1], u = Math.max(0, Math.min(1, ((e[0] - s.a[0]) * c * vx + (e[1] - s.a[1]) * vy) / (vx * vx + vy * vy || 1))), p = [s.a[0] + u * (s.b[0] - s.a[0]), s.a[1] + u * (s.b[1] - s.a[1])], d = miles(e, p); if (d < best && d > 0) { best = d; hit = [s, u, p]; } else if (d === 0) { best = 0; hit = [s, u, p]; } }
  if (hit) { roads[hit[0].ri].cut.push([hit[0].i - 1 + hit[1], hit[2]]); o[w ? 'tail' : 'head'] = hit[2]; tied++; }
}));
const key = p => p[0].toFixed(3) + ',' + p[1].toFixed(3), G = new Map(), E = [];
const node = p => { const k = key(p); if (!G.has(k)) G.set(k, { p, e: new Set() }); return k; };
// two roads that meet share the very same point, so that rounding cannot part them
function edge(L, k, name) { const a = node(L[0]), z = node(L[L.length - 1]); if (a === z && L.length < 4) return; let m = 0; for (let i = 1; i < L.length; i++) m += miles(L[i - 1], L[i]); L = L.slice(); L[0] = G.get(a).p; L[L.length - 1] = G.get(z).p; const e = { a, z, L, k, name, m }; E.push(e); G.get(a).e.add(e); G.get(z).e.add(e); }
const ends = {}; roads.forEach(o => { for (const p of o.L) { const k = key(p); ends[k] = (ends[k] || 0) + 1; } });
roads.forEach(o => {
  const pts = o.L.map((p, i) => [i, p, i === 0 || i === o.L.length - 1 || ends[key(p)] > 1]).concat(o.cut.map(c => [c[0], c[1], true])).sort((a, b) => a[0] - b[0]); if (o.head) pts.unshift([-1, o.head, true]); if (o.tail) pts.push([1e9, o.tail, true]);
  let run = [pts[0][1]]; for (let i = 1; i < pts.length; i++) { if (key(pts[i][1]) !== key(run[run.length - 1])) run.push(pts[i][1]); if (pts[i][2]) { if (run.length > 1) edge(run, o.k, o.name); run = [pts[i][1]]; } }
});
console.log('crossings', crossed, 'ends tied', tied, 'nodes', G.size, 'edges', E.length);
function drop(e) { e.gone = true; G.get(e.a).e.delete(e); G.get(e.z).e.delete(e); }
// the one net that hangs together
function whole() { const seen = new Map(); let top = null; for (const k of G.keys()) { if (seen.has(k) || !G.get(k).e.size) continue; const id = { n: 0 }; const Q = [k]; seen.set(k, id); while (Q.length) { const x = Q.pop(); id.n++; for (const e of G.get(x).e) for (const y of [e.a, e.z]) if (!seen.has(y)) { seen.set(y, id); Q.push(y); } } if (!top || id.n > top.n) top = id; } let out = 0; E.forEach(e => { if (!e.gone && seen.get(e.a) !== top) { drop(e); out++; } }); console.log('main net', top.n, 'nodes; left out', out, 'pieces'); }
whole();

// one line from one junction to the next, and one road where the source has the same one twice
function join() {
  const same = new Map(); for (const e of E) { if (e.gone) continue; const k = [e.a, e.z].sort().join('|'), o = same.get(k); if (!o) same.set(k, e); else if (Math.abs(o.m - e.m) < .15 * o.m + .05) { const worse = o.k <= e.k ? e : o; drop(worse); if (worse === o) same.set(k, e); } }
  for (const [k, g] of G) { if (g.e.size !== 2) continue; const [e, f] = g.e; if (e === f || e.k !== f.k || e.name !== f.name) continue; const L = (e.z === k ? e.L : e.L.slice().reverse()).concat((f.a === k ? f.L : f.L.slice().reverse()).slice(1)), a = e.z === k ? e.a : e.z, z = f.a === k ? f.z : f.a; if (a === z) continue; drop(e); drop(f); const n = { a, z, L, k: e.k, name: e.name, m: e.m + f.m }; E.push(n); G.get(a).e.add(n); G.get(z).e.add(n); }
  console.log('joined: nodes', [...G.values()].filter(g => g.e.size).length, 'edges', E.filter(e => !e.gone).length);
}
join(); join();

// ---- only what trips use: from many towns to every town
global.window = {}; require('../assets/load-map-data.js'); const towns = []; for (const s in window.EFGMapData.towns) if (!/^(AK|HI)$/.test(s)) for (const t of window.EFGMapData.towns[s].split('|')) { const n = t.length - 6; towns.push([parseInt(t.slice(n, n + 3), 36), parseInt(t.slice(n + 3), 36)]); }
const live = [...G.keys()].filter(k => G.get(k).e.size), grid = new Map(); live.forEach(k => { const q = flat(G.get(k).p); G.get(k).q = q; const c = Math.floor(q[0] / 40) + ',' + Math.floor(q[1] / 40); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(k); });
const near = t => { let b = null, m = 1e9; const x = Math.floor(t[0] / 40), y = Math.floor(t[1] / 40); for (let i = x - 1; i <= x + 1; i++) for (let j = y - 1; j <= y + 1; j++) for (const k of grid.get(i + ',' + j) || []) { const q = G.get(k).q, d = Math.hypot(q[0] - t[0], q[1] - t[1]); if (d < m) { m = d; b = k; } } return b; };
const goals = new Set(towns.map(near).filter(Boolean)), list = [...goals], from = list.filter((_, i) => i % Math.ceil(list.length / 260) === 0); console.log('towns', towns.length, 'at', list.length, 'points, trips from', from.length);
function tree(s) {
  const d = new Map([[s, 0]]), by = new Map(), done = new Set(), H = [[0, s]];
  const up = i => { while (i) { const j = (i - 1) >> 1; if (H[j][0] <= H[i][0]) break; [H[i], H[j]] = [H[j], H[i]]; i = j; } }, down = () => { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= H.length) break; if (j + 1 < H.length && H[j + 1][0] < H[j][0]) j++; if (H[i][0] <= H[j][0]) break; [H[i], H[j]] = [H[j], H[i]]; i = j; } };
  while (H.length) { const [w, k] = H[0], x = H.pop(); if (H.length) { H[0] = x; down(); } if (done.has(k)) continue; done.add(k); for (const e of G.get(k).e) { const y = e.a === k ? e.z : e.a, c = w + e.m * SLOW[e.k]; if (c < (d.has(y) ? d.get(y) : 1e9)) { d.set(y, c); by.set(y, [k, e]); H.push([c, y]); up(H.length - 1); } } }
  return by;
}
// how many trips run over each road: a trip is one of those starts and one town. A road that serves only a few is left out, and its towns stand a few miles off the line
for (const s of from) {
  const by = tree(s), n = new Map(list.map(k => [k, 1])), seen = new Set(), order = [];
  for (let k of list) { const way = []; while (k && !seen.has(k)) { seen.add(k); way.push(k); k = by.has(k) ? by.get(k)[0] : null; } order.push(way); }
  order.reverse().forEach(w => w.forEach(k => { if (!by.has(k)) return; const [q, e] = by.get(k), c = n.get(k) || 0; e.trips = (e.trips || 0) + c; n.set(q, (n.get(q) || 0) + c); }));
}
const LEAST = [0, 0, 6, 14, 20].map(n => n * from.length);
// a town that would stand more than AWAY from every road that stays keeps its own way out to them
const AWAY = 26, stays = e => !e.gone && (e.must || (e.trips || 0) >= Math.max(LEAST[e.k], e.k ? 1 : 0)), spots = new Map(); let own = 0;
function spot(e) { const L = e.L.map(p => flat(p)); for (let i = 1; i < L.length; i++) { const n = Math.ceil(Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]) / 6) || 1; for (let j = 0; j <= n; j++) { const x = L[i - 1][0] + (L[i][0] - L[i - 1][0]) * j / n, y = L[i - 1][1] + (L[i][1] - L[i - 1][1]) * j / n, c = Math.floor(x / 40) + ',' + Math.floor(y / 40); if (!spots.has(c)) spots.set(c, []); spots.get(c).push([x, y]); } } }
E.forEach(e => { if (stays(e)) spot(e); });
{ const hub = near(flat([-94.58, 39.1])), by = tree(hub);
  for (const t of towns) { const x = Math.floor(t[0] / 40), y = Math.floor(t[1] / 40); let far = true; for (let i = x - 1; i <= x + 1 && far; i++) for (let j = y - 1; j <= y + 1 && far; j++) far = !(spots.get(i + ',' + j) || []).some(q => Math.hypot(q[0] - t[0], q[1] - t[1]) < AWAY); if (!far) continue;
    const n0 = near(t); if (!n0) continue; let k = n0, on = false; own++; while (by.has(k) && !on) { const [q, e] = by.get(k); on = stays(e); if (!on) { e.must = true; spot(e); } k = q; } } }
console.log('towns with a way of their own', own);
let out = 0;
E.forEach(e => { if (!e.gone && !e.must && (e.trips || 0) < Math.max(LEAST[e.k], e.k ? 1 : 0)) { drop(e); out++; } });
console.log('too few trips', out);
// an end that leads nowhere and is short is not a road worth its bytes
for (let turn = 0; turn < 4; turn++) E.forEach(e => { if (!e.gone && !e.must && e.k && e.m < 3 && (G.get(e.a).e.size === 1 || G.get(e.z).e.size === 1)) drop(e); });
join();

whole();      // an island of road is no use: a town would be tied to it and get nowhere

// ---- thin and pack. A number is written in signs of its own, 45 to a sign, the low part first; a sign over 45 says that more follows
const SIGN = []; for (let c = 35; SIGN.length < 90; c++) if (c !== 92 && c !== 96) SIGN.push(String.fromCharCode(c));
const num = v => { let s = ''; while (v >= 45) { s += SIGN[45 + v % 45]; v = Math.floor(v / 45); } return s + SIGN[v]; }, sig = v => num(v < 0 ? -2 * v - 1 : 2 * v);
function thin(p, tol) { const keep = new Set([0, p.length - 1]), go = (a, b) => { let m = tol, k = 0; const [x1, y1] = p[a], [x2, y2] = p[b], l = Math.hypot(x2 - x1, y2 - y1); for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? Math.hypot(p[i][0] - x1, p[i][1] - y1) : Math.abs((x2 - x1) * (y1 - p[i][1]) - (x1 - p[i][0]) * (y2 - y1)) / l; if (d > m) { m = d; k = i; } } if (k) { keep.add(k); go(a, k); go(k, b); } }; go(0, p.length - 1); return [...keep].sort((a, b) => a - b).map(i => p[i]); }
const names = [''], keep = E.filter(e => !e.gone); keep.sort((a, b) => a.k - b.k || flat(a.L[0])[0] - flat(b.L[0])[0]);
let text = '', px = 0, py = 0, points = 0, len = 0; const count = [0, 0, 0, 0, 0];
for (const e of keep) {
  const q = thin(e.L.map(p => flat(p).map(v => v * K)), e.k < 2 ? .75 : 1).map(p => p.map(Math.round)), o = q.filter((p, i) => !i || i === q.length - 1 || p[0] !== q[i - 1][0] || p[1] !== q[i - 1][1]);
  let n = names.indexOf(e.name); if (n < 0) n = names.push(e.name) - 1; count[e.k]++; len += e.m;
  text += num(e.k) + num(n) + num(Math.round(e.m * 10)) + num(o.length); for (const [x, y] of o) { text += sig(x - px) + sig(y - py); px = x; py = y; } points += o.length;
}
const P = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/front-land.json')));
const js = '/* The highways, neighbours and lakes behind the map on a load. Roads, land and lakes: Natural Earth, public domain. Made by tools/make-track-roads.js; nothing here is fetched from outside.\n   roads: one line after the other, packed (load-track.js unpacks them). land, lakes: at twice the picture of load-map-data.js. */\n' +
  'window.EFGTrackData=' + JSON.stringify({ slow: SLOW, names, states: Object.fromEntries(Object.entries(P.states).map(([k, v]) => [k, v.slice(0, 3)])), roads: text, land: P.land, prov: P.prov, lakes: P.lakes, inland: P.inland }) + ';\n';
fs.writeFileSync(path.join(__dirname, '../assets/load-track-data.js'), js);
console.log('lines', keep.length, count.join(), 'points', points, 'miles', Math.round(len), 'names', names.length, 'bytes', js.length, 'gzip', require('zlib').gzipSync(js).length);
