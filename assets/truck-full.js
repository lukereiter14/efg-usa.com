/* How many fit on a flatbed (how-many-per-truck.html). One kind of piece in, a planning count for one flatbed out. No price anywhere.
   Weights come from EFGSteel.weigh (steel-calc.js), reading sizes and the trailer figures from quote-tools.js.
   project-freight.js keeps its count to its own page, so the same rule stands here: tools/test-truck-full.js holds the two equal.
   Nothing typed is stored or sent. Tests: node tools/test-truck-full.js and node tools/test-truck-full-page.js */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var q = node ? require('./quote-tools.js') : root.EFGQuote, steel = node ? require('./steel-calc.js') : root.EFGSteel;
  var F = q.TRAILERS.flatbed, E = 1e-6;
  // the flatbed of project-freight.js: planned at 48 ft, a piece longer than that rides a 53 ft deck
  var DECK = { len: 576, long: F.len[1], wide: 102, h: F.h[0], wt: F.wt[0] }, LIGHT = 20;

  /* flange width and depth in inches: AISC Shapes Database v15 (as packaged in steelpy 1.1.1), the same source as the names in steel-calc.js */
  var BEAMS = {
    W6x9: [3.94, 5.9], W6x15: [5.99, 5.99], W6x25: [6.08, 6.38], W8x10: [3.94, 7.89], W8x18: [5.25, 8.14], W8x24: [6.5, 7.93],
    W8x31: [8, 8], W8x40: [8.07, 8.25], W10x22: [5.75, 10.2], W10x33: [7.96, 9.73], W10x49: [10, 10], W12x14: [3.97, 11.9],
    W12x19: [4.01, 12.2], W12x26: [6.49, 12.2], W12x40: [8.01, 11.9], W12x50: [8.08, 12.2], W12x65: [12, 12.1], W14x22: [5, 13.7],
    W14x30: [6.73, 13.8], W14x48: [8.03, 13.8], W14x90: [14.5, 14], W16x26: [5.5, 15.7], W16x31: [5.53, 15.9], W16x40: [7, 16],
    W18x35: [6, 17.7], W18x50: [7.5, 18], W21x44: [6.5, 20.7], W21x62: [8.24, 21], W24x55: [7.01, 23.6], W24x76: [8.99, 23.9],
    W27x84: [10, 26.7], W30x90: [10.4, 29.5]
  };
  // the ready tables, and the sizes offered in the tool: [what it is called, what is typed]
  var PIPE = [['2 in', '2.375', '0.154'], ['2-1/2 in', '2.875', '0.203'], ['3 in', '3.5', '0.216'], ['3-1/2 in', '4', '0.226'], ['4 in', '4.5', '0.237'], ['5 in', '5.563', '0.258'],
    ['6 in', '6.625', '0.280'], ['8 in', '8.625', '0.322'], ['10 in', '10.75', '0.365'], ['12 in standard wall', '12.75', '0.375']];
  var TABLES = [
    { id: 'pipe-21', kind: 'pipe', title: 'Steel pipe, schedule 40 (12 in is standard wall), 21 ft long', rows: PIPE.map(function (p) { return [p[0], { od: p[1], t: p[2], l: '21' }, p[1] + ' x ' + p[2] + ' in wall']; }) },
    { id: 'pipe-40', kind: 'pipe', title: 'Steel pipe, schedule 40 (12 in is standard wall), 40 ft long', rows: PIPE.map(function (p) { return [p[0], { od: p[1], t: p[2], l: '40' }, p[1] + ' x ' + p[2] + ' in wall']; }) },
    { id: 'beam-40', kind: 'beam', title: 'Steel beams, 40 ft long', rows: ['W8x31', 'W10x49', 'W12x26', 'W12x50', 'W14x90', 'W16x40', 'W18x50', 'W24x76'].map(function (n) { return [n, { name: n, bf: String(BEAMS[n][0]), d: String(BEAMS[n][1]), l: '40' }, '']; }) },
    { id: 'plate-20', kind: 'plate', title: 'Steel plate, 8 ft x 20 ft', rows: ['1/4', '3/8', '1/2', '3/4', '1'].map(function (t) { return [t + ' in', { t: t, w: '96', l: '20' }, '']; }) }
  ];

  // what each kind asks for: [key, label, unit, example], as in steel-calc.js
  var S = steel.SHAPES;
  var KINDS = {
    pipe: { name: 'Pipe or round tube', one: 'piece', fields: S.pipe.fields },
    beam: { name: 'Beam', one: 'piece', fields: [S.beam.fields[0], ['bf', 'Flange width, in', 'in', '6.49'], ['d', 'Depth, in', 'in', '12.2'], S.beam.fields[1]] },
    plate: { name: 'Plate or sheet', one: 'piece', fields: S.plate.fields },
    lumber: { name: 'Lumber or other bundle', one: 'bundle', fields: [['w', 'Bundle width, in', 'in', '48'], ['h', 'Bundle height, in', 'in', '32'], ['l', 'Bundle length, ft', 'ft', '16'], ['wt', 'Bundle weight, lb', 'lb', 'From the mill']] }
  };

  // one kind of piece as typed. Returns {p: {l, w, h, wt}, row, readAs, note} in inches and pounds, or {ask, key}, or {missing, bad, why} as weigh() does
  function piece(kind, raw, kept) {
    var missing = [], bad = [], ask = null, v = {}, r;
    function text(k) { return String(raw[k] || '').trim(); }
    function own(k, unit) {
      var t = text(k), x, s;
      if (!t) return missing.push(k);
      x = unit === 'lb' ? q.parseWeight(t) : q.parseSize(t);
      if (!x) return bad.push(k);
      v[k] = unit === 'lb' ? x.lb : unit === 'in' && x.bare ? x.n : x.inches;
      if (kept && kept[k] === t) return;
      s = unit !== 'in' ? q.slip(unit === 'lb' ? 'weight' : 'length', t) : (kind === 'lumber' || kind === 'plate') && x.bare && x.n < 12 ? feet(k, x.n) : null;
      if (s && s.hold && !ask) ask = { key: k, ask: s };
    }
    // a bundle or a plate is feet across: a bare 4 is more likely 4 ft than 4 in
    function feet(k, n) { return { q: 'Is the ' + (kind === 'plate' ? 'plate' : 'bundle') + ' ' + (k === 'w' ? 'width' : 'height') + ' of ' + n + ' in feet? That would be ' + inches(n * 12) + '.', opts: [['Yes, change it', n + ' ft']], keep: 'No, it is inches', hold: true }; }
    if (kind === 'lumber') {
      KINDS.lumber.fields.forEach(function (f) { own(f[0], f[2]); });
      if (missing.length || bad.length) return { missing: missing, bad: bad };
      if (ask) return ask;
      return { p: { l: v.l, w: v.w, h: v.h, wt: v.wt, one: 'bundle', turn: true }, row: null, note: '', readAs: 'bundle ' + inches(v.w) + ' wide, ' + inches(v.h) + ' high, ' + q.say(v.l) + ' long, ' + q.commas(v.wt) + ' lb' };
    }
    if (kind === 'beam') { own('bf', 'in'); own('d', 'in'); }
    if (kind === 'plate' && text('w')) own('w', 'in');
    r = steel.weigh(kind, raw, kept);
    if (missing.length || bad.length || r.missing || r.bad) return { missing: missing.concat(r.missing || []), bad: bad.concat(r.bad || []), why: r.why };
    if (r.ask || ask) return r.ask ? r : ask;
    var beam = kind === 'beam', p = { l: r.row[2], w: beam ? v.bf : r.row[3], h: beam ? v.d : r.row[4], wt: Math.round(r.lb), full: Math.max(r.lb, Math.round(r.lb)), one: 'piece', turn: kind === 'plate' };
    return { p: p, row: r.row, note: r.note, readAs: r.readAs + (beam ? ', flange ' + inches(v.bf) + ', depth ' + inches(v.d) : '') };
  }
  function inches(n) { return Math.round(n * 1000) / 1000 + ' in'; }

  /* The rule of project-freight.js for one kind of piece with stacking set to Yes: rows side by side, straight stacks, end to end along the deck,
     and never more than the planning weight. Returns the count, or {no: why it is not counted here}. */
  function fit(p) {
    var one = p.one || 'piece', full = p.full || p.wt;                                     // the weight before rounding down, so neither the shown weight nor the real one passes the planning weight
    if (full > DECK.wt) return { no: 'One ' + one + ' is ' + q.commas(p.wt) + ' lb, more than the ' + q.commas(DECK.wt) + ' lb this page plans on. It needs its own look.' };
    if (p.l > DECK.long) return { no: 'At ' + q.say(p.l) + ' it is longer than a 53 ft deck. It takes a stretch trailer or hangs over, so it is not counted here.' };
    if (p.turn && p.w > DECK.wide && p.l <= DECK.wide) return { no: 'The width and length look swapped. The long side goes along the deck: type ' + q.say(p.l) + ' for the width and ' + q.say(p.w) + ' for the length.' };
    if (p.w > DECK.wide) return { no: 'At ' + q.say(p.w) + ' wide it is wider than the 8 ft 6 in deck. That is an oversize load, so it is not counted here.' };
    if (p.h > DECK.h) return { no: 'At ' + q.say(p.h) + ' tall it is too tall to plan on a flatbed. Look at a step deck.' };
    if (p.wt < LIGHT) return { no: one === 'bundle' ? 'Under ' + LIGHT + ' lb a bundle. Check that this is the weight of the whole bundle.' :
      'Under ' + LIGHT + ' lb each. Pieces this light ship in bundles, so count the bundles: pick "' + KINDS.lumber.name + '" above and type the size and weight of yours.' };
    var deck = p.l > DECK.len ? DECK.long : DECK.len, o = { deck: deck, across: Math.floor(DECK.wide / p.w + E), up: Math.floor(DECK.h / p.h + E), along: Math.floor(deck / p.l + E) };
    o.room = o.across * o.up * o.along;
    o.byWeight = Math.floor(DECK.wt / full + E);
    o.n = Math.min(o.room, o.byWeight);
    o.total = o.n * p.wt;
    o.first = o.byWeight < o.room ? 'Weight' : o.room < o.byWeight ? 'Deck room' : 'Both at once';
    return o;
  }

  // the hand-over to the quote form (#load=, never sent to a server). Steel goes as one line with the count.
  // Bundles do not go: the form lays every piece flat on the deck, so a stacked load would read as more than one truck. They get one line to copy instead.
  function forQuote(r, n) {
    if (!r.row) return 'send-a-load.html#message';
    var a = r.row.slice();
    a[1] = n; a[5] = r.p.wt;
    return 'send-a-load.html#load=' + a.join(',');
  }
  function lineFor(r, o) {
    var p = r.p;
    return q.commas(o.n) + ' bundle' + (o.n === 1 ? '' : 's') + ', ' + inches(p.w) + ' wide x ' + inches(p.h) + ' high x ' + q.say(p.l) + ' long, ' + q.commas(p.wt) + ' lb each, ' + q.commas(o.total) + ' lb in all' +
      (o.n > o.across * o.along ? ', stacked' : '') + ', one ' + (o.deck > DECK.len ? '53 ft ' : '') + 'flatbed';
  }

  var api = { DECK: DECK, BEAMS: BEAMS, TABLES: TABLES, KINDS: KINDS, piece: piece, fit: fit, forQuote: forQuote, lineFor: lineFor };
  if (node) { module.exports = api; return; }

  /* ---------- the page ---------- */
  var doc = root.document, box = doc.getElementById('tf');
  if (!box) return;
  function $(id) { return doc.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  var form = box.querySelector('form'), kind = $('tf-kind'), size = $('tf-size'), fields = $('tf-fields'), out = $('tf-out'), go = $('tf-go'), gonote = $('tf-gonote'), copy = $('tf-copy'), line = $('tf-line'), copied = $('tf-copied');
  var kept = {}, timer = 0, sizes = [];
  function input(k) { return $('tf-' + k); }
  function fill(raw) { Object.keys(raw).forEach(function (k) { input(k).value = raw[k]; }); }
  function build() {
    var k = kind.value;
    fields.textContent = ''; size.textContent = ''; kept = {}; sizes = [];
    KINDS[k].fields.forEach(function (f) {
      fields.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': 'tf-' + f[0], text: f[1] }),
        el('input', { id: 'tf-' + f[0], type: 'text', 'data-k': f[0], autocomplete: 'off', maxlength: '24', placeholder: f[3], autocapitalize: f[2] === 'name' ? 'characters' : 'off', spellcheck: 'false' })]));
    });
    TABLES.forEach(function (t) { if (t.kind === k) t.rows.forEach(function (r) { sizes.push([r[0] + (k === 'plate' ? ' x 8 ft x 20 ft' : ', ' + r[1].l + ' ft'), r[1]]); }); });
    $('tf-sizebox').hidden = !sizes.length; $('tf-lumber').hidden = k !== 'lumber';
    size.appendChild(el('option', { value: '', text: 'Another size' }));
    sizes.forEach(function (s, i) { size.appendChild(el('option', { value: String(i), text: s[0] })); });
    // steel opens on a common size, so the answer shows what the tool does. Lumber waits for the mill's own numbers.
    if (sizes.length) { var i = k === 'pipe' ? 6 : 2; size.value = String(i); fill(sizes[i][1]); }
  }
  function label(k) { return KINDS[kind.value].fields.filter(function (f) { return f[0] === k; })[0][1].replace(/, (in|ft|lb)$/, '').toLowerCase(); }
  function say(cls, text) { return el('p', { 'class': cls, text: text }); }
  function away() { go.hidden = gonote.hidden = copy.hidden = true; copied.textContent = ''; }
  function run() {
    var raw = {}, k = kind.value, r, o, nodes, one = KINDS[k].one;
    [].forEach.call(fields.querySelectorAll('input'), function (i) { raw[i.getAttribute('data-k')] = i.value; i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
    function wrong(key) { input(key).setAttribute('aria-invalid', 'true'); input(key).setAttribute('aria-describedby', 'tf-out'); }
    r = piece(k, raw, kept); o = r.p && fit(r.p);
    away();
    if (r.ask) {
      wrong(r.key);
      nodes = [say('sc-read', r.ask.q)].concat(r.ask.opts.concat([[r.ask.keep, null]]).map(function (x) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: x[0] });
        b.addEventListener('click', function () { var i = input(r.key); if (x[1] === null) kept[r.key] = i.value.trim(); else i.value = x[1]; i.focus(); run(); });
        return b;
      }));
    } else if (!r.p) {
      r.bad.forEach(wrong);
      nodes = [say('sc-wait', r.bad.length ? r.why || (r.bad[0] === 'name' ? 'Type the beam like W12x26. The number after the x is its pounds a foot.' : 'Check the ' + label(r.bad[0]) + '. ' + (r.bad[0] === 'wt' ? 'Pounds, like 3,200.' : r.bad[0] === 't' ? 'Inches, like 1/4 or 0.0598. Gauge is not read here.' : 'A number like 96, 1/2 or 20 ft.')) : 'Still needed: ' + r.missing.map(label).join(', ') + '.')];
    } else if (o.no) nodes = [say('sc-wait', o.no), say('sc-read', 'Read as: ' + r.readAs + '.')];
    else {
      nodes = [el('p', { 'class': 'sc-lb' }, [el('b', { text: q.commas(o.n) + ' ' + one + (o.n === 1 ? '' : 's') }), ' on one flatbed']),
        el('dl', { 'class': 'qt-facts' }, [['Weight each', q.commas(r.p.wt) + ' lb'], ['Total weight', q.commas(o.total) + ' lb'], ['Ran out first', o.first]].map(function (x) { return el('div', {}, [el('dt', { text: x[0] }), el('dd', { text: x[1] })]); })),
        say('sc-read', 'By weight: ' + q.commas(o.byWeight) + '. By deck room: ' + q.commas(o.room) + ' (' + o.across + ' side by side, ' + o.up + ' high, ' + o.along + ' along the deck).'),
        o.deck > DECK.len ? say('sc-read sc-note', 'Longer than 48 ft, so this is counted on a 53 ft deck. A 53 ft flatbed often carries less, from about 44,000 lb, so ask before you order to the last piece.') : null,
        r.p.wt > 40000 ? say('sc-read sc-note', 'A lot of weight in one piece. The axle weights have to be worked out first.') : null,
        r.note ? say('sc-read sc-note', r.note) : null,
        say('sc-read', 'Read as: ' + r.readAs + '.')];
      go.setAttribute('href', forQuote(r, o.n)); go.hidden = gonote.hidden = false;
      go.textContent = r.row ? 'Use this load in a quote request' : 'Open the quote form';
      gonote.textContent = r.row ? 'The button carries it to the quote form, and nothing is sent until you send that form.' :
        'The quote form does not stack bundles, so this count does not go with the button. Copy the line above, press Add details on the form, and paste it in the Message box.';
      if (!r.row) { line.textContent = lineFor(r, o); copy.hidden = false; }
    }
    out.textContent = ''; nodes.forEach(function (x) { if (x) out.appendChild(x); });
  }
  function now() { clearTimeout(timer); run(); }
  kind.addEventListener('change', function () { build(); now(); });
  size.addEventListener('change', function () { kept = {}; if (size.value) fill(sizes[+size.value][1]); now(); });
  form.addEventListener('input', function (e) {
    if (e.target === kind || e.target === size) return;
    size.value = '';
    // a new beam name brings its own flange and depth, or empties the ones that belonged to the last beam
    if (e.target.id === 'tf-name') { var s = steel.parseShape(e.target.value), b = s && BEAMS[s.name]; input('bf').value = b ? b[0] : ''; input('d').value = b ? b[1] : ''; }
    away();                                                       // the old count is not sent while a new one is being typed
    clearTimeout(timer); timer = setTimeout(run, 400);
  });
  $('tf-copybtn').addEventListener('click', function () {
    function byHand() { root.getSelection().selectAllChildren(line); copied.textContent = 'Your browser did not allow the copy. The line is selected, ready to copy.'; }
    if (!root.navigator.clipboard) return byHand();
    root.navigator.clipboard.writeText(line.textContent).then(function () { copied.textContent = 'Line copied.'; }, byHand);
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); now(); });
  box.hidden = false;
  build(); run();
})(this);
