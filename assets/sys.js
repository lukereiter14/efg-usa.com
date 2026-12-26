/* Carrier vetting and Technology. One reading line sits about two thirds down the window; every [data-q] learns how far it has passed that line (--q, 0 to 1), gets .now while it is passing and .on past its middle.
   The line follows the scroll with a short glide, both ways. It reads the scroll and never changes it. On Technology the same line drives a truck along the drawn road.
   Without this file, or when the reader asks for less motion, assets/sys.css shows everything finished. */
(function () {
  var m = document.querySelector('main.sy'), still = matchMedia('(prefers-reduced-motion:reduce)');
  if (!m || still.matches || !('IntersectionObserver' in window)) return;
  var all = function (s, r) { return [].slice.call((r || m).querySelectorAll(s)); }, on = function (e, c, v) { if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } };
  var clip = function (n) { return n < 0 ? 0 : n > 1 ? 1 : n; }, set = function (e, k, v) { v = v.toFixed(4); if (e['$' + k] !== v) { e['$' + k] = v; e.style.setProperty(k, v); } };
  m.classList.add('mo');

  // things that play once as they come into view; the first chart is in the first screen, so it draws at once
  var see = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { e.target.classList.add('go'); see.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -22% 0px', threshold: .12 });
  all('[data-in]').forEach(function (x) { if (x.matches('.zg,.zm')) x.classList.add('go'); else see.observe(x); });

  var marks = all('[data-q]').map(function (e) { return { e: e, kids: all('[style*="--k"]', e) }; }), stages = m.querySelector('.zs'), open = m.querySelector('.zf'), sys = all('.sy1'), checks = m.querySelector('.zc'), scan, trip = m.querySelector('.zr'), T;
  if (checks) { scan = document.createElement('i'); scan.className = 'scan'; scan.setAttribute('aria-hidden', 'true'); checks.appendChild(scan); }

  if (trip) {
    var box = trip.querySelector('.mp'), svg = box.querySelector('svg'), road = svg.querySelector('.ro'), len = road.getTotalLength(), ns = 'http://www.w3.org/2000/svg';
    var g = document.createElementNS(ns, 'g'); g.setAttribute('class', 'tg');
    // seen from above: the trailer follows the tractor round each bend
    var part = function (x, y, w, h) { var p = document.createElementNS(ns, 'g'), r = document.createElementNS(ns, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', h); p.appendChild(r); g.appendChild(p); return p; };
    var bed = part(-46, -9, 46, 18), cab = part(3, -9, 17, 18); svg.appendChild(g);
    T = { box: box, road: road, len: len, bed: bed, cab: cab, miles: +trip.dataset.miles, legs: JSON.parse(trip.dataset.legs), stops: all('[data-mi]', trip), rows: all('.lg1 li', trip), out: {} };
    all('[data-r]', trip).forEach(function (x) { T.out[x.dataset.r] = x; });
  }
  var say = function (k, v) { if (T.out[k].textContent !== v) T.out[k].textContent = v; };
  function drive(q, line) {
    set(T.box, '--q', q);
    var d = q * T.len, k = T.box.clientWidth < 520 ? 1.9 : 1.15, at = function (n) { return T.road.getPointAtLength(Math.max(0, Math.min(T.len, n))); };
    var a = at(d - 46 * k), b = at(d), c = at(d + 14 * k), e = at(d - 6 * k), turn = function (p, r) { return Math.atan2(r.y - p.y, r.x - p.x) * 180 / Math.PI; };
    var t1 = d < 8 ? turn(b, at(d + 46)) : turn(a, b), t2 = d > T.len - 4 ? t1 : turn(e, c), put = ' translate(0 0) scale(' + k + ')';
    T.bed.setAttribute('transform', 'translate(' + b.x + ' ' + b.y + ') rotate(' + t1 + ')' + put); T.cab.setAttribute('transform', 'translate(' + b.x + ' ' + b.y + ') rotate(' + t2 + ')' + put);
    var mi = q * T.miles, leg = T.legs[0], i;
    for (i = 0; i < T.legs.length; i++) if (T.legs[i][0] <= mi) leg = T.legs[i];
    say('road', q >= .998 ? 'Delivered' : q <= .002 ? 'Loaded' : leg[1]); say('state', q >= .998 ? 'Dallas, Texas' : q <= .002 ? 'Grand Rapids, Michigan' : leg[2]); say('mi', Math.round(mi).toLocaleString('en-US'));
    on(T.box, 'dn', q >= .998);
    var under = T.rows[0].getBoundingClientRect(), stacked = under.left < T.box.getBoundingClientRect().right;
    T.stops.forEach(function (s) { if (!stacked || s.tagName !== 'LI') on(s, 'on', mi >= +s.dataset.mi - 1); });
    // on a phone the updates sit under the map, so each one lights as the line reaches it
    T.rows.forEach(function (r, j) {
      var n = T.rows[j + 1], w = stacked && r.getBoundingClientRect(); if (stacked) on(r, 'on', line > w.top + 10);
      if (n) set(r, '--f', clip(stacked ? (line - w.top) / w.height : (mi - r.dataset.mi) / (n.dataset.mi - r.dataset.mi)));
    });
  }

  var Y = null, due = 0;
  function frame() {
    due = 0; var goal = innerHeight * .66, y0 = scrollY, want = y0 + goal;
    // the last screen of a page can't bring its foot up to the line, so the line comes down to meet it
    var left = document.documentElement.scrollHeight - innerHeight - y0; if (left < goal * .5) want += (goal * .5 - left) * .6;
    if (Y === null || Math.abs(want - Y) > innerHeight * 2.5) Y = want; else Y += (want - Y) * .17;
    if (Math.abs(want - Y) < .4) Y = want;
    var line = Y - y0, reads = marks.map(function (k) { return k.e.getBoundingClientRect(); }), z = checks && checks.getBoundingClientRect(), rec = z && innerWidth > 700 && checks.querySelector('table.rec').getBoundingClientRect(), s = stages && stages.getBoundingClientRect(), t = T && T.box.getBoundingClientRect();
    marks.forEach(function (k, i) {
      var b = reads[i], q = b.height ? clip((line - b.top) / b.height) : +(line > b.top); set(k.e, '--q', q); on(k.e, 'on', q >= .5); on(k.e, 'now', q > 0 && q < 1);
      if (k.e.parentNode.classList.contains('zi')) {
        on(k.e, 's1', q > .3); on(k.e, 's2', q > .6); on(k.e, 's3', q > .8); var n = 0;
        k.kids.forEach(function (c) { var hit = q >= +c.style.getPropertyValue('--k'); n += hit; on(c, 'on', hit); });
        if (k.e.classList.contains('i4')) { var u = 0; [.2, .4, .6, .8].forEach(function (a) { u += clip((q - a + .06) / .06); }); set(k.e, '--left', 4 - u < 0 ? 0 : 4 - u); }
      }
    });
    if (open) { var got = 0; sys.forEach(function (e) { got += clip((+e.style.getPropertyValue('--q') - .5) * 4); }); set(open, '--left', 4 - got); }
    if (scan) { var y = line - z.top; if (rec) { scan.style.left = rec.left - z.left + 'px'; scan.style.transform = 'translateY(' + y.toFixed(1) + 'px)'; } on(scan, 'in', !!rec && Y !== want && y > 60 && y < z.height - 150); }
    if (s) {
      var across = getComputedStyle(stages).display === 'grid', p = across ? clip((line - s.top + innerHeight * .1) / (innerHeight * .34)) : clip((line - s.top) / s.height); set(stages, '--p', p);
      [].forEach.call(stages.children, function (c, i, a) { on(c, 'on', p > 0 && p >= i / a.length); });
    }
    if (T) drive(clip((line - t.top - t.height * .08) / (t.height * .86)), line);
    if (Y !== want) ask();
  }
  function ask() { if (!due && m) due = requestAnimationFrame(frame); }
  function head() { var h = document.querySelector('.hd'); if (h) m.style.setProperty('--hs', h.offsetHeight + 'px'); }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', function () { head(); ask(); }); addEventListener('load', ask); head(); frame();
  if (still.addEventListener) still.addEventListener('change', function () { if (!still.matches) return; m.classList.remove('mo'); due = 1; all('*').forEach(function (e) { ['--q', '--p', '--f', '--left'].forEach(function (k) { e.style.removeProperty(k); }); }); if (T) { T.box.querySelector('.tg').remove(); say('road', 'Delivered'); say('state', 'Dallas, Texas'); say('mi', '1,125'); } });
})();
