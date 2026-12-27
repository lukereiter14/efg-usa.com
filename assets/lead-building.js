/* Building materials only. One sample drop, seen from above and drawn to scale in feet: a 48' flatbed at the curb, the forklift it carries, ten pallets.
   The drawing is also written finished into the page by tools/make-lead-building.js, so without this file, with less motion asked for, or in a window under 600 px high, the page is complete.
   It reads the scroll and never changes it. Shapes and the motion block started as copies from assets/heavy.js. */
(function () {
  'use strict';
  var doc = document, m = doc.querySelector('main.ld'); if (!m) return;
  var $ = function (s, r) { return (r || m).querySelector(s); }, all = function (s, r) { return [].slice.call((r || m).querySelectorAll(s)); };
  var clip = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { t = clip(t); return t * t * (3 - 2 * t); }, sm = function (a, b, v) { return ease((v - a) / (b - a)); };
  var r3 = function (n) { return Math.round(n * 1000) / 1000; };
  function at(e, a) { for (var k in a) { var v = a[k]; if (typeof v === 'number') v = r3(v); v = '' + v; if (e['$' + k] !== v) { e['$' + k] = v; e.setAttribute(k, v); } } }
  function op(e, v) { at(e, { opacity: clip(v) }); }
  function on(e, c, v) { v = !!v; if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } }
  function css(e, k, v) { v = v.toFixed(4); if (e['$' + k] !== v) { e['$' + k] = v; e.style.setProperty(k, v); } }

  /* ---- the pieces, as strings. c class, coordinates in feet ---- */
  var P = function (d, c, x) { return '<path class="' + c + '" d="' + d + '"' + (x || '') + '/>'; }, C = function (x, y, r, c) { return '<circle class="' + c + '" cx="' + r3(x) + '" cy="' + r3(y) + '" r="' + r3(r) + '"/>'; };
  var B = function (x, y, w, h, c, r) { return '<rect class="' + c + '" x="' + r3(x) + '" y="' + r3(y) + '" width="' + r3(w) + '" height="' + r3(h) + '"' + (r ? ' rx="' + r + '"' : '') + '/>'; }, T = function (t, c) { return '<text class="' + c + '">' + t + '</text>'; }, G = function (id, s, x) { return '<g' + (id ? ' class="' + id + '"' : '') + (x || '') + '>' + s + '</g>'; };
  var ty = function (x, y) { return B(x, y - 1.6, .9, 3.2, 'ty', .2); }, duals = function (y) { return [-4.5, -3.45, 2.55, 3.6].map(function (x) { return ty(x, y); }).join(''); };
  function tractorTop() { // origin at the fifth wheel, nose at +22.1
    return B(-1.7, -4.8, 3.4, 21, 'de') + duals(-2.2) + duals(2.2) + ty(-4.5, 18.5) + ty(3.6, 18.5) + P('M-3.9 21.3Q-3.9 22.1 -3 22.1H3Q3.9 22.1 3.9 21.3L3.7 14H-3.7Z', 'bd') + P('M-2.1 21.7L-2.5 14.4M2.1 21.7L2.5 14.4', 'th') + B(-4.1, 5.9, 8.2, 8.5, 'bd', .4) + P('M-3.4 14.2H3.4L2.9 12.5H-2.9Z', 'gl') + P('M-4.1 10.3H4.1', 'th') + B(-2.5, 6.8, 5, 2.6, 'th', .2) + B(-5.2, 12.8, 1, .5, 'tk') + B(4.2, 12.8, 1, .5, 'tk') + C(-4.5, 5.3, .35, 'tk') + C(4.5, 5.3, .35, 'tk') + C(0, 0, 1.5, 'tk');
  }
  function deckTop() { // a plain 48' flatbed, origin at the kingpin: 3' ahead of it, 45' behind
    var s = duals(-37) + duals(-41.2) + B(-4.25, -45, 8.5, 48, 'de'), i, d = '', w = ''; for (i = -43; i < 2.5; i += 2) d += 'M-3.9 ' + i + 'H3.9'; for (i = -42; i < 2; i += 4) w += 'M-4.25 ' + i + 'H-3.9M3.9 ' + i + 'H4.25';
    return s + P(d, 'tf') + P('M-3.9 -45V3M3.9 -45V3', 'th') + P(w, 'h2') + B(-4.25, 2.5, 8.5, .5, 'bd') + P('M-3.6 -44.7H-2.4M2.4 -44.7H3.6', 'h1');
  }
  var carTop = function () { return B(-3.4, -5.6, .8, 2.6, 'ty') + B(2.6, -5.6, .8, 2.6, 'ty') + B(-3.4, -16.6, .8, 2.6, 'ty') + B(2.6, -16.6, .8, 2.6, 'ty') + B(-3.3, -19, 6.6, 19, 'bd', .9) + B(-3.3, -19, 6.6, 19, 'ov', .9) + B(-2.9, -18.6, 5.8, 7, 'th', .3) + P('M-2.7 -5.6H2.7L2.4 -7.4H-2.4Z', 'gl') + P('M-2.4 -10.4H2.4L2.6 -11.2H-2.6Z', 'gl'); };
  // the forklift: forks point to +x, origin in the middle of the front axle. 100" wide and 68" from axle to axle are the maker's; its length is drawn and never printed
  function lift() {
    return G('fk', P('M1.3 -1.1L2.1 -.5M1.3 1.1L2.1 .5', 'h2 arm') + B(1.75, -1.75, .35, 3.5, 'bd') + B(2.05, -1.3, 3.9, .42, 'fo') + B(2.05, .88, 3.9, .42, 'fo'))
      + B(-1.25, -4.17, 2.5, 1.05, 'ty', .2) + B(-1.25, 3.12, 2.5, 1.05, 'ty', .2) + P('M-.6 -4.17V-3.12M0 -4.17V-3.12M.6 -4.17V-3.12M-.6 3.12V4.17M0 3.12V4.17M.6 3.12V4.17', 'th')
      + P('M.7 -3.05V-2.3H-3.9V2.3H.7V3.05H-4.6L-5.6 2.6H-6.5Q-7.2 2.6 -7.2 1.9V-1.9Q-7.2 -2.6 -6.5 -2.6H-5.6L-4.6 -3.05Z', 'bd') + B(-3.95, -3.05, 3.1, 2.6, 'bd', .15) + B(-3.95, .15, 3.1, 2.9, 'bd', .15)
      + B(-3.5, -2.5, 1.15, 1.5, 'gl', .3) + C(-1.6, -1.75, .42, 'h2') + P('M-3.95 -3.05L-.85 -.45M-3.95 -.45L-.85 -3.05', 'th') + P('M-3.4 .8H-1.4M-3.4 1.35H-1.4M-3.4 1.9H-1.4M-3.4 2.45H-1.4', 'th') + B(-6.7, -.48, 2.1, .96, 'ty', .2) + P('M-7.2 -1.9H-5.1M-7.2 1.9H-5.1', 'th')
      + B(.75, -1.75, .85, .5, 'gl') + B(.75, 1.25, .85, .5, 'gl') + P('M1.15 -1.25V1.25', 'h1');
  }
  var pallet = function (c) { return G(c, B(-2, -1.667, 4, 3.333, 'pb') + P('M-2 -.55H2M-2 .55H2M-.7 -1.66V-.55M.7 -.55V.55M-.7 .55V1.66', 'pi')); };

  /* ---- the site. x runs from the far edge of the street toward the house, y down the street. The truck stands at the near curb, nose up ---- */
  var R = 6.75, TX = 18, FW = -13.9, TAIL = FW + 45, NOSE = FW - 22.1, HUNG = TAIL - 2.5, MID = 7, SX = 28.6, EX = SX + 2 * R, SLAB = 47, REACH = 4.1; // 81" turn, sheet
  // near row first, then the far one; on the slab the far row first, and each row from the bottom up, so nothing swings over a pallet that is down
  var DECK = [], DOWN = []; (function () { for (var i = 0; i < 10; i++) { var k = i % 5, far = i > 4; DECK.push([TX + (far ? -2.05 : 2.05), MID + (2 - k) * 3.5, far]); DOWN.push([far ? 50 : 54.6, MID + (2 - k) * 4.1]); } })();
  function site() {
    var j, d = ''; for (j = -15; j < 25; j += 10) d += 'M' + (SLAB + .6) + ' ' + j + 'H' + (SLAB + 39.4);
    return B(0, -400, 24, 800, 'sf') + P('M0 -400V400M-.6 -400V400', 'h2') + P('M24 -400V-15M24.6 -400V-14.4M24 29V400M24.6 28.4V400', 'h2') + P('M24 -15V29', 'ext') + '<path class="ds" stroke-dasharray="6 9" d="M12 -400V400"/>'
      + P('M24.6 -14.4Q26 -14 26 -12.6V-11H' + SLAB + 'M24.6 28.4Q26 28 26 26.6V25H' + SLAB, 'h2') + P('M36.5 -11V25', 'tf')
      + B(SLAB, -25, 40, 50, 'sl') + B(SLAB + .6, -24.4, 38.8, 48.8, 'th') + P(d + 'M' + (SLAB + 20) + ' -24.4V24.4', 'tf') + P('M' + (SLAB + 21) + ' -9.5h7v7h-7zM' + (SLAB + 21) + ' 9h9', 'th', ' stroke-dasharray="4 3"') + C(SLAB + 23, -7, .45, 'th') + C(SLAB + 26, -7, .3, 'th') + C(SLAB + 26, -4.6, .45, 'th');
  }

  /* ---- how the forklift drives. The front wheels cannot slide sideways: the front axle goes the way the forks point, or straight back from it, on a line or an 81" turn ---- */
  function drive(x, y, h, list) { // list: [feet, gear] or ['turn', gear], every turn a quarter and to the right
    var p = [[x, y, h, 0]], cuts = [0], s = 0, g0 = 0; list.forEach(function (c) {
      var turn = c[0] === 'turn', g = c[1], len = turn ? R * Math.PI / 2 : c[0], i, n = Math.max(1, Math.ceil(len / .4)); if (len < .001) return; if (g0 && g !== g0) cuts.push(s); g0 = g;
      var x0 = x, y0 = y, h0 = h, k = turn ? g * c[2] / R : 0;
      for (i = 1; i <= n; i++) { var q = len * i / n, H = h0 + (turn ? c[2] * q / R : 0); if (turn) { x = x0 + (Math.sin(H) - Math.sin(h0)) / k; y = y0 - (Math.cos(H) - Math.cos(h0)) / k; } else { x = x0 + g * q * Math.cos(h0); y = y0 + g * q * Math.sin(h0); } p.push([x, y, H, s + q]); } h = p[p.length - 1][2]; s += len; });
    cuts.push(s); return { p: p, len: s, cuts: cuts };
  }
  function pose(D, s) { var p = D.p, lo = 0, hi = p.length - 1, k, t; s = Math.max(0, Math.min(D.len, s)); while (hi - lo > 1) { k = (lo + hi) >> 1; if (p[k][3] < s) lo = k; else hi = k; } t = (s - p[lo][3]) / ((p[hi][3] - p[lo][3]) || 1); return [mix(p[lo][0], p[hi][0], t), mix(p[lo][1], p[hi][1], t), mix(p[lo][2], p[hi][2], t)]; }
  // along a drive by a share of its time: it slows where it changes direction
  function when(D, t) { var c = D.cuts, all = D.len + 2 * (c.length - 1), u = clip(t) * all, i; for (i = 0; i < c.length - 1; i++) { var L = c[i + 1] - c[i], w = L + 2; if (u <= w || i === c.length - 2) { var q = clip(u / w); return c[i] + L * mix(q, ease(q), .75); } u -= w; } }
  var line = function (D) { return D.p.map(function (a, i) { return (i ? 'L' : 'M') + r3(a[0]) + ' ' + r3(a[1]); }).join(''); };
  var PI = Math.PI, HOME = DECK[0][1];
  // off the back of the trailer and round to the side of the deck; the same way in reverse hangs it back on
  var OFF = drive(TX, HUNG, -PI / 2, [[37.2 - HUNG, -1], ['turn', -1, 1], [SX - (TX - R), 1], ['turn', 1, -1], [37.2 - (HOME + R), 1], ['turn', 1, -1]]);
  var TRIP = DECK.map(function (a, i) { var b = DOWN[i], y2 = i < 9 ? DECK[i + 1][1] : HOME, d = b[1] - a[1], e = y2 - b[1], pick = SX - 23.95, put = b[0] - 3.9 - EX, up = function (v) { return 1 + Math.max(0, v); };
    return { go: drive(SX, a[1], PI, [[pick, 1]]), out: drive(23.95, a[1], PI, [[pick, -1], ['turn', -1, 1], [up(d), -1], [up(-d), 1], ['turn', 1, 1], [put, 1]]), back: drive(b[0] - 3.9, b[1], 0, [[put, -1], ['turn', -1, 1], [up(-e), -1], [up(e), 1], ['turn', 1, 1]]), far: a[2] }; });
  var SHARE = [.24, .14, .11, .09, .08, .075, .07, .065, .065, .065], AT = [0]; SHARE.forEach(function (n) { AT.push(AT[AT.length - 1] + n); });

  /* ---- the big drawing ---- */
  function stage(svg) {
    var id = svg.id, self = this;
    svg.innerHTML = '<defs><linearGradient id="' + id + 'g"><stop stop-color="#121518"/><stop offset="1" stop-color="#121518" stop-opacity="0"/></linearGradient><clipPath id="' + id + 'c"><rect class="cl" x="0" y="0"/></clipPath></defs><g clip-path="url(#' + id + 'c)"><g class="plan">' + site() + B(22.6, TAIL - 48, 14.4, 48, 'str') + P('', 'lp') + G('dn', DOWN.map(function () { return pallet('p'); }).join(''))
      + G('car', carTop()) + G('la', lift()) + G('trk', G('', deckTop(), ' transform="rotate(180)"') + G('', tractorTop(), ' transform="rotate(180)"') + G('dk', DECK.map(function () { return pallet('p'); }).join('')) + P(DECK.slice(0, 5).map(function (a) { return 'M-4.25 ' + r3(a[1] - FW) + 'H4.25'; }).join(''), 'sp')) + G('gh', B(-1.25, -4.17, 2.5, 1.05, 'hid', .2) + B(-1.25, 3.12, 2.5, 1.05, 'hid', .2) + P('M.7 -3.05V-2.3H-2M-2 2.3H.7V3.05M.75 -1.75H1.6V1.75H.75ZM2.05 -1.3H5.95V-.88H2.05ZM2.05 .88H5.95V1.3H2.05Z', 'hid')) + G('lb', lift()) + pallet('ca')
      + P('', 'h2 bk') + P('', 'h2 le') + '</g></g><rect class="fade" x="0" y="0" width="70" style="fill:url(#' + id + 'g)"/>' + G('lab', '<rect class="lbb bb"/>' + T("72'", 'tl bt') + T('Street', 'tx a') + T('Driveway', 'tx b') + T('<tspan>Slab</tspan><tspan>40\' by 50\'</tspan>', 'tx c') + T('5,150 lb', 'tl w')) + G('sc', P('', 'h2') + T("10'", 'tx'));
    var q = function (s) { return $(s, svg); }, plan = q('.plan'), dn = all('.dn .p', svg), dk = all('.dk .p', svg), E = { str: q('.str'), lp: q('.lp'), car: q('.car'), ov: q('.car .ov'), la: q('.la'), lb: q('.lb'), gh: q('.gh'), trk: q('.trk'), sp: q('.sp'), ca: q('.ca'), bk: q('.bk'), le: q('.le'), bt: q('.bt'), bb: q('.bb'), a: q('.lab .a'), b: q('.lab .b'), c: q('.lab .c'), cs: all('.lab .c tspan', svg), w: q('.lab .w'), sc: q('.sc'), sp1: q('.sc path'), st: q('.sc text'), cl: q('.cl'), fade: q('.fade'), fa: q('.la .fk'), fb: q('.lb .fk'), ar: q('.lb .arm') };
    DECK.forEach(function (a, i) { at(dk[i], { transform: 'translate(' + r3(a[0] - TX) + ' ' + r3(a[1] - FW) + ')' }); at(dn[i], { transform: 'translate(' + DOWN[i][0] + ' ' + r3(DOWN[i][1]) + ')' }); });
    var LP = TRIP.map(function (t) { return line(t.out) + line(t.back); });
    var put = function (e, p) { at(e, { transform: 'translate(' + r3(p[0]) + ' ' + r3(p[1]) + ') rotate(' + r3(p[2] * 180 / PI) + ')' }); };
    // where the camera stands, box by box in feet: left, right, top, bottom
    var CAM = { all: [-1, 62, -39.5, 39.5], tail: [8, 31.5, 18, 40], side: [5, 60, -27, 35], off: [4, 60, -8, 51], work: [13, 60.5, -17, 32] };
    // v runs 0 to 6, one unit a step. Everything the drawing shows is worked out from it, so it runs back the same way
    this.at = function (v, w, h, bleed, still) {
      var ph = w < 620, view = function (b) { var X = b[1] - b[0], Y = b[3] - b[2], s = ph ? Math.min(w / X, h / Y) : Math.min(w / Y, h / X); return [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2, Math.log(s)]; }, c = view(CAM.all);
      [['tail', 2, 2.32], ['side', 2.98, 3.24], ['off', 3.92, 4.06], ['work', 4.1, 4.2], ['all', 4.97, 5.22]].forEach(function (k) { var t = sm(k[1], k[2], v), n = view(CAM[k[0]]); if (t > 0) c = [mix(c[0], n[0], t), mix(c[1], n[1], t), mix(c[2], n[2], t)]; });
      var s = Math.exp(c[2]), full = w + (bleed || 0), X = function (x, y) { return ph ? [w / 2 + (x - c[0]) * s, h / 2 + (y - c[1]) * s] : [w / 2 + (y - c[1]) * s, h / 2 - (x - c[0]) * s]; };
      at(plan, { transform: (ph ? 'translate(' + r3(w / 2 - c[0] * s) + ' ' + r3(h / 2 - c[1] * s) + ')' : 'translate(' + r3(w / 2 - c[1] * s) + ' ' + r3(h / 2 + c[0] * s) + ') rotate(-90)') + ' scale(' + r3(s) + ')' }); on(plan, 'tiny', s < 7);
      at(E.cl, { width: full, height: h }); at(E.fade, { height: h }); op(E.fade, ph ? 0 : 1);

      var roll = 50 * (1 - sm(-.1, .72, v)), have = sm(1.12, 1.5, v); at(E.trk, { transform: 'translate(' + TX + ' ' + r3(FW + roll) + ')' });
      // the forklift: hung on the back, then off and round, ten trips, and back on
      var p, ext = 0, down = 0, carry = 0, hung = true, u, i, t, z, tr;
      if (v < 4) p = [TX, HUNG + 7 * (1 - have), -PI / 2];
      else if (v < 4.16) { p = pose(OFF, when(OFF, (v - 4) / .16)); hung = p[1] < TAIL + 5.4 && p[0] > TX - 1 && v < 4.08; }
      else if (v < 4.95) { u = (v - 4.16) / .79; for (i = 0; i < 9 && u >= AT[i + 1]; i++); t = clip((u - AT[i]) / SHARE[i]); tr = TRIP[i]; down = i; hung = false; z = tr.far ? REACH : 0;
        if (t < .1) { p = pose(tr.go, when(tr.go, t / .1)); ext = z * sm(.05, .1, t); } else if (t < .56) { carry = 1; p = pose(tr.out, when(tr.out, (t - .13) / .43)); ext = z * (1 - sm(.1, .15, t)); } else { down = i + 1; p = pose(tr.back, when(tr.back, (t - .58) / .42)); } }
      else { down = 10; i = 9; t = 1 - sm(4.98, 5.4, v); p = pose(OFF, OFF.len * t); hung = p[1] < TAIL + 5.4 && p[0] > TX - 1 && p[0] < TX + 1; }
      put(E.la, p); put(E.lb, p); put(E.gh, p); op(E.gh, sm(2.2, 2.36, v) * (1 - sm(2.94, 3.02, v))); on(plan, 'xr', v > 2.2 && v < 3.02); op(E.la, hung ? have * 1.5 : 0); op(E.lb, hung ? 0 : 1); at(E.fb, { transform: 'translate(' + r3(ext) + ' 0)' }); at(E.ar, { d: 'M' + r3(1.3 - ext) + ' -1.1L2.1 -.5M' + r3(1.3 - ext) + ' 1.1L2.1 .5' }); on(E.la, 'lit', v > 2.24 && v < 2.99);
      dk.forEach(function (e, j) { op(e, j < down + carry ? 0 : 1); }); dn.forEach(function (e, j) { op(e, j < down ? 1 : 0); }); op(E.ca, carry); if (carry) put(E.ca, [p[0] + (3.95 + ext) * Math.cos(p[2]), p[1] + (3.95 + ext) * Math.sin(p[2]), p[2]]);
      op(E.sp, 1 - sm(3.9, 4, v)); at(E.lp, { d: LP[still || v > 4.99 ? 2 : Math.min(9, i || 0)] }); op(E.lp, still ? 1 : sm(4.12, 4.22, v) * (1 - sm(4.93, 4.98, v)) + .5 * sm(5.06, 5.3, v));
      // room along the side, and the one thing in the way
      /* it is gone before the driveway's edge, 8 feet on */ op(E.str, sm(3.06, 3.26, v) * (1 - sm(3.96, 4.08, v))); var go = clip((v - 3.52) / .42); go = go * go; at(E.car, { transform: 'translate(30 ' + r3(MID - 9.5 - 8 * go) + ') rotate(180) translate(0 0)' }); op(E.car, still ? 0 : sm(3.04, 3.2, v) * (1 - sm(3.64, 3.92, v))); op(E.ov, 1 - sm(3.5, 3.72, v));

      // words and dimensions stand upright and keep their size
      var f = ph ? 14 : 16, end = hung ? mix(TAIL, HUNG + 7.2, have) : TAIL, bx = ph ? 10.2 : 8.4, bw = ph ? 1.25 : 1.7, a, L = 1 - sm(2, 2.14, v) + sm(5.1, 5.24, v), k = sm(.5, .74, v) * L;
      at(E.bk, { d: 'M' + bx + ' ' + r3(NOSE) + 'V' + r3(end) + 'M' + (bx - 1.1) + ' ' + r3(NOSE) + 'H' + (bx + 1.1) + 'M' + (bx - 1.1) + ' ' + r3(end) + 'H' + (bx + 1.1) }); op(E.bk, k); a = X(bx, (NOSE + end) / 2); at(E.bt, { x: a[0], y: a[1] + f * .42, 'font-size': f + 4 }); at(E.bb, { x: a[0] - f * bw, y: a[1] - f * .85, width: f * bw * 2, height: f * 1.7 }); op(E.bt, k); op(E.bb, k); a = Math.round(end - NOSE) + "'"; if (E.bt.textContent !== a) E.bt.textContent = a;
      a = X(ph ? 3.4 : 3.6, -33.5); var out = ph && s < 5; E.a.style.textAnchor = out ? 'end' : 'start'; E.a.style.stroke = out ? 'none' : ''; at(E.a, { x: out ? X(-1.6, 0)[0] : ph ? X(.9, 0)[0] : a[0], y: a[1] + f * .35, 'font-size': f }); op(E.a, L); var side = L + sm(3, 3.2, v) * (1 - sm(3.94, 4.04, v));
      a = X(41.6, -9.7); at(E.b, { x: a[0], y: a[1] + f * .35, 'font-size': f }); op(E.b, ph || v > 4.5 ? 0 : side); a = ph ? X(SLAB + 1.8, -22.4) : X(SLAB + 5.2, -23.8); var fc = s < 10 ? 14 : f; at(E.c, { 'font-size': fc }); at(E.cs[0], { x: a[0], y: a[1] + f * .35 }); at(E.cs[1], { x: a[0], y: a[1] + f * .35 + fc * 1.25 }); op(E.c, side);
      var W = sm(2.26, 2.42, v) * (1 - sm(2.94, 3.02, v)); at(E.le, { d: 'M22.4 33.2H26' }); op(E.le, W); a = X(ph ? 26.6 : 27.4, 33.2); at(E.w, { x: a[0], y: a[1] + (ph ? 7 : 0), 'font-size': ph ? 20 : 26 }); op(E.w, W);
      // a bar 10 feet long, at whatever size the drawing is now
      var ten = 10 * s, by = ph ? h - 12 : 26, x1 = ph ? w - 14 : bleed > 8 || still ? w : w - 32, x0 = x1 - ten; at(E.sp1, { d: 'M' + r3(x0) + ' ' + (by - 5) + 'V' + by + 'H' + r3(x1) + 'V' + (by - 5) }); at(E.st, { x: x0 - 8, y: by + 2, 'font-size': f }); op(E.sc, ph ? 1 - W : 1);
      return { down: down, len: Math.round(end - NOSE), p: p, hung: hung, car: +E.car.getAttribute('opacity') * +E.ov.getAttribute('opacity') };
    };
    self.E = E;
  }

  if (window.__bake) { window.LD = { stage: stage, drive: drive, TRIP: TRIP, OFF: OFF, R: R, NOSE: NOSE, TAIL: TAIL, HUNG: HUNG, DECK: DECK, DOWN: DOWN }; return; }
  var still = matchMedia('(prefers-reduced-motion:reduce)'), low = matchMedia('(max-height:599px)'); if (still.matches || low.matches) return;

  /* ---- motion ---- */
  var head = doc.querySelector('.hd'), stg = $('.stg'), big = $('#ld-live'), steps = all('.gst>li'), num = all('.num dd'), marks = all('[data-q]'), D, V = null, Y = null, due = 0, size = {};
  all('.fin', stg).forEach(function (e) { e.remove(); }); m.classList.add('mo'); D = new stage(big);
  function lay() { m.style.setProperty('--hs', head.offsetHeight + 'px'); var w = big.clientWidth || big.parentNode.clientWidth, h = big.clientHeight; size = { w: w, h: h }; big.setAttribute('viewBox', '0 0 ' + w + ' ' + h); }
  function zoom() { return big.getBoundingClientRect().width / size.w || 1; }
  function say(e, t) { if (e.$t !== t) { e.$t = t; e.textContent = t; } }
  function frame() {
    due = 0; var vh = innerHeight, y0 = scrollY, tb = stg.getBoundingClientRect(), box = big.getBoundingClientRect(), Z = box.width / size.w || 1, hs = head.getBoundingClientRect().height;
    // which step is being read: each one's words wait at the same place, and its drawing runs while they do
    var under = innerWidth < 900, line = under ? tb.top + tb.height + 18 * Z : hs + (vh - hs) * .3, lead = vh * (under ? .13 : .3), t = steps.map(function (e) { return e.getBoundingClientRect(); }), v = 0, i; for (i = 0; i < t.length; i++) if (line + lead >= t[i].top) v = i + clip((line + lead - t[i].top) / t[i].height);
    var want = y0 + vh * .7;
    if (V === null || Math.abs(v - V) > 2.5) V = v; else V += (v - V) * .17; if (Math.abs(v - V) < .0008) V = v; if (Y === null || Math.abs(want - Y) > vh * 2.5) Y = want; else Y += (want - Y) * .17; if (Math.abs(want - Y) < .4) Y = want;
    if (tb.bottom > -vh && tb.top < vh * 1.5) {
      var o = D.at(V, size.w, size.h, Math.max(0, (innerWidth - box.right) / Z)); say(num[0], o.down + ' of 10'); say(num[1], o.len + "'"); steps.forEach(function (e, j) { on(e, 'on', Math.floor(Math.min(5.99, v)) === j); });
    }
    marks.forEach(function (e) { var b = e.getBoundingClientRect(); css(e, '--q', clip((Y - y0 - b.top) / b.height)); });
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
