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

  /* ---------- quote page only: what kind of load the words describe, and what is wrong with a box ---------- */
  var MOVES = 'skid ?steers?|skid ?loaders?|excavators?|tractors?|dozers?|bulldozers?|backhoes?|loaders?|telehandlers?|forklifts?|scissor ?lifts?|boom ?lifts?|man ?lifts?|combines?|sprayers?|graders?|compactors?|trenchers?|mowers?|dump trucks?|service trucks?';
  var HEAVYWORD = 'machines?|machinery|press|presses|cnc|lathes?|transformers?|generators?|compressors?|tanks?|vessels?|boilers?|chillers?|rooftop units?|hvac units?|turbines?|precast|equipment|boats?|yachts?|hulls?|planters?|balers?';
  // a part or an attachment off a machine does not drive, whatever machine it came off
  var PART = 'parts?|attachments?|tires?|tyres?|tracks?|buckets?|blades?|forks?|body|bodies|booms?|cabs?|engines?|counterweights?|headers?|decks?|implements?|batter(?:y|ies)|arms?|masts?|seats?|sticks?|axles?|wheels?|chassis|frames?';
  function loadKind(text) {
    var s = ' ' + String(text || '').toLowerCase() + ' ', W = '(?:' + MOVES + '|' + HEAVYWORD + ')';
    s = s.replace(new RegExp('\\b(?:' + W + ' )+(?:' + PART + ')\\b', 'g'), ' part ')
      .replace(new RegExp('\\b(?:' + PART + ') (?:for|from|off) (?:(?:a|an|the) )?' + W + '\\b', 'g'), ' part ');
    function has(p) { return new RegExp('\\b(' + p + ')\\b').test(s); }
    if (has('pallets?|palletized|palletised|bags?|bagged|crates?|crated|boxes|boxed|totes?|drums?|super ?sacks?')) {
      // how it is packed does not change what a coil or a machine needs
      return has('coils?') ? 'coil' : has(HEAVYWORD + '|' + MOVES) ? 'lift' : 'pallet';
    }
    if (has(MOVES)) return 'drive';
    if (has('coils?')) return 'coil';
    if (has(HEAVYWORD + '|modular|vaults?|girders?|truss|trusses|containers?|sheds?|hvac')) return 'lift';
    if (has('lumber|timbers?|steel|plates?|rebar|pipes?|tubes?|tubing|beams?|joists?|poles?|rails?|guardrail|decking|siding')) return 'long';
    if (has('mulch|pavers|blocks?|bricks?|skids|shingles|roofing|drywall|insulation|sod|tiles?|feed|seed|fertilizer')) return 'pallet';
    return '';
  }
  // like slip(), for the quote page: also what cannot be read at all, and every question says how to put it right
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

  // what the list already answers of the steel questions on the quote form: what it is (one kind only) and its size
  var FIRST = { 'beams': 'Beam', 'plate': 'Plate or sheet', 'coil': 'Coil', 'pipe and tube': 'Pipe or bar', 'bar': 'Pipe or bar' };
  function steelAnswers(rows) {
    var s = steelLoad(rows), a = s.kinds.map(function (k) { return FIRST[k]; });
    var first = a.every(function (x) { return x === a[0]; }) ? a[0] : '';
    var coil = rows.filter(function (r) { return r[0] === 3; }).sort(function (x, y) { return y[5] - x[5]; })[0];
    var size = first === 'Coil' ? coil[6] + ' in outside, ' + coil[7] + ' in inside, ' + coil[8] + ' in wide' : s.longest ? say(s.longest) + ' long' : '';
    return { first: first, size: size, coil: !!coil };
  }

  var api = { steelAnswers: steelAnswers, SHAPEMARK: SHAPEMARK, steelLine: steelLine, steelLoad: steelLoad, loadKind: loadKind, fixFor: fixFor, parseSize: parseSize, parseWeight: parseWeight, slip: slip, evaluate: evaluate, overLine: overLine, isLegal: isLegal, say: say, commas: commas, TRAILERS: T };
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
  api.handLink = handLink; api.IKEY = 'efg-industry';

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

  /* ---------- 5. industry questions ----------
     Keyed by the industry page's file name. Each entry: [name, [question, answers]...]. No answers means a short text box. */
  var Y = ['Yes', 'No', 'Not sure'];
  var INDUSTRY = {
    'steel-metals': ['Steel and metals', ['Coil, plate or beam?', ['Coil', 'Plate or sheet', 'Beam', 'Pipe or bar', 'Other']], ['Coils: how do they ride?', ['Eye to the sky', 'Eye to the side', 'Not sure'], ['', 'Coil', 'Other']], ['Coil size or longest piece']],
    'machinery': ['Machinery', ['Does it drive on?', ['Yes, it drives on', 'No, it is lifted on', 'Not sure']], ['How is it packed?', ['On a skid', 'Crated', 'Bare']], ['Make and model']],
    'precast': ['Precast concrete', ['Panels standing or flat?', ['Standing', 'Flat', 'Not panels', 'Not sure']], ['Who has the crane?', ['Plant and site both', 'Plant only', 'Need to check']], ['Pieces per load, if you know']],
    'agricultural-equipment': ['Agricultural equipment', ['Does it drive on under its own power?', Y], ['What comes off?'], ['Make and model']],
    'equipment-rental': ['Equipment rental', ['Does it drive on under its own power?', Y], ['Is there a return move?', Y], ['Make and model']],
    'aggregates-crushing-equipment': ['Aggregates and crushing equipment', ['Tracked or wheeled?', ['Tracked', 'Wheeled', 'Neither']], ['Does it drive on or load by crane?', ['Drives on', 'Crane', 'Not sure']], ['Make and model']],
    'lumber': ['Lumber', ['Tarps?', ['Tarped', 'Mill wrap is enough', 'Not sure']], ['How does it unload?', ['Forklift at a yard', 'At a jobsite', 'Not sure']], ['Bundle count and size']],
    'building-materials': ['Building materials', ['Does it have to stay dry?', Y], ['Unloading', ['Forklift on site', 'Truck needs to carry one', 'Not sure']], ['Pallets or pieces, and weight of each']],
    'brick-block-pavers': ['Brick, block and pavers', ['Pallets', ['Banded and wrapped', 'Loose']], ['Unloading', ['Forklift on site', 'Truck needs to carry one', 'Not sure']], ['Number of pallets and weight of each']],
    'pipe-tube': ['Pipe and tube', ['Bundled or loose?', ['Bundled', 'Loose']], ['Outside diameter and wall'], ['Longest length']],
    'transformers-electrical': ['Transformers and electrical', ['Does it ship filled?', ['Filled', 'Empty', 'Not sure']], ['Who lifts at each end?', ['Crane', 'Rigging crew', 'Forklift', 'Not sure']], ['Nameplate weight']],
    'modular-buildings': ['Modular buildings', ['One unit or several?', ['One', 'Several, in set order']], ['Who supplies the crane?'], ['Unit size as it ships']],
    'boats-marine': ['Boats and marine', ['How does it sit?', ['On a cradle', 'On its own trailer', 'Loose']], ['Is it shrink-wrapped?', Y], ['Beam, and height with the cradle']],
    'containers-storage-units': ['Containers and storage units', ['How does it load?', ['Crane', 'Forklift', 'Tilt or slide', 'Not sure']], ['Empty or loaded?', ['Empty', 'Loaded']], ['Size and number of units']],
    'conveyors-material-handling': ['Conveyors and material handling', ['Does anything have to ship in order?', Y], ['Number of sections and longest one']],
    'crane-mats-timber': ['Crane mats and timber', ['How does it load?', ['Forklift', 'Loader', 'Crane']], ['Mat size, count and weight of each']],
    'formwork-scaffold': ['Formwork and scaffold', ['Is there a return move?', Y], ['Bundle count, size and weight']],
    'guardrail-highway-products': ['Guardrail and highway products', ['Delivering into a work zone?', Y], ['Piece length and bundle count']],
    'hvac-rooftop-units': ['HVAC and rooftop units', ['Crated or on a skid?', ['Crated', 'On a skid', 'Neither']], ['Unloading', ['Crane', 'Forklift', 'Dock']], ['Make and model']],
    'nursery-landscape': ['Nursery and landscape', ['Does it need to be covered?', Y], ['What it is, ball or pot size, and count']],
    'playground-site-furnishings': ['Playground and site furnishings', ['Unloading', ['Dock', 'Forklift', 'By hand only']], ['Crate count, size and weight']],
    'solar-racking': ['Solar and racking', ['Does part of it have to stay dry?', Y], ['Bundle count, weight and longest piece']],
    'tanks-vessels': ['Tanks and vessels', ['Does it ship empty and clean?', Y], ['Are there saddles?', Y], ['Diameter and length']],
    'truck-bodies-trailers': ['Truck bodies and trailers', ['How does it sit?', ['On wheels', 'On a frame', 'Loose']], ['Make and model']],
    'utility-poles-towers': ['Utility poles and towers', ['Wood, steel or concrete?', ['Wood', 'Steel', 'Concrete', 'Tower sections']], ['Longest piece and count']],
    'wind-energy': ['Wind energy', ['One piece or a set in order?', ['One piece', 'A set, in order']], ['Part name']]
  };
  function known_(slug) { return Object.prototype.hasOwnProperty.call(INDUSTRY, slug); }
  function slugOf(url) {
    if (/\/steel-weight-calculator(\.html)?$/.test(url || '')) return 'steel-metals';
    var m = /\/([a-z0-9-]+)-freight(\.html)?$/.exec(url || ''); return m && known_(m[1]) ? m[1] : '';
  }
  // what kind of load an industry page means, until the words typed say otherwise
  var PAGEKIND = { 'boats-marine': 'lift', 'agricultural-equipment': 'drive', 'transformers-electrical': 'lift', 'steel-metals': 'long' };
  function pageKind(slug, first) {
    if (slug === 'steel-metals' && first === 'Coil') return 'coil';
    return PAGEKIND[slug] || '';
  }
  // industry questions that already say what loads or unloads it: the follow-up does not ask that end again.
  // [question number, the ends it covers, the answers that count (none listed: any answer)]
  var COVERS = {
    'machinery': [0, ['pu', 'de'], ['Yes, it drives on', 'Not sure']],
    'agricultural-equipment': [0, ['pu', 'de'], ['Yes', 'Not sure']],
    'equipment-rental': [0, ['pu', 'de'], ['Yes', 'Not sure']],
    'aggregates-crushing-equipment': [1, ['pu', 'de']],
    'precast': [1, ['pu', 'de']],
    'transformers-electrical': [1, ['pu', 'de']],
    'modular-buildings': [1, ['pu', 'de']],
    'containers-storage-units': [0, ['pu']],
    'crane-mats-timber': [0, ['pu']],
    'lumber': [1, ['de']],
    'building-materials': [1, ['de']],
    'brick-block-pavers': [1, ['de']],
    'hvac-rooftop-units': [1, ['de']],
    'playground-site-furnishings': [0, ['de']]
  };

  // loading help at each end. The follow-up buttons are built from these same lists.
  var PICKUP = ['Forklift', 'Crane', 'Forklift and crane', 'Dock', 'It drives on', 'Neither, need help', 'Not sure'];
  var DELIVERY = PICKUP.map(function (o) { return o === 'It drives on' ? 'It drives off' : o; });
  // the form's own "How it loads" boxes, filled from the two answers so it sends the same field as before
  var METHOD = { 'Forklift': ['Forklift'], 'Crane': ['Overhead crane'], 'Forklift and crane': ['Forklift', 'Overhead crane'], 'Dock': ['Dock'], 'It drives on': ['Drives on'], 'It drives off': ['Drives on'], 'Not sure': ['Not sure'] };

  /* ---------- 6. the quote page ---------- */
  var KEY = 'efg-quote-draft', IKEY = api.IKEY, MAXAGE = 30 * 864e5;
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
    var hv = $('[data-heavy]', f), LINE = 'Heavy haul, oversize or machinery: Yes';
    var away = {};
    if (hv) hv.addEventListener('change', function () {   // boxes put out of sight are never sent, and come back with the tick
      ['pieces', 'length_ft', 'width_ft', 'height_ft', 'weight_lb'].forEach(function (n) {
        var e = f.elements[n]; if (!e) return;
        if (!hv.checked) { away[n] = e.value; e.value = ''; } else if (!e.value && away[n]) e.value = away[n];
        e.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
    doc.addEventListener('submit', function (e) {
      if (e.target !== f) return;
      var m = missing(f);
      if (!m.length) {
        var d = f.elements.description, rest = hv && d ? d.value.split('\n').filter(function (x) { return x !== LINE; }).join('\n') : '';
        if (hv && d) d.value = hv.checked ? (rest ? LINE + '\n' + rest : LINE) : rest;
        return;
      }
      e.preventDefault(); e.stopImmediatePropagation();
      f.elements[m[0]].focus();
    }, true);
  }

  function quotePage(card) {
    var f = $('form', card), done = $('.done', card), fx = $('details.fx', f), desc = f.elements.description;
    var SIZES = { length_ft: 'length', width_ft: 'width', height_ft: 'height', weight_lb: 'weight' };
    var state = { ans: {}, skip: {}, carried: false, shown: false }, saveT = 0, auto = {};
    f.noValidate = true;   // the page's own checks run instead; without script the browser's do
    // size and weight stay out of sight until "Heavy haul, oversize or machinery" is ticked, or numbers arrive from a tool or a saved copy
    var heavy = $('[data-heavy]', f), sizes = $('.qs-size', f), SIZED = ['pieces', 'length_ft', 'width_ft', 'height_ft', 'weight_lb'], put_away = null;
    function showSizes() { sizes.classList.toggle('on', heavy.checked || state.shown); }
    function stopsOn() { return !!root.EFGStops && root.EFGStops.on(f); }
    function hasSizes() { return SIZED.some(function (n) { return v(n); }) || pieces().some.length > 0; }
    var store = null; try { store = root.localStorage; store.getItem(KEY); } catch (e) { store = null; }
    function v(n) { var e = f.elements[n]; return e && e.value ? e.value.trim() : ''; }
    function set(n, x) { var e = f.elements[n]; e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }
    function fields() { return $$('input[name], select[name], textarea[name]', f).filter(function (e) { return e.type !== 'hidden' && e.name !== 'botcheck'; }); }

    /* industry questions, first in the form */
    var q = new URLSearchParams(root.location.search), slug = q.get('from') || '';
    if (!known_(slug)) slug = slugOf(doc.referrer && doc.referrer.indexOf(root.location.origin + '/') === 0 ? doc.referrer.split(/[?#]/)[0] : '');
    try { if (slug) root.sessionStorage.setItem(IKEY, slug); else slug = root.sessionStorage.getItem(IKEY) || ''; } catch (e) {}
    if (!known_(slug)) slug = '';
    var indBox = null;
    function industry() {
      if (indBox) { indBox.remove(); indBox = null; }
      if (!slug) return;
      var d = INDUSTRY[slug];
      var hide = el('button', { type: 'button', 'class': 'qt-mini', text: 'Hide these' });
      indBox = el('fieldset', { 'class': 'qt-ind' }, [el('legend', { text: d[0] + ' questions' }), el('p', { 'class': 'help', text: 'Optional. Answer what you know.' })]);
      d.slice(1).forEach(function (item, i) {
        var id = 'qt-i' + i, c;
        if (item[1]) c = el('select', { id: id }, [el('option', { value: '', text: 'Choose one' })].concat(item[1].map(function (o) { return el('option', { text: o }); })));
        else c = el('input', { id: id, type: 'text', autocomplete: 'off', maxlength: '160' });
        c.setAttribute('data-ik', slug + ':' + i);
        c.value = state.ans[slug + ':' + i] || '';
        var wrap = el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: item[0] }), c]);
        if (item[2]) wrap.setAttribute('data-only', item[2].join('|'));
        indBox.appendChild(wrap);
      });
      only();
      indBox.appendChild(hide);
      hide.addEventListener('click', function () {
        slug = ''; try { root.sessionStorage.removeItem(IKEY); } catch (e) {}
        industry(); save(); f.elements.commodity.focus();
      });
      var paste = $('[data-f="description"]', fx);   // the box a whole email goes in stays first
      paste.parentNode.insertBefore(indBox, paste.nextSibling);
    }

    // a question that belongs to one answer of the first one (coils) is put away for the others
    function only() {
      if (!indBox) return;
      var first = state.ans[slug + ':0'] || '';
      $$('[data-only]', indBox).forEach(function (w) {
        w.hidden = w.getAttribute('data-only').split('|').indexOf(first) < 0 || (!first && state.nocoil && slug === 'steel-metals');
        if (w.hidden) { var c = w.lastChild; c.value = ''; delete state.ans[c.getAttribute('data-ik')]; }
      });
    }
    function kindNow() { return loadKind(v('commodity')) || pageKind(slug, state.ans[slug + ':0']); }

    /* loading at each end, and the pieces table: inside "Add details", with no names, so the form sends no new field */
    function select(id, label, opts) {
      return el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: label }),
        el('select', { id: id }, [el('option', { value: '', text: 'Choose one' })].concat(opts.map(function (o) { return el('option', { text: o }); })))]);
    }
    var ends = el('div', { 'class': 'fr qt-ends' }, [select('qt-pu', 'Loading help at pickup', PICKUP), select('qt-de', 'Unloading help at delivery', DELIVERY)]);
    var ck = $('.ckg', f); ck.parentNode.insertBefore(ends, ck); ck.hidden = true;
    function method() {
      var want = (METHOD[$('#qt-pu').value] || []).concat(METHOD[$('#qt-de').value] || []);
      $$('input[name="load_method"]', f).forEach(function (c) { c.checked = want.indexOf(c.value) > -1; });
    }
    var tbody = el('div', { 'class': 'qt-ptable' }), addBtn = el('button', { type: 'button', 'class': 'qt-mini', text: 'Add a piece' });
    var sug = el('p', { 'class': 'qt-sug', role: 'status' });
    var table = el('details', { 'class': 'qt-pieces' }, [el('summary', { text: 'More than one size? List the pieces' }),
      el('p', { 'class': 'help' }, ['Up to 10. Sizes in feet: ', el('span', { 'class': 'nb', text: '12, or 12.5 for 12 ft 6 in' }), '.']), tbody, addBtn]);
    var dims = $('.dims', f); dims.parentNode.insertBefore(table, dims.nextSibling);
    var cap = $('.ldraw figcaption', f); cap.insertBefore(sug, $('.ldf', cap));   // the trailer line sits right under the deck drawing

    function rowValues() {
      return $$('.qt-prow', tbody).map(function (r) { var o = {}; DIMS.forEach(function (d) { o[d[0]] = $('[data-d="' + d[0] + '"]', r).value; }); return o; });
    }
    var uid = 0;
    function addRow(vals, focus) {
      if (tbody.children.length >= 10) return;
      var row = el('div', { 'class': 'qt-prow', role: 'group' }), n = ++uid;
      var rm = el('button', { type: 'button', 'class': 'qt-mini qt-rm', text: 'Remove' });
      row.appendChild(el('div', { 'class': 'qt-ph' }, [el('b', { 'class': 'qt-pn' }), rm]));
      DIMS.forEach(function (d) {
        var id = 'qt-p' + n + d[0];
        var i = el('input', { id: id, type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: '24', 'data-d': d[0] });
        i.value = vals && vals[d[0]] || '';
        row.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: d[1] }), i]));
      });
      rm.addEventListener('click', function () { row.remove(); number(); fromTable(); save(); addBtn.focus(); });
      tbody.appendChild(row); number();
      if (focus) $('input', row).focus();
    }
    function number() {
      $$('.qt-prow', tbody).forEach(function (r, i) { r.setAttribute('aria-label', 'Piece ' + (i + 1)); $('.qt-pn', r).textContent = 'Piece ' + (i + 1); $('.qt-rm', r).setAttribute('aria-label', 'Remove piece ' + (i + 1)); });
      addBtn.hidden = tbody.children.length >= 10;
    }
    function pieces() {
      var full = [], some = [];
      rowValues().forEach(function (o) {
        var r = readPiece(function (d) { return o[d]; });
        if (r.empty) return;
        some.push(o);
        if (!r.missing.length && !r.bad.length) full.push(r.p);
      });
      return { full: full, some: some };
    }
    // unticked: what is out of sight is not sent. Ticked again, it comes back.
    heavy.addEventListener('change', function () {
      if (heavy.checked && put_away) {
        tbody.textContent = ''; put_away.rows.forEach(function (r) { addRow(r); });
        SIZED.forEach(function (n) { set(n, put_away.f[n]); });
        auto = put_away.auto; put_away = null;
      } else if (!heavy.checked) {
        put_away = { rows: rowValues(), auto: auto, f: {} };
        SIZED.forEach(function (n) { put_away.f[n] = v(n); });
        tbody.textContent = ''; auto = {}; addRow();
        SIZED.forEach(function (n) { set(n, ''); });
        state.carried = state.shown = false;
      }
      showSizes();
    });
    // the table fills the longest, widest, tallest, weight and count boxes, but never over something typed by hand
    function fromTable() {
      var p = pieces(), f4 = p.full;
      function put(n, x) { if (!v(n) || v(n) === auto[n]) { auto[n] = x; set(n, x); } }
      if (f4.length && f4.length === p.some.length) {
        var top = function (k) { return Math.max.apply(null, f4.map(function (a) { return a[k]; })); };
        var total = f4.reduce(function (n, a) { return n + a.wt; }, 0);
        put('pieces', String(f4.length));
        put('length_ft', feetText(top('l'))); put('width_ft', feetText(top('w'))); put('height_ft', feetText(top('h')));
        put('weight_lb', commas(total));
      } else Object.keys(auto).forEach(function (n) { if (v(n) === auto[n]) set(n, ''); delete auto[n]; });
    }
    function feetText(i) { var t = Math.round(i * 4) / 4, ft = Math.floor(t / 12), r = t - ft * 12; return r ? (ft ? ft + "' " : '') + r + (ft ? '"' : ' in') : String(ft); }
    addBtn.addEventListener('click', function () { addRow(null, true); });
    tbody.addEventListener('input', function () { fromTable(); });
    // Enter in the table moves to the next box; it never sends a half typed request
    tbody.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      e.preventDefault();
      var all = $$('input', tbody), next = all[all.indexOf(e.target) + 1];
      (next || addBtn).focus();
    });

    // the load as far as we know it: the table, or the one-piece boxes
    function known() {
      var p = pieces();
      if (p.some.length) return p.full.length === p.some.length ? p.full : [];
      var one = readPiece(function (d) { return v({ l: 'length_ft', w: 'width_ft', h: 'height_ft', wt: 'weight_lb' }[d]); });
      return !one.missing.length && !one.bad.length ? [one.p] : [];
    }
    var BOX = { length: 'length_ft', width: 'width_ft', height: 'height_ft', weight: 'weight_lb' };
    // every number that may be in the wrong unit and that nobody has said is right: table rows first, then the one-piece boxes
    function doubts() {
      var out = [];
      function look(id, pre, kind, text, put) {
        var s = fixFor(kind, text), key = id + ':' + text;
        if (!s || state.skip[key]) return;
        var p = kind !== 'weight' && parseSize(text);
        var note = pre + kind.charAt(0).toUpperCase() + kind.slice(1) + ' typed as ' + String(text).trim() + ': ' + (p && p.bare ? 'may be inches' : 'unit unclear');
        out.push({ id: key, q: pre + s.q + ' ' + s.how, slip: s, put: put, box: id, note: note });
      }
      $$('.qt-prow', tbody).forEach(function (r, i) {
        DIMS.forEach(function (d) {
          var inp = $('[data-d="' + d[0] + '"]', r);
          look(inp.id, 'Piece ' + (i + 1) + ': ', d[2], inp.value, function (x) { inp.value = x; fromTable(); });
        });
      });
      var listed = pieces().some.length > 0;
      Object.keys(BOX).forEach(function (kind) {
        var n = BOX[kind];
        if (listed && auto[n] === v(n)) return;          // filled from the table: asked about there
        look(n, '', kind, v(n), function (x) { set(n, x); });
      });
      return out;
    }
    // the same words under the box itself, where the mistake is; what was typed stays put
    function notes(found) {
      Object.keys(BOX).forEach(function (kind) {
        var n = BOX[kind], inp = f.elements[n], id = 'qt-e-' + n, old = doc.getElementById(id);
        var d = found.filter(function (x) { return x.box === n; })[0];
        if (!d) { if (old) { old.remove(); inp.removeAttribute('aria-describedby'); inp.removeAttribute('aria-invalid'); } return; }
        if (!old) {
          old = el('p', { 'class': 'qt-fix', id: id });
          var row = inp.closest('.fr') || inp.parentNode, after = row;
          while (after.nextElementSibling && after.nextElementSibling.classList.contains('qt-fix')) after = after.nextElementSibling;
          row.parentNode.insertBefore(old, after.nextSibling);
          inp.setAttribute('aria-describedby', id);
        }
        if (old.textContent !== d.q) old.textContent = d.q;
        if (d.slip.hold) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
      });
    }
    function held() { return doubts().some(function (d) { return d.slip.hold; }); }
    function onPaper(r) {
      if (!r.trailer) return 'no standard trailer on paper';
      return (r.judgment ? 'likely ' : '') + r.name.toLowerCase().replace('rgn', 'RGN');
    }
    function permit(r) { return r.over.width || r.over.height || r.over.weight ? ', permit usually needed' : r.longLoad ? ', a permit may be needed' : ''; }
    function suggestion() {
      var k = known(), t = '';
      if (k.length && !held()) {
        var r = evaluate(k);
        if (r.trailer) t = 'On paper: ' + onPaper(r) + permit(r) + (r.trucks ? ', more than one truck' : '') + '.';
        else t = 'This one needs a look. We work out the trailer' + permit(r) + '.';
        if (r.tallest > T.flatbed.h[1]) t += ' Too tall for a flatbed deck.';
        if (r.trailer) t += ' We confirm the trailer before we price it.';
      }
      if (sug.textContent !== t) sug.textContent = t;
      summary(k);
    }
    // numbers carried from "Will it fit?": said back at the top of the form, so nobody thinks they were lost
    var sumText = el('span'), change = el('button', { type: 'button', 'class': 'qt-mini', text: 'Change' });
    var sumBox = el('div', { 'class': 'qt-sum' }, [sumText, change]);
    sumBox.hidden = true; f.insertBefore(sumBox, f.firstChild);
    change.addEventListener('click', function () {
      var rowInput = pieces().some.length ? (table.open = true, $('input', tbody)) : null;
      fx.open = true; (rowInput || f.elements.length_ft).focus();
    });
    function summary(k) {
      sumBox.hidden = !(state.carried && k.length);
      if (sumBox.hidden) return;
      var max = function (key) { return say(Math.max.apply(null, k.map(function (p) { return p[key]; }))); };
      var total = commas(k.reduce(function (n, p) { return n + p.wt; }, 0)) + ' lb';
      var t = 'Your load: ' + (k.length === 1 ? max('l') + ' x ' + max('w') + ' x ' + max('h') + ', ' + total
        : k.length + ' pieces, longest ' + max('l') + ', widest ' + max('w') + ', tallest ' + max('h') + ', ' + total + ' in all') + '.';
      if (!held()) {
        var r = evaluate(k), o = onPaper(r);
        t += ' ' + o.charAt(0).toUpperCase() + o.slice(1) + permit(r) + (r.trucks ? ', more than one truck' : '') + '.';
      }
      if (sumText.textContent !== t) sumText.textContent = t;
    }

    /* one short question at a time */
    var ask = el('div', { 'class': 'qt-ask qt-off' }), live = el('div', { 'aria-live': 'polite' });
    ask.appendChild(live);   // always in the page, so a screen reader hears the first question too
    var fact = $('.fact', f);
    // the question sits under the carried load when there is one, else by the Submit button
    function place() {
      var before = state.carried ? sumBox.nextSibling : fact;
      if (before !== ask && ask.nextSibling !== before) f.insertBefore(ask, before);
    }
    place();
    function widest() {
      var a = pieces().full.map(function (p) { return p.w; }), one = parseSize(v('width_ft'));
      if (one && !slip('width', v('width_ft'))) a.push(one.inches);
      return a.length ? Math.max.apply(null, a) : 0;
    }
    function covered(end) {
      var c = slug && COVERS[slug];
      if (!c || c[1].indexOf(end) < 0) return false;
      var a = (state.ans[slug + ':' + c[0]] || '').trim();
      return !!a && (!c[2] || c[2].indexOf(a) > -1);
    }
    function saidNo() {
      var c = slug && COVERS[slug];
      return !!c && /drive/i.test(INDUSTRY[slug][c[0] + 1][0]) && /^No/.test(state.ans[slug + ':' + c[0]] || '');
    }
    function question() {
      var d = doubts()[0];
      if (d) return { id: d.id, q: d.q, opts: d.slip.opts.map(function (o) { return [o[0], function () { d.put(o[1]); }]; }).concat([[d.slip.keep, null]]) };
      function choose(id, q, opts, take) {
        return { id: id, q: q, skip: true, opts: opts.map(function (o) { return [o, function () {
          if (take) take(o); else if (id === 'pu' || id === 'de') { $('#qt-' + id).value = o; method(); } else state.ans[id] = o;
        }]; }) };
      }
      var d1 = v('pickup_date'), d2 = v('delivery_date');
      if (d1 && d2 && d2 < d1 && !stopsOn() && !state.skip['dates:' + d1 + d2]) return { id: 'dates:' + d1 + d2, q: 'The delivery date is before the ready date. Fix the delivery date?', opts: [['Yes, show the date', function () { fx.open = true; f.elements.delivery_date.focus(); }], ['No, keep it', null]] };
      // a plain load is asked nothing more here: the rest is asked in the reply
      if (!heavy.checked && !state.carried) return null;
      if (widest() > WIDE && slug !== 'boats-marine' && !state.ans.wide && !state.skip.wide) return choose('wide', 'It is wider than 8 ft 6 in. Is it one piece, or can it be taken apart?', ['One piece', 'Can be taken apart', 'Not sure']);
      var kind = kindNow();
      var k = known(), r = k.length && !held() ? evaluate(k) : null;
      var oversize = widest() > WIDE || (!!r && (r.over.height || r.longLoad));
      // crane, forklift and dock: only for a load that turns on them
      var count = +v('pieces'), one = count === 1 || (k.length === 1 && !(count > 1)), wt = k.length === 1 ? k[0].wt : (parseWeight(v('weight_lb')) || {}).lb;
      var big = oversize || (one && wt >= 10000);
      if (kind === 'drive' && !state.ans.drive && !saidNo() && !state.skip.drive && !$('#qt-pu').value && !$('#qt-de').value && !covered('pu')) {
        return choose('drive', 'Does it drive on and off under its own power?', ['Yes', 'No', 'Not sure'], function (o) {
          state.ans.drive = o;
          if (o !== 'No') { $('#qt-pu').value = o === 'Yes' ? 'It drives on' : o; $('#qt-de').value = o === 'Yes' ? 'It drives off' : o; method(); }
        });
      }
      if (kind ? kind !== 'drive' || state.ans.drive === 'No' || saidNo() : big) {
        var opts = function (list) {
          if (kind === 'pallet' && !big) return list.filter(function (o) { return !/drives|rane/.test(o); });
          return kind ? list.filter(function (o) { return !/drives/.test(o); }) : list;
        };
        // pallets and bags leave a shipper who loads them every day: the far end is the open question
        if ((kind !== 'pallet' || big) && !$('#qt-pu').value && !state.skip.pu && !covered('pu')) return choose('pu', 'At pickup, what loads it?', opts(PICKUP));
        if (!$('#qt-de').value && !state.skip.de && !covered('de')) return choose('de', 'At delivery, what unloads it?', opts(DELIVERY));
      }
      if (oversize && !state.ans.access && !state.skip.access) {
        // length alone is not called oversize: state limits for length differ
        var why = widest() > WIDE || (r && r.over.height) ? 'It is oversize.' : 'It is longer than a 53 ft deck.';
        return choose('access', why + ' Can a long trailer get in and out easily at both ends?', ['Yes', 'No, it is tight', 'Not sure']);
      }
      return null;
    }
    var shown = '';
    // "it drives on" was said about a machine: once the load is something else, take it and what it filled back
    function undrive() {
      var a = state.ans.drive;
      if (!a || kindNow() === 'drive') return;
      if (a !== 'No') {
        if ($('#qt-pu').value === (a === 'Yes' ? 'It drives on' : a)) $('#qt-pu').value = '';
        if ($('#qt-de').value === (a === 'Yes' ? 'It drives off' : a)) $('#qt-de').value = '';
        method();
      }
      delete state.ans.drive;
    }
    function refresh(refocus) {
      undrive(); suggestion(); notes(doubts()); place();
      if (errs.parentNode) summarise(false);
      var c = question(), id = c ? c.id + '|' + c.q : '';
      if (id === shown) return;
      shown = id; live.textContent = ''; ask.classList.toggle('qt-off', !c);
      if (c) { ask.setAttribute('role', 'region'); ask.setAttribute('aria-label', 'A quick question'); } else { ask.removeAttribute('role'); ask.removeAttribute('aria-label'); }
      if (!c) { if (refocus) $('button[type=submit]', f).focus({ preventScroll: true }); return; }
      var row = el('div', { 'class': 'qt-opts' }), first = null;
      function next() { save(); refresh(true); }
      live.appendChild(el('p', { 'class': 'qt-q', id: 'qt-qq', text: c.q }));
      row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', 'qt-qq');
      c.opts.forEach(function (o) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: o[0] });
        b.addEventListener('click', function () { if (o[1]) { o[1](); if (c.id.indexOf('dates:') === 0) return; } else state.skip[c.id] = 1; next(); });
        row.appendChild(b); first = first || b;
      });
      if (c.skip) {
        var sk = el('button', { type: 'button', 'class': 'qt-skip', text: 'Skip' });
        sk.addEventListener('click', function () { state.skip[c.id] = 1; next(); });
        row.appendChild(sk);
      }
      live.appendChild(row);
      if (refocus && first) { first.focus({ preventScroll: true }); live.scrollIntoView({ block: 'nearest' }); }
    }

    /* what stopped the send, listed in one place at the top. This listener runs after the form's own checks. */
    var errs = el('div', { 'class': 'qt-errs', tabindex: '-1', role: 'group', 'aria-labelledby': 'qt-errh' });
    var warned = {}, blocked = false, NEED = $$('[data-need]', f).map(function (w) { return w.getAttribute('data-f'); });
    function problems() {
      var out = [];
      NEED.concat(['name', 'phone', 'email']).forEach(function (n) {
        var w = $('[data-f="' + n + '"]', f);
        if (w.classList.contains('bad')) out.push([n, $('.err', w).textContent]);
      });
      if ($('.pair', f).classList.contains('bad')) out.push(['phone', 'Add a phone number or an email address.']);
      if (blocked || out.length) doubts().forEach(function (d) { if (d.slip.hold && warned[d.id]) out.push([d.box, d.q, true]); });
      return out;
    }
    function summarise(focus) {
      var p = problems();
      if (!p.length) { errs.remove(); return; }
      errs.textContent = '';
      var soft = p.every(function (x) { return x[2]; }), word = soft ? ' to check' : ' to fix';
      errs.appendChild(el('h3', { id: 'qt-errh', text: p.length === 1 ? 'One thing' + word + ' before it sends' : p.length + ' things' + word + ' before it sends' }));
      errs.appendChild(el('ul', {}, p.map(function (x) {
        var box = f.elements[x[0]] || doc.getElementById(x[0]);
        var a = el('a', { href: '#' + box.id, text: x[1] });
        a.addEventListener('click', function (e) {
          e.preventDefault();
          for (var d = box.closest('details'); d && f.contains(d); d = d.parentNode.closest('details')) d.open = true;
          box.focus();
        });
        return el('li', {}, [a]);
      })));
      errs.appendChild(el('p', { text: soft ? 'Fix it, or press Submit request again to send it as typed.' : 'Everything you typed is still here.' }));
      if (!errs.parentNode) f.insertBefore(errs, f.firstChild);
      if (focus) { errs.focus({ preventScroll: true }); errs.scrollIntoView({ block: 'nearest' }); }
    }
    f.addEventListener('submit', function () { summarise(true); });
    f.addEventListener('input', function () { if (errs.parentNode) summarise(false); });

    /* keep the unfinished request on this device only */
    var bar = el('p', { 'class': 'qt-saved' }), over = el('button', { type: 'button', 'class': 'qt-mini', text: 'Start over' });
    bar.appendChild(el('span', { text: store ? 'What you type is saved on this device only, until you send it or start over.' : 'Start over clears what you typed.' }));
    bar.appendChild(over);
    f.insertBefore(bar, fact.nextSibling);
    function save() {
      if (!store) return;
      var d = { t: Date.now(), f: {}, rows: rowValues(), auto: auto, ans: state.ans, skip: state.skip, carried: state.carried, nocoil: state.nocoil, heavy: heavy.checked, byTrailer: state.byTrailer, pu: $('#qt-pu').value, de: $('#qt-de').value }, any = false;
      fields().forEach(function (e) {
        if (e.type === 'checkbox') { if (e.checked) { d.f[e.id] = true; any = true; } }
        else if (e.value) { d.f[e.id] = e.value; any = true; }
      });
      if (stopsOn()) { d.stops = root.EFGStops.draft(f); any = true; }
      any = any || d.heavy || !!d.pu || !!d.de || Object.keys(d.ans).length > 0 || pieces().some.length > 0;
      try { if (any) store.setItem(KEY, JSON.stringify(d)); else store.removeItem(KEY); } catch (e) {}
    }
    function forget() { clearTimeout(saveT); try { if (store) store.removeItem(KEY); } catch (e) {} }
    function restore() {
      var d = null; try { d = store && JSON.parse(store.getItem(KEY)); } catch (e) {}
      if (!d || !d.f || Date.now() - d.t > MAXAGE) { forget(); return false; }
      fields().forEach(function (e) {
        if (!(e.id in d.f)) return;
        if (e.type === 'checkbox') e.checked = true; else if (!e.value) e.value = d.f[e.id];
      });
      state.ans = d.ans || {}; state.skip = d.skip || {}; state.carried = !!d.carried; state.nocoil = !!d.nocoil; heavy.checked = !!d.heavy; state.byTrailer = !!d.byTrailer; auto = d.auto || {};
      $('#qt-pu').value = d.pu || ''; $('#qt-de').value = d.de || ''; method();
      (d.rows || []).slice(0, 10).forEach(function (r) { addRow(r); });
      if (pieces().some.length) table.open = true;
      if (d.stops && root.EFGStops) root.EFGStops.fill(f, d.stops, true);
      return true;
    }
    function clearAll() {
      f.reset(); forget(); state.ans = {}; state.skip = {}; state.carried = state.shown = state.byTrailer = false; state.nocoil = false; auto = {}; put_away = null; showSizes();
      tbody.textContent = ''; addRow(); table.open = false;
      $('#qt-pu').value = ''; $('#qt-de').value = '';
      industry(); shown = null; live.textContent = ''; warned = {}; blocked = false;
      f.elements.length_ft.dispatchEvent(new Event('input', { bubbles: true }));   // redraws the deck picture
      $$('[aria-invalid]', f).forEach(function (e) { e.removeAttribute('aria-invalid'); });
      $$('.bad', f).forEach(function (e) { e.classList.remove('bad'); });
      $$('.err', f).forEach(function (e) { e.hidden = true; });
      errs.remove();
      refresh();
    }
    over.addEventListener('click', function () { clearAll(); f.elements.pickup_city.focus(); });
    // a very long email can be longer than the box: say so, never cut it quietly
    var full = el('p', { 'class': 'help', role: 'status' });
    desc.parentNode.insertBefore(full, desc.nextSibling);
    function room() { var t = desc.maxLength > 0 && desc.value.length >= desc.maxLength ? 'This box is full. Check that the end of your email made it in.' : ''; if (full.textContent !== t) full.textContent = t; full.hidden = !t; }
    desc.addEventListener('input', room); room();
    f.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-ik'); if (k) { state.ans[k] = e.target.value; only(); }
      clearTimeout(saveT); saveT = setTimeout(save, 400);
    });
    // questions change when a box is left, never while someone is typing in it
    f.addEventListener('change', function (e) {
      if (ask.contains(e.target)) return;
      var k = e.target.getAttribute('data-ik'); if (k) { state.ans[k] = e.target.value; only(); }
      // Heavy haul ticks the box under Add details. Another trailer takes that tick back, unless sizes were typed or the visitor ticked it.
      if (e.target === heavy) state.byTrailer = false;
      if (e.target.name === 'trailer') {
        var hh = e.target.value === 'Heavy haul';
        if (hh && !heavy.checked) { heavy.checked = state.byTrailer = true; heavy.dispatchEvent(new Event('change')); }
        else if (!hh && state.byTrailer) { state.byTrailer = false; if (!hasSizes()) { heavy.checked = false; heavy.dispatchEvent(new Event('change')); } }
      }
      if (e.target.id === 'qt-pu' || e.target.id === 'qt-de') method();
      // "12 6" and fractions read here but not in the deck drawing: write them the usual way
      if (SIZES[e.target.name] && e.target.name !== 'weight_lb' && /^\s*\d+(\s+|-)\d{1,2}\s*$|[\/\u00bc-\u00be\u215b-\u215e]/.test(e.target.value)) {
        var p = parseSize(e.target.value); if (p) set(e.target.name, feetText(p.inches));
      }
      save(); refresh();
    });
    root.addEventListener('pagehide', function () { if (!done.hidden) return; save(); });

    /* what goes into the Message box, in one labeled block, only while the form is being sent */
    function block() {
      var L = [], p = pieces(), first = heavy.checked ? ['Heavy haul, oversize or machinery: Yes'] : [];
      if (p.some.length) {
        L.push('Pieces (length x width x height, weight):');
        p.some.forEach(function (o, i) {
          function dim(x) { var s = parseSize(x); return s ? say(s.inches) : (x.trim() || '?'); }
          var w = parseWeight(o.wt);
          L.push('  ' + (i + 1) + ') ' + dim(o.l) + ' x ' + dim(o.w) + ' x ' + dim(o.h) + ', ' + (w ? commas(w.lb) + ' lb' : (o.wt.trim() || '?')));
        });
      }
      if ($('#qt-pu').value) L.push('Loading help at pickup: ' + $('#qt-pu').value);
      if ($('#qt-de').value) L.push('Unloading help at delivery: ' + $('#qt-de').value);
      if (state.ans.wide && widest() > WIDE) L.push('Over 8 ft 6 in wide, can it be taken apart: ' + state.ans.wide);
      if (state.ans.drive && kindNow() === 'drive') L.push('Drives on and off under its own power: ' + state.ans.drive);
      if (state.ans.access) L.push('Easy truck access at both ends: ' + state.ans.access);
      var d = slug && INDUSTRY[slug];
      if (d) {
        var a = [];
        d.slice(1).forEach(function (item, i) { var x = (state.ans[slug + ':' + i] || '').trim(); if (x) a.push(item[0].replace(/\?$/, '') + ': ' + x); });
        if (a.length) L = L.concat([d[0] + ':'], a.map(function (x) { return '  ' + x; }));
      }
      var k = known(), checked = L.length;
      doubts().forEach(function (d) { if (d.slip.hold) L.push('Please check: ' + d.note); });
      if (checked && k.length) {
        if (held()) L.push('Website fit check: left out, sizes may be in inches or the weight is unclear');
        else { var r = evaluate(k); L.push('Website fit check: ' + r.name + (r.trucks ? ', more than one truck' : '') + ' (not confirmed)'); }
      }
      L = first.concat(L);
      return L.length ? '--- Load details ---\n' + L.join('\n') : '';
    }
    var typed = null;
    doc.addEventListener('submit', function (e) {           // capture: runs before the form's own send code reads the boxes
      if (e.target !== f) return;
      if (missing(f).length) {
        e.preventDefault(); e.stopImmediatePropagation();
        blocked = false; summarise(true);
        return;
      }
      undrive();
      // a number that may be in the wrong unit stops the send once, so it is seen; the next Submit sends it
      var fresh = doubts().filter(function (d) { return d.slip.hold && !warned[d.id]; });
      fresh.forEach(function (d) { warned[d.id] = 1; });
      // with a name or a way to reply missing, the form's own checks stop it and the list shows both
      blocked = fresh.length > 0 && !!v('name') && !!(v('phone') || v('email'));
      if (blocked) {
        e.preventDefault(); e.stopImmediatePropagation();
        notes(doubts()); refresh(); summarise(true);
        return;
      }
      var b = block();
      if (!b) return;
      typed = desc.value;
      desc.value = (typed.trim() ? typed.trim() + '\n\n' : '') + b;
    }, true);
    doc.addEventListener('submit', function (e) {           // and straight after, the box holds only what the person typed
      if (e.target === f && typed !== null) { desc.value = typed; typed = null; }
    });
    // sent: forget the saved copy
    new MutationObserver(function () {
      if (done.hidden) return;
      forget();
      // no gliding for someone who has asked their computer for less motion
      if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) card.scrollIntoView({ block: 'start', behavior: 'instant' });
    }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
    $('.again', done).addEventListener('click', clearAll);

    /* start: saved copy first, then numbers carried from "Will it fit?" */
    var had = restore();
    if (!tbody.children.length) addRow();
    var load = null, inHash = /^#load=([0-9.,;]+)$/.exec(root.efgLoad || root.location.hash);
    try { load = root.sessionStorage.getItem(LKEY); root.sessionStorage.removeItem(LKEY); } catch (e) {}
    if (inHash) { load = inHash[1]; root.history.replaceState(null, '', root.location.pathname + root.location.search + '#message'); card.scrollIntoView(); }
    var carried = false;
    // a list from the steel calculator: it fills the same boxes and adds its lines to the Message box
    var steel = load ? load.split(';').slice(0, 10).map(function (g) { return g.split(',').map(Number); })
      .filter(function (a) { return a.length === 9 && STEEL[a[0]] && a[1] > 0 && a[2] >= 0 && a[5] > 0 && a.every(function (x) { return x >= 0 && x < 1e7; }); }) : [];
    if (steel.length) {
      var sl = steelLoad(steel), head = 'From the steel weight figures on this site (estimate):';
      carried = state.carried = true; state.skip = {};
      tbody.textContent = ''; addRow(); table.open = false; auto = {};
      set('pieces', String(sl.pieces)); set('weight_lb', commas(sl.weight));
      set('length_ft', sl.longest ? feetText(sl.longest) : '');
      set('width_ft', sl.allWidths ? feetText(sl.widest) : '');
      // one height for one piece only: how several stack is not something the list knows
      set('height_ft', sl.pieces === 1 && sl.allHeights ? feetText(sl.tallest) : '');
      var words = 'Steel ' + list(sl.kinds);
      if (!v('commodity') || /^Steel (beams|plate|coil|pipe and tube|bar)\b/.test(v('commodity'))) set('commodity', words);
      var was = desc.value.split(/From the steel weight (?:calculator|figures on this site) \(estimate\):/)[0].trim();   // the first wording can still sit in a saved copy
      set('description', (was ? was + '\n\n' : '') + head + '\n' + sl.lines.join('\n'));
      doubts().forEach(function (d) { state.skip[d.id] = 1; });
      slug = 'steel-metals'; fx.open = true;
      var said = steelAnswers(steel);
      state.ans['steel-metals:0'] = said.first; state.ans['steel-metals:2'] = said.size; state.nocoil = !said.coil;
      try { root.sessionStorage.setItem(IKEY, slug); } catch (e) {}
      save();
      load = null;
    }
    if (load) {
      var ps = load.split(';').slice(0, 10).map(function (g) { return g.split(',').map(Number); })
        .filter(function (a) { return a.length === 4 && a.every(function (x) { return x > 0 && x < 1e7; }); });
      if (ps.length) {
        carried = state.carried = true; state.skip = {}; state.nocoil = false;
        tbody.textContent = ''; auto = {};
        ['pieces', 'length_ft', 'width_ft', 'height_ft', 'weight_lb'].forEach(function (n) { f.elements[n].value = ''; });
        ps.forEach(function (a) { addRow({ l: feetText(a[0]), w: feetText(a[1]), h: feetText(a[2]), wt: commas(a[3]) }); });
        fromTable();
        if (ps.length === 1) { tbody.textContent = ''; addRow(); auto = {}; set('pieces', ''); table.open = false; } else table.open = true;
        // these were already checked on the panel they came from: do not ask about them again
        doubts().forEach(function (d) { state.skip[d.id] = 1; });
        fx.open = false;
      }
      save();
    }
    state.shown = hasSizes(); showSizes();
    industry();
    if (had && !state.carried && fields().some(function (e) { return e.type !== 'checkbox' && e.closest('details.fx') && e.value; })) fx.open = true;
    f.elements.length_ft.dispatchEvent(new Event('input', { bubbles: true }));
    refresh();
  }

  $$('[data-fit]').forEach(fitTool);
  var card = $('.msg[data-fp="send"]');
  if (card) quotePage(card);
  $$('.msg').forEach(function (c) { if (c !== card) needs(c); });
})(this);
