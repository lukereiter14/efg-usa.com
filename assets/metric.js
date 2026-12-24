/* US trailer sizes in metric (us-trailer-sizes-metric.html): a machine in mm, cm or m and kg or tonnes, read back in feet, inches and pounds, with the trailer it likely needs.
   Plain code in the browser. Nothing is sent or kept. No price anywhere.
   Every trailer figure comes from EFGQuote.TRAILERS and the answer from EFGQuote.evaluate. There are no trailer rules in this file.
   What it adds is reading a number the way the rest of the world writes it. A number that can be read two ways is asked about, never guessed.
   Tests: node tools/test-metric.js, node tools/test-metric-page.js */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var q = node ? require('./quote-tools.js') : root.EFGQuote;
  if (!q) return;
  var T = q.TRAILERS, WIDE = 102, LEGAL = 162, GROSS = 80000, LONG = 636, COMMON = 576;   // 8 ft 6 in, 13 ft 6 in, 80,000 lb, a 53 ft and a 48 ft deck
  var LEAD = 11.4;                                                                         // kilograms in a liter of lead
  var KG = 0.45359237, USTON = 907.18474;                                                  // kilograms in a pound and in a US ton
  var MM = { mm: 1, cm: 10, m: 1000 }, KGS = { kg: 1, t: 1000 };
  var DIMS = [['l', 'length'], ['w', 'width'], ['h', 'height'], ['wt', 'weight']];

  /* ---------- 1. reading a number ---------- */
  function tidy(n) { return Math.round(n * 1000) / 1000; }
  // "2,5" and "2.5" are one number. "1.200" is two: 1200 to a German, 1.2 to an American. Returns {vals: [thousands, decimal] or [n], mark} or null.
  function readNumber(s) {
    var m;
    if (/^\d{1,3}(?:[ ']\d{3})+(?:[.,]\d+)?$/.test(s)) return { vals: [parseFloat(s.replace(/[ ']/g, '').replace(',', '.'))] };
    if (/^\d{1,3}(?:,\d{3})+\.\d+$/.test(s) || /^\d{1,3}(?:,\d{3}){2,}$/.test(s)) return { vals: [parseFloat(s.replace(/,/g, ''))] };
    if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(s) || /^\d{1,3}(?:\.\d{3}){2,}$/.test(s)) return { vals: [parseFloat(s.replace(/\./g, '').replace(',', '.'))] };
    if ((m = /^([1-9]\d{0,2})([.,])(\d{3})$/.exec(s))) return { vals: [+(m[1] + m[3]), parseFloat(m[1] + '.' + m[3])], mark: m[2] };
    if (/^(?:\d+[.,]?\d*|[.,]\d+)$/.test(s)) return { vals: [parseFloat(s.replace(',', '.'))] };
    return null;
  }
  function split(text) {
    var s = String(text == null ? '' : text).replace(/[\u00a0\u2000-\u200a\u202f\s]+/g, ' ').replace(/[\u2018\u2019\u02bc]/g, "'").trim();
    var m = /^([\d.,' ]*\d[.,]?) ?([a-z][a-z .]*)?$/i.exec(s);
    return { s: s, n: m && readNumber(m[1].trim()), u: m ? (m[2] || '').replace(/\./g, '').trim() : '' };
  }
  function sizeUnit(u) { u = u.toLowerCase(); return /^(?:mm|millimet(?:er|re)s?)$/.test(u) ? 'mm' : /^(?:cm|centimet(?:er|re)s?)$/.test(u) ? 'cm' : /^(?:m|met(?:er|re)s?)$/.test(u) ? 'm' : null; }
  // "tons", and a capital T alone, can be metric or US: both are offered
  function weightUnit(u) { if (u === 'T' || /^tons?$/i.test(u)) return '?'; u = u.toLowerCase(); return /^(?:kgs?|kilos?|kilograms?)$/.test(u) ? 'kg' : /^(?:t|mt|tonnes?|metric tonn?e?s?)$/.test(u) ? 't' : null; }
  // the site's own parser does the converting, always from mm and kg, so one machine gives one answer in every unit
  function size(n, unit) { var v = q.parseSize(tidy(n * MM[unit]) + ' mm'); return v && { mm: tidy(n * MM[unit]), inches: v.inches }; }
  function weight(n, unit) { var v = q.parseWeight(tidy(n * KGS[unit]) + ' kg'); return v && { kg: tidy(n * KGS[unit]), lb: Math.max(1, v.lb) }; }

  // Returns {state: 'empty'}, {state: 'bad'}, {state: 'ok', v} or {state: 'ask', mark, opts: [{text, v, how}]}. text is what goes in the box when it is picked.
  function read(kind, text, unit) {
    var p = split(text), heavy = kind === 'wt', scale = heavy ? KGS : MM, conv = heavy ? weight : size, opts = [], u = p.u ? (heavy ? weightUnit(p.u) : sizeUnit(p.u)) : unit;
    if (!p.s) return { state: 'empty' };
    if (!p.n || !u) return { state: 'bad' };
    function offer(n, as, how) { var v = conv(n, as); if (v && !opts.some(function (o) { return o.text === tidy(n) + ' ' + as; })) opts.push({ text: tidy(n) + ' ' + as, v: v, how: how }); return v; }
    p.n.vals.forEach(function (n, i) {
      var how = p.n.vals.length > 1 ? (i ? 'decimal' : 'thousands') : '';
      if (u !== '?') return offer(n, u, how);
      offer(n, 't', how);
      var v = conv(n * USTON, 'kg'); if (v) opts.push({ text: tidy(n * USTON) + ' kg', label: n + ' US tons (' + q.commas(n * 2000) + ' lb)', v: v, how: how });
    });
    // one reading, no unit typed, and a size no freight has in the unit that is switched on: 6 left on mm, or 2500 left on m
    if (p.n.vals.length === 1 && !p.u) {
      var n = p.n.vals[0], lo = heavy ? 60 : 50, hi = heavy ? 200000 : 40000, have = n * scale[u];
      if (have > 0 && (have < lo || have > hi)) {
        var keep = opts; opts = [];
        Object.keys(scale).forEach(function (k) { if (k !== u && n * scale[k] >= lo * 2 && n * scale[k] <= hi) offer(n, k, ''); });
        if (opts.length) return { state: 'ask', opts: opts.concat(keep) };
        opts = keep;
      }
    }
    if (!opts.length) return { state: 'bad' };
    return opts.length === 1 ? { state: 'ok', v: opts[0].v } : { state: 'ask', mark: p.n.mark, opts: opts };
  }

  /* ---------- 2. saying it ---------- */
  function feet(inches) { var t = Math.round(inches * 10), f = Math.floor(t / 120), i = (t - f * 120) / 10; return (f ? f + ' ft' : '') + (i || !f ? (f ? ' ' : '') + i + ' in' : ''); }
  // a US limit in metric is always cut down, never rounded up, so nothing built to it is over
  function metres(inches) { return (Math.floor(inches * 2.54 + 1e-9) / 100).toFixed(2) + ' m'; }
  function kilos(lb) { return q.commas(Math.floor(lb * KG + 1e-9)) + ' kg'; }
  function pounds(lb) { return q.commas(lb) + ' lb'; }
  function plain(n) { var a = String(tidy(n)).split('.'); return q.commas(+a[0]) + (a[1] ? '.' + a[1] : ''); }
  // evaluate speaks in US units. The five figures it can name get their metric size in front.
  function both(s) {
    return s.replace(/8 ft 6 in/g, metres(WIDE) + ' (8 ft 6 in)').replace(/13 ft 6 in/g, metres(LEGAL) + ' (13 ft 6 in)').replace(/80,000 lb/g, kilos(GROSS) + ' (80,000 lb)')
      .replace(/a 53 ft deck/g, 'a ' + metres(LONG) + ' (53 ft) deck').replace(/about 5 ft off/g, 'about ' + metres(60) + ' (5 ft) off');
  }

  /* ---------- 3. the answer ---------- */
  // sizes go on rounded up to the quarter inch, the way the quote form writes them. No planning figure falls between two quarters, so that never changes an answer.
  function up(inches) { return Math.ceil(inches * 4 - 0.004) / 4; }
  // raw: {l, w, h, wt} as typed, units: {size, weight}
  function answer(raw, units) {
    var got = {}, out = { got: got, missing: [], bad: [], asks: [] };
    DIMS.forEach(function (d) {
      var r = got[d[0]] = read(d[0], raw[d[0]], d[0] === 'wt' ? units.weight : units.size);
      if (r.state === 'empty') out.missing.push(d[1]); else if (r.state === 'bad') out.bad.push(d[1]); else if (r.state === 'ask') out.asks.push(d[1]);
    });
    if (out.missing.length || out.bad.length || out.asks.length) return out;
    // heavier than solid lead for its size: no freight is, so a unit is wrong. Sizes in cm left on mm are the usual way there.
    var litres = got.l.v.mm * got.w.v.mm * got.h.v.mm / 1e6, per = got.wt.v.kg / litres;
    if (per > LEAD) {
      out.dense = true; out.cm = units.size === 'mm' && per / 1000 <= LEAD && ['l', 'w', 'h'].every(function (k) { return !split(raw[k]).u && got[k].v.mm * 10 <= 40000; });
      return out;
    }
    var v = { l: got.l.v, w: got.w.v, h: got.h.v, wt: got.wt.v }, p = { l: up(v.l.inches), w: up(v.w.inches), h: up(v.h.inches), wt: v.wt.lb }, r = q.evaluate([p]);
    out.p = p; out.r = r;
    out.metric = [v.l, v.w, v.h].map(function (x) { return plain(x.mm); }).join(' x ') + ' mm, ' + plain(v.wt.kg) + ' kg';
    out.us = [v.l, v.w, v.h].map(function (x) { return feet(x.inches); }).join(' x ') + ', ' + pounds(v.wt.lb);
    out.lead = !r.trailer ? 'Trailer' : 'Likely trailer';
    out.line = !r.trailer ? 'These sizes are past the planning figures below, so the trailer is worked out from the piece.'
      : r.stretch ? 'Longer than a fixed deck.'
      : r.fit === 'no' ? 'Past its planning figures. See below.'
      : r.fit === 'judge' ? 'Close. See below.'
      : 'It takes this piece on paper' + (r.trailer === 'flatbed' && p.l > COMMON ? ', on a 53 ft deck. Many flatbeds are 48 ft (' + metres(COMMON) + ').' : '.');
    if (r.conestoga === 'yes') out.line += ' A conestoga also fits on paper, if it has to stay dry.';
    out.over = r.why.map(both);
    if (r.over.width) out.over[0] = 'The width is ' + q.commas(Math.max(1, Math.ceil(v.w.mm - WIDE * 25.4 - 1e-6))) + ' mm over. ' + out.over[0];
    out.calls = r.trailer ? r.calls.slice() : r.calls.slice(1);   // the first one says again what the line above says
    out.legal = q.isLegal(r);
    out.quote = 'send-a-load.html#load=' + [p.l, p.w, p.h, p.wt].join(',');
    return out;
  }

  var api = { read: read, answer: answer, feet: feet, metres: metres, kilos: kilos, pounds: pounds, both: both };
  if (node) { module.exports = api; return; }

  /* ---------- 4. the page ---------- */
  var doc = root.document, form = doc.getElementById('mt-form');
  if (!form) return;
  var res = doc.getElementById('mt-out'), sizes = ['l', 'w', 'h'], timer;
  var HINT = { mm: ['6000', '2500', '2900'], cm: ['600', '250', '290'], m: ['6', '2.5', '2.9'], kg: '12000', t: '12' };
  function $(id) { return doc.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function units() { return { size: form.querySelector('[name=mt-size]:checked').value, weight: form.querySelector('[name=mt-weight]:checked').value }; }
  function raw() { return { l: $('mt-l').value, w: $('mt-w').value, h: $('mt-h').value, wt: $('mt-wt').value }; }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  // one size never breaks across two lines: only the x and the comma do
  function tied(t) { return t.replace(/ (?=ft|in|mm|kg|lb)|(ft) /g, function (all, ft) { return (ft || '') + '\u00a0'; }); }
  function pick(key, opt, mark) {
    var u = units();
    // someone who writes 6.000 for six thousand does so in every size box. The weight is still asked for itself.
    if (mark && key !== 'wt') sizes.forEach(function (k) {
      var r = k !== key && read(k, $('mt-' + k).value, u.size), o = r && r.state === 'ask' && r.mark === mark && r.opts.filter(function (x) { return x.how === opt.how; })[0];
      if (o) $('mt-' + k).value = o.text;
    });
    $('mt-' + key).value = opt.text; show(); $('mt-' + key).focus();
  }
  // under each box: the same number in US units, or the question
  function under(d, r) {
    var box = $('mt-' + d[0] + '-us'), input = $('mt-' + d[0]);
    box.textContent = '';
    input.removeAttribute('aria-invalid');
    if (r.state === 'ok') box.textContent = d[0] === 'wt' ? pounds(r.v.lb) : feet(r.v.inches);
    else if (r.state === 'bad') { input.setAttribute('aria-invalid', 'true'); box.textContent = d[0] === 'wt' ? 'Can\'t read that. Type it in kg or t.' : 'Can\'t read that. Type it in mm, cm or m.'; }
    else if (r.state === 'ask') {
      box.appendChild(el('span', { text: 'Which one is it?' }));
      r.opts.forEach(function (o) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: o.label || o.text, 'aria-label': 'The ' + d[1] + ' is ' + (o.label || o.text) });
        b.addEventListener('click', function () { pick(d[0], o, r.mark); });
        box.appendChild(b);
      });
    }
  }
  function result(a) {
    res.textContent = '';
    if (a.dense) {
      res.appendChild(el('p', { text: 'That is heavier than solid lead of this size, so one unit is off.' + (a.cm ? ' Are the sizes in cm?' : ' Check the size and the weight.') }));
      if (a.cm) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: 'Yes, they are in cm' });
        b.addEventListener('click', function () { var c = form.querySelector('[name=mt-size][value=cm]'); c.checked = true; show(); c.focus(); });
        res.appendChild(b);
      }
      $('mt-go').hidden = true; return;
    }
    if (!a.r) {
      res.appendChild(el('p', { text: a.asks.length ? 'The ' + list(a.asks) + ' can be read more than one way. Pick one to see the trailer.' : a.bad.length ? 'Check the ' + list(a.bad) + '.' : a.missing.length === 4 ? 'Type the size and weight to see the trailer.' : 'Add the ' + list(a.missing) + ' to see the trailer.' }));
      $('mt-go').hidden = true; return;
    }
    res.appendChild(el('p', { 'class': 'mt-lead', text: a.lead }));
    res.appendChild(el('p', { 'class': 'mt-name', text: a.r.name }));
    res.appendChild(el('p', { text: a.line }));
    res.appendChild(el('dl', { 'class': 'mt-same' }, [el('div', {}, [el('dt', { text: 'Metric' }), el('dd', { text: tied(a.metric) })]), el('div', {}, [el('dt', { text: 'US' }), el('dd', { text: tied(a.us) })])]));
    if (a.over.length) res.appendChild(el('div', { 'class': 'mt-over' }, [el('h3', { text: 'Over size or weight' }), el('ul', {}, a.over.map(function (t) { return el('li', { text: t }); }))]));
    else if (a.legal) res.appendChild(el('p', { 'class': 'mt-ok', text: 'Nothing over legal size or weight on paper, where the height limit is ' + metres(LEGAL) + ' (13 ft 6 in) or more.' }));
    a.calls.forEach(function (t) { res.appendChild(el('p', { text: t })); });
    $('mt-link').setAttribute('href', a.quote); $('mt-go').hidden = false;
  }
  function show() {
    clearTimeout(timer);
    var u = units(), a = answer(raw(), u);
    sizes.forEach(function (k, i) { $('mt-' + k).placeholder = HINT[u.size][i]; $('mt-' + k + '-u').textContent = u.size; });
    $('mt-wt').placeholder = HINT[u.weight]; $('mt-wt-u').textContent = u.weight;
    DIMS.forEach(function (d) { under(d, a.got[d[0]]); });
    result(a);
  }
  // waits for a pause in the typing, so a half typed number is not judged. The quote link goes at once, so it never carries an old number.
  form.addEventListener('input', function (e) {
    if (e.target.type === 'radio') return show();
    $('mt-go').hidden = true; clearTimeout(timer); timer = setTimeout(show, 400);
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  // with no send button a browser does nothing on Enter, so the answer is asked for here
  form.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.type === 'text') { e.preventDefault(); show(); } });
  $('mt-clear').addEventListener('click', function () { DIMS.forEach(function (d) { $('mt-' + d[0]).value = ''; }); show(); $('mt-l').focus(); });
  form.hidden = false; show();
})(this);
