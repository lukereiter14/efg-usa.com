/* Machine moves: one form for five kinds of move (machine-moves.html), and the seller's link for a buyer (seller-to-buyer.html).
   Plain code in the browser. The form is sent by site.js to the same form service, with the quote form's own fields only:
   everything asked here goes into the Message box as one labeled block. No price anywhere.
   Sizes are read, and the trailer is looked up, by the load checker in quote-tools.js.
   Tests: node tools/test-machine-moves.js and node tools/test-machine-pages.js */
(function (root) {
  'use strict';
  var YNS = ['Yes', 'No', 'Not sure'], PAYS = 'Who pays for the haul?';
  // Each kind of move: its name, how it reads in the chooser, who releases the machine, what the date means, and the questions only it needs.
  // A question: [key, label, answers or null for a text box, the words in an empty box, true for a taller box]
  var CASES = {
    branch: { name: 'Branch transfer', release: 'Who hands it over at the sending branch?', by: 'Needed at the other branch by',
      ask: [['units', 'Unit numbers, and anything else going along', null, 'Unit 4417, and two light towers', true], ['back', 'Is anything coming back?', YNS]] },
    dealer: { name: 'Dealer sale', release: 'Who hands it over at the dealership?', by: 'Needed at the customer by',
      ask: [['stock', 'Stock number', null, ''], ['trade', 'Is a trade-in coming back?', YNS], ['pays', PAYS, ['The dealership', 'The customer', 'Not settled']]] },
    auction: { name: 'Auction pickup', release: 'Who releases it at the auction yard?', by: 'Last day to pick it up', pickup: true,
      ask: [['lot', 'Lot number', null, ''], ['paid', 'Is it paid and released?', ['Paid and released', 'Paid, not released yet', 'Not paid yet', 'Not sure']], ['hours', 'Pickup hours at the yard', null, 'Weekdays, by appointment']] },
    'private': { name: 'Private sale', release: 'Who hands it over at the seller\'s place?', by: 'Needed there by',
      ask: [['paid', 'Is it paid for?', ['Yes', 'Not yet', 'Paid at pickup']], ['room', 'Can a long trailer get in and out at the seller\'s?', YNS]] },
    seller: { name: 'Seller to buyer', release: 'Who hands it over at the seller\'s?', by: 'Needed at the buyer by',
      ask: [['pays', PAYS, ['The buyer', 'The seller', 'Not settled']], ['room', 'Can a long trailer get in and out at the buyer\'s?', YNS]] }
  };
  var RUNS = ['Runs and drives', 'Runs, does not drive', 'Rolls, does not run', 'Does not roll', 'Not sure'];
  // the same answers as the quote page, so both kinds of request read alike
  var PICKUP = ['Forklift', 'Crane', 'Forklift and crane', 'Dock', 'It drives on', 'Neither, need help', 'Not sure'];
  var DELIVERY = PICKUP.map(function (o) { return o === 'It drives on' ? 'It drives off' : o; });
  var METHOD = { 'Forklift': ['Forklift'], 'Crane': ['Overhead crane'], 'Forklift and crane': ['Forklift', 'Overhead crane'], 'Dock': ['Dock'], 'It drives on': ['Drives on'], 'It drives off': ['Drives on'], 'Not sure': ['Not sure'] };
  var SIZES = [['length_ft', 'length'], ['width_ft', 'width'], ['height_ft', 'height'], ['weight_lb', 'weight']];
  var NONE = 'not answered';

  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function caseOf(k) { return own(CASES, k) ? CASES[k] : null; }
  function one(x, max) { return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 160); }
  // a list typed one unit to a line stays a list on the one line it gets in the mail
  function list(x) { return String(x == null ? '' : x).split(/[\r\n\u2028\u2029]+/).map(function (l) { return one(l, 600).replace(/[\s,;]+$/, ''); }).filter(Boolean).join('; '); }
  function isDay(x) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(x || ''), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return !!d && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
  }
  // the "How it loads" field the quote form already sends, from the two answers
  function method(pu, de) {
    var out = [];
    (METHOD[pu] || []).concat(METHOD[de] || []).forEach(function (x) { if (out.indexOf(x) < 0) out.push(x); });
    return out.join(', ');
  }

  // what is wrong with the request, first box first: [[box, words]...]. d: machine, from, to, ready, by, flexible, kind. today: YYYY-MM-DD
  function problems(d, today) {
    var out = [], c = caseOf(d.kind), last = c && c.pickup;
    if (!one(d.machine)) out.push(['commodity', 'Add the machine. Make and model is best.']);
    if (!one(d.from)) out.push(['pickup_city', 'Add the city and state it leaves from.']);
    if (!one(d.to)) out.push(['delivery_city', 'Add the city and state it goes to.']);
    if (!d.by) { if (!d.flexible) out.push(['delivery_date', 'Add the date, or tick the box under it.']); }
    else if (d.by < today) out.push(['delivery_date', 'That date has passed.']);
    else if (d.ready && d.by < d.ready) out.push(['delivery_date', last ? 'The last pickup day is before the day it is ready.' : 'That is before the day it is ready.']);
    return out;
  }

  // the load, when all four sizes can be read and none may be in the wrong unit
  function sized(d, Q) {
    var out = { piece: null, notes: [], tips: [] };   // notes: for the mail. tips: what to type instead, for the page
    if (!Q) return out;
    var v = {};
    SIZES.forEach(function (s) {
      var t = one(d[s[0]], 24), f = t ? Q.fixFor(s[1], t) : null;
      if (f && f.hold) {
        var typed = s[1].charAt(0).toUpperCase() + s[1].slice(1) + ' typed as ' + t;
        out.notes.push(typed + ': unit unclear'); out.tips.push(typed + '. ' + f.how);
      }
      else if (t) v[s[0]] = s[1] === 'weight' ? (Q.parseWeight(t) || {}).lb : (Q.parseSize(t) || {}).inches;
    });
    if (v.length_ft && v.width_ft && v.height_ft && v.weight_lb) out.piece = { l: v.length_ft, w: v.width_ft, h: v.height_ft, wt: v.weight_lb };
    return out;
  }
  function onPaper(piece, Q) {
    var r = Q.evaluate([piece]), over = r.over.width || r.over.height || r.over.weight;
    return (r.trailer ? (r.judgment ? 'likely ' : '') + r.name.toLowerCase().replace('rgn', 'RGN') : 'no standard trailer') + (over ? ', permit usually needed' : r.longLoad ? ', a permit may be needed' : '');
  }

  // The block for the Message box. The six lines every request must carry are always there: an open one says so, so nobody has to notice that it is missing.
  function block(d, Q) {
    var c = caseOf(d.kind), L = ['--- Machine move ---'], a = d.answers || {}, multi = one(d.machine);
    function line(label, x, max) { L.push(label + ': ' + (one(x, max || 600) || NONE)); }
    L.push('Kind of move: ' + (c ? c.name + (d.linked ? ' (the buyer opened the seller\'s link)' : '') : NONE));
    line('Machine', multi);
    line('From', d.from); line('To', d.to);
    line('Who releases it', d.release);
    line('Loading help at pickup', d.pu);
    line('Unloading help at delivery', d.de);
    line(c && c.pickup ? 'Last day to pick it up' : 'Needed there by', d.by || (d.flexible ? 'no fixed date' : ''));
    if (d.by && d.flexible) L.push('The date can move');
    if (d.runs) line('Does it run', d.runs);
    if (c) c.ask.forEach(function (q) { var x = q[4] ? list(a[q[0]]) : one(a[q[0]], 600); if (x) line(q[1].replace(/\?$/, ''), x, 900); });
    var s = sized(d, Q), drives = d.pu === 'It drives on' || d.de === 'It drives off';
    if (drives && d.runs && d.runs !== RUNS[0] && d.runs !== 'Not sure') L.push('Please check: loading says it drives, but "' + d.runs.toLowerCase() + '"');
    if (d.kind === 'auction' && a.paid && a.paid !== 'Paid and released') L.push('Please check: no truck until the yard releases it');
    s.notes.forEach(function (n) { L.push('Please check: ' + n); });
    if (s.piece) L.push('Website fit check: ' + onPaper(s.piece, Q) + ' (not confirmed)');
    return L.join('\n');
  }

  /* The seller's link. It carries the machine and the pickup side after the #, which a browser never sends to a web host.
     No name, number, buyer or amount: those keys do not exist. Whatever arrives is untrusted text, cut to length, checked against the lists and put into boxes only. */
  var CARRY = { machine: 160, from: 120, runs: RUNS, pu: PICKUP, ready: 'day', length_ft: 24, width_ft: 24, height_ft: 24, weight_lb: 24 };
  function carried(k, x) {
    var t = CARRY[k];
    if (t === 'day') return isDay(x) ? x : '';
    if (typeof t === 'number') return one(x, t);
    return t.indexOf(x) > -1 ? x : '';
  }
  function pack(d) {
    var out = ['v=1'];
    Object.keys(CARRY).forEach(function (k) { var x = carried(k, d[k]); if (x) out.push(k + '=' + encodeURIComponent(x).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); })); });
    return '#sale:' + out.join('&');
  }
  function unpack(hash) {
    if (!/^#sale:v=1(&|$)/.test(hash || '') || hash.length > 4000) return null;
    var d = {}, any = false;
    hash.slice(6).split('&').forEach(function (p) {
      var i = p.indexOf('='), k = p.slice(0, i), x = '';
      if (i < 1 || !own(CARRY, k)) return;
      try { x = carried(k, decodeURIComponent(p.slice(i + 1))); } catch (e) { return; }
      if (x) { d[k] = x; any = true; }
    });
    return any ? d : null;
  }
  // the words a seller can paste: the link, and what the buyer has to add
  function note(d, base) {
    return 'Delivery for the ' + (one(d.machine) || 'machine') + ': open this link and add where it goes and when you need it. The machine and the pickup are filled in already.\n' + base + 'machine-moves.html?move=seller' + pack(d);
  }

  var api = { sized: sized, CASES: CASES, RUNS: RUNS, PICKUP: PICKUP, DELIVERY: DELIVERY, problems: problems, block: block, method: method, pack: pack, unpack: unpack, note: note, caseOf: caseOf, isDay: isDay };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- the pages ---------- */
  var doc = root.document, Q = root.EFGQuote;
  function $(s, e) { return (e || doc).querySelector(s); }
  function $$(s, e) { return [].slice.call((e || doc).querySelectorAll(s)); }
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  function options(sel, list) { list.forEach(function (o) { sel.appendChild(el('option', { text: o })); }); }
  function today() { var d = new Date(); function two(x) { return (x < 10 ? '0' : '') + x; } return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function mark(box, msg) {
    var w = box.closest('[data-f]'), e = $('.err', w);
    w.classList.toggle('bad', !!msg); e.textContent = msg || ''; e.hidden = !msg;
    if (msg) box.setAttribute('aria-invalid', 'true'); else box.removeAttribute('aria-invalid');
  }
  // Always called as people type, never when a box is left: a line that appears then moves the button out from under the press that left the box
  function fits(d, out) {
    var s = sized(d, Q), t = s.piece ? 'On paper: ' + onPaper(s.piece, Q) + '. We confirm the trailer before we quote.' : s.tips[0] || '';
    if (out.textContent !== t) out.textContent = t;
  }

  /* the form */
  function moves(card) {
    var f = $('form', card), done = $('.done', card), OWN = 'efg-machine-draft', LINKED = 'efg-machine-linked', KEY = OWN, MAXAGE = 30 * 864e5;
    var kinds = $$('input[name="mm-kind"]', card), extra = $('.mm-extra', f), by = $('#mm-by'), desc = f.elements.description, flex = f.elements.delivery_flexible;
    var state = { ans: {}, linked: false, link: '' }, timer = 0, typed = null, store = null;
    try { store = root.localStorage; store.getItem(OWN); } catch (e) { store = null; }
    $$('[data-js]', card).forEach(function (e) { e.hidden = false; });
    options($('#mm-pu'), PICKUP); options($('#mm-de'), DELIVERY); options($('#mm-runs'), RUNS);
    f.noValidate = true;
    var how = el('input', { type: 'hidden', name: 'load_method' }); f.appendChild(how);   // the quote form's own field

    function kind() { var k = kinds.filter(function (r) { return r.checked; })[0]; return k ? k.value : ''; }
    function read() {
      var d = { kind: kind(), machine: f.elements.commodity.value, from: f.elements.pickup_city.value, to: f.elements.delivery_city.value, ready: f.elements.pickup_date.value, by: by.value, flexible: flex.checked,
        release: $('#mm-release').value, pu: $('#mm-pu').value, de: $('#mm-de').value, runs: $('#mm-runs').value, answers: state.ans[kind()] || {}, linked: state.linked && kind() === 'seller' };
      SIZES.forEach(function (s) { d[s[0]] = f.elements[s[0]].value; });
      return d;
    }
    function show() {
      var c = caseOf(kind());
      $('label[for="mm-release"]', f).textContent = c ? c.release : 'Who hands it over at pickup?';
      $('.mm-by', f).textContent = c ? c.by : 'Needed there by';
      // an auction's date is a pickup date, so it must not reach the mail as a delivery date
      if (c && c.pickup) { by.removeAttribute('name'); flex.removeAttribute('name'); } else { by.name = 'delivery_date'; flex.name = 'delivery_flexible'; }
      $('label[for="mm-flex"]', f).textContent = c && c.pickup ? 'No last day has been set' : 'The date can move';
      extra.textContent = '';
      var mine = state.ans[kind()] || {};                          // kept per kind: "paid" at an auction is not "paid" to a neighbor
      if (c) c.ask.forEach(function (q) {
        var id = 'mm-x-' + q[0], box = q[2] ? el('select', { id: id }, [el('option', { value: '', text: 'Choose one' })]) : el(q[4] ? 'textarea' : 'input', q[4] ? { id: id, rows: '3', maxlength: '600' } : { id: id, type: 'text', autocomplete: 'off', maxlength: '160' });
        if (q[2]) options(box, q[2]); else box.placeholder = q[3];
        box.value = mine[q[0]] || '';
        if (q[2] && box.selectedIndex < 0) box.value = '';
        box.setAttribute('data-k', q[0]);
        extra.appendChild(el('div', { 'class': 'fld' + (q[4] ? ' mm-wide' : '') }, [el('label', { 'for': id, text: q[1] }), box]));
      });
      extra.hidden = !c;
      hints();
    }
    function hints() {
      var d = read(), h = $('.mm-hint', f), t = '';
      if (d.kind === 'auction' && /^(Paid, not|Not paid)/.test(d.answers.paid || '')) t = 'Send it now if you like. The truck waits until the yard releases the machine.';
      h.hidden = !t; if (h.textContent !== t) h.textContent = t;
      fits(d, $('.mm-fit', f));
      how.value = method(d.pu, d.de);
    }
    function boxes() { return $$('input[id],select[id],textarea[id]', f).filter(function (e) { return e.type !== 'hidden' && !e.closest('.hp') && !e.hasAttribute('data-k'); }); }
    function save() {
      if (!store) return;
      var d = { t: Date.now(), f: {}, kind: kind(), ans: state.ans, linked: state.linked, link: state.link }, any = false;
      boxes().forEach(function (e) { var x = e.type === 'checkbox' ? e.checked : e.value; if (x) { d.f[e.id] = x; any = true; } });
      Object.keys(state.ans).forEach(function (k) { Object.keys(state.ans[k]).forEach(function (n) { if (state.ans[k][n]) any = true; }); });
      try { if (any) store.setItem(KEY, JSON.stringify(d)); else store.removeItem(KEY); } catch (e) {}
    }
    function forget() { clearTimeout(timer); try { if (store) store.removeItem(KEY); } catch (e) {} }
    function restore() {
      var d = null; try { d = store && JSON.parse(store.getItem(KEY)); } catch (e) {}
      if (!d || !d.f || !(Date.now() - d.t < MAXAGE)) { forget(); return; }
      boxes().forEach(function (e) { if (own(d.f, e.id)) { if (e.type === 'checkbox') e.checked = true; else e.value = d.f[e.id]; } });
      $$('select', f).forEach(function (s) { if (s.selectedIndex < 0) s.value = ''; });
      state.ans = d.ans && typeof d.ans === 'object' ? d.ans : {}; state.linked = !!d.linked; state.link = String(d.link || '');
      pick(d.kind);
      if (SIZES.some(function (s) { return f.elements[s[0]].value; }) || desc.value || f.elements.company.value) $('details.fx', f).open = true;
    }
    function pick(k) { kinds.forEach(function (r) { r.checked = r.value === k; }); }
    function clear() {
      f.reset(); forget(); state.ans = {}; state.linked = false; state.link = ''; $('.mm-from', card).hidden = true;
      $$('.bad', f).forEach(function (e) { e.classList.remove('bad'); });
      $$('.err', f).forEach(function (e) { e.hidden = true; });
      $$('[aria-invalid]', f).forEach(function (e) { e.removeAttribute('aria-invalid'); });
      show();
    }

    kinds.forEach(function (r) { r.addEventListener('change', function () { show(); save(); }); });
    f.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-k'); if (k) (state.ans[kind()] = state.ans[kind()] || {})[k] = e.target.value;
      if (e.target.getAttribute('aria-invalid') && e.target.closest('[data-f]') && $('.err', e.target.closest('[data-f]'))) mark(e.target, '');
      if (e.target === flex) mark(by, '');
      hints();
      clearTimeout(timer); timer = setTimeout(save, 400);
    });
    f.addEventListener('change', function () { hints(); save(); });
    root.addEventListener('pagehide', function () { if (done.hidden) save(); });
    $('.mm-over', f).addEventListener('click', function () { clear(); f.elements.commodity.focus(); });
    $('.again', done).addEventListener('click', clear);

    // capture: runs before site.js reads the boxes. A missing must-have stops the send, and the first one gets the cursor.
    doc.addEventListener('submit', function (e) {
      if (e.target !== f) return;
      var d = read(), bad = problems(d, today()), at = {};
      hints();
      bad.forEach(function (b) { at[b[0]] = b[1]; });
      ['commodity', 'pickup_city', 'delivery_city'].forEach(function (n) { mark(f.elements[n], at[n]); });
      mark(by, at.delivery_date);
      if (bad.length) {
        e.preventDefault(); e.stopImmediatePropagation();
        if (!f.elements.name.value.trim()) mark(f.elements.name, 'Add your name.');
        if (!f.elements.phone.value.trim() && !f.elements.email.value.trim()) $('.pair', f).classList.add('bad');
        (bad[0][0] === 'delivery_date' ? by : f.elements[bad[0][0]]).focus();
        return;
      }
      typed = desc.value;
      desc.value = (typed.trim() ? typed.trim() + '\n\n' : '') + block(d, Q);
    }, true);
    doc.addEventListener('submit', function (e) { if (e.target === f && typed !== null) { desc.value = typed; typed = null; } });
    new MutationObserver(function () { if (!done.hidden) forget(); }).observe(done, { attributes: true, attributeFilter: ['hidden'] });

    // a second link opened in this tab changes only the part after #, which does not load the page again by itself
    root.addEventListener('hashchange', function () { if (/^#sale:/.test(root.location.hash)) root.location.reload(); });

    /* start: the saved copy, then the kind in the address, then a seller's link, which is newer than both.
       A request that came by link is saved apart from the visitor's own, so opening a link never wipes what he had started.
       The page's place in the history remembers which one it is; a plain visit gets his own, or the linked one if that is all there is. */
    var q = new URLSearchParams(root.location.search).get('move'), link = unpack(root.efgSale || root.location.hash), was = null, saved = false;
    try { was = root.history.state; saved = !!store && !store.getItem(OWN) && !!store.getItem(LINKED); } catch (e) {}
    if (link || was && was.efgLinked || saved && (!q || q === 'seller')) KEY = LINKED;
    restore();
    if (caseOf(q)) pick(q);
    if (link) {
      // another link: the buyer's own half starts empty, but for who he is. The same link opened twice keeps all he had typed
      if (state.link !== pack(link)) {
        var me = ['name', 'phone', 'email', 'company'].map(function (n) { return [n, state.linked ? f.elements[n].value : '']; });
        f.reset(); state.ans = {};
        me.forEach(function (x) { f.elements[x[0]].value = x[1]; });
      }
      state.linked = true; state.link = pack(link); pick('seller');
      try { root.history.replaceState({ efgLinked: 1 }, ''); } catch (e) {}
      var to = { machine: f.elements.commodity, from: f.elements.pickup_city, runs: $('#mm-runs'), pu: $('#mm-pu'), ready: f.elements.pickup_date };
      Object.keys(link).forEach(function (k) { (to[k] || f.elements[k]).value = link[k]; });
      if (SIZES.some(function (s) { return link[s[0]]; })) $('details.fx', f).open = true;
      root.efgSale = '';
      save();
    }
    $('.mm-from', card).hidden = !(state.linked && kind() === 'seller');
    show();
  }

  /* the seller's link maker */
  function maker(f) {
    var out = $('.mm-out'), msg = $('#mm-msg');
    $$('[data-js]').forEach(function (e) { e.hidden = false; });
    f.noValidate = true;
    options($('#ml-pu'), PICKUP); options($('#ml-runs'), RUNS);
    function read() { var d = {}; $$('[data-c]', f).forEach(function (e) { d[e.getAttribute('data-c')] = e.value; }); return d; }
    f.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid')) mark(e.target, '');
      out.hidden = true; $('.copied', out).textContent = '';                 // an old link never stands beside new words
      fits(read(), $('.mm-fit', f));
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = read(), first = null;
      [['#ml-machine', 'Add the machine. Make and model is best.'], ['#ml-from', 'Add the city and state it leaves from.']].forEach(function (x) {
        var b = $(x[0]), miss = !one(b.value); mark(b, miss ? x[1] : ''); if (miss && !first) first = b;
      });
      if (first) { first.focus(); return; }
      msg.textContent = note(d, root.location.href.split(/[?#]/)[0].replace(/[^\/]*$/, ''));
      $('.mm-see', out).href = 'machine-moves.html?move=seller' + pack(d);
      out.hidden = false; out.focus({ preventScroll: true }); out.scrollIntoView({ block: 'nearest' });
    });
  }
  var card = $('.msg[data-fp="machine"]'), link = $('#mm-link');
  if (card) moves(card);
  if (link) maker(link);
})(this);
