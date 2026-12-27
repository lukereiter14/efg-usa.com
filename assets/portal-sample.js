/* The sample portal: made-up loads to look around in, or to show on a call. Everything in this file is made up. No name of a person or a company is in it.
 * It cannot reach anything: the page forbids every connection (Content-Security-Policy, connect-src 'none'), there is no sign-in here and no address of ours in this file.
 * What somebody asks for stays in this tab and is gone when the tab closes. The bar, the menu, Home and the list are drawn by portal-app.js and a load by load-page.js, the same files the real portal uses. */
(function () {
  'use strict';
  var view = document.getElementById('pt-view'), L = window.EFGLoad; if (!view || !L) return;
  var esc = L.esc, city = L.city;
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
    var f = { as_of: new Date().toISOString(), milestone: ORDER[n - 1], cancelled_at: null, steps: steps, late: o.late || null, quiet_since: o.quiet != null ? ago(o.quiet) : null, shown: o.shown, problem: false, night_ok: !!o.night, pickup: o.pickup, delivery: o.delivery,
      carrier: n >= 2 ? { name: 'Sample Carrier', usdot: '0000000', mc: '000000', vetted: true } : null, driver: n >= 3 && n < 7 && o.truck ? { truck: o.truck } : null, freight: o.pieces ? { pieces: o.pieces } : null, eta: o.eta || null, place: road && lastP ? { city: lastP.city, state: lastP.state, at: lastP.at, source: 'tracking' } : null, word: o.word ? { at: ago(o.word[0]), source: o.word[1] } : null,
      next: o.quiet != null ? 'check_truck' : ORDER[n] || 'none', may_ask: ['problem'] };
    if (n < 5) f.may_ask.push('pickup_date', 'pickup_place'); if (n < 6) f.may_ask.push('delivery_date', 'delivery_place', 'stops'); if (n >= 7) f.may_ask.push('rating');
    var hist = steps.filter(function (s) { return s.done && s.at; }).map(function (s) { return { at: s.at, key: s.key, source: s.source, noted: s.noted }; }).concat(places);
    ['pickup', 'delivery'].forEach(function (k) { var s = o[k]; if (s.how === 'appointment') hist.push({ at: s.said_at, key: 'appointment', source: s.source, stop: k, from: s.from, to: s.to }); });
    if (o.stops) { f.stops = o.stops; f.stops_total = o.stops.length; f.stops_done = o.stops.filter(function (s) { return s.status === 'done'; }).length; f.stops_mark = o.id;
      hist = hist.filter(function (h) { return !/^(at_pickup|picked_up|appointment)$/.test(h.key); });
      o.stops.forEach(function (s) { hist.push({ at: s.said_at, key: 'appointment', source: 'efg', stop: s.kind, n: s.n, stop_id: s.id, from: s.from, to: s.to }); if (s.came) hist.push({ at: s.came, key: 'at_pickup', source: s.source, n: s.n, stop_id: s.id }); if (s.status === 'done') hist.push({ at: s.at, key: 'picked_up', source: s.source, n: s.n, stop_id: s.id }); }); }
    return { id: o.id, status: L.stage(f.milestone), refs: L.refsOf(o.refs), origin: o.origin, dest: o.dest, equipment: o.equipment, facts: L.shown(f), history: hist, asks: [], papers: o.papers || [], night: o.night };
  }
  function set(from, to, said, who) { return { date: local(Date.parse(from)), from: from, to: to, how: 'appointment', said_at: ago(said), source: who }; }
  /* A stop of the load that has four of them. done, came: hours ago, when the truck was there and when it was finished. */
  function stop(n, kind, c, st, site, pieces, what, from, to, done, came) { return { id: 'sample-stop-' + n, n: n, kind: kind, city: c, state: st, site: site, day: local(Date.parse(from)), from: from, to: to, how: 'appointment', pieces: pieces, what: what, status: done ? 'done' : 'planned', at: done ? ago(done) : null, came: came ? ago(came) : null, source: done ? 'tracking' : null, said_at: ago(50) }; }
  function soon(h) { return new Date(Math.ceil((T0 + h * H) / H) * H).toISOString(); }      // on the hour
  function plan(days, said) { return { date: local(T0 + days * D), from: null, to: null, how: 'planned', said_at: ago(said), source: 'efg' }; }
  function place(c, s) { return { city: c, state: s }; }
  function po(n, b, more) { return [{ kind: 'po', value: n }].concat(b ? [{ kind: 'bol', value: b }] : [], more || []); }
  function no(kind, a) { return a.map(function (v) { return { kind: kind, value: v }; }); }
  /* A late load and a silent truck, both with the time EFG shared them: a real one shows only after that too. */
  var loads = [
    made({ id: 'SAMPLE-1', pieces: 6, refs: po('PO-10418', '', no('mark', ['B-12', 'B-13', 'B-14'])), origin: place('Grand Rapids', 'MI'), dest: place('Pittsburgh', 'PA'), equipment: 'Flatbed', times: [[3, 'efg']], pickup: plan(3, 3), delivery: plan(4, 3) }),
    made({ id: 'SAMPLE-2', pieces: 2, refs: po('PO-10397', '7730-52', no('container', ['SAMP-204417'])), origin: place('Cleveland', 'OH'), dest: place('Nashville', 'TN'), equipment: 'Step deck', times: [[50, 'efg'], [1.5, 'efg']], pickup: set(near(1, 8), near(1, 11), 26, 'efg'), delivery: set(near(2, 7), near(2, 14), 26, 'efg') }),
    made({ id: 'SAMPLE-3', night: true, truck: 'S-214', refs: po('PO-10382', '7730-48'), origin: place('Gary', 'IN'), dest: place('Tulsa', 'OK'), equipment: 'Flatbed', times: [[70, 'efg'], [52, 'efg'], [30, 'carrier'], [15, 'tracking'], [10, 'tracking']], pickup: set(ago(16), ago(12), 50, 'efg'), delivery: set(near(1, 12), near(1, 15), 50, 'efg'),
      stops: [stop(1, 'pickup', 'Gary', 'IN', 'North yard', 10, 'coils', ago(16), ago(12), 13.5, 15), stop(2, 'pickup', 'Champaign', 'IL', 'Plant 2', 6, 'plate', ago(11.5), ago(9.5), 10, 10.8), stop(3, 'delivery', 'Joplin', 'MO', 'South dock', 4, 'coils', near(1, 7), near(1, 9)), stop(4, 'delivery', 'Tulsa', 'OK', 'Main yard', 12, 'coils and plate', near(1, 12), near(1, 15))],
      places: [['Effingham', 'IL', 7.5], ['Saint Louis', 'MO', 4.2], ['Rolla', 'MO', 0.6]], eta: { at: near(1, 13), said_at: ago(0.6), source: 'tracking' }, word: [0.6, 'tracking'], papers: ['bol'] }),
    made({ id: 'SAMPLE-4', truck: 'S-118', pieces: 1, refs: po('45-0871', '7730-45', no('serial', ['SN-77120-4'])), origin: place('Toledo', 'OH'), dest: place('Atlanta', 'GA'), equipment: 'RGN', times: [[96, 'efg'], [74, 'efg'], [40, 'carrier'], [27, 'tracking'], [25, 'tracking']], pickup: set(ago(28), ago(24), 72, 'efg'), delivery: set(soon(1), soon(3), 72, 'efg'),
      places: [['Dayton', 'OH', 21], ['Lexington', 'KY', 9], ['Knoxville', 'TN', 1.1]], late: 'eta_late', shown: { late: ago(1) }, eta: { at: soon(7), said_at: ago(1.1), source: 'tracking' }, word: [1.1, 'tracking'], papers: ['bol'] }),
    made({ id: 'SAMPLE-5', origin: place('Indianapolis', 'IN'), dest: place('Charlotte', 'NC'), equipment: 'Conestoga', times: [[80, 'efg'], [60, 'efg'], [33, 'carrier'], [22, 'tracking'], [20, 'tracking']], pickup: set(ago(23), ago(19), 58, 'efg'), delivery: set(near(1, 8), near(1, 12), 58, 'efg'),
      places: [['Cincinnati', 'OH', 15], ['Corbin', 'KY', 8.5]], quiet: 8.5, shown: { quiet: ago(2) }, word: [8.5, 'tracking'], papers: [] }),
    made({ id: 'SAMPLE-6', refs: po('PO-10341', '7730-31'), origin: place('Detroit', 'MI'), dest: place('Louisville', 'KY'), equipment: 'Hotshot', times: [[150, 'efg'], [120, 'efg'], [98, 'carrier'], [76, 'tracking'], [75, 'tracking'], [54, 'tracking'], [53, 'carrier'], [50, 'efg']], pickup: set(ago(77), ago(73), 118, 'efg'), delivery: set(ago(56), ago(52), 118, 'efg'), papers: ['bol', 'pod', 'photo_pickup', 'photo_delivery'] })
  ];
  var SHOWN = [2, 1, 5, 0, 3, 4];      // the order in the list: a load on the road first, so the page that opens first has a map with a truck on it
  /* two asks already on file, so an open one and an answered one can be seen */
  loads[1].asks.push({ kind: 'change', what: 'delivery_date', wanted_on: local(T0 + 3 * D), was: loads[1].facts.delivery.date, note: 'Our dock is full that day.', at: ago(2), stands: 'open' });
  loads[2].asks.push({ kind: 'change', what: 'delivery_date', wanted_on: loads[2].facts.delivery.date, was: local(T0), note: null, at: ago(49), stands: 'confirmed', answered_at: ago(48), answer: 'Done. The new day is on the load.' });

  /* ---- sample papers: small PDFs made in the browser, each says SAMPLE */
  var PAPER = { bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', photo_pickup: 'Photo, at the pickup', photo_delivery: 'Photo, at the delivery' };
  function doc(l, k) { var p = /^photo_/.test(k) ? k.slice(6) : '', s = l.facts.steps.filter(function (x) { return x.key === (p === 'pickup' ? 'picked_up' : p ? 'delivered' : k === 'bol' ? 'picked_up' : 'pod'); })[0]; return { id: k, type: p ? 'securement_photo' : k, taken: p, name: PAPER[k], date: s.at || '', load: l }; }
  /* A gray card with words on it stands where a photo would be: no made-up photo is shown as a real one. */
  function card(words) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 960; c.height = 720; x.fillStyle = '#DCE3E6'; x.fillRect(0, 0, 960, 720); x.fillStyle = '#14263D'; x.textAlign = 'center'; x.font = '700 60px Overpass, Arial, sans-serif'; x.fillText('Sample photo', 480, 340); x.font = '400 40px Overpass, Arial, sans-serif'; x.fillText(words, 480, 410);
    return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
  }
  function open(d) {
    var l = d.load; if (d.taken) return card('At the ' + d.taken).then(function (b) { return { blob: b, name: l.id + '-photo-' + d.taken + '-sample.png' }; });
    return Promise.resolve({ blob: pdf(['SAMPLE', 'SAMPLE ' + d.name, 'Made in your browser. Not a real paper.', 'Load: ' + l.id, 'From ' + city(l.origin) + ' to ' + city(l.dest)]), name: l.id + '-' + d.id.toUpperCase() + '-sample.pdf' });
  }
  function docs(l) { var a = l.papers.map(function (k) { return doc(l, k); }); return (P ? window.EFGPapers.numbered(a) : a).sort(L.podFirst(function (d) { return d.type; })); }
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
    var rows = l.papers.slice().sort(L.podFirst(function (k) { return k; }));
    return L.paperwork(l, !rows.length ? '' : '<ul class="pt-docs">' + rows.map(function (k) { return '<li><span class="pt-dn"><b>' + PAPER[k] + '</b></span><button class="btn line pt-dl" type="button" data-doc="' + k + '">Download<span class="pt-sr"> sample ' + PAPER[k] + ' for ' + l.id + '</span></button></li>'; }).join('') + '</ul>', rows[0] === 'pod');
  }

  /* ---- screens */
  function one(l, message) {
    l.facts.as_of = new Date().toISOString();
    app.mount(L.page(l, { docs: papers(l), who: window.EFGApp.who('form') }), 'load', 'Load ' + l.id, !!message);
    [].forEach.call(view.querySelectorAll('.pt-dl'), function (b) {
      b.addEventListener('click', function () {
        var d = docs(l).filter(function (x) { return x.id === b.getAttribute('data-doc'); })[0];
        open(d).then(function (f) { var url = URL.createObjectURL(f.blob), a = document.createElement('a'); a.href = url; a.download = P ? P.fileName(d, l, f.name) : f.name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 5000); });
      });
    });
    L.bind(view, l, { next: function () { carried = { fields: L.again(l), load: l }; location.hash = '#/quotes/new'; }, back: function () { carried = { fields: L.again(l, true), load: l, back: true }; location.hash = '#/quotes/new'; }, map: 'assets/load-map-data.js?v=1', ask: function (q) { return Promise.resolve(keep(l, q)); }, again: function (t) { one(l, t ? 'Nothing was sent. On a real load this says: ' + t : ''); } });
    if (P) P.load(l, Promise.resolve(docs(l)));
    if (message) L.tell(view, message);
  }
  function keep(l, q) {      // the same rules a real request meets, kept in this tab only
    var was = /_date$/.test(q.what) ? l.facts[q.what.split('_')[0]].date : /_place$/.test(q.what) ? city(q.what === 'pickup_place' ? l.origin : l.dest) : null;
    if (q.on && q.on === was || q.city && (q.city + ', ' + q.state).toLowerCase() === was.toLowerCase()) return { ok: false, why: 'same' };
    if (q.kind === 'rating' && q.what === 'bad' && !q.note && l.asks.some(function (a) { return a.what === 'bad' && a.stands === 'open'; })) return { ok: true };      // said already: the comment stays
    // a newer day or town takes the place of the older one; a newer list of stops takes the place of the older list, words about a stop stay beside it; a "not good" with a comment waits until a "good" takes it back
    l.asks.forEach(function (a) {
      var gone = a.kind !== q.kind ? false : q.kind === 'change' ? a.what === q.what && (q.what !== 'stops' || !!q.stops && !!a.stops) : q.kind === 'rating' && (a.what === 'good' || !a.note || q.what === 'good');
      if (gone && (a.stands === 'open' || a.stands === 'noted')) a.stands = 'replaced';
    });
    l.asks.push({ kind: q.kind, what: q.what, wanted_on: q.on || null, city: q.city || null, state: q.state || null, note: q.note || null, stops: q.stops, was: was, at: new Date().toISOString(), stands: q.kind === 'rating' && q.what === 'good' ? 'noted' : 'open' });
    return { ok: true };
  }
  /* ---- tools: the same tools as in the real portal. What a tool hands over is shown here and goes nowhere. */
  var T = window.EFGTools, carried = null;
  /* What the quote request holds when it is opened by itself: a sample load and a sample sender. A tool puts its own numbers in instead. */
  var WHO = { name: 'Sample name', company: 'Sample Steel Supply', email: 'name@example.com' };
  var REQUEST = { pickup_city: 'Grand Rapids, MI', pickup_zip: '49503', delivery_city: 'Pittsburgh, PA', delivery_zip: '15201', pickup_date: local(T0 + 3 * D), trailer: 'Flatbed', commodity: 'Steel beams', pieces: '6', weight_lb: '38,200',
    length_ft: '40', width_ft: '1\' 4"', height_ft: '1\' 3"', tarps: 'No', description: 'Crane at the delivery, 7 AM to 2 PM.' };
  if (T) { T.aside(); window.addEventListener('pagehide', function () { tools.close(); T.back(); }); window.addEventListener('pageshow', function (e) { if (e.persisted) { T.aside(); app.route(); } }); }
  var tools = T && T.make({ sample: true, view: view, mount: function (h, name, title) { app.mount(h, name, title); }, carry: function (fields, tool) { carried = fields && { fields: fields, tool: tool }; if (location.hash === '#/quotes/new') app.route(); else location.hash = '#/quotes/new'; } });
  var M = window.EFGMore; if (M) M.inPage();      // a half-filled request waits in this page only
  function quote(rush, way) {
    var c = rush ? null : carried, box = document.createElement('div'); box.appendChild(document.getElementById('tpl-quote').content.cloneNode(true));
    app.mount(box.innerHTML, 'quote', rush ? 'The truck didn\u2019t show' : 'Request a quote');
    var f = document.getElementById('pt-qf'), all = c ? c.fields : REQUEST;
    if (!rush && window.EFGStops) window.EFGStops.mount(f);
    [WHO, all].forEach(function (o) { Object.keys(o).forEach(function (k) { var el = f.elements[k]; if (el) el.value = o[k]; }); });
    if (!rush && M) M.mount(f, { map: 'assets/load-map-data.js?v=1', loads: function () { return Promise.resolve(loads); } });
    if (!rush && all.stops && window.EFGStops) window.EFGStops.fill(f, all.stops, true);
    var card = view.querySelector('.pt-card'), done = view.querySelector('.pt-done');
    view.querySelector('.pt-lede').insertAdjacentHTML('afterend', window.EFGApp.who());
    if (way) card.insertAdjacentHTML('afterbegin', '<a class="more pt-back" href="#/quotes">Quotes</a>');
    f.addEventListener('submit', function (e) {      // nothing is sent: the page only shows what a customer sees next
      e.preventDefault(); if (!f.reportValidity() || !rush && M && M.hold(f)) return;
      var st = window.EFGStops ? window.EFGStops.words(f) : '', op = !rush && M ? M.words(f) : '';
      document.getElementById('pt-sum').textContent = (st ? st + '\n\n' : '') + (op ? op + '\n\n' : '') + [].filter.call(f.elements, function (x) { return x.name && x.value.trim() && !(st && /^(pickup|delivery)_/.test(x.name)); }).map(function (x) { return x.labels[0].firstChild.nodeValue.trim().replace('?', '') + ': ' + x.value.trim(); }).join('\n');
      if (!rush) {
        var x = {}; [].forEach.call(f.elements, function (el) { if (el.name && el.value.trim()) x[el.name] = el.value.trim(); });
        asked({ kind: c && c.quote ? 'reuse' : 'new', from_quote: c && c.quote ? c.quote.quote : null, pickup: x.pickup_city, delivery: x.delivery_city, pickup_on: x.pickup_date || null, freight: x.commodity || null, trailer: x.trailer, po: M ? M.get(f).po || '' : '', fields: x });
        view.querySelector('.pt-sum').insertAdjacentHTML('beforebegin', '<p class="pt-d-real qp-ref"><a class="btn" href="#/quotes">See the rate come back</a></p>');
        carried = null; if (M) M.sent(f);
      }
      app.say(window.EFGApp.received(card, 'real'));
    });
    done.querySelector('.again').addEventListener('click', function () { quote(rush, way); });
    if (rush) {
      view.querySelector('.label').textContent = 'Canceled truck'; view.querySelector('h2').textContent = 'The truck didn\u2019t show';
      done.querySelector('.pt-promise').remove(); done.querySelector('p.pt-d-real').textContent = 'It is marked as a canceled truck. He reads it himself, then contacts you to say whether we can cover it. No truck is booked yet, so keep your other options open.';
      view.querySelector('.pt-lede').textContent = 'Your name and a phone or email are enough. Add what you know about the load. This is a request, not a booking: keep your other options open until someone gives you a yes in writing.';
      ['pickup_city', 'delivery_city', 'trailer'].forEach(function (n) { var el = f.elements[n]; el.required = false; el.parentNode.querySelector('.req').remove(); });
      window.EFGDays(f.elements.pickup_date); view.querySelector('.tc-day').click();      // the truck was due today
    }
    if (c) f.insertAdjacentHTML('beforebegin', '<div class="pt-carried"><p><b>Filled in from ' + esc(c.load ? 'load ' + c.load.id + (c.back ? ', turned round' : '') : c.quote ? 'quote Q-' + c.quote.quote : 'Tools: ' + c.tool.name) + '.</b></p>' + (c.load ? '<a href="#/load/' + esc(c.load.id) + '">Go back to the load</a>' : c.quote ? '<a href="#/quotes/' + esc(c.quote.quote) + '">Go back to the quote</a>' : '<a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a>') + '</div>');
    if (!rush && M) M.wait(f, { carry: c, open: function () { carried = null; quote(false, way); } });
  }

  function account(at) {
    app.sections('Account', [
      ['who', 'Your sign-in', '<div class="pt-spec"><div class="row"><b>Company</b><span>' + WHO.company + '</span></div><div class="row"><b>Email</b><span>' + WHO.email + '</span></div></div>'],
      ['password', 'Change your password', '<p>You change your password here. In the sample there is none.</p>'],
      ['contact', 'Contact us', '<p>Our phone number is at the top of this page, and our email is at the bottom.</p>']
    ].concat(P ? [P.settings()] : [], [app.newsLink]), /^(contact|password|prints)$/.test(at) ? at : ''); if (P) P.bindSettings(at === 'prints');
  }

  /* ---- quotes: made-up ones in every state, and the office's side of it, kept in this page only. Every rate is a number with one digit over and over, so nobody reads it as a real one. */
  function on(d) { return local(T0 + d * D); }
  function quoteOf(n, stands, o, was) {      // was: the versions before it, newest first, each with what was different then
    var base = { made_on: on(-2), pickup_on: on(5), delivery_on: null, pieces: null, weight_lb: null, size: null, tarp: null, included: 'Truck, driver, straps and chains', valid_until: null, stands: stands, changes: [] }, k, now = {}, all;
    [base, o].forEach(function (x) { for (k in x) now[k] = x[k]; }); now.version = (was || []).length + 1; delete now.answer; all = [now];
    (was || []).forEach(function (w, i) { var up = all[i], v = {}, k2; for (k2 in up) v[k2] = up[k2]; for (k2 in w) v[k2] = w[k2]; v.version = up.version - 1; v.stands = 'replaced'; v.changes = []; up.changes = Object.keys(w).filter(function (y) { return y !== 'made_on'; }); all.push(v); });
    var a = o.answer && Object.assign({ version: now.version, note: null, reason: null, state: 'open', reply: null, at: ago(20) }, o.answer);
    return { quote: n, po: o.po, versions: all, answers: a ? [a] : [], stops: o.stops, pair: o.pair };
  }
  var QUOTES = [
    quoteOf(9012, 'open', { po: 'PO-10431', pickup: 'Gary, IN', delivery: 'Columbus, OH', pickup_on: on(4), delivery_on: on(5), trailer: 'Flatbed', freight: 'Steel coils', pieces: 10, weight_lb: 44000, tarp: 'Yes', total_cents: 222200, included: 'Truck, driver, chains, coil racks and tarps', valid_until: on(3), made_on: on(-1), stops: [{ city: 'Gary' }, { city: 'Toledo' }, { city: 'Columbus' }] }, [{ made_on: on(-3), total_cents: 333300, tarp: 'No', pickup_on: on(2) }]),
    quoteOf(9011, 'open', { po: 'PO-10428', pair: [9010], pickup: 'Toledo, OH', delivery: 'Kansas City, MO', trailer: 'Step deck', freight: 'Press frame', pieces: 1, weight_lb: 38200, size: '22 x 8.5 x 9.5 ft', total_cents: 555500, valid_until: on(6) }),
    quoteOf(9010, 'open', { po: 'PO-10428', pair: [9011], pickup: 'Toledo, OH', delivery: 'Kansas City, MO', trailer: 'RGN', freight: 'Press frame', pieces: 1, weight_lb: 38200, size: '22 x 8.5 x 9.5 ft', total_cents: 666600, valid_until: on(6) }),
    quoteOf(9009, 'open', { po: 'PO-10425', pickup: 'Grand Rapids, MI', delivery: 'Pittsburgh, PA', trailer: 'Flatbed', freight: 'Steel beams', pieces: 6, weight_lb: 38200, total_cents: 111100, valid_until: on(2), answer: { said: 'yes', at: ago(3) } }),
    quoteOf(9008, 'updating', { pickup: 'Cleveland, OH', delivery: 'Nashville, TN', trailer: 'Conestoga', freight: 'Machine parts', weight_lb: 21000, total_cents: 444400, valid_until: on(2) }),
    quoteOf(9007, 'expired', { po: 'PO-10390', pickup: 'Detroit, MI', delivery: 'Louisville, KY', trailer: 'Hotshot', freight: 'Steel plate', weight_lb: 9000, total_cents: 111100, made_on: on(-14), pickup_on: on(-6), valid_until: on(-7) }),
    quoteOf(9006, 'open', { pickup: 'Indianapolis, IN', delivery: 'Charlotte, NC', trailer: 'Flatbed', freight: 'Pipe', weight_lb: 40000, total_cents: 333300, made_on: on(-4), answer: { said: 'no', reason: 'timing', note: 'The job moved to spring.', state: 'seen', at: ago(50) } }),
    quoteOf(9005, 'refused', { pickup: 'Chicago, IL', delivery: 'Denver, CO', trailer: 'RGN', freight: 'Excavator', pieces: 1, weight_lb: 78000, total_cents: 777700, made_on: on(-9), pickup_on: on(3), valid_until: on(1), answer: { said: 'yes', state: 'cannot', at: ago(90), reply: 'The permit takes longer than that day allows. Ask again with a later pickup.', replied_at: ago(80) } }),
    quoteOf(9004, 'replaced', { pickup: 'Gary, IN', delivery: 'Tulsa, OK', trailer: 'Flatbed', freight: 'Steel coils', weight_lb: 45000, total_cents: 222200, made_on: on(-12), pickup_on: on(-5) }),
    quoteOf(9003, 'taken', { po: 'PO-10421', pickup: 'Fort Wayne, IN', delivery: 'Atlanta, GA', trailer: 'Step deck', freight: 'Transformer', pieces: 1, weight_lb: 41000, total_cents: 888800, made_on: on(-3), answer: { said: 'yes', state: 'taken', at: ago(26) } }),
    quoteOf(9002, 'won', { po: 'PO-10397', pickup: 'Cleveland, OH', delivery: 'Nashville, TN', trailer: 'Step deck', freight: 'Crated machine', pieces: 2, weight_lb: 26000, total_cents: 444400, made_on: on(-6), pickup_on: on(1), answer: { said: 'yes', state: 'taken', at: ago(60) } }),
    quoteOf(9001, 'closed', { pickup: 'Milwaukee, WI', delivery: 'Memphis, TN', trailer: 'Flatbed', freight: 'Lumber', weight_lb: 46000, total_cents: 222200, made_on: on(-40), pickup_on: on(-32), valid_until: on(-34) })
  ], ASKED = [{ ref: 'W-SAMPLE', kind: 'new', from_quote: null, quote: null, at: ago(2), state: 'working', pickup: 'Joliet, IL', delivery: 'Birmingham, AL', pickup_on: on(8), freight: 'Rebar', trailer: 'Flatbed', po: 'PO-10440' }], RATES = [333300, 444400, 555500, 666600];
  function top_(q) { var v = q.versions[0], o = { quote: q.quote, po: q.po, pair: q.pair, stops: q.stops, said: q.answers[0] || null }, k; for (k in v) o[k] = v[k]; return o; }
  function byNo(n) { return QUOTES.filter(function (q) { return q.quote === +n; })[0]; }
  /* The rate comes back a few seconds after the request: Luke's part is played by this page. */
  function back(r) {
    setTimeout(function () {
      if (r.state !== 'working') return; var old = r.from_quote && byNo(r.from_quote), was = old ? old.versions[0] : {}, f = r.fields || {}, n = QUOTES[0].quote + 1;
      QUOTES.unshift(quoteOf(n, 'open', { po: r.po || undefined, made_on: on(0), pickup: r.pickup, delivery: r.delivery, pickup_on: r.pickup_on, trailer: r.trailer, freight: r.freight, pieces: +f.pieces || (f.pieces ? null : was.pieces) || null, weight_lb: +String(f.weight_lb || '').replace(/\D/g, '') || (r.kind === 'update' ? was.weight_lb : null) || null, tarp: f.tarps || was.tarp || null, total_cents: RATES[n % RATES.length], valid_until: on(5) }));
      r.state = 'answered'; r.quote = n; quotes.fresh(); if (location.hash === '#/quotes' || location.hash === '#/home') { quotes.tell(location.hash === '#/quotes' ? 'A made-up rate came back on Q-' + n + '. In your own portal Luke types and sends each one.' : ''); app.route(); }
    }, 3500);
  }
  function asked(o) { var r = Object.assign({ ref: 'W-SAMPLE' + (ASKED.length + 1), kind: 'new', from_quote: null, quote: null, at: new Date().toISOString(), state: 'working' }, o); ASKED.unshift(r); quotes.fresh(); back(r); return r; }
  function ok(x) { return Promise.resolve(JSON.parse(JSON.stringify(x))); }
  var bench = { sample: true, view: view, company: function () { return WHO.company; }, form: function (rush, way) { quote(rush, way); }, restart: function () { location.hash = '#/home'; location.reload(); },
    again: function (q, fields) { carried = { fields: fields, quote: q }; location.hash = '#/quotes/new'; },
    source: {
      quotes: function (w) {
        if (w.quote) { var one_ = byNo(w.quote), t = one_ && top_(one_); if (t) { t.versions = one_.versions; t.answers = one_.answers; } return ok({ on: true, day: on(0), more: false, quotes: t ? [t] : [] }); }
        var words = String(w.find || '').toLowerCase().split(/[\s,]+/).filter(Boolean); return ok({ on: true, day: on(0), more: false, quotes: QUOTES.map(top_).filter(function (q) { var in_ = ['q-' + q.quote, q.pickup, q.delivery, q.freight, q.trailer].join(' ').toLowerCase(); return words.every(function (x) { return in_.indexOf(x) >= 0; }); }) });
      },
      requests: function () { return ok({ on: true, requests: ASKED }); },
      say: function (w) {
        var q = byNo(w.quote), v = q && q.versions[0]; if (!v || v.version !== w.version || !(v.stands === 'open' || w.said === 'no' && v.stands === 'expired')) return ok({ ok: false, why: v && v.version !== w.version ? 'replaced' : 'closed' });
        q.answers.unshift({ said: w.said, reason: w.reason || null, note: w.note || null, version: v.version, at: new Date().toISOString(), state: 'open', reply: null }); return ok({ ok: true });
      },
      ask: function (w) {
        var q = byNo(w.quote), v = q && q.versions[0]; if (!v) return ok({ ok: false, why: 'shape' });
        var had = ASKED.filter(function (r) { return r.kind === 'update' && r.from_quote === w.quote && r.state === 'working'; })[0]; if (had) return ok({ ok: true, same: true, pickup_on: had.pickup_on, ref: had.ref });
        return ok({ ok: true, ref: asked({ kind: 'update', from_quote: w.quote, pickup: v.pickup, delivery: v.delivery, pickup_on: w.on || v.pickup_on, freight: v.freight, trailer: v.trailer, po: q.po }).ref });
      }
    } }, quotes = window.EFGQuotes.make(bench);

  /* ---- the frame: the same bar, menu, Home and list as the real portal, with the loads above */
  /* papers and prints: what is set or pasted here stays in this page and is gone when it closes */
  var hand = { sample: true, view: view, papers: function (l) { return Promise.resolve(docs(l)); }, open: open, every: function () { return Promise.resolve(SHOWN.map(function (i) { return { load: loads[i], docs: docs(loads[i]) }; })); } }, P = window.EFGPapers && (window.EFGPapers.inPage(), window.EFGPapers.make(hand));
  var app = window.EFGApp.make({
    papers: P, title: 'Sample: ', contact: 'at the number at the top',
    source: { loads: function () { return Promise.resolve({ loads: SHOWN.map(function (i) { return loads[i]; }), answered: true, linked: true }); }, quotes: function () { return quotes.load(); }, again: function () { quotes.fresh(); } },
    leave: function (to) { if (tools && to !== 'tools') tools.hide(); },
    screens: {
      load: function (id, print) { var l = loads.filter(function (x) { return x.id === id; })[0]; if (l && P && P.has(print)) P.screen(print, l); else if (l) one(l); else location.replace('#/loads'); },
      quotes: function (parts) { quotes.route(parts); },
      tools: T && function () { tools.route(location.hash); },
      account: function (parts) { account(parts[1] || parts[0]); }
    }
  });
  hand.app = bench.app = app;
  if (P) P.seed(loads[2], { s: 'dispatched', sd: 0, e: '', papers: [] }, T0 - 26 * H);      // as if somebody looked at this one yesterday, so the marks can be seen
  app.person({ companies: [{ id: 'sample', name: WHO.company }], email: WHO.email });
  app.quietFirst(); app.route();      // the first screen leaves the focus where the page starts
})();
