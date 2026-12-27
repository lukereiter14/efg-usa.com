/* How one load is tracked: the map, the one answer beside it, and the one timeline. Plain JavaScript, no libraries.
 *
 * load-page.js builds the page of a load and calls this file for these three parts, in the portal and in the sample. It asks nobody for anything: the town names (load-map-data.js) and
 * the highways (load-track-data.js) are files of our own, and they are read only when a load is open.
 *
 * RULES IT KEEPS
 *   Not a live map. The truck stands at the last place that was reported, with the time of it, and the page says so. A truck that has not been heard from is never told here.
 *   The line is the usual highway route between the stops, worked out here. The page calls it that. No sensible road found: a straight line, and it says that.
 *   No miles anywhere on a load, not driven and not left, in no words, no data and no label: location, status and expected arrival only (Luke, Dec 27). Road lengths are used here to find the way, and stay here.
 *   Every fact is said once, with its time and its source. Everything passes through EFGLoad.shown first, so what is held stays held.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var P = L.parts, esc = L.esc, city = L.city, at = L.at;
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function big(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  function fact(f, k) { return f.steps.filter(function (s) { return s.key === k; })[0] || { key: k, done: false }; }

  /* ================================================================ one shape for every load: its stops in order, and where the truck was last
   * a stop: {n, kind, city, state, status: planned, there or done, at, came, from, to, day, how}. Two ends make two stops. */
  function road(l) {
    var f = l.facts, a = f && L.stops(l), over = false, there = null, here = null, k = L.stage(f ? f.milestone : l.status);
    if (a) over = fact(f, 'delivered').done;
    else {
      a = [['pickup', l.origin, 'at_pickup', 'picked_up'], ['delivery', l.dest, 'at_delivery', 'delivered']].filter(function (p) { return city(p[1]); }).map(function (p, i) {
        var s = (f ? f[p[0]] : l[p[0]]) || {}, in_ = f ? fact(f, p[2]) : { done: p[0] === 'pickup' && k === 'pickup' }, out = f ? fact(f, p[3]) : { done: k === 'delivered' || p[0] === 'pickup' && k === 'loaded' };
        return { n: i + 1, kind: p[0], city: p[1].city, state: p[1].state, status: out.done ? 'done' : in_.done ? 'there' : 'planned', at: out.done ? out.at : in_.at, source: out.done ? out.source : in_.source, noted: out.done ? out.noted : in_.noted, from: s.from, to: s.to, day: s.date, how: s.how };
      });
      over = k === 'delivered';
    }
    if (over) a.forEach(function (s) { s.status = 'done'; });
    a.forEach(function (s) { if (s.status === 'there') there = s; });
    var last = a.filter(function (s) { return s.status !== 'planned' && s.at; }).map(function (s) { return s.at; }).sort().pop();
    if (f ? f.place : l.last) here = f ? f.place : l.last;
    if (here && (!here.city || isNaN(Date.parse(here.at)))) here = null;
    if (here && (over || there || last && Date.parse(here.at) < Date.parse(last))) here = null;      // a stop is the newer word
    return { stops: a, here: here, there: there, over: over, dead: k === 'cancelled', stage: k, next: a.filter(function (s) { return s.status !== 'done'; })[0] || null, many: a.length > 2 };
  }

  /* ================================================================ the answer: where it is, and what comes next */
  function row(k, v, small) { return v ? '<div><dt>' + k + '</dt><dd>' + v.replace(/\d+:\d\d [AP]M(?: [A-Z]?T)?/g, '<span class="nb">$&</span>') + (small ? '<small>' + small + '</small>' : '') + '</dd></div>' : ''; }
  function due(s) { return s.from ? L.win(s.from, s.to) : s.day ? L.fdate(s.day) : ''; }
  function dueName(s) { return s.how === 'appointment' || s.from && s.how !== 'planned' ? 'Appointment' : 'Planned day'; }
  function dueSmall(s) { return s.from || !s.day ? '' : 'No set time yet'; }
  function where(l, r) {      // [the words, the small line under them]
    var f = l.facts, m = f.milestone, s;
    function src(x) { return x && x.at ? P.said(x.at, x.source, x.noted) : ''; }
    if (r.dead) return ['This load was cancelled', f.cancelled_at ? at(f.cancelled_at) : ''];
    if (r.over) { s = r.many ? r.stops.filter(function (x) { return x.kind === 'delivery'; }).pop() : null; return ['Delivered' + (city(l.dest) || s ? ' in ' + city(s || l.dest) : ''), src(fact(f, 'delivered'))]; }
    if (r.there) return ['At the ' + r.there.kind + ' in ' + city(r.there), src(r.there)];
    if (r.here) return ['Near ' + city(r.here), 'Reported ' + P.said(r.here.at, r.here.source || 'tracking')];
    if (m === 'at_delivery') return ['At the delivery' + (city(l.dest) ? ' in ' + city(l.dest) : ''), src(fact(f, 'at_delivery'))];
    s = r.stops.filter(function (x) { return x.status === 'done'; }).sort(function (x, y) { return (x.at || '') < (y.at || '') ? -1 : 1; }).pop();
    if (s) return [(s.kind === 'pickup' ? 'Loaded in ' : 'Unloaded in ') + city(s), src(s)];
    if (m === 'picked_up') return ['Your freight is loaded', src(fact(f, 'picked_up'))];
    return { booked: ['No truck confirmed yet', ''], truck: ['Covered, truck confirmed', src(fact(f, 'truck'))], dispatched: ['The driver has the load details', src(fact(f, 'dispatched'))], at_pickup: ['The truck is at the pickup', src(fact(f, 'at_pickup'))] }[m] || ['We don\u2019t know the stage of this load right now', ''];
  }
  function answer(l) {
    var f = l.facts, r = road(l), w = where(l, r), n = r.next, h = '', eta = f.eta && Date.parse(f.eta.at) > Date.now() && !r.over && !r.dead && !(L.there(l)), to, last = r.stops[r.stops.length - 1], moving = L.stage(f.milestone) === 'loaded' || r.many && r.stops.some(function (s) { return s.status === 'done'; });
    if (r.dead) h = '';
    else if (r.over) { h = r.stops.filter(function (s) { return s.kind === 'pickup'; }).slice(0, 1).map(function (s) { return row('Loaded', esc(at(s.at)), esc(city(s))); }).join('') + row('Signed POD', fact(f, 'pod').done ? 'On file' : 'Not in yet', fact(f, 'pod').done ? esc(at(fact(f, 'pod').at)) : ''); }
    else {
      to = P.status(l)[1].replace(/^Next: /, '');
      if (!n || !moving && !/^the truck gets to/.test(to) || n.status === 'there') h += row('Next', esc(big(to.replace(/\.$/, ''))));
      if (n && n.status !== 'there' && (moving || /^the truck gets to/.test(to))) h += row('Next stop', esc(city(n)), r.many ? 'Stop ' + n.n + ' of ' + L.total(l, r.stops) + ', ' + n.kind : big(n.kind));
      if (n && n.status !== 'there') h += row(moving || /^the truck gets to/.test(to) ? dueName(n) : n.kind === 'pickup' ? 'Pickup' : 'Delivery', esc(due(n)), dueSmall(n));
      if (!moving && last && last !== n && last.kind === 'delivery') h += row('Delivery', esc(due(last)), dueSmall(last));
      if (eta) h += row('Expected arrival', esc(at(f.eta.at)), (r.many && city(l.dest) ? 'At ' + esc(city(l.dest)) : '') + (r.here && f.eta.said_at === r.here.at && f.eta.source === (r.here.source || 'tracking') ? '' : (r.many && city(l.dest) ? '. ' : '') + (f.eta.said_at ? 'Said ' + esc(P.said(f.eta.said_at, f.eta.source)) : 'We don\u2019t have the time this was said')));
    }
    return '<p class="lt-h"><b>' + esc(w[0]) + '</b></p>' + (w[1] ? '<p class="lt-sub">' + esc(w[1]) + '</p>' : '') + (h ? '<dl class="lt-dl">' + h + '</dl>' : '') +
      '<p class="lp-src lt-asof">' + (f.word && !(r.here && r.here.at === f.word.at) && !r.over ? 'Updated ' + esc(P.said(f.word.at, f.word.source)) + '.<br>' : '') + 'As of ' + esc(at(f.as_of)) + '. <button class="pt-linkbtn" id="lp-again" type="button">Check again</button></p>';
  }

  /* ================================================================ the timeline: stages, stops and what is confirmed, each once */
  function steps(l) {
    var f = l.facts, many = L.stops(l), a = many || road(l).stops, sure = P.known(L.stage(f.milestone)), dead = f.milestone === 'cancelled', nx = many ? L.nextStop(l) : null, rows = [], last = -1, here = -1, over = fact(f, 'delivered').done, next, w = P.waiting(l), drop = a.map(function (s) { return s.kind; }).indexOf('delivery');
    function pend(which) { return w.filter(function (x) { return x.what.indexOf(which) === 0; }).map(function (x) { return '<span class="lp-pend">You asked for ' + esc(x.what === which + '_date' ? L.fdate(x.wanted_on) : city(x)) + '.</span>'; }).join(''); }
    function came(s) { return (l.history || []).filter(function (h) { return s.id && h.stop_id === s.id && (h.key === 'at_pickup' || h.key === 'at_delivery') && h.at; }).sort(function (x, y) { return x.at < y.at ? -1 : 1; })[0]; }      // the line of the history, with who said it and if it was only marked
    function tag(k, t) { return '<span class="lp-sure" data-k="' + k + '">' + t + '</span>'; }
    function plan(s) { return s.how === 'appointment' ? tag('yes', 'Appointment') : s.from || s.day ? tag('plan', 'Planned') : tag('wait', 'No day yet'); }
    function day(s) { return s.from ? L.win(s.from, s.to) : s.day ? L.fdate(s.day) + ', no set time yet' : ''; }
    if (dead) L.stages.forEach(function (g) { var s = fact(f, g.fact); if (s.done) rows.push({ g: g, s: s, on: true }); });
    else if (many) {
      if (drop < 0) drop = a.length;
      L.stages.forEach(function (g) {
        if (g.key === 'pickup') a.slice(0, drop).forEach(function (s) { rows.push({ stop: s, on: s.status !== 'planned' }); }); else rows.push({ g: g, s: fact(f, g.fact), on: fact(f, g.fact).done });
        if (g.key === 'loaded') a.slice(drop).forEach(function (s) { rows.push({ stop: s, on: s.status !== 'planned' }); });
      });
    } else L.stages.forEach(function (g) { var k = g.key === 'pickup' ? 'pickup' : g.key === 'delivered' ? 'delivery' : ''; rows.push({ g: g, s: fact(f, g.fact), on: fact(f, g.fact).done, there: g.key === 'delivered' && !over && fact(f, 'at_delivery').done, end: k && { kind: k, place: city(k === 'pickup' ? l.origin : l.dest), plan: f[k] || {} } }); });
    if (sure || dead) rows.forEach(function (r, i) { if (r.on) last = i; if (r.stop ? r.stop.status === 'there' : r.there) here = i; });
    if (here < 0 || over) here = over || dead ? -1 : last;
    next = over || dead ? -1 : last + 1; if (nx && !over) rows.forEach(function (r, i) { if (r.stop && r.stop.n === nx.n && !r.on && i < last) next = i; });
    var html = rows.map(function (r, i) {
      var s = r.stop, e = r.end, end = r.g && r.g.key === 'delivered', st = !(sure || dead) || !r.on && !r.there ? 'later' : i === here && !(end && r.on) ? 'now' : 'done', isNext = sure && !r.on && !r.there && i === next, words = [], more = [], mark = '', c, x, p;
      if (s) {
        c = came(s); p = P.stopLoad(s);
        if (r.on) {
          if (s.status === 'done') { if (c && c.at !== s.at) words.push(c.noted ? 'Arrival: ' + P.said(c.at, c.source, true) : 'Arrived ' + at(c.at)); words.push('Done' + (s.at ? ' ' + P.said(s.at, s.source) : '')); } else words.push('Truck is there' + (s.at ? ' since ' + P.said(s.at, s.source) : c ? c.noted ? '. ' + P.said(c.at, c.source, true) : ' since ' + P.said(c.at, c.source) : ''));
        } else if (over) words.push('No word on this step'); else { mark = plan(s); more.push('<b>' + esc(day(s)) + '</b>'); }
        x = [trim(s.site), p].filter(Boolean).join(', '); if (x) more.push(esc(x)); if (trim(s.say)) more.push('EFG: ' + esc(trim(s.say)));
        x = (s === a[0] ? pend('pickup') : '') + (s === a[a.length - 1] ? pend('delivery') : '');
      } else {
        x = end && !many && fact(f, 'at_delivery'); if (x && x.done && r.on) words.push(x.noted ? 'Arrival: ' + P.said(x.at, x.source, true) : 'Arrived ' + at(x.at));      // the arrival belongs to the delivery, not to Loaded
        words.push(r.there ? 'Truck is there' + (!x.at ? '' : x.noted ? '. ' + P.said(x.at, x.source, true) : ' since ' + P.said(x.at, x.source)) : r.on ? (x && x.done ? 'Done ' : '') + P.said(r.s.at, r.s.source, r.s.noted) : !sure ? 'Not known' : isNext ? 'Next' : i < last ? 'No word on this step' : 'Not yet');
        if (r.g.fact === 'truck') { if (r.on) more.push('A carrier accepted the load'); else if (sure && isNext) mark = tag('wait', 'Waiting on a carrier'); }
        x = r.g.also && r.g.also !== 'at_delivery' && fact(f, r.g.also); if (x && x.done) words.push(P.also[r.g.also] + ': ' + P.said(x.at, x.source, x.noted));
        if (e && !r.on && !(e.kind === 'pickup' && fact(f, 'picked_up').done)) {
          p = e.plan; mark = plan({ how: p.how, from: p.from, day: p.date }); if (sure && !isNext && !r.there) words = []; x = day({ from: p.from, to: p.to, day: p.date });
          if (x) more.push('<b>' + esc(x) + '</b>'); if (p.said_at) more.push('<span class="lp-src">' + (p.how === 'appointment' ? 'Appointment set ' : '') + esc(P.said(p.said_at, p.source)) + '</span>');
        }
        x = e ? pend(e.kind) : '';
      }
      return '<li data-state="' + st + '"' + (isNext ? ' data-next' : '') + ' data-key="' + (s ? 'stop' : r.g.fact) + '">' + (s ? '<span class="lp-sn" aria-hidden="true">' + s.n + '</span>' : '<span class="pt-hex" aria-hidden="true"></span>') +
        '<div class="lt-t"><span class="pt-sn"><b>' + (s ? P.kindName(s) + ', ' + esc(city(s)) : end && e && !r.on ? 'Delivery' : r.g.label) + '</b>' + (e && e.place ? '<span class="lt-pl">, ' + esc(e.place) + '</span>' : '') + '<span class="pt-sr"> (' + (s ? 'stop ' + s.n + ', ' : '') + (!(sure || dead) ? 'not known' : st === 'now' ? s || r.there ? r.there || s.status === 'there' ? 'the truck is here' : 'last step reached' : many ? 'last step reached' : 'current stage' : r.on ? 'done' : isNext ? 'next' : 'not yet') + ')</span></span>' + mark + '</div>' +
        words.map(function (t) { return '<span class="pt-when">' + esc(t) + '</span>'; }).join('') + more.map(function (t) { return '<span class="lt-m">' + t + '</span>'; }).join('') + x + '</li>';
    }).join('');
    if (dead) html += '<li data-state="off" data-key="cancelled"><span class="pt-hex" aria-hidden="true"></span><div class="lt-t"><span class="pt-sn"><b>Cancelled</b></span></div>' + (f.cancelled_at ? '<span class="pt-when">' + esc(P.said(f.cancelled_at, 'efg')) + '</span>' : '') + '</li>';
    return '<ol class="pt-steps lt-steps">' + html + '</ol>' + (f.stops_as_of && many ? '<p class="lp-src">Stops as of ' + esc(at(f.stops_as_of)) + '</p>' : '');
  }

  /* ================================================================ the highways */
  var MI = 3958.8 / 6500, net = null, got = {};      // MI: miles in one unit of the picture (4875 by 3050)
  function need(src, name) {
    if (window[name]) return Promise.resolve(window[name]);
    if (!got[src]) got[src] = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = function () { if (window[name]) ok(window[name]); else bad(new Error('no map')); }; s.onerror = function () { delete got[src]; bad(new Error('no map')); }; document.head.appendChild(s); });
    return got[src];
  }
  function roads(d) {      // unpack once. e: {k, name, m: miles, p: [x, y, x, y ...], u: length of the line, a, z: its two junctions}
    if (net) return net; var t = d.roads, i = 0, x = 0, y = 0, E = [], at_ = {}, N = [];
    function sign(c) { return c - 35 - (c > 92 ? 1 : 0) - (c > 96 ? 1 : 0); }
    function num() { var v = 0, k = 1, c; while ((c = sign(t.charCodeAt(i++))) >= 45) { v += (c - 45) * k; k *= 45; } return v + c * k; }
    function sig() { var v = num(); return v % 2 ? -(v + 1) / 2 : v / 2; }
    function node(x, y) { var k = x * 1e5 + y; if (at_[k] == null) { at_[k] = N.length; N.push([]); } return at_[k]; }
    while (i < t.length) {
      var e = { k: num(), name: d.names[num()], m: num() / 10, p: [], u: 0 }, n = num(), j; for (j = 0; j < n; j++) { x += sig(); y += sig(); e.p.push(x / 2, y / 2); }
      for (j = 2; j < e.p.length; j += 2) e.u += Math.hypot(e.p[j] - e.p[j - 2], e.p[j + 1] - e.p[j - 1]);
      e.box = [1e9, 1e9, -1e9, -1e9]; for (j = 0; j < e.p.length; j += 2) { e.box = [Math.min(e.box[0], e.p[j]), Math.min(e.box[1], e.p[j + 1]), Math.max(e.box[2], e.p[j]), Math.max(e.box[3], e.p[j + 1])]; }
      e.a = node(e.p[0] * 2, e.p[1] * 2); e.z = node(x, y); e.w = e.m * d.slow[e.k]; N[e.a].push(e); if (e.z !== e.a) N[e.z].push(e); E.push(e);
    }
    return net = { E: E, N: N, slow: d.slow };
  }
  var FAR = 60;
  /* The road a town sits on: the nearest one, a bigger road before a smaller one that is hardly nearer. */
  function snap(G, p) {
    var best = 1e9, hit = null; G.E.forEach(function (e) {
      if (p.x < e.box[0] - FAR || p.x > e.box[2] + FAR || p.y < e.box[1] - FAR || p.y > e.box[3] + FAR) return;
      for (var j = 2, u = 0; j < e.p.length; j += 2) { var ax = e.p[j - 2], ay = e.p[j - 1], vx = e.p[j] - ax, vy = e.p[j + 1] - ay, n = vx * vx + vy * vy, s = n ? Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / n)) : 0, qx = ax + s * vx, qy = ay + s * vy, d = Math.hypot(p.x - qx, p.y - qy), c = d + e.k * 1.5; if (c < best && d < FAR) { best = c; hit = { e: e, j: j, u: u + s * Math.sqrt(n), x: qx, y: qy, d: d }; } u += Math.sqrt(n); }
    });
    return hit;
  }
  function part(e, u0, u1) {      // the piece of a road between two lengths along it, in that direction
    var back = u1 < u0, a = back ? u1 : u0, b = back ? u0 : u1, o = [], u = 0, j; function on(j, s) { return [e.p[j - 2] + (e.p[j] - e.p[j - 2]) * s, e.p[j - 1] + (e.p[j + 1] - e.p[j - 1]) * s]; }
    for (j = 2; j < e.p.length; j += 2) { var n = Math.hypot(e.p[j] - e.p[j - 2], e.p[j + 1] - e.p[j - 1]); if (n) { if (!o.length && a <= u + n) o.push(on(j, Math.max(0, (a - u) / n))); if (o.length) { if (b <= u + n) { o.push(on(j, (b - u) / n)); break; } o.push([e.p[j], e.p[j + 1]]); } } u += n; }
    return back ? o.reverse() : o;
  }
  /* The quickest way from one point to the other: {p: points, m: miles, by: [[name, miles]]}, or null. */
  function path(G, a, b) {
    var s = snap(G, a), t = snap(G, b), D = [], by = [], done = [], H = [], best = 1e9, end = null, crow = Math.hypot(a.x - b.x, a.y - b.y) * MI, i; if (!s || !t) return null;
    function put(w, k) { var i = H.push([w, k]) - 1, j, x; while (i && H[j = (i - 1) >> 1][0] > H[i][0]) { x = H[i]; H[i] = H[j]; H[j] = x; i = j; } }
    function pop() { var r = H[0], l = H.pop(), i = 0, j, x; if (H.length) { H[0] = l; while ((j = 2 * i + 1) < H.length) { if (j + 1 < H.length && H[j + 1][0] < H[j][0]) j++; if (H[i][0] <= H[j][0]) break; x = H[i]; H[i] = H[j]; H[j] = x; i = j; } } return r; }
    function go(k, w, from) { if (D[k] == null || w < D[k]) { D[k] = w; by[k] = from; put(w, k); } }
    function cost(e, u) { return e.u ? e.w * u / e.u : 0; }
    if (s.e === t.e) best = cost(s.e, Math.abs(s.u - t.u));
    go(s.e.a, cost(s.e, s.u), null); go(s.e.z, cost(s.e, s.e.u - s.u), null);
    while (H.length) {
      var q = pop(), k = q[1]; if (done[k]) continue; if (q[0] >= best) break; done[k] = 1;
      if (k === t.e.a && q[0] + cost(t.e, t.u) < best) { best = q[0] + cost(t.e, t.u); end = [k, 0]; } if (k === t.e.z && q[0] + cost(t.e, t.e.u - t.u) < best) { best = q[0] + cost(t.e, t.e.u - t.u); end = [k, t.e.u]; }
      for (i = 0; i < G.N[k].length; i++) { var e = G.N[k][i]; go(e.a === k ? e.z : e.a, q[0] + e.w, [k, e]); }
    }
    if (best > 1e8) return null;
    var out = { p: [], m: (s.d + t.d) * MI * 1.2, by: [] }, chain = [], first;
    function add(e, u0, u1) { var m = e.u ? e.m * Math.abs(u1 - u0) / e.u : 0, l = out.by[out.by.length - 1]; part(e, u0, u1).forEach(function (p) { out.p.push(p); }); out.m += m; if (l && l[0] === e.name) l[1] += m; else out.by.push([e.name, m]); }
    if (!end) add(s.e, s.u, t.u);
    else { for (k = end[0]; by[k]; k = by[k][0]) chain.unshift([by[k][1], k]); first = k; add(s.e, s.u, first === s.e.a && (first !== s.e.z || s.u < s.e.u / 2) ? 0 : s.e.u); chain.forEach(function (c) { add(c[0], c[0].z === c[1] ? 0 : c[0].u, c[0].z === c[1] ? c[0].u : 0); }); add(t.e, end[1], t.u); }
    out.p.unshift([a.x, a.y]); out.p.push([b.x, b.y]);
    return out.m > crow * 1.7 + 45 ? null : out;      // a way round that long is no usual route
  }
  function point(m, p) {
    if (!p || !p.city || !m.towns[p.state]) return null;
    var want = function (s) { return s.toLowerCase().replace(/[^a-z]/g, '').replace(/^saint/, 'st').replace(/^mount/, 'mt').replace(/^fort/, 'ft'); }, w = want(p.city), list = m.towns[p.state].split('|');
    for (var i = 0; i < list.length; i++) { var t = list[i], n = t.length - 6; if (want(t.slice(0, n)) === w) return { x: parseInt(t.slice(n, n + 3), 36), y: parseInt(t.slice(n + 3), 36) }; }
    return null;
  }
  function len(p) { var u = 0, i; for (i = 1; i < p.length; i++) u += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return u; }
  function near(way, q) {      // the nearest place on a way: how far off, and how far along
    var best = { d: 1e9 }, u = 0, i; for (i = 1; i < way.length; i++) { var a = way[i - 1], vx = way[i][0] - a[0], vy = way[i][1] - a[1], n = vx * vx + vy * vy, s = n ? Math.max(0, Math.min(1, ((q.x - a[0]) * vx + (q.y - a[1]) * vy) / n)) : 0, x = a[0] + s * vx, y = a[1] + s * vy, d = Math.hypot(q.x - x, q.y - y); if (d < best.d) best = { d: d, i: i, x: x, y: y, u: u + s * Math.sqrt(n) }; u += Math.sqrt(n); }
    return best;
  }
  /* The whole trip: what is driven, what is ahead, where the truck stands. G: the highways, or null for straight lines. */
  function trip(l, r, m, G) {
    var lost = [], S = r.stops.map(function (s) { var p = point(m, s); if (!p && city(s) && lost.indexOf(city(s)) < 0) lost.push(city(s)); return { s: s, p: p }; }).filter(function (x) { return x.p; }), here = r.here && point(m, r.here), straight = !G, legs = [], by = [];
    if (r.here && !here) lost.push(city(r.here));
    var been = S.filter(function (x) { return x.s.status !== 'planned'; }), togo = S.filter(function (x) { return x.s.status === 'planned'; }), seen = (l.history || []).filter(function (h) { return h.key === 'place' && h.at; }).sort(function (x, y) { return x.at < y.at ? -1 : 1; }).map(function (h) { return { t: h.at, p: point(m, h) }; }).filter(function (x) { return x.p; });
    been.sort(function (x, y) { return x.s.at && y.s.at && x.s.at !== y.s.at ? x.s.at < y.s.at ? -1 : 1 : x.s.n - y.s.n; });
    function leg(a, b) { if (a.x === b.x && a.y === b.y) return { p: [[a.x, a.y], [b.x, b.y]], m: 0, by: [] }; var w = G && path(G, a, b); if (!w) { straight = true; w = { p: [[a.x, a.y], [b.x, b.y]], m: null, by: [] }; } return w; }
    /* from a to b by way of what was reported on the road between, where the usual route does not already pass there */
    function legVia(a, b, t0, t1) {
      var w = leg(a, b), off = seen.filter(function (x) { return (!t0 || x.t > t0) && (!t1 || x.t <= t1) && near(w.p, x.p).d > 28; }), q = a, all; if (!off.length || w.m == null) return [w];
      all = off.map(function (x) { var y = leg(q, x.p); q = x.p; return y; }).concat([leg(q, b)]); return all.every(function (y) { return y.m != null; }) && all.reduce(function (s, y) { return s + y.m; }, 0) < w.m * 1.6 + 60 ? all : [w];
    }
    function take(ws, gone) { ws.forEach(function (w) { w.gone = gone; legs.push(w); }); }
    var i, lastB = been[been.length - 1], n = togo[0], truck = null, w, c;
    for (i = 1; i < been.length; i++) take(legVia(been[i - 1].p, been[i].p, been[i - 1].s.at, been[i].s.at), true);
    if (r.there && lastB) truck = { x: lastB.p.x, y: lastB.p.y };
    if (here) {
      truck = here; w = lastB && n ? leg(lastB.p, n.p) : null; c = w && w.m != null && near(w.p, here); if (c && seen.some(function (x) { return x.t > (lastB.s.at || '') && x.t < r.here.at && near(w.p, x.p).d > 28; })) c = null;      // it went another way: the line goes that way too
      if (c && c.d <= 28) {      // on the usual route: the truck stands on the line
        var U = len(w.p) || 1, a = { p: w.p.slice(0, c.i).concat([[c.x, c.y]]), m: w.m * c.u / U, by: w.by, gone: true }, b = { p: [[c.x, c.y]].concat(w.p.slice(c.i)), m: w.m * (1 - c.u / U), by: [], gone: false }; legs.push(a, b); truck = { x: c.x, y: c.y };
      } else { if (lastB) take(legVia(lastB.p, here, lastB.s.at, r.here.at), true); if (n) take([leg(here, n.p)], false); }
    } else if (lastB && n) take([leg(lastB.p, n.p)], false);
    for (i = 1; i < togo.length; i++) take([leg(togo[i - 1].p, togo[i].p)], false);
    legs.forEach(function (w) { w.by.forEach(function (b) { if (b[0]) { var o = by.filter(function (x) { return x[0] === b[0]; })[0]; if (o) o[1] += b[1]; else by.push(b.slice()); } }); });
    var total = legs.reduce(function (s, w) { return s + (w.m || 0); }, 0);
    return { S: S, legs: legs, line: legs.some(function (w) { return len(w.p) > 0; }), on: truck && here && G ? (snap(G, truck) || { e: {} }).e.name : '', truck: truck, here: !!here, lost: lost, straight: straight, by: by.filter(function (b) { return total && b[1] > Math.max(18, total * .07); }).slice(0, 4).map(function (b) { return b[0]; }) };
  }

  /* ================================================================ the picture */
  var TOWNS = 'Chicago, IL|Detroit, MI|Indianapolis, IN|Saint Louis, MO|Kansas City, MO|Minneapolis, MN|Milwaukee, WI|Columbus, OH|Cleveland, OH|Cincinnati, OH|Pittsburgh, PA|Philadelphia, PA|New York City, NY|Boston, MA|Buffalo, NY|Albany, NY|Baltimore, MD|Richmond, VA|Charlotte, NC|Raleigh, NC|Atlanta, GA|Nashville, TN|Memphis, TN|Knoxville, TN|Louisville, KY|Birmingham, AL|Jacksonville, FL|Orlando, FL|Miami, FL|Tampa, FL|New Orleans, LA|Little Rock, AR|Dallas, TX|Houston, TX|San Antonio, TX|El Paso, TX|Amarillo, TX|Oklahoma City, OK|Tulsa, OK|Wichita, KS|Omaha, NE|Des Moines, IA|Denver, CO|Albuquerque, NM|Phoenix, AZ|Tucson, AZ|Las Vegas, NV|Los Angeles, CA|San Diego, CA|Sacramento, CA|San Francisco, CA|Fresno, CA|Portland, OR|Seattle, WA|Spokane, WA|Boise, ID|Salt Lake City, UT|Billings, MT|Fargo, ND|Sioux Falls, SD|Rapid City, SD|Cheyenne, WY|Jackson, MS|Mobile, AL|Savannah, GA|Columbia, SC|Charleston, WV|Roanoke, VA|Toledo, OH|Fort Wayne, IN|Grand Rapids, MI|Springfield, IL|Springfield, MO|Peoria, IL|Evansville, IN|Lexington, KY|Chattanooga, TN|Shreveport, LA|Lubbock, TX|Green Bay, WI|Harrisburg, PA|Syracuse, NY|Portland, ME'.split('|');
  /* The land without Alaska and Hawaii: the picture carries them in its lower left corner, far from where they are. */
  function main(land) { return land.split(/(?=M)/).filter(function (p) { var a = /^M(-?\d+) (-?\d+)/.exec(p); return !(a && +a[1] < 1600 && +a[2] > 2480); }).join(''); }
  var pen = null;
  function wide(t, px, w) { pen = pen || document.createElement('canvas').getContext('2d'); pen.font = (w || 700) + ' ' + px + 'px Overpass,Arial,sans-serif'; return pen.measureText(t).width; }
  function beside() { return window.matchMedia('(min-width:1000px)').matches; }      // the answer stands beside the map, and the map is as high as the answer
  function f1(n) { return Math.round(n * 10) / 10; }
  function picture(box, l, r, m, d, t) {
    var W = Math.round(box.clientWidth), small = W < 560, ex = !!d, H, pts = [], pad = small ? [54, 30, 44, 30] : [72, 84, 56, 84], one = !r.many; if (!W) return;
    H = small ? Math.round(Math.min(W * .98, 400)) : beside() ? Math.max(440, Math.round(box.clientHeight)) : Math.round(Math.min(W * .62, 620));
    t.legs.forEach(function (w) { pts = pts.concat(w.p); }); t.S.forEach(function (s) { pts.push([s.p.x, s.p.y]); }); if (t.truck) pts.push([t.truck.x, t.truck.y]);
    var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; pts.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    var s = Math.min((W - pad[1] - pad[3]) / Math.max(x1 - x0, 1), (H - pad[0] - pad[2]) / Math.max(y1 - y0, 1), Math.min(W, H * 1.4) / 190), ox = (W + pad[3] - pad[1]) / 2 - (x0 + x1) / 2 * s, oy = (H + pad[0] - pad[2]) / 2 - (y0 + y1) / 2 * s;
    function X(x) { return f1(x * s + ox); } function Y(y) { return f1(y * s + oy); }
    function line(p) { var o = '', lx, ly; p.forEach(function (q, i) { var x = X(q[0]), y = Y(q[1]); if (i && Math.abs(x - lx) < .4 && Math.abs(y - ly) < .4 && i < p.length - 1) return; o += (i ? 'L' : 'M') + x + ' ' + y; lx = x; ly = y; }); return o; }
    function flat(p) {      // points closer than a pixel to the line between their neighbours go
      var q = p.map(function (a) { return [a[0] * s + ox, a[1] * s + oy]; }), keep = [], go = [[0, q.length - 1]]; keep[0] = keep[q.length - 1] = 1;
      while (go.length) { var g = go.pop(), a = q[g[0]], b = q[g[1]], n = Math.hypot(b[0] - a[0], b[1] - a[1]), m = 1.3, k = 0, i, v; for (i = g[0] + 1; i < g[1]; i++) { v = n < .01 ? Math.hypot(q[i][0] - a[0], q[i][1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - q[i][1]) - (a[0] - q[i][0]) * (b[1] - a[1])) / n; if (v > m) { m = v; k = i; } } if (k) { keep[k] = 1; go.push([g[0], k], [k, g[1]]); } }
      return q.filter(function (a, i) { return keep[i]; });
    }
    function curve(p) {
      var q = flat(p), o = 'M' + f1(q[0][0]) + ' ' + f1(q[0][1]), i; if (q.length < 3) return o + 'L' + f1(q[q.length - 1][0]) + ' ' + f1(q[q.length - 1][1]);
      for (i = 1; i < q.length - 1; i++) { var a = q[i - 1], b = q[i], c = q[i + 1], u = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(7, u / 2, v / 2); o += 'L' + f1(b[0] - (b[0] - a[0]) / u * k) + ' ' + f1(b[1] - (b[1] - a[1]) / u * k) + 'Q' + f1(b[0]) + ' ' + f1(b[1]) + ' ' + f1(b[0] + (c[0] - b[0]) / v * k) + ' ' + f1(b[1] + (c[1] - b[1]) / v * k); }
      return o + 'L' + f1(q[i][0]) + ' ' + f1(q[i][1]);
    }
    var h = '', view = [-ox / s, -oy / s, (W - ox) / s, (H - oy) / s], two = 'transform="translate(' + f1(ox) + ' ' + f1(oy) + ') scale(' + (s / 2).toFixed(4) + ')"', full = 'transform="translate(' + f1(ox) + ' ' + f1(oy) + ') scale(' + s.toFixed(4) + ')"';
    if (ex) h += '<g ' + two + '><path class="lt-by" d="' + d.land + '"/><path class="lt-prov" d="' + d.prov + '"/><path class="lt-sea" d="' + d.lakes + '"/></g>';
    h += '<g ' + full + '><path class="lt-us" d="' + main(m.land) + '"/>' + (ex ? '' : '<path class="lt-lines" d="' + m.lines + '"/>') + '</g>'; if (ex) h += '<g ' + two + '><path class="lt-sea" d="' + d.inland + '"/></g><g ' + full + '><path class="lt-lines" d="' + m.lines + '"/></g>';
    if (ex && net) { var web = ['', '']; net.E.forEach(function (e) { if (e.k > (s > 1.1 ? 3 : 2) || e.box[2] < view[0] || e.box[0] > view[2] || e.box[3] < view[1] || e.box[1] > view[3]) return; var p = []; for (var j = 0; j < e.p.length; j += 2) p.push([e.p[j], e.p[j + 1]]); web[e.k > 1 ? 1 : 0] += line(p); }); h += '<path class="lt-r2" d="' + web[1] + '"/><path class="lt-r1" d="' + web[0] + '"/>'; }
    /* the way: a dark edge under it first, so that it stands off every road it crosses */
    var gone = t.legs.filter(function (w) { return w.gone; }).map(function (w) { return curve(w.p); }).join(''), togo = t.legs.filter(function (w) { return !w.gone; }).map(function (w) { return curve(w.p); }).join('');
    h += '<path class="lt-edge" d="' + gone + togo + '"/>' + (togo ? '<path class="lt-togo' + (t.straight ? ' lt-dash' : '') + '" d="' + togo + '"/>' : '') + (gone ? '<path class="lt-gone" d="' + gone + '"/>' : '');

    /* names: each takes the first place that is free */
    var taken = [], dots = [], names = '', marks = '', way = []; t.legs.forEach(function (w) { var lx = -99, ly = -99; w.p.forEach(function (q, i) { var x = X(q[0]), y = Y(q[1]), n, k; if (i) { n = Math.ceil(Math.hypot(x - lx, y - ly) / 7); for (k = 1; k <= n && n < 400; k++) way.push([lx + (x - lx) * k / n, ly + (y - ly) * k / n]); } lx = x; ly = y; }); });
    function onTruck(b, air) { return !!t.truck && Math.hypot(Math.max(b[0] - tx, 0, tx - b[2]), Math.max(b[1] - ty, 0, ty - b[3])) < T + air; }
    function hits(b, air) { return onTruck(b, air) || taken.some(function (o) { return b[0] < o[2] + air && o[0] < b[2] + air && b[1] < o[3] + air && o[1] < b[3] + air; }); }
    function onWay(b) { return way.filter(function (p) { return p[0] > b[0] - 3 && p[0] < b[2] + 3 && p[1] > b[1] - 3 && p[1] < b[3] + 3; }).length; }
    function name(x, y, rows, g0, must, cls) {      // rows: [[words, size, weight, class]]. g: how far from the middle of its mark
      var w = Math.max.apply(0, rows.map(function (q) { return wide(q[0], q[1], q[2]); })), hh = rows.reduce(function (a, q) { return a + q[1] * 1.22; }, 0), best = 1e9, hit = null, g;
      (must ? [0, 10, 22, 36, 52] : [0]).forEach(function (far) { if (best < 100) return; g = g0 + far; [[g, -hh / 2, 0], [-g - w, -hh / 2, 1], [-w / 2, -g - hh, 2], [-w / 2, g, 2], [g * .7, -g * .7 - hh, 3], [g * .7, g * .7, 3], [-g * .7 - w, -g * .7 - hh, 3], [-g * .7 - w, g * .7, 3]].forEach(function (c, i) {
        var bx = x + c[0], by = y + c[1], sl = Math.max(8 - bx, 0) + Math.min(W - 8 - bx - w, 0), b; if (Math.abs(sl) && c[2] !== 2) { if (!must) return; } bx += sl; b = [bx, by, bx + w, by + hh]; if (b[1] < 6 || b[3] > H - 6) { if (!must) return; } if (onTruck(b, 3)) return;      // a name never covers the truck
        var n = onWay(b) * 3 + (hits(b, 4) ? 500 : 0) + (b[1] < 6 || b[3] > H - 6 ? 900 : 0) + Math.abs(sl) * (c[2] === 2 ? .06 : 4) + i * .6 + far; if (n < best) { best = n; hit = b; }
      }); });
      if (!hit || !must && best >= 12) return false; taken.push(hit);
      var ty = hit[1]; names += '<g class="lt-nm' + (cls ? ' ' + cls : '') + '">' + rows.map(function (q) { var o = '<text x="' + f1(hit[0]) + '" y="' + f1(ty + q[1] * .92) + '" font-size="' + q[1] + '" class="' + q[3] + '">' + esc(q[0]) + '</text>'; ty += q[1] * 1.22; return o; }).join('') + '</g>'; return true;
    }
    var pins = []; t.S.forEach(function (o) { var q = pins.filter(function (z) { return z.p.x === o.p.x && z.p.y === o.p.y; })[0]; if (q) { q.n += ', ' + o.s.n; q.all.push(o.s); if (o.s.status === 'planned') q.on = false; } else pins.push({ p: o.p, n: String(o.s.n), s: o.s, all: [o.s], on: o.s.status !== 'planned' }); });
    var R = small ? 11 : 13;
    if (t.truck) { var tx = X(t.truck.x), ty = Y(t.truck.y), T = small ? 18 : 21; }
    pins.forEach(function (q) { var x = X(q.p.x), y = Y(q.p.y), w = one ? 0 : Math.max(0, wide(q.n, 13) - 9) / 2; q.x = x; q.y = y; q.w = w; q.at = t.truck && Math.hypot(x - tx, y - ty) < 3; });      // at: the truck stands on this stop
    /* pins too close to read step apart, and a pin half under the truck steps aside: the truck stays where it is */
    for (var go = 0; go < 24; go++) { var still = true; pins.forEach(function (q, i) {
      if (q.at) return; var r_ = one ? R - 3 : R;
      function off(x, y, min, half) { var dx = q.x - x, dy = q.y - y, n = Math.hypot(dx, dy) || 1, k = (min - n) * (half ? .5 : 1); if (k < .3) return 0; q.x += dx / n * k; q.y += dy / n * k; still = false; return [dx / n * k, dy / n * k]; }
      if (t.truck) off(tx, ty, T + r_ + q.w - 1); pins.forEach(function (z, j) { if (j <= i || z.at) return; var m = off(z.x, z.y, 2 * r_ + q.w + z.w - 1, true); if (m) { z.x -= m[0]; z.y -= m[1]; } }); }); if (still) break; }
    pins.forEach(function (q) { q.x = f1(q.x); q.y = f1(q.y); taken.push([q.x - R - q.w, q.y - R, q.x + R + q.w, q.y + R]); });
    pins.forEach(function (q) {
      if (one) marks += '<g class="lt-pin" data-on="' + q.on + '"><circle cx="' + q.x + '" cy="' + q.y + '" r="' + (R - 3) + '"/><circle class="lt-in" cx="' + q.x + '" cy="' + q.y + '" r="' + (R - 8) + '"/></g>';
      else marks += '<g class="lt-pin lt-num" data-on="' + q.on + '"><rect x="' + f1(q.x - R - q.w) + '" y="' + f1(q.y - R) + '" width="' + f1(2 * (R + q.w)) + '" height="' + 2 * R + '" rx="' + R + '"/><text x="' + q.x + '" y="' + f1(q.y + 4.6) + '" font-size="13" text-anchor="middle">' + q.n + '</text></g>';
    });
    if (t.truck) marks += '<g class="lt-truck" transform="translate(' + tx + ' ' + ty + ')"><circle r="' + T + '"/><path transform="scale(' + (T / 16).toFixed(3) + ')" d="M-12 1.2h14.6v2.6H-12zM4 -5.6h4.3l3.7 4.4v5H4zM5.6 -4v3h4.1l-2.4-3z" fill-rule="evenodd"/>' + [-8.8, -4, 8].map(function (c) { return '<circle class="lt-wh" cx="' + f1(c * T / 16) + '" cy="' + f1(5 * T / 16) + '" r="' + f1(2.3 * T / 16) + '"/>'; }).join('') + '</g>';
    var A = small ? 14 : 16, B = small ? 12.5 : 13.5;
    /* Always with a name: where the truck stands and the next stop, the two ends, and every stop when there are four or fewer. */
    var coming = r.stops.filter(function (z) { return z.status === 'planned'; })[0], order = pins.map(function (q, i) { return { q: q, k: q.at ? 0 : q.all.indexOf(coming) >= 0 ? 1 : !i || i === pins.length - 1 ? 2 : r.stops.length <= 4 ? 3 : 4, i: i }; }).sort(function (a, b) { return a.k - b.k || a.i - b.i; });
    function call(o) { var q = o.q; name(q.x, q.y, [[city(q.s), A, 700, 'lt-n1']].concat(one ? [[q.all.length > 1 ? 'Pickup and delivery' : P.kindName(q.s), B, 400, 'lt-n2']] : []), (q.at ? T : R) + 6 + q.w, o.k < 4); }
    function close(o) { return !!t.truck && t.here && !o.q.at && Math.hypot(o.q.x - tx, o.q.y - ty) < 2 * T + R; }      // a pin right beside the truck takes its name first: the name of the truck has more room to go
    order.filter(close).forEach(call);
    if (t.truck && t.here) name(tx, ty, [['Near ' + city(r.here), A, 700, 'lt-n1']], T + 7, true, 'lt-nt');
    order.filter(function (o) { return !close(o); }).forEach(call);
    if (ex) {
      (t.on ? [t.on] : []).concat(t.by.filter(function (n) { return n !== t.on; })).forEach(function (n) {      // the sign of each highway once, on a free stretch of it; the road the truck is on first, and near the truck
        var mine = n === t.on, w = wide(n, 11) + 12, hit = null, best = 1e9; t.legs.forEach(function (g) { g.p.forEach(function (q, i) { if (!i || !i % 2) return; var u = [(q[0] + g.p[i - 1][0]) / 2, (q[1] + g.p[i - 1][1]) / 2], e = t.road(u, n), x = X(u[0]), y = Y(u[1]), b = [x - w / 2, y - 9, x + w / 2, y + 9], c; if (!e || b[0] < 6 || b[2] > W - 6 || b[1] < 6 || b[3] > H - 6 || hits(b, mine ? 3 : 6)) return; c = mine ? -Math.hypot(tx - x, ty - y) : Math.min.apply(0, taken.map(function (o) { return Math.hypot((o[0] + o[2]) / 2 - x, (o[1] + o[3]) / 2 - y); })); if (-c < best) { best = -c; hit = b; } }); });
        if (hit) { taken.push(hit); marks += '<g class="lt-sh"><rect x="' + f1(hit[0]) + '" y="' + f1(hit[1]) + '" width="' + f1(w) + '" height="18" rx="3"/><text x="' + f1((hit[0] + hit[2]) / 2) + '" y="' + f1(hit[1] + 13) + '" font-size="11" text-anchor="middle">' + n + '</text></g>'; }
      });
      Object.keys(d.states).forEach(function (c) { var q = d.states[c], x = X(q[1] * 5), y = Y(q[2] * 5), px = small ? 10.5 : 12, t_ = q[0].toUpperCase(), w = (wide(t_, px) + t_.length * px * .12) / 2, b = [x - w, y - px / 2, x + w, y + px / 2]; if (b[0] < 4 || b[2] > W - 4 || b[1] < 4 || b[3] > H - 4 || hits(b, 6) || onWay(b)) return; taken.push(b); names += '<text class="lt-st" x="' + f1(x) + '" y="' + f1(y + px * .36) + '" font-size="' + px + '" text-anchor="middle">' + t_ + '</text>'; });
      var shown = 0; TOWNS.forEach(function (c) { var i = c.lastIndexOf(', '), p = { city: c.slice(0, i), state: c.slice(i + 2) }, q, x, y; if (shown >= (small ? 5 : 14)) return; q = point(m, p); if (!q) return; x = X(q.x); y = Y(q.y); if (x < 10 || y < 10 || x > W - 10 || y > H - 10 || hits([x - 4, y - 4, x + 4, y + 4], 8)) return; if (name(x, y, [[p.city.replace(/^Saint /, 'St. ').replace(/ City$/, function (z) { return /New York/.test(p.city) ? '' : z; }), small ? 11.5 : 13, 400, 'lt-ct']], 7, false)) { shown++; taken.push([x - 4, y - 4, x + 4, y + 4]); marks = '<circle class="lt-cd" cx="' + x + '" cy="' + y + '" r="2.4"/>' + marks; } });
    }
    var say = 'Map: ' + t.S.map(function (o) { return (one ? P.kindName(o.s) : 'stop ' + o.s.n) + ', ' + city(o.s); }).join('; ') + (t.here ? '. Last reported near ' + city(r.here) + ', ' + at(r.here.at) : '') + (t.straight || !t.by.length ? '' : '. Usual route by ' + list(t.by));
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(say) + '"><rect class="lt-sea" width="' + W + '" height="' + H + '"/>' + h + marks + names + '</svg>';
  }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  /* draw(mb, l, src): the map into its place, and the line under it. src: the file with the towns. -> Promise: is there a map */
  function draw(mb, l, src) {
    var r = road(l); if (r.dead || !r.stops.length) return Promise.resolve(false);
    if (r.stops.some(function (s) { return /^(AK|HI)$/.test(s.state); })) return Promise.resolve(false);      // those two stand in the corner of this map: no line can go there
    return Promise.all([need(src, 'EFGMapData'), need('assets/load-track-data.js?v=1', 'EFGTrackData').catch(function () { return null; }), document.fonts && document.fonts.load ? Promise.all([document.fonts.load('700 14px Overpass'), document.fonts.load('400 14px Overpass')]).catch(function () {}) : 0]).then(function (a) {
      var m = a[0], d = a[1], G = d ? roads(d) : null, t = trip(l, r, m, G); if (t.S.length + (t.here ? 1 : 0) < 2 || !document.body.contains(mb)) return false;
      if (t.straight && G) t = trip(l, r, m, null);      // one leg without a road: the whole line is straight, so that it says one thing
      t.road = function (u, n) { return G && G.E.some(function (e) { if (e.name !== n || u[0] < e.box[0] - 1 || u[0] > e.box[2] + 1 || u[1] < e.box[1] - 1 || u[1] > e.box[3] + 1) return false; for (var j = 2; j < e.p.length; j += 2) if (Math.abs((e.p[j] + e.p[j - 2]) / 2 - u[0]) < .6 && Math.abs((e.p[j + 1] + e.p[j - 1]) / 2 - u[1]) < .6) return true; return false; }); };
      var over = r.over, when = t.here ? 'Position last reported ' + P.said(r.here.at, r.here.source || 'tracking') + '. ' : '', cap = (!t.line ? '' : t.straight ? 'Straight lines between the stops, not the road.' : 'The line is the usual highway route.') + (t.lost.length ? ' Not on the map: ' + list(t.lost) + '.' : '');
      mb.innerHTML = '<div class="lp-map lt-map"></div><p class="lt-cap">' + (when ? '<b class="lt-seen">' + esc(when) + '</b>' : '') + esc(cap) + ' <span>Map: Natural Earth, GeoNames.</span></p>'; mb.hidden = false; mb.parentNode.toggleAttribute('data-here', !!t.here);
      var pic = mb.firstChild, was = ''; function paint() { var now = pic.clientWidth + (beside() ? 'x' + pic.clientHeight : ''); if (pic.clientWidth && now !== was) { was = now; picture(pic, l, r, m, d, t); } }
      paint(); if (window.ResizeObserver) new ResizeObserver(paint).observe(pic);
      return true;
    });
  }

  /* ================================================================ the two photos on top: at the pickup and at the delivery, once the driver's photos are on the load
   * docs: the papers of the load. open(doc) -> Promise<{blob, name}>. A photo that does not open leaves its place away. */
  function photos(view, l, docs, open) {
    var box = view.querySelector('.lt-photos'); if (!box || !docs || docs.lost || box.firstChild) return;
    var shot = docs.filter(function (x) { return x.type === 'securement_photo'; }), told = shot.filter(function (x) { return /^(pickup|delivery)$/.test(x.taken); });
    /* where it was made is known: one of each. Not known on any: the first two, named as the paper is. */
    (told.length ? [['pickup', 'At the pickup'], ['delivery', 'At the delivery']].map(function (w) { return [told.filter(function (x) { return x.taken === w[0]; })[0], w[1]]; }) : shot.slice(0, 2).map(function (x) { return [x, x.name || 'Photo']; })).forEach(function (w) {
      var d = w[0]; if (!d) return; var fig = document.createElement('figure'); fig.hidden = true; box.appendChild(fig);
      open(d).then(function (r) { if (!/^image\/(jpeg|png|webp|gif)$/.test(r.blob.type)) throw new Error('no picture'); return new Promise(function (ok, bad) { var z = new FileReader(); z.onload = function () { ok(z.result); }; z.onerror = bad; z.readAsDataURL(r.blob); }); }).then(function (src) {
        var i = new Image(); i.alt = w[1] + ', load ' + l.id; i.onload = function () { fig.hidden = false; box.hidden = false; }; i.src = src; fig.appendChild(i); fig.insertAdjacentHTML('beforeend', '<figcaption><b>' + w[1] + '</b>' + (d.date && at(d.date) ? ' ' + esc(/T/.test(d.date) ? at(d.date) : L.fdate(d.date)) : '') + '</figcaption>');
      }).catch(function () { box.removeChild(fig); });
    });
  }

  window.EFGTrack = { answer: answer, steps: steps, draw: draw, photos: photos, road: road, trip: trip, roads: roads, path: path, point: point };
})();
