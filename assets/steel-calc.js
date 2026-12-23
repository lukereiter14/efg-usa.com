/* Steel weight calculator and load list (steel-weight-calculator.html). Sizes in, pounds out. No price anywhere.
   Reading sizes, saying them back and the hand-over to the quote form come from quote-tools.js.
   Tests: node tools/test-steel-weights.js */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var q = node ? require('./quote-tools.js') : root.EFGQuote;

  var LB_IN3 = 490 / 1728;   // steel at 490 lb a cubic foot (Iowa DOT IM 569)

  /* what each shape asks for: [key, label, unit, example]. unit "in" reads a bare number as inches, "ft" as feet. */
  var SHAPES = {
    beam: { code: 1, name: 'Beam or channel', fields: [['name', 'Shape name', 'name', 'W12x26'], ['l', 'Length, ft', 'ft', '40']] },
    plate: { code: 2, name: 'Plate or sheet', fields: [['t', 'Thickness, in', 'in', '1/2'], ['w', 'Width, in', 'in', '96'], ['l', 'Length, ft', 'ft', '20']] },
    coil: { code: 3, name: 'Coil', fields: [['od', 'Outside diameter, in', 'in', '60'], ['id', 'Inside diameter, in', 'in', '24'], ['w', 'Width, in', 'in', '48']] },
    pipe: { code: 4, name: 'Pipe or round tube', fields: [['od', 'Outside diameter, in', 'in', '6.625'], ['t', 'Wall, in', 'in', '0.280'], ['l', 'Length, ft', 'ft', '21']] },
    tube: { code: 5, name: 'Square or rectangular tube', fields: [['a', 'One side, in', 'in', '4'], ['b', 'Other side, in', 'in', '4'], ['t', 'Wall, in', 'in', '1/4'], ['l', 'Length, ft', 'ft', '24']] },
    round: { code: 6, name: 'Round bar', fields: [['d', 'Diameter, in', 'in', '2'], ['l', 'Length, ft', 'ft', '20']] },
    square: { code: 7, name: 'Square bar', fields: [['s', 'Side, in', 'in', '1'], ['l', 'Length, ft', 'ft', '20']] },
    flat: { code: 8, name: 'Flat bar', fields: [['t', 'Thickness, in', 'in', '1/2'], ['w', 'Width, in', 'in', '6'], ['l', 'Length, ft', 'ft', '20']] }
  };

  // "W12x26" is 12 in nominal depth and 26 lb a foot. Angles and tube names do not carry their weight, so they are not read.
  function parseShape(text) {
    var m = String(text || '').replace(/\s+/g, '').match(/^(W|S|M|HP|C|MC|WT)(\d{1,2}(?:\.\d+)?)[x×*](\d{1,3}(?:\.\d+)?)$/i);
    if (!m) return null;
    var d = +m[2], plf = +m[3];
    if (!(d >= 2 && d <= 44 && plf >= 3 && plf <= 930)) return null;
    return { name: m[1].toUpperCase() + m[2] + 'x' + m[3], mark: q.SHAPEMARK.indexOf(m[1].toUpperCase()), depth: d, plf: plf };
  }
  function read(unit, text) {
    if (unit === 'name') return parseShape(text);
    var p = q.parseSize(text);
    if (!p) return null;
    return unit === 'in' && p.bare ? p.n : p.inches;
  }
  function inches(n) { return Math.round(n * 1000) / 1000 + ' in'; }

  /* raw: {key: typed text}. Returns {lb, row, readAs} or {missing: [keys], bad: [keys], why} */
  function weigh(shape, raw) {
    var s = SHAPES[shape], v = {}, missing = [], bad = [], said = [];
    s.fields.forEach(function (f) {
      var k = f[0], text = String(raw[k] || '').trim();
      if (!text) return missing.push(k);
      var x = read(f[2], text);
      if (x === null) return bad.push(k);
      v[k] = x;
      said.push(f[2] === 'name' ? x.name + ' (' + x.plf + ' lb a foot)' : f[1].replace(/, (in|ft)$/, '').toLowerCase() + ' ' + (f[2] === 'ft' ? q.say(x) : inches(x)));
    });
    if (missing.length || bad.length) return { missing: missing, bad: bad };
    var area, lb, L = v.l, w = 0, h = 0, three = [0, 0, 0];
    if (shape === 'beam') { lb = v.name.plf * L / 12; three = [v.name.depth, v.name.plf, v.name.mark]; }
    else if (shape === 'coil') {
      if (v.id >= v.od) return { missing: [], bad: ['id'], why: 'The inside diameter has to be smaller than the outside.' };
      lb = Math.PI / 4 * (v.od * v.od - v.id * v.id) * v.w * LB_IN3; L = v.od; w = v.w; h = v.od; three = [v.od, v.id, v.w];
    } else {
      if (shape === 'plate' || shape === 'flat') { area = v.t * v.w; w = v.w; h = v.t; three = [v.t, v.w, 0]; }
      else if (shape === 'pipe') {
        if (2 * v.t >= v.od) return { missing: [], bad: ['t'], why: 'The wall has to be less than half the outside diameter.' };
        area = Math.PI * (v.od - v.t) * v.t; w = h = v.od; three = [v.od, v.t, 0];
      } else if (shape === 'tube') {
        if (2 * v.t >= Math.min(v.a, v.b)) return { missing: [], bad: ['t'], why: 'The wall has to be less than half the short side.' };
        area = 2 * (v.a + v.b) * v.t - 4 * v.t * v.t; w = Math.max(v.a, v.b); h = Math.min(v.a, v.b); three = [v.a, v.b, v.t];
      } else if (shape === 'round') { area = Math.PI / 4 * v.d * v.d; w = h = v.d; three = [v.d, 0, 0]; }
      else { area = v.s * v.s; w = h = v.s; three = [v.s, 0, 0]; }
      lb = area * L * LB_IN3;
    }
    if (!(lb > 0 && lb < 1e7)) return { missing: [], bad: [s.fields[0][0]], why: 'That size does not come to a believable weight.' };
    function r(x) { return Math.round(x * 1000) / 1000; }
    var row = [s.code, 1, r(L), r(w), r(h), r(lb)].concat(three.map(r));
    return { lb: lb, row: row, readAs: said.join(', ') };
  }

  /* what the truck total and the sizes mean. Planning figures: freight library (Practice) unless a rule is linked. */
  var CFR = 'https://www.ecfr.gov/current/title-49/section-';
  var USDOT = 'https://www.ecfr.gov/current/title-23/section-';
  function checks(rows) {
    var s = q.steelLoad(rows), out = [], wt = s.weight, lb = q.commas(wt);
    function add(text, href, label) { out.push({ text: text, href: href, label: label }); }
    if (wt > 48000) add('Total ' + lb + ' lb is more than a flatbed usually carries (46,000 to 48,000 lb). Plan on more than one truck.');
    else if (wt > 46000) add('Total ' + lb + ' lb is at the top of what a flatbed usually carries (46,000 to 48,000 lb). It depends on what the truck and trailer weigh empty.');
    else add('Total ' + lb + ' lb is within what a flatbed usually carries (46,000 to 48,000 lb).');
    if (s.heaviest > 48000) add('One piece is ' + q.commas(s.heaviest) + ' lb, likely over 80,000 lb gross with the truck. It needs a permit look and more axles.', USDOT + '658.17', '23 CFR 658.17');
    else if (s.heaviest > 40000) add('One piece is over 40,000 lb. The axle weights have to be worked out before a trailer is picked.');
    if (s.longest > 636) add('Longest piece ' + q.say(s.longest) + ', longer than a 53 ft deck: a stretch trailer or an overhang, and maybe a permit.', CFR + '393.87', 'Overhang flags, 49 CFR 393.87');
    else if (s.longest > 576) add('Longest piece ' + q.say(s.longest) + ' needs a 53 ft deck.');
    if (s.widest > 102) add('A piece is ' + q.say(s.widest) + ' wide, over 8 ft 6 in. Expect an oversize permit.', USDOT + '658.15', '23 CFR 658.15');
    if (s.tallest > 118) add('A piece stands ' + q.say(s.tallest) + ' before any dunnage: too tall for a flatbed or most step decks. Lower deck or permit look.');
    else if (s.tallest > 98) add('A piece stands ' + q.say(s.tallest) + ' before any cradle or dunnage: tall for a flatbed. Step deck look.');
    if (rows.some(function (a) { return a[0] === 3 && a[5] >= 5000; })) add('A coil of 5,000 lb or more has its own securement rule.', CFR + '393.120', '49 CFR 393.120');
    return { load: s, notes: out };
  }

  var api = { parseShape: parseShape, weigh: weigh, checks: checks, SHAPES: SHAPES, LB_IN3: LB_IN3 };
  if (node) { module.exports = api; return; }

  /* ---------- the page ---------- */
  var doc = root.document, box = doc.getElementById('sc');
  if (!box) return;
  var form = box.querySelector('form'), pick = doc.getElementById('sc-shape'), fields = doc.getElementById('sc-fields'), count = doc.getElementById('sc-count');
  var out = doc.getElementById('sc-out'), msg = doc.getElementById('sc-msg');
  var list = doc.getElementById('sl-rows'), sum = doc.getElementById('sl-sum'), empty = doc.getElementById('sl-empty'), send = doc.getElementById('sl-send');
  var KEY = 'efg-steel-list', rows = [], now = null, MAX = 10, timer = 0;
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  function build() {
    fields.textContent = '';
    SHAPES[pick.value].fields.forEach(function (f) {
      var id = 'sc-' + f[0];
      fields.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: f[1] }),
        el('input', { id: id, type: 'text', 'data-k': f[0], autocomplete: 'off', maxlength: '24', inputmode: f[2] === 'name' ? 'text' : 'decimal', placeholder: f[3], autocapitalize: f[2] === 'name' ? 'characters' : 'off', spellcheck: 'false' })]));
    });
  }
  function howMany() { var t = count.value.replace(/,/g, '').trim(); return t === '' ? 1 : /^\d{1,4}$/.test(t) && +t > 0 ? +t : 0; }
  function label(k) { return SHAPES[pick.value].fields.filter(function (f) { return f[0] === k; })[0][1].replace(/, (in|ft)$/, '').toLowerCase(); }
  function run() {
    var raw = {};
    [].forEach.call(fields.querySelectorAll('input'), function (i) { raw[i.getAttribute('data-k')] = i.value; i.removeAttribute('aria-invalid'); });
    var r = weigh(pick.value, raw), n = howMany(), nodes = [];
    now = null;
    count.removeAttribute('aria-invalid');
    if (r.lb && n) {
      now = r.row.slice(); now[1] = n;
      nodes = [el('p', { 'class': 'sc-lb' }, [el('b', { text: q.commas(r.lb) + ' lb' }), ' each']),
        n > 1 ? el('p', { 'class': 'sc-lb' }, [el('b', { text: q.commas(r.lb * n) + ' lb' }), ' for ' + q.commas(n)]) : null,
        el('p', { 'class': 'sc-read', text: 'Read as: ' + r.readAs + '.' })];
    } else {
      var text = 'Type the sizes and the weight shows here.';
      if (r.bad && r.bad.length) {
        r.bad.forEach(function (k) { doc.getElementById('sc-' + k).setAttribute('aria-invalid', 'true'); });
        text = r.why || (r.bad[0] === 'name' ? 'Type the shape like W12x26, C12x20.7 or HP14x73. Angles and tube names do not carry their weight.' : 'Check the ' + label(r.bad[0]) + '. A number like 96, 1/2 or 20 ft.');
      } else if (!n) { count.setAttribute('aria-invalid', 'true'); text = 'How many has to be a whole number.'; }
      nodes = [el('p', { 'class': 'sc-wait', text: text })];
    }
    out.textContent = ''; nodes.forEach(function (x) { if (x) out.appendChild(x); });
  }
  function keep() { try { root.sessionStorage.setItem(KEY, JSON.stringify(rows)); } catch (e) {} }
  function draw() {
    list.textContent = ''; sum.textContent = '';
    empty.hidden = rows.length > 0; send.hidden = !rows.length;
    rows.forEach(function (a, i) {
      var rm = el('button', { type: 'button', 'class': 'qt-mini', text: 'Remove', 'aria-label': 'Remove line ' + (i + 1) });
      rm.addEventListener('click', function () { rows.splice(i, 1); keep(); draw(); run(); (list.querySelector('button') || pick).focus(); });
      list.appendChild(el('li', {}, [el('span', { text: q.steelLine(a) }), rm]));
    });
    if (!rows.length) return;
    var c = checks(rows);
    var dl = el('dl', { 'class': 'qt-facts' });
    [['Truck total', q.commas(c.load.weight) + ' lb'], ['Pieces', q.commas(c.load.pieces)], ['Longest piece', q.say(c.load.longest)]].forEach(function (x) {
      dl.appendChild(el('div', {}, [el('dt', { text: x[0] }), el('dd', { text: x[1] })]));
    });
    sum.appendChild(dl);
    sum.appendChild(el('ul', { 'class': 'sl-notes' }, c.notes.map(function (x) {
      return el('li', {}, [x.text + (x.href ? ' ' : ''), x.href ? el('a', { href: x.href, rel: 'noopener', text: x.label }) : null]);
    })));
  }
  send.appendChild(q.handLink(function () { return rows.map(function (a) { return a.join(','); }).join(';'); }, 'Send this list to the quote form',
    function () { try { root.sessionStorage.setItem(q.IKEY, 'steel-metals'); } catch (e) {} }));
  pick.addEventListener('change', function () { build(); msg.textContent = ''; run(); });
  form.addEventListener('input', function (e) { if (e.target === pick) return; msg.textContent = ''; clearTimeout(timer); timer = setTimeout(run, 400); });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); clearTimeout(timer); run();
    if (!now) { var bad = fields.querySelector('[aria-invalid]') || [].filter.call(fields.querySelectorAll('input'), function (i) { return !i.value.trim(); })[0] || count; bad.focus(); return; }
    if (rows.length >= MAX) { msg.textContent = 'The list holds 10 lines. Send it, then add the rest in the Message box.'; return; }
    rows.push(now); keep(); draw(); run();
    msg.textContent = 'Added: ' + q.steelLine(rows[rows.length - 1]) + '.';
  });
  try { rows = (JSON.parse(root.sessionStorage.getItem(KEY)) || []).filter(function (a) { return a.length === 9; }).slice(0, MAX); } catch (e) { rows = []; }
  box.hidden = false;
  build(); draw(); run();
})(this);
