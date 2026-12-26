// Makes the sample route on technology.html ("Following the load"): Grand Rapids to Dallas along real interstates, over real state lines. Writes between the two route-map marks in the page.
// Roads: Natural Earth 1:10m North America roads (public domain). State lines: US Census Bureau shapes from the npm package us-atlas (public domain).
//   get ne_10m_roads_north_america.{shp,shx,dbf} from github.com/nvkelso/natural-earth-vector, then: npx mapshaper ne_10m_roads_north_america.shp -clip bbox=-101,29,-79,47 -o roads.geojson
//   NODE_PATH=<where us-atlas, topojson-client, topojson-simplify and d3-geo are> node tools/make-route-map.js roads.geojson
'use strict';
const fs = require('fs'), path = require('path');
const topo = require('topojson-client'), d3 = require('d3-geo');
const roads = JSON.parse(fs.readFileSync(process.argv[2])).features, R = 3958.8, r = Math.PI / 180;
const miles = (a, b) => 2 * R * Math.asin(Math.sqrt(Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2));
const lines = f => !f.geometry ? [] : f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
const isI = f => f.properties.class === 'Interstate';
// the road graph; anything that is not an interstate counts three times over, so the route stays on them
const G = new Map(), key = p => p[0].toFixed(3) + ',' + p[1].toFixed(3);
const join = (a, b, w, n) => { const k = key(a); if (!G.has(k)) G.set(k, { p: a, e: [] }); G.get(k).e.push([key(b), w * miles(a, b), n]); };
for (const f of roads) { const w = isI(f) ? 1 : 3, n = isI(f) ? 'I-' + f.properties.number.replace(/\D.*/, '') : ''; for (const l of lines(f)) for (let i = 1; i < l.length; i++) { join(l[i - 1], l[i], w, n); join(l[i], l[i - 1], w, n); } }
const near = q => { let b, m = 1e9; for (const [k, v] of G) { const d = miles(q, v.p); if (d < m) { m = d; b = k; } } return b; };
function shortest(s, t) {
  const dist = new Map([[s, 0]]), from = new Map(), done = new Set(), Q = [[0, s]];
  while (Q.length) {
    let j = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[j][0]) j = i;
    const [w, k] = Q[j]; Q[j] = Q[Q.length - 1]; Q.pop(); if (done.has(k)) continue; done.add(k); if (k === t) break;
    for (const [n, c, nm] of G.get(k).e) if (w + c < (dist.has(n) ? dist.get(n) : 1e9)) { dist.set(n, w + c); from.set(n, [k, nm]); Q.push([w + c, n]); }
  }
  const o = []; for (let k = t; k; k = from.has(k) ? from.get(k)[0] : 0) o.push([G.get(k).p, from.has(k) ? from.get(k)[1] : '']); return o.reverse();
}
const VIA = [[-85.668, 42.963], [-90.2, 35.155], [-92.29, 34.75], [-96.797, 32.777]].map(near);
let way = []; for (let i = 1; i < VIA.length; i++) { const p = shortest(VIA[i - 1], VIA[i]); way = way.concat(i > 1 ? p.slice(1) : p); }
let sum = 0; const pts = way.map(([p, n], i) => { if (i) sum += miles(way[i - 1][0], p); return [p[0], p[1], sum, n]; });

