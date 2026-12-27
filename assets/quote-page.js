/* EFG Portal, Quotes: the switch at the top of the Quotes screen, the quote history, and one quote with its answer.
 *
 * It has no address of its own and asks nobody by itself. The page hands in who to ask (o.source); this file draws and calls back.
 * Today only the sample (portal-sample.js) uses it. The real portal does not load it yet, so nothing there changes.
 *
 * RULES IT KEEPS
 *   Every rate is the one Luke typed. This file adds nothing up, and a request never carries a rate, also not when an old quote is asked for again.
 *   Seven names for where a quote stands, the same here and at our office (Luke, Dec 27): Requested, Quoted, Details needed, Accepted, Booked, and at the end Expired or Declined. They are words on the screen only: what the office sends stays as it is (state() below).
 *   Only a quote the office calls open can be answered. A yes books nothing: the page says so before and after. "Booked" is said only when the office says won.
 *   Switched off, no answer, or no quote yet: no switch, no list and no word about one. The request form stands there as it always did.
 *   "Sent by email" is said only of a quote the office marks so (mail: true), and the line above the list only when the office says that its answer holds them (mail: true on the whole answer).
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function trim(x) { return String(x == null ? '' : x).trim(); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(c) { if (typeof c !== 'number' || !(c > 0)) return ''; var r = c % 100; return '$' + num(Math.floor(c / 100)) + (r ? '.' + ('0' + r).slice(-2) : ''); }
  function fd(d) { var t = L.fdate(d); return t ? t + (d.slice(0, 4) === L.today().slice(0, 4) ? '' : ', ' + d.slice(0, 4)) : ''; }
  function long(d) { var t = fd(d); return t ? DAYS[new Date(d.slice(0, 10) + 'T12:00:00Z').getUTCDay()] + ', ' + t : ''; }
  function words(s) { return String(s == null ? '' : s).toLowerCase().split(/[\s\-\u2010-\u2015\u2192.,/\\#&>]+/).filter(Boolean); }
  function plain(s) { return words(s).join(''); }

  /* ---------------------------------------------------------------- what a quote says about itself */
  var FIELD = [['pickup', 'Pickup'], ['delivery', 'Delivery'], ['pickup_on', 'Pickup day'], ['delivery_on', 'Delivery day'], ['trailer', 'Trailer'], ['freight', 'Freight'], ['pieces', 'Pieces'], ['weight_lb', 'Weight'], ['size', 'Size'], ['tarp', 'Tarps'], ['po', 'Your PO']];
  var REASON = { price: 'Price', timing: 'Timing', covered: 'Already covered' }, OLDER = { canceled: 'the load is off' };      // the three he can pick, and one from before
  var FAULT = 'That did not go through. Check your connection and press it again. It goes only once.', NOT_YET = 'Nothing is booked until we confirm.';
  function show(q, k) { var v = q[k]; return v === null || v === undefined || v === '' ? '' : /_on$/.test(k) ? long(v) : k === 'weight_lb' ? num(v) + ' lb' : typeof v === 'number' ? num(v) : String(v); }
  function said(q, w) { var a = q.said; return a && a.said === w && (a.version == null || q.version == null || +a.version === +q.version) ? a : null; }      // the answer to this version
  function lane(q) { return esc(q.pickup || 'Pickup not set yet') + ' <i>to</i> ' + esc(q.delivery || 'delivery not set yet'); }
  /* [the filter it is under, its name, the look of the chip, what it says on its own page].
   * The office says requested, open, updating, taken, won, closed, refused, expired or replaced. needs: the names of the shipment details that are still missing after a yes. */
  function state(q) {
    var why;
    if (q.stands === 'won') return ['booked', 'Booked', 'on', 'This load is booked with us.'];
    if (q.stands === 'closed' || q.stands === 'refused' || said(q, 'no')) { why = said(q, 'no') && q.said.reason; why = REASON[why] ? REASON[why].toLowerCase() : OLDER[why]; return ['closed', 'Declined', 'off', said(q, 'no') ? 'You said not this time.' + (why ? ' Your reason: ' + why + '.' : '') : 'This one was not booked.']; }
    if (q.stands === 'taken' || said(q, 'yes')) return Array.isArray(q.needs) && q.needs.length ? ['open', 'Details needed', 'you', 'You accepted this quote. We need these to run your shipment: ' + q.needs.join(', ') + '. ' + NOT_YET] : ['open', 'Accepted', 'on', 'You accepted this quote. ' + NOT_YET];
    if (q.stands === 'requested') return ['open', 'Requested', 'off', 'We have your request. The rate comes to you in writing.'];
    if (q.stands === 'updating') return ['open', 'Quoted', 'off', 'We are updating this quote.'];
    if (q.stands === 'open' && !(q.valid_until && q.valid_until < L.today())) return ['open', 'Quoted', 'you', ''];
    return ['closed', 'Expired', 'off', q.stands === 'replaced' ? 'A newer version took its place.' : 'This quote has expired' + (q.valid_until && L.fdate(q.valid_until) ? '. It was good until ' + long(q.valid_until) : '') + '.'];
  }
  function answerable(q) { return q.stands === 'open' && state(q)[1] === 'Quoted'; }
  function updated(q) { return state(q)[1] === 'Quoted' && L.fdate(q.updated_on) ? 'Updated ' + fd(q.updated_on) : ''; }      // the rate or a day was changed: still Quoted, with this beside it
  function chip(q) { var s = state(q); return '<span class="pt-chip qp-chip" data-k="' + s[2] + '">' + s[1] + '</span>'; }
  var MAIL = '<span class="qp-mail"><svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M1 1h14v10H1zM1 1.5l7 5 7-5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>Sent by email</span>';
  function stops(q) { return Array.isArray(q.stops) && q.stops.length > 2 ? q.stops : null; }
  /* The whole text in one place, or else every word at the start of a word somewhere in the quote: "gary columbus", "coils steel". */
  function finds(q, t) {
    t = trim(t).replace(/^(quote|q)[\s-]*#?(?=\d)/i, ''); var ws = words(t).filter(function (w) { return !/^(?:to|from|and|via)$/.test(w); }); t = plain(t); if (!t || !ws.length) return true;      // "from Gary to Tulsa", "Gary & Tulsa": the small words are no part of a quote
    var at = [q.quote, q.pickup, q.delivery, q.pickup + ' to ' + q.delivery, String(q.pickup).split(',')[0] + ' to ' + q.delivery, q.pickup + ' ' + q.delivery, q.freight, q.trailer, q.po].concat((stops(q) || []).map(function (s) { return s.city + ' ' + (s.state || ''); })), all = ' ' + at.map(function (w) { return words(w).concat(plain(w)).join(' '); }).join(' ');
    return at.some(function (w) { return plain(w).indexOf(t) >= 0; }) || ws.length > 0 && ws.every(function (w) { return all.indexOf(' ' + w) >= 0; });
  }
  /* An old quote as the start of a new request. No rate and no old day comes along. */
  function reuse(q) {
    var f = { pickup_city: q.pickup, delivery_city: q.delivery, commodity: q.freight, trailer: q.trailer, pieces: q.pieces, weight_lb: q.weight_lb && num(q.weight_lb), tarps: /^(yes|no)$/i.test(trim(q.tarp)) ? q.tarp : '', description: q.size ? 'Size on quote ' + q.quote + ': ' + q.size : '' }, k, o = {};
    for (k in f) if (f[k]) o[k] = String(f[k]); if (stops(q)) o.stops = q.stops; return o;
  }
  function row(q) {
    var rate = money(q.total_cents), n = stops(q);
    return '<li><a class="pt-load qp-r" href="#/quotes/' + encodeURIComponent(q.quote) + '"><span class="qp-c1"><b class="pt-route">' + lane(q) + (n ? ', <span class="nb">' + n.length + ' stops</span>' : '') + '</b><span class="pt-meta">Quote ' + esc(q.quote) + (q.freight ? ', ' + esc(q.freight.charAt(0).toLowerCase() + q.freight.slice(1)) : '') + '</span>' + (q.mail === true ? MAIL : '') + '</span>' +
      '<span class="qp-c2">' + esc(q.trailer || '') + '</span><span class="qp-c3"><span class="lb">' + (q.stands === 'requested' ? 'Asked ' : updated(q) ? 'Updated ' : 'Quoted ') + '</span>' + (updated(q) ? '<span class="lb2">Updated </span>' + esc(fd(q.updated_on)) : esc(fd(q.made_on))) + '</span><span class="qp-c4">' + chip(q) + '</span><span class="qp-c5">' + (rate ? '<b>' + rate + '</b>' : '') + '</span></a></li>';
  }

  /* ================================================================ make(o)
   *   o.app      the frame, set by the page once it is made.   o.view  where it draws
   *   o.source   { quotes() -> Promise<{on, mail, more, quotes: [...]}>, say({quote, version, said, reason}) -> Promise<{ok}> }
   *   o.form(urgent)       draws the request form
   *   o.again(q, fields)   opens the form filled in from an old quote
   *   o.extras   what a rate does not hold: [[name, amount]].   o.sample  made-up data, and the page says so
   */
  function make(o) {
    var S = o.source, view = o.view, got = null, keep = { q: '', f: 'all', at: null }, tell = '';
    /* The place in the list is kept while one of its quotes is open, and forgotten on any other screen. */
    window.addEventListener('hashchange', function () { if (!/^#\/quotes\/(\d+|history|all)$/.test(location.hash)) keep.at = null; });
    function sort(a) { return a.filter(function (x) { return x && typeof x === 'object' && x.quote; }).sort(function (x, y) { return String(y.made_on || '') < String(x.made_on || '') ? -1 : String(y.made_on || '') > String(x.made_on || '') ? 1 : y.quote - x.quote; }); }
    function load() { if (!got) { var p = got = S.quotes().catch(function (e) { if (got === p) got = null; throw e; }); } return got; }
    function fresh() { got = null; }
    /* -> the quotes, newest first, or null: off, no answer, or none yet */
    function all() { return load().then(function (g) { return g && g.on === true && Array.isArray(g.quotes) && g.quotes.length ? { g: g, qs: sort(g.quotes) } : null; }, function () { return null; }); }

    /* The switch. at: 'new' or 'all' */
    function tabs(r, at) {
      function one(k, href, t) { return '<a href="' + href + '"' + (k === at ? ' aria-current="page"' : '') + '>' + t + '</a>'; }
      return '<nav class="qp-sw" aria-label="Quotes">' + one('new', '#/quotes', 'Request a quote') + one('all', '#/quotes/history', 'Quote history <span class="qp-n">' + r.qs.length + (r.g.more ? '+' : '') + '<span class="pt-sr"> quotes</span></span>') + '</nav>';
    }
    /* Puts the switch above the request form that the page has just drawn. */
    function bar() { var live = o.app.now(), at = view.firstElementChild; all().then(function (r) { if (r && live() && at && at.parentNode === view && !$('.qp-sw', view)) view.insertAdjacentHTML('afterbegin', tabs(r, 'new')); }); }

    /* ---------------------------------------------------------------- the history */
    var F = [['all', 'All'], ['open', 'Open'], ['booked', 'Booked'], ['closed', 'Closed']];
    function history_() {
      var live = o.app.now();
      all().then(function (r) {
        if (!live()) return; if (!r) { o.form(false); return; }
        var qs = r.qs; function in_(q, f) { return f === 'all' || state(q)[0] === f; }
        o.app.mount(tabs(r, 'all') + '<section class="ap-p qp" aria-labelledby="qp-h"><h2 id="qp-h" data-focus tabindex="-1">Quote history</h2>' + (r.g.mail === true ? '<p class="qp-in">This includes the quotes we sent you by email.</p>' : '') +
          '<div class="qp-find"><div class="msgf"><div class="fld"><label for="qp-q">Search by town, quote number or freight</label><input id="qp-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" value="' + esc(keep.q) + '"></div></div>' +
          '<div class="pt-filter" role="group" aria-label="Show quotes">' + F.map(function (f) { return '<button type="button" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('') + '</div></div>' +
          '<p class="pt-count"><span id="qp-count" role="status"></span>' + (o.sample ? ' These are examples, and the rates are made up.' : '') + '</p><div id="qp-list"></div></section>', 'quotes', 'Quote history');
        var input = $('#qp-q', view);
        function paint() {
          var t = trim(keep.q), a = qs.filter(function (q) { return in_(q, keep.f) && finds(q, t); }), f = keep.f === 'all' ? '' : ' ' + keep.f;
          $$('.pt-filter button', view).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === keep.f ? 'true' : 'false'); });
          $('#qp-count', view).textContent = (r.g.more ? 'In the newest ' + qs.length + ': ' : '') + a.length + (a.length === 1 ? ' quote' : ' quotes') + (f || (t ? ' found' : '')) + '.';
          $('#qp-list', view).innerHTML = a.length ? '<div class="qp-cols" aria-hidden="true"><span>Lane</span><span>Trailer</span><span>Date</span><span>Status</span><span class="r">' + (o.sample ? 'Example rate' : 'Rate') + '</span></div><ul class="pt-loads">' + a.map(row).join('') + '</ul>' :
            '<div class="ap-miss"><p>' + (t ? 'No quote' + f + ' matches \u201c' + esc(t) + '\u201d.' : 'No quotes' + f + ' right now.') + '</p><button class="btn line" id="qp-clear" type="button">Show all quotes</button></div>';
          var c = $('#qp-clear', view); if (c) c.addEventListener('click', function () { keep.q = ''; keep.f = 'all'; input.value = ''; paint(); input.focus(); });
        }
        input.addEventListener('input', function () { keep.q = input.value; paint(); });
        $$('.pt-filter button', view).forEach(function (b) { b.addEventListener('click', function () { keep.f = b.getAttribute('data-f'); paint(); }); });
        $('#qp-list', view).addEventListener('click', function (e) { var a = e.target.closest('.qp-r'); if (a) keep.at = { y: window.pageYOffset, href: a.getAttribute('href') }; });
        paint();
        if (keep.at) { var was = $('.qp-r[href="' + keep.at.href + '"]', view); if (was) was.focus({ preventScroll: true }); window.scrollTo({ top: keep.at.y, behavior: 'instant' }); keep.at = null; }
      });
    }

    /* ---------------------------------------------------------------- one quote */
    function specs(q) {
      var s = stops(q), a = s ? s.map(function (x, i) { return ['Stop ' + (i + 1), (x.kind === 'pickup' ? 'Pickup' : 'Delivery') + ', ' + L.city(x) + (x.pieces ? ', ' + x.pieces + (x.pieces === 1 ? ' piece' : ' pieces') : '')]; }) : [];
      FIELD.forEach(function (f) { var v = s && /^(pickup|delivery)$/.test(f[0]) ? '' : show(q, f[0]); if (v) a.push([f[1], v]); });
      if (updated(q)) a.push(['Updated', long(q.updated_on)]); if (q.made_on) a.push([q.stands === 'requested' ? 'Asked' : 'Quoted', long(q.made_on) + (q.mail === true ? ', by email' : '')]);
      return '<div class="pt-spec">' + a.map(function (r) { return '<div class="row"><b>' + r[0] + '</b><span>' + esc(r[1]) + '</span></div>'; }).join('') + '</div>';
    }
    function door(q) {
      var s = state(q), rate = money(q.total_cents), open = answerable(q), no = said(q, 'no') && q.stands === 'open' && !(q.valid_until && q.valid_until < L.today());
      return '<div class="qp-do"><p class="qp-l">' + (q.stands === 'requested' ? 'Rate' : o.sample ? 'Example rate, made up' : s[0] === 'closed' ? 'Rate quoted ' + esc(fd(q.made_on)) : 'Rate') + '</p><p class="qp-fig">' + (rate || '<small>' + (q.stands === 'requested' ? 'Not quoted yet.' : 'No rate on this one.') + '</small>') + '</p>' +
        (open && L.fdate(q.valid_until) ? '<p class="qp-good">Good until ' + esc(long(q.valid_until)) + (q.valid_until === L.today() ? ', today only' : '') + '</p>' : '') + (s[3] ? '<p class="qp-st">' + esc(s[3]) + '</p>' : '') + '<p class="lp-say" role="status" tabindex="-1"></p>' +
        (open && rate || no ? '<div class="qp-acts" id="qp-acts"><button class="btn' + (no ? ' line' : '') + '" id="qp-book" type="button">Accept this quote' + (no ? ' after all' : '') + '</button>' + (no ? '' : '<button class="btn line" id="qp-no" type="button">Not this time</button>') + '</div>' : '') +
        (q.load ? '<div class="qp-acts"><a class="btn line" href="#/load/' + encodeURIComponent(q.load) + '">See the load</a></div>' : '') +
        (s[0] === 'closed' && !no ? '<div class="qp-acts"><button class="btn" id="qp-like" type="button">' + (s[1] === 'Expired' ? 'Ask for an updated rate' : 'Ask for a new rate') + '</button></div><p class="qp-fine">Same lane and freight. The old rate does not come along.</p>' : '') + '</div>';
    }
    function holds(q) {      // what the rate holds, and what it does not
      if (!o.extras || !money(q.total_cents)) return '';
      var t = /^yes$/i.test(trim(q.tarp));      // tarps asked for are in the rate, so they are no extra
      return '<section class="pt-sec qp-inc" aria-labelledby="qp-h-inc"><h3 id="qp-h-inc">What the rate includes</h3><p>The truck and driver, from pickup to delivery. Fuel' + (t ? ' and tarps are' : ' is') + ' included.</p><h4>Not included</h4><dl>' + o.extras.filter(function (x) { return !t || x[0] !== 'Tarps'; }).map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl><p class="qp-fine">Changes to dates, weight, dimensions or stops require a requote.</p></section>';
    }
    function quote(n) {
      var live = o.app.now();
      all().then(function (r) {
        if (!live()) return; if (!r) { o.form(false); return; }
        var q = r.qs.filter(function (x) { return String(x.quote) === n; })[0], back = '<a class="more pt-back" href="#/quotes/history">Quote history</a>';
        if (!q) { o.app.mount('<div class="pt-card pt-wide">' + back + '<h2 data-focus tabindex="-1">We can\u2019t find that quote</h2><p class="pt-lede">The link may be old or cut short. Look for it in your quote history.</p></div>', 'quotes', 'Quote not found'); return; }
        o.app.mount('<div class="pt-card pt-wide qp qp-one">' + back + '<div class="pt-lh"><div><div class="label">Quote ' + esc(q.quote) + '</div><h2 data-focus tabindex="-1">' + lane(q) + '</h2>' + (q.mail === true ? MAIL : '') + '</div>' + chip(q) + '</div>' +
          '<div class="qp-g"><div>' + door(q) + holds(q) + '</div><section class="qp-what" aria-labelledby="qp-h-what"><h3 id="qp-h-what">Details</h3>' + specs(q) + '</section></div>' + window.EFGApp.who() + '</div>', 'quotes', 'Quote ' + q.quote, !!tell);
        bind(q); if (tell) { var out = $('.lp-say', view); out.textContent = tell; out.focus({ preventScroll: true }); tell = ''; }
      });
    }
    function bind(q) {
      var acts = $('#qp-acts', view), live = o.app.now();
      function panel(html, id) {
        acts.hidden = true; $('.qp-do .lp-say', view).textContent = ''; acts.insertAdjacentHTML('afterend', '<div class="qp-pan" id="qp-pan">' + html + '<p class="err" id="qp-err" role="alert" hidden></p></div>'); $('#qp-pan h3', view).focus();
        $('#qp-back', view).addEventListener('click', function () { $('#qp-pan', view).remove(); acts.hidden = false; $(id, view).focus(); });
      }
      function answer(b, words, thanks) {
        var e = $('#qp-err', view), was = b.textContent; b.disabled = true; b.textContent = 'One moment'; e.hidden = true; words.quote = q.quote; words.version = q.version;
        S.say(words).then(function (r) { if (!r || !r.ok) throw new Error('not taken'); fresh(); if (!live()) return; tell = (o.sample ? 'This is the sample. Nothing was sent. ' : '') + thanks; o.app.next(); quote(String(q.quote)); }).catch(function () { if (!live()) return; b.disabled = false; b.textContent = was; e.textContent = FAULT; e.hidden = false; });
      }
      var b = $('#qp-book', view), n = $('#qp-no', view), k = $('#qp-like', view);
      if (b) b.addEventListener('click', function () {
        panel('<h3 tabindex="-1">Accept this quote?</h3><p>' + (o.sample ? 'In your own portal, your yes goes to Luke. ' : 'Your yes goes to Luke. ') + NOT_YET + '</p><div class="qp-acts"><button class="btn" id="qp-yes" type="button">Yes, accept</button><button class="btn line" id="qp-back" type="button">Go back</button></div>', '#qp-book');
        $('#qp-yes', view).addEventListener('click', function () { answer(this, { said: 'yes' }, o.sample ? 'In your own portal, Luke would have your yes now.' : 'We have your yes.'); });
      });
      if (n) n.addEventListener('click', function () {
        panel('<h3 tabindex="-1">Not this time?</h3><p>If you like, say why.</p><div class="qp-why" role="group" aria-label="Why, optional">' + Object.keys(REASON).map(function (r) { return '<button type="button" data-r="' + r + '" aria-pressed="false">' + REASON[r] + '</button>'; }).join('') + '</div><div class="qp-acts"><button class="btn" id="qp-send" type="button">Send</button><button class="btn line" id="qp-back" type="button">Go back</button></div>', '#qp-no');
        $$('.qp-why button', view).forEach(function (x) { x.addEventListener('click', function () { var on = x.getAttribute('aria-pressed') !== 'true'; $$('.qp-why button', view).forEach(function (y) { y.setAttribute('aria-pressed', y === x && on ? 'true' : 'false'); }); }); });
        $('#qp-send', view).addEventListener('click', function () { var r = $('.qp-why [aria-pressed=true]', view); answer(this, { said: 'no', reason: r ? r.getAttribute('data-r') : 'other' }, 'Thank you for telling us.'); });
      });
      if (k) k.addEventListener('click', function () { o.again(q, reuse(q)); });
    }

    /* #/quotes and #/quotes/new: the form with the switch above it. #/quotes/history (also /all): the list. #/quotes/9018: one quote. */
    function route(parts) {
      var a = parts[1] || '';
      if (a === 'history' || a === 'all') history_(); else if (/^\d{1,8}$/.test(a)) quote(a); else o.form(a === 'rush');
    }
    return { route: route, load: load, fresh: fresh, bar: bar };
  }

  window.EFGQuotes = { make: make, money: money, reuse: reuse, finds: finds, state: state };
})();
