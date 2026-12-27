/* The sample portal: made-up loads to look around in, or to show on a call. Everything in this file is made up. No name of a person or a company is in it.
 * Which freight it shows is the visitor's pick (sample-freight.js): one pick, kept in this browser only.
 * It cannot reach anything: the page forbids every connection (Content-Security-Policy, connect-src 'none'), there is no sign-in here and no address of ours in this file.
 * What somebody asks for stays in this tab and is gone when the tab closes. The bar, the menu and the list are drawn by portal-app.js, a load by load-page.js, the request, a quote and the messages by portal-front.js: the same files the real portal uses.
 * What is shown here is what a signed-in customer gets. The sample shows everything, also what our office has not turned on yet for everybody: the quotes, "Send this on", "Moving tonight".
 * Every stop in it is on a working day with dock hours, also when the visitor comes on a weekend or a holiday. */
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
  /* The last working day: today, or the one before when it is early or a day off. It is "today" of every stop and appointment here. Where a truck is, and "As of", are from now: a truck is on the road on a Sunday too. */
  var DAY = local(T0), NOW = T0; if (off(DAY) || clock(T0) < '08:00') DAY = step(DAY, -1);
  function on(n, hm) { return time(n ? step(DAY, n) : DAY, hm); }      // n working days from that day
  function back(min) { return new Date(NOW - min * 6e4).toISOString(); }
  var ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
  /* times: the time of each step that is done, in order, with who said it. */
  function made(o) {
    var steps = ORDER.map(function (k, i) { var t = o.times[i]; return { key: k, done: !!t, at: t ? t[0] : null, source: t ? t[1] : null, noted: false }; });
    var n = o.times.length, road = n >= 5 && n < 7, places = (o.places || []).map(function (p) { return { at: p[2], key: 'place', source: 'tracking', city: p[0], state: p[1] }; }), lastP = places[places.length - 1];
    var f = { as_of: new Date(NOW).toISOString(), milestone: ORDER[n - 1], cancelled_at: null, steps: steps, late: o.late || null, shown: o.shown, plan: o.plan, problem: false, night_ok: !!o.night, pickup: o.pickup, delivery: o.delivery,
      carrier: n >= 2 ? { name: 'Sample Carrier', usdot: '0000000', mc: '000000', vetted: true } : null, driver: n >= 3 && n < 7 && o.truck ? { truck: o.truck, trailer: o.truck.replace('S-', 'T-'), name: 'Sample Driver', phone: '(616) 555-0142' } : null, heavy: o.heavy, freight: o.freight, eta: o.eta || null, place: road && lastP ? { city: lastP.city, state: lastP.state, at: lastP.at, source: 'tracking' } : null, word: o.night && lastP ? { at: lastP.at, source: 'tracking' } : null,
      next: ORDER[n] || 'none', may_ask: ['problem'] };
    for (var x in o.more) f[x] = o.more[x];      // on time, the rate and a claim, as our office sends them
    if (n < 5) f.may_ask.push('pickup_date', 'pickup_place'); if (n < 6) f.may_ask.push('delivery_date', 'delivery_place', 'stops'); if (n >= 7) f.may_ask.push('rating');
    var hist = steps.filter(function (s) { return s.done && s.at; }).map(function (s) { return { at: s.at, key: s.key, source: s.source, noted: s.noted }; }).concat(places);
    ['pickup', 'delivery'].forEach(function (k) { var s = o[k] || {}; if (s.how === 'appointment') hist.push({ at: s.said_at, key: 'appointment', source: s.source, stop: k, from: s.from, to: s.to }); });
    if (o.stops) {      // more than two stops: each one with its own time, as our office sends them
      f.stops = o.stops; f.stops_total = o.stops.length; f.stops_done = o.stops.filter(function (s) { return s.status === 'done'; }).length; f.stops_mark = o.id;
      hist = hist.filter(function (h) { return !/^(at_pickup|picked_up|appointment)$/.test(h.key); });
      o.stops.forEach(function (s) { hist.push({ at: s.said_at, key: 'appointment', source: 'efg', stop: s.kind, n: s.n, stop_id: s.id, from: s.from, to: s.to }); if (s.came) hist.push({ at: s.came, key: 'at_pickup', source: s.source, n: s.n, stop_id: s.id }); if (s.status === 'done') hist.push({ at: s.at, key: 'picked_up', source: s.source, n: s.n, stop_id: s.id }); });
    }
    return { id: o.id, status: L.stage(f.milestone), refs: L.refsOf(o.refs), origin: o.origin, dest: o.dest, equipment: o.equipment, commodity: o.freight.what, pieces: o.freight.pieces, weightLb: o.freight.weight_lb, facts: L.shown(f), history: hist, asks: [], pickup_no: 'SAMPLE-PU-' + o.id.slice(7), papers: o.papers || [], bills: o.bills || [], night: o.night };
  }
  function set(n, from, to, said) { return { date: local(Date.parse(on(n, from))), from: on(n, from), to: on(n, to), how: 'appointment', said_at: said, source: 'efg' }; }
  /* One stop. came, done: when the truck got there and when it was finished. */
  function stop(n, kind, c, st, site, pieces, what, day, from, to, came, done) { var x = set(day, from, to, on(-3, '09:30')); return { id: 'sample-stop-' + n, n: n, kind: kind, city: c, state: st, site: site, day: x.date, from: x.from, to: x.to, how: 'appointment', pieces: pieces, what: what, status: done ? 'done' : 'planned', at: done || null, came: came || null, source: done ? 'tracking' : null, said_at: x.said_at }; }
  function plan(n, said) { return { date: step(DAY, n), from: null, to: null, how: 'planned', said_at: said, source: 'efg' }; }
  function place(c, s) { return { city: c, state: s }; }
  function po(n, b, kind, more) { return [{ kind: 'po', value: n }].concat(b ? [{ kind: 'bol', value: b }] : [], (more || []).map(function (v) { return { kind: kind, value: v }; })); }
  var EFG = 'efg', CAR = 'carrier', TRK = 'tracking';
  /* What the visitor ships, and the same nine or ten loads for each kind of it: a clean load on the road, one with its truck to check, a delivered one with its POD, one with four stops, one that ran late and is handled, one that is just booked,
   * one on the road with every permit in hand where that freight moves so, and one that waits for its permits. The late one has the time EFG shared it: a real one shows only after that too. */
  var PICK = window.EFGSampleFreight, S = PICK.now, X = S.loads;
  function town(t) { var m = /^(.*), ([A-Z]{2})$/.exec(t); return place(m[1], m[2]); }
  function base(id, x, more) { var o = { id: 'SAMPLE-' + id, origin: town(x[0]), dest: town(x[1]), equipment: x[2], freight: { what: x[3], pieces: x[4], weight_lb: x[5] } }, k; for (k in more) o[k] = more[k]; return made(o); }
  function was(x, a, b) { var p = town(x[6]), q = town(x[7]); return [[p.city, p.state, a], [q.city, q.state, b]]; }
  function serial(x, n) { return x[4] === 1 ? ['serial', [n]] : []; }
  function ref(a, b, m) { return m && m[0] ? po(a, b, m[0], m[1]) : po(a, b); }
  function heavy(x, valid) {      // in the words of the office (tools/PORTAL-30.md)
    /* the trailer is 8 ft 6 in wide: a narrower piece travels at that width */
    var h = x[8], g = h.loaded, days = valid ? { from: step(DAY, -1), to: step(DAY, 4) } : { from: step(DAY, 5), to: step(DAY, 9) }; return { as_of: back(20), size: { length: h.size.length, width: h.size.width, height: h.size.height, weight: x[5] }, loaded: { length: g[0], width: /^(8 ft( [7-9]| 1\d)|9 ft|\d\d ft)/.test(h.size.width) ? h.size.width : '8 ft 6 in', height: g[1], gross: g[2] }, axles: (h.axles || []).map(function (a) { return { name: a[0], weight: a[1] }; }),
      states: h.by.map(function (r) { return { state: r[0], road: r[1], escort: r[2], permit: r[3], travel: r[4] || '', from: r[3] === 'in_hand' ? days.from : null, to: r[3] === 'in_hand' ? days.to : null }; }), travel: h.by.some(function (r) { return r[4]; }) ? '' : 'Daylight hours only', needs: valid ? [] : (h.needs || []).map(function (n, i) { return { what: n[0], why: n[1], by: step(DAY, i + 1) }; }) };
  }
  function stops4() { var a = S.stops, t = function (x) { return x[0].split(', '); }; return [stop(1, 'pickup', t(a[0])[0], t(a[0])[1], a[0][1], a[0][2], a[0][3], -1, '08:00', '10:00', on(-1, '08:05'), on(-1, '09:10')), stop(2, 'pickup', t(a[1])[0], t(a[1])[1], a[1][1], a[1][2], a[1][3], -1, '12:00', '14:00', on(-1, '12:25'), on(-1, '13:20')), stop(3, 'delivery', t(a[2])[0], t(a[2])[1], a[2][1], a[2][2], a[2][3], 1, '08:00', '10:00'), stop(4, 'delivery', t(a[3])[0], t(a[3])[1], a[3][1], a[3][2], a[3][3], 1, '13:00', '15:00')]; }
  function stops6(a) { var when = [[-1, '07:00', '09:00', '07:10', '08:20'], [-1, '10:00', '12:00', '10:55', '11:50'], [-1, '15:00', '17:00', '15:15', '16:05'], [1, '08:00', '10:00'], [1, '13:00', '15:00'], [2, '13:00', '15:00']]; return a.map(function (x, i) { var t = x[0].split(', '), w = when[i]; return stop(i + 1, i < 2 ? 'pickup' : 'delivery', t[0], t[1], x[1], x[2], x[3], w[0], w[1], w[2], w[3] && on(w[0], w[3]), w[4] && on(w[0], w[4])); }); }
  var ROAD = [[on(-3, '09:10'), EFG], [on(-2, '10:20'), EFG], [on(-2, '15:05'), CAR], [on(-1, '08:12'), TRK], [on(-1, '09:40'), TRK]], H8 = S.heavy[8], H10 = S.heavy[10], sum4 = S.stops[0][2] + S.stops[1][2], ends4 = [S.stops[0][0], S.stops[3][0], S.multi[0], S.multi[1], sum4, S.multi[2]];
  var loads = [
    base(3, X[3], { night: true, truck: 'S-214', refs: po('PO-10382', '7730-48'), times: ROAD, pickup: set(-1, '08:00', '11:00', on(-3, '09:30')), delivery: set(1, '08:00', '11:00', on(-3, '09:30')), places: was(X[3], on(-1, '14:30'), back(35)), eta: { at: on(1, '09:30'), said_at: back(35), source: TRK }, papers: ['bol'] }),
    base(2, X[2], { truck: 'S-207', refs: ref('PO-10397', '7730-55', /^(|container)$/.test(S.say) ? ['container', ['SAMP-204417']] : serial(X[2], 'SN-66204-1')), times: [[on(-2, '11:15'), EFG], [on(-1, '13:40'), EFG], [on(-1, '15:10'), CAR]], pickup: set(1, '08:00', '11:00', on(-2, '11:30')), delivery: set(2, '08:00', '12:00', on(-2, '11:30')) }),
    base(1, X[1], { refs: po('PO-10418', '', 'mark', X[1][4] > 1 ? ['B-12', 'B-13', 'B-14'].slice(0, X[1][4]) : ['B-12']), times: [[on(-1, '10:05'), EFG]], pickup: plan(3, on(-1, '10:05')), delivery: plan(4, on(-1, '10:05')) }),
    base(5, ends4, { truck: 'S-231', refs: po('PO-10405', '7730-52'), times: [[on(-3, '08:40'), EFG], [on(-2, '09:50'), EFG], [on(-2, '14:20'), CAR], [on(-1, '08:05'), TRK], [on(-1, '13:20'), TRK]], pickup: set(-1, '08:00', '11:00', on(-3, '09:30')), delivery: set(1, '13:00', '15:00', on(-3, '09:30')), stops: stops4(), places: [S.multi[3].split(', ').concat(back(40))], papers: [] }),
    base(6, X[6], { refs: po('PO-10341', '7730-31'), times: [[on(-5, '09:20'), EFG], [on(-4, '10:45'), EFG], [on(-4, '14:10'), CAR], [on(-3, '08:20'), TRK], [on(-3, '09:15'), TRK], [on(-2, '09:05'), TRK], [on(-2, '10:10'), CAR], [on(-2, '13:30'), EFG]], pickup: set(-3, '08:00', '11:00', on(-5, '09:30')), delivery: set(-2, '08:00', '12:00', on(-5, '09:30')), papers: ['bol', 'pod', 'photo_pickup', 'photo_delivery'], bills: ['invoice', 'signed_quote'], more: { ontime: { pickup: true, delivery: true }, agreed: { total_cents: 111100 }, claim: null } }),
    base(4, X[4], { truck: 'S-118', refs: ref('45-0871', '7730-45', serial(X[4], 'SN-77120-4')), times: [[on(-4, '08:50'), EFG], [on(-3, '11:20'), EFG], [on(-3, '14:35'), CAR], [on(-1, '08:25'), TRK], [on(-1, '10:05'), TRK]], pickup: set(-1, '08:00', '11:00', on(-4, '09:00')), delivery: set(1, '09:00', '11:00', back(45)),      // the new appointment: what was due stands in the plan
      places: was(X[4], on(-1, '13:10'), back(50)), late: 'eta_late', shown: { late: back(45) }, eta: { at: on(1, '09:00'), said_at: back(50), source: TRK }, plan: { was: on(0, '13:00'), now: on(1, '09:00'), doing: 'A tire was replaced. The truck is moving again and the dock has the new time.', next_by: on(1, '07:30') }, papers: ['bol'] }),
    S.six && base(7, [S.six[0][0], S.six[5][0], 'Flatbed', 'fabricated steel', 24, 43500], { truck: 'S-242', refs: po('PO-10409', '7730-57'), times: [[on(-3, '09:05'), EFG], [on(-2, '10:30'), EFG], [on(-2, '15:20'), CAR], [on(-1, '07:10'), TRK], [on(-1, '11:50'), TRK]], pickup: set(-1, '07:00', '09:00', on(-3, '09:30')), delivery: set(2, '13:00', '15:00', on(-3, '09:30')), stops: stops6(S.six), places: [['Corbin', 'KY', back(30)]], eta: { at: on(2, '13:00'), said_at: back(30), source: TRK }, papers: ['bol'] }),
    H8 && base(8, H8, { truck: 'S-250', refs: ref('PO-10411', '7730-58', serial(H8, 'SN-88140-2')), heavy: heavy(H8, true), times: [[on(-4, '09:15'), EFG], [on(-3, '10:10'), EFG], [on(-2, '14:05'), CAR], [on(-1, '08:15'), TRK], [on(-1, '10:30'), TRK]], pickup: set(-1, '08:00', '10:00', on(-3, '10:15')), delivery: set(2, '09:00', '11:00', on(-3, '10:15')), places: was(H8, on(-1, '14:00'), back(55)), eta: { at: on(2, '09:30'), said_at: back(55), source: TRK }, papers: ['bol', 'photo_pickup'] }),
    base(10, H10, { refs: ref('PO-10421', '', serial(H10, 'SN-90315-1')), heavy: heavy(H10, false), times: [[on(-2, '09:20'), EFG], [on(-1, '14:10'), EFG]], pickup: plan(6, on(-1, '14:20')), delivery: plan(8, on(-1, '14:20')) }),
    made({ id: 'SAMPLE-9', refs: [], origin: town(X[2][0]), dest: town(X[1][1]), equipment: '', freight: {}, times: [[on(0, '08:05'), EFG]], pickup: {}, delivery: {} })
  ].filter(Boolean);
  if (!S.say) { loads[loads.length - 1].origin = place('Fort Wayne', 'IN'); loads[loads.length - 1].dest = place('St. Louis', 'MO'); }
  /* street addresses, as the office has them */
  loads.forEach(function (l) { var f = l.facts; if (!f || !f.pickup || !f.pickup.date) return; if (f.stops && f.stops.length) f.stops.forEach(function (s) { s.street = s.n + '00 Sample Street'; }); else { f.pickup.street = '100 Sample Street'; f.delivery.street = '200 Sample Avenue'; } });
  /* the two months before, for Papers and the monthly report. They are not in the list under Loads: it stays short */
  var past = window.EFGSampleHistory({ made: made, time: time, step: step, off: off, today: L.today(), freight: S.say ? S : null });
  function find(id) { return loads.concat(past).filter(function (x) { return x.id === id; })[0]; }
  /* one ask already on file, answered */
  loads[1].asks.push({ kind: 'change', what: 'delivery_date', wanted_on: loads[1].facts.delivery.date, was: loads[1].facts.pickup.date, note: null, at: on(-2, '13:05'), stands: 'confirmed', answered_at: on(-2, '13:40'), answer: 'Done. The new day is on the load.' });

  /* ---- sample papers: small PDFs made in the browser, each says SAMPLE */
  var PAPER = { bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', invoice: 'Invoice', signed_quote: 'Signed quote', photo_pickup: 'Photo, at the pickup', photo_delivery: 'Photo, at the delivery' };
  function doc(l, k) { var p = /^photo_/.test(k), t = l.facts.steps.filter(function (x) { return x.key === (p ? k === 'photo_pickup' ? 'picked_up' : 'delivered' : k === 'bol' ? 'picked_up' : k === 'signed_quote' ? 'booked' : 'pod'); })[0]; return { id: k, type: p ? 'securement_photo' : k, taken: p ? k.slice(6) : '', name: PAPER[k], date: t.at || '', load: l }; }
  /* A gray card with words on it stands where a photo would be: no made-up photo is shown as a real one. */
  function card(words) {
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 960; c.height = 720; x.fillStyle = '#DCE3E6'; x.fillRect(0, 0, 960, 720); x.fillStyle = '#14263D'; x.textAlign = 'center'; x.font = '700 60px Overpass, Arial, sans-serif'; x.fillText('Sample photo', 480, 340); x.font = '400 40px Overpass, Arial, sans-serif'; x.fillText(words, 480, 410);
    return new Promise(function (ok) { c.toBlob(ok, 'image/png'); });
  }
  function open(d) {
    var l = d.load; if (/^photo_/.test(d.id)) return card(d.taken === 'pickup' ? 'Loaded and tied down' : 'At the delivery').then(function (b) { return { blob: b, name: l.id + '-' + d.id + '-sample.png' }; });
    return Promise.resolve({ blob: pdf(['SAMPLE', 'SAMPLE ' + d.name, 'Made in your browser. Not a real paper.', 'Load: ' + l.id, 'From ' + city(l.origin) + ' to ' + city(l.dest), 'Freight: ' + paperFreight(l), 'Trailer: ' + l.equipment]), name: l.id + '-' + d.id.toUpperCase() + '-sample.pdf' });
  }
  function paperFreight(l) { var x = L.freight(l); return [x.what, x.n ? x.n + (x.n === 1 ? ' piece' : ' pieces') : '', x.w ? L.commas(x.w) + ' lb' : ''].filter(Boolean).join(', '); }
  function docs(l, all) { var a = l.papers.concat(all ? l.bills : []).map(function (k) { return doc(l, k); }); return (P ? window.EFGPapers.numbered(a) : a).sort(L.podFirst(function (d) { return d.type; })); }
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
    var rows = l.papers.concat(l.bills).sort(L.podFirst(function (k) { return k; }));
    return L.paperwork(l, !rows.length ? '' : '<ul class="pt-docs">' + rows.map(function (k) { return '<li><span class="pt-dn"><b>' + PAPER[k] + '</b></span><button class="btn line pt-dl" type="button" data-doc="' + k + '">Download<span class="pt-sr"> sample ' + PAPER[k] + ' for ' + l.id + '</span></button></li>'; }).join('') + '</ul>', rows[0] === 'pod');
  }

  /* ---- screens */
  function one(l, message, then) {
    l.facts.as_of = new Date(NOW).toISOString();
    app.mount(L.page(l, { docs: papers(l), who: window.EFGApp.who('form') }), 'load', 'Load ' + l.id, !!message);
    [].forEach.call(view.querySelectorAll('.pt-dl'), function (b) {
      b.addEventListener('click', function () {
        var d = docs(l, true).filter(function (x) { return x.id === b.getAttribute('data-doc'); })[0];
        open(d).then(function (f) { var url = URL.createObjectURL(f.blob), a = document.createElement('a'); a.href = url; a.download = P ? P.fileName(d, l, f.name) : f.name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 5000); });
      });
    });
    L.bind(view, l, { next: function () { carried = { fields: L.again(l), load: l }; location.hash = '#/quotes/new'; }, back: function () { carried = { fields: L.again(l, true), load: l, back: true }; location.hash = '#/quotes/new'; }, map: MAP, ask: function (q) { return Promise.resolve(keep(l, q)); }, again: function (t) { one(l, t ? 'Nothing was sent. On a real load this says: ' + t : '', then); } });
    if (P) P.load(l, Promise.resolve(docs(l, true)));
    if (window.EFGLink && loads.indexOf(l) >= 0) window.EFGLink.fold(view, l, link.source(l), app.now(), Promise.resolve(docs(l)));
    if (message) L.tell(view, message); if (then) then();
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
  var WHO = { name: 'Sample Name', company: S.co, phone: '', email: 'name@example.com' }, MAP = 'assets/load-map-data.js?v=1';
  if (T) { T.aside(); window.addEventListener('pagehide', function () { tools.close(); T.back(); }); window.addEventListener('pageshow', function (e) { if (e.persisted) { T.aside(); app.route(); } }); }
  var tools = T && T.make({ sample: true, view: view, mount: function (h, name, title) { app.mount(h, name, title); }, carry: function (fields, tool) { carried = fields && { fields: fields, tool: tool }; if (location.hash === '#/quotes/new') app.route(); else location.hash = '#/quotes/new'; } });
  var M = window.EFGMore; if (M) M.inPage();      // a half-filled request waits in this page only
  F.sent.inPage();      // and so does what was "sent"
  /* The quotes, one or more for each way a quote can stand. Some went by email only, as our office keeps them. Every rate is made up, one digit over and over, so nobody reads it as ours. */
  function quote_(n, stands, d, from, to, trailer, freight, cents, more) { var q = { quote: 'SAMPLE-Q' + n, version: 1, stands: stands, made_on: step(DAY, d), pickup: from, delivery: to, trailer: trailer, freight: freight, total_cents: cents, included: '', said: null, standard_day: true }, k; for (k in more) q[k] = more[k]; return q; }
  function yes_(d, t) { return { said: 'yes', version: 1, at: on(d, '10:14'), state: 'taken', trailer: t || null }; }
  var quotes = [
    quote_(1, 'open', 0, 'Gary, IN', 'Columbus, OH', 'Flatbed', 'Steel plate', 222200, { pickup_on: step(DAY, 2), delivery_on: step(DAY, 3), pieces: 8, weight_lb: 42000, tarp: 'No', included: 'Straps and chains', valid_until: step(DAY, 5), mailed_on: DAY }),
    quote_(11, 'open', -1, 'Gary, IN', 'Columbus, OH', 'Conestoga', 'Steel plate', 333300, { pickup_on: step(DAY, 2), delivery_on: step(DAY, 3), pieces: 8, weight_lb: 42000, tarp: 'No, the trailer is covered', valid_until: step(DAY, 5) }),      // the other way for the same load
    quote_(2, 'open', -1, 'Birmingham, AL', 'Dallas, TX', 'Flatbed', 'Structural steel beams', 333300, { pickup_on: step(DAY, 4), delivery_on: step(DAY, 6), pieces: 12, weight_lb: 41000, size: '40 ft long', tarp: 'Yes', tarps_in: true, valid_until: step(DAY, 4), rates: [{ pos: 1, trailer: 'Flatbed', total_cents: 333300 }, { pos: 2, trailer: 'Conestoga', total_cents: 444400 }] }),
    quote_(3, 'taken', -1, 'Peoria, IL', 'Denver, CO', 'Step deck', 'A wheel loader', 444400, { pickup_on: step(DAY, 3), delivery_on: step(DAY, 5), pieces: 1, weight_lb: 39800, valid_until: step(DAY, 4), said: yes_(0), needs: ['delivery contact', 'delivery hours'], have: { '0-street': '100 Sample Street', '0-who': 'Sample Name', '0-reach': 'name@example.com', '0-hours': '7 AM to 3 PM', '0-how': 'fcfs', '1-street': '200 Sample Avenue', '1-how': 'fcfs' } }),
    quote_(4, 'won', -3, 'Gary, IN', 'Tulsa, OK', 'Flatbed', 'Steel coils', 222200, { pickup_on: step(DAY, -1), delivery_on: step(DAY, 1), pieces: 3, weight_lb: 44000, valid_until: step(DAY, 2), said: yes_(-3), load: 'SAMPLE-3', mailed_on: step(DAY, -3) }),
    quote_(5, 'won', -5, 'Detroit, MI', 'Louisville, KY', 'Flatbed', 'Crated machine parts', 111100, { pickup_on: step(DAY, -3), delivery_on: step(DAY, -2), pieces: 4, weight_lb: 12600, valid_until: DAY, said: yes_(-5), load: 'SAMPLE-6' }),
    quote_(6, 'expired', -9, 'Pittsburgh, PA', 'Charlotte, NC', 'Conestoga', 'Aluminum coils', 222200, { pickup_on: step(DAY, -5), delivery_on: step(DAY, -4), pieces: 5, weight_lb: 38000, valid_until: step(DAY, -4) }),
    quote_(7, 'closed', -12, 'Chicago, IL', 'Atlanta, GA', 'Step deck', 'An air handling unit', 333300, { pickup_on: step(DAY, -9), delivery_on: step(DAY, -7), pieces: 1, weight_lb: 14200, size: '28 ft long', valid_until: step(DAY, -7), said: { said: 'no', version: 1, reason: 'timing', at: on(-11, '09:20'), state: 'seen' } }),
    quote_(8, 'expired', -18, 'Houston, TX', 'Mobile, AL', 'Flatbed', 'Pipe', 111100, { pickup_on: step(DAY, -15), delivery_on: step(DAY, -14), pieces: 20, weight_lb: 45000, valid_until: step(DAY, -13) }),
    quote_(9, 'closed', -26, 'Toledo, OH', 'Memphis, TN', 'Flatbed', 'Lumber', 111100, { pickup_on: step(DAY, -23), delivery_on: step(DAY, -22), weight_lb: 46000, valid_until: step(DAY, -21), said: { said: 'no', version: 1, reason: 'price', at: on(-25, '15:05'), state: 'seen' } }),
    quote_(10, 'expired', -33, 'Omaha, NE', 'Kansas City, MO', 'Hotshot', 'A generator', 111100, { pickup_on: step(DAY, -31), delivery_on: step(DAY, -30), pieces: 1, weight_lb: 9200, valid_until: step(DAY, -28) })
  ];
  /* The same quotes in the visitor's own freight. The four newest are written out in sample-freight.js, the older ones went the way of the loads: a shipper asks for the same lanes again. */
  if (S.quotes) quotes.forEach(function (q) {
    var n = +q.quote.slice(8), open = { 1: 0, 11: 0, 2: 1, 3: 2, 6: 3 }[n], a = open != null ? S.quotes[open] : null, x = a ? [a[0], a[1], a[2], a[4], a[5], a[6]] : { 4: X[3], 5: X[6], 7: X[1], 8: X[2], 9: X[4], 10: X[6] }[n]; if (n === 11) x[2] = a[3];
    q.pickup = x[0]; q.delivery = x[1]; q.trailer = x[2]; q.freight = x[3].charAt(0).toUpperCase() + x[3].slice(1); q.pieces = x[4]; q.weight_lb = x[5]; q.size = '';
    if (n === 11 && x[2] !== 'Conestoga') q.tarp = 'No'; if (n === 2) { q.trailer = a[2]; q.tarp = 'No'; q.tarps_in = false; q.rates[0].trailer = a[2]; q.rates[1].trailer = a[3]; }
  });
  quotes[0].version = 2; quotes[0].versions = [copy(quotes[0]), quote_(1, 'replaced', -1, quotes[0].pickup, quotes[0].delivery, quotes[0].trailer, quotes[0].freight, 333300, { pickup_on: step(DAY, 1), delivery_on: step(DAY, 2), pieces: quotes[0].pieces, weight_lb: quotes[0].weight_lb, tarp: 'No', included: 'Straps and chains', valid_until: step(DAY, 4) })];
    function mail_(n, state, d, from, to, trailer, freight, cents, p) { return { how: 'mail', sent_on: step(DAY, d), quote: 'SAMPLE-Q' + n, version: 1, pickup: from, delivery: to, pickup_on: p == null ? null : step(DAY, p), trailer: trailer, freight: freight, total_cents: cents, state: state }; }
  var MAILED = [mail_(21, 'won', -15, 'Cleveland, OH', 'Nashville, TN', 'Step deck', 'Machinery', 222200, -12), mail_(20, 'expired', -21, 'Milwaukee, WI', 'St. Louis, MO', 'Flatbed', 'Steel tubing', 111100, -18), mail_(19, 'won', -29, 'Gary, IN', 'Tulsa, OK', 'Flatbed', 'Steel coils', 222200, -27), mail_(18, 'closed', -38, 'Buffalo, NY', 'Richmond, VA', 'RGN', 'An excavator', 444400, -35), mail_(17, null, -45, 'Grand Rapids, MI', 'Pittsburgh, PA', 'Flatbed', 'Steel beams', 111100, null)];
  if (S.quotes) MAILED.forEach(function (m, i) { var x = [X[2], S.quotes[2], X[3], X[4], X[1]][i], q = x.length === 7; m.pickup = x[0]; m.delivery = x[1]; m.trailer = x[2]; m.freight = x[q ? 4 : 3]; m.freight = m.freight.charAt(0).toUpperCase() + m.freight.slice(1); });
  /* two messages about this freight, as if they were written this week */
  if (S.words) S.words.forEach(function (w, i) { F.sent.add({ id: 's' + i, kind: 'note', at: Date.parse(on(i - 2, i ? '10:20' : '09:05')), about: i ? 'Load SAMPLE-1, ' + X[1][0] + ' to ' + X[1][1] : 'Load SAMPLE-2, ' + X[2][0] + ' to ' + X[2][1], words: w }); });
  var next = 22, PER = 10;      // the office gives 20 at a time. Here fewer, so that "Show older quotes" can be seen
  function rated(r, x) {
    var q = quote_(quotes.length + 1, 'open', 0, r.pickup, r.delivery, r.trailer, '', 333300, { made_on: local(Date.now()), pickup_on: r.day, trucks: r.trucks, per_truck: r.trucks > 1, valid_until: step(DAY, 5) }); q.quote = 'SAMPLE-Q' + next++;
    function n(v) { return +String(v || '').replace(/,/g, '') || 0; } q.freight = x.freight.replace(/^(?:bundles|pieces|pcs|sections|sheets|rolls|racks) of /i, '') || (x.words ? 'As in your request' : ''); q.size = x.size; q.weight_lb = n(x.weight_lb); q.pieces = n(x.pieces); q.tarp = x.tarps; q.tarps_in = x.tarps === 'Yes';      // what they typed stands on their sample rate
    quotes.unshift(q); r.quote = q.quote; F.sent.add(r); return q;
  }
  function flat(t) { return String(t || '').toLowerCase(); }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function drawForm(rush) {
    F.ask({ app: app, view: view, me: WHO, sample: true, urgent: rush, history: function () { return true; }, carry: function () { return carried; }, setCarry: function (c) { carried = c; }, loads: function () { return Promise.resolve(loads); }, map: MAP,
      send: function () { return Promise.resolve('real'); },      // nothing is sent: the page only shows what a customer sees next
      know: function (d) { WHO.name = d.name; WHO.company = d.company; WHO.phone = d.phone; who(); },
      after: function (r, card, x) { if (!r) return; var q = rated(r, x), n = card.querySelector('.pt-next'); desk.fresh(); n.innerHTML = '<b>Your sample rate is here.</b> Luke types a real one himself, and it comes to your email. <a class="btn" href="#/quotes/' + q.quote + '">See the sample rate</a>'; } });
  }
  /* The same screens as the real portal (quote-page.js). The answers come from this page and nowhere else. */
  var NEEDS = ['street addresses', 'contacts', 'hours of operation', 'first come first served or by appointment'];
  function gave(n) { quotes.forEach(function (q) { if (q.quote === n) delete q.needs; }); }
  var bench = { sample: true, drop: function () { carried = null; }, step: PER, write: function (m) { gave(m.about.replace(/^Quote /, '')); return Promise.resolve(true); }, kept: function (about, all) { all.forEach(function (w) { F.sent.add({ id: 'd' + next++, kind: 'note', at: Date.now(), about: about, words: w }); }); }, view: view, form: drawForm, off: function (parts) { if (parts[1] === 'sent') F.request(app, parts[2] || '', { sample: true }); else drawForm(false); }, sent: function () { return F.sent.all(); }, me: function () { return WHO; },
    again: function (q, fields) { carried = { fields: fields, quote: q.id || q.quote, named: q.quote ? 'quote ' + q.quote : 'your last request' }; location.hash = '#/quotes/new'; },
    load: function (q) { return Promise.resolve(loads.filter(function (l) { return l.id === q.load; })[0] || null); }, showLoad: function (l, then) { one(l, '', then); },
    source: {
      quotes: function (x) {
        var a = quotes, day = L.today(); if (x.quote) return Promise.resolve({ on: true, day: day, quotes: copy(a.filter(function (q) { return q.quote === x.quote; })) });
        if (x.find) a = a.filter(function (q) { var all = flat([q.quote, q.pickup, q.delivery, q.freight, q.trailer].join(' ')); return flat(x.find).split(/[\s,]+/).every(function (w) { return all.indexOf(w) >= 0; }); });
        var i = x.before ? a.map(function (q) { return q.quote; }).indexOf(x.before) + 1 : 0, g = { on: true, day: day, quotes: copy(a.slice(i, i + PER)), more: a.length > i + PER }; if (!i && !x.find) { g.mail_history = true; g.mailed = copy(MAILED); } return Promise.resolve(g);
      },
      requests: function () { return Promise.resolve({ on: true, requests: [] }); },
      say: function (w) { var q = quotes.filter(function (y) { return y.quote === w.quote; })[0], r = (q.rates || []).filter(function (y) { return y.pos === w.rate; })[0]; q.said = { said: w.said, version: w.version, reason: w.reason, note: w.note, at: new Date().toISOString(), state: 'open', trailer: r ? r.trailer : null }; if (r) { q.accepted = { rate: r.pos, trailer: r.trailer }; q.total_cents = r.total_cents; } if (w.said === 'yes') q.needs = NEEDS.slice(); q.answers = [copy(q.said)]; return Promise.resolve({ ok: true }); },
      ask: function (w) { var q = quotes.filter(function (y) { return y.quote === w.quote; })[0], n = copy(q); n.quote = 'SAMPLE-Q' + next++; n.version = 1; n.stands = 'open'; n.made_on = local(Date.now()); n.pickup_on = w.on || q.pickup_on; n.delivery_on = null; n.valid_until = step(DAY, 5); n.said = null; n.total_cents = 333300; quotes.unshift(n); return Promise.resolve({ ok: true }); }
    } };
  var desk = window.EFGQuotes.make(bench);

  function part_(x) { try { return decodeURIComponent(x || ''); } catch (e) { return ''; } }
  function account() {
    app.sections('Account', [
      ['who', 'Your details', '<div class="pt-spec"><div class="row"><b>Name</b><span>' + esc(WHO.name) + '</span></div><div class="row"><b>Company</b><span>' + esc(WHO.company) + '</span></div><div class="row"><b>Email</b><span>' + esc(WHO.email) + '</span></div></div><p class="pt-none">On your own portal you change your name and phone here.</p>'],
      ['contact', 'Contact us', '<p>Our phone number is at the top of this page, and our email is at the bottom.</p><p class="ap-all"><a href="#/messages">Send a message</a></p>'],
      window.EFGApp.creditPart
    ], '', 'account');
  }
  function settings(at) {
    app.sections('Settings', [['password', 'Set a password', '<p>You sign in with your email and a password. In the sample there is none.</p>']].concat(P ? [P.settings()] : []), /^(password|prints)$/.test(at) ? at : '', 'settings'); if (P) P.bindSettings(at === 'prints');
  }

  /* ---- the page behind each email, and the ones that are passed on (link-sample.js) */
  var link = window.EFGLinkSample({ view: view, mount: function (h, t, quiet) { app.mount(h, 'link', t, quiet); }, loads: function () { return loads; }, quotes: function () { return quotes; }, docs: docs, file: open, on: on, day: function (n) { return step(DAY, n); }, say: function (w) { bench.source.say(w); return { ok: true }; }, gave: gave, map: MAP });

  /* ---- where it starts for a customer: three of our emails, in our own mail look, and the page behind each one. The rate opens as it is; the truck and the papers ask for a code first, as on the real page */
  function emails() {
    var q = quotes.filter(function (x) { return x.quote === 'SAMPLE-Q1'; })[0], c = loads[1], z = loads.filter(function (l) { return l.id === 'SAMPLE-6'; })[0], logo = document.querySelector('.ab-logo svg').outerHTML;
    function mail(n, subject, h, t, rows, go, b, foot) {
      return '<li class="em"><p class="em-n">' + n + '</p><article class="em-m" aria-label="' + esc(subject) + '"><p class="em-s"><b>Luke Reiter, EFG</b><span>' + esc(subject) + '</span></p><div class="em-band">' + logo + '</div><div class="em-b"><h3>' + esc(h) + '</h3><p>' + esc(t) + '</p><dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl><a class="em-go" href="' + go + '">' + b + '</a><p class="em-f">' + esc(foot) + '</p></div></article></li>';
    }
    app.mount((PICK.picked ? '' : '<section class="ap-p sf-ask" aria-labelledby="sf-h"><h2 id="sf-h">What do you ship?</h2><p>The sample fills with your kind of freight.</p>' + chips() + '</section>') + '<div class="ap-h"><h2 data-focus tabindex="-1">It starts with an email</h2></div><p class="pt-lede em-l">We keep you posted by email. The button in each one opens the page behind it. <a href="#/loads">Go straight to the loads</a></p><ol class="em-all">' +
      mail('1. Your rate', 'Your quote, ' + q.pickup + ' to ' + q.delivery, 'Your quote', 'Here is your rate. Answer this email with a yes, or say yes on the page.', [['Load', q.pickup + ' to ' + q.delivery], ['Trailer', q.trailer], ['Pickup', L.fdate(q.pickup_on)], ['Rate', '$2,222, made up'], ['Good through', L.fdate(q.valid_until)]], '#/l/quote-' + q.quote, 'See the quote', 'Nothing is booked until EFG confirms.') +
      mail('2. Your truck', 'Load ' + c.id + ' is covered', 'Your load is covered', 'The truck is confirmed. Check it before you load it.', [['Load', city(c.origin) + ' to ' + city(c.dest)], ['Pickup', L.win(c.facts.pickup.from, c.facts.pickup.to)], ['Carrier', 'Sample Carrier'], ['USDOT', '0000000'], ['Truck', c.facts.driver.truck]], '#/l/customer-' + c.id, 'See the load', 'Doesn\u2019t match? Don\u2019t load it. Contact us.') +
      mail('3. Delivered', 'Load ' + z.id + ' is delivered, POD attached', 'Your load is delivered', 'It is delivered, and the signed POD is here.', [['Load', city(z.origin) + ' to ' + city(z.dest)], ['Delivered', L.at(z.facts.steps[6].at)], ['PO', 'PO-10341']], '#/l/customer-' + z.id, 'Get the POD', 'Thank you for this load.') + '</ol><section class="em-on" aria-labelledby="em-on-h"><h3 id="em-on-h">Each page can be passed on</h3><p>\u201cSend this on\u201d gives the others only what they need.</p><ul>' + [['plant', c, 'What the plant sees'], ['receiver', loads[0], 'What the receiver sees'], ['payer', z, 'What accounts payable sees']].map(function (x) { return '<li><a href="#/l/' + x[0] + '-' + x[1].id + '">' + x[2] + '</a></li>'; }).join('') + '</ul></section>', 'emails', 'The emails');
  }

  /* ---- what the visitor ships: asked once, on the first screen, and changed any time from the yellow bar */
  function chips() { return '<ul class="sf">' + Object.keys(PICK.all).map(function (k) { var x = PICK.all[k], mine = PICK.picked === k; return '<li><button type="button" data-freight="' + k + '" aria-pressed="' + mine + '"><b>' + esc(x.name) + '</b><span>' + esc(x.eg) + '</span></button></li>'; }).join('') + '</ul>'; }
  function freight() { app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">What do you ship?</h2></div><p class="pt-lede em-l">The sample fills with your kind of freight. Your pick stays on this device.</p>' + chips(), 'freight', 'What do you ship?'); }
  view.addEventListener('click', function (e) { var b = e.target.closest('[data-freight]'); if (b) { if (location.hash === '#/freight') history.replaceState(null, '', '#/loads'); PICK.pick(b.getAttribute('data-freight')); } });
  if (PICK.picked && S.say) { document.querySelector('.sp-strip .sp-what').textContent = 'Made-up ' + S.say + ' loads.'; document.querySelector('.sp-strip .sp-pick').textContent = 'Change freight'; }

  /* ---- the frame: the same bar, menu and list as the real portal, with the loads above */
  /* papers and prints: what is set or pasted here stays in this page and is gone when it closes */
  var hand = { sample: true, view: view, papers: function (l) { return Promise.resolve(docs(l, true)); }, open: open, me: function () { return WHO; }, list: function () { return Promise.resolve({ loads: loads.concat(past), answered: true }); }, every: function () { return Promise.resolve(loads.concat(past).map(function (l) { return { load: l, docs: docs(l, true) }; })); } }, P = window.EFGPapers && (window.EFGPapers.inPage(), window.EFGPapers.make(hand));
  var app = window.EFGApp.make({
    papers: P, sample: true, map: MAP, carry: { load: function (l, back) { carried = { fields: L.again(l, back), load: l, back: back }; location.hash = '#/quotes/new'; }, quote: function (q) { bench.again(q, window.EFGQuotes.reuse(q)); } }, title: 'Sample: ', contact: 'at the number at the top',
    source: { loads: function () { return Promise.resolve({ loads: loads, answered: true, linked: true, as_of: new Date(NOW).toISOString() }); }, quotes: function () { return desk.load(); }, again: function () { desk.fresh(); }, past: function () { return Promise.resolve(past); } },
    leave: function (to) { if (tools && to !== 'tools') tools.hide(); document.body.classList.toggle('lk', to === 'l'); link.leave(); },
    screens: {
      load: function (id, print) { var l = find(id); if (l && print === 'heavy') { if (!window.EFGHeavy.show(l, { app: app, view: view, map: MAP, company: WHO.company, sample: true })) location.replace('#/load/' + id); } else if (l && P && P.has(print)) P.screen(print, l); else if (l) one(l); else location.replace('#/loads'); },
      quotes: function (parts) { desk.route(parts); },
      messages: function (parts) { F.messages({ app: app, me: WHO, sample: true, loads: function () { return Promise.resolve(loads); }, write: function () { return Promise.resolve(true); } }, parts[1] || '', part_(parts[2])); },
      emails: emails,
      freight: freight,
      welcome: function () { app.welcome({ loads: [], answered: true, linked: true, company: WHO.company }); },      // the same first visit as in the real portal
      l: function (parts) { link.show(part_(parts[1])); },
      tools: T && function () { tools.route(location.hash); },
      account: account,
      settings: function (parts) { settings(parts[1] || parts[0]); }
    }
  });
  hand.app = bench.app = app;
  if (P) P.seed(loads[0], { s: 'dispatched', e: '', papers: [] }, Date.parse(on(-1, '09:00')));      // as if somebody looked at this one yesterday, so the marks can be seen
  function who() { app.person({ companies: [{ id: 'sample', name: WHO.company }], name: WHO.name, email: WHO.email }); }
  who(); if (!/^#\/./.test(location.hash)) history.replaceState(null, '', '#/emails');
  app.quietFirst(); app.route();      // the first screen leaves the focus where the page starts
})();
