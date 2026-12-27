/* insights.js: the trend, the cycle and the suggested moves on open-deck-market.html. Plain rules, no libraries, nothing stored or sent.
   tools/make-insights.js uses the rules below to write the chart into the page; in the browser this file only reads months out and picks the season. */
(function () {
  'use strict';
  var MON = 'January February March April May June July August September October November December'.split(' ');
  // One lap of the market, in order. up = the line is rising, over = it is above the year before
  var PHASES = [
    { id: 'firming', name: 'Firming', over: false, up: true, where: 'Below the year before, rising', head: 'Looser than a year ago, but firming up',
      plain: 'Trucks are easier to get than a year ago, for now', line: 'You have a good choice of trucks. Set dates for big loads early to keep it.',
      means: 'Trucks are still easier to find than a year ago, but the easy stretch is ending. Short notice starts to cost you choice.',
      moves: [['Set project dates now', 'Fix the dates and sizes of big jobs before trucks get harder to find.'], ['Add a day of notice', 'Start sending loads a day sooner, before you need to.']] },
    { id: 'tightening', name: 'Tightening', over: true, up: true, where: 'Above the year before, rising', head: 'Tighter than a year ago, and still tightening',
      plain: 'Trucks are harder to get than a year ago', line: 'More notice and a wider pickup window give you more choice.',
      means: 'Trucks usually get harder to find. Loads with short notice or one fixed hour tend to be the first left waiting.',
      moves: [['Book earlier', 'Send the load as soon as the order is firm. Every extra day gives you more trucks to choose from.'], ['Widen the window', 'Two or three days for pickup fits far more trucks than one fixed hour.']] },
    { id: 'easing', name: 'Easing', over: true, up: false, where: 'Above the year before, falling', head: 'Tighter than a year ago, but easing',
      plain: 'Trucks are harder to get than a year ago, but easing', line: 'Your choice of trucks is improving. Keep early notice on wide, tall and heavy loads.',
      means: 'Trucks are usually getting easier to find, though not as easy as a year ago. Wide and heavy loads tend to ease last.',
      moves: [['Look again at repeat freight', 'Plans made at the tightest point may no longer fit. Ask for fresh quotes.'], ['Keep your notice', 'Hold the early booking on wide, tall and heavy loads.']] },
    { id: 'softening', name: 'Softening', over: false, up: false, where: 'Below the year before, falling', head: 'Looser than a year ago, and still loosening',
      plain: 'Trucks are easier to get than a year ago', line: 'You have more choice of trailer and of pickup day.',
      means: 'More trucks are usually looking for freight. Shippers have more choice of trailer and of day.',
      moves: [['Set up steady freight', 'It is a good time to agree on repeat loads for the months ahead.'], ['Ask for the exact trailer', 'With more trucks open, hold out for the deck that fits: step deck, conestoga or RGN.']] }
  ];
  // plain and line (above), when and now (below) are the short words the Market section of the portal shows. make-insights.js hands them over in assets/market-trend.json
  // from = the first day of each season, as month * 100 + day
  var SEASONS = [
    { id: 'winter', from: 108, name: 'January and February', when: 'January and February', now: ['Allow an extra day for snow and ice', 'Keep pickup windows wide', 'Set spring dates and sizes now'], moves: [['Plan spring now', 'Set the dates and sizes for March to May freight while there is time to find the right trailer.'], ['Allow a winter day', 'Snow and ice can shut a region for days. Leave room at both ends.']] },
    { id: 'spring', from: 215, name: 'Spring', when: 'Mid-February to mid-May', now: ['Check Michigan spring weight limits', 'Book ahead as building season starts', 'Send size, weight and tarps up front'], moves: [['Get ahead of the thaw', 'Michigan cuts axle weights on its seasonal roads in spring. Move heavy loads first, or ask about an all-season route.'], ['Say everything up front', 'Size, weight, tarps and how it loads. The wrong truck is slow to replace.']] },
    { id: 'summer', from: 516, name: 'Building season', when: 'Mid-May to October', now: ['Book early for building season', 'Keep a second pickup date ready', 'Leave room for storms on the coast'], moves: [['Keep a second date', 'Building and farm freight move at once, and a storm can pull trucks to the coast.'], ['Load fast', 'A short, sure loading time makes a load easier to cover.']] },
    { id: 'fall', from: 1101, name: 'Before the holidays', when: 'November', now: ['Ship before the holiday weeks', 'Settle tarps before pickup day', 'Ask about December closing dates'], moves: [['Ship before the holidays', 'Job sites and mills close around Christmas. Move what you can before that week.'], ['Say if it needs cover', 'Tarps or a conestoga should be settled before pickup, not at it.']] },
    { id: 'holiday', from: 1201, name: 'Over the holidays', when: 'December to early January', now: ['Confirm holiday hours at both ends', 'Set January pickup dates now', 'Start planning spring freight'], moves: [['Check who is open', 'Job sites and mills close around Christmas and New Year. Confirm both ends before you set a date.'], ['Plan spring now', 'Set the dates and sizes for March to May freight in January.']] }
  ];
  var LEVEL = 0.5, STEADY = 0.3, HOLD = 3;   // closer than LEVEL is "about the same"; a monthly move under STEADY is "steady"; a turn counts after HOLD months

  function month(ym) { return MON[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4); }
  // every reading is an average, so it is named by the three months it covers, never as one month
  function span(ym) { return 'Three months to ' + month(ym); }
  // rows: [['2014-01', 125.2], ...] with no month missing. Gives the calm line: change on the year before, each month averaged with the two before it
  function trend(rows) {
    var yr = rows.map(function (r, i) { return i > 11 ? (r[1] / rows[i - 12][1] - 1) * 100 : null; }), out = [];
    for (var i = 14; i < rows.length; i++) out.push({ m: rows[i][0], v: (yr[i] + yr[i - 1] + yr[i - 2]) / 3 });
    return out;
  }
  function say(t, i) {
    var v = t[i].v, d = i ? v - t[i - 1].v : 0;
    return (Math.abs(v) < LEVEL ? 'about the same as the year before' : v > 0 ? 'above the year before' : 'below the year before') + ', and ' + (Math.abs(d) < STEADY ? 'steady' : d > 0 ? 'rising' : 'falling');
  }
  // the phase of every month. Direction is against three months earlier, and a turn is only called once it has held for HOLD months, then dated from its first
  function phases(t) {
    var up = null, run = 0, ups = [];
    t.forEach(function (p, i) {
      if (i < 3) { ups.push(null); return; }
      var now = p.v > t[i - 3].v;
      if (up === null) up = now;
      if (now === up) run = 0; else if (++run === HOLD) { for (var k = i - HOLD + 1; k < i; k++) ups[k] = now; up = now; run = 0; }
      ups.push(up);
    });
    return t.map(function (p, i) { var u = ups[i]; return u === null ? null : PHASES.filter(function (f) { return f.over === p.v > 0 && f.up === u; })[0]; });
  }
  function now(t) { var f = phases(t), i = f.length - 1; while (i && f[i - 1] === f[f.length - 1]) i--; return { phase: f[f.length - 1], since: t[i].m, last: t[t.length - 1].m }; }
  function season(date) { var n = (date.getMonth() + 1) * 100 + date.getDate(), s = SEASONS[SEASONS.length - 1]; SEASONS.forEach(function (x) { if (n >= x.from) s = x; }); return s; }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { PHASES: PHASES, SEASONS: SEASONS, month: month, span: span, trend: trend, say: say, phases: phases, now: now, season: season }; return; }

  var box = document.getElementById('in'), data = document.getElementById('in-data'); if (!box || !data) return;
  var D = JSON.parse(data.textContent), plot = box.querySelector('.in-plot'), hair = box.querySelector('.in-hair'), dot = box.querySelector('.in-dot'), out = box.querySelector('.in-read'), rest = out.innerHTML, last = D.length - 1, at = last;

  var pick = season(new Date()).id;
  document.querySelectorAll('[data-season]').forEach(function (e) { e.hidden = e.getAttribute('data-season') !== pick; });
  // the figures for a month come out about two weeks after it ends; much later than that, the page stops saying "now"
  var end = D[last][0].split('-'), age = (new Date() - new Date(+end[0], +end[1], 1)) / 864e5;
  if (age > 75) document.querySelectorAll('.in-now').forEach(function (e) { e.textContent = 'Latest'; });

  function show(i) {
    at = Math.max(0, Math.min(last, i));
    var x = at / last * 100 + '%', p = D[at], name = span(p[0]);
    hair.style.left = dot.style.left = x; dot.style.top = p[1] + '%';
    plot.classList.add('on');
    out.textContent = ''; var b = document.createElement('b'); b.textContent = name + ':'; out.appendChild(b); out.appendChild(document.createTextNode(' ' + p[2]));
    plot.setAttribute('aria-valuenow', at); plot.setAttribute('aria-valuetext', name + ': ' + p[2]);
  }
  function hide() { if (document.activeElement === plot && plot.matches(':focus-visible')) return; show(last); plot.classList.remove('on'); out.innerHTML = rest; }
  function point(e) { var r = plot.getBoundingClientRect(); show(Math.round((e.clientX - r.left) / r.width * last)); }
  plot.addEventListener('pointermove', point);
  plot.addEventListener('pointerdown', point);
  plot.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
  plot.addEventListener('focus', function () { if (plot.matches(':focus-visible')) show(at); });
  plot.addEventListener('blur', hide);
  plot.addEventListener('keydown', function (e) {
    var to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, PageDown: at - 12, PageUp: at + 12, Home: 0, End: last }[e.key];
    if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); show(to);
  });
})();
