/* EFG Portal, the front: the quote request, what was sent and still waits, one quote, Messages, and the name we ask for once. Plain JavaScript, no libraries.
 *
 * The portal (portal.js, real loads) and the sample (portal-sample.js, made-up loads) both draw with this one file. It has no address of its own and asks nobody for anything:
 * the page hands in how a request or a message goes out (o.send, o.write) and this file calls it, once for each press.
 *
 * RULES IT KEEPS
 *   A rate is shown on one quote only, the one Luke typed for it, never in a list. A yes books nothing until EFG confirms, and the page says so before and after.
 *   What waits here is what the customer sent, and the page says so. It never says that we have started on it.
 * WHAT IS KEPT  A request that was sent, on this device, for the person and the company that sent it. At sign out the words, the name and the phone go; the towns, the trailer and the time stay for that person.
 *               When somebody else signs in, all of it goes. After 60 days it goes too. The sample keeps it in the page only.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, DAY = 864e5, KEEP = 60 * DAY, OPEN = 14 * DAY, AGAIN = DAY, MAX = 40, SENT = 'efg-sent:', OWED = 'efg-owed:';
  var PROMISE = 'The rate comes to your email. Contact Luke any time.';
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* When it was sent, in the customer's own time: "today 9:14 AM", "yesterday 4:02 PM", "Dec 22, 9:14 AM". */
  function when(ms) {
    var d = new Date(ms), t = (d.getHours() % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + ' ' + (d.getHours() < 12 ? 'AM' : 'PM'), n = Math.round((Date.parse(iso(new Date())) - Date.parse(iso(d))) / DAY);
    return (n === 0 ? 'today ' : n === 1 ? 'yesterday ' : L.fdate(iso(d)) + ', ') + t;
  }

  /* ================================================================ what was sent from here */
  var who = '', mem = null, owes = [];
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function all() {
    var a = mem || safe(function () { return JSON.parse(localStorage.getItem(SENT + who)); });
    return (Array.isArray(a) ? a : []).filter(function (r) { return r && r.id && Date.now() - r.at < KEEP; });
  }
  function put(a) { a = a.slice(0, MAX); if (mem) mem = a; else if (who) safe(function () { if (a.length) localStorage.setItem(SENT + who, JSON.stringify(a)); else localStorage.removeItem(SENT + who); }); }
  function owedKeys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(OWED) === 0; }); }) || []; }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(SENT) === 0; }); }) || []; }
  var sent = {
    inPage: function () { mem = mem || []; },
    owner: function (uid, co) { who = String(uid || '') + ':' + String(co || ''); keys().forEach(function (k) { if (k.indexOf(SENT + uid + ':') !== 0) safe(function () { localStorage.removeItem(k); }); }); owedKeys().forEach(function (k) { if (k !== OWED + who) safe(function () { localStorage.removeItem(k); }); }); owes = mem ? [] : safe(function () { return JSON.parse(localStorage.getItem(OWED + who)); }); if (!Array.isArray(owes)) owes = []; },
    /* Quotes accepted on this device whose shipment details were not sent yet: only their numbers. For an office that does not say what is missing (needs). */
    owe: function (n, on) { n = String(n); owes = owes.filter(function (x) { return x !== n; }).concat(on ? n : []).slice(-MAX); if (!mem && who) safe(function () { if (owes.length) localStorage.setItem(OWED + who, JSON.stringify(owes)); else localStorage.removeItem(OWED + who); }); },
    owed: function (n) { return owes.indexOf(String(n)) >= 0; },
    /* Signed out: the short line stays for this person, everything they typed goes. */
    out: function () { keys().forEach(function (k) { safe(function () { var a = JSON.parse(localStorage.getItem(k)); if (!Array.isArray(a)) { localStorage.removeItem(k); return; } a.forEach(function (r) { delete r.words; delete r.files; }); localStorage.setItem(k, JSON.stringify(a)); }); }); who = ''; owes = []; },
    all: all,
    one: function (id) { return all().filter(function (r) { return r.id === id; })[0] || null; },
    add: function (r) { put([r].concat(all().filter(function (x) { return x.id !== r.id; }))); return r; },
    drop: function (id) { put(all().filter(function (r) { return r.id !== id; })); },
    /* The same words sent within a day. */
    same: function (sig) { return all().filter(function (r) { return r.kind !== 'note' && r.sig === sig && Date.now() - r.at < AGAIN; })[0] || null; },
    /* The quotes that were there when it was sent. None of them can be its answer. */
    knew: function (id, q) { var r = sent.one(id); if (r && q && q.on === true && Array.isArray(q.quotes)) { r.knew = q.quotes.filter(Boolean).map(mark); put(all().map(function (x) { return x.id === id ? r : x; })); } },
    /* What still waits for a rate: sent in the last two weeks, and no quote has come since for the same two towns and the same trailer. */
    waiting: function (q) {
      var made = q && q.on === true && Array.isArray(q.quotes) ? q.quotes : []; if (q) shows = q.on === true;
      return all().filter(function (r) { return r.kind !== 'note' && !r.quote && Date.now() - r.at < OPEN && !made.some(function (x) { return x && answers(x, r); }); });
    }
  };
  var shows = false;      // the office shows quotes here. Until it does, a rate comes by email only and this page cannot know that it came
  function mark(x) { return x.quote + '/' + (x.version || 1); }
  function answers(x, r) {
    var t = [r.trailer, r.trailer2].concat(r.more || []).filter(function (v) { return v; }).map(plain), any = !t.length || !x.trailer || /^(Not sure|Other)/.test(r.trailer);
    return plain(x.pickup) === plain(r.pickup) && plain(x.delivery) === plain(r.delivery) && (any || t.some(function (v) { return plain(x.trailer).indexOf(v) >= 0; })) && !(x.made_on && x.made_on < iso(new Date(r.at))) && (r.knew || []).indexOf(mark(x)) < 0;
  }
  /* A rate that comes by email is not seen here. So once the next working day is over, the page no longer says that the customer waits for it. */
  function mailedBy(r) { var d = new Date(r.at); do { d.setDate(d.getDate() + 1); } while (d.getDay() % 6 === 0); return !shows && iso(new Date()) > iso(d); }
  function status(r) { return mailedBy(r) ? 'Your rate comes by email' : 'Waiting for your rate'; }
  function plain(t) { return trim(t).toLowerCase().replace(/\b\d{5}(-\d{4})?\b/g, '').replace(/[^a-z]+/g, ''); }
  function hash(t) { var a = 0x811c9dc5, i; for (i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619); return (a >>> 0).toString(36) + t.length; }
  function id() { var a = new Uint8Array(6); window.crypto.getRandomValues(a); return [].map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function lane(r) { var n = Array.isArray(r.stops) ? r.stops.length : +r.stops || 0; return esc(r.pickup || 'Pickup not set yet') + ' <i>to</i> ' + esc(r.delivery || 'delivery not set yet') + (n > 2 ? ', ' + n + ' stops' : ''); }
  function kind(r) { return [r.trucks > 1 ? r.trucks + ' trucks' : '', r.trailer && !/^(Not sure|Other)/.test(r.trailer) ? r.trailer : '', r.day ? 'ready ' + L.fdate(r.day) : ''].filter(Boolean).join(', '); }
  /* One line for a request, the same on Loads and in the history. */
  function line(r, waits) {
    return '<li><a href="#/quotes/sent/' + esc(r.id) + '"><b>' + (waits ? 'Your request' : 'Request') + (r.urgent ? ', urgent' : '') + '</b><span class="ap-ql-l">' + lane(r) + '</span><span class="ap-ql-s">Sent ' + esc(when(r.at)) + (waits ? '. ' + status(r) + (mailedBy(r) ? '.' : '') : '') + '</span>' + (kind(r) ? '<span class="ap-ql-k">' + esc(kind(r)) + '</span>' : '') + '</a></li>';
  }

  /* ================================================================ the quote request
   * The form is the one of the website (tools/quote-form.template.html). Its boxes, its checks and its words are in quote-more.js. Here is who is asking, what was carried in, that nothing goes twice, and what is kept once it went.
   * ask(o): draws the request and looks after it until it is sent.
   *   o.app, o.view     the frame.      o.carry() / o.setCarry(c)   what came along from a load, a quote or a tool.      o.me   {name, company, phone, email} as far as we know them
   *   o.page 'portal'   the signed-in portal.      o.loads, o.saved, o.map   for quote-more.js and stops.js.      o.urgent   an old link to the rush request
   *   o.send(f, x) -> Promise<'real'|'mail'|false|{how: 'lost'}>      x: {subject, fields(fd), text()}      o.tried(f, fd)   these words went out before and nobody answered
   *   o.after(r, card, load)   it went. load: {freight, weight_lb, pieces, tarps} as they were read      o.know(me)   a name was typed for the first time */
  function ask(o) {
    var app = o.app, view = o.view, M = window.EFGMore, U = window.EFGUrgent, S = window.EFGStops, c = o.carry(), box = document.createElement('div');
    box.appendChild($('#tpl-quote').content.cloneNode(true)); app.mount(box.firstElementChild, 'quote', 'Get a quote');
    var card = $('.pt-card', view), f = $('#pt-qf', card), done = $('.pt-done', card), fail = $('.fail', f), btn = $('button[type=submit]', f), label = btn.textContent, me = o.me || {}, heldSame = '', unsure = false;
    if (!M || !S) { f.addEventListener('submit', function (e) { e.preventDefault(); }); btn.disabled = true; if (fail) fail.hidden = false; return; }      // a script of ours did not arrive: the page says how to reach us, and nothing looks sent
    f.insertAdjacentHTML('afterend', window.EFGApp.who() + (window.EFGTools ? '<p class="ap-all qk-tools"><a href="#/tools">Planning tools</a></p>' : '')); if (o.history && o.history()) card.insertAdjacentHTML('afterbegin', '<a class="more pt-back" href="#/quotes/all">Quote history</a>');
    function val(n) { var e = f.elements[n]; return !e || e.type === 'checkbox' && !e.checked ? '' : trim(e.value); }
    if (f.elements.portal_email) f.elements.portal_email.value = me.email || ''; $('[data-m="reach"]', f).value = [me.phone, me.email].filter(Boolean).join(', ');
    ['name', 'company'].forEach(function (k) { if (me[k]) f.elements[k].value = me[k]; });
    S.mount(f, { saved: o.saved }); if (U) U.mount(f);
    M.mount(f, { page: o.page, map: o.map, loads: o.loads, repeat: function (l) { o.setCarry({ fields: L.again(l), load: l }); ask(o); } });
    if (c) { c.same = c.load ? 'load:' + (c.load.uid || c.load.id) + (c.back ? ':back' : '') : c.quote ? 'quote:' + c.quote : ''; if (!c.kept) { if (c.load && !c.fields.trailer) c.fields.trailer = 'Not sure'; f.efgMore.carry(c.fields); } carried(); }      // an older load with no trailer is still one press away
    M.wait(f, { carry: c, open: function () { o.setCarry(null); ask(o); } });
    /* Sent, and no answer came: nobody can say if it came in. The same words go once, also after a reload. Other words are another request, and the page says so. */
    var LOST = 'We can\u2019t tell if it came in. Press ' + label + ' again. It goes only once.', lost = document.createElement('p'); lost.className = 'fail'; lost.id = 'qk-lost'; lost.setAttribute('role', 'alert'); lost.tabIndex = -1; lost.hidden = true; (fail || btn).insertAdjacentElement(fail ? 'afterend' : 'beforebegin', lost);
    function tried() { return !!o.tried && o.tried(f, fields(new FormData())); }
    function doubt() { unsure = true; if (fail) fail.hidden = true; lost.textContent = tried() ? LOST : 'You changed this request, so it goes as a new one. The first one may have come in too.'; lost.hidden = false; $$('.qk-not', card).forEach(function (n) { n.textContent = lost.textContent; }); M.stay(f); }
    function hush() { $$('.qk-not', card).forEach(function (n) { n.textContent = ''; }); }      // it went out and no clear answer came: nobody says that nothing was sent
    if (tried()) doubt(); else if (M.tried(f)) { hush(); if ((M.tries() || []).length) (function look(n) { setTimeout(function () { if (!f.isConnected || unsure) return; if (n && f.efgMore.pending()) look(n - 1); else doubt(); }, 120); })(50); }      // the words are read again first, then it is known if they are the same
    if (U) { U.sync(f); if (o.urgent) { f.efgMore.write('urgent', true); f.dispatchEvent(new Event('input', { bubbles: true })); window.history.replaceState(null, '', '#/quotes/new'); } }

    function carried() {
      var b = document.createElement('div'); b.className = 'pt-carried';
      b.innerHTML = '<p><b>' + (c.load ? (c.back ? 'The way back of load ' : 'Same as load ') + esc(c.load.id) : c.quote ? 'Same as ' + esc(c.named || 'quote ' + c.quote) : 'Filled in from Tools: ' + esc(c.tool.name)) + '.</b> ' + (c.load ? 'Pick the new day, then press ' + esc(label) + '.' : 'Check it, then press ' + esc(label) + '.') + ' <span class="qk-not">Nothing has been sent yet.</span></p>' + (c.load ? '<a href="#/load/' + encodeURIComponent(c.load.uid || c.load.id) + '">Go back to the load</a>' : c.quote ? '<a href="#/quotes/' + encodeURIComponent(c.quote) + '">Go back to the quote</a>' : '<a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a>') + '<button class="pt-linkbtn" type="button">Start with an empty form</button>';
      f.parentNode.insertBefore(b, f);
      $('button', b).addEventListener('click', function () { o.setCarry(null); M.leave(f); ask(o); });
    }
    var twice = document.createElement('p'); twice.className = 'qf-note qk-twice'; twice.setAttribute('role', 'alert'); twice.hidden = true; $('.qf-go', f).insertAdjacentElement('beforebegin', twice);

    /* Only what was typed goes out, with what quote-more.js makes of it. */
    function fields(fd) {
      var seen = {}; [].forEach.call(f.elements, function (el) { var n = el.name, v; if (!n || n === 'botcheck' || el.type === 'submit' || el.type === 'file' || seen[n]) return; seen[n] = 1; v = val(n); if (v) fd.append(n, v); });
      f.efgMore.put(fd); return fd;
    }
    function same_() { return hash(f.efgMore.compose().toLowerCase().replace(/\s+/g, ' ')); }
    function finish(mode, sig, ref) {
      var g = fields(new FormData()), load = { freight: val('commodity'), weight_lb: val('weight_lb'), pieces: val('pieces'), tarps: g.get('tarps') || '', size: f.efgMore.size(), words: !!val('description') };
      var st = S.read(f), t = f.efgMore.picked(), r = { id: id(), at: Date.now(), sig: sig, pickup: val('pickup_city'), delivery: val('delivery_city'), stops: st ? st.length : 0, trailer: t[0] || '', trailer2: t[1] || '', more: t.slice(2), trucks: 1, day: val('pickup_date'), urgent: f.elements.urgent.checked, words: f.efgMore.compose().replace(/^(?:Signed in as|Source): .*\n?/gm, '') }; if (ref) r.ref = ref; if (st && st.length) { r.pickup = r.pickup || nameOf(st[0]); r.delivery = r.delivery || nameOf(st[st.length - 1]); }
      if (window.EFGPaper) window.EFGPaper.show($('#pt-sum', card), f.efgMore.sheet()); o.setCarry(null); M.sent(f);
      if (mode === 'real') { sent.add(r); if (o.quotes) o.quotes().then(function (q) { sent.knew(r.id, q); }, function () { /* then the day decides */ }); var n = { name: val('name'), company: val('company'), phone: val('phone') }; if (o.know && (n.name !== trim(me.name) || n.company !== trim(me.company) || n.phone && n.phone !== trim(me.phone))) o.know(n); }
      app.say(window.EFGApp.received(card, mode)); if (o.after) o.after(mode === 'real' ? r : null, card, load);
    }
    function nameOf(p) { return p && p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }
    function busy(on) { btn.disabled = on; btn.textContent = on ? 'Sending\u2026' : label; if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy'); }
    function down() { M.stay(f); hush(); if (fail) { fail.hidden = false; fail.focus(); } }      // it did not go through, as far as this page can tell: the request waits as it is
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (btn.disabled) return; if (fail) fail.hidden = true; lost.hidden = true;
      if (!f.efgMore.ready()) return;
      if (f.elements.botcheck && f.elements.botcheck.checked) { if (window.EFGPaper) window.EFGPaper.show($('#pt-sum', card), f.efgMore.sheet()); o.setCarry(null); app.say(window.EFGApp.received(card, 'real')); return; }       // a robot filled the hidden field: look like it worked, send nothing
      var sig = same_(), was = sent.same(sig);
      if (was && heldSame !== sig) { heldSame = sig; twice.textContent = 'You already sent this one ' + when(was.at) + '. If you want to send it a second time, press ' + label + ' once more.'; twice.hidden = false; return; }
      busy(true); unsure = false;
      o.send(f, { subject: (U && val('urgent') ? U.start : '') + 'Portal quote request: ' + (val('name') || val('email') || val('phone')) + (val('company') ? ' at ' + val('company') : ''), fields: fields, text: function () { return f.efgMore.compose(); } }).then(function (m) { busy(false); if (m && m.how === 'lost') { doubt(); lost.focus(); } else if (m) finish(m.how || m, sig, m.ref); else down(); }, function () { busy(false); down(); });
    });
    f.addEventListener('input', function () { if (unsure) doubt(); if (heldSame && same_() !== heldSame) { heldSame = ''; twice.hidden = true; } });
    $('.again', done).addEventListener('click', function () { ask(o); });
  }

  /* ================================================================ one request that was sent */
  function request(app, rid, o) {
    var r = sent.one(rid);
    if (!r) { app.mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">This request is not on this device</h2><p class="pt-lede">Requests you send from another device are in your email. We have them all the same.</p><a class="btn line" href="#/loads">Back to your loads</a></div>', 'quote', 'Request'); return; }
    app.mount('<div class="pt-card pt-wide"><a class="more pt-back" href="#/loads">Loads</a><h2 data-focus tabindex="-1">Your request, ' + lane(r) + '</h2><p class="pt-lede"><b>Sent ' + esc(when(r.at)) + '. ' + (r.quote ? 'Your rate is here' : status(r)) + '.</b> ' + (r.quote ? '<a href="#/quotes/' + esc(r.quote) + '">Open the quote</a>' : mailedBy(r) ? 'Can\u2019t find it? Send us a message.' : PROMISE) + '</p>' +
      (r.words ? '<h3 class="qk-h">What you sent</h3><pre class="qk-pre">' + esc(r.words) + '</pre>' : '<p class="pt-none">What you typed was cleared from this device when you signed out. We have it.</p>') +
      '<div class="lp-two"><a class="btn line" href="#/messages/' + esc(r.id) + '">Change something or ask</a><button class="btn line" id="qk-drop" type="button">Take it off this list</button></div><p class="lp-src qk-src">This is what you sent from this device. ' + (o && o.sample ? 'In the sample it stays in this page.' : 'Taking it off the list does not cancel it. To cancel, send us a message.') + '</p></div>', 'quote', 'Your request');
    $('#qk-drop').addEventListener('click', function () { sent.drop(r.id); location.hash = '#/loads'; });
  }

  /* ================================================================ quotes. A small page of its own: when assets/quote-page.js (window.EFGQuotes) is on the page, that one draws instead (portal.js asks for it first). */
  function money(c) { if (typeof c !== 'number' || !(c > 0)) return ''; var r = c % 100; return '$' + commas(Math.floor(c / 100)) + (r ? '.' + ('0' + r).slice(-2) : ''); }
  function row(k, v) { return v ? '<div class="row"><b>' + k + '</b><span>' + v + '</span></div>' : ''; }
  var STANDS = { won: ['Booked', 'This load is booked with EFG. Follow it under Loads.'], taken: ['Accepted', 'We have your yes. Nothing is booked until EFG confirms.'], updating: ['Being updated', 'We are updating this quote.'], refused: ['Not available', 'We can\u2019t do this one as quoted. Ask again and we send a new rate.'],
    replaced: ['Replaced', 'A newer version took its place.'], expired: ['Expired', 'This quote has expired. Ask again and we send a new rate.'], closed: ['Closed', 'This quote is closed.'], open: ['Quoted', ''] };
  function stand(q) { return q.pair_taken && q.stands === 'open' ? 'closed' : q.said && q.said.said === 'yes' && (q.said.version == null || q.version == null || +q.said.version === +q.version) && q.stands === 'open' ? 'taken' : STANDS[q.stands] ? q.stands : 'closed'; }
  function mailed(app) {
    app.mount('<div class="pt-card pt-wide"><a class="more pt-back" href="#/loads">Loads</a><h2 data-focus tabindex="-1">Your quote is in our email to you</h2><p class="pt-lede">We send each quote by email, and you can say yes by answering it. Can\u2019t find it? Send us a message and we send it again.</p><div class="lp-two"><a class="btn" href="#/messages">Send a message</a><a class="btn line" href="#/quotes/new">Get a new quote</a></div>' + window.EFGApp.who() + '</div>', 'quote', 'Quote');
  }
  /* Everything they asked for, newest first: the quotes the office shows, and the requests sent from this device. */
  function history(app, q) {
    var made = q && q.on === true && Array.isArray(q.quotes) ? q.quotes.filter(function (x) { return x && x.quote; }) : [], asked = all().filter(function (r) { return r.kind !== 'note'; }), wait = sent.waiting(q).map(function (r) { return r.id; });
    app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Your requests and quotes</h2></div><section class="ap-p">' + (made.length || asked.length ? '<ul class="ap-ql">' + made.map(function (x) { return quoteLine(x); }).join('') + asked.filter(function (r) { return !r.quote; }).map(function (r) { return line(r, wait.indexOf(r.id) >= 0); }).join('') + '</ul>' : '<p class="pt-none">Nothing here yet. A request you send from this device shows here.</p>') +
      '<p class="lp-src qk-src">' + (made.length ? 'Each quote is also in the email we sent you.' : 'We send each quote by email.') + '</p><p class="ap-act"><a class="btn" href="#/quotes/new">Get a quote</a></p></section>', 'quotes', 'Your requests and quotes');
  }
  /* Accepted, and the addresses or hours are still missing: it waits for the customer, not for us. The office says what is missing (needs). One that does not say it: this device knows that the yes was given here and the details were not sent. */
  function needs(x) { return stand(x) === 'taken' && (Array.isArray(x.needs) ? x.needs.length > 0 : sent.owed(x.quote)); }
  function quoteLine(x) { var k = stand(x); return '<li><a href="#/quotes/' + encodeURIComponent(x.quote) + '"><b>' + esc(quoteName(String(x.quote))) + '</b><span class="ap-ql-l">' + lane(x) + '</span><span class="ap-ql-s">' + (k === 'open' && !rated(x) ? 'Your rate is in our email to you' : k === 'open' ? 'Your rate is ready' + (L.fdate(x.valid_until) ? '. Good through ' + esc(L.fdate(x.valid_until)) : '') : needs(x) ? 'Accepted. We need the shipment details' : STANDS[k][0]) + '</span>' + (kind(x) ? '<span class="ap-ql-k">' + (x.trucks > 1 ? +x.trucks + ' trucks, ' : '') + esc(kind(x)) + '</span>' : '') + '</a></li>'; }
  function rated(x) { return !window.EFGQuotes || window.EFGQuotes.rated(x); }
  function kind(x) { return window.EFGQuotes ? window.EFGQuotes.trailer(x) : x.trailer || ''; }

  function quoteName(n) { return 'Quote ' + (/^\d+$/.test(n) ? 'Q-' : '') + n; }
  /* ================================================================ Messages: who to contact, and one box to write in. Email stays the main way: the answer comes there. */
  function messages(o, at, time) {      // time: the hour that was picked on the load
    var app = o.app, live, at_ = at, mine = []; try { at_ = decodeURIComponent(at || ''); } catch (e) { /* as it stands */ }
    app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Messages</h2></div><div class="ap-secs"><section class="ap-p">' + window.EFGApp.who() + '<form class="msgf qf" id="ms-f" novalidate><div class="fld"><label for="ms-about">About</label><select id="ms-about"><option value="">Something else</option></select></div><div class="ms-need" hidden></div>' +
      '<div class="fld"><label for="ms-t">Your message</label><textarea id="ms-t" rows="5" maxlength="3500"></textarea><p class="err" role="alert" hidden></p></div>' +
      (o.files === false ? '' : '<div class="fld at" data-attach hidden><div class="at-d"><input id="ms-files" type="file" multiple data-efg-file accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png,.webp,.heic" aria-describedby="ms-files-e"><label for="ms-files">Attach a drawing, photo or paper</label></div><ul class="at-l" hidden></ul><p class="at-e" id="ms-files-e" role="alert" hidden></p><input type="hidden" name="attached"></div>') +      // attach.js lists them, send-request.js takes them to our office right after the words
      '<p class="fail" role="alert" tabindex="-1" hidden>That did not go through. What you typed is still here. Contact us at the number above, or press Send again.</p><div class="fact"><button class="btn send" type="submit">Send the message</button></div><div class="done ms-done" hidden></div></form>' +
      '<p class="lp-src qk-src">We answer by email' + (o.me && o.me.email ? ', to <b>' + esc(o.me.email) + '</b>' : '') + '.</p></section>' + '<section class="ap-p" id="ms-sent" hidden><h3>What you wrote from this device</h3><ul class="ms-l"></ul></section></div>', 'messages', 'Messages');
    var f = $('#ms-f'), sel = $('#ms-about'), t = $('#ms-t'), err = $('.err', f), fail = $('.fail', f), btn = $('.send', f), hist = $('#ms-sent'), need = $('.ms-need', f), done = $('.ms-done', f); live = app.now(); if (window.EFGAttach) window.EFGAttach.mount(f);
    function files() { var a = f.elements.attached; return a ? a.value : ''; }
    function asks() { var l = mine.filter(function (x) { return String(x.uid || x.id) === sel.value; })[0], a = l && window.EFGHeavy ? window.EFGHeavy.asks(l) : []; need.hidden = !a.length; need.innerHTML = a.length ? '<b>We still need</b><ul>' + a.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : ''; }
    sel.addEventListener('change', asks);
    function opt(v, w) { var x = document.createElement('option'); x.value = v; x.textContent = w; sel.insertBefore(x, sel.lastElementChild); if (v === at_) sel.value = v; }
    if (time) t.value = 'Please contact me about this load. Contact me at: ' + time + '.';
    function text_(r) { return (r.pickup || '') + ' to ' + (r.delivery || ''); }
    if (/^quote-/.test(at_)) opt(at_, quoteName(at_.slice(6)));
    all().filter(function (r) { return r.kind !== 'note'; }).slice(0, 8).forEach(function (r) { opt(r.id, 'Request, ' + text_(r)); });
    o.loads().then(function (list) { if (!live()) return; mine = (list || []).slice(0, 60); mine.forEach(function (l) { opt(String(l.uid || l.id), 'Load ' + l.id + (L.lane(l) ? ', ' + L.lane(l) : '')); }); asks(); }, function () { /* the box still works */ });
    function draw() { var a = all().filter(function (r) { return r.kind === 'note'; }); hist.hidden = !a.length; $('ul', hist).innerHTML = a.slice(0, 10).map(function (r) { return '<li><b>' + esc(r.about || 'Message') + '</b><span class="lp-src">Sent ' + esc(when(r.at)) + '</span>' + (r.words ? '<q>' + esc(r.words) + '</q>' : '') + (r.files ? '<span class="ms-fl">Files: ' + esc(r.files) + '</span>' : '') + '</li>'; }).join(''); }
    draw();
    f.addEventListener('input', function () { err.hidden = true; t.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (btn.disabled) return; fail.hidden = done.hidden = true; var with_ = files(), w = [trim(t.value), with_ && 'Files: ' + with_].filter(Boolean).join('\n\n'), about = sel.value ? sel.options[sel.selectedIndex].text : '';
      if (!w) { err.textContent = f.elements.attached ? 'Type your message or attach a file first.' : 'Type your message first.'; err.hidden = false; t.setAttribute('aria-invalid', 'true'); t.focus(); return; }
      btn.disabled = true; btn.textContent = 'Sending\u2026';
      o.write({ about: about, text: w, files: with_ }).catch(function () { return false; }).then(function (good) {
        if (!live()) return; btn.disabled = false; btn.textContent = 'Send the message'; if (!good) { fail.hidden = false; fail.focus(); return; }
        sent.add({ id: id(), kind: 'note', at: Date.now(), about: about, words: trim(t.value), files: with_ }); t.value = ''; f.dispatchEvent(new Event('reset')); draw();      // the files leave the box, what is about stays picked
        var p = $('.ms-ok', f) || document.createElement('p'); p.className = 'ms-ok'; p.tabIndex = -1; p.textContent = o.sample ? 'This is the sample, so nothing was sent. On your own portal, Luke has it now and answers by email.' : 'Sent.'; done.insertBefore(p, done.firstChild); done.hidden = false; p.focus(); app.say(p.textContent);
      });
    });
  }

  /* ================================================================ the name and the company, asked once after the first sign-in */
  function hello(o) {
    o.app.mount('<div class="pt-card hi"><h2 data-focus tabindex="-1">Who are we working with?</h2><p class="pt-lede">We ask once. Your quotes and papers carry these.</p><form class="msgf" id="hi-f" novalidate><div class="fld"><label for="hi-n">Your name</label><input id="hi-n" type="text" autocomplete="name" autocapitalize="words" maxlength="120"><p class="err" role="alert" hidden></p></div>' +
      '<div class="fld"><label for="hi-c">Company</label><input id="hi-c" type="text" autocomplete="organization" autocapitalize="words" maxlength="120"></div><div class="fact"><button class="btn send" type="submit">Continue</button><button class="pt-linkbtn" id="hi-no" type="button">Not now</button></div></form></div>', 'hello', 'Welcome');
    var n = $('#hi-n'), c = $('#hi-c'), e = $('#hi-f .err'); if (o.me.company) c.value = o.me.company; if (o.me.name) n.value = o.me.name;
    n.addEventListener('input', function () { e.hidden = true; n.removeAttribute('aria-invalid'); });
    $('#hi-f').addEventListener('submit', function (x) { x.preventDefault(); if (!trim(n.value)) { e.textContent = 'Add your name.'; e.hidden = false; n.setAttribute('aria-invalid', 'true'); n.focus(); return; } o.done({ name: trim(n.value), company: trim(c.value) }); });
    $('#hi-no').addEventListener('click', function () { o.done(null); });
  }

  window.EFGFront = { sent: sent, mailedBy: mailedBy, when: when, line: line, quoteLine: quoteLine, rated: rated, ask: ask, request: request, mailed: mailed, history: history, messages: messages, hello: hello, stand: stand, needs: needs };
})();
