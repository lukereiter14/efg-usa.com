/* open-deck-market.html: the page is written ahead by tools/make-insights.js, so it reads whole without this file. Here it comes to life:
   the charts answer to mouse, finger and keys, the dated facts and the coming releases are filled in, the newest Monday report leads, and ?report=2026-12-28 shows one report by itself. Nothing is stored or sent. */
(function () {
  'use strict';
  var R = window.EFGReport, box = document.getElementById('mr'); if (!R || !box) return;
  function json(f) { return fetch('assets/market-' + f + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function today() { try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  function each(s, f) { [].forEach.call(box.querySelectorAll(s), f); }
  function put(id, h) { var e = document.getElementById(id); if (e) e.innerHTML = h; }
  function href(u) { return '?report=' + u.date; }
  Promise.all(['data', 'updates', 'note'].map(json)).then(function (a) {
    var D = R.sound(a[0]) ? a[0] : null, day = today(), list, want, u, hot, ids, wire; wire = box.querySelector('.mr-wire'); box.setAttribute('data-ready', ''); if (wire && day > wire.getAttribute('data-until')) wire.remove(); if (!D) return;
    list = R.ready(a[1], day).list; want = (/[?&]report=(\d{4}-\d\d-\d\d)/.exec(location.search) || [])[1]; u = want && list.filter(function (x) { return x.date === want; })[0];
    if (u) {
      box.querySelector('.in').innerHTML = R.report(D, u, { tag: 'h1', more: '<a href="open-deck-market.html">The market now</a>' }); document.title = u.head + ' | EFG market report, ' + R.date(u.date);
    } else {
      hot = list[0] && R.age(list[0].date, day) < R.FRESH ? list[0] : null;
      document.getElementById('mr-lead').outerHTML = hot ? R.reportLead(hot, href(hot), 'h1') : R.leadHtml(D, day, 'h1');
      if (R.stale(D, day)) {      // the file has not been refreshed for a while: say the date, not "in a row"
        box.querySelector('.mr-tiles').outerHTML = R.tilesHtml(D, day); each('.mr-fig', function (f) { f.outerHTML = R.fig(D, f.getAttribute('data-mr'), { today: day }, f.className.replace('mr-fig', '').trim()); });
      }
      put('mr-w', R.wire(a[2], day)); if (hot) box.querySelector('.mr-two').after(document.getElementById('mr-w'));      // the report has said it already, so the postings stand lower
      put('mr-n', R.nextUp(a[2], day) + R.past(list, href, hot));
      ids = []; each('.mr-fig', function (f) { ids.push([f.getAttribute('data-mr')]); }); box.querySelector('.mr-foot').outerHTML = R.foot(D, ids, R.wire(a[2], day) ? a[2] : null, '', day);
    }
    R.wake(box, D);
  });
})();
