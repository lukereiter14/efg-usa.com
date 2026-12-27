/* EFG Portal: the frame around every screen, the menu and the list of loads. Plain JavaScript, no libraries.
 *
 * Two pages draw with this file: the customer portal (portal.js, real loads after sign-in) and the sample (portal-sample.js, made-up loads). There is no second copy of a list or of the menu.
 * One load is drawn by load-page.js (window.EFGLoad), also for both.
 *
 * This file asks nobody for anything. The page hands in where its loads and quotes come from (o.source) and which screens it has (o.screens); this file draws, and calls back.
 *
 * RULES IT KEEPS
 *   Four entries in the menu and no more: Loads, Get a quote, Messages, Market. Papers, the account, the settings and what is new stand under the person's name. The planning tools stand there too, and under the request.
 *   An answer that comes back after the person has moved on, or picked another company, draws nothing.
 *   This file never works out by itself that a load is late, and never says that all is well: EFG decides what is shown (EFGLoad.shown), and this file cannot know what is held. "No loads" is never said when the office did not answer.
 *   No price is ever in a list. Nothing is stored on the device by this file.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, city = L.city;
  var MENU = [['loads', 'Loads'], ['quotes', 'Get a quote'], ['messages', 'Messages'], ['market', 'Market']];      // the order never changes
  var UNDER = [['paperwork', 'Papers'], ['report', 'Monthly report'], ['heavy', 'Heavy haul'], ['tools', 'Tools'], ['account', 'Account'], ['settings', 'Settings'], ['news', 'What\u2019s new']];      // under the person's name. The report stands there once a load was delivered, Heavy haul once a load has permits
  var OLD = { '': 'loads', home: 'loads', load: 'loads', quote: 'quotes', contact: 'messages', papers: 'paperwork', password: 'settings' };      // addresses people have saved, and the screen each one opens
  var FIRST = 20, FIND = 3;      // rows before "Show all", and the number of loads from which on a search helps
  /* Moving tonight is not named here: a customer never sees it until HQ sends night_ok (tools/PORTAL-PAPERS.md). */
  /* A third word: the line shows only once the office sends that about a load, so nothing is promised that it cannot show yet. */
  var NEWS = [
    ['Getting a quote', [['Paste the email you have', 'Put it under \u201cTell us about the load\u201d. We fill in the cities, the days and the trailer we find, and your own words go along whole.'], ['More than one trailer', 'Pick every trailer that works. Ask for one rate for any of them, or a rate for each.'], ['Pickup today', 'One button sets the pickup to today and marks the request urgent.'],
      ['What you sent stays', 'A request you send from this device stays under Loads until the rate is here.'], ['Finish it later', 'A request you started waits on your device until you send it or sign out.'], ['A note when the days look tight', 'When the days look tight for one driver, a note says so. You can always send it.']], '#/quotes/new', 'Get a quote'],
    ['On a load', [['Where it is', 'The last reported place on a map with every stop, the next stop, the appointment and the expected arrival.'], ['Check the truck before you load it', 'The carrier, the USDOT number and the truck number, as soon as we have them.', 'carrier'], ['Repeat this shipment', 'The same way or back the other way. You pick the new day and send it.'], ['Heavy haul', 'The size, the permits state by state, the escorts and the roads, on a page of its own.', 'heavy'], ['Follow a load', 'Press Follow on a load and it stands under Following in Loads. What is new since your last look is marked.'],
      ['Copy the status', 'One press, and it is ready to paste in an email.'], ['Add to your calendar', 'A calendar file with the pickup and delivery times.'], ['Search by any number', 'Serial numbers, containers and piece marks too, when they are on the load.']], '#/loads', 'Loads'],
    ['All your loads at once', [['The week', 'Every pickup and delivery by day, for all places or one. It prints on wide paper for the dock and goes into your calendar as one file.'], ['The map', 'Every open load on one map, at the last reported place or its stop.'], ['Your lanes', 'The lanes you shipped or had quoted. A new request takes the towns, the trailer and the freight along.'], ['Status note', 'One table of your open loads, ready to paste in an email.'], ['Wall screen', 'Your open loads on a screen in the shipping office. It keeps itself up to date.']], '#/week', 'See the week'],
    ['Papers and prints', [['Pages to print', 'A gate pass for the guard, a tag for each piece, a packing list from your spreadsheet, and a page for accounts payable with the POD and your PO.'], ['Before and after photos', 'Side by side, when we have a photo from the pickup and one from the delivery.'], ['Find any paper', 'By PO, load number, town or month. Tick what you need and download it in one press. What is still missing stands there too.'], ['A month on one page', 'Loads, on time, lanes and trailers for your boss, ready to print.', 'ontime'], ['Files named your way', 'PO first, then the date, or any order you like. Set it once in Settings.'], ['Export with your columns', 'Pick, order and rename the columns. Excel and CSV both follow.']], '#/paperwork', 'Papers'],
    ['The market', [['The market report', 'Steel, machinery, building, trucks and diesel in charts, with a short report on Mondays.']], '#/market', 'Market']
  ];

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return [].slice.call((ctx || document).querySelectorAll(sel)); }
  function trim(x) { return String(x == null ? '' : x).trim(); }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }
  function key(l) { return l.uid || l.id; }      // the load's own id where there is one: two loads can share a number
  function place(p) { return city(p) || 'City not set yet'; }

  /* ", 4 stops" behind the route of a load or a quote with more than two. */
  function more(n) { return n > 2 ? ', <span class="nb">' + n + ' stops</span>' : ''; }
  function stopsN(l) { var a = L.stops(l); return a ? L.total(l, a) : 0; }

  /* ---------------------------------------------------------------- what a load says about itself */
  function over(l) { return l.status === 'delivered' || l.status === 'cancelled' || l.status === 'quote'; }
  function known(l) { return L.stages.some(function (s) { return s.key === l.status; }); }
  function good(iso) { return !!iso && !isNaN(Date.parse(iso)); }
  function day(l, which) {      // the day of the pickup or the delivery, Central time
    var s = l.facts && l.facts[which]; if (s && good(s.from)) return L.dayIso(s.from);
    return (s && s.date) || (l[which] && l[which].date) || '';
  }
  function comes(l) {      // when it is expected, if that is still ahead
    if (L.there(l)) return '';
    var t = l.facts ? l.facts.eta && l.facts.eta.at : l.expectedAt;
    return good(t) && Date.parse(t) > Date.now() ? t : '';
  }
  /* The live lines of a load without dated facts. Only for one that is on its way. */
  function lines(l) {
    if (over(l)) return [];
    var out = [], at = l.last ? L.at(l.last.at) : '', e = comes(l);
    if (l.last && at) out.push('Last update: near ' + city(l.last) + ', ' + at);
    if (e) out.push('Expected delivery ' + L.at(e));
    else if (l.status === 'loaded' && day(l, 'delivery') >= L.today()) out.push('Delivery day ' + L.fdate(day(l, 'delivery')));
    return out;
  }
  function metas(list, flag) { return list.map(function (t) { return '<span class="pt-meta ' + (flag ? 'lp-flag' : 'pt-live') + '">' + esc(t) + '</span>'; }).join(''); }
  var OLDER = 'We do not have the latest on this one';
  function older(l, heard) { return heard && l.told === false && !over(l) ? [OLDER] : []; }      // heard: the office answered. A load of our own list that it did not send says so, on Home and in the list
  function latest(l, heard) {
    if (older(l, heard).length) return metas([OLDER].concat(lines(l)));
    return l.facts ? L.card(l) : metas(lines(l));
  }

  /* 1. what needs attention: what EFG has shown. A load without dated facts has none. */
  function needs(l) { return l.facts ? L.needs(l) : []; }
  function rank(l) { var i = ['late', 'problem'].indexOf(needs(l)[0][0]); return i < 0 ? 2 : i; }      // the late ones first
  /* 2. moving today */
  /* The pickup day has passed and the load is not known as loaded: it may be late, and that is told by EFG, not by a load that "arrives today". Once it is shown as late, it is back in both lists. */
  function waits_(l) { var d = day(l, 'pickup'); return !!d && d < L.today() && !(l.facts && l.facts.late) && (l.status === 'unpicked' || l.vague && l.status === 'pickup' || /^(open|covered|dispatched)$/.test(l.status)); }
  function moving(l) { var t = L.today(); return !over(l) && !waits_(l) && (l.status === 'pickup' || l.status === 'loaded' || day(l, 'pickup') === t || day(l, 'delivery') === t || (L.stops(l) || []).some(function (s) { return stopDay(s) === t; })); }
  function stopDay(s) { return s.status === 'done' ? '' : good(s.from) ? L.dayIso(s.from) : s.day || ''; }
  function late(l) { return !!l.facts && l.facts.late === 'eta_late' && !!comes(l); }      // late is one line, and that line has the expected time in it: it is not said again
  function todaySays(l, heard) {
    var t = L.today(), out = older(l, heard), there = L.there(l), e = late(l) ? '' : comes(l), seen = l.facts ? l.facts.place : l.last;
    function when(k) { var s = l.facts && l.facts[k]; return s && s.how === 'appointment' && good(s.from) ? ', ' + L.win(s.from, s.to) : ''; }
    if (there && !L.stops(l)) out.push(L.thereSay(there));
    var all = L.stops(l);
    if (all) all.forEach(function (s) { if (s.status === 'there') out.push('At ' + L.nthSay(l, s) + ', ' + city(s) + (s.at ? ', ' + L.near(s.at) : '')); else if (stopDay(s) === t) out.push(L.nthSay(l, s).replace('s', 'S') + ' is today, ' + city(s) + (good(s.from) ? ', ' + L.win(s.from, s.to) : '')); });
    else {
      if (day(l, 'pickup') === t && l.status !== 'loaded') out.push('Pickup is today in ' + place(l.origin) + when('pickup'));
      if (day(l, 'delivery') === t && !there) out.push('Delivery is today in ' + place(l.dest) + when('delivery'));
    }
    if (seen && seen.city && L.at(seen.at) && !there) out.push('Near ' + city(seen) + ', ' + L.at(seen.at));
    if (e) out.push('Expected in ' + place(l.dest) + ' ' + L.at(e));
    if (!out.length && late(l)) return '';
    if (!out.length && all) out = arriving([l]).map(function (x) { return x.t; });      // a load with more stops: the next delivery on the road, with its town and time
    return metas(out.length ? out : [l.told === false ? OLDER : l.status === 'pickup' ? 'At the pickup' : day(l, 'delivery') > t ? 'Delivery day in ' + place(l.dest) + ' ' + L.fdate(day(l, 'delivery')) : 'On its way']);
  }
  /* 3. arriving next: by the expected time, else by the delivery day */
  function arriving(loads) {
    return loads.filter(function (l) { return !over(l) && !waits_(l); }).map(function (l) {
      var e = comes(l), d = day(l, 'delivery'), s = l.facts && l.facts.delivery, x = L.nextStop(l, 'delivery'), all = L.stops(l);
      if (x) {      // the next delivery on the road, not the last one
        var w = ', ' + L.nthSay(l, x), xd = stopDay(x), end = all[all.length - 1].n === x.n;
        if (x.status === 'there') return { l: l, k: L.today() + '~', t: 'At the delivery in ' + city(x) + w };
        if (!(end && e)) return !xd || xd < L.today() ? null : { l: l, k: xd + (good(x.from) ? new Date(x.from).toISOString() : '~'), t: (good(x.from) && x.how === 'appointment' ? 'Delivery in ' + city(x) + ', ' + L.win(x.from, x.to) : 'Delivery day in ' + city(x) + ' ' + L.fdate(xd)) + w };
        return { l: l, k: L.dayIso(e) + new Date(e).toISOString(), t: 'Expected in ' + city(x) + ' ' + L.at(e) + w };
      }
      if (e) return { l: l, k: L.dayIso(e) + new Date(e).toISOString(), t: 'Expected in ' + place(l.dest) + ' ' + L.at(e) };
      if (!d || d < L.today()) return null;      // no day, or a day that has passed: that is not "next"
      return { l: l, k: d + '~', t: L.there(l) ? L.thereSay(L.there(l)) : s && s.how === 'appointment' && good(s.from) ? 'Delivery in ' + place(l.dest) + ', ' + L.win(s.from, s.to) : 'Delivery day in ' + place(l.dest) + ' ' + L.fdate(d) };
    }).filter(Boolean).sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
  }

  /* What one row of the list says: what EFG has shown, then today, else what comes next with its town. */
  function saysOf(l, heard) { var H = window.EFGHeavy, p = H ? H.permits(l) : ''; return says_(l, heard) + (p ? metas(['Permits: ' + p]) : ''); }
  function says_(l, heard) {
    var flags = l.facts ? L.flags(l) : '', x, p;
    if (l.status === 'delivered' && l.facts) { x = l.facts.steps.filter(function (s) { return s.key === 'delivered' && s.done; })[0]; return flags + metas([x && x.at ? 'Delivered ' + L.at(x.at) : 'Delivered'].concat(l.facts.milestone === 'pod' ? ['The POD is here'] : [])); }
    if (over(l) || waits_(l)) return latest(l, heard);
    if (moving(l)) return flags + todaySays(l, heard);
    if (l.facts && !L.stops(l) && /^(open|covered|dispatched)$/.test(l.status)) { p = l.facts.pickup || {}; if (p.how === 'appointment' && good(p.from)) return flags + metas(older(l, heard).concat('Pickup in ' + place(l.origin) + ', ' + L.win(p.from, p.to))); if (day(l, 'pickup')) return flags + metas(older(l, heard).concat('Pickup in ' + place(l.origin) + ', no set time yet')); }
    if (late(l)) return flags + metas(older(l, heard));
    x = arriving([l])[0]; return x ? flags + metas(older(l, heard).concat(x.t)) : latest(l, heard);
  }
  /* The order: what EFG has flagged, what is on the road, what comes next by its day, a trouble that is handled already, then what is behind us. */
  function order(a, b) {
    function g(l) { var n = needs(l); return n.length && !n[0][4] ? 0 : over(l) ? 3 : n.length ? 2.5 : /^(pickup|loaded)$/.test(l.status) ? 1 : 2; } var x = g(a), y = g(b), k; if (x !== y) return x - y;
    if (!x) return rank(a) - rank(b); k = x === 2 ? 'pickup' : 'delivery'; var d = day(a, k) || day(a, 'pickup') || '9', e = day(b, k) || day(b, 'pickup') || '9'; if (d === e) return 0; return (d < e ? -1 : 1) * (x === 3 ? -1 : 1);
  }

  /* ---------------------------------------------------------------- one row: a table on wide screens, a stacked row on a phone */
  function row(l, says) {
    function when(k, name) { var d = L.fdate(day(l, k)); return '<span class="c-day' + (d ? '' : ' none') + '"><span class="lb">' + name + ' </span>' + (d ? esc(d) : '<span class="pt-sr">no day yet</span>') + '</span>'; }
    var w = l.weightLb ? String(l.weightLb).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' lb' : '', what = [l.equipment, w].filter(Boolean).join(', ');
    return '<li><a class="pt-load" href="#/load/' + encodeURIComponent(key(l)) + '"><span class="c-id"><b class="pt-lid">' + esc(l.id) + '</b> ' + L.refs(l) + '</span>' +
      '<span class="c-rt"><b class="pt-route">' + (L.lane(l) ? esc(place(l.origin)) + ' <i>to</i> ' + esc(place(l.dest)) : 'Cities not set yet') + more(stopsN(l)) + '</b>' + (what ? '<span class="pt-meta">' + esc(what) + '</span>' : '') + '</span>' +
      '<span class="c-st">' + (l.facts ? L.chip(l) : L.tag(l.status)) + '</span>' + when('pickup', 'Pickup') + when('delivery', 'Delivery') + '<span class="c-now">' + says + '</span></a></li>';
  }
  function table(rows, last, id) {
    return '<div class="ap-cols" aria-hidden="true"><span>Load</span><span>Route</span><span>Stage</span><span>Pickup</span><span>Delivery</span><span>' + last + '</span></div><ul class="pt-loads"' + (id ? ' id="' + id + '"' : '') + '>' + rows + '</ul>';
  }

  /* ---------------------------------------------------------------- search: spaces, dashes, dots, slashes and capitals make no difference */
  function plain(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s\-\u2010-\u2015.,/\\#]+/g, ''); }
  /* The serial number, container or piece mark that a search found the load by: the row does not show these, so it says so. */
  var SEEK = { serial: 'Serial', container: 'Container', mark: 'Mark' };
  function by(l, q) {
    q = plain(q); if (!q) return ''; var h = (l.refs || []).filter(function (r) { return SEEK[r.kind] && (plain(r.value).indexOf(q) >= 0 || plain(r.kind + r.value).indexOf(q) >= 0); })[0], w = !h && (l.words || []).filter(function (x) { return plain(x).indexOf(q) >= 0; })[0];
    return h ? metas([SEEK[h.kind] + ' ' + h.value]) : w ? metas(['Mark ' + w + ', on your packing list']) : '';
  }
  function finds(l, q) {
    var both = String(q || '').toLowerCase().replace(/^\s*from\s+/, '').split(/\s*(?:&|\bto\b|\band\b|->|\u2192)\s*/).map(plain).filter(Boolean); q = plain(q); if (!q || !both.length) return true;
    var words = [l.id, l.ref, l.number, L.stageName(l.status), l.commodity, l.equipment, city(l.origin) + ' to ' + city(l.dest), l.origin.city + ' to ' + l.dest.city];
    (l.refs || []).forEach(function (r) { words.push(r.value, r.kind + r.value); }); (l.words || []).forEach(function (w) { words.push(w); });
    (L.stops(l) || []).forEach(function (s) { words.push(city(s), s.site); }); if (stopsN(l)) words.push(stopsN(l) + ' stops');
    function has(q) { return words.some(function (w) { return plain(w).indexOf(q) >= 0; }); } return has(q) || both.every(has);
  }

  /* ================================================================ the frame
   * make(o) -> the app.
   *   o.source   { loads() -> Promise<{loads, answered, linked, company}>, quotes() -> Promise<{on, quotes}>, again() }      answered: the office answered. linked false: no company yet. company: its name, for the first screen of a customer with no loads
   *   o.screens  { load(id), quotes(parts), messages(parts), tools(hash), account(parts), settings(parts) }
   *   o.papers   papers-prints.js, when the page has it: Following, the export, and the page at #/paperwork
   *   o.sample   made-up loads, and everything is shown
   *   o.title    what stands in front of a screen's name in the tab.      o.contact  how to reach us, for the end of a sentence
   */
  /* Who the customer deals with. One quiet row under the heading of a load and of the quote request, and nowhere else on that screen. The number is the one in the bar: it is written once.
   * The photo is for the signed-in portal and the sample only, never for the log in page (Luke, Dec 23 2026).  act: 'form' opens the "please contact me" choice on the load (load-page.js), a mailto address opens an email, nothing leaves the button out. */
  function who(act) {
    var t = $('.ab-tel'), n = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent), say = 'Contact me about this';
    return '<div class="pw"><img src="assets/img/luke-reiter-480.webp" width="480" height="480" alt=""><div class="pw-t"><h3>Your EFG contact</h3><b>Luke Reiter</b>' + (n ? '<span>Direct line <a href="' + esc(t.getAttribute('href')) + '">' + n[0] + '</a></span>' : '') +
      '<span>Email <a href="mailto:luke.reiter@efg-usa.com">luke.reiter@efg-usa.com</a></span>' +
      '<span class="pw-r">Contact Luke any time.</span></div>' +
      (act ? '<div class="pw-ask">' + L.when() : '') + (act === 'form' ? '<button class="btn line" id="pw-go" type="button" aria-controls="lp-problem">' + say + '</button>' : act ? '<a class="btn line" id="pw-go" href="' + esc(act) + '">' + say + '</a>' : '') + (act ? '</div>' : '<p class="pw-cr">First load with us? There is one setup step. ' + CREDIT + '</p>') + '</div>';
  }
  /* Where a customer sets up credit: our page, which leads to Resolve's form. It opens beside the portal, so nobody is signed out or loses a request half typed. */
  var CREDIT = '<a href="https://efg-usa.com/credit" target="_blank" rel="noopener">Set up credit</a>';
  var CREDIT_PART = ['credit', 'Credit', '<p>The credit application is the only thing we need from you to get set up. Resolve Logistics handles credit and billing for the loads we arrange. The first load moves after credit is approved.</p><p class="ap-all">' + CREDIT + '</p>'];      // for Account
  /* A request went in: the form gives way to who has it. The row with Luke's name moves into the words, so it stands there once. mode: 'real' it was sent, 'mail' an email is waiting to be sent. */
  function received(card, mode) {
    var done = $('.pt-done', card), w = $('.pw', card);
    done.setAttribute('data-dm', mode); $$('.label,h2,.pt-lede,.pt-carried,form', card).forEach(function (n) { if (!done.contains(n)) n.hidden = true; });
    if (mode === 'real' && w) { w.classList.add('pw-big'); $('.pt-sum', done).insertAdjacentElement('beforebegin', w); }
    done.hidden = false; done.focus({ preventScroll: true }); try { done.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e) { /* old browser */ }
    return $('h2.pt-d-' + mode, done).textContent;
  }

  function make(o) {
    var view = $('#pt-view'), nav = $('#pt-nav'), turn = 0, state = { q: '', filter: 'all', all: false }, F = window.EFGFront, market = window.EFGMarket && window.EFGMarket.make({ view: view, mount: mount, now: now, say: say, source: o.source }), entries;
    if (market) o.screens.market = market.screen;
    /* Week, map, lanes, the status note and the wall screen: portal-views.js, when the page has it. They belong to Loads in the menu. */
    var ways = window.EFGViews && o.carry ? window.EFGViews.make({ view: view, mount: mount, now: now, say: say, source: o.source, map: o.map, carry: o.carry, company: function () { var c = $('#pt-co'); return document.body.classList.contains('two') && c && c.selectedIndex >= 0 ? c.options[c.selectedIndex].text : whose; }, route: function () { route(); } }) : null, whose = '';
    if (ways) Object.keys(ways.screens).forEach(function (k) { o.screens[k] = ways.screens[k]; });
    entries = MENU.filter(function (m) { return m[0] !== 'market' || market; });
    nav.innerHTML = entries.map(function (m) { return '<a href="#/' + m[0] + '" data-v="' + m[0] + '">' + m[1] + '</a>'; }).join('');
    function has(k) { return entries.concat(UNDER).some(function (m) { return m[0] === k; }) || !!o.screens[k]; }

    function say(t) { var n = $('#pt-say'); if (n) { n.textContent = ''; setTimeout(function () { n.textContent = t; }, 30); } }
    function title(t) { document.title = (o.title || '') + t + ' | EFG Portal'; }
    /* A new screen: it takes the place of the old one, the tab says its name, and the focus goes to its heading. quiet: the same screen drawn again. */
    function mount(node, name, t, quiet) {
      view.innerHTML = ''; if (typeof node === 'string') view.innerHTML = node; else view.appendChild(node);
      view.removeAttribute('aria-busy'); view.setAttribute('data-view', name);
      var h = $('[data-focus]', view); title(t || (h ? h.textContent : 'Loads'));
      if (quiet) return;
      var top = view.getBoundingClientRect().top; if (top < 0 || top > window.innerHeight * .6) window.scrollTo(0, 0);
      if (h) { h.focus({ preventScroll: true }); say(h.textContent); }
    }
    function now() { var my = turn; return function () { return my === turn; }; }      // still the same screen?

    function head(t, more) { return '<div class="ap-h"><h2 data-focus tabindex="-1">' + t + '</h2>' + (more || '') + '</div>'; }
    function note(id, h, p, act) { return '<section class="ap-p ap-note" id="' + id + '"><h3>' + h + '</h3><p>' + p + '</p>' + (act || '') + '</section>'; }
    var ASK = '<a class="btn" href="#/quotes/new">Get a quote</a>', AGAIN = '<button class="btn line ap-again" type="button">Try again</button>', MAIL = 'Until then we send updates by email.';
    /* Three things that must never be mixed up: not connected yet, no load yet, and nobody answered. */
    function empty(r) {
      if (r && (r.linked === false || r.answered)) return first(r);
      return note('ap-down', 'We can\u2019t show your loads right now', 'Something went wrong on the way to our office. Try again in a minute, or contact us ' + esc(o.contact) + ' and we will tell you where they are.', AGAIN);
    }
    function behind(r) { return r.answered ? '' : '<p class="ap-behind">We could not get the latest just now, so this list may be behind. <button class="pt-linkbtn ap-again" type="button">Try again</button></p>'; }
    function again() { $$('.ap-again', view).forEach(function (b) { b.addEventListener('click', function () { o.source.again(); route(); }); }); }
    /* The first visit: no load yet. One thing to do, how it goes from there, and what helps meanwhile. No lane is guessed, and nothing says that there is no load: one that is not connected yet is possible.
     * not connected to a company yet: the same page, with that said in one line. */
    function first(r, id) {
      var n = trim(r.company), un = r.linked === false, h = $('.ap-h h2', view); h.textContent = n && !/^\S+[.@]\S+$/.test(n) ? 'Welcome, ' + n : un ? 'Welcome' : 'Loads';
      function step(t, p) { return '<li><b>' + t + '</b><span>' + p + '</span></li>'; }
      function way(to, t, p, out) { return '<li><a href="' + to + '"' + (out ? ' target="_blank" rel="noopener"' : '') + '><b>' + t + '</b><span>' + p + '</span></a></li>'; }
      return '<section class="ap-p ap-note fv" id="' + (id || (un ? 'ap-unlinked' : 'ap-none')) + '"><div class="fv-go"><h3>Start with a quote</h3><p>Two cities and a trailer are enough. Or paste the email you already have.</p>' + ASK + '<p class="fv-by">Luke answers every request himself, in writing.</p></div>' +
        '<div class="fv-how"><h3>Then it goes like this</h3><ol>' + step('Your rate', 'It comes to your email and stands here. Nothing is booked until you accept it.') + step('Your truck', 'You see the carrier, its USDOT number and the truck number before it loads.') + step('Your load', 'You see where it is, when it gets there and what comes next.') + step('Your POD', 'The signed POD stays here with the BOL.') + '</ol></div></section>' +
        '<section class="fv-more" aria-labelledby="fv-m"><h3 id="fv-m">Good to do now</h3><ul>' + way('https://efg-usa.com/credit', 'Set up credit', 'The one setup step. Your first load moves after it is approved.', true) + (o.screens.tools ? way('#/tools', 'Plan the load', 'Which trailer fits, how many trucks, which states want a permit.') : '') + (market ? way('#/market', 'Read the market', 'Open deck demand and diesel, in charts.') : '') + '</ul>' +
        '<p class="fv-have">Already have a load with us? ' + (un ? 'We are connecting your loads.' : 'It shows here once we connect it.') + ' ' + MAIL + '</p></section>';
    }
    function wait() { view.setAttribute('aria-busy', 'true'); }
    function read(fill) {      // one question for loads; a fault is an answer too
      var live = now(); wait();
      o.source.loads().catch(function () { return { loads: [], answered: false }; }).then(function (r) { if (!live()) return; view.removeAttribute('aria-busy'); fill(r, live); });
    }

    /* ---- Loads, the first screen: what needs the customer, what waits for a rate, then each load once */
    function waits(q) { return q && q.on === true && Array.isArray(q.quotes) ? q.quotes.filter(function (x) { return x && x.quote && (x.stands === 'open' && !x.pair_taken && (!F || F.rated(x)) && !(x.said && (x.said.version == null || +x.said.version === +x.version)) || F && F.needs(x)); }) : []; }      // an answer to an older version is no answer to this one
    function agreed(q) { return q && q.on === true && Array.isArray(q.quotes) && F ? q.quotes.filter(function (x) { return x && x.quote && F.stand(x) === 'taken' && !F.needs(x); }) : []; }
    function asks(q, all) {      // the requests sent from this device, and the quotes that wait for a yes. No price here
      var a = $('#ap-you'), b = $('#ap-asked'), open = waits(q), sent = F ? F.sent.waiting(q) : [], yes = agreed(q), hv = window.EFGHeavy && all ? all.filter(window.EFGHeavy.needs) : [], some = F && (F.sent.all().some(function (r) { return r.kind !== 'note'; }) || q && Array.isArray(q.quotes) && q.quotes.length); if (!a) return;
      a.hidden = !(open.length + hv.length); a.innerHTML = open.length + hv.length ? '<h3>Needs you <span class="ap-n">' + (open.length + hv.length) + '</span></h3><ul class="ap-ql">' + hv.map(function (l) { return window.EFGHeavy.line(l); }).join('') + open.map(function (x) { return F ? F.quoteLine(x) : ''; }).join('') + '</ul>' : '';
      b.hidden = !sent.length && !some; b.innerHTML = (sent.length || yes.length ? '<h3>' + (yes.length ? 'We are working on these' : sent.some(F.mailedBy) ? 'Your requests' : 'Waiting for your rate') + '</h3><ul class="ap-ql">' + yes.map(F.quoteLine).join('') + sent.map(function (r) { return F.line(r, true); }).join('') + '</ul>' : '') + (some ? '<p class="ap-all"><a href="#/quotes/all">' + (q && q.on === true ? 'Quote history' : 'Your requests and quotes') + '</a></p>' : ''); b.classList.toggle('ap-only', !sent.length && !yes.length);
    }
    function loads() {
      mount(head('Loads', '<p class="ap-as" id="ap-as"></p>') + '<section class="ap-p" id="ap-you" hidden></section><section class="ap-p" id="ap-asked" hidden></section><div id="ap-loads"><p class="ap-wait">Getting your loads.</p></div>', 'loads', 'Loads', state.first); state.first = false; asks(null); if (market) market.line();
      read(function (r, live) {
        var all = r.loads.slice().sort(order), box = $('#ap-loads'), P = o.papers, open = all.filter(function (l) { return !over(l); }).length;
        (r.linked === false ? Promise.resolve(null) : o.source.quotes()).catch(function () { return null; }).then(function (q) { if (live()) asks(q, all); });
        asks(null, all); heavies(all); reported(o.sample || !!P && P.reports(all));
        if (!all.length) { box.innerHTML = empty(r); again(); say($('h3', box).textContent + '.'); return; }
        $('#ap-as').innerHTML = many(open, 'open load', 'open loads') + (r.answered ? '. As of ' + esc(L.at(r.as_of || new Date().toISOString())) : '') + '. <button class="pt-linkbtn ap-again" type="button">Check again</button>';
        var keys = L.stages.map(function (s) { return s.key; }).concat(all.map(function (l) { return l.status; })).filter(function (k, i, a) { return a.indexOf(k) === i && all.some(function (l) { return l.status === k; }); }), fol = P ? all.filter(P.follows).length : 0, big = all.length > FIND;
        if (P) all.forEach(function (l) { l.words = P.words(l); });
        if (state.filter === 'following' ? !fol : state.filter !== 'all' && keys.indexOf(state.filter) < 0) state.filter = 'all'; if (!big) { state.filter = 'all'; state.q = ''; }
        function in_(l) { return state.filter === 'all' || (state.filter === 'following' ? P.follows(l) : l.status === state.filter); }
        function opt(k, t) { return '<option value="' + esc(k) + '"' + (state.filter === k ? ' selected' : '') + '>' + esc(t) + '</option>'; }
        box.innerHTML = behind(r) + (ways && all.length > 1 ? ways.bar('loads') : '') + '<section class="ap-p">' + (big ? '<div class="ap-find msgf"><div class="fld"><label for="pt-q">Search by any number, or a town</label><input id="pt-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" value="' + esc(state.q) + '"></div>' +
          '<div class="fld"><label for="pt-f">Show</label><select id="pt-f">' + opt('all', 'All loads') + (fol ? opt('following', 'Following (' + fol + ')') : '') + keys.map(function (k) { return opt(k, L.stageName(k)); }).join('') + '</select></div></div>' : '') +
          '<p class="pt-count" id="pt-count" role="status"' + (big ? '' : ' hidden') + '></p><p class="pt-none" id="ap-hid" role="status" hidden></p><div id="ap-list"></div>' + (P ? '<div id="ap-under"></div>' : '') + '</section>' + (ways && open > 1 ? ways.more() : '');
        again(); say(many(open, 'open load', 'open loads') + '.');
        if (P) P.under($('#ap-under'), function () { var q = trim(state.q); return all.filter(function (l) { return in_(l) && finds(l, q); }); });
        function paint() {
          var q = trim(state.q), list = all.filter(function (l) { return in_(l) && finds(l, q); }), f = state.filter === 'all' ? '' : state.filter === 'following' ? ' that you follow' : ' with status ' + L.stageName(state.filter), some = state.all || q || state.filter !== 'all' ? list : list.slice(0, FIRST);
          $('#pt-count').textContent = many(list.length, 'load', 'loads') + (q ? ' found' : '') + f;
          // a load that is only known as not picked up yet may be in any of the first four stages: a filter on one of them must not read as "none"
          var hid = ['open', 'covered', 'dispatched', 'pickup'].indexOf(state.filter) >= 0 ? all.filter(function (l) { return l.status === 'unpicked' && finds(l, q); }).length : 0;
          $('#ap-hid').hidden = !hid; $('#ap-hid').textContent = hid ? many(hid, 'load is', 'loads are') + ' not picked up yet. We do not have the exact stage here, so look under \u201c' + L.stageName('unpicked') + '\u201d too.' : '';
          $('#ap-list').innerHTML = list.length ? table(some.map(function (l) { return row(l, by(l, q) + saysOf(l, r.answered)); }).join(''), 'Latest', 'pt-list') + (some.length < list.length ? '<button class="pt-linkbtn" id="ap-more" type="button">Show all ' + list.length + ' loads</button>' : '') :
            '<div class="ap-miss" id="pt-list"><p>' + (q ? 'No load matches \u201c' + esc(q) + '\u201d' + esc(f) + '. Check the number, or show all loads.' : 'No loads' + esc(f) + '.') + '</p><button class="btn line" id="ap-clear" type="button">Show all loads</button></div>';
          if (P) $('#ap-under').hidden = !list.length;
          if ($('#ap-more')) $('#ap-more').addEventListener('click', function () { state.all = true; paint(); var n = $$('.pt-load', box)[FIRST]; if (n) n.focus(); });
          if ($('#ap-clear')) $('#ap-clear').addEventListener('click', function () { state.q = ''; state.filter = 'all'; $('#pt-q').value = ''; $('#pt-f').value = 'all'; paint(); $('#pt-q').focus(); });
        }
        if (big) { $('#pt-q').addEventListener('input', function (e) { state.q = e.target.value; paint(); }); $('#pt-f').addEventListener('change', function (e) { state.filter = e.target.value; paint(); }); }
        paint();
      });
    }

    /* ---- Account and other plain pages: sections with a heading each. parts: [id, heading, html] */
    function sections(t, parts, at, name) {
      mount(head(t) + '<div class="ap-secs">' + parts.map(function (p) { return '<section class="ap-p" id="ac-' + p[0] + '" aria-labelledby="ac-' + p[0] + '-h"><h3 id="ac-' + p[0] + '-h" tabindex="-1">' + p[1] + '</h3>' + p[2] + '</section>'; }).join('') + '</div>', name || 'account', t);
      var h = at && $('#ac-' + at + '-h'); if (h) { h.focus(); h.parentNode.scrollIntoView({ block: 'nearest' }); }      // an old address that named one part
    }

    /* ---- What's new: a page to look at when somebody wants to. No mark, no date, nothing that asks to be read. A new part of the portal gets a line here. */
    function news() {
      mount(head('What\u2019s new') + '<div class="ap-secs">' + NEWS.map(function (g) { return '<section class="ap-p"><h3>' + g[0] + '</h3><dl class="ap-news">' + g[1].map(function (x) { var no = x[2] && !o.sample ? ' data-when="' + x[2] + '" hidden' : ''; return '<dt' + no + '>' + x[0] + '</dt><dd' + no + '>' + x[1] + '</dd>'; }).join('') + '</dl><p class="ap-all"><a href="' + g[2] + '">' + g[3] + '</a></p></section>'; }).join('') + '</div>', 'news', 'What\u2019s new');
      var live = now(), later = $$('[data-when]', view); if (later.length) o.source.loads().then(function (r) { if (live()) later.forEach(function (n) { var k = n.getAttribute('data-when'); if (r.loads.some(function (l) { return l.facts && k in l.facts; })) n.hidden = false; }); }, function () { /* then it stays away */ });
    }

    /* ---------------------------------------------------------------- which screen */
    function route() {
      turn++; menu(false); if (ways) ways.leave();
      if (o.ready && !o.ready()) return;
      var parts = location.hash.replace(/^#\/?/, '').split('/'), v = parts[0], cur = Object.prototype.hasOwnProperty.call(OLD, v) ? OLD[v] : v;
      if (v === 'load' && !parts[1]) v = 'loads';
      if (v === 'account' && /^(prints|password)$/.test(parts[1])) cur = 'settings'; if (v === 'account' && parts[1] === 'contact') { cur = 'messages'; parts = ['messages']; }
      if (!has(cur)) { cur = 'loads'; v = 'loads'; }
      $$('a', nav).concat($$('#pt-menu a')).forEach(function (a) { if (a.getAttribute('data-v') === (cur === 'tools' ? 'quotes' : ways && ways.screens[cur] ? 'loads' : cur)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      if (o.leave) o.leave(cur);
      if (v === 'load') {
        var id = ''; try { id = decodeURIComponent(parts[1]); } catch (e) { /* a broken address: no such load */ }
        var live = now(); wait(); setTimeout(function () { if (live() && view.getAttribute('aria-busy')) view.innerHTML = '<p class="ap-wait" role="status">Getting this load.</p>'; }, 400);
        o.screens.load(id, parts[2] || '');
      } else if (cur === 'paperwork' || cur === 'report') { if (!o.papers) loads(); else if (cur === 'report') o.papers.report(parts[1]); else o.papers.paperwork(); }
      else if (cur === 'loads') loads(); else if (cur === 'news') news(); else if (cur === 'heavy') { if (window.EFGHeavy) heavy(); else loads(); } else o.screens[cur](parts);
    }

    /* ---- the person's own menu, under their name in the bar */
    var me = $('#pt-me'), under = $('#pt-menu');
    function heavies(all) { var a = under && $('[data-v=heavy]', under); if (a) a.parentNode.hidden = !(window.EFGHeavy && all.some(window.EFGHeavy.of)); }
    function heavy() { mount('<p class="ap-wait">Getting your loads.</p>', 'loads', 'Heavy haul'); read(function (r) { heavies(r.loads); mount(r.answered || r.loads.some(window.EFGHeavy.of) ? window.EFGHeavy.all(r.loads) : head('Heavy haul') + empty({ answered: false }), 'heavy', 'Heavy haul'); again(); }); }
    function reported(on) { var a = under && $('[data-v=report]', under); if (a) a.parentNode.hidden = !on; }
    function menu(on, back) { if (!me) return; under.hidden = !on; me.setAttribute('aria-expanded', on ? 'true' : 'false'); if (back) me.focus(); }
    if (me) {
      $('ul', under).innerHTML = UNDER.filter(function (m) { return m[0] !== 'tools' || o.screens.tools; }).map(function (m) { return '<li><a href="#/' + m[0] + '" data-v="' + m[0] + '">' + m[1] + '</a></li>'; }).join(''); reported(o.sample); heavies([]);
      me.addEventListener('click', function () { menu(under.hidden); });
      document.addEventListener('click', function (e) { if (!under.hidden && !under.contains(e.target) && !me.contains(e.target)) menu(false); });
      under.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !under.hidden) menu(false, true); });
      under.addEventListener('focusout', function (e) { if (e.relatedTarget && !under.contains(e.relatedTarget) && e.relatedTarget !== me) menu(false); });
    }
    view.addEventListener('change', function (e) { if (e.target.id === 'pw-day' || e.target.id === 'pw-hour') L.whenSet(view, e.target); });
    window.addEventListener('hashchange', route);
    /* The request is in, and its address is still the one of the form: a press on Quotes changes no address, so the new form is drawn here. A form that is being filled in stays as it is. */
    document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#/"]'); if (a && a.getAttribute('href') === location.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey && $('.pt-done:not([hidden])', view)) { e.preventDefault(); route(); } });
    var skip = $('.skip'); if (skip) skip.addEventListener('click', function (e) {      // an address of its own would open another screen
      e.preventDefault(); var to = document.body.classList.contains('in') ? $('[data-focus]', view) || view : $('#pt-signin'); if (to) to.focus();
    });

    /* ---- the bar: whose portal this is. One company: its name. Two: a picker. None: the email. Always as text. Under the name of the person: who is signed in, and the way out. */
    function person(p) {
      var name = $('#pt-acct'), box = $('#pt-co-box'), pick = $('#pt-co'), list = (p && p.companies) || [], two = list.length > 1, t = p ? (list.length === 1 ? list[0].name : p.account) || p.email || '' : '', n = p ? trim(p.name) : '', w = (n || (p && p.email) || '').split(/[\s@.]+/).filter(Boolean);
      whose = two ? '' : list.length ? list[0].name : p && p.account && !/^\S+[.@]\S+$/.test(p.account) ? p.account : ''; document.body.classList.toggle('in', !!p); if (market) market.person(p); document.body.classList.toggle('two', two); menu(false);
      name.textContent = two ? '' : t; name.title = two ? '' : t; name.hidden = two || !p; box.hidden = !two; pick.textContent = '';
      if (two) list.forEach(function (c) { var x = document.createElement('option'); x.value = c.id; x.textContent = c.name; pick.appendChild(x); });
      if (me) { $('i', me).textContent = (n ? w[0].charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '') : (w[0] || '').charAt(0)).toUpperCase(); $('#pt-me-n').textContent = n || 'Your account'; $('#pt-me-w').textContent = n; $('#pt-me-w').hidden = !n; $('#pt-me-c').textContent = two || t === (p && p.email) ? '' : t; $('#pt-me-c').hidden = !$('#pt-me-c').textContent; $('#pt-me-e').textContent = p ? p.email : ''; }
    }
    /* Nothing of the last person, or of the other company, stays in the page. */
    function forget() { turn++; if (ways) ways.forget(); if (me) { reported(o.sample); heavies([]); } state.q = ''; state.filter = 'all'; state.all = false; view.innerHTML = ''; view.removeAttribute('aria-busy'); }

    return { route: route, mount: mount, reported: reported, now: now, next: function () { turn++; }, say: say, title: title, person: person, forget: forget, sections: sections, welcome: function (r) { mount(head('Welcome') + '<div id="ap-loads"></div>', 'loads', 'Welcome'); $('#ap-loads').innerHTML = first(r); }, quietFirst: function () { state.first = true; }, lines: lines, key: key };
  }

  window.EFGApp = { make: make, who: who, creditPart: CREDIT_PART, received: received, finds: finds, needs: needs };
})();
