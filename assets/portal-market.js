/* Market in the portal: reads the market files and shows the report (assets/market-report.js draws it) in the customer portal and in the sample. portal-app.js uses it through a few hooks (tools/PORTAL-MARKET.md).
 * #/market             the market now, led by the Monday report while that is less than eight days old
 * #/market/2026-12-28  one Monday report by itself
 * Nothing is stored, and nothing about the customer is read. The sample may connect to nothing, so there a small page of ours reads the files and hands them over (portal-tool-market-data.html). */
(function (root) {
  'use strict';
  var L = root.EFGLoad, R = root.EFGReport; if (!L || !R) return;
  var WAIT = 8000, AGAIN = 6e5, got = null, gotAt = 0, FILES = ['updates', 'note', 'data'];
  /* The headline and figures as they last stood, written here by tools/make-insights.js. Do not edit. */
  var SPARE = /*spare*/{"through":"2026-11","html":"<div class=\"mr-open\"><div class=\"mr-lead\" id=\"mr-lead\"><p class=\"mr-top\"><span>EFG open deck market</span><span>November 2026</span></p><div class=\"mr-l2\"><div><h2 class=\"mr-h\" id=\"mr-h\"><span>The most steel since 2008.</span> <span>The fewest people in specialized trucking since 2020.</span></h2><p class=\"mr-say\">Iron and steel output is up 11.1% on the year. Specialized trucking, flatbed included, has 10,900 fewer people than a year ago.</p></div><p class=\"mr-take\">Your freight is up against more steel than a year ago, with fewer people in specialized trucking to move it.</p></div></div><ul class=\"mr-tiles\" aria-label=\"Key readings\"><li><p class=\"mr-tn\">Steel output <small>on the year</small></p><p class=\"mr-tb\">+11.1%</p><span class=\"mr-spark\" aria-hidden=\"true\"><svg viewBox=\"0 0 1000 100\" preserveAspectRatio=\"none\"><path d=\"M0.0 80.4L27.8 82.6L55.6 94L83.3 92.5L111.1 89.2L138.9 90.4L166.7 87.3L194.4 92.4L222.2 90L250.0 83.8L277.8 77.8L305.6 91.2L333.3 88.8L361.1 64.7L388.9 66.5L416.7 73.2L444.4 69.3L472.2 67.8L500.0 82.1L527.8 56L555.6 57.9L583.3 66.1L611.1 33.3L638.9 52L666.7 65.1L694.4 55.7L722.2 57.4L750.0 45.4L777.8 42.9L805.6 51.1L833.3 37.5L861.1 35.6L888.9 39.1L916.7 44.4L944.4 36.6L972.2 14.6L1000.0 6\"/></svg><i style=\"top:6%\"></i></span><p class=\"mr-tm2\">Highest since August 2008</p><p class=\"mr-tw\">Nov 2026</p></li><li><p class=\"mr-tn\">Machinery orders <small>a month</small></p><p class=\"mr-tb\">$46.0B</p><span class=\"mr-spark\" aria-hidden=\"true\"><svg viewBox=\"0 0 1000 100\" preserveAspectRatio=\"none\"><path d=\"M0.0 88.5L27.8 85.1L55.6 93.2L83.3 88.7L111.1 91L138.9 88.3L166.7 93.7L194.4 89L222.2 90.7L250.0 89.4L277.8 86.3L305.6 94L333.3 87.7L361.1 91.7L388.9 80.7L416.7 83.7L444.4 81.9L472.2 81.8L500.0 80.6L527.8 79.2L555.6 74.8L583.3 67.9L611.1 67.4L638.9 65.1L666.7 62.7L694.4 62L722.2 59.9L750.0 52L777.8 47.8L805.6 43.2L833.3 33L861.1 28.3L888.9 22.7L916.7 19.2L944.4 13.6L972.2 6L1000.0 14\"/></svg><i style=\"top:14%\"></i></span><p class=\"mr-tm\"><i class=\"mr-ar\" aria-hidden=\"true\">▲</i><b>14.6%</b> on the year</p><p class=\"mr-tm2\">Above the year before 23 months running</p><p class=\"mr-tw\">Nov 2026</p></li><li><p class=\"mr-tn\">Specialized trucking <small>people</small></p><p class=\"mr-tb\">438,300</p><span class=\"mr-spark\" aria-hidden=\"true\"><svg viewBox=\"0 0 1000 100\" preserveAspectRatio=\"none\"><path d=\"M0.0 8.3L27.8 9.2L55.6 9.2L83.3 6L111.1 6L138.9 13.4L166.7 21.7L194.4 34.1L222.2 37.3L250.0 53.9L277.8 42.9L305.6 55.3L333.3 52.5L361.1 57.1L388.9 65.9L416.7 57.6L444.4 62.7L472.2 53.9L500.0 55.3L527.8 56.7L555.6 62.7L583.3 44.2L611.1 49.3L638.9 47L666.7 43.8L694.4 57.6L722.2 60.4L750.0 60.4L777.8 60.4L805.6 68.2L833.3 72.8L861.1 66.8L888.9 83.4L916.7 78.3L944.4 80.6L972.2 72.3L1000.0 94\"/></svg><i style=\"top:94%\"></i></span><p class=\"mr-tm\"><i class=\"mr-ar\" aria-hidden=\"true\">▼</i><b>2.4%</b> on the year</p><p class=\"mr-tm2\">Fewest since June 2020</p><p class=\"mr-tw\">Oct 2026</p></li><li><p class=\"mr-tn\">Diesel <small>a gallon</small></p><p class=\"mr-tb\">$4.79</p><span class=\"mr-spark\" aria-hidden=\"true\"><svg viewBox=\"0 0 1000 100\" preserveAspectRatio=\"none\"><path d=\"M0.0 91.6L19.2 92.8L38.5 93.5L57.7 94L76.9 92L96.2 89.3L115.4 87.6L134.6 87.4L153.8 86.8L173.1 84L192.3 81.4L211.5 53.9L230.8 47.8L250.0 39.1L269.2 38.3L288.5 31.4L307.7 32.4L326.9 38.3L346.2 39.8L365.4 31.5L384.6 31.5L403.8 32.7L423.1 34.8L442.3 39.8L461.5 43.8L480.8 48.1L500.0 54.6L519.2 59.3L538.5 61.9L557.7 55.7L576.9 46L596.2 40.9L615.4 39.9L634.6 42.5L653.8 36.8L673.1 31.1L692.3 32.7L711.5 22.1L730.8 13L750.0 6L769.2 10.2L788.5 15.5L807.7 16L826.9 13.3L846.2 11.1L865.4 12.8L884.6 17.5L903.8 23L923.1 29.9L942.3 36.2L961.5 41.6L980.8 49.4L1000.0 56\"/></svg><i style=\"top:56%\"></i></span><p class=\"mr-tm\"><i class=\"mr-ar\" aria-hidden=\"true\">▲</i><b>35.0%</b> on the year</p><p class=\"mr-tm2\">US average that week</p><p class=\"mr-tw\">Dec 21, 2026</p></li><li><p class=\"mr-tn\">Nonresidential <small>building, a year</small></p><p class=\"mr-tb\">$1.34T</p><span class=\"mr-spark\" aria-hidden=\"true\"><svg viewBox=\"0 0 1000 100\" preserveAspectRatio=\"none\"><path d=\"M0.0 94L27.8 75.5L55.6 69.4L83.3 75.4L111.1 63.3L138.9 64.5L166.7 64.6L194.4 60.9L222.2 55.2L250.0 46.6L277.8 35.1L305.6 33.5L333.3 27L361.1 17.2L388.9 24.7L416.7 21.5L444.4 18L472.2 20L500.0 6.2L527.8 25.1L555.6 38L583.3 39.7L611.1 40.3L638.9 40.7L666.7 36.2L694.4 50L722.2 67.4L750.0 69.7L777.8 70.8L805.6 71.6L833.3 67L861.1 60.2L888.9 48.8L916.7 37L944.4 24.1L972.2 15.2L1000.0 6\"/></svg><i style=\"top:6%\"></i></span><p class=\"mr-tm\"><i class=\"mr-ar\" aria-hidden=\"true\">▲</i><b>2.4%</b> on the year</p><p class=\"mr-tm2\">Highest since the series began in 2002</p><p class=\"mr-tw\">Oct 2026</p></li><li><p class=\"mr-tn\">New heavy trucks <small>a year</small></p><p class=\"mr-tb\">497,000</p><span class=\"mr-spark\" aria-hidden=\"true\"><svg viewBox=\"0 0 1000 100\" preserveAspectRatio=\"none\"><path d=\"M0.0 22.2L27.8 18.6L55.6 17L83.3 16L111.1 22.2L138.9 24.9L166.7 30.1L194.4 34.8L222.2 17L250.0 15.4L277.8 21.2L305.6 25.9L333.3 11.8L361.1 32.2L388.9 28L416.7 42.7L444.4 35.9L472.2 40.6L500.0 40L527.8 42.7L555.6 55.2L583.3 64.7L611.1 72L638.9 92.4L666.7 94L694.4 68.3L722.2 72L750.0 78.8L777.8 83.5L805.6 76.2L833.3 48.4L861.1 35.3L888.9 47.4L916.7 58.4L944.4 45.3L972.2 6L1000.0 14.4\"/></svg><i style=\"top:14.4%\"></i></span><p class=\"mr-tm\"><i class=\"mr-ar\" aria-hidden=\"true\">▲</i><b>44.1%</b> on the year</p><p class=\"mr-tm2\">Every kind, not only for open decks</p><p class=\"mr-tw\">Nov 2026</p></li></ul></div>"}/*end*/;
  function json(f) { return fetch('assets/market-' + f + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  function framed() {      // the sample
    return new Promise(function (done) {
      var f = document.createElement('iframe'); f.hidden = true; f.title = 'Market figures'; f.src = 'portal-tool-market-data.html?v=5';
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
    var QUOTE = '<a href="#/quotes/new">Get a quote</a>';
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
      }).catch(function () { if (live()) down(); });      // a broken file of ours: never a page that waits for good
    }
    /* The figures did not come: the headline and the six figures kept in this script, each with its month, and the way to the full page. Too old to stand, and only the links are left. */
    function down() {
      var y = L.today(), old = (y.slice(0, 4) - SPARE.through.slice(0, 4)) * 12 + (y.slice(5, 7) - SPARE.through.slice(5, 7)) > 2;
      $('#mk').innerHTML = '<div id="mr" class="sheet">' + (old ? '<h3 class="mr-big" id="mr-h">The open deck market</h3>' : SPARE.html) + '<div class="mr-foot" id="mk-down"><button class="mr-more" type="button" id="mk-again">Show the charts</button><a href="open-deck-market.html" target="_blank" rel="noopener">The full market page</a>' + QUOTE + '</div></div>';
      $('#mk-again').addEventListener('click', function () { got = null; screen(['market']); }); o.say($('#mr-h').textContent);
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
