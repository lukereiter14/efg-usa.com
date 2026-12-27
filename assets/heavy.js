/* Heavy haul only. One sample load, a steel tank 14'0" wide and 16'5" tall on the trailer, drawn to scale in feet.
   Every drawing is also written finished into heavy-haul.html by tools/make-heavy.js, so without this file, with less motion asked for, or in a window under 600 px high, the page is complete.
   It reads the scroll and never changes it. The drawing follows with the same short glide as assets/sys.js, both ways. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', doc = document, m = doc.querySelector('main.hv'); if (!m) return;
  var $ = function (s, r) { return (r || m).querySelector(s); }, all = function (s, r) { return [].slice.call((r || m).querySelectorAll(s)); };
  var clip = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; }, mix = function (a, b, t) { return a + (b - a) * t; }, ease = function (t) { t = clip(t); return t * t * (3 - 2 * t); }, sm = function (a, b, v) { return ease((v - a) / (b - a)); };
  var r3 = function (n) { return Math.round(n * 1000) / 1000; };
  function at(e, a) { for (var k in a) { var v = a[k]; if (typeof v === 'number') v = r3(v); v = '' + v; if (e['$' + k] !== v) { e['$' + k] = v; e.setAttribute(k, v); } } }
  function op(e, v) { at(e, { opacity: clip(v) }); }
  function on(e, c, v) { v = !!v; if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } }
  function css(e, k, v) { v = v.toFixed(4); if (e['$' + k] !== v) { e['$' + k] = v; e.style.setProperty(k, v); } }
  function feet(v) { var i = Math.round(v * 12); return Math.floor(i / 12) + "'" + (i % 12) + '"'; }

  /* ---- the pieces, as strings. c class, coordinates in feet ---- */
  var P = function (d, c, x) { return '<path class="' + c + '" d="' + d + '"' + (x || '') + '/>'; }, C = function (x, y, r, c) { return '<circle class="' + c + '" cx="' + r3(x) + '" cy="' + r3(y) + '" r="' + r3(r) + '"/>'; };
  var B = function (x, y, w, h, c, r) { return '<rect class="' + c + '" x="' + r3(x) + '" y="' + r3(y) + '" width="' + r3(w) + '" height="' + r3(h) + '"' + (r ? ' rx="' + r + '"' : '') + '/>'; }, T = function (x, y, t, c) { return '<text x="' + x + '" y="' + y + '" class="' + c + '">' + t + '</text>'; }, G = function (id, s, x) { return '<g' + (id ? ' class="' + id + '"' : '') + (x || '') + '>' + s + '</g>'; };
  function wheel(x, c) { var s = C(x, -1.7, 1.68, 'ty'), i; s += C(x, -1.7, 1.02, 'ri') + C(x, -1.7, .36, 'ri'); for (i = 0; i < 6; i++) s += C(x + .69 * Math.cos(i * 1.047), -1.7 + .69 * Math.sin(i * 1.047), .09, 'dt'); return G('wh ' + (c || ''), s); }
  // US conventional, day at the wheel: fifth wheel at 0, nose at 22.1
  function tractor() {
    return P('M-4.6 -3.4H19.8V-4.2H7.5', 'de') + P('M22.1 -2.2V-4Q22.1 -4.4 21.7 -4.4L21.5 -7.8Q21.4 -8.3 20.7 -8.4L14.7 -9.1L14.5 -3H16.1Q16.3 -4.9 18.5 -4.9Q20.6 -4.9 20.9 -2.6V-2.2Z', 'bd') + P('M21.3 -4.7L21.55 -5M21.3 -5.4L21.6 -5.7M21.25 -6.1L21.5 -6.4M21.2 -6.8L21.5 -7.1M15.2 -8.6V-3.4M16.4 -8.4H20.3', 'th')
      + P('M14.7 -9.1L13.2 -12.4Q13 -12.8 12.5 -12.8H10.3V-2.6H14.5Z', 'bd') + P('M13.9 -9.2L12.8 -11.8Q12.7 -12 12.4 -12H11.2V-8.8H13.7Z', 'gl') + P('M14.1 -8.4V-3H10.7V-8.4ZM11 -7.8H11.8', 'th')
      + P('M10.3 -2.6V-13.1Q10.1 -13.4 9.5 -13.4H5.9V-2.6Z', 'bd') + B(7.8, -11.6, 1.6, 1.2, 'gl', .2) + P('M6.3 -6H9.9M6.3 -12.4H9.9M8.1 -6V-2.9', 'th') + B(6.5, -2.6, 3.6, 1.4, 'tk', .7) + B(10.5, -2.4, 3.6, 1.2, 'tk', .6) + P('M7.4 -2.6V-1.2M9.2 -2.6V-1.2M11.4 -2.4V-1.2M13.2 -2.4V-1.2', 'th')
      + B(5.1, -13.4, .5, 10.6, 'tk', .2) + P('M5.1 -10.4H5.6M14.5 -10.4V-11.8', 'h2') + B(14.3, -11.3, .5, 1.8, 'tk', .1) + B(21.6, -3.3, .8, 1.1, 'tk', .2) + C(20.4, -6.3, .42, 'dt') + P('M-1.7 -4.2L-1.1 -4.7H1.3L1.9 -4.2', 'h2') + P('M-4.4 -4.1Q-2.2 -5 0 -4.1M0 -4.1Q2.2 -5 4.5 -4.1', 'th') + wheel(-2.2) + wheel(2.2) + wheel(18.5);
  }
  function pickup(pole) {
    return P('M.1 -1.6V-4.3H6.9V-6.1Q6.9 -6.45 7.3 -6.45H11.5Q11.9 -6.45 12.2 -6.15L13.9 -4.5L18.3 -4.25Q18.9 -4.2 18.9 -3.6V-1.6Z', 'bd') + P('M7.3 -4.5V-6H9.5V-4.5ZM9.9 -4.5V-6H11.5L13 -4.5Z', 'gl') + P('M6.9 -4.3V-1.8M9.7 -4.5V-1.8M13.2 -4.4V-2.6M0 -3.2H6.9M17.6 -4.2V-3.4H18.9', 'th') + [4, 15.2].map(function (x) { return C(x, -1.3, 1.28, 'ty') + C(x, -1.3, .7, 'ri'); }).join('') + B(8.1, -7.05, 3, .6, 'dt') + (pole ? P('', 'h1 pole') : '');
  }
  // what changes in the side view: h deck, k how far it has sunk into a well, W well length, B how far the frame runs back past the wheels
  function deck(h, k, W, back) {
    var hb = mix(5, 3.9, k), y = -h, fr = W + 10.5, t = r3;
    return 'M' + t(-back) + ' ' + t(-hb) + 'L' + t(mix(0, -1.4, k)) + ' ' + t(-hb) + 'L0 ' + t(y) + 'H' + t(W) + 'L' + t(W + 1.8 * k) + ' -5.05H' + t(fr) + 'V-4.3H' + t(W + mix(1, 2.9, k)) + 'L' + t(W + .7 * k) + ' ' + t(y + .95) + 'H-.5L' + t(mix(-1, -2.1, k)) + ' ' + t(-hb + .85) + 'H' + t(-back) + 'Z';
  }
  function tankSide(L, D, W, h) { var r = D / 2, b = -(h + .4), t = b - D, x0 = (W - L) / 2, x1 = x0 + L, e = Math.min(r * .42, 3), f = r3; return 'M' + f(x0 + e) + ' ' + f(t) + 'H' + f(x1 - e) + 'C' + f(x1 + .25) + ' ' + f(t) + ' ' + f(x1 + .25) + ' ' + f(b) + ' ' + f(x1 - e) + ' ' + f(b) + 'H' + f(x0 + e) + 'C' + f(x0 - .25) + ' ' + f(b) + ' ' + f(x0 - .25) + ' ' + f(t) + ' ' + f(x0 + e) + ' ' + f(t) + 'Z'; }
  var jeep = function () { return P('M-3.4 -3.4H5.4L7.2 -4.4H15V-5H6.9L5.2 -4H-3.4Z', 'de') + wheel(-1.6) + wheel(2.8); }, booster = function () { return P('M0 -2.9V-3.7H-4.6L-5 -4.1H-12.5V-3.3H-4.7L-4.3 -2.9Z', 'de') + wheel(-6.8) + wheel(-11); };

  /* seen from above, nose at y 0 and the body running up, to be turned round each hitch */
  var ty = function (x, y) { return B(x, y - 1.6, .9, 3.2, 'ty', .2); }, duals = function (y) { return [-4.5, -3.45, 2.55, 3.6].map(function (x) { return ty(x, y); }).join(''); };
  function tractorTop() { // origin at the fifth wheel, nose at +22.1
    return B(-1.7, -4.8, 3.4, 21, 'de') + duals(-2.2) + duals(2.2) + ty(-4.5, 18.5) + ty(3.6, 18.5) + P('M-3.9 21.3Q-3.9 22.1 -3 22.1H3Q3.9 22.1 3.9 21.3L3.7 14H-3.7Z', 'bd') + P('M-2.1 21.7L-2.5 14.4M2.1 21.7L2.5 14.4', 'th') + B(-4.1, 5.9, 8.2, 8.5, 'bd', .4) + P('M-3.4 14.2H3.4L2.9 12.5H-2.9Z', 'gl') + P('M-4.1 10.3H4.1', 'th') + B(-2.5, 6.8, 5, 2.6, 'th', .2) + B(-5.2, 12.8, 1, .5, 'tk') + B(4.2, 12.8, 1, .5, 'tk') + C(-4.5, 5.3, .35, 'tk') + C(4.5, 5.3, .35, 'tk') + C(0, 0, 1.5, 'tk');
  }
  function trailerTop(W, n) { // origin at the kingpin
    var s = P('M-1.6 1.2H1.6L2.3 -6L4.25 -8V-' + (W + 21.3) + 'H-4.25V-8L-2.3 -6Z', 'de') + P('M-4.25 -' + (W + 8) + 'H4.25M-4.25 -' + (W + 9.6) + 'H4.25', 'th'), i; for (i = 2; i < W; i += 2.4) s += P('M-4.25 -' + r3(8 + i) + 'H4.25', 'tf');
    for (i = 0; i < n; i++) s += duals(-(W + 11 + 4.3 * i)); return s;
  }
  function tankTop(D, L, W) { // sits in the well; what stands past 8'6" is orange
    var a = -(8 + W / 2) - L / 2, r = D / 2, e = 2.6, f = r3, d = 'M' + f(-r) + ' ' + f(a + e) + 'C' + f(-r) + ' ' + f(a - .4) + ' ' + f(r) + ' ' + f(a - .4) + ' ' + f(r) + ' ' + f(a + e) + 'V' + f(a + L - e) + 'C' + f(r) + ' ' + f(a + L + .4) + ' ' + f(-r) + ' ' + f(a + L + .4) + ' ' + f(-r) + ' ' + f(a + L - e) + 'Z', s = P(d, 'ov'), i, id = 'k' + Math.round(D * 10) + L;
    s += '<clipPath id="' + id + '"><rect x="-4.25" y="-200" width="8.5" height="400"/></clipPath>' + P(d, 'wtf', ' clip-path="url(#' + id + ')"') + P(d, 'h2');
    for (i = 0; i <= 5; i++) s += P('M' + f(-r) + ' ' + f(a + e + (L - 2 * e) * i / 5) + 'H' + f(r), 'sk'); s += C(0, a + L * .5, 1.1, 'sk') + C(0, a + L * .5, .7, 'sk') + C(0, a + L * .22, .5, 'sk') + C(0, a + L * .78, .5, 'sk');
    for (i = 0; i < 4; i++) { var y = f(a + L * (.14 + .24 * i)); s += P('M' + f(-r) + ' ' + y + 'L-4.25 ' + f(+y + 1.4) + 'M' + f(r) + ' ' + y + 'L4.25 ' + f(+y + 1.4), 'h2'); }
    return s;
  }
  var jeepTop = function () { return P('M-1.4 1.4H1.4V-7L2 -8.4V-16.4H-2V-8.4L-1.4 -7Z', 'de') + duals(-10.2) + duals(-14.6) + P('M-4 -8.6H4M-4 -16.2H4', 'th'); }, boosterTop = function () { return P('M-1 0H1V-4.6H3.4V-12.5H-3.4V-4.6H-1Z', 'de') + duals(-6.8) + duals(-11); };
  var carTop = function () { return B(-3.4, -5.6, .8, 2.6, 'ty') + B(2.6, -5.6, .8, 2.6, 'ty') + B(-3.4, -16.6, .8, 2.6, 'ty') + B(2.6, -16.6, .8, 2.6, 'ty') + B(-3.3, -19, 6.6, 19, 'bd', .9) + B(-2.9, -18.6, 5.8, 7, 'th', .3) + P('M-2.7 -5.6H2.7L2.4 -7.4H-2.4Z', 'gl') + P('M-2.4 -10.4H2.4L2.6 -11.2H-2.6Z', 'gl') + B(-2.6, -9.5, 5.2, .8, 'dt'); };

  /* ---- the big drawing: from behind and from the side, in one picture ---- */
  function stage(svg) {
    var R = {}, S = {}, F = {}, id = svg.id;
    svg.innerHTML = '<defs><clipPath id="' + id + 'a"><rect x="-4.25" y="-13.5" width="8.5" height="14"/></clipPath><clipPath id="' + id + 'b"><rect x="-300" y="-13.5" width="700" height="14"/></clipPath><clipPath id="' + id + 'c"><rect class="cl" x="0" y="-40" height="2000"/></clipPath><linearGradient id="' + id + 'g"><stop stop-color="#121518"/><stop offset="1" stop-color="#121518" stop-opacity="0"/></linearGradient></defs>'
      + '<g clip-path="url(#' + id + 'c)"><g class="side">' + P('M-400 0H500', 'gr') + G('tk1', P('', 'ov') + P('', 'fi', ' clip-path="url(#' + id + 'b)"') + P('', 'th seam') + P('', 'h1 line')) + P('', 'sad') + P('M-400 -13.5H500', 'box') + P('', 'cn')
      + G('bo', booster()) + P('', 'de dk') + P('', 'th rib') + wheel(-3) + wheel(-7.3) + wheel(-11.6, 'w3') + P('', 'h2 leg') + G('je', jeep()) + G('tr', tractor()) + G('e1', pickup(1)) + G('e2', pickup(0))
      + G('brk', P('M-9 1V3.2M39 1V3.2M-9 2.1H39', 'h2') + '<rect class="lbb"/>' + T(15, 2.1, "48'", 'tl')) + '</g></g><rect class="fade" x="0" y="0" width="54" fill="url(#' + id + 'g)"/>'
      + '<g class="rear">' + P('M-14 0H14', 'gr') + P('M-6 .1V.75M6 .1V.75M-6 .42H-4.25M4.25 .42H6', 'dm') + P('M-4.25 .1V.75M4.25 .1V.75M-4.25 .42H4.25', 'h2')
      + G('pc', C(0, 0, 1, 'ov') + '<g clip-path="url(#' + id + 'a)">' + C(0, 0, 1, 'fi') + '</g>' + C(0, 0, 1, 'th kn') + C(0, 0, 1, 'th kn') + P('', 'th se') + G('mw', C(0, 0, 1.05, 'h2') + C(0, 0, .78, 'th') + [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return C(.92 * Math.cos(i * .785), .92 * Math.sin(i * .785), .07, 'dt'); }).join('')) + P('', 'h2 lug') + C(0, 0, 1, 'h1 rim')) + P('', 'cn') + P('', 'sad')
      + G('', [-4.2, -3.25, 2.4, 3.35].map(function (x) { return B(x, -3.4, .85, 3.4, 'ty', .2); }).join('') + P('M-2.4 -1.7H2.4', 'h2') + G('fr', P('M-4.25 .95V2.6H-2.4V.95M4.25 .95V2.6H2.4V.95', 'bd') + B(-4.25, 0, 8.5, .95, 'de') + [-3.8, -3.35, -2.9, 2.9, 3.35, 3.8].map(function (x) { return C(x, .5, .16, 'dt'); }).join('') + P('M-.8 .5H.8', 'h2')))
      + G('sg', B(-3.5, -.75, 7, 1.5, 'sgn') + '<text class="sgt" y=".43" font-size="1.25" textLength="6.5" lengthAdjust="spacingAndGlyphs">OVERSIZE LOAD</text>') + B(0, 0, 1.5, 1.5, 'fl') + B(0, 0, 1.5, 1.5, 'fl')
      + P('M-4.25 0V-13.5H4.25V0', 'box') + P('M-13.6 -13.5H-4.25', 'ext') + T(0, 0, "8'6\"", 'tl wl') + T(6, 0, "12' lane", 'tx ln') + T(-13.6, 0, "13'6\"", 'tl hl') + T(-13.6, 0, 'Most states', 'tx h2l')
      + G('br', B(-14, -2.5, 28, 1.1, 'bs') + P('M-14 -2.5H14M-14 -1.4H14M-14 0H14M-14 -.22H14M-14 -1.18H14', 'h2') + P('M-12 -1.18V-.22M-8.5 -1.18V-.22M-5.1 -1.18V-.22M-1.7 -1.18V-.22M1.7 -1.18V-.22M5.1 -1.18V-.22M8.5 -1.18V-.22M12 -1.18V-.22', 'th') + G('cl2', B(0, -1.95, 3.9, 1.6, 'sgn') + '<text class="sgt" x="1.95" y="-.72" font-size="1.2">15\'6"</text>')) + B(-3.4, -16.4, 6.8, .9, 'hit') + '</g>';
    var side = $('.side', svg), rear = $('.rear', svg), q = function (s, r) { return $(s, r); };
    S = { ov: q('.ov', side), fi: q('.fi', side), li: q('.line', side), se: q('.seam', side), sad: q('.sad', side), cn: q('.cn', side), dk: q('.dk', side), rib: q('.rib', side), bo: q('.bo', side), je: q('.je', side), tr: q('.tr', side), w3: q('.w3', side), leg: q('.leg', side), e1: q('.e1', side), e2: q('.e2', side), pole: q('.pole', side), brk: q('.brk', side), bt: q('.brk text', side), bb: q('.lbb', side) };
    R = { ov: q('.ov', rear), fi: q('.fi', rear), kn: all('.kn', rear), se: q('.se', rear), mw: q('.mw', rear), lug: q('.lug', rear), rim: q('.rim', rear), pc: q('.pc', rear), cn: q('.cn', rear), sad: q('.sad', rear), fr: q('.fr', rear), sg: q('.sg', rear), fl: all('.fl', rear), br: q('.br', rear), hit: q('.hit', rear), cl: q('.cl2', rear), tx: all('text:not(.sgt)', rear), ln: q('.ln', rear), wl: q('.wl', rear), hl: q('.hl', rear), h2: q('.h2l', rear), ext: q('.ext', rear) };
    F = { cl: q('.cl', svg), fade: q('.fade', svg) };

    function drawRear(s) {
      var r = s.D / 2, cy = -(s.h + .4 + r), hb = mix(5, 3.9, s.k), n = r * .9, w = function (a, k) { return r3(k * Math.cos(a)) + ' ' + r3(cy + k * Math.sin(a)); };
      [R.ov, R.fi, R.rim].forEach(function (e) { at(e, { cy: cy, r: r }); }); at(R.kn[0], { cy: cy, r: r * .95 }); at(R.kn[1], { cy: cy, r: n });
      at(R.se, { d: 'M' + w(2.75, n) + 'L' + w(-.98, n) + 'M' + w(2.05, n) + 'L' + w(-.28, n) }); at(R.mw, { transform: 'translate(0 ' + r3(cy + r * .1) + ')' }); at(R.lug, { d: 'M-.5 ' + r3(cy - r + .1) + 'V' + r3(cy - r - .35) + 'Q0 ' + r3(cy - r - .8) + ' .5 ' + r3(cy - r - .35) + 'V' + r3(cy - r + .1) });
      var a = .42, x = r3(r * Math.cos(a)), y = r3(cy + r * Math.sin(a)), z = Math.min(3.4, r * .72), b = r3(cy + Math.sqrt(r * r - z * z));
      at(R.sad, { d: 'M' + -z + ' ' + b + 'L' + -(z + .1) + ' ' + r3(-hb) + 'H' + r3(z + .1) + 'L' + r3(z) + ' ' + b + 'A' + r + ' ' + r + ' 0 0 1 ' + -z + ' ' + b + 'Z' });
      at(R.cn, { d: 'M' + -x + ' ' + y + 'L-4 ' + r3(-hb) + 'M' + x + ' ' + y + 'L4 ' + r3(-hb) }); at(R.fr, { transform: 'translate(0 ' + r3(-hb) + ')' }); at(R.sg, { transform: 'translate(0 ' + r3(-(hb + 1.45)) + ')' }); op(R.sg, s.sg);
      at(R.fl[0], { x: -r - .75, y: cy - .75 }); at(R.fl[1], { x: r - .75, y: cy - .75 }); op(R.fl[0], s.sg); op(R.fl[1], s.sg);
      at(R.br, { transform: 'translate(0 ' + r3(-15.5 - (1 - s.br) * 5) + ')' }); op(R.br, s.br * 1.6); op(R.hit, (s.br - .9) * 10); return { r: r, cy: cy };
    }
    function drawSide(s) {
      var h = s.h, k = s.k, W = s.W, a3 = s.a3, kp = W + 8, fr = kp + 2.5, fw = kp + 13 * s.aj, back = 9 + 4.3 * a3, r = s.D / 2, b = -(h + .4), t = b - s.D, x0 = (W - s.L) / 2, e = Math.min(r * .42, 3), i, d;
      at(S.dk, { d: deck(h, k, W, back) }); for (i = 1, d = ''; i < W / 2.4; i++) d += 'M' + r3(i * 2.4) + ' ' + r3(-h) + 'V' + r3(-h + .95); at(S.rib, { d: d }); at(S.leg, { d: 'M' + r3(W + 1) + ' -4.3V-1.4M' + r3(W + .4) + ' -1.4H' + r3(W + 1.6) }); op(S.leg, 1 - k * 2); op(S.w3, a3 * 2); at(S.w3, { transform: 'translate(0 ' + r3(-(1 - a3) * 5) + ')' });
      at(S.bo, { transform: 'translate(' + r3(-back - (1 - s.ab) * 16) + ' 0)' }); op(S.bo, s.ab * 1.6); at(S.je, { transform: 'translate(' + r3(kp) + ' 0)' }); op(S.je, s.aj * 1.6); at(S.tr, { transform: 'translate(' + r3(fw) + ' 0)' });
      d = tankSide(s.L, s.D, W, h); at(S.ov, { d: d }); at(S.fi, { d: d }); at(S.li, { d: d });
      var n = 6, q = ''; for (i = 0; i <= n; i++) { var x = r3(x0 + e + (s.L - 2 * e) * i / n); q += 'M' + x + ' ' + r3(t) + 'V' + r3(b); } var c = r3(x0 + s.L * .5); q += 'M' + r3(+c - 1.1) + ' ' + r3(t + r) + 'a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0 -2.2 0M' + r3(+c - .75) + ' ' + r3(t + r) + 'a.75 .75 0 1 0 1.5 0a.75 .75 0 1 0 -1.5 0'; at(S.se, { d: q });
      for (i = 0, q = '', d = ''; i < 4; i++) { var y = x0 + s.L * (.14 + .24 * i); q += 'M' + r3(y - 1.7) + ' ' + r3(b + .4) + 'L' + r3(y) + ' ' + r3(b - r * .75) + 'L' + r3(y + 1.7) + ' ' + r3(b + .4); } for (i = 0; i < 3; i++) { y = x0 + s.L * (.2 + .3 * i); d += 'M' + r3(y - .8) + ' ' + r3(b + .4) + 'V' + r3(b - 1.1) + 'H' + r3(y + .8) + 'V' + r3(b + .4) + 'Z'; } at(S.cn, { d: q }); at(S.sad, { d: d });
      var rearX = -back - 12.5 * s.ab, front = fw + 22.1, ex = front + 7 + (1 - s.ec) * 26, e2 = rearX - 26 - (1 - s.ec) * 26; at(S.e1, { transform: 'translate(' + r3(ex) + ' 0)' }); at(S.e2, { transform: 'translate(' + r3(e2) + ' 0)' }); at(S.pole, { d: 'M18.2 -3.7V' + r3(-(h + .4 + s.D + .45)) });
      return { len: front - rearX, ax: 5 + (a3 > .5) + 2 * (s.ab > .5) + 2 * (s.aj > .5), l: mix(rearX - 1.5, e2 - 2, s.ec), g: mix(front + 1.5, ex + 20.5, s.ec), front: front };
    }
    // v runs 0 to 7, one unit a step. Everything the drawing shows is worked out from it, so it runs back the same way
    // A phone in a short window (a browser's bars showing) gets one view at a time, large: from behind for width, height and the bridge, from the side for escorts, length and axles
    this.at = function (v, w, h, bleed, list) {
      var one = w < 620 && h < 380;
      var s = { D: 8 + 2 * sm(1.08, 1.6, v) + 4 * sm(3.05, 3.5, v), k: sm(2.1, 2.65, v), sg: sm(1.4, 1.65, v), ec: one ? sm(3.52, 3.68, v) : sm(3.4, 3.85, v), L: 26 + 20 * sm(4.24, 4.84, v), W: 28.5 + 19.5 * sm(4.24, 4.84, v), a3: sm(5.12, 5.3, v), ab: sm(5.34, 5.56, v), aj: sm(5.66, 5.86, v), br: sm(6.24, 6.6, v) }; s.h = 5 - 3 * s.k;
      var a = drawRear(s), b = drawSide(s), ph = w < 620, z = sm(3.98, 4.22, v) * (1 - sm(5.98, 6.26, v)), sv = one ? sm(3.44, 3.62, v) * (1 - sm(6, 6.22, v)) : 1, full = w + (bleed || 0);
      var A = one ? { r: Math.min((w / 2 - 88) / 6.5, (h - 50) / 18.3) } : ph ? { r: Math.min(w / 23.2, h * .755 / 20.4), rx: w / 2, ry: 0 } : { r: Math.min(w * .7 / 28, h * .73 / 20.6), rx: w * .36, ry: 0 }; if (one) A.r = mix(Math.max(A.r, Math.min((w / 2 - 88) / 4.6, (h - 50) / 15.6)), A.r, sm(1.08, 1.6, v)); // the legal load is small, so it starts closer and backs off as it grows
      A.ry = 18.6 * A.r; var small = one ? 1 : Math.min(1, Math.max(.62, 11.4 / A.r)), rs = A.r * mix(1, small, z), ry = one ? h - 30 : 18.6 * rs + (ph ? 2 : 4) * (1 - z), rx = one ? w / 2 : A.rx;
      var low = ph ? 14 : 34, sa = Math.min(w / (b.g - b.l), (h - A.ry - Math.max(1.4 * A.r, 27) - low - (ph ? 0 : 14)) / 17.4), sb = Math.min((h - 18.6 * A.r * small - 1.6 * A.r * small - 40) / 18.2, w / (ph ? 41 : 84), list ? (h - 48 - list) / 17.4 : 99), ss = Math.exp(mix(Math.log(sa), Math.log(sb), z)), half = w / sb / 2;
      var c0 = -12 + half, cE = Math.max(c0, 63 - half), cR = -28 + half, cF = 84 - half, cam = v < 5 ? mix(c0, cE, sm(4.3, 4.82, v)) : v < 5.6 ? mix(cE, cR, sm(4.98, 5.14, v)) : mix(cR, cF, sm(5.6, 5.74, v)), cx = mix((b.l + b.g) / 2, cam, z), foot = 38;
      if (one) { // the convoy at one readable size: past the front escort, along the load, to the one behind
        var sc = w / 62; sb = Math.min((h - 70) / 18.2, w / 42); half = w / sb / 2; c0 = -12 + half; cam = v < 5 ? mix(c0, Math.max(c0, 63 - half), sm(4.3, 4.82, v)) : v < 5.6 ? mix(Math.max(c0, 63 - half), -28 + half, sm(4.98, 5.14, v)) : mix(-28 + half, 84 - half, sm(5.6, 5.74, v));
        ss = Math.exp(mix(Math.log(sc), Math.log(sb), z)); cx = mix(mix(b.g - 28.5, b.l + 29, sm(3.68, 3.96, v)), cam, z); low = foot = Math.max(38, (h - 17 * ss) / 2); at(side.parentNode, { opacity: clip(sv * 2 - 1) }); at(rear, { opacity: clip(1 - sv * 2) });
      } else { at(side.parentNode, { opacity: 1 }); at(rear, { opacity: 1 }); }
      var sx = w / 2 - cx * ss, sy = h - mix(low, foot, z);
      op(S.e1, s.ec * 1.4 * (1 - z)); op(S.e2, s.ec * 1.4 * (1 - z)); at(rear, { transform: 'translate(' + r3(rx) + ' ' + r3(ry) + ') scale(' + r3(rs) + ')' }); at(side, { transform: 'translate(' + r3(sx) + ' ' + r3(sy) + ') scale(' + r3(ss) + ')' }); on(side, 'tiny', ss < 4); on(side, 'mid', ss >= 4 && ss < 7); on(rear, 'tiny', rs < 7);
      var f = (ph ? 14 : 16) / rs; R.tx.forEach(function (e) { at(e, { 'font-size': f }); }); at(R.ln, { x: 4.9, y: .75 + f * .9 }); at(R.wl, { y: .75 + f * .9 }); var lx = Math.max(-13.6, -(rx - 14) / rs); at(R.cl, { transform: 'translate(' + r3(-lx - 3.9) + ' 0)' }); at(R.hl, { x: lx, y: -13.5 - f * .35 }); at(R.h2, { x: lx, y: -13.5 + f * 1.05 }); at(R.ext, { d: 'M' + r3(lx) + ' -13.5H-4.25' }); var lt = 1 - z * 1.6; op(R.h2, lt); op(R.ext, lt); op(R.hl, lt);
      var g = 15 / ss; at(S.bt, { 'font-size': g, y: 2.1 + g * .36 }); at(S.bb, { x: 15 - g * 1.25, y: 2.1 - g * .6, width: g * 2.5, height: g * 1.2 }); op(S.brk, z * 1.4 * (1 - sm(4.98, 5.1, v)));
      at(F.cl, { width: full }); at(F.fade, { height: h + 40 }); op(F.fade, ph ? 0 : z);
      return { wide: Math.max(8.5, s.D), tall: s.h + .4 + s.D, len: b.len, ax: b.ax, cx: rx, cy: ry + a.cy * rs, r: a.r * rs, esc: s.ec * 1.4 * (1 - z) * (one ? sv * 2 - 1 : 1) };
    };
    this.R = R;
  }

  /* ---- the road from above. x 0 is the middle of the road, y runs down the page, the load drives toward you ---- */
  var W0 = { b0: 47, T: 110, mid: 24, A: 32, H: 322 }; W0.b3 = W0.b0 + 2 * W0.T + W0.mid; W0.bm = (W0.b0 + W0.b3) / 2;
  var off = function (y) { return -W0.A * (ease((y - W0.b0) / W0.T) - ease((y - W0.b3 + W0.T) / W0.T)); }, lane = function (y) { return -6 + off(y); };
  function road() {
    var b = W0.bm, i, d = '', s; for (i = W0.b0 - 12; i <= W0.b3 + 12; i += 2) d += (d ? 'L' : 'M') + r3(lane(i) + 2.7 * (1 - ease(-off(i) / W0.A * 2.4))) + ' ' + i;
    var dash = '<path class="ds" stroke-dasharray="10 30" d="M0 -10V' + (W0.H + 10) + '"/>', far = 400;
    s = B(-18, -2, 34, W0.H + 4, 'sf') + P('M-12 -2V' + (W0.H + 2) + 'M12 -2V' + (W0.H + 2), 'e1') + '<path class="rp" stroke-width="24" d="' + d + '"/><path class="ed" stroke-width="17.4" d="' + d + '"/><path class="rp" stroke-width="16.4" d="' + d + '"/>' + B(-11.6, W0.b0 - 14, 23.2, W0.b3 - W0.b0 + 28, 'sf') + dash;
    s += B(-20, b + 11, 38, 7, 'sh') + B(-far, b - 11, 2 * far, 22, 'ov2') + P('M-19 ' + (b - 11) + 'H17M-19 ' + (b + 11) + 'H17', 'par') + '<path class="ds" stroke-dasharray="10 30" d="M-' + far + ' ' + b + 'H-55M-24 ' + b + 'H' + far + '"/>';
    return s + B(-1, b - 32, 2, 18, 'sf') + G('stop', B(-12, b - 17, 24, 3.4, 'bar') + '<text x="0" y="' + (b - 20.4) + '" font-size="9.4" class="clr">15\'6"</text>') + G('rig', [G('ca', carTop()), G('cb', carTop()), G('jp', jeepTop()), G('bs2', boosterTop()), G('tl2', trailerTop(48, 3) + tankTop(14, 46, 48)), G('tc', tractorTop())].join(''));
  }
  var arc = []; (function () { var y, s = 0, x = lane(-300), n; for (y = -300; y <= 700; y++) { n = lane(y); if (y > -300) s += Math.hypot(1, n - x); x = n; arc.push(s); } })();
  function along(s) { var lo = 0, hi = arc.length - 1, k; while (hi - lo > 1) { k = (lo + hi) >> 1; if (arc[k] < s) lo = k; else hi = k; } var y = -300 + lo + (s - arc[lo]) / (arc[hi] - arc[lo]); return [lane(y), y]; }
  function drive(svg, y) {
    y = Math.max(-140, Math.min(W0.H + 180, y)); var i = Math.floor(y) + 300, s = arc[i] + (arc[i + 1] - arc[i]) * (y - Math.floor(y)), E = svg.$rig || (svg.$rig = ['.ca', '.cb', '.jp', '.bs2', '.tl2', '.tc'].map(function (c) { return $(c, svg); }));
    var turn = function (a, b) { return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI - 90; }, put = function (e, p, t) { at(e, { transform: 'translate(' + r3(p[0]) + ' ' + r3(p[1]) + ') rotate(' + r3(t) + ')' }); };
    var nose = along(s - 3.6), fw = along(s - 22.1), kp = along(s - 35.1), ax = along(s - 98.4), t = turn(ax, kp), q = (t + 90) * Math.PI / 180, end = [kp[0] - 69.3 * Math.cos(q), kp[1] - 69.3 * Math.sin(q)];
    put(E[5], fw, turn(fw, nose)); put(E[2], fw, turn(kp, fw)); put(E[4], kp, t); put(E[3], end, turn(along(s - 113.3), end));
    var a = along(s + 27), b = along(s - 138); put(E[0], a, turn(along(s + 12), along(s + 23))); put(E[1], b, turn(along(s - 153), along(s - 142)));
    on($('.stop', svg), 'by', y > W0.b3 + 6);
  }

  if (window.__bake) { window.HH = { stage: stage, road: road, drive: drive, W0: W0, P: P, B: B, C: C, T: T, G: G, wheel: wheel, tractor: tractor, pickup: pickup, deck: deck, jeep: jeep, booster: booster, tractorTop: tractorTop, trailerTop: trailerTop, tankTop: tankTop, carTop: carTop, duals: duals }; return; }
  var still = matchMedia('(prefers-reduced-motion:reduce)'), low = matchMedia('(max-height:599px)'); if (still.matches || low.matches) return;

  /* ---- motion ---- */
  var head = doc.querySelector('.hd'), grow = $('.grow'), stg = $('.stg'), big = $('#hv-live'), steps = all('.gst>li'), num = all('.num dd'), led = all('.led li'), way = $('.way'), rd = $('.way svg'), six = $('.six6'), marks = all('[data-q]'), smp = $('.smp'), esc = doc.createElement('span'), over = false, D, V = null, Y = null, due = 0, size = {};
  all('.fin', stg).forEach(function (e) { e.remove(); }); esc.className = 'esc'; esc.textContent = '. Escorts are shown closer than they run.'; smp.appendChild(esc); m.classList.add('mo'); D = new stage(big);
  function lay() { over = getComputedStyle(smp).position === 'absolute'; m.style.setProperty('--hs', head.offsetHeight + 'px'); var w = big.clientWidth || big.parentNode.clientWidth, h = big.clientHeight, l = $('.led'); size = { w: w, h: h, list: l.offsetHeight ? (l.getBoundingClientRect().bottom - big.getBoundingClientRect().top) * h / (big.getBoundingClientRect().height || 1) : 0 }; big.setAttribute('viewBox', '0 0 ' + w + ' ' + h); }
  function zoom() { return big.getBoundingClientRect().width / size.w || 1; }
  function say(e, t, o) { if (e.$t !== t) { e.$t = t; e.textContent = t; } on(e.parentNode, 'ovr', o); }
  function frame() {
    due = 0; if (!m) return; var vh = innerHeight, y0 = scrollY, tb = stg.getBoundingClientRect(), box = big.getBoundingClientRect(), Z = box.width / size.w || 1, ph = size.w < 620, hs = head.getBoundingClientRect().height;
    // which step is being read: each one's words wait at the same place, and its drawing runs while they do
    var under = innerWidth < 900, line = under ? tb.top + tb.height + 18 * Z : hs + (vh - hs) * .3, lead = vh * (under ? .13 : .3), t = steps.map(function (e) { return e.getBoundingClientRect(); }), v = 0, i; for (i = 0; i < t.length; i++) if (line + lead >= t[i].top) v = i + clip((line + lead - t[i].top) / t[i].height);
    var want = y0 + vh * .66, left = doc.documentElement.scrollHeight - vh - y0; if (left < vh * .33) want += (vh * .33 - left) * .6;
    if (V === null || Math.abs(v - V) > 2.5) V = v; else V += (v - V) * .17; if (Math.abs(v - V) < .0008) V = v; if (Y === null || Math.abs(want - Y) > vh * 2.5) Y = want; else Y += (want - Y) * .17; if (Math.abs(want - Y) < .4) Y = want;
    if (tb.bottom > -vh && tb.top < vh * 1.5) {
      var o = D.at(V, size.w, size.h, Math.max(0, (innerWidth - box.right) / Z), size.list);
      say(num[0], feet(o.wide), o.wide > 8.51); say(num[1], feet(o.tall), o.tall > 13.51); say(num[2], Math.round(o.len) + "'"); say(num[3], '' + o.ax);
      [1.3, 1.5, 2.45, 3.6, 5.8, 9].forEach(function (a, j) { on(led[j], 'on', V >= a); }); on(led[5], 'stop', V > 6.6); steps.forEach(function (e, j) { on(e, 'on', Math.floor(Math.min(6.99, v)) === j); });
      css(esc, 'opacity', clip(o.esc)); css(smp, 'opacity', over ? 1 - sm(5.96, 6.14, V) : 1); // on a short phone these words lie on the drawing, so they go before the bridge comes down there
      // the tank is set down in the legal box as the drawing comes up; on a phone it is there from the start
      var p = under ? 1 : clip((vh * .96 - tb.top) / (vh * .96 - hs)); op(D.R.pc, (p - .1) * 5); op(D.R.cn, (p - .2) * 5); op(D.R.sad, (p - .1) * 5);
    }
    marks.forEach(function (e) { var b = e.getBoundingClientRect(), n = clip((Y - y0 - b.top) / b.height); css(e, '--q', n); on(e, 'on', n >= .5); });
    var a = six.children, b = six.getBoundingClientRect(), s = innerWidth > 899 ? clip((Y - y0 - b.top + vh * .06) / (vh * .3)) : clip((Y - y0 - b.top) / b.height); css(six, '--q', s); for (i = 0; i < 6; i++) on(a[i], 'on', s > 0 && s >= i / 6);
    var w = rd.getBoundingClientRect(); if (w.top < vh * 1.4 && w.bottom > -vh * .4) { var U = w.height / W0.H; drive(rd, (Y - y0 + vh * (ph ? .16 : .24) - w.top) / U); on(way, 'ok', (Y - y0 - w.top) / U > W0.b3 - 40); }
    if (V !== v || Y !== want) ask();
  }
  function ask() { if (!due && m) due = requestAnimationFrame(frame); }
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
