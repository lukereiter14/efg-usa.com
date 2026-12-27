/* The page behind the link in our email: one load, from the quote to the papers, without a sign-in. And the three pages a customer passes on: the plant, the receiver, accounts payable.
 *
 * One frame, two sources. l.html draws with this file and link-live.js asks our office; the sample (portal-sample.html) draws with this file and link-sample.js answers with made-up loads. The signed-in portal uses one part of it, "Send this on" (onward()).
 * A quote is drawn by quote-page.js and a load by load-page.js, the same files as in the portal. They are read only when they are needed, so the first screen is there at once.
 * What comes and goes stands in tools/LINK-PAGE.md.
 *
 * RULES IT KEEPS
 *   What the office does not send is not on the page, and the page never says that something is held back. What is late or a problem reaches a load only through EFGLoad.shown.
 *   Every closed link reads the same: "This page is closed." Nobody can tell a wrong one from one that was switched off.
 *   A rate is the one Luke typed. A company that is not billed sees no rate of the load, no invoice and no page for accounts payable (pays: false).
 *   Nothing is mailed by a press here, but the code that the person asks for. A link that is passed on goes in the customer's own mail or message.
 *   The office is asked again once when something moved, never in a loop.
 *   Times: the customer reads Central, as in the portal. The plant and the receiver read the clock of their own town. Each time says which.
 */
