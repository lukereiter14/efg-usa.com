/* Machinery only. One sample press brake, 8' by 12' by 9'6", 30,000 lb, balance point 6'3" up and 14" off the middle. It hangs from a spreader bar, tilts, comes level, and goes onto a step deck.
   The machine, the trailer and the truck are solids in feet, turned and drawn flat with no perspective, so a foot is a foot anywhere in one view. The tilt is worked out: the balance point hangs straight under the bar.
   Every drawing is also written finished into machinery-freight.html by tools/make-lead-machinery.js, so without this file, with less motion asked for, or in a window under 600 px high, the page is complete.
   It reads the scroll and never changes it. Orange is what stands past a height limit, or past the machine's feet, and nothing else. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', doc = document, m = doc.querySelector('main.ld'); if (!m) return;
  var $ = function (s, r) { return (r || m).querySelector(s); }, all = function (s, r) { return [].slice.call((r || m).querySelectorAll(s)); };
  var clip = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { t = clip(t); return t * t * (3 - 2 * t); }, sm = function (a, b, v) { return ease((v - a) / (b - a)); };
  var r2 = function (n) { return Math.round(n * 100) / 100; }, PI = Math.PI;
  function at(e, a) { for (var k in a) { var v = a[k]; if (typeof v === 'number') v = r2(v); v = '' + v; if (e['$' + k] !== v) { e['$' + k] = v; e.setAttribute(k, v); } } }
  function op(e, v) { v = clip(v); at(e, { opacity: v }); if (e.$vis !== (v > 0)) { e.$vis = v > 0; e.style.display = v > 0 ? '' : 'none'; } return v > 0; }
  function on(e, c, v) { v = !!v; if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } }
  function css(e, k, v) { v = v.toFixed(4); if (e['$' + k] !== v) { e['$' + k] = v; e.style.setProperty(k, v); } }
  function put(e, t) { if (e.$t !== t) { e.$t = t; e.textContent = t; } }
  function mk(n, c, p) { var e = doc.createElementNS(NS, n); if (c) e.setAttribute('class', c); if (p) p.appendChild(e); return e; }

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
  var CGX = 14 / 12, CGZ = 6.25, TALL = 9.5, PZ = 11.6, LUG = [-1.25, 1.25], LB = 30000, HALF = LB / 2, WLL = 6600, STEP = 3.5, FLAT = 5, LEGAL = 13.5;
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
  var REAR = -19, NECK = 18, NOSE = 29, FW = 26;
  function wheels(L, y, r, n) { [[2.5, 4.15], [-4.15, -2.5]].forEach(function (x) { if (n) x = x[0] > 0 ? [3.2, 4.1] : [-4.1, -3.2]; var s = x[0] > 0 ? 1 : -1, o = drum('x', y, r, r, x[0], x[1], 'ty', []); if (s > 0) { o.dec = [on_([1, 0, 0], 'ri', ring(o, x[1], r * .6)), on_([1, 0, 0], 'ri', ring(o, x[1], r * .22))]; } if (!n) o.dec.push(on_([0, -1, 0], 'th', [[(x[0] + x[1]) / 2, y - r, r * .4], [(x[0] + x[1]) / 2, y - r, r * 1.5]], 1)); L.push(o); }); }
  // a step deck: 37' of lower deck at 3'6", 11' of upper deck at 5'
  function trailer(flat) {
    var L = [], i, dk = flat ? FLAT : STEP, a = [], b = [], y1 = flat ? NOSE : NECK; for (i = 1; i < 8; i++) a.push(face.tl(dk, -4.25 + i * 8.5 / 8, REAR, -4.25 + i * 8.5 / 8, y1, 'tf')); for (i = REAR + 1.5; i < y1 - .6; i += 2) a.push(face.r(4.25, i, i + .34, dk - .33, dk - .08, 'th'));
    [-3.9, -3.45, 3.15, 3.6].forEach(function (x) { a.push(face.b(REAR, x, x + .3, dk - .32, dk - .1, 'lt')); }); a.push(face.b(REAR, -.5, .5, dk - .32, dk - .1, 'th'));
    L.push(box(-4.25, 4.25, REAR, y1, dk - .42, dk, 'dk', a)); L.push(box(-1.9, -1.5, REAR + .6, y1, dk - 1.2, dk - .42, 'k'), box(1.5, 1.9, REAR + .6, y1, dk - 1.2, dk - .42, 'k'), box(-3.6, 3.6, REAR + .1, REAR + .3, 1.5, 1.85, 'k'), box(-2.6, -2.4, REAR + .1, REAR + .3, 1.85, dk - .42, 'k'), box(2.4, 2.6, REAR + .1, REAR + .3, 1.85, dk - .42, 'k'));
    i = flat ? 1.68 : 1.5; wheels(L, REAR + 4, i); wheels(L, REAR + 8.2, i);
    if (!flat) { for (i = 1; i < 8; i++) b.push(face.tl(FLAT, -4.25 + i * 8.5 / 8, NECK, -4.25 + i * 8.5 / 8, NOSE, 'tf')); for (i = NECK + .9; i < NOSE - .5; i += 2) b.push(face.r(4.25, i, i + .34, FLAT - .33, FLAT - .08, 'th')); L.push(box(-4.25, 4.25, NECK, NOSE, FLAT - .42, FLAT, 'dk', b), box(-4.25, 4.25, NECK, NECK + .3, STEP - .42, FLAT - .42, 'dk'), box(-1.9, 1.9, NECK + .3, NOSE - .3, 4.05, FLAT - .42, 'k')); }
    return L;
  }
  function tractor() { // the conventional of Heavy haul, given its width
    var L = [], q = function (y) { return FW + y; }, S = function (a) { return a.map(function (p) { return [q(p[0]), p[1]]; }); };
    L.push(box(-1.6, 1.6, q(-4.6), q(5.8), 3.1, 3.7, 'k'), box(-1.6, 1.6, q(5.8), q(20), 2.6, 3, 'k'), drum('z', 0, FW, 1.5, 3.7, 4, 'k')); wheels(L, q(-2.2), 1.68); wheels(L, q(2.2), 1.68); wheels(L, q(18.5), 1.68, 1);
    L.push(prism('x', S([[5.9, 3.7], [10.3, 3.7], [10.3, 13.1], [9.5, 13.4], [5.9, 13.4]]), -4, 4, 'm', [face.r(4, q(7.6), q(9.3), 10.2, 11.6, 'gl'), face.rl(4, q(6.3), 6, q(9.9), 6), face.rl(4, q(8.1), 3.7, q(8.1), 6)]));
    L.push(prism('x', S([[10.3, 3], [14.5, 3], [14.7, 9.1], [13.2, 12.4], [12.5, 12.8], [10.3, 12.8]]), -3.8, 3.8, 'm', [on_([1, 0, 0], 'gl', S([[11.2, 8.8], [13.7, 8.8], [12.8, 11.8], [11.2, 12]]).map(function (p) { return [3.8, p[0], p[1]]; })), on_([1, 0, 0], 'th', S([[10.7, 3.4], [14.1, 3.4], [14.1, 8.4], [10.7, 8.4]]).map(function (p) { return [3.8, p[0], p[1]]; }))]));
    L.push(prism('x', S([[14.7, 3.5], [16.1, 3.5], [16.8, 4.6], [18.5, 5], [20.2, 4.4], [20.8, 3], [22.1, 3], [21.6, 7.8], [20.7, 8.4], [14.7, 9.1]]), -3.1, 3.1, 'm', [face.rl(3.1, q(15.2), 8.4, q(20.4), 7.9)]));
    L.push(drum('y', 3.4, 2.1, .75, q(6.4), q(14), 'k'), drum('y', -3.4, 2.1, .75, q(6.4), q(14), 'k')); return L;
  }

  /* ---- one flat view of them. cam: turn and pitch in radians, scale, and the middle of the picture ---- */
  function view(yaw, pitch, s, ox, oy) { var c = Math.cos(yaw), n = Math.sin(yaw), a = Math.cos(pitch), b = Math.sin(pitch); return { d: [-n * a, c * a, -b], p: function (q) { return [ox + (q[0] * c + q[1] * n) * s, oy - (q[2] * a + (-q[0] * n + q[1] * c) * b) * s]; } }; }
  function rig(ax, lift, tilt) { var c = Math.cos(tilt), n = Math.sin(tilt); return { f: function (q) { var x = q[0] - ax, z = q[2] - PZ; return [ax + x * c + z * n, q[1], PZ + lift - x * n + z * c]; }, back: function (d) { return [d[0] * c - d[2] * n, d[1], d[0] * n + d[2] * c]; } }; }
  var still_ = { f: function (q) { return q; }, back: function (d) { return d; } };
  var dstr = function (p) { var s = '', i; for (i = 0; i < p.length; i++) s += (i ? 'L' : 'M') + r2(p[i][0]) + ' ' + r2(p[i][1]); return s; };
  var area = function (p) { var a = 0, i, n = p.length; for (i = 0; i < n; i++) { var q = p[(i + 1) % n]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return a; };
  function hull(p) { p = p.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var c = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, h = function (l) { var o = []; l.forEach(function (q) { while (o.length > 1 && c(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); }); o.pop(); return o; }; return h(p).concat(h(p.slice().reverse())); }
  function model(g, list, cls) {
    var els = list.map(function (o) { var e = mk('g', o.c + (cls ? ' ' + cls : ''), g), r = { g: e, p: {} }; (o.drum ? ['h', 'c'] : ['s', 'c2', 't', 'c']).forEach(function (k) { r.p[k] = mk('path', 'f-' + k, e); }); r.dec = o.dec.map(function (d) { return mk('path', d.c, e); }); return r; }), last = '';
    this.draw = function (V, T) {
      var d = T.back(V.d), pr = function (q) { return V.p(T.f(q)); }, n = list.length, i, j, k, bb = [];
      list.forEach(function (o, i) { var out = {}, E = els[i], all_ = [], add = function (k, p) { out[k] = (out[k] || '') + dstr(p) + 'Z'; p.forEach(function (q) { all_.push(q); }); };
        if (o.drum) { var A = ring(o, o.a).map(pr), B = ring(o, o.b).map(pr), ax = { x: 0, y: 1, z: 2 }[o.drum]; add('h', hull(A.concat(B))); if (Math.abs(d[ax]) > .03) add('c', d[ax] > 0 ? A : B); } else o.f.forEach(function (f) { var p = f[0].map(pr); if (area(p) < -.5) add(f[1], p); });
        for (var k in E.p) at(E.p[k], { d: out[k] || '' }); o.dec.forEach(function (q, j) { var s = q.n[0] * d[0] + q.n[1] * d[1] + q.n[2] * d[2]; at(E.dec[j], { d: s < -.04 ? dstr(q.p.map(pr)) + (q.o ? '' : 'Z') : '' }); });
        var b = [9e9, 9e9, -9e9, -9e9]; all_.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); bb.push(b); });
      // who stands in front of whom, from the boxes round them
      var deg = [], nxt = list.map(function () { return []; }); for (i = 0; i < n; i++) deg[i] = 0;
      for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) { var a = bb[i], b = bb[j]; if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) continue; var A = list[i], B = list[j], fi = 0, fj = 0; for (k = 0; k < 3; k++) { if (Math.abs(d[k]) < .001) continue; if (A.hi[k] <= B.lo[k] + .001) { if (d[k] > 0) fi = 1; else fj = 1; } else if (B.hi[k] <= A.lo[k] + .001) { if (d[k] > 0) fj = 1; else fi = 1; } } if (fi && !fj) { nxt[j].push(i); deg[i]++; } else if (fj && !fi) { nxt[i].push(j); deg[j]++; } }
      var far = list.map(function (o) { return [0, 1, 2].reduce(function (s, k) { return s + (o.lo[k] + o.hi[k]) / 2 * d[k]; }, 0); }), left = list.map(function (o, i) { return i; }), seq = []; while (left.length) { var best = -1; left.forEach(function (i, q) { if (best < 0 || deg[i] < deg[left[best]] || deg[i] === deg[left[best]] && far[i] > far[left[best]] + 1e-6) best = q; }); i = left.splice(best, 1)[0]; seq.push(i); nxt[i].forEach(function (j) { deg[j]--; }); }
      var now = seq.join(); if (now !== last) { last = now; seq.forEach(function (i) { g.appendChild(els[i].g); }); }
    };
  }
  // the part of the machine above a height, as solids of its own
  function above(list, z) { var o = []; list.forEach(function (s) { if (s.hi[2] <= z + .01) return; var a = Math.max(z, s.lo[2]); if (s.drum) o.push(s.drum === 'z' ? drum('z', s.u, s.v, s.r, a, s.b, 'ov') : drum(s.drum, s.u, s.v, s.r, s.a, s.b, 'ov')); else o.push(box(s.lo[0], s.hi[0], s.lo[1], s.hi[1], a, s.hi[2], 'ov')); }); return o; }

  /* ---- the chains: from the machine to the edge of the deck, in pairs. Three at the back, where 0.8 g forward has to be held ---- */
  var CH = [[[-4.02, -6, .3], [-4.25, -10.4, -.1]], [[4.02, -6, .3], [4.25, -10.4, -.1]], [[-4.02, 6, .3], [-4.25, 10.4, -.1]], [[4.02, 6, .3], [4.25, 10.4, -.1]], [[-2.2, -4.9, 5.7], [-4.25, -13.4, -.1]], [[1.4, -4.9, 5.7], [4.25, -13.4, -.1]]];
  var symbol = '<circle class="cgd" r="11"/><path class="cgq" d="M0 0V-11A11 11 0 0 1 11 0ZM0 0V11A11 11 0 0 1 -11 0Z"/><circle class="cgo" r="11"/>';
  var hookd = '<path class="h2" d="M-7 -44V-400M7 -44V-400M0 -44V-400"/><path class="hk" d="M-15 -44H15L18 -20L9 -8H-9L-18 -20Z"/><circle class="hkc" cy="-27" r="8.5"/><path class="hk" d="M-3.6 -8V0C-12 4 -14 15 -7 21C1 27 12 22 12 13L6.5 14.5C6 18 0 18.5 -2.6 15.5C-5.4 12 -2 7 3.6 5V-8Z"/>';

  /* ---- the held drawing. v runs 0 to 5, one unit a step, and everything shown is worked out from it, so it runs back the same way ---- */
  var RAD = PI / 180, U = 4.8; // bar to hook, feet
  function stage(svg, id) {
    var E = {}; svg.innerHTML = '<defs><clipPath id="' + id + 'c"><rect class="clp"/></clipPath></defs><g clip-path="url(#' + id + 'c)"><path class="gr road"/><g class="trk"/><g class="trl"/><g class="flt"/><path class="cn n2"/><g class="gho"/><g class="mch"/><g class="gov"/><path class="lim"/><path class="mid"/><path class="slg"/><path class="brr"/><path class="slu"/><g class="hoo">' + hookd + '</g><path class="plb"/><path class="cn n0"/><path class="cn n1"/><path class="cn n3"/><path class="cn n4"/><path class="cn n5"/><path class="d14"/><path class="aw"/><path class="ap"/><path class="rs"/><path class="oo"/><g class="cg">' + symbol + '</g></g>'
      + '<text class="lab t-mid"/><text class="lab t-cg"/><text class="dim t-14"/><text class="dim t-lim"/><text class="lab t-lms"/><text class="dim t-a"/><text class="lab t-as"/><text class="ovt t-b"/><text class="lab t-bs"/><text class="dim t-w"/><text class="dim t-p"/><text class="ovt t-o"/>';
    'road trk trl flt gho mch gov lim mid slg brr slu hoo plb n0 n1 n2 n3 n4 n5 d14 aw ap rs oo cg clp t-mid t-cg t-14 t-lim t-lms t-a t-as t-b t-bs t-w t-p t-o'.split(' ').forEach(function (k) { E[k] = $('.' + k, svg); });
    var P0 = press(), mch = new model(E.mch, P0), gho = new model(E.gho, P0), gov = new model(E.gov, above(P0, LEGAL - FLAT)), trl = new model(E.trl, trailer()), trk = new model(E.trk, tractor()), flt = new model(E.flt, trailer(1));
    // yaw, pitch, the lowest and highest foot shown, feet across on a phone and wide, the middle, and the room kept for words under and over it: phone, then wide
    var CAM = { hang: [27, 11, -1.3, 20.8, 15.2, 18, 0, 50, 0, 60, 0], pair: [0, 0, -.1, 14.6, 23.6, 29, 5.6, 56, 34, 78, 16], one: [0, 0, -.2, 13.2, 17, 20, 0, 6, 10, 10, 30], deck: [66, 21, -3.2, 16.6, 24.4, 34.6, -.6, 10, 0, 16, 0] };
    this.at = function (v, w, h, bleed, still) {
      var ph = w < 560, get = function (c) { var un = c[ph ? 7 : 9], ov = c[ph ? 8 : 10], s = Math.min(w / c[ph ? 4 : 5], (h - un - ov) / (c[3] - c[2])); return [c[0] * RAD, c[1] * RAD, c[6], (c[2] + c[3]) / 2 - (un - ov) / 2 / s, Math.log(s)]; }, C = get(CAM.hang), go = function (k, a, b) { var t = sm(a, b, v), n = get(CAM[k]); if (t > 0) C = C.map(function (q, i) { return mix(q, n[i], t); }); };
      go('pair', 2.02, 2.28); go('one', 3.02, 3.2); go('deck', 4.02, 4.36);
      var s = Math.exp(C[4]), V = view(C[0], C[1], s, w / 2 - C[2] * s, h / 2 + C[3] * s), full = w + (bleed || 0), pt = V.p, fs = ph ? 14 : 16;
      at(E.clp, { x: ph || still ? 0 : -10, y: still ? 0 : -8, width: full + 10, height: h + 8 });
      // the machine: lifted, tilted, brought level, set down
      var up = sm(.06, .5, v), ax = CGX * sm(1.08, 1.34, v), tilt = Math.atan((CGX - ax) / (PZ - CGZ)) * up, down = sm(2.26, 2.48, v), lift = mix(2.5 * up, STEP, sm(2.02, 2.26, v)) + 2.2 * sm(2.02, 2.26, v) * (1 - down), T = rig(ax, lift, tilt), gone = sm(2.52, 2.78, v), road = sm(2.06, 2.26, v);
      // hung, it is drawn round the hook; on the deck, round the deck. The two are the same place once it is level
      mch.draw(V, T); var f = function (q) { return pt(T.f(q)); };
      on(svg, 'tiny', s < 20); on(E.trk, 'x', 1);
      // the trailer waits under it, in the road's own feet
      if (op(E.trl, road)) trl.draw(V, still_); if (op(E.trk, sm(4.1, 4.36, v))) trk.draw(V, still_);
      var a = pt([-90, 0, 0]), b = pt([90, 0, 0]); at(E.road, { d: 'M' + r2(-60) + ' ' + r2(a[1]) + 'H' + r2(full + 60) }); op(E.road, v < 2.1 ? 0 : clip(1 - C[1] / .1) * road);
      // the lift
      var bar = [[ax, -4.7, PZ + lift], [ax, 4.7, PZ + lift]], yk = gone * 26, hang = function (q) { return pt([q[0], q[1], q[2] + yk]); }, hk = [ax, 0, PZ + lift + U], show = gone < .97;
      if (op(E.slg, 1 - sm(2.49, 2.54, v))) at(E.slg, { d: [-4.7, 4.7].map(function (y) { return LUG.map(function (x) { return dstr([f([x, y, 8.7]), pt([ax, y, PZ + lift])]); }).join(''); }).join('') });
      var A = hang(bar[0]), B = hang(bar[1]), K = hang(hk); if (op(E.brr, show ? 1 : 0)) at(E.brr, { d: dstr([A, B]) }); if (op(E.slu, show ? 1 : 0)) at(E.slu, { d: dstr([A, [K[0], K[1] - 2], B]) }); if (op(E.hoo, show ? 1 : 0)) at(E.hoo, { transform: 'translate(' + r2(K[0]) + ' ' + r2(K[1] - 14 * s / 30) + ') scale(' + r2(s / 30) + ')' });
      // the middle of the machine turns with it; the plumb line does not
      var hung = 1 - sm(2.02, 2.16, v), cg = f([CGX, 0, CGZ]), low = Math.max.apply(0, [[-4, -6], [4, -6], [-4, 6], [4, 6]].map(function (c) { return f([c[0], c[1], 0])[1]; })), py = low + (ph ? 10 : 14), ma = f([0, 0, 0]), mb = f([0, 0, TALL + 1]), mk_ = (py - ma[1]) / (ma[1] - mb[1]); ma = [ma[0] + (ma[0] - mb[0]) * mk_, py];
      op(E.mid, hung * sm(.2, .4, v)); at(E.mid, { d: dstr([ma, mb]) }); op(E.plb, hung * up); at(E.plb, { d: 'M' + r2(cg[0]) + ' ' + r2(pt([ax, 0, PZ + lift])[1]) + 'V' + r2(py) });
      var see = hung * sm(.16, .36, v) + sm(3.12, 3.2, v) * (1 - sm(4.02, 4.14, v)); op(E.cg, see); at(E.cg, { transform: 'translate(' + r2(cg[0]) + ' ' + r2(cg[1]) + ') scale(' + (ph ? .95 : 1.15) + ')' });
      // each line is named at its foot; 14" lies between the two feet once it is level
      var lev = sm(1.33, 1.41, v) * hung, ty = py + fs * 1.15, nm = hung * sm(.4, .52, v), by = py + fs * 1.55 + 4; op(E.d14, lev); at(E.d14, { d: 'M' + r2(ma[0]) + ' ' + r2(by) + 'v12m0 -6H' + r2(cg[0]) + 'm0 -6v12' });
      op(E['t-14'], lev); put(E['t-14'], '14"'); at(E['t-14'], { x: cg[0] + 10, y: by + 6 + fs * .4, 'font-size': fs + 4 });
      op(E['t-mid'], nm); put(E['t-mid'], ph ? 'Middle' : 'Middle of the machine'); at(E['t-mid'], { x: Math.min(ma[0], cg[0] - 4) - 2, y: ty, 'font-size': fs }); op(E['t-cg'], nm); put(E['t-cg'], 'Balance point'); at(E['t-cg'], { x: cg[0] + 4, y: ty, 'font-size': fs });

      // two trucks, two heights
      var two = sm(2.4, 2.5, v) * (1 - sm(3.02, 3.12, v)), OX = ph ? 11.2 : 12.2, G = { f: function (q) { return [q[0] + OX, q[1], q[2] + FLAT]; }, back: still_.back }, D = { f: function (q) { return [q[0] + OX, q[1], q[2]]; }, back: still_.back };
      op(E.gho, two); op(E.gov, two); if (op(E.flt, two)) { flt.draw(V, D); gho.draw(V, G); gov.draw(V, G); }
      var ly = pt([0, 0, LEGAL])[1], lim = sm(2.26, 2.36, v) * (1 - sm(3.02, 3.12, v)), l0 = pt([ph ? -5.6 : -8.6, 0, 0])[0], l1 = pt([OX + 4.9, 0, 0])[0]; op(E.lim, lim); at(E.lim, { d: 'M' + r2(l0) + ' ' + r2(ly) + 'H' + r2(l1) });
      op(E['t-lim'], lim * sm(2.54, 2.6, v)); op(E['t-lms'], lim * (ph ? 0 : 1)); put(E['t-lim'], ph ? '13\'6" limit in many states' : '13\'6"'); put(E['t-lms'], 'Many states'); at(E['t-lim'], ph ? { x: l0, y: ly - 30, 'font-size': fs } : { x: l0, y: ly - 9, 'font-size': fs + 2 }); at(E['t-lms'], { x: l0, y: ly + 22, 'font-size': fs });
      var gy = pt([0, 0, 0])[1] + fs * 1.5 + 3, put2 = function (k, x, big, sub, o) { op(E['t-' + k], o); op(E['t-' + k + 's'], o); put(E['t-' + k], big); put(E['t-' + k + 's'], sub); at(E['t-' + k], { x: x, y: gy + (ph ? 4 : 8), 'font-size': fs + (ph ? 8 : 14) }); at(E['t-' + k + 's'], { x: x, y: gy + fs * 1.35 + (ph ? 4 : 10), 'font-size': fs }); };
      put2('a', pt([0, 0, 0])[0], '13\'0"', 'Step deck', sm(2.47, 2.52, v) * (1 - sm(3.02, 3.1, v))); put2('b', pt([OX, 0, 0])[0], '14\'6"', 'Flatbed', two);

      // the push to the side: weight down, half of it sideways, and where the two together land
      var pu = sm(3.18, 3.34, v), of = 1 - sm(4.02, 4.12, v), Lw = 3.4, dk = pt([0, 0, STEP])[1], w1 = [cg[0], cg[1] + Lw * s * pu], p1 = [cg[0] + Lw / 2 * s * pu, cg[1]], tipx = CGX + CGZ / 2, tp = pt([tipx, 0, STEP]), k = sm(3.32, 3.44, v), hd = function (x, y, dx, dy, q) { return 'M' + r2(x) + ' ' + r2(y) + 'L' + r2(x - dx * q - dy * q * .5) + ' ' + r2(y - dy * q + dx * q * .5) + 'L' + r2(x - dx * q + dy * q * .5) + ' ' + r2(y - dy * q - dx * q * .5) + 'Z'; }, q = ph ? 9 : 12;
      var fo = v > 3.16 ? of : 0; op(E.aw, fo); op(E.ap, fo); at(E.aw, { d: 'M' + r2(cg[0]) + ' ' + r2(cg[1] + 13) + 'V' + r2(w1[1] - q) + hd(w1[0], w1[1], 0, 1, q) }); var far = pt([4.6, 0, 0])[0], out = mix(cg[0] + 14, far + (ph ? 44 : 80), pu); at(E.ap, { d: 'M' + r2(cg[0] + 13) + ' ' + r2(cg[1]) + 'H' + r2(out - q) + hd(out, cg[1], 1, 0, q) });
      op(E.rs, fo * sm(3.31, 3.34, v)); at(E.rs, { d: 'M' + r2(cg[0]) + ' ' + r2(cg[1]) + 'L' + r2(mix(cg[0], tp[0], k)) + ' ' + r2(mix(cg[1], tp[1], k)) }); var hit = fo * sm(3.42, 3.47, v); op(E.oo, hit); var ft = pt([4, 0, STEP]); at(E.oo, { d: 'M' + r2(tp[0]) + ' ' + r2(tp[1]) + 'm-5.5 0a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0' });
      op(E['t-p'], fo * sm(3.26, 3.34, v)); put(E['t-p'], '15,000 lb'); at(E['t-p'], { x: ph ? far + 4 : far + 10, y: cg[1] - 12, 'font-size': fs + (ph ? 1 : 4) }); op(E['t-w'], fo * sm(3.26, 3.34, v)); put(E['t-w'], '30,000 lb'); at(E['t-w'], { x: cg[0] - 12, y: w1[1] - 4, 'font-size': fs + (ph ? 1 : 4) });
      op(E['t-o'], hit); put(E['t-o'], 'Past its feet'); at(E['t-o'], { x: tp[0] + 13, y: tp[1] - 8, 'font-size': fs + (ph ? 0 : 2) });

      // the chains, in pairs
      var t = [4.36, 4.36, 4.42, 4.42, 4.64, 4.64].map(function (q) { return sm(q, q + .07, v); }), n = 0; CH.forEach(function (c, i) { if (t[i] > .95) n++; var e = E['n' + i], a = pt([c[0][0], c[0][1], c[0][2] + STEP]), b = pt([c[1][0], c[1][1], c[1][2] + STEP]); if (op(e, t[i] > .02 ? 1 : 0)) at(e, { d: dstr([a, [mix(a[0], b[0], t[i]), mix(a[1], b[1], t[i])]]) }); });
      return { tilt: Math.round(tilt / RAD), top: v > 2.47 ? "13'0\"" : "9'6\"", on: v > 2.47, wll: n * WLL / 2 };
    };
  }

  /* ---- what touches the finish: one machine, four skins, one deck ---- */
  function skins(svg, w, h) {
    var s = h / 13.9, k = svg.getAttribute('data-k'), T = still_, p0 = press(), W;
    var g = mk('g', '', svg), i; W = view(58 * RAD, 15 * RAD, s, w / 2, h * .86); var P = W.p, line = function (a, c) { mk('path', c, g).setAttribute('d', a.map(function (q) { return dstr(q.map(P)); }).join('')); };
    var bed = box(-4.25, 4.25, -60, 60, -.42, 0, 'dk', [1, 2, 3, 4, 5, 6, 7].map(function (i) { return face.tl(0, -4.25 + i * 8.5 / 8, -60, -4.25 + i * 8.5 / 8, 60, 'tf'); }).concat(Array.apply(0, Array(56)).map(function (_, i) { return face.r(4.25, -56 + i * 2, -55.66 + i * 2, -.33, -.08, 'th'); }))); new model(mk('g', '', g), [bed]).draw(W, T);
    if (k === 'crate') {
      var B = [-4.1, 4.1, -6.1, 6.1, 0, 9.8], d = []; for (i = 1; i < 12; i++) { d.push(face.bl(B[2], B[0], i * 9.8 / 12, B[1], i * 9.8 / 12, 'tf'), face.rl(B[1], B[2], i * 9.8 / 12, B[3], i * 9.8 / 12, 'tf')); } for (i = 1; i < 10; i++) d.push(face.tl(B[5], B[0] + i * .82, B[2], B[0] + i * .82, B[3], 'tf'));
      [[-6.1, -5.6], [-2.9, -2.4], [2.4, 2.9], [5.6, 6.1]].forEach(function (y) { d.push(face.r(4.1, y[0], y[1], 0, 9.8, 'cle')); }); [[0, .6], [9.2, 9.8]].forEach(function (z) { d.push(face.r(4.1, -6.1, 6.1, z[0], z[1], 'cle'), face.b(-6.1, -4.1, 4.1, z[0], z[1], 'cle')); }); [[-4.1, -3.6], [-.25, .25], [3.6, 4.1]].forEach(function (x) { d.push(face.b(-6.1, x[0], x[1], 0, 9.8, 'cle')); });
      new model(mk('g', '', g), [box(B[0], B[1], B[2], B[3], B[4], B[5], 'wdn', d)]).draw(W, T);
    } else {
      if (k === 'cones') line([-9, -4.5, 0, 4.5, 9].map(function (y) { return [[-4.25, y, 0], [-4.25, y, 7.7]]; }), 'th');
      new model(mk('g', k === 'wrap' ? 'under' : '', g), p0).draw(W, T);
      if (k === 'wrap') { var pts = []; p0.forEach(function (q) { if (q.drum) { ring(q, q.a).concat(ring(q, q.b)).forEach(function (r) { pts.push(P(r)); }); } else q.f.forEach(function (f) { f[0].forEach(function (r) { pts.push(P(r)); }); }); }); mk('path', 'film', g).setAttribute('d', dstr(hull(pts)) + 'Z');
        line([[[-2.7, -4.9, 7.4], [-4, -3.8, 6.4], [-4, -6, .5]], [[-1.4, -4.9, 8.5], [2.6, -4.7, 9.4], [4, -6, .4]], [[2.6, -4.7, 9.4], [2.6, 4.7, 9.4], [4, 6, .4]], [[2.7, -6, 5], [4, -6, .4]], [[2.6, -4.7, 9.4], [2.5, -6, 6.6], [3.2, -6, 3]]], 'fold2'); }
      if (k === 'cones') { var c, posts = [-9, -4.5, 0, 4.5, 9]; line(posts.map(function (y) { return [[4.25, y, 0], [4.25, y, 7.7], [3.9, y, 8], [-3.9, y, 8], [-4.25, y, 7.7]]; }), 'bow'); line([[[4.25, -60, 7.7], [4.25, 60, 7.7]], [[-3.9, -60, 8], [-3.9, 60, 8]], [[3.9, -60, 8], [3.9, 60, 8]]], 'bow');
        c = mk('path', 'cov2', g); c.setAttribute('d', dstr([[4.25, 9, 0], [4.25, 60, 0], [4.25, 60, 7.7], [3.9, 60, 8], [-3.9, 60, 8], [-3.9, 9, 8], [3.9, 9, 8], [4.25, 9, 7.7]].map(P)) + 'Z'); line([10.6, 12.4, 14.2, 16, 17.8].map(function (y) { return [[4.25, y, 0], [4.25, y, 7.7], [3.9, y, 8], [-3.9, y, 8]]; }), 'th'); new model(mk('g', '', g), above(p0, 8)).draw(W, T); }
    }
  }

  if (window.__bake) { window.LM = { stage: stage, skins: skins }; return; }
  var still = matchMedia('(prefers-reduced-motion:reduce)'), low = matchMedia('(max-height:599px)'); if (still.matches || low.matches) return;

  /* ---- motion ---- */
  var head = doc.querySelector('.hd'), stg = $('.stg'), big = $('#ld-live'), steps = all('.gst>li'), num = all('.num dd'), nam = all('.num dt'), marks = all('[data-q]'), D, V = null, Y = null, due = 0, size = {};
  all('.fin', stg).forEach(function (e) { e.remove(); }); m.classList.add('mo'); D = new stage(big, 'ld-live');
  function lay() { m.style.setProperty('--hs', head.offsetHeight + 'px'); size = { w: big.clientWidth || big.parentNode.clientWidth, h: big.clientHeight }; big.setAttribute('viewBox', '0 0 ' + size.w + ' ' + size.h); }
  function zoom() { return big.getBoundingClientRect().width / size.w || 1; }
  function frame() {
    due = 0; var vh = innerHeight, y0 = scrollY, tb = stg.getBoundingClientRect(), box = big.getBoundingClientRect(), Z = box.width / size.w || 1, hs = head.getBoundingClientRect().height;
    // which step is being read: each one's words wait at the same place, and its drawing runs while they do
    var under = innerWidth < 900, line = under ? tb.top + tb.height + 18 * Z : hs + (vh - hs) * .3, lead = vh * (under ? .13 : .3), t = steps.map(function (e) { return e.getBoundingClientRect(); }), v = 0, i; for (i = 0; i < t.length; i++) if (line + lead >= t[i].top) v = i + clip((line + lead - t[i].top) / t[i].height);
    var want = y0 + vh * .66, left = doc.documentElement.scrollHeight - vh - y0; if (left < vh * .33) want += (vh * .33 - left) * .6;
    if (V === null || Math.abs(v - V) > 2.5) V = v; else V += (v - V) * .17; if (Math.abs(v - V) < .0008) V = v; if (Y === null || Math.abs(want - Y) > vh * 2.5) Y = want; else Y += (want - Y) * .17; if (Math.abs(want - Y) < .4) Y = want;
    if (tb.bottom > -vh && tb.top < vh * 1.5) {
      var o = D.at(V, size.w, size.h, Math.max(0, (innerWidth - box.right) / Z)); put(num[0], o.tilt + '\u00b0'); put(num[1], o.top); put(nam[1], o.on ? 'Tall, on the trailer' : 'Tall, on its own'); put(num[2], o.wll.toLocaleString('en-US')); steps.forEach(function (e, j) { on(e, 'on', Math.floor(Math.min(4.99, v)) === j); });
    }
    marks.forEach(function (e) { var b = e.getBoundingClientRect(), n = clip((Y - y0 - b.top) / b.height); css(e, '--q', n); });
    if (V !== v || Y !== want) ask();
  }
  function ask() { if (!due) due = requestAnimationFrame(frame); }
  lay(); frame(); addEventListener('scroll', ask, { passive: true }); addEventListener('load', function () { lay(); ask(); }); addEventListener('resize', function () { lay(); ask(); }); if (doc.fonts) doc.fonts.ready.then(function () { lay(); ask(); });
  // by keyboard: the held drawing would cover a step's link, so go to the place where that step's words wait
  m.addEventListener('focusin', function (e) {
    var li = e.target.closest('.gst>li'), b, r, top; if (!li || !e.target.matches(':focus-visible')) return;
    r = e.target.getBoundingClientRect(); b = li.getBoundingClientRect(); top = innerWidth < 900 ? stg.getBoundingClientRect().bottom : head.getBoundingClientRect().bottom;
    if (r.top >= top && r.bottom <= innerHeight && li.classList.contains('on')) return;
    var Z = zoom(), at = parseFloat(getComputedStyle(li.firstElementChild).top) * Z; scrollTo({ top: scrollY + b.top - at + Math.max(0, b.height - li.firstElementChild.getBoundingClientRect().height) * .5, behavior: 'instant' });
  });
  // asked for less motion, or turned a phone on its side, part way through: start again with the finished page
  [still, low].forEach(function (x) { if (x.addEventListener) x.addEventListener('change', function () { if (x.matches) location.reload(); }); });
})();
