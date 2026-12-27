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
    var f = { as_of: new Date().toISOString(), milestone: ORDER[n - 1], cancelled_at: null, steps: steps, late: o.late || null, shown: o.shown, problem: false, night_ok: !!o.night, pickup: o.pickup, delivery: o.delivery,
      carrier: n >= 2 ? { name: 'Sample Carrier', usdot: '0000000', mc: '000000', vetted: true } : null, driver: n >= 3 && n < 7 && o.truck ? { truck: o.truck } : null, freight: o.pieces ? { pieces: o.pieces } : null, eta: o.eta || null, place: road && lastP ? { city: lastP.city, state: lastP.state, at: lastP.at, source: 'tracking' } : null, word: o.word ? { at: ago(o.word[0]), source: o.word[1] } : null,
      next: ORDER[n] || 'none', may_ask: ['problem'] };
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
      places: [['Cincinnati', 'OH', 15], ['Corbin', 'KY', 0.9]], word: [0.9, 'tracking'], papers: [] }),
    made({ id: 'SAMPLE-6', refs: po('PO-10341', '7730-31'), origin: place('Detroit', 'MI'), dest: place('Louisville', 'KY'), equipment: 'Hotshot', times: [[150, 'efg'], [120, 'efg'], [98, 'carrier'], [76, 'tracking'], [75, 'tracking'], [54, 'tracking'], [53, 'carrier'], [50, 'efg']], pickup: set(ago(77), ago(73), 118, 'efg'), delivery: set(ago(56), ago(52), 118, 'efg'), papers: ['bol', 'pod', 'photo_pickup', 'photo_delivery'] })
  ];
  var SHOWN = [2, 1, 5, 0, 3, 4];      // the order in the list: a load on the road first, so the page that opens first has a map with a truck on it
  /* one ask already on file, answered */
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
    L.bind(view, l, { next: function () { carried = { fields: L.again(l), load: l }; location.hash = '#/quotes'; }, back: function () { carried = { fields: L.again(l, true), load: l, back: true }; location.hash = '#/quotes'; }, map: 'assets/load-map-data.js?v=1', ask: function (q) { return Promise.resolve(keep(l, q)); }, again: function (t) { one(l, t ? 'Nothing was sent. On a real load this says: ' + t : ''); } });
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
  var REQUEST = { pickup_city: 'Grand Rapids, MI 49503', delivery_city: 'Pittsburgh, PA 15201', pickup_date: local(T0 + 3 * D), delivery_date: local(T0 + 5 * D), trailer: 'Flatbed', tarps: 'No',
    description: '6 steel beams, 40 ft long, 38,200 lb. Crane at delivery, dock is open 7 to 2.' };
  if (T) { T.aside(); window.addEventListener('pagehide', function () { tools.close(); T.back(); }); window.addEventListener('pageshow', function (e) { if (e.persisted) { T.aside(); app.route(); } }); }
  var tools = T && T.make({ sample: true, view: view, mount: function (h, name, title) { app.mount(h, name, title); }, carry: function (fields, tool) { carried = fields && { fields: fields, tool: tool }; if (location.hash === '#/quotes') app.route(); else location.hash = '#/quotes'; } });
  var M = window.EFGMore; if (M) M.inPage();      // a half-filled request waits in this page only
  function quote(urgent) {
    var c = carried, box = document.createElement('div'); box.appendChild(document.getElementById('tpl-quote').content.cloneNode(true));
    app.mount(box.innerHTML, 'quote', 'Get a quote'); if (quotes) quotes.bar();
    var f = document.getElementById('pt-qf'), card = view.querySelector('.pt-card'), done = view.querySelector('.pt-done');
    f.insertAdjacentHTML('afterend', window.EFGApp.who());
    window.EFGStops.mount(f); if (window.EFGUrgent) window.EFGUrgent.mount(f);
    M.mount(f, { map: 'assets/load-map-data.js?v=1', loads: function () { return Promise.resolve(loads); }, repeat: function (l) { carried = { fields: window.EFGLoad.again(l), load: l }; quote(); } });
    if (!c || !c.kept) f.efgMore.carry(Object.assign({}, WHO, c ? c.fields : REQUEST));
    f.addEventListener('submit', function (e) {      // nothing is sent: the page only shows what a customer sees next
      e.preventDefault(); if (!f.efgMore.ready()) return;
      if (window.EFGPaper) window.EFGPaper.show(document.getElementById('pt-sum'), f.efgMore.sheet()); carried = null; M.sent(f);
      app.say(window.EFGApp.received(card, 'real'));
    });
    done.querySelector('.again').addEventListener('click', function () { quote(); });
    if (c) f.insertAdjacentHTML('beforebegin', '<div class="pt-carried"><p><b>Filled in from ' + esc(c.load ? 'load ' + c.load.id + (c.back ? ', turned round' : '') : c.quote ? 'quote ' + c.quote.quote : 'Tools: ' + c.tool.name) + '.</b></p>' + (c.load ? '<a href="#/load/' + esc(c.load.id) + '">Go back to the load</a>' : c.quote ? '<a href="#/quotes/' + esc(c.quote.quote) + '">Go back to the quote</a>' : '<a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a>') + '</div>');
    M.wait(f, { carry: c, open: function () { carried = null; quote(); } });
    if (window.EFGUrgent) { window.EFGUrgent.sync(f); if (urgent) { f.efgMore.write('urgent', true); f.dispatchEvent(new Event('input', { bubbles: true })); history.replaceState(null, '', '#/quotes'); } }
  }

  function account(at) {
    app.sections('Account', [
      ['who', 'Your sign-in', '<div class="pt-spec"><div class="row"><b>Company</b><span>' + WHO.company + '</span></div><div class="row"><b>Email</b><span>' + WHO.email + '</span></div></div>'],
      ['password', 'Change your password', '<p>You change your password here. In the sample there is none.</p>'],
      ['contact', 'Contact us', '<p>Our phone number is at the top of this page, and our email is at the bottom.</p>'],
      window.EFGApp.creditPart
    ].concat(P ? [P.settings()] : [], [app.newsLink]), /^(contact|password|prints)$/.test(at) ? at : ''); if (P) P.bindSettings(at === 'prints');
  }

  /* ---- quote history (quote-page.js). Every rate is one digit over and over, so nobody reads it as a real one. A yes or a pass stays in this page. */
  function on(d) { return local(T0 + d * D); }
  /* The standard: a rate is good for 5 business days after the day it was made. Weekends and federal holidays do not count. A rate for a pickup today is good for today only. */
  function off(d) {
    var x = new Date(d + 'T12:00:00Z'), w = x.getUTCDay(), m = x.getUTCMonth() + 1, n = x.getUTCDate(), nth = Math.ceil(n / 7), next = new Date(+x + D), prev = new Date(+x - D); function fixed(y) { return /^(1-1|6-19|7-4|11-11|12-25)$/.test((y.getUTCMonth() + 1) + '-' + y.getUTCDate()); }
    return w === 0 || w === 6 || fixed(x) || w === 5 && fixed(next) || w === 1 && fixed(prev) || w === 1 && (nth === 3 && (m === 1 || m === 2) || m === 5 && n > 24 || m === 9 && nth === 1 || m === 10 && nth === 2) || w === 4 && m === 11 && nth === 4;
  }
  function good(d) { for (var n = 0, t = Date.parse(on(d) + 'T12:00:00Z'), x; n < 5;) { t += D; x = new Date(t).toISOString().slice(0, 10); if (!off(x)) n++; } return x; }
  function sampleQuote(n, stands, made_on, from, to, trailer, freight, cents, more) { var q = { quote: n, version: 1, stands: stands, said: null, made_on: on(made_on), pickup: from, delivery: to, trailer: trailer, freight: freight, total_cents: cents }, k; for (k in more) q[k] = more[k]; return q; }
  var DETAILS = ['street addresses', 'contacts', 'hours of operation', 'first come first served or by appointment'];
  var QUOTES = [
    sampleQuote(9022, 'requested', 0, 'Akron, OH', 'Charlotte, NC', 'Flatbed', 'Steel tubing', null, { pickup_on: on(5), delivery_on: on(7), pieces: 8, weight_lb: 41000, tarp: 'No' }),
    sampleQuote(9021, 'open', 0, 'Lansing, MI', 'Peoria, IL', 'Hotshot', 'Machine parts', 333300, { pickup_on: on(0), delivery_on: on(1), pieces: 2, weight_lb: 6500, tarp: 'No', valid_until: on(0) }),
    sampleQuote(9020, 'taken', -1, 'Erie, PA', 'Richmond, VA', 'Step deck', 'Crated pumps', 444400, { pickup_on: on(4), delivery_on: on(5), pieces: 3, weight_lb: 21000, tarp: 'No', needs: ['delivery contact', 'delivery hours'] }),
    sampleQuote(9019, 'taken', -1, 'South Bend, IN', 'Des Moines, IA', 'Conestoga', 'Coated coils', 555500, { mail: true, pickup_on: on(3), delivery_on: on(4), pieces: 5, weight_lb: 40000 }),
    sampleQuote(9018, 'open', -1, 'Gary, IN', 'Columbus, OH', 'Flatbed', 'Steel coils', 222200, { pickup_on: on(4), delivery_on: on(5), pieces: 10, weight_lb: 44000, tarp: 'Yes', valid_until: good(-1), stops: [{ n: 1, kind: 'pickup', city: 'Gary', state: 'IN', pieces: 10 }, { n: 2, kind: 'delivery', city: 'Toledo', state: 'OH', pieces: 4 }, { n: 3, kind: 'delivery', city: 'Columbus', state: 'OH', pieces: 6 }] }),
    sampleQuote(9017, 'won', -1, 'Grand Rapids, MI', 'Pittsburgh, PA', 'Flatbed', 'Steel beams', 111100, { pickup_on: on(3), delivery_on: on(4), pieces: 6, weight_lb: 38200, tarp: 'No', po: 'PO-10418', load: 'SAMPLE-1' }),
    sampleQuote(9016, 'open', -3, 'Toledo, OH', 'Kansas City, MO', 'RGN', 'Press frame', 666600, { version: 2, updated_on: on(-1), mail: true, pickup_on: on(6), delivery_on: on(8), pieces: 1, weight_lb: 38200, size: '22 x 8.5 x 9.5 ft', tarp: 'No', valid_until: good(-1) }),
    sampleQuote(9015, 'won', -3, 'Cleveland, OH', 'Nashville, TN', 'Step deck', 'Crated machines', 333300, { pickup_on: on(1), delivery_on: on(2), pieces: 2, weight_lb: 26000, po: 'PO-10397', load: 'SAMPLE-2' }),
    sampleQuote(9014, 'won', -7, 'Detroit, MI', 'Louisville, KY', 'Hotshot', 'Steel plate', 111100, { mail: true, weight_lb: 9000, po: 'PO-10341', load: 'SAMPLE-6' }),
    sampleQuote(9013, 'closed', -12, 'Fort Wayne, IN', 'Atlanta, GA', 'Step deck', 'Transformer', 444400, { mail: true, said: { said: 'no', reason: 'timing' }, pieces: 1, weight_lb: 41000 }),
    sampleQuote(9012, 'expired', -24, 'Milwaukee, WI', 'Memphis, TN', 'Flatbed', 'Lumber', 222200, { weight_lb: 46000, tarp: 'Yes', valid_until: good(-24) }),
    sampleQuote(9011, 'expired', -41, 'Chicago, IL', 'Denver, CO', 'RGN', 'Excavator', 777700, { mail: true, pieces: 1, weight_lb: 78000, valid_until: good(-41) })
  ];
  var bench = { sample: true, view: view, form: function (urgent) { quote(urgent); }, again: function (q, fields) { carried = { fields: fields, quote: q }; location.hash = '#/quotes'; },
    extras: [['Detention', '$50 an hour after the third hour'], ['Layover', '$250'], ['Truck ordered, not used', '$150']],
    source: { quotes: function () { return Promise.resolve({ on: true, mail: true, quotes: QUOTES }); }, say: function (w) { QUOTES.forEach(function (q) { if (q.quote === w.quote) { q.said = { said: w.said, reason: w.reason }; if (w.said === 'yes') q.needs = DETAILS; } }); return Promise.resolve({ ok: true }); } } }, quotes = window.EFGQuotes && window.EFGQuotes.make(bench);

  /* ---- the frame: the same bar, menu, Home and list as the real portal, with the loads above */
  /* papers and prints: what is set or pasted here stays in this page and is gone when it closes */
  var hand = { sample: true, view: view, papers: function (l) { return Promise.resolve(docs(l)); }, open: open, every: function () { return Promise.resolve(SHOWN.map(function (i) { return { load: loads[i], docs: docs(loads[i]) }; })); } }, P = window.EFGPapers && (window.EFGPapers.inPage(), window.EFGPapers.make(hand));
  var app = window.EFGApp.make({
    papers: P, title: 'Sample: ', contact: 'at the number at the top', history: quotes && '#/quotes/history',
    source: { loads: function () { return Promise.resolve({ loads: SHOWN.map(function (i) { return loads[i]; }), answered: true, linked: true }); }, quotes: function () { return bench.source.quotes(); }, again: function () {} },
    leave: function (to) { if (tools && to !== 'tools') tools.hide(); },
    screens: {
      load: function (id, print) { var l = loads.filter(function (x) { return x.id === id; })[0]; if (l && P && P.has(print)) P.screen(print, l); else if (l) one(l); else location.replace('#/loads'); },
      quotes: function (parts) { if (quotes) quotes.route(parts); else quote(parts[1] === 'rush'); },
      tools: T && function () { tools.route(location.hash); },
      account: function (parts) { account(parts[1] || parts[0]); }
    }
  });
  hand.app = bench.app = app;
  if (P) P.seed(loads[2], { s: 'dispatched', sd: 0, e: '', papers: [] }, T0 - 26 * H);      // as if somebody looked at this one yesterday, so the marks can be seen
  app.person({ companies: [{ id: 'sample', name: WHO.company }], email: WHO.email });
  app.quietFirst(); app.route();      // the first screen leaves the focus where the page starts
})();
