/* The one quote request, on the public page, in the portal and in the sample: its boxes, its checks, what goes to our office, and a request that waits. Plain JavaScript, no libraries, no server.
 *
 * The boxes come from tools/quote-form.template.html. The pages (site.js, portal.js, portal-sample.js) keep only how they send. quote-read.js reads what stands in the big box.
 *
 * HOW IT GOES   What our office has a field for goes in that field: the boxes, and what was read out of the big box (commodity, weight, pieces, sizes, PO, dock hours, how it loads). The rest goes as plain words in the notes, under the first line "Request options:", one fact on a line, in the order and the shape of lines() below. Our office finds them by that first line, so the shape is fixed.
 *               The list of stops (stops.js) stands above it. His own words stand below it, whole and as he typed them, under a line that says they are his.
 * WHAT IS READ  Cities, days, trailer and tarps found in the big box go into boxes that are empty, and one line says so. A box that somebody filled, changed or emptied is his: no text changes it.
 * WHAT IS KEPT  A half-filled request, on this device. In the portal apart by person and by company, with the PO numbers sent from here, the name and the phone. Gone when it is sent, at sign out, when somebody else signs in, or after 30 days. The sample keeps them in the page only.
 */
(function (root) {
  'use strict';
  var HEAD = 'Request options:', DAY = 864e5, KEEP = 30 * DAY;
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var stops = typeof module === 'object' && module.exports ? require('./stops.js') : null;
  function S() { return stops || root.EFGStops; }
  function line(x) { return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/ {2,}/g, ' ').replace(/^ +| +$/g, ''); }
  function two(n) { return ('0' + n).slice(-2); }
  function iso(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }      // the customer's own calendar day
  function date(s) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''), d = m && new Date(+m[1], m[2] - 1, +m[3]); return d && iso(d) === s ? d : null; }
  function plus(s, n) { var d = date(s); d.setDate(d.getDate() + n); return iso(d); }
  function now() { return iso(new Date()); }      // read when it is needed: a page can stay open over night
  /* A rate is good for 5 business days after today. Weekends and federal holidays do not count. */
  function off(s) {
    var x = date(s), w = x.getDay(), m = x.getMonth() + 1, nth = Math.ceil(x.getDate() / 7); function fixed(d) { return /-(01-01|06-19|07-04|11-11|12-25)$/.test(plus(s, d)); }
    return !w || w === 6 || fixed(0) || w === 5 && fixed(1) || w === 1 && fixed(-1) || w === 1 && (nth === 3 && m < 3 || m === 5 && x.getDate() > 24 || m === 9 && nth === 1 || m === 10 && nth === 2) || w === 4 && m === 11 && nth === 4;
  }
  function standard(s) { for (var n = 0; n < 5;) { s = plus(s, 1); if (!off(s)) n++; } return s; }
  function sayDay(s, year) { var d = date(s); return d ? MON[d.getMonth()] + ' ' + d.getDate() + (year ? ', ' + d.getFullYear() : '') : ''; }
  var LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function sayLong(s, bare) { var d = date(s); return d ? LONG[d.getMonth()] + ' ' + d.getDate() + (bare ? '' : ', ' + d.getFullYear()) : ''; }
  function sayRange(a, b) { return a && b && a !== b ? sayLong(a, a.slice(0, 4) === b.slice(0, 4)) + ' to ' + (a.slice(0, 7) === b.slice(0, 7) ? +b.slice(8) + ', ' + b.slice(0, 4) : sayLong(b)) : a && !b ? 'From ' + sayLong(a) : !a && b ? 'By ' + sayLong(b) : sayLong(a); }      // "January 5 to 6, 2027"
  function sayWeek(s) { return WK[date(s).getDay()] + ', ' + sayDay(s, +s.slice(0, 4) !== new Date().getFullYear()); }      // the year stands there whenever it is not this one

  /* ================================================================ the words our office gets
   * x: {by: 'ASAP', valid, today, check, trailers, mode, pickup_latest, delivery_earliest, again}. */
  function lines(x) {
    var out = [], t = x.trailers || [], day = { Today: 0, Tomorrow: 1 }[x.by];      // a word like Tomorrow goes with its date: it is read on another day
    if (x.check) out.push('Live load or price check: Price check');
    if (x.by) out.push('Need the rate by: ' + x.by + (day == null ? '' : ', ' + sayDay(plus(now(), day), true)));
    if (date(x.valid) || x.today) out.push('Rate valid through: ' + sayDay(date(x.valid) ? x.valid : now(), true));      // picked up today: his rule is a rate for today only
    if (t.length > 1) { if (x.mode) out.push('How should we quote these: ' + x.mode); out.push('Quote each trailer: ' + t.join(', ')); }      // our office finds the list of trailers by the second name, whatever the answer is
    if (date(x.pickup_latest)) out.push('Latest pickup: ' + sayDay(x.pickup_latest, true));
    if (date(x.delivery_earliest)) out.push('Earliest delivery: ' + sayDay(x.delivery_earliest, true));
    if (x.again) out.push('Same PO as before: yes, sent again on purpose');
    return out;
  }
  function text(x) { var a = lines(x); return a.length ? HEAD + '\n' + a.join('\n') : ''; }

  /* ================================================================ how far, and how long one driver needs
   * Miles: straight between the two towns on our own map (load-map-data.js), and a fifth more for the road. Hours: 49 CFR 395.3 for one driver: 11 hours of driving inside a window of 14, then 10 hours off, and 30 minutes of break once 8 hours are driven.
   * A lake or a range between the two is driven around: WALLS below. 50 miles an hour is the planning speed for open deck. A day with no hour is read as loaded by noon and delivered by 5 PM. */
  var STEP = .609, ROAD = 1.2, MPH = 50;
  function want(s) { return String(s).toLowerCase().replace(/[^a-z]/g, '').replace(/^saint(?=.)/, 'st').replace(/^mount(?=.)/, 'mt').replace(/^ft(?=.)/, 'fort').replace(/^(newyork|nyc)$/, 'newyorkcity'); }
  var INDEX = null, INDEX_OF = null;
  function towns(map) {      // name -> {state: point}
    if (INDEX_OF === map) return INDEX; INDEX = {}; INDEX_OF = map;
    Object.keys(map.towns).forEach(function (st) { map.towns[st].split('|').forEach(function (t) { var n = t.length - 6, k = want(t.slice(0, n)); (INDEX[k] = INDEX[k] || {})[st] = { x: parseInt(t.slice(n, n + 3), 36), y: parseInt(t.slice(n + 3), 36) }; }); });
    return INDEX;
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  /* Large cities in Canada. Our map stops at the border, so without these a Toronto is taken for the one in Ohio. */
  var NORTH = { toronto: 'ON', ottawa: 'ON', hamilton: 'ON', london: 'ON', windsor: 'ON', mississauga: 'ON', brampton: 'ON', kitchener: 'ON', oshawa: 'ON', montreal: 'QC', quebeccity: 'QC', laval: 'QC', vancouver: 'BC', surrey: 'BC', victoria: 'BC', calgary: 'AB', edmonton: 'AB', winnipeg: 'MB', regina: 'SK', saskatoon: 'SK', halifax: 'NS' };
  function statesOf(map, city) { var t = map && towns(map), k = want(city), a = t && has(t, k) ? Object.keys(t[k]) : []; if (t && has(NORTH, k)) a.push(NORTH[k]); return a.sort(); }
  /* What no truck drives across: Lake Michigan, Lake Erie and the Sierra. line: points on it, each a town or halfway between two. A road that would cross it goes by one of the two ends. */
  var WALLS = [{ line: ['Chicago, IL/Michigan City, IN', 'Chicago, IL/Benton Harbor, MI', 'Milwaukee, WI/Muskegon, MI', 'Manitowoc, WI/Ludington, MI', 'Sturgeon Bay, WI/Frankfort, MI', 'Manistique, MI/Charlevoix, MI', 'Cheboygan, MI'], ends: ['Gary, IN', 'Cheboygan, MI'] },
    { line: ['Toledo, OH', 'Buffalo, NY'], ends: ['Toledo, OH', 'Buffalo, NY'] }, { line: ['Truckee, CA', 'Tehachapi, CA'], ends: ['Truckee, CA', 'Tehachapi, CA'] }];
  function pointOf(map, t) { var a = t.split('/').map(function (x) { return spotOf(map, S().place(x)); }), p = a[0], q = a[1] || p; return p && q && { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }
  function spotOf(map, p) { var t = towns(map), k = want(p.city); return has(t, k) && t[k][p.state] || null; }
  function apart(p, q) { return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
  function turnOf(a, b, c) { return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); }
  function miles(map, a, b) {
    var p = spotOf(map, a), q = spotOf(map, b), d; if (!p || !q || /AK|HI/.test(a.state + ' ' + b.state)) return null; d = apart(p, q);
    WALLS.forEach(function (w) {
      var l = w.line.map(function (t) { return pointOf(map, t); }), e = w.ends.map(function (t) { return pointOf(map, t); }); if (l.concat(e).indexOf(null) >= 0) return;
      if (l.some(function (n, i) { var m = l[i - 1]; return i && turnOf(p, q, m) * turnOf(p, q, n) <= 0 && turnOf(m, n, p) * turnOf(m, n, q) < 0; })) d = Math.max(d, Math.min.apply(null, e.map(function (n) { return apart(p, n) + apart(n, q); })));
    });
    return d * STEP * ROAD;
  }
  function hours(mi) { var left = mi / MPH, t = 0; while (left > 11) { t += 11.5 + 10; left -= 11; } return t + left + (left > 8 ? .5 : 0); }
  function east(st) { var h = S() && S().clockAt('2027-01-06T12:00:00Z', st); return h ? +h.slice(0, 2) - 12 : null; }      // hours behind UTC in winter: only the difference between two states is used
  /* list: [{city, state, day, from, to}] in the order of the trip. The first two of them that are too close, or null. */
  function tight(map, list) {
    var i, j, k, mi, leg, a, b, have, need, za, zb;
    for (i = 0; i < list.length - 1; i++) for (j = i + 1; j < list.length; j++) {
      a = list[i]; b = list[j]; if (!date(a.day) || !date(b.day)) continue;
      if (b.day < a.day) return { order: true };
      for (mi = 0, k = i; k < j && mi != null; k++) { leg = miles(map, list[k], list[k + 1]); mi = leg == null ? null : mi + leg; }
      if (mi == null) mi = miles(map, a, b); if (mi == null) continue;
      za = east(a.state); zb = east(b.state);
      have = Math.round((date(b.day) - date(a.day)) / DAY) * 24 + clock(b.to || b.from, 17) - clock(a.to || a.from, 12) - (za == null || zb == null ? 0 : zb - za); need = hours(mi);
      if (need > have) return { miles: Math.round(mi / 10) * 10, need: Math.ceil(need), a: a, b: b };
    }
    return null;
  }
  function clock(t, other) { var m = /^(\d\d):(\d\d)$/.exec(t || ''); return m ? +m[1] + m[2] / 60 : other; }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function tightSay(t) {
    if (!t || t.order) return '';      // the day boxes say that themselves
   
    return 'This looks tight. It is about ' + commas(t.miles) + ' miles by road, and one driver needs about ' + t.need + (t.need === 1 ? ' hour' : ' hours') + (t.need > 8 ? ', required breaks and rest included' : '') + '. You can still send it.';
  }

  /* ================================================================ which trailer */
  /* The trailers a text names, by the names on the form. A stretch is a stretch whatever deck it has. Words with no trailer of ours in them: we help him pick. */
  var NAMES = [[/double ?-?drop/, 'Double drop'], [/flat ?-?bed/, 'Flatbed'], [/(step|drop) ?-?deck/, 'Step deck'], [/conestoga/, 'Conestoga'], [/\brgn\b|low ?-?boy|goose ?-?neck/, 'RGN'], [/hot ?-?shot/, 'Hotshot'], [/not sure/, 'Not sure']];
  var OPENDECK = /\bany (?:type of |kind of )?open[ -]deck(?: trailers?)?\b/i;      // no choice on the form any more. An older load that says it keeps it as a line: anyDeck()
  function anyDeck(v) { return OPENDECK.test(line(v)) ? 'Trailer: Any open deck' : ''; }
  function trailersIn(v) {
    var t = line(Array.isArray(v) ? v.join(', ') : v).toLowerCase(), out = []; t = t.replace(OPENDECK, ' '); if (!/[a-z]/.test(t)) return out; if (/stretch/.test(t)) return ['Stretch'];
    NAMES.forEach(function (n) { if (n[0].test(t)) { out.push(n[1]); t = t.replace(n[0], ' '); } }); return out.length ? out : ['Not sure'];
  }
  /* ================================================================ one line
   * read(text, {today, map, stops}) -> {pickup, delivery, trailer, trailer2, day, dayTo, by, after, weight, commodity, pieces, tarps, more, miss, left}.
   * ALL OR MODEST   Understood in full: every word of the line belongs to a piece in piece() or to the two towns, and no day is open. Then towns, trailer, days and weight are filled, and left is ''.
   *                 Anything else, one word is enough: only the two towns and the trailer are filled, no day and no weight, and left is the whole line as typed. So no list of words that can do harm is needed. To teach it something, add a piece.
   * pickup, delivery: {city, state, zip}.   added: we put the state there.   which: the states it could be, and none is taken.   typed: town and state as typed, when our map has no such town in that state.
   * day, by: '2027-01-07'.   after: the delivery day was moved behind the ready day.
   * more: there may be more than one pickup or delivery. Then no town is filled.   miss: a town beside a "to" or a dash, and no two towns read.   stops: the form has a list of stops, so towns and days are not read. */
  var TRAILERS = { flatbed: 'Flatbed', stepdeck: 'Step deck', dropdeck: 'Step deck', doubledrop: 'Double drop', rgn: 'RGN', removablegooseneck: 'RGN', lowboy: 'RGN', conestoga: 'Conestoga', hotshot: 'Hotshot', stretch: 'Stretch', heavyhaul: 'Heavy haul' };
  var MONTHS = /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/, WEEKDAYS = /^(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?$/;
  var READY = /^(?:ready|pick-?up|pick up|loads?|available)$/, DROP = /^(?:deliver|delivery|due|del|arrive)$/;
  var WEIGHT = /^(?:total )?(?:weight )?(?:(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k)? ?(?:lbs?|pounds)(?: total)?|(\d{1,3}(?:\.\d)?)(k))$/;      // "45k" is a weight in freight. A price in thousands is no piece here
  /* What a short line can be about, all of it: a word for the freight, with a count and the metal before it. Then "steel gary to tulsa" has nothing in front of the town that we do not know. */
  var FREIGHT = /^(?:(\d{1,3}) )?((?:(?:steel|aluminum|concrete|precast|structural|copper|wood|poly) )?(?:steel|aluminum|coils?|beams?|plates?|sheets?|rebar|pipes?|tubing|tubes|bars?|angle|joists?|lumber|plywood|timbers?|trusses|poles?|machine|machinery|equipment|excavator|skid ?steers?|forklifts?|tractors?|dozer|generators?|transformers?|precast|pavers|bricks?|blocks?|shingles|roofing|drywall|insulation|crates?|pallets?|skids?|bundles?|glass|tanks?|panels?))$/, TARP = /^(?:(?:(?:must be|needs? to be|to be) )?tarped|(?:needs? |with |w\/ |full )?tarps?(?: (?:needed|required))?|(no tarps?|not tarped|un-?tarped|non[- ]tarp(?:s|ed)?|(?:without|w\/o) tarps?|no tarps? (?:needed|required)))$/;
  function tarp(x) { var m = TARP.exec(x), k; if (m || !/ tarps?\b/.test(x)) return m; k = /^((?:no|needs?|with|w\/|full|without|w\/o) )?(.+) (tarps?(?: (?:needed|required))?)$/.exec(x); return k && FREIGHT.test(k[2]) && !/^\d/.test(k[2]) ? TARP.exec((k[1] || '') + k[3]) : null; }      // "lumber tarps" and "steel tarps" are kinds of tarp, not the freight
  var POLITE = /^(?:please|pls|thanks|thank you|hi|hello|asap)$/, OPEN = /^(?:quote|(?:(?:i|we) )?need an? (?:quote|rate|truck)|(?:need )?(?:a )?(?:price|rate))(?: please)?(?: for| on)?$/;      // how a request can open. It asks for nothing the form does not
  var TAIL = /^(?:heights?|cent(?:er|re)|grove|city|park|springs?|falls|beach|hills?|valley|village|lakes?|creek|point|ridge|township|twp|county|junction|station|harbor|bay|island|mills?|river|north|south|east|west|area)$/;      // "Dallas Center" is not Dallas
  /* What can stand in front of one more stop. LOADAT and DROPAT also say which end it is, over the small words SMALL. */
  var JOIN = /^(?:to|from|or|and|then|plus|via|thru|through|in|at|&|\+|->)$/, LOADAT = /^(?:pick(?:s|ing)?|pick-?ups?|load(?:s|ing)?)$/, DROPAT = /^(?:deliver(?:s|y|ies|ing)?|del|drops?|drop-?offs?|unload(?:s|ing)?)$/, STOPAT = /^stop(?:s|ping)?$/, SMALL = /^(?:to|in|at|from|on|off|up|the|a|also|again|then|and)$/;
  /* Towns that are plain words too. They are towns with a state, a ZIP or a capital letter. */
  var PLAIN = /^(?:crane|price|early|home|many|center|central|bay|van|forks|mills|tool|lead|worth|industry|energy|union|normal|advance|green|gray|pink|page|spring|bend|gap|walls|blades|hooks|marks|strong|wells|pace|media|combine|ball|clay|gypsum|enterprise|west|august|granite|crystal|post|circle|star|hill|ridge)$/;
  var CODE = {}; 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' ').forEach(function (c, i) { CODE[c] = i > 50 ? 'CA' : 'US'; });
  /* The first three digits of a ZIP, by state. */
  var ZIPS = {}; 'AL350-369 AK995-999 AZ850-865 AR716-729 CA900-961 CO800-816 CT060-069 DE197-199 DC200-205 FL320-349 GA300-319 GA398-399 HI967-968 ID832-838 IL600-629 IN460-479 IA500-528 KS660-679 KY400-427 LA700-714 ME039-049 MD206-219 MA010-027 MI480-499 MN550-567 MS386-397 MO630-658 MT590-599 NE680-693 NV889-898 NH030-038 NJ070-089 NM870-884 NY100-149 NC270-289 ND580-588 OH430-459 OK730-749 OR970-979 PA150-196 RI028-029 SC290-299 SD570-577 TN370-385 TX750-799 UT840-847 VT050-059 VA201-201 VA220-246 WA980-994 WV247-268 WI530-549 WY820-831'.split(' ').forEach(function (x) { for (var n = +x.slice(2, 5); n <= +x.slice(6); n++) ZIPS[n] = (ZIPS[n] || []).concat(x.slice(0, 2)); });
  function zipIn(z, states) { return /^\d{5}(-\d{4})?$/.test(z) && !/^\d{3}00$/.test(z) && (ZIPS[+z.slice(0, 3)] || []).filter(function (s) { return !states || states.indexOf(s) >= 0; })[0] || ''; }      // a round number is as good a weight
  var NEAR = 92;      // days. A date with no year that has passed means next year only when that is near

  function read(input, o) {
    var raw = line(input).replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/\u2192/g, '>'), caps = !/[a-z]/.test(raw), today = o.today, out = { left: '' };
    /* w: the words, small, with no full stop, colon or question mark behind them (quiz: there was one, and it ends a part). sep[i]: what stands between word i and the one before it: '' (nothing), ',', ';' or '-'. A comma inside a number belongs to it. */
    var w = [], from = [], to = [], sep = [], quiz = [], next = ',', re = /(?:\d,(?=\d{3}(?!\d))|[^\s,;])+|[,;]/g, m, n;
    while ((m = re.exec(raw))) { if (/^[,;]$/.test(m[0])) next = m[0]; else if (m[0] === '-') next = next || '-'; else { n = m[0].replace(/[.!?:]+$/, '') || m[0]; w.push(n.toLowerCase()); from.push(m.index); to.push(m.index + n.length); sep.push(next); next = /\?/.test(m[0].slice(n.length)) ? ';' : ''; quiz.push(!!next); } }
    n = w.length; sep[n] = ',';
    function starts(i) { return i === 0 || i >= n || !!sep[i]; }
    function said(i, k) { return i + k <= n && !sep.slice(i + 1, i + k).some(Boolean) ? w.slice(i, i + k).join(' ') : ''; }      // k words that stand together

    /* ---- the days. A closed list: today, tomorrow, a weekday, a month and a number, 1/6/2027, a weekday with a date that agrees, and 1/6, which is no day by itself (num). */
    function core(i) {
      var x = w[i], y = +today.slice(0, 4), d, v, e = i + 1;
      if (x === 'today' || x === 'tomorrow') return { n: e, is: plus(today, x === 'today' ? 0 : 1) };
      if (WEEKDAYS.test(x)) { v = (WK.indexOf(x.charAt(0).toUpperCase() + x.slice(1, 3)) - date(today).getDay() + 7) % 7; return { n: e, name: true, is: plus(today, v), two: !v }; }      // Thursday on a Thursday: two people mean two days by it
      if ((m = /^(\d\d?)\/(\d\d?)(?:\/(\d{4}))?$/.exec(x))) v = [+m[1], +m[2], m[3]];
      else if ((m = MONTHS.exec(x)) && !sep[e] && (d = /^(\d\d?)(?:st|nd|rd|th)?$/.exec(w[e]))) { v = [MON.indexOf(x.charAt(0).toUpperCase() + x.slice(1, 3)) + 1, +d[1]]; e++; if (/^,?$/.test(sep[e]) && /^20\d\d$/.test(w[e])) v[2] = w[e++]; } else return null;
      d = '-' + two(v[0]) + '-' + two(v[1]); x = (v[2] || y) + d; if (!v[2] && date(x)) { if (x < today) { x = (y + 1) + d; m = NEAR; } else m = 300; if (date(x) && date(x) - date(today) > m * DAY) return null; }      // 12/28 typed in January was the last one
      return date(x) && x >= today && date(x) - date(today) < 400 * DAY ? { n: e, date: true, is: x, num: /\//.test(w[i]) && !v[2] } : null;
    }
    function day(i) {      // "Friday 1/8" is one day. "Friday, 1/8" can be a day and a size
      var a = i < n && core(i), b = a && a.n < n && /^,?$/.test(sep[a.n]) && core(a.n), c;
      if (b && !a.date !== !b.date && !(sep[a.n] && (a.num || b.num))) { c = a.date ? a : b; if ((a.name || b.name) ? date(a.is).getDay() === date(b.is).getDay() : a.is === b.is) return { n: b.n, is: c.is }; }
      return a && !a.two ? a : null;
    }
    /* ---- the pieces. Each one is known to its last word, or it is no piece. bare: a day with no word for it. */
    function piece(i) { var p = piece_(i); return p && quiz.slice(i, p.n).some(Boolean) ? null : p; }      // "on a flatbed?" asks, it does not say. Only a town may have a question mark behind it: "to Atlanta GA?"
    function piece_(i) {
      var j, k, a, b, x, on, m;      // m is its own: day() and the call for the next word use the one outside
      for (k = 2; k > 0; k--) if (READY.test(x = said(i, k)) || DROP.test(x)) { j = i + k; on = !sep[j] && /^(on|by)$/.test(w[j]); if (on) j++; a = !sep[j] && day(j); return a && (on || !a.num || !/^load/.test(x)) ? { n: a.n, put: !READY.test(x) ? 'by' : w[i + k] === 'by' && /^(pick|load)/.test(x) ? 'dayTo' : 'day', is: a.is, name: a.name } : null; }      // "load 1/2" can be half a load
      if ((a = day(w[i] === 'on' && !sep[i + 1] ? i + 1 : i))) return a.num ? null : { n: a.n, put: 'bare', is: a.is };
      for (k = 7; k > 0; k--) { x = said(i, k); if (OPEN.test(x)) return { n: i + k, put: 'open' }; if (POLITE.test(x)) return { n: i + k, put: '' }; if ((m = tarp(x)) && !(k === 1 && i && /^\d+$/.test(w[i - 1]))) return x === 'tarped' && !sep[i + 1] && (b = piece_(i + 1)) && b.or || (a = kindAt(i + k)) < 0 ? null : { n: i + k + a, put: 'tarps', is: m[1] ? 'No' : 'Yes' }; if ((m = FREIGHT.exec(x)) && !sep[i + k] && /^tarp(?:s|ing)?$/.test(w[i + k])) return null; if (m && !town(i)) return { n: i + k, put: 'what', is: m[2], count: m[1] || '' }; if ((m = WEIGHT.exec(x))) { x = Math.round(+(m[1] || m[3]).replace(/,/g, '') * (m[2] || m[4] ? 1000 : 1)); return x >= 100 && x <= 2e6 ? { n: i + k, put: 'weight', is: commas(x) } : null; } }
      function kindAt(j) {      // "Tarps: lumber" and "tarps - lumber": 1, a kind of tarp. "Tarps: steel beams": -1, we do not know
        var colon = raw.charAt(to[j - 1]) === ':', two_; if (j >= n || !/^(?:tarps?|needed|required)$/.test(w[j - 1]) || !colon && sep[j] !== '-') return 0; two_ = FREIGHT.test(said(j, 2)) || FREIGHT.test(said(j, 3));
        return !two_ && /^(?:lumber|steel|coils?|machine(?:ry)?|equipment|pipe)$/.test(w[j]) ? 1 : colon && (two_ || FREIGHT.test(w[j])) ? -1 : 0;
      }
      function trailer(i) { if (/^(on|in)$/.test(w[i])) i++; if (/^an?$/.test(w[i])) i++; for (var k = 2, v; k > 0; k--) { v = said(i, k).replace(/[ -]/g, ''); if (has(TRAILERS, v) && !town(i)) return { n: i + k + (/^(trailer|truck)$/.test(w[i + k]) && !sep[i + k] ? 1 : 0), is: TRAILERS[v] }; } return null; }
      j = /^(i|we) need$/.test(said(i, 2)) ? i + 2 : w[i] === 'need' ? i + 1 : i; if (sep[j] && j > i || !(a = trailer(j))) return null;
      b = w[a.n] === 'or' && !sep[a.n] && trailer(a.n + 1); return { n: b ? b.n : a.n, put: 'trailer', is: a.is, or: b && b.is !== a.is ? b.is : '' };
    }
    /* The pieces from word a to where the part ends, or to stop. Null when one word there is no piece. */
    function run(a, stop) { var list = [], p; do { p = piece(a); if (!p || a < stop && p.n > stop) return null; list.push(p); a = p.n; } while (a !== stop && !starts(a)); list.n = a; return list; }

    /* ---- the towns: a name on our map, the state, the ZIP. A name that is not on it is no town here. */
    function town(i) {
      var k, e, x, c, p, st, up, over, free; if (i >= n) return null;
      for (k = 5; k > 0; k--) {
        e = i + k; if (e > n || w.slice(i, e).some(function (t, j) { return j && sep[i + j] || !/^[a-z][a-z.'-]*$/.test(t); }) || w[e - 1] === 'dc') continue;
        st = statesOf(o.map, w.slice(i, e).join(' ')); if (w[i] === 'washington' && k === 1) st = st.concat('DC').sort(); if (!st.length) continue;
        p = { city: nice(raw.slice(from[i], to[e - 1])) };
        c = w[e]; over = sep[e] === ','; if (e < n && (over || !sep[e])) {
          up = !caps && raw.slice(from[e], to[e]).slice(0, 2) === c.slice(0, 2).toUpperCase(); x = c.replace(/\./g, '').toUpperCase(); free = e + 1 === n || sep[e + 1] || w[e + 1] === 'to' || zipIn(w[e + 1], [x]) || /^[a-z]\d[a-z]$/.test(w[e + 1]);
          if (/^[A-Z]{2}$/.test(x) && has(CODE, x)) { if (up || (/^(IN|ON|OR|ME)$/.test(x) ? free && st.indexOf(x) >= 0 && (over || quiz[e] || x !== 'OR') : /^(OK|HI)$/.test(x) ? st.indexOf(x) >= 0 : over || st.indexOf(x) >= 0)) { p.state = x; e++; } }      // "in", "on", "or", "me", "ok" and "hi" are words first
          else for (c = 3; c > 0 && !p.state; c--) if ((x = named(e, c))) { p.state = x; e += c; }
        }
        x = named(i, k); if (x && !p.state && (!/^(NY|WA)$/.test(x) || i && sep[i])) return null;      // "to Nevada" is the state, whatever town has that name
        if (p.state && st.indexOf(p.state) < 0 && CODE[p.state] === 'US') { p.which = [p.state].concat(st); p.typed = p.city + ', ' + p.state; delete p.state; }
        if (e < n && !sep[e] && !p.which) {
          x = w[e]; c = zipIn(x, p.state ? [p.state] : st); if (c && alone(e)) { p.zip = x; if (!p.state) { p.state = c; p.added = true; } e++; }
          else if (/^[a-z]\d[a-z]$/.test(x) && /^\d[a-z]\d$/.test(w[e + 1]) && CODE[p.state] === 'CA') { p.zip = (x + ' ' + w[e + 1]).toUpperCase(); e += 2; }
        }
        if (!p.state && !p.which) { if (e < n && !sep[e] && TAIL.test(w[e])) return null; if (st.length === 1) { p.state = st[0]; p.added = true; } else p.which = st; }
        if (!p.zip && (p.added || p.which && !p.typed) && (has(TRAILERS, w.slice(i, i + k).join('')) || k === 1 && PLAIN.test(w[i]) && !cap(i))) return null;      // a conestoga is a trailer and a crane is a crane, until the state is typed
        return { a: i, n: e, is: p };
      }
      return zipIn(w[i]) && alone(i) ? { a: i, n: i + 1, is: { city: '', zip: w[i] } } : null;
    }
    function cap(i) { return !caps && /^[A-Z][a-z]/.test(raw.slice(from[i], to[i])); }
    function alone(i) { return i + 1 === n || !!sep[i + 1] || /^(to|->|=>|>)$/.test(w[i + 1]) || !!piece(i + 1); }      // "74103 lbs" is no ZIP
    function named(i, k) { var t = w.slice(i, i + k).join(' '), v = i + k <= n && /[a-z]{4}/.test(t) && !w.slice(i, i + k).some(function (x, j) { return j && sep[i + j]; }) && S().place('X, ' + t); return v && v.city === 'X' && v.state || ''; }
    function nice(t) { if (want(t) === 'newyorkcity') return 'New York'; return t === t.toLowerCase() || t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s-])([a-z])/g, function (all, x, y) { return x + y.toUpperCase(); }).replace(/\bMc([a-z])/g, function (all, y) { return 'Mc' + y.toUpperCase(); }) : t.charAt(0).toUpperCase() + t.slice(1); }
    /* Two towns with "to" or a dash between them, or behind "pick up" and "deliver". In front of the first one stands nothing, "from", or pieces that are known. */
    function routes() {
      var found = [], i, a, b, s0, g, r, word, near;
      for (i = 1; i < n; i++) {
        word = /^(to|->|=>|>)$/.test(w[i]) && sep[i] !== '-' && !sep[i + 1]; if (!word && sep[i] !== '-') continue; b = town(word ? i + 1 : i); near = !!b;
        for (s0 = Math.max(0, i - 9), a = null; s0 < i && !a; s0++) {
          a = town(s0); if (!a || a.n !== i) { a = null; continue; } near = true; for (g = s0; !starts(g); g--) { /* back to where the part starts */ }
          if (g < s0 && w[s0 - 1] !== 'from' && !(word && (r = run(g, s0)) && r.n === s0)) a = null;
        }
        if (a && b && (word || a.is.city && b.is.city)) found.push({ a: a.a - (a.a && w[a.a - 1] === 'from' && !sep[a.a] ? 1 : 0), n: b.n, p: a.is, d: b.is }); else if (near && (word || !piece(i))) out.miss = true;      // "Dallas - flatbed" is no second town
      }
      for (i = 0; i < n; i++) {
        g = /^pick-?up$/.test(w[i]) ? i + 1 : w[i] === 'pick' && w[i + 1] === 'up' ? i + 2 : 0; if (!g || !starts(i)) continue; if (/^(in|at|from)$/.test(w[g])) g++; if (!(a = town(g))) continue; g = a.n; if (w[g] === 'and') g++;
        if (/^(deliver|delivery|del)$/.test(w[g])) { if (/^(to|in|at)$/.test(w[++g])) g++; if ((b = town(g))) { found.push({ a: i, n: b.n, p: a.is, d: b.is, drop: true }); continue; } } out.miss = true;
      }
      return found;
    }
    /* More than the two places, anywhere outside the route: a town that is a part by itself, one typed with its state, or one behind a word for a stop. The same end said again is no third. Then which two are meant is not ours to say.
     * Behind a word for a stop a name our map does not have counts too, when it is written like one, and so does "Smallville, KS". */
    function third(r) {
      function typed(t) { return t.typed || t.state && !t.added; }
      function same(t, p) { return !t.typed && want(t.city) === want(p.city) && !(t.state && p.state && t.state !== p.state); }
      for (var i = 0, t, j, g, p, ends, stop, word, known; i < n; i++) {
        if (i >= r.a && i < r.n) { i = r.n - 1; continue; }
        for (j = i; j > 0 && j !== r.n && !starts(j) && SMALL.test(w[j - 1]); j--) { /* back over the small words */ }
        p = j > 0 && j !== r.n && !starts(j) ? w[j - 1] : ''; stop = LOADAT.test(p) || DROPAT.test(p) || STOPAT.test(p); word = i > 0 && !sep[i] && JOIN.test(w[i - 1]); known = stop && piece(j - 1);
        ends = LOADAT.test(p) || !p && w[i - 1] === 'from' ? [r.p] : DROPAT.test(p) || !p && w[i - 1] === 'to' ? [r.d] : stop || word ? [r.p, r.d] : [];
        for (g = i; !stop && !word && cap(i) && !starts(g) && g !== r.n; g--) if (LOADAT.test(w[g - 1]) || DROPAT.test(w[g - 1])) { word = true; ends = [r.p, r.d]; }      // "drop half Joliet"
        t = town(i); if (t && (!t.is.city || !i && PLAIN.test(w[i]) && !typed(t.is))) t = null;
        if (t) { if (!ends.some(function (e) { return same(t.is, e); }) && (stop || word || (starts(i) || i === r.n) && (t.n === r.a || starts(t.n)) || typed(t.is))) return true; i = t.n - 1; continue; }
        if (stop && cap(i) && !known && !SMALL.test(w[i]) && !piece(i)) { for (j = i + 1; !starts(j) && cap(j); j++) { /* the rest of the name */ } if (starts(j) && !/^(on|by|ready)$/.test(w[i])) return true; }
        if (i && cap(i - 1) && !(i === r.n) && /^[A-Z]{2}$/.test(raw.slice(from[i], to[i])) && has(CODE, w[i].toUpperCase())) return true;
      }
      return false;
    }

    var all = o.stops || !o.map ? [] : routes(), route = all.length === 1 && !third(all[0]) ? all[0] : null, full = !all.length || !!route, seen = {}, kinds = '', a, r;
    if (all.length && !route) out.more = true; if (route || out.more) delete out.miss; if (!o.map && !o.stops) out.miss = true;
    if (route) { out.pickup = route.p; out.delivery = route.d; if (route.p.typed || route.d.typed) full = false; }
    for (a = 0; a < n;) {      // the parts, one after the other
      if (route && a === route.a) { kinds += ' route'; a = route.n; continue; }
      if (sep[a]) kinds += ',';
      r = run(a, route && a < route.a ? route.a : n); if (!r) { full = false; for (a++; !starts(a) && !(route && a === route.a); a++) { /* to its end */ } continue; }
      r.forEach(function (p) { if (p.put) kinds += ' ' + p.put; if (p.put === 'trailer' && seen.trailer && (p.is !== seen.trailer.is || p.or !== seen.trailer.or)) seen.trailer = { is: '' }; else if (p.put) { if (seen[p.put] && p.put !== 'open') full = false; seen[p.put] = p; } }); a = r.n;
    }
    if (seen.trailer) { if (!seen.trailer.is) full = false; else { out.trailer = seen.trailer.is; if (seen.trailer.or) out.trailer2 = seen.trailer.or; } }
    /* A day with no word for it is the ready day only when it is the only one, nothing speaks of a delivery, and it does not stand beside "need a quote". "Quote due Friday" is no delivery either. */
    if (seen.bare) { if (seen.day || seen.dayTo || seen.by || route && route.drop || /open,* bare|bare,* open/.test(kinds)) full = false; else seen.day = seen.bare; }
    if (o.stops && (seen.day || seen.by || seen.dayTo) || /open (day|by)/.test(kinds)) full = false;
    if (!full) { out.left = line(input); return out; }
    if (seen.day) out.day = seen.day.is; if (seen.dayTo) out.dayTo = seen.dayTo.is; if (seen.weight) out.weight = seen.weight.is; if (seen.tarps) out.tarps = seen.tarps.is; if (seen.what) { out.commodity = seen.what.is; if (seen.what.count) out.pieces = String(+seen.what.count); }
    if (seen.by) { out.by = seen.by.is; while (seen.by.name && out.day && out.by < out.day) { out.by = plus(out.by, 7); out.after = true; } }      // "ready Friday, deliver Monday": the Monday behind that Friday
    return out;
  }
  function poKey(v) { return String(v || '').toUpperCase().replace(/^\s*P\.?O\.?\s*#?/, '').replace(/[^A-Z0-9]/g, ''); }
  function poIn(note) { var m = /\bp\.?o\.?(?![a-z])(?: ?(?:#|no\.?|number))?:? ?([a-z0-9][\w\/-]*)/i.exec(note || ''); return m && /\d/.test(m[1]) ? m[1] : ''; }

  /* What a load, a tool, a link or an older draft knows and the form has no box for: plain lines for the big box. quote-read.js reads them back. */
  function feet_(v) { v = line(v); return /^\d+(\.\d+)?$/.test(v) ? v + ' ft' : v; }
  function plain(x) {
    var out = [], d = ['length_ft', 'width_ft', 'height_ft'].map(function (k) { return feet_(x[k]); }), how = line(x.load_method) || [x.pu && line(x.pu) + ' at pickup', x.de && line(x.de) + ' at delivery'].filter(Boolean).join(', ');
    function put(name, v) { v = line(v); if (v) out.push(name + ': ' + v); }
    put('Commodity', x.commodity); put('Pieces', x.pieces); put('Weight', x.weight_lb && (/[a-z#]/i.test(x.weight_lb) ? x.weight_lb : line(x.weight_lb) + ' lb'));
    if (d.every(Boolean)) out.push('Size: ' + d.join(' x ')); else ['Length', 'Width', 'Height'].forEach(function (n, i) { put(n, d[i]); });
    put('How it loads', how); put('Dock hours', x.dock_hours); put('PO', x.po); put('Target rate', x.target); put('How many trucks', x.trucks || x.truck_count);
    if (x.round) out.push('Round trip: yes'); if (x.share) out.push('Okay to share the trailer.');
    return out;
  }
  /* Those lines and the words that came with them, put under what stands in the big box. A line of the same name from the tool before gives way, so a changed plan does not stand there twice. */
  function under(have, x) {
    var add = plain(x), words = String(x.description || '').trim(), names = add.map(function (l) { return /^[A-Z][\w ]*:/.exec(l); }).filter(Boolean).map(function (m) { return m[0]; }), dims = /^(Size|Length|Width|Height):/;
    have = String(have || '').replace(/\r/g, ''); if (words && have.indexOf(words) >= 0) have = have.replace(words, '');
    if (add.length) have = have.split('\n').filter(function (l) { var m = /^[A-Z][\w ]*:/.exec(l); return !(m && (names.indexOf(m[0]) >= 0 || dims.test(l) && names.some(function (n) { return dims.test(n); })) || /^Piece \d+: .* x .* x /.test(l)); }).join('\n').replace(/From the steel weight figures on this site \(estimate\):\n(?:\d+ x .*(?:\n|$))*/, '');
    return [have.replace(/\n{3,}/g, '\n\n').trim(), add.join('\n'), words].filter(Boolean).join('\n');
  }
  var MAIL = /[^\s@,;<>()]+@[^\s@,;<>()]+\.[^\s@,;<>().]{2,}/;
  /* "Phone or email", one box. {phone, email, bad}: both can stand in it. bad: what to say when neither can be read. */
  function reach(v) {
    v = line(v); var m = MAIL.exec(v), rest = m ? v.replace(m[0], ' ') : v, n = rest.replace(/\D/g, '').length, out = { phone: '', email: m ? m[0] : '', bad: '' };
    if (n >= 7 && n <= 20) out.phone = line(rest.replace(/^[\s,;:/<>)-]+(?=[(+\d])|[\s,;:/<>-]+$/g, ''));
    if (!v) out.bad = 'Add a phone or an email.'; else if (/@/.test(rest)) out.bad = 'Check that email. It should look like name@company.com.'; else if (!out.phone && (!m || n)) out.bad = n ? 'Check that phone number. Include the area code.' : 'Add a phone or an email.';
    return out;
  }

  var GONE = ['commodity', 'pieces', 'weight_lb', 'length_ft', 'width_ft', 'height_ft', 'po', 'target', 'trucks', 'truck_count', 'dock_hours', 'load_method', 'pu', 'de', 'round', 'share'], CUT = ['flex', 'room', 'flexible_by', 'delivery_flexible', 'frequency', 'reply_by', 'heavy', 'load_kind', 'lm-forklift', 'lm-crane', 'lm-drives', 'lm-dock', 'lm-unsure', 'pasted', 'phone', 'email', 'trailer', 'pickup_zip', 'delivery_zip'];
  var pure = { standard: standard, lines: lines, text: text, hours: hours, miles: miles, tight: tight, tightSay: tightSay, trailersIn: trailersIn, statesOf: statesOf, zipIn: zipIn, line: line, date: date, plus: plus, commas: commas, old: old, read: read, poKey: poKey, poIn: poIn, plain: plain, under: under, reach: reach, HEAD: HEAD };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ what waits on this device */
  var DRAFT = 'efg-ask-draft:', SENT = 'efg-ask-pos:', TRY = 'efg-ask-try:', ME = 'efg-ask-me:', SITE = 'efg-quote-draft', who = '', mem = null;      // mem: the sample, nothing leaves the page.  SITE: the public form, one place and nobody's name on it
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return [DRAFT, SENT, TRY, ME].some(function (p) { return k.indexOf(p) === 0; }); }); }) || []; }
  function getItem(k) { var v = mem ? mem[k] : safe(function () { return JSON.parse(localStorage.getItem(k)); }); return v || null; }
  function setItem(k, v) { if (mem) { mem[k] = JSON.parse(JSON.stringify(v)); return true; } return safe(function () { localStorage.setItem(k, JSON.stringify(v)); return true; }) === true; }
  function dropItem(k) { if (mem) delete mem[k]; else safe(function () { localStorage.removeItem(k); }); }
  var PLACES = 6, pick_ = null;      // pick_: the place to open next. 0: none, an empty form
  function at_(n) { return who === SITE ? SITE : DRAFT + who + (n > 1 ? '#' + n : ''); }
  var keep = {
    inPage: function () { mem = mem || {}; },
    site: function () { who = SITE; PLACES = 1; },
    /* Whose request this is. What another person left here goes; another company of the same person keeps its own. */
    owner: function (uid, co) { pick_ = null; who = String(uid || '') + ':' + String(co || ''); keys().forEach(function (k) { if (k.indexOf(':' + uid + ':') < 0) dropItem(k); }); },
    wipe: function () { pick_ = null; keys().forEach(dropItem); who = ''; },
    /* More than one can wait: each has its own place, n. The newest comes first. */
    all: function () { var out = [], n, d; for (n = 1; n <= PLACES; n++) { d = old(getItem(at_(n))); if (d && (!d.fields || !(Date.now() - d.at < KEEP))) { keep.drop(n); d = null; } if (d) out.push({ n: n, d: d }); } return out.sort(function (a, b) { return b.d.at - a.d.at; }); },
    free: function () { for (var n = 1; n <= PLACES; n++) if (!getItem(at_(n))) return n; return 0; },
    save: function (n, d) { return !!n && !!(who || mem) && setItem(at_(n), d); },
    drop: function (n) { if (n) dropItem(at_(n)); },
    sent: function (po) { var a = getItem(SENT + who) || []; if (!poKey(po) || who === SITE) return; a = a.filter(function (x) { return x.po !== poKey(po); }).slice(-39); a.push({ po: poKey(po), at: Date.now() }); setItem(SENT + who, a); },
    sentAt: function (po) { return (getItem(SENT + who) || []).filter(function (x) { return x.po === poKey(po) && Date.now() - x.at < 180 * DAY; }).map(function (x) { return x.at; })[0] || 0; },
    /* What was sent and got no answer yet (file() in quote-page.js). With a list: it is kept. */
    tries: function (a) { if (a && (who || mem)) { if (a.length) setItem(TRY + who, a); else dropItem(TRY + who); } a = getItem(TRY + who); return a || !a && who ? (a || []).filter(function (x) { return x && Date.now() - x.at < KEEP; }) : null; },
    me: function (x) { if (x) { if (who && who !== SITE) setItem(ME + who, x); return x; } return getItem(ME + who) || {}; }      // the name and phone of the last request, so the portal asks once
  };
  /* A request that was saved before the form had this shape, in the shape of now. The public form's kept its boxes by id (f), the portal's had a part for the options (more). What has no box any more stands as plain lines in the big box. */
  function old(d) {
    var F = {}, m, add = [], x = {}, has_; if (!d || typeof d !== 'object') return null; if (!d.f && !d.fields) return d;
    if (d.f && !d.fields) {
      Object.keys(d.f).forEach(function (k) { F[k.replace(/^f-send-/, '')] = d.f[k]; }); if (d.pu) F.pu = d.pu; if (d.de) F.de = d.de; 
      (d.rows || []).forEach(function (r, i) { if (r && (r.l || r.w || r.h || r.wt)) add.push('Piece ' + (i + 1) + ': ' + [r.l, r.w, r.h].map(function (v) { return v || '?'; }).join(' x ') + (r.wt ? ', ' + r.wt + ' lb' : '')); });
      if (F.frequency) add.push('How often it ships: ' + F.frequency); if (F.reply_by) add.push('Best way to reach: ' + F.reply_by);
    } else {
      for (m in d.fields) F[m] = d.fields[m]; m = d.more; if (m) {
        ['po', 'share', 'round'].forEach(function (k) { if (m[k]) F[k] = m[k] === true ? 'Yes' : m[k]; }); if (m.plan) F.check = 'Yes';
        if (/^\d{4}-\d\d-\d\d/.test(m.by || '') && m.by.slice(0, 10) >= now()) add.push('Need the rate by: ' + sayDay(m.by.slice(0, 10), true));
        if (m.trailer2) F.trailer = [F.trailer, m.trailer2].filter(Boolean).join(', '); if (m.day2 && m.day2 >= now()) add.push('Could also be ready ' + sayDay(m.day2, true) + '.');
      }
    }
    if (F.urgent) { if (!(F.pickup_date === now())) { add.push('This one is urgent.'); delete F.urgent; } else F.pickup_latest = F.pickup_date; }      // the old button had no day: its word stays, and today is not made up
    if (anyDeck(F.trailer)) add.push(anyDeck(F.trailer)); has_ = trailersIn(F.trailer); if (has_.length && !F.trailers) F.trailers = has_.join('|'); if (F.load_kind === 'Price check') F.check = 'Yes'; if (!F.reach && (F.phone || F.email)) F.reach = [F.phone, F.email].map(line).filter(Boolean).join(', ');
    ['pickup', 'delivery'].forEach(function (k) { F[k + '_city'] = withZip(F[k + '_city'], F[k + '_zip']); if (!F[k + '_city']) delete F[k + '_city']; });
    GONE.forEach(function (k) { if (F[k]) x[k] = F[k]; delete F[k]; }); x.description = add.join('\n'); m = [under(F.description, x), String(F.pasted || '').trim()].filter(Boolean).join('\n\n'); if (m) F.description = m; CUT.forEach(function (k) { delete F[k]; });
    var out = { at: d.at || d.t, fields: F, stops: d.stops, files: d.files }; ['mem', 'tried', 'from'].forEach(function (k) { if (d[k]) out[k] = d[k]; }); return out;      // what the reader found, and that it may be here already: both outlive a reload
  }
  function withZip(city, zip) { city = line(city); zip = line(zip); return zip && city.indexOf(zip) < 0 ? (city ? city + ' ' : '') + zip : city; }

  /* ================================================================ on the page */
  var doc = root.document, waitMap = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getMap(src) {      // the same file the load page draws its map with. Without it: no miles, no list of towns, and the form works as before
    if (root.EFGMapData) return Promise.resolve(root.EFGMapData); if (!src) return Promise.resolve(null);
    if (!waitMap) waitMap = new Promise(function (ok) { var s = doc.createElement('script'); s.src = src; s.onload = function () { ok(root.EFGMapData || null); }; s.onerror = function () { waitMap = null; ok(null); }; doc.head.appendChild(s); });
    return waitMap;
  }
  function hasState(t) { t = line(t); return /\d{5}|,\s*[a-z]{2}|\b(mexico|canada)$/i.test(t) || !!S().place(t).state; }      // a ZIP, a state or province at the end, or anything behind a comma

  /* What the mail app gets when there is no form service, and what the page shows after sending. */
  var LABELS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['pickup_city', 'Pickup'], ['pickup_date', 'Earliest pickup'], ['delivery_city', 'Delivery'], ['delivery_date', 'Latest delivery'], ['trailer', 'Trailer'], ['tarps', 'Tarps'],
    ['commodity', 'Commodity'], ['weight_lb', 'Weight (lb)'], ['pieces', 'Pieces'], ['length_ft', 'Length (ft)'], ['width_ft', 'Width (ft)'], ['height_ft', 'Height (ft)'], ['load_method', 'How it loads and unloads'], ['dock_hours', 'Dock hours'], ['po', 'PO number'], ['urgent', 'Urgent'], ['attached', 'Files'], ['portal_email', 'Signed in as'], ['source', 'Source']];
  /* The fields of our office that are read out of the big box, and the word quote-read.js has for each. */
  var READ = [['commodity', 'commodity'], ['weight_lb', 'weight'], ['pieces', 'pieces'], ['length_ft', 'length_ft'], ['width_ft', 'width_ft'], ['height_ft', 'height_ft'], ['load_method', 'loading'], ['dock_hours', 'dock'], ['po', 'po']];
  var PASTED = 'Pasted email or load sheet:', WORDS = 'In their own words:', EACH = 'A rate for each', ONE = 'One rate, any of these works', UNSURE = 'Not sure', LATEST = ['pickup_latest', 'delivery_earliest'], DAYS = ['pickup_date', 'pickup_latest', 'delivery_earliest', 'delivery_date'], ENOUGH = 120, PAUSE = 1200;      // ENOUGH: letters in the big box that are a request by themselves

  /* mount(form, o): the one quote form comes alive.
   * o.map: address of the map file.  o.page: 'portal' knows who is asking.  o.files: false when this page has no road for a file.  o.loads() -> Promise of the customer's loads.  o.repeat(load): "Repeat a past shipment" was picked. */
  function mount(f, o) {
    if (!S() || !f || f.efgMore) return; o = o || {}; f.noValidate = true;
    function q(s) { return f.querySelector(s); }
    function all(s) { return [].slice.call(f.querySelectorAll(s)); }
    function m(k) { return q('[data-m="' + k + '"]'); }
    function note(k) { return q('.qf-note[data-k="' + k + '"]'); }
    /* These go as a line in the notes (lines() above) or in a field of another name, so the box gives up its own. The names are for a page without scripts. */
    all('[data-m],[data-tr]').forEach(function (e) { e.removeAttribute('name'); });
    var H = {}; ['trailer', 'phone', 'email'].concat(READ.map(function (x) { return x[0]; })).forEach(function (n) { var e = H[n] = doc.createElement('input'); e.type = 'hidden'; e.name = n; f.appendChild(e); });
    var chips = all('[data-tr]'), tarps = all('[name="tarps"]'), saved = q('.qf-saved'), got = q('.qf-got'), left = q('.qf-left'), desc = f.elements.description, you = q('.qf-you'), change = q('[data-change]'), loads = null, known = [], asked = {}, again = '', turn = 0, facts = {}, seen = null, soft = '', pasted = false, timer = 0, held = false, later = false, towned = '', told = [], came = null;      // came: the load that was carried in, {box: what it put in the boxes, lines: what it put in the big box, gone: what a text about another load took out}.  told: what a tool or a load of ours said, [field, value, its lines]. It stands as long as its lines do
   
    if (root.EFGTrailers) root.EFGTrailers.mount(f, picked, function (v) { chips.forEach(function (c) { if (c.value === v) c.click(); }); });      // "Which trailer fits?": the portal and its sample load it, the public page does not
    var files_ = o.files !== false && !!root.EFGAttach && !!q('[data-attach]');
    if (files_) root.EFGAttach.mount(f); else if (q('[data-attach]')) q('[data-attach]').hidden = true;
    function files() { return o.files === false || !f.elements.attached ? '' : f.elements.attached.value; }
    function val(n) { var e = control(n); return e ? line(e.value) : ''; }

    /* ---- the trailers. "Not sure" stands alone. */
    function picked() { return chips.filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); }
    function setTrailers(list) { chips.forEach(function (c) { c.checked = list.indexOf(c.value) >= 0; }); }
    function alone(c) { if (c.checked) chips.forEach(function (x) { if (x !== c && (c.value === UNSURE || x.value === UNSURE)) x.checked = false; }); }
    /* Two or more: one rate or a rate for each. With fewer there is nothing to ask, and no answer stays behind. */
    var modes = all('[name="quote_as"]'), under_ = doc.getElementById(chips[0].id.replace(/-tr-.*/, '-trailer-h')), SAY = under_.textContent;
    /* Under the rate boxes: the standard, or today only while the button is lit and the day is today. */
    var rate_ = doc.getElementById(m('valid').getAttribute('aria-describedby')), RATE = rate_.textContent;
    function sayRate() { var t = urge.checked && val('valid') === now() ? 'The rate for a pickup today is good for today only.' : RATE; if (rate_.textContent !== t) rate_.textContent = t; }
    /* Neither rate box is ever empty: the rate is needed today and good for 5 business days, or for today only while the button is lit. std: the day we filled in. Any other day is his. */
    var std = '', his_by = false;      // his_by: he picked the time, or a draft or a link brought it
    function rates(typing) {
      if (!m('by').value) { m('by').value = 'Today'; his_by = false; }
      var v = m('valid'), want = urge.checked ? now() : standard(now()); if (v.value && v.value !== std || !v.value && typing && doc.activeElement === v) return;
      std = want; if (v.value !== want) v.value = want;
    }
    m('valid').addEventListener('blur', function () { if (!m('valid').value) { rates(); fresh(); } });
    function mode() { return modes.filter(function (r) { return r.checked; }).map(function (r) { return r.value; })[0] || ''; }
    function askMode() { var on_ = picked().length > 1; if (!on_) { write('mode', ''); mark('mode', ''); } spot('mode').hidden = !on_; var t = mode() === ONE ? 'We send whichever one we source first.' : mode() ? 'You book the one you want.' : SAY; if (under_.textContent !== t) under_.textContent = t; }
    /* "Need this picked up today" is the Urgent button (urgent.js) and both pickup days. A second tap brings back the days that stood there. Any other pickup day takes the mark off. */
    var urge = f.elements.urgent, were = null, byWas = null;      // byWas: what stood under "Need the rate by" before the button said ASAP. null: that choice is his
    function pickDay(v) {      // the pickup day: the first pickup of a list, or the two boxes. With v it is set
      var a = S().on(f) && S().draft(f), s = a && a.filter(function (x) { return x.kind === 'pickup'; })[0]; if (a) { if (v && s) { s.day = v[0]; S().fill(f, a, true); } return [s && s.day || '']; }
      if (v) { write('pickup_date', v[0]); write('pickup_latest', v[1] || ''); } return [val('pickup_date'), val('pickup_latest')];
    }
    function isToday() { var d = pickDay(); return d[0] === now() && (!d[1] || d[1] === now()); }
    function light(on) { if (root.EFGUrgent && f.efgUrgent) root.EFGUrgent.set(f, on); else urge.checked = on; }
    function calm() { if (byWas !== null && val('by') === 'ASAP') write('by', byWas); byWas = null; were = null; }      // the mark is off: ASAP goes with it
    function today(on, tap) {      // tap: he pressed it. A draft or a link never changes the time he picked
      var by = val('by');
      if (on) { if (!isToday()) were = pickDay(); light(true); pickDay([now(), now()]); if (tap || !his_by || by === 'ASAP') { byWas = tap ? by : ''; write('by', 'ASAP'); } } else { light(false); if (isToday()) pickDay(were || ['', '']); calm(); } dayCheck();
    }
    urge.addEventListener('input', function () { today(urge.checked, true); }); m('by').addEventListener('change', function () { byWas = null; his_by = true; });

    /* ---- what the boxes say */
    function get() { var x = { trailers: picked(), mode: mode(), check: m('check').checked, today: urge.checked }; ['by', 'valid'].concat(LATEST).forEach(function (k) { x[k] = val(k); }); if (again) x.again = true; return x; }
    function ends() { var a = S().read(f); return a || ['pickup', 'delivery'].map(function (k) { var x = S().place(val(k + '_city')); x.day = val(k + '_date'); return x; }); }
    function words_() { return text(get()); }
    function show(el, t) { if (el.textContent !== t) el.textContent = t; el.hidden = !t; }
    function sync() {
      var r = reach(m('reach').value), nm; H.trailer.value = picked()[0] || ''; H.phone.value = r.phone; H.email.value = r.email;
      var lines_ = told.length ? desc.value.split('\n').map(line) : []; READ.forEach(function (x) { H[x[0]].value = facts[x[1]] || ''; }); told.forEach(function (t) { if (t[2].every(function (l) { return lines_.indexOf(line(l)) >= 0; })) H[t[0]].value = t[1]; }); if (!H.po.value) H.po.value = poIn(desc.value);
      if (q('[data-from]')) { nm = val('name') || r.email || r.phone; q('[data-from]').innerHTML = nm ? 'From <b>' + esc(nm) + '</b>' + (val('company') ? ', ' + esc(val('company')) : '') : 'Who is asking?'; }
    }
    function draw() {
      if (S().on(f)) moveDays(); if (urge.checked && !isToday()) { light(false); calm(); } askMode(); rates(true); sayRate(); q('[data-windows]').hidden = S().on(f); sync();
      show(note('today'), facts.today && !urge.checked ? 'It says pickup today. Press "Need this picked up today" above and we mark it urgent.' : '');
      show(note('long'), desc.value.length > desc.maxLength - 5 ? 'This is longer than fits here, so the end was cut. ' + (files_ ? 'Attach it as a PDF or Word file too.' : 'Send us the rest by email.') : ''); var a = ends(), my = ++turn;
      if (again && poKey(po()) !== again) { again = ''; show(note('po'), ''); }
      if (a.filter(function (s) { return s.day; }).length < 2) show(note('tight'), ''); else getMap(o.map).then(function (map) { if (my === turn) show(note('tight'), map ? tightSay(tight(map, a)) : ''); });
    }
    function fresh() { f.dispatchEvent(new Event('input', { bubbles: true })); }
    /* More than two stops: every stop has its own day, and these two boxes are out of sight. What stood in them stands in the big box then. */
    function moveDays() { if (urge.checked) write(LATEST[0], ''); var t = text({ pickup_latest: val(LATEST[0]), delivery_earliest: val(LATEST[1]) }); if (!t) return; desc.value = (desc.value.trim() ? desc.value.trim() + '\n' : '') + t.split('\n').slice(1).join('\n'); LATEST.forEach(function (k) { write(k, ''); mark(k, ''); }); }
    /* What hangs on the clock: the first day of the date boxes. */
    function tick() {
      DAYS.concat('valid').forEach(function (n) { var d = control(n); if (d.min !== now()) d.min = now(); }); rates(true);
    }

    /* ---- one box, by its key: the word in data-m, or the name */
    function control(k) { return m(k) || f.elements[k]; }
    function write(k, v) {
      if (k === 'trailers' || k === 'trailer') { setTrailers(Array.isArray(v) ? v : k === 'trailers' ? String(v).split('|') : trailersIn(v)); return; }
      if (k === 'by') { if (!v || [].some.call(m('by').options, function (x) { return x.value === v; })) m('by').value = v || ''; his_by = !!m('by').value; rates(true); return; }
      if (k === 'urgent') { today(!!v); return; }
      if (k === 'tarps' || k === 'mode') { (k === 'mode' ? modes : tarps).forEach(function (r) { r.checked = r.value === v; }); return; }
      var e = control(k); if (!e || !e.tagName || e.type === 'hidden' || e.type === 'file') return; if (e.type === 'checkbox') e.checked = !!v; else e.value = v;
    }
    function clear() { all('input,select,textarea').forEach(function (e) { if (/^(hidden|file|submit)$/.test(e.type)) return; if (/^(radio|checkbox)$/.test(e.type)) e.checked = false; else e.value = ''; }); }
    /* From a load, a tool or a link: only what it knows is changed. What the form has no box for stands as plain lines in the big box. */
    var BOXES = ['pickup_city', 'delivery_city', 'trailer', 'trailers', 'mode', 'tarps', 'by', 'valid', 'name', 'company', 'urgent', 'check'].concat(DAYS);
    function carry(x) {
      var before = desc.value.split('\n').map(line), box = {};
      BOXES.forEach(function (k) { if (x[k] != null && x[k] !== '' && !(DAYS.indexOf(k) >= 0 && !(x[k] >= now()))) write(k, x[k]); });
      ['pickup', 'delivery'].forEach(function (k) { var e = f.elements[k + '_city']; if (x[k + '_zip']) e.value = withZip(e.value, x[k + '_zip']); }); if (x.phone || x.email) write('reach', [x.phone, x.email].map(line).filter(Boolean).join(', '));
      told = READ.filter(function (r) { return line(x[r[0]]); }).map(function (r) { var o = {}; (/_ft$/.test(r[0]) ? ['length_ft', 'width_ft', 'height_ft'] : [r[0]]).forEach(function (k) { o[k] = x[k]; }); return [r[0], line(x[r[0]]).replace(/^([\d.]+) ft$/, function (a, b) { return b; }), plain(o)]; });
      desc.value = [under(desc.value, x), anyDeck(x.trailer)].filter(function (t, i, l) { return t && !(i && l[0].indexOf(t) >= 0); }).join('\n'); if (x.stops) S().fill(f, x.stops, true);
      CAME.forEach(function (k) { if ((x[k] || k === 'trailers' && x.trailer) && now_(k)) box[k] = now_(k); }); came = { box: box, lines: desc.value.split('\n').filter(function (l) { return line(l) && before.indexOf(line(l)) < 0; }), gone: null };
      draw(); work(false);
    }

    /* ---- what stands in the big box is read: at once when it was pasted or he leaves the box, and after a pause while he types.
     * made: what the text put in the boxes, so the next text can take it out again.  his: what he changed after that. */
    var made = {}, his = {};
    var CAME = ['pickup_city', 'delivery_city', 'trailers', 'mode', 'tarps'].concat(DAYS);
    function undo() { var was = made; made = {}; Object.keys(was).forEach(function (k) { if (now_(k) === was[k]) write(k, ''); }); }
    function setText(t) {      // the cursor stays at the letter it was at
      var v = desc.value, at = desc.selectionStart, mine = doc.activeElement === desc; if (v === t) return; desc.value = t; if (mine) { at = v.slice(0, at) === t.slice(0, at) ? at : Math.max(0, t.length - (v.length - at)); desc.setSelectionRange(at, at); }
    }
    /* His own words name two other towns than the load that was carried in: they are about another load. Then what they say goes before what that load had put in the boxes, and its own lines (weight, pieces) go out of the big box.
     * Asked anew each time the box is read, over everything that stands in it, so it is the same for a line typed in one go and for one typed with pauses. Words that no longer say so, or an emptied box, bring the old load back. A town typed by hand is his and stays. */
    function other(map, on_) {
      if (!came || !map) return; var gone = came.gone, own_, r, a, k_; undo(); came.gone = null;
      if (gone) Object.keys(gone.box).forEach(function (k) { if (free(k)) write(k, gone.box[k]); });
      own_ = desc.value.split('\n').filter(function (l) { return !line(l) || came.lines.map(line).indexOf(line(l)) < 0; }).join('\n').replace(/^\n+/, '');
      if (!on_ && map && line(own_) && root.EFGRead) try { r = root.EFGRead.read(own_, { today: now(), map: map }); } catch (e) { r = null; }
      a = ['pickup', 'delivery'].map(function (k) { return r && !r.more && r[k] && withZip(name(r[k]), r[k].zip); }); k_ = ['pickup_city', 'delivery_city'];
      if (!a[0] || !a[1] || !k_.every(function (k) { return came.box[k] && now_(k) === came.box[k]; }) || k_.every(function (k, i) { return same(now_(k), a[i]); })) { if (gone && gone.lines) setText(gone.lines + (desc.value ? '\n' + desc.value : '')); return; }
      if (r.trailers) k_.push('trailers', 'mode'); if (r.tarps) k_.push('tarps'); if (r.day || r.dayTo || r.byFrom || r.by) k_ = k_.concat(DAYS);
      gone = { box: {}, lines: gone && gone.lines || own_ !== desc.value.replace(/^\n+/, '') && came.lines.join('\n') || '' }; k_.forEach(function (k) { if (came.box[k] && now_(k) === came.box[k]) { gone.box[k] = now_(k); write(k, ''); } });
      came.gone = gone; setText(own_);
    }
    function hadSay() {      // what the other load had, for the line under the big box
      var g = came && came.gone, b = g && g.box, days; if (!g) return ''; days = DAYS.filter(function (k) { return b[k]; }).map(function (k) { return sayWeek(b[k]); });
      return 'Before, the form had ' + [b.pickup_city + ' to ' + b.delivery_city, b.trailers && b.trailers.split('|').map(function (t) { return /^(RGN|Conestoga)$/.test(t) ? t : t.toLowerCase(); }).join(', '), b.tarps && (b.tarps === 'No' ? 'no tarps' : 'tarps')].concat(days, g.lines.split('\n').map(function (l) { return line(l.replace(/^[A-Z][\w ]*: /, '')).slice(0, 60); })).filter(Boolean).join(', ') + '.';
    }
    function free(k) { return !now_(k) && !his[k]; }
    function now_(k) { return k === 'trailers' ? picked().join('|') : k === 'tarps' ? (f.elements.tarps.value || '') : k === 'mode' ? mode() : control(k).value; }
    function work(fill) {      // -> Promise, when it is read
      var t = desc.value, on_ = S().on(f); if (seen && seen.t === t && seen.on === on_ && (seen.fill || !fill)) return Promise.resolve(); if (fill && held) { later = true; return Promise.resolve(); } if (!line(t) && !(fill && came && came.gone)) { take({}, fill, t, on_); return Promise.resolve(); }
      return getMap(o.map).then(function (map) { if (!f.isConnected || desc.value !== t) return; if (fill && held) later = true; else scan(map, fill); });
    }
    function scan(map, fill) { if (fill) other(map, S().on(f)); var t = desc.value, on_ = S().on(f), r = {}; try { if (root.EFGRead && line(t)) r = root.EFGRead.read(t, { today: now(), map: map, stops: on_ }); } catch (e) { r = { broke: true }; if (root.console) root.console.error(e); } take(r, fill, t, on_); }
    function take(r, fill, t, on_) { seen = { t: t, on: on_, fill: fill }; facts = r; tick(); if (fill) put(r); else say('', ''); draw(); if (fill) fresh(); }
    function pending() { return seen ? !(seen.t === desc.value && seen.on === S().on(f)) : !!line(desc.value); }      // also when the box was just emptied: what it filled in has to go first
    /* A press on Get my quote takes the cursor out of the box he was in. What that fills in would move the button away under his finger, and the press would be lost. So the big box waits until the press is over.
     * Anything else that moves the button in that moment (a city that is set): a press that went down on the button and up on the same spot is a press on it. */
    var send_ = q('button[type=submit]'), down = null, up = 0;
    function letGo() { clearTimeout(up); down = null; held = false; if (later) { later = false; if (f.isConnected && pending()) work(true); } }
    send_.addEventListener('pointerdown', function (e) { if (e.button) return; clearTimeout(up); down = { x: e.clientX, y: e.clientY }; held = true; });
    doc.addEventListener('pointerup', function () { if (held) { clearTimeout(up); up = setTimeout(letGo, 400); } }, true);      // on a phone the click comes a moment after the finger is up
    doc.addEventListener('pointercancel', function () { if (held) letGo(); }, true);
    doc.addEventListener('click', function (e) {
      if (!down || !e.detail) return; var d = down, lost = !send_.contains(e.target) && Math.abs(e.clientX - d.x) < 12 && Math.abs(e.clientY - d.y) < 12; down = null; if (lost && f.isConnected && !f.hidden) send_.click(); clearTimeout(up); up = setTimeout(letGo, 0);
    }, true);
    function put(r) {
      var out = [], quest = '', due = '', a, b, days; undo();
      function set(k, v, say) { if (!v || !free(k)) return; write(k, v); if (now_(k)) { made[k] = now_(k); out.push(say); } }
      if (r.pickup && r.delivery && !S().on(f)) {
        a = ['pickup', 'delivery'].map(function (k) { return withZip(name(r[k]), r[k].zip); }); b = ['pickup', 'delivery'].map(function (k, i) { var v = val(k + '_city'); return !v || same(v, a[i]); });
        if (b[0] && b[1]) ['pickup', 'delivery'].forEach(function (k, i) { var c = k + '_city'; if (!free(c)) return; write(c, a[i]); made[c] = now_(c); mark(c, ''); out.push((i ? 'delivery ' : 'pickup ') + a[i]); if (r[k].which) quest += ask(c, name(r[k]), r[k].which); });      // he typed another town: then this text may be about another load, and the other town is not taken either
      }
      if (!S().on(f)) {      // the four days belong together: when one of them does not go with what he typed, none is taken
        days = [['pickup_date', r.day, 'earliest pickup '], ['pickup_latest', r.dayTo, 'latest pickup '], ['delivery_earliest', r.byFrom, 'earliest delivery '], ['delivery_date', r.by, 'latest delivery ']]; b = {}; days.forEach(function (d) { b[d[0]] = val(d[0]) || (his[d[0]] ? '' : d[1] || ''); });
        if (!Object.keys(dayErrors(b)).length) days.forEach(function (d) { set(d[0], d[1], d[2] + (d[1] ? sayWeek(d[1]) : '')); });
      }
      set('trailers', r.trailers && r.trailers.join('|'), r.trailers && r.trailers.map(function (t) { return t === 'RGN' || t === 'Conestoga' ? t : t.toLowerCase(); }).join(r.mode === 'any' ? ' or ' : ' and '));
      if (made.trailers && r.trailers.length > 1 && r.mode) set('mode', r.mode === 'any' ? ONE : EACH, r.mode === 'any' ? 'one rate for any of them' : 'a rate for each');
      set('tarps', r.tarps, r.tarps === 'No' ? 'no tarps' : 'tarps');
      if (made.trailers) mark('trailer', '');
      if (r.rate && !his_by && !his.by && !urge.checked && r.rate !== val('by')) { m('by').value = made.by = r.rate; due = 'Need the rate by: ' + r.rate + '.'; }      // the box stands under his words, so it has its own sentence
      if (r.deck && !r.more && !picked().length) quest += '<p class="qf-deck"><b>Pick the trailer.</b></p>';      // his words name one, and it is not clear which
      say([out.length ? 'Filled in above: ' + out.join(', ') + '.' : r.more ? 'This looks like more than one load or stop, so we left the boxes above alone.' : '', due].filter(Boolean).join(' '), quest, r.clash, hadSay());
    }
    function sizeSay() {      // "40 ft long", "20 ft x 8 ft x 9 ft"
      var r = facts, d = ['length_ft', 'width_ft', 'height_ft'], n = d.filter(function (k) { return r[k]; }), size = n.length === 1 ? feet_(r[n[0]]) + { length_ft: ' long', width_ft: ' wide', height_ft: ' tall' }[n[0]] : n.map(function (k) { return feet_(r[k]); }).join(' x '); return size;
    }
    function factLine() {      // "12 of steel beams, 40 ft long, 42,000 lb"
      var r = facts, size = sizeSay();
      return [[r.pieces && (r.commodity ? r.pieces : r.pieces + (r.pieces === '1' ? ' piece' : ' pieces')), r.commodity].filter(Boolean).join(r.commodity && /^\d/.test(r.commodity) ? ' of ' : ' '), size, r.weight && r.weight + ' lb'].filter(Boolean).join(', ');
    }
    /* Under the big box: what it filled in, a question about a town, and one quiet line of what was read. */
    function say(t, quest, clash, had) {
      var what = [factLine(), facts.po && 'PO ' + facts.po].filter(Boolean).join(', ');
      var h = (t ? '<p><b>' + esc(t) + '</b></p>' : '') + (clash ? '<p><b>The pickup and delivery days in it do not go together, so we left the days empty.</b></p>' : '') + (had ? '<p class="qf-had">' + esc(had) + '</p>' : '') + (quest || '') + (facts.broke ? '<p>We could not read all of this here. Check the boxes above. Your words still go to us whole.</p>' : '') + (what ? '<p class="qf-read">We read: ' + esc(what) + '.</p>' : ''); if (got.efgSaid !== h) got.innerHTML = got.efgSaid = h;
    }
    function same(v, w) { var x = S().place(v), y = S().place(w); return want(x.city || v) === want(y.city || w) && !(x.state && y.state && x.state !== y.state); }
    function ask(k, city, list) { return '<span class="qf-q" data-k="' + k + '"><b>' + esc(city) + ': which one?</b> ' + (list.length > 6 ? '<label class="qf-sr" for="' + f.elements[k].id + '-w">State or province</label><select id="' + f.elements[k].id + '-w" data-w="' + k + '"><option value="">State</option>' + list.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select>' : list.map(function (s) { return '<button type="button" class="qf-pick" data-w="' + k + '" value="' + s + '">' + s + '</button>'; }).join('')) + '</span>'; }
    function choose(el, v) { var k = el.getAttribute('data-w'), e = f.elements[k], x = el.closest('.qf-q'), next; e.value = S().place(e.value).city + ', ' + v; made[k] = e.value; x.parentNode.removeChild(x); got.efgSaid = null; next = got.querySelector('.qf-pick,.qf-q select') || desc; next.focus(); draw(); fresh(); }
    got.addEventListener('click', function (e) { if (e.target.className === 'qf-pick') choose(e.target, e.target.value); });
    got.addEventListener('change', function (e) { e.stopPropagation(); if (e.target.value) choose(e.target, e.target.value); });
    got.addEventListener('input', function (e) { e.stopPropagation(); });
    function byHand(e) {      // a box he changes himself is his. A town he types answers the question that was open for it
      var t = e.target, k, x, w = got.querySelector('.qf-deck'); if (w && picked().length) { w.parentNode.removeChild(w); got.efgSaid = null; } if (t === f || !t.getAttribute) return; k = t.hasAttribute('data-tr') ? 'trailers' : t.name === 'quote_as' ? 'mode' : t.getAttribute('data-m') || t.name;
      if (has(made, k) && now_(k) !== made[k]) { delete made[k]; his[k] = 1; } x = t.name && got.querySelector('.qf-q[data-k="' + t.name + '"]'); if (x) { x.parentNode.removeChild(x); got.efgSaid = null; }
    }
    desc.addEventListener('focus', function () { getMap(o.map); });
    desc.addEventListener('paste', function (e) { var t = ''; try { t = e.clipboardData.getData('text'); } catch (x) { /* read below */ } setTimeout(function () { his = {}; if (t.length > 60 || /\n/.test(t.trim())) pasted = true; work(true); }, 0); });
    desc.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { work(true); }, PAUSE); if (!line(desc.value)) pasted = false; });
    desc.addEventListener('change', function () { clearTimeout(timer); work(true); });

    /* ---- is it ready to go? Every box that needs a look says so itself, and the first one gets the cursor. */
    function spot(n) { return q('[data-f="' + n + '"]'); }
    function mark(n, msg) {
      var w = spot(n), e = w && w.querySelector('.qf-err'), c = n === 'trailer' ? q('.qf-chips') : n === 'mode' ? w.querySelector('.qf-seg') : w && w.querySelector('input,select,textarea'), id; if (!w || !msg && !e) return;
      if (!e) { e = doc.createElement('p'); e.className = 'err qf-err'; e.id = (n === 'trailer' || n === 'mode' ? chips[0].id.replace(/-tr-.*/, '-' + n) : c.id) + '-err'; c.parentNode.insertBefore(e, c.nextSibling); }
      w.classList.toggle('bad', !!msg); if (e.textContent !== msg) e.textContent = msg; e.hidden = !msg; id = (c.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== e.id; });
      if (msg) { c.setAttribute('aria-invalid', 'true'); id.unshift(e.id); } else c.removeAttribute('aria-invalid'); if (id.length) c.setAttribute('aria-describedby', id.join(' ')); else c.removeAttribute('aria-describedby');
    }
    function dayErrors(d) {
      var out = {}, a = d.pickup_date, b = d.pickup_latest, c = d.delivery_earliest, z = d.delivery_date;
      if (a && b && b < a) out.pickup_latest = 'This is before the earliest pickup. Check the two days.'; if (a && c && c < a) out.delivery_earliest = 'This is before the earliest pickup. Check the two days.';
      if (z && (c && z < c || a && z < a)) out.delivery_date = 'This is before the earliest ' + (c && z < c ? 'delivery' : 'pickup') + '. Check the two days.';
      if (b && z && b > z && !out.pickup_latest && !out.delivery_date) out.pickup_latest = 'This is after the latest delivery. Check the two days.';
      DAYS.forEach(function (k) { if (d[k] && d[k] < now()) out[k] = 'Pick today or a later day.'; }); return out;
    }
    function dayCheck() { var d = {}, e; DAYS.forEach(function (k) { d[k] = val(k); }); e = S().on(f) ? {} : dayErrors(d); DAYS.forEach(function (k) { mark(k, e[k] || ''); }); return e; }
    /* A file, or words that name a place or are as long as a mail, are a request by themselves: then no city, day or trailer is asked for. */
    function enough() { return !!files() || !!line(desc.value) && !!(facts.more || facts.places || facts.pickup || line(desc.value).length >= ENOUGH); }
    function check() {      // the names of the boxes that need a look, from the top of the page down
      var out = [], lift = enough() || soft && soft === desc.value, unsure = picked().indexOf(UNSURE) >= 0, r = reach(m('reach').value), t = line(desc.value), days, open_;
      function put_(n, msg) { mark(n, msg); if (msg) out.push(n); }
      tick();
      ['pickup', 'delivery'].forEach(function (k) { var c = val(k + '_city'); put_(k + '_city', lift ? '' : !c ? 'Add the ' + k + ' city.' : !hasState(c) ? 'Add the state too, like Grand Rapids, MI.' : ''); });
      days = dayCheck(); DAYS.forEach(function (k) { if (days[k]) out.push(k); });
      put_('trailer', lift || picked().length ? '' : 'Pick a trailer. Not sure is fine.');
      askMode(); put_('mode', picked().length > 1 && !mode() ? 'Pick one: one rate, or a rate for each.' : '');
      open_ = out.length && t && out.every(function (n) { return /_city$|^trailer$/.test(n); });
      put_('description', !unsure || files() ? '' : !t ? 'Tell us what it is and how big, so we can pick the trailer.' : !/\d/.test(t) ? 'Add how big it is too, so we can pick the trailer. Your best guess is fine.' : '');
      put_('rate_valid', val('valid') && val('valid') < now() ? 'Pick today or a later day.' : '');
      if (o.page !== 'portal') put_('name', val('name') ? '' : 'Add your name.'); put_('reach', r.bad);
      soft = open_ ? desc.value : soft === desc.value ? soft : '';      // he wrote something, so the next press sends it without them
      return out.sort(function (a, b) { return spot(a).compareDocumentPosition(spot(b)) & 4 ? -1 : 1; });
    }
    function openYou(on) { if (!you) return; you.hidden = !on; change.setAttribute('aria-expanded', String(on)); change.textContent = on ? 'Done' : 'Change'; }
    if (change) change.addEventListener('click', function () { openYou(you.hidden); if (!you.hidden) f.elements.name.focus(); });
    function go(n) {      // to the box, wherever it stands
      if (/^(pickup|delivery)_/.test(n) && S().on(f)) { S().open(f, n); return; } if (you && you.contains(spot(n))) openYou(true);
      var e = n === 'trailer' ? chips[0] : spot(n).querySelector('input,select,textarea'); e.focus(); if (e.scrollIntoView) e.scrollIntoView({ block: 'center' });
    }
    function ready() { rates(); var a = check(); show(left, a.length > 1 ? a.length + ' things to fix. Each one is marked above.' + (soft ? ' Or press Get my quote again to send it as it is.' : '') : soft && a.length ? 'Or press Get my quote again to send it as it is.' : ''); if (a.length) { go(a[0]); return false; } return !askTown() && !askAgain(); }
    /* A town that could be in more states is asked once more at Send. The press after that sends it as it stands. */
    function askTown() {
      var c = ['pickup_city', 'delivery_city'].filter(function (n) { var e = f.elements[n]; return !S().on(f) && line(e.value) && e.efgAsk === e.value; }), w = c.map(function (n) { return n + f.elements[n].value; }).join('|');
      if (c.length && w !== towned) { towned = w; show(left, 'Which ' + (c.length > 1 ? 'towns' : 'town') + '? The ZIP code belongs to another town. Pick one above, or press Get my quote again to send it as it is.'); go(c[0]); return true; } if (c.length) return false;
      var a = [].slice.call(got.querySelectorAll('.qf-q')), k = a.map(function (x) { return x.getAttribute('data-k') + f.elements[x.getAttribute('data-k')].value; }).join('|'), b; if (!a.length || k === towned) return false; towned = k;
      show(left, 'Which ' + (a.length > 1 ? 'towns' : 'town') + '? Pick the state above, or press Get my quote again to send it as it is.'); b = a[0].querySelector('button,select'); b.focus(); if (b.scrollIntoView) b.scrollIntoView({ block: 'center' }); return true;
    }
    f.addEventListener('input', function (e) {
      var w = e.target !== f && e.target.closest && e.target.closest('.bad[data-f]'); if (w && DAYS.indexOf(w.getAttribute('data-f')) < 0) mark(w.getAttribute('data-f'), ''); left.hidden = true; byHand(e);
      if (enough()) ['pickup_city', 'delivery_city', 'trailer'].forEach(function (k) { mark(k, ''); });
    });
    f.addEventListener('change', function (e) { byHand(e); if (DAYS.indexOf(e.target.getAttribute && (e.target.getAttribute('data-m') || e.target.name)) >= 0) dayCheck(); });

    /* ---- the same PO twice */
    function po() { return facts.po || poIn(desc.value); }
    function askLoads() { if (!loads && o.loads) loads = Promise.resolve(o.loads()).then(function (l) { known = l || []; return known; }, function () { loads = null; return []; }); return loads || Promise.resolve([]); }
    function askAgain() {      // true: the question stands on the page and nothing goes. The next press goes
      var p = po(), k = poKey(p), was, hit; if (!k || asked[k]) return false;
      hit = known.filter(function (l) { return (l.refs || []).some(function (r) { return r.kind === 'po' && poKey(r.value) === k; }) || poKey(l.po) === k; })[0]; was = keep.sentAt(p); if (!hit && !was) return false;
      asked[k] = 1; again = k; show(note('po'), 'PO ' + line(p).replace(/^\s*P\.?O\.?[\s#:-]*/i, '') + ' is already on ' + (hit ? 'load ' + hit.id + (hit.origin && hit.origin.city ? ', ' + name(hit.origin) + ' to ' + name(hit.dest) : '') : 'a request you sent on ' + sayDay(iso(new Date(was)))) + '. Did you mean to send it again? If so, press Get my quote once more.'); return true;
    }

    /* ---- "Repeat a past shipment": the loads he has, newest first as they come. */
    var rep = q('[data-repeat]');
    if (rep && o.repeat) askLoads().then(function (l) {
      var b = rep.querySelector('button'), p = rep.querySelector('.fld'), s = rep.querySelector('select'); l = l.filter(function (x) { return x.origin && x.origin.city && x.dest && x.dest.city; }).slice(0, 60); if (!l.length || !f.isConnected) return;
      l.forEach(function (x, i) { var e = doc.createElement('option'); e.value = String(i); e.textContent = name(x.origin) + ' to ' + name(x.dest) + ', load ' + x.id + (x.po ? ', PO ' + x.po : ''); s.appendChild(e); }); rep.hidden = false;
      b.addEventListener('click', function () { p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); if (!p.hidden) s.focus(); });
      ['input', 'change'].forEach(function (k) { s.addEventListener(k, function (e) { e.stopPropagation(); if (k === 'change' && s.value) o.repeat(l[+s.value]); }); });
    });

    /* ---- what goes. In the notes, from the top: the stops, the options, and his own words, whole. */
    function own() { var t = desc.value.replace(/\r/g, '').trim(); return t && (pasted || /^\s*(?:from|sent|subject|to):.*\n[\s\S]*^\s*(?:from|sent|subject|to):/im.test(t) ? PASTED : WORDS) + '\n' + t; }
    function send(fd) { var t = [words_(), own()].filter(Boolean).join('\n\n'); if (t) fd.set('description', t); fd.delete('quote_as'); S().put(fd, f); }      // the answer on the trailers is a line in the notes
    function compose() {      // for his own mail app, when there is no form service
      var st = S().words(f), many = picked().length > 1;
      var L = LABELS.map(function (l) { var k = l[0], v = k === 'trailer' && many ? '' : k === 'tarps' ? now_(k) : k === 'urgent' ? (f.elements.urgent.checked ? 'Yes, truck needed ASAP' : '') : val(k); if (v && date(v)) v = sayWeek(v); return v ? l[1] + ': ' + v : ''; }).filter(Boolean).join('\n');
      return [st, words_(), L, own()].filter(Boolean).join('\n\n');
    }
    /* What stands on his copy of the request (quote-paper.js), in the order of the form. A row with no answer is left out. */
    function sheet() {
      var a = ends(), st = S().on(f) && S().read(f), p = a.filter(function (s) { return s.kind !== 'delivery'; })[0] || a[0], z = a.filter(function (s) { return s.kind === 'delivery'; }).pop() || a[a.length - 1], t = picked().map(function (x, i) { return i && !/^(RGN|Conestoga)$/.test(x) ? x.toLowerCase() : x; }), w = desc.value.trim(), by = val('by');
      function place(s, k) { return name(s) || val(k + '_city'); }
      return { pickup: place(p, 'pickup'), delivery: place(z, 'delivery'), ready: st ? sayRange(p.day, p.day) : sayRange(val('pickup_date'), val('pickup_latest')), due: st ? sayRange(z.day, z.day) : sayRange(val('delivery_earliest'), val('delivery_date')), rows: [
        ['', [['Company', val('company')], ['Contact', [val('name'), H.phone.value, H.email.value].filter(Boolean).join(', ')]]],
        ['Load details', [['Stops', st ? S().words(f).split('\n').slice(1).join('\n') : ''], ['Trailer', t.join(mode() === ONE ? ' or ' : ', ') + (t.length > 1 && mode() === EACH ? '. A rate for each.' : '') || (facts.deck ? 'As in your words' : '')], ['Tarps', now_('tarps')], ['Load', factLine()], ['Loading', [facts.loading, facts.dock].filter(Boolean).join('. ')], ['PO number', H.po.value], [pasted ? 'Your email or load sheet' : 'Your words', w], ['Files', files()]]],
        ['Quote', [['Need this picked up today', urge.checked ? 'Yes' : ''], ['Need the rate by', by], ['Rate valid through', urge.checked && val('valid') === now() ? 'Today only' : sayLong(val('valid'))], ['Just a price check', m('check').checked ? 'Yes' : '']]]
      ].map(function (g) { return [g[0], g[1].filter(function (r) { return r[1]; })]; }).filter(function (g) { return g[1].length; }) };
    }
    /* Before anything is shown or sent, and when the form starts again. */
    function tidy() { made = {}; his = {}; again = ''; soft = ''; asked = {}; facts = {}; seen = null; pasted = false; were = null; byWas = null; towned = ''; told = []; came = null; say('', ''); left.hidden = true; all('.qf-note').forEach(function (e) { e.textContent = ''; e.hidden = true; }); all('[data-f].bad').forEach(function (w) { mark(w.getAttribute('data-f'), ''); }); openYou(false); tick(); draw(); }

    f.addEventListener('change', function (e) { if (e.target.hasAttribute('data-tr')) alone(e.target); }, true);
    chips.forEach(function (c) { c.addEventListener('input', function () { alone(c); }); });
    tarps.forEach(function (r) {      // a second tap takes the answer out again
      var was = false; function hold() { was = r.checked; } r.parentNode.addEventListener('pointerdown', hold); r.addEventListener('keydown', function (e) { if (e.key === ' ') { hold(); if (was) { e.preventDefault(); r.checked = false; off(); } } });
      function off() { ['input', 'change'].forEach(function (k) { r.dispatchEvent(new Event(k, { bubbles: true })); }); }
      r.addEventListener('click', function (e) { if (was && e.detail) { r.checked = false; off(); } was = false; });
    });
    f.addEventListener('input', function () { draw(); if (poKey(po())) askLoads(); }); f.addEventListener('change', draw);
    f.addEventListener('reset', function () { setTimeout(tidy, 0); }); f.addEventListener('focusin', tick);
    f.efgMore = { get: get, words: words_, ready: ready, put: send, compose: compose, sheet: sheet, size: sizeSay, carry: carry, write: write, clear: clear, tidy: tidy, picked: picked, isToday: isToday, mem: function (x) { if (x) { made = x.made || {}; if (made.by && val('by') !== made.by) { delete made.by; his.by = 1; } came = x.came || null; told = x.told || []; } return { made: made, came: came, told: told }; }, before: function (v) { if (v !== undefined) byWas = v; return byWas; }, po: po, std: function () { return std; }, page: o.page, files: files, pending: pending, scan: scan, work: work, map: function () { return getMap(o.map); },
      saved: function (t, fn) { if (saved.efgSaid === t) return; saved.efgSaid = t; saved.textContent = t ? t + ' ' : ''; if (t && fn) { var b = doc.createElement('button'); b.type = 'button'; b.className = 'qf-link'; b.textContent = 'Start over'; b.addEventListener('click', fn); saved.appendChild(b); } } };
    if (o.page === 'portal') { var me = keep.me(); if (me.name && !val('name')) f.elements.name.value = me.name; if (me.phone) m('reach').value = [me.phone, val('reach')].filter(Boolean).join(', '); }
    tick(); draw();
  }
  function on(f) { return f && f.efgMore; }
  function name(p) { return p && p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }
  /* He pressed Send before the big box was read: it is read first, then it goes. Nothing waits longer than this. */
  root.addEventListener && root.addEventListener('submit', function (e) {
    var f = e.target, M = on(f), over = false; if (!M || !M.pending()) return; e.preventDefault(); e.stopImmediatePropagation(); if (f.efgHold) return; f.efgHold = true;
    function send(map) { if (over) return; over = true; f.efgHold = false; if (!f.isConnected || f.hidden) return; M.scan(map, true); if (f.requestSubmit) f.requestSubmit(); else f.querySelector('button[type=submit]').click(); }
    setTimeout(function () { send(root.EFGMapData || null); }, 2500); M.map().then(function (map) { setTimeout(function () { send(map); }, 0); });      // not inside this submit: a browser drops a second one that starts before the first is over
  }, true);

  /* The half-filled request. grab: everything typed. back: it goes into an empty form. A day that has passed stays out, and so do files: a page cannot keep them. */
  function grab(f) {
    var d = { at: Date.now(), fields: {} }, s = S().draft(f), t = on(f).picked();
    [].forEach.call(f.elements, function (e) {
      var k = e.getAttribute('data-m') || e.name; if (!k || /^(hidden|submit|button|file)$/.test(e.type) || k === 'botcheck' || e.hasAttribute('data-tr')) return;
      if (e.type === 'checkbox') { if (e.checked) d.fields[k] = 'Yes'; } else if (e.type === 'radio') { if (e.checked) d.fields[k === 'quote_as' ? 'mode' : k] = e.value; } else if (line(e.value)) d.fields[k] = e.value;
    });
    if (d.fields.valid === on(f).std()) delete d.fields.valid; if (d.fields.by === 'Today' && !d.fields.urgent) delete d.fields.by;      // what the form fills in by itself is nothing he typed
    if (d.fields.urgent && on(f).before() !== null) d.fields.by_was = on(f).before();      // what "Need the rate by" said before the today button
    if (t.length) d.fields.trailers = t.join('|'); if (s) d.stops = s; if (on(f).files()) d.files = on(f).files(); d.mem = JSON.parse(JSON.stringify(on(f).mem())); return d;
  }
  function back(f, d) {
    var today = now(), stops_ = Array.isArray(d.stops) && d.stops.map(function (s) { var o = {}, k; for (k in s) if (k !== 'day' || s[k] >= today) o[k] = s[k]; return o; }), M = on(f); M.clear();
    function week(t) { var x = new Date(t); return plus(iso(x), -x.getDay()); }
    function late(v) { return /^To/.test(v) && iso(new Date(d.at)) !== today || v === 'This week' && week(d.at) !== week(Date.now()); }      // a time that was true on another day
    var was = typeof d.fields.by_was === 'string' ? d.fields.by_was : null;
    Object.keys(d.fields).forEach(function (k) { var v = d.fields[k]; if (/^(urgent|by_was)$/.test(k) || k === 'by' && late(v) || typeof v !== 'string' && v !== true || /^\d{4}-\d\d-\d\d$/.test(v) && v < today) return; M.write(k, v); });
    if (stops_) S().fill(f, stops_, true); if (d.fields.urgent && M.isToday()) { M.write('urgent', true); M.before(was); } else if (was !== null) M.write('by', late(was) ? '' : was); if (d.mem) M.mem(d.mem); f.dispatchEvent(new Event('input', { bubbles: true })); M.work(false);
  }
  function shape(f) { var d = grab(f); return JSON.stringify([d.fields, d.stops]); }
  /* From now on this form keeps itself, and what waited goes back in. Called when the page has filled the form with what it knows.
   * o.open()  draws the form again.  o.carry: the request came from a load or a tool. It never takes the place of one that waits: it has a place of its own, and the other one gets a line to open it. */
  function route(d) { var a = d.fields.pickup_city, b = d.fields.delivery_city; return a && b ? line(a) + ' to ' + line(b) : line(a || b || ''); }
  function offer(p, others, open) {
    others.forEach(function (x) { var r = route(x.d), s = doc.createElement('span'); s.innerHTML = (x.d.tried ? 'A request you sent may not have come in' : 'A request you started is still here') + (r ? ': ' + esc(r) : '') + '. <button class="qf-link" type="button">Open that one</button>'; p.appendChild(s); s.querySelector('button').addEventListener('click', function () { pick_ = x.n; open(); }); });
  }
  function wait(f, o) {
    if (!on(f)) return; var c = o.carry, all = keep.all(), want = pick_, first = c && c.first || shape(f), p = doc.createElement('p'), mine, n, others, tried; pick_ = null; if (c && !c.place && c.same) c.place = all.filter(function (x) { return x.d.tried && x.d.from === c.same; }).map(function (x) { return x.n; })[0];      // asked again from the same quote or load after no answer: it is the same request, not one more
    mine = all.filter(function (x) { return c ? x.n === c.place : want === null || x.n === want; })[0] || null; n = mine ? mine.n : 0; others = all.filter(function (x) { return x !== mine; }); tried = !!(mine && mine.d.tried || c && c.kept && c.kept.tried); p.className = 'qf-kept'; if (c) c.first = first;
    if (mine) back(f, mine.d); else if (c && c.kept) back(f, c.kept);
    function over() { keep.drop(n); pick_ = 0; if (c) c.kept = null; o.open(); }
    if (mine && !c) { p.innerHTML = '<span>You started this request on ' + sayDay(iso(new Date(mine.d.at))) + '.' + (tried ? '' : ' Nothing has been sent yet.') + (mine.d.files ? ' Attach your file again: ' + esc(mine.d.files) + '.' : '') + ' <button class="qf-link" type="button">Start over</button></span>'; p.querySelector('button').addEventListener('click', over); }
    offer(p, others, o.open); [].forEach.call(f.parentNode.querySelectorAll('.qf-kept'), function (x) { x.parentNode.removeChild(x); }); if (p.firstChild) f.parentNode.insertBefore(p, f);
    function save() {
      if (!f.isConnected || f.hidden) return; var g = grab(f); if (tried) g.tried = true; if (c && c.same) g.from = c.same; if (c) c.kept = g;
      if (!tried && JSON.stringify([g.fields, g.stops]) === first) { keep.drop(n); on(f).saved(''); return; }
      n = n || keep.free(); if (c) c.place = n; on(f).saved(!keep.save(n, g) ? '' : mem ? 'Kept in this page while you look around. In the real portal it waits on your device.' : 'Saved on this device as you type. You can finish it later.' + (g.files ? ' Files are not saved.' : ''), over);
    }
    on(f).stay = function () { tried = true; save(); [].forEach.call(f.parentNode.querySelectorAll('.qf-kept'), function (x) { [].forEach.call(x.querySelectorAll('span'), function (s) { [].forEach.call(s.childNodes, function (n) { if (n.nodeType === 3) n.nodeValue = n.nodeValue.replace(' Nothing has been sent yet.', ''); }); }); }); };      // sent, and no answer came: it waits as it is, and nobody says that nothing was sent
    on(f).tried = function () { return tried; };
    on(f).leave = function () { keep.drop(n); pick_ = 0; };
    on(f).gone = function () {      // sent: this one waits no more. Another one that waits is offered again
      keep.drop(n); n = 0; if (p.parentNode) p.parentNode.removeChild(p); p = doc.createElement('p'); p.className = 'qf-kept'; offer(p, keep.all(), o.open); var b = f.parentNode.querySelector('.done .again'); if (p.firstChild && b) { b.parentNode.insertBefore(p, b); b.addEventListener('click', function () { pick_ = 0; }, true); }
    };
    if (!f.efgSave) ['input', 'change'].forEach(function (k) { f.addEventListener(k, function () { f.efgSave(); }); }); f.efgSave = save; if (mine) save();
  }
  function sent(f) { if (!on(f)) return; keep.sent(on(f).po()); if (on(f).page === 'portal' && (line(f.elements.name.value) || f.elements.phone.value)) keep.me({ name: line(f.elements.name.value), phone: f.elements.phone.value }); if (on(f).gone) on(f).gone(); }
  /* The newest request that waits here, for a page that is not the form: {n, route, tried}. open(n): the form opens with that one. */
  function waiting() { var x = keep.all()[0]; return x ? { n: x.n, route: route(x.d), tried: !!x.d.tried } : null; }
  function leave(f) { if (on(f) && on(f).leave) on(f).leave(); }      // "Start with an empty form": this one is not wanted, and none of the others opens by itself

  function stay(f) { if (on(f) && on(f).stay) on(f).stay(); }
  function tried_(f) { return !!(on(f) && on(f).tried && on(f).tried()); }      // it went out before and nobody said that it came

  /* The public form: one place on this device, no sign-in. x: what a link or a tool of ours brought. */
  function site(f, x, o) {
    keep.site(); mount(f, o); if (!on(f)) return;
    function again() { f.reset(); on(f).clear(); on(f).write('urgent', false); on(f).tidy(); begin(); }
    function begin() { wait(f, { open: function () { again(); f.elements.pickup_city.focus(); } }); }
    on(f).again = again; begin(); if (x && Object.keys(x).length) { on(f).carry(x); f.dispatchEvent(new Event('input', { bubbles: true })); }
    if (root.EFGUrgent) root.EFGUrgent.sync(f);
  }

  root.EFGMore = { mount: mount, site: site, wait: wait, sent: sent, stay: stay, tried: tried_, tries: keep.tries, leave: leave, waiting: waiting, open: function (n) { pick_ = n; }, owner: keep.owner, wipe: keep.wipe, inPage: keep.inPage };
  for (var k in pure) root.EFGMore[k] = pure[k];
})(typeof window === 'object' ? window : this);
