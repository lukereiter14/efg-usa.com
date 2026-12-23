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
      .replace(/''/g, '"').replace(/(\d),(?=\d{3}(\D|$))/g, '$1').replace(/\s+/g, ' ').trim();
  }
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
    return { inches: Math.round(v * 100) / 100, unit: unit, bare: bare, n: parseFloat(m[1]) };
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
  // A number that was probably meant in another unit. kind: length, width, height, weight. Returns null or {q, yes: the text to use instead}
  function slip(kind, text) {
    if (kind === 'weight') {
      var w = parseWeight(text);
      if (!w) return null;
      if (w.unit === 'kg' || w.unit === 'tonne') return { q: clean(text) + ' is about ' + commas(w.lb) + ' lb. Use pounds?', yes: commas(w.lb) };
      if (w.unit === 'ton') return { q: clean(text) + ' is ' + commas(w.lb) + ' lb in US tons. Use that?', yes: commas(w.lb) };
      if (w.bare && w.n < 100) return { q: 'Is ' + w.n + ' in tons? That would be ' + commas(w.n * 2000) + ' lb.', yes: commas(w.n * 2000) };
      return null;
    }
    var p = parseSize(text);
    if (!p) return null;
    if (p.unit === 'm' || p.unit === 'cm' || p.unit === 'mm') return { q: clean(text) + ' is about ' + say(p.inches) + '. Use that?', yes: say(p.inches) };
    var lim = kind === 'length' ? 80 : kind === 'width' ? 16 : 15;
    if (p.bare && p.n > lim) return { q: 'Is the ' + kind + ' of ' + p.n + ' in inches? That would be ' + say(p.n) + '.', yes: say(p.n) };
    return null;
  }
  function commas(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function say(inches) {
    var t = Math.round(inches), ft = Math.floor(t / 12), i = t - ft * 12;
    return (ft ? ft + ' ft' : '') + (i || !ft ? (ft ? ' ' : '') + i + ' in' : '');
  }

  /* ---------- 2. the engine ----------
     Planning figures from our freight library (typical, not any one carrier's trailer), in inches and pounds.
     Each limit has a "yes" (plan on it) and a "max" (only with a measured or particular trailer: a judgment call). */
  var T = {
    flatbed:   { name: 'Flatbed',   h: [98, 104],  len: [636, 636], wt: [46000, 48000] },
    step_deck: { name: 'Step deck', h: [118, 128], len: [444, 516], all: [576, 636], wt: [46000, 48000], upper: 132 },
    rgn:       { name: 'RGN',       h: [136, 144], len: [288, 600], wt: [35000, 44000] },
    conestoga: { name: 'Conestoga', h: [96, 98],   len: [564, 624], wt: [42000, 44000] }
  };
  var WIDE = 102, HEAVY = 48000, STRETCH = 960;
  function grade(v, l) { return v <= l[0] ? 'yes' : v <= l[1] ? 'judge' : 'no'; }
  function worst(a) { return a.indexOf('no') > -1 ? 'no' : a.indexOf('judge') > -1 ? 'judge' : 'yes'; }
  // deck length if narrow pieces ride side by side: longest first, into rows no wider than the deck
  function sideBySide(ps) {
    var rows = [];
    ps.slice().sort(function (a, b) { return b.l - a.l; }).forEach(function (p) {
      for (var i = 0; i < rows.length; i++) if (rows[i].w + p.w <= WIDE) { rows[i].w += p.w; return; }
      rows.push({ w: p.w, l: p.l });
    });
    return rows.reduce(function (n, r) { return n + r.l; }, 0);
  }
  function tryOn(key, ps, sum) {
    var t = T[key], h = grade(sum.h, t.h), wt = grade(sum.wt, t.wt), len, used = sum.l, tight = false;
    function lenGrade(list, total) {
      if (key !== 'step_deck') return grade(total, t.len);
      // tall or long pieces must ride the lower deck; short low ones can ride up top
      var low = list.reduce(function (n, p) { return n + (p.h > T.flatbed.h[0] || p.l > t.upper ? p.l : 0); }, 0);
      return worst([grade(low, t.len), grade(total, t.all)]);
    }
    len = lenGrade(ps, sum.l);
    if (len !== 'yes' && ps.length > 1) {
      var side = sideBySide(ps);
      if (side < sum.l && grade(side, key === 'step_deck' ? t.all : t.len) !== 'no') { len = 'judge'; used = side; tight = true; }
    }
    return { key: key, h: h, wt: wt, len: len, used: used, side: tight, deck: (key === 'step_deck' ? t.all : t.len) };
  }
  // pieces: [{l, w, h, wt}] in inches and pounds, all four given
  function evaluate(ps) {
    var sum = { l: 0, w: 0, h: 0, wt: 0 };
    ps.forEach(function (p) { sum.l += p.l; sum.wt += p.wt; sum.w = Math.max(sum.w, p.w); sum.h = Math.max(sum.h, p.h); });
    var longest = Math.max.apply(null, ps.map(function (p) { return p.l; }));
    var order = ['flatbed', 'step_deck', 'rgn'], tries = order.map(function (k) { return tryOn(k, ps, sum); });
    function first(test) { for (var i = 0; i < tries.length; i++) if (test(tries[i])) return tries[i]; return null; }
    var pick = first(function (r) { return worst([r.h, r.wt, r.len]) === 'yes'; }) ||
      first(function (r) { return worst([r.h, r.wt, r.len]) !== 'no'; });
    var fit = pick ? worst([pick.h, pick.wt, pick.len]) : 'no', stretch = false;
    if (!pick) {
      if (ps.some(function (p) { return p.wt > HEAVY; })) pick = tries[2];             // a very heavy piece: more axles
      else if (sum.h > T.rgn.h[1]) pick = tries[2];                                    // very tall: the lowest deck
      else pick = first(function (r) { return r.h !== 'no' && r.len !== 'no'; });      // only the weight is wrong
      if (!pick && sum.h <= T.flatbed.h[1] && longest <= STRETCH) { pick = tries[0]; stretch = true; }
    }
    var out = {
      trailer: pick ? pick.key : null,
      name: pick ? (stretch ? 'Stretch flatbed' : T[pick.key].name) : 'No standard trailer on paper',
      stretch: stretch, fit: fit,
      weight: sum.wt, tallest: sum.h, widest: sum.w, longest: longest, total: sum.l,
      deckUsed: pick ? pick.used : sum.l, deck: pick ? pick.deck[0] : null,
      payload: pick ? T[pick.key].wt[1] : HEAVY,
      over: { width: sum.w > WIDE, height: sum.h > T.rgn.h[1] || (!!pick && pick.h === 'no'), weight: sum.wt > HEAVY || (!!pick && pick.wt === 'no') },
      close: { height: !!pick && pick.h === 'judge', weight: !!pick && pick.wt === 'judge', length: !!pick && pick.len === 'judge' },
      longLoad: longest > T.flatbed.len[1],
      side: !!pick && pick.side,
      conestoga: 'no', why: [], calls: [], trucks: false
    };
    if (!out.longLoad && sum.w <= WIDE) out.conestoga = worst([grade(sum.h, T.conestoga.h), grade(sum.wt, T.conestoga.wt), grade(sum.l, T.conestoga.len)]);
    // more than one truck on paper: the weight or the deck runs out and there is something to split
    if (ps.length > 1 && (sum.wt > HEAVY || (pick && pick.len === 'no') || (!pick && sum.l > STRETCH))) out.trucks = true;

    function who(test) {
      if (ps.length === 1) return '';
      var n = []; ps.forEach(function (p, i) { if (test(p)) n.push(i + 1); });
      return n.length ? ' (piece ' + n.join(', ') + ')' : '';
    }
    if (out.over.width) out.why.push('Wider than 8 ft 6 in' + who(function (p) { return p.w > WIDE; }) + '. A permit is usually needed.');
    if (out.over.height) out.why.push('Taller than 13 ft 6 in once it is on the trailer' + who(function (p) { return p.h > T.rgn.h[1]; }) + '. A permit and a checked route are usually needed. A few states allow more.');
    if (out.over.weight) {
      if (ps.length === 1) out.why.push('Likely over 80,000 lb gross with the truck and trailer. A permit is usually needed, and only if it cannot be taken apart.');
      else if (ps.some(function (p) { return p.wt > HEAVY; })) out.why.push('A piece' + who(function (p) { return p.wt > HEAVY; }) + ' is likely over 80,000 lb gross on its own. A permit is usually needed.');
      else out.why.push('Together it is likely over 80,000 lb gross with the truck and trailer. Plan on more than one truck.');
    }
    if (out.longLoad) out.why.push('Longer than a 53 ft deck' + who(function (p) { return p.l > T.flatbed.len[1]; }) + '. It takes a stretch trailer or hangs over, and a permit may be needed.');
    if (out.close.height) out.calls.push('Height is close. It depends on the measured deck of the trailer.');
    if (out.close.weight) out.calls.push('Weight is close to the limit. It depends on what the truck and trailer weigh empty.');
    if (out.side) out.calls.push('It only fits if some pieces ride side by side.');
    else if (out.close.length) out.calls.push('The length needs a longer deck or a measured one.');
    if (ps.some(function (p) { return p.wt > 40000 || (p.wt > 30000 && p.l < 96); })) out.calls.push('A heavy piece for one spot on the deck. The axle weights have to be worked out.');
    if (out.trucks) out.calls.push('This looks like more than one truck.');
    if (stretch && sum.wt > 35000) out.calls.push('A stretch trailer carries less the longer it opens.');
    if (!out.trailer) out.calls.push('No flatbed, step deck or RGN figure covers this size. We work out the trailer from the piece.');
    out.judgment = out.calls.length > 0 || fit !== 'yes';
    return out;
  }

  var api = { parseSize: parseSize, parseWeight: parseWeight, slip: slip, evaluate: evaluate, say: say, commas: commas, TRAILERS: T };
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
  var DIMS = [['l', 'Length', 'length', '20\' 6"'], ['w', 'Width', 'width', '8 6'], ['h', 'Height', 'height', '102 in'], ['wt', 'Weight, lb', 'weight', '18,000']];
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
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  // pieces travel to the quote page in the address: length,width,height (inches),weight (lb); one group per piece
  function quoteHref(ps) { return 'send-a-load.html?load=' + ps.map(function (p) { return [p.l, p.w, p.h, p.wt].join(','); }).join(';') + '#message'; }

  /* ---------- 4. "Will it fit?" (Home: one piece. Equipment: up to 10) ---------- */
  function fitTool(box) {
    var max = +box.getAttribute('data-max') || 1, rows = $('.qt-rows', box), out = $('.qt-out', box), add = $('.qt-add', box);
    var timer = 0, last = '';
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
        var i = $('[data-d="' + d[0] + '"]', row), s = slip(d[2], i.value);
        if (s) want.push([i, s]);
      });
      var key = want.map(function (x) { return x[1].q; }).join('|');
      if (h.getAttribute('data-k') === key) return;
      h.setAttribute('data-k', key); h.textContent = '';
      want.forEach(function (x) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: 'Yes, change it' });
        b.addEventListener('click', function () { x[0].value = x[1].yes; x[0].focus(); run(); });
        h.appendChild(el('p', {}, [el('span', { text: x[1].q }), b]));
      });
    }
    function show(nodes, key) {
      if (key === last) return;
      last = key; out.textContent = ''; nodes.forEach(function (n) { out.appendChild(n); });
    }
    function run() {
      var ps = [], waiting = [];
      $$('.qt-row', rows).forEach(function (row, i, all) {
        hints(row);
        var r = readPiece(function (d) { return $('[data-d="' + d + '"]', row).value; });
        if (r.empty && all.length > 1) return;
        var pre = all.length > 1 ? 'Piece ' + (i + 1) + ': ' : '';
        if (r.bad.length) waiting.push(pre + 'check the ' + list(r.bad) + '.');
        else if (r.missing.length) waiting.push(pre + 'add the ' + list(r.missing) + '.');
        else ps.push(r.p);
      });
      if (waiting.length || !ps.length) {
        var msg = waiting.length ? waiting[0].charAt(0).toUpperCase() + waiting[0].slice(1) : box.getAttribute('data-empty');
        return show([el('p', { 'class': 'qt-wait', text: msg })], msg);
      }
      var r = evaluate(ps), many = max > 1, nodes = [];
      nodes.push(el('p', { 'class': 'qt-lead' }, [r.trailer ? (r.judgment ? 'Likely trailer' : 'Trailer') : 'Trailer']));
      nodes.push(el('p', { 'class': 'qt-name', text: r.name }));
      if (r.conestoga === 'yes') nodes.push(el('p', { text: 'A conestoga also fits on paper, if it has to stay dry.' }));
      if (many) {
        var facts = el('dl', { 'class': 'qt-facts' });
        [['Deck length used', say(r.deckUsed) + (r.deck && !r.stretch ? ' of about ' + say(r.deck) : '')],
          ['Freight weight', commas(r.weight) + ' lb' + (r.trailer ? ' of about ' + commas(r.payload) + ' lb' : '')],
          ['Widest, tallest', say(r.widest) + ' wide, ' + say(r.tallest) + ' tall']].forEach(function (f) {
          facts.appendChild(el('div', {}, [el('dt', { text: f[0] }), el('dd', { text: f[1] })]));
        });
        nodes.push(facts);
      }
      if (r.why.length) nodes.push(el('div', { 'class': 'qt-over' }, [el('b', { text: 'Over the general legal size or weight' })].concat(r.why.map(function (t) { return el('p', { text: t }); }))));
      else nodes.push(el('p', { 'class': 'qt-legal', text: 'Inside the general legal size and weight: 8 ft 6 in wide, 13 ft 6 in tall on the trailer, 80,000 lb gross.' }));
      if (r.judgment) {
        nodes.push(el('div', { 'class': 'qt-call' }, [el('b', { text: 'A judgment call' })].concat(r.calls.map(function (t) { return el('p', { text: t }); }))
          .concat([el('p', { text: 'We confirm the trailer before we price it.' })])));
      } else nodes.push(el('p', { 'class': 'qt-note', text: 'Typical figures. We confirm the trailer before we price it.' }));
      nodes.push(el('a', { 'class': 'btn qt-go', href: quoteHref(ps), text: 'Use these numbers in a quote' }));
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
    'steel-metals': ['Steel and metals', ['Coil, plate or beam?', ['Coil', 'Plate or sheet', 'Beam', 'Pipe or bar', 'Other']], ['Coils: how do they ride?', ['Eye to the sky', 'Eye to the side', 'Not coils', 'Not sure']], ['Coil size or longest piece']],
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
  function slugOf(url) { var m = /\/([a-z0-9-]+)-freight(\.html)?$/.exec(url || ''); return m && INDUSTRY[m[1]] ? m[1] : ''; }

  /* ---------- 6. the quote page ---------- */
  var KEY = 'efg-quote-draft', IKEY = 'efg-industry', MAXAGE = 30 * 864e5;
  function quotePage(card) {
    var f = $('form', card), done = $('.done', card), fx = $('details.fx', f), desc = f.elements.description;
    var SIZES = { length_ft: 'length', width_ft: 'width', height_ft: 'height', weight_lb: 'weight' };
    var state = { ans: {}, skip: {}, rows: [] }, saveT = 0, auto = {};
    var store = null; try { store = root.localStorage; store.getItem(KEY); } catch (e) { store = null; }
    function v(n) { var e = f.elements[n]; return e && e.value ? e.value.trim() : ''; }
    function set(n, x) { var e = f.elements[n]; e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }
    function fields() { return $$('input[name], select[name], textarea[name]', f).filter(function (e) { return e.type !== 'hidden' && e.name !== 'botcheck'; }); }

    /* industry questions, first in the form */
    var q = new URLSearchParams(root.location.search), slug = q.get('from') || '';
    if (!INDUSTRY[slug]) slug = slugOf(doc.referrer && doc.referrer.indexOf(root.location.origin + '/') === 0 ? doc.referrer.split(/[?#]/)[0] : '');
    try { if (slug) root.sessionStorage.setItem(IKEY, slug); else slug = root.sessionStorage.getItem(IKEY) || ''; } catch (e) {}
    var indBox = null;
    function industry() {
      if (indBox) { indBox.remove(); indBox = null; }
      var d = INDUSTRY[slug];
      if (!d) return;
      var hide = el('button', { type: 'button', 'class': 'qt-mini', text: 'Hide these' });
      indBox = el('fieldset', { 'class': 'qt-ind' }, [el('legend', { text: d[0] + ': the usual questions' }), el('p', { 'class': 'help', text: 'Optional. Answer what you know.' })]);
      d.slice(1).forEach(function (item, i) {
        var id = 'qt-i' + i, c;
        if (item[1]) c = el('select', { id: id }, [el('option', { value: '', text: 'Choose one' })].concat(item[1].map(function (o) { return el('option', { text: o }); })));
        else c = el('input', { id: id, type: 'text', autocomplete: 'off', maxlength: '160' });
        c.setAttribute('data-ik', slug + ':' + i);
        c.value = state.ans[slug + ':' + i] || '';
        indBox.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: item[0] }), c]));
      });
      indBox.appendChild(hide);
      hide.addEventListener('click', function () {
        slug = ''; try { root.sessionStorage.removeItem(IKEY); } catch (e) {}
        industry(); save(); f.elements.pickup_city.focus();
      });
      f.insertBefore(indBox, $('.fr', f));
    }

    /* loading at each end, and the pieces table: inside "Add details", with no names, so the form sends no new field */
    function select(id, label, opts) {
      return el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: label }),
        el('select', { id: id }, [el('option', { value: '', text: 'Choose one' })].concat(opts.map(function (o) { return el('option', { text: o }); })))]);
    }
    var LOADERS = ['Forklift', 'Crane', 'Forklift and crane', 'Dock', 'It drives on', 'Neither, need help', 'Not sure'];
    var ends = el('div', { 'class': 'fr qt-ends' }, [select('qt-pu', 'Loading help at pickup', LOADERS), select('qt-de', 'Unloading help at delivery', LOADERS)]);
    var ck = $('.ckg', f); ck.parentNode.insertBefore(ends, ck.nextSibling);
    var tbody = el('div', { 'class': 'qt-ptable' }), addBtn = el('button', { type: 'button', 'class': 'qt-mini', text: 'Add a piece' });
    var sug = el('p', { 'class': 'qt-sug', role: 'status' });
    var table = el('details', { 'class': 'qt-pieces' }, [el('summary', { text: 'More than one size? List the pieces' }),
      el('p', { 'class': 'help', text: 'Up to 10. Feet, or type the unit: 12\' 6", 12 6, 150 in.' }), tbody, addBtn, sug]);
    var dims = $('.dims', f); dims.parentNode.insertBefore(table, dims.nextSibling);

    function rowValues() {
      return $$('.qt-prow', tbody).map(function (r) { var o = {}; DIMS.forEach(function (d) { o[d[0]] = $('[data-d="' + d[0] + '"]', r).value; }); return o; });
    }
    var uid = 0;
    function addRow(vals, focus) {
      if (tbody.children.length >= 10) return;
      var row = el('div', { 'class': 'qt-prow', role: 'group' }), n = ++uid;
      DIMS.forEach(function (d) {
        var id = 'qt-p' + n + d[0];
        var i = el('input', { id: id, type: 'text', autocomplete: 'off', maxlength: '24', 'data-d': d[0] });
        i.value = vals && vals[d[0]] || '';
        row.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: d[1] }), i]));
      });
      var rm = el('button', { type: 'button', 'class': 'qt-mini qt-rm', text: 'Remove' });
      rm.addEventListener('click', function () { row.remove(); number(); fromTable(); save(); addBtn.focus(); });
      row.appendChild(rm); tbody.appendChild(row); number();
      if (focus) $('input', row).focus();
    }
    function number() {
      $$('.qt-prow', tbody).forEach(function (r, i) { r.setAttribute('aria-label', 'Piece ' + (i + 1)); $('.qt-rm', r).setAttribute('aria-label', 'Remove piece ' + (i + 1)); });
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
    function feetText(i) { var t = Math.round(i), ft = Math.floor(t / 12), r = t - ft * 12; return r ? (ft ? ft + "' " : '') + r + (ft ? '"' : ' in') : String(ft); }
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
    function suggestion() {
      var k = known(), t = '';
      if (k.length && !DIMS.some(function (d) { return d[0] !== 'wt' && slip(d[2], v(d[2] + '_ft')); })) {
        var r = evaluate(k);
        if (r.trailer) t = 'On paper: ' + r.name.toLowerCase().replace('rgn', 'RGN') + (r.why.length ? ', and likely a permit load' : '') + '. We confirm the trailer before we price it.';
        else t = 'This one needs a look. We work out the trailer before we price it.';
      }
      if (sug.textContent !== t) sug.textContent = t;
    }

    /* one short question at a time */
    var ask = el('div', { 'class': 'qt-ask', role: 'region', 'aria-label': 'A quick question' }), live = el('div', { 'aria-live': 'polite' });
    ask.appendChild(live); ask.hidden = true;
    var fact = $('.fact', f); f.insertBefore(ask, fact);
    function widest() {
      var a = pieces().full.map(function (p) { return p.w; }), one = parseSize(v('width_ft'));
      if (one && !slip('width', v('width_ft'))) a.push(one.inches);
      return a.length ? Math.max.apply(null, a) : 0;
    }
    function question() {
      var n, s;
      for (n in SIZES) {
        s = slip(SIZES[n], v(n));
        if (s && !state.skip[n + ':' + v(n)]) return { id: n + ':' + v(n), q: s.q, opts: [['Yes, change it', (function (name, val) { return function () { set(name, val); }; })(n, s.yes)], ['No, keep it', null]] };
      }
      function choose(id, q, opts) {
        return { id: id, q: q, opts: opts.map(function (o) { return [o, function () { state.ans[id] = o; if (id === 'pu') $('#qt-pu').value = o; if (id === 'de') $('#qt-de').value = o; }]; }) };
      }
      if (widest() > WIDE && !state.ans.wide && !state.skip.wide) return choose('wide', 'It is wider than 8 ft 6 in. Is it one piece, or can it be taken apart?', ['One piece', 'Can be taken apart', 'Not sure']);
      var sized = v('length_ft') || v('width_ft') || v('height_ft');
      if (!sized && !v('weight_lb') && !v('commodity')) return null;
      var d1 = v('pickup_date'), d2 = v('delivery_date');
      if (d1 && d2 && d2 < d1 && !state.skip['dates:' + d1 + d2]) return { id: 'dates:' + d1 + d2, q: 'The delivery date is before the ready date. Fix the delivery date?', opts: [['Yes, take me there', function () { fx.open = true; f.elements.delivery_date.focus(); }], ['No, keep it', null]] };
      var miss = [['length_ft', 'How long is the longest piece?'], ['width_ft', 'How wide is the widest piece?'], ['height_ft', 'How tall is the tallest piece?'], ['weight_lb', 'What does it weigh, in pounds?']];
      if (sized || v('weight_lb')) for (var i = 0; i < miss.length; i++) if (!v(miss[i][0]) && !state.skip['miss:' + miss[i][0]]) return { id: 'miss:' + miss[i][0], q: miss[i][1], field: miss[i][0] };
      if (!$('#qt-pu').value && !state.skip.pu) return choose('pu', 'At pickup, what loads it?', ['Forklift', 'Crane', 'Dock', 'It drives on', 'Not sure']);
      if (!$('#qt-de').value && !state.skip.de) return choose('de', 'At delivery, what unloads it?', ['Forklift', 'Crane', 'Dock', 'It drives off', 'Neither, need help', 'Not sure']);
      return null;
    }
    var shown = '';
    function refresh(refocus) {
      suggestion();
      var c = question(), id = c ? c.id + '|' + c.q : '';
      if (id === shown) return;
      shown = id; live.textContent = ''; ask.hidden = !c;
      if (!c) { if (refocus) $('button[type=submit]', f).focus({ preventScroll: true }); return; }
      var row = el('div', { 'class': 'qt-opts' }), first = null;
      function next() { save(); refresh(true); }
      if (c.field) {
        var inp = el('input', { type: 'text', id: 'qt-a', autocomplete: 'off', maxlength: '24' });
        live.appendChild(el('label', { 'class': 'qt-q', 'for': 'qt-a', text: c.q }));
        var add = el('button', { type: 'button', 'class': 'qt-mini', text: 'Add it' });
        var put = function () { if (!inp.value.trim()) return inp.focus(); set(c.field, inp.value.trim()); fx.open = true; next(); };
        add.addEventListener('click', put);
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); put(); } });
        row.appendChild(inp); row.appendChild(add); first = inp;
      } else {
        live.appendChild(el('p', { 'class': 'qt-q', text: c.q }));
        c.opts.forEach(function (o) {
          var b = el('button', { type: 'button', 'class': 'qt-mini', text: o[0] });
          b.addEventListener('click', function () { if (o[1]) { o[1](); if (c.id.indexOf('dates:') === 0) return; } else state.skip[c.id] = 1; next(); });
          row.appendChild(b); first = first || b;
        });
      }
      if (c.field || c.id === 'wide' || c.id === 'pu' || c.id === 'de') {
        var sk = el('button', { type: 'button', 'class': 'qt-skip', text: 'Skip' });
        sk.addEventListener('click', function () { state.skip[c.id] = 1; next(); });
        row.appendChild(sk);
      }
      live.appendChild(row);
      if (refocus && first) first.focus({ preventScroll: true });
    }

    /* keep the unfinished request on this computer only */
    var bar = el('p', { 'class': 'qt-saved' }), over = el('button', { type: 'button', 'class': 'qt-mini', text: 'Start over' });
    bar.appendChild(el('span', { text: store ? 'What you type is saved on this computer only, until you send it or start over.' : 'Start over clears what you typed.' }));
    bar.appendChild(over);
    f.insertBefore(bar, fact);
    function save() {
      if (!store) return;
      var d = { t: Date.now(), f: {}, rows: rowValues(), auto: auto, ans: state.ans, pu: $('#qt-pu').value, de: $('#qt-de').value }, any = false;
      fields().forEach(function (e) {
        if (e.type === 'checkbox') { if (e.checked) { d.f[e.id] = true; any = true; } }
        else if (e.value) { d.f[e.id] = e.value; any = true; }
      });
      any = any || !!d.pu || !!d.de || Object.keys(d.ans).length > 0 || pieces().some.length > 0;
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
      state.ans = d.ans || {}; auto = d.auto || {};
      $('#qt-pu').value = d.pu || ''; $('#qt-de').value = d.de || '';
      (d.rows || []).slice(0, 10).forEach(function (r) { addRow(r); });
      if (pieces().some.length) table.open = true;
      return true;
    }
    function clearAll() {
      f.reset(); forget(); state.ans = {}; state.skip = {}; auto = {};
      tbody.textContent = ''; addRow(); table.open = false;
      $('#qt-pu').value = ''; $('#qt-de').value = '';
      industry(); shown = null;
      f.elements.length_ft.dispatchEvent(new Event('input', { bubbles: true }));   // redraws the deck picture
      $$('[aria-invalid]', f).forEach(function (e) { e.removeAttribute('aria-invalid'); });
      $$('.bad', f).forEach(function (e) { e.classList.remove('bad'); });
      $$('.err', f).forEach(function (e) { e.hidden = true; });
      refresh();
    }
    over.addEventListener('click', function () { clearAll(); f.elements.pickup_city.focus(); });
    f.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-ik'); if (k) state.ans[k] = e.target.value;
      if (ask.contains(e.target)) return;
      clearTimeout(saveT); saveT = setTimeout(save, 400);
    });
    // questions change when a box is left, never while someone is typing in it
    f.addEventListener('change', function (e) {
      if (ask.contains(e.target)) return;
      var k = e.target.getAttribute('data-ik'); if (k) state.ans[k] = e.target.value;
      if (e.target.id === 'qt-pu') state.ans.pu = e.target.value;
      if (e.target.id === 'qt-de') state.ans.de = e.target.value;
      // "12 6" reads here but not in the deck drawing: write it the usual way
      if (SIZES[e.target.name] && e.target.name !== 'weight_lb' && /^\s*\d+(\s+|-)\d{1,2}\s*$/.test(e.target.value)) {
        var p = parseSize(e.target.value); if (p) set(e.target.name, feetText(p.inches));
      }
      save(); refresh();
    });
    root.addEventListener('pagehide', function () { if (!done.hidden) return; save(); });

    /* what goes into the Message box, in one labeled block, only while the form is being sent */
    function block() {
      var L = [], p = pieces();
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
      var d = INDUSTRY[slug];
      if (d) {
        var a = [];
        d.slice(1).forEach(function (item, i) { var x = (state.ans[slug + ':' + i] || '').trim(); if (x) a.push(item[0].replace(/\?$/, '') + ': ' + x); });
        if (a.length) L = L.concat([d[0] + ':'], a.map(function (x) { return '  ' + x; }));
      }
      var k = known();
      if (L.length && k.length) L.push('Website fit check: ' + evaluate(k).name + ' (not confirmed)');
      return L.length ? '--- Load details ---\n' + L.join('\n') : '';
    }
    var typed = null;
    doc.addEventListener('submit', function (e) {           // capture: runs before the form's own send code reads the boxes
      if (e.target !== f) return;
      var b = block();
      if (!b) return;
      typed = desc.value;
      desc.value = (typed.trim() ? typed.trim() + '\n\n' : '') + b;
    }, true);
    doc.addEventListener('submit', function (e) {           // and straight after, the box holds only what the person typed
      if (e.target === f && typed !== null) { desc.value = typed; typed = null; }
    });
    // sent: forget the saved copy
    new MutationObserver(function () { if (!done.hidden) forget(); }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
    $('.again', done).addEventListener('click', clearAll);

    /* start: saved copy first, then numbers carried from "Will it fit?" */
    var had = restore();
    if (!tbody.children.length) addRow();
    var load = q.get('load');
    if (load) {
      var ps = load.split(';').slice(0, 10).map(function (g) { return g.split(',').map(Number); })
        .filter(function (a) { return a.length === 4 && a.every(function (x) { return x > 0 && x < 1e7; }); });
      if (ps.length) {
        tbody.textContent = ''; auto = {};
        ['pieces', 'length_ft', 'width_ft', 'height_ft', 'weight_lb'].forEach(function (n) { f.elements[n].value = ''; });
        ps.forEach(function (a) { addRow({ l: feetText(a[0]), w: feetText(a[1]), h: feetText(a[2]), wt: commas(a[3]) }); });
        fromTable();
        if (ps.length === 1) { tbody.textContent = ''; addRow(); auto = {}; set('pieces', ''); } else table.open = true;
        fx.open = true;
      }
      q.delete('load');
      var rest = q.toString();
      root.history.replaceState(null, '', root.location.pathname + (rest ? '?' + rest : '') + root.location.hash);
      save();
    }
    industry();
    if (had && fields().some(function (e) { return e.type !== 'checkbox' && e.closest('details.fx') && e.value; })) fx.open = true;
    f.elements.length_ft.dispatchEvent(new Event('input', { bubbles: true }));
    refresh();
  }

  $$('[data-fit]').forEach(fitTool);
  var card = $('.msg[data-fp="send"]');
  if (card) quotePage(card);
})(this);
