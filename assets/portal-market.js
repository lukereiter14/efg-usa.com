/* Market in the portal: reads the market files and shows the report (assets/market-report.js draws it) in the customer portal and in the sample. portal-app.js uses it through a few hooks (tools/PORTAL-MARKET.md).
 * #/market             the market now, led by the Monday report while that is less than eight days old
 * #/market/2026-12-28  one Monday report by itself
 * Nothing is stored, and nothing about the customer is read. The sample may connect to nothing, so there a small page of ours reads the files and hands them over (portal-tool-market-data.html). */
(function (root) {
  'use strict';
  var L = root.EFGLoad, R = root.EFGReport; if (!L || !R) return;
  var WAIT = 8000, AGAIN = 6e5, got = null, gotAt = 0, FILES = ['updates', 'note', 'data'];
  function json(f) { return fetch('assets/market-' + f + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function framed() {      // the sample
    return new Promise(function (done) {
      var f = document.createElement('iframe'); f.hidden = true; f.title = 'Market figures'; f.src = 'portal-tool-market-data.html?v=3';
      function hear(e) { if (e.source === f.contentWindow && e.origin === location.origin && e.data && e.data.efg === 'market') { root.removeEventListener('message', hear); f.remove(); done(FILES.map(function (k) { return e.data[k]; })); } }
      root.addEventListener('message', hear); document.body.appendChild(f);
    });
  }
  function files() {
    if (got && Date.now() - gotAt < AGAIN) return got;
    var mine = got = Promise.race([document.body.classList.contains('sample') ? framed() : Promise.all(FILES.map(json)), new Promise(function (ok) { setTimeout(function () { ok([null, null, null]); }, WAIT); })]);
    gotAt = Date.now(); mine.then(function (a) { if (a.indexOf(null) >= 0 && got === mine) got = null; });      // a file that did not come is asked for again next time
    return mine;
  }

  /* o: { view, mount, now, say }, all from portal-app.js */
  function make(o) {
    var view = o.view; function $(s) { return view.querySelector(s); }
    var QUOTE = '<a href="#/quotes">Request a quote</a>';
    function screen(parts) {
      var want = parts[1] || '', today = L.today(), known = R.dayName(want);
      o.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Market</h2><p class="ap-as" id="mk-next"></p></div><div id="mk"><p class="ap-wait">Getting the market.</p></div>', 'market', known ? 'Market report, ' + known : 'Market');
      var live = o.now(); view.setAttribute('aria-busy', 'true');
      files().then(function (a) {
        if (!live()) return; view.removeAttribute('aria-busy');
        var D = R.sound(a[2]) ? a[2] : null, d = R.ready(a[0], today), u = want && d.list.filter(function (x) { return x.date === want; })[0], box = $('#mk'), back = '<a class="mk-back" href="#/market">Back to the market</a>';
        if (!D) return down();
        if (want && !u) box.innerHTML = back + '<section class="ap-p ap-note"><h3>There is no report for that date</h3></section>';
        else box.innerHTML = (u ? back : '') + '<div id="mr" class="sheet">' + (u ? R.report(D, u, { more: '<a href="open-deck-market.html?report=' + u.date + '" target="_blank" rel="noopener">A link you can forward</a>' + QUOTE }) :
          R.portal(D, { note: a[1], list: d.list, today: today, href: function (x) { return '#/market/' + x.date; }, more: '<a href="open-deck-market.html" target="_blank" rel="noopener">The full market page</a>' + QUOTE })) + '</div>';
        if (!want && d.next) $('#mk-next').textContent = 'Next report ' + R.dayName(d.next);
        if ($('#mr')) R.wake($('#mr'), D); o.say(($('#mr-h') || $('#mk h3')).textContent);
      }).catch(function () { if (live()) down(); });      // a broken file of ours: said plainly, never a page that waits for good
    }
    function down() {
      $('#mk').innerHTML = '<section class="ap-p ap-note" id="mk-down"><h3>We can\u2019t show the market right now</h3><p>Try again in a minute.</p><button class="btn line" type="button" id="mk-again">Try again</button></section>';
      $('#mk-again').addEventListener('click', function () { got = null; screen(['market']); }); o.say($('#mk h3').textContent);
    }
    return {
      screen: screen,
      /* Home: one line while the newest report is less than FRESH days old, else nothing. */
      line: function () {
        var live = o.now();
        files().then(function (a) {
          var today = L.today(), u = R.ready(a[0], today).list[0], h = $('.ap-h'); if (!live() || !h || !u || !R.sound(a[2]) || R.age(u.date, today) >= R.FRESH) return;
          h.insertAdjacentHTML('afterend', '<p class="mk-line"><a href="#/market/' + u.date + '">Market report</a><span>' + R.esc(u.head) + '</span></p>');
        }).catch(function () {});
      },
      /* An earlier version kept a region and a trailer on the device. What it left goes. */
      person: function () { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('efg-mk-pick:') === 0) localStorage.removeItem(k); }); } catch (e) {} }
    };
  }
  root.EFGMarket = { make: make };
})(window);
