/* Steel and metals only. One sample flatbed, 48' of deck, drawn to scale in feet from the side and from above: coils, then plate, then beams.
   The pieces: a coil is 48" outside, 20" eye, 36" wide, so the ring's area x its width x 490 lb a cubic foot = 15,266 lb. Plate 1/2" x 8' x 20'. Beams W12x65, 40'.
   Every drawing is also written finished into steel-metals-freight.html by tools/make-lead-steel.js, so without this file, with less motion asked for, or in a window under 600 px high, the page is complete.
   It reads the scroll and never changes it. The drawing follows with the same short glide as assets/heavy.js, both ways. Orange is the fourth coil, and nothing else. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', doc = document, m = doc.querySelector('main.ld'); if (!m) return;
  var $ = function (s, r) { return (r || m).querySelector(s); }, all = function (s, r) { return [].slice.call((r || m).querySelectorAll(s)); };
  var clip = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { t = clip(t); return t * t * (3 - 2 * t); }, sm = function (a, b, v) { return ease((v - a) / (b - a)); };
  var r3 = function (n) { return Math.round(n * 1000) / 1000; };
  function at(e, a) { for (var k in a) { var v = a[k]; if (typeof v === 'number') v = r3(v); v = '' + v; if (e['$' + k] !== v) { e['$' + k] = v; e.setAttribute(k, v); } } }
  function op(e, v) { at(e, { opacity: clip(v) }); }
  function on(e, c, v) { v = !!v; if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } }
  function css(e, k, v) { v = v.toFixed(4); if (e['$' + k] !== v) { e['$' + k] = v; e.style.setProperty(k, v); } }

  /* ---- the pieces, as strings. c class, coordinates in feet ---- */
  var P = function (d, c, x) { return '<path class="' + c + '" d="' + d + '"' + (x || '') + '/>'; }, C = function (x, y, r, c) { return '<circle class="' + c + '" cx="' + r3(x) + '" cy="' + r3(y) + '" r="' + r3(r) + '"/>'; };
  var B = function (x, y, w, h, c, r) { return '<rect class="' + c + '" x="' + r3(x) + '" y="' + r3(y) + '" width="' + r3(w) + '" height="' + r3(h) + '"' + (r ? ' rx="' + r + '"' : '') + '/>'; }, T = function (x, y, t, c) { return '<text x="' + x + '" y="' + y + '" class="' + c + '">' + t + '</text>'; }, G = function (id, s, x) { return '<g' + (id ? ' class="' + id + '"' : '') + (x || '') + '>' + s + '</g>'; };
  function wheel(x, c) { var s = C(x, -1.7, 1.68, 'ty'), i; s += C(x, -1.7, 1.02, 'ri') + C(x, -1.7, .36, 'ri'); for (i = 0; i < 6; i++) s += C(x + .69 * Math.cos(i * 1.047), -1.7 + .69 * Math.sin(i * 1.047), .09, 'dt'); return G('wh ' + (c || ''), s); }
  // US conventional, the same one as on Heavy haul: fifth wheel at 0, nose at 22.1
  function tractor() {
    return P('M-4.6 -3.4H19.8V-4.2H7.5', 'de') + P('M22.1 -2.2V-4Q22.1 -4.4 21.7 -4.4L21.5 -7.8Q21.4 -8.3 20.7 -8.4L14.7 -9.1L14.5 -3H16.1Q16.3 -4.9 18.5 -4.9Q20.6 -4.9 20.9 -2.6V-2.2Z', 'bd') + P('M21.3 -4.7L21.55 -5M21.3 -5.4L21.6 -5.7M21.25 -6.1L21.5 -6.4M21.2 -6.8L21.5 -7.1M15.2 -8.6V-3.4M16.4 -8.4H20.3', 'th')
      + P('M14.7 -9.1L13.2 -12.4Q13 -12.8 12.5 -12.8H10.3V-2.6H14.5Z', 'bd') + P('M13.9 -9.2L12.8 -11.8Q12.7 -12 12.4 -12H11.2V-8.8H13.7Z', 'gl') + P('M14.1 -8.4V-3H10.7V-8.4ZM11 -7.8H11.8', 'th')
      + P('M10.3 -2.6V-13.1Q10.1 -13.4 9.5 -13.4H5.9V-2.6Z', 'bd') + B(7.8, -11.6, 1.6, 1.2, 'gl', .2) + P('M6.3 -6H9.9M6.3 -12.4H9.9M8.1 -6V-2.9', 'th') + B(6.5, -2.6, 3.6, 1.4, 'tk', .7) + B(10.5, -2.4, 3.6, 1.2, 'tk', .6) + P('M7.4 -2.6V-1.2M9.2 -2.6V-1.2M11.4 -2.4V-1.2M13.2 -2.4V-1.2', 'th')
      + B(5.1, -13.4, .5, 10.6, 'tk', .2) + P('M5.1 -10.4H5.6M14.5 -10.4V-11.8', 'h2') + B(14.3, -11.3, .5, 1.8, 'tk', .1) + B(21.6, -3.3, .8, 1.1, 'tk', .2) + C(20.4, -6.3, .42, 'dt') + P('M-1.7 -4.2L-1.1 -4.7H1.3L1.9 -4.2', 'h2') + P('M-4.4 -4.1Q-2.2 -5 0 -4.1M0 -4.1Q2.2 -5 4.5 -4.1', 'th') + wheel(-2.2) + wheel(2.2) + wheel(18.5);
  }
  var ty = function (x, y) { return B(x, y - 1.6, .9, 3.2, 'ty', .2); }, duals = function (y) { return [-4.5, -3.45, 2.55, 3.6].map(function (x) { return ty(x, y); }).join(''); };
  function tractorTop() { // origin at the fifth wheel, nose at +22.1
    return B(-1.7, -4.8, 3.4, 21, 'de') + duals(-2.2) + duals(2.2) + ty(-4.5, 18.5) + ty(3.6, 18.5) + P('M-3.9 21.3Q-3.9 22.1 -3 22.1H3Q3.9 22.1 3.9 21.3L3.7 14H-3.7Z', 'bd') + P('M-2.1 21.7L-2.5 14.4M2.1 21.7L2.5 14.4', 'th') + B(-4.1, 5.9, 8.2, 8.5, 'bd', .4) + P('M-3.4 14.2H3.4L2.9 12.5H-2.9Z', 'gl') + P('M-4.1 10.3H4.1', 'th') + B(-2.5, 6.8, 5, 2.6, 'th', .2) + B(-5.2, 12.8, 1, .5, 'tk') + B(4.2, 12.8, 1, .5, 'tk') + C(-4.5, 5.3, .35, 'tk') + C(4.5, 5.3, .35, 'tk') + C(0, 0, 1.5, 'tk');
  }
  // the flatbed. Rear of the deck at x 0, front at 48, top of the deck 5' off the road, kingpin 3' back from the front
  var DK = 48, KP = 45, W2 = 4.25, DECK = 5, LIFT = .34, R0 = 2, EYE = 10 / 12, WIDE = 3, CX = [24, 34, 14], CX4 = 4.6;
  function flatbed() {
    var i, d = '', q = ''; for (i = 1; i < DK; i += 2) d += 'M' + i + ' -4.84V-4.5H' + (i + .34) + 'V-4.84'; for (i = 12.5; i < 36; i += 2.4) q += 'M' + r3(i) + ' -4.05V-3.55';
    return P('M0 -5H48V-4.2H41.4L38.6 -3.1H11.6L10.4 -3.5H1.4L0 -4.2Z', 'de') + P('M0 -4.4H48', 'th') + P(d, 'th') + P(q, 'tf') + P('M36 -3.1V-.75M37.6 -3.1V-.75M36 -2.2L37.6 -1.4M35.4 -.7H38.2', 'h2') + P('M.5 -3.6V-1.7M.2 -1.7H.8M12.3 -3.1V-1.2H12.7V-3.1', 'th') + wheel(4) + wheel(8.2);
  }
  function deckTop() { var i, d = '', q = ''; for (i = 1; i < 8; i++) d += 'M0 ' + r3(-W2 + i * 8.5 / 8) + 'H48'; for (i = 4; i < 48; i += 4) q += 'M' + i + ' -4.25V4.25'; return B(0, -W2, DK, 8.5, 'de') + P(d, 'tf') + P(q, 'tf') + P('M0 -3.95H48M0 3.95H48', 'th'); }
  // one coil, eye to the side, seen from the side: origin where it meets the deck
  function coil(o) {
    var y = -LIFT - R0, i, s = C(0, y, R0, o ? 'ovc' : 'cl'); for (i = 0; i < 6; i++) s += C(0, y, 1.02 + i * .17, o ? 'orl' : 'tf rg');
    return s + C(0, y, EYE, 'ey') + P([30, 150, 270].map(function (a) { a *= Math.PI / 180; return 'M' + r3(EYE * Math.cos(a)) + ' ' + r3(y + EYE * Math.sin(a)) + 'L' + r3(R0 * Math.cos(a)) + ' ' + r3(y + R0 * Math.sin(a)); }).join(''), o ? 'orl b' : 'th');
  }
  // the wedges: each face touches the coil once, at 1.0' out and .61' up, 2.0' from the coil's center
  var WEDGE = 'M-1.75 -.14V-.841H-1.4L-.187 -.14ZM1.75 -.14V-.841H1.4L.187 -.14Z';
  var cradle = function () { return P('M-2 0V-.14H2V0Z', 'tk') + P(WEDGE, 'wd'); };
  // the C-hook, seen end on: its lower arm is in the eye
  var hook = function (o) { var y = -LIFT - R0, c = o ? 'hko' : 'hk'; return P('M-.17 ' + r3(y + .4) + 'V' + r3(y - R0 - 1.1) + 'L-.5 ' + r3(y - R0 - 1.6) + 'V' + r3(y - R0 - 2) + 'H.5V' + r3(y - R0 - 1.6) + 'L.17 ' + r3(y - R0 - 1.1) + 'V' + r3(y + .4) + 'Z', c) + B(-.34, y + .28, .68, .42, c) + P('M-.3 ' + r3(y - R0 - 2) + 'L0 ' + r3(y - R0 - 2.7) + 'L.3 ' + r3(y - R0 - 2) + 'M0 ' + r3(y - R0 - 2.7) + 'V-200', 'th'); };
  var chains = 'M.5 ' + r3(-LIFT - R0 + .55) + 'L3.3 .1M-.5 ' + r3(-LIFT - R0 + .55) + 'L-3.3 .1';
  function coilTop() { return B(-1.75, -1.95, 1.563, 3.9, 'wd') + B(.187, -1.95, 1.563, 3.9, 'wd') + B(-2, -1.5, 4, 3, 'cl') + P('M-.83 -1.5V1.5M.83 -1.5V1.5', 'hid') + P('M-2 -.9H2M-2 .9H2', 'tf') + G('ct', P('M.5 1.5L3.3 4.1M-.5 1.5L-3.3 4.1M.5 -1.5L3.3 -4.1M-.5 -1.5L-3.3 -4.1', 'cn')); }
  var SHEET = .5 / 12, DUN = .33, BEAM = 12.1 / 12, PX = [3.6, 24.4], BX = 4;
  function plate() { var s = '', i; [1.5, 7.2, 12.8, 18.2].forEach(function (x) { s += B(x, -DUN, .33, DUN, 'wd'); }); s += B(0, -DUN - 7 * SHEET, 20, 7 * SHEET, 'stl'); return s; }
  function beams() { var s = '', i, y; for (i = 0; i < 2; i++) { y = -DUN - i * BEAM; s += B(0, y - BEAM, 40, BEAM, 'cl') + P('M0 ' + r3(y - .05) + 'H40M0 ' + r3(y - BEAM + .05) + 'H40', 'th'); } [2, 13.5, 26, 37.5].forEach(function (x) { s += B(x, -DUN, .33, DUN, 'wd'); }); return s; }
  // W12x65 from the end: 12" flanges 0.605" thick, 12.1" deep, web 0.39". Each is its own light shape with a dark gap round it
  function ibeam(x, y, tight) { var f = .605 / 12, w = .39 / 24, a = tight ? .5 : .47, g = tight ? 0 : .012; return P('M' + r3(x - a) + ' ' + r3(y - g) + 'H' + r3(x + a) + 'V' + r3(y - f - g) + 'H' + r3(x + w) + 'V' + r3(y - BEAM + f + g) + 'H' + r3(x + a) + 'V' + r3(y - BEAM + g) + 'H' + r3(x - a) + 'V' + r3(y - BEAM + f + g) + 'H' + r3(x - w) + 'V' + r3(y - f - g) + 'H' + r3(x - a) + 'Z', 'ib'); }
  function ends() { var d = '', i, j; for (j = 0; j < 2; j++) for (i = 0; i < 8; i++) d += ibeam(-3.5 + i, -DUN - j * BEAM);
    return B(-4, -DUN, 8, DUN, 'wd') + d + B(-W2, 0, 8.5, .8, 'de') + P('M-4.25 .4H4.25', 'th') + P('M-4 1.25V1.75M4 1.25V1.75M-4 1.5H4', 'h2'); }
  // the corner of one stack, twelve times the size: seven sheets on a timber. Units are inches
  function close() { var s = '', i; for (i = 0; i < 7; i++) s += B(0, -3.5 - .5 * (i + 1), 27, .5, 'sh7'); return B(4, -3.5, 3.5, 3.5, 'wd') + B(18, -3.5, 3.5, 3.5, 'wd') + s + P('M-5 0H27', 'h2') + P('M-1.6 -3.5H-3.2M-1.6 -7H-3.2M-2.4 -3.5V-7', 'h2'); }

  /* ---- the held drawing. v runs 0 to 5, one unit a step, and everything shown is worked out from it, so it runs back the same way ---- */
  var LB = 15266, PLATE = 45733, BEAMS = 41600;
  function stage(svg) {
    var id = svg.id, E = {}, q = function (s) { return $(s, svg); };
    svg.innerHTML = '<defs><clipPath id="' + id + 'c"><rect class="clp" x="0" y="-8"/></clipPath><linearGradient id="' + id + 'g"><stop stop-color="#121518"/><stop offset="1" stop-color="#121518" stop-opacity="0"/></linearGradient></defs><g clip-path="url(#' + id + 'c)">'
      + G('side', P('M-400 0H500', 'gr') + G('', tractor(), ' transform="translate(' + KP + ' 0)"') + flatbed()
        + CX.map(function (x, i) { return G('c' + i, G('cr', cradle()) + G('up', coil()) + P(chains, 'cn') + G('hh', hook())); }).join('') + G('c3', coil(1) + hook(1))
        + PX.map(function (x, i) { return G('p' + i, plate()); }).join('') + G('bm', beams())
        + G('gap', ['M0 0H12', 'M16 0H22', 'M26 0H32', 'M36 0H48'].map(function () { return P('', 'h1'); }).join('')))
      + G('plan', G('', tractorTop(), ' transform="translate(' + KP + ' 0) rotate(-90)"') + deckTop() + '<rect class="lit" x="0" y="-4.25" width="12" height="8.5"/><rect class="lit" x="16" y="-4.25" width="6" height="8.5"/><rect class="lit" x="26" y="-4.25" width="6" height="8.5"/><rect class="lit" x="36" y="-4.25" width="12" height="8.5"/>'
        + CX.map(function (x, i) { return G('t' + i, coilTop(), ' transform="translate(' + x + ' 0)"'); }).join('') + PX.map(function (x, i) { return G('q' + i, B(x, -4, 20, 8, 'stl2')); }).join('') + G('bt', B(BX, -4, 40, 8, 'cl') + P([-3, -2, -1, 0, 1, 2, 3].map(function (y) { return 'M' + BX + ' ' + y + 'h40'; }).join(''), 'h2') + P([-3.5, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.5].map(function (y) { return 'M' + BX + ' ' + y + 'h40'; }).join(''), 'hid')))
      + '</g><rect class="fade" x="0" y="-8" width="90" style="fill:url(#' + id + 'g)"/>'
      + G('says', '<text class="big"><tspan class="n">36\'</tspan><tspan class="o" dx=".22em">of deck still open</tspan></text>') + '<text class="lab la">From the side</text><text class="lab lb">From above</text>'
      + G('ic', close()) + '<text class="lab l1">One stack, up close</text><text class="dim d1">3 1/2"</text>' + G('ie', ends()) + '<text class="lab l2">From behind</text><text class="dim d2">8\'</text>' + G('i1', ibeam(0, 0, 1)) + '<text class="lab l3">One beam, up close</text>';
    ['side', 'plan', 'c0', 'c1', 'c2', 'c3', 'p0', 'p1', 'bm', 'gap', 't0', 't1', 't2', 'q0', 'q1', 'bt', 'says', 'big', 'n', 'la', 'lb', 'ic', 'ie', 'l1', 'l2', 'd1', 'd2', 'i1', 'l3', 'clp', 'fade'].forEach(function (k) { E[k] = q('.' + k); });
    var sub = [0, 1, 2].map(function (i) { return { up: q('.c' + i + ' .up'), cr: q('.c' + i + ' .cr'), cn: q('.c' + i + '>.cn'), hh: q('.c' + i + ' .hh'), ct: q('.t' + i + ' .ct') }; }), gaps = all('.gap path', svg), lit = all('.lit', svg);
    E.p = [E.p0, E.p1]; E.q = [E.q0, E.q1]; E.t = [E.t0, E.t1, E.t2]; E.c = [E.c0, E.c1, E.c2];

    this.at = function (v, w, h, bleed) {
      var ph = w < 620, full = w + (bleed || 0), z = sm(.98, 1.24, v);
      // close: about 45 px a foot on one coil. Whole: deck and tractor from edge to edge, the view from above under it
      var s0 = Math.min(ph ? 42 : 47, h / 10.4), s1 = ph ? w / 70.4 : Math.min(w / 69.6, (h - 110) / 31), u, s, gy = ph ? Math.min(h * .66, h - 11.6 * s1 - 22) : h - 12.2 * s1 - 34;
      s = Math.exp(mix(Math.log(s0), Math.log(s1), z)); u = (1 / s - 1 / s0) / (1 / s1 - 1 / s0);
      var cx = mix(24, 33.2 + (ph ? .2 : 0), u), cy = mix(-5 - .25 * h / s0, -(gy - h / 2) / s1, u), sx = w / 2 - cx * s, sy = h / 2 - cy * s, far = z;
      at(E.side, { transform: 'translate(' + r3(sx) + ' ' + r3(sy) + ') scale(' + r3(s) + ')' }); on(E.side, 'tiny', s < 8); on(E.side, 'mid', s >= 8 && s < 22); on(E.plan, 'tiny', s1 < 8); on(E.plan, 'mid', s1 >= 8);
      var py = gy + (ph ? 6.9 : 7.6) * s1; at(E.plan, { transform: 'translate(' + r3(sx) + ' ' + r3(py) + ') scale(' + r3(s) + ')' }); op(E.plan, (far - .75) * 4);
      // coils: down on the hook, hook away, chains on. Then up again before the plate
      var land = [sm(-.1, .3, v), sm(1.14, 1.3, v), sm(1.2, 1.36, v)], tie = [sm(.46, .66, v), sm(1.34, 1.44, v), sm(1.38, 1.48, v)], gone = [sm(3.02, 3.2, v), sm(3.05, 3.23, v), sm(3.08, 3.26, v)], high = 15, i;
      for (i = 0; i < 3; i++) { var up = (1 - land[i]) * (i ? 26 : 6.4) + gone[i] * 40, rel = i ? sm(1.23 + .05 * i, 1.35 + .05 * i, v) : sm(.36, .54, v), k = land[i] * (1 - gone[i]);
        at(E.c[i], { transform: 'translate(' + CX[i] + ' ' + -DECK + ')' }); at(sub[i].up, { transform: 'translate(0 ' + r3(-up) + ')' }); op(sub[i].up, up > 24 ? 0 : 1); op(sub[i].cr, i ? sm(1, 1.12, v) * (1 - gone[i] * 3) : 1 - gone[i] * 3); op(sub[i].cn, tie[i] * (1 - gone[i] * 6)); at(sub[i].hh, { transform: 'translate(0 ' + r3(-up - rel * (1 - gone[i]) * 34) + ')' }); op(sub[i].hh, rel >= .98 || up > 24 ? 0 : 1);
        op(E.t[i], clip((land[i] - .8) * 5) * (1 - gone[i] * 4)); op(sub[i].ct, tie[i]); }
      // the fourth: down, held over the deck, taken away
      var c4 = sm(2.18, 2.42, v), a4 = sm(2.76, 2.94, v), y4 = mix(24, 1.7, c4) + a4 * 26; at(E.c3, { transform: 'translate(' + CX4 + ' ' + r3(-DECK - y4) + ')' }); op(E.c3, y4 > 23.5 ? 0 : 1); var four = v > 2.3 && v < 2.84;
      // plate, then beams
      var pl = [sm(3.1, 3.28, v), sm(3.18, 3.36, v)], pg = sm(3.92, 4.06, v), b = sm(3.98, 4.16, v); for (i = 0; i < 2; i++) { var yp = (1 - pl[i]) * 22 + pg * 24; at(E.p[i], { transform: 'translate(' + PX[i] + ' ' + r3(-DECK - yp) + ')' }); op(E.p[i], yp > 21 ? 0 : 1); op(E.q[i], clip((pl[i] - .8) * 5) * (1 - pg * 5)); }
      at(E.bm, { transform: 'translate(' + BX + ' ' + r3(-DECK - (1 - b) * 22) + ')' }); op(E.bm, b < .04 ? 0 : 1); op(E.bt, (b - .8) * 5);
      // the bare deck: 12 + 6 + 6 + 12 feet of it
      var g = sm(1.42, 1.58, v), gf = 1 - sm(2.1, 2.18, v), y = -DECK - (ph ? 1.7 : 1.25), t = ph ? .95 : .5, run = 36 * g, segs = [[0, 12], [16, 22], [26, 32], [36, 48]], pad = ph ? .5 : .3;
      segs.forEach(function (a, j) { var n = Math.min(a[1] - a[0], Math.max(0, run)); run -= n; at(gaps[j], { d: n > .2 ? 'M' + r3(a[0] + pad) + ' ' + r3(y - t) + 'V' + r3(y + t) + 'M' + r3(a[0] + pad) + ' ' + y + 'H' + r3(a[0] + n - pad) + 'M' + r3(a[0] + n - pad) + ' ' + r3(y - t) + 'V' + r3(y + t) : '' }); at(lit[j], { width: n }); op(lit[j], n > .1 ? gf : 0); }); op(E.gap, gf);
      var fs = ph ? 54 : Math.min(92, Math.max(56, w * .09)), tx = ph ? 14 : sx, tyy = gy - 13.4 * s1 - (ph ? 34 : 24); if (!ph) tyy = Math.max(fs * .8, tyy); at(E.big, { x: tx, y: tyy, 'font-size': fs }); op(E.says, (v - 1.41) * 12 * gf); var n36 = Math.round(36 * g) + "'"; if (E.n.$t !== n36) { E.n.$t = n36; E.n.textContent = n36; }
      var ls = ph ? 14 : 16; at(E.la, { x: tx, y: gy + ls * 1.25 + 4, 'font-size': ls }); at(E.lb, { x: tx, y: py + 4.25 * s1 + ls * 1.3 + 2, 'font-size': ls }); op(E.la, ph ? 0 : (far - .8) * 5); op(E.lb, (far - .8) * 5);
      // up close over the truck: a stack of plate, then the beams end on
      var room = gy - 13.6 * s1, ki = Math.min(ph ? 9 : 11, room / 13), ix = ph ? 92 : sx + 96, iy = room - (ph ? 26 : 30) , o1 = clip((v - 3.34) * 9) * (1 - clip((v - 4) * 12)), o2 = clip((v - 4.28) * 9), kb = Math.min(ph ? (w - 60) / 12.2 : 54, (room - 30) / 4.6), by = room - 1.9 * kb - (ph ? 6 : 0);
      if (by < 2.6 * kb + ls * 1.6) by = 2.6 * kb + ls * 1.6;
      at(E.ic, { transform: 'translate(' + r3(ix) + ' ' + r3(iy) + ') scale(' + r3(ki) + ')' }); op(E.ic, o1); at(E.l1, { x: ix, y: iy - 7 * ki - 14, 'font-size': ls }); op(E.l1, o1); at(E.d1, { x: ix - 3.9 * ki, y: iy - 5.25 * ki + ls * .4, 'font-size': ls + 2 }); op(E.d1, o1);
      var bx = ph ? 14 + 4.25 * kb : sx + 4.25 * kb; at(E.ie, { transform: 'translate(' + r3(bx) + ' ' + r3(by) + ') scale(' + r3(kb) + ')' }); op(E.ie, o2); at(E.l2, { x: bx - 4.25 * kb, y: by - 2.36 * kb - 12, 'font-size': ls }); op(E.l2, o2); at(E.d2, { x: bx, y: by + 1.5 * kb + ls * 1.4, 'font-size': ls + 2 }); op(E.d2, o2);
      // one of them beside the rows, big enough to read as a beam
      var k1 = kb * (ph ? 3.4 : 2.35), x1 = bx + 4.25 * kb + (ph ? 28 : 64); at(E.i1, { transform: 'translate(' + r3(x1 + k1 / 2) + ' ' + r3(by + .8 * kb) + ') scale(' + r3(k1) + ')' }); op(E.i1, o2); at(E.l3, { x: x1, y: by + .8 * kb + ls * 1.4 + 6, 'font-size': ls }); op(E.l3, o2); var l3 = ph ? 'One beam' : 'One beam, up close'; if (E.l3.$t !== l3) { E.l3.$t = l3; E.l3.textContent = l3; }
      at(E.clp, { width: full, height: h + 8 }); at(E.fade, { height: h + 20 }); op(E.fade, ph ? 0 : 1 - far);
      var dn = function (a) { return a >= .93 ? 1 : 0; }, L = [0, 1, 2].map(function (i) { return dn(land[i]) * (gone[i] > .12 ? 0 : 1); }), nc = L[0] + L[1] + L[2], np = (dn(pl[0]) + dn(pl[1])) / 2 * (pg > .12 ? 0 : 1), nb = dn(b);
      return { lb: four ? 4 * LB : nc * LB + np * PLATE + nb * BEAMS, used: nc * 4 + np * 40 + nb * 40, tall: nb > .5 ? "2'0\"" : np > .4 ? '3 1/2"' : nc > .5 ? "4'0\"" : "0'0\"", over: four };
    };
  }

  /* ---- one coil three ways, on a piece of deck: a cabinet drawing, so the side that faces you keeps its true shape. x along the truck, y in from the near edge, z up ---- */
  var KX = .42, KY = .36, X0 = 11.5, Y0 = 4.25;
  var pt = function (x, y, z) { return [x + y * KX, -z - y * KY]; }, ln = function (a) { return a.map(function (p, i) { var q = pt.apply(0, p); return (i ? 'L' : 'M') + r3(q[0]) + ' ' + r3(q[1]); }).join(''); };
  function ring(f, r, a, b) { var o = [], i, n = 60; a = a || 0; b = b === undefined ? 2 * Math.PI : b; for (i = 0; i <= n; i++) { var t = a + (b - a) * i / n; o.push(f(r * Math.cos(t), r * Math.sin(t))); } return o; }
  function hull(p) { p = p.map(function (q) { return pt.apply(0, q); }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }); var c = function (o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }, h = function (l) { var o = []; l.forEach(function (q) { while (o.length > 1 && c(o[o.length - 2], o[o.length - 1], q) <= 0) o.pop(); o.push(q); }); o.pop(); return o; }; return 'M' + h(p).concat(h(p.slice().reverse())).map(function (q) { return r3(q[0]) + ' ' + r3(q[1]); }).join('L') + 'Z'; }
  function box(x, y, z, a, b, c, k) { return P(ln([[x, y, z], [x + a, y, z], [x + a, y, z + c], [x, y, z + c]]) + 'Z', k) + P(ln([[x, y, z + c], [x + a, y, z + c], [x + a, y + b, z + c], [x, y + b, z + c]]) + 'Z', k) + P(ln([[x + a, y, z], [x + a, y + b, z], [x + a, y + b, z + c], [x + a, y, z + c]]) + 'Z', k); }
  function bed() { var s = '', i, d = '', q = '', e = 90; s += P(ln([[0, 0, 0], [e, 0, 0], [e, 8.5, 0], [0, 8.5, 0]]) + 'Z', 'dk') + P(ln([[0, 0, 0], [e, 0, 0], [e, 0, -.55], [0, 0, -.55]]) + 'Z', 'de'); for (i = 1; i < 8; i++) d += ln([[0, i * 8.5 / 8, 0], [e, i * 8.5 / 8, 0]]); for (i = 1; i < e; i += 2) q += ln([[i, 0, -.12], [i, 0, -.38], [i + .34, 0, -.38], [i + .34, 0, -.12]]); return s + P(d, 'tf') + P(q, 'th'); }
  // the coil: two rims, the hull round both, the near rim, laps, the eye with the far edge of its bore
  function roll(f0, f1, id) { var s = P(hull(ring(f0, 2).concat(ring(f1, 2))), 'cl') + P(ln(ring(f1, 2)) + 'Z', 'fc'); [1.05, 1.24, 1.43, 1.62, 1.81].forEach(function (r) { s += P(ln(ring(f1, r)) + 'Z', 'tf'); });
    return s + P(ln(ring(f1, EYE)) + 'Z', 'ey') + '<clipPath id="' + id + '">' + P(ln(ring(f1, EYE)) + 'Z', '') + '</clipPath><g clip-path="url(#' + id + ')">' + P(ln(ring(f0, EYE)) + 'Z', 'th') + '</g>'; }
  // a chain draws on with the page's --q: a plain line in a mask runs along it
  function tie(list, id) { return '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="-5" y="-20" width="60" height="30">' + list.map(function (a) { return '<path class="mk" pathLength="1" d="' + ln(a[0]) + '" style="--a:' + a[1] + ';--b:' + a[2] + '"/>'; }).join('') + '</mask><g mask="url(#' + id + ')">' + P(list.map(function (a) { return ln(a[0]); }).join(''), 'cn') + '</g>'; }
  // a bar .5' high touches the coil with its inner top corner, this far out from under the center
  var TOUCH = Math.sqrt(R0 * R0 - Math.pow(LIFT + R0 - .5, 2));
  var views = {
    sky: function () { var z0 = 0, z1 = z0 + WIDE, f = function (z) { return function (a, b) { return [X0 + a, Y0 + b, z]; }; }, near = [], far = [], top = [], L = Math.hypot(3.5, Y0), c = 3.5 / L * 2, d = Y0 / L * 2;
      [[-1, 0], [1, .22]].forEach(function (k) { var x = k[0], q = k[1]; near.push([[[X0 + x * 3.5, 0, 0], [X0 + x * c, Y0 - d, z1]], q, .16]); top.push([[[X0 + x * c, Y0 - d, z1], [X0 - x * c, Y0 + d, z1]], q + .16, .16]); far.push([[[X0 - x * c, Y0 + d, z1], [X0 - x * 3.5, 8.5, 0]], q + .32, .12]); });
      near.push([[[X0, 0, 0], [X0, Y0 - 2, z1]], .5, .16]); top.push([[[X0, Y0 - 2, z1], [X0, Y0 + 2, z1]], .66, .16]); far.push([[[X0, Y0 + 2, z1], [X0, 8.5, 0]], .82, .12]);
      return bed() + tie(far, 'esf') + roll(f(z0), f(z1), 'ese') + box(X0 + 2, Y0 - 1.6, 0, .35, 3.2, .35, 'wd') + tie(top.concat(near), 'esn'); },
    side: function () { var z = LIFT + R0, f = function (y) { return function (a, b) { return [X0 + a, y, z + b]; }; }, n = Y0 - WIDE / 2, r = n + WIDE;
      var bar = function (x) { return box(x, n - .7, 0, .4, WIDE + 1.4, .5, 'wd'); };
      return bed() + tie([[[[X0 + .45, r, z - .6], [X0 + 3.4, 8.5, 0]], .5, .22], [[[X0 - .45, r, z - .6], [X0 - 3.4, 8.5, 0]], .72, .22]], 'edf') + bar(X0 - TOUCH - .4) + bar(X0 + TOUCH) + roll(f(r), f(n), 'ede') + box(X0 - 2.1, n - .45, 0, 4.2, .16, .2, 'tk') + tie([[[[X0 + .45, n, z - .58], [X0 + 3.4, 0, 0]], .06, .26], [[[X0 - .45, n, z - .58], [X0 - 3.4, 0, 0]], .3, .26]], 'edn'); },
    front: function () { var z = LIFT + R0, f = function (x) { return function (a, b) { return [x, Y0 + a, z + b]; }; }, a = X0 - WIDE / 2, b = a + WIDE, D = Math.hypot(Y0, z), g = Math.atan2(-z, -Y0), k = Math.acos(R0 / D), t0 = g - k + 2 * Math.PI, sil = Math.atan2(1, KY), far = [], near = [];
      [a + .55, b - .55].forEach(function (x, i) { var F = function (p, q) { return [x, Y0 + p, z + q]; }; near.push([[[x, 0, 0]].concat(ring(F, R0 + .03, t0, sil)), .06 + i * .4, .34]); far.push([[[x, 8.5, 0]].concat(ring(F, R0 + .03, Math.PI - t0, sil)).reverse(), .4 + i * .4, .14]); });
      return bed() + tie(far, 'eff') + box(a - .5, Y0 + TOUCH, 0, WIDE + .5, .4, .5, 'wd') + roll(f(a), f(b), 'efe') + box(a - .5, Y0 - TOUCH - .4, 0, WIDE + .5, .4, .5, 'wd') + box(b, Y0 - 1.75, 0, .35, 3.5, .75, 'wd') + tie(near, 'efn'); }
  };

  if (window.__bake) { window.LS = { stage: stage, views: views, P: P, B: B, C: C, T: T, G: G }; return; }
  var still = matchMedia('(prefers-reduced-motion:reduce)'), low = matchMedia('(max-height:599px)'); if (still.matches || low.matches) return;

  /* ---- motion ---- */
  var head = doc.querySelector('.hd'), stg = $('.stg'), big = $('#ld-live'), steps = all('.gst>li'), num = all('.num dd'), marks = all('[data-q]'), D, V = null, Y = null, due = 0, size = {};
  all('.fin', stg).forEach(function (e) { e.remove(); }); m.classList.add('mo'); D = new stage(big);
  function lay() { m.style.setProperty('--hs', head.offsetHeight + 'px'); size = { w: big.clientWidth || big.parentNode.clientWidth, h: big.clientHeight }; big.setAttribute('viewBox', '0 0 ' + size.w + ' ' + size.h); }
  function zoom() { return big.getBoundingClientRect().width / size.w || 1; }
  function say(e, t, o) { if (e.$t !== t) { e.$t = t; e.textContent = t; } on(e.parentNode, 'ovr', o); }
  function frame() {
    due = 0; var vh = innerHeight, y0 = scrollY, tb = stg.getBoundingClientRect(), box = big.getBoundingClientRect(), Z = box.width / size.w || 1, hs = head.getBoundingClientRect().height;
    // which step is being read: each one's words wait at the same place, and its drawing runs while they do
    var under = innerWidth < 900, line = under ? tb.top + tb.height + 18 * Z : hs + (vh - hs) * .3, lead = vh * (under ? .13 : .3), t = steps.map(function (e) { return e.getBoundingClientRect(); }), v = 0, i; for (i = 0; i < t.length; i++) if (line + lead >= t[i].top) v = i + clip((line + lead - t[i].top) / t[i].height);
    var want = y0 + vh * .66, left = doc.documentElement.scrollHeight - vh - y0; if (left < vh * .33) want += (vh * .33 - left) * .6;
    if (V === null || Math.abs(v - V) > 2.5) V = v; else V += (v - V) * .17; if (Math.abs(v - V) < .0008) V = v; if (Y === null || Math.abs(want - Y) > vh * 2.5) Y = want; else Y += (want - Y) * .17; if (Math.abs(want - Y) < .4) Y = want;
    if (tb.bottom > -vh && tb.top < vh * 1.5) {
      var o = D.at(V, size.w, size.h, Math.max(0, (innerWidth - box.right) / Z)); say(num[0], (Math.round(o.lb / 100) * 100).toLocaleString('en-US'), o.over); say(num[1], Math.round(o.used) + "'"); say(num[2], o.tall); steps.forEach(function (e, j) { on(e, 'on', Math.floor(Math.min(4.99, v)) === j); });
    }
    marks.forEach(function (e) { var b = e.getBoundingClientRect(), n = clip((Y - y0 - b.top) / b.height); css(e, '--q', n); on(e, 'on', n >= .5); });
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
