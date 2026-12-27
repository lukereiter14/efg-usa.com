/* The one quote request, on the public page, in the portal and in the sample: its trailers, its options, "Paste an email", its checks, its notes, and a request that waits. Plain JavaScript, no libraries, no server.
 *
 * The boxes come from tools/quote-form.template.html. The pages (site.js, portal.js, portal-sample.js) keep only how they send. quote-read.js reads a pasted text.
 *
 * HOW IT GOES   What our office has a field for goes in that field. The rest goes as plain words in the notes, under the first line "Request options:", one fact on a line, always in the order and the shape of lines() below. Our office finds them by that first line, so the shape is fixed.
 *               The list of stops (stops.js) stands above it, the customer's own words below, the pasted text last and whole.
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
  function sayDay(s, year) { var d = date(s); return d ? MON[d.getMonth()] + ' ' + d.getDate() + (year ? ', ' + d.getFullYear() : '') : ''; }
  function sayWeek(s) { return WK[date(s).getDay()] + ', ' + sayDay(s, +s.slice(0, 4) !== new Date().getFullYear()); }      // the year stands there whenever it is not this one

  /* ================================================================ the words our office gets
   * x: {by: '2026-12-30 12', kind, trailers, flex, room, share, round, trucks, again}.  r: what the form says: {day, from, to, today}. */
  function week(day, today) {      // "any day that week": Monday to Friday of the week of the ready day, never a day that is over
    var d = date(day) || date(today), w = d.getDay(), mon = plus(iso(d), w === 0 ? 1 : w === 6 ? 2 : 1 - w), from = mon < today ? today : mon; return [from, plus(mon, 4)];
  }
  function lines(x, r) {
    var out = [], m = /^(\d{4}-\d\d-\d\d) (12|17)$/.exec(x.by || ''), w, t = x.trailers || [];
    if (x.kind) out.push('Live load or price check: ' + x.kind);
    if (m) out.push('Need the rate by: ' + sayDay(m[1], true) + ', ' + (m[2] === '12' ? '12:00 PM' : '5:00 PM') + ' CT');
    if (t.length > 1) out.push('Quote each trailer: ' + t.join(', '));
    if (x.flex) { w = /^Any/.test(x.room || '') && date(r.day) ? week(r.day, r.today) : null; out.push('Dates are flexible: ' + (w ? 'any day that week, ' + sayDay(w[0], true) + ' to ' + sayDay(w[1], true) : (x.room || 'yes').toLowerCase())); }
    if (x.share) out.push('Share the trailer: okay');
    if (x.round) out.push('Round trip: yes, also ' + (r.to || 'the delivery') + ' to ' + (r.from || 'the pickup'));
    if (line(x.trucks)) out.push('How many trucks: ' + line(x.trucks).slice(0, 12));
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
  /* The trailers a text names, by the names on the form. A stretch is a stretch whatever deck it has. Words with no trailer of ours in them: we help him pick. */
  var NAMES = [[/double ?-?drop/, 'Double drop'], [/flat ?-?bed/, 'Flatbed'], [/(step|drop) ?-?deck/, 'Step deck'], [/conestoga/, 'Conestoga'], [/\brgn\b|low ?-?boy|goose ?-?neck/, 'RGN'], [/hot ?-?shot/, 'Hotshot'], [/any open deck/, 'Any open deck trailer'], [/not sure/, 'Not sure']];
  function trailersIn(v) {
    var t = line(Array.isArray(v) ? v.join(', ') : v).toLowerCase(), out = []; if (!t) return out; if (/stretch/.test(t)) return ['Stretch'];
    NAMES.forEach(function (n) { if (n[0].test(t)) { out.push(n[1]); t = t.replace(n[0], ' '); } }); return out.length ? out : ['Not sure'];
  }
  /* A number that reads like the wrong unit. A word beside the box, nothing is changed and nothing is stopped. */
  function doubt(d) {
    var n = [['length_ft', 'Length', 120], ['width_ft', 'Width', 24], ['height_ft', 'Height', 20]].filter(function (x) { return /^\d+(\.\d+)?$/.test(d[x[0]] || '') && +d[x[0]] > x[2]; })[0], w = String(d.weight_lb || '').trim();
    if (n) return n[1] + ' ' + d[n[0]] + ' feet? If that is inches, type ' + d[n[0]] + ' in.';
    return /^\d+(\.\d+)?$/.test(w) && +w > 0 && +w < 100 ? 'Weight ' + w + ' pounds? If that is thousands, type ' + commas(Math.round(+w * 1000)) + '.' : '';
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
  function poKey(v) { return String(v || '').toUpperCase().replace(/^\s*P\.?O\.?\s*#?/, '').replace(/[^A-Z0-9]/g, ''); }
  function poIn(note) { var m = /\bp\.?o\.?(?![a-z])(?: ?(?:#|no\.?|number))?:? ?([a-z0-9][\w\/-]*)/i.exec(note || ''); return m && /\d/.test(m[1]) ? m[1] : ''; }

  var pure = { lines: lines, text: text, week: week, hours: hours, miles: miles, tight: tight, tightSay: tightSay, better: better, size: size, pounds: pounds, trailersIn: trailersIn, doubt: doubt, statesOf: statesOf, zipIn: zipIn, line: line, date: date, plus: plus, commas: commas, feet: feet, old: old, read: read, poKey: poKey, poIn: poIn, MOST: MOST, HEAD: HEAD };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ what waits on this device */
  var DRAFT = 'efg-ask-draft:', SENT = 'efg-ask-pos:', ME = 'efg-ask-me:', SITE = 'efg-quote-draft', who = '', mem = null;      // mem: the sample, nothing leaves the page.  SITE: the public form, one place and nobody's name on it
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return [DRAFT, SENT, ME].some(function (p) { return k.indexOf(p) === 0; }); }); }) || []; }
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
    me: function (x) { if (x) { if (who && who !== SITE) setItem(ME + who, x); return x; } return getItem(ME + who) || {}; }      // the name and phone of the last request, so the portal asks once
  };
  /* A request that was saved before the form had its new shape, in the shape of now. Three kinds: the public form's, the portal's, and today's. */
  function old(d) {
    var F, m, add = [], has_; if (!d || typeof d !== 'object') return null;
    if (d.f && !d.fields) {      // the public form kept its boxes by id
      F = {}; Object.keys(d.f).forEach(function (k) { F[k.replace(/^f-send-/, '')] = d.f[k]; });
      if (F.delivery_flexible) F.flex = 'Yes'; if (d.pu) F.pu = d.pu; if (d.de) F.de = d.de; if (F.urgent) F.urgent = 'Truck needed ASAP';
      (d.rows || []).forEach(function (r, i) { if (r && (r.l || r.w || r.h || r.wt)) add.push('Piece ' + (i + 1) + ': ' + [r.l, r.w, r.h].map(function (v) { return v || '?'; }).join(' x ') + (r.wt ? ', ' + r.wt + ' lb' : '')); });
      if (F.frequency) add.push('How often it ships: ' + F.frequency); if (F.reply_by) add.push('Best way to reach: ' + F.reply_by);
      ['delivery_flexible', 'frequency', 'reply_by', 'heavy', 'lm-forklift', 'lm-crane', 'lm-drives', 'lm-dock', 'lm-unsure'].forEach(function (k) { delete F[k]; });
      d = { at: d.t, fields: F, stops: d.stops };
    } else if (d.more) {
      F = {}; for (m in d.fields) F[m] = d.fields[m]; m = d.more; if (m.by) F.by = m.by; if (m.po) F.po = m.po; if (m.share) F.share = 'Yes'; if (m.round) F.round = 'Yes'; if (m.plan) F.load_kind = 'Price check';
      if (m.any) { F.flex = 'Yes'; F.flexible_by = 'Any day that week'; } if (m.trailer2) F.trailer = [F.trailer, m.trailer2].filter(Boolean).join(', '); if (m.day2 && m.day2 >= now()) add.push('Could also be ready ' + sayDay(m.day2, true) + '.');
      d = { at: d.at, fields: F, stops: d.stops };
    }
    F = d.fields; if (!F) return d; has_ = trailersIn(F.trailer); if (has_.length && !F.trailers) F.trailers = has_.join('|'); delete F.trailer;
    ['pickup', 'delivery'].forEach(function (k) { F[k + '_city'] = withZip(F[k + '_city'], F[k + '_zip']); delete F[k + '_zip']; if (!F[k + '_city']) delete F[k + '_city']; });
    if (add.length) F.description = (F.description ? F.description + '\n' : '') + add.join('\n'); return d;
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
  /* "Need the rate by": noon or 5 PM, Central, today and the next working days. Only what is still ahead. */
  function byOptions() {
    var now = new Date(), c = now.toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), h = +now.toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hourCycle: 'h23' }), out = [], i, d, w, days = 0;
    for (i = 0; days < 6; i++) { d = plus(c, i); w = date(d).getDay(); if (w === 0 || w === 6) continue; days++; [[12, '12 PM CT'], [17, '5 PM CT']].forEach(function (t) { if (i || h < t[0]) out.push([d + ' ' + t[0], (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : sayWeek(d)) + ', ' + t[1]]); }); }
    return out;
  }
  function hasState(t) { t = line(t); return /\d{5}|,\s*[a-z]{2}|\b(mexico|canada)$/i.test(t) || !!S().place(t).state; }      // a ZIP, a state or province at the end, or anything behind a comma

  /* What the mail app gets when there is no form service, and what the page shows after sending. */
  var LABELS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['pickup_city', 'Pickup'], ['pickup_date', 'Ready to load'], ['delivery_city', 'Delivery'], ['delivery_date', 'Deliver by'], ['trailer', 'Trailer'], ['commodity', 'Commodity'], ['tarps', 'Tarps'],
    ['load_method', 'How it loads and unloads'], ['dock_hours', 'Dock hours or appointments'], ['weight_lb', 'Weight (lb)'], ['pieces', 'Pieces'], ['length_ft', 'Length (ft)'], ['width_ft', 'Width (ft)'], ['height_ft', 'Height (ft)'], ['po', 'PO number'], ['target', 'Target rate'], ['urgent', 'Urgent'], ['attached', 'Files'], ['portal_email', 'Signed in as'], ['source', 'Source']];
  var PASTED = 'Pasted email or load sheet:', ANY = 'Any open deck trailer', UNSURE = 'Not sure', ENOUGH = 20;      // ENOUGH: letters in the big box that are a request by themselves

  /* mount(form, o): the one quote form comes alive.
   * o.map: address of the map file.  o.page: 'portal' has the contact in More options and asks for no name.  o.files: false when this page has no road for a file.  o.loads() -> Promise of the customer's loads, asked once, when there is a PO to look for. */
  function mount(f, o) {
    if (!S() || !f || f.efgMore) return; o = o || {}; f.noValidate = true;
    function q(s) { return f.querySelector(s); }
    function all(s) { return [].slice.call(f.querySelectorAll(s)); }
    function m(k) { return q('[data-m="' + k + '"]'); }
    function note(k) { return q('.qm-note[data-k="' + k + '"]'); }
    /* What has no field of its own at our office goes as a line in the notes (lines() above), so its box gives up its name here. The names are for a page without scripts. */
    all('[data-m],[data-tr]').forEach(function (e) { e.removeAttribute('name'); });
    function hidden(n) { var e = doc.createElement('input'); e.type = 'hidden'; e.name = n; f.appendChild(e); return e; }
    var one = hidden('trailer'), method = hidden('load_method'), chips = all('[data-tr]'), box = q('.qm'), more_ = q('.qm-n'), saved = q('.qm-saved'), got = q('.qm-got'), sheet = q('.qf-paste'), text_ = m('pasted'), opener = q('[data-paste]'), room = q('[data-room]'), pick = q('[data-pick]'), desc = f.elements.description, left = doc.createElement('p');
    var stay = ['[data-f="commodity"]', '.dims'].map(function (s) { var e = q(s), c = doc.createComment(''); e.parentNode.insertBefore(c, e); return [e, c]; }), loads = null, known = [], asked = {}, again = '', turn = 0;
    left.className = 'qf-left'; left.hidden = true; f.insertBefore(left, q('.fact'));
    if (o.files !== false && root.EFGAttach) root.EFGAttach.mount(f); else if (q('[data-attach]')) q('[data-attach]').hidden = true;
    function files() { return o.files === false || !f.elements.attached ? '' : f.elements.attached.value; }
    function val(n) { var e = f.elements[n]; return e ? line(e.value) : ''; }
    function given() { return line(text_.value).length >= ENOUGH || !!files(); }

    /* ---- the trailers. "Any" and "Not sure" stand alone. */
    function picked() { return chips.filter(function (c) { return c.checked; }).map(function (c) { return c.value; }); }
    function setTrailers(list) { chips.forEach(function (c) { c.checked = list.indexOf(c.value) >= 0; }); }
    function alone(c) { if (c.checked) chips.forEach(function (x) { if (x !== c && (c.value === ANY || c.value === UNSURE || x.value === ANY || x.value === UNSURE)) x.checked = false; }); }
    function tap(name) { var c = chips.filter(function (x) { return x.value === name; })[0]; if (!c) return; c.checked = !c.checked; ['input', 'change'].forEach(function (k) { c.dispatchEvent(new Event(k, { bubbles: true })); }); }

    /* ---- what the options say */
    function get() {
      var x = {}, r = q('[name="flexible_by"]:checked'), k = q('[name="load_kind"]:checked');
      all('[data-m]').forEach(function (e) { var v = e.type === 'checkbox' ? e.checked : line(e.value); if (v && e !== text_) x[e.getAttribute('data-m')] = v; });
      if (x.flex && r) x.room = r.value; x.kind = k ? k.value : ''; x.trailers = picked(); if (again) x.again = true; return x;
    }
    function ends() { var a = S().read(f), p; if (a) return a; p = ['pickup', 'delivery'].map(function (k) { var x = S().place(val(k + '_city')); x.day = val(k + '_date'); return x; }); return p; }
    function facts() { var a = ends(); return { day: S().on(f) ? '' : val('pickup_date'), from: name(a[0]), to: name(a[a.length - 1]), today: now() }; }
    function words_() { return text(get(), facts()); }
    function show(el, t) { if (el.textContent !== t) el.textContent = t; el.hidden = !t; }
    function sync() {
      var a = picked(), pu = m('pu').value, de = m('de').value, unsure = a.indexOf(UNSURE) >= 0, at = doc.activeElement;
      one.value = a[0] || ''; method.value = [pu && pu + ' at pickup', de && de + ' at delivery'].filter(Boolean).join(', '); room.hidden = !m('flex').checked;
      if (unsure === pick.hidden) {      // what we need to pick the trailer stands right under it, and goes back when it is not asked for
        pick.hidden = !unsure; stay.forEach(function (s) { if (unsure) pick.appendChild(s[0]); else { s[1].parentNode.insertBefore(s[0], s[1].nextSibling); if (s[0].getAttribute('data-f')) mark('commodity', ''); } });
        if (!unsure) ['length_ft', 'width_ft', 'height_ft'].forEach(function (n) { mark(n, ''); }); q('[data-req]').hidden = !unsure; pick.classList.toggle('qf-on', unsure); if (at && f.contains(at) && at !== doc.activeElement) at.focus({ preventScroll: true });
      }
    }
    function draw() {
      sync(); var a = ends(), days = a.filter(function (s) { return s.day; }), my = ++turn, t = picked(), n = [].filter.call(box.querySelectorAll('input,select,textarea'), function (e) { return !e.closest('[data-you]') && (e.type === 'checkbox' ? e.checked : line(e.value)); }).length;
      more_.textContent = n ? ' (' + n + ' set)' : ''; show(note('fit'), t.length === 1 ? better(t[0], { h: size(val('height_ft')), l: size(val('length_ft')), wt: pounds(val('weight_lb')) }) : ''); show(note('unit'), doubt({ length_ft: val('length_ft'), width_ft: val('width_ft'), height_ft: val('height_ft'), weight_lb: val('weight_lb') }));
      if (again && poKey(val('po') || poIn(val('description'))) !== again) { again = ''; show(note('po'), ''); }
      show(q('[data-full]'), text_.value.length >= text_.maxLength ? 'This box is full. Check that the end made it in, or attach it as a file.' : '');
      if (days.length < 2) show(note('tight'), ''); else getMap(o.map).then(function (map) { if (my === turn) show(note('tight'), map ? tightSay(tight(map, a)) : ''); });
    }
    function fresh() { f.dispatchEvent(new Event('input', { bubbles: true })); }
    /* What hangs on the clock: the first day of the date boxes, and the times of "Need the rate by". A time that was picked and is over stays in the list until the check has asked about it. */
    function tick() {
      var e = m('by'), v = e.efgWant || e.value, a = byOptions(), h; if (v && !a.some(function (x) { return x[0] === v; })) a.unshift([v, sayWeek(v.slice(0, 10)) + (/ 12$/.test(v) ? ', 12 PM CT' : ', 5 PM CT')]);
      h = '<option value="">No set time</option>' + a.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
      if (e.efgList !== h) { e.innerHTML = e.efgList = h; e.value = v; } e.efgWant = '';
      ['pickup_date', 'delivery_date'].forEach(function (n) { if (f.elements[n].min !== now()) f.elements[n].min = now(); });
    }

    /* ---- one box, by its key: the name, or the word in data-m */
    function control(k) { return m(k) || f.elements[k]; }
    function write(k, v) {
      if (k === 'trailers' || k === 'trailer') { setTrailers(Array.isArray(v) ? v : k === 'trailers' ? String(v).split('|') : trailersIn(v)); return; }
      if (k === 'by') { m('by').efgWant = v; tick(); return; }
      if (k === 'flexible_by' || k === 'load_kind') { all('[name="' + k + '"]').forEach(function (r) { r.checked = r.value === v; }); return; }
      var e = control(k); if (!e || !e.tagName || e.type === 'hidden' || e.type === 'file') return; if (e.type === 'checkbox') { e.checked = !!v; return; } e.value = v; if (e.tagName === 'SELECT' && e.selectedIndex < 0) e.value = '';
    }
    function clear() { all('input,select,textarea').forEach(function (e) { if (/^(hidden|file|submit)$/.test(e.type)) return; if (e.type === 'radio') e.checked = e.defaultChecked; else if (e.type === 'checkbox') e.checked = false; else e.value = ''; }); }
    /* From a load, a tool or a link: only what it knows is changed. */
    function carry(x) {
      Object.keys(x).forEach(function (k) { if (!/_zip$|^stops$/.test(k) && x[k] != null) write(k, x[k]); });
      ['pickup', 'delivery'].forEach(function (k) { var e = f.elements[k + '_city']; if (x[k + '_zip']) e.value = withZip(e.value, x[k + '_zip']); }); if (x.stops) S().fill(f, x.stops, true); draw();
    }

    /* ---- paste an email, or one line typed.
     * made: what a text put on this form, so the next text can take it out again. A box that somebody typed in, or changed, is his, and no text changes it. */
    var made = {};
    function now_(k) { return k === 'trailers' ? picked().join('|') : control(k).value; }
    function free(k) { var v = now_(k); return !v || made[k] === v; }
    function ours(keys) { keys.forEach(function (k) { var v = now_(k); if (v) made[k] = v; }); }
    function undo() { Object.keys(made).forEach(function (k) { if (now_(k) === made[k]) write(k, ''); }); made = {}; }
    function read_() {
      var t = text_.value; if (!line(t)) { text_.focus(); return; }
      getMap(o.map).then(function (map) { if (f.isConnected && root.EFGRead) { tick(); put(root.EFGRead.read(t, { today: now(), map: map, stops: S().on(f) })); } });
    }
    function put(r) {
      var out = [], quest = '', own = S().on(f), his = 0, a, b, end = ' The whole text goes with your request.'; undo();
      function set(k, v, say) { if (!v) return; if (!free(k)) { if (line(now_(k)).toLowerCase() !== line(String(v)).toLowerCase()) his++; return; } write(k, v); if (!now_(k)) return; made[k] = now_(k); out.push(say); }
      if (r.pickup && r.delivery && !own) {
        a = ['pickup', 'delivery'].map(function (k) { return withZip(name(r[k]), r[k].zip); }); b = ['pickup', 'delivery'].map(function (k, i) { var v = val(k + '_city'); return !v || same(v, a[i]); });
        if (b[0] && b[1]) ['pickup', 'delivery'].forEach(function (k, i) { var c = k + '_city', p = r[k]; if (val(c)) return; write(c, a[i]); made[c] = now_(c); out.push((i ? 'delivery ' : 'pickup ') + a[i]); if (p.which) quest += ask(c, name(p), p.which); });
        else his++;      // he typed another town: then this text may be about another load, and the other town is not taken either
      }
      if (!own) { b = r.by && (val('pickup_date') || r.day); set('pickup_date', r.day, 'ready ' + (r.day && sayWeek(r.day))); if (!b || r.by >= (val('pickup_date') || r.day)) set('delivery_date', r.by, 'deliver by ' + (r.by && sayWeek(r.by))); }
      set('trailers', r.trailers && r.trailers.join('|'), r.trailers && r.trailers.map(function (t) { return t === 'RGN' ? 'RGN' : t.toLowerCase(); }).join(' or '));
      set('commodity', r.commodity, r.commodity); set('weight_lb', r.weight, r.weight + ' lb'); set('pieces', r.pieces, r.pieces + (r.pieces === '1' ? ' piece' : ' pieces'));
      if (r.length_ft && r.width_ft && r.height_ft && free('length_ft') && free('width_ft') && free('height_ft')) { ['length_ft', 'width_ft', 'height_ft'].forEach(function (k) { write(k, r[k]); made[k] = r[k]; }); out.push('size ' + [r.length_ft, r.width_ft, r.height_ft].map(function (v) { return /^[\d.]+$/.test(v) ? v + ' ft' : v; }).join(' x ')); }
      else ['length', 'width', 'height'].forEach(function (k) { var v = r[k + '_ft']; set(k + '_ft', v, k + ' ' + v + (/^[\d.]+$/.test(v) ? ' ft' : '')); });
      set('tarps', r.tarps, r.tarps === 'No' ? 'no tarps' : 'tarps'); set('po', r.po, 'PO ' + r.po);
      got.innerHTML = '<p>' + (out.length ? '<b>Filled in: ' + esc(out.join(', ')) + '.</b> Check it below.' : r.more ? '<b>This looks like more than one load or stop, so we left the boxes alone.</b>' : his ? '<b>We left what you typed as it is.</b>' : '<b>We could not read this for sure, so we left the boxes alone.</b>') + (out.length && r.more ? ' There may be more than one stop, so the cities are yours to fill in.' : '') + (out.length && his ? ' What you typed yourself stays.' : '') + end + '</p>' + quest;
      draw(); fresh();
    }
    function same(v, w) { var x = S().place(v), y = S().place(w); return want(x.city || v) === want(y.city || w) && !(x.state && y.state && x.state !== y.state); }
    function ask(k, city, list) { return '<span class="qm-q" data-k="' + k + '"><b>' + esc(city) + ': which one?</b> ' + (list.length > 6 ? '<label class="pt-sr vh" for="' + f.elements[k].id + '-w">State or province</label><select id="' + f.elements[k].id + '-w" data-w="' + k + '"><option value="">State</option>' + list.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select>' : list.map(function (s) { return '<button type="button" class="qm-w" data-w="' + k + '" value="' + s + '">' + s + '</button>'; }).join('')) + '</span>'; }
    function choose(el, v) {
      var k = el.getAttribute('data-w'), e = f.elements[k], x = el.closest('.qm-q'), next; e.value = S().place(e.value).city + ', ' + v; made[k] = e.value; x.parentNode.removeChild(x);
      next = got.querySelector('.qm-w,.qm-q select') || f.elements.delivery_city; if (next.offsetParent) next.focus(); fresh();
    }
    got.addEventListener('click', function (e) { if (e.target.className === 'qm-w') choose(e.target, e.target.value); });
    got.addEventListener('change', function (e) { e.stopPropagation(); if (e.target.value) choose(e.target, e.target.value); });
    got.addEventListener('input', function (e) { e.stopPropagation(); });
    /* A town typed by hand answers the question that was open for it. */
    function byHand(e) { var x = e.target !== f && e.target.name && got.querySelector('.qm-q[data-k="' + e.target.name + '"]'); if (x) x.parentNode.removeChild(x); }
    function openSheet(on) { opener.setAttribute('aria-expanded', on ? 'true' : 'false'); sheet.hidden = !on; }
    opener.addEventListener('click', function () { var on = sheet.hidden; openSheet(on); if (on) { getMap(o.map); text_.focus(); } });
    q('[data-read]').addEventListener('click', read_); text_.addEventListener('paste', function () { setTimeout(read_, 0); });

    /* ---- is it ready to go? Every box that needs a look says so itself, and the first one gets the cursor. */
    function mark(n, msg) {
      var w = q('[data-f="' + n + '"]'), e = w && w.querySelector('.qf-err'), c = n === 'trailer' ? q('.qf-chips') : f.elements[n] || w && w.querySelector('input,select,textarea'), id; if (!w || !msg && !e) return;
      if (!e) { e = doc.createElement('p'); e.className = 'err qf-err'; e.id = (n === 'trailer' ? chips[0].id.replace(/-tr-.*/, '-trailer') : c.id) + '-e'; if (n === 'trailer') c.parentNode.insertBefore(e, c.nextSibling); else w.appendChild(e); }
      w.classList.toggle('bad', !!msg); e.textContent = msg; e.hidden = !msg; id = (c.getAttribute('aria-describedby') || '').split(' ').filter(function (x) { return x && x !== e.id; });
      if (msg) { c.setAttribute('aria-invalid', 'true'); id.unshift(e.id); } else c.removeAttribute('aria-invalid'); if (id.length) c.setAttribute('aria-describedby', id.join(' ')); else c.removeAttribute('aria-describedby');
    }
    var NEED = { commodity: 'Tell us what it is.', length_ft: 'Add the length.', width_ft: 'Add the width.', height_ft: 'Add the height.' };
    function check() {      // the names of the boxes that need a look, from the top of the page down
      var out = [], lift = given(), own = S().on(f), d1 = val('pickup_date'), d2 = val('delivery_date'), ph = val('phone'), em = val('email'), unsure = picked().indexOf(UNSURE) >= 0, by = m('by').value, pair = q('.pair'), none = !ph && !em;
      function put_(n, msg) { mark(n, msg); if (msg) out.push(n); }
      tick();
      ['pickup', 'delivery'].forEach(function (k) { var c = val(k + '_city'); put_(k + '_city', lift ? '' : !c ? 'Add the ' + k + ' city and state.' : !hasState(c) ? 'Add the state too, like Grand Rapids, MI.' : ''); });
      put_('pickup_date', !own && d1 && d1 < now() ? 'Pick today or a later date.' : ''); put_('delivery_date', own || !d2 ? '' : d2 < now() ? 'Pick today or a later date.' : d1 && d2 < d1 ? 'This is before the ready day. Check the two dates.' : '');
      put_('trailer', lift || picked().length ? '' : 'Choose a trailer. Not sure is fine.');
      Object.keys(NEED).forEach(function (n) { put_(n, !lift && unsure && !val(n) ? NEED[n] : ''); });
      put_('rate_by', by && !byOptions().some(function (x) { return x[0] === by; }) ? 'This time has passed. Pick a later one.' : '');
      if (o.page !== 'portal') put_('name', val('name') ? '' : 'Add your name.');
      put_('phone', ph && ph.replace(/\D/g, '').length < 7 ? 'Check that phone number. Include the area code.' : ''); put_('email', em && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) ? 'Check that email. It should look like name@company.com.' : '');
      pair.classList.toggle('bad', none); if (none) { out.push('phone'); ['phone', 'email'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', 'true'); }); }
      function spot(n) { return q('[data-f="' + n + '"]'); } return out.sort(function (a, b) { return spot(a).compareDocumentPosition(spot(b)) & 4 ? -1 : 1; });
    }
    function go(n) {      // to the box, wherever it stands
      if (/^(pickup|delivery)_/.test(n) && S().on(f)) { S().open(f, n); return; } if (box.contains(q('[data-f="' + n + '"]'))) box.open = true;
      var e = n === 'trailer' ? chips[0] : f.elements[n] || q('[data-f="' + n + '"] select,[data-f="' + n + '"] input'); e.focus(); if (e.scrollIntoView) e.scrollIntoView({ block: 'center' });
    }
    function ready() { var a = check(); show(left, a.length > 1 ? a.length + ' things to fix. Each one is marked above.' : ''); if (a.length) { go(a[0]); return false; } return !askAgain(); }
    f.addEventListener('input', function (e) {
      var w = e.target !== f && e.target.closest && e.target.closest('.bad[data-f]'), n = e.target.name; if (w) mark(w.getAttribute('data-f'), ''); left.hidden = true; byHand(e);
      if (n === 'phone' || n === 'email') { q('.pair').classList.remove('bad'); ['phone', 'email'].forEach(function (k) { if (!q('[data-f="' + k + '"]').classList.contains('bad')) f.elements[k].removeAttribute('aria-invalid'); }); }
      if (given()) ['pickup_city', 'delivery_city', 'trailer', 'commodity', 'length_ft', 'width_ft', 'height_ft'].forEach(function (k) { mark(k, ''); });
    });
    f.addEventListener('change', byHand);

    /* ---- the same PO twice */
    function po() { return val('po') || poIn(val('description')); }
    function look() { if (!loads && o.loads && poKey(po())) loads = Promise.resolve(o.loads()).then(function (l) { known = l || []; }, function () { loads = null; }); }
    function askAgain() {      // true: the question stands on the page and nothing goes. The next Send goes
      var p = po(), k = poKey(p), was, hit; if (!k || asked[k]) return false;
      hit = known.filter(function (l) { return (l.refs || []).some(function (r) { return r.kind === 'po' && poKey(r.value) === k; }) || poKey(l.po) === k; })[0]; was = keep.sentAt(p); if (!hit && !was) return false;
      asked[k] = 1; again = k; show(note('po'), 'PO ' + line(p).replace(/^\s*P\.?O\.?[\s#:-]*/i, '') + ' is already on ' + (hit ? 'load ' + hit.id + (hit.origin && hit.origin.city ? ', ' + name(hit.origin) + ' to ' + name(hit.dest) : '') : 'a request you sent on ' + sayDay(iso(new Date(was)))) + '. Did you mean to send it again? If so, press Send once more.'); return true;
    }

    /* ---- what goes. In the notes, from the top: the stops, the options, his own words, the pasted text. */
    function tail() { var own = String(desc.value).trim(), p = text_.value.replace(/\r/g, '').trim(); return (own && p ? own + '\n\n' : own) + (p ? PASTED + '\n' + p : ''); }
    function send(fd) {
      ['load_kind', 'flexible_by'].forEach(function (n) { fd['delete'](n); }); var t = [words_(), tail()].filter(Boolean).join('\n\n'); if (t) fd.set('description', t); S().put(fd, f);
    }
    /* screen: what the customer reads after sending, without the two lines that only the office needs. */
    function compose(screen) {
      var st = S().words(f), many = picked().length > 1, own = String(desc.value).trim(), p = text_.value.trim();
      var L = LABELS.map(function (l) { var k = l[0], v = screen && (k === 'portal_email' || k === 'source' || st && /^(pickup|delivery)_/.test(k)) || k === 'trailer' && many ? '' : val(k); if (v && screen && date(v)) v = sayWeek(v); return v ? l[1] + ': ' + v : ''; }).filter(Boolean).join('\n');
      return [st, words_(), L, own ? 'Notes:\n' + own : '', p ? PASTED + '\n' + p : ''].filter(Boolean).join('\n\n');
    }
    /* Before anything is shown or sent, and when the form starts again. */
    function tidy() { made = {}; again = ''; asked = {}; got.textContent = ''; openSheet(!!text_.value); box.open = false; left.hidden = true; all('.qm-note').forEach(function (e) { show(e, ''); }); all('[data-f].bad').forEach(function (w) { mark(w.getAttribute('data-f'), ''); }); q('.pair').classList.remove('bad'); all('[aria-invalid]').forEach(function (e) { e.removeAttribute('aria-invalid'); }); tick(); draw(); }

    f.addEventListener('change', function (e) { if (e.target.hasAttribute('data-tr')) alone(e.target); if (e.target === m('flex') && !e.target.checked) all('[name="flexible_by"]').forEach(function (r) { r.checked = false; }); }, true);
    chips.forEach(function (c) { c.addEventListener('input', function () { alone(c); }); });
    f.addEventListener('input', function () { draw(); look(); }); f.addEventListener('change', function () { draw(); });
    f.addEventListener('reset', function () { setTimeout(tidy, 0); }); f.addEventListener('focusin', tick);
    f.efgMore = { get: get, facts: facts, words: words_, ready: ready, put: send, compose: compose, carry: carry, write: write, clear: clear, tidy: tidy, picked: picked, po: po, ours: ours, page: o.page, open: function () { box.open = true; }, sheet: openSheet, files: files,
      saved: function (t, fn) { if (saved.efgSaid === t) return; saved.efgSaid = t; saved.textContent = t ? t + ' ' : ''; if (t && fn) { var b = doc.createElement('button'); b.type = 'button'; b.className = 'qf-over'; b.textContent = 'Start over'; b.addEventListener('click', fn); saved.appendChild(b); } } };
    if (o.page === 'portal') { var me = keep.me(); ['name', 'phone'].forEach(function (k) { if (me[k] && !val(k)) f.elements[k].value = me[k]; }); }
    if (o.guide && root.EFGTrailers) root.EFGTrailers.mount(f, picked, tap);
    tick(); draw();
  }
  function on(f) { return f && f.efgMore; }
  function name(p) { return p && p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }

  /* The half-filled request. grab: everything typed. back: it goes into an empty form. A day that has passed stays out, and so do files: a page cannot keep them. */
  function grab(f) {
    var d = { at: Date.now(), fields: {} }, s = S().draft(f), t = on(f).picked();
    [].forEach.call(f.elements, function (e) {
      var k = e.getAttribute('data-m') || e.name; if (!k || /^(hidden|submit|button|file)$/.test(e.type) || k === 'botcheck' || e.hasAttribute('data-tr')) return;
      if (e.type === 'checkbox') { if (e.checked) d.fields[k] = 'Yes'; } else if (e.type === 'radio') { if (e.checked && !e.defaultChecked) d.fields[k] = e.value; } else if (line(e.value)) d.fields[k] = e.value;
    });
    if (t.length) d.fields.trailers = t.join('|'); if (s) d.stops = s; if (on(f).files()) d.files = on(f).files(); return d;
  }
  function back(f, d) {
    var today = now(), stops_ = Array.isArray(d.stops) && d.stops.map(function (s) { var o = {}, k; for (k in s) if (k !== 'day' || s[k] >= today) o[k] = s[k]; return o; }), M = on(f); M.clear();
    Object.keys(d.fields).forEach(function (k) { var v = d.fields[k]; if (typeof v !== 'string' && v !== true || /_date$/.test(k) && v < today) return; M.write(k, v); });
    if (stops_) S().fill(f, stops_, true); if (d.fields.pasted) M.sheet(true); f.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function shape(f) { var d = grab(f); return JSON.stringify([d.fields, d.stops]); }
  /* From now on this form keeps itself, and what waited goes back in. Called when the page has filled the form with what it knows.
   * o.open()  draws the form again.  o.carry: the request came from a load or a tool. It never takes the place of one that waits: it has a place of its own, and the other one gets a line to open it. */
  function route(d) { var a = d.fields.pickup_city, b = d.fields.delivery_city; return a && b ? line(a) + ' to ' + line(b) : line(a || b || ''); }
  function offer(p, others, open) {
    others.forEach(function (x) { var r = route(x.d), s = doc.createElement('span'); s.innerHTML = 'A request you started is still here' + (r ? ': ' + esc(r) : '') + '. <button class="pt-linkbtn qf-over" type="button">Open that one</button>'; p.appendChild(s); s.querySelector('button').addEventListener('click', function () { pick_ = x.n; open(); }); });
  }
  function wait(f, o) {
    if (!on(f)) return; var c = o.carry, all = keep.all(), want = pick_, first = c && c.first || shape(f), p = doc.createElement('p'), mine, n, others; pick_ = null;
    mine = all.filter(function (x) { return c ? x.n === c.place : want === null || x.n === want; })[0] || null; n = mine ? mine.n : 0; others = all.filter(function (x) { return x !== mine; }); p.className = 'qm-kept'; if (c) c.first = first;
    if (mine) back(f, mine.d); else if (c && c.kept) back(f, c.kept);
    function over() { keep.drop(n); pick_ = 0; if (c) c.kept = null; o.open(); }
    if (mine && !c) { p.innerHTML = '<span>You started this request on ' + sayDay(iso(new Date(mine.d.at))) + '. Nothing has been sent yet.' + (mine.d.files ? ' Attach your file again: ' + esc(mine.d.files) + '.' : '') + ' <button class="pt-linkbtn qf-over" type="button">Start over</button></span>'; p.querySelector('button').addEventListener('click', over); }
    offer(p, others, o.open); [].forEach.call(f.parentNode.querySelectorAll('.qm-kept'), function (x) { x.parentNode.removeChild(x); }); if (p.firstChild) f.parentNode.insertBefore(p, f);
    function save() {
      if (!f.isConnected || f.hidden) return; var g = grab(f); if (c) c.kept = g;
      if (JSON.stringify([g.fields, g.stops]) === first) { keep.drop(n); on(f).saved(''); return; }
      n = n || keep.free(); if (c) c.place = n; on(f).saved(!keep.save(n, g) ? '' : mem ? 'Kept in this page while you look around. In the real portal it waits on your device.' : 'Saved on this device as you type. You can finish it later.' + (g.files ? ' Files are not saved.' : ''), over);
    }
    on(f).leave = function () { keep.drop(n); pick_ = 0; };
    on(f).gone = function () {      // sent: this one waits no more. Another one that waits is offered again
      keep.drop(n); n = 0; if (p.parentNode) p.parentNode.removeChild(p); p = doc.createElement('p'); p.className = 'qm-kept'; offer(p, keep.all(), o.open); var b = f.parentNode.querySelector('.done .again'); if (p.firstChild && b) { b.parentNode.insertBefore(p, b); b.addEventListener('click', function () { pick_ = 0; }, true); }
    };
    if (!f.efgSave) ['input', 'change'].forEach(function (k) { f.addEventListener(k, function () { f.efgSave(); }); }); f.efgSave = save; if (mine) save();
  }
  function sent(f) { if (!on(f)) return; keep.sent(on(f).po()); if (on(f).page === 'portal') keep.me({ name: line(f.elements.name.value), phone: line(f.elements.phone.value) }); if (on(f).gone) on(f).gone(); }
  function leave(f) { if (on(f) && on(f).leave) on(f).leave(); }      // "Start with an empty form": this one is not wanted, and none of the others opens by itself

  /* The public form: one place on this device, no sign-in. x: what a link or a tool of ours brought. */
  function site(f, x, o) {
    keep.site(); mount(f, o); if (!on(f)) return; var given = x && Object.keys(x).length;
    function begin() { wait(f, { open: function () { f.reset(); on(f).clear(); if (root.EFGUrgent) root.EFGUrgent.set(f, false); S().fill && f.efgBoard && f.efgBoard.reset(); on(f).tidy(); begin(); f.elements.pickup_city.focus(); } }); }
    begin(); if (given) { on(f).carry(x); if (['weight_lb', 'pieces', 'length_ft', 'description'].some(function (k) { return x[k]; })) on(f).open(); f.dispatchEvent(new Event('input', { bubbles: true })); }
    if (root.EFGUrgent) root.EFGUrgent.sync(f);
  }

  root.EFGMore = { mount: mount, site: site, wait: wait, sent: sent, leave: leave, owner: keep.owner, wipe: keep.wipe, inPage: keep.inPage };
  for (var k in pure) root.EFGMore[k] = pure[k];
})(typeof window === 'object' ? window : this);
