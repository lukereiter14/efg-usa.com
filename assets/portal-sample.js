/* The sample portal: made-up loads to look around in, or to show on a call. Everything in this file is made up. No name of a person or a company is in it.
 * It cannot reach anything: the page forbids every connection (Content-Security-Policy, connect-src 'none'), there is no sign-in here and no address of ours in this file.
 * What somebody asks for stays in this tab and is gone when the tab closes. The bar, the menu and the list are drawn by portal-app.js, a load by load-page.js, the request, a quote and the messages by portal-front.js: the same files the real portal uses.
 * What is shown here is what a signed-in customer gets. What the office does not send is not here: no load with many stops, no "moving tonight", no serial, container or mark numbers, no "before and after".
 * Every day in it is a working day with dock hours, also when the visitor comes on a weekend or a holiday. */
(function () {
  'use strict';
  var view = document.getElementById('pt-view'), L = window.EFGLoad, F = window.EFGFront; if (!view || !L || !F) return;
  var esc = L.esc, city = L.city;
  var T0 = Date.now(), H = 36e5, D = 24 * H;
  /* ---- the working days: no weekend and no federal holiday, nor the day such a holiday is kept on */
  function nth(y, m, wd, n) { var d = new Date(Date.UTC(y, m, 1)), first = 1 + (wd - d.getUTCDay() + 7) % 7; return n > 0 ? first + (n - 1) * 7 : (function () { var last = new Date(Date.UTC(y, m + 1, 0)); return last.getUTCDate() - (last.getUTCDay() - wd + 7) % 7; })(); }
  function off(iso) {
    var y = +iso.slice(0, 4), all = [[0, nth(y, 0, 1, 3)], [1, nth(y, 1, 1, 3)], [4, nth(y, 4, 1, 0)], [8, nth(y, 8, 1, 1)], [9, nth(y, 9, 1, 2)], [10, nth(y, 10, 4, 4)]].map(function (a) { return Date.UTC(y, a[0], a[1]); });
    [[y, 0, 1], [y + 1, 0, 1], [y, 5, 19], [y, 6, 4], [y, 10, 11], [y, 11, 25]].forEach(function (a) { var t = Date.UTC(a[0], a[1], a[2]), w = new Date(t).getUTCDay(); all.push(t, w === 6 ? t - D : w === 0 ? t + D : t); });
    var me = Date.parse(iso + 'T00:00:00Z'), wd = new Date(me).getUTCDay(); return wd === 0 || wd === 6 || all.indexOf(me) >= 0;
  }
  function step(iso, n) { var t = Date.parse(iso + 'T00:00:00Z'), s = n < 0 ? -1 : 1; for (n = Math.abs(n); n > 0;) { t += s * D; if (!off(new Date(t).toISOString().slice(0, 10))) n--; } return new Date(t).toISOString().slice(0, 10); }
  function local(ms) { return new Date(ms).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); }
  function clock(ms) { return new Date(ms).toLocaleTimeString('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit' }); }
  function time(iso, hm) {      // that hour, Central time, on that day
    var t = Date.parse(iso + 'T' + hm + ':00Z'), c = clock(t).split(':'), d = +hm.slice(0, 2) - +c[0]; return new Date(t + ((d + 24) % 24) * H).toISOString();
  }
  /* The last working moment: now, or late in the last working day when it is night or a day off. The day it falls on is "today" of every load here. */
  var DAY = local(T0), NOW = T0; if (off(DAY) || clock(T0) < '08:00' || clock(T0) >= '18:00') { DAY = off(DAY) || clock(T0) < '08:00' ? step(DAY, -1) : DAY; NOW = Date.parse(time(DAY, '16:40')); }
  function on(n, hm) { return time(n ? step(DAY, n) : DAY, hm); }      // n working days from that day
  function back(min) { return new Date(NOW - min * 6e4).toISOString(); }
  var ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
  /* times: the time of each step that is done, in order, with who said it. */
  function made(o) {
    var steps = ORDER.map(function (k, i) { var t = o.times[i]; return { key: k, done: !!t, at: t ? t[0] : null, source: t ? t[1] : null, noted: false }; });
    var n = o.times.length, road = n >= 5 && n < 7, places = (o.places || []).map(function (p) { return { at: p[2], key: 'place', source: 'tracking', city: p[0], state: p[1] }; }), lastP = places[places.length - 1];
    var f = { as_of: new Date(NOW).toISOString(), milestone: ORDER[n - 1], cancelled_at: null, steps: steps, late: o.late || null, shown: o.shown, plan: o.plan, problem: false, pickup: o.pickup, delivery: o.delivery,
      carrier: n >= 2 ? { name: 'Sample Carrier', usdot: '0000000', mc: '000000', vetted: true } : null, driver: n >= 3 && n < 7 && o.truck ? { truck: o.truck } : null, freight: o.freight, eta: o.eta || null, place: road && lastP ? { city: lastP.city, state: lastP.state, at: lastP.at, source: 'tracking' } : null, word: null,
      next: ORDER[n] || 'none', may_ask: ['problem'] };
    if (n < 5) f.may_ask.push('pickup_date', 'pickup_place'); if (n < 6) f.may_ask.push('delivery_date', 'delivery_place', 'stops'); if (n >= 7) f.may_ask.push('rating');
    var hist = steps.filter(function (s) { return s.done && s.at; }).map(function (s) { return { at: s.at, key: s.key, source: s.source, noted: s.noted }; }).concat(places);
    ['pickup', 'delivery'].forEach(function (k) { var s = o[k]; if (s.how === 'appointment') hist.push({ at: s.said_at, key: 'appointment', source: s.source, stop: k, from: s.from, to: s.to }); });
    if (o.stops) {      // more than two stops: each one with its own time, as our office sends them
      f.stops = o.stops; f.stops_total = o.stops.length; f.stops_done = o.stops.filter(function (s) { return s.status === 'done'; }).length; f.stops_mark = o.id;
      hist = hist.filter(function (h) { return !/^(at_pickup|picked_up|appointment)$/.test(h.key); });
      o.stops.forEach(function (s) { hist.push({ at: s.said_at, key: 'appointment', source: 'efg', stop: s.kind, n: s.n, stop_id: s.id, from: s.from, to: s.to }); if (s.came) hist.push({ at: s.came, key: 'at_pickup', source: s.source, n: s.n, stop_id: s.id }); if (s.status === 'done') hist.push({ at: s.at, key: 'picked_up', source: s.source, n: s.n, stop_id: s.id }); });
    }
    return { id: o.id, status: L.stage(f.milestone), refs: L.refsOf(o.refs), origin: o.origin, dest: o.dest, equipment: o.equipment, commodity: o.freight.what, pieces: o.freight.pieces, weightLb: o.freight.weight_lb, facts: L.shown(f), history: hist, asks: [], papers: o.papers || [] };
  }
  function set(n, from, to, said) { return { date: local(Date.parse(on(n, from))), from: on(n, from), to: on(n, to), how: 'appointment', said_at: said, source: 'efg' }; }
  /* One stop. came, done: when the truck got there and when it was finished. */
  function stop(n, kind, c, st, site, pieces, what, day, from, to, came, done) { var x = set(day, from, to, on(-3, '09:30')); return { id: 'sample-stop-' + n, n: n, kind: kind, city: c, state: st, site: site, day: x.date, from: x.from, to: x.to, how: 'appointment', pieces: pieces, what: what, status: done ? 'done' : 'planned', at: done || null, came: came || null, source: done ? 'tracking' : null, said_at: x.said_at }; }
  function plan(n, said) { return { date: step(DAY, n), from: null, to: null, how: 'planned', said_at: said, source: 'efg' }; }
  function place(c, s) { return { city: c, state: s }; }
  function po(n, b) { return [{ kind: 'po', value: n }].concat(b ? [{ kind: 'bol', value: b }] : []); }
  var EFG = 'efg', CAR = 'carrier', TRK = 'tracking';
  /* A clean load on the road, one with its truck to check, a delivered one with its POD, one with four stops, one that ran late and is handled, and one that is just booked. The late one has the time EFG shared it: a real one shows only after that too. */
  var loads = [
    made({ id: 'SAMPLE-3', truck: 'S-214', refs: po('PO-10382', '7730-48'), origin: place('Gary', 'IN'), dest: place('Tulsa', 'OK'), equipment: 'Flatbed', freight: { what: 'steel coils', pieces: 3, weight_lb: 44000 }, times: [[on(-3, '09:10'), EFG], [on(-2, '10:20'), EFG], [on(-2, '15:05'), CAR], [on(-1, '08:12'), TRK], [on(-1, '09:40'), TRK]], pickup: set(-1, '08:00', '11:00', on(-3, '09:30')), delivery: set(1, '08:00', '11:00', on(-3, '09:30')),
      places: [['Effingham', 'IL', on(-1, '14:30')], ['Rolla', 'MO', back(35)]], eta: { at: on(1, '09:30'), said_at: back(35), source: TRK }, papers: ['bol'] }),
    made({ id: 'SAMPLE-2', truck: 'S-207', refs: po('PO-10397'), origin: place('Cleveland', 'OH'), dest: place('Nashville', 'TN'), equipment: 'Step deck', freight: { what: 'machinery', pieces: 2, weight_lb: 31500 }, times: [[on(-2, '11:15'), EFG], [on(-1, '13:40'), EFG], [on(-1, '15:10'), CAR]], pickup: set(1, '08:00', '11:00', on(-2, '11:30')), delivery: set(2, '08:00', '12:00', on(-2, '11:30')) }),
    made({ id: 'SAMPLE-1', refs: po('PO-10418'), origin: place('Grand Rapids', 'MI'), dest: place('Pittsburgh', 'PA'), equipment: 'Flatbed', freight: { what: 'steel beams', pieces: 6, weight_lb: 38200 }, times: [[on(-1, '10:05'), EFG]], pickup: plan(3, on(-1, '10:05')), delivery: plan(4, on(-1, '10:05')) }),
    made({ id: 'SAMPLE-5', truck: 'S-231', refs: po('PO-10405', '7730-52'), origin: place('Milwaukee', 'WI'), dest: place('Louisville', 'KY'), equipment: 'Flatbed', freight: { what: 'steel plate and angle', pieces: 14, weight_lb: 39600 }, times: [[on(-3, '08:40'), EFG], [on(-2, '09:50'), EFG], [on(-2, '14:20'), CAR], [on(-1, '08:05'), TRK], [on(-1, '13:20'), TRK]], pickup: set(-1, '08:00', '11:00', on(-3, '09:30')), delivery: set(1, '13:00', '15:00', on(-3, '09:30')),
      stops: [stop(1, 'pickup', 'Milwaukee', 'WI', 'North yard', 8, 'plate', -1, '08:00', '10:00', on(-1, '08:05'), on(-1, '09:10')), stop(2, 'pickup', 'Joliet', 'IL', 'Plant 2', 6, 'angle', -1, '12:00', '14:00', on(-1, '12:25'), on(-1, '13:20')), stop(3, 'delivery', 'Indianapolis', 'IN', 'South dock', 6, 'angle', 1, '08:00', '10:00'), stop(4, 'delivery', 'Louisville', 'KY', 'Main yard', 8, 'plate', 1, '13:00', '15:00')],
      places: [['Lafayette', 'IN', back(40)]], papers: ['bol'] }),
    made({ id: 'SAMPLE-6', refs: po('PO-10341', '7730-31'), origin: place('Detroit', 'MI'), dest: place('Louisville', 'KY'), equipment: 'Flatbed', freight: { what: 'crated machine parts', pieces: 4, weight_lb: 12600 }, times: [[on(-5, '09:20'), EFG], [on(-4, '10:45'), EFG], [on(-4, '14:10'), CAR], [on(-3, '08:20'), TRK], [on(-3, '09:15'), TRK], [on(-2, '09:05'), TRK], [on(-2, '10:10'), CAR], [on(-2, '13:30'), EFG]], pickup: set(-3, '08:00', '11:00', on(-5, '09:30')), delivery: set(-2, '08:00', '12:00', on(-5, '09:30')), papers: ['bol', 'pod', 'photo_1', 'photo_2'] }),
    made({ id: 'SAMPLE-4', truck: 'S-118', refs: po('45-0871', '7730-45'), origin: place('Toledo', 'OH'), dest: place('Atlanta', 'GA'), equipment: 'RGN', freight: { what: 'a wheel loader', pieces: 1, weight_lb: 41800 }, times: [[on(-4, '08:50'), EFG], [on(-3, '11:20'), EFG], [on(-3, '14:35'), CAR], [on(-1, '08:25'), TRK], [on(-1, '10:05'), TRK]], pickup: set(-1, '08:00', '11:00', on(-4, '09:00')), delivery: set(1, '09:00', '11:00', back(45)),      // the new appointment: what was due stands in the plan
      places: [['Dayton', 'OH', on(-1, '13:10')], ['Knoxville', 'TN', back(50)]], late: 'eta_late', shown: { late: back(45) }, eta: { at: on(1, '09:00'), said_at: back(50), source: TRK }, plan: { was: on(0, '13:00'), now: on(1, '09:00'), doing: 'A tire was replaced. The truck is moving again and the dock has the new time.', next_by: on(1, '07:30') }, papers: ['bol'] })
  ];
  /* one ask already on file, answered */
  loads[1].asks.push({ kind: 'change', what: 'delivery_date', wanted_on: loads[1].facts.delivery.date, was: loads[1].facts.pickup.date, note: null, at: on(-2, '13:05'), stands: 'confirmed', answered_at: on(-2, '13:40'), answer: 'Done. The new day is on the load.' });

  /* ---- sample papers: small PDFs made in the browser, each says SAMPLE */
  var PAPER = { bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', photo_1: 'Photo', photo_2: 'Photo' };
  function doc(l, k) { var p = /^photo_/.test(k), t = l.facts.steps.filter(function (x) { return x.key === (p ? k === 'photo_1' ? 'picked_up' : 'delivered' : k === 'bol' ? 'picked_up' : 'pod'); })[0]; return { id: k, type: p ? 'securement_photo' : k, taken: '', name: PAPER[k], date: t.at || '', load: l }; }
  /* A gray card with words on it stands where a photo would be: no made-up photo is shown as a real one. */
  function card(words) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 960; c.height = 720; x.fillStyle = '#DCE3E6'; x.fillRect(0, 0, 960, 720); x.fillStyle = '#14263D'; x.textAlign = 'center'; x.font = '700 60px Overpass, Arial, sans-serif'; x.fillText('Sample photo', 480, 340); x.font = '400 40px Overpass, Arial, sans-serif'; x.fillText(words, 480, 410);
    return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
  }
  function open(d) {
    var l = d.load; if (/^photo_/.test(d.id)) return card(d.id === 'photo_1' ? 'Loaded and tied down' : 'At the delivery').then(function (b) { return { blob: b, name: l.id + '-' + d.id + '-sample.png' }; });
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
    return L.paperwork(l, !rows.length ? '' : '<ul class="pt-docs">' + rows.map(function (k) { return '<li><span class="pt-dn"><b>' + PAPER[k] + (/^photo_/.test(k) ? ', ' + k.slice(6) + ' of 2' : '') + '</b></span><button class="btn line pt-dl" type="button" data-doc="' + k + '">Download<span class="pt-sr"> sample ' + PAPER[k] + ' for ' + l.id + '</span></button></li>'; }).join('') + '</ul>', rows[0] === 'pod');
  }

  /* ---- screens */
  function one(l, message) {
    l.facts.as_of = new Date(NOW).toISOString();
    app.mount(L.page(l, { docs: papers(l), who: window.EFGApp.who('form', L.moves(l) || '') }), 'load', 'Load ' + l.id, !!message);
    [].forEach.call(view.querySelectorAll('.pt-dl'), function (b) {
      b.addEventListener('click', function () {
        var d = docs(l).filter(function (x) { return x.id === b.getAttribute('data-doc'); })[0];
        open(d).then(function (f) { var url = URL.createObjectURL(f.blob), a = document.createElement('a'); a.href = url; a.download = P ? P.fileName(d, l, f.name) : f.name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 5000); });
      });
    });
    L.bind(view, l, { next: function () { carried = { fields: L.again(l), load: l }; location.hash = '#/quotes'; }, back: function () { carried = { fields: L.again(l, true), load: l, back: true }; location.hash = '#/quotes'; }, map: MAP, ask: function (q) { return Promise.resolve(keep(l, q)); }, again: function (t) { one(l, t ? 'Nothing was sent. On a real load this says: ' + t : ''); } });
    if (P) P.load(l, Promise.resolve(docs(l))); L.photos(view, docs(l), open);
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
  var WHO = { name: 'Sample Name', company: 'Sample Steel Supply', phone: '', email: 'name@example.com' }, MAP = 'assets/load-map-data.js?v=1';
  if (T) { T.aside(); window.addEventListener('pagehide', function () { tools.close(); T.back(); }); window.addEventListener('pageshow', function (e) { if (e.persisted) { T.aside(); app.route(); } }); }
  var tools = T && T.make({ sample: true, view: view, mount: function (h, name, title) { app.mount(h, name, title); }, carry: function (fields, tool) { carried = fields && { fields: fields, tool: tool }; if (location.hash === '#/quotes') app.route(); else location.hash = '#/quotes'; } });
  var M = window.EFGMore; if (M) M.inPage();      // a half-filled request waits in this page only
  F.sent.inPage();      // and so does what was "sent"
  /* The quotes: one that waits for a yes. A request sent in the sample gets one too. Every rate is made up, one digit over and over, so nobody reads it as ours. */
  var quotes = [{ quote: 'SAMPLE-Q1', version: 1, made_on: DAY, pickup: 'Gary, IN', delivery: 'Columbus, OH', pickup_on: step(DAY, 2), delivery_on: step(DAY, 3), trailer: 'Flatbed', freight: 'Steel plate', pieces: 8, weight_lb: 42000, size: '', tarp: 'No tarps', included: 'Straps and chains', valid_until: step(DAY, 5), total_cents: 222200, stands: 'open', said: null }];
  function rated(r) {
    var n = quotes.length + 1, q = { quote: 'SAMPLE-Q' + n, version: 1, made_on: local(Date.now()), pickup: r.pickup, delivery: r.delivery, pickup_on: r.day, trailer: r.trailer, trucks: r.trucks, per_truck: r.trucks > 1, freight: '', valid_until: step(DAY, 5), total_cents: 333300, stands: 'open', said: null };
    quotes.unshift(q); r.quote = q.quote; F.sent.add(r); return q;
  }
  function screen(a, b) {
    if (!a || a === 'new' || a === 'rush') {
      F.ask({ app: app, view: view, me: WHO, sample: true, urgent: a === 'rush', carry: function () { return carried; }, setCarry: function (c) { carried = c; }, loads: function () { return Promise.resolve(loads); }, map: MAP,
        send: function () { return Promise.resolve('real'); },      // nothing is sent: the page only shows what a customer sees next
        know: function (d) { WHO.name = d.name; WHO.company = d.company; WHO.phone = d.phone; who(); },
        after: function (r, card) { if (!r) return; var q = rated(r), n = card.querySelector('.pt-next'); n.innerHTML = '<b>Your sample rate is here.</b> Luke types a real one himself, and it comes to your email. <a class="btn" href="#/quotes/' + q.quote + '">See the sample rate</a>'; } });
      return;
    }
    if (a === 'sent') { F.request(app, b, { sample: true }); return; }
    if (a === 'all') { F.history(app, { on: true, quotes: quotes }); return; }
    var q = quotes.filter(function (x) { return x.quote === a; })[0]; if (!q) { F.history(app, { on: true, quotes: quotes }); return; }
    F.one(app, q, { sample: true, say: function () { return Promise.resolve({ ok: true }); }, again: function (y) { carried = { fields: { pickup_city: y.pickup, delivery_city: y.delivery, trailer: y.trailer, trucks: y.trucks > 1 ? String(y.trucks) : '', commodity: y.freight, pieces: y.pieces ? String(y.pieces) : '', weight_lb: y.weight_lb ? String(y.weight_lb) : '', description: 'Like quote ' + y.quote + '.' }, quote: y.quote }; location.hash = '#/quotes'; } });
  }

  function part_(x) { try { return decodeURIComponent(x || ''); } catch (e) { return ''; } }
  function account() {
    app.sections('Account', [
      ['who', 'Your details', '<div class="pt-spec"><div class="row"><b>Name</b><span>' + esc(WHO.name) + '</span></div><div class="row"><b>Company</b><span>' + esc(WHO.company) + '</span></div><div class="row"><b>Email</b><span>' + esc(WHO.email) + '</span></div></div><p class="pt-none">On your own portal you change your name and phone here.</p>'],
      ['contact', 'Contact us', '<p>Our phone number is at the top of this page, and our email is at the bottom.</p><p class="ap-all"><a href="#/messages">Send a message</a></p>']
    ], '', 'account');
  }
  function settings(at) {
    app.sections('Settings', [['password', 'Set a password', '<p>You sign in with a code by email, or with a password if you like that better. In the sample there is none.</p>']].concat(P ? [P.settings()] : []), /^(password|prints)$/.test(at) ? at : '', 'settings'); if (P) P.bindSettings(at === 'prints');
  }

  /* ---- where it starts for a customer: three of our emails, in our own mail look, and the page behind each one */
  function emails() {
    var q = quotes.filter(function (x) { return x.quote === 'SAMPLE-Q1'; })[0], c = loads[1], z = loads.filter(function (l) { return l.id === 'SAMPLE-6'; })[0], logo = document.querySelector('.ab-logo svg').outerHTML;
    function mail(n, subject, h, t, rows, go, b, foot) {
      return '<li class="em"><p class="em-n">' + n + '</p><article class="em-m" aria-label="' + esc(subject) + '"><p class="em-s"><b>Luke Reiter, EFG</b><span>' + esc(subject) + '</span></p><div class="em-band">' + logo + '</div><div class="em-b"><h3>' + esc(h) + '</h3><p>' + esc(t) + '</p><dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl><a class="em-go" href="' + go + '">' + b + '</a><p class="em-f">' + esc(foot) + '</p></div></article></li>';
    }
    app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">It starts with an email</h2></div><p class="pt-lede em-l">We keep you posted by email. The button in each one opens the page behind it. <a href="#/loads">Go straight to the loads</a></p><ol class="em-all">' +
      mail('1. Your rate', 'Your quote, ' + q.pickup + ' to ' + q.delivery, 'Your quote', 'Here is your rate. Answer this email with a yes, or say yes on the page.', [['Load', q.pickup + ' to ' + q.delivery], ['Trailer', q.trailer], ['Pickup', L.fdate(q.pickup_on)], ['Rate', '$2,222, made up'], ['Good until', L.fdate(q.valid_until)]], '#/quotes/' + q.quote, 'See the quote', 'Nothing is booked until EFG confirms.') +
      mail('2. Your truck', 'Load ' + c.id + ' is covered', 'Your load is covered', 'The truck is confirmed. Check it before you load it.', [['Load', city(c.origin) + ' to ' + city(c.dest)], ['Pickup', L.win(c.facts.pickup.from, c.facts.pickup.to)], ['Carrier', 'Sample Carrier'], ['USDOT', '0000000'], ['Truck', c.facts.driver.truck]], '#/load/' + c.id, 'See the load', 'Doesn\u2019t match? Don\u2019t load it. Contact us.') +
      mail('3. Delivered', 'Load ' + z.id + ' is delivered, POD attached', 'Your load is delivered', 'It is delivered, and the signed POD is here.', [['Load', city(z.origin) + ' to ' + city(z.dest)], ['Delivered', L.at(z.facts.steps[6].at)], ['PO', 'PO-10341']], '#/load/' + z.id, 'Get the POD', 'Thank you for this load.') + '</ol>', 'emails', 'The emails');
  }

  /* ---- the frame: the same bar, menu and list as the real portal, with the loads above */
  /* papers and prints: what is set or pasted here stays in this page and is gone when it closes */
  var hand = { sample: true, view: view, papers: function (l) { return Promise.resolve(docs(l)); }, open: open, every: function () { return Promise.resolve(loads.map(function (l) { return { load: l, docs: docs(l) }; })); } }, P = window.EFGPapers && (window.EFGPapers.inPage(), window.EFGPapers.make(hand));
  var app = window.EFGApp.make({
    papers: P, title: 'Sample: ', contact: 'at the number at the top',
    source: { loads: function () { return Promise.resolve({ loads: loads, answered: true, linked: true, as_of: new Date(NOW).toISOString() }); }, quotes: function () { return Promise.resolve({ on: true, quotes: quotes }); }, again: function () {} },
    leave: function (to) { if (tools && to !== 'tools') tools.hide(); },
    screens: {
      load: function (id, print) { var l = loads.filter(function (x) { return x.id === id; })[0]; if (l && P && P.has(print)) P.screen(print, l); else if (l) one(l); else location.replace('#/loads'); },
      quotes: function (parts) { screen(parts[1] || '', parts[2] || ''); },
      messages: function (parts) { F.messages({ app: app, me: WHO, sample: true, loads: function () { return Promise.resolve(loads); }, write: function () { return Promise.resolve(true); } }, parts[1] || '', part_(parts[2])); },
      emails: emails,
      tools: T && function () { tools.route(location.hash); },
      account: account,
      settings: function (parts) { settings(parts[1] || parts[0]); }
    }
  });
  hand.app = app;
  if (P) P.seed(loads[0], { s: 'dispatched', e: '', papers: [] }, Date.parse(on(-1, '09:00')));      // as if somebody looked at this one yesterday, so the marks can be seen
  function who() { app.person({ companies: [{ id: 'sample', name: WHO.company }], name: WHO.name, email: WHO.email }); }
  who(); if (!/^#\/./.test(location.hash)) history.replaceState(null, '', '#/emails');
  app.quietFirst(); app.route();      // the first screen leaves the focus where the page starts
})();
