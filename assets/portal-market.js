/* Market in the portal: the weekly update, the same in the customer portal and in the sample. portal-app.js calls it (three hooks, tools/PORTAL-MARKET.md).
 *
 * WHAT IT READS   assets/market-updates.json (the updates) and assets/market-note.json (the season and the standing advice, already public). A new week is a change to the first file only.
 * WHAT IT KEEPS   Direction words only. An update with a price, a percent, a word this site does not use, or a fact without a dated https source is not drawn (faults).
 *                 A date that has not come yet is not shown, and a planned date that has passed is not shown either. An update older than FRESH days says so.
 *                 A customer's own loads are only counted by state and trailer, in this page. Nothing about them is sent or stored. With no loads nothing is guessed: they pick.
 *                 The pick is kept like the rest of what is typed in the portal: on the device, for one person and one company, gone at sign out. In the sample it stays in the page.
 * The sample may connect to nothing, so there a small page of ours reads the two files and hands them over (portal-tool-market-data.html), as the tools do. */
(function (root) {
  'use strict';
  var WORDS = ['up', 'down', 'flat', 'tight', 'loose', 'tighter', 'looser'], FRESH = 8, NOTE_OLD = 45, WAIT = 8000, AGAIN = 6e5;
  /* Our own grouping of the lower 48. A region of a source that does not match is named in the text of the reading. */
  var REGIONS = [
    ['great-lakes', 'Great Lakes', 'IL IN MI OH WI'], ['northeast', 'Northeast', 'CT MA ME NH NJ NY PA RI VT'], ['mid-atlantic', 'Mid-Atlantic', 'DC DE MD VA WV'], ['southeast', 'Southeast', 'AL FL GA KY MS NC SC TN'],
    ['plains', 'Plains', 'IA KS MN MO ND NE SD'], ['south-central', 'South Central', 'AR LA OK TX'], ['mountain', 'Mountain', 'AZ CO ID MT NM NV UT WY'], ['west-coast', 'West Coast', 'CA OR WA']
  ];
  /* The first that fits counts: a double drop is not a step deck. */
  var TRAILERS = [['flatbed', 'Flatbed', /flat/i], ['step-deck', 'Step deck', /step|drop deck/i], ['conestoga', 'Conestoga', /conestoga/i], ['hotshot', 'Hotshot', /hot ?-?shot/i], ['rgn', 'RGN and heavy haul', /rgn|low ?boy|double drop|stretch|extend|heavy|over ?size/i]];
  var SEEK = ['conestoga', 'hotshot', 'rgn', 'step-deck', 'flatbed'];
  var MON = 'January February March April May June July August September October November December'.split(' '), DAY = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');

  function byKey(list, k) { return list.filter(function (x) { return x[0] === k; })[0]; }
  function regionOf(st) { var s = String(st || '').toUpperCase().trim(), hit = s.length === 2 && REGIONS.filter(function (r) { return r[2].split(' ').indexOf(s) >= 0; })[0]; return hit ? hit[0] : ''; }
  function trailerOf(t) { return SEEK.filter(function (k) { return byKey(TRAILERS, k)[2].test(String(t || '')); })[0] || ''; }

  /* ---- days: plain dates, no clock */
  function real(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d && d.toISOString().slice(0, 10) === s ? d : null; }
  function dayName(s, year) { var d = real(s); return d ? DAY[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (year ? ', ' + d.getUTCFullYear() : '') : ''; }
  function age(s, today) { return Math.round((real(today) - real(s)) / 864e5); }

  /* ---- what may not stand in an update. tools/test-portal-market.js uses this same list on the file. */
  /* It refuses more than it must: a decimal, a number with a comma and a number with a k go too, even for a weight. Say those in words. A plain number and a date pass.
   * It cannot know that a bare "rates hit 3" is a price: Luke's yes on the exact text stays the real check. */
  var PRICE = new RegExp([
    '[$%\u2030\u00a2-\u00a5\u20a0-\u20cf]',                                                             // signs: money, percent
    '(?:^|[^a-z])(?:per ?cent\\w*|pct|basis[ -]points?|bps|dollars?|cents?|bucks?|usd|cpm)(?![a-z])',       // their words, also right behind a number
    '(?:^|[^a-z])(?:per|a|each|every)[ -]+(?:[a-z]+[ -]+)?mile(?![a-z])', 'per[ -]+mi(?![a-z])', '/ *(?:[a-z]+ +)?mi(?:les?)?(?![a-z])',      // by the mile
    '\\.\\d', '\\d,\\d{1,3}(?!\\d)', '\\d ?k(?![a-z])', '\\d[ -]?points?(?![a-z])',                     // 3.25, .50, 2,500 and 3,25, 1.2k, 12 points
    '\\d ?(?:all[ -]in|(?:a|per|/) ?(?:load|truck))(?![a-z])'                                            // 2500 all in, 2500 a load
  ].join('|'), 'i'), NEVER = /\u2014|\bbroker|\bpartner|\bfounder|\bdesk\b|lanes we run/i;
  function price(v) { return PRICE.test(String(v).normalize('NFKC').replace(/\s+/g, ' ').replace(/[\u2010-\u2013\u2212]/g, '-')); }
  function faults(u) {
    var out = [], S = u && u.sources || {};
    if (!u || typeof u !== 'object') return ['not an update'];
    function bad(at, why) { out.push(at + ': ' + why); }
    function src(ids, at) { if (!Array.isArray(ids) || !ids.length) return bad(at, 'has no source'); ids.forEach(function (i) { var s = S[i]; if (!s || !s.name || !/^https:\/\//.test(s.url || '') || !/20\d\d/.test(s.when || '')) bad(at, 'source ' + i + ' needs a name, a dated when and an https link'); }); }
    function text(v, at) { if (typeof v !== 'string' || !v.trim()) bad(at, 'is empty'); }
    (function walk(v, at) {
      if (typeof v === 'string' || typeof v === 'number') { if (price(v)) bad(at, 'reads as a price or a percent'); if (NEVER.test(v)) bad(at, 'uses a word the site does not use'); }
      else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if (k[0] !== '_' && k !== 'url') walk(v[k], at + '.' + k); });
    })(u, 'update');
    if (!real(u.date)) bad('date', 'must look like 2026-12-28');
    if (WORDS.indexOf(u.word) < 0) bad('word', 'is not a direction word');
    text(u.text, 'text'); src(u.src, 'text'); if (u.changed != null) text(u.changed, 'changed');
    if (u.suggest != null && !Array.isArray(u.suggest)) bad('suggest', 'must be a list'); else (u.suggest || []).forEach(function (x, i) { text(x && x.do, 'suggest ' + i); text(x && x.why, 'suggest ' + i); });
    [['regions', 'region', REGIONS], ['trailers', 'trailer', TRAILERS]].forEach(function (g) {
      if (u[g[0]] != null && !Array.isArray(u[g[0]])) return bad(g[0], 'must be a list'); var seen = {};
      (u[g[0]] || []).forEach(function (r) { r = r || {}; var k = r[g[1]], at = g[0] + ' ' + k; if (!byKey(g[2], k)) bad(at, 'is not one we know'); if (seen[k]) bad(at, 'is there twice'); seen[k] = 1; if (WORDS.indexOf(r.dir) < 0) bad(at, 'is not a direction word'); if (r.text != null) text(r.text, at); src(r.src, at); });
    });
    return out;
  }
  /* What can be shown today, newest first, and the planned day while it is still ahead. */
  function ready(file, today) {
    if (!file || !Array.isArray(file.updates)) return null;
    var list = file.updates.filter(function (u) { return !faults(u).length && u.date <= today; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return { list: list, next: real(file.next) && file.next >= today && !(list[0] && list[0].date >= file.next) ? file.next : '' };
  }
  /* A customer's freight by region and trailer. each: {from:[states], to:[states], trailer} */
  function count(each) {
    var r = {}, t = {};
    each.forEach(function (x) {
      ['from', 'to'].forEach(function (w) { x[w].map(regionOf).filter(function (k, i, a) { return k && a.indexOf(k) === i; }).forEach(function (k) { r[k] = r[k] || { key: k, from: 0, to: 0 }; r[k][w]++; }); });
      var k = trailerOf(x.trailer); if (k) t[k] = (t[k] || 0) + 1;
    });
    return { regions: Object.keys(r).map(function (k) { return r[k]; }).sort(function (a, b) { return b.from + b.to - a.from - a.to || b.from - a.from; }), trailers: Object.keys(t).map(function (k) { return { key: k, n: t[k] }; }).sort(function (a, b) { return b.n - a.n; }) };
  }
  function stateIn(s) { var m = /,\s*([A-Za-z]{2})\b(?:\s+\d{5}(?:-\d{4})?)?\s*$/.exec(String(s || '')); return m ? m[1] : ''; }
  function sides(stops, a, b) {
    if (Array.isArray(stops) && stops.length) return { from: stops.filter(function (s) { return s.kind === 'pickup'; }).map(function (s) { return s.state; }), to: stops.filter(function (s) { return s.kind === 'delivery'; }).map(function (s) { return s.state; }) };
    return { from: [a], to: [b] };
  }
  /* Cancelled loads do not count, and a quote that became a load counts once. */
  function freight(loads, quotes, stopsOf) {
    return count((loads || []).filter(function (l) { return l && l.status !== 'cancelled'; }).map(function (l) { var s = sides(stopsOf && stopsOf(l), l.origin && l.origin.state, l.dest && l.dest.state); s.trailer = l.equipment; return s; })
      .concat((quotes || []).filter(function (q) { return q && !q.load && q.stands !== 'won'; }).map(function (q) { var s = sides(q.stops, stateIn(q.pickup), stateIn(q.delivery)); s.trailer = q.trailer; return s; })));
  }
  /* The part of the year it is comes first, then the ones after it. */
  function turned(rows, month) { var i = 0; rows.forEach(function (r, n) { if ((r.months || []).indexOf(month) >= 0) i = n; }); return rows.slice(i).concat(rows.slice(0, i)); }

  var pure = { WORDS: WORDS, REGIONS: REGIONS, TRAILERS: TRAILERS, regionOf: regionOf, trailerOf: trailerOf, faults: faults, price: price, ready: ready, freight: freight, turned: turned, dayName: dayName };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ the two files */
  var L = root.EFGLoad; if (!L) return;
  var esc = L.esc, got = null, gotAt = 0;
  function json(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function framed() {      // the sample
    return new Promise(function (done) {
      var f = document.createElement('iframe'); f.hidden = true; f.title = 'Market updates'; f.src = 'portal-tool-market-data.html';
      function end(d) { root.removeEventListener('message', hear); f.remove(); done(d); }
      function hear(e) { if (e.source === f.contentWindow && e.origin === location.origin && e.data && e.data.efg === 'market') end([e.data.updates, e.data.note]); }
      root.addEventListener('message', hear); document.body.appendChild(f);
    });
  }
  function files() {
    if (got && Date.now() - gotAt < AGAIN) return got;
    var mine = got = Promise.race([document.body.classList.contains('sample') ? framed() : Promise.all([json('assets/market-updates.json'), json('assets/market-note.json')]), new Promise(function (ok) { setTimeout(function () { ok([null, null]); }, WAIT); })]);
    gotAt = Date.now(); mine.then(function (a) { if ((!a[0] || !a[1]) && got === mine) got = null; });      // a file that did not come is asked for again next time
    return mine;
  }

  /* ================================================================ the pick, on this device */
  var KEEP = 'efg-mk-pick:', uid = '', mem = null;
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function clear(but) { safe(function () { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(KEEP) === 0 && !(but && k.indexOf(KEEP + but + ':') === 0)) localStorage.removeItem(k); }); }); }
  function slot() { var c = document.getElementById('pt-co'); return KEEP + uid + ':' + (c && c.value || ''); }
  function pick(v) {
    if (v) { if (!uid) mem = v; else safe(function () { localStorage.setItem(slot(), JSON.stringify(v)); }); return v; }
    var o = (uid ? safe(function () { return JSON.parse(localStorage.getItem(slot())); }) : mem) || {};
    return { from: byKey(REGIONS, o.from) ? o.from : '', to: byKey(REGIONS, o.to) ? o.to : '', trailer: byKey(TRAILERS, o.trailer) ? o.trailer : '' };
  }

  /* ================================================================ the screen */
  /* A shape for each word: an arrow up, down or level, two arrows that close in, two that move apart. The word always stands beside it. */
  var CLOSE = 'M2 12h7M6 8.5l3.5 3.5-3.5 3.5M22 12h-7M18 8.5l-3.5 3.5 3.5 3.5', APART = 'M10 12H2.5M6 8.5L2.5 12 6 15.5M14 12h7.5M18 8.5l3.5 3.5-3.5 3.5';
  var SHAPE = { up: 'M12 20V5M6 11l6-6 6 6', down: 'M12 4v15M6 13l6 6 6-6', flat: 'M3 12h17M14 6l6 6-6 6', tight: CLOSE, tighter: CLOSE, loose: APART, looser: APART };
  function big(w) { return w.charAt(0).toUpperCase() + w.slice(1); }
  function dir(w) { return SHAPE[w] ? '<span class="mk-dir"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + SHAPE[w] + '"/></svg>' + big(w) + '</span>' : ''; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }
  function part(id, h, body) { return '<section class="ap-p" id="mk-' + id + '" aria-labelledby="mk-' + id + '-h"><h3 id="mk-' + id + '-h">' + h + '</h3>' + body + '</section>'; }

  /* Sources: each gets a number on this screen, in the order it is used. The number leads straight to the source. */
  function book() {
    var list = [];
    return {
      ref: function (ids, S) {
        return (ids || []).map(function (id) { var s = S && S[id]; if (!s || !/^https:\/\//.test(s.url || '')) return ''; var i = list.map(function (x) { return x.url; }).indexOf(s.url); if (i < 0) i = list.push(s) - 1;
          return '<a class="mk-ref" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="Source ' + (i + 1) + ': ' + esc(s.name) + ', ' + esc(s.when) + '">' + (i + 1) + '</a>'; }).join('');
      },
      html: function () { return !list.length ? '' : part('src', 'Sources', '<ol class="mk-src">' + list.map(function (s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a> <span>' + esc(s.when) + '</span></li>'; }).join('') + '</ol>'); }
    };
  }
  function advice(a) { return '<ul class="mk-do">' + a.map(function (x) { return '<li><b>' + esc(x.do) + '</b><p>' + esc(x.why) + '</p></li>'; }).join('') + '</ul>'; }
  function table(u, name, key, list, B) {
    var rows = list.map(function (d) { return [d, (u[name] || []).filter(function (r) { return r[key] === d[0]; })[0]]; }).filter(function (x) { return x[1]; });
    return rows.length ? '<div><h4>' + (key === 'region' ? 'By region' : 'By trailer') + '</h4><ul class="mk-rows">' + rows.map(function (x) { return '<li><b>' + x[0][1] + '</b>' + dir(x[1].dir) + '<p>' + (x[1].text ? esc(x[1].text) + ' ' : '') + B.ref(x[1].src, u.sources) + '</p></li>'; }).join('') + '</ul></div>' : '';
  }
  function reading(u, today, B) {
    var old = age(u.date, today) >= FRESH;
    return part('now', 'Update of ' + dayName(u.date, true), (old ? '<p class="mk-old">This update is ' + age(u.date, today) + ' days old. The market moves week to week, so read it as a look back.</p>' : '') +
      '<div class="mk-top"><div><p class="mk-word"><span class="mk-of">Open deck market:</span> ' + dir(u.word) + '</p><p class="mk-say">' + esc(u.text) + ' ' + B.ref(u.src, u.sources) + '</p></div>' +
      (u.changed ? '<div><h4>What changed</h4><p>' + esc(u.changed) + ' ' + B.ref(u.src, u.sources) + '</p></div>' : '') + '</div>' +
      (u.suggest && u.suggest.length ? '<h4>' + (old ? 'What we suggested that week' : 'What we suggest this week') + '</h4>' + advice(u.suggest) : ''));
  }
  function readings(u, B) { var a = table(u, 'regions', 'region', REGIONS, B), b = table(u, 'trailers', 'trailer', TRAILERS, B); return a || b ? part('all', 'Region and trailer', '<div class="mk-two">' + a + b + '</div>' + (a ? '<p class="mk-fine">Regions are groups of states we chose. A reading is a direction, not a rate.</p>' : '')) : ''; }
  function season(note, today, B) {
    var y = note && note.season; if (!y || !Array.isArray(y.rows) || !y.rows.length || !y.rows.every(function (r) { return r && r.when && r.text; })) return '';
    var rows = turned(y.rows, +today.slice(5, 7));
    function one(r, i) { return '<li' + (i ? '' : ' class="mk-cur"') + '><b>' + esc(r.when) + (i ? '' : ' <i>Usual for this time of year</i>') + '</b>' + dir(r.dir) + '<p>' + esc(r.text) + ' ' + B.ref(r.src, note.sources) + '</p><p>' + (r.act ? '<strong>What to do:</strong> ' + esc(r.act) : '') + '</p></li>'; }
    return part('season', 'What the season does next', '<p class="mk-fine">' + esc(y.lead) + '</p><ul class="mk-rows mk-sea">' + rows.slice(0, 2).map(one).join('') + '</ul>' +
      (rows.length > 2 ? '<details class="mk-more"><summary>The rest of the year</summary><ul class="mk-rows mk-sea">' + rows.slice(2).map(function (r) { return one(r, 1); }).join('') + '</ul></details>' : '') +
      '<p class="mk-fine">' + (y.note ? esc(y.note) + ' ' : '') + (real(note.updated) ? 'Last checked ' + dayName(note.updated, true) + '.' : '') + '</p>');
  }

  /* o: { view, mount, now, say, source }, all from portal-app.js */
  function make(o) {
    var view = o.view;
    function $(s) { return view.querySelector(s); }
    function head(t, side) { return '<div class="ap-h"><h2 data-focus tabindex="-1">' + t + '</h2>' + (side || '') + '</div>'; }
    var QUOTE = '<p class="ap-act"><a class="btn line" href="#/quotes">Request a quote</a></p>';

    function screen(parts) {
      var want = parts[1] || '', today = L.today();
      o.mount(head('Market', '<p class="ap-as" id="mk-next"></p>') + '<div id="mk"><p class="ap-wait">Getting the market update.</p></div>', 'market', want && real(want) ? 'Market, ' + dayName(want) : 'Market');
      var live = o.now(); view.setAttribute('aria-busy', 'true');
      files().then(function (a) {
        if (!live()) return; view.removeAttribute('aria-busy');
        var d = ready(a[0], today), u = d && d.list[0], B = book();
        if (d && want && (!u || u.date !== want)) return past(d.list.filter(function (x) { return x.date === want; })[0], today, B);
        all(d, a[1], u, today, B, live);
      }).catch(function () { if (live()) all(null, null, null, today, book(), live); });      // a broken file of ours: said plainly, never a page that waits for good
    }

    /* One older update by itself, under its own address. */
    function past(u, today, B) {
      var back = '<a class="pt-back" href="#/market">All market updates</a>';
      $('#mk').innerHTML = back + (u ? reading(u, today, B) + readings(u, B) + B.html() : '<section class="ap-p ap-note"><h3>We have no update for that date</h3><p>The newest one is on the Market page.</p></section>');
      o.say($('#mk h3').textContent);
    }

    function all(d, note, u, today, B, live) {
      var tips = !u && note && note.todo && real(note.updated) && age(note.updated, today) <= NOTE_OLD && Array.isArray(note.todo.items) ? note.todo : null, h, s, older = d ? d.list.slice(1) : [];
      if (!d) h = '<section class="ap-p ap-note" id="mk-down"><h3>We can\u2019t show the market update right now</h3><p>Try again in a minute.' + (note ? ' The rest of this page is still here.' : '') + '</p><button class="btn line" type="button" id="mk-again">Try again</button></section>';
      else if (u) h = reading(u, today, B);
      else h = part('first', d.next ? 'First update: <span class="nb">' + dayName(d.next) + '</span>' : 'No update is posted right now', '<p>Each update says which way the open deck market is moving, by region and by trailer, and what we suggest for the week. ' + (d.next ? 'We plan one each Monday. ' : '') + 'It gives direction only. Rates come with your quote, in writing.</p>');
      if (u && d.next) $('#mk-next').textContent = 'Next update: ' + dayName(d.next);
      if (d) h += part('you', 'For your freight', '<div id="mk-mine"><p class="pt-none">Looking at your loads and quotes.</p></div>');
      if (u) h += readings(u, B);
      if (tips) h += part('do', esc(tips.title), '<p class="mk-fine">Our advice as of ' + dayName(note.updated) + '. It is advice, not data.</p>' + advice(tips.items));
      s = season(note, today, B); h += s || part('season', 'What the season does next', '<p class="pt-none">We can\u2019t show the season notes right now.</p>');
      if (older.length) h += part('past', 'Past updates', '<ul class="mk-past">' + older.map(function (x) { return '<li><a href="#/market/' + x.date + '">' + dayName(x.date, true) + '</a>' + dir(x.word) + '</li>'; }).join('') + '</ul>');
      $('#mk').innerHTML = h + B.html() + QUOTE; o.say($('#mk h3').textContent);
      if ($('#mk-again')) $('#mk-again').addEventListener('click', function () { got = null; screen(['market']); });
      if (d) mine(u, live);
    }

    /* ---- For your freight: plain counting, or their own pick */
    function mine(u, live) {
      o.source.loads().catch(function () { return { loads: [], answered: false }; }).then(function (r) {
        return (r.linked === false ? Promise.resolve(null) : o.source.quotes()).catch(function () { return null; }).then(function (q) {
          if (!live()) return; var f = freight(r.loads, q && q.on === true && Array.isArray(q.quotes) ? q.quotes : [], L.stops);
          if (f.regions.length || f.trailers.length) $('#mk-mine').innerHTML = '<p class="mk-fine">From your loads and quotes in the portal.' + (r.answered ? '' : ' We could not get the latest just now, so this may be behind.') + '</p>' + rows(u, f.regions.slice(0, 4), f.trailers.slice(0, 3));
          else picker(u, r.answered || r.linked === false ? 'Pick a region and a trailer, and their readings show here.' : 'We can\u2019t read your loads right now. Pick a region and a trailer instead.');
        });
      });
    }
    function rows(u, regions, trailers) {
      function line(name, sub, g, key, k) {
        var hit = (u[g] || []).filter(function (x) { return x[key] === k; })[0];
        return '<li><b>' + name + (sub ? '<small>' + sub + '</small>' : '') + '</b>' + (hit ? dir(hit.dir) : '<span class="mk-nil">No reading in this update</span>') + '</li>';
      }
      function names(label, a, list) { return a.length ? '<div class="row"><b>' + label + '</b><span>' + a.map(function (x) { return byKey(list, x.key)[1]; }).join(', ') + '</span></div>' : ''; }
      if (!u) return '<div class="pt-spec">' + names('Regions', regions, REGIONS) + names('Trailers', trailers, TRAILERS) + '</div><p class="mk-fine">When an update is posted, its readings for these show here.</p>';      // no reading yet: their names are enough
      return '<ul class="mk-mine">' + regions.map(function (r) { return line(byKey(REGIONS, r.key)[1], r.say || [r.from ? many(r.from, 'pickup', 'pickups') : '', r.to ? many(r.to, 'delivery', 'deliveries') : ''].filter(Boolean).join(', '), 'regions', 'region', r.key); }).join('') +
        trailers.map(function (t) { return line(byKey(TRAILERS, t.key)[1], t.n ? many(t.n, 'load or quote', 'loads and quotes') : 'Your trailer', 'trailers', 'trailer', t.key); }).join('') + '</ul>';
    }
    function picker(u, lead) {
      var p = pick();
      function box(k, label, list) { return '<div class="fld"><label for="mk-' + k + '">' + label + '</label><select id="mk-' + k + '" data-k="' + k + '"><option value="">Choose one</option>' + list.map(function (x) { return '<option value="' + x[0] + '"' + (p[k] === x[0] ? ' selected' : '') + '>' + x[1] + (typeof x[2] === 'string' ? ' (' + x[2].split(' ').join(', ') + ')' : '') + '</option>'; }).join('') + '</select></div>'; }
      $('#mk-mine').innerHTML = '<p>' + lead + '</p><div class="msgf mk-pick">' + box('from', 'Picks up in', REGIONS) + box('to', 'Delivers in', REGIONS) + box('trailer', 'Trailer', TRAILERS) + '</div><div id="mk-got" role="status"></div><p class="mk-fine">' + (uid ? 'Kept on this device, for you only, until you sign out.' : 'In the sample it stays in this page only.') + '</p>';
      function paint() {
        var r = !p.from && !p.to ? [] : p.from === p.to ? [{ key: p.from, say: 'Pickup and delivery' }] : [p.from && { key: p.from, say: 'Pickup' }, p.to && { key: p.to, say: 'Delivery' }].filter(Boolean);
        $('#mk-got').innerHTML = r.length || p.trailer ? rows(u, r, p.trailer ? [{ key: p.trailer }] : []) : '';
      }
      $('.mk-pick').addEventListener('change', function (e) { var k = e.target.getAttribute('data-k'); if (!k) return; p[k] = e.target.value; pick(p); paint(); });
      paint();
    }

    return {
      screen: screen,
      /* Home: one line while the newest update is less than FRESH days old, else nothing. */
      line: function () {
        var live = o.now();
        files().then(function (a) {
          var today = L.today(), d = ready(a[0], today), u = d && d.list[0], h = $('.ap-h'); if (!live() || !h || !u || age(u.date, today) >= FRESH) return;
          h.insertAdjacentHTML('afterend', '<p class="mk-line"><a href="#/market/' + u.date + '">Market update, ' + dayName(u.date) + '</a><span class="mk-is">Open deck market: ' + dir(u.word) + '</span></p>');
        }).catch(function () {});
      },
      /* Who is here. Nobody: the pick goes. Somebody else: what another person left goes. */
      person: function (p) { uid = p && p.uid ? String(p.uid) : ''; mem = null; if (!document.body.classList.contains('sample')) clear(uid); }
    };
  }
  root.EFGMarket = { make: make };
})(typeof window === 'undefined' ? this : window);
