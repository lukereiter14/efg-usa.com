/* Market in the portal: one short view of the open deck market, the same in the customer portal and in the sample. portal-app.js uses it (three hooks, tools/PORTAL-MARKET.md).
 *
 * WHAT IT READS   assets/market-updates.json (the Monday updates), assets/market-trend.json (the line, the headline and the season, written by tools/make-insights.js from the figures
 *                 behind open-deck-market.html, so the two pages agree) and assets/market-note.json (its portal.src: the reports that stand under Sources). A new week is a change to the first file only.
 * WHAT IT SHOWS   The newest update while it is less than FRESH days old. Before the first one, and when one gets old, the standing reading with its own date.
 * WHAT IT KEEPS   Direction words only. An update with a price, a percent, a word this site does not use, or a fact without a dated https source is not drawn (faults).
 *                 A date that has not come yet is not shown, and a planned date that has passed is not shown either. Nothing is stored, and nothing about the customer is read.
 * The sample may connect to nothing, so there a small page of ours reads the files and hands them over (portal-tool-market-data.html), as the tools do. */
(function (root) {
  'use strict';
  var WORDS = ['up', 'down', 'flat', 'tight', 'loose', 'tighter', 'looser'], FRESH = 8, LATE = 4, ROOM = 160, WAIT = 8000, AGAIN = 6e5;
  /* Each word in plain words: the headline when an update brings none of its own, and the label of a group of regions or trailers. */
  var PLAIN = {
    tight: ['Trucks are hard to get', 'Hard to get'], tighter: ['Trucks are getting harder to get', 'Getting harder'], flat: ['The market is holding steady', 'No change'],
    looser: ['Trucks are getting easier to get', 'Getting easier'], loose: ['Trucks are easy to get', 'Easy to get'], up: ['The market is up', 'Up'], down: ['The market is down', 'Down']
  }, ORDER = ['tight', 'tighter', 'up', 'flat', 'down', 'looser', 'loose'];
  var REGIONS = [['great-lakes', 'Great Lakes'], ['northeast', 'Northeast'], ['mid-atlantic', 'Mid-Atlantic'], ['southeast', 'Southeast'], ['plains', 'Plains'], ['south-central', 'South Central'], ['mountain', 'Mountain'], ['west-coast', 'West Coast']];
  var TRAILERS = [['flatbed', 'Flatbed'], ['step-deck', 'Step deck'], ['conestoga', 'Conestoga'], ['hotshot', 'Hotshot'], ['rgn', 'RGN']];
  var MON = 'January February March April May June July August September October November December'.split(' '), DAY = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');

  function byKey(list, k) { return list.filter(function (x) { return x[0] === k; })[0]; }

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
    text(u.text, 'text'); src(u.src, 'text'); if (u.changed != null) text(u.changed, 'changed'); if (u.head != null) text(u.head, 'head');
    if (u.suggest != null && !Array.isArray(u.suggest)) bad('suggest', 'must be a list'); else (u.suggest || []).forEach(function (x, i) { text(x && x.do, 'suggest ' + i); if (x && x.why != null) text(x.why, 'suggest ' + i); });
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
  /* The one line under the headline: the whole text when it is short, else its first sentence. The rest is behind "The full update". */
  function first(t) { t = t.trim(); var m = t.length > ROOM && /^.{30,}?[.!?](?=\s+[A-Z])/.exec(t); return m && m[0].length <= ROOM ? m[0] : t; }
  /* What does not fit the view in one glance. It is still shown: this is for whoever writes the update (the test says it). */
  function long(u) {
    var out = []; function at(v, max, what) { if (v && v.length > max) out.push(what + ' is ' + v.length + ' long, best is ' + max); }
    if (!u.head) out.push('no head: the headline is made from word'); at(u.head, 60, 'head'); at(first(u.text), ROOM, 'the first sentence of text'); (u.suggest || []).slice(0, 3).forEach(function (x, i) { at(x.do, 36, 'suggest ' + i); });
    if ((u.suggest || []).length > 3) out.push('only the first three of suggest stand in the view'); return out;
  }
  /* Regions or trailers that say the same stand in one row. */
  function groups(rows, key, list) {
    return ORDER.map(function (w) { return [w, list.filter(function (d) { return (rows || []).some(function (r) { return r[key] === d[0] && r.dir === w; }); }).map(function (d) { return d[1]; })]; }).filter(function (g) { return g[1].length; });
  }
  /* The file tools/make-insights.js writes. Another shape is no file. */
  function sound(t) {
    return !!t && /^\d{4}-\d\d$/.test(t.last || '') && !!t.head && !!t.line && typeof t.mid === 'number' && Array.isArray(t.points) && t.points.length > 12 && t.points.every(function (p) { return Array.isArray(p) && /^\d{4}-\d\d$/.test(p[0]) && typeof p[1] === 'number'; }) &&
      Array.isArray(t.seasons) && t.seasons.length > 1 && t.seasons.every(function (s) { return s && s.from && s.when && Array.isArray(s.now) && s.now.length; }) && !!t.source;
  }
  function monthName(ym) { return MON[ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
  function behind(ym, today) { return (today.slice(0, 4) - ym.slice(0, 4)) * 12 + (today.slice(5, 7) - ym.slice(5, 7)); }
  /* The season it is comes first, then the ones after it. */
  function turned(seasons, today) { var n = +(today.slice(5, 7) + today.slice(8)), i = seasons.length - 1; seasons.forEach(function (s, k) { if (n >= s.from) i = k; }); return seasons.slice(i).concat(seasons.slice(0, i)); }

  var pure = { WORDS: WORDS, REGIONS: REGIONS, TRAILERS: TRAILERS, faults: faults, price: price, ready: ready, first: first, long: long, groups: groups, sound: sound, turned: turned, behind: behind, dayName: dayName };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ the files */
  var L = root.EFGLoad; if (!L) return;
  var esc = L.esc, got = null, gotAt = 0;
  function json(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function framed() {      // the sample
    return new Promise(function (done) {
      var f = document.createElement('iframe'); f.hidden = true; f.title = 'Market updates'; f.src = 'portal-tool-market-data.html?v=2';
      function end(d) { root.removeEventListener('message', hear); f.remove(); done(d); }
      function hear(e) { if (e.source === f.contentWindow && e.origin === location.origin && e.data && e.data.efg === 'market') end([e.data.updates, e.data.note, e.data.trend]); }
      root.addEventListener('message', hear); document.body.appendChild(f);
    });
  }
  function files() {
    if (got && Date.now() - gotAt < AGAIN) return got;
    var mine = got = Promise.race([document.body.classList.contains('sample') ? framed() : Promise.all([json('assets/market-updates.json'), json('assets/market-note.json'), json('assets/market-trend.json')]), new Promise(function (ok) { setTimeout(function () { ok([null, null, null]); }, WAIT); })]);
    gotAt = Date.now(); mine.then(function (a) { if ((!a[0] || !a[1] || !a[2]) && got === mine) got = null; });      // a file that did not come is asked for again next time
    return mine;
  }

  /* ================================================================ the screen */
  function link(x) { return '<li><a href="' + esc(x.url) + '" target="_blank" rel="noopener">' + esc(x.name) + '</a> <span>' + esc(x.when) + '</span></li>'; }
  function quiet(id, name, body) { return '<details class="mk-q" id="mk-' + id + '"><summary>' + name + '</summary>' + body + '</details>'; }
  function todo(title, list) { return '<h4>' + title + '</h4><ol>' + list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>'; }

  /* The line: above the middle trucks are harder to get than a year earlier, below it easier. */
  function chart(t, late, dated) {
    var P = t.points, n = P.length - 1, y = P[n][1], d = P.map(function (p, i) { return (i ? 'L' : 'M') + (i / n * 1000).toFixed(1) + ' ' + p[1]; }).join(''), fill = d + 'L1000 ' + t.mid + 'L0 ' + t.mid + 'Z';
    function half(c, id, box) { return '<clipPath id="mk-' + id + '"><path d="' + box + '"/></clipPath><g class="' + c + '" clip-path="url(#mk-' + id + ')"><path class="f" d="' + fill + '"/><path class="l" d="' + d + '"/></g>'; }
    return '<figure class="mk-fig"><div class="mk-plot"><span class="mk-end">Harder to get</span><span class="mk-end lo">Easier to get</span>' +
      '<div class="mk-in"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="' + esc('How trucks compare with a year earlier, ' + monthName(P[0][0]) + ' to ' + monthName(t.last) + '. The newest point is ' + (y < t.mid ? 'above' : 'below') + ' the line of a year earlier.') + '">' +
      half('hi', 'a', 'M0 -10H1000V' + t.mid + 'H0Z') + half('lo', 'b', 'M0 ' + t.mid + 'H1000V110H0Z') + '<path class="z" d="M0 ' + t.mid + 'H1000"/></svg><i class="mk-dot" style="top:' + y + '%"></i><b class="mk-now' + (y < 14 ? ' in' : '') + '" style="top:' + y + '%">' + (late ? monthName(t.last) : 'Now') + '</b></div></div>' +
      '<div class="mk-years" aria-hidden="true">' + P.map(function (p, i) { return /-01$/.test(p[0]) ? '<span style="left:' + (i / n * 100).toFixed(2) + '%">' + p[0].slice(0, 4) + '</span>' : ''; }).join('') + '</div>' +
      '<figcaption>Rates against a year earlier' + (dated ? ', through ' + monthName(t.last).replace(/^(\w{3})\w*/, '$1') : '') + '</figcaption></figure>';
  }
  function whole(u) {      // all of an update, word for word
    function rows(list, key, names) { return (list || []).filter(function (r) { return r.text; }).map(function (r) { return '<li><b>' + byKey(names, r[key])[1] + '</b> ' + esc(r.text) + '</li>'; }).join(''); }
    var more = first(u.text) !== u.text.trim() || u.changed || (u.suggest || []).length > 3 || (u.suggest || []).some(function (x) { return x.why; }), list = rows(u.regions, 'region', REGIONS) + rows(u.trailers, 'trailer', TRAILERS);
    return !more && !list ? '' : quiet('full', 'The full update', '<div class="mk-full"><p>' + esc(u.text) + '</p>' + (u.changed ? '<p>' + esc(u.changed) + '</p>' : '') + '<ul>' + (u.suggest || []).map(function (x) { return x.why || u.suggest.length > 3 ? '<li><b>' + esc(x.do) + '</b> ' + esc(x.why || '') + '</li>' : ''; }).join('') + list + '</ul></div>');
  }
  function where(u) {
    function one(title, g) { return g.length ? '<div><h4>' + title + '</h4><dl>' + g.map(function (x) { return '<div' + (/^tight/.test(x[0]) ? ' class="hi"' : '') + '><dt>' + PLAIN[x[0]][1] + '</dt><dd>' + x[1].map(function (n) { return '<span class="nb">' + n + '</span>'; }).join(', ') + '</dd></div>'; }).join('') + '</dl></div>' : ''; }
    var h = one('Trucks by region', groups(u.regions, 'region', REGIONS)) + one('Trucks by trailer', groups(u.trailers, 'trailer', TRAILERS)); return h ? '<section class="mk-where" aria-label="By region and trailer">' + h + '</section>' : '';
  }
  function head(u) { return u.head || PLAIN[u.word][0]; }
  function https(x) { return x && x.name && /^https:\/\//.test(x.url || ''); }

  /* o: { view, mount, now, say }, all from portal-app.js */
  function make(o) {
    var view = o.view;
    function $(s) { return view.querySelector(s); }
    var QUOTE = '<a class="btn line" href="#/quotes">Request a quote</a>';

    function screen(parts) {
      var want = parts[1] || '', today = L.today();
      o.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Market</h2><p class="ap-as" id="mk-next"></p></div><div id="mk"><p class="ap-wait">Getting the market.</p></div>', 'market', want && real(want) ? 'Market, ' + dayName(want) : 'Market');
      var live = o.now(); view.setAttribute('aria-busy', 'true');
      files().then(function (a) {
        if (!live()) return; view.removeAttribute('aria-busy');
        var d = ready(a[0], today) || { list: [], next: '' }, u = d.list[0], t = sound(a[2]) ? a[2] : null, fresh = u && age(u.date, today) < FRESH ? u : null;
        if (want && !(fresh && fresh.date === want)) { u = d.list.filter(function (x) { return x.date === want; })[0]; if (a[0]) return draw(u || null, null, a[1], d, today, true); }
        draw(fresh, t, a[1], d, today);
      }).catch(function () { if (live()) down(); });      // a broken file of ours: said plainly, never a page that waits for good
    }
    function down() {
      $('#mk').innerHTML = '<section class="ap-p ap-note" id="mk-down"><h3>We can\u2019t show the market right now</h3><p>Try again in a minute.</p><button class="btn line" type="button" id="mk-again">Try again</button></section>';
      $('#mk-again').addEventListener('click', function () { got = null; screen(['market']); }); o.say($('#mk h3').textContent);
    }

    /* u: the update that is shown, or none. t: the line, or none. back: an older update by itself, under its own address. */
    function draw(u, t, note, d, today, back) {
      if (back && !u) { $('#mk').innerHTML = '<a class="pt-back" href="#/market">Market</a><section class="ap-p ap-note"><h3>We have no update for that date</h3></section>'; return o.say($('#mk h3').textContent); }
      if (!u && !t) return down();
      var late = t && behind(t.last, today) > LATE, year = t ? turned(t.seasons, today) : [], tips = u && u.suggest && u.suggest.length ? u.suggest.slice(0, 3).map(function (x) { return x.do; }) : back || !t ? [] : year.shift().now;
      var older = back ? [] : d.list.filter(function (x) { return x !== u; }), src = [];
      if (u) Object.keys(u.sources).forEach(function (k) { src.push(u.sources[k]); });
      else (note && note.portal && note.portal.src || []).forEach(function (k) { if (note.sources && https(note.sources[k])) src.push(note.sources[k]); });
      if (t && https(t.source)) src.push(t.source);
      $('#mk').innerHTML = (back ? '<a class="pt-back" href="#/market">Market</a>' : '') + '<div class="mk-top' + (tips.length ? '' : ' one') + '">' +
        '<section class="mk-card" id="mk-now" aria-labelledby="mk-h"><p class="mk-of"><span>Open deck market</span> <span>' + (u ? dayName(u.date, back).replace(/^\w+, /, '') : monthName(t.last)) + '</span></p>' +
          '<h3 id="mk-h">' + esc(u ? head(u) : late ? 'The open deck market through ' + monthName(t.last) : t.head) + '</h3>' + (u || !late ? '<p class="mk-say">' + esc(u ? first(u.text) : t.line) + '</p>' : '') + (t ? chart(t, late, !!u) : '') + '</section>' +
        (tips.length ? '<section class="mk-do" id="mk-do">' + todo(u && u.suggest && u.suggest.length ? back ? 'What to do that week' : 'What to do this week' : 'What to do now', tips) +
          (year.length ? quiet('year', 'The rest of the year', year.map(function (s) { return '<div><b>' + esc(s.when) + '</b><p>' + s.now.map(esc).join('. ') + '.</p></div>'; }).join('')) : '') + (back ? '' : QUOTE) + '</section>' : '') + '</div>' + (u ? where(u) : '') +
        '<div class="mk-foot"><div>' + (u ? whole(u) : '') + (older.length ? quiet('past', 'Past updates', '<ul>' + older.map(function (x) { return '<li><a href="#/market/' + x.date + '">' + dayName(x.date, true).replace(/^\w+, /, '') + '</a> <span>' + esc(head(x)) + '</span></li>'; }).join('') + '</ul>') : '') +
          (src.length ? quiet('src', 'Sources', '<ul>' + src.map(link).join('') + '</ul>' + (t ? '<p>The line follows what long-distance specialized trucking charges, flatbed included, as a three month average. Higher usually means trucks are harder to get. <a href="open-deck-market.html" target="_blank" rel="noopener">See all ten years</a></p>' : '')) : '') +
        '</div>' + (back || tips.length ? '' : QUOTE) + '</div>';
      if (d.next && !back) $('#mk-next').textContent = 'Next update ' + dayName(d.next);
      o.say($('#mk-h').textContent);
    }

    return {
      screen: screen,
      /* Home: one line while the newest update is less than FRESH days old, else nothing. */
      line: function () {
        var live = o.now();
        files().then(function (a) {
          var today = L.today(), d = ready(a[0], today), u = d && d.list[0], h = $('.ap-h'); if (!live() || !h || !u || age(u.date, today) >= FRESH) return;
          h.insertAdjacentHTML('afterend', '<p class="mk-line"><a href="#/market/' + u.date + '">Market update</a><span>' + esc(head(u)) + '</span></p>');
        }).catch(function () {});
      },
      /* An earlier version kept a region and a trailer on the device. What it left goes. */
      person: function () { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('efg-mk-pick:') === 0) localStorage.removeItem(k); }); } catch (e) {} }
    };
  }
  root.EFGMarket = { make: make };
})(typeof window === 'undefined' ? this : window);
