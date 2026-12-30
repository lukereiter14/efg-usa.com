/* The top of a load and its stops: what a customer looks for first. Plain JavaScript, no libraries.
 *
 * load-page.js builds the page of a load and calls this file for: the top (stage, where it is, when it gets there, what is wrong), the stops with what was planned beside what happened,
 * the truck and the driver, and an oversize move. The portal, the sample and the page behind an emailed link all use it. It asks nobody for anything.
 *
 * RULES IT KEEPS
 *   Everything passes through EFGLoad.shown first, so what is held stays held. A part the office did not send is not drawn, and a fact that is not known is never made up.
 *   No miles, no "on time", and no word about a truck that was not heard from.
 *   What happened stands beside what was planned, both as plain times. The page does not judge them.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var P = L.parts, esc = L.esc, city = L.city, at = L.at;
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function big(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  function good(iso) { return !!iso && !isNaN(Date.parse(iso)); }
  function step(f, k) { return f.steps.filter(function (s) { return s.key === k; })[0] || { key: k, done: false }; }
  function nb(t) { return t.replace(/\d+:\d\d [AP]M(?: [A-Z]?T)?/g, '<span class="nb">$&</span>'); }
  function wday(iso, day) { return day ? new Date(day + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short' }) + ', ' : good(iso) ? new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Chicago', weekday: 'short' }) + ', ' : ''; }
  function atDay(iso) { return good(iso) ? wday(iso) + at(iso) : ''; }
  function due(s) { return s.from ? wday(s.from) + L.win(s.from, s.to) : s.day ? wday('', s.day) + L.fdate(s.day) : ''; }
  function set(s) { return s.how === 'appointment' || s.from && s.how !== 'planned'; }
  function cell(k, v, small, c) { return v ? '<div' + (c ? ' class="' + c + '"' : '') + '><dt>' + k + '</dt><dd>' + nb(esc(v)) + (small ? '<small>' + nb(esc(small)) + '</small>' : '') + '</dd></div>' : ''; }
  function row(k, v) { return v ? '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>' : ''; }

  /* ================================================================ the six stages in one line, each with its day where there is room */
  /* The customer's five steps. Booked stays the current one until the freight is loaded: nothing here promises a truck. */
  function rail(l) {
    var f = l.facts, k = L.stage(f ? f.milestone : l.status); if (!f || !L.stages.some(function (s) { return s.key === k; })) return '';      // without dated facts the page has its own list of stages
    var papers = step(f, 'pod'), n = k === 'delivered' ? papers && papers.done ? 5 : 4 : k === 'loaded' ? 2 : 0;
    return '<ol class="ls-rail" aria-label="Progress">' + [['Booked', 'booked'], ['Picked up', 'picked_up'], ['On the way', ''], ['Delivered', 'delivered'], ['Paperwork', 'pod']].map(function (s, i) {
      var x = s[1] && step(f, s[1]), st = i < n ? 'done' : i === n ? 'now' : 'later';
      return '<li data-state="' + st + '"' + (i === n ? ' aria-current="step"' : '') + '><span class="pt-hex" aria-hidden="true"></span><span class="ls-rn">' + s[0] + '</span>' + (st !== 'later' && x && x.done && good(x.at) ? '<span class="ls-rd">' + esc(L.fdate(L.dayIso(x.at))) + '</span>' : '') + '</li>';
    }).join('') + '</ol>';
  }

  /* ================================================================ what is wrong. The times stand in the cells under it, so they are not said here again */
  function late(l) { return !!(l.facts && l.facts.late); }
  function planOf(l) { var o = {}; if (late(l)) L.plan(l.facts).forEach(function (r) { o[r[0]] = r[1]; }); return o; }
  function etaOf(l, r) { var e = l.facts ? l.facts.eta : l.expectedAt && { at: l.expectedAt }; return e && Date.parse(e.at) > Date.now() && !r.over && !r.dead && !L.there(l) ? e : null; }
  /* When it gets there, in words: the time EFG shared with the late one, else the time that was reported. The top, the last stop and the load sheet say the same one. */
  function expected(l, r) { var e = etaOf(l, r); return planOf(l)['Now expected'] || e && at(e.at) || ''; }
  /* What EFG shared that is wrong: [{k, head, rows, say, src, behind}]. The load sheet uses it too, so a print never leaves out what the page says. behind: the late one, which stands under the times it explains. */
  function wrong(l, r) {
    var cells = expected(l, r);
    return !l.facts ? [] : L.alerts(l).map(function (a) {
      var lt = a[0] === 'late' && !!cells;
      return { k: a[0], head: lt ? a[1].replace(/^Running late, .*/, 'Running late') : a[1], rows: (a[4] || []).filter(function (x) { return !(cells && (x[0] === 'Was due' || x[0] === 'Now expected')); }), say: a[2], src: a[3], behind: lt };
    });
  }
  function alerts(l, r, behind) {
    return wrong(l, r).filter(function (a) { return a.behind === !!behind; }).map(function (a) {
      return '<div class="lp-alert" data-k="' + a.k + '"><b>' + esc(a.head) + '</b>' + (a.rows.length ? '<dl class="lp-plan">' + a.rows.map(function (x) { return row(x[0], esc(x[1])); }).join('') + '</dl>' : a.say ? '<span>' + esc(a.say) + '</span>' : '') + '<span class="lp-src">' + esc(a.src) + '</span></div>';
    }).join('');
  }

  /* ================================================================ where it is, when it gets there, what comes next */
  function where(l, r) {      // [the words, the small line, is it a place]
    var f = l.facts, k = l.status; if (f) return window.EFGTrack.where(l, r);
    if (r.dead) return ['This load was cancelled', '']; if (r.over) return ['Delivered' + (city(l.dest) ? ' in ' + city(l.dest) : ''), ''];
    if (r.here) return ['Near ' + city(r.here), 'Reported ' + at(r.here.at), true];
    if (l.told === false) return [L.stageName(k), ''];      // our own list, which can be behind
    return [{ open: 'No truck confirmed yet', covered: 'Covered, truck confirmed', dispatched: 'The driver has the load details', pickup: 'The truck is at the pickup', loaded: 'Your freight is loaded', unpicked: 'Not picked up yet', quote: 'Quote sent' }[k] || L.stageName(k), ''];
  }
  function cells(l, r) {
    var f = l.facts, n = r.next, p = planOf(l), e = etaOf(l, r), last = r.stops[r.stops.length - 1], h = '', w = where(l, r), t, x, to = city(l.dest) || last && city(last) || '', nth;
    h = '<div class="ls-where"><dt>' + (r.here || r.there || w[2] ? 'Where it is' : 'Status') + '</dt><dd class="lt-h">' + esc(w[0]) + (w[1] ? '<small class="lt-sub">' + nb(esc(w[1])) + '</small>' : '') + '</dd></div>';
    if (r.dead) return h;
    if (r.over) {
      x = f && step(f, 'pod'); t = f && step(f, 'picked_up');
      return h + (t && t.at ? cell('Picked up', atDay(t.at), city(l.origin)) : '') + (x ? cell('POD', x.done ? 'Signed' : 'Not in yet', x.done && x.at ? at(x.at) : '') : '');
    }
    if (n && n.status === 'there') { h += cell('Next', n.kind === 'pickup' ? 'Loading' : 'Unloading'); }
    t = p['Now expected'] && (f.plan && good(f.plan.now) ? atDay(f.plan.now) : p['Now expected']) || e && atDay(e.at);
    if (t) {
      x = [to, p['Was due'] ? 'was due ' + p['Was due'] : ''].filter(Boolean).join(', ');
      if (e && !p['Now expected'] && f && !(r.here && e.said_at === r.here.at)) x += (x ? '. ' : '') + (e.said_at ? 'Said ' + P.said(e.said_at, e.source) : 'We don\u2019t have the time this was said');
      h += cell(late(l) ? 'Now expected' : 'Expected arrival', t, x, late(l) ? 'ls-eta ls-late' : 'ls-eta');
    }
    if (n && n.status !== 'there') {
      nth = r.many ? 'Stop ' + n.n + ' of ' + (f ? L.total(l, r.stops) : r.stops.length) + ', ' + n.kind : big(n.kind); x = due(n); if (x && n.to && Date.parse(n.to) < Date.now() || x && !n.from && n.day < L.today()) x = '';      // a day that has passed is not what comes next
      if (t && n === last && x) h += cell(set(n) ? 'Appointment' : 'Planned', x, city(n));
      else if (t || r.many) h += cell('Next stop', city(n), nth + (x ? '. ' + (set(n) ? 'Appointment ' : 'Planned ') + x : ''));
      else h += cell(n.kind === 'pickup' ? 'Pickup' : 'Delivery', x || city(n), [x && city(n), x ? n.from ? set(n) ? 'appointment' : 'planned' : 'no set time yet' : 'No day yet'].filter(Boolean).join(', '), 'ls-eta');
    }
    if (last && last !== n && last.kind === 'delivery' && !t && due(last)) h += cell('Delivery', due(last), [city(last), last.from ? set(last) ? 'appointment' : 'planned' : 'no set time yet'].filter(Boolean).join(', '));
    return h;
  }
  /* The whole top. foot: the row under it (as of, copy, calendar). */
  function top(l, foot) {
    var f = l.facts, r = window.EFGTrack.road(l), by = f && f.milestone === 'booked' ? L.nextBy(f.next_by) : '';
    return '<section class="lp-now ls-top" aria-label="Where it is"' + (r.dead ? ' data-off' : '') + '>' + rail(l) + (f ? alerts(l, r) : '') + '<dl class="lt-dl ls-cells">' + cells(l, r) + '</dl>' + (f ? alerts(l, r, true) : '') + (by ? '<p class="lp-by">' + esc(by) + '.</p>' : '') + '<div class="ls-foot">' +
      (f ? '<p class="lp-src lt-asof">' + (f.word && !(r.here && r.here.at === f.word.at) && !r.over ? 'Updated ' + esc(P.said(f.word.at, f.word.source)) + '. ' : '') + 'As of ' + esc(at(f.as_of)) + '. <button class="pt-linkbtn" id="lp-again" type="button">Check again</button></p>' : '') + (foot || '') + '</div></section>';
  }

  /* ================================================================ every stop: what was planned, and what happened
   * -> [{n, kind, city, state, site, street, plan, how, came, done, state_: planned, there or done, load, say, next}]. came and done: {at, source, noted} or null. The print uses the same list (load-sheet.js). */
  function stops(l) {
    var f = l.facts, r = window.EFGTrack.road(l), many = f && L.stops(l), nx = r.next;
    return r.stops.map(function (s, i) {
      var end = f && !many ? f[s.kind] || {} : s, came = null, fin = null, x;
      if (many) {
        x = (l.history || []).filter(function (h) { return s.id && h.stop_id === s.id && (h.key === 'at_pickup' || h.key === 'at_delivery') && h.at; }).sort(function (a, b) { return a.at < b.at ? -1 : 1; })[0];
        came = x || (s.came ? { at: s.came } : s.status === 'there' ? { at: s.at, source: s.source } : null); fin = s.status === 'done' ? { at: r.over && s.at === (came && came.at) ? null : s.at, source: s.source } : null;
      } else if (f) {
        x = step(f, s.kind === 'pickup' ? 'at_pickup' : 'at_delivery'); came = x.done ? x : null; x = step(f, s.kind === 'pickup' ? 'picked_up' : 'delivered'); fin = x.done ? x : null;
      } else fin = s.status === 'done' ? {} : null;
      return { id: s.id, n: s.n, kind: s.kind, city: s.city, state: s.state, site: trim(s.site || end.site), street: address(trim(s.street || end.street), trim(s.zip || end.zip), city(s)), from: s.from, to: s.to, day: s.day, plan: s.from ? L.win(s.from, s.to) : s.day ? L.fdate(s.day) + ', no set time yet' : '', how: set(s) ? 'Appointment' : 'Planned',
        came: came, done: fin, state_: s.status, load: many ? P.stopLoad(s) : '', say: trim(s.say), next: !r.over && !r.dead && s === nx, first: !i, last: i === r.stops.length - 1 };
    });
  }
  function address(a, zip, town) { return a ? a + (zip ? ', ' + town + ' ' + zip : '') : zip; }
  function told(x, none) { return !x ? '' : x.at ? (x.noted ? 'Marked ' : '') + at(x.at) : none; }
  function pend(l, s) {
    return P.waiting(l).filter(function (a) { return s.first && a.what.indexOf('pickup') === 0 || s.last && a.what.indexOf('delivery') === 0; }).map(function (a) { return '<p class="lp-pend">You asked for ' + esc(/_date$/.test(a.what) ? L.fdate(a.wanted_on) : city(a)) + '.</p>'; }).join('');
  }
  function list(l) {
    var a = stops(l), f = l.facts, r = window.EFGTrack.road(l), e = expected(l, r); if (!a.length) return '';
    return '<div class="ls-h" aria-hidden="true"><span></span><span>Stop</span><span>Planned</span><span>Arrived</span><span>Finished</span></div><ol class="ls-stops">' + a.map(function (s) {
      var pick = s.kind === 'pickup', st = s.state_ === 'done' ? 'done' : s.state_ === 'there' || s.next ? 'now' : 'later', fin = told(s.done, 'Yes');
      return '<li data-state="' + st + '" data-stop="' + s.n + '"><span class="lp-sn" aria-hidden="true">' + s.n + '</span><div class="ls-p"><b>' + (pick ? 'Pickup' : 'Delivery') + ', ' + esc(city(s)) + '</b><span class="pt-sr"> (stop ' + s.n + ', ' + (s.state_ === 'done' ? 'done' : s.state_ === 'there' ? 'the truck is here' : s.next ? 'next' : 'not yet') + ')</span>' +
        (s.site || s.street ? '<span>' + esc([s.site, s.street].filter(Boolean).join(', ')) + '</span>' : '') + (s.load ? '<span>' + esc(s.load) + '</span>' : '') + (s.say ? '<span>EFG: ' + esc(s.say) + '</span>' : '') + pend(l, s) + '</div>' +
        '<dl class="ls-t"><div class="ls-pl"><dt>' + (s.plan ? s.how : 'Planned') + '</dt><dd>' + nb(esc(s.plan || 'No day yet')) + '</dd></div>' + (s.came ? '<div class="ls-in"><dt>Arrived</dt><dd>' + nb(esc(told(s.came, 'Yes'))) + '</dd></div>' : s.last && e && s.kind === 'delivery' && !s.done && !r.dead ? '<div class="ls-in ls-ex"><dt>Expected</dt><dd>' + nb(esc(e)) + '</dd></div>' : '') +
        (s.done ? '<div class="ls-out"><dt>' + (pick ? 'Loaded' : 'Unloaded') + '</dt><dd>' + nb(esc(fin)) + '</dd></div>' : '') + '</dl></li>';
    }).join('') + '</ol>' + (f && f.stops_as_of && L.stops(l) ? '<p class="lp-src">Stops as of ' + esc(at(f.stops_as_of)) + '</p>' : '');
  }

  /* ================================================================ the truck. Carrier from Covered on. Truck number, driver and his phone from Dispatched until Delivered. What the office does not send is not here */
  function truck(l) {
    var f = l.facts, c = f && f.carrier, d = f && f.driver, i = 0, o = { rows: [] }, tel; if (!f || f.milestone === 'cancelled') return o; L.stages.forEach(function (s, n) { if (s.key === L.stage(f.milestone)) i = n; });
    if (i >= 1 && c && trim(c.name)) { o.carrier = trim(c.name); o.usdot = /^\d{1,8}$/.test(trim(c.usdot)) ? trim(c.usdot) : ''; o.mc = /^\d{1,8}$/.test(trim(c.mc).replace(/^MC[\s#-]*/i, '')) ? trim(c.mc).replace(/^MC[\s#-]*/i, '') : ''; o.vetted = c.vetted === true; }
    if (d && i >= 2 && i < 5) { o.number = trim(d.truck); o.trailer = trim(d.trailer); o.driver = trim(d.name); tel = trim(d.phone).replace(/^\+?1(?=\D*\d{3}\D*\d{3}\D*\d{4}$)/, '').replace(/\D/g, ''); o.phone = tel.length === 10 ? '(' + tel.slice(0, 3) + ') ' + tel.slice(3, 6) + '-' + tel.slice(6) : ''; o.tel = tel; }
    return o;
  }
  function driver(t) { return (t.driver ? esc(t.driver) : '') + (t.phone ? (t.driver ? '<small>' : '') + '<a class="ls-tel" href="tel:+1' + t.tel + '">' + t.phone + '</a>' + (t.driver ? '</small>' : '') : ''); }
  function under(t) { var a = [t.usdot ? 'USDOT ' + t.usdot : '', t.mc ? 'MC ' + t.mc : ''].filter(Boolean).map(function (x) { return '<span class="nb">' + x + '</span>'; }).join(', '); return (a ? '<small>' + a + '</small>' : '') + (t.vetted ? '<small>Vetted</small>' : ''); }
  function truckBox(l) {      // once it is loaded. Before that, the check at the gate has it (load-page.js)
    var t = truck(l), h = row('Carrier', t.carrier && esc(t.carrier) + under(t)) + row('Truck number', esc(t.number)) + row('Trailer number', esc(t.trailer)) + row('Driver', driver(t));
    return h ? '<section class="pt-sec ls-truck" aria-labelledby="ls-h-truck"><h3 id="ls-h-truck">Truck</h3><dl class="lp-first">' + h + '</dl></section>' : '';
  }
  /* An oversize move, in the office's own words: facts.oversize {size, permits, escorts, travel}. */
  function wide(l) {      // the states of a heavy haul load say it, and a line the office typed itself stands in its place
    var o = l.facts && l.facts.oversize, h = {}; o = o && typeof o === 'object' ? o : {}; if (window.EFGHeavy) window.EFGHeavy.lines(l).forEach(function (x) { h[x[0]] = x[1]; }); return [['Size', trim(o.size) || h.Size], ['Permits', trim(o.permits) || h.Permits], ['Escorts', trim(o.escorts) || h.Escorts], ['Travel', trim(o.travel) || h.Travel]].filter(function (x) { return x[1]; });
  }
  /* A heavy haul load has a page of its own (heavy-load.js): its short lines stand high on the load, with the way there. */
  function heavyBox(l) {
    var H = window.EFGHeavy, n; if (!H || !H.of(l)) return ''; n = H.need(l);
    return '<section class="ls-wide hv-in" aria-labelledby="ls-h-wide"><h3 id="ls-h-wide">Heavy haul</h3><dl class="ls-d">' + wide(l).map(function (x) { return row(x[0], esc(x[1])); }).join('') + '</dl>' + (n ? '<p class="hv-ask">' + esc(n) + '.</p>' : '') + '<a class="btn line" href="' + esc(H.href(l)) + '">Permits and route</a></section>';
  }
  function wideBox(l) { var a = wide(l); return a.length ? '<section class="pt-sec ls-wide" aria-labelledby="ls-h-wide"><h3 id="ls-h-wide">Oversize</h3><dl class="ls-d">' + a.map(function (x) { return row(x[0], esc(x[1])); }).join('') + '</dl></section>' : ''; }

  /* The buttons under the title. "Send this on" and "Print the load" wait until their part of the page is there (link-page.js, papers-prints.js). */
  function acts() { return '<div class="ls-acts"><button class="btn" id="ls-pod" type="button" hidden>Get the POD</button><button class="btn line" id="ls-who" type="button">Contact Luke</button><button class="btn line" id="ls-on" type="button" hidden>Send this on</button><a class="btn line" id="ls-print" href="#" hidden>Print</a></div>'; }
  function to(n) { if (!n) return; n.setAttribute('tabindex', '-1'); n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'start', behavior: 'auto' }); }
  /* Delivered, and the signed POD is on the page: its download stands on top too. */
  function pod(box) {
    var b = box.querySelector('#ls-pod'), d = [].filter.call(box.querySelectorAll('.lp-thx .pt-docs li'), function (x) { return /\(POD\)/.test(x.textContent); }).map(function (x) { return x.querySelector('.pt-dl'); })[0]; if (!b || !d || !b.hidden) return;
    b.hidden = false; if (box.querySelector('.lp-thx #lp-repeat')) b.classList.add('line'); b.addEventListener('click', function () { if (d.isConnected) d.click(); });
  }
  function bind(box) { pod(box); var b = box.querySelector('#ls-who'); if (b) b.addEventListener('click', function () { to(box.querySelector('.pw')); }); }
  /* "Send this on" is on this page: its button opens the fold and goes there. */
  function sends(box) { var b = box.querySelector('#ls-on'), d = box.querySelector('.lk-fold details'); if (!b || !d) return; b.hidden = false; b.addEventListener('click', function () { d.open = true; to(d.parentNode); }); }

  window.EFGShow = { top: top, list: list, stops: stops, truck: truck, driver: driver, truckBox: truckBox, wide: wide, wideBox: wideBox, heavyBox: heavyBox, acts: acts, bind: bind, pod: pod, sends: sends, under: under, told: told, where: where, expected: expected, wrong: wrong };
})();
