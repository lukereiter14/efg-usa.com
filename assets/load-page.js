/* One load, said plainly: what is done, when, who said so, what comes next, and what can be asked. Plain JavaScript, no libraries.
 *
 * Two pages draw with this file: the customer portal (portal.js, real loads after sign-in) and the sample portal (portal-sample.js, made-up loads). This file asks nobody for anything: it gets
 * a load, returns the words and calls back when somebody presses a button.
 *
 * RULES IT KEEPS
 *   Late and a problem are told only when EFG marked them as shown to the shipper. A truck that has not been heard from is never told here (Luke, Dec 27) (shown() below; both pages pass every load through it). Until then: the last confirmed facts, each with its time.
 *   The first screen answers the load: the status, what is on it, the trailer, the next stop. Then the photos EFG shared, and the truck to check before it is loaded. The rest is under Details.
 *   The carrier and the truck number are for the check at the gate: a truck that changed, or one we do not know, is blank and the page says "Not here yet".
 *   Every fact has its time and its source, or it says that we don't have the time. An expected time that has passed is never shown as expected. A date change is a request until EFG answers. No price is ever on this page.
 */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function $(sel, ctx) { return ctx.querySelector(sel); }
  function $$(sel, ctx) { return [].slice.call(ctx.querySelectorAll(sel)); }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ZONE = 'America/Chicago';
  function fdate(d) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : ''; }
  function clock(d) { return d.toLocaleTimeString('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' '); }
  function dayOf(d) { return d.toLocaleDateString('en-US', { timeZone: ZONE, month: 'short', day: 'numeric' }); }
  function at(iso) { var d = new Date(iso); return !iso || isNaN(d.getTime()) ? '' : dayOf(d) + ', ' + clock(d) + ' CT'; }      // Central time, always with the day
  function win(from, to) {
    var a = new Date(from), b = new Date(to); if (!from || isNaN(a.getTime())) return '';
    if (!to || isNaN(b.getTime()) || +a === +b) return at(from);
    return dayOf(a) === dayOf(b) ? dayOf(a) + ', ' + clock(a) + ' to ' + clock(b) + ' CT' : at(from) + ' to ' + at(to);
  }
  /* "Next update here by 2 PM CT": only for a time that Luke typed and that is still ahead. Anything else says nothing. */
  function nextBy(iso) {
    var d = new Date(iso || ''), w; if (!iso || isNaN(d.getTime()) || +d <= Date.now()) return ''; w = clock(d).replace(':00', '') + ' CT';
    return 'Next update here by ' + (dayIso(iso) === today() ? w : d.toLocaleDateString('en-US', { timeZone: ZONE, weekday: 'short' }) + ', ' + dayOf(d) + ', ' + w);
  }
  function today(n) { var d = new Date(Date.now() + (n || 0) * 864e5); return d.toLocaleDateString('en-CA', { timeZone: ZONE }); }
  function dayIso(iso) { return new Date(iso).toLocaleDateString('en-CA', { timeZone: ZONE }); }
  function city(p) { return p && p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }
  /* From and to in one line. Neither is known: nothing, never a lone "to". */
  function lane(l) { var a = city(l.origin), b = city(l.dest); return a || b ? (a || 'Pickup not set yet') + ' to ' + (b || 'delivery not set yet') : ''; }
  /* The top line of a load: from and to, or only its number when neither is known. */
  function title(l) {
    var a = city(l.origin), b = city(l.dest), id = 'Load <span class="pt-lid">' + esc(l.id) + '</span>', h = '<h2 data-focus tabindex="-1">';
    return a || b ? '<div class="label">' + id + '</div>' + h + esc(a || 'Pickup not set yet') + ' <i>to</i> ' + esc(b || 'delivery not set yet') + '</h2>' : h + id + '</h2>';
  }
  /* The customer's own numbers on a load: [{kind: 'po' or 'bol', value}]. An office that does not send them, or sends something else, gives an empty list. */
  var REFS = { po: 'PO', bol: 'BOL', serial: 'Serial', container: 'Container', mark: 'Mark' };
  function refsOf(v) {
    return (Array.isArray(v) ? v : []).filter(function (r) { return r && Object.prototype.hasOwnProperty.call(REFS, r.kind) && typeof r.value === 'string' && trim(r.value); }).map(function (r) { return { kind: r.kind, value: trim(r.value) }; });
  }
  function refs(l) { return refsOf(l.refs).filter(function (r) { return r.kind === 'po' || r.kind === 'bol'; }).map(function (r) { return '<span class="pt-ref">' + (new RegExp('^' + REFS[r.kind] + '(?![a-z])', 'i').test(r.value) ? '' : REFS[r.kind] + ' ') + esc(r.value) + '</span>'; }).join(' '); }      // a number that already says PO is not told so twice

  /* Serial numbers, containers and piece marks: one small line on the load, never in a list of loads. There can be many, so it names a few. */
  function also(l) {
    var o = ['serial', 'container', 'mark'].map(function (k) { var a = refsOf(l.refs).filter(function (r) { return r.kind === k; }).map(function (r) { return r.value; }); return a.length ? REFS[k] + (a.length > 1 ? 's' : '') + ' ' + esc(a.slice(0, 4).join(', ')) + (a.length > 4 ? ' and ' + (a.length - 4) + ' more' : '') : ''; }).filter(Boolean);
    return o.length ? '<p class="lp-src lp-also">' + o.join('. ') + '</p>' : '';
  }

  /* ---------------------------------------------------------------- the words */
  var WHO = { tracking: 'truck tracking', carrier: 'the carrier', efg: 'EFG' };
  /* The six stages, the same names as in the office. fact: the step of the dated facts that says the stage was reached. also: a fact told under that stage. */
  var STAGES = [{ key: 'open', label: 'Open', fact: 'booked' }, { key: 'covered', label: 'Covered', fact: 'truck' }, { key: 'dispatched', label: 'Dispatched', fact: 'dispatched' }, { key: 'pickup', label: 'Pickup', fact: 'at_pickup' },
    { key: 'loaded', label: 'Loaded', fact: 'picked_up', also: 'at_delivery' }, { key: 'delivered', label: 'Delivered', fact: 'delivered', also: 'pod' }];
  var ALSO = { at_delivery: 'At the delivery', pod: 'Signed POD on file' };
  /* Older words, still stored in the portal's list, sent by the office or kept by its tracking, and the stage each one is. "booked" says no more than Open: no truck is promised by it.
   * "planned" is none of the six. The office sends it for every load whose truck has not left the pickup: open, covered, dispatched or at the pickup. So it is a state of its own, "Not picked up yet", and never Open. */
  var OLDER = { booked: 'open', planned: 'unpicked', truck: 'covered', assigned: 'covered', truck_assigned: 'covered', truck_confirmed: 'covered', at_pickup: 'pickup', picked: 'loaded', picked_up: 'loaded', transit: 'loaded', in_transit: 'loaded', on_the_road: 'loaded', at_delivery: 'loaded',
    pod: 'delivered', pod_in: 'delivered', ready_to_bill: 'delivered', quote: 'quote', cancelled: 'cancelled', canceled: 'cancelled' };
  /* Any stored word -> the key of its stage. A word that is not known keeps itself behind "is:", so it is shown as it is and lights nothing. */
  function stage(v) {
    var t = typeof v === 'string' || typeof v === 'number' ? trim(v) : '', k = t.toLowerCase().replace(/[\s_-]+/g, '_');
    if (STAGES.some(function (s) { return s.key === k; })) return k;
    return Object.prototype.hasOwnProperty.call(OLDER, k) ? OLDER[k] : 'is:' + t;
  }
  function stageName(k) {
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].key === k) return STAGES[i].label;
    return k === 'unpicked' ? 'Not picked up yet' : k === 'cancelled' ? 'Cancelled' : k === 'quote' ? 'Quote sent' : k.slice(3) || 'Stage not known';
  }
  function tag(k) { return '<span class="pt-chip" data-s="' + esc(k) + '">' + esc(stageName(k)) + '</span>'; }
  function known(k) { return STAGES.some(function (s) { return s.key === k; }); }
  function eventName(k) { for (var i = 0; i < STAGES.length; i++) if (STAGES[i].fact === k) return STAGES[i].label; return ALSO[k] || k; }
  var ASK = { pickup_date: 'Pickup date', delivery_date: 'Delivery date', pickup_place: 'Pickup place', delivery_place: 'Delivery place', stops: 'Add or drop a stop' };
  var BAD = { late: 'It is late', no_contact: 'Nobody can be reached', damage: 'Freight is damaged', shortage: 'Pieces are missing', paperwork: 'Paperwork is wrong or missing', other: 'Something else' };
  /* "Please contact me" goes the way a problem goes: the office knows it as something else, with these words in front of the note. No new kind of request, and no new door. */
  var CONTACT = 'Please contact me about this load.';
  /* "Contact me at": now, or a day and an hour of a working day, Central time. It goes along as words, with the request. No calendar holds it and nothing is sent back by itself. */
  var HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16],
    OFF = /^\d-(01-01|07-04|12-25)$|^5-(12-31|07-03|12-24)$|^1-(01-02|07-05|12-26)$|^1-05-(2[5-9]|3[01])$|^1-09-0[1-7]$|^4-11-2[2-8]$/;      // weekday, month, day: the fixed days with the day they are kept on, then Memorial Day, Labor Day and Thanksgiving
  function hourName(h) { return (h % 12 || 12) + ':00 ' + (h < 12 ? 'AM' : 'PM') + ' CT'; }
  function hoursOn(d) { var h = +new Date().toLocaleString('en-US', { timeZone: ZONE, hour: 'numeric', hourCycle: 'h23' }); return HOURS.filter(function (x) { return d !== today() || x > h; }); }      // today: only what is still ahead
  function workdays() {
    var out = [], first = Date.parse(today() + 'T12:00:00Z'), i, d, w;
    for (i = 0; out.length < 10; i++) { d = new Date(first + i * 864e5); w = d.getUTCDay(); d = d.toISOString().slice(0, 10); if (w && w < 6 && !OFF.test(w + d.slice(4)) && hoursOn(d).length) out.push([d, ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][w] + ', ' + fdate(d)]); }
    return out;
  }
  function workday(d) { var w = new Date(d + 'T12:00:00Z').getUTCDay(); return !!w && w < 6 && !OFF.test(w + d.slice(4)); }
  function hourOpts(d) { return hoursOn(d).map(function (h) { return '<option>' + hourName(h) + '</option>'; }).join(''); }
  function when() {
    return '<div class="pw-when" data-say="now"><label for="pw-day">Contact me at</label><select id="pw-day"><option value="">Now</option>' + workdays().map(function (d) { return '<option value="' + d[0] + '">' + d[1] + '</option>'; }).join('') + '</select>' +
      '<label class="pt-sr" for="pw-hour">Time, Central</label><select id="pw-hour" hidden></select></div>';
  }
  /* A choice was made: the words follow it, in the email and in the form below. */
  function whenSet(box, el) {
    var w = $('.pw-when', box), d = $('#pw-day', w), h = $('#pw-hour', w), a = $('a#pw-go', box), p = $('#lp-p-when', box), t;
    if (el === d) { h.hidden = !d.value; h.innerHTML = d.value ? hourOpts(d.value) : ''; }
    t = d.value ? d.options[d.selectedIndex].text + ', ' + h.value : 'now'; w.setAttribute('data-say', t);
    if (p) p.textContent = 'Contact me at: ' + t;
    if (a) a.setAttribute('href', a.getAttribute('href').replace(/(Contact%20me%20at%3A%20).*?(%0A)/, function (m, x, y) { return x + encodeURIComponent(t) + y; }).replace(/^(#\/messages\/[^/]+)(\/.*)?$/, function (m, x) { return x + (d.value ? '/' + encodeURIComponent(t) : ''); }));
  }
  function canAsk(l) { return !!l.facts && (l.facts.may_ask || []).indexOf('problem') >= 0; }
  function isContact(a) { return a.kind === 'problem' && a.what === 'other' && String(a.note || '').indexOf(CONTACT) === 0; }
  var WHY = { off: 'This can\u2019t be sent from here right now. Contact us and we will take care of it.', shape: 'That did not go through. Check what you typed and try once more.', too_late: 'That step already happened, so it can\u2019t be changed here. Contact us and we will see what can be done.', date: 'Pick a date from today up to a year out.',
    same: 'That is what the load already says.', place: 'Type the city and pick the state.', note: 'Tell us what you need in the box.', long: 'That is too long. Keep it under 1,000 letters.', busy: 'That is a lot of requests at once. Wait an hour and try again.' };
  var STATES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS ON PE QC SK'.split(' ');

  function done(f, k) { return f.steps.some(function (s) { return s.key === k && s.done; }); }
  function said(when, who, noted) {      // the small line under a fact: when, and who said so
    if (!when) return 'We don\u2019t have a time for this';
    return (noted ? 'Marked ' : '') + at(when) + (who && WHO[who] ? '. From ' + WHO[who] : '');
  }
  /* What EFG has decided to show. facts.shown = {late, problem}: the time he pressed "Show the shipper" for that one. No mark, or a mark that is no time: it is held back here, and with it
   * everything that would give it away: a later arrival time and the words that wait for the truck. The page does not say that something is held. */
  function shown(f) {
    var m = f.shown && typeof f.shown === 'object' ? f.shown : {}, o = {}, k;
    function yes(w) { return typeof m[w] === 'string' && !isNaN(Date.parse(m[w])); }
    for (k in f) o[k] = f[k]; o.steady = !f.late && !f.quiet_since && !f.problem && f.next !== 'check_truck' && !(f.eta && after(f.eta.at, f.delivery));      // nothing is said about it: papers-prints.js then stays quiet too
    if (!yes('late')) { o.late = null; if (f.late || f.eta && after(f.eta.at, f.delivery)) o.eta = null; }
    if (!yes('problem')) o.problem = false;
    delete o.quiet_since;      // no word from the truck: ours to chase, never told
    if (f.next === 'check_truck') { o.carrier = o.driver = null; o.next = 'none'; for (k = f.steps.length - 1; k >= 0 && !f.steps[k].done; k--) o.next = f.steps[k].key; }      // the step after the last one done
    return o;
  }
  /* Is this time after the delivery? s: {date, to, from}, what is known of the delivery. */
  function after(iso, s) {
    var t = Date.parse(iso), end = s && Date.parse(s.to || s.from); if (isNaN(t) || !s) return false;
    return end ? t > end : !!s.date && dayIso(iso) > s.date;
  }
  /* ---- a load with more than two stops. facts.stops comes only when the office sends it; without it, or with one we cannot read, every part of the page is the two-end page.
   * A stop is known by its id, never by its number: the number changes when a stop is added. A status we do not know is "planned". */
  function stops(l) {
    var a = l.facts && l.facts.stops; if (!Array.isArray(a) || a.length < 3 || !a.every(function (s) { return s && (s.kind === 'pickup' || s.kind === 'delivery') && trim(s.city); })) return null;
    return a.map(function (s, i) { var o = {}, k; for (k in s) o[k] = s[k]; o.n = +s.n > 0 ? +s.n : i + 1; o.status = s.status === 'there' || s.status === 'done' ? s.status : 'planned'; return o; }).sort(function (x, y) { return x.n - y.n; });
  }
  function total(l, a) { return +l.facts.stops_total > 0 ? +l.facts.stops_total : a.length; }
  function doneSay(l) { var a = stops(l); return a ? (+l.facts.stops_done >= 0 && l.facts.stops_done != null ? +l.facts.stops_done : a.filter(function (s) { return s.status === 'done'; }).length) + ' of ' + total(l, a) + ' stops done' : ''; }
  function nextStop(l, kind) { return (stops(l) || []).filter(function (s) { return s.status !== 'done' && (!kind || s.kind === kind); })[0] || null; }
  function nthSay(l, s) { return 'stop ' + s.n + ' of ' + total(l, stops(l)); }
  function near_(iso) { return !iso || isNaN(Date.parse(iso)) ? '' : dayIso(iso) === today() ? clock(new Date(iso)) + ' CT' : at(iso); }      // today: the hour is enough
  function stopSay(s) { var t = near_(s.at); return s.status === 'planned' ? 'Planned' : (s.status === 'done' ? 'Done' : 'Truck is there') + (t ? ', ' + t : ''); }
  function stopWhen(s) { return s.from ? win(s.from, s.to) + (s.how === 'appointment' ? '' : ', planned') : s.day ? fdate(s.day) + ', no set time yet' : 'No day yet'; }
  function kindName(s) { return s.kind === 'pickup' ? 'Pickup' : 'Delivery'; }
  function pcs(n) { return n + (n === 1 ? ' piece' : ' pieces'); }
  function stopLoad(s) {
    var way = s.kind === 'pickup' ? ' on' : ' off', p = +s.pieces > 0 ? pcs(+s.pieces) + way : '', real = s.pieces_done != null && +s.pieces_done >= 0 && +s.pieces_done !== +s.pieces ? pcs(+s.pieces_done) + (s.kind === 'pickup' ? ' went on' : ' came off') : '';
    return [p && real ? p + ' planned' : p, real, trim(s.what)].filter(Boolean).join(', ');
  }
  /* The road, stop by stop. What is done takes one line and opens; the rest is written out, the next one marked. extra(first, last): what was asked about the two ends. */
  function road(l, extra) {
    var a = stops(l), nx = nextStop(l), f = l.facts;
    return '<ol class="lp-road" aria-label="Stops, in order">' + a.map(function (s, i) {
      var head = '<span class="lp-rn" aria-hidden="true">' + s.n + '</span><span class="lp-rt"><span class="pt-sr">Stop ' + s.n + ', </span>' + kindName(s) + ', ' + esc(city(s)) + '</span>', mark = '<span class="lp-sure" data-k="' + (s.status === 'planned' ? 'plan' : 'yes') + '">' + esc(stopSay(s)) + '</span>', load = stopLoad(s),
        more = (nx && s.n === nx.n && s.status === 'planned' ? '<span class="lp-val"><b>Next stop</b></span>' : '') + (trim(s.site) ? '<span class="lp-val">' + esc(trim(s.site)) + '</span>' : '') + '<span class="lp-val">' + esc(stopWhen(s)) + '</span>' + (load ? '<span class="lp-val">' + esc(load) + '</span>' : '') + (trim(s.say) ? '<span class="lp-val">EFG: ' + esc(trim(s.say)) + '</span>' : '') +
          (s.status !== 'planned' ? '<span class="lp-src">' + (s.at ? esc(said(s.at, s.source)) : 'We don\u2019t have a time for this') + '</span>' : ''), ask = extra(i === 0, i === a.length - 1);
      return '<li data-s="' + s.status + '"' + (nx && s.n === nx.n ? ' data-next' : '') + '>' + (s.status === 'done' ? '<details><summary>' + head + mark + '</summary><div class="lp-rm">' + more + '</div></details>' : '<div class="lp-rh">' + head + mark + '</div><div class="lp-rm">' + more + '</div>') + ask + '</li>';
    }).join('') + '</ol>' + (f.stops_as_of ? '<p class="lp-src">Stops as of ' + esc(at(f.stops_as_of)) + '</p>' : '');
  }

  /* What is going on now, and what happens next. */
  function status(l) {
    var f = l.facts, to = city(l.dest) || 'delivery', from = city(l.origin) || 'pickup';
    if (f.milestone === 'cancelled') return ['This load was cancelled' + (f.cancelled_at ? ', ' + at(f.cancelled_at) : '') + '.', 'Nothing more happens on it.'];
    var now = { booked: 'Your load is open. No truck is confirmed yet.', truck: 'Your load is covered. The truck is confirmed.', dispatched: 'The driver has the load details.', at_pickup: 'The truck is at the pickup.', picked_up: 'Your freight is loaded.', at_delivery: 'Your freight is loaded and the truck is at the delivery.',
      delivered: 'Your freight is delivered.', pod: 'Your freight is delivered and the signed POD is on file.' }[f.milestone] || 'We don\u2019t know the stage of this load right now.';
    var next = { truck: 'a carrier accepts the load and the truck is confirmed.', dispatched: 'the driver gets the load details.', at_pickup: 'the truck gets to ' + from + '.',
      picked_up: 'your freight gets loaded.', at_delivery: 'the truck gets to ' + to + '.', delivered: 'your freight gets unloaded.', pod: 'the signed proof of delivery (POD).' }[f.next];
    var a = stops(l), nx = a && nextStop(l);
    if (nx && /^(at_pickup|picked_up|at_delivery|delivered)$/.test(f.next)) {      // between the ends the stages say too little: the stop says it
      var went = a.filter(function (s) { return s.kind === nx.kind; }), did = went.filter(function (s) { return s.status === 'done'; }).length;
      if (nx.status === 'there') now = 'The truck is at stop ' + nx.n + ', the ' + nx.kind + ' in ' + city(nx) + '.'; else if (did) now = did + ' of ' + went.length + (nx.kind === 'pickup' ? ' pickups' : ' deliveries') + (did === 1 ? ' is' : ' are') + ' done.';
      next = nx.status === 'there' ? 'your freight gets ' + (nx.kind === 'pickup' ? 'loaded' : 'unloaded') + ' there.' : 'the truck gets to ' + city(nx) + ', ' + nthSay(l, nx) + '.';
    }
    return [now, next ? 'Next: ' + next : 'Nothing is left to do on this load.'];
  }
  /* "What happens next", in one plain sentence: the next step, and the appointment or the planned day it has when that is still ahead. Nothing is worked out: no hour is guessed and nothing is promised. */
  function nextSay(l) {
    var f = l.facts, t = status(l)[1], k = f.next === 'at_delivery' ? 'delivery' : /^(truck|dispatched|at_pickup)$/.test(f.next) ? 'pickup' : '', s = k && f[k], nx = nextStop(l);
    if (!/^Next: /.test(t)) return esc(t); t = 'What happens next: <b>' + esc(t.slice(6)) + '</b>';
    if (nx && /^at_/.test(f.next)) { k = nx.kind; s = nx.status === 'planned' ? { from: nx.from, to: nx.to, how: nx.how, date: nx.day } : null; }
    if (!s || f.late) return t;
    if (s.how === 'appointment' && Date.parse(s.to || s.from) > Date.now()) return t + ' The ' + k + ' appointment is ' + esc(win(s.from, s.to)) + '.';
    return s.how !== 'appointment' && s.date >= today() ? t + ' The ' + k + ' is planned for ' + esc(fdate(s.date)) + '.' : t;
  }
  /* The status in one line, for an email of the customer's own. Only what stands on the page, with its times. */
  function lineOf(l) {
    var f = l.facts, r = refsOf(l.refs).filter(function (x) { return x.kind === 'po'; })[0], out = ['Load ' + l.id + (r ? ', ' + (/^PO(?![a-z])/i.test(r.value) ? '' : 'PO ') + r.value : '') + (lane(l) ? ', ' + lane(l).replace(/^P(?=ickup not)/, 'p') : '')], seen = f ? f.place : l.last, eta = f ? f.eta && f.eta.at : l.expectedAt, k = f ? stage(f.milestone) : l.status;
    out.push(k === 'unpicked' ? 'Not picked up yet' : 'Stage: ' + stageName(k)); if (f && doneSay(l)) out.push(doneSay(l));
    if (f) alerts(l).forEach(function (a) { out.push(a[1]); }); if (f && there(l)) out.push(thereSay(there(l)));
    if (k !== 'delivered' && k !== 'cancelled') { if (seen && seen.city && at(seen.at) && !(f && there(l))) out.push('Near ' + city(seen) + ', ' + at(seen.at)); if (eta && Date.parse(eta) > Date.now() && !(f && there(l))) out.push('Expected ' + at(eta)); }
    if (f || l.told) out.push('As of ' + at(f ? f.as_of : new Date().toISOString()));
    return out.join('. ') + '.';
  }
  /* The stops that are still ahead: [{id, kind, city, from, to, day}]. With an hour it is an hour, with a day only it is the whole day. */
  function ahead(l) {
    var f = l.facts, k = f ? stage(f.milestone) : l.status, a = stops(l); if (k === 'delivered' || k === 'cancelled' || k === 'quote') return [];
    if (a) a = a.filter(function (s) { return s.status === 'planned'; }).map(function (s) { return { id: s.id || s.n, kind: s.kind, city: city(s), site: trim(s.site), from: s.from, to: s.to, day: s.day }; });
    else a = [['pickup', l.origin, 'at_pickup'], ['delivery', l.dest, 'at_delivery']].map(function (p) { var s = (f ? f[p[0]] : l[p[0]]) || {}, gone = f ? done(f, p[2]) || p[0] === 'pickup' && done(f, 'picked_up') : p[0] === 'pickup' && /^(pickup|loaded)$/.test(k); return gone ? null : { id: p[0], kind: p[0], city: city(p[1]), from: f && s.from, to: f && s.to, day: s.date }; }).filter(Boolean);
    return a.filter(function (s) { return s.city && (s.from ? Date.parse(s.to || s.from) > Date.now() : !!s.day && s.day >= today()); });
  }
  /* A calendar file (RFC 5545). It is made here from what stands on the page, and it does not change by itself: it says so inside too. The same stop keeps its id, so a newer file takes the place of the older one where the calendar does that. */
  function ics(l) {
    function t(x) { return String(x).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n'); }
    function utc(x) { return new Date(x).toISOString().replace(/[-:]|\.\d+/g, ''); }
    function fold(x) { var out = '', n = 0; Array.from(x).forEach(function (c) { var b = unescape(encodeURIComponent(c)).length; if (n + b > 74) { out += '\r\n '; n = 1; } out += c; n += b; }); return out; }
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EFG//EFG Portal//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'], now = utc(Date.now());
    ahead(l).forEach(function (s) {
      var to = s.to && Date.parse(s.to) > Date.parse(s.from) ? s.to : s.from && new Date(Date.parse(s.from) + 36e5).toISOString();
      L.push('BEGIN:VEVENT', 'UID:' + (l.id + '-' + s.id).replace(/[^\w-]+/g, '-') + '@efg-usa.com', 'DTSTAMP:' + now, s.from ? 'DTSTART:' + utc(s.from) : 'DTSTART;VALUE=DATE:' + s.day.replace(/-/g, ''), s.from ? 'DTEND:' + utc(to) : 'DTEND;VALUE=DATE:' + new Date(Date.parse(s.day + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10).replace(/-/g, ''),
        'SUMMARY:' + t(kindName(s) + ', ' + s.city + ', load ' + l.id), 'LOCATION:' + t([s.site, s.city].filter(Boolean).join(', ')), 'DESCRIPTION:' + t('Load ' + l.id + (lane(l) ? ', ' + lane(l) : '') + '.\n' + (s.from ? '' : 'No set time yet.\n') + 'As of ' + at(new Date().toISOString()) + '. This entry does not change by itself. EFG Portal has the latest.'), 'TRANSP:TRANSPARENT', 'END:VEVENT');
    });
    return L.concat('END:VCALENDAR').map(fold).join('\r\n') + '\r\n';
  }
  /* The quiet row under Details. */
  function extras(l) {
    var cal = ahead(l).length;
    return '<div class="lp-x"><button class="pt-linkbtn" id="lp-copy" type="button">Copy the status</button>' + (cal ? '<button class="pt-linkbtn" id="lp-cal" type="button">Add to your calendar</button>' : '') + '<p class="lp-src" id="lp-xs" role="status"></p></div>';
  }
  function copy(t) {      // the clipboard, or the old way where a browser has none
    function old() { var a = document.createElement('textarea'), was = document.activeElement, ok = false; a.value = t; a.setAttribute('readonly', ''); a.className = 'pt-sr'; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (e) { /* the line stands on the page */ } document.body.removeChild(a); if (was) was.focus(); return ok; }
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(function () { return true; }, old) : Promise.resolve(old());
  }
  /* The buttons that are on every load page, the short one too. */
  function quiet(box, l, o) {
    function on(id, fn) { var b = $(id, box); if (b) b.addEventListener('click', fn); } function tell_(h) { $('#lp-xs', box).innerHTML = h; }
    on('#lp-next', function () { o.next(); }); on('#lp-back', function () { o.back(); });
    on('#lp-repeat', function () { var c = $('#lp-ways', box), open = c.hidden; c.hidden = !open; this.setAttribute('aria-expanded', open ? 'true' : 'false'); if (open) $('#lp-next', c).focus(); });
    on('#lp-copy', function () { var t = lineOf(l); copy(t).then(function (ok) { if (box.contains($('#lp-xs', box))) tell_((ok ? 'Copied: ' : 'Copy this line: ') + '<span class="lp-line">' + esc(t) + '</span>'); }); });
    on('#lp-cal', function () {
      var url = URL.createObjectURL(new Blob([ics(l)], { type: 'text/calendar' })), a = document.createElement('a'); a.href = url; a.download = 'load-' + String(l.id).replace(/[^\w-]+/g, '-') + '.ics'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      tell_('Open the file to add it. Your calendar does not change by itself: if a time moves, add it again from here.');
    });
  }
  /* What EFG has shown about a load that is not going to plan, said first, each with the time it was shared: [kind, heading, words, shared]. */
  function alerts(l) {
    var f = l.facts, out = [];
    if (f.late === 'pickup_passed') out.push(['late', 'Late: the pickup time has passed', 'We have not heard that it was picked up.']);
    if (f.late === 'delivery_passed') out.push(['late', 'Late: the delivery time has passed', 'We have not heard that it was delivered.']);
    if (f.late === 'eta_late') out.push(['late', 'Running late', f.eta ? 'The truck is expected ' + at(f.eta.at) + ', after the delivery time.' : 'The truck is expected after the delivery time.']);
    if (f.late === 'eta_passed') out.push(['late', 'The expected time has passed', 'No new time has come from the truck.']);
    if (f.late === 'feed_late') out.push(['late', 'Running late', 'Truck tracking says the truck is behind.']);
    if (f.problem) out.push(['problem', 'A problem was noted at delivery', 'Ask us about it, or tell us below what you found.']);
    out.forEach(function (a, i) { a.push('Shared by EFG ' + at(f.shown[a[0]])); if (!i && plan(f).length) a.push(plan(f)); });
    return out;
  }
  /* How EFG handles it, in four short lines, when the office sent them with the alert: facts.plan = {was, now, doing, next_by}. was, now and next_by are times, or words of his. */
  function plan(f) {
    var p = f.plan && typeof f.plan === 'object' ? f.plan : {}; function t(v) { v = trim(v); return /^\d{4}-\d\d-\d\dT/.test(v) ? at(v) : v; }
    return [['Was due', t(p.was)], ['Now expected', t(p.now)], ['What we are doing', trim(p.doing)], ['Next update by', t(p.next_by)]].filter(function (r) { return r[1]; });
  }
  /* The truck is at the delivery and not unloaded yet: the step with its time, else nothing. */
  function there(l) {
    var f = l.facts; if (!f || f.milestone === 'cancelled' || done(f, 'delivered')) return null;
    return f.steps.filter(function (s) { return s.key === 'at_delivery' && s.done; })[0] || null;
  }
  function thereSay(s) { return 'At the delivery' + (s.at ? ', ' + (s.noted ? 'marked ' : '') + at(s.at) : ''); }
  /* What needs a look on this load: what EFG has shown. Home and the list both ask here, so they agree. */
  function needs(l) {
    var f = l.facts; if (!f || f.milestone === 'cancelled') return [];
    return alerts(l);
  }
  function waiting(l) { return (l.asks || []).filter(function (a) { return a.kind === 'change' && a.stands === 'open'; }); }

  /* The short version for the list of loads. */
  function chip(l) { return tag(stage(l.facts.milestone)); }
  function flags(l) { return needs(l).map(function (a) { return '<span class="pt-meta lp-flag" data-k="' + a[0] + '">' + esc(a[1]) + (a[4] ? ', and handled' : '') + '</span>' + (a[3] && !a[4] ? '<span class="pt-meta">' + esc(a[3]) + '</span>' : ''); }).join(''); }
  function card(l) {
    var f = l.facts, out = [flags(l)];
    if (f.place) out.push('<span class="pt-meta pt-live">Near ' + esc(city(f.place)) + ', ' + esc(at(f.place.at)) + '</span>');
    if (f.eta && f.late !== 'eta_late' && Date.parse(f.eta.at) > Date.now()) out.push('<span class="pt-meta pt-live">Expected ' + esc(at(f.eta.at)) + '</span>');
    out.push('<span class="pt-meta lp-next">' + esc(status(l)[1]) + '</span>');
    return out.join('');
  }

  /* ---------------------------------------------------------------- the parts of the page */
  function sure(l) {      // confirmed, planned, expected, or waiting on a carrier
    var f = l.facts, dead = f.milestone === 'cancelled', rows = [], w = waiting(l);
    function tag(k, t) { return '<span class="lp-sure" data-k="' + k + '">' + t + '</span>'; }
    function step(k) { return f.steps.filter(function (s) { return s.key === k; })[0] || {}; }
    function pend(which) {
      return w.filter(function (a) { return a.what.indexOf(which) === 0; }).map(function (a) { return '<span class="lp-pend">You asked for ' + esc(a.what === which + '_date' ? fdate(a.wanted_on) : city(a)) + '.</span>'; }).join('');
    }
    function line(name, mark, text, small, extra) { rows.push('<li><b>' + name + '</b>' + mark + '<span class="lp-val">' + text + '</span>' + (small ? '<span class="lp-src">' + small + '</span>' : '') + (extra || '') + '</li>'); }
    var b = step('booked'), t = step('truck');
    line('Booking', dead ? tag('off', 'Cancelled') : tag('yes', 'Confirmed'), dead ? 'Cancelled' : 'This load is with EFG', esc(dead ? said(f.cancelled_at, 'efg') : said(b.at, b.source, b.noted)));
    if (dead) return '<ul class="lp-list">' + rows.join('') + '</ul>';
    if (t.done) line('Truck', tag('yes', 'Confirmed'), 'A carrier accepted the load', esc(said(t.at, t.source, t.noted)));
    else line('Truck', tag('wait', 'Waiting on a carrier'), 'No truck is confirmed yet', 'As of ' + esc(at(f.as_of)));
    var many = stops(l), way = many ? road(l, function (first, last) { return (first ? pend('pickup') : '') + (last ? pend('delivery') : ''); }) : '', half = '';
    if (many) { half = '<ul class="lp-list">' + rows.join('') + '</ul>' + way; rows = []; }
    else [['pickup', 'Pickup', 'picked_up'], ['delivery', 'Delivery', 'delivered']].forEach(function (p) {
      var s = f[p[0]] || {}, d = step(p[2]), place = city(p[0] === 'pickup' ? l.origin : l.dest);
      if (d.done) line(p[1], tag('yes', 'Done'), esc(place), esc(said(d.at, d.source, d.noted)), pend(p[0]));
      else if (s.how === 'appointment') line(p[1], tag('yes', 'Confirmed'), esc(win(s.from, s.to)) + '<br>' + esc(place), 'Appointment set' + (s.said_at ? ' ' + esc(said(s.said_at, s.source)) : ''), pend(p[0]));
      else if (s.date) line(p[1], tag('plan', 'Planned'), esc(fdate(s.date)) + ', no set time yet<br>' + esc(place), s.said_at ? esc(said(s.said_at, s.source)) : '', pend(p[0]));
      else line(p[1], tag('wait', 'No day yet'), esc(place), 'As of ' + esc(at(f.as_of)), pend(p[0]));
    });
    if (f.eta) line('Arrival', tag('est', 'Estimated'), esc(at(f.eta.at)), f.eta.said_at ? 'Said ' + esc(said(f.eta.said_at, f.eta.source)) : 'We don\u2019t have the time this was said');
    return half + (rows.length ? '<ul class="lp-list">' + rows.join('') + '</ul>' : '');
  }
  function steps(l) {
    var f = l.facts, last = -1, sure = known(stage(f.milestone));      // a stage we do not know lights nothing: what is on record keeps its time
    function fact(k) { return f.steps.filter(function (s) { return s.key === k; })[0] || { key: k, done: false }; }
    if (sure) STAGES.forEach(function (g, i) { if (fact(g.fact).done) last = i; });
    if (f.milestone === 'cancelled') return '<p class="pt-none">This load was cancelled' + (f.cancelled_at ? ', ' + esc(at(f.cancelled_at)) : '') + '.</p>';
    return '<ol class="pt-steps">' + STAGES.map(function (g, i) {
      var s = fact(g.fact), x = g.also && fact(g.also), st = !sure || !s.done ? 'later' : i === last && g.key !== 'delivered' ? 'now' : 'done', next = sure && !s.done && i === last + 1;
      return '<li data-state="' + st + '" data-key="' + g.fact + '"><span class="pt-hex" aria-hidden="true"></span><span class="pt-sn"><b>' + g.label + '</b><span class="pt-sr"> (' + (!sure ? 'not known' : st === 'now' ? 'current stage' : s.done ? 'done' : next ? 'next' : 'not yet') + ')</span></span>' +
        '<span class="pt-when">' + esc(s.done ? said(s.at, s.source, s.noted) : !sure ? 'Not known' : i < last ? 'No word on this step' : next ? 'Next' : 'Not yet') + '</span>' +
        (x && x.done ? '<span class="pt-when">' + esc(ALSO[g.also] + ': ' + said(x.at, x.source, x.noted)) + '</span>' : '') + '</li>';
    }).join('') + '</ol>';
  }
  function history(l) {
    if (!l.history) return '<p class="pt-none">We could not get the history just now. Press Check again.</p>';
    if (!l.history.length) return '<p class="pt-none">Nothing to show yet. It fills in as the load moves.</p>';
    var stop = { pickup: 'Pickup', delivery: 'Delivery', stop: 'Stop' }, all = stops(l) || [];
    function which(h) { var s = all.filter(function (x) { return h.stop_id && x.id === h.stop_id; })[0]; return +h.n > 0 ? 'Stop ' + (s ? s.n + ', ' + city(s) : +h.n) : ''; }      // the number it has now
    return '<ol class="lp-hist">' + l.history.slice().sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; }).map(function (h) {
      var t = h.key === 'place' ? 'Near ' + city(h) : h.key === 'appointment' ? (stop[h.stop] || 'Stop') + ' appointment set for ' + win(h.from, h.to) : h.key === 'appointment_off' ? (stop[h.stop] || 'Stop') + ' appointment taken off' : h.key === 'cancelled' ? 'Cancelled' : eventName(h.key), w = which(h);
      if (w) t = w + ': ' + (h.key === 'appointment' ? 'appointment set for ' + win(h.from, h.to) : h.key === 'appointment_off' ? 'appointment taken off' : t);
      return '<li><b>' + esc(t) + '</b><span class="lp-src">' + esc(said(h.at, h.source, h.noted)) + '</span></li>';
    }).join('') + '</ol>';
  }
  function asked(l) {
    if (!l.asks || !l.asks.length) return '';
    return '<h4>What you asked</h4><ul class="lp-asked">' + l.asks.slice().sort(function (a, b) { return a.at < b.at ? 1 : -1; }).map(function (a) {
      var t, s, said_ = isContact(a) ? trim(a.note.slice(CONTACT.length)) : a.note, c = a.kind === 'change', ans = a.answered_at ? at(a.answered_at) : '';
      if (c) t = ASK[a.what] + (a.wanted_on ? ': ' + (a.was ? fdate(a.was) + ' to ' : '') + fdate(a.wanted_on) : a.city ? ': ' + (a.was ? a.was + ' to ' : '') + city(a) : '');
      else t = isContact(a) ? 'You asked us to contact you' : a.kind === 'rating' ? 'Delivery was ' + (a.what === 'good' ? 'good' : 'not good') : 'Problem: ' + BAD[a.what];
      s = { open: ['wait', 'Sent to us'], replaced: ['off', 'Replaced by a newer one'], noted: ['yes', 'Saved'], confirmed: ['yes', 'Confirmed ' + ans], declined: ['off', 'Not changed, ' + ans], handled: ['yes', 'Answered ' + ans] }[a.stands];
      return '<li><b>' + esc(t) + '</b><span class="lp-sure" data-k="' + s[0] + '">' + esc(s[1]) + '</span>' + (said_ ? '<q>' + esc(said_) + '</q>' : '') + (a.answer ? '<span class="lp-val">EFG: ' + esc(a.answer) + '</span>' : '') + '<span class="lp-src">You asked ' + esc(at(a.at)) + '</span></li>';
    }).join('') + '</ul>';
  }
  /* "Add or drop a stop" with the stops themselves: only when the office sent the mark of the list he is looking at, so it can tell what he started from. Else: in his own words, as before. */
  function byStops(l) { return !!window.EFGStops && typeof l.facts.stops_mark === 'string' && !!l.facts.stops_mark && (stops(l) || city(l.origin) && city(l.dest)); }
  function stopCards(l) {
    var f = l.facts, a = stops(l);
    function hour(iso, s) { return iso ? window.EFGStops.clockAt(iso, s.state) : ''; }
    if (!a) a = [['pickup', l.origin, 'first', 'at_pickup'], ['delivery', l.dest, 'last', 'at_delivery']].map(function (p) { var s = f[p[0]] || {}; return { id: p[2], kind: p[0], city: p[1].city, state: p[1].state, day: s.date || (s.from ? dayIso(s.from) : ''), from: s.from, to: s.to, status: done(f, p[3]) ? 'there' : 'planned' }; });
    return a.map(function (s) { return { id: s.id, kind: s.kind, city: s.city, state: s.state, site: s.site, day: s.day, from: hour(s.from, s), to: hour(s.to, s), now: s.from ? win(s.from, s.to) : '', unsure: window.EFGStops.unsure(s.from, s.state), pieces: s.pieces, what: s.what, locked: s.status !== 'planned', status: s.status === 'done' ? 'Done' : s.status === 'there' ? 'The truck was there already' : '' }; });
  }
  /* The newest list of stops that still waits. An ask in free words always has its words; a list with no note is a list for sure. */
  function listAsk(l) { return waiting(l).filter(function (a) { return a.what === 'stops' && (Array.isArray(a.stops) || !a.note); }).sort(function (a, b) { return a.at < b.at ? 1 : -1; })[0]; }
  function forms(l) {
    var may = l.facts.may_ask || [], ch = Object.keys(ASK).filter(function (k) { return may.indexOf(k) >= 0; }), h = '';
    function opts(o, keys) { return '<option value="">Choose one</option>' + keys.map(function (k) { return '<option value="' + k + '">' + esc(o[k]) + '</option>'; }).join(''); }
    function note(id, label, max) { return '<div class="fld"><label for="' + id + '">' + label + '</label><textarea id="' + id + '" name="note" rows="3" maxlength="' + (max || 1000) + '"></textarea></div>'; }
    if (may.indexOf('rating') >= 0) h += '<div class="lp-rate" role="group" aria-labelledby="lp-rate-h"><h4 id="lp-rate-h">How did this delivery go?</h4><div class="lp-two"><button class="btn line" type="button" data-rate="good">Good</button><button class="btn line" type="button" data-rate="bad">Not good</button></div>' +
      '<form class="msgf" id="lp-word" novalidate hidden>' + note('lp-word-n', 'What should we know? (your choice)') + '<div class="fact"><button class="btn send" type="submit">Send the comment</button></div></form><p class="lp-say" id="lp-rate-s" role="status"></p></div>';
    var b = '';
    if (ch.length) b += '<button class="btn line" type="button" data-open="lp-change" aria-expanded="false" aria-controls="lp-change">Ask for a change</button>';
    if (may.indexOf('problem') >= 0) b += '<button class="btn line" type="button" data-open="lp-problem" aria-expanded="false" aria-controls="lp-problem">Report a problem</button>';
    if (b) h += '<div class="lp-two">' + b + '</div>';
    if (ch.length) h += '<form class="msgf lp-form" id="lp-change" novalidate hidden><h4>Ask for a change</h4><p class="lp-warn"><b>This is a request.</b> Nothing changes until we confirm it. A change can change the price, so we confirm the price with you too.</p>' +
      '<div class="fld"><label for="lp-c-what">What should change?</label><select id="lp-c-what" name="what">' + opts(ASK, ch) + '</select></div>' +
      '<div class="fld" data-for="date" hidden><label for="lp-c-on">New date</label><input id="lp-c-on" name="on" type="date" min="' + today() + '" max="' + today(364) + '"></div>' +
      (byStops(l) ? '<div class="st-host" data-for="stops" id="lp-c-stops" role="group" aria-label="Stops" hidden></div>' : '') + '<div class="fr" data-for="place" hidden><div class="fld"><label for="lp-c-city">New city</label><input id="lp-c-city" name="city" type="text" autocomplete="off" autocapitalize="words" maxlength="60"></div>' +
      '<div class="fld"><label for="lp-c-state">State or province</label><select id="lp-c-state" name="state"><option value="">Choose one</option>' + STATES.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div></div>' +
      note('lp-c-note', 'Anything we should know?') + '<p class="err" role="alert" hidden></p><div class="fact"><button class="btn send" type="submit">Send the request</button></div></form>';
    if (may.indexOf('problem') >= 0) h += '<form class="msgf lp-form" id="lp-problem" novalidate hidden><h4 id="lp-p-h">Report a problem</h4><div class="fld"><label id="lp-p-ask" for="lp-p-what">What is it about?</label><select id="lp-p-what" name="what"><option value="">Choose one</option><option value="contact">Please contact me</option>' + opts(BAD, Object.keys(BAD)).replace(/^.*?<\/option>/, '') + '</select></div><p class="lp-src" id="lp-p-when" hidden>Contact me at: now</p>' +
      note('lp-p-note', 'Tell us more', 900) + '<p class="err" role="alert" hidden></p><div class="fact"><button class="btn send" type="submit">Send it to us</button></div></form>';
    return h + '<p class="lp-say" id="lp-said" role="status" tabindex="-1"></p>';
  }

  /* ---------------------------------------------------------------- the map: a picture of the points we have, on our own state lines */
  var data = null;
  function mapData(src) {
    if (window.EFGMapData) return Promise.resolve(window.EFGMapData);
    if (!data) data = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = function () { if (window.EFGMapData) ok(window.EFGMapData); else bad(new Error('no map')); }; s.onerror = function () { data = null; bad(new Error('no map')); }; document.head.appendChild(s); });
    return data;
  }
  function point(m, p) {
    if (!p || !p.city || !m.towns[p.state]) return null;
    var want = function (s) { return s.toLowerCase().replace(/[^a-z]/g, '').replace(/^saint/, 'st').replace(/^mount/, 'mt'); }, w = want(p.city), list = m.towns[p.state].split('|');
    for (var i = 0; i < list.length; i++) { var t = list[i], n = t.length - 6; if (want(t.slice(0, n)) === w) return { x: parseInt(t.slice(n, n + 3), 36), y: parseInt(t.slice(n + 3), 36) }; }
    return null;
  }
  function drawMap(box, l, m) {
    if (stops(l)) return drawRoad(box, l, m);
    var f = l.facts, a = point(m, l.origin), z = point(m, l.dest), lost = [], way = [];
    if (!a && city(l.origin)) lost.push(city(l.origin)); if (!z && city(l.dest)) lost.push(city(l.dest));
    (l.history || []).filter(function (h) { return h.key === 'place'; }).sort(function (x, y) { return x.at < y.at ? -1 : 1; }).forEach(function (h) { var p = point(m, h); if (p) way.push(p); });
    var here = f.place ? point(m, f.place) : null, all = [a, z, here].concat(way).filter(Boolean);
    if (all.length < 2) return false;
    var xs = all.map(function (p) { return p.x; }), ys = all.map(function (p) { return p.y; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var w = Math.max((x1 - x0) * 1.7, (y1 - y0) * 1.7 * 1.6, 420), h = w / 1.6, vx = (x0 + x1) / 2 - w / 2, vy = (y0 + y1) / 2 - h / 2;
    function line(ps, c) { return ps.length > 1 ? '<polyline class="' + c + '" points="' + ps.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"/>' : ''; }
    function pin(p, c, t, low) { if (!p) return ''; var px = (p.x - vx) / w * 100, py = (p.y - vy) / h * 100; return '<span class="lp-pin" data-k="' + c + '"' + (low ? ' data-low' : '') + ' style="left:' + px.toFixed(2) + '%;top:' + py.toFixed(2) + '%"><i></i><b>' + esc(t) + '</b></span>'; }
    var gone = [a].concat(way, here ? [here] : []).filter(Boolean), now = gone[gone.length - 1], over = done(f, 'delivered');
    box.innerHTML = '<div class="lp-map"><svg viewBox="' + [vx, vy, w, h].map(Math.round).join(' ') + '" role="img" aria-label="' + esc('Map: ' + (lane(l) || 'load ' + l.id) + (here ? ', last seen near ' + city(f.place) + ', ' + at(f.place.at) : '')) + '"><path class="lp-land" d="' + m.land + '"/><path class="lp-lines" d="' + m.lines + '"/>' +
      (over && a && z ? line([a, z], 'lp-gone') : line(gone, 'lp-gone') + (now && z ? line([now, z], 'lp-togo') : '')) + '</svg>' + pin(a, 'end', city(l.origin), !!z && a && a.y > z.y) + pin(z, 'end', city(l.dest), !!a && z && z.y >= a.y) + (here ? pin(here, 'here', '') : '') + '</div>' +
      '<p class="lp-src">' + (here ? 'Truck near ' + esc(city(f.place)) + ', ' + esc(at(f.place.at)) + '. From truck tracking.' : done(f, 'picked_up') && !over ? 'No place from the truck yet.' : '') + ' Straight lines, not the road the truck takes.' +
      (lost.length ? ' Not on the map: ' + esc(lost.join(' and ')) + '.' : '') + ' Towns: GeoNames.</p>';
    return true;
  }

  /* The same picture with every stop on it, numbered. The names of the first and the last stand there, the others are in the list beside it. A town we do not know is left off. */
  function drawRoad(box, l, m) {
    var f = l.facts, a = stops(l), lost = [], pins = [], went = [], here = f.place ? point(m, f.place) : null, over = done(f, 'delivered');
    a.forEach(function (s) {
      var p = point(m, s), same; if (!p) { if (lost.indexOf(city(s)) < 0) lost.push(city(s)); return; } s.p = p;
      same = pins.filter(function (x) { return x.p.x === p.x && x.p.y === p.y; })[0]; if (same) same.n += ', ' + s.n; else pins.push({ p: p, n: String(s.n), t: city(s) });
      if (s.status !== 'planned' && s.at) went.push({ at: s.at, p: p });
    });
    (l.history || []).forEach(function (h) { var p = h.key === 'place' && point(m, h); if (p) went.push({ at: h.at, p: p }); });
    went.sort(function (x, y) { return x.at < y.at ? -1 : 1; }); went = went.map(function (x) { return x.p; }); if (here) went.push(here);
    var togo = a.filter(function (s) { return s.p && s.status === 'planned'; }).map(function (s) { return s.p; }), all = pins.map(function (x) { return x.p; }).concat(went); if (all.length < 2 || !pins.length) return false;
    if (went.length) togo.unshift(went[went.length - 1]);
    var xs = all.map(function (p) { return p.x; }), ys = all.map(function (p) { return p.y; }), x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var w = Math.max((x1 - x0) * 1.7, (y1 - y0) * 1.7 * 1.6, 420), h = w / 1.6, vx = (x0 + x1) / 2 - w / 2, vy = (y0 + y1) / 2 - h / 2, mid = (y0 + y1) / 2;
    function line(ps, c) { return ps.length > 1 ? '<polyline class="' + c + '" points="' + ps.map(function (p) { return p.x + ',' + p.y; }).join(' ') + '"/>' : ''; }
    function spot(p) { return ' style="left:' + ((p.x - vx) / w * 100).toFixed(2) + '%;top:' + ((p.y - vy) / h * 100).toFixed(2) + '%"'; }
    box.innerHTML = '<div class="lp-map"><svg viewBox="' + [vx, vy, w, h].map(Math.round).join(' ') + '" role="img" aria-label="' + esc('Map, stops in order: ' + a.filter(function (s) { return s.p; }).map(function (s) { return s.n + ', ' + city(s); }).join('; ') + (here ? '. Last seen near ' + city(f.place) + ', ' + at(f.place.at) : '')) + '"><path class="lp-land" d="' + m.land + '"/><path class="lp-lines" d="' + m.lines + '"/>' +
      line(went, 'lp-gone') + (over ? '' : line(togo, 'lp-togo')) + '</svg>' + (here ? '<span class="lp-pin" data-k="' + ('here') + '"' + spot(here) + '><i></i></span>' : '') +
      pins.map(function (x, i) { var end = i === 0 || i === pins.length - 1; return '<span class="lp-pin" data-k="stop"' + (x.p.y > mid ? ' data-low' : '') + spot(x.p) + '><i>' + x.n + '</i>' + (end ? '<b>' + esc(x.t) + '</b>' : '') + '</span>'; }).join('') + '</div>' +
      '<p class="lp-src">' + (here ? 'Truck near ' + esc(city(f.place)) + ', ' + esc(at(f.place.at)) + '. From truck tracking.' : done(f, 'picked_up') && !over ? 'No place from the truck yet.' : '') + ' Straight lines, not the road the truck takes.' +
      (lost.length ? ' Not on the map: ' + esc(lost.join(' and ')) + '.' : '') + ' Towns: GeoNames.</p>';
    return true;
  }

  /* A delivered load: thank you, the papers with the POD first, and the next request. Not while something is open on it: then that comes first and the page keeps its usual order. */
  function calm(l) { return stage(l.facts ? l.facts.milestone : l.status) === 'delivered' && !(l.facts && (alerts(l).length || (l.asks || []).some(function (a) { return a.kind === 'problem' && a.stands === 'open' && !isContact(a); }))); }
  function thanks(docs) { return '<section class="lp-thx" aria-labelledby="lp-h-thx"><h3 id="lp-h-thx">Thank you for this load</h3>' + docs + '</section>'; }
  /* One button for the next load like this one. What is inside: the same way, or back the other way. The day stays empty and there is no price. */
  function repeat(l) {
    if (!lane(l) || stage(l.facts ? l.facts.milestone : l.status) === 'quote') return '';
    return '<div class="lp-rep"><button class="btn line" id="lp-repeat" type="button" aria-expanded="false" aria-controls="lp-ways">Repeat this shipment</button><div class="lp-ways" id="lp-ways" hidden><button class="btn line" id="lp-next" type="button">Same way<small>' + esc((city(l.origin) || 'Pickup') + ' to ' + (city(l.dest) || 'delivery')) + '</small></button><button class="btn line" id="lp-back" type="button">Back the other way<small>' + esc((city(l.dest) || 'Pickup') + ' to ' + (city(l.origin) || 'delivery')) + '</small></button><p class="lp-src">You pick the new day and press Send. Nothing is booked by this.</p></div></div>';
  }
  /* The paperwork, or what stands in its place. pod: the signed POD is among the rows. lost: nobody answered when we asked for the papers. */
  function paperwork(l, rows, pod, lost) { return lost ? '<p class="pt-none">We could not get the paperwork just now.</p>' : (stage(l.facts ? l.facts.milestone : l.status) === 'delivered' && !pod ? '<p class="pt-none">We will add the POD as soon as we have it.</p>' : '') + rows || '<p class="pt-none">No paperwork yet.</p>'; }
  function podFirst(kinds) { return function (a, b) { return (kinds(b) === 'pod') - (kinds(a) === 'pod'); }; }
  /* What a quote request takes over from a load. The dates stay empty: they are the next load's own. */
  function again(l, back) {      // back: the way home, with the ends and the stops turned round
    var e = trim(l.equipment), n = { pickup_city: city(back ? l.dest : l.origin), delivery_city: city(back ? l.origin : l.dest), trailer: /^rgn$/i.test(e) ? 'RGN' : e.charAt(0).toUpperCase() + e.slice(1).toLowerCase(), commodity: l.commodity, pieces: l.pieces, weight_lb: l.weightLb || '', description: (back ? 'Return of load ' : 'Like load ') + l.id + '.' }, o = {}, k;
    for (k in n) if (n[k]) o[k] = String(n[k]);
    var a = stops(l); if (a && back) a.reverse(); if (a) o.stops = a.map(function (s) { return { kind: back ? s.kind === 'pickup' ? 'delivery' : 'pickup' : s.kind, city: s.city, state: s.state, site: s.site, pieces: s.pieces, what: s.what }; });
    return o;
  }

  /* ---------------------------------------------------------------- the page itself
   * page(l, o) -> html.  l: the load as the list has it, with facts, history and asks.  o.who: the row with who to contact.  o.docs: the paperwork rows, ready made.  o.back: null leaves out the way back to the list (the page behind an emailed link has none).  */
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function fact(k, v, small) { return v ? '<div><dt>' + k + '</dt><dd>' + v + (small ? '<small>' + small + '</small>' : '') + '</dd></div>' : ''; }
  /* What is on it, as far as the office says. Without its words: the pieces, or nothing. */
  function onIt(l) {
    var f = l.facts || {}, fr = f.freight || {}, a = stops(l), what = trim(l.commodity || fr.what), n = +(l.pieces || fr.pieces) || 0, w = +(l.weightLb || fr.weight_lb) || 0;
    if (!what && a) { what = a.filter(function (s) { return s.kind === 'pickup'; }).map(function (s) { return trim(s.what); }).filter(function (x, i, z) { return x && z.indexOf(x) === i; }).join(', '); if (!n) a.forEach(function (s) { if (s.kind === 'pickup') n += +s.pieces || 0; }); }
    return [what && what.charAt(0).toUpperCase() + what.slice(1), n ? pcs(n) : '', w ? commas(w) + ' lb' : ''].filter(Boolean).join(', ');
  }
  /* The next stop: [what it is, the town, when]. A window that has passed is not shown as next: then the town stands alone. */
  function nextOf(l) {
    var f = l.facts, k, s, nx = nextStop(l), c;
    if (f ? /^(cancelled|delivered|pod)$/.test(f.milestone) : !/^(open|covered|dispatched|pickup|loaded|unpicked)$/.test(l.status)) return null;
    if (nx) return [cap(nthSay(l, nx)), city(nx), nx.status === 'there' ? stopSay(nx) : nx.from && Date.parse(nx.to || nx.from) < Date.now() ? '' : stopWhen(nx)];
    k = f ? done(f, 'picked_up') ? 'delivery' : 'pickup' : l.status === 'loaded' ? 'delivery' : 'pickup'; c = city(k === 'pickup' ? l.origin : l.dest); s = (f ? f[k] : l[k]) || {};
    if (f && done(f, k === 'pickup' ? 'at_pickup' : 'at_delivery')) return ['Next stop', c, 'The truck is there'];
    if (!c) return null;
    return ['Next stop', (k === 'pickup' ? 'Pickup in ' : 'Delivery in ') + c, f && s.how === 'appointment' && s.from ? Date.parse(s.to || s.from) > Date.now() ? win(s.from, s.to) : '' : s.date ? s.date >= today() ? fdate(s.date) + ', no set time yet' : '' : 'No day yet'];
  }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function first(l) {
    var f = l.facts, n = nextOf(l), e = f ? f.eta && f.eta.at : l.expectedAt, d = f && f.steps.filter(function (s) { return s.key === 'delivered' && s.done; })[0], seen = f ? f.place : l.last, over = f ? /^(cancelled|delivered|pod)$/.test(f.milestone) : /^(cancelled|delivered|quote)$/.test(l.status);
    if (e && !(Date.parse(e) > Date.now()) || f && done(f, 'at_delivery')) e = '';
    return '<dl class="lp-first">' + fact('Commodity', esc(onIt(l))) + fact('Trailer', esc(l.equipment)) + (n ? fact(esc(n[0]), esc(n[1]), esc(n[2])) : '') + (d ? fact('Delivered', esc(city(l.dest)), d.at ? esc(at(d.at)) : '') : '') +
      (e && !over ? fact('Expected', esc(city(l.dest)), esc(at(e))) : '') + (seen && seen.city && at(seen.at) && !over ? fact('Location', 'Near ' + esc(city(seen)), esc(at(seen.at))) : '') + '</dl>';
  }
  /* The truck to check at the gate: from Covered until it is loaded, and only when the office sends a carrier at all. What is not known is blank. */
  function gate(l) {
    var f = l.facts, c = f && f.carrier, d = f && f.driver, a = document.querySelector('.ab-tel'), NOT = '<span class="pt-soft">Not here yet</span>';
    if (!f || !('carrier' in f) || !/^(truck|dispatched|at_pickup)$/.test(f.milestone)) return '';
    return '<section class="lp-gate" aria-labelledby="lp-h-gate"><h3 id="lp-h-gate">Check the truck before you load it</h3><dl class="lp-first">' + fact('Carrier', c && trim(c.name) ? esc(trim(c.name)) : NOT) + fact('USDOT', c && /^\d{1,8}$/.test(trim(c.usdot)) ? esc(trim(c.usdot)) : NOT) + fact('Truck number', d && trim(d.truck) ? esc(trim(d.truck)) : NOT) +
      '</dl><p><b>Doesn\u2019t match? Don\u2019t load it.</b> ' + (a ? '<a href="' + esc(a.getAttribute('href')) + '">Contact us</a>.' : 'Contact us.') + '</p></section>';
  }
  /* The photos EFG shared, two at most: they come after the page is drawn. open(doc) -> Promise<{blob}>. A photo that does not open is left out: it is under Paperwork too. */
  function photos(box, docs, open) {
    var h = $('#lp-ph', box), a = docs.filter(function (d) { return d.type === 'securement_photo'; }), p = a.filter(function (d) { return d.taken === 'pickup'; })[0], z = a.filter(function (d) { return d.taken === 'delivery'; })[0];
    if (!h || docs.lost) return; a = p && z ? [p, z] : a.slice(0, 2);
    a.forEach(function (d) {
      var g = document.createElement('figure'); g.hidden = true; h.appendChild(g);
      open(d).then(function (r) { if (!/^image\/(jpeg|png|webp|gif)$/.test(r.blob.type)) throw new Error('no picture'); return new Promise(function (ok, bad) { var x = new FileReader(); x.onload = function () { ok(x.result); }; x.onerror = bad; x.readAsDataURL(r.blob); }); })
        .then(function (src) { var m = new Image(); m.alt = d.name; m.onload = function () { g.hidden = false; h.hidden = false; }; m.onerror = function () { g.remove(); }; m.src = src; g.appendChild(m); g.insertAdjacentHTML('beforeend', '<figcaption>' + esc(d.name.replace(/^Photo, a/, 'A')) + (d.date ? ', ' + esc(fdate(/T/.test(d.date) ? dayIso(d.date) : d.date)) : '') + '</figcaption>'); }).catch(function () { g.remove(); });
    });
  }
  function moves(l) { return l.facts ? /^(picked_up|at_delivery)$/.test(l.facts.milestone) : l.status === 'loaded'; }

  function page(l, o) {
    var f = l.facts, s = status(l), help = forms(l), as = asked(l), can = (f.may_ask || []).length || as, thank = calm(l);
    return '<div class="pt-card pt-wide lp">' + (o.back === null ? '' : '<a class="more pt-back" href="#/loads">Loads</a>') +
      '<div class="pt-lh"><div>' + title(l) + (refs(l) ? '<p class="pt-refs">' + refs(l) + '</p>' : '') + '</div>' + chip(l) + '</div>' +
      alerts(l).map(function (a) { return '<div class="lp-alert" data-k="' + a[0] + '"><b>' + esc(a[1]) + '</b>' + (a[4] ? '<dl class="lp-plan">' + a[4].map(function (r) { return fact(r[0], esc(r[1])); }).join('') + '</dl>' : '<span>' + esc(a[2]) + '</span>') + '<span class="lp-src">' + esc(a[3]) + '</span></div>'; }).join('') +
      '<div class="lp-2"><div class="lp-a"><div class="lp-now"><p><b>' + esc(s[0]) + '</b> ' + (doneSay(l) ? '<b class="lp-count">' + esc(doneSay(l)) + '.</b>' : '') + '</p>' + first(l) + (f.milestone === 'booked' && nextBy(f.next_by) ? '<p class="lp-by">' + esc(nextBy(f.next_by)) + '.</p>' : '') + '</div>' +
      '<div class="lp-ph" id="lp-ph" hidden></div>' + gate(l) +
      (thank ? thanks(o.docs) : '<section class="lp-docs" aria-labelledby="lp-h-docs"><h3 id="lp-h-docs">Paperwork</h3>' + o.docs + '</section>') +
      '</div><div class="lp-b">' + (o.who || '') + repeat(l) + '<section class="lp-mapbox" aria-label="Map" hidden></section></div></div>' +
      (can ? '<section class="pt-sec" aria-labelledby="lp-h-ask"><h3 id="lp-h-ask">Changes and problems</h3>' + help + as + '</section>' : '') +
      '<section class="pt-sec"><details class="lp-more" id="lp-det"><summary><h3>Details</h3></summary><p class="lp-nx">' + nextSay(l) + '</p>' + also(l) + extras(l) +
      '<div class="pt-cols"><section aria-labelledby="lp-h-steps"><h3 id="lp-h-steps">Step by step</h3>' + steps(l) + '</section>' +
      '<section aria-labelledby="lp-h-sure"><h3 id="lp-h-sure">What is confirmed</h3>' + sure(l) + '</section></div>' +
      '<h3 class="lp-hh">Every event on this load</h3>' + history(l) + (f.word ? '<p class="lp-src">Updated ' + esc(said(f.word.at, f.word.source)) + '</p>' : '') + '</details></section>' +
      '<p class="lp-src lp-asof">As of ' + esc(at(f.as_of)) + '. <button class="pt-linkbtn" id="lp-again" type="button">Check again</button></p></div>';
  }
  function key() {      // one per request: the same request sent twice is one request
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)), h; b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    h = [].map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }
  /* bind(box, l, o): the buttons.  o.ask(words) -> Promise<{ok, why}>.  o.again(message) draws the load anew and says the message.  o.map: address of the map file.  o.next(): the customer wants the next load like this one. */
  function bind(box, l, o) {
    $('#lp-again', box).addEventListener('click', function () { this.disabled = true; o.again(''); });
    quiet(box, l, o);
    var mb = $('.lp-mapbox', box);
    if (o.map && l.facts.place && !/^(cancelled|delivered|pod)$/.test(l.facts.milestone)) mapData(o.map).then(function (m) { if (box.contains(mb)) mb.hidden = !drawMap(mb, l, m); }).catch(function () { /* the page says it all without a picture */ });
    $$('[data-open]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var on = b.getAttribute('aria-expanded') !== 'true';
        $$('[data-open]', box).forEach(function (x) { var me = x === b && on; x.setAttribute('aria-expanded', me ? 'true' : 'false'); $('#' + x.getAttribute('data-open'), box).hidden = !me; });
        if (on) $('select', $('#' + b.getAttribute('data-open'), box)).focus();
      });
    });
    /* "Contact me about this": the same form as a problem, with that choice made and the cursor in the note. One more press sends it. */
    var pw = $('#pw-go', box), ps = $('#lp-p-what', box);
    function named() {
      var c = ps.value === 'contact'; $('#lp-p-h', box).textContent = c ? 'Ask us to contact you' : 'Report a problem'; $('#lp-p-when', box).hidden = !c;
      $('#lp-p-ask', box).textContent = c ? 'What do you need?' : 'What is it about?'; $('label[for=lp-p-note]', box).textContent = c ? 'Anything Luke should know? (optional)' : 'Tell us more';
    }
    if (ps) ps.addEventListener('change', named);
    $$('[data-open=lp-problem]', box).forEach(function (b) { b.addEventListener('click', function () { if (ps.value === 'contact') { ps.value = ''; named(); } }); });
    if (pw && ps && pw.localName === 'button') pw.addEventListener('click', function () {
      $$('[data-open]', box).forEach(function (x) { x.setAttribute('aria-expanded', 'false'); $('#' + x.getAttribute('data-open'), box).hidden = true; });
      ps.value = 'contact'; named(); $('#lp-problem', box).hidden = false; $('#lp-p-note', box).focus({ preventScroll: true }); $('#lp-problem', box).scrollIntoView({ block: 'center', behavior: 'auto' });
    });
    var last = {};      // what was sent and its key: pressing Send again after a fault is the same request
    function send(words) {
      var t = JSON.stringify(words); if (last.t !== t) last = { t: t, k: key() };
      var q = {}, k; for (k in words) q[k] = words[k]; q.key = last.k;
      return o.ask(q).then(function (r) { if (r && r.ok) { last = {}; return ''; } return (r && WHY[r.why]) || WHY.shape; }, function () { return 'That did not go through. Check your connection and try again. What you typed is still here.'; });
    }
    var cf = $('#lp-change', box), pf = $('#lp-problem', box), wf = $('#lp-word', box);
    function form(f, build, thanks) {
      if (!f) return; var err = $('.err', f), btn = $('button[type=submit]', f);
      f.addEventListener('input', function () { err.hidden = true; $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); }); });
      f.addEventListener('submit', function (e) {
        e.preventDefault(); err.hidden = true; var q = build(f.elements);
        if (q.bad) { err.textContent = q.say; err.hidden = false; q.bad.setAttribute('aria-invalid', 'true'); q.bad.focus(); return; }
        if (q.stop) return;      // the card says it
        btn.disabled = true; var after = q.thanks; delete q.thanks;
        send(q).then(function (bad) { btn.disabled = false; if (!box.contains(f)) return; if (bad) { err.textContent = bad; err.hidden = false; } else o.again(after || thanks); });
      });
    }
    var cards = null, cards0 = '', ch = cf && $('#lp-c-stops', cf), older = ch && listAsk(l);
    function listNow() { return window.EFGStops.clean(cards.list()); }
    if (cf) $('#lp-c-what', cf).addEventListener('change', function () {
      var v = this.value; $('[data-for=date]', cf).hidden = !/_date$/.test(v); $('[data-for=place]', cf).hidden = !/_place$/.test(v); if (!ch) return;
      ch.hidden = v !== 'stops'; $('label[for=lp-c-note]', cf).textContent = v === 'stops' ? 'Anything we should know? (optional)' : 'Anything we should know?';
      if (v !== 'stops' || cards) return;
      if (older) ch.insertAdjacentHTML('beforeend', '<p class="st-hint lp-newer">This replaces what you asked at ' + esc(near_(older.at)) + '.</p>');
      cards = window.EFGStops.board(ch, { min: 2, ask: true }); cards.set(stopCards(l)); cards0 = JSON.stringify(listNow());
    });
    form(cf, function (x) {
      var w = x.what.value, q = { kind: 'change', what: w }, n = trim(x.note.value);
      if (!w) return { bad: x.what, say: 'Choose what should change.' };
      if (/_date$/.test(w)) { if (!x.on.value || x.on.value < today()) return { bad: x.on, say: 'Pick today or a later date.' }; q.on = x.on.value; }
      if (/_place$/.test(w)) { q.city = trim(x.city.value).replace(/\s+/g, ' '); q.state = x.state.value; if (!/^[A-Za-z][A-Za-z .'-]*$/.test(q.city)) return { bad: x.city, say: 'Type the new city.' }; if (!q.state) return { bad: x.state, say: 'Pick the state.' }; }
      if (w === 'stops' && cards) {
        if (!cards.ready()) return { stop: true };
        var a = listNow(), t = JSON.stringify(a); if (t === cards0 && !n) return { bad: x.note, say: 'Change a stop above, or tell us in the box.' };
        if (t !== cards0) { q.stops = a; q.stops_mark = l.facts.stops_mark; if (t.length + n.length > 11000) return { bad: x.note, say: 'That is too long. Shorten the notes at the stops.' }; }
        if (n) q.note = n; q.thanks = 'Asked. Nothing changes until EFG confirms.'; return q;      // the same stops with words beside them: his words go, as before
      }
      if (w === 'stops' && !n) return { bad: x.note, say: 'Tell us which stop to add or drop.' };
      if (n) q.note = n; return q;
    }, 'Sent to us. The load stays as it is until we confirm the change and the price.');
    form(pf, function (x) {
      var w = x.what.value, n = trim(x.note.value), q = { kind: 'problem', what: w };
      if (w === 'contact') return { kind: 'problem', what: 'other', note: CONTACT + ' Contact me at: ' + ($('.pw-when', box) ? $('.pw-when', box).getAttribute('data-say') : 'now') + '.' + (n ? ' ' + n : ''), thanks: 'Luke has your note on this load, and contacts you himself.' };
      if (!w) return { bad: x.what, say: 'Choose what it is about.' }; if (w === 'other' && !n) return { bad: x.note, say: 'Tell us what is wrong.' };
      if (n) q.note = n; return q;
    }, 'Thank you. Luke has it, and it is on this load.');
    // the rating: one tap is the answer. The comment is a second, own step
    var rate = '', rs = $('#lp-rate-s', box);
    $$('[data-rate]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        rate = b.getAttribute('data-rate'); $$('[data-rate]', box).forEach(function (x) { x.disabled = true; });
        send({ kind: 'rating', what: rate }).then(function (bad) {
          $$('[data-rate]', box).forEach(function (x) { x.disabled = false; x.setAttribute('aria-pressed', !bad && x === b ? 'true' : 'false'); });
          rs.textContent = bad || (rate === 'good' ? 'Thank you. Glad it went well.' : 'Thank you for telling us.'); if (!bad) wf.hidden = false;
        });
      });
    });
    if (wf) wf.addEventListener('submit', function (e) {
      e.preventDefault(); var n = $('#lp-word-n', wf), b = $('button', wf); if (!trim(n.value)) { rs.textContent = 'Type a comment first.'; n.focus(); return; }
      b.disabled = true; send({ kind: 'rating', what: rate, note: trim(n.value) }).then(function (bad) { b.disabled = false; if (!box.contains(wf)) return; if (bad) rs.textContent = bad; else o.again('Your comment is saved.'); });
    });
  }
  function tell(box, t) { var n = $('#lp-said', box); if (n && t) { n.textContent = t; n.focus({ preventScroll: true }); [0, 300, 900].forEach(function (ms) { setTimeout(function () { if (document.activeElement === n) n.scrollIntoView({ block: 'center', behavior: 'auto' }); }, ms); }); } }      // again when the map above it has come in

  window.EFGLoad = { page: page, nextBy: nextBy, canAsk: canAsk, when: when, whenSet: whenSet, calm: calm, thanks: thanks, repeat: repeat, first: first, photos: photos, moves: moves, plan: plan, paperwork: paperwork, podFirst: podFirst, again: again, bind: bind, extras: extras, quiet: quiet, line: lineOf, ics: ics, card: card, chip: chip, tell: tell, needs: needs, flags: flags, shown: shown, after: after, there: there, thereSay: thereSay, refs: refs, refsOf: refsOf, also: also, alerts: alerts, ahead: ahead, workday: workday, at: at, win: win, fdate: fdate, today: today, dayIso: dayIso, city: city, lane: lane, title: title, esc: esc, stages: STAGES, stage: stage, stageName: stageName, tag: tag, stops: stops, nextStop: nextStop, nthSay: nthSay, stopWhen: stopWhen, total: total, near: near_ };
})();
