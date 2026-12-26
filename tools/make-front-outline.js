// The country's plain outline for Home, from assets/front-land.json: stands where the map will be until the map is here (a slow phone). Written into index.html between <!--outline--> and <!--/outline-->.
//   node tools/make-front-outline.js
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), L = JSON.parse(fs.readFileSync(path.join(root, 'assets/front-land.json')));
const parts = L.coast.match(/M[^M]+/g).map(p => { const shut = /z$/.test(p), v = p.match(/-?\d+/g).map(Number), out = [[v[0], v[1]]]; for (let i = 2; i < v.length; i += 2) { const q = out[out.length - 1]; out.push([q[0] + v[i], q[1] + v[i + 1]]); } if (shut) out.push(out[0]); return out; });
// the coast comes in pieces: join them end to end, largest ring kept
const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 3; let open = parts.slice(), rings = [];
while (open.length) { let c = open.shift(), more = true; while (more && !same(c[0], c[c.length - 1])) { more = false; for (let i = 0; i < open.length; i++) { const o = open[i], e = c[c.length - 1]; if (same(e, o[0]) || same(e, o[o.length - 1])) { c = c.concat(same(e, o[0]) ? o.slice(1) : o.slice().reverse().slice(1)); open.splice(i, 1); more = true; break; } } } rings.push(c); }
const area = r => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0) / 2);
const thin = (p, e) => { if (p.length < 3) return p; const a = p[0], z = p[p.length - 1], dx = z[0] - a[0], dy = z[1] - a[1], d = Math.hypot(dx, dy); let k = 0, w = 0; p.forEach((q, i) => { const m = d < 1 ? Math.hypot(q[0] - a[0], q[1] - a[1]) : Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / d; if (m > w) { w = m; k = i; } }); return w < e ? [a, z] : thin(p.slice(0, k + 1), e).slice(0, -1).concat(thin(p.slice(k), e)); };
const d = rings.filter(r => area(r) > 6000).map(r => { const t = thin(r, 28).map(p => [Math.round(p[0] / 10), Math.round(p[1] / 10)]); return 'M' + t.map(p => p.join(' ')).join('L') + 'z'; }).join('');
const f = path.join(root, 'index.html'), s = fs.readFileSync(f, 'utf8'), a = s.indexOf('<!--outline-->'), z = s.indexOf('<!--/outline-->'); if (a < 0 || z < a) throw new Error('index.html has no place for the outline');
fs.writeFileSync(f, s.slice(0, a) + '<!--outline--><svg class="fm-wait" viewBox="10 8 948 586" aria-hidden="true"><path d="' + d + '"/></svg>' + s.slice(z)); console.log(rings.length + ' rings, ' + d.length + ' bytes');
