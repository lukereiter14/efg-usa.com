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

  /* standard names, lb a foot by depth: AISC Shapes Database v15 (as packaged in steelpy 1.1.1) */
  var LISTED = {
    'W44': '230 262 290 335 368 408', 'W40': '149 167 183 199 211 215 235 249 264 277 278 294 297 324 327 331 362 372 392 397 431 503 593 655',
    'W36': '135 150 160 170 182 194 210 231 232 247 256 262 282 286 302 318 330 350 361 387 395 441 487 529 652 723 802 853 925',
    'W33': '118 130 141 152 169 201 221 241 263 291 318 354 387', 'W30': '90 99 108 116 124 132 148 173 191 211 235 261 292 326 357 391',
    'W27': '84 94 102 114 129 146 161 178 194 217 235 258 281 307 336 368 539',
    'W24': '55 62 68 76 84 94 103 104 117 131 146 162 176 192 207 229 250 279 306 335 370',
    'W21': '44 48 50 55 57 62 68 73 83 93 101 111 122 132 147 166 182 201 223 248 275',
    'W18': '35 40 46 50 55 60 65 71 76 86 97 106 119 130 143 158 175 192 211 234 258 283 311', 'W16': '26 31 36 40 45 50 57 67 77 89 100',
    'W14': '22 26 30 34 38 43 48 53 61 68 74 82 90 99 109 120 132 145 159 176 193 211 233 257 283 311 342 370 398 426 455 500 550 605 665 730 808 873',
    'W12': '14 16 19 22 26 30 35 40 45 50 53 58 65 72 79 87 96 106 120 136 152 170 190 210 230 252 279 305 336',
    'W10': '12 15 17 19 22 26 30 33 39 45 49 54 60 68 77 88 100 112', 'W8': '10 13 15 18 21 24 28 31 35 40 48 58 67', 'W6': '8.5 9 12 15 16 20 25',
    'W5': '16 19', 'W4': '13', 'S24': '80 90 100 106 121', 'S20': '66 75 86 96', 'S18': '54.7 70', 'S15': '42.9 50', 'S12': '31.8 35 40.8 50',
    'S10': '25.4 35', 'S8': '18.4 23', 'S6': '12.5 17.25', 'S5': '10', 'S4': '7.7 9.5', 'S3': '5.7 7.5', 'M12.5': '11.6 12.4', 'M12': '10 10.8 11.8',
    'M10': '7.5 8 9', 'M8': '6.2 6.5', 'M6': '3.7 4.4', 'M5': '18.9', 'M4': '4.08 6', 'M3': '2.9', 'HP18': '135 157 181 204',
    'HP16': '88 101 121 141 162 183', 'HP14': '73 89 102 117', 'HP12': '53 63 74 84 89', 'HP10': '42 57', 'HP8': '36', 'C15': '33.9 40 50',
    'C12': '20.7 25 30', 'C10': '15.3 20 25 30', 'C9': '13.4 15 20', 'C8': '11.5 13.75 18.75', 'C7': '9.8 12.25 14.75', 'C6': '8.2 10.5 13',
    'C5': '6.7 9', 'C4': '4.5 5.4 6.25 7.25', 'C3': '3.5 4.1 5 6', 'MC18': '42.7 45.8 51.9 58', 'MC13': '31.8 35 40 50',
    'MC12': '10.6 14.3 31 35 40 45 50', 'MC10': '6.5 8.4 22 25 28.5 33.6 41.1', 'MC9': '23.9 25.4', 'MC8': '8.5 18.7 20 21.4 22.8', 'MC7': '19.1 22.7',
    'MC6': '6.5 7 12 15.1 15.3 16.3 18', 'MC4': '13.8', 'MC3': '7.1', 'WT22': '115 131 145 167.5 184 204',
    'WT20': '74.5 83.5 91.5 99.5 105.5 107.5 117.5 124.5 132 138.5 139 147 148.5 162 163.5 165.5 181 186 196 198.5 215.5 251.5 296.5 327.5',
    'WT18': '67.5 75 80 85 91 97 105 115.5 116 123.5 128 131 141 143 151 159 165 175 180.5 193.5 197.5 220.5 243.5 264.5 326 361.5 401 426.5 462.5',
    'WT16.5': '59 65 70.5 76 84.5 100.5 110.5 120.5 131.5 145.5 159 177 193.5',
    'WT15': '45 49.5 54 58 62 66 74 86.5 95.5 105.5 117.5 130.5 146 163 178.5 195.5',
    'WT13.5': '42 47 51 57 64.5 73 80.5 89 97 108.5 117.5 129 140.5 153.5 168 184 269.5',
    'WT12': '27.5 31 34 38 42 47 51.5 52 58.5 65.5 73 81 88 96 103.5 114.5 125 139.5 153 167.5 185',
    'WT10.5': '22 24 25 27.5 28.5 31 34 36.5 41.5 46.5 50.5 55.5 61 66 73.5 83 91 100.5 111.5 124 137.5',
    'WT9': '17.5 20 23 25 27.5 30 32.5 35.5 38 43 48.5 53 59.5 65 71.5 79 87.5 96 105.5 117 129 141.5 155.5',
    'WT8': '13 15.5 18 20 22.5 25 28.5 33.5 38.5 44.5 50',
    'WT7': '11 13 15 17 19 21.5 24 26.5 30.5 34 37 41 45 49.5 54.5 60 66 72.5 79.5 88 96.5 105.5 116.5 128.5 141.5 155.5 171 185 199 213 227.5 250 275 302.5 332.5 365 404 436.5',
    'WT6': '7 8 9.5 11 13 15 17.5 20 22.5 25 26.5 29 32.5 36 39.5 43.5 48 53 60 68 76 85 95 105 115 126 139.5 152.5 168',
    'WT5': '6 7.5 8.5 9.5 11 13 15 16.5 19.5 22.5 24.5 27 30 34 38.5 44 50 56', 'WT4': '5 6.5 7.5 9 10.5 12 14 15.5 17.5 20 24 29 33.5',
    'WT3': '4.25 4.5 6 7.5 8 10 12.5', 'WT2.5': '8 9.5', 'WT2': '6.5'
  };
  function listed(mark, d, plf) {
    var a = LISTED[mark + d];
    return !!a && a.split(' ').map(Number).indexOf(plf) > -1;
  }

  // "W12x26" is 12 in nominal depth and 26 lb a foot. Angles and tube names do not carry their weight, so they are not read.
  function parseShape(text) {
    var m = String(text || '').replace(/\s+/g, '').match(/^(W|S|M|HP|C|MC|WT)(\d{1,2}(?:\.\d+)?)[x×*](\d{1,3}(?:\.\d+)?)$/i);
    if (!m) return null;
    var d = +m[2], plf = +m[3];
    if (!(d >= 2 && d <= 44 && plf >= 3 && plf <= 930)) return null;
    return { name: m[1].toUpperCase() + m[2] + 'x' + m[3], mark: q.SHAPEMARK.indexOf(m[1].toUpperCase()), depth: d, plf: plf, listed: listed(m[1].toUpperCase(), d, plf) };
  }
  function read(unit, text) {
    if (unit === 'name') return parseShape(text);
    var p = q.parseSize(text);
    if (!p) return null;
    return unit === 'in' && p.bare ? p.n : p.inches;
  }
  function inches(n) { return Math.round(n * 1000) / 1000 + ' in'; }

  /* raw: {key: typed text}; kept: {key: typed text the person said is right}.
     Returns {lb, row, readAs, note}, {ask, key} for a length that looks like inches, or {missing: [keys], bad: [keys], why} */
  function weigh(shape, raw, kept) {
    var s = SHAPES[shape], v = {}, missing = [], bad = [], said = [], ask = null;
    s.fields.forEach(function (f) {
      var k = f[0], text = String(raw[k] || '').trim();
      if (!text) return missing.push(k);
      var x = read(f[2], text);
      if (x === null) return bad.push(k);
      v[k] = x;
      var slip = f[2] === 'ft' && !(kept && kept[k] === text) ? q.slip('length', text) : null;
      if (slip && slip.hold && !ask) ask = { key: k, ask: slip };
      said.push(f[2] === 'name' ? x.name + ' (' + x.plf + ' lb a foot)' : f[1].replace(/, (in|ft)$/, '').toLowerCase() + ' ' + (f[2] === 'ft' ? q.say(x) : inches(x)));
    });
    if (missing.length || bad.length) return { missing: missing, bad: bad };
    if (ask) return ask;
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
        // Walls over 0.120 in: rounded corners, inside radius one wall, outside two (less where the opening is too small for that).
        // 0.120 in (11 gauge) and thinner: the published table is figured on square corners.
        area = 2 * (v.a + v.b) * v.t - 4 * v.t * v.t;
        if (v.t > 0.12) {
          var ri = Math.min(v.t, (Math.min(v.a, v.b) - 2 * v.t) / 2), ro = ri + v.t;
          area -= (4 - Math.PI) * (ro * ro - ri * ri);
        }
        w = Math.max(v.a, v.b); h = Math.min(v.a, v.b); three = [v.a, v.b, v.t];
      } else if (shape === 'round') { area = Math.PI / 4 * v.d * v.d; w = h = v.d; three = [v.d, 0, 0]; }
      else { area = v.s * v.s; w = h = v.s; three = [v.s, 0, 0]; }
      lb = area * L * LB_IN3;
    }
    if (!(lb > 0 && lb < 1e7)) return { missing: [], bad: [s.fields[0][0]], why: 'That size does not come to a believable weight.' };
    function r(x) { return Math.round(x * 1000) / 1000; }
    var row = [s.code, 1, r(L), r(w), r(h), r(lb)].concat(three.map(r));
    var note = shape === 'beam' && !v.name.listed ? 'Not a size in the shape table. Check the name.' : '';
    return { lb: lb, row: row, readAs: said.join(', '), note: note };
  }

  /* what the truck total and the sizes mean. Planning figures: freight library (Practice) unless a rule is linked. */
  var CFR = 'https://www.ecfr.gov/current/title-49/section-';
  var USDOT = 'https://www.ecfr.gov/current/title-23/section-';
  function checks(rows) {
    var s = q.steelLoad(rows), out = [], wt = s.weight, lb = q.commas(wt);
    function add(text, href, label) { out.push({ text: text, href: href, label: label }); }
    if (wt > 48000) {
      // one piece cannot be split over two trucks: the permit and axle note below speaks for it
      var alone = s.heaviest > 48000 && wt - s.heaviest <= 48000;
      add('Total ' + lb + ' lb is more than a flatbed usually carries (46,000 to 48,000 lb).' + (!alone ? ' Plan on more than one truck.' : s.pieces > 1 ? ' Plan the other pieces on another truck.' : ''));
    }
    else if (wt > 46000) add('Total ' + lb + ' lb is at the top of what a flatbed usually carries (46,000 to 48,000 lb). It depends on what the truck and trailer weigh empty.');
    else add('Total ' + lb + ' lb is within what a flatbed usually carries (46,000 to 48,000 lb).');
    if (s.heaviest > 48000) add('One piece is ' + q.commas(s.heaviest) + ' lb, likely over 80,000 lb gross with the truck. It needs a permit look and more axles.', USDOT + '658.17', '23 CFR 658.17');
    else if (s.heaviest > 40000) add('One piece is over 40,000 lb. The axle weights have to be worked out before a trailer is picked.');
    if (s.longest > 636) add('Longest piece ' + q.say(s.longest) + ', longer than a 53 ft deck: a stretch trailer or an overhang, and maybe a permit.', CFR + '393.87', 'Overhang flags, 49 CFR 393.87');
    else if (s.longest > 576) add('Longest piece ' + q.say(s.longest) + ' needs a 53 ft deck.');
    if (s.widest > 102) add('A piece is ' + q.say(s.widest) + ' wide, over 8 ft 6 in. Expect an oversize permit.', USDOT + '658.15', '23 CFR 658.15');
    if (s.tallest > 118) add('A piece stands ' + q.say(s.tallest) + ' before any dunnage: too tall for a flatbed or most step decks. Lower deck or permit look.');
    else if (s.tallest > 98) add('A piece stands ' + q.say(s.tallest) + ' before any cradle or dunnage: tall for a flatbed. Step deck look.');
    var coils = rows.reduce(function (n, a) { return a[0] === 3 ? n + a[1] * a[5] : n; }, 0);
    if (coils >= 5000) add('Coils that weigh 5,000 lb or more, alone or together, have their own securement rule.', CFR + '393.120', '49 CFR 393.120');
    return { load: s, notes: out };
  }

  var api = { parseShape: parseShape, weigh: weigh, checks: checks, SHAPES: SHAPES, LB_IN3: LB_IN3 };
  if (node) { module.exports = api; return; }
  root.EFGSteel = api;   // the project page takes its example weights from here

  /* ---------- the page ---------- */
  var doc = root.document, box = doc.getElementById('sc');
  if (!box) return;
  var form = box.querySelector('form'), pick = doc.getElementById('sc-shape'), fields = doc.getElementById('sc-fields'), count = doc.getElementById('sc-count');
  var out = doc.getElementById('sc-out'), msg = doc.getElementById('sc-msg');
  var list = doc.getElementById('sl-rows'), sum = doc.getElementById('sl-sum'), empty = doc.getElementById('sl-empty'), send = doc.getElementById('sl-send');
  var KEY = 'efg-steel-list', rows = [], now = null, MAX = 10, timer = 0, kept = {};
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  function build() {
    fields.textContent = ''; kept = {};
    SHAPES[pick.value].fields.forEach(function (f) {
      var id = 'sc-' + f[0];
      fields.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': id, text: f[1] }),
        el('input', { id: id, type: 'text', 'data-k': f[0], autocomplete: 'off', maxlength: '24', inputmode: 'text', placeholder: f[3], autocapitalize: f[2] === 'name' ? 'characters' : 'off', spellcheck: 'false' })]));
    });
  }
  function howMany() { var t = count.value.replace(/,/g, '').trim(); return t === '' ? 1 : /^\d{1,4}$/.test(t) && +t > 0 ? +t : 0; }
  function label(k) { return SHAPES[pick.value].fields.filter(function (f) { return f[0] === k; })[0][1].replace(/, (in|ft)$/, '').toLowerCase(); }
  function run() {
    var raw = {};
    [].forEach.call(fields.querySelectorAll('input'), function (i) { raw[i.getAttribute('data-k')] = i.value; i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); });
    var r = weigh(pick.value, raw, kept), n = howMany(), nodes = [];
    now = null;
    count.removeAttribute('aria-invalid'); count.removeAttribute('aria-describedby');
    function wrong(i) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'sc-out'); }
    if (r.ask) {
      // the same question the quote form asks, answered before a weight is given
      var box2 = doc.getElementById('sc-' + r.key);
      wrong(box2);
      nodes = [el('p', { 'class': 'sc-read', text: r.ask.q })].concat(r.ask.opts.concat([[r.ask.keep, null]]).map(function (o) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: o[0] });
        b.addEventListener('click', function () {
          if (o[1] === null) kept[r.key] = box2.value.trim(); else box2.value = o[1];
          box2.focus(); run();
        });
        return b;
      }));
    } else if (r.lb && n) {
      now = r.row.slice(); now[1] = n;
      nodes = [el('p', { 'class': 'sc-lb' }, [el('b', { text: q.commas(r.lb) + ' lb' }), ' each']),
        n > 1 ? el('p', { 'class': 'sc-lb' }, [el('b', { text: q.commas(r.lb * n) + ' lb' }), ' for ' + q.commas(n)]) : null,
        el('p', { 'class': 'sc-read', text: 'Read as: ' + r.readAs + '.' }),
        r.note ? el('p', { 'class': 'sc-read sc-note', text: r.note }) : null];
    } else {
      var text = 'Type the sizes and the weight shows here.';
      if (r.bad && r.bad.length) {
        r.bad.forEach(function (k) { wrong(doc.getElementById('sc-' + k)); });
        text = r.why || (r.bad[0] === 'name' ? 'Type the shape like W12x26, C12x20.7 or HP14x73. Angles and tube names do not carry their weight.' : 'Check the ' + label(r.bad[0]) + '. A number like 96, 1/2 or 20 ft.');
      } else if (!n) { wrong(count); text = 'How many has to be a whole number.'; }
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
