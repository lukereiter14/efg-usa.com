/* The sample portal: made-up loads to look around in, or to show on a call. Everything in this file is made up. No name of a person or a company is in it.
 * It cannot reach anything: the page forbids every connection (Content-Security-Policy, connect-src 'none'), there is no sign-in here and no address of ours in this file.
 * What somebody asks for stays in this tab and is gone when the tab closes. The load page is drawn by load-page.js, the same file the real portal uses. */
(function () {
  'use strict';
  var view = document.getElementById('pt-view'), L = window.EFGLoad; if (!view || !L) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var T0 = Date.now(), H = 36e5, D = 24 * H;
  function ago(h) { return new Date(T0 - h * H).toISOString(); }
  function local(ms) { return new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); }
  function near(days, hour) {      // that hour, Central time, on the day so many days from now
    var d = local(T0 + days * D), t = Date.parse(d + 'T' + ('0' + hour).slice(-2) + ':00:00Z'), off = +new Date(t).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' });
    return new Date(t + ((hour - off + 24) % 24) * H).toISOString();
  }
  var ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
  /* times: hours ago of each step that is done, in order, with who said it. */
  function made(o) {
    var steps = ORDER.map(function (k, i) { var t = o.times[i]; return { key: k, done: !!t, at: t && t[0] != null ? ago(t[0]) : null, source: t ? t[1] : null, noted: !!(t && t[2]) }; });
    var n = o.times.length, road = n >= 5 && n < 7, places = (o.places || []).map(function (p) { return { at: ago(p[2]), key: 'place', source: 'tracking', city: p[0], state: p[1] }; }), lastP = places[places.length - 1];
    var f = { as_of: new Date().toISOString(), milestone: ORDER[n - 1], cancelled_at: null, steps: steps, late: o.late || null, quiet_since: o.quiet != null ? ago(o.quiet) : null, problem: false, pickup: o.pickup, delivery: o.delivery,
      eta: o.eta || null, place: road && lastP ? { city: lastP.city, state: lastP.state, at: lastP.at, source: 'tracking' } : null, word: o.word ? { at: ago(o.word[0]), source: o.word[1] } : null,
      next: o.quiet != null ? 'check_truck' : ORDER[n] || 'none', may_ask: ['problem'] };
    if (n < 5) f.may_ask.push('pickup_date', 'pickup_place'); if (n < 6) f.may_ask.push('delivery_date', 'delivery_place', 'stops'); if (n >= 7) f.may_ask.push('rating');
    var hist = steps.filter(function (s) { return s.done && s.at; }).map(function (s) { return { at: s.at, key: s.key, source: s.source, noted: s.noted }; }).concat(places);
    ['pickup', 'delivery'].forEach(function (k) { var s = o[k]; if (s.how === 'appointment') hist.push({ at: s.said_at, key: 'appointment', source: s.source, stop: k, from: s.from, to: s.to }); });
    return { id: o.id, origin: o.origin, dest: o.dest, equipment: o.equipment, facts: f, history: hist, asks: [], papers: o.papers || [] };
  }
  function set(from, to, said, who) { return { date: local(Date.parse(from)), from: from, to: to, how: 'appointment', said_at: ago(said), source: who }; }
  function plan(days, said) { return { date: local(T0 + days * D), from: null, to: null, how: 'planned', said_at: ago(said), source: 'efg' }; }
  function place(c, s) { return { city: c, state: s }; }
  var loads = [
    made({ id: 'SAMPLE-1', origin: place('Grand Rapids', 'MI'), dest: place('Pittsburgh', 'PA'), equipment: 'Flatbed', times: [[3, 'efg']], pickup: plan(3, 3), delivery: plan(4, 3) }),
    made({ id: 'SAMPLE-2', origin: place('Cleveland', 'OH'), dest: place('Nashville', 'TN'), equipment: 'Step deck', times: [[50, 'efg'], [27, 'efg'], [20, 'carrier']], pickup: set(near(1, 8), near(1, 11), 26, 'efg'), delivery: set(near(2, 7), near(2, 14), 26, 'efg') }),
    made({ id: 'SAMPLE-3', origin: place('Gary', 'IN'), dest: place('Tulsa', 'OK'), equipment: 'Flatbed', times: [[70, 'efg'], [52, 'efg'], [30, 'carrier'], [15, 'tracking'], [13.5, 'tracking']], pickup: set(ago(16), ago(12), 50, 'efg'), delivery: set(near(1, 8), near(1, 15), 50, 'efg'),
      places: [['Champaign', 'IL', 10], ['Effingham', 'IL', 7.5], ['Saint Louis', 'MO', 4.2], ['Rolla', 'MO', 0.6]], eta: { at: near(1, 9), said_at: ago(0.6), source: 'tracking' }, word: [0.6, 'tracking'], papers: ['bol'] }),
    made({ id: 'SAMPLE-4', origin: place('Toledo', 'OH'), dest: place('Atlanta', 'GA'), equipment: 'RGN', times: [[96, 'efg'], [74, 'efg'], [40, 'carrier'], [27, 'tracking'], [25, 'tracking']], pickup: set(ago(28), ago(24), 72, 'efg'), delivery: set(new Date(T0 + 1 * H).toISOString(), new Date(T0 + 3 * H).toISOString(), 72, 'efg'),
      places: [['Dayton', 'OH', 21], ['Lexington', 'KY', 9], ['Knoxville', 'TN', 1.1]], late: 'eta_late', eta: { at: new Date(T0 + 7 * H).toISOString(), said_at: ago(1.1), source: 'tracking' }, word: [1.1, 'tracking'], papers: ['bol'] }),
    made({ id: 'SAMPLE-5', origin: place('Indianapolis', 'IN'), dest: place('Charlotte', 'NC'), equipment: 'Conestoga', times: [[80, 'efg'], [60, 'efg'], [33, 'carrier'], [22, 'tracking'], [20, 'tracking']], pickup: set(ago(23), ago(19), 58, 'efg'), delivery: set(near(1, 8), near(1, 12), 58, 'efg'),
      places: [['Cincinnati', 'OH', 15], ['Corbin', 'KY', 8.5]], quiet: 8.5, word: [8.5, 'tracking'], papers: ['bol'] }),
    made({ id: 'SAMPLE-6', origin: place('Detroit', 'MI'), dest: place('Louisville', 'KY'), equipment: 'Hotshot', times: [[150, 'efg'], [120, 'efg'], [98, 'carrier'], [76, 'tracking'], [75, 'tracking'], [54, 'tracking'], [53, 'carrier'], [50, 'efg']], pickup: set(ago(77), ago(73), 118, 'efg'), delivery: set(ago(56), ago(52), 118, 'efg'), papers: ['bol', 'pod'] })
  ];
  var SHOWN = [2, 1, 5, 0, 3, 4];      // the order in the list: a load on the road first, so the page that opens first has a map with a truck on it
  /* two asks already on file, so an open one and an answered one can be seen */
  loads[1].asks.push({ kind: 'change', what: 'delivery_date', wanted_on: local(T0 + 3 * D), was: loads[1].facts.delivery.date, note: 'Our dock is full that day.', at: ago(2), stands: 'open' });
  loads[2].asks.push({ kind: 'change', what: 'delivery_date', wanted_on: loads[2].facts.delivery.date, was: local(T0), note: null, at: ago(49), stands: 'confirmed', answered_at: ago(48), answer: 'Done. The new day is on the load.' });

  /* ---- sample papers: small PDFs made in the browser, each says SAMPLE */
  var PAPER = { bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)' };
  function pdf(lines) {
    function pe(s) { return String(s).replace(/[^\x20-\x7E]/g, '?').replace(/([\\()])/g, '\\$1'); }
    var y = 740, b = 'BT /F2 26 Tf 54 ' + y + ' Td (' + pe(lines[0]) + ') Tj ET\n', i; for (i = 1; i < lines.length; i++) { y -= 26; b += 'BT /F1 12 Tf 54 ' + y + ' Td (' + pe(lines[i]) + ') Tj ET\n'; }
    var objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R>>>>>>', '<</Length ' + b.length + '>>\nstream\n' + b + 'endstream',
      '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>'], out = '%PDF-1.4\n', off = [];
    objs.forEach(function (o, n) { off.push(out.length); out += (n + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var x = out.length; out += 'xref\n0 7\n0000000000 65535 f \n' + off.map(function (n) { return ('0000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size 7/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF\n';
    return new Blob([out], { type: 'application/pdf' });
  }
  function papers(l) {
    if (!l.papers.length) return '';
    return '<ul class="pt-docs">' + l.papers.map(function (k) { return '<li><span class="pt-dn"><b>' + PAPER[k] + '</b></span><button class="btn line pt-dl" type="button" data-doc="' + k + '">Download<span class="pt-sr"> sample ' + PAPER[k] + ' for ' + l.id + '</span></button></li>'; }).join('') + '</ul>';
  }

  /* ---- screens */
  function mount(h, name, title, quiet) {
    view.innerHTML = h; view.setAttribute('data-view', name); document.title = 'Sample: ' + title + ' | Engineered Freight Group';
    var top = document.getElementById('portal').getBoundingClientRect().top; if (!quiet && (top < 0 || top > window.innerHeight * .6)) document.getElementById('portal').scrollIntoView({ block: 'start' });
    var f = view.querySelector('[data-focus]'); if (f && !quiet) f.focus({ preventScroll: true });
  }
  function city(p) { return p.city + ', ' + p.state; }
  function list(first) {
    mount('<div class="pt-card pt-wide"><div class="label">Loads</div><h2 data-focus tabindex="-1">Your loads</h2><p class="pt-count">' + loads.length + ' sample loads</p><ul class="pt-loads sp-loads" id="pt-list">' + SHOWN.map(function (i) {
      var l = loads[i];
      l.facts.waiting = l.asks.filter(function (a) { return a.kind === 'change' && a.stands === 'open'; }).length;
      return '<li><a class="pt-load" href="#/load/' + l.id + '"><span class="pt-lid">' + l.id + '</span>' + L.chip(l) + '<span class="pt-route">' + esc(city(l.origin)) + ' <i>to</i> ' + esc(city(l.dest)) + '</span><span class="pt-meta">' + esc(l.equipment) + '</span>' + L.card(l) + '</a></li>';
    }).join('') + '</ul></div>', 'loads', 'your loads', first);
  }
  function one(l, message) {
    l.facts.as_of = new Date().toISOString();
    mount(L.page(l, { docs: papers(l) }), 'load', 'load ' + l.id, !!message);
    [].forEach.call(view.querySelectorAll('.pt-dl'), function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-doc'), url = URL.createObjectURL(pdf(['SAMPLE', 'SAMPLE ' + PAPER[k], 'Made in your browser. Not a real paper.', 'Load: ' + l.id, 'From ' + city(l.origin) + ' to ' + city(l.dest)])), a = document.createElement('a');
        a.href = url; a.download = l.id + '-' + k.toUpperCase() + '-sample.pdf'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      });
    });
    L.bind(view, l, { map: 'assets/load-map-data.js?v=1', ask: function (q) { return Promise.resolve(keep(l, q)); }, again: function (t) { one(l, t ? 'Nothing was sent. On a real load this says: ' + t : ''); } });
    if (message) L.tell(view, message);
  }
  function keep(l, q) {      // the same rules a real request meets, kept in this tab only
    var was = /_date$/.test(q.what) ? l.facts[q.what.split('_')[0]].date : /_place$/.test(q.what) ? city(q.what === 'pickup_place' ? l.origin : l.dest) : null;
    if (q.on && q.on === was || q.city && (q.city + ', ' + q.state).toLowerCase() === was.toLowerCase()) return { ok: false, why: 'same' };
    if (q.kind === 'rating' && q.what === 'bad' && !q.note && l.asks.some(function (a) { return a.what === 'bad' && a.stands === 'open'; })) return { ok: true };      // said already: the comment stays
    // a newer day or town takes the place of the older one; two stop requests are two; a "not good" with a comment waits until a "good" takes it back
    l.asks.forEach(function (a) {
      var gone = a.kind !== q.kind ? false : q.kind === 'change' ? q.what !== 'stops' && a.what === q.what : q.kind === 'rating' && (a.what === 'good' || !a.note || q.what === 'good');
      if (gone && (a.stands === 'open' || a.stands === 'noted')) a.stands = 'replaced';
    });
    l.asks.push({ kind: q.kind, what: q.what, wanted_on: q.on || null, city: q.city || null, state: q.state || null, note: q.note || null, was: was, at: new Date().toISOString(), stands: q.kind === 'rating' && q.what === 'good' ? 'noted' : 'open' });
    return { ok: true };
  }
  /* ---- tools: the same tools as in the real portal. What a tool hands over is shown here and goes nowhere. */
  var T = window.EFGTools, nav = document.getElementById('pt-nav'), carried = null;
  /* What the quote request holds when it is opened by itself: a sample load and a sample sender. A tool puts its own numbers in instead. */
  var WHO = { name: 'Sample name', company: 'Sample company', email: 'name@example.com' };
  var REQUEST = { pickup_city: 'Grand Rapids, MI', pickup_zip: '49503', delivery_city: 'Pittsburgh, PA', delivery_zip: '15201', pickup_date: local(T0 + 3 * D), trailer: 'Flatbed', commodity: 'Steel beams', pieces: '6', weight_lb: '38,200',
    length_ft: '40', width_ft: '1\' 4"', height_ft: '1\' 3"', tarps: 'No', description: 'Crane at the delivery, 7 AM to 2 PM.' };
  if (T) { T.aside(); window.addEventListener('pagehide', function () { tools.close(); T.back(); }); window.addEventListener('pageshow', function (e) { if (e.persisted) { T.aside(); route(); } }); }
  var tools = T && T.make({ sample: true, view: view, mount: function (h, name, title) { mount(h, name, title); }, carry: function (fields, tool) { carried = fields && { fields: fields, tool: tool }; if (location.hash === '#/quote') route(); else location.hash = '#/quote'; } });
  function quote(rush) {
    var c = rush ? null : carried, box = document.createElement('div'); box.appendChild(document.getElementById('tpl-quote').content.cloneNode(true));
    mount(box.innerHTML, 'quote', 'quote request');
    var f = document.getElementById('pt-qf'), all = c ? c.fields : REQUEST;
    [WHO, all].forEach(function (o) { Object.keys(o).forEach(function (k) { var el = f.elements[k]; if (el) el.value = o[k]; }); });
    f.addEventListener('submit', function (e) { e.preventDefault(); });      // sending is off: the button is too
    if (rush) {      // the same changes rushLook makes in portal.js
      view.querySelector('.label').textContent = 'Canceled truck'; view.querySelector('h2').textContent = 'The truck didn\u2019t show';
      view.querySelector('.pt-lede').textContent = 'Your name and a phone or email are enough. Add what you know about the load. This is a request, not a booking: keep your other options open until someone gives you a yes in writing.';
      ['pickup_city', 'delivery_city'].forEach(function (n) { var el = f.elements[n]; el.required = false; el.parentNode.querySelector('.req').remove(); });
      window.EFGDays(f.elements.pickup_date); view.querySelector('.tc-day').click();      // the truck was due today
    }
    if (c) f.insertAdjacentHTML('beforebegin', '<div class="pt-carried"><p><b>Filled in from Tools: ' + esc(c.tool.name) + '.</b></p><a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a></div>');
  }

  function route(first) {
    var v = /^#\/(tools|quote)(?=\/|$)/.exec(location.hash); v = tools && v ? v[1] : '';
    [].forEach.call(nav.children, function (a) { if (a.getAttribute('data-v') === (v || 'loads')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    if (tools && v !== 'tools') tools.hide();
    if (v === 'tools') { tools.route(location.hash); return; }
    if (v === 'quote') { quote(location.hash === '#/quote/rush'); return; }
    var m = /^#\/load\/(SAMPLE-\d)$/.exec(location.hash), l = m && loads.filter(function (x) { return x.id === m[1]; })[0];
    if (l) one(l); else list(first === true);
  }
  window.addEventListener('hashchange', function () { route(); }); route(true);
})();
