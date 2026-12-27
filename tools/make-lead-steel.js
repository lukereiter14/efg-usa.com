// Writes the drawings into steel-metals-freight.html, between <!--d:name--> and <!--/d-->: one sample flatbed to scale, one coil turned three ways, and the map from assets/us-states.json and assets/freight/first.json.
// The page has no script of its own: every drawing stands there finished.   node tools/make-lead-steel.js     node tools/make-lead-steel.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const r = n => Math.round(n * 1000) / 1000, r1 = n => Math.round(n * 10) / 10;
/* the pieces, as strings: coordinates in feet, then a class */
const P = (d, c) => `<path class="${c}" d="${d}"/>`, C = (x, y, q, c) => `<circle class="${c}" cx="${r(x)}" cy="${r(y)}" r="${r(q)}"/>`, B = (x, y, w, h, c, q) => `<rect class="${c}" x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}"${q ? ` rx="${q}"` : ''}/>`;
const G = (s, x) => `<g${x || ''}>${s}</g>`, put = (x, y, s) => ` transform="translate(${r(x)} ${r(y)})${s ? ` scale(${r(s)})` : ''}"`;
const wheel = x => { let s = C(x, -1.7, 1.68, 'ty') + C(x, -1.7, 1.02, 'ri') + C(x, -1.7, .36, 'ri'); for (let i = 0; i < 6; i++) s += C(x + .69 * Math.cos(i * 1.047), -1.7 + .69 * Math.sin(i * 1.047), .09, 'dt'); return s; };
// US conventional from the side, the same one as on Heavy haul: fifth wheel at 0, nose at 22.1
const tractor = () => P('M-4.6 -3.4H19.8V-4.2H7.5', 'de') + P('M22.1 -2.2V-4Q22.1 -4.4 21.7 -4.4L21.5 -7.8Q21.4 -8.3 20.7 -8.4L14.7 -9.1L14.5 -3H16.1Q16.3 -4.9 18.5 -4.9Q20.6 -4.9 20.9 -2.6V-2.2Z', 'bd') + P('M21.3 -4.7L21.55 -5M21.3 -5.4L21.6 -5.7M21.25 -6.1L21.5 -6.4M21.2 -6.8L21.5 -7.1M15.2 -8.6V-3.4M16.4 -8.4H20.3', 'th')
  + P('M14.7 -9.1L13.2 -12.4Q13 -12.8 12.5 -12.8H10.3V-2.6H14.5Z', 'bd') + P('M13.9 -9.2L12.8 -11.8Q12.7 -12 12.4 -12H11.2V-8.8H13.7Z', 'gl') + P('M14.1 -8.4V-3H10.7V-8.4ZM11 -7.8H11.8', 'th')
  + P('M10.3 -2.6V-13.1Q10.1 -13.4 9.5 -13.4H5.9V-2.6Z', 'bd') + B(7.8, -11.6, 1.6, 1.2, 'gl', .2) + P('M6.3 -6H9.9M6.3 -12.4H9.9M8.1 -6V-2.9', 'th') + B(6.5, -2.6, 3.6, 1.4, 'tk', .7) + B(10.5, -2.4, 3.6, 1.2, 'tk', .6) + P('M7.4 -2.6V-1.2M9.2 -2.6V-1.2M11.4 -2.4V-1.2M13.2 -2.4V-1.2', 'th')
  + B(5.1, -13.4, .5, 10.6, 'tk', .2) + P('M5.1 -10.4H5.6M14.5 -10.4V-11.8', 'h2') + B(14.3, -11.3, .5, 1.8, 'tk', .1) + B(21.6, -3.3, .8, 1.1, 'tk', .2) + C(20.4, -6.3, .42, 'dt') + P('M-1.7 -4.2L-1.1 -4.7H1.3L1.9 -4.2', 'h2') + P('M-4.4 -4.1Q-2.2 -5 0 -4.1M0 -4.1Q2.2 -5 4.5 -4.1', 'th') + wheel(-2.2) + wheel(2.2) + wheel(18.5);
