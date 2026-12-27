/* EFG Portal, Quotes: the lists, one quote, the yes and the no, asking again, and a quote to print. The portal (portal.js) and the sample (portal-sample.js) draw with this one file.
 *
 * It has no address of its own. The page hands in who to ask (o.source); this file draws and calls back.
 *
 * RULES IT KEEPS
 *   Every rate is the one Luke typed for that version. This file adds nothing up, and a request never carries a rate, also not when an old quote is asked for again.
 *   Only a version the office calls open can be booked, and the office looks again when the yes comes in. A yes books nothing: the page says so before and after. "Booked" is said only when the office says won.
 *   Days left are said only when a last day is set.
 *   Switched off, or nobody answered: there is no list and no word about one. The request form stands there, as it did before this file.
 *   A request goes one way, once. It goes through the office's door, or the way the form always went, never both (file() below).
 *   What the office has to send for the three things it does not send yet: tools/PORTAL-QUOTES.md.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, MONEY = 'total_cents', DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(c) { if (typeof c !== 'number' || !(c > 0)) return ''; var r = c % 100; return '$' + num(Math.floor(c / 100)) + (r ? '.' + ('0' + r).slice(-2) : ''); }
  function year(d) { return d.slice(0, 4) === L.today().slice(0, 4) ? '' : ', ' + d.slice(0, 4); }
  function fd(d) { var t = L.fdate(d); return t ? t + year(d) : ''; }
  function long(d) { var t = fd(d); return t ? DAYS[new Date(d.slice(0, 10) + 'T12:00:00Z').getUTCDay()] + ', ' + t : ''; }
  function left(from, to) { return Math.round((Date.parse(to + 'T12:00:00Z') - Date.parse(from + 'T12:00:00Z')) / 864e5); }
  function plain(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s\-\u2010-\u2015.,/\\#]+/g, ''); }

  /* ---------------------------------------------------------------- what a quote says about itself */
  var FIELD = [['pickup', 'Pickup'], ['delivery', 'Delivery'], ['pickup_on', 'Pickup day'], ['delivery_on', 'Delivery day'], ['trailer', 'Trailer'], ['freight', 'Freight'], ['pieces', 'Pieces'], ['weight_lb', 'Weight'], ['size', 'Size'], ['tarp', 'Tarps'], ['included', 'Included'], [MONEY, 'Rate'], ['valid_until', 'Good through']];
  var REASON = { price: 'The rate', timing: 'The timing', canceled: 'The load is off', other: 'Something else' };
  var FAULT = 'That did not go through. Check your connection and press it again. It goes only once.';
  var WHY = { off: 'This can\u2019t be sent from here right now. Contact us and we will take care of it.', shape: 'That did not go through. Contact us and we will take care of it.', 'long': 'That is too long. Keep it under 1,000 letters.', busy: 'That is a lot at once. Wait an hour and try again, or contact us.',
    taken: 'You already said yes to this quote. We have it.', replaced: 'This version was replaced, so it can\u2019t be answered any more.', expired: 'This quote has expired. Ask again and we send a new rate.', updating: 'We are updating this quote right now.', refused: 'We can\u2019t do this one as quoted. Ask again and we send a new rate.',
    closed: 'This quote is closed.', missing: 'The pickup and the delivery are needed.', date: 'Pick a day from today up to a year out.' };
  function show(q, k) { var v = q[k]; return v === null || v === undefined || v === '' ? '' : k === MONEY ? money(v) : /_on$|^valid_until$/.test(k) ? long(v) : k === 'weight_lb' ? num(v) + ' lb' : typeof v === 'number' ? num(v) : String(v); }
  function word(q, w) { var a = q.said; return window.EFGApp.answered(q) && a.said === w ? a : null; }      // the answer to this version
  function yes(q) { return q.stands === 'closed' || q.stands === 'refused' ? null : word(q, 'yes'); }
  function lane(q) { return esc(q.pickup || 'Pickup not set yet') + ' <i>to</i> ' + esc(q.delivery || 'delivery not set yet'); }
  function good(q, day) {
    if (!q.valid_until || !L.fdate(q.valid_until)) return '';
    var n = left(day, q.valid_until), t = 'Good through ' + long(q.valid_until);
    return q.stands === 'expired' || n < 0 ? 'It was good through ' + long(q.valid_until) : q.stands !== 'open' ? '' : t + (n === 0 ? '. Today is the last day' : n === 1 ? '. 1 day left' : '. ' + n + ' days left');
  }
  var NOT_YET = 'Nothing is booked until EFG confirms.';
  /* [chip, the look of the chip, what it says, what comes next] */
  function state(q) {
    var n = word(q, 'no');
    if (q.stands === 'won') return ['Booked', 'on', 'This load is booked with EFG.', 'Follow it under Loads.'];
    if (q.stands === 'taken' || yes(q)) return ['You said yes', 'on', 'We have your yes.', NOT_YET];
    if (q.stands === 'updating') return ['Being updated', 'off', 'We are updating this quote.', 'You can\u2019t book this version any more.'];
    if (q.stands === 'refused') return ['Not available', 'off', 'We can\u2019t do this one as quoted.', q.said && q.said.reply ? 'EFG: ' + q.said.reply : 'Ask again and we send a new rate.'];
    if (q.stands === 'replaced') return ['Replaced', 'off', 'This version was replaced.', 'It can\u2019t be booked any more. Contact us for the newest one.'];
    if (n) return ['You passed', 'off', 'You passed on this quote' + (L.at(n.at) ? ' ' + fd(L.dayIso(n.at)) : '') + '.', REASON[n.reason] && n.reason !== 'other' ? 'Your reason: ' + REASON[n.reason].toLowerCase() + '.' : ''];
    if (q.stands === 'expired') return ['Expired', 'off', 'This quote has expired.', 'Ask again and we send a new rate.'];
    if (q.stands === 'open') return ['Waiting for you', 'you', '', ''];
    return ['Closed', 'off', 'This quote is closed.', ''];
  }
  function chip(q) { var s = state(q); return '<span class="pt-chip qp-chip" data-k="' + s[1] + '">' + s[0] + '</span>'; }
  function working(q) { return q.stands === 'updating' || q.stands === 'taken' || q.stands === 'open' && !!yes(q); }

  /* ---------------------------------------------------------------- one row, the same in every list */
  function cells(a, href) {      // a: lane, small words, pickup, good through, rate or where it stands
    var tag = href ? 'a' : 'div';
    return '<li><' + tag + ' class="pt-load qp-r"' + (href ? ' href="' + href + '"' : '') + '><span class="qp-c1"><b class="pt-route">' + a[0] + '</b><span class="pt-meta">' + a[1] + '</span></span><span class="qp-c2">' + (a[2] ? '<span class="lb">Pickup </span>' + a[2] : '') + '</span><span class="qp-c3">' + a[3] + '</span><span class="qp-c4">' + a[4] + '</span></' + tag + '></li>';
  }
  function what(q) { return ['<b class="pt-lid">Q-' + esc(q.quote) + '</b>', q.po ? 'PO ' + esc(q.po) : '', esc([q.trailer, q.freight].filter(Boolean).join(', '))].filter(Boolean).join('<i class="qp-dot"></i>'); }
  function rowQ(q, day, say) {      // say: 'good' in Waiting for you, 'next' in Asked, 'chip' in the older ones
    var s = state(q), rate = money(q[MONEY]);
    return cells([lane(q), what(q) + (say === 'next' ? '<span class="qp-nx">' + s[2] + ' ' + s[3] + '</span>' : ''), esc(fd(q.pickup_on)), say === 'good' ? esc(good(q, day)) : chip(q), rate ? '<b>' + rate + '</b>' : ''], '#/quotes/' + encodeURIComponent(q.quote));
  }
  function rowR(r) {
    var from = r.from_quote ? (r.kind === 'update' ? 'New rate for Q-' : 'Like Q-') + esc(r.from_quote) : '';
    return cells([lane(r), [r.po ? 'PO ' + esc(r.po) : '', from, esc([r.trailer, r.freight].filter(Boolean).join(', '))].filter(Boolean).join('<i class="qp-dot"></i>') || 'Quote request', esc(fd(r.pickup_on)), r.at && L.at(r.at) ? 'Asked ' + esc(L.near(r.at)) : 'Asked', r.state === 'closed' ? '<span class="pt-chip qp-chip" data-k="off">Closed</span>' : ''], '');
  }
  function table(rows, third) { return '<div class="qp-cols" aria-hidden="true"><span>Lane</span><span>Pickup</span><span>' + third + '</span><span class="r">Rate</span></div><ul class="pt-loads">' + rows + '</ul>'; }

  function key() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    var b = crypto.getRandomValues(new Uint8Array(16)), h; b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
    h = [].map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
  }
  /* An old quote as the start of a new request. No rate and no old day comes along. */
  function reuse(q) {
    var f = { pickup_city: q.pickup, delivery_city: q.delivery, commodity: q.freight, trailer: q.trailer, pieces: q.pieces, weight_lb: q.weight_lb && num(q.weight_lb), description: q.size ? 'Size on quote Q-' + q.quote + ': ' + q.size : '' }, k, o = {};
    for (k in f) if (f[k]) o[k] = String(f[k]); if (/^(yes|no)$/i.test(trim(q.tarp))) o.tarps = /^y/i.test(trim(q.tarp)) ? 'Yes' : 'No'; else if (q.tarp) o.description = (o.description ? o.description + '\n' : '') + 'Tarps: ' + q.tarp; return o;
  }

  /* ================================================================ make(o)
   *   o.app      the frame, set by the page once it is made
   *   o.source   { quotes({quote, find, before}) , requests(), say(words), ask(words) }: promises of the office's own answers.  poOf(ref): the PO that went with a request sent from this device, or ''
   *   o.form(rush, back)   draws the request form. back: the way back to the list, when there is one
   *   o.again(q, fields)   opens the form filled in from an old quote
   *   o.mail(q)  the address of the email for a question about a quote.  o.sample: made-up data
   */
  function make(o) {
    var S = o.source, on = null, gen = 0, first = null, asks = null, ones = {}, last = {}, tell = '', older = {}, view = o.view;
    function list(a) { return (Array.isArray(a) ? a : []).filter(function (x) { return x && typeof x === 'object' && x.quote; }); }
    function day(g) { return g && g.day || L.today(); }
    function cached(was, ask) {      // one answer is used for a minute. A fault is never kept
      if (was && Date.now() - was.at < 60000) return was;
      var mine = { at: Date.now(), p: null, got: null }; mine.p = ask().then(function (g) { mine.got = g; return g; }, function (e) { mine.at = 0; throw e; }); return mine;
    }
    /* The newest quotes. {on: false} when they are switched off. */
    function load() { var my = gen; first = cached(first, function () { return S.quotes({}); }); return first.p.then(function (g) { if (my === gen) on = !!(g && g.on === true && Array.isArray(g.quotes)); return g; }); }
    function requests() { asks = cached(asks, function () { return S.requests(); }); return asks.p.then(function (g) { return g && g.on === true && Array.isArray(g.requests) ? g.requests.filter(function (r) { return r && r.state; }).map(function (r) { if (!r.po && S.poOf) r.po = S.poOf(r.ref); return r; }) : []; }); }
    function one(n) { var c = ones[n]; if (!c || Date.now() - c.at > 5000) c = ones[n] = { at: Date.now(), p: S.quotes({ quote: +n }) }; return c.p; }
    function fresh() { first = asks = null; ones = {}; }
    function forget() { gen++; fresh(); on = null; last = {}; away = {}; tell = ''; older = {}; }
    /* The PO of a quote: from the office, else from the request it answers. */
    function withPo(qs, rs) { qs.forEach(function (q) { if (!q.po) rs.forEach(function (r) { if (r.po && r.quote && +r.quote === +q.quote) q.po = r.po; }); }); return qs; }
    function said() { var n = $('.lp-say', view), t = tell; tell = ''; if (n && t) { n.textContent = t; n.focus({ preventScroll: true }); o.app.say(t); } }
    function wait() { var live = o.app.now(); view.setAttribute('aria-busy', 'true'); setTimeout(function () { if (live() && view.getAttribute('aria-busy')) view.innerHTML = '<p class="ap-wait" role="status">Getting your quotes.</p>'; }, 400); return live; }
    var NEW = '<a class="btn" href="#/quotes/new">Request a quote</a>', LOST = 'Something went wrong on the way to our office. Try again in a minute, or contact us at the number at the top.';
    function lost(t) {
      o.app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">' + t + '</h2></div><section class="ap-p ap-note"><p>' + LOST + '</p><div class="lp-two"><button class="btn line" id="qp-retry" type="button">Try again</button><a class="btn line" href="#/quotes/new">Request a quote</a></div></section>', 'quotes', 'Quotes');
      $('#qp-retry', view).addEventListener('click', function () { fresh(); o.app.route(); });
    }

    /* ---------------------------------------------------------------- the two lists */
    function lists() {
      var live = wait();
      load().then(function (g) {
        if (!live()) return; if (!on) { o.form(false, false); return; }
        return requests().catch(function () { return null; }).then(function (rs) {
          if (!live()) return; var qs = withPo(list(g.quotes), rs || []), w = window.EFGApp.waits(g), a = qs.filter(working), r = (rs || []).filter(function (x) { return x.state === 'sent' || x.state === 'working'; });
          if (!qs.length && rs && !rs.length) { o.form(false, false); return; }      // nobody asked for anything yet: the first thing to see is the form
          o.app.mount('<div class="qp"><div class="ap-h"><h2 data-focus tabindex="-1">Quotes</h2>' + NEW + '</div><p class="lp-say" role="status" tabindex="-1"></p>' +
            '<section class="ap-p" id="qp-wait" aria-labelledby="qp-h1"><h3 id="qp-h1">Waiting for you' + (w.length ? ' <span class="ap-n">' + w.length + '</span>' : '') + '</h3>' + (w.length ? table(w.map(function (q) { return rowQ(q, day(g), 'good'); }).join(''), 'Good through') : '<p class="pt-none">No quote is waiting for your answer.</p>') + '</section>' +
            (a.length || r.length ? '<section class="ap-p" id="qp-work" aria-labelledby="qp-h2"><h3 id="qp-h2">Asked, we are working on it</h3>' + table(r.map(rowR).join('') + a.map(function (q) { return rowQ(q, day(g), 'next'); }).join(''), 'Status') + '</section>' : '') +
            (rs ? '' : '<p class="ap-behind">We could not get your open requests just now, so one may be missing here.</p>') +
            '<p class="ap-all qp-more"><a href="#/quotes/all">Older quotes and search</a>' + (o.restart ? '<button class="pt-linkbtn" id="qp-over" type="button">Start the sample over</button>' : '') + '</p></div>', 'quotes', 'Quotes');
          if (o.restart) $('#qp-over', view).addEventListener('click', o.restart); said();
        });
      }).catch(function () { if (live()) { if (on) lost('We can\u2019t show your quotes right now'); else o.form(false, false); } });      // never heard that they are on: as if they were off
    }

    /* ---------------------------------------------------------------- every quote, with the search */
    function ask(t) {      // what the office can look for: words that are all in the number, the towns, the freight or the trailer
      t = trim(t).replace(/\s+to\s+/gi, ' ').replace(/^q[\s-]*#?(?=\d)/i, '').replace(/^#/, ''); return t.slice(0, 100);
    }
    function all() {
      var live = wait(), box, input, turn = 0, timer = 0;
      load().then(function (g) {
        if (!live()) return; if (!on) { o.form(false, false); return; }
        return requests().catch(function () { return []; }).then(function (rs) {
          if (!live()) return; var pos = rs.some(function (r) { return r.po; }) || list(g.quotes).some(function (q) { return q.po; });      // a PO is named only where one is known
          o.app.mount('<div class="qp"><a class="more pt-back" href="#/quotes">Quotes</a><div class="ap-h"><h2 data-focus tabindex="-1">All quotes</h2></div><section class="ap-p"><div class="msgf qp-find"><div class="fld"><label for="qp-q">Search by town' + (pos ? ', quote number or PO' : ' or quote number') + '</label><input id="qp-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80"></div></div><p class="pt-count" id="qp-count" role="status"></p><div id="qp-all"></div></section></div>', 'quotes', 'All quotes');
          box = $('#qp-all', view); input = $('#qp-q', view); input.value = older.q || '';
          var shown = [], more = false, had = 0;
          function draw(t) {
            withPo(shown, rs); var closed = rs.filter(function (r) { return r.state === 'closed' && !r.quote && (!t || [r.pickup, r.delivery, r.po].some(function (v) { return v && plain(v).indexOf(plain(t).replace(/^po(?=.*\d)/, '')) >= 0; })); });
            $('#qp-count', view).textContent = t || !more ? shown.length + (more ? ' or more' : '') + (shown.length === 1 && !more ? ' quote' : ' quotes') + (t ? ' found' : '') : 'The newest ' + shown.length + ' quotes';
            box.innerHTML = (shown.length ? table(shown.map(function (q) { return rowQ(q, day(g), 'chip'); }).join(''), 'Status') : '<div class="ap-miss"><p>' + (t ? 'No quote matches \u201c' + esc(t) + '\u201d. Try one town, or the number.' : 'No quotes yet. Each one we send you shows here.') + '</p></div>') +
              (more ? '<p class="qp-next"><button class="btn line" id="qp-older" type="button">Show older quotes</button></p>' : '') + (closed.length ? '<h3 class="qp-h">Requests that closed without a quote</h3><ul class="pt-loads">' + closed.map(rowR).join('') + '</ul>' : '');
            var b = $('#qp-older', view); if (b) b.addEventListener('click', function () { b.disabled = true; had = shown.length; get(t, shown[shown.length - 1].quote); });
          }
          /* The office looks through every quote. A PO is looked for here, by the request it was sent with. */
          function get(t, before) {
            var my = ++turn, k = plain(t).replace(/^po(?=.*\d)/, ''), byPo = !before && k.length > 1 ? rs.filter(function (r) { return r.po && r.quote && plain(r.po).indexOf(k) >= 0; }).slice(0, 5) : [];
            box.setAttribute('aria-busy', 'true');
            Promise.all([!t && !before ? load() : S.quotes(before ? { find: ask(t) || undefined, before: +before } : { find: ask(t) })].concat(byPo.map(function (r) { return one(r.quote).catch(function () { return null; }); }))).then(function (a) {
              if (!live() || my !== turn) return; box.removeAttribute('aria-busy'); var add = list(a[0] && a[0].quotes); a.slice(1).forEach(function (x) { add = add.concat(list(x && x.quotes)); });
              if (!before && t) list(g.quotes).forEach(function (q) { if (q.po && plain(q.po).indexOf(k) >= 0) add.push(q); });
              shown = (before ? shown : []).concat(add).filter(function (q, i, l) { return l.map(function (x) { return +x.quote; }).indexOf(+q.quote) === i; }).sort(function (x, y) { return y.quote - x.quote; }); more = !!(a[0] && a[0].more); draw(t);
              if (before) { var n = $$('.qp-r', box)[had]; if (n) n.focus(); }
            }).catch(function () { if (!live() || my !== turn) return; box.removeAttribute('aria-busy'); $('#qp-count', view).textContent = ''; box.innerHTML = '<div class="ap-miss"><p>' + LOST + '</p><button class="btn line" id="qp-retry" type="button">Try again</button></div>'; $('#qp-retry', view).addEventListener('click', function () { get(t, 0); }); });
          }
          input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { older.q = trim(input.value); get(older.q, 0); }, 250); });
          get(trim(older.q), 0);
        });
      }).catch(function () { if (live()) { if (on) lost('We can\u2019t show your quotes right now'); else o.form(false, false); } });
    }

    /* ---------------------------------------------------------------- one quote */
    /* The other way asked in the same request. The office can name it (pair: [5102]). Without that: another open quote for the same lane and freight, made within three days, with another trailer or another day. */
    function pairOf(q, qs) {
      var p = Array.isArray(q.pair) ? q.pair.map(Number) : null, mine = [q.pickup, q.delivery, q.freight, q.weight_lb].map(plain).join('|');
      return qs.filter(function (x) {
        if (+x.quote === +q.quote) return false; if (p) return p.indexOf(+x.quote) >= 0;
        return q.stands === 'open' && x.stands === 'open' && !yes(x) && q.pickup && [x.pickup, x.delivery, x.freight, x.weight_lb].map(plain).join('|') === mine && x.made_on && q.made_on && Math.abs(left(x.made_on, q.made_on)) <= 3 && (plain(x.trailer) !== plain(q.trailer) || x.pickup_on !== q.pickup_on);
      }).slice(0, 1);
    }
    function pairHtml(q, x, d) {
      var two = [q, x].sort(function (a, b) { return a.quote - b.quote; }), rows = FIELD.filter(function (f) { return f[0] !== MONEY && f[0] !== 'valid_until' && show(two[0], f[0]) !== show(two[1], f[0]); });
      return '<section class="pt-sec" aria-labelledby="qp-h-two"><h3 id="qp-h-two">Two ways, side by side</h3><div class="qp-two">' + two.map(function (a) {
        var me = a === q; return '<div' + (me ? ' data-me' : '') + '><p class="qp-tw"><b>Q-' + esc(a.quote) + '</b>' + (me ? ' <span>This one</span>' : '') + '</p><p class="qp-fig2">' + (money(a[MONEY]) || 'No rate') + '</p><dl>' + rows.map(function (f) { return '<dt>' + f[1] + '</dt><dd>' + (esc(show(a, f[0])) || 'Not said') + '</dd>'; }).join('') + (a.valid_until ? '<dt>Good through</dt><dd>' + esc(long(a.valid_until)) + '</dd>' : '') + '</dl>' + (me ? '' : a.stands === 'open' && !yes(a) ? '<a class="btn line" href="#/quotes/' + esc(a.quote) + '">Open this one</a>' : chip(a)) + '</div>';
      }).join('') + '</div></section>';
    }
    function diff(now, was) {
      var ch = (now.changes || []).filter(function (k) { return FIELD.some(function (f) { return f[0] === k; }); }); if (!ch.length) return '<p class="pt-none">Nothing you read on it changed.</p>';
      return '<table class="qp-diff"><thead><tr><th scope="col"><span class="pt-sr">What</span></th><th scope="col">Version ' + esc(was.version) + '</th><th scope="col">Version ' + esc(now.version) + '</th></tr></thead><tbody>' + FIELD.filter(function (f) { return ch.indexOf(f[0]) >= 0; }).map(function (f) { return '<tr><th scope="row">' + f[1] + '</th><td>' + (esc(show(was, f[0])) || 'Not said') + '</td><td><b>' + (esc(show(now, f[0])) || 'Not said') + '</b></td></tr>'; }).join('') + '</tbody></table>';
    }
    function versions(q) {
      var v = q.versions || []; if (v.length < 2) return ''; var n = (v[0].changes || []).length;
      return '<details class="lp-more" id="qp-vers"><summary><h3>Earlier versions' + (n ? ', and what changed' : '') + '</h3></summary>' + v.slice(0, -1).map(function (x, i) { return '<div class="qp-ver"><h4>Version ' + esc(x.version) + (x.made_on ? ', ' + esc(fd(x.made_on)) : '') + '</h4>' + diff(x, v[i + 1]) + '</div>'; }).join('') +
        '<div class="qp-ver"><h4>Version ' + esc(v[v.length - 1].version) + (v[v.length - 1].made_on ? ', ' + esc(fd(v[v.length - 1].made_on)) : '') + '</h4><p>The first one' + (money(v[v.length - 1][MONEY]) ? ', at ' + money(v[v.length - 1][MONEY]) : '') + '. Only the newest version can be booked.</p></div></details>';
    }
    function answers(q) {
      var a = (q.answers || []).filter(function (x) { return x && x.said; }); if (!a.length) return ''; var ST = { open: 'Sent to EFG.', taken: 'EFG has it.', cannot: 'EFG can\u2019t do this one as quoted.', seen: 'EFG read it.', replaced: 'A later answer or version took its place.', settled: '' };
      return '<details class="lp-more" id="qp-said"><summary><h3>What you told us</h3></summary><ul class="lp-hist">' + a.map(function (x) { var r = REASON[x.reason] && x.reason !== 'other' ? ' ' + REASON[x.reason] + '.' : ''; return '<li><b>' + (x.said === 'yes' ? 'Yes' : 'Not this time') + ', version ' + esc(x.version) + '</b><span class="lp-src">' + esc(L.at(x.at)) + '</span><span>' + r + (x.note ? ' \u201c' + esc(x.note) + '\u201d' : '') + ' ' + (ST[x.state] || '') + (x.reply ? ' EFG: ' + esc(x.reply) : '') + '</span></li>'; }).join('') + '</ul></details>';
    }
    function specs(q) { return '<div class="pt-spec">' + FIELD.map(function (f) { var v = f[0] === MONEY || f[0] === 'valid_until' ? '' : show(q, f[0]); return v ? '<div class="row"><b>' + f[1] + '</b><span>' + esc(v) + '</span></div>' : ''; }).join('') + (q.po ? '<div class="row"><b>Your PO</b><span>' + esc(q.po) + '</span></div>' : '') + '</div>'; }
    /* The one box with the rate and what can be done now. */
    function door(q, d) {
      var s = state(q), rate = money(q[MONEY]), g = good(q, d), book = q.stands === 'open' && !yes(q) && rate, no = word(q, 'no'), again = q.stands === 'expired' || q.stands === 'refused', late = !q.pickup_on || q.pickup_on < d;
      return '<div class="qp-do"><p class="qp-l">' + (q.stands === 'open' || q.stands === 'taken' || q.stands === 'won' ? 'Rate' : 'Quoted' + (q.made_on ? ' ' + esc(fd(q.made_on)) : '')) + (o.sample ? ', made up' : '') + '</p><p class="qp-fig">' + (rate || (q.stands === 'taken' || q.stands === 'won' ? '<small>EFG sends you the final rate.</small>' : '<small>No rate on this one yet.</small>')) + '</p>' +
        (g ? '<p class="qp-good">' + esc(g) + '.</p>' : '') + (s[2] ? '<p class="qp-st"><b>' + esc(s[2]) + '</b> ' + esc(s[3]) + '</p>' : '') + '<p class="lp-say" role="status" tabindex="-1"></p>' +
        (book ? '<div class="qp-acts" id="qp-acts"><button class="btn' + (no ? ' line' : '') + '" id="qp-book" type="button">Book this' + (no ? ' after all' : '') + '</button>' + (no ? '' : '<button class="btn line" id="qp-no" type="button">Not this time</button>') + '</div>' : '') +
        (q.stands === 'won' ? '<div class="qp-acts"><a class="btn line" href="#/loads">Go to Loads</a></div>' : '') +
        (again ? '<form class="msgf qp-ask" id="qp-ask" novalidate>' + (late ? '<div class="fld"><label for="qp-on">' + (q.pickup_on ? 'New pickup day' : 'Pickup day') + '</label><input id="qp-on" type="date" min="' + esc(L.today()) + '" aria-describedby="qp-on-e"><p class="err" id="qp-on-e" role="alert" hidden></p></div>' : '<p class="err" role="alert" hidden></p>') + '<button class="btn" type="submit">Ask again</button><p class="fine">Same lane and freight. The old rate does not come along: you get a new one.</p></form>' : '') +
        (q.stands === 'closed' || q.stands === 'replaced' ? '<div class="qp-acts"><button class="btn" id="qp-like" type="button">Ask again</button></div>' : '') + '</div>';
    }
    function page(q, qs, d) {
      var x = pairOf(q, qs)[0], link = o.mail ? o.mail(q) : '';
      return '<div class="pt-card pt-wide qp qp-one"><a class="more pt-back" href="#/quotes">Quotes</a><div class="pt-lh"><div><div class="label">Quote Q-' + esc(q.quote) + (q.version > 1 ? ', version ' + esc(q.version) : '') + '</div><h2 data-focus tabindex="-1">' + lane(q) + '</h2></div>' + chip(q) + '</div>' +
        window.EFGApp.who(link || 'ask', 'Ask a question') + '<p class="qp-hint" id="qp-hint" role="status"></p>' +
        '<div class="qp-g">' + door(q, d) + '<section class="qp-what" aria-labelledby="qp-h-what"><h3 id="qp-h-what">What this quote covers</h3>' + specs(q) + '</section></div>' + (x ? pairHtml(q, x, d) : '') +
        '<div class="qp-folds">' + versions(q) + answers(q) + '</div><p class="ap-all qp-more"><a href="#/quotes/' + esc(q.quote) + '/print">A copy for your files</a>' + (q.stands !== 'closed' && q.stands !== 'replaced' && q.stands !== 'updating' ? '<button class="pt-linkbtn" id="qp-like" type="button">New request like this one</button>' : '') + '</p></div>';
    }
    function find(n, then) {
      var live = wait();
      load().then(function (g) {
        if (!live()) return; if (!on) { o.form(false, false); return; }
        return Promise.all([one(n), requests().catch(function () { return []; })]).then(function (a) {
          if (!live()) return; var q = list(a[0] && a[0].quotes)[0]; if (q) withPo([q], a[1]);
          if (!q) { o.app.mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">We can\u2019t find that quote</h2><p class="pt-lede">The link may be old or cut short. Every quote we sent you is in the list.</p><a class="btn line" href="#/quotes">Back to your quotes</a></div>', 'quotes', 'Quote not found'); return; }
          then(q, list(g.quotes), day(a[0]));
        });
      }).catch(function () { if (live()) { if (on) lost('We can\u2019t show this quote right now'); else o.form(false, false); } });
    }
    function quote(n) { find(n, function (q, qs, d) { o.app.mount(page(q, qs, d), 'quotes', 'Quote Q-' + q.quote, !!tell); bind(q, d); said(); }); }

    /* The same words sent again after a fault carry the same key: the office takes them once. */
    function keyed(words) { var t = JSON.stringify(words), w = {}, k; if (last.t !== t) last = { t: t, k: key() }; for (k in words) w[k] = words[k]; w.key = last.k; return w; }
    function bind(q, d) {
      var acts = $('#qp-acts', view), out = $('.qp-do .lp-say', view), live = o.app.now();
      function shut(id) { $('#qp-pan', view).remove(); acts.hidden = false; $(id, view).focus(); }
      function panel(html, id) { acts.hidden = true; out.textContent = ''; acts.insertAdjacentHTML('afterend', '<div class="qp-pan" id="qp-pan">' + html + '<p class="err" id="qp-err" role="alert" hidden></p></div>'); $('#qp-pan h3', view).focus(); $('#qp-back', view).addEventListener('click', function () { shut(id); }); }
      function answer(b, words, thanks) {
        var e = $('#qp-err', view), was = b.textContent; b.disabled = true; b.textContent = 'Sending\u2026'; e.hidden = true;
        S.say(keyed(words)).then(function (r) { return r && r.ok ? '' : r && WHY[r.why] ? r.why : 'shape'; }, function () { return 'fault'; }).then(function (bad) {
          if (!live()) { fresh(); return; }
          if (bad === 'fault' || bad === 'long' || bad === 'busy' || bad === 'off') { b.disabled = false; b.textContent = was; e.textContent = bad === 'fault' ? FAULT : WHY[bad]; e.hidden = false; return; }
          last = {}; fresh(); tell = bad ? WHY[bad] : thanks; o.app.next(); quote(q.quote);      // it is drawn again from what the office says now, also when the quote moved in between
        });
      }
      var b = $('#qp-book', view); if (b) b.addEventListener('click', function () {
        panel('<h3 tabindex="-1">Book this load?</h3><p class="qp-sum"><b>' + lane(q) + '</b>' + (q.pickup_on ? '<span>Pickup ' + esc(long(q.pickup_on)) + '</span>' : '') + '<span>' + money(q[MONEY]) + '</span></p><p>Your yes goes to Luke. <b>' + NOT_YET.replace('EFG confirms', 'we confirm') + '</b></p><div class="qp-acts"><button class="btn" id="qp-yes" type="button">Yes, book it</button><button class="btn line" id="qp-back" type="button">Go back</button></div>', '#qp-book');
        $('#qp-yes', view).addEventListener('click', function () { answer(this, { quote: +q.quote, version: +q.version, said: 'yes' }, 'We have your yes. ' + NOT_YET); });
      });
      var n = $('#qp-no', view); if (n) n.addEventListener('click', function () {
        panel('<h3 tabindex="-1">Not this time</h3><p>Thank you for telling us. If you like, say why.</p><div class="qp-why" role="group" aria-label="Why, optional">' + Object.keys(REASON).filter(function (r) { return r !== 'other'; }).map(function (r) { return '<button type="button" data-r="' + r + '" aria-pressed="false">' + REASON[r] + '</button>'; }).join('') + '</div><div class="msgf"><div class="fld"><label for="qp-n">Anything else <span class="req">Optional</span></label><input id="qp-n" type="text" maxlength="500" autocomplete="off"></div></div><div class="qp-acts"><button class="btn" id="qp-send" type="button">Send</button><button class="btn line" id="qp-back" type="button">Go back</button></div>', '#qp-no');
        $$('.qp-why button', view).forEach(function (x) { x.addEventListener('click', function () { var was = x.getAttribute('aria-pressed') === 'true'; $$('.qp-why button', view).forEach(function (y) { y.setAttribute('aria-pressed', y === x && !was ? 'true' : 'false'); }); }); });
        $('#qp-send', view).addEventListener('click', function () { var r = $('.qp-why [aria-pressed=true]', view), t = trim($('#qp-n', view).value), w = { quote: +q.quote, version: +q.version, said: 'no', reason: r ? r.getAttribute('data-r') : 'other' }; if (t) w.note = t; answer(this, w, 'Thank you. We have it.'); });
      });
      var f = $('#qp-ask', view); if (f) f.addEventListener('submit', function (e) {
        e.preventDefault(); var i = $('#qp-on', f), er = $('.err', f), go = $('[type=submit]', f), w = { kind: 'update', quote: +q.quote, version: +q.version };
        function bad(t) { er.textContent = t; er.hidden = false; if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
        er.hidden = true; if (i) { i.removeAttribute('aria-invalid'); if (!i.value || i.value < L.today()) { bad('Pick today or a later day.'); return; } w.on = i.value; }
        go.disabled = true; S.ask(keyed(w)).then(function (r) {
          if (r && r.ok) { last = {}; fresh(); tell = r.same ? 'You asked for this already' + (r.pickup_on ? ', for pickup ' + fd(r.pickup_on) : '') + '. We have it, and nothing new was sent.' : 'We have your request. The new rate shows here when Luke sends it.'; if (live()) location.hash = '#/quotes'; return; }
          go.disabled = false; if (live()) bad(r && WHY[r.why] || WHY.shape);
        }, function () { go.disabled = false; if (live()) { er.textContent = FAULT; er.hidden = false; } });
      });
      var k = $('#qp-like', view); if (k) k.addEventListener('click', function () { o.again(q, reuse(q)); });
      var a = $('button#pw-go', view); if (a) a.addEventListener('click', function () { $('#qp-hint', view).textContent = 'In your own portal this opens an email to Luke with the quote number filled in.'; });
    }

    /* ---------------------------------------------------------------- one page for their files. What the quote says and nothing more: no terms */
    function print(n) {
      find(n, function (q, qs, d) {
        var s = $('.ab-logo svg'), t = $('.ab-tel'), tel = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent), mail = $('.af a[href^="mailto:"]'), rate = money(q[MONEY]), open = q.stands === 'open' || q.stands === 'taken' || q.stands === 'won', st = state(q);
        function row(k, v) { return v ? '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>' : ''; }
        o.app.mount('<div class="pp qp-print"><div class="pp-hide"><a class="more pt-back" href="#/quotes/' + esc(q.quote) + '">Back to quote Q-' + esc(q.quote) + '</a><div class="ap-h"><h2 data-focus tabindex="-1">A copy for your files</h2></div><div class="fact pp-acts"><button class="btn" id="qp-pr" type="button">Print or save as PDF</button></div></div>' +
          '<div class="pp-sheet"><div class="pp-top">' + (s ? s.outerHTML.replace(/#FFFFFF/gi, '#14263D') : '<b>Engineered Freight Group</b>') + '<div><h3>Freight quote</h3></div></div>' +
          '<div class="qp-ph"><p class="pp-no1"><span>Quote number</span><b>Q-' + esc(q.quote) + '</b></p><dl><div><dt>Version</dt><dd>' + esc(q.version) + '</dd></div>' + (q.made_on ? '<div><dt>Date</dt><dd>' + esc(L.fdate(q.made_on)) + ', ' + esc(q.made_on.slice(0, 4)) + '</dd></div>' : '') + '</dl></div>' +
          '<dl class="pp-dl">' + row('For', esc(o.company ? o.company() : '')) + row('Your PO', esc(q.po || '')) + FIELD.map(function (f) { return f[0] === MONEY || f[0] === 'valid_until' ? '' : row(f[1], esc(show(q, f[0]))); }).join('') + '</dl>' +
          '<div class="qp-prate"><p><span>Rate</span><b>' + (rate || 'EFG sends you the final rate') + '</b></p>' + (q.valid_until ? '<p><span>' + (open && q.valid_until >= d ? 'Good through' : 'Was good through') + '</span><b>' + esc(L.fdate(q.valid_until)) + ', ' + esc(q.valid_until.slice(0, 4)) + '</b></p>' : '') + '</div>' +
          (q.stands === 'open' && !yes(q) ? '' : '<p class="pp-small">' + esc(st[2]) + (q.stands === 'taken' || yes(q) ? ' ' + NOT_YET : '') + '</p>') +
          '<p class="pp-small">Quoted by Luke Reiter, Engineered Freight Group' + (tel ? ', ' + tel[0] : '') + (mail ? ', ' + esc(mail.textContent) : '') + '.</p><p class="pp-foot">Printed ' + esc(L.at(new Date().toISOString())) + '.' + (o.sample ? ' <b>Sample, not a real quote. The rate is made up.</b>' : '') + '</p></div></div>', 'quotes', 'Quote Q-' + q.quote + ', a copy');
        $('#qp-pr', view).addEventListener('click', function () { var was = document.title; document.title = 'EFG quote Q-' + q.quote + ' version ' + q.version; window.print(); document.title = was; });
      });
    }

    /* ---------------------------------------------------------------- a request through the office's door, once
     * file(words) -> {how: 'in', ref}        the office has it.
     *                {how: 'no', why}        the office does not have it, for sure: the form may go the way it always went.
     *                {how: 'lost'}           nobody can say. It must not go another way. Pressed again, it carries the same key, so the office still takes it once. */
    var away = {};      // words that went the old way already: they stay on it
    function file(words) {
      var t = JSON.stringify(words), w = keyed(words), had = null; if (away[t]) return Promise.resolve({ how: 'no', why: 'away' });
      function refs() { return S.requests().then(function (g) { return g && g.on === true && Array.isArray(g.requests) ? g.requests : null; }); }
      function done(r) { if (r && r.ok) { last = {}; asks = null; return { how: 'in', ref: r.ref || '' }; } if (r && r.ok === false) { away[t] = 1; if (r.why === 'off') { on = false; first = null; } return { how: 'no', why: r.why || '' }; } throw new Error('no answer'); }
      return refs().then(function (a) { had = a && a.map(function (r) { return r.ref; }); }, function () { /* the last look below then proves nothing */ }).then(function () {
        return S.ask(w).then(done).catch(function () {
          return S.ask(w).then(done).catch(function (e) {
            if (e.said !== 403 || !had) return { how: 'lost' };      // cut off on the way: it may have come in
            return refs().then(function (a) {      // refused twice in plain words. Is it there all the same?
              if (!a) return { how: 'lost' }; var f = words.fields, hit = a.filter(function (r) { return had.indexOf(r.ref) < 0 && plain(r.pickup) === plain(f.pickup_city) && plain(r.delivery) === plain(f.delivery_city); })[0];
              if (hit) { last = {}; asks = null; return { how: 'in', ref: hit.ref }; } away[t] = 1; return { how: 'no', why: 'down' };
            }, function () { return { how: 'lost' }; });
          });
        });
      });
    }

    /* #/quotes, #/quotes/new, #/quotes/rush, #/quotes/all, #/quotes/5101, #/quotes/5101/print, and the old #/quote, which is the form */
    function route(parts) {
      var a = parts[1] || '';
      if (parts[0] === 'quote' || a === 'new' || a === 'rush') o.form(a === 'rush', on === true);
      else if (a === 'all') all();
      else if (/^\d{1,8}$/.test(a)) { if (parts[2] === 'print') print(a); else quote(a); }
      else lists();
    }
    return { route: route, load: load, file: file, fresh: fresh, forget: forget, isOn: function () { return on === true; }, tell: function (t) { tell = t; } };
  }

  window.EFGQuotes = { make: make, money: money, reuse: reuse, key: key };
})();
