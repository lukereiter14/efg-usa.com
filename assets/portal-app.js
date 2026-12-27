/* EFG Portal: the frame around every screen, Home and the list of loads. Plain JavaScript, no libraries.
 *
 * Two pages draw with this file: the customer portal (portal.js, real loads after sign-in) and the sample (portal-sample.js, made-up loads). There is no second copy of a list or of the menu.
 * One load is drawn by load-page.js (window.EFGLoad), also for both.
 *
 * This file asks nobody for anything. The page hands in where its loads and quotes come from (o.source) and which screens it has (o.screens); this file draws, and calls back.
 *
 * RULES IT KEEPS
 *   A menu entry shows only when its screen is there. An answer that comes back after the person has moved on, or picked another company, draws nothing.
 *   Home never works out by itself that a load is late, and never says that all is well: EFG decides what is shown (EFGLoad.shown), and this file cannot know what is held. "No loads" is never said when the office did not answer.
 *   No price is ever in a list. Nothing is stored on the device by this file.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, city = L.city;
  var MENU = [['home', 'Home'], ['loads', 'Loads'], ['quotes', 'Quotes'], ['paperwork', 'Paperwork'], ['tools', 'Tools'], ['account', 'Account'], ['news', 'What\u2019s new']];      // the order never changes
  var OLD = { '': 'home', load: 'loads', paperwork: 'loads', quote: 'quotes', contact: 'account', password: 'account' };      // addresses people have saved, and the entry each one belongs to
  var NEXT = 5;
  /* Moving tonight is not named here: a customer never sees it until HQ sends night_ok (tools/PORTAL-PAPERS.md). */
  var NEWS = [
    ['Quotes', [['Every quote in one place', 'What waits for you, what we are working on, and every older one with a search.'], ['Book this', 'Say yes to a quote with two presses. Nothing is booked until we confirm.'], ['Ask again', 'A quote that expired goes back to us with a new day, and you get a new rate.'], ['A copy for your files', 'One clean page with the number, the lane and the rate.']], '#/quotes', 'Quotes', 'quotes'],
    ['Papers and prints', [['Papers and prints on a load', 'A gate pass for the guard, a tag for each piece, and a page for accounts payable with the POD and your PO.'], ['Packing list from Excel', 'Paste the rows from your spreadsheet and get a clean list to print or download.'], ['Before and after photos', 'Side by side, when we have a photo from the pickup and one from the delivery.'],
      ['Papers still missing', 'One short list for all your loads, under Paperwork.'], ['Files named your way', 'PO first, then the date, or any order you like. Set it once in Account.'], ['Export with your columns', 'Pick, order and rename the columns. Excel and CSV both follow.']], '#/paperwork', 'Paperwork'],
    ['Keeping up with your loads', [['What changed since you looked', 'Open a load and what is new since your last look is marked.'], ['Follow a load', 'Press Follow on a coworker\u2019s load and it stands under Following in Loads.'], ['Search by any number', 'Serial numbers, containers and piece marks too, when they are on the load.']], '#/loads', 'All loads'],
    ['When you ask for a quote', [['Type it in one line', 'Type \u201cGrand Rapids to Dallas, flatbed, Thursday\u201d and we fill in the form. It lists what it filled, and the rest goes in your notes.'], ['More options', 'Need the rate by a set time, deliver by a day, a PO number, a second trailer or a second day, a round trip, or just budgeting.'],
      ['Finish it later', 'A request you started waits on your device until you send it or sign out.'], ['A note when something looks off', 'When the days look tight for one driver, or the load looks tall for the trailer, a note says so. You can always send it.']], '#/quotes/new', 'Request a quote'],
    ['On a load', [['What happens next', 'One plain sentence, with the appointment when there is one.'], ['Copy the status', 'One press, and the status is ready to paste in an email.'], ['Add to your calendar', 'A calendar file with the pickup and delivery times.'], ['Send it back', 'On a delivered load, one press starts a request for the return trip.']], '#/loads', 'All loads']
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

  /* 1. what needs attention: what EFG has shown, and changes that wait for an answer. A load without dated facts has neither. */
  function needs(l) { return l.facts ? L.needs(l) : []; }
  function rank(l) { var i = ['late', 'quiet', 'problem', 'ask'].indexOf(needs(l)[0][0]); return i < 0 ? 2 : i; }      // the late ones first
  /* 2. moving today */
  /* The pickup day has passed and the load is not known as loaded: it may be late, and that is told by EFG, not by a load that "arrives today". Once it is shown as late, it is back in both lists. */
  function waits_(l) { var d = day(l, 'pickup'); return !!d && d < L.today() && !(l.facts && l.facts.late) && (l.status === 'unpicked' || l.vague && l.status === 'pickup' || /^(open|covered|dispatched)$/.test(l.status)); }
  function moving(l) { var t = L.today(); return !over(l) && !waits_(l) && (l.status === 'pickup' || l.status === 'loaded' || day(l, 'pickup') === t || day(l, 'delivery') === t || (L.stops(l) || []).some(function (s) { return stopDay(s) === t; })); }
  function stopDay(s) { return s.status === 'done' ? '' : good(s.from) ? L.dayIso(s.from) : s.day || ''; }
  function todaySays(l, heard) {
    var t = L.today(), out = older(l, heard), there = L.there(l), e = comes(l), seen = l.facts ? l.facts.place : l.last, quiet = l.facts && l.facts.quiet_since;
    function when(k) { var s = l.facts && l.facts[k]; return s && s.how === 'appointment' && good(s.from) ? ', ' + L.win(s.from, s.to) : ''; }
    if (there && !L.stops(l)) out.push(L.thereSay(there));
    var all = L.stops(l);
    if (all) all.forEach(function (s) { if (s.status === 'there') out.push('At ' + L.nthSay(l, s) + ', ' + city(s) + (s.at ? ', ' + L.near(s.at) : '')); else if (stopDay(s) === t) out.push(L.nthSay(l, s).replace('s', 'S') + ' is today, ' + city(s) + (good(s.from) ? ', ' + L.win(s.from, s.to) : '')); });
    else {
      if (day(l, 'pickup') === t && l.status !== 'loaded') out.push('Pickup is today' + when('pickup'));
      if (day(l, 'delivery') === t && !there) out.push('Delivery is today' + when('delivery'));
    }
    if (seen && seen.city && L.at(seen.at) && !there) out.push((quiet ? 'Last seen near ' : 'Near ') + city(seen) + ', ' + L.at(seen.at));
    if (e) out.push('Expected ' + L.at(e));
    return metas(out.length ? out : [l.told === false ? OLDER : l.status === 'pickup' ? 'At the pickup' : 'On its way. No location from the truck yet']);
  }
  /* 3. arriving next: by the expected time, else by the delivery day */
  function arriving(loads) {
    return loads.filter(function (l) { return !over(l) && !waits_(l); }).map(function (l) {
      var e = comes(l), d = day(l, 'delivery'), s = l.facts && l.facts.delivery, x = L.nextStop(l, 'delivery'), all = L.stops(l);
      if (x) {      // the next delivery on the road, not the last one
        var w = ', ' + L.nthSay(l, x), xd = stopDay(x), end = all[all.length - 1].n === x.n;
        if (x.status === 'there') return { l: l, k: L.today() + '~', t: 'At the delivery in ' + city(x) + w };
        if (!(end && e)) return !xd || xd < L.today() ? null : { l: l, k: xd + (good(x.from) ? new Date(x.from).toISOString() : '~'), t: (good(x.from) && x.how === 'appointment' ? 'Appointment ' + L.win(x.from, x.to) : 'Delivery day ' + L.fdate(xd)) + w };
        return { l: l, k: L.dayIso(e) + new Date(e).toISOString(), t: 'Expected ' + L.at(e) + w };
      }
      if (e) return { l: l, k: L.dayIso(e) + new Date(e).toISOString(), t: 'Expected ' + L.at(e) };
      if (!d || d < L.today()) return null;      // no day, or a day that has passed: that is not "next"
      return { l: l, k: d + '~', t: L.there(l) ? L.thereSay(L.there(l)) : s && s.how === 'appointment' && good(s.from) ? 'Appointment ' + L.win(s.from, s.to) : 'Delivery day ' + L.fdate(d) };
    }).filter(Boolean).sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
  }

  /* ---------------------------------------------------------------- one row, the same on Home and in the list: a table on wide screens, a stacked row on a phone */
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
    q = plain(q); if (!q) return true;
    var words = [l.id, l.ref, l.number, L.stageName(l.status), l.commodity, l.equipment, city(l.origin) + ' to ' + city(l.dest), l.origin.city + ' to ' + l.dest.city];
    (l.refs || []).forEach(function (r) { words.push(r.value, r.kind + r.value); }); (l.words || []).forEach(function (w) { words.push(w); });
    (L.stops(l) || []).forEach(function (s) { words.push(city(s), s.site); }); if (stopsN(l)) words.push(stopsN(l) + ' stops');
    return words.some(function (w) { return plain(w).indexOf(q) >= 0; });
  }

  /* ================================================================ the frame
   * make(o) -> the app.
   *   o.source   { loads() -> Promise<{loads, answered, linked, company}>, quotes() -> Promise<{on, day, quotes}>, again() }      answered: the office answered. linked false: no company yet. company: its name, for the first screen of a customer with no loads
   *   o.screens  { load(id), quotes(parts), tools(hash), account(parts) }      only what is there gets a menu entry
   *   o.papers   papers-prints.js, when the page has it: Following, the export, and the page at #/paperwork. That page has no entry in the menu: the way there is on Loads and on each load
   *   o.title    what stands in front of a screen's name in the tab.      o.contact  how to reach us, for the end of a sentence
   */
  /* Who the customer deals with. One quiet row under the heading of a load and of the quote request, and nowhere else on that screen. The number is the one in the bar: it is written once.
   * The photo is for the signed-in portal and the sample only, never for the log in page (Luke, Dec 23 2026).  act: 'form' opens the "please contact me" choice on the load (load-page.js), a mailto address opens an email, nothing leaves the button out.  words: what the button says when it is not "contact me", as on a quote; then there is no choice of a time. */
  function who(act, words) {
    var t = $('.ab-tel'), n = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent), say = words || 'Contact me about this';
    return '<div class="pw"><img src="assets/img/luke-reiter-480.webp" width="480" height="480" alt=""><div class="pw-t"><h3>Your EFG contact</h3><b>Luke Reiter</b>' + (n ? '<span>Direct line <a href="' + esc(t.getAttribute('href')) + '">' + n[0] + '</a></span>' : '') +
      '<span class="pw-r">A reply within the hour during business hours, or by <span class="nb">7:30 AM</span> if it comes in overnight.</span></div>' +
      (act ? '<div class="pw-ask">' + (words ? '' : L.when()) : '') + (act === 'form' || act === 'ask' ? '<button class="btn line" id="pw-go" type="button"' + (act === 'form' ? ' aria-controls="lp-problem"' : '') + '>' + say + '</button>' : act ? '<a class="btn line" id="pw-go" href="' + esc(act) + '">' + say + '</a>' : '') + (act ? '</div>' : '') + '</div>';
  }
  /* A request went in: the form gives way to who has it. The row with Luke's name moves into the words, so it stands there once. mode: 'real' it was sent, 'mail' an email is waiting to be sent. */
  function received(card, mode) {
    var done = $('.pt-done', card), w = $('.pw', card);
    done.setAttribute('data-dm', mode); $$('.label,h2,.pt-lede,.pt-carried,form', card).forEach(function (n) { if (!done.contains(n)) n.hidden = true; });
    if (mode === 'real' && w) { w.classList.add('pw-big'); $('.pt-sum', done).insertAdjacentElement('beforebegin', w); }
    done.hidden = false; done.focus({ preventScroll: true }); try { done.scrollIntoView({ block: 'start', behavior: 'auto' }); } catch (e) { /* old browser */ }
    return $('h2.pt-d-' + mode, done).textContent;
  }

  /* A quote has its answer when the customer said yes or no to this version. A no to an older one does not count for a newer one. */
  function answered(q) { var a = q.said; return !!a && (typeof a !== 'object' || a.version == null || +a.version === +q.version); }
  /* The quotes that wait for the customer: only what the office calls open. */
  function waits(q) { return q && q.on === true && Array.isArray(q.quotes) ? q.quotes.filter(function (x) { return x && x.quote && x.stands === 'open' && !answered(x); }) : []; }

  function make(o) {
    var view = $('#pt-view'), nav = $('#pt-nav'), turn = 0, state = { q: '', filter: 'all' }, entries = MENU.filter(function (m) { return m[0] === 'home' || m[0] === 'loads' || m[0] === 'news' || o.screens[m[0]]; });
    nav.innerHTML = entries.map(function (m) { return '<a href="#/' + m[0] + '" data-v="' + m[0] + '">' + m[1] + '</a>'; }).join('');
    function has(k) { return entries.some(function (m) { return m[0] === k; }); }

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
    var ASK = '<a class="btn" href="#/quotes/new">Request a quote</a>', AGAIN = '<button class="btn line ap-again" type="button">Try again</button>';
    /* Three things that must never be mixed up: no company yet, no loads yet, and nobody answered. */
    function empty(r) {
      if (r && r.linked === false) return note('ap-unlinked', 'We still need to link you to your company', 'Contact us ' + esc(o.contact) + ' and we will do it for you. Your loads show here after that.');
      if (r && r.answered) return note('ap-none', 'No loads yet', 'Each load you have with us shows here.');
      return note('ap-down', 'We can\u2019t show your loads right now', 'Something went wrong on the way to our office. Try again in a minute, or contact us ' + esc(o.contact) + ' and we will tell you where they are.', AGAIN);
    }
    function behind(r) { return r.answered ? '' : '<p class="ap-behind">We could not get the latest just now, so this list may be behind. <button class="pt-linkbtn ap-again" type="button">Try again</button></p>'; }
    function again() { $$('.ap-again', view).forEach(function (b) { b.addEventListener('click', function () { o.source.again(); route(); }); }); }
    /* A customer with no loads yet: their own name, and one thing to do. Nothing about their freight is guessed. A name that is only a mail address or a web address is not a name. */
    function first(r) {
      var n = trim(r.company); if (n && !/^\S+[.@]\S+$/.test(n)) $('.ap-h h2', view).textContent = 'Welcome, ' + n;
      return note('ap-none', 'Start with a quote', 'Tell us where it picks up, where it delivers and the trailer you need. Luke answers every request himself, in writing.', ASK);
    }
    function wait() { view.setAttribute('aria-busy', 'true'); }
    function read(fill) {      // one question for loads; a fault is an answer too
      var live = now(); wait();
      o.source.loads().catch(function () { return { loads: [], answered: false }; }).then(function (r) { if (!live()) return; view.removeAttribute('aria-busy'); fill(r, live); });
    }

    /* ---- Home */
    function home() {
      mount(head('Home', '<p class="ap-as" id="ap-as"></p>') + '<div id="ap-home"><p class="ap-wait">Getting your loads.</p></div>', 'home', 'Home', state.first); state.first = false;
      read(function (r, live) {
        var loads = r.loads, open = loads.filter(function (l) { return !over(l); }), box = $('#ap-home');
        function block(id, h, body) { return '<section class="ap-p" id="' + id + '" aria-labelledby="' + id + '-h"><h3 id="' + id + '-h">' + h + '</h3>' + body + '</section>'; }
        function none(t) { return '<p class="pt-none">' + t + '</p>'; }
        var h = '', bad = loads.filter(function (l) { return needs(l).length; }).sort(function (a, b) { return rank(a) - rank(b); });
        /* Needs your attention: what EFG shared about a load, then the quotes that wait for an answer, as one row. */
        function attention(bad, q) {
          var w = q ? waits(q) : [], n = bad.length + w.length;
          return block('ap-needs', 'Needs your attention' + (n ? ' <span class="ap-n">' + n + '</span>' : ''), n ? table(bad.map(function (l) { return row(l, L.flags(l) + (l.facts && comes(l) ? metas(['Expected ' + L.at(comes(l))]) : '')); }).join('') + (w.length ? quoteRow(w) : ''), 'What') :
            none('Nothing is posted here right now. Changes you ask for and updates we share about a load show here.'));
        }
        if (loads.length) {
          var sure = r.answered && open.every(function (l) { return l.facts && known(l); }), go = loads.filter(moving), next = arriving(loads), held = open.some(waits_);      // held: a load is left out of the next two boxes. They point to the list and say no more
          h = behind(r) +
            attention(bad, 0) +
            block('ap-today', 'Moving today', go.length ? table(go.map(function (l) { return row(l, todaySays(l, r.answered)); }).join(''), 'Today') : none(held ? 'Each open load is under <a href="#/loads">All loads</a>.' : sure ? 'No load is moving today.' : 'No load is moving today on the dates we have.')) +
            block('ap-next', 'Arriving next', (next.length ? table(next.slice(0, NEXT).map(function (x) { return row(x.l, metas(older(x.l, r.answered).concat(x.t))); }).join(''), 'Arrives') : none(held ? 'The delivery days we have are in the full list.' : 'No delivery is coming up on the dates we have.')) + '<p class="ap-all"><a href="#/loads">All loads</a></p>');
          $('#ap-as').innerHTML = many(open.length, 'open load', 'open loads') + (r.answered ? '. As of ' + esc(L.at(new Date().toISOString())) : '') + '. <button class="pt-linkbtn ap-again" type="button">Check again</button>';
        }
        var fresh = !loads.length && r.answered && r.linked !== false, Q = block('ap-quotes', 'Quotes waiting', '<div id="ap-q"><p class="pt-none">Looking for quotes.</p></div>');
        box.innerHTML = fresh ? first(r) : (h || empty(r)) + Q;
        again(); say(loads.length ? many(open.length, 'open load', 'open loads') + '.' : $('h3', box).textContent);
        (r.linked === false ? Promise.resolve(null) : o.source.quotes()).catch(function () { return null; }).then(function (q) {
          if (!live()) return;
          var is = q && q.on === true && Array.isArray(q.quotes);      // off, or no answer: the last box says how a quote is sent, as it always did
          if (!is) { if (!fresh) quotes(); return; }
          if (!fresh) $('#ap-quotes').outerHTML = '<p class="ap-act">' + ASK + '</p>';
          if (!waits(q).length) return;      // the first screen has one thing on it, unless a quote is really there
          if ($('#ap-needs')) $('#ap-needs').outerHTML = attention(bad, q); else box.insertAdjacentHTML(fresh ? 'afterbegin' : 'beforeend', attention([], q));
        });
      });
    }
    function quotes() { var box = $('#ap-q'); if (box) box.innerHTML = '<p class="pt-none">Luke sends each quote to you in writing.</p>' + ASK; }
    /* Quotes that wait, on Home: one row, however many there are, and no rate. */
    function quoteRow(w) {
      var x = w[0], many_ = w.length > 1, d = !many_ && L.fdate(x.valid_until);
      return '<li><a class="pt-load ap-qr" href="#/quotes' + (many_ ? '' : '/' + encodeURIComponent(x.quote)) + '"><span class="c-id"><b class="pt-lid">' + (many_ ? w.length + ' quotes' : 'Quote Q-' + esc(x.quote)) + '</b></span><span class="c-rt"><b class="pt-route">' +
        (many_ ? w.slice(0, 2).map(function (q) { return esc(q.pickup || '') + ' <i>to</i> ' + esc(q.delivery || ''); }).join(', ') + (w.length > 2 ? ' and ' + (w.length - 2) + ' more' : '') : esc(x.pickup || 'Pickup not set yet') + ' <i>to</i> ' + esc(x.delivery || 'delivery not set yet') + more(Array.isArray(x.stops) ? x.stops.length : 0)) +
        '</b></span><span class="c-st"><span class="pt-chip">Quote</span></span><span class="c-day none"></span><span class="c-day none"></span><span class="c-now">' + metas(['Waiting for your answer'], true) + (d ? metas(['Good through ' + d]) : '') + '</span></a></li>';
    }

    /* ---- Loads */
    function loads() {
      mount(head('Loads') + '<div id="ap-loads"><p class="ap-wait">Getting your loads.</p></div>', 'loads', 'Loads', state.first); state.first = false;
      read(function (r) {
        var all = r.loads, box = $('#ap-loads'), P = o.papers; if (!all.length) { box.innerHTML = empty(r) + (r.answered && r.linked !== false ? '<p class="ap-act">' + ASK + '</p>' : ''); again(); say($('h3', box).textContent); return; }
        var keys = L.stages.map(function (s) { return s.key; }).concat(all.map(function (l) { return l.status; })).filter(function (k, i, a) { return a.indexOf(k) === i; });
        if (P) all.forEach(function (l) { l.words = P.words(l); }); var fol = P ? all.filter(P.follows).length : 0; if (state.filter === 'following' && !fol) state.filter = 'all'; function in_(l) { return state.filter === 'all' || (state.filter === 'following' ? P.follows(l) : l.status === state.filter); }
        if (state.filter !== 'all' && state.filter !== 'following' && keys.indexOf(state.filter) < 0) state.filter = 'all';
        box.innerHTML = behind(r) + '<section class="ap-p"><div class="ap-find"><div class="msgf"><div class="fld"><label for="pt-q">Search by any number, or a town</label><input id="pt-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60" value="' + esc(state.q) + '"></div></div>' +
          '<div class="pt-filter" role="group" aria-label="Show loads by stage"><button type="button" data-f="all">All</button>' + (fol ? '<button type="button" data-f="following">Following (' + fol + ')</button>' : '') + keys.map(function (k) { return '<button type="button" data-f="' + esc(k) + '">' + esc(L.stageName(k)) + '</button>'; }).join('') + '</div></div>' +
          '<p class="pt-count" id="pt-count" role="status"></p><p class="pt-none" id="ap-hid" role="status" hidden></p><div id="ap-list"></div>' + (P ? '<div id="ap-under"></div>' : '') + '</section>';
        again(); if (P) P.under($('#ap-under'), function () { var q = trim(state.q); return all.filter(function (l) { return in_(l) && finds(l, q); }); });
        function paint() {
          var q = trim(state.q), list = all.filter(function (l) { return in_(l) && finds(l, q); }), f = state.filter === 'all' ? '' : state.filter === 'following' ? ' that you follow' : ' with status ' + L.stageName(state.filter);
          $$('.pt-filter button', box).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-f') === state.filter ? 'true' : 'false'); });
          $('#pt-count').textContent = many(list.length, 'load', 'loads') + (q ? ' found' : '') + f;
          // a load that is only known as not picked up yet may be in any of the first four stages: a filter on one of them must not read as "none"
          var hid = ['open', 'covered', 'dispatched', 'pickup'].indexOf(state.filter) >= 0 ? all.filter(function (l) { return l.status === 'unpicked' && finds(l, q); }).length : 0;
          $('#ap-hid').hidden = !hid; $('#ap-hid').textContent = hid ? many(hid, 'load is', 'loads are') + ' not picked up yet. We do not have the exact stage here, so look under \u201c' + L.stageName('unpicked') + '\u201d too.' : '';
          $('#ap-list').innerHTML = list.length ? table(list.map(function (l) { return row(l, by(l, q) + latest(l, r.answered)); }).join(''), 'Latest', 'pt-list') :
            '<div class="ap-miss" id="pt-list"><p>' + (q ? 'No load matches \u201c' + esc(q) + '\u201d' + esc(f) + '. Check the number, or show all loads.' : 'No loads' + esc(f) + '.') + '</p><button class="btn line" id="ap-clear" type="button">Show all loads</button></div>';
          if (P) $('#ap-under').hidden = !list.length;
          if ($('#ap-clear')) $('#ap-clear').addEventListener('click', function () { state.q = ''; state.filter = 'all'; $('#pt-q').value = ''; paint(); $('#pt-q').focus(); });
        }
        $('#pt-q').addEventListener('input', function (e) { state.q = e.target.value; paint(); });
        $$('.pt-filter button', box).forEach(function (b) { b.addEventListener('click', function () { state.filter = b.getAttribute('data-f'); paint(); }); });
        paint();
      });
    }

    /* ---- Account and other plain pages: sections with a heading each. parts: [id, heading, html] */
    function sections(t, parts, at) {
      mount(head(t) + '<div class="ap-secs">' + parts.map(function (p) { return '<section class="ap-p" id="ac-' + p[0] + '" aria-labelledby="ac-' + p[0] + '-h"><h3 id="ac-' + p[0] + '-h" tabindex="-1">' + p[1] + '</h3>' + p[2] + '</section>'; }).join('') + '</div>', 'account', t);
      var h = at && $('#ac-' + at + '-h'); if (h) { h.focus(); h.parentNode.scrollIntoView({ block: 'nearest' }); }      // an old address that named one part
    }

    /* ---- What's new: a page to look at when somebody wants to. No mark in the menu, no date, nothing that asks to be read. A new part of the portal gets a line here. */
    function news() {
      function one(g) { return '<section class="ap-p"><h3>' + g[0] + '</h3><dl class="ap-news">' + g[1].map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl><p class="ap-all"><a href="' + g[2] + '">' + g[3] + '</a></p></section>'; }
      mount(head('What\u2019s new') + '<div class="ap-secs">' + NEWS.filter(function (g) { return !g[4]; }).map(one).join('') + '</div>', 'news', 'What\u2019s new');
      var live = now(); Promise.resolve(o.source.quotes()).then(function (q) { if (live() && q && q.on === true) $('.ap-secs', view).insertAdjacentHTML('afterbegin', NEWS.filter(function (g) { return g[4]; }).map(one).join('')); }, function () { /* a part that is not known to be on is not named */ });
    }

    /* ---------------------------------------------------------------- which screen */
    function route() {
      turn++;
      if (o.ready && !o.ready()) return;
      var parts = location.hash.replace(/^#\/?/, '').split('/'), v = parts[0], cur = Object.prototype.hasOwnProperty.call(OLD, v) ? OLD[v] : v;
      if (v === 'load' && !parts[1]) v = 'loads';
      if (!has(cur)) { cur = 'home'; v = 'home'; }
      $$('a', nav).forEach(function (a) { if (a.getAttribute('data-v') === cur) { a.setAttribute('aria-current', 'page'); if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = a.offsetLeft - 16; } else a.removeAttribute('aria-current'); });
      if (o.leave) o.leave(cur);
      if (v === 'load') {
        var id = ''; try { id = decodeURIComponent(parts[1]); } catch (e) { /* a broken address: no such load */ }
        var live = now(); wait(); setTimeout(function () { if (live() && view.getAttribute('aria-busy')) view.innerHTML = '<p class="ap-wait" role="status">Getting this load.</p>'; }, 400);
        o.screens.load(id, parts[2] || '');
      } else if (v === 'paperwork') { if (o.papers) o.papers.paperwork(); else loads(); }
      else if (cur === 'home') home(); else if (cur === 'loads') loads(); else if (cur === 'news') news(); else o.screens[cur](parts);
    }
    view.addEventListener('change', function (e) { if (e.target.id === 'pw-day' || e.target.id === 'pw-hour') L.whenSet(view, e.target); });
    window.addEventListener('hashchange', route);
    var skip = $('.skip'); if (skip) skip.addEventListener('click', function (e) {      // an address of its own would open another screen
      e.preventDefault(); var to = document.body.classList.contains('in') ? $('[data-focus]', view) || view : $('#pt-signin'); if (to) to.focus();
    });

    /* ---- the bar: whose portal this is. One company: its name. Two: a picker. None: the email. Always as text. */
    function person(p) {
      var name = $('#pt-acct'), box = $('#pt-co-box'), pick = $('#pt-co'), list = (p && p.companies) || [], two = list.length > 1, t = p ? (list.length === 1 ? list[0].name : p.account) || p.email || '' : '';
      document.body.classList.toggle('in', !!p);
      name.textContent = two ? '' : t; name.title = two ? '' : t; name.hidden = two || !p; box.hidden = !two; pick.textContent = '';
      if (two) list.forEach(function (c) { var x = document.createElement('option'); x.value = c.id; x.textContent = c.name; pick.appendChild(x); });
    }
    /* Nothing of the last person, or of the other company, stays in the page. */
    function forget() { turn++; state.q = ''; state.filter = 'all'; view.innerHTML = ''; view.removeAttribute('aria-busy'); }

    return { newsLink: ['news', 'What\u2019s new', '<p>See what was added to EFG Portal.</p><p class="ap-all"><a href="#/news">What\u2019s new</a></p>'], route: route, mount: mount, now: now, next: function () { turn++; }, say: say, title: title, person: person, forget: forget, sections: sections, quietFirst: function () { state.first = true; }, lines: lines, key: key };
  }

  window.EFGApp = { make: make, waits: waits, answered: answered, who: who, received: received, finds: finds, needs: needs };
})();