(function () {
  'use strict';
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], CT = 'America/Chicago', MAIL = 'luke.reiter@efg-usa.com';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function trim(x) { return String(x == null ? '' : x).trim(); }
  function $(s, c) { return c.querySelector(s); }
  function $$(s, c) { return [].slice.call(c.querySelectorAll(s)); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(c) { if (typeof c !== 'number' || !(c > 0)) return ''; var r = c % 100; return '$' + commas(Math.floor(c / 100)) + (r ? '.' + ('0' + r).slice(-2) : ''); }
  function city(p) { return p && p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function good(iso) { return !!iso && !isNaN(Date.parse(iso)); }
  function key() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)), h; b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    h = [].map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
  }

  /* ---------------------------------------------------------------- days and times */
  function dayText(d) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? DAYS[new Date(m[0] + 'T12:00:00Z').getUTCDay()] + ', ' + MON[+m[2] - 1] + ' ' + +m[3] : ''; }
  function isoIn(iso, z) { return new Date(iso).toLocaleDateString('en-CA', { timeZone: z || CT }); }
  function today(z, n) { return isoIn(Date.now() + (n || 0) * 864e5, z); }
  function clock(iso, z) { return new Date(iso).toLocaleTimeString('en-US', { timeZone: z || CT, hour: 'numeric', minute: '2-digit' }).replace(/[\u202f ]/g, '\u00a0'); }
  function zone(iso, z) { var p = new Date(iso).toLocaleTimeString('en-US', { timeZone: z || CT, timeZoneName: 'short' }).split(/\s/).pop(); return p.replace(/^([A-Z]{1,2})[SD]T$/, '$1T'); }      // CST and CDT are both CT
  function at(iso, z) { return good(iso) ? dayText(isoIn(iso, z)) + ', ' + clock(iso, z) + '\u00a0' + zone(iso, z) : ''; }
  function hm(t) { var m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? (+m[1] % 12 || 12) + ':' + m[2] + '\u00a0' + (+m[1] < 12 ? 'AM' : 'PM') : ''; }
  /* One end of the load: [the words, the small line]. */
  function when(s, z) {
    s = s || {}; if (good(s.from)) { var a = dayText(isoIn(s.from, z)), b = good(s.to) && s.to !== s.from ? isoIn(s.to, z) === isoIn(s.from, z) ? clock(s.from, z) + ' to ' + clock(s.to, z) : clock(s.from, z) + ' to ' + dayText(isoIn(s.to, z)) + ', ' + clock(s.to, z) : clock(s.from, z); return [a + ', ' + b + '\u00a0' + zone(s.from, z), s.how === 'appointment' ? 'Appointment' : 'Planned']; }
    return s.date ? [dayText(s.date), 'No set time yet'] : ['No day yet', ''];
  }

  /* ---------------------------------------------------------------- words */
  var STAGE = { quote: ['Quote', 'Your quote is ready.'], open: ['Open', 'Your load is open. No truck is confirmed yet.'], covered: ['Covered', 'Your load is covered. The truck is confirmed.'], dispatched: ['Dispatched', 'The driver has the load details.'], pickup: ['Pickup', 'The truck is at the pickup.'],
    loaded: ['Loaded', 'Your freight is loaded.'], delivered: ['Delivered', 'Your freight is delivered.'], cancelled: ['Cancelled', 'This load was cancelled.'] }, ROAD = ['open', 'covered', 'dispatched', 'pickup', 'loaded', 'delivered'];
  var DOCK = { plant: { open: 'No truck is confirmed yet.', covered: 'The truck is confirmed.', dispatched: 'The driver has the load details.', pickup: 'The truck is at the pickup.', loaded: 'The freight is loaded.', delivered: 'The freight is delivered.', cancelled: 'This load was cancelled. No truck comes for it.' },
    receiver: { open: 'The freight is not picked up yet.', covered: 'The freight is not picked up yet. The truck is confirmed.', dispatched: 'The freight is not picked up yet. The truck is confirmed.', pickup: 'The truck is at the pickup.', loaded: 'The freight is loaded.', delivered: 'The freight is delivered.', cancelled: 'This load was cancelled. No truck comes for it.' } };
  var ACCEPTED = 'Thank you. We have your acceptance.', FAULT = 'That did not go through. Check your connection and press it again. It goes only once.', PAPER = { bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', invoice: 'Invoice', securement_photo: 'Photo' };
  var WHO = { plant: ['Plant', 'the plant', 'Pickup time, truck and pickup number. No rate.'], receiver: ['Receiver', 'the receiver', 'Delivery time and freight. No rate.'], payer: ['Accounts payable', 'accounts payable', 'Rate, invoice and POD. Opens with a code.'], whole: ['Coworker', 'your coworker', 'The whole load on one page to print. No rate.'] };
  function why(r) {      // what an answer that is no yes means for the person
    var w = r && r.why, u = r && r.until && good(r.until) ? ' Try again ' + (isoIn(r.until) === today() ? 'after ' + clock(r.until) + ' CT' : 'after ' + at(r.until)) + '.' : ' Try again in 15 minutes.';
    return { busy: 'That is a lot at once. Try again in a few minutes, or contact us.', off: 'We can\u2019t send a code right now. Contact us and we help you at once.', mail: 'We can\u2019t send a code right now. Contact us and we help you at once.', wait: 'Too many codes or wrong tries.' + u, address: 'Check the email address.',
      shape: 'That did not go through. Check what you typed and try once more.', 'long': 'That is too long. Keep it under 1,000 letters.', words: 'Type a few words first.', date: 'Pick a day from today up to 60 days out, and an end after the start.', changed: 'The time moved in the meantime. This is the new one.', too_late: 'The load is past that point. Contact us.',
      no_load: 'There is no load for this right now. Contact us.', type: 'That is not a photo we can take. Use a JPG or PNG.', too_big: 'That photo is too large.', too_many: 'There are 12 photos already.', full: 'We can\u2019t take more photos right now. Email it to us.' }[w] || 'That did not go through. Try again, or contact us.';
  }

  /* ---------------------------------------------------------------- pieces that more than one page uses */
  function fact(k, v, small) { return v ? '<div><dt>' + k + '</dt><dd>' + v + (small ? '<small>' + small + '</small>' : '') + '</dd></div>' : ''; }
  function tel() { var t = document.querySelector('.ab-tel'), n = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent); return n ? [n[0], t.getAttribute('href')] : ['', '']; }      // the number is written once, in the bar
  function telLink() { var t = tel(); return t[0] ? '<a href="' + esc(t[1]) + '">' + t[0] + '</a>' : ''; }
  /* Who we are, in one quiet row. photo: only once the page is open. */
  function whoRow(photo) {
    return '<div class="pw lk-who">' + (photo ? '<img src="assets/img/luke-reiter-480.webp" width="480" height="480" alt="">' : '') + '<div class="pw-t"><h3>Your EFG contact</h3><b>Luke Reiter, Engineered Freight Group</b><span>Direct line ' + telLink() + '</span><span>Email <a href="mailto:' + MAIL + '">' + MAIL + '</a></span><span>Contact Luke any time.</span></div></div>';
  }
  function refs(p) { return (p.refs || []).map(function (r) { var n = { po: 'PO', bol: 'BOL' }[r.kind]; return n ? [n, trim(r.value).replace(new RegExp('^' + n + '[\\s#:-]*(?=\\w*\\d)', 'i'), '')] : null; }).filter(Boolean); }
  function number(p) { return p.number || p.ref || ''; }
  function freight(p) { var w = +p.weight_lb || 0, n = +p.pieces || 0; return [p.freight && cap(trim(p.freight)), n ? commas(n) + (n === 1 ? ' piece' : ' pieces') : '', w ? commas(w) + ' lb' : ''].filter(Boolean).join(', '); }
  function street(a, town) { return a && a.street ? [a.street, [town, a.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ') : ''; }
  function asOf(p, z) { return '<p class="lp-src lk-as">' + (good(p.as_of) ? 'As of ' + esc(at(p.as_of, z)) + '. ' : '') + '<button class="pt-linkbtn" data-do="again" type="button">Check again</button>' + (good(p.ends_at) ? ' This page closes ' + esc(dayText(isoIn(p.ends_at))) + '.' : '') + '</p>'; }
  function chip(p) { return '<span class="pt-chip" data-s="' + esc(p.stage) + '">' + STAGE[p.stage][0] + '</span>'; }
  function road(p) {      // six steps in one line. The name of the current one stands beside it as words
    var i = ROAD.indexOf(p.stage); if (i < 0) return '';
    return '<ol class="lk-road" aria-label="Stages">' + ROAD.map(function (k, n) { return '<li data-state="' + (n < i || p.stage === 'delivered' ? 'done' : n === i ? 'now' : 'later') + '"' + (n === i ? ' aria-current="step"' : '') + '><span class="pt-hex" aria-hidden="true"></span><span class="lk-rn">' + STAGE[k][0] + '</span></li>'; }).join('') + '</ol>';
  }
  function band() { var l = document.querySelector('.ab-logo svg'); return '<div class="lk-band" aria-hidden="true">' + (l ? l.outerHTML : 'Engineered Freight Group') + '<span>' + esc(tel()[0]) + '</span></div>'; }      // on paper only
  function message(o) {      // a box for words. o: {h, label, name: ask who writes, text}
    return '<form class="msgf lk-form" data-form="' + o.what + '" novalidate' + (o.open ? '' : ' hidden') + '>' + (o.h ? '<h3 tabindex="-1">' + o.h + '</h3>' : '') + (o.top || '') + '<div class="fld"><label for="lk-w-' + o.what + '">' + o.label + '</label><textarea id="lk-w-' + o.what + '" name="words" rows="' + (o.rows || 3) + '" maxlength="1000">' + esc(o.text || '') + '</textarea></div>' +
      (o.name ? '<div class="fld lk-n"><label for="lk-n-' + o.what + '">Your name</label><input id="lk-n-' + o.what + '" name="name" type="text" autocomplete="name" autocapitalize="words" maxlength="80"></div>' : '') + (o.end || '') + '<p class="err" role="alert" hidden></p><div class="fact"><button class="btn send" type="submit">' + (o.go || 'Send') + '</button></div></form>';
  }
  var THANKS = 'Thank you. We have it.';
  /* What was said on this page, newest first, with EFG's answer. */
  function saidHtml(p, z) {
    var a = (p.said || []).filter(function (w) { return w.what; }); if (!a.length) return '';
    return '<section class="lk-sec"><h3>' + (p.who === 'customer' ? 'Messages' : 'What you told us') + '</h3><ul class="lk-said">' + a.map(function (w) {
      var mine = w.who === p.who, t = { message: mine ? 'You wrote' : 'Message', time_ok: mine ? 'You said it works' : 'The receiver says the delivery time works', time_other: (mine ? 'You asked for ' : 'The receiver asked for ') + dayText(w.wanted_on) + (w.wanted_from ? ', ' + hm(w.wanted_from) + (w.wanted_to ? ' to ' + hm(w.wanted_to) : '') : '') + (mine ? '' : ', their local time'), short: 'You reported short freight', damage: 'You reported damaged freight' }[w.what],
        s = w.answer === 'confirmed' ? ['yes', 'Confirmed'] : w.answer === 'declined' ? ['off', 'Not changed'] : w.what === 'time_ok' ? null : w.answer === 'handled' ? ['yes', 'Answered'] : ['wait', mine ? 'We have it' : 'We are on it'];
      return '<li><b>' + esc(t) + '</b>' + (s ? '<span class="lp-sure" data-k="' + s[0] + '">' + s[1] + '</span>' : '') + (w.words ? '<q>' + esc(w.words) + '</q>' : '') + (w.answer_note ? '<span class="lp-val">EFG: ' + esc(w.answer_note) + '</span>' : '') + '<span class="lp-src">' + esc(at(w.at, z)) + (w.files ? ', ' + w.files + (w.files === 1 ? ' photo' : ' photos') : '') + '</span></li>';
    }).join('') + '</ul></section>';
  }
  function docs(p) {
    var at_ = { pickup: ', at the pickup', delivery: ', at the delivery' }, a = (p.papers || []).map(function (d) { return { id: d.paper, type: d.kind, date: d.date, name: (PAPER[d.kind] || 'Paper') + (at_[d.taken] || ''), taken: at_[d.taken] ? d.taken : '' }; }), rank = { pod: 0, invoice: 1, bol: 2 };
    ['bol', 'pod', 'invoice', 'securement_photo'].forEach(function (k) { var s = a.filter(function (d) { return d.type === k && !d.taken; }); if (s.length > 1) s.forEach(function (d, i) { d.name += ', ' + (i + 1) + ' of ' + s.length; }); });
    return a.sort(function (x, y) { return (x.type in rank ? rank[x.type] : 3) - (y.type in rank ? rank[y.type] : 3); });
  }
  function rows(a) { return !a.length ? '' : '<ul class="pt-docs">' + a.map(function (d) { return '<li><span class="pt-dn"><b>' + esc(d.name) + '</b>' + (d.date ? '<span class="pt-dd">' + esc(dayText(/T/.test(d.date) ? isoIn(d.date) : d.date)) + '</span>' : '') + '<span class="err pt-derr" role="alert" hidden>That did not open. Try again, or contact us.</span></span><button class="btn line pt-dl" type="button" data-doc="' + esc(d.id) + '">Download<span class="pt-sr"> ' + esc(d.name) + '</span></button></li>'; }).join('') + '</ul>'; }

  /* ---------------------------------------------------------------- the three pages that are passed on. From the facts alone, so the preview is the page itself */
  function plantHtml(p) {
    var z = p.pickup && p.pickup.zone || CT, w = when(p.pickup, z), r = p.ready || {}, t = p.truck, gone = /^(loaded|delivered|cancelled)$/.test(p.stage), NOT = '<span class="pt-soft">Not here yet</span>', papers = (r.papers || []).join(', ');
    return '<div class="pt-card lk-dock">' + band() + '<div class="pt-lh"><div><p class="label">Pickup' + (number(p) ? ', load <span class="pt-lid">' + esc(number(p)) + '</span>' : '') + '</p><h2 data-focus tabindex="-1">' + esc(w[0]) + '</h2><p class="lk-sub">' + esc([city(p.from), w[1]].filter(Boolean).join('. ')) + '</p></div>' + chip(p) + '</div><p class="lk-now">' + DOCK.plant[p.stage] + '</p>' +
      (gone ? '' : '<section class="lp-gate"><h3>Check the truck before you load it</h3><dl class="lp-first">' + fact('Carrier', t ? esc(t.carrier) : NOT) + fact('USDOT', t && t.usdot ? esc(t.usdot) : NOT) + fact('Truck number', t && t.number ? esc(t.number) : NOT) + (t && t.driver ? fact('Driver', esc(t.driver)) : '') + '</dl><p><b>Doesn\u2019t match? Don\u2019t load it.</b> Contact us at <span class="nb">' + telLink() + '</span>.</p></section>') +
      '<dl class="lk-facts">' + fact('Pickup number', esc(p.pickup_no)) + refs(p).map(function (x) { return fact(x[0], esc(x[1])); }).join('') + fact('Address', esc(street(p.pickup_at, city(p.from)))) + fact('Commodity', esc(freight(r))) + fact('Trailer', esc(p.trailer)) + fact('Tarps', r.tarp ? esc(cap(trim(r.tarp))) : '') + fact('Papers', esc(papers)) + '</dl>';
  }
  function receiverHtml(p) {
    var z = p.delivery && p.delivery.zone || CT, w = when(p.delivery, z), over = /^(delivered|cancelled)$/.test(p.stage), e = !over && p.eta && good(p.eta.at) && Date.parse(p.eta.at) > Date.now() ? at(p.eta.at, z) : '';
    return '<div class="pt-card lk-dock">' + band() + '<div class="pt-lh"><div><p class="label">Delivery' + (number(p) ? ', load <span class="pt-lid">' + esc(number(p)) + '</span>' : '') + '</p><h2 data-focus tabindex="-1">' + esc(w[0]) + '</h2><p class="lk-sub">' + esc([city(p.to), w[1]].filter(Boolean).join('. ')) + '</p></div>' + chip(p) + '</div><p class="lk-now">' + DOCK.receiver[p.stage] + '</p>' +
      '<dl class="lk-facts">' + fact('Expected', esc(e)) + fact('Commodity', esc(freight(p))) + fact('Trailer', esc(p.trailer)) + '</dl>';
  }
  function billHtml(p) {
    var i = p.invoice, d = docs(p), rate = money(p.rate_cents);
    return '<div class="pt-card lk-dock">' + band() + '<div class="pt-lh"><div><p class="label">For accounts payable</p><h2 data-focus tabindex="-1">' + (number(p) ? 'Load <span class="pt-lid">' + esc(number(p)) + '</span>' : 'Your load') + '</h2><p class="lk-sub">' + esc([city(p.from), city(p.to)].filter(Boolean).join(' to ')) + '</p></div>' + chip(p) + '</div>' +
      (rate ? '<p class="lk-rate"><b>' + rate + '</b><span>The rate for this load</span></p>' : '') + '<dl class="lk-facts">' + (i ? fact('Invoice', esc([i.number, 'sent ' + dayText(i.on)].filter(Boolean).join(', ')), 'Pay as printed on the invoice.') : i === undefined ? '' : fact('Invoice', '<span class="pt-soft">Not sent yet</span>')) + refs(p).map(function (x) { return fact(x[0], esc(x[1])); }).join('') + (good(p.delivered_at) ? fact('Delivered', esc(at(p.delivered_at))) : p.delivery && p.stage !== 'delivered' ? fact('Delivery', esc(when(p.delivery)[0])) : '') + '</dl>' +
      (p.papers ? '<section class="lk-sec"><h3>Papers</h3>' + (rows(d) || '<p class="pt-none">No papers here yet.</p>') + '</section>' : '');      // null and an empty list are "not yet". What is undefined is not known (the signed-in portal), and is not drawn
  }
  /* The load as load-page.js has it, from what the office sends for a page. The street addresses stand with the stops. */
  function shape(p) {
    var L = window.EFGLoad, f = L.shown(p.facts || {}); [['pickup', p.pickup_at], ['delivery', p.delivery_at]].forEach(function (x) { var s = f[x[0]], k, c = {}; if (!s || s.street || !x[1] || !x[1].street) return; for (k in s) c[k] = s[k]; c.street = x[1].street; c.zip = x[1].zip; f[x[0]] = c; });
    return { id: number(p), number: p.number, ref: p.ref, told: true, status: p.stage, refs: L.refsOf(p.refs), origin: p.from || {}, dest: p.to || {}, equipment: p.trailer || '', commodity: p.freight || '', pieces: p.pieces || '', weightLb: p.weight_lb || 0, facts: f, history: p.facts && p.facts.history || [], pickup_no: p.pickup_no || '', asks: [] };
  }
  /* The whole load on one sheet (load-sheet.js). The one that is passed on has no phone of the driver. */
  function sheetHtml(p, sample, own) {
    var l = document.querySelector('.ab-logo svg'), t = tel(); return window.EFGSheet.html(shape(p), docs(p), { logo: l ? l.outerHTML.replace(/#FFFFFF/gi, '#14263D') : '<b>Engineered Freight Group</b>', tel: t[0] ? { n: t[0], h: t[1] } : null, sample: sample, quiet: !own });
  }
  var PAGE = { plant: plantHtml, receiver: receiverHtml, payer: billHtml, whole: function (p) { return sheetHtml(p); } };
  /* The page somebody gets, from what the customer's own page holds. The plant's list of papers and the tarps are not on the customer's page: they are named under the preview. */
  function pageFor(to, p) {
    var f = p.facts || {}, c = f.carrier, d = f.driver, o = { who: to, stage: p.stage, as_of: p.as_of, open: true, trailer: p.trailer, number: p.number, ref: p.ref, refs: p.refs }, k;
    var x = to === 'plant' ? { from: p.from, pickup: p.pickup, pickup_no: p.pickup_no, pickup_at: p.pickup_at, truck: c && c.name ? { carrier: c.name, usdot: c.usdot, driver: d && d.name, number: d && d.truck } : null, ready: { freight: p.freight, pieces: p.pieces, weight_lb: p.weight_lb } } :
      to === 'receiver' ? { refs: null, to: p.to, delivery: p.delivery, eta: p.eta, freight: p.freight, pieces: p.pieces, weight_lb: p.weight_lb } : { from: p.from, to: p.to, delivery: p.delivery, rate_cents: p.rate_cents, invoice: p.invoice, papers: p.papers && p.papers.filter(function (y) { return /^(bol|pod|invoice)$/.test(y.kind); }), delivered_at: ((f.steps || []).filter(function (s) { return s.key === 'delivered' && s.done; })[0] || {}).at };
    if (to === 'whole') { for (k in p) o[k] = p[k]; o.who = to; ['rate_cents', 'invoice', 'quote', 'links', 'said'].forEach(function (y) { delete o[y]; }); o.papers = p.papers && p.papers.filter(function (y) { return !/^(invoice|ratecon)$/.test(y.kind); }); return o; }
    for (k in x) o[k] = x[k]; return o;
  }

  /* ================================================================ "Send this on"
   * onward(box, o): pick who it is for, see the page, make the link, hand it over, switch it off.
   *   o.page      the customer's page, or as much of it as the signed-in portal knows (o.lacks: the words for what it does not know)
   *   o.links     the links that still open.      o.send({to, email, key}) -> the office's answer.      o.off(id) -> the same.      o.stop(why)   the page deals with it
   *   o.read()    -> Promise<links>, after one was made or switched off.      o.live()   does it still stand there */
  function onward(box, o) {
    var p = o.page, keys = {}, made = null, to = '', links = o.links || [], cancelled = p.stage === 'cancelled', can = (o.whole && p.facts && window.EFGSheet ? ['whole'] : []).concat('plant', 'receiver', p.pays === false ? [] : 'payer').filter(function (k) { return !(cancelled || k === 'plant' && /^(loaded|delivered)$/.test(p.stage)); });
    function listHtml() {
      var a = links.filter(function (l) { return WHO[l.who]; }); if (!a.length) return '';
      return '<h4>Links that are open</h4><ul class="lk-links">' + a.map(function (l) { return '<li><span><b>' + WHO[l.who][0] + '</b>' + (l.to ? '<span>' + esc(l.to) + '</span>' : '') + '<span class="lp-src">Made ' + esc(dayText(isoIn(l.made_at))) + (l.by === 'owner' ? ' by EFG' : '') + (good(l.opened) ? ', opened ' + esc(at(l.opened)) : ', not opened yet') + '</span></span><button class="pt-linkbtn" type="button" data-off="' + esc(l.id) + '" aria-label="Switch off the link for ' + WHO[l.who][1] + '">Switch off</button></li>'; }).join('') + '</ul>';
    }
    box.innerHTML = '<p class="lk-lede">Each one gets a page with only what they need. You share the link yourself.</p><div class="lk-pick" role="group" aria-label="Who is it for">' + can.map(function (k) { return '<button type="button" data-to="' + k + '" aria-pressed="false"><b>' + WHO[k][0] + '</b><span>' + WHO[k][2] + '</span></button>'; }).join('') + '</div><div class="lk-one" hidden></div><div class="lk-list"></div><p class="lp-say" role="status" tabindex="-1"></p>';
    var one = $('.lk-one', box), list = $('.lk-list', box), said = $('.lp-say', box); if (!can.length) { $('.lk-pick', box).remove(); $('.lk-lede', box).textContent = cancelled ? 'This load was cancelled.' : ''; }
    function lists() { list.innerHTML = listHtml(); }
    function tell(t) { said.textContent = t; }
    function text() { return { plant: 'Pickup details for load ', receiver: 'Delivery details for load ', payer: 'Invoice details for load ', whole: 'Everything about load ' }[to] + number(p); }
    function preview() { return '<p class="lk-ph">What they see</p><div class="lk-prev" tabindex="0" role="region" aria-label="Preview of the page for ' + WHO[to][1] + '"><div inert>' + PAGE[to](pageFor(to, p)) + '</div></div></div>' + (to === 'plant' && !/^(loaded|delivered|cancelled)$/.test(p.stage) ? '<p class="lp-src">' + (o.lacks && o.lacks.plant || 'Tarps and the papers to have ready show there too, when we have them.') + '</p>' : o.lacks && o.lacks[to] ? '<p class="lp-src">' + o.lacks[to] + '</p>' : ''); }
    function show() {
      one.hidden = false; $$('[data-to]', box).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-to') === to ? 'true' : 'false'); }); tell('');
      one.innerHTML = (made ? '<div class="lk-made"><h4 tabindex="-1">The link for ' + WHO[to][1] + ' is ready</h4><p class="lk-url">' + esc(made) + '</p><div class="lk-acts"><button class="btn" type="button" data-copy>Copy the link</button>' + (navigator.share ? '<button class="btn line" type="button" data-share>Share</button>' : '') + '<a class="btn line" href="mailto:?subject=' + encodeURIComponent(text()) + '&body=' + encodeURIComponent('Here is the page for this load:\n' + made + '\n') + '">Put it in an email</a></div></div>' :
        '<form class="msgf lk-make" novalidate>' + (to === 'payer' ? '<div class="fld"><label for="lk-ap">Their email</label><input id="lk-ap" type="email" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="320" aria-describedby="lk-ap-h"><p class="fine" id="lk-ap-h">The page has your rate, so it opens with a code. The code goes to this address only.</p></div>' : '') + '<p class="err" role="alert" hidden></p><div class="fact"><button class="btn" type="submit">Make the link</button></div></form>') + preview();
      $$('.lk-prev [inert] *', one).forEach(function (x) { ['id', 'data-focus', 'tabindex'].forEach(function (a) { x.removeAttribute(a); }); });      // it is a picture of the page: nothing in it is found or reached
    }
    $$('[data-to]', box).forEach(function (b) { b.addEventListener('click', function () { to = b.getAttribute('data-to'); made = null; show(); }); });
    one.addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, i = $('#lk-ap', f), er = $('.err', f), b = $('button', f), w = { to: to }, t, mine = to; er.hidden = true;
      if (i) { w.email = trim(i.value).toLowerCase(); if (!/^[^@\s;,<>]+@[^@\s;,<>]+\.[^@\s;,<>]+$/.test(w.email)) { er.textContent = 'Type their email address.'; er.hidden = false; i.setAttribute('aria-invalid', 'true'); i.focus(); return; } }
      t = JSON.stringify(w); keys[t] = keys[t] || key(); b.disabled = true; w.key = keys[t];
      o.send(w).then(function (r) {
        delete keys[t]; if (!o.live()) return; b.disabled = false; if (r && r.ok && r.url) { if (to === mine) { made = r.url; show(); $('.lk-made h4', one).focus({ preventScroll: true }); } again(); return; }
        if (r && o.stop && o.stop(r.why)) return; er.textContent = r && r.why === 'too_late' ? 'That part of the load is over, so there is nothing to pass on.' : r && r.why === 'no_load' && mine === 'payer' ? 'The bill for this load goes to another company, so there is no page for accounts payable.' : why(r); er.hidden = false;
      }, function () { if (!o.live()) return; b.disabled = false; er.textContent = FAULT; er.hidden = false; });
    });
    one.addEventListener('click', function (e) {
      var b = e.target.closest('[data-copy],[data-share],a[href^="mailto:"]'); if (!b) return; if (o.press) o.press();
      if (b.hasAttribute('data-copy')) copy(made).then(function (ok) { if (o.live()) { b.textContent = ok ? 'Copied' : 'Copy the link'; tell(ok ? 'Copied. Paste it in an email or a text.' : 'Hold the link above to copy it.'); setTimeout(function () { b.textContent = 'Copy the link'; }, 2500); } });
      if (b.hasAttribute('data-share')) navigator.share({ title: text(), url: made }).catch(function () { /* closed without sharing */ });
    });
    function again() { return o.read().then(function (a) { if (!o.live() || !a) return; links = a; lists(); }, function () { /* the list stays as it was */ }); }
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-off]'); if (!b) return;
      if (!b.hasAttribute('data-sure')) { $$('[data-sure]', list).forEach(function (x) { x.removeAttribute('data-sure'); x.textContent = 'Switch off'; }); b.setAttribute('data-sure', ''); b.textContent = 'Yes, switch it off'; return; }      // it can not be switched on again, so it takes a second press
      var id = b.getAttribute('data-off'); b.disabled = true; o.off(id).then(function (r) {
        if (!o.live()) return; if (r && r.ok) { links = links.filter(function (l) { return l.id !== id; }); lists(); made = null; one.hidden = true; $$('[data-to]', box).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); tell('Switched off. That link opens nothing any more.'); said.focus({ preventScroll: true }); again(); return; }
        b.disabled = false; if (r && o.stop && o.stop(r.why)) return; tell(why(r));
      }, function () { if (o.live()) { b.disabled = false; tell(FAULT); } });
    });
    lists();
  }
  /* The same under a load of the signed-in portal, folded. src: {read() -> Promise<{on, links, said}>, send, off}. Switched off at our office, or no answer: nothing is drawn and nothing is said. l: the load as load-page.js has it. docs: a Promise of its papers. */
  function fold(view, l, src, live, docs) {
    return src.read().then(function (g) {
      var at_ = $('.lt-side', view), f = l.facts, k = f && window.EFGLoad.stage(f.milestone); if (!live() || !g || g.on !== true || !at_ || !STAGE[k] || $('.lk-fold', view)) return;
      function end(s, z) { return s ? { date: s.date, from: s.from, to: s.to, how: s.how, zone: s.zone || z } : null; }
      var p = src.page || { who: 'customer', stage: k, number: l.number || l.id, ref: l.ref, refs: l.refs, from: l.origin, to: l.dest, pickup: end(f.pickup), delivery: end(f.delivery), eta: f.eta, trailer: l.equipment, freight: l.commodity, pieces: l.pieces, weight_lb: l.weightLb, pickup_no: l.pickup_no, pays: g.pays, facts: f }, said = (g.said || []).filter(function (w) { return w.who === 'receiver'; });
      at_.insertAdjacentHTML('beforeend', '<section class="pt-sec lk-fold"><details class="lp-more"><summary><h3>Send this on</h3></summary><div class="lk-onb"></div></details>' + saidHtml({ who: 'customer', said: said }) + '</section>');
      if (window.EFGShow) window.EFGShow.sends(view);      // the button under the title
      if (docs) docs.then(function (a) { if (a.length && !a.lost) p.papers = a.map(function (d) { return { paper: d.id, kind: d.type, date: d.date }; }); }).catch(function () { /* the preview stands there without them */ });
      onward($('.lk-onb', view), { page: p, links: g.links, whole: g.whole === true, live: live, send: src.send, off: src.off, lacks: src.page ? null : { plant: 'The pickup number, the address, tarps and papers show there too, when we have them. Times show in the clock of that town.', receiver: 'Times show in the clock of that town.', payer: 'The rate shows there too, and the invoice when it was sent.' }, read: function () { return src.read().then(function (x) { return x && x.links; }); } });
    }).catch(function () { /* the load stands there without it */ });
  }
  function copy(t) {
    function old() { var a = document.createElement('textarea'), was = document.activeElement, ok = false; a.value = t; a.setAttribute('readonly', ''); a.className = 'pt-sr'; document.body.appendChild(a); a.select(); try { ok = document.execCommand('copy'); } catch (e) { /* the link stands on the page */ } document.body.removeChild(a); if (was) was.focus(); return ok; }
    return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(function () { return true; }, old) : Promise.resolve(old());
  }
  /* A photo made small enough to go: at most 1600 on the long side, as a JPG. */
  function shrink(file) {
    return new Promise(function (ok, bad) {
      var u = URL.createObjectURL(file), m = new Image(); m.onerror = function () { URL.revokeObjectURL(u); bad(new Error('type')); };
      m.onload = function () { var k = Math.min(1, 1600 / Math.max(m.naturalWidth, m.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(m.naturalWidth * k); c.height = Math.round(m.naturalHeight * k); c.getContext('2d').drawImage(m, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .85).split(',')[1]); }; m.src = u;
    });
  }

  /* ================================================================ make(o)
   *   o.view     where it draws.      o.mount(html, title, quiet)
   *   o.ask(words) -> Promise of the office's answer. It adds the link and what a code opened.      o.paper(id) -> Promise<{blob, name}>
   *   o.need()   -> Promise, once quote-page.js and load-page.js are there
   *   o.keep(open, until), o.drop()   what a right code gave this device
   *   o.all      the address of the sign-in.      o.sample   made-up data, and the page says so.      o.hint   the code, in the sample only.      o.map   address of the map file */
  function make(o) {
    var view = o.view, turn = 0, P = null, keys = {}, state = { note: '', draft: '', asked: false, name: '' };
    function now() { var my = ++turn; return function () { return my === turn; }; }
    function same() { var my = turn; return function () { return my === turn; }; }
    /* The same press sent again after a fault carries the same key: the office takes it once. */
    function send(w) { var t = JSON.stringify(w), q = {}, k; keys[t] = keys[t] || key(); for (k in w) q[k] = w[k]; q.key = keys[t]; return o.ask(q).then(function (r) { delete keys[t]; return r; }); }
    function all() { return (o.all && !(P && /^(plant|receiver|payer|whole)$/.test(P.who)) ? '<p class="lk-all"><a href="' + esc(o.all) + '">See all your loads</a>' : '<p class="lk-all">') + (P && P.open && /^(customer|payer)$/.test(P.who) ? '<button class="pt-linkbtn" type="button" data-do="lock">Lock this page</button>' : '') + '</p>'; }
    function strip() { return o.sample ? '<p class="lk-sam">The page behind the email. No sign-in. <a href="#/emails">Back to the emails</a></p>' : ''; }
    function mount(html, title, quiet) { o.mount(strip() + html, title, quiet); }
    function card(h, t, more) { mount('<div class="pt-card lk-lock"><h2 data-focus tabindex="-1">' + h + '</h2><p class="pt-lede">' + t + '</p>' + (more || '') + whoRow() + '</div>' + all(), h); }
    function closed() { P = null; o.drop(); card('This page is closed.', 'Contact EFG at <span class="nb">' + telLink() + '</span>.'); }
    function fault(busy) { card('We can\u2019t show this page right now', busy ? 'That was a lot at once. Try again in a few minutes.' : 'Check your connection and try again in a minute.', '<div class="fact lk-go"><button class="btn line" data-do="again" type="button">Try again</button></div>'); }

    /* read the page, then draw it. quiet: the same screen again, the focus stays */
    function open(quiet) {
      var live = now(); view.setAttribute('aria-busy', 'true');
      return o.ask({}).then(function (r) {
        if (!live()) return; if (r && r.ok && r.page && STAGE[r.page.stage] && /^(customer|plant|receiver|payer|whole)$/.test(r.page.who)) { P = r.page; return draw(live, quiet); }
        if (r && r.why === 'busy') { fault(true); return; } if (r && r.why === 'closed') { closed(); return; } fault();
      }).catch(function () { if (live()) fault(); });
    }
    function again(note) { state.note = note || ''; return open(true); }
    /* The office says that a code is needed: the one of this device ran out. What was typed stays for after it. */
    function stop(w) { if (w === 'closed') { again(); return true; } if (w !== 'code') return false; o.drop(); state.asked = false; state.lock = true; again(P && P.open ? 'Your code ran out. Ask for a new one.' : 'This needs a code first.'); return true; }

    function draw(live, quiet) {
      var p = P; if (p.who === 'plant' || p.who === 'receiver') { dock(p, quiet); return; }
      if (p.who === 'whole') { return o.need().then(function () { if (live()) whole(p, quiet); }); }
      if (p.who === 'payer') { if (p.open) bill(p, quiet); else lock(p, quiet); return; }
      if (!p.open && (!p.quote || state.lock)) { lock(p, quiet); return; }
      return o.need().then(function () { if (!live()) return; if (p.quote && p.stage === 'quote') quote(p, quiet); else if (p.open && p.facts) load(p, quiet); else lock(p, quiet); });
    }
    function told(n) { var s = $('.lp-say', view), t = state.note; state.note = ''; if (s && t) { s.textContent = t; s.focus({ preventScroll: true }); try { s.scrollIntoView({ block: 'nearest' }); } catch (e) { /* old browser */ } } }

    /* ---- before the code: where the load stands, then the way to the rest */
    function lock(p, quiet) {
      var pay = p.who === 'payer', q = p.stage === 'quote', e = !q && p.eta && good(p.eta.at) && Date.parse(p.eta.at) > Date.now(), a = when(p.pickup), b = when(p.delivery), to = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}$/.test(p.sent_to || '') ? p.sent_to : '';
      var what = q ? 'See the rate and say yes' : pay ? 'See the rate, the invoice and the POD' : 'See the ' + (p.stage === 'delivered' ? 'rate and the papers' : 'rate, the truck and the papers');
      mount('<div class="pt-card lk-lock"><div class="pt-lh"><div><h2 data-focus tabindex="-1">' + esc(city(p.from) || 'Pickup not set yet') + ' <i>to</i> ' + esc(city(p.to) || 'delivery not set yet') + '</h2></div>' + chip(p) + '</div><p class="lk-now">' + (q ? 'Your quote from Engineered Freight Group is ready.' : STAGE[p.stage][1]) + '</p>' + road(p) +
        '<dl class="lp-first">' + fact('Pickup', esc(a[0]), esc(a[1])) + fact('Delivery', esc(b[0]), esc(b[1])) + (e ? fact('Expected', esc(at(p.eta.at))) : '') + fact('Trailer', esc(p.trailer)) + '</dl>' +
        '<section class="lk-code" aria-labelledby="lk-h-code"><h3 id="lk-h-code">' + what + '</h3><p class="lp-say" role="status" tabindex="-1"></p>' + (p.code_on === false ? '<p>We can\u2019t send a code right now. ' + (q ? 'Answer the quote email, or contact us at ' : 'Contact us at ') + '<span class="nb">' + telLink() + '</span>.</p>' :
          '<form class="msgf" data-code="ask" novalidate' + (state.asked ? ' hidden' : '') + '>' + (p.typed ? '<div class="fld"><label for="lk-em">Your email</label><input id="lk-em" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="320"></div>' : '<p>We send a code to ' + (to ? '<b class="lk-to">' + esc(to) + '</b>' : 'the address this link was made for') + '.</p>') + '<p class="err" role="alert" hidden></p><div class="fact"><button class="btn" type="submit">Email me a code</button></div></form>' +
          '<form class="msgf" data-code="give" novalidate' + (state.asked ? '' : ' hidden') + '><p class="lk-sent">' + (p.typed ? 'If that address is on this load, a code is on its way.' : 'A code is on its way' + (to ? ' to <b class="lk-to">' + esc(to) + '</b>' : '') + '.') + ' It works for 15 minutes.</p>' + (o.hint ? '<p class="lk-hint">In the sample the code is <b>' + esc(o.hint) + '</b>. A real one comes by email.</p>' : '') +
          '<div class="fld"><label for="lk-c">6-digit code</label><input id="lk-c" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="9" aria-describedby="lk-c-e"></div><p class="err" id="lk-c-e" role="alert" hidden></p><div class="fact"><button class="btn" type="submit">Open the page</button><button class="pt-linkbtn" type="button" data-do="new">Send me a new code</button></div></form>') + '</section>' +
        whoRow() + asOf(p) + '</div>' + all(), (city(p.from) || 'Your load') + (city(p.to) ? ' to ' + city(p.to) : ''), quiet);
      told(); bindCode(p);
    }
    function bindCode(p) {
      var ask = $('[data-code=ask]', view), give = $('[data-code=give]', view), live = same(); if (!ask) return; var c = $('#lk-c', give), em = $('#lk-em', ask), mail = '', busy = false;
      function say(f, t) { var e = $('.err', f); e.textContent = t; e.hidden = !t; }
      function get(f, b) {
        var w = { do: 'code' }; if (em) { mail = trim(em.value || mail).toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { say(f, 'Type your email address.'); em.focus(); return; } w.email = mail; }
        say(f, ''); b.disabled = true; o.ask(w).then(function (r) {
          if (!live()) return; b.disabled = false; if (r && r.why === 'closed') { closed(); return; } if (!r || !r.ok) { say(f, why(r)); return; }
          state.asked = true; ask.hidden = true; give.hidden = false; $('.lp-say', view).textContent = ''; if (f === give) $('.lk-sent', give).textContent = 'If the first one is less than a minute old, that is the one to use. Otherwise a new code is on its way.'; c.value = ''; c.focus();
        }, function () { if (live()) { b.disabled = false; say(f, 'That did not go through. Check your connection and try again.'); } });
      }
      ask.addEventListener('submit', function (e) { e.preventDefault(); get(ask, $('button', ask)); });
      $('[data-do=new]', give).addEventListener('click', function () { if (em && !mail) { give.hidden = true; ask.hidden = false; em.focus(); return; } get(give, this); });
      function go() {
        var v = c.value.replace(/[\s-]/g, ''); if (busy) return; if (!/^\d{6}$/.test(v)) { say(give, 'Type the 6 digits from the email.'); c.focus(); return; }
        busy = true; say(give, ''); var b = $('[type=submit]', give); b.disabled = true;
        send({ do: 'open', code: v }).then(function (r) {
          if (!live()) return; busy = false; b.disabled = false; if (r && r.ok && r.open) { o.keep(r.open, r.until); state.asked = state.lock = false; open(); return; } if (r && r.why === 'closed') { closed(); return; }
          c.value = ''; c.focus(); say(give, r && r.why === 'code' ? 'That code is not right.' + (r.left > 0 ? ' ' + (r.left === 1 ? '1 try' : r.left + ' tries') + ' left.' : ' Ask for a new one.') : r && r.why === 'shape' ? 'Type the 6 digits from the email.' : why(r));
        }, function () { if (live()) { busy = false; b.disabled = false; say(give, 'That did not go through. Check your connection and try again.'); } });
      }
      give.addEventListener('submit', function (e) { e.preventDefault(); go(); });
      c.addEventListener('input', function () { say(give, ''); if (/^\d{6}$/.test(c.value.replace(/[\s-]/g, ''))) go(); });      // the last digit opens it
    }

    /* ---- the quote, drawn and answered by quote-page.js */
    function stands(q) { var x = {}, k; for (k in q) x[k] = q[k]; if (x.stands === 'replaced') x.stands = 'updating'; if (x.versions) x.versions = x.versions.slice(); return x; }      // "replaced" says that a newer one was made, not that it was sent: one sentence that is true in both cases
    function quote(p, quiet) {
      var Q = window.EFGQuotes, L = window.EFGLoad, q = stands(p.quote), day = L.today(), gave = Q.sentDetails(q, (p.said || []).map(function (w) { return w.words; })), taken = /^(Accepted|Details needed)$/.test(Q.state(q, day).n), me = { name: p.name || state.name }, below = taken && !gave;
      if (below && state.note === ACCEPTED) state.note = 'Thank you. Fill in the shipment details below.';      // the line above it says that the yes is in
      mount(Q.page(q, { day: day, back: null, sample: o.sample, ask: true, print: true, gave: gave, told: !!state.note, below: below, again: false, still: p.may_answer !== true, who: whoRow(true) }) + all(), Q.name(q), quiet);
      var one = $('.qp-one', view), end = $('.qp-end', one), rate = $('.qp-do', one), d = taken && Q.details(q, 950);      // a message here holds 1,000 letters
      end.insertAdjacentHTML('beforebegin', '<div class="lk-in">' + message({ what: 'message', h: 'Ask about this quote', label: 'Your message', text: state.draft, open: !!state.draft }) + saidHtml(p) + '</div>'); one.insertAdjacentHTML('beforeend', asOf(p));
      if (d) rate.insertAdjacentHTML('afterend', '<section class="lk-sec" id="lk-det"' + (gave ? ' hidden' : '') + '><h3 tabindex="-1">Shipment details</h3>' + (gave ? '<p>Fill them in again to change them.</p>' : q.have ? '<p>What we have already is filled in.</p>' : '') + d.html + '</section>');
      if (d) d.bind($('[data-details]', view), function (w) { return w.reduce(function (a, x) { return a.then(function (bad) { return bad || send({ do: 'say', what: 'message', words: x }).then(function (r) { return r && r.ok ? '' : r && stop(r.why) ? true : why(r); }, function () { return FAULT; }); }); }, Promise.resolve('')).then(function (bad) { if (!bad) setTimeout(function () { again(o.sample ? 'This is the sample, so nothing was sent. On your own portal, Luke has them now.' : 'Sent. Luke has your shipment details.'); }, 0); return bad; }); });
      Q.acts({ view: view, live: same(), keys: keys, me: function () { return me; }, asks: p.name ? null : function (n) { state.name = n; }, fresh: function () { /* it is read anew each time */ }, stop: stop,
        say: function (w) { var r = q.rates && q.rates.filter(function (x) { return x.pos === w.rate; })[0], x = { do: 'answer', said: w.said, version: +w.version, key: w.key }; if (w.reason) x.reason = w.reason; if (w.note || r) x.note = [r ? 'Trailer: ' + r.trailer + '.' : '', w.note].filter(Boolean).join(' '); return o.ask(x); },
        ask: function (w) { return o.ask({ do: 'say', what: 'message', words: 'Please send an updated rate for ' + Q.name(q).replace(/^Q/, 'q') + '.' + (w.on ? ' New pickup day: ' + dayText(w.on) + '.' : ''), key: w.key }); },
        told: function (t, sure) { again(sure ? ACCEPTED : t); }, asked: function (r, on) { if (on()) again('We have your request. Luke sends the updated rate himself.'); }, again: function () { form('message', 'Please send an updated rate for ' + Q.name(q).replace(/^Q/, 'q') + '. New pickup day: '); } }, q, day);
      forms(p); told();
    }
    /* The copy for their files. It stands at the same address, so the browser's Back comes back here. */
    function copyPage() {
      var Q = window.EFGQuotes, q = stands(P.quote); try { history.pushState({ lk: 'copy' }, ''); } catch (e) { /* the button leads back too */ } turn++;
      mount('<div class="pp qp-print"><div class="pp-hide"><button class="pt-linkbtn pt-back" data-do="back" type="button">Back to the quote</button><div class="ap-h"><h2 data-focus tabindex="-1">A copy for your files</h2><button class="btn" data-do="print" type="button">Print or save as PDF</button></div></div>' + Q.paper(q, { day: window.EFGLoad.today(), me: {}, tel: tel()[0], sample: o.sample, at: 'on this page' }) + '</div>', Q.name(q) + ', a copy');
    }

    /* ---- the load, drawn by load-page.js: the same screen as in the portal, then what belongs to this page */
    function load(p, quiet) {
      var L = window.EFGLoad, Q = window.EFGQuotes, l = shape(p), d = docs(p), live = same(), pod = d.some(function (x) { return x.type === 'pod'; }), rate = p.pays === true ? money(p.rate_cents) : '', i = p.pays === true && p.invoice, q = p.quote && stands(p.quote);
      l.facts.may_ask = [];      // a change or a problem goes as words from here
      mount(L.page(l, { back: null, who: whoRow(true), docs: L.paperwork(l, rows(d), pod) }) + all(), 'Load ' + l.id, quiet);
      var side = $('.lt-side', view), who = $('.lk-who', view), rep = $('.lt-side>.lp-rep', view), stops_ = '<dl class="lk-facts">' + fact('Pickup number', esc(p.pickup_no)) + (/ls-stops/.test(window.EFGShow.list(l)) ? '' : fact('Pickup', esc(street(p.pickup_at, city(p.from)))) + fact('Delivery', esc(street(p.delivery_at, city(p.to))))) + '</dl>', more = $('.lp-more', side);
      if (rate) $('.pt-lh', view).insertAdjacentHTML('afterend', '<dl class="lp-first lk-fee">' + fact('Rate', rate, i ? 'Invoice ' + esc([i.number, 'sent ' + dayText(i.on)].filter(Boolean).join(', ')) + '. Pay as printed on it.' : '') + '</dl>');
      if (/<dd>/.test(stops_)) more.closest('.pt-sec').insertAdjacentHTML('beforebegin', '<section class="pt-sec"><h3>Numbers</h3>' + stops_ + '</section>');
      who.insertAdjacentHTML('afterend', '<div class="lk-two"><button class="btn line" type="button" data-do="write" aria-expanded="false">Send a message</button>' + (p.may_send_on ? '<button class="btn line" type="button" data-do="on" aria-expanded="false" aria-controls="lk-on">Send this on</button>' : '') + '</div>'); if (rep) $('.lk-two', view).insertAdjacentElement('afterend', rep);
      (rep || $('.lk-two', view)).insertAdjacentHTML('afterend', '<p class="lp-say" role="status" tabindex="-1"></p><div class="lk-in">' + message({ what: 'message', h: 'Send a message', label: 'What do you need?', text: state.draft, open: !!state.draft }) + '<section class="lk-sec" id="lk-on" hidden><h3 tabindex="-1">Send this on</h3><div class="lk-onb"></div></section>' + saidHtml(p) + '</div>');
      if (q && Q.rated(q)) side.insertAdjacentHTML('beforeend', '<section class="pt-sec"><details class="lp-more" id="lk-was"><summary><h3>Your ' + esc(Q.name(q).replace(/^Q/, 'q')) + ', ' + (q.rates ? 'accepted' : money(q.total_cents)) + '</h3></summary>' + Q.deal(q) + '<p class="qp-end"><button class="pt-linkbtn" type="button" data-print>Print or save a copy</button></p></details></section>');
      if (good(p.ends_at)) $('.lt-asof', view).insertAdjacentText('beforeend', ' This page closes ' + dayText(isoIn(p.ends_at)) + '.');
      L.bind(view, l, { map: o.map, again: function () { again(); }, ask: function () { return Promise.resolve({ ok: false }); }, next: function () { repeat(false); }, back: function () { repeat(true); } });
      function repeat(back) { form('message', 'Please quote this shipment again, ' + (back ? 'back the other way: ' + city(p.to) + ' to ' + city(p.from) : 'the same way: ' + city(p.from) + ' to ' + city(p.to)) + '.\nReady to load: '); }
      window.EFGTrack.photos(view, l, d, function (x) { return o.paper(x.id); });
      if (p.may_send_on) onward($('.lk-onb', view), { page: p, links: p.links, whole: p.may_send_whole === true, live: live, stop: stop, press: press, send: function (w) { w.do = 'send_on'; return o.ask(w); }, off: function (id) { return o.ask({ do: 'off', id: id }); }, read: function () { return o.ask({}).then(function (r) { return r && r.ok && r.page.links; }); } });
      if (window.EFGSheet) $('#ls-print', view).outerHTML = '<button class="btn line" id="ls-print" data-do="sheet" type="button">Print</button>';
      if (p.may_send_on) { $('#ls-on', view).hidden = false; $('#ls-on', view).addEventListener('click', function () { var b = $('[data-do=on]', view); if ($('#lk-on', view).hidden) b.click(); else $('#lk-on', view).scrollIntoView({ block: 'start' }); }); }
      forms(p); told();
    }
    function press() { o.ask({ do: 'press' }).catch(function () { /* it only counts */ }); }

    /* ---- the pages that were passed on */
    /* The other time the receiver asked for, when that is the last thing they said about it (said is newest first). */
    function asked(p) { var w = (p.said || []).filter(function (x) { return /^time_/.test(x.what); })[0]; return w && w.what === 'time_other' ? w : null; }
    /* Is the time on the page the one they asked for? The day, and the hours when they gave hours. */
    function meets(w, d, z) {
      function hour(iso) { return good(iso) ? isoIn(iso, z) + ' ' + new Date(iso).toLocaleTimeString('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit' }) : ''; }
      var on = w.wanted_on, a = hour(d.from), b = hour(d.to) || a; if (!w.wanted_from) return (a ? a.slice(0, 10) : d.date) === on;
      return w.wanted_to ? !!a && a >= on + ' ' + w.wanted_from && b <= on + ' ' + w.wanted_to : a === on + ' ' + w.wanted_from;
    }
    function dock(p, quiet) {
      var plant = p.who === 'plant', z = (plant ? p.pickup : p.delivery || {}).zone || CT, over = /^(delivered|cancelled)$/.test(p.stage), d = p.delivery || {}, asks = '', word = d.from ? 'time' : 'day',
        other = asked(p), met = other && meets(other, d, z), no = other && !met && other.answer === 'declined', wait = other && !met && !other.answer, soon = other && !met && other.answer === 'confirmed', day = other ? dayText(other.wanted_on) + (other.wanted_from ? ', ' + hm(other.wanted_from) + (other.wanted_to ? ' to ' + hm(other.wanted_to) : '') : '') : '',
        another = '<button class="' + (met || p.time_ok && !other ? 'pt-linkbtn' : 'btn line') + '" type="button" data-do="other" aria-expanded="false">Ask for another ' + word + '</button>';
      if (!plant && !over && (d.date || d.from)) asks = '<section class="lk-time" aria-labelledby="lk-h-t">' + (met ? '<h3 id="lk-h-t">This is the ' + (other.wanted_from ? 'time' : 'day') + ' you asked for.</h3><p>' + another + '</p>' : wait ? '<h3 id="lk-h-t">You asked for ' + esc(day) + '</h3><p>The ' + word + ' above stands until we confirm another one here.</p>' : soon ? '<h3 id="lk-h-t">We confirmed ' + esc(day) + '.</h3><p>The ' + word + ' above changes shortly.</p>' : p.time_ok && !other ? '<h3 id="lk-h-t">You said this ' + word + ' works. Thank you.</h3><p>' + another + '</p>' :
        '<h3 id="lk-h-t">Does this ' + word + ' work for you?</h3>' + (no ? '<p>We can\u2019t move it to ' + esc(day) + '. The ' + word + ' above stands.</p>' : '') + '<div class="lp-two"><button class="btn" type="button" data-do="ok">Yes, it works</button>' + another + '</div>') +
        '<form class="msgf lk-form" data-form="time_other" novalidate hidden><div class="fr f3"><div class="fld"><label for="lk-on-d">Day</label><input id="lk-on-d" name="on" type="date" min="' + today(z) + '" max="' + today(z, 59) + '"></div><div class="fld"><label for="lk-on-f">From</label><input id="lk-on-f" name="from" type="time"></div><div class="fld"><label for="lk-on-t">To</label><input id="lk-on-t" name="to" type="time"></div></div>' +
        '<div class="fld"><label for="lk-on-w">Anything we should know? <span class="req">Optional</span></label><input id="lk-on-w" name="words" type="text" maxlength="300"></div><p class="fine">Your local time. Nothing changes until we confirm it.</p><p class="err" role="alert" hidden></p><div class="fact"><button class="btn send" type="submit">Send</button></div></form></section>';
      var bad = !plant && /^(loaded|delivered)$/.test(p.stage), acts = '<div class="lk-two"><button class="btn line" type="button" data-do="write" aria-expanded="false">Send a message</button>' + (bad ? '<button class="btn line" type="button" data-do="bad" aria-expanded="false">Report short or damaged</button>' : '') + '<button class="btn line" type="button" data-do="print">Print</button></div>';
      mount((plant ? plantHtml(p) : receiverHtml(p)) + '<p class="lp-say" role="status" tabindex="-1"></p>' + asks + acts + '<div class="lk-in">' + message({ what: 'message', h: 'Send a message', label: 'What do you need?', name: true, text: state.draft, open: !!state.draft }) +
        (bad ? message({ what: 'bad', h: 'Report short or damaged freight', label: 'What did you find?', name: true, top: '<div class="qp-why" role="group" aria-label="What is it"><button type="button" data-w="short" aria-pressed="false">Short</button><button type="button" data-w="damage" aria-pressed="false">Damaged</button></div>', end: '<div class="fld"><label for="lk-ph">Photos <span class="req">Optional</span></label><input id="lk-ph" type="file" accept="image/*" multiple></div>' }) : '') + saidHtml(p, z) + '</div>' + whoRow() + asOf(p, z) + '</div>' + all(), plant ? 'Pickup' : 'Delivery', quiet);
      forms(p); if (p.time_ok && !other && state.note === THANKS && $('#lk-h-t', view)) { state.note = ''; $('#lk-h-t', view).tabIndex = -1; $('#lk-h-t', view).focus({ preventScroll: true }); } told();      // the card over the buttons says it already
    }
    function bill(p, quiet) {
      mount(billHtml(p) + '<p class="lp-say" role="status" tabindex="-1"></p><div class="lk-two"><button class="btn line" type="button" data-do="write" aria-expanded="false">Send a message</button><button class="btn line" type="button" data-do="print">Print</button></div><div class="lk-in">' + message({ what: 'message', h: 'Send a message', label: 'What do you need?', text: state.draft, open: !!state.draft }) + saidHtml(p) + '</div>' + whoRow(true) + asOf(p) + '</div>' + all(), 'For accounts payable', quiet);
      forms(p); told();
    }

    /* The whole load, passed on to a coworker: the sheet, and its print. */
    function whole(p, quiet) {
      mount('<div class="pp lk-whole"><div class="pp-hide lk-wh"><div><h2 data-focus tabindex="-1">The whole load</h2>' + asOf(p) + '</div><button class="btn" data-do="print" type="button">Print or save as PDF</button></div>' + sheetHtml(p, o.sample) + '</div>' + all(), 'Load ' + number(p), quiet);
    }
    /* The same sheet from the customer's own page, one step away and back. */
    function sheetPage() {
      try { history.pushState({ lk: 'copy' }, ''); } catch (e) { /* the button leads back too */ } turn++;
      mount('<div class="pp qp-print"><div class="pp-hide lk-wh"><div><button class="pt-linkbtn pt-back" data-do="back" type="button">Back to the load</button><h2 data-focus tabindex="-1">Load sheet</h2></div><button class="btn" data-do="print" type="button">Print or save as PDF</button></div>' + sheetHtml(P, o.sample, true) + '</div>', 'Load ' + number(P) + ', load sheet');
    }

    /* ---- the buttons and the boxes of every page */
    /* Words that are ready go under what was typed. Ready ones that nobody touched make room for the next. */
    function fill(t, text) {
      var v = t.value, was = state.ready; if (v.indexOf(text) >= 0) return; if (was && v.slice(-was.length) === was) v = v.slice(0, -was.length); v = v.replace(/\s+$/, '');
      t.value = state.draft = (v ? v + '\n\n' : '') + text; state.ready = text; t.rows = Math.max(t.rows, Math.min(12, t.value.split('\n').length + 2));      // both stand in sight
    }
    function form(what, text) { var f = $('[data-form=' + what + ']', view), t; if (!f) return; t = $('[name=words]', f); $$('[data-form]', view).forEach(function (x) { if (x !== f) x.hidden = true; }); f.hidden = false; if (text && t) fill(t, text); if (t && f !== $('[data-form=time_other]', view)) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); t.scrollTop = t.scrollHeight; } f.scrollIntoView({ block: 'nearest' }); }
    function toggle(b, id) { var n = id.charAt(0) === '#' ? $(id, view) : $('[data-form=' + id + ']', view), on = n.hidden; $$('[data-do][aria-expanded=true]', view).forEach(function (x) { x.setAttribute('aria-expanded', 'false'); }); $$('.lk-in [data-form],#lk-on,.lk-time [data-form]', view).forEach(function (x) { x.hidden = true; }); if (!on) return; b.setAttribute('aria-expanded', 'true'); n.hidden = false; if (id === '#lk-on') { $('h3', n).focus({ preventScroll: true }); n.scrollIntoView({ block: 'start' }); } else { var i = $('textarea,input', n); form(id); if (i) i.focus({ preventScroll: true }); } }
    function forms(p) {
      var live = same();
      $$('[data-form]', view).forEach(function (f) {
        var what = f.getAttribute('data-form'), er = $('.err', f), b = $('[type=submit]', f), t = $('[name=words]', f); function say(x, i) { er.textContent = x; er.hidden = !x; if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
        f.addEventListener('input', function () { say(''); $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); }); if (what === 'message') state.draft = t.value; });
        $$('[data-w]', f).forEach(function (x) { x.addEventListener('click', function () { say(''); $$('[data-w]', f).forEach(function (y) { y.setAttribute('aria-pressed', y === x ? 'true' : 'false'); }); }); });
        f.addEventListener('submit', function (e) {
          e.preventDefault(); var w = { do: 'say', what: what }, n = f.elements.name, x = trim(t.value), files = [], thanks = 'We have your message. Luke answers you himself.', d = p.delivery || {}, on, a, z; if (what === 'message') state.draft = t.value;
          if (what === 'time_other') { on = f.elements.on; a = f.elements.from.value; z = f.elements.to.value; if (!on.value || on.value < on.min || on.value > on.max) return say('Pick a day from today up to 60 days out.', on); if (z && !a || a && z && z <= a) return say('Pick a start, and an end after it.', f.elements.to); w.on = on.value; if (a) w.from = a; if (z) w.to = z; w.about = { date: d.date || null, from: d.from || null, to: d.to || null }; thanks = 'Thank you. We have it.'; }
          if (what === 'bad') { a = $('[data-w][aria-pressed=true]', f); if (!a) return say('Pick short or damaged.'); w.what = a.getAttribute('data-w'); files = [].slice.call($('#lk-ph', f).files, 0, 12); thanks = 'We have your report. Luke contacts you about it.'; }
          if (!x && what !== 'time_other') return say('Type a few words first.', t); if (x) w.words = x; if (n && trim(n.value)) w.name = trim(n.value); b.disabled = true; b.textContent = 'Sending\u2026';
          function back(m) { b.disabled = false; b.textContent = 'Send'; say(m); }
          send(w).then(function (r) {
            if (!live()) return; if (!r || !r.ok) { if (r && r.why === 'changed') { again(why(r)); return; } if (r && stop(r.why)) return; back(why(r)); return; }
            if (what === 'message') state.draft = ''; return files.length ? photos(r.word, files).then(function (lost) { if (live()) again(thanks + (lost ? ' ' + (lost === 1 ? '1 photo' : lost + ' photos') + ' did not go through. Email ' + (lost === 1 ? 'it' : 'them') + ' to ' + MAIL + '.' : '')); }) : again(thanks);
          }, function () { if (live()) back(FAULT); });
        });
      });
      function photos(word, files) { var lost = 0; return files.reduce(function (a, f) { return a.then(function () { return shrink(f).then(function (d) { return o.ask({ do: 'photo', word: word, data: d }); }).then(function (r) { if (!r || !r.ok) lost++; }, function () { lost++; }); }); }, Promise.resolve()).then(function () { return lost; }); }
    }
    view.addEventListener('click', function (e) {
      if (!P && !e.target.closest('[data-do=again]') || !$('.lk-lock,.lk-dock,.lk-who,.qp-print,.lk-whole', view)) return; var b = e.target.closest('[data-do],[data-doc],[data-ask],[data-print]'), live = same(); if (!b || !view.contains(b) || b.closest('[inert]')) return; var w = b.getAttribute('data-do');
      if (b.hasAttribute('data-ask')) { var det = $('#lk-det', view); if (!det) { form('message'); return; } det.hidden = false; $('h3', det).focus({ preventScroll: true }); det.scrollIntoView({ block: 'start' }); return; } if (b.hasAttribute('data-print')) { copyPage(); return; }
      if (b.hasAttribute('data-doc')) {
        var d = docs(P).filter(function (x) { return x.id === b.getAttribute('data-doc'); })[0], n = b.parentNode.querySelector('.pt-derr'); b.disabled = true; n.hidden = true;
        o.paper(d.id).then(function (f) { b.disabled = false; var u = URL.createObjectURL(f.blob), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }).catch(function () { b.disabled = false; n.hidden = false; }); return;
      }
      if (w === 'again') { b.disabled = true; again(); } else if (w === 'lock') { o.drop(); state.asked = false; open(); } else if (w === 'print') { press(); window.print(); } else if (w === 'back') { if (history.state && history.state.lk) history.back(); else again(); }
      else if (w === 'sheet') sheetPage(); else if (w === 'write') toggle(b, 'message'); else if (w === 'on') toggle(b, '#lk-on'); else if (w === 'other') toggle(b, 'time_other'); else if (w === 'bad') toggle(b, 'bad');
      else if (w === 'ok') { b.disabled = true; var x = P.delivery || {}, y = { do: 'say', what: 'time_ok', about: { date: x.date || null, from: x.from || null, to: x.to || null } }; if (P.time_ok && asked(P)) y.words = 'Yes, it works.'; /* a second yes to the same time: without words the office keeps only the first one */ send(y).then(function (r) { if (!live()) return; if (r && r.ok) { again(THANKS); return; } if (r && r.why === 'changed') { again(why(r)); return; } if (r && stop(r.why)) return; b.disabled = false; $('.lp-say', view).textContent = why(r); }, function () { if (live()) { b.disabled = false; $('.lp-say', view).textContent = FAULT; } }); }
    });
    window.addEventListener('popstate', function () { if (P && $('.qp-print', view) && !(history.state && history.state.lk)) open(); });
    return { open: function () { state = { note: '', draft: '', asked: false, name: state.name }; keys = {}; return open(); }, forget: function () { turn++; P = null; } };
  }

  window.EFGLink = { make: make, onward: onward, fold: fold, pageFor: pageFor, said: saidHtml, pages: PAGE };
})();
