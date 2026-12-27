/* Quote tools: "Will it fit?" (Home and Equipment) and the helpers on the quote page.
   Plain code in the browser. Nothing is sent from here. No price anywhere.
   The quote form still sends its own fields only: what is collected here is added to its Message box.
   Tests: node tools/test-quote-tools.js */
(function (root) {
  'use strict';

  /* ---------- 1. reading what people type ---------- */
  var NUM = '(\\d+(?:\\.\\d+)?|\\.\\d+)';
  var FT = "(?:'|ft\\.?|feet|foot)";
  var IN = '(?:"|in\\.?|inch|inches)';
  function clean(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"')
      .replace(/''/g, '"').replace(/(\d),(?=\d{3}(\D|$))/g, '$1')
      // fractions as shop drawings write them: 6 1/2, 6-1/2, 6\u00bd, 1/2
      .replace(/[\u00bc-\u00be\u215b-\u215e]/g, function (c) { return ' ' + UNI[c]; })
      .replace(/(^|[^\d.\/])(?:(\d+)(?: | ?- ?))?(\d{1,2})\/(2|4|8|16)(?![\d\/])/g, function (all, pre, whole, n, d) {
        return +n < +d ? pre + (+(whole || 0) + n / d) : all;
      }).replace(/\s+/g, ' ').trim();
  }
  var UNI = { '\u00bc': '1/4', '\u00bd': '1/2', '\u00be': '3/4', '\u215b': '1/8', '\u215c': '3/8', '\u215d': '5/8', '\u215e': '7/8' };
  function re(p) { return new RegExp('^' + p + '$'); }
  // "12", "12.5", "12'6\"", "12 6", "12-6", "12 ft 6 in", "150 in", "3 m". Returns {inches, unit, bare, n} or null. A bare number is feet.
  function parseSize(text) {
    var s = clean(text), m, v = 0, unit = 'ft', bare = false;
    if (!s) return null;
    if ((m = s.match(re(NUM + ' ?(mm|cm|m|meters?|metres?)')))) {
      unit = m[2] === 'mm' ? 'mm' : m[2] === 'cm' ? 'cm' : 'm';
      v = parseFloat(m[1]) * (unit === 'mm' ? 1 / 25.4 : unit === 'cm' ? 1 / 2.54 : 39.3701);
    } else if ((m = s.match(re(NUM + ' ?' + IN)))) { v = parseFloat(m[1]); unit = 'in'; }
    else if ((m = s.match(re(NUM + ' ?' + FT + ' ?-? ?(?:' + NUM + ' ?' + IN + '?)?')))) { v = parseFloat(m[1]) * 12 + (m[2] ? parseFloat(m[2]) : 0); }
    else if ((m = s.match(re('(\\d+)(?: |-| - )(\\d{1,2}(?:\\.\\d+)?) ?' + IN + '?'))) && parseFloat(m[2]) < 12) { v = parseFloat(m[1]) * 12 + parseFloat(m[2]); }
    else if ((m = s.match(re(NUM)))) { v = parseFloat(m[1]) * 12; bare = true; }
    else return null;
    if (!(v > 0 && v <= 12000)) return null;
    return { inches: Math.round(v * 1000) / 1000, unit: unit, bare: bare, n: parseFloat(m[1]) };
  }
  // "42,000", "42000 lbs", "42k", "21 tons", "19000 kg". Returns {lb, unit, n} or null.
  function parseWeight(text) {
    var s = clean(text), m, n, u, lb;
    if (!s) return null;
    m = s.match(re(NUM + ' ?(k)? ?(lbs?\\.?|pounds?|#|kgs?\\.?|kilos?|kilograms?|tonnes?|metric tons?|tons?|t)?'));
    if (!m) return null;
    n = parseFloat(m[1]) * (m[2] ? 1000 : 1);
    u = m[3] || '';
    if (/^k(g|ilo)/.test(u)) { u = 'kg'; lb = n * 2.20462; }
    else if (/^(tonne|metric)/.test(u)) { u = 'tonne'; lb = n * 2204.62; }
    else if (/^t/.test(u)) { u = 'ton'; lb = n * 2000; }
    else { u = u || m[2] ? 'lb' : ''; lb = n; }
    if (!(lb > 0 && lb < 1e7)) return null;
    return { lb: Math.round(lb), unit: u || 'lb', bare: !u, n: n };
  }
  // A number that was probably meant in another unit. kind: length, width, height, weight.
  // Returns null or {q, opts: [[button, the text to use instead]], keep: the button that keeps it, hold: true when no answer should be given until it is settled}
  function slip(kind, text) {
    if (kind === 'weight') {
      var w = parseWeight(text);
      if (!w) return null;
      var one = function (q) { return { q: q, opts: [['Yes, change it', commas(w.lb)]], keep: 'No, keep it', hold: false }; };
      if (w.unit === 'kg' || w.unit === 'tonne') return one(clean(text) + ' is about ' + commas(w.lb) + ' lb. Use pounds?');
      if (w.unit === 'ton') return one(clean(text) + ' is ' + commas(w.lb) + ' lb in US tons. Use that?');
      // a bare "42" means thousands of pounds as often as tons; tons only while the result is still a believable load
      if (w.bare && w.n >= 2 && w.n <= 60) {
        var k = commas(w.n * 1000), tons = w.n * 2000 <= 100000 ? commas(w.n * 2000) : '';
        return { q: 'Is ' + w.n + ' short for ' + k + ' lb' + (tons ? ', or is it tons (' + tons + ' lb)' : '') + '?',
          opts: [[k + ' lb', k]].concat(tons ? [[tons + ' lb', tons]] : []), keep: 'No, it is ' + w.n + ' lb', hold: true };
      }
      return null;
    }
    var p = parseSize(text);
    if (!p) return null;
    if (p.unit === 'm' || p.unit === 'cm' || p.unit === 'mm') return { q: clean(text) + ' is about ' + say(p.inches) + '. Use that?', opts: [['Yes, change it', say(p.inches)]], keep: 'No, keep it', hold: false };
    var lim = kind === 'length' ? 80 : kind === 'width' ? 16 : 15;
    if (p.bare && p.n > lim) return { q: 'Is the ' + kind + ' of ' + p.n + ' in inches? That would be ' + say(p.n) + '.', opts: [['Yes, change it', say(p.n)]], keep: 'No, it is feet', hold: true };
    return null;
  }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function say(inches) {
    var t = Math.round(inches * 4) / 4, ft = Math.floor(t / 12), i = t - ft * 12;
    return (ft ? ft + ' ft' : '') + (i || !ft ? (ft ? ' ' : '') + i + ' in' : '');
  }

  /* ---------- 2. the engine ----------
     Planning figures from our freight library (typical, not any one carrier's trailer), in inches and pounds.
     Each limit has a "yes" (plan on it) and a "max" (only with a measured or particular trailer: a judgment call). */
  var T = {
    flatbed:   { name: 'Flatbed',   h: [98, 104],  len: [636, 636], wt: [46000, 48000] },
    step_deck: { name: 'Step deck', h: [118, 128], len: [444, 516], all: [576, 636], wt: [46000, 48000], upper: 132 },
    rgn:       { name: 'RGN',       h: [136, 144], len: [288, 600], wt: [35000, 44000], deckText: '24 to 30 ft', payText: '35,000 to 44,000 lb' },
    conestoga: { name: 'Conestoga', h: [96, 98],   len: [564, 624], wt: [42000, 44000] }
  };
  var WIDE = 102, HEAVY = 48000, STRETCH = 960;
  function grade(v, l) { return v <= l[0] ? 'yes' : v <= l[1] ? 'judge' : 'no'; }
  function worst(a) { return a.indexOf('no') > -1 ? 'no' : a.indexOf('judge') > -1 ? 'judge' : 'yes'; }
  // narrow pieces can ride side by side: longest first, into rows no wider than the deck
  function sideBySide(ps) {
    var rows = [];
    ps.slice().sort(function (a, b) { return b.l - a.l; }).forEach(function (p) {
      for (var i = 0; i < rows.length; i++) if (rows[i].w + p.w <= WIDE) { rows[i].w += p.w; rows[i].h = Math.max(rows[i].h, p.h); return; }
      rows.push({ w: p.w, l: p.l, h: p.h });
    });
    return rows;
  }
  function length(a) { return a.reduce(function (n, p) { return n + p.l; }, 0); }
  // the most deck the step deck's upper level can take from these lengths, never more than it holds
  function upperUse(lens, cap) {
    var sums = [0];
    lens.forEach(function (l) { sums.slice().forEach(function (x) { if (x + l <= cap && sums.indexOf(x + l) < 0) sums.push(x + l); }); });
    return Math.max.apply(null, sums);
  }
  function tryOn(key, ps, sum) {
    var t = T[key], h = grade(sum.h, t.h), wt = grade(sum.wt, t.wt), len, used = sum.l, tight = false;
    function lenGrade(list) {
      var total = length(list);
      if (key !== 'step_deck') return grade(total, t.len);
      // tall pieces ride the lower deck; short low ones ride up top until it is full, the rest go below with the tall ones
      var up = list.filter(function (p) { return p.h <= T.flatbed.h[0] && p.l <= t.upper; }).map(function (p) { return p.l; });
      return worst([grade(total - upperUse(up, t.upper), t.len), grade(total, t.all)]);
    }
    len = lenGrade(ps);
    if (len !== 'yes' && ps.length > 1) {
      var rows = sideBySide(ps), side = length(rows);
      if (side < sum.l && lenGrade(rows) !== 'no') { len = 'judge'; used = side; tight = true; }
    }
    return { key: key, h: h, wt: wt, len: len, used: used, side: tight, deck: (key === 'step_deck' ? t.all : t.len) };
  }
  var ORDER = ['flatbed', 'step_deck', 'rgn'];
  // pieces: [{l, w, h, wt}] in inches and pounds, all four given
  function evaluate(ps) {
    var sum = { l: 0, w: 0, h: 0, wt: 0 };
    ps.forEach(function (p) { sum.l += p.l; sum.wt += p.wt; sum.w = Math.max(sum.w, p.w); sum.h = Math.max(sum.h, p.h); });
    var longest = Math.max.apply(null, ps.map(function (p) { return p.l; }));
    var heavyPiece = ps.some(function (p) { return p.wt > HEAVY; });
    var tries = ORDER.map(function (k) { return tryOn(k, ps, sum); });
    function first(test) { for (var i = 0; i < tries.length; i++) if (test(tries[i])) return tries[i]; return null; }
    var pick = first(function (r) { return worst([r.h, r.wt, r.len]) === 'yes'; }) ||
      first(function (r) { return worst([r.h, r.wt, r.len]) !== 'no'; });
    var fit = pick ? worst([pick.h, pick.wt, pick.len]) : 'no', stretch = false;
    if (!pick) {
      if (heavyPiece) pick = tries[2];                                                 // a very heavy piece: more axles
      else if (sum.h > T.rgn.h[1]) pick = tries[2];                                    // very tall: the lowest deck
      else pick = first(function (r) { return r.h !== 'no' && r.len !== 'no'; });      // only the weight is wrong
      if (pick && pick.key === 'rgn' && longest > T.rgn.len[1]) pick = null;           // longer than the longest well: no RGN to name
      // a stretch is for one piece that no fixed deck holds, never for several pieces that add up
      if (!pick && !heavyPiece && sum.h <= T.flatbed.h[1] && longest > T.flatbed.len[1] && longest <= STRETCH) { pick = tries[0]; stretch = true; }
    }
    // does not go on one truck, but every piece goes on a standard trailer by itself
    var solo = null;
    if (ps.length > 1 && fit === 'no' && !(stretch && sum.l <= STRETCH && sum.wt <= HEAVY)) {
      solo = ps.map(function (p) { return evaluate([p]); });
      if (!solo.every(function (s) { return s.trailer && !s.over.height && !s.over.weight; })) solo = null;
    }
    if (solo) {
      var top = Math.max.apply(null, solo.map(function (s) { return ORDER.indexOf(s.trailer); }));
      pick = tries[top]; fit = 'judge';
      stretch = top === 0 && solo.some(function (s) { return s.stretch; });
    }
    function some(test) { return !!solo && solo.some(test); }
    // too long for the step deck and RGN: it would have to ride a deck about 60 in off the road, so test its height there
    function longOn(h) { return function (p) { return p.l > T.step_deck.len[1] && p.h > h; }; }
    var tallLong = !pick && ps.some(longOn(T.flatbed.h[1])), closeLong = !pick && !tallLong && ps.some(longOn(T.flatbed.h[0]));
    var out = {
      trailer: pick ? pick.key : null,
      name: pick ? (stretch ? 'Stretch flatbed' : T[pick.key].name) : 'No standard trailer on paper',
      stretch: stretch, fit: fit,
      weight: sum.wt, tallest: sum.h, widest: sum.w, longest: longest, total: sum.l,
      deckUsed: solo ? sum.l : pick ? pick.used : sum.l, deck: pick ? pick.deck[0] : null,
      payload: pick ? T[pick.key].wt[1] : HEAVY,
      over: {
        width: sum.w > WIDE,
        height: !solo && (sum.h > T.rgn.h[1] || tallLong || (!!pick && pick.h === 'no')),
        weight: !solo && (sum.wt > HEAVY || (!!pick && pick.wt === 'no'))
      },
      close: {
        height: solo ? some(function (s) { return s.close.height; }) : closeLong || (!!pick && pick.h === 'judge'),
        weight: solo ? some(function (s) { return s.close.weight; }) : !!pick && pick.wt === 'judge',
        length: solo ? some(function (s) { return s.close.length; }) : !!pick && pick.len === 'judge'
      },
      longLoad: longest > T.flatbed.len[1],
      side: !solo && !!pick && pick.side,
      conestoga: 'no', why: [], calls: [], trucks: !!solo, split: ''
    };
    if (!out.longLoad && sum.w <= WIDE) out.conestoga = worst([grade(sum.h, T.conestoga.h), grade(sum.wt, T.conestoga.wt), grade(sum.l, T.conestoga.len)]);
    // more than one truck on paper: the weight or the deck runs out and there is something to split
    if (ps.length > 1 && (sum.wt > HEAVY || (pick && !stretch && pick.len === 'no') || ((stretch || !pick) && sum.l > STRETCH))) out.trucks = true;
    if (out.trucks) out.split = 'This looks like more than one truck' + (sum.wt > HEAVY ? ': together it is likely over 80,000 lb gross.' : ': it does not go on one deck on paper.');

    function who(test) {
      if (ps.length === 1) return '';
      var n = []; ps.forEach(function (p, i) { if (test(p)) n.push(i + 1); });
      return n.length ? ' (piece ' + n.join(', ') + ')' : '';
    }
    if (out.over.width) out.why.push('Wider than 8 ft 6 in' + who(function (p) { return p.w > WIDE; }) + '. A permit is usually needed.');
    if (out.over.height && tallLong && sum.h <= T.rgn.h[1]) out.why.push('Taller than 13 ft 6 in on a deck long enough to carry it, about 5 ft off the road' + who(longOn(T.flatbed.h[1])) + '. A height permit is usually needed.');
    else if (out.over.height) out.why.push('Taller than 13 ft 6 in once it is on the trailer' + who(function (p) { return p.h > T.rgn.h[1]; }) + '. A permit and a checked route are usually needed. A few states allow more.');
    if (out.over.weight) {
      var split = ' Permits for weight are usually only given when the load cannot be split into smaller pieces.';
      if (ps.length === 1) out.why.push('Likely over 80,000 lb gross with the truck and trailer.' + split);
      else if (heavyPiece) out.why.push('A piece' + who(function (p) { return p.wt > HEAVY; }) + ' is likely over 80,000 lb gross on its own.' + split);
      else out.why.push('Together it is likely over 80,000 lb gross with the truck and trailer. Plan on more than one truck.');
    }
    if (out.longLoad) out.why.push('Longer than a 53 ft deck' + who(function (p) { return p.l > T.flatbed.len[1]; }) + '. It takes a stretch trailer or hangs over, and a permit may be needed.');
    if (!out.trailer) out.calls.push('We work out the trailer from the piece. No standard figure covers it.');
    if (out.close.height) out.calls.push('Height is close. It depends on the measured deck of the trailer.');
    if (out.close.weight) out.calls.push('Weight is close to the limit. It depends on what the truck and trailer weigh empty.');
    if (out.side) out.calls.push('It only fits if some pieces ride side by side.');
    else if (out.close.length) out.calls.push('The length needs a longer deck or a measured one.');
    if (ps.some(function (p) { return p.wt > 40000 || (p.wt > 30000 && p.l < 96); })) out.calls.push('A heavy piece for one spot on the deck. The axle weights have to be worked out.');
    if (stretch && sum.wt > 35000) out.calls.push('A stretch trailer carries less the longer it opens.');
    out.judgment = out.trucks || out.longLoad || out.calls.length > 0 || fit !== 'yes';
    return out;
  }
  // one line for what is over, in plain words. '' when nothing is.
  function overLine(r) {
    var o = [], t = '';
    if (r.over.width) o.push('width');
    if (r.over.height) o.push('height');
    if (r.over.weight) o.push('weight');
    if (o.length) t = 'Over legal ' + list(o) + '. A permit is usually needed.';
    if (r.longLoad) t += (t ? ' Also longer' : 'Longer') + ' than a 53 ft deck, so a permit may be needed.';
    return t;
  }
  // the general legal line is only true of a load that was placed on one trailer
  function isLegal(r) { return !overLine(r) && !!r.trailer && r.fit !== 'no' && !r.trucks && !(r.close && (r.close.height || r.close.weight)); }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  /* ---------- a box that cannot be read ---------- */
  // like slip(): also what cannot be read at all, and every question says how to put it right
  function fixFor(kind, text) {
    var t = clean(text), weight = kind === 'weight', m;
    if (!t) return null;
    var Name = kind.charAt(0).toUpperCase() + kind.slice(1), quoted = '\u201c' + String(text).trim() + '\u201d';
    var how = weight ? 'Type it in pounds, like 42000.' : 'Type it in feet, like 40, or 40.5 for 40 ft 6 in.';
    function out(q, fix, opts, keep, hold) { return { q: q, how: fix, opts: opts || [], keep: keep || 'Leave it as typed', hold: hold !== false }; }
    function feet(inches) { return String(Math.round(inches / 12 * 100) / 100); }
    if (weight) {
      if ((m = t.match(/^(\d{1,3}) (\d{3})$/))) return out(Name + ': ' + quoted + ' has a space in it.', 'Type ' + m[1] + m[2] + ' with no space.', [[commas(+(m[1] + m[2])) + ' lb', commas(+(m[1] + m[2]))]]);
    } else {
      if ((m = t.match(re(NUM + ' ?' + FT + ' ?-? ?' + NUM + ' ?' + IN + '?'))) && +m[2] >= 12) {
        var all = m[1] * 12 + +m[2];
        return out(Name + ': ' + m[2] + ' in is more than a foot. ' + quoted + ' comes to ' + say(all) + '.', 'Type ' + feet(all) + ' if that is right.', [['Use ' + say(all), say(all)]], 'No, leave it', false);
      }
      if ((m = t.match(re(NUM))) && +m[1] >= 1000) return out(Name + ': ' + commas(+m[1]) + ' looks like a weight, not a ' + kind + '.', how + ' Pounds go in Weight.');
    }
    if (weight ? parseWeight(text) : parseSize(text)) {
      var s = slip(kind, text);
      if (!s) return null;
      var w = weight && parseWeight(text), p = !weight && parseSize(text), fix, opts = s.opts;
      if (w && (w.unit === 'kg' || w.unit === 'tonne')) {
        fix = 'Type ' + w.lb + ' for pounds.';
        if (w.unit === 'kg' && w.n >= 1000) opts = opts.concat([['No, it is ' + commas(w.n) + ' lb', commas(w.n)]]);
      } else if (w) fix = w.unit === 'ton' ? 'Type ' + w.lb + ' for pounds.' : 'Type the whole number of pounds, like ' + Math.round(w.n * 1000) + '.';
      else if (p.unit !== 'ft') fix = 'Type ' + feet(p.inches) + ' for feet.';
      else fix = 'If it is inches, type ' + feet(p.n) + ' (that is ' + say(p.n) + ').';
      return { q: s.q, how: fix, opts: opts, keep: s.keep, hold: s.hold };
    }
    if (!weight && /\d ?(lbs?|pounds?|#|kgs?|kilos?|tons?|tonnes?)\b|\d ?#$/.test(t)) return out(Name + ': ' + quoted + ' is a weight.', how + ' Pounds go in Weight.');
    if (weight && /\d ?('|"|ft\b|feet\b|foot\b|in\b|inch|m\b|mm\b|cm\b)/.test(t)) return out(Name + ': ' + quoted + ' is a size, not a weight.', how);
    if (/\d ?(x|by) ?\d/.test(t)) return out(Name + ': ' + quoted + ' is more than one number.', 'Put one number in each box. ' + how);
    return out(Name + ': ' + quoted + ' cannot be read.', how);
  }

  /* ---------- a steel list from the weight calculator ----------
     One group per line, numbers only: shape, count, length, width, height (inches, 0 = not known), lb each, then the three sizes typed. */
  var STEEL = { 1: 'beam', 2: 'plate', 3: 'coil', 4: 'pipe or round tube', 5: 'square or rectangular tube', 6: 'round bar', 7: 'square bar', 8: 'flat bar' };
  var SHAPEMARK = ['', 'W', 'S', 'M', 'HP', 'C', 'MC', 'WT'];   // the letters of a beam name travel as a number
  function steelLine(a) {
    var code = a[0], n = a[1], l = a[2], wt = a[5], x = a[6], y = a[7], z = a[8], size;
    function i(v) { return Math.round(v * 1000) / 1000 + ' in'; }
    if (code === 3) size = i(x) + ' outside, ' + i(y) + ' inside, ' + i(z) + ' wide';
    else if (code === 1) size = (SHAPEMARK[z] || '') + x + 'x' + y + ', ' + say(l) + ' long';
    else size = (code === 4 ? i(x) + ' outside, ' + i(y) + ' wall' : code === 5 ? i(x) + ' x ' + i(y) + ', ' + i(z) + ' wall' : code === 2 || code === 8 ? i(x) + ' thick x ' + i(y) + ' wide' : i(x)) + ', ' + say(l) + ' long';
    return n + ' x ' + STEEL[code] + ', ' + size + ', ' + commas(wt) + ' lb each';
  }
  function steelLoad(rows) {
    var out = { pieces: 0, weight: 0, longest: 0, widest: 0, tallest: 0, heaviest: 0, lines: [], kinds: [] };
    var allW = true, allH = true;
    rows.forEach(function (a) {
      out.pieces += a[1]; out.weight += a[1] * a[5]; out.heaviest = Math.max(out.heaviest, a[5]);
      out.longest = Math.max(out.longest, a[2], a[0] === 3 ? a[3] : 0);
      out.widest = Math.max(out.widest, a[3]); out.tallest = Math.max(out.tallest, a[4]);
      if (!a[3]) allW = false;
      if (!a[4]) allH = false;
      out.lines.push(steelLine(a));
      var k = a[0] === 1 ? 'beams' : a[0] === 2 ? 'plate' : a[0] === 3 ? 'coil' : a[0] < 6 ? 'pipe and tube' : 'bar';
      if (out.kinds.indexOf(k) < 0) out.kinds.push(k);
    });
    out.allWidths = allW; out.allHeights = allH;
    return out;
  }

  var api = { SHAPEMARK: SHAPEMARK, steelLine: steelLine, steelLoad: steelLoad, fixFor: fixFor, parseSize: parseSize, parseWeight: parseWeight, slip: slip, evaluate: evaluate, overLine: overLine, isLegal: isLegal, say: say, commas: commas, TRAILERS: T };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }
  root.EFGQuote = api;

  /* ---------- 3. small page helpers ---------- */
  var doc = root.document;
  function $(s, el) { return (el || doc).querySelector(s); }
  function $$(s, el) { return [].slice.call((el || doc).querySelectorAll(s)); }
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  var DIMS = [['l', 'Length', 'length', '20\' 6"'], ['w', 'Width', 'width', '8 6'], ['h', 'Height', 'height', '96 in'], ['wt', 'Weight, lb', 'weight', '18,000']];
  function readPiece(get) {
    var p = {}, missing = [], bad = [];
    DIMS.forEach(function (d) {
      var raw = get(d[0]), v = d[0] === 'wt' ? parseWeight(raw) : parseSize(raw);
      if (!String(raw).trim()) missing.push(d[2]);
      else if (!v) bad.push(d[2]);
      else p[d[0]] = d[0] === 'wt' ? v.lb : v.inches;
    });
    return { p: p, missing: missing, bad: bad, empty: missing.length === 4 };
  }
  // pieces travel to the quote page inside this browser, never in an address the web host sees:
  // length,width,height (inches),weight (lb); one group per piece. Without storage they ride after the #, which is not sent either.
  var LKEY = 'efg-load';
  function packed(ps) { return ps.map(function (p) { return [p.l, p.w, p.h, p.wt].join(','); }).join(';'); }
  function handLink(data, text, before) {
    var a = el('a', { 'class': 'btn qt-go', href: 'send-a-load.html#message', text: text });
    function keep() {
      if (before) before();
      try { root.sessionStorage.setItem(LKEY, data()); } catch (e) { a.setAttribute('href', 'send-a-load.html#load=' + data()); }
    }
    // a new tab has its own session storage, so opening one carries the numbers after the # instead
    function newTab() { if (before) before(); a.setAttribute('href', 'send-a-load.html#load=' + data()); setTimeout(function () { a.setAttribute('href', 'send-a-load.html#message'); }, 1500); }
    a.addEventListener('click', function (e) { if (e.ctrlKey || e.metaKey || e.shiftKey) newTab(); else keep(); });
    a.addEventListener('mousedown', function (e) { if (e.button === 1) newTab(); });
    return a;
  }
  function quoteLink(ps) { return handLink(function () { return packed(ps); }, 'Use these numbers in a quote'); }
  api.handLink = handLink;

  /* Home: the side view with the three general legal limits, the piece drawn on the deck as it is typed. 10 units to the foot. */
  var DECKS = {   // deck outline [from, to, height off the road in inches], and where the piece sits
    flatbed: { d: [[15, 545, 60]], at: 15, deck: 60 },
    step_deck: { d: [[15, 125, 60], [125, 545, 40]], at: 125, deck: 40 },
    rgn: { d: [[15, 115, 50], [115, 415, 22], [415, 545, 40]], at: 115, deck: 22 }
  };
  function svg(tag, attrs) {
    var e = doc.createElementNS('http://www.w3.org/2000/svg', tag), k;
    for (k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function drawing() {
    var road = 190, limit = road - 135;
    var pic = svg('svg', { viewBox: '0 0 560 200', role: 'img', 'aria-label': 'A trailer from the side, with a dashed line 13 ft 6 in above the road and your piece drawn once you type it' });
    pic.appendChild(svg('line', { 'class': 'g', x1: 0, y1: road, x2: 560, y2: road }));
    var piece = svg('rect', { 'class': 'pc', x: 15, y: road - 50, width: 0, height: 0 }), deck = svg('path', { 'class': 'dk' });
    pic.appendChild(piece); pic.appendChild(deck);
    [452, 492].forEach(function (x) { pic.appendChild(svg('circle', { 'class': 'wh', cx: x, cy: road - 13, r: 13 })); });
    pic.appendChild(svg('line', { 'class': 'lim', x1: 0, y1: limit, x2: 560, y2: limit }));
    var lims = el('dl', { 'class': 'qt-lims' }), cell = {};
    [['w', 'Legal width', '8 ft 6 in'], ['h', 'Legal height, on the trailer', '13 ft 6 in'], ['wt', 'Legal weight, gross', '80,000 lb']].forEach(function (x) {
      cell[x[0]] = el('div', {}, [el('dt', { text: x[1] }), el('dd', {}, [el('b', { text: x[2] }), el('span')])]);
      lims.appendChild(cell[x[0]]);
    });
    var fig = el('figure', { 'class': 'qt-draw' }, []);
    fig.appendChild(pic); fig.appendChild(el('p', { 'class': 'qt-dash', text: 'Dashed line: 13 ft 6 in above the road.' })); fig.appendChild(lims);
    // p: whatever has been typed so far; r: the answer, once there is one
    fig.draw = function (p, r) {
      var k = DECKS[r && r.trailer && !r.stretch ? r.trailer : 'flatbed'], path = '';
      k.d.forEach(function (s, i) { var y = road - s[2] * 10 / 12; path += (i ? 'L' : 'M') + s[0] + ' ' + y + 'H' + s[1]; });
      deck.setAttribute('d', path);
      var x = r && r.longLoad ? 15 : k.at, base = road - (r && r.longLoad ? 60 : k.deck) * 10 / 12;
      var w = p.l ? Math.min(p.l * 10 / 12, 545 - x) : 0, h = p.h ? Math.min(p.h * 10 / 12, base - 4) : 0;
      if (p.l && p.l * 10 / 12 > 545 - x) { x = Math.max(15, 545 - p.l * 10 / 12); w = Math.min(p.l * 10 / 12, 530); }
      piece.setAttribute('x', x); piece.setAttribute('width', w && h ? w : 0); piece.setAttribute('y', base - h); piece.setAttribute('height', w && h ? h : 0);
      piece.classList.toggle('over', !!r && (r.over.width || r.over.height || r.over.weight));
      function mark(k2, text, over) { cell[k2].classList.toggle('over', !!over); $('span', cell[k2]).textContent = text ? 'Yours: ' + text + (over ? ', over' : '') : ''; }
      mark('w', p.w ? say(p.w) : '', p.w > 102);
      mark('h', p.h ? say(p.h) + ' tall' : '', r && r.over.height);
      mark('wt', p.wt ? commas(p.wt) + ' lb of freight' : '', r && r.over.weight);
    };
    return fig;
  }

  /* ---------- 4. "Will it fit?" (Home: one piece. Equipment: up to 10) ---------- */
  function fitTool(box) {
    var max = +box.getAttribute('data-max') || 1, rows = $('.qt-rows', box), out = $('.qt-out', box), add = $('.qt-add', box);
    var timer = 0, last = '', fig = null;
    if (max === 1) { fig = drawing(); $('.in', box).insertBefore(fig, $('.qt-more', box)); }
    // a doubt the person has not settled: the box holds what they typed and said is right
    function doubt(i) {
      var kind = DIMS.filter(function (d) { return d[0] === i.getAttribute('data-d'); })[0][2], s = slip(kind, i.value);
      return s && i.getAttribute('data-kept') !== i.value ? s : null;
    }
    function addRow(focus) {
      var n = $$('.qt-row', rows).length;
      if (n >= max) return;
      var row = $('.qt-row', rows).cloneNode(true);
      $$('input', row).forEach(function (i) { i.value = ''; });
      $('.qt-hints', row).textContent = '';
      rows.appendChild(row); number();
      if (focus) $('input', row).focus();
    }
    function number() {
      var all = $$('.qt-row', rows);
      all.forEach(function (row, i) {
        var lg = $('legend', row), rm = $('.qt-rm', row);
        if (lg) lg.textContent = 'Piece ' + (i + 1);
        if (rm) { rm.hidden = all.length === 1; rm.setAttribute('aria-label', 'Remove piece ' + (i + 1)); }
      });
      if (add) add.hidden = all.length >= max;
    }
    function hints(row) {
      var h = $('.qt-hints', row), want = [];
      DIMS.forEach(function (d) {
        var i = $('[data-d="' + d[0] + '"]', row), s = doubt(i);
        if (s) want.push([i, s]);
      });
      var key = want.map(function (x) { return x[1].q; }).join('|');
      if (h.getAttribute('data-k') === key) return;
      h.setAttribute('data-k', key); h.textContent = '';
      want.forEach(function (x) {
        var line = el('p', {}, [el('span', { text: x[1].q })]);
        x[1].opts.concat([[x[1].keep, null]]).forEach(function (o) {
          var b = el('button', { type: 'button', 'class': 'qt-mini', text: o[0] });
          b.addEventListener('click', function () {
            if (o[1] === null) x[0].setAttribute('data-kept', x[0].value); else x[0].value = o[1];
            x[0].focus(); run();
          });
          line.appendChild(b);
        });
        h.appendChild(line);
      });
    }
    function show(nodes, key) {
      if (key === last) return;
      last = key; out.textContent = ''; nodes.forEach(function (n) { out.appendChild(n); });
    }
    function run() {
      var ps = [], waiting = [], held = '', typed = {};
      $$('.qt-row', rows).forEach(function (row, i, all) {
        hints(row);
        var r = readPiece(function (d) { return $('[data-d="' + d + '"]', row).value; });
        if (r.empty) return;
        if (!i) typed = r.p;
        var pre = all.length > 1 ? 'Piece ' + (i + 1) + ': ' : '';
        $$('input', row).forEach(function (inp) {
          var q = doubt(inp);
          if (q && q.hold && !held) held = all.length > 1 ? 'Answer the question under piece ' + (i + 1) + ' first.' : 'Answer that first and the trailer shows here.';
        });
        if (r.bad.length) waiting.push(pre + 'check the ' + list(r.bad) + '.');
        else if (r.missing.length) waiting.push(pre + 'add the ' + list(r.missing) + '.');
        else ps.push(r.p);
      });
      var r = !held && !waiting.length && ps.length ? evaluate(ps) : null;
      box.classList.toggle('qt-answered', !!r);
      if (fig) fig.draw(typed, r);
      if (!r) {
        var msg = held || (waiting.length ? waiting[0].charAt(0).toUpperCase() + waiting[0].slice(1) : box.getAttribute('data-empty'));
        return show([el('p', { 'class': 'qt-wait', text: msg })], msg);
      }
      var many = max > 1, nodes = [];
      if (r.split) nodes.push(el('p', { 'class': 'qt-split', text: r.split }));
      nodes.push(el('p', { 'class': 'qt-lead', text: r.split ? 'Trailer for these pieces' : r.judgment && r.trailer ? 'Likely trailer' : 'Trailer' }));
      nodes.push(el('p', { 'class': 'qt-name', text: r.name }));
      if (r.conestoga === 'yes' && !r.trucks) nodes.push(el('p', { text: 'A conestoga also fits on paper, if it has to stay dry.' }));
      if (many) {
        var facts = el('dl', { 'class': 'qt-facts' }), t = r.trailer && !r.trucks && T[r.trailer];
        [[r.trucks ? 'Deck length, all pieces' : 'Deck length used', say(r.deckUsed) + (t && !r.stretch ? ' of ' + (t.deckText || 'about ' + say(r.deck)) : '')],
          ['Freight weight', commas(r.weight) + ' lb' + (t ? ' of ' + (t.payText || 'about ' + commas(r.payload) + ' lb') : '')],
          ['Widest, tallest', say(r.widest) + ' wide, ' + say(r.tallest) + ' tall']].forEach(function (f) {
          facts.appendChild(el('div', {}, [el('dt', { text: f[0] }), el('dd', { text: f[1] })]));
        });
        nodes.push(facts);
      }
      var over = overLine(r);
      if (over) nodes.push(el('p', { 'class': 'qt-over', text: over }));
      else if (isLegal(r)) nodes.push(el('p', { 'class': 'qt-legal', text: 'Inside the general legal size and weight.' }));
      if (r.calls.length) nodes.push(el('p', { 'class': 'qt-call', text: 'A judgment call: ' + r.calls[0].charAt(0).toLowerCase() + r.calls[0].slice(1) }));
      nodes.push(el('p', { 'class': 'qt-note', text: 'We confirm the trailer before we price it.' }));
      var more = r.why.concat(r.calls.slice(1));
      if (isLegal(r)) more.push('General legal limits: 8 ft 6 in wide, 13 ft 6 in tall on the trailer, 80,000 lb gross. Trailer figures are typical ones.');
      if (more.length) nodes.push(el('details', { 'class': 'qt-why' }, [el('summary', { text: 'Why' })].concat(more.map(function (x) { return el('p', { text: x }); }))));
      nodes.push(quoteLink(ps));
      show(nodes, JSON.stringify([ps, r.name]));
    }
    // redraw after a short pause, so a screen reader is not read a new answer on every key
    box.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 500); });
    box.addEventListener('change', function () { clearTimeout(timer); run(); });
    $('form', box).addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); run(); });
    if (add) add.addEventListener('click', function () { addRow(true); run(); });
    rows.addEventListener('click', function (e) {
      var b = e.target.closest('.qt-rm');
      if (!b) return;
      b.closest('.qt-row').remove(); number(); run(); add.focus();
    });
    number(); run();
  }

  /* ---------- 5. forms ---------- */
  /* The boxes a form cannot go without. A .fld with data-need="words" must be filled: the words show under it when it is not.
     Returns the names still missing. The name, phone and email are marked in the same go, so one press of Submit shows everything. */
  function missing(f) {
    function text(n) { return f.elements[n].value.trim(); }
    function mark(w, msg) {
      var box = $('input,select,textarea', w), e = $('.err', w);
      w.classList.toggle('bad', !!msg);
      if (msg) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
      if (e) { e.textContent = msg; e.hidden = !msg; }
    }
    var out = $$('[data-need]', f).filter(function (w) {
      var none = !$('input,select,textarea', w).value.trim();
      mark(w, none ? w.getAttribute('data-need') : '');
      return none;
    }).map(function (w) { return w.getAttribute('data-f'); });
    if (out.length) {
      mark($('[data-f="name"]', f), text('name') ? '' : 'Add your name.');
      var pair = $('.pair', f), none = !text('phone') && !text('email');
      if (pair) pair.classList.toggle('bad', none);
      if (none) ['phone', 'email'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', 'true'); });
    }
    return out;
  }
  // a form with no error list of its own: stop the send and go to the first empty box
  function needs(card) {
    var f = $('form', card);
    if (!f || !$('[data-need]', f)) return;
    f.noValidate = true;   // our own words under each box, not the browser's bubble
    doc.addEventListener('submit', function (e) {
      if (e.target !== f) return;
      var m = missing(f);
      if (!m.length) return;
      e.preventDefault(); e.stopImmediatePropagation();
      f.elements[m[0]].focus();
    }, true);
  }

  /* ---------- 6. the quote form (quote-more.js): what a tool of ours hands over ----------
     Numbers only, from this browser (efg-load) or behind the #: "length,width,height,weight" for each piece, or a steel list. What the form has no box for lands as plain lines in the big box. */
  function handed(card) {
    var load = null, inHash = /^#load=([0-9.,;]+)$/.exec(root.efgLoad || root.location.hash), machine = '', x = {}, rows, steel, ps, s;
    try { load = root.sessionStorage.getItem(LKEY); machine = root.sessionStorage.getItem('efg-machine') || ''; root.sessionStorage.removeItem(LKEY); root.sessionStorage.removeItem('efg-machine'); } catch (e) {}
    if (inHash) { load = inHash[1]; root.history.replaceState(null, '', root.location.pathname + root.location.search + '#message'); card.scrollIntoView(); }
    if (!load) return x;
    rows = load.split(';').slice(0, 10).map(function (g) { return g.split(',').map(Number); });
    steel = rows.filter(function (a) { return a.length === 9 && STEEL[a[0]] && a[1] > 0 && a[2] >= 0 && a[5] > 0 && a.every(function (n) { return n >= 0 && n < 1e7; }); });
    if (steel.length) {
      s = steelLoad(steel); x = { commodity: 'Steel ' + list(s.kinds), pieces: String(s.pieces), weight_lb: commas(s.weight), description: 'From the steel weight figures on this site (estimate):\n' + s.lines.join('\n') };
      if (s.longest) x.length_ft = say(s.longest);
      if (s.allWidths) x.width_ft = say(s.widest);
      if (s.pieces === 1 && s.allHeights) x.height_ft = say(s.tallest);      // one height for one piece only: how several stack is not something the list knows
      return x;
    }
    ps = rows.filter(function (a) { return a.length === 4 && a.every(function (n) { return n > 0 && n < 1e7; }); });
    if (!ps.length) return x;
    if (ps.length === 1) {
      x = { length_ft: say(ps[0][0]), width_ft: say(ps[0][1]), height_ft: say(ps[0][2]), weight_lb: commas(ps[0][3]) };
      machine = machine.split('\n');
      if (machine.length > 1 && machine.shift() === ps[0].join(',')) { x.commodity = machine.shift(); x.description = machine.join('\n'); }      // the machine these numbers are of
      return x;
    }
    return { pieces: String(ps.length), weight_lb: commas(ps.reduce(function (t, a) { return t + a[3]; }, 0)),
      description: ps.map(function (a, i) { return 'Piece ' + (i + 1) + ': ' + say(a[0]) + ' x ' + say(a[1]) + ' x ' + say(a[2]) + ', ' + commas(a[3]) + ' lb'; }).join('\n') };
  }

  $$('[data-fit]').forEach(fitTool);
  var card = $('.msg[data-fp="send"]');
  if (card && root.EFGMore) root.EFGMore.site($('form', card), handed(card), { map: 'assets/load-map-data.js?v=1' });
  $$('.msg').forEach(function (c) { if (c !== card) needs(c); });
})(this);
