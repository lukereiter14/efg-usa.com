// Lumber: writes the finished drawings and the map into lumber-freight.html, between <!--d:name--> and <!--/d-->. The page has no script of its own.
// One sample load on a 48' flatbed, seen from the open end of the stack and drawn in feet: twelve bundles, two wide, three high, two long. A bundle is 13 boards by 16, each 3 1/2" by 1 1/2", 16' long: 45 1/2" wide, 24" high. Every tier sits on 3 1/2" spacers, so three tiers stand 82 1/2", 6'10 1/2".
// The load is 32' long, not 48', because three tiers of framing lumber the whole length of the deck would be over the weight. The half at the back is left open so the stack can be seen; the half at the front is tarped.
// Run after a change:  node tools/make-lead-lumber.js            node tools/make-lead-lumber.js --check  (exits 1 if the page is behind)
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), json = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const clip = n => n < 0 ? 0 : n > 1 ? 1 : n, mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clip(t); return t * t * (3 - 2 * t); }, r3 = n => Math.round(n * 1000) / 1000;

/* ---- the pieces. x to the right, y away from you, z up from the road, all in feet. y 0 is the end of the stack ---- */
var P = function (d, c, x) { return '<path class="' + c + '" d="' + d + '"' + (x || '') + '/>'; }, B = function (x, y, w, h, c, r) { return '<rect class="' + c + '" x="' + r3(x) + '" y="' + r3(y) + '" width="' + r3(w) + '" height="' + r3(h) + '"' + (r ? ' rx="' + r + '"' : '') + '/>'; }, G = function (id, s, x) { return '<g' + (id ? ' class="' + id + '"' : '') + (x || '') + '>' + s + '</g>'; };
var IN = 1 / 12, BW = 13 * 3.5 * IN, BH = 16 * 1.5 * IN, BL = 16, SP = 3.5 * IN, DECK = 5, W2 = 4.25, TAIL = -8, NOSE = 40, KP = 37, TOP = DECK + 3 * (SP + BH);
var zb = function (t) { return DECK + t * (SP + BH); };          // where a tier's spacers stand
// the board ends of one bundle: 208 of them in four quiet tones, so no two bundles need drawing twice
// its colors are written on it, because it is copied with <use>, which page styles do not reach. Units inside are inches
function ends() {
  var c = ['#8794A0', '#9BA7B1', '#AEB9C1', '#74828E'], t = ['', '', '', ''], i, j, n = 7, d = '', w = 13 * 3.5, h = 24; for (j = 0; j < 16; j++) for (i = 0; i < 13; i++) { n = (n * 1103 + 377) % 9973; t[n % 4] += 'M' + i * 3.5 + ' ' + -j * 1.5 + 'h3.5v-1.5h-3.5z'; }
  for (i = 1; i < 13; i++) d += 'M' + i * 3.5 + ' 0v-24'; for (j = 1; j < 16; j++) d += 'M0 ' + -j * 1.5 + 'h' + w;
  return '<g transform="scale(' + (1 / 12).toFixed(5) + ')">' + t.map(function (p, k) { return '<path fill="' + c[k] + '" d="' + p + '"/>'; }).join('') + '<path fill="none" stroke="#1B2126" stroke-width=".22" d="' + d + '"/><path fill="none" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke" d="M0 0h' + w + 'v-' + h + 'h-' + w + 'z"/></g>'; }

