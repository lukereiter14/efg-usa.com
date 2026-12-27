/* The quiet part of the quote request in the portal: one line that fills the form, "More options", two plain notes, and a request that waits. Plain JavaScript, no libraries, no server.
 *
 * Used by portal.js (signed in) and portal-sample.js (the sample). The public form does not load this file.
 * A request that uses none of it leaves the page exactly as it did before: the same boxes, the same mail, the same copy for our office.
 *
 * HOW IT GOES   As plain words in the notes, under the first line "Request options:", one fact on a line, always in the order and the shape of lines() below. Our office finds them by that first line, so the shape is fixed.
 *               The list of stops (stops.js) stands above it, the customer's own words below. Only the delivery day also goes in its own box, delivery_date, which our office knows.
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
   * read(text, {today, map, stops}) -> {pickup, delivery, trailer, trailer2, day, by, weight, ask, left, more, miss, each}.
   * HOW IT READS   The line is cut into parts: at commas, semicolons, " - ", and around the two towns. A part fills something only when all of it is made of the pieces in piece() below. One other word in it, and the whole part goes to left as it was typed.
   *                So nothing here looks for a day or a number inside free text. To teach it something, add a piece. Never an exception.
   * pickup, delivery: {city, state, zip}.   added: we put the state there.   which: the states it could be, and none is taken.
   * day, by: {is: '2027-01-07', said: 'Friday'}, or {which: [two days], said: 'next Friday'}.   ask: days that can be the ready day or the delivery day, the same shape.
   * name: a weekday with no date.   after: the delivery day was moved behind the ready day.   typed: town and state as typed, when our map has no such town in that state.
   * more: there may be more than one pickup or delivery. Then only the trailer is filled, and the whole line stays in left.   miss: a town beside a "to", and no two towns read.   each: a weight that can be of one piece.   stops: the form has a list of stops, so towns and days stay in left. */
  var TRAILERS = { flatbed: 'Flatbed', stepdeck: 'Step deck', dropdeck: 'Step deck', doubledrop: 'Double drop', rgn: 'RGN', removablegooseneck: 'RGN', lowboy: 'RGN', conestoga: 'Conestoga', hotshot: 'Hotshot', stretch: 'Stretch', heavyhaul: 'Heavy haul' };
  var MONTHS = /^(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/, WEEKDAYS = /^(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?$/;
  /* The words that settle what a day is. DAYISH and DROPISH only make it ask more: they are wide on purpose, and nothing is ever filled because of them. */
  var READY = /^(?:ready|pick-?up|loads?|available)$/, DROP = /^(?:deliver|delivery|due|del|arrive)$/;
  var DAYISH = /\b(?:mon|tue|wed|thu|fri|sat|sun)(?:s|r|rs|nes|ur)?(?:days?)?\b|\b(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b|\b(?:january|february|march|april|may|june|july|august|september|october|november|december|today|tomorrow|tonight|tmrw|weeks?|weekend)\b|\d\/\d|\b\d+-\d+\b|\b\d+(?:st|nd|rd|th)\b/;
  var DROPISH = /d[ei]?l[ie]?v|\bdel(?:s|iery)?\b|\bdue\b|\barr|\beta\b|\bdrop|rec(?:ei|ie)v|\brec[vd]|unload|off-?load|consign|\bapp(?:oin)?t|\bon-?site\b|\bsite\b|\bthere\b|\bby\b|\bbefore\b|\blatest\b|deadline|destin|\bneed(?:s|ed)\b|\bmust\b/;
  var WEIGHT = /^(?:total )?(?:weight:? )?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(?:(k) ?)?(lbs?|pounds|#)?(?: total)?$/, HEAVY = /\d ?(?:k\b|lbs?\b|pounds?\b|#|tons?\b|kgs?\b)/;
  var THINGS = '(?:coils?|beams?|plates?|bundles?|crates?|skids?|pallets?|pipes?|machines?|units?|sheets?|rolls?|tanks?|bars?|castings?|blocks?|panels?|items?|box(?:es)?|loads?|trucks?|pcs?|pieces?)';
  var EACH = new RegExp('\\b(?:each|ea|apiece|per|pcs?|pieces?|qty|quantity|count)\\b|@|x ?(?:\\d{4}|\\d+,\\d{3}|\\d+k)|\\b\\d+x(?![\\w\'"])|(?:^|[^\\w])x\\d{1,3}(?![\\w\'"])|\\b' + THINGS + '[ ,:]+\\d{1,3}(?![\\d,.\\/\'"-]|\\w)|\\b(?:[2-9]|\\d{2,}|two|three|four|five|six|seven|eight|nine|ten) (?:(?!ft\\b|foot\\b|feet\\b|in\\b)[\\w-]+ ){0,2}' + THINGS + '\\b');
  var MONEY = /\$|\b(?:values?|valued|worth|insur\w*|budget\w*|coverage|price\w*|rates?|costs?|pay\w*|offer\w*|usd|dollars?|target)\b/;      // a bare "k" beside one of these can be money
  var TAIL = /^(?:heights?|cent(?:er|re)|grove|city|park|springs?|falls|beach|hills?|valley|village|lakes?|creek|point|ridge|township|twp|county|junction|station|harbor|bay|island|mills?|river|north|south|east|west|area)$/;      // "Dallas Center" is not Dallas
  /* What can stand in front of one more stop. LOADAT and DROPAT also say which end it is, over the small words SMALL. */
  var JOIN = /^(?:to|from|or|and|then|plus|via|thru|through|in|at|&|\+|->)$/, LOADAT = /^(?:pick(?:s|ing)?|pick-?ups?|load(?:s|ing)?)$/, DROPAT = /^(?:deliver(?:s|y|ies|ing)?|del|drops?|drop-?offs?|unload(?:s|ing)?)$/, STOPAT = /^stop(?:s|ping)?$/, SMALL = /^(?:to|in|at|from|on|off|up|the|a|also|again|then|and)$/;
  /* Towns that are plain words too. In small letters they are the word. */
  var PLAIN = /^(?:crane|price|early|home|many|center|central|bay|van|forks|mills|tool|lead|worth|industry|energy|union|normal|advance|green|gray|pink|page|spring|bend|gap|walls|blades|hooks|marks|strong|wells|pace|media|combine|ball|clay|gypsum|enterprise)$/;
  /* How a request can open. It asks for nothing the form does not. */
  var OPEN = /^(?:(?:please|pls) )?(?:quote|(?:(?:i|we) )?need an? (?:quote|rate|truck))(?: please)?(?: for| on)?$/, ASKING = /\b(?:quotes?|rates?|price|call|email|answer|reply|need)\b/;
  var CODE = {}; 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' ').forEach(function (c, i) { CODE[c] = i > 50 ? 'CA' : 'US'; });
  /* The first three digits of a ZIP, by state. */
  var ZIPS = {}; 'AL350-369 AK995-999 AZ850-865 AR716-729 CA900-961 CO800-816 CT060-069 DE197-199 DC200-205 FL320-349 GA300-319 GA398-399 HI967-968 ID832-838 IL600-629 IN460-479 IA500-528 KS660-679 KY400-427 LA700-714 ME039-049 MD206-219 MA010-027 MI480-499 MN550-567 MS386-397 MO630-658 MT590-599 NE680-693 NV889-898 NH030-038 NJ070-089 NM870-884 NY100-149 NC270-289 ND580-588 OH430-459 OK730-749 OR970-979 PA150-196 RI028-029 SC290-299 SD570-577 TN370-385 TX750-799 UT840-847 VT050-059 VA201-201 VA220-246 WA980-994 WV247-268 WI530-549 WY820-831'.split(' ').forEach(function (x) { for (var n = +x.slice(2, 5); n <= +x.slice(6); n++) ZIPS[n] = (ZIPS[n] || []).concat(x.slice(0, 2)); });
  function zipIn(z, states) { return /^\d{5}(-\d{4})?$/.test(z) && !/^\d{3}00$/.test(z) && (ZIPS[+z.slice(0, 3)] || []).filter(function (s) { return !states || states.indexOf(s) >= 0; })[0] || ''; }      // a round number is as good a weight
  var NEAR = 92;      // days. A date with no year that has passed means next year only when that is near

  function read(input, o) {
    var raw = line(input), s = raw.toLowerCase().replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/\u2192/g, '>').replace(/\d,(?=\d{3}(?!\d))/g, function (x) { return x.charAt(0) + '\u0001'; }).replace(/(?:^|[^\d\/.])\d{1,3}, (?=\d{3}(?!\d))/g, function (x) { return x.slice(0, -2) + '\u0001\u0002'; }), caps = !/[a-z]/.test(raw), today = o.today, out = { left: [], ask: [] };
    /* w: the words, small, with no full stop behind them. sep[i]: what stands between word i and the one before it: '' (nothing), ',', ';' or '-'. A comma inside a number belongs to it. */
    var w = [], from = [], to = [], sep = [], next = ',', re = /[^\s,;]+|[,;]/g, m, n;
    while ((m = re.exec(s))) { if (/^[,;]$/.test(m[0])) next = m[0]; else if (m[0] === '-') next = next || '-'; else { w.push(m[0].replace(/\u0001/g, ',').replace(/\u0002/g, ' ').replace(/([^.!])[.!]+$/, function (x, y) { return y; })); from.push(m.index); to.push(m.index + m[0].length); sep.push(next); next = ''; } }
    n = w.length; sep[n] = ',';
    function kind(i) { return /^(today|tomorrow)$/.test(w[i]) || WEEKDAYS.test(w[i]) ? 'week' : /^\d+\/\d+(\/\d+)?$/.test(w[i]) || MONTHS.test(w[i]) && /^\d/.test(w[i + 1]) ? 'date' : ''; }
    function endKind(i) { return MONTHS.test(w[i - 1]) && /^\d/.test(w[i]) ? 'date' : kind(i); }
    // what belongs together over a comma or a dash: "Friday, January 8", "Jan 6, 2027", and "Friday - Monday" or "40 - 45k", which are no two parts
    for (m = 1; m < n; m++) if (sep[m] === '-' ? /\d/.test(w[m - 1]) && /^\d/.test(w[m]) || endKind(m - 1) && (kind(m) || /^(\d|next$)/.test(w[m])) || /\d/.test(w[m - 1]) && kind(m) : sep[m] === ',' && endKind(m - 1) && (kind(m) && kind(m) !== endKind(m - 1) || endKind(m - 1) === 'date' && /^20\d\d$/.test(w[m]))) sep[m] = sep[m] === '-' ? ' - ' : '';
    function starts(i) { return i === 0 || i >= n || /^[,;-]$/.test(sep[i]); }

    /* ---- the days. A closed list: today, tomorrow, a weekday, "next" and a weekday, a month and a number, 1/6, 1/6/2027, and a weekday with a date that agrees. */
    function core(i) {
      var x = w[i], y = +today.slice(0, 4), nx = x === 'next' && !sep[i + 1], d, v, e = i + 1;
      if (x === 'today' || x === 'tomorrow') return { n: e, kind: 'week', is: plus(today, x === 'today' ? 0 : 1) };
      if (nx) { x = w[i + 1]; e++; }
      if (WEEKDAYS.test(x)) { v = (WK.indexOf(x.charAt(0).toUpperCase() + x.slice(1, 3)) - date(today).getDay() + 7) % 7; d = plus(today, nx && !v ? 7 : v); return nx || !v ? { n: e, kind: 'week', name: true, is: d, which: [d, plus(d, 7)] } : { n: e, kind: 'week', name: true, is: d }; }      // "next Thursday", or Thursday on a Thursday: two people mean two days by it
      if (nx) return null;
      if ((m = /^(\d\d?)\/(\d\d?)(?:\/(\d{4}))?$/.exec(x))) v = [+m[1], +m[2], m[3]];
      else if ((m = MONTHS.exec(x)) && !sep[e] && (d = /^(\d\d?)(?:st|nd|rd|th)?$/.exec(w[e]))) { v = [MON.indexOf(x.charAt(0).toUpperCase() + x.slice(1, 3)) + 1, +d[1]]; e++; if (e < n && !sep[e] && /^\d{4}$/.test(w[e])) v[2] = w[e++]; } else return null;
      d = '-' + two(v[0]) + '-' + two(v[1]); x = (v[2] || y) + d; if (!v[2] && date(x)) { if (x < today) { x = (y + 1) + d; m = NEAR; } else m = 300; if (date(x) && date(x) - date(today) > m * DAY) return null; }      // 12/28 typed in January was the last one
      return date(x) && x >= today && date(x) - date(today) < 400 * DAY ? { n: e, kind: 'date', is: x, size: /^\d\d?\/(2|3|4|8|16)$/.test(w[i]) } : null;
    }
    function day(i) {
      var a = core(i), b, c; if (!a || a.n >= n || sep[a.n]) return a; b = core(a.n); if (!b) return a.n < n && kind(a.n) ? null : a; if (a.kind === b.kind) return null;
      c = a.kind === 'date' ? a : b; m = c === a ? b : a; return (m.name ? date(m.is).getDay() === date(c.is).getDay() : m.is === c.is) ? { n: b.n, kind: 'date', is: c.is } : null;
    }
    /* ---- the pieces. Each one is known to its last word, or it is no piece. */
    function piece(i, end) {
      var j = i, k, a, b, x;
      function ends(x) { return x && x.n <= end ? x : null; }
      if (w[i] === 'pick' && w[i + 1] === 'up' && !sep[i + 1]) j = i + 2; else if (READY.test(w[i].replace(/:$/, '')) || DROP.test(w[i].replace(/:$/, ''))) j = i + 1;
      if (j > i) { a = j === i + 1 && DROP.test(w[i].replace(/:$/, '')) ? 'by' : 'day'; b = !sep[j] && /^(on|by):?$/.test(w[j]); if (b) j++; x = j < end && !sep[j] && ends(day(j)); return x && { n: x.n, put: x.size && !b && /^load/.test(w[i]) ? 'ask' : a, open: true, day: x }; }      // "load 1/2" can be half a load
      if ((x = ends(day(w[i] === 'on' && !sep[i + 1] && i + 1 < end ? i + 1 : i)))) return x.n < end && !sep[x.n] && (READY.test(w[x.n]) || DROP.test(w[x.n]) || w[x.n] === 'pick') ? null : { n: x.n, put: 'ask', day: x };      // "Friday pickup Monday" can be read two ways
      if (i === 0) for (k = Math.min(7, end); k > 0; k--) if (!sep.slice(1, k).some(Boolean) && OPEN.test(w.slice(0, k).join(' ').replace(/:$/, '')) || k === 1 && /^(i|we)$/.test(w[0]) && w[1] === 'need') return { n: k, put: 'open' };
      function trailer(i) { if (/^(on|in)$/.test(w[i])) i++; if (/^an?$/.test(w[i])) i++; for (var k = 2, v; k > 0; k--) { v = w.slice(i, i + k).join('').replace(/-/g, ''); if (i + k <= end && (k < 2 || !sep[i + 1]) && has(TRAILERS, v) && !town(i)) return { n: i + k + (/^(trailer|truck)$/.test(w[i + k]) && !sep[i + k] ? 1 : 0), is: TRAILERS[v] }; } return null; }
      a = ends(trailer(w[i] === 'need' ? i + 1 : i)); if (a) { b = w[a.n] === 'or' && !sep[a.n] && ends(trailer(a.n + 1)); return { n: b ? b.n : a.n, put: 'trailer', is: a.is, or: b && b.is !== a.is ? b.is : '' }; }
      for (k = Math.min(5, end - i); k > 0; k--) if (!sep.slice(i + 1, i + k).some(Boolean) && (m = WEIGHT.exec(w.slice(i, i + k).join(' '))) && (m[2] || m[3])) { x = Math.round(+m[1].replace(/,/g, '') * (m[2] ? 1000 : 1)); return x >= 100 && x <= 2e6 ? { n: i + k, put: 'weight', is: commas(x), bare: !m[3] } : null; }
      return null;
    }
    function parse(a, b) { var out = [], p, i = a; if (sep.slice(a + 1, b).indexOf(' - ') >= 0) return null; while (i < b) { p = piece(i, b); if (!p || p.day && out[0] && out[0].put === 'open') return null; p.a = i; p.b = i = p.n; out.push(p); } return out; }

    /* ---- the towns: a name on our map, the state, the ZIP. A name that is not on it is no town here. */
    function town(i) {
      var k, e, x, c, p, st, up, over, free; if (i >= n) return null;
      for (k = 5; k > 0; k--) {
        e = i + k; if (e > n || w.slice(i, e).some(function (t, j) { return j && sep[i + j] || !/^[a-z][a-z.'-]*$/.test(t); }) || w[e - 1] === 'dc') continue;
        st = statesOf(o.map, w.slice(i, e).join(' ')); if (w[i] === 'washington' && k === 1) st = st.concat('DC').sort(); if (!st.length) continue;
        p = { city: nice(raw.slice(from[i], to[e - 1])) };
        c = w[e]; over = sep[e] === ','; if (e < n && (over || !sep[e])) {
          up = !caps && raw.slice(from[e], to[e]).slice(0, 2) === c.slice(0, 2).toUpperCase(); x = c.replace(/\.|:$/g, '').toUpperCase(); free = e + 1 === n || sep[e + 1] || w[e + 1] === 'to' || zipIn(w[e + 1], [x]) || /^[a-z]\d[a-z]$/.test(w[e + 1]);
          if (/^[A-Z]{2}$/.test(x) && has(CODE, x)) { if (up || (/^(IN|ON|OR|ME)$/.test(x) ? free && st.indexOf(x) >= 0 && (over || x !== 'OR') : /^(OK|HI)$/.test(x) ? st.indexOf(x) >= 0 || over && free : over || st.indexOf(x) >= 0)) { p.state = x; e++; } }      // "in", "on", "or" and "me" are words first
          else for (c = 3; c > 0 && !p.state; c--) if ((x = named(e, c))) { p.state = x; e += c; }
        }
        x = named(i, k); if (x && !p.state && (!/^(NY|WA)$/.test(x) || i && sep[i])) return null;      // "to Nevada" is the state, whatever town has that name
        if (p.state && st.indexOf(p.state) < 0 && CODE[p.state] === 'US') { p.which = [p.state].concat(st); p.typed = p.city + ', ' + p.state; delete p.state; }
        if (e < n && !sep[e] && !p.which) {
          x = w[e]; c = zipIn(x, p.state ? [p.state] : st); if (c && alone(e)) { p.zip = x; if (!p.state) { p.state = c; p.added = true; } e++; }
          else if (/^[a-z]\d[a-z]$/.test(x) && /^\d[a-z]\d$/.test(w[e + 1]) && CODE[p.state] === 'CA') { p.zip = (x + ' ' + w[e + 1]).toUpperCase(); e += 2; }
        }
        if (!p.state && !p.which) { if (e < n && !sep[e] && TAIL.test(w[e])) return null; if (st.length === 1) { p.state = st[0]; p.added = true; } else p.which = st; }
        if (!p.zip && (p.added || p.which && !p.typed) && has(TRAILERS, w.slice(i, i + k).join(''))) return null;      // a conestoga is a trailer, until the state is typed
        return { a: i, n: e, is: p };
      }
      return zipIn(w[i]) && alone(i) ? { a: i, n: i + 1, is: { city: '', zip: w[i] } } : null;
    }
    function alone(i) { return i + 1 === n || !!sep[i + 1] || /^(to|->|=>|>)$/.test(w[i + 1]) || !!piece(i + 1, n); }      // "74103 lbs" is no ZIP
    function named(i, k) { var t = w.slice(i, i + k).join(' '), v = i + k <= n && /[a-z]{4}/.test(t) && !w.slice(i, i + k).some(function (x, j) { return j && sep[i + j]; }) && S().place('X, ' + t); return v && v.city === 'X' && v.state || ''; }
    function nice(t) { t = t.replace(/\.$/, ''); if (want(t) === 'newyorkcity') return 'New York'; return t === t.toLowerCase() ? t.replace(/(^|[\s-])([a-z])/g, function (all, x, y) { return x + y.toUpperCase(); }) : t.charAt(0).toUpperCase() + t.slice(1); }
    /* Two towns with "to" or a dash between them, or behind "pick up" and "deliver". In front of the first one stands nothing, "from", or pieces that are known. */
    function routes() {
      var found = [], i, a, b, s0, g, word, near;
      for (i = 1; i < n - 1; i++) {
        word = /^(to|->|=>|>)$/.test(w[i]) && sep[i] !== '-' && !sep[i + 1]; if (!word && sep[i] !== '-') continue; b = town(word ? i + 1 : i); near = !!b;
        for (s0 = Math.max(0, i - 9), a = null; s0 < i && !a; s0++) {
          a = town(s0); if (!a || a.n !== i) { a = null; continue; } near = true; for (g = s0; !starts(g); g--) { /* back to where the part starts */ }
          if (g < s0 && w[s0 - 1] !== 'from' && !(word && parse(g, s0))) a = null;
        }
        if (a && b && (word || a.is.city && b.is.city)) found.push({ a: a.a - (a.a && w[a.a - 1] === 'from' && !sep[a.a] ? 1 : 0), n: b.n, p: a.is, d: b.is }); else if (word && near) out.miss = true;
      }
      for (i = 0; i < n; i++) {
        g = /^pick-?up:?$/.test(w[i]) ? i + 1 : w[i] === 'pick' && /^up:?$/.test(w[i + 1]) ? i + 2 : 0; if (!g || !starts(i)) continue; if (/^(in|at|from)$/.test(w[g])) g++; if (!(a = town(g))) continue; g = a.n; if (w[g] === 'and') g++;
        if (/^(deliver|delivery|del):?$/.test(w[g])) { if (/^(to|in|at)$/.test(w[++g])) g++; if ((b = town(g))) { found.push({ a: i, n: b.n, p: a.is, d: b.is, drop: true }); continue; } } out.miss = true;
      }
      return found;
    }
    /* More than the two places, anywhere outside the route: a town that is a part by itself, one typed with its state, or one behind a word for a stop. The same end said again is no third. Then which two are meant is not ours to say.
     * Behind a word for a stop a name our map does not have counts too, when it is written like one, and so does "Smallville, KS". */
    function third(r) {
      function cap(i) { return !caps && /^[A-Z][a-z]/.test(raw.slice(from[i], to[i])); }
      function typed(t) { return t.typed || t.state && !t.added; }
      function same(t, p) { return !t.typed && want(t.city) === want(p.city) && !(t.state && p.state && t.state !== p.state); }
      for (var i = 0, t, j, g, p, ends, stop, word, known; i < n; i++) {
        if (i >= r.a && i < r.n) { i = r.n - 1; continue; }
        for (j = i; j > 0 && j !== r.n && !starts(j) && SMALL.test(w[j - 1]); j--) { /* back over the small words */ }
        p = j > 0 && j !== r.n && !starts(j) ? w[j - 1].replace(/:$/, '') : ''; stop = LOADAT.test(p) || DROPAT.test(p) || STOPAT.test(p); word = i > 0 && !sep[i] && JOIN.test(w[i - 1]); known = stop && piece(j - 1, n);
        ends = LOADAT.test(p) || !p && w[i - 1] === 'from' ? [r.p] : DROPAT.test(p) || !p && w[i - 1] === 'to' ? [r.d] : stop || word ? [r.p, r.d] : [];
        for (g = i; !stop && !word && cap(i) && !starts(g) && g !== r.n; g--) if (LOADAT.test(w[g - 1]) || DROPAT.test(w[g - 1])) { word = true; ends = [r.p, r.d]; }      // "drop half Joliet"
        t = town(i); if (t && (!t.is.city || PLAIN.test(w[i]) && t.n === i + 1 && !typed(t.is) && !(i && cap(i)))) t = null;
        if (t) { if (!ends.some(function (e) { return same(t.is, e); }) && (stop || word || (starts(i) || i === r.n) && (t.n === r.a || starts(t.n)) || typed(t.is))) return true; i = t.n - 1; continue; }
        if (stop && cap(i) && !known && !SMALL.test(w[i]) && !piece(i, n)) { for (j = i + 1; !starts(j) && cap(j); j++) { /* the rest of the name */ } if (starts(j) && !/^(on|by|ready)$/.test(w[i])) return true; }
        if (i && cap(i - 1) && !(i === r.n) && /^[A-Z]{2}$/.test(raw.slice(from[i], to[i])) && has(CODE, w[i].toUpperCase())) return true;
      }
      return false;
    }

    var all = o.stops || !o.map ? [] : routes(), route = all.length === 1 && !third(all[0]) ? all[0] : null, parts = [], i, j, got, x, drop, dayish, heavy, each;
    if (all.length && !route) out.more = true; if (route || out.more) delete out.miss;
    if (!o.map && !o.stops) out.miss = true; if (route) { out.pickup = route.p; out.delivery = route.d; }
    for (i = 0; i < n; i = j) {      // the parts, one after the other: its pieces, or one part that is not read
      if (route && i === route.a) { parts.push({ a: i, b: j = route.n, put: 'route' }); continue; }
      for (j = i + 1; j < n && !starts(j) && !(route && j === route.a); j++) { /* to its end */ } got = parse(i, j); if (got) parts = parts.concat(got); else parts.push({ a: i, b: j, put: 'left' });
    }
    function of(k) { return parts.filter(function (p) { return p.put === k; }); }
    function text() { return of('left').map(function (p) { return s.slice(from[p.a], to[p.b - 1]); }).join(' , '); }
    function leave(list) { list.forEach(function (p) { p.put = 'left'; }); }
    ['trailer', 'day', 'by', 'weight'].forEach(function (k) {      // two of one kind that differ: neither. The same twice: once
      var a = of(k), v = function (p) { return p.day ? p.day.is + (p.day.which || '') : p.is + p.or; }, differ = a.some(function (p) { return v(p) !== v(a[0]); });
      if (k === 'weight' && differ) out.each = true; leave(differ || o.stops && a[0] && a[0].day ? a : a.slice(1));
    });
    parts.forEach(function (p, i) {      // "1/4, steel plate" is a size. With a note further off, or behind a word that asks us something, a day is a question
      if (p.put !== 'ask') return; var by_ = [parts[i - 1], parts[i + 1]].filter(function (q) { return q && (q.put === 'left' || q.put === 'open'); });
      if (o.stops || p.day.size && !p.open && by_.some(function (q) { return q.put === 'left'; })) p.put = 'left'; else p.open = p.open || p.day.size && of('left').length > 0 || by_.some(function (q) { return ASKING.test(w.slice(q.a, q.b).join(' ')); });
    });
    x = text(); each = EACH.test(x); heavy = HEAVY.test(x); if (each || heavy) { if (each && heavy || of('weight').length) out.each = true; leave(of('weight')); } if (MONEY.test(x)) leave(of('weight').filter(function (p) { return p.bare; }));
    x = text(); dayish = DAYISH.test(x); drop = DROPISH.test(x) || of('by').length || route && route.drop; got = of('ask');
    if (got.length === 1 && !got[0].open && !dayish && !drop && !of('day').length) got[0].put = 'day'; else if (of('day').length && of('by').length) leave(got);      // the only day in the line is the ready day. Any other day is asked
    parts.forEach(function (p, i) {
      var said = raw.slice(from[p.a], to[p.b - 1]), q = parts[i - 1], d = p.day && (p.day.which ? { which: p.day.which } : { is: p.day.is });
      if (d && p.day.name && !d.which) d.name = true; if (d) d.said = p.put === 'ask' ? said.replace(/^on /i, '') : said.replace(/^(?:(?:ready|pick ?-?up|loads?|available|deliver|delivery|due|del|arrive):? )?(?:(?:on|by):? )?/i, '');
      if (p.put === 'left') { if (q && q.put === 'left') out.left[out.left.length - 1] = raw.slice(p.first = q.first, to[p.b - 1]); else { p.first = from[p.a]; out.left.push(said); } }
      else if (p.put === 'ask') out.ask.push(d); else if (p.put === 'day' || p.put === 'by') out[p.put] = d; else if (p.put === 'trailer') { out.trailer = p.is; if (p.or) out.trailer2 = p.or; } else if (p.put === 'weight') out.weight = p.is;
    });
    if (out.more) { out.left = [raw]; out.ask = []; delete out.day; delete out.by; delete out.weight; delete out.each; }      // a day or a weight can belong to one of the stops
    if (out.by && out.day) behind(out.by, out.day.is);
    return out;
  }
  /* "ready Friday, deliver Monday": the Monday behind that Friday. Only for a weekday with no date. */
  function behind(d, ready) { if (d.name && ready && d.is < ready) { while (d.is < ready) d.is = plus(d.is, 7); d.after = true; } }
  function poKey(v) { return String(v || '').toUpperCase().replace(/^\s*P\.?O\.?\s*#?/, '').replace(/[^A-Z0-9]/g, ''); }
  function poIn(note) { var m = /\bp\.?o\.?(?![a-z])(?: ?(?:#|no\.?|number))?:? ?([a-z0-9][\w\/-]*)/i.exec(note || ''); return m && /\d/.test(m[1]) ? m[1] : ''; }

  var pure = { lines: lines, text: text, week: week, hours: hours, miles: miles, tight: tight, tightSay: tightSay, better: better, size: size, pounds: pounds, read: read, behind: behind, poKey: poKey, poIn: poIn, MOST: MOST, HEAD: HEAD };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ what waits on this device */
  var DRAFT = 'efg-ask-draft:', SENT = 'efg-ask-pos:', who = '', mem = null;      // mem: the sample, nothing leaves the page
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(DRAFT) === 0 || k.indexOf(SENT) === 0; }); }) || []; }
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
    var tr = f.elements.trailer, rows = f.querySelector('[data-f="trailer"]').parentNode, dims = f.querySelector('.dims'), today = iso(new Date());
    var opts = [].map.call(tr.querySelectorAll('option'), function (x) { return x.textContent; }).filter(function (t) { return !/^(Choose one|Not sure|Other)/.test(t); });
    var top = node('<div class="qm-one"><button class="qm-b" type="button" aria-expanded="false" aria-controls="qm-one">Type it in one line</button><div id="qm-one" hidden><div class="fld"><label for="qm-line">Your load in one line</label><div class="qm-go"><input id="qm-line" type="text" autocomplete="off" maxlength="300" enterkeyhint="done" placeholder="Gary to Tulsa, flatbed, Friday"><button class="btn line" type="button">Fill the form</button></div></div><div class="qm-got" role="status"></div></div></div>');
    var box = node('<details class="qm"><summary>More options<span class="qm-n"></span></summary><div class="qm-in">' +
      '<div class="fr qm-3"><div class="fld"><label for="qm-by">Need the rate by</label><select id="qm-by" data-m="by"><option value="">No set time</option>' + byOptions().map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld" data-f="delivery_date"><label for="q-delivery_date">Deliver by</label><input id="q-delivery_date" name="delivery_date" type="date" autocomplete="off" min="' + today + '"></div>' +
      '<div class="fld"><label for="qm-po">PO number</label><input id="qm-po" data-m="po" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="60"></div></div>' +
      '<div class="qm-two" role="group" aria-labelledby="qm-2h"><p class="grph" id="qm-2h">Quote it two ways<small>Pick another trailer or another day, and we quote both.</small></p><div class="fr"><div class="fld"><label for="qm-t2">Second trailer</label><select id="qm-t2" data-m="trailer2"><option value="">None</option>' + opts.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label for="qm-d2">Second ready day</label><input id="qm-d2" data-m="day2" type="date" autocomplete="off" min="' + today + '"></div></div></div>' +
      '<div class="qm-ticks">' + [['any', 'Any day this week', 'w'], ['round', 'Round trip', 'Quote the way back too'], ['share', 'Okay to share the trailer', 'With other freight'], ['plan', 'Just budgeting', 'Planning only']].map(function (t) { return '<label class="qm-t" for="qm-' + t[0] + '"><input id="qm-' + t[0] + '" data-m="' + t[0] + '" type="checkbox"><span><b>' + t[1] + '</b><small' + (t[2] === 'w' ? ' class="qm-wk"></small>' : '>' + t[2] + '</small>') + '</span></label>'; }).join('') + '</div></div></details>');
    var close_ = node('<p class="qm-note" role="status" data-k="tight" hidden></p>'), fit = node('<p class="qm-note" role="status" data-k="fit" hidden></p>'), twice = node('<p class="qm-note" role="alert" data-k="po" hidden></p>'), saved = node('<p class="fine qm-saved" role="status"></p>');
    f.insertBefore(top, f.querySelector('.fr')); f.insertBefore(box, rows.nextSibling); f.insertBefore(close_, box.nextSibling); f.insertBefore(fit, dims.nextSibling);
    var fact = f.querySelector('.fact'); f.insertBefore(twice, fact); fact.appendChild(saved);
    var got = top.querySelector('.qm-got'), one = top.querySelector('#qm-line'), asked = {}, again = '', loads = null, turn = 0;
    function m(k) { return box.querySelector('[data-m="' + k + '"]'); }
    function val(n) { var e = f.elements[n]; return e ? line(e.value) : ''; }
    function get() { var x = {}; [].forEach.call(box.querySelectorAll('[data-m]'), function (e) { var v = e.type === 'checkbox' ? e.checked : line(e.value); if (v) x[e.getAttribute('data-m')] = v; }); return x; }
    function set(x) { [].forEach.call(box.querySelectorAll('[data-m]'), function (e) { var v = x && x[e.getAttribute('data-m')]; if (e.type === 'checkbox') e.checked = v === true; else { e.value = typeof v === 'string' && !(e.type === 'date' && v < today) ? v : ''; if (e.tagName === 'SELECT' && e.selectedIndex < 0) e.value = ''; } }); draw(); }
    function ends() { var a = S() && S().read(f), p; if (a) return a; p = ['pickup', 'delivery'].map(function (k) { var x = S().place(val(k + '_city')); x.day = val(k + '_date'); return x; }); return p; }
    function name(p) { return p.city ? p.city + (p.state ? ', ' + p.state : '') : ''; }
    function facts() { var a = ends(); return { trailer: tr.value, day: val('pickup_date'), from: name(a[0]), to: name(a[a.length - 1]), today: today }; }
    function show(el, t) { if (el.textContent !== t) el.textContent = t; el.hidden = !t; }
    function draw() {
      var x = get(), n = Object.keys(x).length + (val('delivery_date') && !S().on(f) ? 1 : 0), w = week(val('pickup_date'), today);
      box.querySelector('.qm-n').textContent = n ? ' (' + n + ' set)' : ''; box.querySelector('.qm-wk').textContent = w[0] >= w[1] ? sayDay(w[1]) : sayDay(w[0]) + ' to ' + sayDay(w[1]);
      box.querySelector('[for="qm-any"] b').textContent = date(val('pickup_date')) && val('pickup_date') > week('', today)[1] ? 'Any day that week' : 'Any day this week';
      show(fit, better(tr.value, { h: size(val('height_ft')), l: size(val('length_ft')), wt: pounds(val('weight_lb')) }));
      if (again && poKey(x.po || poIn(val('description'))) !== again) { again = ''; show(twice, ''); }
      var a = ends(), days = a.filter(function (s) { return s.day; }), my = ++turn;
      if (days.length < 2) show(close_, ''); else getMap(o.map).then(function (map) { if (my === turn) show(close_, map ? tightSay(tight(map, a)) : ''); });
    }
    function fresh() { f.dispatchEvent(new Event('input', { bubbles: true })); }

    /* ---- one line */
    function fill() {
      var t = line(one.value); if (!t) { one.focus(); return; }
      getMap(o.map).then(function (map) { if (f.isConnected) put(read(t, { today: today, map: map, stops: !!S().on(f) }), map); });
    }
    /* made: what a line put on this form, so the next line can take it out again. What was changed by hand since then is no longer ours and stays.
     * held: what is still open, in the notes word for word until it is answered here or in its own box. */
    var made = { box: [], note: [] }, held = {}, desc = f.elements.description;
    function write(e, v) { if (e.value === v) return; made.box = made.box.filter(function (x) { return x.e !== e; }); e.value = v; if (v) made.box.push({ e: e, v: e.value }); }
    function addNote(t) { if (('\n' + desc.value + '\n').indexOf('\n' + t + '\n') >= 0) return; desc.value = desc.value.replace(/\s+$/, '') + (/\S/.test(desc.value) ? '\n' : '') + t; made.note.push(t); }
    function dropNote(t) { var i = ('\n' + desc.value + '\n').indexOf('\n' + t + '\n'); if (i >= 0) desc.value = (desc.value.slice(0, i) + desc.value.slice(i + t.length + 1)).replace(/\n$/, ''); made.note = made.note.filter(function (x) { return x !== t; }); }
    function open_(k, t) { held[k] = t; addNote(t); }
    function answered(k) { if (held[k]) { dropNote(held[k]); delete held[k]; } }
    function undo() {
      made.box.forEach(function (x) { if (x.e.value === x.v) x.e.value = ''; }); made.note.slice().forEach(dropNote); made = { box: [], note: [] }; held = {};
    }
    var asks = [], leftNow = '', shown = {}, WAIT = 'Until you pick one, it goes in your notes.', NAMES = { pickup_date: 'Ready', delivery_date: 'Deliver by' };
    function ask(q, kind, k, list) { return '<span class="qm-q" data-k="' + k + '"><b>' + q + '</b> ' + (list.length > 6 ? '<label class="pt-sr" for="qm-w-' + k + '">State or province</label><select id="qm-w-' + k + '" data-w="' + kind + ':' + k + '"><option value="">State</option>' + list.map(function (s) { return '<option>' + s[0] + '</option>'; }).join('') + '</select>' : list.map(function (s) { return '<button type="button" class="qm-w" data-w="' + kind + ':' + k + '" value="' + s[0] + '">' + s[1] + '</button>'; }).join('')) + '</span>'; }
    function roleQ(free) { return free.length > 1 ? 'Ready or deliver?' : free[0] === 'pickup_date' ? 'Is this the ready day?' : 'Is this the delivery day?'; }
    function tell(t) { return '<small>' + t + '</small>'; }
    function row(k, v, id) { return '<div class="row"' + (id ? ' data-r="' + id + '"' : '') + '><b>' + k + '</b><span>' + v + '</span></div>'; }
    /* A day goes in its box, or both days it can be are asked and its words stand in the notes. */
    function dayRow(d, k) {
      answered(k); write(f.elements[k], d.is || ''); shown[k] = true; if (d.which) open_(k, NAMES[k] + ': ' + d.said);
      return row(NAMES[k], '<i data-v="' + k + '">' + (d.is ? sayWeek(d.is) : esc(d.said)) + '</i>' + (d.which ? ask('Which day?', 'day', k, d.which.map(function (x) { return [x, sayWeek(x)]; })) + tell(WAIT) : d.after ? tell('The first one after the ready day.') : ''));
    }
    function put(r) {
      var out = [], own = S().on(f), left, filled, free;
      if (r.pickup || r.more || r.miss) undo();      // a line with towns is a new load. One without them adds to the last
      asks.forEach(function (d, i) { delete held['ask' + i]; }); asks = r.ask; shown = {};
      ['pickup', 'delivery'].forEach(function (k) {
        var p = r[k], q = '', c = k + '_city', label = k === 'pickup' ? 'Pickup' : 'Delivery'; if (!p) return; answered(c); write(f.elements[c], name(p)); write(f.elements[k + '_zip'], p.zip || ''); shown[c] = true;
        if (!p.city) q = tell('Add the city for this ZIP.'); else if (p.which) { q = ask('Which one?', 'state', c, p.which.map(function (s) { return [s, s]; })); if (p.typed) open_(c, label + ': ' + p.typed); } else if (p.added) q = tell('We added the ' + (CODE[p.state] === 'CA' ? 'province' : 'state') + '. Please check it.');
        out.push(row(label, '<i data-v="' + c + '">' + esc(name(p)) + '</i> ' + esc(p.zip || '') + q));
      });
      if (r.trailer) { write(tr, r.trailer); write(m('trailer2'), r.trailer2 || ''); shown.trailer = true; out.push(row('Trailer', esc(r.trailer) + (r.trailer2 ? ' or ' + esc(r.trailer2) : ''))); }
      if (r.day) out.push(dayRow(r.day, 'pickup_date')); if (r.by) out.push(dayRow(r.by, 'delivery_date'));
      if (r.weight) { write(f.elements.weight_lb, r.weight); shown.weight = true; out.push(row('Weight', r.weight + ' lb')); }
      left = r.left.join(', '); if (left) addNote(left);
      free = Object.keys(NAMES).filter(function (k) { return !shown[k]; });
      asks.forEach(function (d, i) { open_('ask' + i, 'Ready or deliver: ' + d.said); out.push(row('Day', '<i>' + (d.is ? sayWeek(d.is) : esc(d.said)) + '</i>' + ask(roleQ(free), 'role', 'ask' + i, free.map(function (k) { return [k, NAMES[k]]; })) + tell(WAIT), 'ask' + i)); });
      filled = out.length; if (left) out.push(row('In your notes', esc(left) + (r.each ? tell('Is that each piece, or all of it? Please add the total weight below.') : '')));
      got.innerHTML = (filled ? '<p><b>We read it like this.</b> Check it, then add what is missing below.</p>' : '<p><b>We put your words in the notes.</b> Fill in the form below, or try a line like this: Grand Rapids to Dallas, flatbed, Thursday.</p>') + '<div class="pt-spec">' + out.join('') + '</div>' +
        (r.more ? '<p>There may be more than two places in this line. Please fill in Pickup and Delivery below. For more stops, use Add a stop below.</p>' : r.miss ? '<p>We did not find both towns in this line. Please fill in Pickup and Delivery below.</p>' : '') + (own && r.left.length ? '<p>Your stops and their days stay as they are.</p>' : '');
      leftNow = left; also(left); fresh();
    }
    /* What stood in the form before and is still there: the customer sees it, so nothing old goes with a new line unseen. */
    function also(left) {
      var own = S().on(f), stay = [], now = String(left || '').split('\n').concat(Object.keys(held).map(function (k) { return held[k]; })), old = got.querySelector('[data-r="also"]'); if (old) old.parentNode.removeChild(old);
      function stays(k, label, v) { if (!shown[k] && v) stay.push(label + ' ' + v); }
      function dayOf(e) { return date(e.value) && sayWeek(e.value); }
      if (!own) { stays('pickup_city', 'Pickup', val('pickup_city')); stays('delivery_city', 'Delivery', val('delivery_city')); stays('pickup_date', 'Ready', dayOf(f.elements.pickup_date)); stays('delivery_date', 'Deliver by', dayOf(f.elements.delivery_date)); }
      stays('day2', 'Second ready day', dayOf(m('day2'))); stays('trailer', 'Trailer', tr.value); stays('trailer', 'Second trailer', m('trailer2').value); stays('weight', 'Weight', val('weight_lb') && val('weight_lb') + (pounds(val('weight_lb')) ? ' lb' : '')); stays('po', 'PO', line(m('po').value));
      [['any', 'Any day this week'], ['round', 'Round trip'], ['share', 'Okay to share the trailer'], ['plan', 'Just budgeting']].forEach(function (x) { if (m(x[0]).checked) stay.push(x[1]); });
      ['commodity', 'pieces', 'length_ft', 'width_ft', 'height_ft', 'tarps'].forEach(function (k) { var v = val(k); if (own && k !== 'tarps' && !f.elements[k].offsetParent) return; if (v) stay.push(k === 'commodity' ? v : k === 'pieces' ? v + (v === '1' ? ' piece' : /^\d+$/.test(v) ? ' pieces' : '') : { length_ft: 'Length ', width_ft: 'Width ', height_ft: 'Height ', tarps: 'Tarps ' }[k] + v.replace(/ /g, '\u00a0') + (/_ft$/.test(k) && /^[\d.]+$/.test(v) ? ' ft' : '')); });
      old = desc.value.split('\n').map(line).filter(function (x) { return x && now.indexOf(x) < 0; }).join(' '); if (old) stay.push('Notes: ' + (old.length > 90 ? old.slice(0, 87).replace(/\s+\S*$/, '') + '...' : old));
      if (stay.length) got.querySelector('.pt-spec').insertAdjacentHTML('beforeend', row('Also in the form', esc(stay.join(', ')), 'also'));
    }
    /* A box filled by hand answers the question that was open for it. */
    function byHand(e) {
      var k = e.target.name, q; if (e.target === f || !k) return; answered(k);
      if (has(NAMES, k)) asks.forEach(function (d, i) { var a = got.querySelector('.qm-q[data-k="ask' + i + '"]'); if (a && d.is && d.is === e.target.value) { answered('ask' + i); shut(a); } });
      if ((q = got.querySelector('.qm-q[data-k="' + k + '"]'))) shut(q);
    }
    function shut(q) { var n = q.nextElementSibling; if (n && n.tagName === 'SMALL') n.parentNode.removeChild(n); q.parentNode.removeChild(q); }
    f.addEventListener('input', byHand); f.addEventListener('change', byHand);
    got.addEventListener('click', function (e) { if (e.target.className === 'qm-w') choose(e.target, e.target.value); });
    got.addEventListener('change', function (e) { e.stopPropagation(); if (e.target.value) choose(e.target, e.target.value); });
    got.addEventListener('input', function (e) { e.stopPropagation(); });
    function choose(el, v) {
      var w = el.getAttribute('data-w').split(':'), k = w[1], e = f.elements[k], i = got.querySelector('[data-v="' + k + '"]'), next; answered(k);
      if (w[0] === 'role') {      // it is the ready day, or the delivery day. Another day that was asked can only be the other one now
        var d = asks[+k.slice(3)]; if (v === 'delivery_date' && shown.pickup_date) behind(d, val('pickup_date'));
        got.querySelector('[data-r="' + k + '"]').outerHTML = dayRow(d, v);
        [].forEach.call(got.querySelectorAll('.qm-w[data-w^="role:"][value="' + v + '"]'), function (b) { var q = b.parentNode; q.removeChild(b); b = q.querySelector('button'); if (b) q.querySelector('b').textContent = roleQ([b.value]); else shut(q); });
        also(leftNow);
      } else { write(e, w[0] === 'state' ? S().place(e.value).city + ', ' + v : v); i.textContent = w[0] === 'state' ? e.value : sayWeek(v); shut(el.closest('.qm-q')); }
      next = got.querySelector('.qm-w,.qm-q select'); (next || one).focus(); fresh();
    }
    var opener = top.querySelector('.qm-b'); opener.addEventListener('click', function () { var on = opener.getAttribute('aria-expanded') !== 'true'; opener.setAttribute('aria-expanded', on ? 'true' : 'false'); top.querySelector('#qm-one').hidden = !on; if (on) { getMap(o.map); one.focus(); } });
    top.querySelector('.btn').addEventListener('click', fill); one.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); fill(); } });
    one.addEventListener('input', function (e) { e.stopPropagation(); });      // the line itself is not part of the request

    /* A day in the options that is gone. It goes nowhere until it is changed or emptied. */
    function past() {
      var bad = [f.elements.delivery_date, m('day2')].filter(function (e) { return e.value && e.value < today && !(e.name && S().on(f)); })[0]; [].forEach.call(box.querySelectorAll('.err'), function (e) { e.parentNode.removeChild(e); });
      if (!bad) return false; box.open = true; bad.parentNode.insertAdjacentHTML('beforeend', '<p class="err" role="alert">Pick today or a later date.</p>'); bad.focus(); return true;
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
    f.efgMore = { get: get, set: set, facts: facts, hold: function () { return past() || askAgain(); }, saved: function (t) { if (saved.textContent !== t) saved.textContent = t; }, words: function () { var x = get(); if (again) x.again = true; return text(x, facts()); }, po: function () { return get().po || poIn(val('description')); }, open: function () { box.open = true; } };
    draw();
  }
  function on(f) { return f && f.efgMore; }
  function words(f) { return on(f) ? f.efgMore.words() : ''; }
  /* Before it goes: the options on top of his own words. Called before EFGStops.put, which sets the list of stops above both. A request with no option leaves here as it came. */
  function putIn(fd, f) { var w = words(f), own; if (!w) return; own = String(fd.get('description') || ''); fd.set('description', w + (own ? '\n\n' + own : '')); }

  /* The half-filled request. grab: everything typed. back: it goes into an empty form. A day that has passed stays out. */
  function grab(f) {
    var d = { at: Date.now(), fields: {} }, x = on(f) ? f.efgMore.get() : {}, s = S() && S().draft(f);
    [].forEach.call(f.elements, function (e) { if (e.name && e.type !== 'hidden' && e.type !== 'submit' && e.name !== 'botcheck' && line(e.value)) d.fields[e.name] = e.value; });
    if (Object.keys(x).length) d.more = x; if (s) d.stops = s; return d;
  }
  function back(f, d) {
    var today = iso(new Date()), stops_ = Array.isArray(d.stops) && d.stops.map(function (s) { var o = {}, k; for (k in s) if (k !== 'day' || s[k] >= today) o[k] = s[k]; return o; });
    [].forEach.call(f.elements, function (e) { if (e.name && e.type !== 'hidden' && e.type !== 'submit' && e.name !== 'botcheck') e.value = ''; });
    Object.keys(d.fields).forEach(function (k) { var e = f.elements[k], v = d.fields[k]; if (!e || !e.name || e.type === 'hidden' || typeof v !== 'string' || e.type === 'date' && v < today) return; e.value = v; if (e.tagName === 'SELECT' && e.selectedIndex < 0) e.value = ''; });
    if (stops_ && S()) S().fill(f, stops_, true); if (on(f)) f.efgMore.set(d.more);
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
    if (mine && !c) { p.innerHTML = '<span>You started this request on ' + sayDay(iso(new Date(mine.d.at))) + '. Nothing has been sent yet. <button class="pt-linkbtn" type="button">Start over</button></span>'; p.querySelector('button').addEventListener('click', function () { keep.drop(n); pick_ = 0; o.open(); }); }
    offer(p, others, o.open); if (p.firstChild) f.parentNode.insertBefore(p, f);
    function save() {
      if (!f.isConnected || f.hidden) return; var g = grab(f);
      if (JSON.stringify([g.fields, g.more, g.stops]) === first) { keep.drop(n); f.efgMore.saved(''); return; }
      n = n || keep.free(); if (c) c.place = n; f.efgMore.saved(!keep.save(n, g) ? '' : mem ? 'Kept in this page while you look around. In the real portal it waits on your device.' : 'Saved on this device as you type. You can finish it later.');
    }
    f.efgMore.leave = function () { keep.drop(n); pick_ = 0; };
    f.efgMore.gone = function () {      // sent: this one waits no more. Another one that waits is offered again
      keep.drop(n); if (p.parentNode) p.parentNode.removeChild(p); p = doc.createElement('p'); p.className = 'qm-kept'; offer(p, keep.all(), o.open); var b = f.parentNode.querySelector('.pt-done .again'); if (p.firstChild && b) { b.parentNode.insertBefore(p, b); b.addEventListener('click', function () { pick_ = 0; }, true); }
    };
    f.addEventListener('input', save); f.addEventListener('change', save);
  }
  function sent(f) { if (!on(f)) return; keep.sent(f.efgMore.po()); if (f.efgMore.gone) f.efgMore.gone(); }
  function leave(f) { if (on(f) && f.efgMore.leave) f.efgMore.leave(); }      // "Start with an empty form": this one is not wanted, and none of the others opens by itself

  root.EFGMore = { mount: mount, words: words, put: putIn, wait: wait, sent: sent, leave: leave, owner: keep.owner, wipe: keep.wipe, inPage: keep.inPage, hold: function (f) { return !!on(f) && f.efgMore.hold(); }, get: function (f) { return on(f) ? f.efgMore.get() : {}; }, set: function (f, x) { if (on(f)) f.efgMore.set(x); } };
  for (var k in pure) root.EFGMore[k] = pure[k];
})(typeof window === 'object' ? window : this);
