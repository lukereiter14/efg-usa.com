/* Live deck: pick a freight, see the open deck trailer it rides, to scale.
   Use: <div data-live-deck></div> with live-deck.css, or EFGDeck.mount(box, {pick: 'coils', base: ''}).
   Trailer figures and fit rules are those of quote-tools.js; tie-down counts are those of securement-guide.html
   (49 CFR 393.106, 393.108, 393.110, 393.120, 393.130). Nothing is sent from here.
   Tests: node tools/test-live-deck.js, node tools/test-live-deck-page.js */
(function (root) {
  'use strict';

  /* ---------- 1. the rules, in inches and pounds: [plan on it, only with a measured or particular trailer] ---------- */
  var T = {
    flatbed: { name: 'Flatbed', h: [98, 104], len: [636, 636], wt: [46000, 48000], deck: 60 },
    step_deck: { name: 'Step deck', h: [118, 128], len: [444, 516], wt: [46000, 48000], deck: 40 },
    rgn: { name: 'RGN', h: [136, 144], len: [288, 600], wt: [35000, 44000], deck: 22 },
    conestoga: { name: 'Conestoga', h: [96, 98], len: [564, 624], wt: [42000, 44000], deck: 60 }
  };
  var WIDE = 102, TALL = 162, HEAVY = 48000, COVERW = 96;
  var HOLD = { chain: 6600, strap: 4000 };   // 3/8 in Grade 70 chain, 4 in webbing (393.108 table)
  function grade(v, l) { return v <= l[0] ? 'yes' : v <= l[1] ? 'close' : 'no'; }
  function worst(a) { return a.indexOf('no') > -1 ? 'no' : a.indexOf('close') > -1 ? 'close' : 'yes'; }
  // one load: l, w, h, wt. cover: true asks for a conestoga first.
  function fit(p, cover) {
    var tries = ['flatbed', 'step_deck', 'rgn'].map(function (k) {
      return { key: k, h: grade(p.h, T[k].h), wt: grade(p.wt, T[k].wt), len: grade(p.l, T[k].len) };
    });
    function first(test) { return tries.filter(test)[0] || null; }
    function all(r) { return worst([r.h, r.wt, r.len]); }
    var c = { key: 'conestoga', h: grade(p.h, T.conestoga.h), wt: grade(p.wt, T.conestoga.wt), len: grade(p.l, T.conestoga.len) };
    var under = p.w > WIDE ? 'no' : all(c), covered = !!cover && under !== 'no';
    var pick = covered ? c : first(function (r) { return all(r) === 'yes'; }) || first(function (r) { return all(r) !== 'no'; });
    if (!pick) {
      pick = p.wt > HEAVY || p.h > T.rgn.h[1] ? tries[2] : first(function (r) { return r.h !== 'no' && r.len !== 'no'; });
      if (pick && pick.key === 'rgn' && p.l > T.rgn.len[1]) pick = null;
    }
    var far = !pick && p.l > T.step_deck.len[1];
    var tallLong = far && p.h > T.flatbed.h[1];
    var deck = T[pick ? pick.key : 'flatbed'].deck;
    return {
      key: pick ? pick.key : null, name: pick ? T[pick.key].name : 'No standard trailer', conestoga: under, covered: covered, deck: deck, loaded: p.h + deck,
      height: p.h > T.rgn.h[1] || tallLong || (pick && pick.h === 'no') ? 'permit' : (pick && pick.h === 'close') || (far && p.h > T.flatbed.h[0]) ? 'close' : 'legal',
      width: p.w > WIDE ? 'permit' : covered && p.w > COVERW ? 'close' : 'legal',
      weight: p.wt > HEAVY || (pick && pick.wt === 'no') ? 'permit' : pick && pick.wt === 'close' ? 'close' : 'legal',
      length: pick && pick.len === 'close' ? 'close' : 'legal'
    };
  }
  // tie-downs for one article: by length (393.110, not blocked in front), then enough to hold half the weight (393.106).
  // direct: hooked to the freight, so each counts half, and they go on in pairs.
  function ties(l, wt, gear, direct) {
    var byLength = l <= 60 ? (wt > 1100 ? 2 : 1) : l <= 120 ? 2 : 2 + Math.ceil((l - 120) / 120);
    var byWeight = Math.ceil(wt / 2 / (HOLD[gear] * (direct ? 0.5 : 1)));
    var n = Math.max(byLength, byWeight);
    return direct ? n + n % 2 : n;
  }

  /* ---------- 2. the freight. Every size is an example. l is the deck it takes up ---------- */
  var F = [
    { id: 'coils', name: 'Steel coils', l: 132, w: 48, h: 48, wt: 43500, gear: 'chain', arts: 3, al: 44, tie: 'eye', eg: '3 coils, 44" across and 48" wide, 14,500 lb each',
      ask: 'the weight, width and diameter of each coil, and whether the eye faces the side or the sky', page: 'steel-metals-freight.html', more: 'Steel and metals freight' },
    { id: 'beams', name: 'Structural steel', l: 480, w: 88, h: 36, wt: 43200, gear: 'chain', arts: 1, al: 480, eg: "12 beams, W14x90, 40' long, tied down as one stack",
      ask: 'the longest piece, the total weight, and whether it ships tarped', page: 'steel-metals-freight.html', more: 'Steel and metals freight' },
    { id: 'lumber', name: 'Lumber', l: 576, w: 92, h: 56, wt: 43200, gear: 'strap', arts: 3, al: 192, eg: "12 bundles, 16' long, two wide and two high",
      ask: 'the bundle count and size, tarps or mill wrap, and how it comes off', page: 'lumber-freight.html', more: 'Lumber freight' },
    { id: 'precast', name: 'Precast', l: 240, w: 96, h: 118, wt: 30500, gear: 'chain', arts: 1, al: 240, eg: "2 wall panels, 20' by 9'6\", standing on an A-frame",
      ask: 'the size and weight of each piece, who has the crane at each end, and how a truck gets into the site', page: 'precast-freight.html', more: 'Precast freight' },
    { id: 'pipe', name: 'Pipe', l: 480, w: 90, h: 39, wt: 39700, gear: 'chain', arts: 1, al: 480, eg: "20 joints of 12-3/4\" steel pipe, 3/8\" wall, 40' long",
      ask: 'the diameter, wall, length and count, and whether your spec calls for straps or chains', page: 'pipe-tube-freight.html', more: 'Pipe and tube freight' },
    { id: 'machine', name: 'Finished machine', l: 168, w: 90, h: 94, wt: 22000, gear: 'chain', arts: 1, al: 168, tie: 'corner', cover: true, eg: "a machine tool on its skid, 14' long, painted, kept covered",
      ask: 'the make, model and weight, the lifting points, and who rigs it at each end', page: 'machinery-freight.html', more: 'Machinery freight' },
    { id: 'tall', name: 'Tall machine', l: 120, w: 96, h: 134, wt: 26000, gear: 'chain', arts: 1, al: 120, tie: 'corner', eg: "a press on its skid, 11'2\" tall",
      ask: 'the tallest point, measured, the center of gravity, and what can come off to bring it down', page: 'machinery-freight.html', more: 'Machinery freight' },
    { id: 'oversize', name: 'Oversize piece', l: 312, w: 144, h: 150, wt: 30000, gear: 'chain', arts: 1, al: 312, eg: "a tank on saddles, 26' long and 12' across",
      ask: 'a drawing with the widest and tallest points, the weight, both sites, and how far the dates can move', page: 'heavy-haul.html', more: 'Heavy haul' }
  ];
  function own(p) {
    return { id: 'own', name: 'Your own size', l: p.l, w: p.w, h: p.h, wt: p.wt, gear: 'chain', arts: 1, al: p.l, eg: '',
      ask: 'what it is, how it loads at each end, and whether it needs a tarp', page: 'send-a-load.html#load=' + [p.l, p.w, p.h, p.wt].join(','), more: 'Use these numbers in a quote' };
  }
  function tieCount(f) { return f.arts * ties(f.al, f.wt / f.arts, f.gear, f.tie === 'corner'); }

  var api = { fit: fit, ties: ties, tieCount: tieCount, FREIGHT: F, TRAILERS: T, HOLD: HOLD, own: own };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.EFGDeck = api;

  /* ---------- 3. small helpers ---------- */
  var doc = root.document, uid = 0;
  function r1(n) { return Math.round(n * 10) / 10; }
  function ft(i) { i = Math.round(i); return Math.floor(i / 12) + "'" + (i % 12) + '"'; }
  function lb(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' lb'; }
  function P(d, c) { return '<path class="' + c + '" d="' + d + '"/>'; }
  function R(x, y, w, h, c, rx) { return '<rect class="' + c + '" x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(w) + '" height="' + r1(h) + '"' + (rx ? ' rx="' + rx + '"' : '') + '/>'; }
  function C(x, y, r, c) { return '<circle class="' + c + '" cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '"/>'; }
  function times(n, f) { var s = ''; for (var i = 0; i < n; i++) s += f(i); return s; }

  /* ---------- 4. the drawing. One unit is one inch. Side view: y 0 is the road (deck for the load), up is minus. ---------- */
  var ROAD = 222, MID = 372, BOTTOM = 462, LEFT = -266, NEAR = -14, RIGHT = 680;
  // each trailer as the same list of numbers, so one can turn into another:
  // 8 points along the top, 8 along the bottom, two axles and their wheel size, landing gear, length, cover
  function shape(key, l) {
    var L, top, bot, a, w;
    if (key === 'step_deck') {
      L = l > 444 ? 636 : 576;
      top = [0, 60, 66, 60, 131, 60, 132, 40, 300, 40, 440, 40, L - 40, 40, L, 40];
      bot = [0, 50, 66, 49, 118, 47, 124, 27, 300, 25, 440, 27, L - 40, 33, L, 35]; a = [L - 104, L - 53, 17.5];
    } else if (key === 'rgn') {
      w = Math.max(348, l + 12); L = 139 + w + 139;
      top = [0, 59, 50, 59, 104, 59, 139, 22, 139 + w - 1, 22, 139 + w + 26, 40, L - 40, 40, L, 40];
      bot = [0, 49, 50, 48, 92, 46, 126, 12, 139 + w + 4, 11, 139 + w + 34, 29, L - 40, 32, L, 35]; a = [L - 88, L - 37, 17.5];
    } else {
      L = l > (key === 'conestoga' ? 564 : 576) ? 636 : 576;
      top = [0, 60, 66, 60, 131, 60, 132, 60, 300, 60, 440, 60, L - 40, 60, L, 60];
      bot = [0, 51, 66, 49, 104, 46, 150, 36, 300, 34, 400, 36, 440, 47, L, 52]; a = [L - 156, L - 36, 20];
    }
    return top.concat(bot, a, [key === 'rgn' ? 84 : 124, L, key === 'conestoga' ? 1 : 0, T[key || 'flatbed'].deck]);
  }
  var AX = 32, GEAR = 35, LEN = 36, COV = 37, DECK = 38;
  function wheel(x, y, r, c) { return '<g class="' + (c || 'k-wh') + '">' + C(x, y, r, 'k-tire') + C(x, y, r * 0.55, 'k-rim') + C(x, y, r * 0.2, 'k-hub') + '</g>'; }
  function trailerSide(v) {
    function line(i, up) { var s = [], j; for (j = 0; j < 8; j++) { var k = i + (up ? 14 - j * 2 : j * 2); s.push(r1(v[k]) + ' ' + r1(-v[k + 1])); } return s.join('L'); }
    var L = v[LEN], g = v[GEAR], gy = -36, s = '';
    s += P('M' + r1(g) + ' ' + r1(gy - 12) + 'V-15M' + r1(g - 9) + ' -15H' + r1(g + 9), 'k-leg');
    s += P('M' + line(0) + 'L' + line(16, true) + 'Z', 'k-deck');
    // rub rail, just under the deck line
    s += P('M' + [0, 1, 2, 3, 4, 5, 6, 7].map(function (j) { return r1(v[j * 2]) + ' ' + r1(4 - v[j * 2 + 1]); }).join('L'), 'k-rail');
    s += P('M' + r1(L - 1) + ' -36V-14', 'k-flap') + R(L - 5, 7 - v[15], 4, 4, 'k-lamp');
    return s + wheel(v[AX], -v[AX + 2], v[AX + 2]) + wheel(v[AX + 1], -v[AX + 2], v[AX + 2]);
  }
  function trailerPlan(v) {
    var L = v[LEN], s = R(0, -51, L, 102, 'k-floor', 1), x;
    s += P([-34, -17, 0, 17, 34].map(function (y) { return 'M2 ' + y + 'H' + r1(L - 2); }).join(''), 'k-plank');
    // where the deck changes height
    var a = v[4], b = v[6], c = v[8], d = v[10], steps = '';
    if (Math.abs(v[5] - v[7]) > 1) steps += 'M' + r1(b) + ' -51V51' + (b - a > 6 ? 'M' + r1(a) + ' -51V51' : '');
    if (Math.abs(v[9] - v[11]) > 1) steps += 'M' + r1(c) + ' -51V51M' + r1(d) + ' -51V51';
    if (steps) s += P(steps, 'k-edge');
    var pk = '';
    for (x = 12; x < L - 6; x += 24) pk += 'M' + x + ' -51v3M' + x + ' 51v-3';
    return s + P(pk, 'k-pocket');
  }
  function cover(v) {
    var L = v[LEN], k = v[COV], n = Math.round(L / 48), i, b = '', p = '', top = -159;
    if (k < 0.02) return ['', ''];
    var e = 4 + (L - 8) * k, d = 'M4 -60V' + (top + 12) + 'Q4 ' + top + ' 16 ' + top + 'H' + r1(e - 12) + 'Q' + r1(e) + ' ' + top + ' ' + r1(e) + ' ' + (top + 12) + 'V-60';
    for (i = 1; i < n; i++) { var x = r1(4 + (e - 4) * i / n); b += 'M' + x + ' ' + top + 'V-60'; p += 'M' + x + ' -51V51'; }
    return [P(d + 'Z', 'k-cover') + P(b, 'k-bow'), R(4, -51, e - 4, 102, 'k-cover', 3) + P(p, 'k-bow')];
  }
  // the truck in front, kept quiet: it is there for scale
  var TRACTOR = '<g class="k-truck">' +
    P('M-250 -16L-252 -36L-246 -40L-245 -66Q-244 -76 -232 -78L-178 -86L-158 -118Q-155 -123 -148 -123L-56 -128Q-46 -128 -46 -118V-44H88V-35H-240Z', 'k-cab') +
    P('M-168 -84L-152 -113Q-150 -116 -146 -116H-126V-84Z', 'k-glass') +
    P('M-178 -86V-44M-122 -121V-44M-122 -84H-168M-134 -76h8M-108 -106h30v20h-30ZM-245 -62h12M-245 -56h12M-245 -50h12M-176 -30h64v-14h-64Z', 'k-thin') +
    wheel(-206, -20, 20, 'k-wh q') + wheel(10, -20, 20, 'k-wh q') + wheel(62, -20, 20, 'k-wh q') + '</g>';
  var TRACTORP = '<g class="k-truck">' + P('M-46 -17H88V17H-46M88 -17V17', 'k-cab') + R(-10, -48, 40, 20, 'k-cab') + R(-10, 28, 40, 20, 'k-cab') + R(42, -48, 40, 20, 'k-cab') + R(42, 28, 40, 20, 'k-cab') +
    P('M-248 -26Q-252 0 -248 26Q-246 38 -232 40L-178 46V48H-54Q-46 48 -46 40V-40Q-46 -48 -54 -48H-178V-46L-232 -40Q-246 -38 -248 -26Z', 'k-cab') +
    P('M-176 -43Q-184 0 -176 43L-160 38Q-166 0 -160 -38Z', 'k-glass') + P('M-122 -48V48M-240 -24L-184 -30M-240 24L-184 30', 'k-thin') + '</g>';

  // each freight: side and plan, x from the front of the trailer, y 0 on the deck
  var DRAW = {
    coils: function (x0, f, xs) {
      var s = '', p = '';
      xs.forEach(function (x) {
        s += P('M' + (x - 26) + ' 0L' + (x - 9) + ' 0L' + (x - 20) + ' -13ZM' + (x + 26) + ' 0L' + (x + 9) + ' 0L' + (x + 20) + ' -13Z', 'f-wood') + R(x - 26, -3, 52, 3, 'f-wood');
        s += C(x, -26, 22, 'f-body') + C(x, -26, 19.4, 'f-fine') + C(x, -26, 17, 'f-fine') + C(x, -26, 14.6, 'f-fine') + C(x, -26, 12, 'f-hole');
        p += R(x - 28, -27, 6, 54, 'f-wood') + R(x + 22, -27, 6, 54, 'f-wood') + R(x - 22, -24, 44, 48, 'f-body') + P('M' + (x - 12) + ' -24V24M' + (x + 12) + ' -24V24', 'f-dash') + P('M' + (x - 17) + ' -24V24M' + (x + 17) + ' -24V24', 'f-fine');
      });
      return [s, p];
    },
    beams: function (x, f) {
      var s = '', p = '', l = f.l;
      [0, 18].forEach(function (y) {
        s += times(6, function (i) { return R(x + 22 + i * 86.4, -y - 4, 4, 4, 'f-wood'); });
        s += R(x, -y - 18, l, 14, 'f-body') + P('M' + x + ' ' + (-y - 16.4) + 'h' + l + 'M' + x + ' ' + (-y - 5.6) + 'h' + l, 'f-line');
      });
      p = times(6, function (i) { return R(x + 22 + i * 86.4, -47, 4, 94, 'f-wood'); }) +
        times(6, function (i) { var y = -43.5 + i * 14.5; return R(x, y + 0.4, l, 13.7, 'f-body') + P('M' + x + ' ' + (y + 6.6) + 'h' + l + 'M' + x + ' ' + (y + 7.9) + 'h' + l, 'f-fine'); });
      return [s, p];
    },
    lumber: function (x) {
      var s = '', p = '';
      times(3, function (i) {
        var a = x + i * 192 + 1.5, w = 189;
        [0, 28].forEach(function (y) {
          s += [14, 92, 170].map(function (d) { return R(a + d, -y - 4, 5, 4, 'f-wood'); }).join('');
          s += R(a, -y - 28, w, 24, 'f-pine') + P(times(5, function (k) { return 'M' + a + ' ' + (-y - 24 + k * 4) + 'h' + w; }), 'f-grain') + P('M' + (a + 46) + ' ' + (-y - 28) + 'v24M' + (a + 142) + ' ' + (-y - 28) + 'v24', 'f-line');
        });
        [-46, 1].forEach(function (y) { p += R(a, y, w, 45, 'f-pine') + P(times(6, function (k) { return 'M' + a + ' ' + (y + 6.4 * (k + 1)) + 'h' + w; }), 'f-grain') + P('M' + (a + 46) + ' ' + y + 'v45M' + (a + 142) + ' ' + y + 'v45', 'f-line'); });
        return '';
      });
      return [s, p];
    },
    precast: function (x, f) {
      var l = f.l, s = '', p = '';
      s += P('M' + (x - 8) + ' 0V-6H' + (x + l + 8) + 'V0Z', 'f-steel') + P('M' + (x + 30) + ' -112v-14M' + (x + l - 30) + ' -112v-14', 'f-none');
      s += R(x, -118, l, 112, 'f-stone') + P('M' + x + ' -84h' + l + 'M' + x + ' -40h' + l + 'M' + (x + 80) + ' -118v112M' + (x + 160) + ' -118v112', 'f-fine');
      s += [40, 200].map(function (d) { return C(x + d, -100, 3, 'f-hole') + C(x + d, -22, 3, 'f-hole'); }).join('');
      p += P('M' + (x - 8) + ' -48h' + (l + 16) + 'v96h' + (-l - 16) + 'Z', 'f-frame') + P(times(5, function (i) { return 'M' + (x + 10 + i * 55) + ' -40V40'; }) + 'M' + (x - 8) + ' -4h' + (l + 16) + 'M' + (x - 8) + ' 4h' + (l + 16), 'f-line');
      [[-1], [1]].forEach(function (a) {
        var k = a[0], y = k < 0 ? -44 : 14;
        p += R(x, y, l, 30, 'f-stone') + P('M' + x + ' ' + (k < 0 ? -20 : 20) + 'h' + l, 'f-line') + P('M' + (x + 80) + ' ' + y + 'v30M' + (x + 160) + ' ' + y + 'v30', 'f-fine');
      });
      return [s, p];
    },
    pipe: function (x, f) {
      var l = f.l, d = 12.75, s = '', p = '', posts = [24, 132, 240, 348, 456];
      s += times(5, function (i) { return R(x + 34 + i * 100, -4, 6, 4, 'f-wood'); });
      [15, 26.1, 4].forEach(function (y) { s += R(x, -y - d, l, d, 'f-body', 1) + P('M' + (x + 1) + ' ' + r1(-y - 9.4) + 'h' + (l - 2), 'f-shine'); });
      s += posts.map(function (q) { return R(x + q, -44, 4, 47, 'f-post'); }).join('');
      p += times(7, function (i) { var y = -44.6 + i * d; return R(x, y, l, d, 'f-body', 1) + P('M' + (x + 1) + ' ' + r1(y + 4) + 'h' + (l - 2), 'f-shine'); });
      p += posts.map(function (q) { return R(x + q, -51, 4, 5, 'f-post') + R(x + q, 46, 4, 5, 'f-post'); }).join('');
      return [s, p];
    },
    machine: function (x) {
      var s = R(x - 2, -6, 172, 3, 'f-wood') + R(x + 8, -3, 16, 3, 'f-wood') + R(x + 76, -3, 16, 3, 'f-wood') + R(x + 144, -3, 16, 3, 'f-wood');
      s += P('M' + x + ' -6V-82Q' + x + ' -88 ' + (x + 6) + ' -88H' + (x + 30) + 'L' + (x + 38) + ' -94H' + (x + 122) + 'L' + (x + 130) + ' -76H' + (x + 164) + 'Q' + (x + 168) + ' -76 ' + (x + 168) + ' -72V-6Z', 'f-body');
      s += R(x + 40, -80, 34, 44, 'f-glass', 2) + R(x + 76, -80, 34, 44, 'f-glass', 2) + P('M' + (x + 71) + ' -64v14M' + (x + 79) + ' -64v14', 'f-line');
      s += P('M' + (x + 34) + ' -88V-6M' + (x + 118) + ' -88V-6M' + (x + 34) + ' -28H' + (x + 118) + 'M' + (x + 4) + ' -20h26M' + (x + 128) + ' -20h34', 'f-line');
      s += P(times(5, function (i) { return 'M' + (x + 8) + ' ' + (-72 + i * 5) + 'h18'; }), 'f-fine') + R(x + 132, -66, 24, 18, 'f-glass', 1) + P('M' + (x + 134) + ' -42h4M' + (x + 142) + ' -42h4M' + (x + 150) + ' -42h4M' + (x + 134) + ' -36h20', 'f-fine');
      var p = R(x - 2, -45, 172, 90, 'f-wood') + P('M' + x + ' -40H' + (x + 130) + 'V-30H' + (x + 168) + 'V34H' + (x + 118) + 'V43H' + (x + 34) + 'V36H' + x + 'Z', 'f-body');
      p += P('M' + (x + 34) + ' -40V36M' + (x + 118) + ' -40V34M' + (x + 34) + ' 18H' + (x + 118) + 'M' + (x + 130) + ' -30V34', 'f-line') + R(x + 46, -30, 60, 36, 'f-glass', 2) + C(x + 17, -14, 9, 'f-fine') + C(x + 17, -14, 4, 'f-fine') + P('M' + (x + 138) + ' -20h22M' + (x + 138) + ' -14h22M' + (x + 138) + ' -8h22', 'f-fine');
      return [s, p];
    },
    tall: function (x) {
      var s = R(x - 4, -8, 128, 5, 'f-wood') + R(x + 6, -3, 16, 3, 'f-wood') + R(x + 52, -3, 16, 3, 'f-wood') + R(x + 98, -3, 16, 3, 'f-wood');
      s += P('M' + x + ' -8V-40H' + (x + 120) + 'V-8Z', 'f-body') + R(x + 8, -98, 24, 58, 'f-body') + R(x + 88, -98, 24, 58, 'f-body') + R(x + 32, -98, 56, 58, 'f-void');
      s += R(x + 36, -92, 48, 22, 'f-body') + P('M' + (x + 44) + ' -98v6M' + (x + 76) + ' -98v6M' + (x + 36) + ' -76h48', 'f-line') + R(x + 40, -46, 40, 6, 'f-body');
      s += P('M' + x + ' -98V-128Q' + x + ' -134 ' + (x + 6) + ' -134H' + (x + 114) + 'Q' + (x + 120) + ' -134 ' + (x + 120) + ' -128V-98Z', 'f-body') + C(x + 60, -115, 13, 'f-line0') + C(x + 60, -115, 4, 'f-line0');
      s += P('M' + (x + 10) + ' -124h26M' + (x + 10) + ' -118h26M' + (x + 10) + ' -112h26M' + (x + 86) + ' -122h24v14h-24ZM' + (x + 20) + ' -90v42M' + (x + 100) + ' -90v42M' + (x + 10) + ' -30h100M' + (x + 10) + ' -18h30M' + (x + 80) + ' -18h30', 'f-fine');
      var p = R(x - 4, -48, 128, 96, 'f-wood') + R(x, -40, 120, 80, 'f-body', 3) + P('M' + (x + 32) + ' -40V40M' + (x + 88) + ' -40V40', 'f-line') + R(x + 42, -22, 36, 44, 'f-line0', 2) + C(x + 60, 0, 13, 'f-line0') + C(x + 60, 0, 4, 'f-line0');
      p += P(times(6, function (i) { return 'M' + (x + 8) + ' ' + (-25 + i * 10) + 'h16'; }), 'f-fine') + R(x + 95, -18, 18, 36, 'f-line0', 1);
      return [s, p];
    },
    oversize: function (x, f) {
      var l = f.l, a = x + 26, b = x + l - 26;
      function shell(t, u) { return 'M' + a + ' ' + t + 'H' + b + 'C' + (b + 20) + ' ' + t + ' ' + (x + l) + ' ' + (t + 36) + ' ' + (x + l) + ' ' + (t + u) / 2 + 'S' + (b + 20) + ' ' + u + ' ' + b + ' ' + u + 'H' + a + 'C' + (a - 20) + ' ' + u + ' ' + x + ' ' + (u - 36) + ' ' + x + ' ' + (t + u) / 2 + 'S' + (a - 20) + ' ' + t + ' ' + a + ' ' + t + 'Z'; }
      function seams(t, u) { return P([a, a + 65, a + 130, a + 195, b].map(function (q) { return 'M' + q + ' ' + t + 'V' + u; }).join(''), 'f-fine'); }
      var s = [x + 62, x + l - 62].map(function (q) { return P('M' + (q - 15) + ' 0V-30H' + (q + 15) + 'V0ZM' + (q - 21) + ' 0H' + (q + 21), 'f-steel'); }).join('');
      s += P(shell(-150, -6), 'f-body') + seams(-150, -6) + P('M' + (a - 8) + ' -124H' + (b + 8), 'f-shine');
      s += C(x + 156, -70, 15, 'f-line0') + C(x + 156, -70, 11, 'f-line0') + times(8, function (i) { return C(x + 156 + 13 * Math.cos(i * 0.785), -70 + 13 * Math.sin(i * 0.785), 0.8, 'f-line0'); });
      s += [x + 62, x + l - 62].map(function (q) { return P('M' + (q - 15) + ' -11V-30H' + (q + 15) + 'V-11', 'f-steel') + P('M' + (q - 5) + ' -30V-11M' + (q + 5) + ' -30V-11', 'f-fine'); }).join('');
      var p = P(shell(-72, 72), 'f-body') + seams(-72, 72) + P('M' + (a - 8) + ' -30H' + (b + 8), 'f-shine') + C(x + 90, 0, 7, 'f-line0') + C(x + 90, 0, 4, 'f-line0') + C(x + l - 90, 0, 5, 'f-line0');
      return [s, p];
    },
    own: function (x, f) {
      var l = f.l, w = f.w, h = f.h, k = Math.min(14, l / 4, w / 4, h / 4), cx = x + l / 2;
      function box(t, d, q) {
        var g = R(x, t, l, d, 'f-body', 1), e = q - 3, r = Math.min(9, d / 4, l / 4), y = t + d / 2;
        g += P('M' + (x + 4) + ' ' + (t + 4 + e) + 'v' + -e + 'h' + e + 'M' + (x + l - 4 - e) + ' ' + (t + 4) + 'h' + e + 'v' + e + 'M' + (x + l - 4) + ' ' + (t + d - 4 - e) + 'v' + e + 'h' + -e + 'M' + (x + 4 + e) + ' ' + (t + d - 4) + 'h' + -e + 'v' + -e, 'f-line');
        return g + C(cx, y, r, 'f-line0') + P('M' + cx + ' ' + y + 'V' + (y - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (cx + r) + ' ' + y + 'ZM' + cx + ' ' + y + 'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (cx - r) + ' ' + y + 'Z', 'f-solid');
      }
      return [box(-h, h, k), box(-w / 2, w, k)];
    }
  };
  // chains and straps, one group for each, so they go on one at a time
  function tieArt(f, n, x, xs) {
    var half = Math.max(51, 0), c = f.gear === 'strap' ? 't-strap' : 't-chain', S = [], Q = [], i;
    function T1(d, dots) { return P(d, c).replace('/>', ' pathLength="1"/>') + dots.map(function (q) { return R(q[0] - 2.2, q[1] - 2.2, 4.4, 4.4, 't-end'); }).join(''); }
    if (f.tie === 'eye') {
      xs.forEach(function (q) {
        [-1, 1].forEach(function (k) {
          S.push(T1('M' + (q + k * 3) + ' -16L' + (q + k * 44) + ' 3', [[q + k * 44, 3]]));
          Q.push(T1('M' + (q + k * 44) + ' -50L' + (q + k * 5) + ' -24M' + (q + k * 44) + ' 50L' + (q + k * 5) + ' 24', [[q + k * 44, -50], [q + k * 44, 50]]));
        });
      });
    } else if (f.tie === 'corner') {
      // half the count is on the near side, half on the far side: the side view shows the near ones
      for (i = 0; i < n / 2; i++) {
        var k = i % 2 ? 1 : -1, a = k < 0 ? x + 4 : x + f.l - 4;
        S.push(T1('M' + a + ' -20L' + (a + k * 40) + ' 3', [[a + k * 40, 3]]));
        S.push('');
        Q.push(T1('M' + a + ' 34L' + (a + k * 40) + ' 50', [[a + k * 40, 50]]));
        Q.push(T1('M' + a + ' -34L' + (a + k * 40) + ' -50', [[a + k * 40, -50]]));
      }
    } else {
      var per = n / f.arts, len = f.l / f.arts, j;
      for (j = 0; j < f.arts; j++) for (i = 0; i < per; i++) {
        var m = Math.min(26, len / 6), q = x + j * len + (per === 1 ? len / 2 : m + i * (len - 2 * m) / (per - 1)), w = f.w / 2, y = Math.max(half, w);
        S.push(T1('M' + r1(q) + ' ' + -f.h + 'V3', [[q, 3]]) + P('M' + r1(q - 5) + ' ' + (-f.h + 6) + 'v-6h10v6', 't-guard'));
        Q.push(T1('M' + r1(q) + ' ' + -y + 'V' + y, [[q, -50], [q, 50]]));
      }
    }
    return [S, Q];
  }

  // where the load sits: near the middle of the deck between the truck and the axles
  function place(f, key, v) {
    var a = key === 'step_deck' ? 132 : key === 'rgn' ? 139 : 0, b = key === 'rgn' ? v[8] + 1 : v[LEN], mid = key === 'rgn' ? (a + b) / 2 : key === 'step_deck' ? 312 : f.l > 470 ? v[LEN] / 2 : 286;
    return Math.round(Math.max(a + (f.l > b - a ? 0 : 0), Math.min(mid - f.l / 2, b - f.l > a ? b - f.l : a)));
  }
  function scene(f, r) {
    var key = r.key || 'flatbed', v = shape(key, f.l), x = place(f, key, v), xs = null, x1 = x + f.l;
    if (f.id === 'coils') { xs = [118, 288, 458]; x = xs[0] - 22; x1 = xs[2] + 22; }
    var n = tieCount(f), art = DRAW[f.id](x, f, xs), t = tieArt(f, n, x, xs);
    return { v: v, x: x, x1: x1, art: art, ties: t, n: n };
  }

  /* ---------- 5. words ---------- */
  var TAG = { legal: 'Legal', close: 'Close', permit: 'Permit' };
  function listed(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function why(f, r, want) {
    var over = ['height', 'width', 'weight'].filter(function (k) { return r[k] === 'permit'; }), near = ['height', 'width', 'weight', 'length'].filter(function (k) { return r[k] === 'close'; }), s;
    if (!r.key) s = 'No standard trailer covers it on paper. We work out the trailer from the piece.';
    else if (r.key === 'conestoga') s = 'The cover closes over the freight, so no tarp touches it.';
    else if (r.key === 'step_deck') s = 'Too tall for a flatbed. The lower deck takes freight up to about 10\'.';
    else if (r.key === 'rgn') s = f.h > T.step_deck.h[1] || r.height !== 'legal' ? 'Too tall for a step deck. The well sits about 2\' off the road.' : f.wt > HEAVY ? 'Too heavy for a flatbed. An RGN can take more axles.' : 'The well sits about 2\' off the road.';
    else s = 'Under 8\'6" tall, so it rides a flatbed and loads from the side or overhead.';
    if (r.key === 'flatbed' && f.h > T.flatbed.h[0]) s = 'It rides a flatbed if the measured deck is low enough.';
    if (want && !r.covered) s += f.w > WIDE || f.h > T.conestoga.h[1] ? ' Too big for a conestoga, so it rides under tarps.' : ' It does not fit a conestoga, so it rides under tarps.';
    if (over.length) s += ' Over legal ' + listed(over) + '. A permit is usually needed.';
    else if (near.length) s += ' ' + (near.join() === 'length' ? 'The length needs a longer or a measured deck.' : near[0].charAt(0).toUpperCase() + listed(near).slice(1) + (near.length > 1 ? ' are' : ' is') + ' close, so we measure before we quote.');
    return s;
  }

  /* ---------- 6. the component ---------- */
  var SL = [['l', 'Length', 48, 636, 6, ft], ['w', 'Width', 24, 168, 2, ft], ['h', 'Height', 12, 156, 2, ft], ['wt', 'Weight', 500, 80000, 100, lb]];
  function mount(box, opt) {
    if (!box || box.getAttribute('data-ldk')) return;
    opt = opt || {};
    box.setAttribute('data-ldk', '1');
    var id = 'ldk' + (++uid), base = opt.base || '', still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)');
    var byId = {}; F.forEach(function (f) { byId[f.id] = f; });
    var now = byId[opt.pick] || F[0], covered = !!now.cover, mine = null;
    box.classList.add('ldk');
    box.innerHTML = '<fieldset class="ldk-pick"><legend>What do you ship?</legend><div class="ldk-opts">' +
      F.concat([own(F[0])]).map(function (f) { return '<label class="ldk-o"><input type="radio" name="' + id + '" value="' + f.id + '"' + (f === now ? ' checked' : '') + '><span>' + f.name + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<div class="ldk-stage"><div class="ldk-head"><p class="ldk-name"></p><label class="ldk-cov"><input type="checkbox"' + (covered ? ' checked' : '') + '><i aria-hidden="true"></i><span>Keep it covered</span></label></div>' +
      '<div class="ldk-fig"><svg role="img" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="' + id + 'x" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="k-hatch" d="M0 0V7"/></pattern></defs>' +
      '<g transform="translate(0 ' + ROAD + ')"><path class="k-road" d="M-400 0H1200"/>' + TRACTOR + '<g data-g="ts"></g><g data-g="ls"><g data-g="fs"></g><g data-g="xs"></g></g><g data-g="cs"></g><path class="k-limit" d="M-400 ' + -TALL + 'H1200"/><g data-g="os"></g></g>' +
      '<g transform="translate(0 ' + MID + ')">' + TRACTORP + '<g data-g="tp"></g><path class="k-limit" d="M-400 -51H1200M-400 51H1200"/><g data-g="lp"><g data-g="fp"></g><g data-g="xp"></g></g><g data-g="cp"></g><g data-g="op"></g></g><g data-g="dim"></g></svg></div></div>' +
      '<div class="ldk-size">' + SL.map(function (s) { return '<div class="ldk-s"><label for="' + id + s[0] + '">' + s[1] + '</label><output for="' + id + s[0] + '"></output><input type="range" id="' + id + s[0] + '" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] + '"></div>'; }).join('') + '</div>' +
      '<div class="ldk-out"><dl class="ldk-nums">' + ['Loaded height', 'Width', 'Freight weight', 'Tie-downs'].map(function (t) { return '<div><dt>' + t + '</dt><dd><b></b><i></i></dd></div>'; }).join('') + '</dl>' +
      '<div class="ldk-say"><p class="ldk-eg"></p><p class="ldk-why" role="status"></p><p class="ldk-ask"></p><a class="ldk-go"></a></div>' +
      '<p class="ldk-fine">Typical trailer figures, drawn to scale against a 13\'6" height limit, the common one. Some states differ. The carrier and its driver decide the final securement.</p></div>';
    function $(q) { return box.querySelector(q); }
    var g = {}; [].forEach.call(box.querySelectorAll('[data-g]'), function (e) { g[e.getAttribute('data-g')] = e; });
    var svg = $('svg'), stage = $('.ldk-stage'), fig = $('.ldk-fig'), out = $('.ldk-out'), cells = [].slice.call(box.querySelectorAll('.ldk-nums>div'));
    var radios = [].slice.call(box.querySelectorAll('.ldk-o input')), cov = $('.ldk-cov input'), sliders = SL.map(function (s) { return doc.getElementById(id + s[0]); });
    var sc = null, res = null, v = null, u = 1, wide = true, raf = 0;

    function words(f, r, n, want) {
      $('.ldk-name').textContent = r.name;
      var vals = [[ft(r.loaded), TAG[r.height], r.height], [ft(f.w), TAG[r.width], r.width], [lb(f.wt), r.weight === 'legal' ? 'Fits' : TAG[r.weight], r.weight], [n + ' ' + f.gear + (n > 1 ? 's' : ''), 'At least', 'legal']];
      cells.forEach(function (c, i) { c.querySelector('b').textContent = vals[i][0]; var t = c.querySelector('i'); t.textContent = vals[i][1]; t.className = 'is-' + vals[i][2]; });
      $('.ldk-eg').textContent = f.eg ? 'Example: ' + f.eg + '.' : 'Your own size, drawn as one piece.';
      $('.ldk-why').textContent = why(f, r, want);
      $('.ldk-ask').innerHTML = '<b>Before we quote, we ask</b> ' + f.ask + '.';
      var a = $('.ldk-go'); a.textContent = f.more; a.setAttribute('href', base + f.page);
      box.setAttribute('data-trailer', r.key || 'none');
    }
    function dims() {
      var f = now, x = sc.x, x1 = sc.x1, L = sc.v[LEN], top = ROAD - res.loaded, dx = Math.max(L + 18, x1 + 14), gx = 6 * u, w = f.w / 2, s = '', y = ROAD + 26 * Math.min(u, 1.4) + 4, tk = 4 * u;
      function t(px, py, a, txt, c, rot) { return '<text class="' + (c || 'd-t') + '" x="' + r1(px) + '" y="' + r1(py) + '" text-anchor="' + a + '"' + (rot ? ' transform="rotate(-90 ' + r1(px) + ' ' + r1(py) + ')"' : '') + '>' + txt + '</text>'; }
      var hc = res.height === 'permit' ? ' hot' : '', wc = res.width === 'permit' ? ' hot' : '';
      // from the freight down to its plan
      s += P('M' + x + ' ' + (ROAD + 4) + 'V' + (MID - w - 3) + 'M' + x1 + ' ' + (ROAD + 4) + 'V' + (MID - w - 3), 'd-proj');
      s += P('M' + x + ' ' + y + 'H' + x1 + 'M' + x + ' ' + (y - tk) + 'v' + 2 * tk + 'M' + x1 + ' ' + (y - tk) + 'v' + 2 * tk, 'd-l') + t((x + x1) / 2, y + 4.4 * u, 'middle', ft(x1 - x));
      s += P('M' + (x1 + 4) + ' ' + top + 'H' + (dx + tk), 'd-proj') + P('M' + dx + ' ' + top + 'V' + ROAD + 'M' + (dx - tk) + ' ' + top + 'h' + 2 * tk + 'M' + (dx - tk) + ' ' + ROAD + 'h' + 2 * tk, 'd-l' + hc) + t(dx + 4.4 * u, (top + ROAD) / 2, 'middle', ft(res.loaded), 'd-t' + hc, true);
      s += P('M' + (x1 + 4) + ' ' + (MID - w) + 'H' + (dx + tk) + 'M' + (x1 + 4) + ' ' + (MID + w) + 'H' + (dx + tk), 'd-proj') + P('M' + dx + ' ' + (MID - w) + 'V' + (MID + w) + 'M' + (dx - tk) + ' ' + (MID - w) + 'h' + 2 * tk + 'M' + (dx - tk) + ' ' + (MID + w) + 'h' + 2 * tk, 'd-l' + wc) + t(dx + 4.4 * u, MID, 'middle', ft(f.w), 'd-t' + wc, true);
      var l0 = (wide ? LEFT : NEAR) + gx;
      s += t(l0, ROAD - TALL - 5 * u, 'start', 'Legal height 13\'6"', 'd-c') + t(l0, MID + 51 + 13 * u, 'start', 'Legal width 8\'6"', 'd-c');
      g.dim.innerHTML = s;
    }
    function hot() {
      // the part that is past the legal line
      var f = now, a = '', b = '', k = 'fill="url(#' + id + 'x)"', o = res.loaded - TALL;
      if (res.height === 'permit' && o > 0) a = '<rect class="k-over" ' + k + ' x="' + sc.x + '" y="' + -res.loaded + '" width="' + (sc.x1 - sc.x) + '" height="' + o + '"/>';
      if (res.width === 'permit') { o = f.w / 2 - 51; b = [-f.w / 2, 51].map(function (y) { return '<rect class="k-over" ' + k + ' x="' + sc.x + '" y="' + y + '" width="' + (sc.x1 - sc.x) + '" height="' + o + '"/>'; }).join(''); }
      g.os.innerHTML = a; g.op.innerHTML = b;
    }
    function deck(n) {
      v = n; g.ts.innerHTML = trailerSide(n); g.tp.innerHTML = trailerPlan(n);
      var c = cover(n); g.cs.innerHTML = c[0]; g.cp.innerHTML = c[1];
    }
    function load() {
      g.fs.innerHTML = sc.art[0]; g.fp.innerHTML = sc.art[1];
      function wrap(a) { return a.map(function (t) { return '<g class="tie">' + t + '</g>'; }).join(''); }
      g.xs.innerHTML = wrap(sc.ties[0]); g.xp.innerHTML = wrap(sc.ties[1]);
      hot(); dims();
    }
    function ride(up, dip) {   // the load stands on the deck, wherever the deck is
      g.ls.setAttribute('transform', 'translate(0 ' + r1(dip - v[DECK]) + ')');
      g.fs.setAttribute('transform', 'translate(0 ' + r1(-up) + ')');
      g.ts.setAttribute('transform', 'translate(0 ' + r1(dip * 0.6) + ')');
      var k = 1 + up / 900;
      g.fp.setAttribute('transform', up ? 'translate(' + r1((sc.x + sc.x1) / 2 * (1 - k)) + ' 0) scale(' + k + ')' : '');
    }
    function fade(o) { g.fs.style.opacity = g.fp.style.opacity = o; }
    function tied(p) {   // 0 none, 1 all on
      [g.xs, g.xp].forEach(function (e) {
        var k = e.children, i;
        for (i = 0; i < k.length; i++) { var q = Math.max(0, Math.min(1, p * (k.length + 1.5) / 2.5 - i / 2.5)); k[i].style.setProperty('--k', String(1 - q)); k[i].style.opacity = q > 0 ? '' : '0'; }
      });
      g.os.style.opacity = g.op.style.opacity = p >= 1 ? '' : String(Math.max(0, p));
    }
    function view() {
      var w = fig.clientWidth || 900; wide = stage.clientWidth >= 620;
      var a = wide ? LEFT : NEAR, b = Math.max(RIGHT, sc ? sc.v[LEN] + 50 : 0);
      svg.setAttribute('viewBox', a + ' 0 ' + (b - a) + ' ' + BOTTOM);
      u = (b - a) / w; svg.style.setProperty('--u', r1(u * 100) / 100);
    }
    function settle() { root.cancelAnimationFrame(raf); raf = 0; deck(sc.v); ride(0, 0); fade(1); tied(1); box.setAttribute('data-ready', '1'); }
    function ease(t) { return t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t); }
    // lift the old load off, change the trailer, set the new one down, then tie it
    function play(from, next) {
      root.cancelAnimationFrame(raf); box.removeAttribute('data-ready');
      var t0 = 0, swapped = false, start = v.slice(), same = start.join() === next.v.join(), t2 = same ? 190 : 420;
      g.dim.style.opacity = '0';
      function frame(t) {
        if (!t0) t0 = t;
        var d = t - t0, i, m;
        if (d < 190 && !swapped) { ride(70 * ease(d / 190), 0); fade(1 - ease(d / 190)); tied(0); }
        else {
          if (!swapped) { swapped = true; sc = next; view(); load(); tied(0); }
          m = ease((d - 170) / 380); if (!same || d < 230) deck(start.map(function (q, j) { return q + (sc.v[j] - q) * m; }));
          i = Math.max(0, Math.min(1, (d - t2) / 320));
          var up = 92 * (1 - i * i), b = d - t2 - 320;
          ride(up, b > 0 ? 5 * Math.exp(-b / 110) * Math.sin(b / 38) : 0); fade(Math.min(1, i * 2.4));
          tied(b > 60 ? Math.min(1, (b - 60) / 480) : 0);
          g.dim.style.opacity = b > 0 ? String(Math.min(1, b / 260)) : '0';
          if (b > 700) { settle(); g.dim.style.opacity = ''; return; }
        }
        raf = root.requestAnimationFrame(frame);
      }
      raf = root.requestAnimationFrame(frame);
    }
    function sync() {
      sliders.forEach(function (e, i) {
        var s = SL[i], val = now[s[0]]; e.value = val; e.setAttribute('aria-valuetext', s[5](val)); e.parentNode.querySelector('output').textContent = s[5](val);
        e.style.setProperty('--p', r1((val - s[2]) / (s[3] - s[2]) * 100) + '%');
      });
      cov.checked = covered; radios.forEach(function (e) { e.checked = e.value === now.id; });
    }
    function show(how) {
      var r = fit(now, covered), next = scene(now, r), first = !sc;
      res = r; words(now, r, next.n, covered); sync();
      svg.setAttribute('aria-label', r.name + ' from the side and from above, to scale, carrying ' + (now.eg || 'your piece, ' + ft(now.l) + ' long') + '. ' + ft(r.loaded) + ' tall loaded, ' + ft(now.w) + ' wide, ' + next.n + ' ' + now.gear + (next.n > 1 ? 's' : '') + ' at least.');
      if (first || !how || (still && still.matches)) { sc = next; view(); load(); g.dim.style.opacity = ''; settle(); return; }
      if (how === 'drop') return play(sc, next);
      // a slider: the piece follows the hand, the trailer changes under it
      var start = v.slice(), t0 = 0; root.cancelAnimationFrame(raf); sc = next; view(); load(); fade(1); g.dim.style.opacity = ''; tied(1);
      if (start.join() === next.v.join()) return settle();
      raf = root.requestAnimationFrame(function frame(t) {
        if (!t0) t0 = t;
        var m = ease((t - t0) / 320); deck(start.map(function (q, j) { return q + (sc.v[j] - q) * m; })); ride(0, 0);
        if (m < 1) raf = root.requestAnimationFrame(frame); else settle();
      });
    }
    // the words take the same room whatever is picked, so nothing below moves
    function level() {
      out.style.minHeight = '';
      var most = 0, say = $('.ldk-say'), tests = F.map(function (f) { return [f, !!f.cover]; });
      tests.push([own({ l: 400, w: 120, h: 150, wt: 60000 }), true], [own({ l: 576, w: 120, h: 140, wt: 60000 }), true]);
      say.style.minHeight = '';
      tests.forEach(function (a) { words(a[0], fit(a[0], a[1]), tieCount(a[0]), a[1]); most = Math.max(most, say.offsetHeight); });
      say.style.minHeight = most + 'px';
      words(now, fit(now, covered), tieCount(now), covered);
    }
    radios.forEach(function (e) { e.addEventListener('change', function () {
      if (!e.checked) return;
      if (e.value === 'own') now = mine || (mine = own(now)); else { now = byId[e.value]; covered = !!now.cover; }
      show('drop');
    }); });
    cov.addEventListener('change', function () { covered = cov.checked; show('drop'); });
    sliders.forEach(function (e, i) { e.addEventListener('input', function () {
      var p = { l: now.l, w: now.w, h: now.h, wt: now.wt }; p[SL[i][0]] = +e.value; mine = now = own(p); show('slide');
    }); });
    level(); show();
    var lastW = box.clientWidth;
    function resized() { if (box.clientWidth === lastW) return; lastW = box.clientWidth; level(); if (sc) { view(); dims(); } }
    if (root.ResizeObserver) new root.ResizeObserver(resized).observe(box); else root.addEventListener('resize', resized);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(level);
    // set down once more the first time it is seen
    if (root.IntersectionObserver && !(still && still.matches)) {
      var io = new root.IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); if (!raf) show('drop'); } }, { threshold: 0.6 });
      io.observe(stage);
    }
    return { pick: function (k) { if (byId[k]) { now = byId[k]; covered = !!now.cover; show('drop'); } } };
  }
  api.mount = mount;
  function start() { [].forEach.call(doc.querySelectorAll('[data-live-deck]'), function (b) { mount(b, { pick: b.getAttribute('data-live-deck'), base: b.getAttribute('data-base') || '' }); }); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})(typeof window !== 'undefined' ? window : this);