const ty = (x, y) => B(x, y - 1.6, .9, 3.2, 'ty', .2), duals = y => [-4.5, -3.45, 2.55, 3.6].map(x => ty(x, y)).join('');
// and from above
const tractorTop = () => B(-1.7, -4.8, 3.4, 21, 'de') + duals(-2.2) + duals(2.2) + ty(-4.5, 18.5) + ty(3.6, 18.5) + P('M-3.9 21.3Q-3.9 22.1 -3 22.1H3Q3.9 22.1 3.9 21.3L3.7 14H-3.7Z', 'bd') + P('M-2.1 21.7L-2.5 14.4M2.1 21.7L2.5 14.4', 'th') + B(-4.1, 5.9, 8.2, 8.5, 'bd', .4) + P('M-3.4 14.2H3.4L2.9 12.5H-2.9Z', 'gl') + P('M-4.1 10.3H4.1', 'th') + B(-2.5, 6.8, 5, 2.6, 'th', .2) + B(-5.2, 12.8, 1, .5, 'tk') + B(4.2, 12.8, 1, .5, 'tk') + C(-4.5, 5.3, .35, 'tk') + C(4.5, 5.3, .35, 'tk') + C(0, 0, 1.5, 'tk');
// the flatbed. Rear of the deck at x 0, front at 48, top of the deck 5' off the road, kingpin 3' back from the front. A coil is 48" outside, 20" eye, 36" wide
const DK = 48, KP = 45, W2 = 4.25, DECK = 5, LIFT = .34, R0 = 2, EYE = 10 / 12, WIDE = 3, CX = [14, 24, 34];
const OPEN = [0].concat(CX.map(x => x + R0)).map((a, i) => [a, i < CX.length ? CX[i] - R0 : DK]);
function flatbed() {
  let d = '', q = ''; for (let i = 1; i < DK; i += 2) d += `M${i} -4.84V-4.5H${i + .34}V-4.84`; for (let i = 12.5; i < 36; i += 2.4) q += `M${r(i)} -4.05V-3.55`;
  return P('M0 -5H48V-4.2H41.4L38.6 -3.1H11.6L10.4 -3.5H1.4L0 -4.2Z', 'de') + P('M0 -4.4H48', 'th') + P(d, 'th') + P(q, 'tf') + P('M36 -3.1V-.75M37.6 -3.1V-.75M36 -2.2L37.6 -1.4M35.4 -.7H38.2', 'h2') + P('M.5 -3.6V-1.7M.2 -1.7H.8M12.3 -3.1V-1.2H12.7V-3.1', 'th') + wheel(4) + wheel(8.2);
}
function deckTop() { let d = '', q = ''; for (let i = 1; i < 8; i++) d += `M0 ${r(-W2 + i * 8.5 / 8)}H48`; for (let i = 4; i < 48; i += 4) q += `M${i} -4.25V4.25`; return B(0, -W2, DK, 8.5, 'de') + P(d + q, 'tf') + P('M0 -3.95H48M0 3.95H48', 'th'); }
// one coil from the side, eye to the side, in its cradle: origin where the cradle meets the deck. Each wedge touches the coil once, 2.0' from its center
const WEDGE = 'M-1.75 -.14V-.841H-1.4L-.187 -.14ZM1.75 -.14V-.841H1.4L.187 -.14Z';
function coil() {
  const y = -LIFT - R0; let s = P('M-2 0V-.14H2V0Z', 'tk') + P(WEDGE, 'wd') + C(0, y, R0, 'cl'); for (let i = 0; i < 6; i++) s += C(0, y, 1.02 + i * .17, 'tf rg');
  return s + C(0, y, EYE, 'ey') + P(`M.5 ${r(y + .55)}L3.3 .1M-.5 ${r(y + .55)}L-3.3 .1`, 'cn');
}
const coilTop = () => B(-1.75, -1.95, 1.563, 3.9, 'wd') + B(.187, -1.95, 1.563, 3.9, 'wd') + B(-2, -1.5, 4, 3, 'cl') + P('M-.83 -1.5V1.5M.83 -1.5V1.5', 'hid') + P('M.5 1.5L3.3 4.1M-.5 1.5L-3.3 4.1M.5 -1.5L3.3 -4.1M-.5 -1.5L-3.3 -4.1', 'cn');
// the whole truck, w px wide: from the side, with the bare deck measured, and from above under it
function truck(w, ph) {
  const s = w / 67.5, big = ph ? 47 : 84, ls = ph ? 14 : 16, road = Math.max(13.6 * s, 11 * s + big * .8) + (ph ? 5 : 4), plan = road + (ph ? 6.6 : 6.1) * s + (ph ? 6 : 0), h = plan + W2 * s + (ph ? 4 : 8), y = -DECK - (ph ? 1.8 : 1.3), t = ph ? .95 : .5, pad = ph ? .6 : .35;
  const gaps = OPEN.map(([a, b]) => P(`M${r(a + pad)} ${r(y - t)}V${r(y + t)}M${r(a + pad)} ${y}H${r(b - pad)}M${r(b - pad)} ${r(y - t)}V${r(y + t)}`, 'h1')).join(''), k = ph ? 'tiny' : 'mid', x = 1;
  return `<svg class="${ph ? 'fin t' : 'fin w'}" viewBox="0 0 ${w} ${r(h)}" aria-hidden="true">` + G(P('M-200 0H300', 'gr') + G(tractor(), put(KP, 0)) + flatbed() + CX.map(c => G(coil(), put(c, -DECK))).join('') + G(gaps, ' class="gap"'), ` class="${k}"` + put(x, road, s))
    + G(G(tractorTop(), ` transform="translate(${KP} 0) rotate(-90)"`) + deckTop() + OPEN.map(([a, b]) => B(a, -W2, b - a, 8.5, 'lit')).join('') + CX.map(c => G(coilTop(), put(c, 0))).join(''), ` class="${k}"` + put(x, plan, s))
    + `<text class="big" x="${r(x)}" y="${r(road - 10.5 * s - (ph ? 4 : 0))}" font-size="${big}">${OPEN.reduce((n, [a, b]) => n + b - a, 0)}'<tspan class="o" dx=".22em">of deck still open</tspan></text></svg>`;
}
/* one coil three ways on one deck: a cabinet drawing, so the side that faces you keeps its true shape. x along the truck, y in from the near edge, z up */
const KX = .42, KY = .36, X0 = 11.5, Y0 = 4.25, pt = (x, y, z) => [x + y * KX, -z - y * KY], ln = a => a.map((p, i) => { const q = pt(...p); return (i ? 'L' : 'M') + r(q[0]) + ' ' + r(q[1]); }).join('');
const ring = (f, q, a = 0, b = 2 * Math.PI) => Array.from({ length: 61 }, (_, i) => { const t = a + (b - a) * i / 60; return f(q * Math.cos(t), q * Math.sin(t)); });
function hull(p) { p = p.map(q => pt(...q)).sort((a, b) => a[0] - b[0] || a[1] - b[1]); const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), h = l => { const o = []; l.forEach(q => { while (o.length > 1 && c(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); }); o.pop(); return o; }; return 'M' + h(p).concat(h(p.slice().reverse())).map(q => r(q[0]) + ' ' + r(q[1])).join('L') + 'Z'; }
const box = (x, y, z, a, b, c, k) => P(ln([[x, y, z], [x + a, y, z], [x + a, y, z + c], [x, y, z + c]]) + 'Z', k) + P(ln([[x, y, z + c], [x + a, y, z + c], [x + a, y + b, z + c], [x, y + b, z + c]]) + 'Z', k) + P(ln([[x + a, y, z], [x + a, y + b, z], [x + a, y + b, z + c], [x + a, y, z + c]]) + 'Z', k);
// the deck runs off the page at both ends
function bed() { const a = -170, e = 230; let d = '', q = ''; for (let i = 1; i < 8; i++) d += ln([[a, i * 8.5 / 8, 0], [e, i * 8.5 / 8, 0]]); for (let i = a + 1; i < e; i += 2) q += ln([[i, 0, -.12], [i, 0, -.38], [i + .34, 0, -.38], [i + .34, 0, -.12]]); return G(P(ln([[a, 0, 0], [e, 0, 0], [e, 8.5, 0], [a, 8.5, 0]]) + 'Z', 'dk') + P(ln([[a, 0, 0], [e, 0, 0], [e, 0, -.55], [a, 0, -.55]]) + 'Z', 'de') + P(d, 'tf') + P(q, 'th'), ' class="bed"'); }
function roll(f0, f1, id) { return P(hull(ring(f0, 2).concat(ring(f1, 2))), 'cl') + P(ln(ring(f1, 2)) + 'Z', 'fc') + [1.05, 1.24, 1.43, 1.62, 1.81].map(q => P(ln(ring(f1, q)) + 'Z', 'tf')).join('') + P(ln(ring(f1, EYE)) + 'Z', 'ey') + `<clipPath id="${id}">${P(ln(ring(f1, EYE)) + 'Z', '')}</clipPath><g clip-path="url(#${id})">${P(ln(ring(f0, EYE)) + 'Z', 'th')}</g>`; }
const tie = l => P(l.map(ln).join(''), 'cn'), TOUCH = Math.sqrt(R0 * R0 - (LIFT + R0 - .5) ** 2); // a bar .5' high touches the coil with its inner top corner, this far out from under the center
const views = {
  sky() { const f = z => (a, b) => [X0 + a, Y0 + b, z], L = Math.hypot(3.5, Y0), c = 7 / L, d = 2 * Y0 / L, z = WIDE, near = [], far = [];
    for (const x of [-1, 1]) { near.push([[X0 + x * 3.5, 0, 0], [X0 + x * c, Y0 - d, z], [X0 - x * c, Y0 + d, z]]); far.push([[X0 - x * c, Y0 + d, z], [X0 - x * 3.5, 8.5, 0]]); }
    near.push([[X0, 0, 0], [X0, Y0 - 2, z], [X0, Y0 + 2, z]]); far.push([[X0, Y0 + 2, z], [X0, 8.5, 0]]);
    return tie(far) + roll(f(0), f(z), 'ese') + box(X0 + 2, Y0 - 1.6, 0, .35, 3.2, .35, 'wd') + tie(near); },
  side() { const z = LIFT + R0, f = y => (a, b) => [X0 + a, y, z + b], n = Y0 - WIDE / 2, q = n + WIDE, bar = x => box(x, n - .7, 0, .4, WIDE + 1.4, .5, 'wd'), t = (y, e, k) => tie([1, -1].map(x => [[X0 + x * .45, y, z - k], [X0 + x * 3.4, e, 0]]));
    return t(q, 8.5, .6) + bar(X0 - TOUCH - .4) + bar(X0 + TOUCH) + roll(f(q), f(n), 'ede') + box(X0 - 2.1, n - .45, 0, 4.2, .16, .2, 'tk') + t(n, 0, .58); },
  front() { const z = LIFT + R0, f = x => (a, b) => [x, Y0 + a, z + b], a = X0 - WIDE / 2, b = a + WIDE, t0 = Math.atan2(-z, -Y0) - Math.acos(R0 / Math.hypot(Y0, z)) + 2 * Math.PI, sil = Math.atan2(1, KY), far = [], near = [];
    for (const x of [a + .55, b - .55]) { const F = (p, q) => [x, Y0 + p, z + q]; near.push([[x, 0, 0]].concat(ring(F, R0 + .03, t0, sil))); far.push([[x, 8.5, 0]].concat(ring(F, R0 + .03, Math.PI - t0, sil))); }
    return tie(far) + box(a - .5, Y0 + TOUCH, 0, WIDE + .5, .4, .5, 'wd') + roll(f(a), f(b), 'efe') + box(a - .5, Y0 - TOUCH - .4, 0, WIDE + .5, .4, .5, 'wd') + box(b, Y0 - 1.75, 0, .35, 3.5, .75, 'wd') + tie(near); }
};
// the map: the states the first sentence names as leaving most are lighter, and the six busiest lanes the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), nc = new Set(F.notCompared), jump = new Set(F.jumps.steel.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b] of F.lanes.steel.long) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b]); }
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), far = ['IN', 'OH', 'PA'], at = i => [F.areas[i][4], F.areas[i][5]];
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
  // a second lane into the same place bends the other way when the first would lie under it
  lanes.forEach(([a, b]) => { const [x, y] = at(a), [u, v] = at(b), k = u < x ? -.2 : .2; s += `<path class="arc" d="M${x} ${y}Q${r1((x + u) / 2 + (v - y) * k)} ${r1((y + v) / 2 - (u - x) * k)} ${u} ${v}"/>`; });
  const side = { 'Chicago': [-9, 5, 'e'], 'Minneapolis-St. Paul': [0, -13, 'm'], 'Cleveland': [11, 15, ''], 'San Francisco': [12, 5, ''], 'Los Angeles': [12, 6, ''], 'Cincinnati': [10, 17, ''], 'Buffalo': [-2, -14, 'm'], 'New York': [12, 14, ''], 'New Orleans': [12, 6, ''] };
  [...new Set(lanes.flat())].forEach(i => { const [x, y] = at(i), n = F.areas[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r1(x - 4)}" y="${r1(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r1(x + p[0])}" y="${r1(y + p[1])}">${n}</text>`; });
  return `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.areas[a][1] + ' to ' + F.areas[b][1]).join(', ')}">${s}</svg>`;
}
const out = { truck: truck(1240) + truck(361, 1), map: map() }; for (const k in views) out[k] = `<svg viewBox="7.6 -6.6 14 7.3" aria-hidden="true">${bed()}${views[k]()}</svg>`;
const file = path.join(root, 'steel-metals-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k].replace(/(\d\.\d\d)\d+/g, '$1')}<!--/d-->`; });
if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exit(check && now !== old ? 1 : 0);
