// The permit and oversize center in the portal's tools (portal-tool-states.html): reads the boxes, draws the answer, and has the quote request ready for portal-tool.js.
// The sums are in permit-check.js and the likely states in permit-route.js. Nothing typed here is kept or sent.
(function () {
  'use strict';
  var C = window.EFGPermitCheck, W = window.EFGPermitRoute, Q = window.EFGQuote, R = window.EFGStateLimits;
  function $(id) { return document.getElementById('pc-' + id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(url, text) { var a = el('a', '', text); a.href = url; a.rel = 'noopener'; return a; }
  var form = document.getElementById('pc'), out = $('out'), table = null, lines = null, towns = null, now = null, sure = '', ENDS = ['from', 'to'];
  var SIZE = { l: ['length', 4800], w: ['width', 480], h: ['height', 480], wt: ['weight', 2e6] };

  /* what it reads: our own two tables, and the town list the load map uses. Without the towns it asks for both states */
  function json(u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
  function tables() { return Promise.all([json('assets/state-limits.json?v=1'), json('assets/permit-lines.json?v=3')]).then(function (a) { table = a[0]; lines = a[1]; }); }
  function map() {
    return new Promise(function (done) {
      if (window.EFGMapData) { towns = window.EFGMapData.towns; done(); return; }
      var s = document.createElement('script'); s.src = 'assets/load-map-data.js?v=1';
      s.onload = function () { towns = window.EFGMapData && window.EFGMapData.towns; done(); }; s.onerror = function () { s.remove(); done(); };
      document.head.appendChild(s);
    });
  }
  function load() { return Promise.all([table ? 0 : tables(), towns ? 0 : map()]); }
  var ready = load(); ready.catch(function () { ready = null; });

  function fault(k, text) { var e = $(k + '-e'), i = $(k); e.textContent = text; e.hidden = !text; if (text) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid'); }
  function options(sel, first, codes) { sel.textContent = ''; var o = el('option', '', first); o.value = ''; sel.appendChild(o); codes.forEach(function (c) { var x = el('option', '', W.NAMES[c]); x.value = c; sel.appendChild(x); }); }
  var ALL = Object.keys(W.NAMES).sort(function (a, b) { return W.NAMES[a] < W.NAMES[b] ? -1 : 1; });
  ENDS.forEach(function (k) { options($(k + '-s'), 'Choose the state', ALL); });

  function city(k) {      // one end of the trip, or null with the reason beside the box
    var text = $(k).value, box = $(k + '-st'), pick = $(k + '-s'), p = W.place(towns, text, box.hidden ? '' : pick.value);
    if (!p) { box.hidden = true; fault(k, 'Add the ' + (k === 'from' ? 'pickup' : 'delivery') + ' city and state.'); return null; }
    if (p.away) { box.hidden = true; fault(k, 'We only have limits for US states. Type a US city.'); return null; }
    if (p.bare) { box.hidden = true; fault(k, 'Add the city too, like Columbus, OH.'); return null; }
    if (p.ask) { box.hidden = false; fault(k, 'Pick the state for ' + p.city + '.'); return null; }
    fault(k, ''); return p;
  }
  function sizes() {
    var o = { l: null, w: null, h: null, wt: null }, any = false, bad = false, doubt = [];
    Object.keys(SIZE).forEach(function (k) {
      var t = $(k).value.trim(), v, s; fault(k, ''); if (!t) return;
      v = k === 'wt' ? Q.parseWeight(t) : Q.parseSize(t); v = v && (k === 'wt' ? v.lb : v.inches);
      s = Q.slip(SIZE[k][0], t);      // 102 typed for a width is inches, 42 for a weight is thousands
      if (!v || v > SIZE[k][1] && !(s && s.hold && v / 12 <= SIZE[k][1])) { bad = true; fault(k, k === 'wt' ? 'Try a weight like 38,000.' : 'Try a size like 11 ft 6 in.'); return; }
      if (v > SIZE[k][1]) { bad = true; fault(k, 'Is that ' + R.feet(v) + '? If you meant inches, type ' + t + ' in.'); return; }
      if (s && s.hold) doubt.push([k, k === 'wt' ? 'Is that ' + R.say('gross', v) + ' in all? If you meant thousands, type ' + Q.commas(v * 1000) + '.' : 'Is that ' + R.feet(v) + '? If you meant inches, type ' + t + ' in.']);
      o[k] = v; any = true;
    });
    var key = JSON.stringify(o);
    if (!bad && doubt.length && sure !== key) { sure = key; doubt.forEach(function (d) { fault(d[0], d[1] + ' If it is right, press Check the states again.'); }); bad = true; }
    return { load: o, any: any, bad: bad };
  }
  function first() { var i = form.querySelector('[aria-invalid=true]'); if (!i) return; var s = i.id.replace(/^pc-/, ''), b = $(s + '-st'); (b && !b.hidden ? $(s + '-s') : i).focus(); }

  function submit() {
    var a = city('from'), z = city('to'), s = sizes();
    $('say').textContent = '';
    if (!a || !z || s.bad) { hide(); first(); return; }
    if (!s.any) { hide(); $('say').textContent = 'Type at least one size or the weight.'; $('l').focus(); return; }
    var way = W.states(towns, a, z), trip = [a.city, a.state, z.city, z.state].join('|');
    // the same trip checked again keeps the states a person has corrected
    now = { from: a, to: z, load: s.load, trip: trip, way: way, list: now && now.trip === trip ? now.list : way.list };
    draw(); out.hidden = false; $('sum').focus({ preventScroll: true }); $('sum').scrollIntoView({ block: 'start' });
  }
  function hide() { out.hidden = true; }

  function source(k) { var s = table.sources[k]; return link(s.url, s.publisher); }
  function row(r) {
    var li = el('li'), head = el('div'), body = el('div');
    head.appendChild(el('h4', '', r.name)); head.appendChild(el('span', 'pc-b ' + r.verdict, C.BADGE[r.verdict]));
    if (r.escort) head.appendChild(el('span', 'pc-b' + (r.escort.r === 'likely' ? ' likely' : ''), r.escort.r === 'likely' ? 'Escort likely' : 'Escort: we\u2019ll confirm'));
    r.why.forEach(function (t) { body.appendChild(el('p', '', t)); });
    if (r.escort) body.appendChild(el('p', '', 'Escort: ' + r.escort.text.charAt(0).toLowerCase() + r.escort.text.slice(1)));
    var p = el('p', 'pc-src', 'Source: '), seen = {};
    r.sources.forEach(function (k) { var u = table.sources[k].url; if (!seen[u]) { seen[u] = 1; p.appendChild(source(k)); } });
    if (r.escort && r.escort.src && !seen[r.escort.src.url]) p.appendChild(link(r.escort.src.url, r.escort.src.name));
    if (r.missing.length || !p.children.length) p.appendChild(link(r.office.url, r.name + ' permit office'));
    body.appendChild(p);
    if (r.limits.length) {
      var d = el('details'), u = el('ul'); d.appendChild(el('summary', '', 'Legal limits in ' + r.name));
      r.limits.forEach(function (l) { var x = el('li', '', l.text), s = table.sources[l.src]; x.appendChild(link(s.url, s.publisher + ', ' + s.title)); u.appendChild(x); });
      if (r.missing.length) u.appendChild(el('li', '', 'Not verified: ' + C.list(r.missing) + '.'));
      u.appendChild(el('li', '', 'Limits read ' + day(table.checked) + '.' + (r.escort && r.escort.src ? ' Escort figures read ' + day(r.escort.src.checked) + '.' : '')));
      d.appendChild(u); body.appendChild(d);
    }
    li.appendChild(head); li.appendChild(body); return li;
  }
  function day(t) { return new Date(t + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }); }
  function draw() {
    var res = C.check(table, lines, now.list, now.load); now.res = res;
    $('sum').textContent = C.sum(res.states); $('plan').textContent = res.truck.say;
    var ends = [now.from.state, now.to.state], lost = [now.from, now.to].filter(function (p) { return p.rough; }).map(function (p) { return p.city; });
    $('hint').textContent = !now.way.sure ? 'We can\u2019t suggest the states in between for this trip. Add them here.' : 'A likely path, not a legal route. Take out or add states to match yours.' + (lost.length ? ' We don\u2019t have ' + C.list(lost) + ' on our map, so look at the list closely.' : '');
    var ul = $('chips'); ul.textContent = '';
    now.list.forEach(function (c) {
      var end = ends.indexOf(c) >= 0, li = el('li', end ? 'end' : '', W.NAMES[c]);
      if (!end) { var b = el('button', '', '\u00d7'); b.type = 'button'; b.setAttribute('aria-label', 'Take out ' + W.NAMES[c]); b.addEventListener('click', function () { change(now.list.filter(function (x) { return x !== c; }), W.NAMES[c] + ' is out.'); }); li.appendChild(b); }
      ul.appendChild(li);
    });
    options($('more'), 'Choose', ALL.filter(function (c) { return now.list.indexOf(c) < 0; }));
    var ol = $('list'); ol.textContent = ''; res.states.forEach(function (r) { ol.appendChild(row(r)); });
    $('heavy').hidden = !res.states.some(function (r) { return r.heavy; });
  }
  function change(list, said) { now.list = list; draw(); $('more').focus(); $('say2').textContent = said + ' ' + $('sum').textContent; }
  $('more').addEventListener('change', function () { var c = this.value; if (c) change(W.put(now.list, c), W.NAMES[c] + ' is in.'); });

  // something changed in the boxes: the old answer goes, so it is never read, printed or carried with other numbers
  form.addEventListener('input', function (e) {
    var end = ENDS.filter(function (n) { return $(n) === e.target; })[0], p = end && now && !out.hidden && W.place(towns, e.target.value, '');
    if (p && p.city && p.state === now[end].state && p.city.toLowerCase() === now[end].city.toLowerCase()) return;      // the same city, only written out by the list (city-fill.js)
    hide(); $('say').textContent = '';
    var k = e.target.id.replace(/^pc-/, ''); if ($(k + '-e')) fault(k, '');
    if (ENDS.indexOf(k) >= 0) { $(k + '-st').hidden = true; $(k + '-s').value = ''; }
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); var turn = form.turn = (form.turn || 0) + 1;
    if (table && lines && towns) { submit(); return; }
    $('say').textContent = 'Getting the limits\u2026'; ready = ready || load();
    ready.then(function () { if (turn === form.turn) submit(); }, function () { ready = null; if (turn === form.turn) { hide(); $('say').textContent = 'The limits did not load. Check your connection and press the button again.'; } });
  });

  // for portal-tool.js: what goes in the quote request
  window.EFGPermitCenter = { carry: function () {
    if (!now || out.hidden) return null;
    return { load: now.load, from: now.from.city + ', ' + now.from.state, to: now.to.city + ', ' + now.to.state, lines: ['Permit and oversize check, a first look', 'Likely path: ' + now.list.map(function (c) { return W.NAMES[c]; }).join(', '), now.res.truck.say].concat(now.res.states.map(function (r) {
      return r.name + ': ' + C.BADGE[r.verdict] + (r.escort ? r.escort.r === 'likely' ? ', escort likely' : ', escort to confirm' : '');
    })) };
  } };
})();
