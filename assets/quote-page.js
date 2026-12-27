/* EFG Portal, Quotes: the quote history, one quote from the rate to the papers, the answers, asking again, and a copy to print. The portal (portal.js) and the sample (portal-sample.js) draw with this one file.
 *
 * It has no address of its own. The page hands in who to ask (o.source); this file draws and calls back. page() makes one quote from its facts alone, so another page can use the same drawing.
 *
 * RULES IT KEEPS
 *   Every rate is the one Luke typed for that version. This file adds nothing up, and a request never carries a rate, also not when an old quote is asked for again.
 *   Seven names for where a quote stands, the same at our office (Luke, Dec 27): Requested, Quoted, Details needed, Accepted, Booked, and at the end Expired or Declined. What the office sends stays as it is; state() below puts the name on it.
 *   Only the version the office calls open can be accepted, and the office looks again when the yes comes in. A yes books nothing: the page says so before and after. "Booked" is said only when the office says won.
 *   "Next update here by" is said only when the office sends a time that is still ahead.
 *   The line about emailed quotes stands there only when the office's answer says that it holds them (mail_history: true).
 *   Switched off, or nobody answered: there is no list and no word about one. The screens of portal-front.js stand there as they did before this file.
 *   A request goes one way, once: through the office's door, or the way the form always went, never both (file() below).
 *   The page behind an emailed link (link-page.js) draws the same quote with page(), answers it with acts() and prints it with paper().
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  /* WHAT CAN COME ON TOP OF A RATE. Only here. Three charges, and no tarps: tarps that were asked for are in the rate (Luke, Dec 27, 4:10 AM ET). The office sends the figures each version was made with (extras); these are for an office that does not yet. */
  var EXTRAS = { detention_hour_cents: 5000, detention_after_hours: 3, layover_cents: 25000, tonu_cents: 15000 };

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function trim(x) { return String(x == null ? '' : x).trim(); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(c) { if (typeof c !== 'number' || !(c > 0)) return ''; var r = c % 100; return '$' + commas(Math.floor(c / 100)) + (r ? '.' + ('0' + r).slice(-2) : ''); }
  function fd(d) { var t = L.fdate(d); return t ? t + (d.slice(0, 4) === L.today().slice(0, 4) ? '' : ', ' + d.slice(0, 4)) : ''; }
  function long(d) { var t = fd(d); return t ? DAYS[new Date(d.slice(0, 10) + 'T12:00:00Z').getUTCDay()] + ', ' + t : ''; }
  function left(from, to) { return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 864e5); }
  function words(s) { return String(s == null ? '' : s).toLowerCase().split(/[\s\-\u2010-\u2015\u2192.,/\\#&>]+/).filter(Boolean); }
  function plain(s) { return words(s).join(''); }
  function low(t) { t = trim(t); return /^[A-Z][a-z ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  function key() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)), h; b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    h = [].map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
  }

  /* ---------------------------------------------------------------- what a quote says about itself */
  var REASON = { price: 'Price', timing: 'Timing', covered: 'Already covered', canceled: 'The load is off' }, COVERED = 'Already covered';      // the first three can be picked. The office keeps price and timing by name, and the third in the note
  var FINAL = 'We send you the final rate.', NONE = 'Not quoted on this load';      // no rate on a quote that was accepted, and no rate for one trailer of several
  var NOT_YET = 'Nothing is booked until we confirm.', FAULT = 'That did not go through. Check your connection and press it again. It goes only once.';
  var WHY = { off: 'This can\u2019t be sent from here right now. Answer the quote email, or contact us.', shape: 'That did not go through. Answer the quote email, or contact us.', 'long': 'That is too long. Keep it under 1,000 letters.', busy: 'That is a lot at once. Wait an hour and try again, or contact us.',
    taken: 'You accepted this quote already. We have it.', replaced: 'This version was replaced, so it can\u2019t be answered any more.', expired: 'This rate has expired. Ask for an updated rate.', updating: 'We are updating this quote right now.', refused: 'We can\u2019t do this one as quoted.', closed: 'This quote is closed.',
    which: 'Pick the trailer you want.', accepted: 'Another trailer on this quote was accepted already. Contact us to change it.', date: 'Pick a day from today up to a year out.' };
  function said(q, w) { var a = q.said; return a && a.said === w && (a.version == null || q.version == null || +a.version === +q.version) ? a : null; }      // the answer to this version
  function name(q) { return q.quote ? 'Quote ' + (/^\d+$/.test(q.quote) ? 'Q-' : '') + q.quote : q.ask ? 'Quote request' : 'Quote'; }
  function lane(q) { return esc(q.pickup || 'Pickup not set yet') + ' <i>to</i> ' + esc(q.delivery || 'delivery not set yet'); }
  function stops(q) { return Array.isArray(q.stops) && q.stops.length > 2 ? q.stops : null; }
  function rates(q) { var a = (Array.isArray(q.rates) ? q.rates : []).filter(function (r) { return r && r.pos && r.trailer; }); return a.length > 1 ? a : null; }      // a rate for each trailer
  function rated(q) { var r = rates(q); return !!money(q.total_cents) || !!r && r.some(function (x) { return money(x.total_cents); }); }      // there is a rate to read
  function priced(q) { var r = rates(q); return r && r.some(function (x) { return money(x.total_cents); }) ? r : null; }      // the trailers are listed with their rates only when one of them has a rate. Without any it reads like one quote without a rate
  function took(q) { return q.accepted && q.accepted.trailer || said(q, 'yes') && q.said.trailer || ''; }
  function past(q, day) { return !!q.valid_until && q.valid_until < day; }
  /* TWO WAYS TO SHIP ONE LOAD, asked as two quotes: a yes to one closes the other (Luke, Dec 27: accepting one trailer's rate closes the others). The office can say it (pair_taken: the quote that was accepted). Without that it is read from the list: the two the office names as a pair,
   * or the same lane, freight, weight and pickup day with another trailer, made within three days. It is asked anew with every answer of the office, so it opens again when that yes falls away. */
  function agreed(x) { return x.stands === 'taken' || x.stands === 'won' || !!said(x, 'yes') && x.stands !== 'closed' && x.stands !== 'refused'; }
  function sameLoad(a, b) { return !!(plain(a.pickup) && plain(a.delivery) && plain(a.freight)) && ['pickup', 'delivery', 'freight', 'weight_lb'].every(function (k) { return plain(a[k]) === plain(b[k]); }) && !!a.made_on && !!b.made_on && Math.abs(left(a.made_on, b.made_on)) <= 3; }
  function twoWays(a, b) {
    if (String(a.quote) === String(b.quote)) return false; if (Array.isArray(a.pair) || Array.isArray(b.pair)) return (a.pair || []).concat(b.pair || []).map(String).some(function (n) { return n === String(a.quote) || n === String(b.quote); });
    return sameLoad(a, b) && !rates(a) && !rates(b) && !!a.pickup_on && a.pickup_on === b.pickup_on && !!trailer(a) && !!trailer(b) && plain(trailer(a)) !== plain(trailer(b));
  }
  function settle(some, all) { some.forEach(function (q) { if (q.pair_taken || q.stands !== 'open' || agreed(q)) return; var x = all.filter(function (y) { return agreed(y) && twoWays(q, y); })[0]; if (x) q.pair_taken = x.quote; }); return some; }
  /* {g: the filter it is under, n: its name, k: the look of the chip, say: one line on its own page} */
  function state(q, day) {
    var no = said(q, 'no'), r; day = day || L.today(); function out(g, n, k, say) { return { g: g, n: n, k: k, say: say || '' }; }
    if (q.stands === 'won') return out('booked', 'Booked', 'on', 'This load is booked with us.');
    if (q.stands === 'refused') return out('closed', 'Declined', 'off', 'We can\u2019t do this one as quoted.' + (q.said && q.said.reply ? ' EFG: ' + q.said.reply : ''));
    if (q.stands === 'taken' || said(q, 'yes') && q.stands !== 'closed') return Array.isArray(q.needs) && q.needs.length ? out('open', 'Details needed', 'you', 'You accepted this quote. We need these to run your shipment: ' + q.needs.join(', ') + '. ' + NOT_YET) : out('open', 'Accepted', 'on', 'We have your acceptance. ' + NOT_YET);
    if (q.ask && q.stands !== 'requested') return q.stands === 'closed' ? out('closed', 'Closed', 'off', 'This request is closed. Your rate, if we sent one, is in our email to you.') : out('', 'Quoted', 'off', 'Your rate is in our email to you.');      // how it ended is not known here: it may have been booked by email
    if (no) { r = REASON[no.reason] || (no.note === COVERED ? COVERED : ''); return out('closed', 'Declined', 'off', 'You said not this time' + (L.at(no.at) ? ', ' + fd(L.dayIso(no.at)) : '') + '.' + (r ? ' Your reason: ' + r.toLowerCase() + '.' : '')); }
    if (q.pair_taken && q.stands === 'open') return out('closed', 'Closed', 'off', 'You accepted ' + low(name({ quote: String(q.pair_taken) })) + ' for this load. Contact us to change it.');
    if (q.stands === 'closed') return out('closed', 'Declined', 'off', 'This one was not booked.');
    if (q.stands === 'requested') return out('open', 'Requested', 'off', 'We have your request. The rate comes to you in writing.');
    if (q.stands === 'updating' || q.stands === 'replaced') return out('open', 'Quoted', 'off', q.stands === 'updating' ? 'We are updating this quote. The rate you see can\u2019t be accepted any more.' : 'This version can\u2019t be accepted any more. Ask about it and we tell you where it stands.');
    if (q.stands === 'open' && !past(q, day)) return q.mail ? out('open', 'Quoted', 'you', 'This quote is in our email to you. To accept it, answer that email.') : rated(q) ? out('open', 'Quoted', 'you') : out('open', 'Quoted', 'off', 'The rate is in our email to you. To accept it, answer that email.');
    if (q.stands === 'open' || q.stands === 'expired') return out('closed', 'Expired', 'off', 'This rate has expired.');
    return out('', 'Quoted', 'off', 'We sent you this quote by email' + (q.made_on ? ' on ' + fd(q.made_on) : '') + '.');      // found in the mail he sent: nobody wrote down how it ended
  }
  function canTake(q, day) { return q.stands === 'open' && !q.mail && !q.pair_taken && !said(q, 'yes') && !past(q, day) && rated(q); }
  function good(q, day) {
    if (!q.valid_until || !L.fdate(q.valid_until) || q.pair_taken || q.stands === 'won' || q.stands === 'taken' || said(q, 'yes')) return ''; var n = left(day, q.valid_until);
    if (n >= 0 && said(q, 'no')) return q.stands === 'open' ? 'Good through ' + long(q.valid_until) : '';      // they said no: the day stays, nobody counts
    return n < 0 || q.stands === 'expired' ? 'It was good through ' + long(q.valid_until) : q.stands !== 'open' ? '' : 'Good through ' + long(q.valid_until) + (n === 0 ? '. Today is the last day' : n === 1 ? '. 1 day left' : '. ' + n + ' days left');
  }
  function chip(q, day) { var s = state(q, day); return '<span class="pt-chip qp-chip" data-k="' + s.k + '">' + s.n + '</span>'; }
  function extras(q) {
    if (bare(q)) return [];
    var e = q.extras || EXTRAS, h = +e.detention_after_hours, n = { 1: 'first', 2: 'second', 3: 'third', 4: 'fourth' }[h];
    return [e.detention_hour_cents && ['Detention', money(e.detention_hour_cents) + ' an hour' + (n ? ' after the ' + n + ' hour' : h ? ' after ' + h + ' hours' : '')], e.layover_cents && ['Layover', money(e.layover_cents)], e.tonu_cents && ['Truck ordered, not used', money(e.tonu_cents)]].filter(Boolean);
  }
  function inside(q) { return 'All in, fuel' + (q.tarps_in ? ' and tarps' : '') + ' included'; }
  function load(q) { return [q.pieces ? commas(q.pieces) + (+q.pieces === 1 ? ' piece' : ' pieces') : '', q.freight ? low(q.freight) : '', q.size, q.weight_lb ? commas(q.weight_lb) + ' lb' : ''].filter(Boolean).join(', ').replace(/^[a-z]/, function (c) { return c.toUpperCase(); }); }
  function trailer(q) { var r = rates(q); return took(q) || (r ? r.map(function (x) { return x.trailer; }).join(' or ').replace(/ or ([A-Z])(?=[a-z])/g, function (m, c) { return ' or ' + c.toLowerCase(); }) : trim(q.trailer)); }
  /* What the load is, row by row. A row nobody filled is not there. */
  function facts(q) {
    var s = stops(q); return [['Pickup', [q.pickup, long(q.pickup_on)].filter(Boolean).join(', ')]].concat(s ? s.slice(1, -1).map(function (x, i) { return ['Stop ' + (i + 2), [x.kind === 'pickup' ? 'Pickup' : 'Delivery', x.place, x.day ? long(x.day) : ''].filter(Boolean).join(', ')]; }) : [], [['Delivery', [q.delivery, long(q.delivery_on)].filter(Boolean).join(', ')], ['Trailer', trailer(q)],
      ['Trucks', +q.trucks > 1 ? String(+q.trucks) : ''], ['Load', load(q)], ['Tarps', trim(q.tarp)]]).filter(function (r) { return r[1]; });
  }
  function bare(q) { return !!q.mail || q.stands === 'requested' || !!q.ask; }      // an emailed quote or a request: what its rate holds is not known here, so nothing is said about it
  function terms(q) { return bare(q) ? [] : [['Rate', inside(q)], ['What it covers', trim(q.included)]].filter(function (r) { return r[1]; }); }
  function rows(a) { return a.map(function (r) { return '<div class="row"><b>' + esc(r[0]) + '</b><span>' + esc(r[1]) + '</span></div>'; }).join(''); }

  /* The whole text in one place, or else every word at the start of a word somewhere in the quote: "gary columbus", "coils steel". For what is searched here: the emailed quotes and the requests. The office searches its own. */
  function clean(t) { return trim(t).replace(/^(quote|q)[\s-]*#?(?=\d)/i, '').replace(/^#/, '').replace(/(^|\s)(to|from|and)(?=\s)/gi, ' ').replace(/[&\u2192]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100); }
  function finds(q, t) {
    var ws = words(clean(t)), all; if (!ws.length) return true; all = ' ' + [q.quote, q.pickup, q.delivery, q.freight, q.trailer].map(function (w) { return words(w).concat(plain(w)).join(' '); }).join(' ');
    return ws.every(function (w) { return all.indexOf(' ' + w) >= 0; });
  }
  /* An old quote as the start of a new request. No rate and no old day comes along. */
  function reuse(q) {
    var one = took(q) || (rates(q) ? '' : q.trailer), f = { pickup_city: q.pickup, delivery_city: q.delivery, commodity: q.freight, trailer: one, pieces: q.pieces, weight_lb: q.weight_lb && commas(q.weight_lb), trucks: q.trucks > 1 ? q.trucks : '', description: [q.size ? 'Size: ' + q.size : '', !one && rates(q) ? 'Trailers: ' + trailer(q) : ''].filter(Boolean).join('\n') }, t = trim(q.tarp), k, o = {};
    for (k in f) if (f[k]) o[k] = String(f[k]); if (/^(yes|no)\b/i.test(t)) o.tarps = /^y/i.test(t) ? 'Yes' : 'No'; if (!o.trailer) o.trailer = 'Not sure'; return o;
  }

  /* ---------------------------------------------------------------- what we need to run an accepted load (Luke, Dec 27: required, and "Offer for me to set the appts. Contact at pick and drop can be by email also"). Our office has no boxes for it yet, so it goes to Luke as words, in the same order every time.
   * details(q) -> {html, bind(f, send)}. send(parts) -> Promise<'' or what went wrong>. What was typed stays in this page, for this quote, until it is sent. q.have: what we know already, by the names of the boxes ({'0-street': ...}); it is filled in. max: how many letters one message may have. */
  var typed = {}, HEAD = 'Shipment details for ';
  function ends(q) {
    var a = stops(q); if (a) return a.map(function (s, i) { return { kind: s.kind === 'pickup' ? 'Pickup' : 'Delivery', n: a.length > 2 ? 'Stop ' + (i + 1) + ', ' : '', town: [s.city, s.state].filter(Boolean).join(', ') }; });
    return [{ kind: 'Pickup', n: '', town: trim(q.pickup) }, { kind: 'Delivery', n: '', town: trim(q.delivery) }];
  }
  function endName(e) { return e.n ? e.n + low(e.kind) : e.kind; }
  function details(q, max) {
    var es = ends(q), was = typed[name(q)] = typed[name(q)] || {}, have = q.have || {}, NEED = [['street', 'street address'], ['who', 'contact name'], ['reach', 'contact phone or email'], ['hours', 'hours of operation']];
    Object.keys(have).forEach(function (k) { if (!(k in was)) was[k] = String(have[k]); });
    function box(i, k, label, more) { var id = 'qd-' + i + '-' + k; return '<div class="fld"><label for="' + id + '">' + label + '</label><input id="' + id + '" name="' + i + '-' + k + '" type="text" maxlength="' + (k === 'more' ? 300 : k === 'street' ? 140 : 90) + '" value="' + esc(was[i + '-' + k] || '') + '"' + (more || '') + '></div>'; }
    function pick(i, k, words, all) { return '<div class="fld qd-pick" role="group" aria-label="' + words + '" data-k="' + i + '-' + k + '">' + all.map(function (o) { return '<button type="button" data-v="' + o[0] + '" aria-pressed="' + (was[i + '-' + k] === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    var html = '<form class="msgf qd" data-details novalidate>' + es.map(function (e, i) {
      return '<fieldset class="qd-s"><legend>' + esc(endName(e)) + (e.town ? '<span>' + esc(e.town) + '</span>' : '') + '</legend>' + box(i, 'street', 'Street address', ' autocomplete="off" autocapitalize="words"') + '<div class="fr">' + box(i, 'who', 'Contact name', ' autocomplete="off" autocapitalize="words"') + box(i, 'reach', 'Contact phone or email', ' autocomplete="off" autocapitalize="off" spellcheck="false"') + '</div>' + box(i, 'hours', 'Hours of operation', ' autocomplete="off" placeholder="7 AM to 3 PM"') +
        pick(i, 'how', 'First come, first served, or by appointment', [['fcfs', 'First come, first served'], ['appt', 'By appointment']]) + '<div class="qd-appt"' + (was[i + '-how'] === 'appt' ? '' : ' hidden') + '>' + pick(i, 'set', 'Who sets the appointment', [['us', 'Have us set it'], ['done', 'Already set']]) + '<div class="fr qd-at"' + (was[i + '-set'] === 'done' ? '' : ' hidden') + '><div class="fld"><label for="qd-' + i + '-day">Appointment day</label><input id="qd-' + i + '-day" name="' + i + '-day" type="date" value="' + esc(was[i + '-day'] || '') + '"></div><div class="fld"><label for="qd-' + i + '-time">Time</label><input id="qd-' + i + '-time" name="' + i + '-time" type="time" value="' + esc(was[i + '-time'] || '') + '"></div></div></div></fieldset>';
    }).join('') + '<div class="fr">' + box('x', 'po', 'PO or pickup number <span class="req">Optional</span>', ' autocomplete="off" autocapitalize="characters"') + box('x', 'more', 'Anything else the driver should know <span class="req">Optional</span>', '') + '</div><p class="err" role="alert" tabindex="-1" hidden></p><div class="fact"><button class="btn send" type="submit">Send the shipment details</button></div></form>';
    function bind(f, send) {
      var er = $('.err', f), btn = $('[type=submit]', f), busy = false; function v(k) { return trim(was[k]).replace(/\s+/g, ' '); }
      function clear() { er.hidden = true; $$('[aria-invalid]', f).forEach(function (x) { x.removeAttribute('aria-invalid'); }); }
      f.addEventListener('input', function (e) { if (e.target.name) was[e.target.name] = e.target.value; clear(); });
      f.addEventListener('click', function (e) {
        var b = e.target.closest('.qd-pick button'), g = b && b.parentNode, k; if (!b) return; k = g.getAttribute('data-k'); was[k] = b.getAttribute('data-v'); clear(); $$('button', g).forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        if (/-how$/.test(k)) $('.qd-appt', g.parentNode).hidden = was[k] !== 'appt'; if (/-set$/.test(k)) $('.qd-at', g.parentNode).hidden = was[k] !== 'done';
      });
      function miss() {      // [what is missing, the box it belongs in], all of it by name
        var a = []; es.forEach(function (e, i) {
          var n = low(endName(e)); function at(k) { return $('[name="' + i + '-' + k + '"]', f); } function tap(k) { return $('[data-k="' + i + '-' + k + '"] button', f); }
          NEED.forEach(function (x) { if (!v(i + '-' + x[0]) || x[0] === 'reach' && !/@[^@\s]+\.|\d(\D*\d){6}/.test(v(i + '-reach'))) a.push([n + ' ' + x[1], at(x[0])]); });
          if (!was[i + '-how']) a.push([n + ' first come or appointment', tap('how')]); else if (was[i + '-how'] === 'appt') { if (!was[i + '-set']) a.push([n + ' appointment, who sets it', tap('set')]); else if (was[i + '-set'] === 'done') { if (!was[i + '-day']) a.push([n + ' appointment day', at('day')]); if (!was[i + '-time']) a.push([n + ' appointment time', at('time')]); } }
        }); return a;
      }
      function clock(t) { var m = /^(\d\d):(\d\d)/.exec(t || ''); return m ? (+m[1] % 12 || 12) + ':' + m[2] + (+m[1] < 12 ? ' AM' : ' PM') : ''; }
      function parts() {
        var a = es.map(function (e, i) { return [endName(e).toUpperCase() + (e.town ? ', ' + e.town : ''), 'Street address: ' + v(i + '-street'), 'Contact: ' + v(i + '-who') + ', ' + v(i + '-reach'), 'Hours: ' + v(i + '-hours'), was[i + '-how'] === 'fcfs' ? 'First come, first served' : was[i + '-set'] === 'us' ? 'By appointment. EFG sets it.' : 'By appointment, set for ' + long(was[i + '-day']) + ', ' + clock(was[i + '-time'])].join('\n'); });
        var x = [v('x-po') && 'PO or pickup number: ' + v('x-po'), v('x-more') && 'For the driver: ' + v('x-more')].filter(Boolean).join('\n'), out = [], head = HEAD + low(name(q)); if (x) a.push(x);
        a.forEach(function (t) { var l = out.length - 1; if (l >= 0 && out[l].length + t.length + 2 <= (max || 3400)) out[l] += '\n\n' + t; else out.push(head + (l >= 0 ? ', part ' + (l + 2) : '') + '\n\n' + t); }); return out;
      }
      f.addEventListener('submit', function (e) {
        e.preventDefault(); if (busy) return; clear(); var a = miss(), t;
        if (a.length) { a.forEach(function (x) { (x[1].localName === 'button' ? $$('button', x[1].parentNode) : [x[1]]).forEach(function (y) { y.setAttribute('aria-invalid', 'true'); }); }); er.textContent = 'Still missing: ' + a.map(function (x) { return x[0]; }).join(', ') + '.'; er.hidden = false; a[0][1].focus(); return; }
        busy = true; btn.disabled = true; t = btn.textContent; btn.textContent = 'Sending\u2026';
        send(parts()).then(function (bad) { busy = false; if (!bad) { gave[name(q)] = true; return; } if (bad === true || !f.isConnected) return; btn.disabled = false; btn.textContent = t; er.textContent = bad; er.hidden = false; er.focus(); });
      });
    }
    return { html: html, bind: bind };
  }
  var gave = {};      // sent from this page in this visit. The office says later what is still missing
  function sentDetails(q, words) { return !!gave[name(q)] || (words || []).some(function (w) { return trim(w).indexOf(HEAD + low(name(q)) + '\n') === 0; }); }

  /* ---------------------------------------------------------------- one line of the history */
  var MAIL = '<span class="qp-mail"><svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M1 1h14v10H1zM1 1.5l7 5 7-5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>Sent by email</span>';
  function row(q, day) {
    var n = stops(q), all = rates(q), r = all && !took(q) ? all.map(function (x) { return x.total_cents; }).filter(Boolean).sort(function (a, b) { return a - b; }) : null, rate = r && r.length > 1 ? money(r[0]) + ' to ' + money(r[r.length - 1]) : money(q.total_cents), g = q.stands === 'open' && state(q, day).k === 'you' && q.valid_until ? 'Good through ' + L.fdate(q.valid_until) : '', nx = nextBy(q, day);
    return '<li><a class="pt-load qp-r" href="#/quotes/' + (q.href || encodeURIComponent(q.id || q.quote)) + '"><span class="qp-c1"><b class="pt-route">' + lane(q) + (n ? ', <span class="nb">' + n.length + ' stops</span>' : '') + '</b><span class="pt-meta">' + esc([name(q), low(q.freight)].filter(Boolean).join(', ')) + '</span>' + (q.mail || q.mailed_on ? MAIL : '') + (nx ? '<span class="qp-nx">' + esc(nx) + '</span>' : '') + '</span>' +
      '<span class="qp-c2">' + esc((q.trucks > 1 ? +q.trucks + ' trucks, ' : '') + trailer(q)) + '</span><span class="qp-c3"><span class="lb">' + (q.ask ? 'Requested ' : 'Quoted ') + '</span>' + esc(fd(q.made_on)) + (g ? '<span class="qp-g">' + esc(g) + '</span>' : '') + '</span><span class="qp-c4">' + chip(q, day) + '</span><span class="qp-c5">' + (rate ? '<b>' + rate + '</b>' : '') + '</span></a></li>';
  }
  function nextBy(q, day) { return state(q, day).g === 'open' && L.nextBy ? L.nextBy(q.next_by) : ''; }

  /* ---------------------------------------------------------------- one quote, from the rate to the answer. x: {day, back: [address, words], me: {name, company}, pair, sample, ask: address of the question, print: address of the copy, who: the contact row, still: it can not be answered now}
   * A page that has no addresses of its own says ask: true and print: true and gets buttons (data-ask, data-print), below: true when the shipment details stand open right under the rate, back: null for no way back, and again: false for no way to ask anew. */
  function each(q) { return q.trucks > 1 && q.per_truck ? ' for each of the ' + +q.trucks + ' trucks' : ''; }
  function way(to, cls, words, mark) { return to === true ? '<button class="' + (cls || 'pt-linkbtn') + '" type="button" ' + mark + '>' + words + '</button>' : '<a' + (cls ? ' class="' + cls + '"' : '') + ' href="' + esc(to) + '">' + words + '</a>'; }
  function rateHtml(q, x, s) {
    var all = priced(q), rate = money(q.total_cents), g = good(q, x.day), can = canTake(q, x.day) && !x.still, yes = took(q), nx = nextBy(q, x.day), a = said(q, 'no'), last = q.stands === 'taken' || q.stands === 'won' ? FINAL : '',
      act = '<div class="qv-go">' + (q.pair_taken && s.n === 'Closed' && x.back ? '<a class="btn line" href="#/quotes/' + encodeURIComponent(q.pair_taken) + '">Open ' + esc(low(name({ quote: String(q.pair_taken) }))) + '</a>' : '') + (can && !rates(q) ? '<button class="btn" id="qv-yes" type="button">Accept this quote' + (a ? ' after all' : '') + '</button>' : '') + (s.n === 'Expired' || x.below ? '' : x.ask ? way(x.ask, s.n === 'Details needed' && !x.gave ? 'btn' : 'btn line', s.n === 'Details needed' || s.n === 'Accepted' ? x.gave ? 'Change the shipment details' : 'Fill in the shipment details' : 'Ask about this', 'data-ask') : '') + (can && !a ? '<button class="pt-linkbtn" id="qv-pass" type="button">Not this time</button>' : '') + '</div>';
    return (all ? '<ul class="qp-rates">' + all.map(function (r) { var mine = yes && r.trailer === yes, shut = yes ? !mine : r.closed; return '<li' + (mine ? ' data-k="on"' : shut ? ' data-k="off"' : '') + '><span>' + esc(r.trailer) + (mine ? '<em>You accepted this one</em>' : '') + '</span><b>' + (money(r.total_cents) || '<small>' + (mine ? FINAL : NONE) + '</small>') + '</b>' + (can && !shut && money(r.total_cents) ? '<button class="btn" type="button" data-rate="' + esc(r.pos) + '">Accept<span class="pt-sr"> the ' + esc(low(r.trailer)) + '</span></button>' : '') + '</li>'; }).join('') + '</ul>' + (g ? '<p class="qp-good">' + esc(g) + '.</p>' : '')
      : !rate && !last && !g ? '' : '<p class="qv-rate">' + (rate ? '<b>' + rate + '</b>' : '') + '<span>' + (rate ? (x.sample ? 'A made-up rate' : 'All in') + (each(q) || ' for this load') + '.' : last) + (g ? ' <span class="nb">' + esc(g).replace(/\. /, '.</span> <span class="nb">') + '.</span>' : '') + '</span></p>') +
      (s.say ? '<p class="qv-say">' + esc(s.say) + '</p>' : '') + (x.gave && (s.n === 'Accepted' || s.n === 'Details needed') ? x.told ? '' : '<p class="qp-need">We have your shipment details.</p>' : s.n === 'Accepted' && !q.mail && !('needs' in q) && x.ask ? '<p class="qp-need">We need the addresses, a contact and the hours for the pickup and the delivery to run your shipment.</p>' : '') + (nx ? '<p class="qp-next">' + esc(nx) + '</p>' : '') + '<p class="lp-say" role="status" tabindex="-1"></p>' + act +
      '<div class="qv-sure" id="qv-sure" hidden></div>' + (s.n === 'Expired' || s.n === 'Declined' && q.stands === 'refused' ? askHtml(q, x) : '');
  }
  function askHtml(q, x) {      // a new rate for the same facts: one press, and a day when the old one is over
    var late = !q.pickup_on || q.pickup_on < x.day; if (q.mail || !/^\d+$|^SAMPLE/.test(q.quote || '')) return '<div class="qv-go"><button class="btn" data-again type="button">Ask for an updated rate</button></div>';
    return '<form class="msgf qp-ask" id="qp-ask" novalidate>' + (late ? '<div class="fld"><label for="qp-on">New pickup day</label><input id="qp-on" type="date" min="' + esc(L.today()) + '" aria-describedby="qp-on-e"></div>' : '') + '<button class="btn" type="submit">Ask for an updated rate</button><p class="err" id="qp-on-e" role="alert" hidden></p></form>';
  }
  function versionList(q) { return (Array.isArray(q.versions) ? q.versions : []).slice().sort(function (a, b) { return b.version - a.version; }); }
  var DIFF = [['Rate', function (v) { var r = priced(v); return r ? r.map(function (x) { return x.trailer + ' ' + (money(x.total_cents) || 'not quoted'); }).join(', ') : money(v.total_cents); }], ['Good through', function (v) { return long(v.valid_until); }]].concat(['Pickup', 'Delivery', 'Trailer', 'Load', 'Tarps'].map(function (k) { return [k, function (v) { return (facts(v).filter(function (r) { return r[0] === k; })[0] || [])[1] || ''; }]; }), [['What it covers', function (v) { return trim(v.included); }]]);
  function versionsHtml(q) {
    var v = versionList(q); if (v.length < 2) return '';
    return '<details class="lp-more" id="qp-vers"><summary><h3>Older versions of this quote</h3></summary><div class="qp-scroll">' + v.slice(0, -1).map(function (n, i) {
      var o = v[i + 1], d = DIFF.map(function (f) { return [f[0], f[1](o), f[1](n)]; }).filter(function (r) { return r[1] !== r[2]; });
      return '<table class="qp-diff"><caption>Version ' + esc(n.version) + (n.made_on ? ', ' + esc(fd(n.made_on)) : '') + '</caption><thead><tr><th scope="col"><span class="pt-sr">What</span></th><th scope="col">Before</th><th scope="col">' + (i ? 'After' : 'Now') + '</th></tr></thead><tbody>' + (d.length ? d.map(function (r) { return '<tr><th scope="row">' + r[0] + '</th><td>' + (esc(r[1]) || 'Not said') + '</td><td><b>' + (esc(r[2]) || 'Not said') + '</b></td></tr>'; }).join('') : '<tr><td colspan="3">Nothing you read on it changed.</td></tr>') + '</tbody></table>';
    }).join('') + '</div><p class="pt-none">Only the newest version can be accepted.</p></details>';
  }
  function answersHtml(q) {
    var a = (q.answers || []).filter(function (x) { return x && x.said; }), ST = { open: 'Sent to us.', taken: 'We have it.', cannot: 'We can\u2019t do this one as quoted.', seen: 'We read it.', replaced: 'A later answer or version took its place.' }; if (!a.length) return '';
    return '<details class="lp-more" id="qp-said"><summary><h3>What you told us</h3></summary><ul class="qp-hist">' + a.map(function (x) { var r = REASON[x.reason]; return '<li><b>' + (x.said === 'yes' ? 'Accepted' : 'Not this time') + (x.trailer ? ', ' + esc(low(x.trailer)) : '') + '</b> <span class="lp-src">' + esc(L.at(x.at)) + '</span><span>' + [r ? r + '.' : '', x.note ? '\u201c' + esc(x.note) + '\u201d' : '', ST[x.state] || '', x.reply ? 'EFG: ' + esc(x.reply) : ''].filter(Boolean).join(' ') + '</span></li>'; }).join('') + '</ul></details>';
  }
  function pairHtml(q, y, day) {      // two quotes for one load, side by side: only what differs
    var two = [q, y].sort(function (a, b) { return String(a.quote) < String(b.quote) ? -1 : 1; }), fs = facts(two[0]).concat(facts(two[1])).map(function (r) { return r[0]; }).filter(function (k, i, a) { return a.indexOf(k) === i; }); function of(a, k) { return (facts(a).filter(function (r) { return r[0] === k; })[0] || [])[1] || 'Not said'; }
    return '<section class="pt-sec" aria-labelledby="qp-h-two"><h3 id="qp-h-two">Two ways to ship it</h3><div class="qp-two">' + two.map(function (a) { var me = a === q;
      return '<div' + (me ? ' data-me' : '') + '><p class="qp-tw">' + esc(name(a)) + (me ? ', this one' : '') + '</p><p class="qp-fig">' + (money(a.total_cents) || 'No rate') + '</p><dl>' + fs.filter(function (k) { return of(two[0], k) !== of(two[1], k); }).map(function (k) { return '<div><dt>' + k + '</dt><dd>' + esc(of(a, k)) + '</dd></div>'; }).join('') + (a.valid_until ? '<div><dt>Good through</dt><dd>' + esc(long(a.valid_until)) + '</dd></div>' : '') + '</dl>' + (me ? '' : canTake(a, day) ? '<a class="btn line" href="#/quotes/' + encodeURIComponent(a.quote) + '">Open this one</a>' : chip(a, day)) + '</div>'; }).join('') + '</div></section>';
  }
  function dealHtml(q) {      // what the load is, what the rate holds, what could come on top
    var ex = extras(q); return '<div class="qp-cols2"><section aria-labelledby="qp-h-what"><h3 id="qp-h-what">Load details</h3><div class="pt-spec qv-spec">' + rows(facts(q)) + '</div></section>' + (bare(q) ? '' : '<section aria-labelledby="qp-h-in"><h3 id="qp-h-in">What the rate includes</h3><div class="pt-spec">' + rows(terms(q)) + '</div><h3 id="qp-h-out">Not included, only if it happens</h3><div class="pt-spec" id="qp-out">' + rows(ex) + '</div></section>') + '</div>' + (bare(q) ? '' : '<p class="qp-fine">Changes to dates, weight, dimensions or stops require a requote.</p>');
  }
  function by(q) { return q.ask ? (q.made_on ? 'Requested ' + fd(q.made_on) : '') : (q.mail || q.mailed_on ? 'Sent by email by Luke Reiter' : 'Sent by Luke Reiter') + (q.made_on ? ', ' + fd(q.made_on) : ''); }
  function page(q, x) {
    var s = state(q, x.day), ended = s.g !== 'open' || q.mail;
    return '<div class="pt-card pt-wide qv qp-one">' + (x.back ? '<a class="more pt-back" href="' + esc(x.back[0]) + '">' + esc(x.back[1]) + '</a>' : '') + '<div class="pt-lh"><div><h2 data-focus tabindex="-1">' + lane(q) + '</h2><p class="pt-refs"><span class="pt-ref">' + esc(name(q)) + (q.version > 1 ? ', updated' : '') + '</span><span class="qp-by">' + esc(by(q)) + '</span></p></div>' + chip(q, x.day) + '</div>' +
      '<div class="qp-do">' + rateHtml(q, x, s) + '</div>' + (x.who || '') + (x.pair ? pairHtml(q, x.pair, x.day) : '') + dealHtml(q) + '<div class="qp-folds">' + versionsHtml(q) + answersHtml(q) + '</div>' +
      '<p class="qp-end">' + (x.print && rated(q) ? way(x.print, '', 'Print or save a copy', 'data-print') : '') + (x.again !== false && ended && !q.pair_taken && q.stands !== 'refused' && s.n !== 'Expired' ? '<button class="pt-linkbtn" id="qv-again" data-again type="button">Ask again</button>' : '') + '</p></div>';
  }

  /* ---------------------------------------------------------------- one page for their files, with the rows and the order of our own quote paper. x: {day, me, tel, mail, sample} */
  function paper(q, x) {
    var s = state(q, x.day), yes = s.n === 'Accepted' || s.n === 'Details needed' || s.n === 'Booked', all = priced(q), t = took(q), shown = all && yes && t ? all.filter(function (r) { return r.trailer === t; }) : all, logo = $('.ab-logo svg'), open = canTake(q, x.day);
    function full(d) { return d ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' }) : ''; }
    function table(a) { return '<dl>' + a.filter(function (r) { return r[1]; }).map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>'; }
    var fs = facts(q).filter(function (r) { return !/^(Pickup|Delivery)$/.test(r[0]); }), a = said(q, 'yes');
    return '<div class="qs"><div class="qs-band">' + (logo ? logo.outerHTML : '<b>Engineered Freight Group</b>') + '</div><div class="qs-h"><h3>' + (yes ? 'Quote accepted' : 'Freight quote') + '</h3><span>' + esc([name(q).replace(/^Quote /, ''), full(q.made_on)].filter(Boolean).join(', ')) + '</span></div>' +
      '<div class="qs-lane"><div><span>Pickup</span><b>' + esc(q.pickup) + '</b>' + esc(full(q.pickup_on)) + '</div><div><span>Delivery</span><b>' + esc(q.delivery) + '</b>' + esc(full(q.delivery_on)) + '</div></div>' + table([['Company', x.me.company], ['Contact', [x.me.name, x.me.email].filter(Boolean).join(', ')]]) +
      '<h4>' + (yes ? 'Accepted rate' : 'Rate') + '</h4><dl class="qs-r">' + (shown || [{ trailer: trailer(q) || 'This load', total_cents: q.total_cents }]).map(function (r) { return '<div><dt>' + esc(r.trailer) + esc(each(q)) + '</dt><dd>' + (money(r.total_cents) || '<small>' + (yes && !(all && !t) ? FINAL : all ? NONE : 'The rate is in our email to you.') + '</small>') + '</dd></div>'; }).join('') + '</dl>' + (a && L.at(a.at) ? table([['Accepted on', L.at(a.at)]]) : '') +
      '<h4>Load details</h4>' + table(fs) + '<h4>Terms</h4>' + table(terms(q).concat([['Rate validity', q.valid_until && !yes ? (q.standard_day ? '5 business days, through ' : (q.stands === 'open' && !q.pair_taken && !past(q, x.day) ? 'Through ' : 'Was good through ')) + full(q.valid_until) : '']], extras(q), bare(q) ? [] : [['Requote', 'Changes to dates, weight, dimensions or stops require a requote']])) +
      '<p class="qs-st">' + esc(open ? 'To accept, use the button on this quote ' + (x.at || 'in the portal') + ', or answer the quote email. ' + NOT_YET : s.say || NOT_YET) + '</p><div class="qs-f"><span><b>Luke Reiter</b>, Engineered Freight Group</span><span>' + esc(x.tel) + '</span><span>efg-usa.com</span></div>' + (x.sample ? '<p class="qs-s">Sample, not a real quote. The rate is made up.</p>' : '') + '</div>';
  }

  /* ---------------------------------------------------------------- the answers to one quote. acts(c, q, day) binds the buttons that page() drew.
   *   c.view, c.live()   where, and whether it still stands there.      c.keys   an empty object that lives as long as the page.      c.me()   {name, company}
   *   c.say(words), c.ask(words)   promises of the office's answers.      c.fresh()   what was read before is old now
   *   c.told(text, sure)   draw it anew and say this.      c.asked(answer, live)   an updated rate was asked for.      c.again(q, fields)   the request form, filled in
   *   c.stop(why)   true when the page itself deals with that answer (a code is needed).      c.asks(name)   the page does not know who presses, so the confirm step asks for the name and it goes along as words */
  /* The same words sent again after a fault carry the same key: the office takes them once. */
  function acts(c, q, day) {
    var view = c.view, live = c.live, keys = c.keys, sure = $('#qv-sure', view), go = $('.qv-go', view), list_ = $('.qp-rates', view), out = $('.qp-do .lp-say', view);
    function shut(b) { sure.hidden = true; sure.textContent = ''; if (go) go.hidden = false; if (list_) list_.classList.remove('wait'); b.focus(); }
    function panel(b, html) { out.textContent = ''; if (go) go.hidden = true; if (list_) list_.classList.add('wait'); sure.innerHTML = html + '<p class="err" role="alert" hidden></p>'; sure.hidden = false; $('h3', sure).focus({ preventScroll: true }); try { sure.scrollIntoView({ block: 'nearest' }); } catch (e) { /* old browser */ } $('#qv-no', sure).addEventListener('click', function () { shut(b); }); }
    function answer(b, w, thanks) {
      var e = $('.err', sure), was = b.textContent; b.disabled = true; b.textContent = 'Sending\u2026'; e.hidden = true;
      c.say(keyed(w)).then(function (r) { return r && r.ok ? '' : r && WHY[r.why] ? r.why : 'shape'; }, function () { return 'fault'; }).then(function (bad) {
        if (bad !== 'fault') done(w); c.fresh(); if (!live()) return; if (bad && c.stop && c.stop(bad)) return;
        if (/^(fault|long|busy|off|which)$/.test(bad)) { b.disabled = false; b.textContent = was; e.textContent = bad === 'fault' ? FAULT : WHY[bad]; e.hidden = false; return; }
        c.told(bad ? WHY[bad] : thanks, !bad && w.said === 'yes' ? 'We have your acceptance. ' + NOT_YET : '');      // it is drawn again from what the office says now, also when the quote moved in between
      });
    }
    function accept(b, r) {
      var me = c.me(), t = r ? r.trailer : trailer(q), cents = r ? r.total_cents : q.total_cents, w = { quote: q.quote, version: q.version, said: 'yes' }; if (r) w.rate = r.pos;
      panel(b, '<h3 tabindex="-1">Accept ' + (money(cents) || 'this quote') + each(q) + '?</h3><p>' + esc([t, (q.pickup || '') + ' to ' + (q.delivery || ''), q.pickup_on ? 'pickup ' + long(q.pickup_on) : ''].filter(Boolean).join(', ')) + '.</p>' + (c.asks ? '<div class="msgf qp-name"><div class="fld"><label for="qv-name">Your name</label><input id="qv-name" type="text" autocomplete="name" autocapitalize="words" maxlength="80" value="' + esc(me.name || '') + '"></div></div>' : me.name ? '<p>Accepting as <b>' + esc(me.name) + '</b>' + (me.company ? ', ' + esc(me.company) : '') + '.</p>' : '') + '<p><b>' + NOT_YET + '</b>' + (c.closes && c.closes.length ? ' ' + esc(c.closes.map(name).join(', ')) + ' for the same load then closes.' : '') + '</p><div class="lp-two"><button class="btn" id="qv-send" type="button">Yes, accept this quote</button><button class="btn line" id="qv-no" type="button">Go back</button></div>');
      $('#qv-send', sure).addEventListener('click', function () { var n = $('#qv-name', sure); if (n) { n = trim(n.value).replace(/\s+/g, ' '); if (!n) { var e = $('.err', sure); e.textContent = 'Add your name.'; e.hidden = false; $('#qv-name', sure).focus(); return; } w.note = 'Accepted by ' + n + '.'; c.asks(n); } answer(this, w, 'Quote accepted.'); });
    }
    function keyed(w) { var t = JSON.stringify(w), o_ = {}, k; keys[t] = keys[t] || key(); for (k in w) o_[k] = w[k]; o_.key = keys[t]; return o_; }
    function done(w) { delete keys[JSON.stringify(w)]; }
    var y = $('#qv-yes', view), n = $('#qv-pass', view), f = $('#qp-ask', view); if (y) y.addEventListener('click', function () { accept(y, null); });
    $$('[data-rate]', view).forEach(function (b) { b.addEventListener('click', function () { accept(b, rates(q).filter(function (r) { return String(r.pos) === b.getAttribute('data-rate'); })[0]); }); });
    if (n) n.addEventListener('click', function () {
      panel(n, '<h3 tabindex="-1">Not this time</h3><p>If you like, tell us why.</p><div class="qp-why" role="group" aria-label="Why, optional">' + ['price', 'timing', 'covered'].map(function (r) { return '<button type="button" data-r="' + r + '" aria-pressed="false">' + REASON[r] + '</button>'; }).join('') + '</div><div class="lp-two"><button class="btn" id="qv-send" type="button">Send</button><button class="btn line" id="qv-no" type="button">Go back</button></div>');
      $$('.qp-why button', sure).forEach(function (x) { x.addEventListener('click', function () { var was = x.getAttribute('aria-pressed') === 'true'; $$('.qp-why button', sure).forEach(function (z) { z.setAttribute('aria-pressed', z === x && !was ? 'true' : 'false'); }); }); });
      $('#qv-send', sure).addEventListener('click', function () { var r = $('.qp-why [aria-pressed=true]', sure), k = r ? r.getAttribute('data-r') : '', w = { quote: q.quote, version: q.version, said: 'no', reason: k === 'price' || k === 'timing' ? k : 'other' }; if (k === 'covered') w.note = COVERED; answer(this, w, 'Thank you for telling us.'); });
    });
    $$('[data-again]', view).forEach(function (b) { b.addEventListener('click', function () { c.again(q, reuse(q)); }); });
    if (f) f.addEventListener('submit', function (e) {
      e.preventDefault(); var i = $('#qp-on', f), er = $('.err', f), b = $('[type=submit]', f), w = { kind: 'update', quote: q.quote, version: q.version };
      function bad(t) { er.textContent = t; er.hidden = false; if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
      er.hidden = true; if (i) { i.removeAttribute('aria-invalid'); if (!i.value || i.value < L.today()) { bad('Pick today or a later day.'); return; } w.on = i.value; }
      b.disabled = true; c.ask(keyed(w)).then(function (r) {
        done(w); if (r && r.ok) { c.asked(r, live); return; }
        b.disabled = false; if (!live() || r && c.stop && c.stop(r.why)) return; if (r && r.why === 'date') bad(WHY.date); else if (r && r.why === 'busy') bad(WHY.busy); else { var f_ = reuse(q); f_.pickup_date = w.on || q.pickup_on; c.again(q, f_); }      // the door does not take it like this: the form does
      }, function () { b.disabled = false; if (live()) { er.textContent = FAULT; er.hidden = false; } });
    });
  }

  /* ================================================================ make(o)
   *   o.app      the frame, set by the page once it is made.      o.view   where it draws
   *   o.source   { quotes({quote, find, before}), requests(), say(words), ask(words) }: promises of the office's own answers
   *   o.form(rush)         draws the request form.      o.off(parts)   the screens as they are without the office's quotes
   *   o.again(q, fields)   opens the form filled in from an old quote.
   *   o.drop()   forget what was carried from a load, a quote or a tool: the request that was started is opened instead.
   *   o.sent()   the requests sent from this device.      o.me()   {name, company, email}
   *   o.load(q) -> Promise<load|null>      o.showLoad(load, then)   the load this quote became, on the same address
   *   o.step     how many lines at first, 20 when not said
   *   o.sample   made-up data, and the page says so
   */
  function make(o) {
    var STEP = o.step || 20;
    var S = Object.create(o.source), view = o.view, on = null, gen = 0, first = null, asks = null, keys = {}, tell = null, keep = { q: '', f: 'all', lim: STEP, at: null };
    S.quotes = function (x) { return o.source.quotes(x).then(function (g) { if (g && Array.isArray(g.quotes)) settle(list(g.quotes), list(g.quotes)); return g; }); };
    function list(a) { return (Array.isArray(a) ? a : []).filter(function (x) { return x && typeof x === 'object' && x.quote; }); }
    function dayOf(g) { return g && g.day || L.today(); }
    function cached(was, ask) {      // one answer is used for a minute. A fault is never kept
      if (was && Date.now() - was.at < 60000) return was;
      var mine = { at: Date.now(), p: null }; mine.p = ask().catch(function (e) { mine.at = 0; throw e; }); return mine;
    }
    /* The newest quotes. {on: false} when they are switched off. */
    function load_() { var my = gen; first = cached(first, function () { return S.quotes({}); }); return first.p.then(function (g) { if (my === gen) on = !!(g && g.on === true && Array.isArray(g.quotes)); return g; }); }
    function requests() { asks = cached(asks, function () { return S.requests(); }); return asks.p.then(function (g) { return g && g.on === true && Array.isArray(g.requests) ? g.requests.filter(function (r) { return r && r.state && r.ref; }) : []; }); }
    function fresh() { first = asks = null; }
    function forget() { gen++; fresh(); on = null; keys = {}; away = {}; typed = {}; gave = {}; tries = []; tell = null; keep = { q: '', f: 'all', lim: STEP, at: null }; }
    function wait() { var live = o.app.now(); view.setAttribute('aria-busy', 'true'); setTimeout(function () { if (live() && view.getAttribute('aria-busy')) view.innerHTML = '<p class="ap-wait" role="status">Getting your quotes.</p>'; }, 400); return live; }
    /* tell {at, text, sure}: one line about what was just sent, for the address it belongs to and no other. sure: the same, for when that page cannot be read. */
    window.addEventListener('hashchange', function () { if (tell && tell.at !== location.hash) tell = null; });
    function told() { return tell && tell.at === location.hash ? tell : null; }
    function spoke() { var n = $('.lp-say', view), t = (told() || {}).text; tell = null; if (n && t) { n.textContent = t; n.focus({ preventScroll: true }); o.app.say(t); } }
    var LOST = 'Something went wrong on the way to our office. Try again in a minute. Each quote is also in our email to you.';
    function lost(t) {
      var w = told();
      o.app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">' + t + '</h2></div><section class="ap-p ap-note">' + (w ? '<p id="qp-sure"><b>' + esc(w.sure || w.text) + '</b></p><p>We could not get the page again. Try again in a minute.</p>' : '<p>' + LOST + '</p>') + '<div class="lp-two"><button class="btn line" id="qp-retry" type="button">Try again</button><a class="btn line" href="#/quotes/new">Get a quote</a></div></section>', 'quotes', 'Quotes');
      $('#qp-retry', view).addEventListener('click', function () { fresh(); o.app.route(); });
    }

    /* ---- the three things a history is made of, in one shape */
    function mailed(g) {
      return (g && g.mail_history === true && Array.isArray(g.mailed) ? g.mailed : []).filter(function (m) { return m && (m.pickup || m.delivery || m.quote); }).map(function (m) {
        var t = [m.quote, m.version, m.sent_on, m.pickup, m.delivery, m.trailer].join('|'), a = 5381, i; for (i = 0; i < t.length; i++) a = (a * 33 ^ t.charCodeAt(i)) >>> 0;
        var q = { mail: true, id: 'mail-' + a.toString(36), made_on: m.sent_on, stands: m.state === 'waiting' ? 'open' : m.state === 'no_answer' ? 'expired' : m.state || 'unknown' }, k; for (k in m) if (!(k in q)) q[k] = m[k]; return q;
      });
    }
    function asked(r) { return { ask: true, id: r.ref, href: r.href, quote: '', made_on: r.at ? L.dayIso(r.at) : '', at: r.at, stands: r.state === 'closed' ? 'closed' : r.state === 'answered' ? 'unknown' : 'requested', next_by: r.next_by, pickup: r.pickup, delivery: r.delivery, pickup_on: r.pickup_on, trailer: /^(Not sure|Other)/.test(r.trailer || '') ? '' : r.trailer, trucks: r.trucks, freight: r.freight }; }
    /* The requests: the office's own, and those sent from this device that it does not name. One that has its quote is not said twice. */
    function wanted(rs, qs, g) {
      var mine = o.sent().filter(function (r) { return r.kind !== 'note'; }), wait_ = window.EFGFront ? window.EFGFront.sent.waiting(g) : [], had = {};
      var out = rs.filter(function (r) { return r.state !== 'answered' || !r.quote; }).map(function (r) {
        var d = mine.filter(function (m) { return !had[m.id] && (m.ref ? m.ref === r.ref : plain(m.pickup) === plain(r.pickup) && plain(m.delivery) === plain(r.delivery) && r.at && Math.abs(Date.parse(r.at) - m.at) < 36e5); })[0]; if (d) { had[d.id] = 1; r.href = 'sent/' + encodeURIComponent(d.id); } return asked(r);
      });
      mine.forEach(function (m) { if (had[m.id] || m.quote || rs.some(function (r) { return m.ref && r.ref === m.ref; }) || !wait_.some(function (w) { return w.id === m.id; })) return; out.push(asked({ ref: 'sent', href: 'sent/' + encodeURIComponent(m.id), at: new Date(m.at).toISOString(), state: 'sent', pickup: m.pickup, delivery: m.delivery, pickup_on: m.day, trailer: m.trailer, trucks: m.trucks })); });
      return out;
    }
    function newest(a, b) { var x = String(a.at || a.made_on || ''), y = String(b.at || b.made_on || ''); if (x.slice(0, 10) !== y.slice(0, 10)) return x < y ? 1 : -1; return (b.ask ? 1 : 0) - (a.ask ? 1 : 0) || String(b.quote || '').localeCompare(String(a.quote || ''), 'en', { numeric: true }); }

    /* ---------------------------------------------------------------- the history. The office gives 20 at a time; what came by email and what was asked stands between them by its day */
    /* A request that was started and not sent, or sent without an answer: one line over the history leads back to it. */
    function half() {
      var w = window.EFGMore && window.EFGMore.waiting && window.EFGMore.waiting(); if (!w) return '';
      return '<p class="qp-half">' + (w.tried ? 'We can\u2019t tell if your last request came in' : 'You started a request') + (w.route ? ': ' + esc(w.route) : '') + '. <a href="#/quotes/new" data-n="' + w.n + '">Open it</a></p>';
    }
    var FILTER = [['all', 'All'], ['open', 'Open'], ['booked', 'Booked'], ['closed', 'Closed']];
    function history(plainForm) {
      var live = plainForm && on === null ? o.app.now() : wait(), heard = load_();
      if (plainForm && on === null) { view.setAttribute('aria-busy', 'true'); heard = Promise.race([heard, new Promise(function (r) { setTimeout(r, 1500); })]); }      // an office that is slow or off: the form does not wait for it
      heard.then(function (g) {
        if (!live()) return; if (!on || !g) { o.off(['quotes', plainForm ? '' : 'all']); return; }
        return requests().catch(function () { return null; }).then(function (rs) {
          if (!live()) return; var day = dayOf(g), post = mailed(g), want = wanted(rs || [], list(g.quotes), g), some = list(g.quotes).length || post.length || want.length;
          if (!some && plainForm && rs) { o.form(false); return; }      // nothing yet: the first thing to see is the form
          o.app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Quotes</h2><a class="btn" href="#/quotes/new">New quote request</a></div><p class="lp-say" role="status" tabindex="-1"></p>' + half() + '<section class="ap-p qp" aria-labelledby="qp-h"><h3 id="qp-h">Quote history</h3>' + (g.mail_history === true ? '<p class="qp-in">This includes the quotes we sent you by email.</p>' : '') +
            '<div class="qp-find"><div class="msgf"><div class="fld"><label for="qp-q">Search by town, quote number or freight</label><input id="qp-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="' + esc(keep.q) + '"></div></div><div class="qp-f" role="group" aria-label="Show quotes">' + FILTER.map(function (f) { return '<button type="button" data-f="' + f[0] + '" aria-pressed="false">' + f[1] + '</button>'; }).join('') + '</div></div>' +
            (rs ? '' : '<p class="ap-behind">We could not get your open requests just now, so one may be missing here.</p>') + '<p class="pt-count" id="qp-count" role="status"></p><div id="qp-list"></div></section>', 'quotes', 'Quotes', !!keep.at);
          var h_ = $('.qp-half a', view); if (h_) h_.addEventListener('click', function () { if (o.drop) o.drop(); window.EFGMore.open(+h_.getAttribute('data-n')); });
          var input = $('#qp-q', view), box = $('#qp-list', view), pages = null, of = null, asking = null, more = false, turn = 0, timer = 0, busy = false;      // of: the words these pages were found with. asking: the words that are being looked for
          function all() {
            var t = trim(keep.q), low_ = more && pages.length ? pages[pages.length - 1].made_on || '' : '', had = {}; pages.forEach(function (q) { had[q.quote] = 1; });
            return pages.concat(post.filter(function (q) { return !(q.quote && had[q.quote]) && finds(q, t); }), want.filter(function (q) { return finds(q, t); })).filter(function (q) { return keep.f === 'all' || state(q, day).g === keep.f; }).filter(function (q) { return !low_ || q.made_on >= low_; }).sort(newest);      // while the office holds older ones, nothing older than its last one stands here yet
          }
          function pressed() { $$('.qp-f button', view).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === keep.f ? 'true' : 'false'); }); }
          function paint(at) {
            var a = all(), some_ = a.slice(0, keep.lim), n = some_.length, rest = more || a.length > n, t = trim(keep.q), f = (FILTER.filter(function (x) { return x[0] === keep.f; })[0] || FILTER[0])[1].toLowerCase(); f = keep.f === 'all' ? '' : f + ' ';
            box.removeAttribute('aria-busy'); pressed();
            $('#qp-count', view).textContent = !n ? '' : (rest ? 'The newest ' + n + ' ' + f + 'quotes' : n + ' ' + f + (n === 1 ? 'quote' : 'quotes')) + (t ? ' for \u201c' + t + '\u201d' : '') + '.' + (o.sample ? ' Made-up rates.' : '');
            box.innerHTML = (n ? '<div class="qp-cols" aria-hidden="true"><span>Lane</span><span>Trailer</span><span>Date</span><span>Status</span><span class="r">Rate</span></div><ul class="pt-loads">' + some_.map(function (q) { return row(q, day); }).join('') + '</ul>' :
              '<div class="ap-miss"><p>' + (t ? 'No ' + f + 'quote matches \u201c' + esc(t) + '\u201d. Try one town, or the number.' : keep.f === 'all' ? 'No quotes yet. Each one we send you shows here.' : 'No ' + f + 'quotes right now.') + '</p>' + (t || keep.f !== 'all' ? '<button class="btn line" id="qp-clear" type="button">Show all quotes</button>' : '') + '</div>') +
              (rest ? '<p class="qp-older"><button class="btn line" id="qp-older" type="button">Show older quotes</button></p>' : g.mail_more === true && post.length ? '<p class="pt-none">The oldest emailed quotes are not listed here. They are in your email.</p>' : '');
            var b = $('#qp-older', view), c = $('#qp-clear', view);
            if (b) b.addEventListener('click', function () { b.disabled = true; b.textContent = 'Getting older quotes\u2026'; keep.lim = n + STEP; show(n); });
            if (c) c.addEventListener('click', function () { keep.q = ''; keep.f = 'all'; keep.lim = STEP; input.value = ''; start(); input.focus(); });
            if (at != null) { var r = $$('.qp-r', box)[at]; if (r) r.focus(); }
          }
          /* Goes on asking for older ones until the page is full: a filter must not say "none" while there are more to look through. */
          function fill(at) {
            var my = ++turn, round = 0, t = clean(keep.q); busy = true; box.setAttribute('aria-busy', 'true');
            (function next() {
              if (!more || all().length >= keep.lim || round++ > 24) { busy = false; paint(at); return; }
              S.quotes(t ? { find: t, before: pages[pages.length - 1].quote } : { before: pages[pages.length - 1].quote }).then(function (x) { if (!live() || my !== turn) return; if (!add(x)) more = false; next(); }).catch(function () { if (live() && my === turn) down(); });
            })();
          }
          function add(x) { var was = pages.length; list(x && x.quotes).forEach(function (q) { if (!pages.some(function (p) { return String(p.quote) === String(q.quote); })) pages.push(q); }); settle(pages, pages.concat(list(g.quotes))); more = !!(x && x.more === true && pages.length > was); return pages.length > was; }
          function down() { of = asking = null; box.removeAttribute('aria-busy'); $('#qp-count', view).textContent = ''; box.innerHTML = '<div class="ap-miss"><p>' + LOST + '</p><button class="btn line" id="qp-retry" type="button">Try again</button></div>'; $('#qp-retry', view).addEventListener('click', function () { start(); }); }
          function start(then) {
            var my = ++turn, t = clean(keep.q); clearTimeout(timer); asking = t; box.setAttribute('aria-busy', 'true'); (t ? S.quotes({ find: t }) : load_()).then(function (x) { if (!live() || my !== turn) return; pages = []; of = t; asking = null; add(x); fill(); if (then) then(); }).catch(function () { if (live() && my === turn) down(); });
          }
          /* A filter, or more of them: on the pages that belong to the words in the box. When those are still on their way, the filter is used as they come in. */
          function show(at) { var t = clean(keep.q); if (asking === t) return; if (of !== t) { keep.lim = STEP; start(); } else fill(at); }
          input.addEventListener('input', function () { turn++; asking = of = null; box.setAttribute('aria-busy', 'true'); keep.q = input.value; keep.lim = STEP; clearTimeout(timer); timer = setTimeout(start, 250); });
          $('.qp-f', view).addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; keep.f = b.getAttribute('data-f'); keep.lim = STEP; pressed(); show(); });
          box.addEventListener('click', function (e) { var a = e.target.closest('.qp-r'); if (a) keep.at = { y: window.pageYOffset, href: a.getAttribute('href') }; });
          start(function () { spoke(); if (!keep.at) return; var at = keep.at, tries = 0; keep.at = null; (function back() { if (!live()) return; if (busy && tries++ < 40) { setTimeout(back, 50); return; } var r = $$('.qp-r', box).filter(function (x) { return x.getAttribute('href') === at.href; })[0]; if (r) r.focus({ preventScroll: true }); window.scrollTo({ top: at.y, behavior: 'instant' }); })(); });      // back from a quote: the same place in the list
        });
      }).catch(function () { if (live()) { if (on) lost('We can\u2019t show your quotes right now'); else o.off(['quotes', plainForm ? '' : 'all']); } });      // never heard that they are on: as if they were off
    }

    /* ---------------------------------------------------------------- one quote */
    /* The other way asked for the same load. The office can name it (pair: [5102]). Without that: another open quote for the same lane and freight, made within three days, with another trailer or another day. */
    function pairOf(q, qs, day) {
      var p = Array.isArray(q.pair) ? q.pair.map(String) : null; function same(x) { return [x.pickup, x.delivery, x.freight, x.weight_lb].map(plain).join('|'); }
      return qs.filter(function (x) { if (String(x.quote) === String(q.quote)) return false; if (p) return p.indexOf(String(x.quote)) >= 0;
        return canTake(q, day) && canTake(x, day) && !rates(q) && !rates(x) && q.pickup && same(x) === same(q) && x.made_on && q.made_on && Math.abs(left(x.made_on, q.made_on)) <= 3 && (plain(x.trailer) !== plain(q.trailer) || x.pickup_on !== q.pickup_on); })[0] || null;
    }
    function find(id, parts, then) {
      var live = wait();
      load_().then(function (g) {
        if (!live()) return; if (!on) { if (told()) throw new Error('gone'); o.off(parts); return; }
        var list_ = /^mail-/.test(id) ? Promise.resolve(mailed(g)) : /^W-/.test(id) ? requests().then(function (rs) { return rs.map(asked); }) : S.quotes({ quote: id }).then(function (x) { return list(x && x.quotes).filter(function (q) { return String(q.quote) === id; }); });
        return list_.then(function (a) {
          if (!live()) return; var q = a.filter(function (x) { return !x.id || x.id === id; })[0];
          if (!q && told()) throw new Error('gone'); if (!q) { o.app.mount('<div class="pt-card pt-wide"><a class="more pt-back" href="#/quotes">Quotes</a><h2 data-focus tabindex="-1">We can\u2019t find that quote here</h2><p class="pt-lede">The link may be old or cut short. The quote is in our email to you, and you can accept it by answering that email.</p><div class="lp-two"><a class="btn line" href="#/quotes">Your quotes</a><a class="btn line" href="#/messages">Send a message</a></div></div>', 'quotes', 'Quote not found'); return; }
          settle([q], list(g.quotes)); then(q, list(g.quotes), dayOf(g), live);
        });
      }).catch(function () { if (live()) { if (on || told()) lost('We can\u2019t show this quote right now'); else o.off(parts); } });
    }
    function at_(q) { return '#/quotes/' + encodeURIComponent(q.id || q.quote); }
    function askAt(q, day) { var n = state(q, day).n; return o.write && (n === 'Accepted' || n === 'Details needed') ? at_(q) + '/details' : '#/messages/' + (q.quote ? 'quote-' + encodeURIComponent(q.quote) : ''); }
    function owe(q, on_) { if (window.EFGFront) window.EFGFront.sent.owe(q.quote, on_); }      // accepted here, and the shipment details are not sent yet
    function told_(q) { return sentDetails(q, (o.sent ? o.sent() : []).map(function (r) { return r.words; })); }
    /* #/quotes/5101/details: the boxes for an accepted load. It opens by itself after Accept, and the quote leads here until they are sent. */
    function details_(id, parts) {
      find(id, parts, function (q, qs, day, live) {
        if (!/^(Accepted|Details needed)$/.test(state(q, day).n) || !o.write) { location.replace(at_(q)); return; }
        var d = details(q, 3400), quiet = !!told(); o.app.mount('<div class="pt-card pt-wide"><a class="more pt-back" href="' + at_(q) + '">Your ' + esc(low(name(q))) + '</a><h2 data-focus tabindex="-1">Shipment details</h2><p class="pt-lede">' + (told_(q) ? 'You sent these. Fill them in again to change them.' : 'Quote accepted. We need these to run your shipment. ' + (q.have ? 'What we have already is filled in. ' : '') + NOT_YET) + '</p><p class="lp-say" role="status" tabindex="-1"></p>' + d.html + '</div>', 'quotes', 'Shipment details', quiet); spoke();
        d.bind($('[data-details]', view), function (w) { return w.reduce(function (p, t) { return p.then(function (ok) { return ok && o.write({ about: name(q), text: t }).catch(function () { return false; }); }); }, Promise.resolve(true)).then(function (ok) { if (!ok) return 'That did not go through. What you typed is still here. Press it again.'; if (o.kept) o.kept(name(q), w); owe(q, false); fresh(); if (live()) { tell = { at: at_(q), text: o.sample ? 'This is the sample, so nothing was sent. On your own portal, Luke has them now.' : 'Sent. Luke has your shipment details.', sure: true }; location.hash = at_(q); } return ''; }); });
      });
    }
    function one(id, parts) {
      find(id, parts, function (q, qs, day, live) {
        function draw() {
          if (!live()) return; var quiet = !!told();
          o.app.mount(page(q, { day: day, back: ['#/quotes', 'Quotes'], me: o.me(), sample: o.sample, pair: pairOf(q, qs, day), ask: askAt(q, day), gave: told_(q), told: quiet, print: at_(q) + '/print', who: window.EFGApp.who('', '') }), 'quotes', name(q), quiet); bind(q, day, parts, qs); spoke();
        }
        if (q.stands !== 'won' || !o.load) { draw(); return; }
        o.load(q, qs).catch(function () { return null; }).then(function (l) {      // booked: the same address is the load now, and later its papers
          if (!live()) return; if (!l) { draw(); $('.qv-go', view).insertAdjacentHTML('afterbegin', '<a class="btn" href="#/loads">See it under Loads</a>'); return; }
          o.showLoad(l, function () {
            var b = $('.pt-back', view), c = $('.pt-card', view); if (b) { b.href = '#/quotes'; b.textContent = 'Quotes'; } if (!c || $('#qp-was', c)) return;
            c.insertAdjacentHTML('beforeend', '<section class="pt-sec"><details class="lp-more" id="qp-was"><summary><h3>Your ' + esc(low(name(q))) + (money(q.total_cents) ? ', ' + money(q.total_cents) : '') + '</h3></summary>' + dealHtml(q) + (rated(q) ? '<p class="qp-end"><a href="' + at_(q) + '/print">Print or save a copy</a></p>' : '') + '</details></section>');
          });
        });
      });
    }

    function bind(q, day, parts, qs) {
      var live = o.app.now();
      acts({ view: view, live: live, keys: keys, me: o.me, say: S.say, ask: S.ask, fresh: fresh, again: o.again, closes: qs.filter(function (x) { return canTake(x, day) && twoWays(x, q); }),
        told: function (t, sure) { var to = sure && o.write ? at_(q) + '/details' : ''; if (to) owe(q, true); tell = { at: to || location.hash, text: to ? '' : t, sure: sure }; o.app.next(); if (to) location.hash = to; else one(String(q.quote), parts); },
        asked: function (r, on_) { fresh(); tell = { at: '#/quotes/all', text: r.same ? 'You asked for this already' + (r.pickup_on ? ', for pickup ' + fd(r.pickup_on) : '') + '. We have it, and nothing new was sent.' : o.sample ? 'This is the sample, so nothing was sent. Your sample rate is below.' : 'We have your request. The updated rate shows here when Luke sends it.' }; keep = { q: '', f: 'all', lim: STEP, at: null }; if (on_()) location.hash = '#/quotes/all'; } }, q, day);
    }

    function print(id, parts) {
      find(id, parts, function (q, qs, day) {
        if (q.ask) { one(id, parts); return; }      // a request has no paper
        var t = $('.ab-tel'), tel = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent);
        o.app.mount('<div class="pp qp-print"><div class="pp-hide"><a class="more pt-back" href="' + at_(q) + '">Back to the quote</a><div class="ap-h"><h2 data-focus tabindex="-1">A copy for your files</h2><button class="btn" id="qp-pr" type="button">Print or save as PDF</button></div></div>' + paper(q, { day: day, me: o.me(), tel: tel ? tel[0] : '', sample: o.sample }) + '</div>', 'quotes', name(q) + ', a copy');
        $('#qp-pr', view).addEventListener('click', function () { var was = document.title; document.title = 'EFG ' + low(name(q)); window.print(); document.title = was; });
      });
    }

    /* ---------------------------------------------------------------- a request through the office's door, once
     * file(words) -> {how: 'in', ref}        the office has it.
     *                {how: 'no', why}        the office does not have it, for sure: the form may go the way it always went.
     *                {how: 'lost'}           nobody can say. It must not go another way. Pressed again, it carries the same key, so the office still takes it once.
     * What is on its way is kept by the page (o.tries), so the same request pressed again after a reload is still the same one: {t: what it says, at, key, w: the words as they went, had: what the office held before}. It goes away with a clear answer, and at sign-out. */
    var away = {}, tries = [];      // away: words that went the old way already, they stay on it
    function says(w) { return JSON.stringify([w.fields, w.stops && w.stops.length ? w.stops : 0]); }      // without the quote it came from: after a reload the form does not know that any more
    function trying() { var a = o.tries && o.tries(); return (a && a.length ? a : tries).filter(function (x) { return x && x.key && x.w; }); }
    function tried(w) { return w && trying().filter(function (x) { return x.t === says(w); })[0] || null; }
    function note(t, x, my) { if (my !== gen) return; tries = trying().filter(function (y) { return y.t !== t; }).concat(x || []).slice(-9); if (o.tries) o.tries(tries); }
    function file(w) {
      var my = gen, t = says(w), old = tried(w), x, had = old && old.had || null, k; if (away[t]) return Promise.resolve({ how: 'no', why: 'away' });
      function refs() { return S.requests().then(function (g) { return g && g.on === true && Array.isArray(g.requests) ? g.requests : null; }); }
      if (old) w = old.w; x = { key: old ? old.key : key() }; for (k in w) x[k] = w[k];
      function no(why) { away[t] = 1; note(t, null, my); return { how: 'no', why: why }; }
      function in_(ref) { note(t, null, my); asks = null; return { how: 'in', ref: ref || '' }; }
      function heard(r) {      // an answer without an ok comes from an office that has no such door yet
        if (r && r.ok) return in_(r.ref); if (r && r.ok === false) { if (r.why === 'off') { on = false; first = null; } return no(r.why || ''); } if (r && typeof r === 'object' && !('ok' in r)) return no('none'); throw new Error('no answer'); }
      return (old ? Promise.resolve() : refs().then(function (a) { had = a && a.map(function (r) { return r.ref; }); }, function () { /* the last look below then proves nothing */ })).then(function () {
        if (!old) note(t, { t: t, at: Date.now(), key: x.key, w: w, had: had }, my);
        return S.ask(x).then(heard).catch(function () {
          return S.ask(x).then(heard).catch(function (e) {
            if (e.said !== 403 || !had) return { how: 'lost' };      // cut off on the way: it may have come in
            return refs().then(function (a) {      // refused twice in plain words. Is it there all the same?
              if (!a) return { how: 'lost' }; var f = w.fields, hit = a.filter(function (r) { return had.indexOf(r.ref) < 0 && plain(r.pickup) === plain(f.pickup_city) && plain(r.delivery) === plain(f.delivery_city); })[0];
              return hit ? in_(hit.ref) : no('down');
            }, function () { return { how: 'lost' }; });
          });
        });
      });
    }

    /* #/quotes the history with the way to a new request, #/quotes/new the form, #/quotes/all the history, #/quotes/5101 one quote, #/quotes/5101/print its copy. What was taken along from a load, a quote or a tool goes to #/quotes/new. It never stands in the way of the history, where the word on an updated rate is said. */
    function route(parts) {
      var a = parts[1] || ''; try { a = decodeURIComponent(a); } catch (e) { /* as it stands */ }
      if (!/^$|^all$|^history$/.test(a) && !/^#\/quotes\/./.test(location.hash)) keep.at = null;
      if (parts[0] === 'quote' || a === 'new' || a === 'rush') o.form(a === 'rush'); else if (a === 'sent') o.off(parts);
      else if (!a || a === 'all' || a === 'history') { if (!a && on === false) { load_().then(function () { /* asked again for the next time */ }, function () { /* off */ }); o.form(false); } else history(!a); }
      else if (parts[2] === 'print') print(a, parts); else if (parts[2] === 'details') details_(a, parts); else one(a, parts);
    }
    return { route: route, load: load_, file: file, tried: function (w) { return !!tried(w); }, fresh: fresh, forget: forget, isOn: function () { return on === true; } };
  }

  window.EFGQuotes = { make: make, page: page, acts: acts, deal: dealHtml, name: name, why: WHY, paper: paper, state: state, money: money, reuse: reuse, extras: extras, trailer: trailer, rated: rated, key: key, details: details, sentDetails: sentDetails, settle: settle };
})();