const us = JSON.parse(fs.readFileSync(require.resolve('us-atlas/states-10m.json'))), W = 1000, H = 1120;
const proj = d3.geoConicEqualArea().rotate([91.2, 0]).center([0, 38]).parallels([32, 44]).precision(.3);
const frame = { type: 'MultiPoint', coordinates: [[-97.6, 32.0], [-84.4, 43.6], [-97.6, 43.4], [-85, 32.2]] };
proj.fitExtent([[20, 0], [W - 20, H]], frame); proj.clipExtent([[0, 0], [W, H]]);
const flat = (s, tol) => { // Douglas and Peucker on the drawn picture
  const keep = [0, s.length - 1], go = (a, b) => { let m = tol, k = 0; const [x1, y1] = s[a], [x2, y2] = s[b], L = Math.hypot(x2 - x1, y2 - y1) || 1e-9; for (let i = a + 1; i < b; i++) { const d = L < 1e-6 ? Math.hypot(s[i][0] - x1, s[i][1] - y1) : Math.abs((x2 - x1) * (y1 - s[i][1]) - (x1 - s[i][0]) * (y2 - y1)) / L; if (d > m) { m = d; k = i; } } if (k) { keep.push(k); go(a, k); go(k, b); } }; go(0, s.length - 1);
  return keep.sort((a, b) => a - b).map(i => s[i]);
};
const pen = (s, dp) => { const f = n => +n.toFixed(dp); let x = f(s[0][0]), y = f(s[0][1]), t = 'M' + x + ' ' + y; for (const p of s.slice(1)) { const a = f(p[0]), b = f(p[1]); if (a === x && b === y) continue; t += 'l' + f(a - x) + ' ' + f(b - y); x = a; y = b; } return t; };
const draw = (geo, tol, dp) => { const parts = []; let cur; d3.geoPath(proj, { beginPath() { }, moveTo(x, y) { cur = [[x, y]]; parts.push(cur); }, lineTo(x, y) { cur.push([x, y]); }, closePath() { cur.push(cur[0].slice()); }, arc() { } })(geo); return parts.filter(p => p.length > 1).map(p => flat(p, tol)).filter(p => p.reduce((n, q, i) => n + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0) > 7).map(p => pen(p, dp)).join(''); };
const borders = draw(topo.mesh(us, us.objects.states, (a, b) => a !== b), .8, 0), coast = draw(topo.mesh(us, us.objects.states, (a, b) => a === b), 1, 0);
const land = draw(topo.merge(us, us.objects.states.geometries), 1, 0);
const net = draw({ type: 'MultiLineString', coordinates: [].concat(...roads.filter(isI).map(lines)) }, 1.6, 0);
const drawn = flat(pts.map(p => proj([p[0], p[1]])), .5), route = pen(drawn, 1);

const at = m => pts.reduce((a, b) => Math.abs(b[2] - m) < Math.abs(a[2] - m) ? b : a);
const feats = topo.feature(us, us.objects.states).features, stateOf = p => (feats.find(f => d3.geoContains(f, p)) || { properties: { name: '' } }).properties.name;
const legs = []; let lr = 'I-196', ls = 'Michigan'; for (let m = 0; m <= sum; m += 4) { const p = at(m), n = p[3] || lr, s = stateOf([p[0], p[1]]) || ls; if (n !== lr || s !== ls || !m) { legs.push([m, n, s]); lr = n; ls = s; } }
const pc = p => { const q = proj(p); return 'left:' + (q[0] / W * 100).toFixed(2) + '%;top:' + (q[1] / H * 100).toFixed(2) + '%'; };
const show = { miles: Math.round(sum), legs };
console.log(JSON.stringify(show)); const PLACE = { 'Grand Rapids': [-85.668, 42.963], Effingham: [-88.543, 39.12], Blytheville: [-89.92, 35.93], 'Sulphur Springs': [-95.6, 33.14], Dallas: [-96.797, 32.777] };
for (const c in PLACE) { const b = pts.reduce((a, q) => miles(q, PLACE[c]) < miles(a, PLACE[c]) ? q : a); console.log(c, 'mile', b[2].toFixed(0), 'of', sum.toFixed(0), pc(b), 'off by', miles(b, PLACE[c]).toFixed(1)); }
const C = { Chicago: [-87.63, 41.88], 'St. Louis': [-90.2, 38.63], Memphis: [-90.05, 35.15], 'Little Rock': [-92.29, 34.75] }; for (const c in C) console.log(c, pc(C[c]));
const page = path.join(__dirname, '..', 'technology.html'), src = fs.readFileSync(page, 'utf8');
const svg = '<!--route-map--><svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" focusable="false"><path class="la" d="' + land + '"/><path class="ne" d="' + net + '"/><path class="bo" d="' + borders + '"/><path class="ro" d="' + route + '"/><path class="rd" pathLength="1" d="' + route + '"/></svg><!--/route-map-->';
console.log('bytes', svg.length);
if (/<!--route-map-->/.test(src)) fs.writeFileSync(page, src.replace(/<!--route-map-->[^]*?<!--\/route-map-->/, () => svg)); else console.log('no mark in the page, nothing written');
