/* open-deck-market.html: the page is written ahead by tools/make-insights.js, so it reads whole without this file. Here it comes to life:
   the charts answer to mouse, finger and keys, the dated facts and the coming releases are filled in, the newest Monday report leads, and ?report=2026-12-28 shows one report by itself. Nothing is stored or sent. */
(function () {
  'use strict';
  var R = window.EFGReport, box = document.getElementById('mr'); if (!R || !box) return;
  function json(f) { return fetch('assets/market-' + f + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function today() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function put(id, h) { var e = document.getElementById(id); if (e) e.innerHTML = h; }
  function href(u) { return '?report=' + u.date; }
  Promise.all(['data', 'updates', 'note'].map(json)).then(function (a) {
    var D = R.sound(a[0]) ? a[0] : null, day = today(), list, want, u, hot; box.setAttribute('data-ready', ''); if (!D) return;
    list = R.ready(a[1], day).list; want = (/[?&]report=(\d{4}-\d\d-\d\d)/.exec(location.search) || [])[1]; u = want && list.filter(function (x) { return x.date === want; })[0];
    if (u) {
      box.querySelector('.in').innerHTML = R.report(D, u, { tag: 'h1', more: '<a href="open-deck-market.html">The market now</a>' }); document.title = u.head + ' | EFG market report, ' + R.date(u.date);
    } else {
      hot = list[0] && R.age(list[0].date, day) < R.FRESH ? list[0] : null;
      document.getElementById('mr-lead').outerHTML = hot ? R.reportLead(hot, href(hot), 'h1') : R.leadHtml(D, day, 'h1');
      put('mr-w', R.wire(a[2], day)); put('mr-n', R.nextUp(a[2], day) + R.past(list, href, hot));
      if (R.wire(a[2], day)) { var s = document.querySelector('#mr-src ul'), S = a[2].sources || {}; (a[2].wire.src || []).slice().reverse().forEach(function (k) { if (S[k] && /^https:\/\//.test(S[k].url)) s.insertAdjacentHTML('afterbegin', '<li><a href="' + R.esc(S[k].url) + '" target="_blank" rel="noopener">' + R.esc(S[k].name) + '</a> <span>' + R.esc(S[k].when) + '</span></li>'); }); }
    }
    R.wake(box, D);
  });
})();