/* ---- the picture from one place: the eye stands at x cx, cz up, D behind the end of the stack ---- */
function eye(cx, cz, D) {
  var p = function (x, y, z) { var s = D / (D + y); return [cx + (x - cx) * s, -(cz + (z - cz) * s)]; }, L = function (a, z) { return a.map(function (q, i) { var o = p(q[0], q[1], q[2]); return (i ? 'L' : 'M') + r3(o[0]) + ' ' + r3(o[1]); }).join('') + (z ? 'Z' : ''); };
  function hull(a) { a = a.map(function (q) { return p(q[0], q[1], q[2]); }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var c = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, h = function (l) { var o = []; l.forEach(function (q) { while (o.length > 1 && c(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); }); o.pop(); return o; }; return 'M' + h(a).concat(h(a.slice().reverse())).map(function (q) { return r3(q[0]) + ' ' + r3(q[1]); }).join('L') + 'Z'; }
  var ring = function (x, y, z, r) { var o = [], i; for (i = 0; i < 40; i++) o.push([x, y + r * Math.cos(i * Math.PI / 20), z + r * Math.sin(i * Math.PI / 20)]); return o; };
  // a box: its outline filled, then the faces you can see, the near end last
  function box(x0, x1, y0, y1, z0, z1, c, c2) { var s = P(hull([[x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0], [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1]]), c2 || c); if (cx > x1) s += P(L([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], 1), c2 || c); if (cz > z1) s += P(L([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 1), c2 || c); return s + P(L([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 1), c); }
  function wheel(x0, x1, y, r) { var s = P(hull(ring(x0, y, r, r).concat(ring(x1, y, r, r))), 'ty'), i, o = []; s += P(L(ring(x1, y, r, r), 1), 'ty') + P(L(ring(x1, y, r, r * .6), 1), 'ri') + P(L(ring(x1, y, r, r * .22), 1), 'ri'); for (i = 0; i < 8; i++) { o = ring(x1, y, r, r * .42)[i * 5]; s += P(L([o, o]), 'nut'); } return s; }
  function flat(x, a, c) { return P(L(a.map(function (q) { return [x, KP + q[0], q[1]]; }), 1), c); }
  // the tractor, from behind: hood, cab, sleeper, then the frame and the drive wheels
  function tractor() {
    var s = '', X = 4.1, a = function (l, x) { return l.map(function (q) { return [x, KP + q[0], q[1]]; }); }, hood = [[22.1, 2.2], [22.1, 4], [21.5, 7.8], [20.7, 8.4], [14.7, 9.1], [14.5, 3]], cab = [[14.7, 9.1], [13.2, 12.4], [12.5, 12.8], [10.3, 12.8], [10.3, 2.6], [14.5, 2.6]], slp = [[10.3, 2.6], [10.3, 13.1], [9.5, 13.4], [5.9, 13.4], [5.9, 2.6]];
    s += wheel(2.9, 3.9, KP + 18.5, 1.7) + P(hull(a(hood, -3.6).concat(a(hood, 3.6))), 'bd') + flat(3.6, hood, 'bd') + wheel(2.95, 3.95, KP + 18.5, 1.7) + P(hull(a(cab, -X).concat(a(cab, X))), 'bd') + flat(X, cab, 'bd') + flat(X, [[13.9, 9.2], [12.8, 11.8], [12.4, 12], [11.2, 12], [11.2, 8.8], [13.7, 8.8]], 'gl') + flat(X, [[14.1, 8.4], [14.1, 3], [10.8, 3], [10.8, 8.4]], 'th');
    s += box(X + .1, X + .35, KP + 14.1, KP + 14.4, 9.4, 11.3, 'tk') + P(hull(a(slp, -X).concat(a(slp, X))), 'bd') + flat(X, slp, 'bd') + flat(X, [[9.4, 10.4], [7.8, 10.4], [7.8, 11.6], [9.4, 11.6]], 'gl') + flat(X, [[6.3, 6], [9.9, 6]], 'th') + P(L([[-X, KP + 5.9, 2.6], [X, KP + 5.9, 2.6], [X, KP + 5.9, 13.4], [-X, KP + 5.9, 13.4]], 1), 'bd') + P(L([[-3.6, KP + 5.9, 12.6], [3.6, KP + 5.9, 12.6], [3.6, KP + 5.9, 5], [-3.6, KP + 5.9, 5]], 1), 'th');
    s += box(3.3, X, KP + 6.4, KP + 10, 1.3, 2.6, 'tk') + box(3.2, 3.7, KP + 5.1, KP + 5.6, 2.8, 13.6, 'tk') + box(-3.7, -3.2, KP + 5.1, KP + 5.6, 2.8, 13.6, 'tk') + box(-1.5, 1.5, KP - 4.6, KP + 6, 3.3, 4.1, 'de'); [2.2, -2.2].forEach(function (y) { s += wheel(-4.1, -2.2, KP + y, 1.68) + wheel(2.2, 4.1, KP + y, 1.68); }); return s; }
  // the flatbed: 48' of deck, two axles at 4' and 8.2' from its tail
  function flatbed() {
    var s = box(-1.8, -1.4, TAIL + 1, NOSE - 6, 3.1, 4.3, 'de') + box(1.4, 1.8, TAIL + 1, NOSE - 6, 3.1, 4.3, 'de'), i, d = '', q = '', e = '';
    s += box(2.6, 2.95, KP - 9.6, KP - 9.2, .7, 4.2, 'tk') + box(2.3, 3.25, KP - 9.9, KP - 8.9, .5, .7, 'tk') + P(L([[2.8, KP - 9.4, 1.6], [1.6, KP - 4, 3.2]]), 'h2');
    [TAIL + 8.2, TAIL + 4].forEach(function (y) { s += wheel(-4.1, -2.2, y, 1.68) + box(-2.2, 2.2, y - .2, y + .2, 1.5, 1.9, 'tk') + wheel(2.2, 4.1, y, 1.68); });
    s += box(-3.3, -3.1, TAIL + .1, TAIL + .3, 1.7, 4.2, 'tk') + box(3.1, 3.3, TAIL + .1, TAIL + .3, 1.7, 4.2, 'tk') + box(-3.9, 3.9, TAIL, TAIL + .3, 1.5, 1.85, 'de');
    for (i = 1; i < 8; i++) d += L([[-W2 + i * 8.5 / 8, TAIL, DECK], [-W2 + i * 8.5 / 8, NOSE, DECK]]); for (i = TAIL + 2; i < NOSE; i += 2) q += L([[W2, i, 4.86], [W2, i, 4.5], [W2, i + .34, 4.5], [W2, i + .34, 4.86]]); for (i = TAIL + 4; i < NOSE; i += 4) e += L([[-W2, i, DECK], [W2, i, DECK]]);
    s += P(L([[-W2, TAIL, DECK], [W2, TAIL, DECK], [W2, NOSE, DECK], [-W2, NOSE, DECK]], 1), 'dk') + P(e, 'tf') + P(d, 'th') + P(L([[W2, TAIL, DECK], [W2, NOSE, DECK], [W2, NOSE, 4.3], [W2, TAIL, 4.3]], 1), 'de') + P(q, 'th') + P(L([[-W2, TAIL, DECK], [W2, TAIL, DECK], [W2, TAIL, 4.15], [-W2, TAIL, 4.15]], 1), 'de');
    [-3.9, -3.35, 2.75, 3.3].forEach(function (x) { s += P(L([[x, TAIL, 4.75], [x + .4, TAIL, 4.75], [x + .4, TAIL, 4.4], [x, TAIL, 4.4]], 1), 'lp'); }); return s + P(L([[-.5, TAIL, 4.58], [.5, TAIL, 4.58]]), 'h2'); }
  var road = function () { return P(L([[-6, -20, 0], [-6, 900, 0]]) + L([[6, -20, 0], [6, 900, 0]]), 'gr'); };
  // three spacers across the deck under one pair of bundles
  function spacers(y, t, dx) { var z = zb(t), s = ''; [14.7, 7.8, .7].forEach(function (o) { s += box(-BW + dx, BW + dx, y + o, y + o + SP, z, z + SP, 'wd', 'wd2'); }); return s; }
  // one bundle: the side you see, its courses, the bands round it. Its board ends go on top as one shape
  function side(x, y, z) { var i, d = '', X = x + BW, y1 = y + BL, s = P(hull([[x, y, z], [X, y, z], [x, y1, z], [X, y1, z], [x, y, z + BH], [X, y, z + BH], [x, y1, z + BH], [X, y1, z + BH]]), 'sd'); for (i = 1; i < 16; i++) d += L([[X, y, z + i * BH / 16], [X, y1, z + i * BH / 16]]);
    if (cx > X) s += P(L([[X, y, z], [X, y1, z], [X, y1, z + BH], [X, y, z + BH]], 1), 'sd') + P(d, 'co'); if (cz > z + BH) { for (d = '', i = 1; i < 13; i++) d += L([[x + i * BW / 13, y, z + BH], [x + i * BW / 13, y1, z + BH]]); s += P(L([[x, y, z + BH], [X, y, z + BH], [X, y1, z + BH], [x, y1, z + BH]], 1), 'tp') + P(d, 'co'); }
    return s + P([2.6, 8, 13.4].map(function (o) { return (cz > z + BH ? L([[x, y + o, z + BH], [X, y + o, z + BH]]) : '') + L([[X, y + o, z + BH], [X, y + o, z]]); }).join(''), 'bn'); }
  // straps over the tier whose top is at z, down to the rub rail. n runs 0 to 1 as they go on
  function straps(y, z, off, n) { return P(off.map(function (o, i) { var k = clip(n * 1.6 - i * .3), a = [[-BW, y + o, z + .03], [BW + .03, y + o, z + .03], [W2 + .04, y + o, 4.75]], f = Math.min(1, k * 2), g = clip(k * 2 - 1); if (!k) return ''; if (z > cz) return L([a[1], [mix(a[1][0], a[2][0], k), y + o, mix(a[1][2], a[2][2], k)]]); return L([a[0], [mix(-BW, BW + .03, f), y + o, z + .03]].concat(g ? [[mix(a[1][0], a[2][0], g), y + o, mix(a[1][2], a[2][2], g)]] : [])); }).join(''), 'st'); }
  // one tarp over 16' of load. n runs 0 to 1: the edge drops, far end first; then the flap on the end; then the cords to the rail
  function tarp(y0, y1, n, flap, cord) { if (n <= 0) return ''; var X = BW + .09, zt = TOP + .06, hem = 5.55, i, N = 26, lo = [], s = '', d = '', q = '', r = '', at = function (y) { var k = ease(n * 1.7 - (y1 - y) / (y1 - y0) * .7); return mix(zt - .12, hem, k) + Math.sin(y * 2.1) * .42 * k * (1 - k) + Math.abs(Math.sin((y - y0) * Math.PI / 2)) * .1 * k; };
    for (i = 0; i <= N; i++) { var y = mix(y0, y1, i / N); lo.push([X, y, at(y)]); } s = P(L([[X, y0, zt]].concat(lo, [[X, y1, zt]]), 1), 'tn');
    for (i = y0 + 4; i < y1; i += 4) d += L([[X, i, zt], [X, i, at(i)]]); lo.forEach(function (a) { q += (q ? 'L' : 'M') + p(a[0], a[1], Math.max(a[2], 8.6)).map(r3).join(' '); }); s += P(d, 'fo') + P(at(y0 + 8) < 8.6 ? q : '', 'fo');
    if (flap > 0) { var f = ease(flap), h = mix(zt - .12, hem, f), Y = y0 - .09, w = (zt - h) / (zt - hem) * 1.5; s += P(L([[-X, Y, zt], [X, Y, zt], [X, Y, h], [-X, Y, h]], 1), 'tr') + P(L([[-X, Y, zt], [-X + w, Y, h]]) + L([[X, Y, zt], [X - w, Y, h]]), 'fl') + (h < 8.6 ? P(L([[-X, Y, 8.6], [X, Y, 8.6]]), 'fo') : ''); }
    if (cord > 0) { for (i = y0 + 1; i < y1; i += 2) r += L([[X, i, hem + .1], [W2, i + (i % 4 < 2 ? .5 : -.5), mix(hem, 4.75, cord)]]); if (flap > 0) [-3, -1.5, 0, 1.5, 3].forEach(function (x) { r += L([[x, y0 - .09, hem], [x, y0 - .3, mix(hem, DECK, cord)]]); }); s += P(r, 'cd'); } return s; }
  return { p: p, L: L, box: box, tractor: tractor, flatbed: flatbed, road: road, spacers: spacers, side: side, straps: straps, tarp: tarp };
}

/* ---- the one drawing, finished: both halves strapped over the middle tier and the top, the front half tarped ---- */
function tag(n, x, y, r, k) { return '<g class="tag"><path class="ld1" d="M' + r3(k[0]) + ' ' + r3(k[1]) + 'L' + r3(x) + ' ' + r3(y) + '"/>' + (k[2] ? '' : '<circle class="dot" cx="' + r3(k[0]) + '" cy="' + r3(k[1]) + '" r="' + r3(r * .2) + '"/>') + '<circle class="tg" cx="' + r3(x) + '" cy="' + r3(y) + '" r="' + r + '"/><text x="' + r3(x) + '" y="' + r3(y + r * .36) + '" font-size="' + r3(r * 1.1) + '">' + n + '</text></g>'; }
function load(cls, o) {
  var V = eye(o.eye, 10, 34), s = G('', V.road()) + V.tractor() + V.flatbed(), p, t, S = o.s, X = function (q) { return (q[0] - o.x) * S; }, Y = function (q) { return (q[1] + o.z) * S; };
  for (p = 1; p >= 0; p--) { for (t = 0; t < 3; t++) { s += V.spacers(p * BL, t, 0); [-BW, 0].forEach(function (x) { var y = p * BL, z = zb(t) + SP, a = V.p(x, y, z), k = V.p(x + 1, y, z)[0] - a[0]; s += V.side(x, y, z) + (p ? '' : '<use href="#ld-end" transform="translate(' + r3(a[0]) + ' ' + r3(a[1]) + ') scale(' + r3(k) + ')"/>'); }); if (t) s += V.straps(p * BL, t === 1 ? zb(2) : TOP, t === 1 ? [4.6, 9.6, 15] : [3.2, 8.2, 12.6], 1); } if (p) s += V.tarp(BL, 2 * BL, 1, 0, 1); }
  var at = function (x, y, z) { var q = V.p(x, y, z); return [X(q), Y(q)]; };
  return '<svg class="fin ' + cls + '" viewBox="0 0 ' + o.w + ' ' + o.h + '" role="img" aria-label="A flatbed seen from behind with three tiers of lumber bundles, two side by side. The back half shows the board ends, the spacers and the straps. The front half is under a tarp. The numbers match the four rows with this drawing."><g class="' + (S < 26 ? 'far' : '') + '" transform="scale(' + S + ') translate(' + -o.x + ' ' + o.z + ')">' + s + '</g>' + o.tags.map(function (g, i) { var k = at.apply(null, g[0]); return tag(i + 1, k[0] + g[1], k[1] + g[2], o.r, k); }).join('') + '</svg>';
}
var LOADS = {
  w: { eye: 19, s: 44, x: -13.4, z: 12.85, w: 1240, h: 634, r: 17, tags: [[[0, 0, TOP - .5], 0, -46], [[-BW + .2, 0, zb(1) + SP / 2], -62, 0], [[BW, 4.6, zb(1) + 1.2], 0, 0], [[BW, 24, 9.4], 0, 0]] },
  t: { eye: 13, s: 22, x: -7, z: 13.4, w: 393, h: 330, r: 13, tags: [[[0, 0, TOP - .5], 0, -29], [[-BW + .2, 0, zb(1) + SP / 2], -34, 0], [[BW, 4.6, zb(1) + 1.2], 0, 0], [[BW, 24, 9.4], 0, 0]] }
};

/* ---- three covers, from behind, at one scale. x 0 is the middle of the truck, up is minus ---- */
function rear() { var s = '', i; s += [-4.1, -3.1, 2.2, 3.2].map(function (x) { return B(x, -3.36, .9, 3.36, 'ty', .15); }).join('') + B(-2.2, -1.9, 4.4, .4, 'tk') + B(-3.3, -4.2, .2, 2.5, 'tk') + B(3.1, -4.2, .2, 2.5, 'tk') + B(-3.9, -1.85, 7.8, .35, 'de') + B(-W2, -DECK, 8.5, .85, 'de'); [-3.9, -3.35, 2.95, 3.5].forEach(function (x) { s += B(x, -4.75, .4, .35, 'lp'); }); return s; }
function stack(f) { var s = '', t; for (t = 0; t < 3; t++) s += B(-BW, -zb(t) - SP, 2 * BW, SP, 'wd') + f(-BW, -zb(t) - SP) + f(0, -zb(t) - SP); return s; }
var bare = function (x, y) { return '<use href="#ld-end" transform="translate(' + r3(x) + ' ' + r3(y) + ')"/>'; };
var covers = {
  wrap: function () { return P('M-40 0H40', 'gr') + rear() + stack(function (x, y) { var b = y, t = y - BH, r = x + BW, k = r3; return B(x, t, BW, BH, 'wr') + P('M' + k(x) + ' ' + k(t) + 'L' + k(x + .8) + ' ' + k(t + .8) + 'V' + k(b) + 'M' + k(r) + ' ' + k(t) + 'L' + k(r - .8) + ' ' + k(t + .8) + 'V' + k(b) + 'M' + k(x + .8) + ' ' + k(t + .8) + 'H' + k(r - .8), 'wf'); }); },
  tarp: function () { var X = BW + .1, t = -TOP - .06; return P('M-40 0H40', 'gr') + rear() + P('M' + -X + ' ' + r3(t) + 'H' + r3(X) + 'V-5.5Q2.85 -5.62 1.9 -5.5T0 -5.5T-1.9 -5.5T' + r3(-X) + ' -5.5Z', 'tr') + P('M' + r3(-X) + ' ' + r3(t) + 'L-2.3 -5.5M' + r3(X) + ' ' + r3(t) + 'L2.3 -5.5', 'fl') + P('M' + r3(-X) + ' -8.6H' + r3(X), 'fo') + P('M-3 -5.5V-4.9M-1.5 -5.5V-4.9M0 -5.5V-4.9M1.5 -5.5V-4.9M3 -5.5V-4.9', 'cd'); },
  roll: function () { return P('M-40 0H40', 'gr') + rear() + stack(bare) + P('M-4.2 -5V-12.7Q-4.2 -13.35 -3.5 -13.4H3.5Q4.2 -13.35 4.2 -12.7V-5H4V-12.6Q4 -13.05 3.4 -13.1H-3.4Q-4 -13.05 -4 -12.6V-5Z', 'cov2') + P('M5.3 -5V-13M4.9 -5H5.7M4.9 -13H5.7', 'h2') + '<text x="5.9" y="-8.7" font-size=".95">8\'</text>'; }
};


// the map: the states the first sentence names as leaving most are lighter, and the six busiest lanes the rules in tools/FREIGHT-MAP.md let a page name
function map() {
  const S = json('assets/us-states.json'), F = json('assets/freight/first.json'), rows = F.lanes.wood.long, nc = new Set(F.notCompared), jump = new Set(F.jumps.wood.areas.map(String)), used = new Set(), lanes = [];
  for (const [a, b] of rows) { const k = [a, b].sort((x, y) => x - y).join(); if (used.has(k)) continue; used.add(k); if (!nc.has(a) && !nc.has(b) && !jump.has(String([a, b])) && lanes.length < 6) lanes.push([a, b]); }
  const out = Object.keys(S).filter(k => k !== 'AK' && k !== 'HI'), far = ['GA', 'AL', 'PA'], at = i => [F.areas[i][4], F.areas[i][5]], r = n => Math.round(n * 10) / 10;
  let s = `<path class="us" d="${out.filter(k => !far.includes(k)).map(k => S[k][3]).join('')}"/><path class="us on3" d="${far.map(k => S[k][3]).join('')}"/>`;
// a second lane into the same place bends the other way when the first would lie under it
  lanes.forEach(([a, b], i) => { const [x, y] = at(a), [u, v] = at(b), d = Math.hypot(u - x, v - y), up = u < x ? -1 : 1, k = .2 * up, X = (x + u) / 2 + (v - y) * k, Y = (y + v) / 2 - (u - x) * k; s += `<path class="arc" d="M${x} ${y}Q${r(X)} ${r(Y)} ${u} ${v}"/>`; });
  const side = { 'Jacksonville': [-10, 3, 'e'], 'Miami': [-11, 6, 'e'], 'San Francisco': [-11, 5, 'e'], 'Los Angeles': [-10, 8, 'e'], 'San Diego': [-6, 20, 'e'], 'Portland': [-11, 5, 'e'], 'St. Louis': [12, 6, ''] };
  [...new Set(lanes.flat())].forEach(i => { const [x, y] = at(i), n = F.areas[i][1], p = side[n]; if (!p) throw Error('no place for the name ' + n); s += `<rect class="sq" x="${r(x - 4)}" y="${r(y - 4)}" width="8" height="8"/><text class="${p[2]}" x="${r(x + p[0])}" y="${r(y + p[1])}">${n}</text>`; });
  return `<svg viewBox="-80 0 1055 610" role="img" aria-label="Outline of the United States with six lanes drawn as arcs: ${lanes.map(([a, b]) => F.areas[a][1] + ' to ' + F.areas[b][1]).join(', ')}">${s}</svg>`;
}

if (require.main === module) {
  const check = process.argv.includes('--check'), out = { ends: '<svg class="dfs" aria-hidden="true"><defs><g id="ld-end">' + ends() + '</g></defs></svg>', load: load('w', LOADS.w) + load('t', LOADS.t), map: map() }, file = path.join(root, 'lumber-freight.html'), old = fs.readFileSync(file, 'utf8');
  for (const k in covers) out[k] = '<svg viewBox="-10 -13.6 20 13.75" aria-hidden="true">' + covers[k]() + '</svg>';
  const now = old.replace(/<!--d:(\w+)-->[^]*?<!--\/d-->/g, (m, k) => { if (!out[k]) throw Error('no drawing called ' + k); return `<!--d:${k}-->${out[k]}<!--/d-->`; });
  if (now !== old) { console.log(check ? 'BEHIND' : 'wrote', now.length); if (!check) fs.writeFileSync(file, now); } process.exit(check && now !== old ? 1 : 0);
}
module.exports = { BW, BH, BL, SP, DECK, W2, TOP, zb, LOADS };
