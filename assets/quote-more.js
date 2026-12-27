/* The quiet part of the quote request in the portal: one line that fills the form, "More options", two plain notes, and a request that waits. Plain JavaScript, no libraries, no server.
 *
 * Used by portal.js (signed in) and portal-sample.js (the sample). The public form does not load this file.
 * A request that uses none of it leaves the page exactly as it did before: the same boxes, the same mail, the same copy for our office.
 *
 * HOW IT GOES   As plain words in the notes, under the first line "Request options:", one fact on a line, always in the order and the shape of lines() below. Our office finds them by that first line, so the shape is fixed.
 *               The list of stops (stops.js) stands above it, the customer's own words below. Deliver by is a box of the form itself.
 * WHAT IS KEPT  A half-filled request and the PO numbers sent from here, on this device, apart by person and by company. Gone when it is sent, at sign out, when somebody else signs in, or after 30 days. The sample keeps them in the page only.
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
  function sayDay(s, year) { var d = date(s); return d ? MON[d.getMonth()] + ' ' + d.getDate() + (year ? ', ' + d.getFullYear() : '') : ''; }
  function sayWeek(s) { return WK[date(s).getDay()] + ', ' + sayDay(s, +s.slice(0, 4) !== new Date().getFullYear()); }      // the year stands there whenever it is not this one

  /* ================================================================ the words our office gets
   * x: {by: '2026-12-30 12', plan, trailer2, day2, any, share, round, po, again}.  r: what the form says: {trailer, day, from, to, today}. */
  function week(day, today) {      // "any day this week": Monday to Friday of the week of the ready day, never a day that is over
    var d = date(day) || date(today), w = d.getDay(), mon = plus(iso(d), w === 0 ? 1 : w === 6 ? 2 : 1 - w), from = mon < today ? today : mon; return [from, plus(mon, 4)];
  }
  function lines(x, r) {
    var out = [], m = /^(\d{4}-\d\d-\d\d) (12|17)$/.exec(x.by || ''), w;
    if (m) out.push('Need the rate by: ' + sayDay(m[1], true) + ', ' + (m[2] === '12' ? '12:00 PM' : '5:00 PM') + ' CT');
    if (x.plan) out.push('Planning only: yes');
    if (x.trailer2 && x.trailer2 !== r.trailer) out.push('Two ways, trailer: ' + (r.trailer || 'not picked') + ' or ' + x.trailer2);
    if (date(x.day2) && x.day2 !== r.day) out.push('Two ways, ready day: ' + (sayDay(r.day, true) || 'not picked') + ' or ' + sayDay(x.day2, true));
    if (x.any) { w = week(r.day, r.today); out.push('Ready any day: ' + sayDay(w[0], true) + ' to ' + sayDay(w[1], true)); }
    if (x.share) out.push('Share the trailer: okay');
    if (x.round) out.push('Round trip: yes, also ' + (r.to || 'the delivery') + ' to ' + (r.from || 'the pickup'));
    if (line(x.po)) out.push('PO: ' + line(x.po).slice(0, 60));
    if (x.again) out.push('Same PO as before: yes, sent again on purpose');
    return out;
  }
  function text(x, r) { var a = lines(x, r); return a.length ? HEAD + '\n' + a.join('\n') : ''; }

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
    if (!t) return ''; if (t.order) return 'The delivery day is before the pickup day. Please check the two dates.';
    return 'This looks tight. It is about ' + commas(t.miles) + ' miles by road, and one driver needs about ' + t.need + (t.need === 1 ? ' hour' : ' hours') + (t.need > 8 ? ', required breaks and rest included' : '') + '. You can still send it.';
  }

  /* ================================================================ which trailer
   * The most each one takes, in inches and pounds: the "max" of EFGQuote.TRAILERS in quote-tools.js for the first four, and what hotshot-freight.html says for the hotshot. Its 20,000 lb is no limit of a rig: no figure we hold for a hotshot goes higher, so only above it is anything said, and no number is named. tools/test-portal-g1.js holds them together. */
  var MOST = { 'Flatbed': { h: 104, l: 636, wt: 48000 }, 'Step deck': { h: 128, l: 636, wt: 48000 }, 'RGN': { h: 144 }, 'Conestoga': { h: 98, l: 624, wt: 44000 }, 'Hotshot': { h: 120, l: 480, wt: 20000 } };
  /* "8' 6\"", "8.5", "8 ft 6 in", "102 in". A bare number is feet, as the form says. Inches, or null. */
  function size(v) {
    var s = String(v || '').toLowerCase().replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').replace(/''/g, '"').replace(/\s+/g, ' ').trim(), m;
    if ((m = /^(\d+(?:\.\d+)?) ?(?:"|in\.?|inch|inches)$/.exec(s))) return +m[1];
    if ((m = /^(\d+(?:\.\d+)?) ?(?:'|ft\.?|feet|foot)?(?: ?-? ?(\d+(?:\.\d+)?) ?(?:"|in\.?|inch|inches)?)?$/.exec(s))) return m[2] && !/['fo]/.test(s) && +m[2] >= 12 ? null : +m[1] * 12 + (+m[2] || 0);
    return null;
  }
  function pounds(v) { var m = /^(\d+(?:\.\d+)?) ?(k)? ?(?:lbs?\.?|pounds?|#)?$/i.exec(String(v || '').replace(/,/g, '').trim()); return m ? +m[1] * (m[2] ? 1000 : 1) : null; }
  function feet(n) { var f = Math.floor(n / 12), i = Math.round((n - f * 12) * 10) / 10; return (f ? f + ' ft' : '') + (i || !f ? (f ? ' ' : '') + i + ' in' : ''); }
  function fits(name, d) { var m = MOST[name]; return (!d.h || d.h <= m.h) && (!d.l || !m.l || d.l <= m.l) && (!d.wt || !m.wt || d.wt <= m.wt); }
  /* A better trailer for this size, or ''. Nothing is said when the trailer takes it, when no size is known, or when no standard trailer does. A height over 20 feet was meant in inches: nothing is said of that either. */
  function better(trailer, d) {
    var m = MOST[trailer], why = '', use = '', lim = ''; if (!m || trailer === 'RGN' || d.h > 240) return '';
    if (d.h > m.h) { why = feet(d.h) + ' tall'; lim = { 'Flatbed': '8 ft 6 in', 'Step deck': '10 ft', 'Conestoga': '8 ft', 'Hotshot': '10 ft' }[trailer] + ' tall'; use = trailer === 'Flatbed' || trailer === 'Conestoga' ? ['Step deck', 'RGN'] : ['RGN']; }
    else if (m.l && d.l > m.l) { if (trailer !== 'Hotshot' || d.l > MOST.Flatbed.l) { if (d.l > 960 || d.h > MOST.Flatbed.h) return ''; return at(feet(d.l) + ' long', 'a stretch', trailer, feet(m.l) + ' long'); } why = feet(d.l) + ' long'; lim = '40 ft long'; use = ['Flatbed', 'Step deck']; }
    else if (m.wt && d.wt > m.wt) { why = commas(Math.round(d.wt)) + ' lb'; lim = trailer === 'Hotshot' ? '' : commas(m.wt) + ' lb'; use = trailer === 'Conestoga' || !lim ? ['Flatbed', 'Step deck'] : []; }
    if (!why) return ''; use = use.filter(function (u) { return fits(u, d); })[0]; if (!use) return '';
    return at(why, use === 'RGN' ? 'an RGN' : 'a ' + use.toLowerCase(), trailer, lim);
  }
  function at(why, use, trailer, lim) { return 'At ' + why + ', ' + use + ' may fit better. A ' + trailer.toLowerCase() + (lim ? ' usually takes up to about ' + lim : ' carries less than a full size trailer') + '. You can send it either way.'; }

  /* ================================================================ one line
   * read(text, {today, map, stops}) -> {pickup, delivery, trailer, trailer2, day, by, after, weight, more, miss, left}.
   * ALL OR MODEST   Understood in full: every word of the line belongs to a piece in piece() or to the two towns, and no day is open. Then towns, trailer, days and weight are filled, and left is ''.
   *                 Anything else, one word is enough: only the two towns and the trailer are filled, no day and no weight, and left is the whole line as typed. So no list of words that can do harm is needed. To teach it something, add a piece.
   * pickup, delivery: {city, state, zip}.   added: we put the state there.   which: the states it could be, and none is taken.   typed: town and state as typed, when our map has no such town in that state.
   * day, by: '2027-01-07'.   after: the delivery day was moved behind the ready day.
   * more: there may be more than one pickup or delivery. Then no town is filled.   miss: a town beside a "to" or a dash, and no two towns read.   stops: the form has a list of stops, so towns and days are not read. */
  var TRAILERS = { flatbed: 'Flatbed', stepdeck: 'Step deck', dropdeck: 'Step deck', doubledrop: 'Double drop', rgn: 'RGN', removablegooseneck: 'RGN', lowboy: 'RGN', conestoga: 'Conestoga', hotshot: 'Hotshot', stretch: 'Stretch', heavyhaul: 'Heavy haul' };
  var MONTHS = /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/, WEEKDAYS = /^(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?$/;
  var READY = /^(?:ready|pick-?up|pick up|loads?|available)$/, DROP = /^(?:deliver|delivery|due|del|arrive)$/;
  var WEIGHT = /^(?:total )?(?:weight )?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k)? ?(?:lbs?|pounds)(?: total)?$/;
  var POLITE = /^(?:please|pls|thanks|thank you|hi|hello)$/, OPEN = /^(?:quote|(?:(?:i|we) )?need an? (?:quote|rate|truck))(?: please)?(?: for| on)?$/;      // how a request can open. It asks for nothing the form does not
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
    /* w: the words, small, with no full stop or colon behind them. sep[i]: what stands between word i and the one before it: '' (nothing), ',', ';' or '-'. A comma inside a number belongs to it. */
    var w = [], from = [], to = [], sep = [], next = ',', re = /(?:\d,(?=\d{3}(?!\d))|[^\s,;])+|[,;]/g, m, n;
    while ((m = re.exec(raw))) { if (/^[,;]$/.test(m[0])) next = m[0]; else if (m[0] === '-') next = next || '-'; else { n = m[0].replace(/[.!:]+$/, '') || m[0]; w.push(n.toLowerCase()); from.push(m.index); to.push(m.index + n.length); sep.push(next); next = ''; } }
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
    function piece(i) {
      var j, k, a, b, x, on;
      for (k = 2; k > 0; k--) if (READY.test(x = said(i, k)) || DROP.test(x)) { j = i + k; on = !sep[j] && /^(on|by)$/.test(w[j]); if (on) j++; a = !sep[j] && day(j); return a && (on || !a.num || !/^load/.test(x)) ? { n: a.n, put: READY.test(x) ? 'day' : 'by', is: a.is, name: a.name } : null; }      // "load 1/2" can be half a load
      if ((a = day(w[i] === 'on' && !sep[i + 1] ? i + 1 : i))) return a.num ? null : { n: a.n, put: 'bare', is: a.is };
      for (k = 7; k > 0; k--) { x = said(i, k); if (OPEN.test(x)) return { n: i + k, put: 'open' }; if (POLITE.test(x)) return { n: i + k, put: '' }; if ((m = WEIGHT.exec(x))) { x = Math.round(+m[1].replace(/,/g, '') * (m[2] ? 1000 : 1)); return x >= 100 && x <= 2e6 ? { n: i + k, put: 'weight', is: commas(x) } : null; } }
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
          if (/^[A-Z]{2}$/.test(x) && has(CODE, x)) { if (up || (/^(IN|ON|OR|ME)$/.test(x) ? free && st.indexOf(x) >= 0 && (over || x !== 'OR') : /^(OK|HI)$/.test(x) ? st.indexOf(x) >= 0 : over || st.indexOf(x) >= 0)) { p.state = x; e++; } }      // "in", "on", "or", "me", "ok" and "hi" are words first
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
    function nice(t) { if (want(t) === 'newyorkcity') return 'New York'; return t === t.toLowerCase() ? t.replace(/(^|[\s-])([a-z])/g, function (all, x, y) { return x + y.toUpperCase(); }) : t.charAt(0).toUpperCase() + t.slice(1); }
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
    if (seen.bare) { if (seen.day || seen.by || route && route.drop || /open,* bare|bare,* open/.test(kinds)) full = false; else seen.day = seen.bare; }
    if (o.stops && (seen.day || seen.by) || /open (day|by)/.test(kinds)) full = false;
    if (!full) { out.left = line(input); return out; }
    if (seen.day) out.day = seen.day.is; if (seen.weight) out.weight = seen.weight.is;
    if (seen.by) { out.by = seen.by.is; while (seen.by.name && out.day && out.by < out.day) { out.by = plus(out.by, 7); out.after = true; } }      // "ready Friday, deliver Monday": the Monday behind that Friday
    return out;
  }

  /* ================================================================ one line, as people write it
   * talk(text, o) -> what read() gives, and more: the count of trucks, the day, the weight, the size, the tarps, the first truck and the minutes apart, out of an ordinary sentence.
   * read() above finds the two towns and stops at the first word it does not know. Here the rest of the sentence is looked through for facts that are said in a plain way. A fact goes in its box only when the sentence has ONE of it:
   * two weights, two days with no word for which is which, a "not over" or an "about to" in front, and the box stays empty. The whole sentence always goes in the notes, and the form shows what was read.
   * likely: the state is the one of the large city with that name. The form says so and offers the others.  day_said: 'next Tuesday', which people mean in two ways: the form asks for a look. */
  var HOME = {}; ('AL Birmingham,Mobile,Huntsville,Montgomery;AR Little Rock,Fort Smith,Blytheville;AZ Phoenix,Tucson,Mesa;CA Los Angeles,San Diego,Sacramento,Fresno,Oakland,Stockton,Fontana,Long Beach,San Jose,Bakersfield;CO Denver,Colorado Springs;FL Jacksonville,Tampa,Orlando,Miami,Lakeland;GA Atlanta,Savannah,Macon,Augusta;IA Des Moines,Davenport,Cedar Rapids,Sioux City;ID Boise;IL Chicago,Joliet,Peoria,Rockford,Springfield,Champaign,Decatur;IN Gary,Indianapolis,Fort Wayne,South Bend,Evansville,Hammond,Lafayette;KS Wichita,Topeka;KY Louisville,Lexington,Bowling Green;LA New Orleans,Baton Rouge,Shreveport,Lake Charles;' +
    'MA Boston,Worcester;MD Baltimore;MI Detroit,Grand Rapids,Kalamazoo,Lansing,Flint,Holland,Muskegon,Saginaw,Battle Creek;MN Minneapolis,Duluth,Saint Paul;MO Kansas City,Saint Louis,Joplin;MS Jackson,Gulfport;MT Billings;NC Charlotte,Raleigh,Greensboro;ND Fargo,Bismarck,Williston;NE Omaha,Lincoln;NJ Newark;NM Albuquerque;NV Las Vegas,Reno;NY Buffalo,Albany,Syracuse,Rochester;OH Cleveland,Columbus,Cincinnati,Toledo,Dayton,Akron,Canton,Youngstown;OK Tulsa,Oklahoma City;OR Portland,Eugene;PA Pittsburgh,Philadelphia,Harrisburg,Allentown,Erie,Scranton;SC Charleston,Columbia,Greenville,Spartanburg;SD Sioux Falls,Rapid City;TN Nashville,Memphis,Knoxville,Chattanooga;TX Dallas,Houston,San Antonio,Austin,Fort Worth,El Paso,Laredo,Midland,Odessa,Corpus Christi,Lubbock,Amarillo,Beaumont;UT Salt Lake City,Ogden;VA Richmond,Norfolk,Roanoke;WA Seattle,Tacoma,Spokane;WI Milwaukee,Madison,Green Bay,Janesville;WV Charleston')
    .split(';').forEach(function (x) { x.slice(3).split(',').forEach(function (c) { if (!has(HOME, want(c))) HOME[want(c)] = x.slice(0, 2); }); });
  var NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, NW = 'two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
  var DECK = 'flat ?beds?|step ?-?decks?|drop ?-?decks?|double ?-?drops?|rgns?|removable goosenecks?|low ?-?boys?|conestogas?|hot ?-?shots?|stretch(?:es)?|heavy hauls?';
  var DAYW = '(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|satur|sat|sun)(?:day)?', MONW = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  var LOOSE = /(?:\b(?:not|max|maximum|under|over|below|above|less than|more than|at least|at most|up to|limit(?: of| is)?|no more than|capacity(?: of)?|between|plus or minus|holds?|takes?)|[-\u2013~]|\bto) ?$/;      // what stands in front of a number that is no fact about this load
  function one_(list, same) { var a = list.filter(function (x, i) { return list.map(same || String).indexOf((same || String)(x)) === i; }); return a.length === 1 ? a[0] : null; }
  /* "3000 lbs each Gary IN to Tulsa OK": read() wants the route to stand by itself. Here one "to" between two towns of our map is enough, when there is only one, each town has a capital letter or its state, and no third place is typed with a state. */
  function between(raw, o) {
    var w = raw.replace(/[,;:!?()]/g, ' ').replace(/\s+/g, ' ').trim().split(' '), found = [], typed = 0, i;
    function code(x) { x = String(x || '').replace(/\./g, ''); return /^[A-Z]{2}$/.test(x) && has(CODE, x) ? x : ''; }
    function town_(a, st) { var t = a.join(' '), l = statesOf(o.map, t), c = code(st), zip = !c && zipIn(st || '', l); if (!l.length || !a.every(function (x) { return /^[A-Za-z][A-Za-z.'-]*$/.test(x); }) || !c && !zip && !/^[A-Z]/.test(t) || !c && PLAIN.test(t.toLowerCase()) || c && l.indexOf(c) < 0) return null; var p = { city: t === t.toLowerCase() ? t.replace(/(^|[ -])([a-z])/g, function (x) { return x.toUpperCase(); }) : t }; if (c || zip) { p.state = c || zip; if (zip) p.zip = st; } else if (l.length === 1) { p.state = l[0]; p.added = true; } else p.which = l; return p; }
    for (i = 1; i < w.length - 1; i++) {
      if (code(w[i]) && /^[A-Z]/.test(w[i - 1])) typed++;
      if (!/^(to|->|>)$/i.test(w[i])) continue; var k, a = null, b = null, e = i, st = '';
      if (code(w[i - 1]) || /^\d{5}$/.test(w[i - 1])) { st = w[i - 1]; e = i - 1; } for (k = 4; k > 0 && !a; k--) if (e - k >= 0 && (a = town_(w.slice(e - k, e), st))) a.at = e - k;
      for (k = 4; k > 0 && !b; k--) if (i + k < w.length) b = town_(w.slice(i + 1, i + 1 + k), code(w[i + 1 + k]) || (/^\d{5}$/.test(w[i + 1 + k]) ? w[i + 1 + k] : ''));
      if (a && b && /^(?:via|through|thru|and|or|then|plus)$/i.test(w[a.at - 1])) return null;      // "Gary via Joliet to Tulsa": which one is the pickup is not ours to say
      if (a && b) found.push([a, b]);
    }
    if (code(w[w.length - 1])) typed++; return found.length === 1 && typed <= 2 ? found[0] : null;
  }
  /* Tarps, 'Yes', 'No' or '' for not sure. Each part of the sentence that names a tarp is read by itself. Yes and No are said only for the ways of writing listed here. A question, a doubt, or anything else leaves the box empty: the words are in the notes. */
  var TARP = 'tarp(?:s|ed|ing)?', LEN = "(?:\\d+ ?-?(?:ft|foot|feet|') ?)?(?:(?:steel|lumber|smoke|coil|machinery|drop|full|good|waterproof) )*", NEEDED = "(?:needed|required|req'?d|necessary|wanted|used)", UN = '(?:un(?:necessary|needed|required|wanted)|refused|declined)',
    NOT = "(?:no|non|not|never|without|cannot|\\w+n't|dont|doesnt|didnt|wont|cant|isnt|arent|aint|wouldnt|shouldnt)", NEED = '(?:need(?:s|ed)?|requir(?:es?|ed)|wants?|wanted|uses?|used|have|has|had|be|to|for|any|a|the|it|them|this|load|necessary|get|gets|being)',
    NO_TARP = new RegExp('\\b' + NOT + '[ -](?:' + NEED + ' )*' + LEN + TARP + '\\b(?! no\\b)|\\buntarped\\b|\\b' + UN + ' to tarp\\b|\\b' + TARP + '(?: ' + NEEDED + ')?(?: (?:is|are|do|does|will be))? ?[:=-]? ?(?:(?:(?:no|none|never|not|n)|(?:free|less)(?: load)?)(?= ?$)|' + UN + '\\b|' + NOT + ' (?:be )?' + NEEDED + '(?!\\w))|\\btarpless\\b'),
    YES_TARP = new RegExp('\\b(?:with|and|plus|needs?|needed|requir(?:es?|ed|ing)|wants?|use|must be|(?:has|have|needs?) to be|should be|will be|please) (?:(?:a|the|to|be|have|it|load|to be) )*' + LEN + TARP + '\\b|(?:^|\\b(?:' + DECK + '|lbs?|pounds?|\\dk) )' + LEN + TARP + '(?= ?$| (?:ready|pick|deliver|on (?:it|top|this|the)))|\\d ?-?(?:ft|foot|feet|\') ?' + LEN + 'tarps?\\b|\\btarped\\b|\\btarp (?:it|this|them|the)\\b|\\b' + TARP + '(?: (?:is|are|will be))? ?[:=-]? ?(?:yes|y(?= ?$)|please|a must|' + NEEDED + ')(?!\\w)'),
    ANY_NOT = new RegExp('(?:^|[^\\w])(?:' + NOT + '|' + UN + '|none|nope|nor|neither|zero|skip)(?![\\w])', 'g'),
    MAY = new RegExp('\\b(?:if|unless|maybe|might|optional|possibly|unsure|sure|forget|only|just|whether|wonder\\w*|ask\\w*|extra|was|were|already|last|comes?|came)\\b|n\\/a|\\bor (?:\\w+ )?(?:un)?tarp|\\b(?:with|w) ?(?:and|or|&|\\/) ?without\\b|\\bwithout (?:and|or|&) with\\b|\\b(?:do|does|did|is|are|am|will|would|should|shall|can|could|must) (?:we|i|it|they|he|this|that|these|the|a|our|your)\\b.*tarp|\\b(?:do|does|did|will|would|should) you\\b.*tarp|\\b(?:how|what|which|who|why|when)\\b.*tarp');
  function tarp(s) {
    var said = {}; s = s.replace(/\bw ?\/ ?o(?:ut)?\b\.?|\bwo\b(?= tarp)/g, 'without').replace(/\bw ?\/ ?/g, 'with ').replace(/[,?] ?(?=(?:no|none|never|n|un(?:necessary|needed)|refused|not (?:needed|required|necessary)) ?(?:$|[,;.!]))/g, ' ').replace(/\btarp\w*(?: \w+)?\?/g, function (x) { return 'maybe ' + x.slice(0, -1); });      // "tarps, no" is one part
    s.split(/[,;.!?\n]+|\bbut\b/).forEach(function (p) { p = line(p); if (!/\b(?:un)?tarp(?:s|ed|ing|less)?\b/.test(p)) return; var n = (p.match(ANY_NOT) || []).length; said[MAY.test(p) || n > 1 ? '' : NO_TARP.test(p) ? 'No' : !n && YES_TARP.test(p) ? 'Yes' : ''] = 1; });
    s = Object.keys(said); return s.length === 1 ? s[0] : '';
  }
  /* "Eugene, Oregon" is "Eugene, OR": a state that is spelled out behind a town of that state is the state, also when a town somewhere has that name. Not "Lincoln, Kansas City". */
  function spelled(raw, map) {
    if (!map) return raw; var w = raw.split(' '), i, k, c, st, t; function bare(a) { return a.join(' ').replace(/[,;.:!?]+$/, ''); }
    for (i = 1; i < w.length; i++) for (c = 3; c > 0; c--) {
      t = bare(w.slice(i, i + c)); if (i + c > w.length || !/^[a-z]{4,}(?: [a-z]+)*$|^(?:new|west|north|south) [a-z]+$/i.test(t)) continue; st = S().place('X, ' + t); st = st && st.city === 'X' && st.state; if (!st) continue;
      if (i + c < w.length && !/[,;.]$/.test(w[i + c - 1]) && (/^d\.?c\b/i.test(w[i + c]) || statesOf(map, bare([t, w[i + c]])).length)) break;
      for (k = Math.min(4, i); k > 0; k--) { var a = w.slice(i - k, i), n = bare(a); if (!/[,;]/.test(n) && statesOf(map, n).indexOf(st) >= 0 && !(PLAIN.test(n) && !/[.,;]$/.test(a[k - 1]))) { w[i - 1] = w[i - 1].replace(/,$/, '') + ','; w.splice(i, c, st + (/[,;.:!?]+$/.exec(w[i + c - 1]) || [''])[0]); k = 0; } }
      break;
    }
    return w.join(' ');
  }
  function talk(input, o) {
    var raw = line(input), clear = spelled(raw, o.map), out = read(clear, o), s, m, re, list, x, bare, had = { trailer: out.trailer, day: out.day, by: out.by, weight: out.weight };
    if (!out.pickup && !out.more && !o.stops && o.map && (x = between(clear, o))) { out.pickup = x[0]; out.delivery = x[1]; delete out.miss; }
    ['pickup', 'delivery'].forEach(function (k) { var p = out[k], h = p && p.which && !p.typed && HOME[want(p.city)]; if (h && p.which.indexOf(h) >= 0) { p.state = h; p.likely = true; } });
    s = ' ' + raw.toLowerCase().replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').replace(/[\u2013\u2014]/g, '-') + ' ';
    function each(re, fn) { re.lastIndex = 0; while ((m = re.exec(s))) { fn(m, s.slice(0, m.index + (/^\W/.test(m[0]) ? 1 : 0)), s.slice(m.index + m[0].length)); if (!m[0]) re.lastIndex++; } }

    /* how many trucks: "2 flatbeds", "twelve trucks". Not "2 trucks a day" */
    list = []; each(new RegExp('\\b(\\d{1,3}|' + NW + ') ?(?:x )?(?:(?:more|full|loaded|separate) )?(?:' + DECK + '|trucks?|truck ?loads?|loads|trailers)\\b', 'g'), function (m, a, b) { var n = +m[1] || NUM[m[1]]; if (n > 0 && n < 201 && !LOOSE.test(a) && !/\b(?:load|truck|stop|door|gate|pro|po|order|#) ?$/.test(a) && !/^ ?(?:a|per|each|every) (?:day|week|month)|^ ?(?:daily|weekly)/.test(b)) list.push(n); });
    x = one_(list); if (x > 1 && !(out.pickup && /\ba (?:single|second) truck\b/.test(s))) out.trucks = x;

    /* the trailer, also as "flatbeds" */
    if (!out.trailer && !o.noTrailer) {
      list = []; each(new RegExp('\\b(' + DECK + ')\\b', 'g'), function (m, a) { var k = m[1].replace(/[ -]/g, '').replace(/^stretches$/, 'stretch').replace(/s$/, ''); if (has(TRAILERS, k) && !/\b(?:not?|no|without|haul|hauling|move|moving|ship|shipping|used|new|buy|bought|selling|sold) (?:an? )?$/.test(a)) list.push(TRAILERS[k]); });
      list = list.filter(function (t, i) { return list.indexOf(t) === i; });
      if (list.length === 1) out.trailer = list[0]; else if (list.length === 2 && new RegExp('(?:' + DECK + ') or (?:an? )?(?:' + DECK + ')').test(s)) { out.trailer = list[0]; out.trailer2 = list[1]; }
    }

    /* the first truck and the minutes apart */
    m = /\b(?:first (?:truck|one|load|trailer)|start(?:ing|s)?|trucks? (?:start|starting))(?: (?:is|in|on site|there|arrives?|due))*(?: at| from)? ?(\d{1,2})(?::(\d\d))? ?(a|p)\.?m\b/.exec(s); if (m && +m[1] < 13 && +m[1] > 0 && !(+m[2] > 59)) out.first = two((+m[1] % 12) + (m[3] === 'p' ? 12 : 0)) + ':' + (m[2] || '00');
    m = /\b(?:every|each) (\d{1,3}) ?-?(?:min(?:ute)?s?|mins)\b|\b(\d{1,3}) ?-?min(?:ute)?s? (?:apart|intervals?|spacing|between)\b/.exec(s); x = m ? +(m[1] || m[2]) : /\bevery (?:half (?:an )?hour|1\/2 hour)\b|\bhalf (?:an )?hour apart\b/.test(s) ? 30 : /\bevery hour\b|\b(?:an|one|1) hour apart\b/.test(s) ? 60 : (m = /\bevery (\d|two|three|four) hours\b|\b(\d|two|three|four) hours apart\b/.exec(s)) ? (+(m[1] || m[2]) || NUM[m[1] || m[2]]) * 60 : 0; if (x >= 5 && x <= 480) out.apart = x;

    /* the weight. "each" is each truck only when there are trucks to divide it over */
    if (!out.weight) {
      list = []; each(/(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k)? ?(lbs?\b\.?|pounds?\b|#|tons?\b)|\b(\d{2,3}(?:\.\d+)?)k\b/g, function (m, a, b) {
        var v = +(m[1] || m[4]).replace(/,/g, '') * (m[2] || m[4] ? 1000 : 1) * (/^ton/.test(m[3] || '') ? 2000 : 1), per = /^ ?(?:each|apiece|a piece|per (?:truck|load|trailer)|a (?:truck|load)|on each)\b/.exec(b);
        if (/[$\d,.]$/.test(a) || LOOSE.test(a) || v < 100 || v > 1e6 || /^ ?(?:-|to) ?\d|^ ?(?:capacity|limit|max|crane|forklift)/.test(b) || /^ ?(?:axle|x ?\d|per (?:foot|ft|piece))/.test(b) || /\b(?:each|per|every) (?!truck|load|trailer)[a-z]+ (?:is |are |weighs? |at )?(?:about )?$/.test(a)) return; list.push({ v: v, per: !!per }); });
      if (list.length === 1 && list[0].per === (out.trucks > 1)) out.weight = commas(Math.round(list[0].v));
    }

    /* the days. The word in front says which one it is. One bare day and no other: the ready day */
    if (!o.stops && !(out.day && out.by)) {
      var ready = [], by = [], t = date(o.today), y = t.getFullYear(); bare = [];
      each(new RegExp('\\b(today|tomorrow|(?:(next|this) )?(' + DAYW + ')(?:,? (?:the )?(?=(?:' + MONW + ')\\b|\\d{1,2}\\/\\d))?)\\b|\\b(' + MONW + ')\\.? (\\d{1,2})(?:st|nd|rd|th)?\\b(?:,? (20\\d\\d)\\b)?|(?:\\b(?:on|ready|by|pickup|delivery|for|deliver|' + DAYW + '),? )(\\d{1,2})\\/(\\d{1,2})(?:\\/(20\\d\\d|\\d\\d))?(?![\\/\\d"\'])', 'g'), function (m, a, b) {
        var d = '', said = '', w, back = (/(?:on|ready|by|pickup|delivery|for|deliver),? $/.exec(m[7] ? m[0].slice(0, m[0].search(/\d/)) : '') || [''])[0]; if (/^(?:20)?\d\d:/.test(b)) return;
        if (m[1] && /,? $/.test(m[0]) && !/^t/.test(m[1])) return;      // "Thursday, Jan 14": the date says it
        if (/^today/.test(m[1])) d = o.today; else if (/^tomorrow/.test(m[1])) d = plus(o.today, 1);
        else if (m[3]) { w = (WK.indexOf(m[3].charAt(0).toUpperCase() + m[3].slice(1, 3)) - t.getDay() + 7) % 7; if (m[2] === 'next') { w = (WK.indexOf(m[3].charAt(0).toUpperCase() + m[3].slice(1, 3)) + 6) % 7; d = plus(o.today, 7 - (t.getDay() + 6) % 7 + w); said = 'next ' + m[3]; } else if (w) d = plus(o.today, w); else return; }
        else { w = m[4] ? [MON.indexOf(m[4].charAt(0).toUpperCase() + m[4].slice(1, 3)) + 1, +m[5], m[6]] : [+m[7], +m[8], m[9] && (m[9].length === 2 ? '20' + m[9] : m[9])]; d = (w[2] || y) + '-' + two(w[0]) + '-' + two(w[1]); if (!date(d)) return; if (d < o.today && !w[2]) { d = (y + 1) + d.slice(4); if (date(d) - t > NEAR * DAY) return; } if (d < o.today || date(d) - t > 400 * DAY) return; }
        a = (a.slice(-34) + back).split(/[.;?!]/).pop(); if (/\b(?:not|no|but|besides|excluding|except(?: for)?|other than|before|after|until|till|if|closed|since|last) (?:on )?$/.test(a)) return;
        if (/^ ?-?(?:"|in\b|inch|gauge|ga\b)/.test(b) && /\d$/.test(m[0]) || /\b(?:closed|holiday|went|last (?:load|one|time)|no (?:dock|crane|loading|receiving|pick ?-?ups?|deliver\w*)|(?:we|crew|plant|shop|dock|crane|yard)(?: is| are|'re)? off)\b[^,]*$/.test(a)) return;      // "on 1/2 inch plate", "closed on Monday"
        if (/\b(?:quote|rate|price|number|answer|bid|back|know|reply|(?:call|phone|text|email|contact) (?:me|us))\b[^,]{0,14}$/.test(a) && !/\b(?:ready|pick ?-?up|pick|loads?|ship|deliver\w*|from|to)\b[^,]*$/.test(a)) return;      // "need the rate by Friday" is no day of the load
        w = { is: d, said: said }; if (/\b(?:deliver\w*|due|arriv\w*|drop\w*|unload\w*|there|on ?site|needed|must be)\b[^,]*$/.test(a) || /\bby $/.test(a)) by.push(w); else if (/\b(?:ready|pick ?-?up|picks?|picking|avail\w*|load(?:s|ing)?|ships?|shipping|start\w*)\b[^,]*$/.test(a)) ready.push(w); else bare.push(w);
      });
      function day_(a) { return one_(a, function (z) { return z.is; }); }
      if (!out.day && !out.by) {
        x = day_(ready) || !ready.length && day_(bare); if (x && !(ready.length && bare.length && day_(bare) && day_(bare).is !== x.is)) { out.day = x.is; if (x.said) out.day_said = x.said; }
        x = day_(by); if (x && !(out.day && x.is < out.day)) { out.by = x.is; if (x.said) out.by_said = x.said; } else if (x && /./.test(out.day)) { x = plus(x.is, 7); if (x >= out.day) { out.by = x; out.after = true; } }
      }
    }

    /* tarps, the size, the pieces, and what it is */
    x = tarp(s); if (x) out.tarps = x;
    [['width', 'wide|in width'], ['height', 'tall|high|in height'], ['length', 'long|in length']].forEach(function (d) {
      var a = []; each(new RegExp('(\\d+(?:\\.\\d+)?) ?(?:\'|ft\\.?|feet|foot)?(?: ?-?(\\d{1,2}(?:\\.\\d+)?) ?(?:"|in\\.?|inch(?:es)?))? ?(?:' + d[1] + ')\\b|(\\d+(?:\\.\\d+)?) ?(?:"|in\\.?|inch(?:es)?) (?:' + d[1] + ')\\b', 'g'), function (m, b) { if (!LOOSE.test(b) && !/[\d.]$/.test(b)) a.push(m[3] ? feet(+m[3]) : m[1] + (m[2] ? "' " + m[2] + '"' : '')); }); a = one_(a); if (a) out[d[0]] = a;
    });
    if (!out.width && !out.height && (m = /(\d+(?:\.\d+)?) ?(?:'|ft\.?|feet)? ?(?:x|by) ?(\d+(?:\.\d+)?) ?(?:'|ft\.?|feet)? ?(?:x|by) ?(\d+(?:\.\d+)?) ?('|ft\b|feet\b)/.exec(s)) && +m[1] >= +m[2] && +m[1] <= 200 && +m[2] <= 24 && +m[3] <= 20) { out.length = out.length || m[1]; out.width = m[2]; out.height = m[3]; }
    x = []; each(/\b(\d{1,4}) ?(?:pcs?|pieces?|skids|pallets|crates|bundles|coils|beams)\b/g, function (m, a) { if (!LOOSE.test(a)) x.push(+m[1]); }); x = one_(x); if (x) out.pieces = x;
    var STOP = /^(?:to|from|on|at|in|by|for|of|a|an|the|each|ready|pick|pickup|deliver|delivery|need|needs|total|with|and|or|per|apiece|every|next|this|tarps?|tarped|no|not|max|please|thanks|going|that|it|is|are|we|i|today|tomorrow|legal|over|under|first|truck|trucks|load|loads|freight)$/, isDay = new RegExp('^(?:' + DAYW + '|' + MONW + ')$'), isDeck = new RegExp('^(?:' + DECK + ')$');
    /* The name of a town that was read starts here: "precast panels Romulus MI". So does a town of our map with its state behind it. */
    function placeAt(w, i) {
      function at(k) { return w.slice(i, i + k).join(' ').replace(/[,.;:?!]/g, ''); }
      return [out.pickup, out.delivery].some(function (p) { var c = p && line(p.city).toLowerCase().replace(/\./g, ''); return c && at(c.split(' ').length) === c; }) || o.map && [1, 2, 3].some(function (k) { return i + k < w.length && statesOf(o.map, at(k)).indexOf(w[i + k].replace(/\W/g, '').toUpperCase()) >= 0; });
    }
    function thing(t) { var a = [], w = t.replace(/^ ?(?:trailers?|trucks?|loads?)?,? ?(?:(?:of|for) )?/, '').split(' '), i; for (i = 0; i < w.length && a.length < 4; i++) { var z = w[i].replace(/[,.;:?!]+$/, ''); if (!/^[a-z][a-z'-]*$/.test(z) || STOP.test(z) || isDay.test(z) || isDeck.test(z) || placeAt(w, i) || o.map && !a.length && statesOf(o.map, z).length && !/^[a-z]*(?:coils?|steel|beams?|pipe|lumber)$/.test(z)) break; a.push(z); if (z !== w[i]) break; } return a.join(' '); }
    x = []; each(/(?:\d ?k?|\d) ?(?:lbs?\.?|pounds?|#)(?= )/g, function (m, a, b) { x.push(thing(b)); }); each(new RegExp('\\b(?:\\d{1,3}|' + NW + ') (?:' + DECK + '|trucks?|truck ?loads?|loads)(?= )', 'g'), function (m, a, b) { x.push(thing(b)); }); x = x.filter(function (t) { return t.length > 2; });
    each(/(?:\d ?k?|\d) ?(?:lbs?\.?|pounds?|#)(?: (?:each|total|apiece|per truck|per load))?, /g, function (m, a, b) { var t = thing(b); if (/\b(?:coils?|steel|beams?|pipe|lumber|plates?|tubing|rebar|trusses|joists?|machine(?:ry)?|equipment|crates?|precast|panels?|parts)\b/.test(t)) x.push(t); });      // behind a comma only when it names freight: "42,000 lbs each, steel coils"
    x = one_(x); if (x) out.what = x.charAt(0).toUpperCase() + x.slice(1);

    out.left = raw; out.plain = had; return out;
  }
  function poKey(v) { return String(v || '').toUpperCase().replace(/^\s*P\.?O\.?\s*#?/, '').replace(/[^A-Z0-9]/g, ''); }
  function poIn(note) { var m = /\bp\.?o\.?(?![a-z])(?: ?(?:#|no\.?|number))?:? ?([a-z0-9][\w\/-]*)/i.exec(note || ''); return m && /\d/.test(m[1]) ? m[1] : ''; }

  var pure = { lines: lines, text: text, week: week, hours: hours, miles: miles, tight: tight, tightSay: tightSay, better: better, size: size, pounds: pounds, read: read, talk: talk, poKey: poKey, poIn: poIn, MOST: MOST, HEAD: HEAD };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ what waits on this device */
  var DRAFT = 'efg-ask-draft:', SENT = 'efg-ask-pos:', TRY = 'efg-ask-try:', who = '', mem = null;      // mem: the sample, nothing leaves the page
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(DRAFT) === 0 || k.indexOf(SENT) === 0 || k.indexOf(TRY) === 0; }); }) || []; }
  function getItem(k) { var v = mem ? mem[k] : safe(function () { return JSON.parse(localStorage.getItem(k)); }); return v || null; }
  function setItem(k, v) { if (mem) { mem[k] = JSON.parse(JSON.stringify(v)); return true; } return safe(function () { localStorage.setItem(k, JSON.stringify(v)); return true; }) === true; }
  function dropItem(k) { if (mem) delete mem[k]; else safe(function () { localStorage.removeItem(k); }); }
  var PLACES = 6, pick_ = null;      // pick_: the place to open next. 0: none, an empty form
  function at_(n) { return DRAFT + who + (n > 1 ? '#' + n : ''); }
  var keep = {
    inPage: function () { mem = mem || {}; },
    /* Whose request this is. What another person left here goes; another company of the same person keeps its own. */
    owner: function (uid, co) { pick_ = null; who = String(uid || '') + ':' + String(co || ''); keys().forEach(function (k) { if (k.indexOf(':' + uid + ':') < 0) dropItem(k); }); },
    wipe: function () { pick_ = null; keys().forEach(dropItem); who = ''; },
    /* More than one can wait: each has its own place, n. The newest comes first. */
    all: function () { var out = [], n, d; for (n = 1; n <= PLACES; n++) { d = getItem(at_(n)); if (d && (!d.fields || !(Date.now() - d.at < KEEP))) { keep.drop(n); d = null; } if (d) out.push({ n: n, d: d }); } return out.sort(function (a, b) { return b.d.at - a.d.at; }); },
    free: function () { for (var n = 1; n <= PLACES; n++) if (!getItem(at_(n))) return n; return 0; },
    save: function (n, d) { return !!n && !!(who || mem) && setItem(at_(n), d); },
    drop: function (n) { if (n) dropItem(at_(n)); },
    sent: function (po) { var a = getItem(SENT + who) || []; if (!poKey(po)) return; a = a.filter(function (x) { return x.po !== poKey(po); }).slice(-39); a.push({ po: poKey(po), at: Date.now() }); setItem(SENT + who, a); },
    /* What was sent and got no answer yet (file() in quote-page.js). With a list: it is kept. */
    tries: function (a) { if (a && (who || mem)) { if (a.length) setItem(TRY + who, a); else dropItem(TRY + who); } a = getItem(TRY + who); return a || !a && who ? (a || []).filter(function (x) { return x && Date.now() - x.at < KEEP; }) : null; },
    sentAt: function (po) { return (getItem(SENT + who) || []).filter(function (x) { return x.po === poKey(po) && Date.now() - x.at < 180 * DAY; }).map(function (x) { return x.at; })[0] || 0; }
  };

  /* ================================================================ on the page */
  var doc = root.document, waitMap = null;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getMap(src) {      // the same file the load page draws its map with. Without it: no miles, no list of towns, and the form works as before
    if (root.EFGMapData) return Promise.resolve(root.EFGMapData);
    if (!waitMap) waitMap = new Promise(function (ok) { var s = doc.createElement('script'); s.src = src; s.onload = function () { ok(root.EFGMapData || null); }; s.onerror = function () { waitMap = null; ok(null); }; doc.head.appendChild(s); });
    return waitMap;
  }
  function node(html) { var d = doc.createElement('div'); d.innerHTML = html; return d.firstElementChild; }
  /* "Need the rate by": noon or 5 PM, Central, today and the next working days. Only what is still ahead. */
  function byOptions() {
    var now = new Date(), c = now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), h = +now.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }), out = [], i, d, w, days = 0;
    for (i = 0; days < 6; i++) { d = plus(c, i); w = date(d).getDay(); if (w === 0 || w === 6) continue; days++; [[12, '12 PM CT'], [17, '5 PM CT']].forEach(function (t) { if (i || h < t[0]) out.push([d + ' ' + t[0], (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : sayWeek(d)) + ', ' + t[1]]); }); }
    return out;
  }
  /* mount(form, o).  o.map: address of the map file.  o.loads() -> Promise of the customer's loads, asked once, when there is a PO to look for. */
  function mount(f, o) {
    if (!S()) return;      // the towns are read by stops.js. Without it the form is the plain one
    var tr = f.elements.trailer, rows = f.querySelector('[data-f="trailer"]').parentNode, dims = f.querySelector('.dims');
    var opts = [].map.call(tr.querySelectorAll('option'), function (x) { return x.textContent; }).filter(function (t) { return !/^(Choose one|Not sure|Other)/.test(t); });
    var top = node('<div class="qm-one"><div class="fld"><label for="qm-line">Type it in one line<small>Like you would in an email. We fill in the rest.</small></label><textarea id="qm-line" rows="2" autocomplete="off" maxlength="500" enterkeyhint="done" placeholder="Gary IN to Tulsa OK, flatbed, 42,000 lbs steel coils, ready Thursday, tarps"></textarea></div><div class="qm-got" role="status"></div></div>');
    var box = node('<details class="qm"><summary>More options<span class="qm-n"></span></summary><div class="qm-in">' +
      '<div class="fr"><div class="fld"><label for="qm-by">Need the rate by</label><select id="qm-by" data-m="by"></select></div>' +
      '<div class="fld"><label for="qm-po">PO number</label><input id="qm-po" data-m="po" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60"></div></div>' +
      '<div class="qm-two" role="group" aria-labelledby="qm-2h"><p class="grph" id="qm-2h">Quote it two ways<small>Pick another trailer or another day, and we quote both.</small></p><div class="fr"><div class="fld"><label for="qm-t2">Second trailer</label><select id="qm-t2" data-m="trailer2"><option value="">None</option>' + opts.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label for="qm-d2">Second ready day</label><input id="qm-d2" data-m="day2" type="date" autocomplete="off"></div></div></div>' +
      '<div class="qm-ticks">' + [['any', 'Any day this week', 'w'], ['round', 'Round trip', 'Quote the way back too'], ['share', 'Okay to share the trailer', 'With other freight'], ['plan', 'Just budgeting', 'Planning only']].map(function (t) { return '<label class="qm-t" for="qm-' + t[0] + '"><input id="qm-' + t[0] + '" data-m="' + t[0] + '" type="checkbox"><span><b>' + t[1] + '</b><small' + (t[2] === 'w' ? ' class="qm-wk"></small>' : '>' + t[2] + '</small>') + '</span></label>'; }).join('') + '</div></div></details>');
    var close_ = node('<p class="qm-note" role="status" data-k="tight" hidden></p>'), fit = node('<p class="qm-note" role="status" data-k="fit" hidden></p>'), twice = node('<p class="qm-note" role="alert" data-k="po" hidden></p>'), saved = node('<p class="fine qm-saved" role="status"></p>');
    f.insertBefore(top, f.querySelector('.ug') || f.querySelector('.fr')); f.insertBefore(box, rows.nextSibling); var low = f.querySelector('details.qk-more'); f.insertBefore(close_, low ? low.nextSibling : box.nextSibling); f.insertBefore(fit, close_.nextSibling);
    if (root.EFGTrailers) root.EFGTrailers.mount(f);
    var fact = f.querySelector('.fact'); f.insertBefore(twice, fact); fact.appendChild(saved);
    var got = top.querySelector('.qm-got'), one = top.querySelector('#qm-line'), asked = {}, again = '', loads = null, turn = 0;
    function m(k) { return box.querySelector('[data-m="' + k + '"]'); }
    function val(n) { var e = f.elements[n]; return e ? line(e.value) : ''; }
    function get() { var x = {}; [].forEach.call(box.querySelectorAll('[data-m]'), function (e) { var v = e.type === 'checkbox' ? e.checked : line(e.value); if (v) x[e.getAttribute('data-m')] = v; }); return x; }
    function set(x) { [].forEach.call(box.querySelectorAll('[data-m]'), function (e) { var v = x && x[e.getAttribute('data-m')]; if (e.type === 'checkbox') e.checked = v === true; else { e.value = typeof v === 'string' && !(e.type === 'date' && v < now()) ? v : ''; if (e.tagName === 'SELECT' && e.selectedIndex < 0) e.value = ''; } }); draw(); }
    function ends() { var a = S() && S().read(f), p; if (a) return a; p = ['pickup', 'delivery'].map(function (k) { var x = S().place(val(k + '_city')); x.day = val(k + '_date'); return x; }); return p; }
    function name(p) { return p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }
    function facts() { var a = ends(); return { trailer: tr.value, day: val('pickup_date'), from: name(a[0]), to: name(a[a.length - 1]), today: now() }; }
    function show(el, t) { if (el.textContent !== t) el.textContent = t; el.hidden = !t; }
    function draw() {
      var x = get(), today = now(), n = Object.keys(x).length, w = week(val('pickup_date'), today);
      box.querySelector('.qm-n').textContent = n ? ' (' + n + ' set)' : ''; box.querySelector('.qm-wk').textContent = w[0] >= w[1] ? sayDay(w[1]) : sayDay(w[0]) + ' to ' + sayDay(w[1]);
      box.querySelector('[for="qm-any"] b').textContent = date(val('pickup_date')) && val('pickup_date') > week('', today)[1] ? 'Any day that week' : 'Any day this week';
      show(fit, better(tr.value, { h: size(val('height_ft')), l: size(val('length_ft')), wt: pounds(val('weight_lb')) }));
      if (again && poKey(x.po || poIn(val('description'))) !== again) { again = ''; show(twice, ''); }
      var a = ends(), days = a.filter(function (s) { return s.day; }), my = ++turn;
      if (days.length < 2) show(close_, ''); else getMap(o.map).then(function (map) { if (my === turn) show(close_, map ? tightSay(tight(map, a)) : ''); });
    }
    function fresh() { f.dispatchEvent(new Event('input', { bubbles: true })); }

    /* ---- one line */
    /* It is read while it is typed, half a second after the last letter, and at once when the box is left. seen: the words that were read last. */
    var seen = '', timer = 0, picked = {};
    function fill() {
      var t = line(one.value); clearTimeout(timer); if (t === seen) return Promise.resolve();
      return getMap(o.map).then(function (map) { if (!f.isConnected || t !== line(one.value)) return; seen = t; tick(); if (!t) { undo(); Object.keys(old).forEach(function (k) { var e = box_(k); if (e && !e.value) e.value = old[k]; }); old = {}; stale = {}; got.innerHTML = ''; leftNow = ''; fresh(); return; } put(talk(t, { today: now(), map: map, stops: !!S().on(f) })); });
    }
    /* What hangs on the clock: the first day of the date boxes, and the times of "Need the rate by". A time that was picked and is over stays in the list until past() has asked about it. */
    function tick() {
      var e = m('by'), v = e.value, a = byOptions(), h; if (v && !a.some(function (x) { return x[0] === v; })) a.unshift([v, sayWeek(v.slice(0, 10)) + (/ 12$/.test(v) ? ', 12 PM CT' : ', 5 PM CT')]);
      h = '<option value="">No set time</option>' + a.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
      if (e.efgList !== h) { e.innerHTML = e.efgList = h; e.value = v; }
      [f.elements.pickup_date, f.elements.delivery_date, m('day2')].forEach(function (d) { if (d.min !== now()) d.min = now(); });
    }
    /* made: what a line put on this form (v) and what stood there before (was), so the next line can take it out again. What was changed by hand since then is no longer ours and stays.
     * fixed: the words of the line that the customer changed by hand. The same words again do not undo that; another town does.
     * stale: what stood in the form when a line about another load came. A line may go before it, now or when it gets longer. What is typed by hand after that stays.
     * old: what a line about another load took the place of. The page shows it, and an emptied line gives it back. All of it waits with the half-filled request, so a line typed after coming back does the same as one typed right away. */
    var made = { box: [], note: [] }, fixed = {}, old = {}, stale = {}, desc = f.elements.description, leftNow = '', shown = {};
    function key(e) { return e.name || 'm:' + e.getAttribute('data-m'); }
    function write(e, v) { var was = e.value; if (was === v) return; made.box = made.box.filter(function (x) { if (x.e === e && x.v === was) was = x.was; return x.e !== e; }); e.value = v; if (v || was) made.box.push({ e: e, v: e.value, was: was }); }
    function addNote(t) { if (('\n' + desc.value + '\n').indexOf('\n' + t + '\n') >= 0) return; desc.value = desc.value.replace(/\s+$/, '') + (/\S/.test(desc.value) ? '\n' : '') + t; made.note.push(t); }
    function dropNote(t) { var i = ('\n' + desc.value + '\n').indexOf('\n' + t + '\n'); if (i >= 0) desc.value = (desc.value.slice(0, i) + desc.value.slice(i + t.length + 1)).replace(/\n$/, ''); made.note = made.note.filter(function (x) { return x !== t; }); }
    function box_(k) { return /^m:/.test(k) ? m(k.slice(2)) : f.elements[k]; }
    function undo() {
      made.box.forEach(function (x) { if (x.e.value === x.v) x.e.value = x.was || ''; else if (x.e.value) fixed[key(x.e)] = x.v; }); made.note.slice().forEach(dropNote); made = { box: [], note: [] };
    }
    function ask(k, list) { return '<span class="qm-q" data-k="' + k + '"><b>Which one?</b> ' + (list.length > 6 ? '<label class="pt-sr" for="qm-w-' + k + '">State or province</label><select id="qm-w-' + k + '" data-w="' + k + '"><option value="">State</option>' + list.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select>' : list.map(function (s) { return '<button type="button" class="qm-w" data-w="' + k + '" value="' + s + '">' + s + '</button>'; }).join('')) + '</span>'; }
    function tell(t) { return '<small>' + t + '</small>'; }
    function row(k, v, id) { return '<div class="row"' + (id ? ' data-r="' + id + '"' : '') + '><b>' + k + '</b><span>' + v + '</span></div>'; }
    function put(r) {
      var out = [], own = S().on(f), towns = !!r.pickup, need, said = [], before = '', day = function (d, w) { return sayWeek(d) + (w ? tell('You wrote \u201c' + esc(w) + '\u201d. Is this the day?') : ''); };
      /* The line names a town that is not the one in the form: it is about another load, and what it says goes before what stood there. The towns are compared before the last line is taken out again. */
      function differs(k, p) {
        var e = f.elements[k + '_city'], b = p && S().place(e.value), last = made.box.filter(function (x) { return x.e === e; })[0], ours, n, was; if (!p || !line(e.value) || (last ? last.v : fixed[k + '_city']) === name(p)) return false;
        n = want(p.city); was = want(b.city); ours = last && last.v === e.value;      // the line put it there: a state added behind it, or the rest of its name, is the same town
        return n !== was ? !(ours && was && n.indexOf(was) === 0) : !ours && !!(p.state && b.state && !p.likely && !p.added && b.state !== p.state);
      }
      var other_ = { pickup: differs('pickup', r.pickup), delivery: differs('delivery', r.delivery) }, moved = other_.pickup || other_.delivery;
      undo(); shown = {};      // the line is one box: what it says now takes the place of what it said before. What was typed by hand stays
      if (moved) Object.keys(fixed).forEach(function (k) { if (!/^(?:pickup|delivery)_city$/.test(k) || other_[k.slice(0, -5)]) delete fixed[k]; });
      if (moved) { stale = {}; [].forEach.call(f.elements, function (e) { var k = key(e), c = /^(pickup|delivery)_(?:city|zip)$/.exec(k); if (e.value && (c ? other_[c[1]] : /^(?:trailer|m:trailer2|trucks|first_truck|minutes_apart|pickup_date|delivery_date|commodity|pieces|weight_lb|(?:length|width|height)_ft|tarps)$/.test(k))) stale[k] = e.value; }); }
      function over(e, v) { if (e.value && e.value !== v && stale[key(e)] === e.value) { old[key(e)] = e.value; e.value = ''; } write(e, v); }
      function fill_(k, e, v, label, html, say) {
        v = String(v); if (!e || e.value && e.value !== v && stale[key(e)] !== e.value) return; over(e, v); shown[k] = true;
        var was = old[key(e)]; was = was && was !== v ? tell('Before, the form had ' + esc(say ? say(was) : was) + '.') : ''; if (label) out.push(row(label, html + was)); else if (was) before += was;
      }
      ['pickup', 'delivery'].forEach(function (k) {
        var p = r[k], c = k + '_city', h; if (!p) return; h = picked[want(p.city)]; if (h && p.which && p.which.indexOf(h) >= 0) { p.state = h; delete p.which; delete p.likely; }
        if (f.elements[k + '_zip'] && (!val(c) || other_[k] || val(c) === name(p))) over(f.elements[k + '_zip'], p.zip || '');
        fill_(c, f.elements[c], name(p), k === 'pickup' ? 'Pickup' : 'Delivery', '<i data-v="' + c + '">' + esc(name(p)) + '</i> ' + esc(p.zip || '') + (!p.city ? tell('Add the city for this ZIP.') : p.likely ? other(c, p) : p.which ? ask(c, p.which) : p.added ? tell('We added the ' + (CODE[p.state] === 'CA' ? 'province' : 'state') + '. Please check it.') : '')); 
      });
      if (r.trailer) { fill_('trailer', tr, r.trailer, 'Trailer', (r.trucks > 1 ? r.trucks + ' x ' : '') + esc(r.trailer) + (r.trailer2 ? ' or ' + esc(r.trailer2) : '')); over(m('trailer2'), r.trailer2 || ''); }
      if (r.trucks && f.elements.trucks) fill_('trucks', f.elements.trucks, r.trucks, r.trailer ? '' : 'Trucks', String(r.trucks), function (v) { return v + (v === '1' ? ' truck' : ' trucks'); });
      if (r.first && f.elements.first_truck) fill_('first_truck', f.elements.first_truck, r.first, 'First truck', hour(r.first) + (r.apart ? ', then every ' + r.apart + ' minutes' : ''), hour);
      if (r.apart && f.elements.minutes_apart) fill_('minutes_apart', f.elements.minutes_apart, r.apart, r.first ? '' : 'Trucks apart', r.apart + ' minutes', function (v) { return v + ' minutes apart'; });
      if (r.day) fill_('pickup_date', f.elements.pickup_date, r.day, 'Ready', day(r.day, r.day_said), sayWeek);
      if (r.by) fill_('delivery_date', f.elements.delivery_date, r.by, 'Deliver by', day(r.by, r.by_said) + (r.after ? tell('The first one after the ready day.') : ''), sayWeek);
      if (r.what) fill_('commodity', f.elements.commodity, r.what, 'Commodity', esc(r.what)); if (r.pieces) fill_('pieces', f.elements.pieces, r.pieces, 'Pieces', String(r.pieces));
      if (r.weight) fill_('weight', f.elements.weight_lb, r.weight, 'Weight', r.weight + ' lb' + (r.trucks > 1 ? ' on each truck' : ''), function (v) { return v + (pounds(v) ? ' lb' : ''); });
      [['length', 'long'], ['width', 'wide'], ['height', 'tall']].forEach(function (d) { var e = f.elements[d[0] + '_ft']; if (r[d[0]] && e) { fill_(d[0] + '_ft', e, r[d[0]], '', '', function (v) { return v + (/^[\d.]+$/.test(v) ? ' ft ' : ' ') + d[1]; }); if (e.value === r[d[0]]) said.push(esc(r[d[0]]) + (/["']/.test(r[d[0]]) || /ft|in/.test(r[d[0]]) ? ' ' : ' ft ') + d[1]); } }); if (said.length) out.push(row('Size', said.join(', ')));
      if (r.tarps) fill_('tarps', f.elements.tarps, r.tarps, 'Tarps', r.tarps); if (before) out.push(row('Before', before));
      need = [own || val('pickup_city') && val('delivery_city') ? '' : r.more ? '' : !val('pickup_city') && !val('delivery_city') ? 'the pickup and the delivery' : val('pickup_city') ? 'the delivery' : 'the pickup', tr.value ? '' : 'the trailer', own || val('pickup_date') ? '' : 'the ready day'].filter(Boolean).join(', ').replace(/, (?=[^,]*$)/, ' and ');
      if (r.left) addNote(r.left);
      got.innerHTML = '<p>' + (out.length ? '<b>We read it like this.</b> ' : '<b>Your words are in the notes.</b> ') + (r.more ? 'There may be more than two places in it, so add them below. For more stops, use Add a stop. ' : '') + (need ? 'Still open: ' + need + '.' : 'Check it, then press Send.') + (own ? ' Your stops and their days stay as they are.' : '') + '</p>' + (out.length ? '<div class="pt-spec">' + out.join('') + '</div><small>Your whole line goes along in the notes.</small>' : ''); leftNow = r.left; also(); fresh();
    }
    function hour(t) { return (+t.slice(0, 2) % 12 || 12) + t.slice(2) + (+t.slice(0, 2) < 12 ? ' AM' : ' PM'); }
    /* The large city of that name, and the other states it could be. */
    function other(k, p) { var l = p.which.filter(function (s) { return s !== p.state; }); return l.length ? '<span class="qm-o"><label for="qm-w-' + k + '">Another state?</label><select id="qm-w-' + k + '" data-w="' + k + '"><option value="">' + p.state + '</option>' + l.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></span>' : ''; }
    /* What stood in the form before and is still there: the customer sees it, so nothing old goes with a new line unseen. */
    function also() {
      var own = S().on(f), stay = [], old = got.querySelector('[data-r="also"]'); if (old) old.parentNode.removeChild(old);
      function stays(k, label, v) { if (!shown[k] && v) stay.push(label + ' ' + v); }
      function dayOf(e) { return date(e.value) && sayWeek(e.value); }
      if (!own) { stays('pickup_city', 'Pickup', val('pickup_city')); stays('delivery_city', 'Delivery', val('delivery_city')); stays('pickup_date', 'Ready', dayOf(f.elements.pickup_date)); stays('delivery_date', 'Deliver by', dayOf(f.elements.delivery_date)); }
      stays('day2', 'Second ready day', dayOf(m('day2'))); stays('trailer', 'Trailer', tr.value); stays('trailer', 'Second trailer', m('trailer2').value); stays('weight', 'Weight', val('weight_lb') && val('weight_lb') + (pounds(val('weight_lb')) ? ' lb' : '')); stays('po', 'PO', line(m('po').value));
      [['any', 'Any day this week'], ['round', 'Round trip'], ['share', 'Okay to share the trailer'], ['plan', 'Just budgeting']].forEach(function (x) { if (m(x[0]).checked) stay.push(x[1]); });
      ['commodity', 'pieces', 'length_ft', 'width_ft', 'height_ft', 'tarps'].forEach(function (k) { var v = val(k); if (own && k !== 'tarps' && !f.elements[k].offsetParent) return; if (v && !shown[k]) stay.push(k === 'commodity' ? v : k === 'pieces' ? v + (v === '1' ? ' piece' : /^\d+$/.test(v) ? ' pieces' : '') : { length_ft: 'Length ', width_ft: 'Width ', height_ft: 'Height ', tarps: 'Tarps ' }[k] + v.replace(/ /g, '\u00a0') + (/_ft$/.test(k) && /^[\d.]+$/.test(v) ? ' ft' : '')); });
      old = desc.value.split('\n').map(line).filter(function (x) { return x && x !== leftNow; }).join(' '); if (old) stay.push('Notes: ' + (old.length > 90 ? old.slice(0, 87).replace(/\s+\S*$/, '') + '...' : old));
      if (stay.length && got.querySelector('.pt-spec')) got.querySelector('.pt-spec').insertAdjacentHTML('beforeend', row('Also in the form', esc(stay.join(', ')), 'also'));
    }
    /* A town typed by hand answers the question that was open for it. */
    function byHand(e) { var q = e.target !== f && e.target.name && got.querySelector('.qm-q[data-k="' + e.target.name + '"]'); if (q) shut(q); }
    function shut(q) { q.parentNode.removeChild(q); }
    f.addEventListener('input', byHand); f.addEventListener('change', byHand);
    got.addEventListener('click', function (e) { if (e.target.className === 'qm-w') choose(e.target, e.target.value); });
    got.addEventListener('change', function (e) { e.stopPropagation(); if (e.target.value) choose(e.target, e.target.value); });
    got.addEventListener('input', function (e) { e.stopPropagation(); });
    function choose(el, v) {
      var k = el.getAttribute('data-w'), e = f.elements[k], next; write(e, S().place(e.value).city + ', ' + v); got.querySelector('[data-v="' + k + '"]').textContent = e.value; picked[want(S().place(e.value).city)] = v; if (el.closest('.qm-q')) shut(el.closest('.qm-q'));
      next = got.querySelector('.qm-w,.qm-q select'); (next || one).focus(); fresh();
    }
    one.addEventListener('focus', function () { getMap(o.map); });
    one.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fill(); } });
    one.addEventListener('input', function (e) { e.stopPropagation(); clearTimeout(timer); timer = setTimeout(fill, 500); });      // the line itself is not a box of the request: its words go in the notes
    one.addEventListener('change', function (e) { e.stopPropagation(); fill(); });

    /* A day or a time that is gone, in the options or in Deliver by. It goes nowhere until it is changed or emptied. */
    function unpast(e) { [].forEach.call(f.querySelectorAll('.qm-err'), function (x) { if (!e || x.parentNode.contains(e.target)) x.parentNode.removeChild(x); }); }
    f.addEventListener('input', unpast);
    function past() {
      var v = m('by').value, bad = [f.elements.delivery_date, m('day2')].filter(function (e) { return e.value && e.value < now() && !(e.name && S().on(f)); })[0]; unpast();
      tick(); if (!bad && v && !byOptions().some(function (x) { return x[0] === v; })) bad = m('by');
      if (!bad) return false; if (box.contains(bad)) box.open = true; bad.parentNode.insertAdjacentHTML('beforeend', '<p class="err qm-err" role="alert">' + (bad.type === 'date' ? 'Pick today or a later date.' : 'This time has passed. Pick a later one.') + '</p>'); bad.focus(); return true;
    }

    /* ---- the same PO twice */
    function look() { if (!loads && o.loads && poKey(get().po || poIn(val('description')))) loads = Promise.resolve(o.loads()).then(function (l) { known = l || []; }, function () { loads = null; }); }
    var known = [];
    function askAgain() {      // true: the question stands on the page and nothing goes. The next Send goes
      var po = get().po || poIn(val('description')), k = poKey(po), at_, hit; if (!k) return false; if (asked[k]) return false;
      hit = known.filter(function (l) { return (l.refs || []).some(function (r) { return r.kind === 'po' && poKey(r.value) === k; }) || poKey(l.po) === k; })[0]; at_ = keep.sentAt(po); if (!hit && !at_) return false;
      asked[k] = 1; again = k; show(twice, 'PO ' + line(po).replace(/^\s*P\.?O\.?[\s#:-]*/i, '') + ' is already on ' + (hit ? 'load ' + hit.id + (hit.origin && hit.origin.city ? ', ' + name(hit.origin) + ' to ' + name(hit.dest) : '') : 'a request you sent on ' + sayDay(iso(new Date(at_)))) + '. Did you mean to send it again? If so, press Send once more.'); return true;
    }
    f.addEventListener('input', function () { draw(); look(); }); f.addEventListener('change', function (e) { if (e.target.type === 'checkbox' || e.target.tagName === 'SELECT') draw(); });
    /* What the line did, for the request that waits, and back again. */
    function typed() { return line(one.value) || made.box.length ? { t: one.value, seen: seen, note: made.note, left: leftNow, fixed: fixed, old: old, stale: stale, box: made.box.map(function (x) { return [key(x.e), x.v, x.was]; }) } : null; }
    function retype(d) {
      if (!d || !Array.isArray(d.box) || !Array.isArray(d.note)) return; one.value = String(d.t || ''); seen = String(d.seen || ''); leftNow = String(d.left || ''); fixed = d.fixed || {}; old = d.old || {}; stale = d.stale || {};
      made = { note: d.note.map(String), box: d.box.map(function (x) { var e = box_(x[0]); return e && { e: e, v: x[1], was: x[2] }; }).filter(Boolean) };
    }
    f.efgMore = { typed: typed, retype: retype, ready: function () { return line(one.value) !== seen ? fill() : null; }, get: get, set: set, facts: facts, hold: function () { return past() || askAgain(); }, saved: function (t) { if (saved.textContent !== t) saved.textContent = t; }, words: function () { var x = get(); if (again) x.again = true; return text(x, facts()); }, po: function () { return get().po || poIn(val('description')); }, open: function () { box.open = true; } };
    f.addEventListener('focusin', tick); tick(); draw();
  }
  function on(f) { return f && f.efgMore; }
  function words(f) { return on(f) ? f.efgMore.words() : ''; }
  /* Before it goes: the options on top of his own words. Called before EFGStops.put, which sets the list of stops above both. A request with no option leaves here as it came. */
  function putIn(fd, f) { var w = words(f), own; if (!w) return; own = String(fd.get('description') || ''); fd.set('description', w + (own ? '\n\n' + own : '')); }

  /* The half-filled request. grab: everything typed. back: it goes into an empty form. A day that has passed stays out. */
  function grab(f) {
    var d = { at: Date.now(), fields: {} }, x = on(f) ? f.efgMore.get() : {}, s = S() && S().draft(f);
    [].forEach.call(f.elements, function (e) { if (e.name && e.type !== 'hidden' && e.type !== 'submit' && e.name !== 'botcheck' && line(e.value)) d.fields[e.name] = e.value; });
    if (Object.keys(x).length) d.more = x; if (s) d.stops = s; x = on(f) && f.efgMore.typed(); if (x) d.line = x; return d;
  }
  function back(f, d) {
    var today = now(), stops_ = Array.isArray(d.stops) && d.stops.map(function (s) { var o = {}, k; for (k in s) if (k !== 'day' || s[k] >= today) o[k] = s[k]; return o; });
    [].forEach.call(f.elements, function (e) { if (e.name && e.type !== 'hidden' && e.type !== 'submit' && e.name !== 'botcheck') e.value = ''; });
    Object.keys(d.fields).forEach(function (k) { var e = f.elements[k], v = d.fields[k]; if (!e || !e.name || e.type === 'hidden' || typeof v !== 'string' || e.type === 'date' && v < today) return; e.value = v; if (e.tagName === 'SELECT' && e.selectedIndex < 0) e.value = ''; });
    if (stops_ && S()) S().fill(f, stops_, true); if (on(f)) { f.efgMore.set(d.more); f.efgMore.retype(d.line); }
  }
  function shape(f) { var d = grab(f); return JSON.stringify([d.fields, d.more, d.stops]); }
  /* From now on this form keeps itself, and what waited goes back in. Called when the page has filled the form with what it knows.
   * o.open()  draws the form again.  o.carry: the request came from a load or a tool. It never takes the place of one that waits: it has a place of its own, and the other one gets a line to open it. */
  function route(d) { var a = d.fields.pickup_city, b = d.fields.delivery_city; return a && b ? line(a) + ' to ' + line(b) : line(a || b || ''); }
  function offer(p, others, open) {
    others.forEach(function (x) { var r = route(x.d), s = doc.createElement('span'); s.innerHTML = 'A request you started is still here' + (r ? ': ' + esc(r) : '') + '. <button class="pt-linkbtn" type="button">Open that one</button>'; p.appendChild(s); s.querySelector('button').addEventListener('click', function () { pick_ = x.n; open(); }); });
  }
  function wait(f, o) {
    if (!on(f)) return; var c = o.carry, all = keep.all(), want = pick_, first = c && c.first || shape(f), p = doc.createElement('p'), mine, n, others; pick_ = null;
    mine = all.filter(function (x) { return c ? x.n === c.place : want === null || x.n === want; })[0] || null; n = mine ? mine.n : 0; others = all.filter(function (x) { return x !== mine; }); p.className = 'qm-kept'; if (c) c.first = first;
    if (mine) back(f, mine.d);
    if (mine && !c) { p.innerHTML = '<span>You started this request on ' + sayDay(iso(new Date(mine.d.at))) + '. <span class="qk-not">Nothing has been sent yet.</span> <button class="pt-linkbtn" type="button">Start over</button></span>'; p.querySelector('button').addEventListener('click', function () { keep.drop(n); pick_ = 0; o.open(); }); }
    offer(p, others, o.open); if (p.firstChild) f.parentNode.insertBefore(p, f);
    function save() {
      if (!f.isConnected || f.hidden) return; var g = grab(f);
      if (JSON.stringify([g.fields, g.more, g.stops]) === first) { keep.drop(n); f.efgMore.saved(''); return; }
      n = n || keep.free(); if (c) c.place = n; f.efgMore.saved(!keep.save(n, g) ? '' : mem ? 'Kept in this page while you look around. In the real portal it waits on your device.' : 'Saved on this device as you type. You can finish it later.');
    }
    /* Send was pressed and the office's door is asked: this one waits here until an answer comes, also when nothing was typed (it was filled in from a quote or a load). */
    f.efgMore.stay = function () { first = 'sent'; if (c) c.first = first; n = n || keep.free(); if (c) c.place = n; keep.save(n, grab(f)); };
    f.efgMore.leave = function () { keep.drop(n); pick_ = 0; };
    f.efgMore.gone = function () {      // sent: this one waits no more. Another one that waits is offered again
      keep.drop(n); if (p.parentNode) p.parentNode.removeChild(p); p = doc.createElement('p'); p.className = 'qm-kept'; offer(p, keep.all(), o.open); var b = f.parentNode.querySelector('.pt-done .again'); if (p.firstChild && b) { b.parentNode.insertBefore(p, b); b.addEventListener('click', function () { pick_ = 0; }, true); }
    };
    f.addEventListener('input', save); f.addEventListener('change', save);
  }
  function sent(f) { if (!on(f)) return; keep.sent(f.efgMore.po()); if (f.efgMore.gone) f.efgMore.gone(); }
  function leave(f) { if (on(f) && f.efgMore.leave) f.efgMore.leave(); }      // "Start with an empty form": this one is not wanted, and none of the others opens by itself

  root.EFGMore = { mount: mount, ready: function (f) { return on(f) ? f.efgMore.ready() : null; }, words: words, put: putIn, wait: wait, sent: sent, stay: function (f) { if (on(f) && f.efgMore.stay) f.efgMore.stay(); }, leave: leave, owner: keep.owner, wipe: keep.wipe, tries: keep.tries, inPage: keep.inPage, hold: function (f) { return !!on(f) && f.efgMore.hold(); }, get: function (f) { return on(f) ? f.efgMore.get() : {}; }, set: function (f, x) { if (on(f)) f.efgMore.set(x); } };
  for (var k in pure) root.EFGMore[k] = pure[k];
})(typeof window === 'object' ? window : this);
