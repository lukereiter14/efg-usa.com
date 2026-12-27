// Draws machinery-freight.html: the press brake three times over, and the map. Everything is written into the page between <!--d:name--> and <!--/d-->, so the page itself runs no script for it.
// One sample press brake, 8' by 12' by 9'6", 30,000 lb, balance point 6'3" up and 14" off the middle. The machine and the trailer are solids in feet, turned and drawn flat with no perspective, so a foot is a foot anywhere in one view.
// Run after a change:  node tools/make-lead-machinery.js            node tools/make-lead-machinery.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path_ = require('path'), root = path_.join(__dirname, '..'), check = process.argv.includes('--check'), json = f => JSON.parse(fs.readFileSync(path_.join(root, f), 'utf8'));
// the map: the states the first sentence names as leaving most are lighter, and the six busiest lanes the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), rows = F.lanes.machinery.long, nc = new Set(F.notCompared), jump = new Set(F.jumps.machinery.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b] of rows) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b]); }
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), far = ['TX', 'GA', 'CA'], at = i => [F.areas[i][4], F.areas[i][5]], r = n => Math.round(n * 10) / 10;
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
  lanes.forEach(([a, b]) => { const [x, y] = at(a), [u, v] = at(b), d = Math.hypot(u - x, v - y), up = u < x ? -1 : 1, k = .2 * up, X = (x + u) / 2 + (v - y) * k, Y = (y + v) / 2 - (u - x) * k; s += `<path class="arc" d="M${x} ${y}Q${r(X)} ${r(Y)} ${u} ${v}"/>`; });
  const side = { 'Los Angeles': [-12, 16, 'e'], 'San Francisco': [-9, -9, ''], 'Laredo': [-12, 6, 'e'], 'Dallas-Fort Worth': [-12, -6, 'e'], 'Houston': [12, 8, ''], 'New York': [12, 14, ''], 'Chicago': [-10, -10, 'e'], 'Detroit': [0, -13, 'm'] };
  [...new Set(lanes.flat())].forEach(i => { const [x, y] = at(i), n = F.areas[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r(x - 4)}" y="${r(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r(x + p[0])}" y="${r(y + p[1])}">${n}</text>`; });
  return `<svg viewBox="0 0 975 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.areas[a][1] + ' to ' + F.areas[b][1]).join(', ')}">${s}</svg>`;
}
const shapes = (function () {
  var PI = Math.PI, r2 = function (n) { return Math.round(n * 100) / 100; }, path = function (c, d) { return '<path class="' + c + '" d="' + d + '"/>'; };
  /* ---- solids. x across the truck, right is +; y along it, front is +; z up. Each is a prism or a drum with a box round it, so they can be put in order from the back to the front ---- */
  function prism(ax, poly, a, b, c, dec) { // poly in x,z (ax y) or y,z (ax x), counter-clockwise seen from the low end of the axis for y
    var P = function (p, t) { return ax === 'y' ? [p[0], t, p[1]] : [t, p[0], p[1]]; }, f = [], n = poly.length, i, area = 0, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9];
    for (i = 0; i < n; i++) { var q = poly[(i + 1) % n]; area += poly[i][0] * q[1] - q[0] * poly[i][1]; } if (area < 0) poly = poly.slice().reverse();
    // ax y: counter-clockwise in x,z seen from the rear, so the rear cap keeps that order. ax x: counter-clockwise in y,z seen from the right (front of the truck to the right), so the right cap keeps it
    var near = ax === 'y' ? a : b, far = ax === 'y' ? b : a; f.push([poly.map(function (p) { return P(p, near); }), 'c']); f.push([poly.slice().reverse().map(function (p) { return P(p, far); }), 'c']);
    for (i = 0; i < n; i++) { var u = poly[i], w = poly[(i + 1) % n], dx = w[0] - u[0], dz = w[1] - u[1]; f.push([[P(u, near), P(u, far), P(w, far), P(w, near)], dx * -1 > Math.abs(dz) * .4 ? 't' : ax === 'y' ? 's' : 'c2']); }
    f.forEach(function (g) { g[0].forEach(function (p) { for (var k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); } }); }); return { f: f, lo: lo, hi: hi, c: c || '', ax: ax, dec: dec || [] };
  }
  var box = function (x0, x1, y0, y1, z0, z1, c, dec) { return prism('y', [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, c, dec); };
  function drum(ax, u, v, r, a, b, c, dec) { return { drum: ax, u: u, v: v, r: r, a: a, b: b, c: c || '', dec: dec || [], lo: ax === 'z' ? [u - r, v - r, a] : ax === 'y' ? [u - r, a, v - r] : [a, u - r, v - r], hi: ax === 'z' ? [u + r, v + r, b] : ax === 'y' ? [u + r, b, v + r] : [b, u + r, v + r] }; }
  function ring(o, t, r) { var s = [], i, n = 28; r = r || o.r; for (i = 0; i < n; i++) { var c = r * Math.cos(i / n * 2 * PI), e = r * Math.sin(i / n * 2 * PI); s.push(o.drum === 'z' ? [o.u + c, o.v + e, t] : o.drum === 'y' ? [o.u + c, t, o.v + e] : [t, o.u + c, o.v + e]); } return s; }
  // a mark on a face: a line or a panel, seen when the face is. n is the way the face looks
  var on_ = function (n, c, pts, open) { return { n: n, c: c, p: pts, o: open }; };
  var face = { // panels on the right side (x fixed), the rear (y fixed) and the top (z fixed)
    r: function (x, y0, y1, z0, z1, c) { return on_([1, 0, 0], c, [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]]); }, b: function (y, x0, x1, z0, z1, c) { return on_([0, -1, 0], c, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]); },
    rl: function (x, y0, z0, y1, z1, c) { return on_([1, 0, 0], c || 'th', [[x, y0, z0], [x, y1, z1]], 1); }, bl: function (y, x0, z0, x1, z1, c) { return on_([0, -1, 0], c || 'th', [[x0, y, z0], [x1, y, z1]], 1); }, tl: function (z, x0, y0, x1, y1, c) { return on_([0, 0, 1], c || 'th', [[x0, y0, z], [x1, y1, z]], 1); }
  };
  var CGX = 14 / 12, CGZ = 6.25, TALL = 9.5, PZ = 11.6, LUG = [-1.25, 1.25], STEP = 3.5, FLAT = 5, LB = 30000, WLL = 6600;
  function press() {
    var L = [], i, y, F = [[-2.6, .5], [2, .5], [2, 3.3], [.6, 3.3], [.6, 5], [2, 5], [2, 8.5], [-1.4, 8.5], [-2.6, 7.4]];
    L.push(box(-4, -3.3, -6, 6, 0, .5, 'k', [face.b(-6, -3.75, -3.55, .15, .35, 'hol')]), box(3.3, 4, -6, 6, 0, .5, 'k', [face.b(-6, 3.55, 3.75, .15, .35, 'hol')])); [-5.6, -.3, 5].forEach(function (y) { L.push(box(-3.3, 3.3, y, y + .6, 0, .42, 'k')); });
    [-4.9, 4.5].forEach(function (y) { L.push(prism('y', F, y, y + .4, 'm', [face.b(y, -2.1, -.1, 1, 2.9, 'pnl'), face.b(y, -2.1, -.1, 5.3, 6.9, 'pnl'), face.bl(y, .5, 7.9, 1.6, 7.9), face.bl(y, .5, 7.7, 1.6, 7.7)])); LUG.forEach(function (x) { L.push(box(x - .17, x + .17, y + .05, y + .35, 8.5, 8.85, 'k')); }); });
    L.push(box(-2.4, -2, -4.5, 4.5, 5.4, 6.2, 'm'), box(-2.4, -2, -4.5, 4.5, 1, 1.8, 'm'), box(-1.5, 1.9, -3.5, 3.5, 7, 8.5, 'm', [face.b(-3.5, -1.1, .9, 7.3, 8.2, 'pnl'), face.tl(8.5, 1.2, -3.1, 1.2, 3.1), on_([0, 0, 1], 'pnl', [[-1.1, 1.8, 8.5], [.8, 1.8, 8.5], [.8, 3, 8.5], [-1.1, 3, 8.5]])]));
    L.push(drum('y', -.2, 9.02, .46, -1.9, .4, 'k'), box(-.65, .3, .55, 1.4, 8.5, 9.2, 'k'));
    L.push(box(-4, -2.7, -3.7, 1.3, .5, 6.4, 'm', [face.b(-3.7, -3.8, -2.9, .8, 6.1, 'pnl'), face.bl(-3.7, -3.1, 3.2, -3.1, 3.9, 'th')]));
    // the front of the press looks to the right: bed, die, blocked-up ram, two cylinders
    L.push(box(2, 2.5, -6, 6, .5, 3.5, 'm', [face.r(2.5, -5.6, -2, .9, 3, 'pnl'), face.r(2.5, -1.7, 1.7, .9, 3, 'pnl'), face.r(2.5, 2, 5.6, .9, 3, 'pnl')]), box(2, 2.7, -6, 6, 3.5, 3.75, 'k'), box(2.2, 2.5, -5.6, 5.6, 3.75, 4, 'w'));
    [-4.6, -.3, 4].forEach(function (y) { L.push(box(2.15, 2.5, y, y + .6, 4, 4.5, 'wd')); });
    L.push(box(2.2, 2.45, -5.6, 5.6, 4.5, 4.9, 'w'), box(2, 2.5, -6, 6, 4.9, 8.1, 'm', [face.rl(2.5, -6, 5.3, 6, 5.3), face.rl(2.5, -6, 7.8, 6, 7.8), face.r(2.5, -3, 3, 5.7, 7.4, 'pnl'), face.rl(2.5, -1, 5.7, -1, 7.4), face.rl(2.5, 1, 5.7, 1, 7.4)]));
    [-4.2, 4.2].forEach(function (y) { L.push(box(2.5, 3.6, y - .5, y + .5, 5.4, 5.75, 'k'), drum('z', 3.05, y, .24, 5.75, 6.4, 'w'), drum('z', 3.05, y, .54, 6.4, 9.2, 'm'), drum('z', 3.05, y, .4, 9.2, 9.5, 'k')); });
    [-2.7, 2.35].forEach(function (y) { L.push(box(2.5, 4, y, y + .35, 3.2, 3.5, 'k')); });
    return L;
  }
  var REAR = -19, NECK = 18, NOSE = 29;
  function wheels(L, y, r) { [[2.5, 4.15], [-4.15, -2.5]].forEach(function (x) { var o = drum('x', y, r, r, x[0], x[1], 'ty', [on_([0, -1, 0], 'th', [[(x[0] + x[1]) / 2, y - r, r * .4], [(x[0] + x[1]) / 2, y - r, r * 1.5]], 1)]); if (x[0] > 0) o.dec.push(on_([1, 0, 0], 'ri', ring(o, x[1], r * .6)), on_([1, 0, 0], 'ri', ring(o, x[1], r * .22))); L.push(o); }); }
  // a step deck: 37' of lower deck at 3'6", 11' of upper deck at 5'
  function trailer() {
    var L = [], i, a = [], b = []; for (i = 1; i < 8; i++) { a.push(face.tl(STEP, -4.25 + i * 8.5 / 8, REAR, -4.25 + i * 8.5 / 8, NECK, 'tf')); b.push(face.tl(FLAT, -4.25 + i * 8.5 / 8, NECK, -4.25 + i * 8.5 / 8, NOSE, 'tf')); }
    for (i = REAR + 1.5; i < NECK - .6; i += 2) a.push(face.r(4.25, i, i + .34, STEP - .33, STEP - .08, 'th')); for (i = NECK + .9; i < NOSE - .5; i += 2) b.push(face.r(4.25, i, i + .34, FLAT - .33, FLAT - .08, 'th'));
    L.push(box(-4.25, 4.25, REAR, NECK, STEP - .42, STEP, 'dk', a), box(-1.9, -1.5, REAR + .6, NECK, STEP - 1.2, STEP - .42, 'k'), box(1.5, 1.9, REAR + .6, NECK, STEP - 1.2, STEP - .42, 'k')); wheels(L, REAR + 4, 1.5); wheels(L, REAR + 8.2, 1.5);
    L.push(box(-4.25, 4.25, NECK, NOSE, FLAT - .42, FLAT, 'dk', b), box(-4.25, 4.25, NECK, NECK + .3, STEP - .42, FLAT - .42, 'dk'), box(-1.9, 1.9, NECK + .3, NOSE - .3, 4.05, FLAT - .42, 'k')); return L;
  }

  /* ---- one flat view of them. cam: turn and pitch in radians, scale, and the middle of the picture ---- */
  function view(yaw, pitch, s, ox, oy) { var c = Math.cos(yaw), n = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch); return { d: [-n * a, c * a, -b], p: function (q) { return [ox + (q[0] * c + q[1] * n) * s, oy - (q[2] * a + (-q[0] * n + q[1] * c) * b) * s]; } }; }
  function rig(ax, lift, tilt) { var c = Math.cos(tilt), n = Math.sin(tilt); return { f: function (q) { var x = q[0] - ax, z = q[2] - PZ; return [ax + x * c + z * n, q[1], PZ + lift - x * n + z * c]; }, back: function (d) { return [d[0] * c - d[2] * n, d[1], d[0] * n + d[2] * c]; } }; }
  var still_ = { f: function (q) { return q; }, back: function (d) { return d; } };
  var dstr = function (p) { var s = '', i; for (i = 0; i < p.length; i++) s += (i ? 'L' : 'M') + r2(p[i][0]) + ' ' + r2(p[i][1]); return s; };
  var area = function (p) { var a = 0, i, n = p.length; for (i = 0; i < n; i++) { var q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; };
  function hull(p) { p = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var c = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, h = function (l) { var o = []; l.forEach(function (q) { while (o.length > 1 && c(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); }); o.pop(); return o; }; return h(p).concat(h(p.slice().reverse())); }
  function model(list, V, T) {
    var d = T.back(V.d), pr = function (q) { return V.p(T.f(q)); }, n = list.length, i, j, k, bb = [], txt = [];
    list.forEach(function (o, i) { var out = {}, all_ = [], add = function (k, p) { out[k] = (out[k] || '') + dstr(p) + 'Z'; p.forEach(function (q) { all_.push(q); }); };
      if (o.drum) { var A = ring(o, o.a).map(pr), B = ring(o, o.b).map(pr), ax = { x: 0, y: 1, z: 2 }[o.drum]; add('h', hull(A.concat(B))); if (Math.abs(d[ax]) > .03) add('c', d[ax] > 0 ? A : B); } else o.f.forEach(function (f) { var p = f[0].map(pr); if (area(p) < -.5) add(f[1], p); });
      var t = ''; (o.drum ? ['h', 'c'] : ['s', 'c2', 't', 'c']).forEach(function (k) { if (out[k]) t += path('f-' + k, out[k]); }); o.dec.forEach(function (q) { if (q.n[0] * d[0] + q.n[1] * d[1] + q.n[2] * d[2] < -.04) t += path(q.c, dstr(q.p.map(pr)) + (q.o ? '' : 'Z')); }); txt.push('<g' + (o.c ? ' class="' + o.c + '"' : '') + '>' + t + '</g>');
      var b = [9e9, 9e9, -9e9, -9e9]; all_.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); bb.push(b); });
    // who stands in front of whom, from the boxes round them
    var deg = [], nxt = list.map(function () { return []; }); for (i = 0; i < n; i++) deg[i] = 0;
    for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { var a = bb[i], b = bb[j]; if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) continue; var A = list[i], B = list[j], fi = 0, fj = 0; for (k = 0; k < 3; k++) { if (Math.abs(d[k]) < .001) continue; if (A.hi[k] <= B.lo[k] + .001) { if (d[k] > 0) fi = 1; else fj = 1; } else if (B.hi[k] <= A.lo[k] + .001) { if (d[k] > 0) fj = 1; else fi = 1; } } if (fi && !fj) { nxt[j].push(i); deg[i]++; } else if (fj && !fi) { nxt[i].push(j); deg[j]++; } }
    var far = list.map(function (o) { return [0, 1, 2].reduce(function (s, k) { return s + (o.lo[k] + o.hi[k]) / 2 * d[k]; }, 0); }), left = list.map(function (o, i) { return i; }), seq = []; while (left.length) { var best = -1; left.forEach(function (i, q) { if (best < 0 || deg[i] < deg[left[best]] || deg[i] === deg[left[best]] && far[i] > far[left[best]] + 1e-6) best = q; }); i = left.splice(best, 1)[0]; seq.push(i); nxt[i].forEach(function (j) { deg[j]--; }); }
    return seq.map(function (i) { return txt[i]; }).join('');
  }
  // the chains: from the machine to the edge of the deck, in pairs
  var CH = [[[-4.02, -6, .3], [-4.25, -10.4, -.1]], [[4.02, -6, .3], [4.25, -10.4, -.1]], [[-2.2, 4.9, 5.7], [-4.25, 13.4, -.1]], [[2.4, 6, 3], [4.25, 9.8, -.1]], [[-2.2, -4.9, 5.7], [-4.25, -13.4, -.1]], [[1.4, -4.9, 5.7], [4.25, -13.4, -.1]]];
  var symbol = '<circle class="cgd" r="11"/><path class="cgq" d="M0 0V-11A11 11 0 0 1 11 0ZM0 0V11A11 11 0 0 1 -11 0Z"/><circle class="cgo" r="11"/>';
  var hookd = '<path class="hk" d="M-15 -44H15L18 -20L9 -8H-9L-18 -20Z"/><circle class="hkc" cy="-27" r="8.5"/><path class="hk" d="M-3.6 -8V0C-12 4 -14 15 -7 21C1 27 12 22 12 13L6.5 14.5C6 18 0 18.5 -2.6 15.5C-5.4 12 -2 7 3.6 5V-8Z"/>';


  /* ---- three pictures, one machine: hung by its middle, hung by its weight, and on the step deck ---- */
  var RAD = PI / 180, SC = 17.8, U = 4.8, n1 = function (n) { return Math.round(n * 10) / 10; }, text = function (c, x, y, t) { return '<text class="' + c + '" x="' + n1(x) + '" y="' + n1(y) + '">' + t + '</text>'; };
  var frame = function (id, w, h, s) { return '<svg id="ld-' + id + '" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true">' + s.replace(/-?\d+\.\d+/g, function (n) { return n1(+n); }) + '</svg>'; };
  // ax: how far the hook is from the middle. The balance point always hangs straight under it, so the tilt is worked out
  function hung(id, ax) {
    var w = 300, h = 440, s = SC, V = view(5 * RAD, 2 * RAD, s, ax ? 128 : 146, 352), T = rig(ax, .6, Math.atan((CGX - ax) / (PZ - CGZ))), f = function (q) { return V.p(T.f(q)); }, Z = PZ + .6, o = model(press(), V, T);
    var cg = f([CGX, 0, CGZ]), foot = 376, a = f([0, 0, 0]), b = f([0, 0, TALL + 1]), k = (foot - a[1]) / (a[1] - b[1]), A = V.p([ax, -4.7, Z]), B = V.p([ax, 4.7, Z]), K = V.p([ax, 0, Z + U]); a = [a[0] + (a[0] - b[0]) * k, foot]; o = path('flr', 'M14 ' + foot + 'H' + (w - 14)) + o; // the floor: nearly face on, so flat and tilted read against it
    o += path('mid', dstr([a, b])) + path('slg', [-4.7, 4.7].map(function (y) { return LUG.map(function (x) { return dstr([f([x, y, 8.7]), V.p([ax, y, Z])]); }).join(''); }).join('')) + path('brr', dstr([A, B])) + path('slu', dstr([A, [K[0], K[1] - 2], B])) + '<g transform="translate(' + K[0] + ' ' + (K[1] - 14 * s / 30) + ') scale(' + SC / 30 + ')">' + path('h2', [-7, 0, 7].map(function (x) { return 'M' + x + ' -44V' + (14 - K[1] * 30 / SC); }).join('')) + hookd + '</g>';
    o += path('plb', 'M' + cg[0] + ' ' + V.p([ax, 0, Z])[1] + 'V' + foot) + '<g class="cg" transform="translate(' + cg[0] + ' ' + cg[1] + ')">' + symbol + '</g>';
    o += text('lab e', Math.min(a[0], cg[0] - 6) - 2, foot + 22, 'Middle') + text('lab', cg[0] - 4, foot + 22, 'Balance point');
    if (ax) o += path('d14', 'M' + a[0] + ' ' + (foot + 41) + 'v14m0 -7H' + cg[0] + 'm0 -7v14') + text('dim', cg[0] + 9, foot + 56, '14"');
    return frame(id, w, h, o);
  }
  function decked() {
    var w = 640, h = 440, s = SC, V = view(62 * RAD, 17 * RAD, s, 336, 352), p = V.p, up = rig(0, STEP, 0), line = function (c) { var d = dstr([p([c[0][0], c[0][1], c[0][2] + STEP]), p([c[1][0], c[1][1], c[1][2] + STEP])]); return path('cs', d) + path('cn', d); }, X = 4.7, Y = 11.1, at = function (z) { return p([X, Y, z]); };
    var o = model(trailer(), V, still_) + line(CH[2]) + model(press(), V, up) + CH.filter(function (c, i) { return i !== 2; }).map(line).join('');
    var g = at(0), d = at(STEP), t = at(STEP + TALL), m = p([2.5, 6, STEP + TALL - 1.4]);
    o = '<defs><linearGradient id="ld-g"><stop offset=".9" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient><mask id="ld-m" maskUnits="userSpaceOnUse" x="0" y="0" width="640" height="430"><path style="fill:url(#ld-g);stroke:none" d="M0 0H640V430H0Z"/></mask></defs><g mask="url(#ld-m)">' + o + '</g>'; o += path('d14', 'M' + g[0] + ' ' + g[1] + 'V' + t[1] + [g, d, t].map(function (q) { return 'M' + (q[0] - 9) + ' ' + q[1] + 'h18'; }).join('')) + text('dim', d[0] + 14, d[1] + (t[1] - d[1]) * .68 + 7, '9\'6"') + text('dim', d[0] + 14, (d[1] + g[1]) / 2 + 9, '3\'6"') + text('dim big', d[0], t[1] - 16, '13\'0"');
    return frame('deck', w, h, o);
  }
  return { tilt: hung('tilt', 0), level: hung('level', CGX), deck: decked(), sums: { tilt: Math.atan(CGX / (PZ - CGZ)) / RAD, tall: TALL, step: STEP, flat: FLAT, lb: LB, wll: WLL, chains: CH.length } };
})();
const out = Object.assign({ map: map() }, shapes), file = path_.join(root, 'machinery-freight.html'), old = fs.readFileSync(file, 'utf8'), now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
if (process.argv.includes('--sums')) console.log(JSON.stringify(shapes.sums));
else { if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exitCode = check && now !== old ? 1 : 0; }
