/* The open deck market report: one drawing kit for three places, so they never disagree.
 *   the Market section of the portal and its sample (portal-market.js), the public page open-deck-market.html (written ahead by tools/make-insights.js, then brought to life here),
 *   and the Monday report, which both of them show.
 * WHAT IT READS   assets/market-data.json (the public figures), assets/market-note.json (short dated facts from the trade, and what comes out next), assets/market-updates.json (the Monday reports).
 * EVERY SENTENCE  about the figures is chosen by a rule below, from the figures. New figures give new sentences. Nothing here is typed in by hand for one month.
 * NEVER           a freight rate. What trucking charges comes in as steps on a picture, so there is no figure to show. faults() keeps rates out of the Monday report too.
 * Guide: tools/PORTAL-MARKET.md. No libraries. Nothing is stored or sent. */
(function (root) {
  'use strict';
  var MON = 'January February March April May June July August September October November December'.split(' '), DAY = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
  var NUM = 'no one two three four five six seven eight nine ten eleven twelve'.split(' '), FRESH = 8, LATE = 4, WEEKLATE = 16, STILL = 0.5, LONG = 24;
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function word(n) { return NUM[n] || String(n); }

  /* ---- months and days, no clock */
  function month(m) { return MON[m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function short(m) { return MON[m.slice(5, 7) - 1].slice(0, 3) + ' ' + (m.length > 7 ? +m.slice(8) + ', ' : '') + m.slice(0, 4); }
  function add(m, n) { var t = +m.slice(0, 4) * 12 + (m.slice(5, 7) - 1) + n; return Math.floor(t / 12) + '-' + ('0' + (t % 12 + 1)).slice(-2); }
  function apart(a, b) { return (b.slice(0, 4) - a.slice(0, 4)) * 12 + (b.slice(5, 7) - a.slice(5, 7)); }
  function real(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return d && d.toISOString().slice(0, 10) === s ? d : null; }
  function dayName(s, year) { var d = real(s); return d ? DAY[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + (year ? ', ' + d.getUTCFullYear() : '') : ''; }
  function date(s) { return dayName(s, true).replace(/^\w+, /, ''); }
  function age(s, today) { return Math.round((real(today) - real(s)) / 864e5); }

  /* ---- one series, whole or up to a month. A posted report keeps the month it was written on */
  function line(D, k, through) {
    var s = D.series[k], week = s.every === 'week', t = +real(week ? s.from : s.from + '-01'), m = s.v.map(function (x, i) { return week ? new Date(t + i * 6048e5).toISOString().slice(0, 10) : add(s.from, i); }), v = s.v, n = v.length, hi = s.hi, lo = s.lo;
    if (through && m[n - 1] > through) {
      while (n > 1 && m[n - 1] > through) n--;
      m = m.slice(0, n); v = v.slice(0, n); hi = lo = null;
      for (var i = n - 2; i >= 0; i--) { if (hi === null && v[i] >= v[n - 1]) hi = m[i]; if (lo === null && v[i] <= v[n - 1]) lo = m[i]; }
      if (hi === null) hi = m[0]; if (lo === null) lo = m[0];
    }
    return { k: k, name: s.name, week: week, m: m, v: v, n: v.length - 1, last: m[v.length - 1], hi: hi, lo: lo, starts: s.starts };
  }
  function year(s, i) { if (i === undefined) i = s.n; var b = s.v[i - (s.week ? 52 : 12)]; return b === undefined ? null : (s.v[i] / b - 1) * 100; }
  function pct(p) { return Math.abs(p).toFixed(1) + '%'; }
  function signed(p) { return (p < -0.05 ? '\u2212' : p > 0.05 ? '+' : '') + pct(p); }
  function moved(p) { return Math.abs(p) < STILL ? 'level with a year ago' : (p > 0 ? 'up ' : 'down ') + pct(p) + ' on the year'; }
  /* "the highest since August 2008", or nothing when that is less than two years back */
  function record(s, high, low) {
    if (s.hi === '') return high + ' since the series began in ' + s.starts.slice(0, 4); if (s.lo === '') return low + ' since the series began in ' + s.starts.slice(0, 4);
    if (apart(s.hi, s.last) >= LONG) return high + ' since ' + month(s.hi); if (apart(s.lo, s.last) >= LONG) return low + ' since ' + month(s.lo); return '';
  }
  function sinceYear(s, up) { var x = up ? s.hi : s.lo; return x === '' ? 'on record' : apart(x, s.last) >= LONG ? 'since ' + x.slice(0, 4) : ''; }
  function beat(s) { var c = 0; for (var i = s.n - 23; i <= s.n; i++) if (year(s, i) > 0) c++; return c; }
  function run(s, step) { var up = s.v[s.n] > s.v[s.n - step], c = 0, i = s.n; while (i - step >= 0 && (s.v[i] > s.v[i - step]) === up && s.v[i] !== s.v[i - step]) { c++; i--; } return { up: up, n: c }; }

  /* ---- a figure as a reader says it */
  var SAY = {
    orders: function (v) { return '$' + (v / 1000).toFixed(1) + (v ? 'B' : ''); }, nonres: function (v) { return '$' + (v / 1e6).toFixed(2) + 'T'; }, plants: function (v) { return '$' + Math.round(v / 1000) + 'B'; }, highway: function (v) { return '$' + Math.round(v / 1000) + 'B'; },
    jobs: function (v) { return comma(Math.round(v * 1000)); }, starts: function (v) { return (v / 1000).toFixed(2) + 'M'; }, sales: function (v) { return comma(Math.round(v * 1000)); }, diesel: function (v) { return '$' + v.toFixed(2); }, stock: function (v) { return v.toFixed(2); }
  };
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+$)/g, ','); }
  function long(k, v) { return SAY[k](v).replace(/B$/, ' billion').replace(/T$/, ' trillion').replace(/M$/, ' million'); }

  /* A file nobody has refreshed. Each agency has its own delay, so a series is behind once it is more than one month older than it was on the day the file was read. Then every sentence names its month and is in the past tense */
  function behind(D, last, today) { return !!today && apart(last, today) > Math.min(LATE, apart(last, D.read) + 1); }
  var WAS = { steel: 'Steel output was', orders: 'Machinery orders were', heavy: 'Output of farm, building and mining machines was', nonres: 'Nonresidential building was', plants: 'Factory building was', wood: 'Lumber and wood output was', starts: 'Housing starts were', stock: 'Business inventories were', jobs: 'Specialized trucking jobs were', tonnage: 'Truck tonnage was', sales: 'Heavy truck sales were' };
  function was(s) { var p = year(s); return WAS[s.k] + (Math.abs(p) < STILL ? ' level with' : ' ' + pct(p) + (p > 0 ? ' above' : ' below')) + ' the year before in ' + month(s.last) + '.'; }

  /* ================================================================ what the figures say */
  function lead(D, today) {
    var s = line(D, 'steel'), j = line(D, 'jobs'), a = year(s), b = year(j), hi = sinceYear(s, true), lo = sinceYear(j, false), old = behind(D, s.last, today) || behind(D, j.last, today), most = record(s, 'the highest', 'the lowest'), less = Math.round((j.v[j.n - 12] - j.v[j.n]) * 1000), up = a > STILL, down = b < -STILL;
    if (old) return { old: true, head: 'Steel output in ' + month(s.last) + ' was ' + (most || (Math.abs(a) < STILL ? 'level with' : pct(a) + (up ? ' above' : ' below')) + ' the year before') + '.', sub: (most ? 'It stood ' + (Math.abs(a) < STILL ? 'level with' : pct(a) + (up ? ' above' : ' below')) + ' the year before. ' : '') + 'Specialized trucking, flatbed included, had ' + SAY.jobs(j.v[j.n]) + ' people in ' + month(j.last) + ', ' + (Math.abs(less) < 500 ? 'about as many as' : comma(Math.abs(less)) + (less > 0 ? ' fewer' : ' more') + ' than') + ' the year before.', take: '' };
    return {
      head: up && hi && down && lo ? 'The most steel ' + hi + '. The fewest people in specialized trucking ' + lo + '.' :
        (up ? 'Steel mills are busier than a year ago' : a < -STILL ? 'Steel mills are slower than a year ago' : 'Steel mills are level with a year ago') + (up === down ? ', and ' : ', while ') + 'specialized trucking has ' + (down ? 'fewer people' : b > STILL ? 'more people' : 'about as many people') + '.',
      sub: 'Iron and steel output is ' + moved(a) + '. Specialized trucking, flatbed included, has ' + (Math.abs(less) < 500 ? 'about as many people as' : comma(Math.abs(less)) + (less > 0 ? ' fewer' : ' more') + ' people than') + ' a year ago.',
      take: 'Your freight is up against ' + (up ? 'more steel than' : a < -STILL ? 'less steel than' : 'about as much steel as') + ' a year ago, ' + (up && b > STILL || a < -STILL && down ? 'but with ' : 'with ') + (down ? 'fewer' : b > STILL ? 'more' : 'about as many') + ' people in specialized trucking to move it.'
    };
  }
  /* What trucking charges against a year before: which side of level it is on, and since when */
  function priceNow(D) { var s = D.price.steps, k = s.length - 1, side = Math.sign(s[k]); while (k && Math.sign(s[k - 1]) === side) k--; return { side: side, since: add(D.price.from, k) }; }
  /* "Eight weeks in a row" is only said while the newest week is new. Without a day to go by, it is not said */
  function thisWeek(s, today) { return !!today && age(s.last, today) <= WEEKLATE; }
  function stale(D, today) { return !!lead(D, today).old || !thisWeek(line(D, 'diesel'), today); }
  /* The figures up top. Same six, same order, every month */
  function tiles(D, today) {
    function t(k, name, big, unit, note) { var s = line(D, k), p = year(s); return { k: k, name: name, big: big || SAY[k](s.v[s.n]), unit: unit, move: big ? '' : signed(p), dir: p, note: note, when: short(s.last), s: s }; }
    var st = line(D, 'steel'), d = line(D, 'diesel'), r = run(d, 1), j = line(D, 'jobs');
    return [
      t('steel', 'Steel output', signed(year(st)), 'on the year', cap(record(st, 'highest', 'lowest') || 'Iron and steel, all US mills')),
      t('orders', 'Machinery orders', '', 'a month', moreRuns(D, 'orders')),
      t('jobs', 'Specialized trucking', '', 'people', cap(record(j, 'most', 'fewest') || 'Flatbed included')),
      t('diesel', 'Diesel', '', 'a gallon', !thisWeek(d, today) ? 'US average that week' : r.n > 1 ? (r.up ? 'Up ' : 'Down ') + word(r.n) + ' weeks in a row' : r.up ? 'Up on the week' : 'Down on the week'),
      t('nonres', 'Nonresidential', '', 'building, a year', cap(record(line(D, 'nonres'), 'highest', 'lowest') || 'Annual pace')),
      t('sales', 'New heavy trucks', '', 'a year', 'Every kind, not only for open decks')
    ];
  }
  function moreRuns(D, k) { var r = run(line(D, k), 12); return r.n > 2 ? (r.up ? 'Above' : 'Below') + ' the year before ' + r.n + ' months running' : r.up ? 'Above the year before' : 'Below the year before'; }

  /* ================================================================ the charts
   * chart(D, id, o) gives: title (the finding), sub (what is drawn), text, m (months), lines [{ name, v, c, end, say }], and how to read a month.
   * o: years, through (stop at this month), title, text */
  var BOARD = [['orders', 'Machinery orders'], ['steel', 'Iron and steel output'], ['machinery', 'Machinery output'], ['heavy', 'Farm, building, mining machines'], ['nonres', 'Nonresidential building'], ['highway', 'Highway building'], ['wood', 'Lumber and wood products'], ['starts', 'Housing starts'], ['plants', 'Factory building']];
  function tail(s, years) { var k = Math.max(0, s.n - years * (s.week ? 52 : 12)); return { m: s.m.slice(k), v: s.v.slice(k) }; }
  /* two or more series on one ground: each is 100 in the first month they share, and the picture stops where the longest one does */
  function indexed(D, list, years, through) {
    var S = list.map(function (x) { return line(D, x[0], through); }), last = S.reduce(function (a, s) { return s.last > a ? s.last : a; }, ''), first = add(last, -years * 12), m = []; S.forEach(function (s) { if (s.m[0] > first) first = s.m[0]; });
    for (var x = first; x <= last; x = add(x, 1)) m.push(x);
    return { base: first, m: m, lines: list.map(function (l, i) { var s = S[i], o = apart(s.m[0], first), v = m.map(function (_, k) { var y = s.v[o + k]; return y === undefined ? null : y / s.v[o] * 100; }), e = s.v[s.n] / s.v[o] * 100 - 100; return { name: l[1], v: v, c: l[2], end: (e < -0.5 ? '\u2212' : e > 0.5 ? '+' : '') + Math.abs(Math.round(e)) + '%', say: function (y) { return y.toFixed(1); } }; }) };
  }
  function one(D, k, name, years, through, o) {
    var s = line(D, k, through), t = tail(s, years); return { m: t.m, lines: [{ name: name, v: t.v, c: 'a', end: (o && o.end || SAY[k] || function (y) { return y.toFixed(1); })(s.v[s.n]), say: o && o.say || SAY[k] || function (y) { return y.toFixed(1); } }] };
  }
  var CHART = {
    gap: function (D, o) {
      var y = o.years || 5, r = indexed(D, [['steel', 'Steel output', 'a'], ['jobs', 'Specialized trucking jobs', 'b']], y, o.through), S = ['steel', 'jobs'].map(function (k) { var s = line(D, k, o.through), p = year(s); return { p: Math.round(s.v[s.n] / s.v[apart(s.m[0], r.base)] * 100 - 100), now: Math.abs(p) < STILL ? 0 : p > 0 ? 1 : -1 }; }), a = S[0], b = S[1];
      function since(x, down) { return (x.p ? (x.p > 0 ? 'up ' : 'down ') + Math.abs(x.p) + '%' : 'level') + (x.now && x.now !== Math.sign(x.p) ? (x.p ? ' and ' : ' and now ') + (x.now > 0 ? 'growing' : down) : ''); }
      r.fill = true; r.ranges = [3, 5, 10, 20]; r.sub = 'Both set to 100 in ' + month(r.base);
      /* "is climbing" is about now, so it goes by the change on the year, as the headline of the page does. When the years on the picture went the other way, both are said */
      r.title = !a.now || !b.now || a.now !== Math.sign(a.p) || b.now !== Math.sign(b.p) ? 'Steel output is ' + since(a, 'falling') + ' since ' + r.base.slice(0, 4) + '. Specialized trucking is ' + since(b, 'shrinking') + '.' :
        a.now > 0 ? (b.now < 0 ? 'Steel output is climbing while specialized trucking shrinks' : 'Steel output and specialized trucking are both growing') : b.now < 0 ? 'Steel output and specialized trucking are both shrinking' : 'Specialized trucking is growing while steel output slips';
      r.text = 'Coil, plate and beams ride on open decks. Specialized trucking counts flatbed and heavy haul, and also tank, refrigerated and household moving.'; return r;
    },
    steel: function (D, o) {
      var s = line(D, 'steel', o.through), r = one(D, 'steel', 'Iron and steel output', o.years || 20, o.through), rec = record(s, 'the highest', 'the lowest'); r.ranges = [3, 5, 10, 20]; r.sub = 'Index, 2022 = 100'; r.lines[0].end = signed(year(s));
      r.title = 'Steel output is ' + (rec || moved(year(s))); r.text = 'Mills made ' + pct(year(s)) + (year(s) < 0 ? ' less' : ' more') + ' iron and steel in ' + month(s.last) + ' than a year earlier. Output has beaten the year before in ' + beat(s) + ' of the last 24 months.'; return r;
    },
    orders: function (D, o) {
      var s = line(D, 'orders', o.through), h = line(D, 'heavy', o.through), r = one(D, 'orders', 'New orders', o.years || 5, o.through), x = run(s, 12); r.sub = 'Billion dollars a month, not adjusted for inflation';
      r.title = 'Machinery orders ' + (x.n > 2 ? 'have ' + (x.up ? 'beaten' : 'trailed') + ' the year before for ' + x.n + ' months running' : 'are ' + moved(year(s)));
      r.text = 'Factories booked ' + long('orders', s.v[s.n]) + ' of new machinery in ' + month(s.last) + ', ' + moved(year(s)) + '. Output of farm, construction and mining machines is ' + moved(year(h)) + '. Orders come before shipments.'; return r;
    },
    building: function (D, o) {
      var a = line(D, 'nonres', o.through), b = line(D, 'plants', o.through), h = line(D, 'highway', o.through), r = indexed(D, [['nonres', 'All nonresidential', 'a'], ['plants', 'Factories', 'b']], o.years || 3, o.through), rec = a.hi === ''; r.sub = 'Spending, both set to 100 in ' + month(r.base) + ', not adjusted for inflation';
      r.title = 'Nonresidential building is ' + (rec ? 'at a record in dollars' : moved(year(a))) + (year(b) < -STILL ? ', while factory work falls' : year(b) > STILL ? ', and factory work is growing too' : '');
      r.text = 'Spending runs at ' + long('nonres', a.v[a.n]) + ' a year, ' + moved(year(a)) + '. Highway work is ' + moved(year(h)) + '. Factory building is ' + moved(year(b)) + '. The work takes beams, precast, rebar and equipment.'; return r;
    },
    homes: function (D, o) {
      var a = line(D, 'wood', o.through), b = line(D, 'starts', o.through), r = indexed(D, [['wood', 'Lumber and wood output', 'a'], ['starts', 'Housing starts', 'b']], o.years || 5, o.through), x = year(a), y = year(b); r.sub = 'Both set to 100 in ' + month(r.base);
      r.title = y < -STILL && x > -STILL ? 'Housing is the soft spot, and lumber is holding' : y > STILL && x > STILL ? 'Housing and lumber are both growing' : y < -STILL ? 'Housing and lumber are both slower' : 'Housing starts are ' + moved(y);
      r.text = 'Builders started homes at a pace of ' + long('starts', b.v[b.n]) + ' a year in ' + month(b.last) + ', ' + moved(y) + '. Lumber and wood output is ' + (y < -STILL && x > STILL ? 'still ' : '') + moved(x) + '.'; return r;
    },
    stock: function (D, o) {
      var s = line(D, 'stock', o.through), r = one(D, 'stock', 'Months of stock', o.years || 5, o.through), b = s.v[s.n - 12]; r.sub = 'Business inventories, in months of sales';
      r.title = s.v[s.n] < b ? 'Shelves are thinner than a year ago' : s.v[s.n] > b ? 'Shelves are fuller than a year ago' : 'Shelves are as full as a year ago';
      r.text = 'US businesses hold ' + s.v[s.n].toFixed(2) + ' months of sales in stock, against ' + b.toFixed(2) + ' a year ago.'; return r;
    },
    price: function (D, o) {
      var P = D.price, w = priceNow(D), n = P.steps.length - 1, k = Math.max(0, n - (o.years || 10) * 12), m = P.steps.map(function (_, i) { return add(P.from, i); }), side = function (h) { return h > 0 ? 'Higher' : h < 0 ? 'Lower' : 'About the same'; };
      return { m: m.slice(k), heights: true, sub: 'Against the same months a year before. Farther from the line is a bigger change.', lines: [{ name: 'Against a year before', v: P.steps.slice(k), c: 'a', end: w.side ? side(w.side) : 'Level', say: side }],
        title: 'Specialized trucking charges ' + (w.side > 0 ? 'more than' : w.side < 0 ? 'less than' : 'about the same as') + ' a year ago', text: (w.side ? 'It has been ' + (w.side > 0 ? 'above' : 'below') + ' the year before since ' + month(w.since) + '. ' : '') + 'This is long-distance trucking on special equipment: flatbed, heavy haul, tank and refrigerated.' };
    },
    jobs: function (D, o) {
      var s = line(D, 'jobs', o.through), r = one(D, 'jobs', 'People', o.years || 10, o.through), rec = record(s, 'the most people', 'the fewest people'); r.lines[0].end = Math.round(s.v[s.n]) + 'K'; r.sub = 'Employees, thousands'; r.lines[0].tick = function (y) { return String(Math.round(y)); };
      r.title = 'Specialized trucking has ' + (rec || (year(s) < 0 ? 'fewer' : 'more') + ' people than a year ago');
      r.text = comma(Math.round(s.v[s.n] * 1000)) + ' people worked in specialized trucking in ' + month(s.last) + ', ' + moved(year(s)) + '. Flatbed and heavy haul are counted here, and so are tank, refrigerated and household moving.'; return r;
    },
    tonnage: function (D, o) {
      var s = line(D, 'tonnage', o.through), Y = o.years || 5, r = one(D, 'tonnage', 'Truck tonnage', Y, o.through), y = year(s), v = r.lines[0].v, hi = Math.max.apply(0, v), lo = Math.min.apply(0, v), now = s.v[s.n], at = function (x) { return month(r.m[v.lastIndexOf(x)]); }; r.sub = 'Tonnage index, all trailer types, ' + month(s.last); r.lines[0].end = signed(y);
      r.title = 'Truck tonnage is ' + moved(y); r.text = 'Trucks carried ' + (Math.abs(y) < STILL ? 'about as much' : pct(y) + (y > 0 ? ' more' : ' less')) + ' by weight in ' + month(s.last) + (Math.abs(y) < STILL ? ' as' : ' than') + ' a year earlier. ' + (now === hi ? 'That is the most in ' + word(Y) + ' years.' : now === lo ? 'That is the least in ' + word(Y) + ' years.' : 'It stands ' + pct((now / lo - 1) * 100) + ' above its ' + word(Y) + ' year low, set in ' + at(lo) + ', and ' + pct((now / hi - 1) * 100) + ' below its high of ' + at(hi) + '.'); return r;
    },
    trucks: function (D, o) {
      var s = line(D, 'sales', o.through), r = one(D, 'sales', 'Heavy trucks sold', o.years || 5, o.through), y = year(s); r.sub = 'Annual pace, thousands'; r.lines[0].end = Math.round(s.v[s.n]) + 'K'; r.lines[0].tick = function (v) { return String(Math.round(v)); };
      r.title = y > 10 ? 'Fleets are buying trucks again' : y < -10 ? 'Fleets are holding off on new trucks' : 'New truck sales are ' + moved(y); r.text = 'Heavy trucks sold at a pace of ' + comma(Math.round(s.v[s.n] * 1000)) + ' a year in ' + month(s.last) + ', ' + moved(y) + '. ' + 'Every kind of heavy truck is counted.'; return r;
    },
    diesel: function (D, o) {
      var s = line(D, 'diesel', o.through), k = s.n - 52, r = run(s, 1), y = year(s), say = SAY.diesel; r = { x: r };
      return { m: s.m.slice(k), week: true, sub: 'US average, dollars a gallon', lines: [{ name: 'This year', v: s.v.slice(k), c: 'a', end: say(s.v[s.n]), say: say }, { name: 'A year before', v: s.v.slice(k - 52, k + 1), c: 'b', end: say(s.v[k]), say: say }],
        title: !thisWeek(s, o.today) ? 'Diesel was ' + say(s.v[s.n]) + ' a gallon on ' + date(s.last) : r.x.n > 2 ? 'Diesel has ' + (r.x.up ? 'climbed' : 'fallen') + ' ' + word(r.x.n) + ' weeks in a row' : 'Diesel is ' + moved(y), text: (thisWeek(s, o.today) ? 'The US average was ' + say(s.v[s.n]) + ' a gallon on ' + date(s.last).replace(/, \d+$/, '') + '. That is ' : 'Diesel was ') + pct(y) + (y < 0 ? ' below' : ' above') + ' a year earlier.' };
    },
    board: function (D, o) {
      var rows = BOARD.map(function (b) { var s = line(D, b[0], o.through); return { k: b[0], name: b[1], s: s, y: year(s) }; }).sort(function (a, b) { return b.y - a.y; }), last = rows.reduce(function (a, r) { return r.s.last > a ? r.s.last : a; }, ''), m = [], up = rows.filter(function (r) { return r.y > 0; }).length; for (var i = -23; i <= 0; i++) m.push(add(last, i));
      rows.forEach(function (r) { r.v = m.map(function (x) { var i = r.s.m.indexOf(x); return i < 0 ? null : year(r.s, i); }); });
      return { board: true, m: m, rows: rows, sub: 'Each month against the same month a year before. Orange is up, white is down, brighter is more.', title: cap(word(up)) + ' of ' + word(rows.length) + ' readings behind open deck freight are above a year ago', text: '' };
    },
    pair: function (D, o) { return { pair: true, m: [], rows: o.rows, sub: o.sub || '', title: o.title, text: o.text || '' }; }
  };
  var NAME = { gap: 'Steel output and specialized trucking', board: 'Nine readings behind open deck freight', steel: 'Steel output', orders: 'Machinery orders', building: 'Nonresidential building', homes: 'Housing and lumber', stock: 'Business inventories', price: 'What specialized trucking charges', jobs: 'Specialized trucking jobs', tonnage: 'Truck tonnage', trucks: 'New heavy trucks' };
  function chart(D, id, o) { o = o || {}; var c = CHART[id](D, o); c.id = id; c.o = o;
    if (NAME[id] && !o.through && behind(D, c.m[c.m.length - 1], o.today)) {
      c.title = NAME[id] + ' through ' + month(c.m[c.m.length - 1]);
      c.text = id === 'board' ? '' : id === 'price' ? 'Specialized trucking charged ' + { '1': 'more than', '-1': 'less than', '0': 'about the same as' }[priceNow(D).side] + ' the year before in ' + month(c.m[c.m.length - 1]) + '.' : USES[id].slice(0, 2).map(function (k) { return was(line(D, k)); }).join(' ');
    }
    if (o.title) c.title = o.title; if (o.text !== undefined) c.text = o.text; return c; }

  /* ---- drawing. Every picture is 1000 by 100, stretched to its box; the words are real text laid over it */
  function scale(c) {
    if (c.heights) { var top = Math.max.apply(0, c.lines[0].v.concat(1)) + 6, low = Math.min.apply(0, c.lines[0].v.concat(-1)) - 6; return { y: function (h) { return +((top - h) / (top - low) * 100).toFixed(2); }, ticks: [] }; }
    var all = [].concat.apply([], c.lines.map(function (l) { return l.v.filter(function (v) { return v !== null; }); })), lo = Math.min.apply(0, all), hi = Math.max.apply(0, all), pad = (hi - lo || 1) * 0.1, a = lo - pad, b = hi + pad, raw = (b - a) / 3.2, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), q = raw / p, st = (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p, t = [];
    for (var x = Math.ceil(a / st) * st; x <= b; x += st) t.push(+x.toFixed(6));
    return { y: function (v) { return +((b - v) / (b - a) * 100).toFixed(2); }, ticks: t, step: st };
  }
  function path(v, y, n) { var d = '', on = false; v.forEach(function (x, i) { if (x === null) { on = false; return; } d += (on ? 'L' : 'M') + (i / n * 1000).toFixed(1) + ' ' + y(x); on = true; }); return d; }
  function tickText(c, v, st) { var k = c.lines[0], id = c.id; if (k.tick) return k.tick(v); if (id === 'orders') return '$' + Math.round(v / 1000) + 'B'; if (id === 'diesel') return '$' + v.toFixed(st < 1 ? 1 : 0) + (st < 1 ? '0' : ''); return st < 1 ? v.toFixed(st < .1 ? 2 : 1) : String(Math.round(v)); }
  function uid() { return 'mr' + (uid.n = (uid.n || 0) + 1); }
  function plot(c) {
    if (c.pair) return pairs(c); if (c.board) return board(c);
    var n = c.m.length - 1, S = scale(c), y = S.y, u = uid(), svg = '', html = '', L = c.lines, wide = 0;
    var years = c.m.map(function (m, i) { return [m, i]; }), step = c.week ? 0 : n > 150 ? 5 : n > 80 ? 2 : 1, marks = c.week ? years.filter(function (p, i) { return i && p[0].slice(5, 7) !== c.m[i - 1].slice(5, 7) && p[0].slice(5, 7) % 3 === 1; }).map(function (p) { return [p[1], MON[p[0].slice(5, 7) - 1].slice(0, 3)]; }) : years.filter(function (p) { return /-01$/.test(p[0]) && p[0].slice(0, 4) % step === 0; }).map(function (p) { return [p[1], '\u2019' + p[0].slice(2, 4)]; });
    svg += '<path class="v" d="' + marks.map(function (p) { return 'M' + (p[0] / n * 1000).toFixed(1) + ' 0V100'; }).join('') + '"/>' + S.ticks.filter(function (t) { return y(t) > 3 && y(t) < 97; }).map(function (t) { var w = tickText(c, t, S.step); wide = Math.max(wide, w.length); html += '<span class="mr-t" style="top:' + y(t) + '%">' + w + '</span>'; return '<path class="g" d="M0 ' + y(t) + 'H1000"/>'; }).join('');
    if (c.heights) {
      var mid = y(0), d = L[0].v.reduce(function (a, v, i) { return a + (i ? 'H' + ((i - .5) / n * 1000).toFixed(1) + 'V' : 'M0 ') + y(v); }, '') + 'H1000', f = d + 'L1000 ' + mid + 'L0 ' + mid + 'Z', half = function (k, a, b) { return '<clipPath id="' + u + k + '"><path d="M0 ' + a + 'H1000V' + b + 'H0Z"/></clipPath><g class="' + k + '" clip-path="url(#' + u + k + ')"><path class="f" d="' + f + '"/><path class="l" d="' + d + '"/></g>'; };
      svg += half('a', -5, mid) + half('b', mid, 105) + '<path class="z" d="M0 ' + mid + 'H1000"/>'; html += '<span class="mr-side">Higher than a year before</span><span class="mr-side lo">Lower</span>';
    } else {
      if (c.fill) { var k = 0; while (k <= n && L[0].v[k] !== null && L[1].v[k] !== null) k++; svg += '<path class="f a" d="' + path(L[0].v.slice(0, k), y, n) + L[1].v.slice(0, k).map(function (v, i) { return 'L' + (i / n * 1000).toFixed(1) + ' ' + y(v); }).reverse().join('') + 'Z"/>'; }
      L.slice().reverse().forEach(function (l) { svg += '<path class="l ' + l.c + '" d="' + path(l.v, y, n) + '"/>'; });
    }
    /* the newest point of each line, named at its end; two that would touch are pushed apart */
    var ends = L.map(function (l) { var i = n; while (l.v[i] === null) i--; return { c: l.c, x: i / n * 100, y: y(l.v[i]), t: l.end }; }), o = ends.slice().sort(function (a, b) { return a.y - b.y; }); o.forEach(function (e) { e.at = Math.min(94, Math.max(5, e.y)); }); if (o[1] && o[1].at - o[0].at < 13) { var m2 = (o[0].at + o[1].at) / 2; m2 = Math.min(88, Math.max(12, m2)); o[0].at = m2 - 6.5; o[1].at = m2 + 6.5; }
    ends.forEach(function (e) { html += '<i class="mr-dot ' + e.c + '" style="left:' + e.x.toFixed(2) + '%;top:' + e.y + '%"></i><b class="mr-end ' + e.c + '" style="top:' + e.at.toFixed(1) + '%">' + esc(e.t) + '</b>'; });
    /* the scale stands left of the plot and the newest figure right of it, each in a margin as wide as its longest word: no line crosses a number */
    var room = ' style="margin-left:' + (wide ? (wide * .52 + .6).toFixed(2) : 0) + 'rem;margin-right:' + (Math.max.apply(0, L.map(function (l) { return l.end.length; })) * (c.id === 'gap' ? .82 : .74) + 1).toFixed(2) + 'rem"';
    return '<p class="mr-read" aria-hidden="true">' + readout(c, n, true) + '</p><div class="mr-plot"' + room + ' role="slider" tabindex="0" aria-orientation="horizontal" aria-label="' + esc(c.title + '. ' + c.sub) + '" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + n + '" aria-valuetext="' + esc(aloud(c, n)) + '"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">' + svg + '</svg>' + html + '<i class="mr-hair"></i></div><div class="mr-x"' + room + ' aria-hidden="true">' + marks.map(function (p) { return '<span style="left:' + (p[0] / n * 100).toFixed(2) + '%">' + p[1] + '</span>'; }).join('') + '</div>';
  }
  /* rest: nobody is reading a month, so each line shows its own newest one */
  function readout(c, i, rest) {
    return '<b>' + short(c.m[i]) + '</b>' + (c.board ? '' : c.lines.map(function (l) {
      var k = i; if (rest) while (l.v[k] === null) k--; return '<span class="' + l.c + '"><i></i>' + (c.lines.length > 1 ? esc(l.name) + ' ' : '') + '<b>' + (l.v[k] === null ? 'not out yet' : esc(l.say(l.v[k])) + (k < i ? ', ' + short(c.m[k]).slice(0, 3) : '')) + '</b></span>'; }).join(''));
  }
  function aloud(c, i) { var m = c.week ? date(c.m[i]) : month(c.m[i]); return m + ': ' + (c.board ? c.rows.map(function (r) { return r.name + ' ' + (r.v[i] === null ? 'not out yet' : moved(r.v[i])); }) : c.lines.map(function (l) { return l.name + ' ' + (l.v[i] === null ? 'not out yet' : l.say(l.v[i])); })).join(', '); }
  function board(c) {
    var n = c.m.length, MAX = 16;
    return '<p class="mr-read" aria-hidden="true">' + readout(c, n - 1) + '</p><div class="mr-board"><ul>' + c.rows.map(function (r) {
      return '<li><span class="mr-bn">' + esc(r.name) + '</span><b class="mr-bv' + (r.y < 0 ? ' dn' : '') + '">' + signed(r.y) + '</b><svg viewBox="0 0 ' + n * 10 + ' 100" preserveAspectRatio="none" aria-hidden="true"><path class="z" d="M0 50H' + n * 10 + '"/>' + r.v.map(function (v, i) { if (v === null) return ''; return '<rect data-i="' + i + '" class="' + (v > 0 ? 'a' : 'b') + (i === n - 1 || r.v[i + 1] === null ? ' on' : '') + '" x="' + (i * 10 + .6) + '" y="' + (v > 0 ? 0 : 54) + '" width="8.8" height="46" style="opacity:' + (0.16 + Math.min(MAX, Math.abs(v)) / MAX * 0.84).toFixed(2) + '"/>'; }).join('') + '</svg></li>'; }).join('') +
      '</ul><div class="mr-plot mr-over" role="slider" tabindex="0" aria-orientation="horizontal" aria-label="' + esc(c.title + '. ' + c.sub) + '" aria-valuemin="0" aria-valuemax="' + (n - 1) + '" aria-valuenow="' + (n - 1) + '" aria-valuetext="' + esc(aloud(c, n - 1)) + '"><i class="mr-hair"></i></div></div><div class="mr-x mr-bx" aria-hidden="true"><span class="s" style="left:0">' + short(c.m[0]) + '</span><span class="e" style="left:100%">' + short(c.m[n - 1]) + '</span></div>';
  }
  /* two or three stated figures as bars left and right of zero */
  function pairs(c) {
    var max = Math.max.apply(0, c.rows.map(function (r) { return Math.abs(r[1]); }));
    return '<ul class="mr-pair">' + c.rows.map(function (r) { var w = Math.abs(r[1]) / max * 50; return '<li class="' + (r[1] < 0 ? 'dn' : 'up') + '"><span>' + esc(r[0]) + '</span><b>' + signed(r[1]) + '</b><i><u style="width:' + w.toFixed(1) + '%"></u></i></li>'; }).join('') + '</ul>';
  }
  function fig(D, id, o, cls) {
    var c = chart(D, id, o), a = c.o.years; return '<figure class="mr-fig ' + (cls || '') + '" data-mr="' + id + '" data-o="' + esc(JSON.stringify(c.o)) + '"><figcaption><h3>' + esc(c.title) + '</h3><p class="mr-sub"><span>' + esc(c.sub) + '</span></p></figcaption>' +
      (c.ranges && !(o && o.through) ? '<div class="mr-range" role="group" aria-label="Years shown">' + c.ranges.map(function (y) { return '<button type="button" data-y="' + y + '" aria-pressed="' + (y === (a || (id === 'steel' ? 20 : 5))) + '" aria-label="' + y + ' years">' + y + 'Y</button>'; }).join('') + '</div>' : '') +
      '<div class="mr-draw">' + plot(c) + '</div>' + (c.text ? '<p class="mr-text">' + esc(c.text) + '</p>' : '') + '</figure>';
  }
  function spark(s) { var v = s.v.slice(-(s.week ? 53 : 37)), lo = Math.min.apply(0, v), hi = Math.max.apply(0, v), n = v.length - 1; function y(x) { return +(94 - (x - lo) / (hi - lo || 1) * 88).toFixed(1); } return '<span class="mr-spark" aria-hidden="true"><svg viewBox="0 0 1000 100" preserveAspectRatio="none"><path d="' + path(v, y, n) + '"/></svg><i style="top:' + y(v[n]) + '%"></i></span>'; }
  function arrow(p) { return '<i class="mr-ar" aria-hidden="true">' + (p > 0.05 ? '\u25B2' : p < -0.05 ? '\u25BC' : '\u25A0') + '</i>'; }
  function tilesHtml(D, today) {
    return '<ul class="mr-tiles" aria-label="Key readings">' + tiles(D, today).map(function (t) { return '<li><p class="mr-tn">' + esc(t.name) + ' <small>' + esc(t.unit) + '</small></p><p class="mr-tb">' + esc(t.big) + '</p>' + spark(t.s) + (t.move ? '<p class="mr-tm">' + arrow(t.dir) + '<b>' + pct(t.dir) + '</b> on the year</p>' : '') + '<p class="mr-tm2">' + esc(t.note) + '</p>' + '<p class="mr-tw">' + esc(t.when) + '</p></li>'; }).join('') + '</ul>';
  }

  /* ================================================================ the trade's own facts, and what comes out next (market-note.json) */
  function wire(note, today) {
    var W = note && note.wire; if (!W || !real(W.until) || today > W.until || !Array.isArray(W.facts)) return '';
    return '<section class="mr-sec mr-wire" data-until="' + esc(W.until) + '" aria-labelledby="mr-wire-h"><h2 id="mr-wire-h">' + esc(W.title) + '</h2><p class="mr-by">' + esc(W.by) + '</p><ul>' + W.facts.map(function (f) { return '<li><b>' + esc(f.big) + '</b><span>' + esc(f.text) + '</span></li>'; }).join('') + '</ul></section>';
  }
  function nextUp(note, today) {
    var L = (note && note.next || []).filter(function (x) { return real(x.date) && x.date >= today; }).slice(0, 5); if (!L.length) return '';
    return '<section class="mr-sec mr-next" aria-labelledby="mr-next-h"><h2 id="mr-next-h">What lands next</h2><ol>' + L.map(function (x) { return '<li><time datetime="' + x.date + '">' + short(x.date).replace(/, \d+$/, '') + '</time><b>' + esc(x.name) + '</b><span>' + esc(x.text) + '</span></li>'; }).join('') + '</ol></section>';
  }

  /* ================================================================ the page */
  function top(left, right) { return '<p class="mr-top"><span>' + left + '</span><span>' + right + '</span></p>'; }
  function leadHtml(D, today, tag) {
    var l = lead(D, today); return '<div class="mr-lead" id="mr-lead">' + top('EFG open deck market', month(line(D, 'steel').last)) + '<div class="mr-l2' + (l.take ? '' : ' one') + '"><div><' + tag + ' class="mr-h" id="mr-h">' + headline(l.head) + '</' + tag + '>' + (l.sub ? '<p class="mr-say">' + esc(l.sub) + '</p>' : '') + '</div>' + (l.take ? take(l.take) : '') + '</div></div>';
  }
  /* each sentence of a headline starts its own line */
  function headline(t) { return t.replace(/([.!?]) (?=[A-Z])/g, '$1\n').split('\n').map(function (x) { return '<span>' + esc(x) + '</span>'; }).join(' '); }
  function take(t) { return '<p class="mr-take">' + esc(t.replace(/ (\S{1,8})$/, '\u00a0$1')) + '</p>'; }      // the last word never stands alone
  /* a report less than FRESH days old leads the page: its headline, its proof, its takeaway */
  function reportLead(u, href, tag) {
    return '<div class="mr-lead" id="mr-lead">' + top('EFG open deck market', 'Report, ' + date(u.date)) + '<div class="mr-l2"><div><' + tag + ' class="mr-h" id="mr-h">' + headline(u.head) + '</' + tag + '><p class="mr-say">' + esc(u.proof) + '</p><p><a class="mr-go" href="' + esc(href) + '">Read the full report</a></p></div>' + take(u.takeaway) + '</div></div>';
  }
  function past(list, href, skip) {
    list = list.filter(function (u) { return u !== skip; }); return list.length ? '<section class="mr-sec mr-past" aria-labelledby="mr-past-h"><h2 id="mr-past-h">Monday reports</h2><ul>' + list.map(function (u) { return '<li><a href="' + esc(href(u)) + '"><time datetime="' + u.date + '">' + short(u.date) + '</time><span>' + esc(u.head) + '</span></a></li>'; }).join('') + '</ul></section>' : '';
  }
  /* every chart again in numbers: the last twelve, then the same month of earlier years */
  function table(D, id, o) {
    var c = chart(D, id, o); if (c.pair) return '';
    var n = c.m.length - 1, rows = [], i; for (i = n; i >= 0 && i > n - 12; i--) rows.push(i); for (i = n - 12; i >= 0; i -= 12) if (!c.week) rows.push(i);
    if (c.board) { rows = rows.slice(0, 4); return '<div class="mr-tab"><table><caption>' + esc(c.title) + '. Change against the same month a year before.</caption><thead><tr><th scope="col">Reading</th>' + rows.map(function (x) { return '<th scope="col">' + short(c.m[x]).slice(0, 3) + '</th>'; }).join('') + '</tr></thead><tbody>' + c.rows.map(function (r) { return '<tr><th scope="row" class="w">' + esc(r.name) + '</th>' + rows.map(function (x) { return '<td>' + (r.v[x] === null ? 'Not out' : signed(r.v[x])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>'; }
    var cols = c.lines;
    return '<div class="mr-tab"><table><caption>' + esc(c.title) + '. ' + esc(c.sub) + '</caption><thead><tr><th scope="col">' + (c.week ? 'Week' : 'Month') + '</th>' + cols.map(function (l) { return '<th scope="col">' + esc(l.name) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (x) { return '<tr><th scope="row">' + short(c.m[x]) + '</th>' + cols.map(function (l) { return '<td>' + (l.v[x] === null ? 'Not out' : l.say(l.v[x])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function fold(id, name, body) { return body ? '<details class="mr-q" id="mr-' + id + '"><summary>' + name + '</summary>' + body + '</details>' : ''; }
  function srcRow(s) { return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name) + '</a> <span>' + esc(s.when) + '</span></li>'; }
  /* the public series a chart draws or quotes */
  var USES = { gap: ['steel', 'jobs'], board: BOARD.map(function (b) { return b[0]; }), steel: ['steel'], orders: ['orders', 'heavy'], building: ['nonres', 'plants', 'highway'], homes: ['wood', 'starts'], stock: ['stock'], price: ['price'], jobs: ['jobs'], tonnage: ['tonnage'], trucks: ['sales'], diesel: ['diesel'] }, TOP = ['steel', 'orders', 'jobs', 'diesel', 'nonres', 'sales'];
  function sources(D, ids, more) {
    var used = ids.reduce(function (a, x) { return a.concat(USES[x[0]] || []); }, TOP);
    return '<ul>' + (more || []).filter(function (s) { return s && s.name && /^https:\/\//.test(s.url || ''); }).map(srcRow).join('') + Object.keys(D.series).filter(function (k) { return used.indexOf(k) >= 0; }).map(function (k) { var s = D.series[k]; return srcRow({ name: s.name + ', ' + s.source, when: short(line(D, k).last) + (s.preliminary ? ', preliminary' : ''), url: s.page }); }).join('') + (used.indexOf('price') < 0 ? '' : srcRow({ name: D.price.name + ', ' + D.price.source, when: short(add(D.price.from, D.price.steps.length - 1)), url: D.price.page })) + '</ul>' +
      '<p>Figures read ' + date(D.read) + '. Monthly figures are adjusted for the season by the agency. Dollars are not adjusted for inflation. Production, orders and spending are what fills open decks, not a count of loads. Specialized trucking is the government\u2019s class for freight that needs special equipment: flatbed and heavy haul, and also tank, refrigerated and household moving. What it charges is a three month average against the same months a year before, long-distance only, without household moving. Agencies revise recent months, and we redraw the whole line when they do.</p>';
  }
  function foot(D, ids, note, more, today) {
    ids = ids.map(function (x) { return [x[0], dated(x[1], today)]; });
    var W = note && note.wire, S = note && note.sources || {}; return '<div class="mr-foot">' + (more || '') + fold('num', 'Every chart in numbers', ids.map(function (x) { return table(D, x[0], x[1]); }).join('')) + fold('src', 'Sources and dates', sources(D, ids, W ? (W.src || []).map(function (k) { return S[k]; }) : [])) + '</div>';
  }
  function dated(o, today) { var r = {}; for (var k in o || {}) r[k] = o[k]; if (today) r.today = today; return r; }
  var PORTAL = [['gap'], ['board'], ['price', { years: 5 }], ['tonnage'], ['trucks'], ['diesel']];
  /* The Market section of the portal: the short edition. o: note, list (reports that can be shown), today, href(u), more (html for the foot) */
  function portal(D, o) {
    var u = o.list[0], hot = u && age(u.date, o.today) < FRESH ? u : null, f = function (x, c) { return fig(D, x[0], dated(x[1], o.today), c); }, P = PORTAL, W = wire(o.note, o.today);
    return '<div class="mr-open">' + (hot ? reportLead(hot, o.href(hot), 'h2') : leadHtml(D, o.today, 'h2')) + tilesHtml(D, o.today) + '</div>' + (hot ? '' : W) + '<div class="mr-two">' + f(P[0], 'big') + f(P[1]) + '</div>' + (hot ? W : '') + '<section class="mr-sec" aria-labelledby="mr-s1"><h2 id="mr-s1">Trucks and fuel</h2><div class="mr-four">' + f(P[2]) + f(P[3]) + f(P[4]) + f(P[5]) + '</div></section>' + nextUp(o.note, o.today) + past(o.list, o.href, hot) + foot(D, P, o.note, o.more, o.today);
  }

  /* ================================================================ the Monday report */
  function report(D, u, o) {
    o = o || {}; var C = u.charts.map(function (c) { return [c.id, c]; }), f = function (i, cls) { return C[i] ? fig(D, C[i][0], C[i][1], cls) : ''; }, S = Object.keys(u.sources).map(function (k) { return u.sources[k]; }), T = o.tag || 'h2';
    function read(id, name) { var r = u[id]; return '<section><h3>' + name + '</h3><p>' + esc(r.text) + '</p></section>'; }
    return '<article class="mr-rep"><p class="mr-pr"><b>Engineered Freight Group</b><span>efg-usa.com/open-deck-market.html?report=' + esc(u.date) + '</span></p>' + top('EFG open deck market report', date(u.date)) + '<' + T + ' class="mr-h" id="mr-h">' + headline(u.head) + '</' + T + '><p class="mr-say">' + esc(u.proof) + '</p>' +
      '<ul class="mr-tiles four" aria-label="Key readings">' + u.readings.map(function (r) { return '<li><p class="mr-tn">' + esc(r.name) + (r.unit ? ' <small>' + esc(r.unit) + '</small>' : '') + '</p><p class="mr-tb">' + esc(r.big) + '</p><p class="mr-tm">' + esc(r.line) + '</p><p class="mr-tw">' + esc(r.when) + '</p></li>'; }).join('') + '</ul>' +
      '<div class="mr-two">' + f(0, 'big') + '<div class="mr-side2">' + f(1) + take(u.takeaway) + '</div></div>' +
      '<div class="mr-three">' + read('changed', 'What changed') + read('why', 'Why') + read('next', 'What is next') + '</div>' + (C.length > 2 ? '<div class="mr-twin">' + f(2) + f(3) + '</div>' : '') +
      '<div class="mr-foot">' + (u.next_report ? '<p class="mr-nr">Next report ' + dayName(u.next_report) + '</p>' : '') + (o.more || '') + fold('num', 'Every chart in numbers', C.map(function (c) { return table(D, c[0], c[1]); }).join('')) + fold('src', 'Sources and dates', '<ul>' + S.map(srcRow).join('') + '</ul>') + '</div><p class="mr-pr"><span>Sources: ' + S.map(function (s) { return esc(s.name + ', ' + s.when); }).join('; ') + '.</span></p></article>';
  }

  /* ---- what may stand in a Monday report. One fault and it is not shown. tools/test-portal-market.js runs the same list on the file.
   * Every figure in its words is listed once in figures, with where it comes from: a public series of ours (from, how, month) or a named source (src, what).
   * A sentence about what trucking charges may hold no figure at all, so a rate has no way in. */
  var HARD = new RegExp(['(?:^|[^a-z])(?:pct|basis[ -]points?|bps|cents?|bucks?|usd|cpm)(?![a-z])', '(?:^|[^a-z])(?:per|a|each|every)[ -]+(?:[a-z]+[ -]+)?mile(?![a-z])', 'per[ -]+mi(?![a-z])', '/ *(?:[a-z]+ +)?mi(?:les?)?(?![a-z])', '\\d ?k(?![a-z])', '\\d[ -]?points?(?![a-z])', '\\d ?(?:all[ -]in|(?:a|per|/) ?(?:load|truck))(?![a-z])', '[\\u00a2-\\u00a5\\u20a0-\\u20cf\\u2030]', '\\d ?dollars?', 'percentage'].join('|'), 'i');
  var NEVER = /\u2014|\bbroker|\bpartner|\bfounder|\bdesk\b|lanes we run|\bloose|what to do|not a promise|general trade practice|\bcall us\b/i, TRUCKPRICE = /\brates?\b|\bspot\b|line ?haul|\bpay\b|\bpaid\b|\bpric(?:e|es|ed|ing)\b|\bcharges?\b|\bcosts?\b/i, HOW = ['year', 'month', 'value', 'change'];
  function flat(s) { return String(s).normalize('NFKC').replace(/\s+/g, ' ').replace(/[\u2010-\u2013\u2212]/g, '-').replace(/per ?cent\b/gi, '%').replace(/(\d) %/g, '$1%'); }
  function noDates(s) { return s.replace(new RegExp('\\b(?:' + MON.join('|') + '|' + MON.map(function (m) { return m.slice(0, 3); }).join('|') + ')\\.? \\d{1,2}(?!\\d|[.,]\\d|%)(?:, ?(?:19\\d|20[0-3])\\d)?', 'g'), ' ').replace(/(^|[^$\d.,])((?:19\d|20[0-3])\d)(?![\d%]|[.,]\d)/g, '$1 '); }
  function tokens(s) { return noDates(flat(s)).match(/\$? ?\d[\d,]*(?:\.\d+)?(?:%| ?(?:trillion|billion|million|thousand|[TBM]\b))?/g) || []; }
  function norm(t) { return flat(t).replace(/^[-+$ ]*(?=\$)/, '').replace(/^[-+]/, '').replace(/ ?trillion$/i, 'T').replace(/ ?billion$/i, 'B').replace(/ ?million$/i, 'M').replace(/[ ,]/g, ''); }
  function faults(u) {
    var out = [], S = u && u.sources || {}; if (!u || typeof u !== 'object') return ['not a report'];
    function bad(at, why) { out.push(at + ': ' + why); }
    function src(ids, at) { if (!Array.isArray(ids) || !ids.length) return bad(at, 'has no source'); ids.forEach(function (i) { var s = S[i]; if (!s || !s.name || !/^https:\/\//.test(s.url || '') || !/20\d\d/.test(s.when || '')) bad(at, 'source ' + i + ' needs a name, a dated when and an https link'); }); }
    var known = {}; (Array.isArray(u.figures) ? u.figures : []).forEach(function (f, i) {
      var at = 'figures ' + i; if (!f || typeof f.say !== 'string' || !/\d/.test(f.say)) return bad(at, 'says no figure');
      if (f.from) { if (f.from === 'price' || !SAYS[f.from]) bad(at, 'is not a series we may quote: ' + f.from); if (HOW.indexOf(f.how) < 0) bad(at, 'how is year, month, value or change'); if (!/^\d{4}-\d\d(-\d\d)?$/.test(f.month || '')) bad(at, 'has no month'); }
      else { src([f.src], at); if (typeof f.what !== 'string' || !f.what || TRUCKPRICE.test(f.what)) bad(at, 'what must say what was counted, and it is never what trucking charges'); }
      known[norm(f.say)] = 1;
    });
    function text(v, at, plain) {
      if (typeof v !== 'string' || !v.trim()) return bad(at, 'is empty'); var t = flat(v); if (NEVER.test(v)) bad(at, 'uses words the site does not use'); if (HARD.test(noDates(t))) bad(at, 'reads as a rate');
      t.replace(/([.!?])\s+/g, '$1\n').split('\n').forEach(function (one) {
        var T = tokens(one); T.forEach(function (k) { var n = norm(k), small = /^\d{1,2}$/.test(n) && +n <= 31; if (!known[n] && !(small && !plain)) bad(at, 'the figure ' + k.trim() + ' is not in figures'); if (/^\$/.test(n) && !/[TBM]$/.test(n) && !/diesel|gallon/i.test(one)) bad(at, k + ' has no unit'); });
        if (T.length && TRUCKPRICE.test(one) && !(/diesel/i.test(one) && !/\brates?\b|\bspot\b|line ?haul|truck/i.test(one))) bad(at, 'a figure stands in a sentence about what trucking charges');
      });
    }
    if (!real(u.date)) bad('date', 'must look like 2026-12-28'); if (u.next_report && !real(u.next_report)) bad('next_report', 'must look like 2027-01-04');
    text(u.head, 'head'); text(u.proof, 'proof'); text(u.takeaway, 'takeaway'); src(u.src, 'head and proof');
    ['changed', 'why', 'next'].forEach(function (k) { text(u[k] && u[k].text, k); src(u[k] && u[k].src, k); });
    if (!Array.isArray(u.readings) || u.readings.length < 3 || u.readings.length > 4) bad('readings', 'three or four'); else u.readings.forEach(function (r, i) { r = r || {}; var at = 'reading ' + i; text(r.name, at); text(String(r.big || '') + ' ' + (r.name || '') + ' ' + (r.unit || ''), at); text(r.line, at); if (!/20\d\d/.test(r.when || '')) bad(at, 'has no date'); else text(r.when, at); src(r.src, at); });
    if (!Array.isArray(u.charts) || u.charts.length < 2 || u.charts.length > 4) bad('charts', 'two to four'); else u.charts.forEach(function (c, i) {
      c = c || {}; var at = 'chart ' + i; if (!Object.prototype.hasOwnProperty.call(CHART, c.id)) return bad(at, 'is not one we draw'); if (c.title !== undefined || c.id === 'pair') text(c.title, at); if (c.text) text(c.text, at); if (c.sub) text(c.sub, at);
      if (c.id === 'pair') { if (!Array.isArray(c.rows) || !c.rows.length || !c.rows.every(function (r) { return Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'number'; })) bad(at, 'needs rows'); else c.rows.forEach(function (r) { text(r[0] + ' ' + pct(r[1]), at); }); }
      else if (c.id !== 'price' && !/^\d{4}-\d\d(-\d\d)?$/.test(c.through || '')) bad(at, 'has no through month');
    });
    Object.keys(S).forEach(function (k) { if (NEVER.test(S[k] && S[k].name || '') || HARD.test(noDates(flat(S[k] && S[k].name || ''))) || /[$%]/.test(flat(S[k] && S[k].name || ''))) bad('source ' + k, 'its name reads as a rate'); });
    return out;
  }
  var SAYS = {}; ['steel', 'orders', 'machinery', 'heavy', 'wood', 'nonres', 'highway', 'plants', 'starts', 'stock', 'jobs', 'sales', 'tonnage', 'diesel'].forEach(function (k) { SAYS[k] = 1; });
  /* The figures of a report against the file they came from, for the day it is written. Later revisions do not touch a posted report */
  function check(u, D) {
    return (u.figures || []).filter(function (f) { return f.from; }).map(function (f) {
      var s = line(D, f.from, f.month), v = s.v[s.n], b = s.v[s.n - (s.week ? 52 : 12)]; if (s.last !== f.month) return f.say + ': ' + f.from + ' has no ' + f.month;
      var can = f.how === 'year' ? [pct(year(s)), Math.abs(year(s)).toFixed(0) + '%'] : f.how === 'month' ? [pct((v / s.v[s.n - 1] - 1) * 100)] : f.how === 'change' ? [comma(Math.abs(Math.round((v - b) * 1000)))] : [SAY[f.from] ? SAY[f.from](v) : v.toFixed(1), String(v)];
      return can.map(norm).indexOf(norm(f.say)) >= 0 ? '' : f.say + ': the file says ' + can[0] + ' (' + f.from + ', ' + f.how + ', ' + f.month + ')';
    }).filter(Boolean);
  }
  /* What still fits the format but reads long. For whoever writes it; the test prints it */
  function tooLong(u) {
    var o = [], w = function (t) { return t.trim().split(/\s+/).length; }; if (u.head.length > 80) o.push('head is ' + u.head.length + ' letters, best is 80'); if (w(u.proof) > 35) o.push('proof is ' + w(u.proof) + ' words, best is 35'); if (w(u.takeaway) > 20) o.push('takeaway is ' + w(u.takeaway) + ' words, best is 20');
    ['changed', 'why', 'next'].forEach(function (k) { if (w(u[k].text) > 60) o.push(k + ' is ' + w(u[k].text) + ' words, best is 60'); });
    u.charts.forEach(function (c) { if (c.id !== 'pair' && (c.title === undefined || c.text === undefined)) o.push('chart ' + c.id + ' has no title or text of its own, so its words follow later revisions'); }); return o;
  }
  /* What can be shown today, newest first, and the planned day while it is still ahead */
  function ready(file, today) {
    if (!file || !Array.isArray(file.updates)) return { list: [], next: '' };
    var list = file.updates.filter(function (u) { return !faults(u).length && u.date <= today; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    return { list: list, next: real(file.next) && file.next >= today && !(list[0] && list[0].date >= file.next) ? file.next : '' };
  }
  /* market-data.json as tools/make-insights.js writes it. Another shape is no file */
  function sound(D) { return !!D && !!D.series && Object.keys(SAYS).every(function (k) { var s = D.series[k]; return s && Array.isArray(s.v) && s.v.length > (s.every === 'week' ? 104 : 60) && s.v.every(function (x) { return typeof x === 'number' && isFinite(x); }) && /^\d{4}-\d\d/.test(s.from) && /^https:/.test(s.page); }) && !!D.price && Array.isArray(D.price.steps) && D.price.steps.length > 60 && D.price.steps.every(function (x) { return x === Math.round(x) && Math.abs(x) <= 12; }) && !!real(D.read); }

  /* ================================================================ by hand: mouse, finger, keys */
  function wake(box, D) {
    var still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches, sized = 'ResizeObserver' in root ? new ResizeObserver(function (L) { L.forEach(function (e) { fit(e.target); }); }) : null;
    if (root.document.fonts && root.document.fonts.ready) root.document.fonts.ready.then(function () { box.querySelectorAll('.mr-fig').forEach(fit); });
    box.querySelectorAll('.mr-fig').forEach(function (f) {
      var id = f.getAttribute('data-mr'), o = JSON.parse(f.getAttribute('data-o') || '{}'); if (id === 'pair' || f.mrOn) return; f.mrOn = true; hands(f, chart(D, id, o));
      f.querySelectorAll('.mr-range button').forEach(function (b) { b.addEventListener('click', function () {
        o.years = +b.getAttribute('data-y'); f.querySelectorAll('.mr-range button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        var c = chart(D, id, o); f.querySelector('h3').textContent = c.title; f.querySelector('.mr-sub span').textContent = c.sub; f.querySelector('.mr-draw').innerHTML = plot(c); hands(f, c); fit(f); }); });
      fit(f); if (sized) sized.observe(f);
    });
    if (!still && 'IntersectionObserver' in root) { var io = new IntersectionObserver(function (L) { L.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: .15 }); box.querySelectorAll('.mr-fig:not(.mo)').forEach(function (f) { f.classList.add('mo'); io.observe(f); }); }
  }
  /* Every time label stands under the middle of its own line. By the drawn width, only every second or third one is shown when they would come close, and none hangs over the edge of its chart */
  function fit(f) {
    var x = f.querySelector('.mr-x:not(.mr-bx)'); if (!x) return; var B = x.getBoundingClientRect(), F = f.getBoundingClientRect(), L = [].slice.call(x.children), k = 1; if (!B.width || !L.length) return;
    L = L.map(function (e) { var w = e.getBoundingClientRect().width, m = B.left + parseFloat(e.style.left) / 100 * B.width; return { e: e, a: m - w / 2, b: m + w / 2 }; }); var ok = L.filter(function (l) { return l.a >= F.left - .5 && l.b <= F.right + .5; });
    function show(l, i) { return (ok.length - 1 - i) % k === 0; } function close() { return ok.filter(show).some(function (l, i, A) { return i && l.a - A[i - 1].b < 9; }); }
    while (k < ok.length && close()) k++; L.forEach(function (l) { l.e.classList.toggle('off', ok.indexOf(l) < 0 || !show(l, ok.indexOf(l))); });
  }
  function hands(f, c) {
    var p = f.querySelector('.mr-plot'), h = p.querySelector('.mr-hair'), out = f.querySelector('.mr-read'), n = c.m.length - 1, at = n, B = c.board ? [].slice.call(f.querySelectorAll('.mr-board li')) : null;
    function show(i, on) {
      at = Math.max(0, Math.min(n, i)); h.style.left = (B ? (at + .5) / (n + 1) : at / n) * 100 + '%'; p.classList.toggle('on', on); f.classList.toggle('on', on); out.innerHTML = readout(c, at, !on); p.setAttribute('aria-valuenow', at); p.setAttribute('aria-valuetext', aloud(c, at));
      if (B) B.forEach(function (li, k) { var r = c.rows[k], j = at; if (!on) while (r.v[j] === null) j--; var v = r.v[j], b = li.querySelector('.mr-bv'); b.textContent = v === null ? '' : signed(v); b.classList.toggle('dn', v < 0); li.querySelectorAll('rect').forEach(function (x) { x.classList.toggle('on', +x.getAttribute('data-i') === j); }); });
    }
    function point(e) { var r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; show(B ? Math.floor(x * (n + 1)) : Math.round(x * n), true); }
    function hide() { if (document.activeElement === p && p.matches(':focus-visible')) return; show(n, false); }
    p.addEventListener('pointermove', point); p.addEventListener('pointerdown', point); p.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
    p.addEventListener('focus', function () { if (p.matches(':focus-visible')) show(at, true); }); p.addEventListener('blur', function () { show(n, false); });
    p.addEventListener('keydown', function (e) { var to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, PageDown: at - 12, PageUp: at + 12, Home: 0, End: n }[e.key]; if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); show(to, true); });
  }

  var kit = { line: line, year: year, stale: stale, priceNow: priceNow, lead: lead, tiles: tiles, chart: chart, CHART: CHART, fig: fig, table: table, tilesHtml: tilesHtml, leadHtml: leadHtml, reportLead: reportLead, wire: wire, nextUp: nextUp, past: past, foot: foot, portal: portal, report: report, faults: faults, check: check, tooLong: tooLong, ready: ready, sound: sound, tokens: tokens, wake: wake, esc: esc, month: month, short: short, add: add, dayName: dayName, date: date, age: age, FRESH: FRESH, comma: comma, SAY: SAY };
  if (typeof module === 'object' && module.exports) module.exports = kit; else root.EFGReport = kit;
})(typeof window === 'undefined' ? this : window);
