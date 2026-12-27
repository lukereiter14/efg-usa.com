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
  function statesOf(map, city) { var t = map && towns(map), k = want(city); return t && has(t, k) ? Object.keys(t[k]).sort() : []; }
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
   * The most each one takes, in inches and pounds: the "max" of EFGQuote.TRAILERS in quote-tools.js for the first four, and what hotshot-freight.html says for the hotshot. tools/test-portal-g1.js holds them together. */
  var MOST = { 'Flatbed': { h: 104, l: 636, wt: 48000 }, 'Step deck': { h: 128, l: 636, wt: 48000 }, 'RGN': { h: 144 }, 'Conestoga': { h: 98, l: 624, wt: 44000 }, 'Hotshot': { h: 120, l: 480 } };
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
    else if (m.wt && d.wt > m.wt) { why = commas(Math.round(d.wt)) + ' lb'; lim = commas(m.wt) + ' lb'; use = trailer === 'Conestoga' ? ['Flatbed', 'Step deck'] : []; }
    if (!why) return ''; use = use.filter(function (u) { return fits(u, d); })[0]; if (!use) return '';
    return at(why, use === 'RGN' ? 'an RGN' : 'a ' + use.toLowerCase(), trailer, lim);
  }
  function at(why, use, trailer, lim) { return 'At ' + why + ', ' + use + ' may fit better. A ' + trailer.toLowerCase() + ' usually takes up to about ' + lim + '. You can send it either way.'; }

  /* ================================================================ one line
   * read(text, {today, map}) -> {pickup, delivery, trailer, trailer2, day, day2, by, weight, guess, po, any, plan, round, left, more}.
   * pickup, delivery: {city, state, zip} and what is to be said or asked:
   *   added  we put the state there: it is the only one on our list, or the ZIP says it.   which  the states it could be, and none is taken.   lost, odd  not on our list, without and with a state.
   *   only   a state and no town, as it was typed.   num  five digits after the town that can be a ZIP or a weight.
   * day, by: {is: '2027-01-07'}, or {which: [two days], said: 'next Friday'}.   guess: a weight with no unit.   left: what was not read, word for word.
   * The rule: what can be read two ways is asked, and what is not read goes to left. Nothing is dropped and nothing is picked in silence. */
  var TRAILERS = [['Double drop', 'double[ -]?drop'], ['Step deck', '(?:step|drop)[ -]?deck'], ['Flatbed', 'flat[ -]?bed'], ['RGN', 'rgn|removable gooseneck|low[ -]?boy'], ['Conestoga', 'conestoga'], ['Hotshot', 'hot[ -]?shot'], ['Stretch', 'stretch(?: trailer)?'], ['Heavy haul', 'heavy haul']];
  var T = '(?:' + TRAILERS.map(function (x) { return x[1]; }).join('|') + ')s?', LEAD = '(?:(?:in|on|with|at|for|of|as|and|or) )?(?:(?:an?|the|one|my|our) )?';      // LEAD: small words in front go with what they belong to. "on a flatbed" is not Ontario
  var D = '(?:today|tomorrow|(?:(?:this|next) )?(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?(?! (?:city|valley|prairie|lakes?|harbor|river|village)\\b)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|the \\d{1,2}(?:st|nd|rd|th)(?! of\\b)|\\d{4}-\\d\\d-\\d\\d|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?(?! ?(?:in\\b|inch|"|\')))';
  var NOT = '(?:no|not|never|without|except|anything but|don.?t (?:need|want|use)|do not (?:need|want|use)|can.?t|cannot|instead of|rather than)';
  var READY = '(?:(?:ready|available|pick(?:s|ing)? ?up|p/?u|load(?:s|ing)?|ship(?:s|ping)?|leav(?:e|es|ing))\\b:? )?(?:(?:on|for|is|it|date|day)\\b:? )*';
  var DROP = '(?:(?:must|needs?|has|have|should|to|be) )*(?:deliver(?:y|s|ed|ing)?|drop(?:s|ping)?(?: ?off)?|due|arriv(?:e|es|ing|al)|del|dlv|unload(?:s|ing)?|there)\\b:?(?: (?:by|on|is|day|date|no later than)\\b:?)*:? ';
  var NEAR = 92, FAR = 300;      // days. A date with no year that has passed means next year only when that is near
  function dayOf(t, today) {
    var s = t.toLowerCase(), m, d, n, y = +today.slice(0, 4), out;
    if (s === 'today') return { is: today }; if (s === 'tomorrow') return { is: plus(today, 1) };
    if ((m = /^(?:(this|next) )?(sun|mon|tue|wed|thu|fri|sat)/.exec(s))) {
      n = (WK.indexOf(m[2].charAt(0).toUpperCase() + m[2].slice(1)) - date(today).getDay() + 7) % 7; d = plus(today, n);
      return m[1] === 'next' || !n ? { which: [d, plus(d, 7)], said: line(t) } : { is: d };      // "next Thursday", or Thursday on a Thursday: two people mean two days by it
    }
    if (/^\d{4}-/.test(s)) return date(s) && s >= today ? { is: s } : null;
    if ((m = /^the (\d{1,2})/.exec(s))) { for (n = 0; n < 2; n++) { d = new Date(y, +today.slice(5, 7) - 1 + n, +m[1]); out = iso(d); if (d.getDate() === +m[1] && out >= today) return { is: out }; } return null; }
    m = /^([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/.exec(s); if (m) n = [MON.indexOf(m[1].charAt(0).toUpperCase() + m[1].slice(1)) + 1, +m[2], m[3]]; else { m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(s); if (!m) return null; n = [+m[1], +m[2], m[3]]; }
    if (n[2]) n[2] = n[2].length === 2 ? '20' + n[2] : n[2]; out = (n[2] || y) + '-' + two(n[0]) + '-' + two(n[1]); if (!n[2] && date(out) && out < today) out = (y + 1) + out.slice(4);
    if (!date(out) || out < today) return null; d = (date(out) - date(today)) / DAY; return !n[2] && d > (out.slice(0, 4) === today.slice(0, 4) ? FAR : NEAR) ? null : { is: out };
  }
  function set_(s) { var o = {}; s.split(' ').forEach(function (w) { o[w] = 1; }); return o; }
  /* FILL: words that say nothing by themselves. EDGE: words a town does not have beside it by a slip of the hand, so the town ends there. PLAIN: words that are also the letters of a state. */
  var FILL = set_('hi hello hey luke please thanks thank you need needs needed we i have has got a an the and or for on with quote rate price truck trailer load loads loading one ready pick picks picking up pickup from going go goes is it to weight weighs at shipping ship ships of in be get move moving haul send want would like looking can could zip code');
  var EDGE = set_('via near by then next this early late asap soon again me hi ok my our your area plant yard site shop facility customer urgent tarp tarps tarped steel coil coils pipe pipes lumber beam beams plate plates rebar machine machines machinery equipment excavator skid tractor forklift crane pallet pallets bundle bundles crate crates piece pieces pcs aluminum concrete precast trusses not no but only dock morning afternoon noon am pm week weekly daily every around about before after between');
  var PLAIN = set_('in on or ok me hi');
  var CODE = {}; 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' ').forEach(function (c, i) { CODE[c] = i > 50 ? 'CA' : 'US'; });
  /* The first three digits of a ZIP, by state. */
  var ZIPS = {}; 'AL350-369 AK995-999 AZ850-865 AR716-729 CA900-961 CO800-816 CT060-069 DE197-199 DC200-205 FL320-349 GA300-319 GA398-399 HI967-968 ID832-838 IL600-629 IN460-479 IA500-528 KS660-679 KY400-427 LA700-714 ME039-049 MD206-219 MA010-027 MI480-499 MN550-567 MS386-397 MO630-658 MT590-599 NE680-693 NV889-898 NH030-038 NJ070-089 NM870-884 NY100-149 NC270-289 ND580-588 OH430-459 OK730-749 OR970-979 PA150-196 RI028-029 SC290-299 SD570-577 TN370-385 TX750-799 UT840-847 VT050-059 VA201-201 VA220-246 WA980-994 WV247-268 WI530-549 WY820-831'.split(' ').forEach(function (x) { for (var n = +x.slice(2, 5); n <= +x.slice(6); n++) ZIPS[n] = (ZIPS[n] || []).concat(x.slice(0, 2)); });
  function zipIn(z, states) { return !/^\d{3}00$/.test(z) && (ZIPS[+z.slice(0, 3)] || []).filter(function (s) { return states.indexOf(s) >= 0; })[0] || ''; }      // a round number is as good a weight
  function bare(w) { return w.toLowerCase().replace(/[^a-z]/g, ''); }
  function edge(w) { w = String(w || ''); return /^[\d(#-]/.test(w) || has(FILL, bare(w)) || has(EDGE, bare(w)) || !bare(w); }
  function empty(t) { return t.split(/[\s,.:;!?&-]+/).every(function (w) { return !w || has(FILL, bare(w)) && !/\d/.test(w); }); }
  /* The town in the words before "to" (last) or behind it. A town is taken only whole: with a word beside it that we do not know, all of it stays as typed. {place, rest: [words around it]} */
  function town(map, words, last, caps) {
    var a = [], n, s, e, x, best = null, from, i;
    words.replace(/,(?!\d{3}(?!\d))/g, ' , ').split(/\s+/).forEach(function (w) { if (w === ',') { if (a.length) a[a.length - 1].c = true; } else if (w) a.push({ w: w }); }); n = a.length;
    function say(i, k) { return a.slice(i, k).map(function (t) { return t.w; }).join(' '); }
    function text_(i, k) { return a.slice(i, k).map(function (t, j) { return t.w + (t.c && i + j < k - 1 ? ',' : ''); }).join(' '); }
    function joined(i, k) { return !a.slice(i, k - 1).some(function (t) { return t.c; }); }
    function code(w) { w = w.replace(/[.()]/g, ''); return /^[a-z]{2}$/i.test(w) && has(CODE, w.toUpperCase()) ? w.toUpperCase() : ''; }
    function named(i) { for (var k = 3; k > 0; k--) if (i + k <= n && joined(i, i + k)) { var v = S().place('X, ' + say(i, i + k).replace(/\.$/, '')); if (v.city === 'X' && v.state && say(i, i + k).replace(/\W/g, '').length > 2) return { st: v.state, k: k }; } return null; }
    /* What stands behind the name: the state, the ZIP. ks: the states where our list has this town. */
    function tail(i, ks) {
      var o = { at: i, state: '' }, t = a[i], c, w, up, comma = i > 0 && a[i - 1].c, next = a[i + 1], z;
      if (t && (c = code(t.w))) {
        w = bare(t.w); up = !caps && t.w === t.w.toUpperCase();
        if (!(has(PLAIN, w) && !up && (w === 'or' && !comma && !last || next && !t.c && !/^\d{5}/.test(next.w) || !comma && ks.indexOf(c) < 0))) o = { at: i + 1, state: c, sure: CODE[c] === 'CA' && comma && up };
      } else if (t && (w = named(i))) o = { at: i + w.k, state: w.st, sure: CODE[w.st] === 'CA' };
      if (o.state && ks.length && ks.indexOf(o.state) < 0 && !o.sure) { o.which = [o.state].concat(ks); o.state = ''; }
      t = a[o.at]; z = t && t.w.replace(/\.$/, '');
      if (z && /^\d{5}-\d{4}$/.test(z)) { o.zip = z; o.at++; }
      else if (z && /^\d{5}$/.test(z)) { o.at++; c = zipIn(z, o.state ? [o.state] : o.which ? [] : ks); if (c) { o.zip = z; if (!o.state) { o.state = c; o.added = true; } } else o.num = z; }
      else if (t && /^[a-z]\d[a-z]$/i.test(z) && a[o.at + 1] && /^\d[a-z]\d$/i.test(a[o.at + 1].w)) { o.zip = (z + ' ' + a[o.at + 1].w).toUpperCase(); o.at += 2; } else if (z && /^[a-z]\d[a-z]-?\d[a-z]\d$/i.test(z)) { o.zip = z.toUpperCase(); o.at++; }
      return o;
    }
    function done(s, e, x) { var p = { city: say(s, e).replace(/[.\s]+$/, '') }; ['state', 'zip', 'which', 'added', 'num'].forEach(function (k) { if (x[k]) p[k] = x[k]; }); if (/ DC$/i.test(p.city)) { p.city = p.city.slice(0, -3); p.state = 'DC'; } return { place: p, rest: [text_(0, s), text_(x.at, n)] }; }
    // no town at all: a ZIP, or only a state
    for (from = 0; from < n - 1 && has(FILL, bare(a[from].w)) && !code(a[from].w); from++) { /* small words in front */ }
    i = from; if (n - i === 2 && code(a[i].w) && /^\d{5}/.test(a[i + 1].w)) i++;
    if (n - i === 1 && /^\d{5}(-\d{4})?$/.test(a[i].w)) return { place: { city: '', zip: a[i].w }, rest: [] };
    x = n - from === 1 && code(a[from].w) ? { k: 1 } : named(from); if (x && from + x.k === n && !/^(new york|washington)$/i.test(say(from, n))) return { place: { city: '', only: say(from, n) }, rest: [] };
    // the longest name on our list that stands free on both sides
    for (s = 0; s < n && !best; s++) {
      if (s && !(a[s - 1].c && last) && !(edge(a[s - 1].w) && !/^(or|and)$/i.test(a[s - 1].w))) continue;
      if (s && !last && !a.slice(0, s).every(function (t) { return edge(t.w); })) break;
      for (e = n; e > s && !best; e--) { if (!joined(s, e) || /\d/.test(say(s, e))) continue; x = statesOf(map, say(s, e)); if (!x.length) continue; x = tail(e, x); if (last ? a.slice(x.at).every(function (t) { return edge(t.w) && !/^(or|and)$/i.test(t.w); }) : x.at === n || x.at > e || a[x.at - 1].c || edge(a[x.at].w)) best = done(s, e, x); }
    }
    if (best) return best;
    // not on our list: as it was typed, up to the first thing that is surely not part of a name
    if (last) { for (e = 1; e < n; e++) { x = tail(e, []); if (x.at === n && x.at > e) break; } x = tail(e, []); for (s = e - 1; s > 0 && !a[s - 1].c && !edge(a[s - 1].w); s--) { /* back to the start of the name */ } }
    else { s = from; for (e = s + 1; e < n && !a[e - 1].c && !edge(a[e].w) && tail(e, []).at === e; e++) { /* on to its end */ } x = tail(e, []); }
    return done(s, e, x);
  }
  function read(input, o) {
    var raw = line(input).slice(0, 300), caps = !/[a-z]/.test(raw), out = { left: [] }, today = o.today, m, found = [], loose = [], a, SEP = ' ; ';
    var t = ' ' + raw.replace(/[\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/;/g, ',').replace(/\b(ready|need(?:s|ed)?|have|has|want|like|going) to (load|ship|go|move|get|be|pick up|deliver|haul|send)\b/gi, function (all, a, b) { return a + ' ' + b; }) + ' ';
    function take(re, fn, g) { t = t.replace(new RegExp(re, g ? 'gi' : 'i'), function () { var r = fn.apply(null, arguments); return r === false ? arguments[0] : SEP; }); }
    function leave(all) { out.left.push(line(all).replace(/^[,\s]+|[,\s]+$/g, '')); }
    take('\\b(?:(?:on|with|for|our) )?p\\.?o\\.?(?![a-z])(?: ?(?:#|no\\.?|number))?:? ?([a-z0-9][\\w\\/-]*)', function (all, v) { if (!/\d/.test(v)) return false; out.po = v; });
    // a trailer or a wish that is not wanted, and numbers in a unit we do not take: word for word
    take('\\b' + NOT + ' (?:(?:in|on|for|with|an?|the) )*' + T + '\\b(?: (?:or|nor|and/or) (?:an? )?' + T + '\\b)*', leave, true); take('\\b(?:an? )?' + T + " (?:won.?t|will not|doesn.?t|does not|isn.?t|is not|can.?t|cannot|no good)\\b(?: \\w+)?", leave, true);
    take('\\b(?:dates? )?(?:is |are )?not flexible\\b', leave); take('\\b' + NOT + ' (?:an? )?(?:round[ -]?trip|flexible(?: dates?)?|any day(?: this week)?|budget(?:ing)?)\\b', leave, true);
    take('\\b\\d[\\d.,]* ?(?:kgs?|kilos?|kilograms?|(?:metric |short )?tons?|tonnes?|mt)\\b\\.?', leave, true); take('\\b(?:\\d[\\d.,]* ?k? ?miles?|\\d[\\d.,]* ?k ?mi|\\d{1,4} mi(?= (?:$|[,;])))\\b', leave, true);
    take('\\b' + LEAD + '(?:any day this week|any day|flexible(?: dates?)?)\\b', function () { out.any = true; });
    take('\\b' + LEAD + '(?:just budgeting|budget(?:ing)?(?: only)?|planning only)\\b', function () { out.plan = true; });
    take('\\b' + LEAD + 'round[ -]?trip\\b', function () { out.round = true; });
    TRAILERS.forEach(function (x) { t = t.replace(new RegExp('\\b' + LEAD + '(?:' + x[1] + ')s?\\b', 'gi'), function (all) { var i = arguments[arguments.length - 2]; if (!found.some(function (f) { return f[0] === x[0]; })) found.push([x[0], i]); return ' ;' + new Array(Math.max(all.length - 1, 1)).join(' ') + ' '; }); });      // as long as it was, so the places can be compared
    found.sort(function (p, q) { return p[1] - q[1]; });
    if (found[0]) out.trailer = found[0][0]; if (found[1]) out.trailer2 = found[1][0]; found.slice(2).forEach(function (f) { out.left.push(f[0]); });
    t = t.replace(/ {2,}/g, ' ');
    take('\\b(?:(?:at|of|about|weighs|weight:?) )?(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?) ?(k(?: ?lbs?\\b\\.?)?|lbs?\\b\\.?|pounds\\b|#)(?![\\w])', function (all, n, u) { n = +n.replace(/,/g, '') * (/^k/i.test(u) ? 1000 : 1); if (n < 1 || n > 999999) return false; out.weight = commas(Math.round(n)); });
    if (!out.weight) take('([\\s;])(\\d{1,3},\\d{3})(?= *(?:[;,]|$))', function (all, b, n) { out.weight = n; out.guess = true; });
    // the days. First what is not one day for the load, then the delivery, then one or two ready days
    take('\\b(?:quote|rate|price|bid)s?(?: (?:is|needed|due|back|by|on))+ ' + D + '\\b', leave, true); take('\\b' + NOT + ' (?:(?:load|ready|on|deliver|before|after|until) )*' + D + '\\b', leave, true);
    var DAYS = D + '(?: ?- ?(?:' + D + '|\\d{1,2}(?![\\w/]))| (?:to|through|thru|until|till) (?:' + D + '|\\d{1,2}(?:st|nd|rd|th)?(?= *(?:[;,]|$))))';
    take('\\bbetween ' + D + ' and ' + D + '\\b', leave, true); take('\\b(?:' + DROP + '|' + READY + ')(?:from )?' + DAYS, leave, true);
    take('\\b' + DROP + D + '\\b,? (?:or|and) (?:on )?' + D + '\\b', leave, true);
    take('\\b(?:' + DROP + ')(' + D + ')\\b', function (all, d) { var x = dayOf(d, today); if (!x || out.by) leave(all); else { out.by = x; if (x.is && /^(?:mon|tue|wed|thu|fri|sat|sun)/i.test(d)) x.week = true; } }, true);
    take('\\b(' + D + ') (?:delivery|arrival)\\b(?!:?(?: (?:by|on|is))* ' + D + ')', function (all, d) { var x = dayOf(d, today); if (!x || out.by) leave(all); else { out.by = x; if (x.is && /^(?:mon|tue|wed|thu|fri|sat|sun)/i.test(d)) x.week = true; } });
    take('\\b(?:' + DROP + '|' + READY + ')(?:by|before|after|until|till|from|starting|week of|no later than|no earlier than) ' + D + '\\b', leave, true);      // by Friday: loaded, delivered or quoted by then? Not ours to say
    take('\\b' + READY + '(' + D + ')\\b,? (?:or|and) ' + READY + '(' + D + ')\\b', function (all, d, e) { var x = dayOf(d, today), y = dayOf(e, today); if (out.day || !x) { leave(all); return; } out.day = x; if (y && y.is && x.is) out.day2 = y; else leave(e); });
    take('\\b' + READY + '(' + D + ')\\b', function (all, d) { var x = dayOf(d, today); if (!x || out.day) leave(all); else out.day = x; }, true);
    if (out.day && out.day.is && out.by && out.by.is < out.day.is && out.by.week) out.by.is = plus(out.by.is, 7); if (out.by) delete out.by.week;      // "ready Friday, deliver Monday": the Monday behind that Friday
    // the rest: the two towns, and words
    a = t.split(';').map(function (c) { return c.replace(/^[\s,.\/-]+|[\s,\/-]+$/g, '').replace(/^(?:and|or)\b(?! \w+ to )\s*/i, '').replace(/\s*\band$/i, ''); }).filter(function (c) { return /\w/.test(c); });
    for (m = a.length - 1; m > 0; m--) if (/^to\s/i.test(a[m]) && !empty(a[m - 1]) && !/\sto\s/i.test(a[m - 1])) a.splice(m - 1, 2, a[m - 1] + ' ' + a[m]);
    a.forEach(function (c) {
      var p = c.split(/\s+(?:to|->|=>|\u2192)\s+/i), w, b, rest;
      if (/^\d{5}$/.test(c)) { loose.push(c); return; }
      if ((w = /^(?:(.*)\s)?to\s+(.+?)\s+from\s+(.+)$/i.exec(c)) && empty(w[1] || '')) p = [w[3], w[2]];
      if (p.length < 2 || out.pickup) { if (!empty(c)) out.left.push(c); return; }
      if (p.length > 2) { out.more = true; out.left.push(c); return; }
      w = /^(.*)\bfrom\s+(.+)$/i.exec(p[0]); w = w ? [w[1], w[2]] : ['', p[0]];
      b = town(o.map, w[1], true, caps); out.pickup = b.place; rest = [w[0]].concat(b.rest); b = town(o.map, p[1], false, caps); out.delivery = b.place; w = b.rest[1] || '';
      if (out.delivery.state && w.slice(0, 2).toUpperCase() === out.delivery.state && !/^\w{3}/.test(w)) w = w.slice(2);
      rest.concat(b.rest[0] || '', w).forEach(function (x) { x = line(x).replace(/^[,\s.-]+|[,\s]+$/g, ''); if (/^\d{5}$/.test(x)) loose.push(x); else if (x && !empty(x)) out.left.push(x); });
    });
    ['pickup', 'delivery'].forEach(function (k) {
      var p = out[k], s; if (!p) return; p.city = p.city.charAt(0).toUpperCase() + p.city.slice(1); if (p.city === p.city.toLowerCase() || /^[A-Z][^A-Z]*\s[a-z]/.test(p.city)) p.city = p.city.replace(/(^|[\s-])([a-z])/g, function (a, x, y) { return x + y.toUpperCase(); });
      if (!p.city || p.which || !o.map) return; s = statesOf(o.map, p.city); if (p.state) { if (!s.length && CODE[p.state] === 'US') p.odd = true; return; }
      if (s.length === 1) { p.state = s[0]; p.added = true; } else if (s.length) p.which = s; else p.lost = true;
    });
    loose.forEach(function (z) { var p = out.delivery; if (p && p.city && !p.zip && !p.num && zipIn(z, p.state ? [p.state] : p.which || [])) p.num = z; else if (!out.weight) { out.weight = commas(z); out.guess = true; } else out.left.push(z); });
    return out;
  }
  function poKey(v) { return String(v || '').toUpperCase().replace(/^\s*P\.?O\.?\s*#?/, '').replace(/[^A-Z0-9]/g, ''); }
  function poIn(note) { var m = /\bp\.?o\.?(?![a-z])(?: ?(?:#|no\.?|number))?:? ?([a-z0-9][\w\/-]*)/i.exec(note || ''); return m && /\d/.test(m[1]) ? m[1] : ''; }

  var pure = { lines: lines, text: text, week: week, hours: hours, miles: miles, tight: tight, tightSay: tightSay, better: better, size: size, pounds: pounds, read: read, poKey: poKey, poIn: poIn, MOST: MOST, HEAD: HEAD };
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
      getMap(o.map).then(function (map) { if (f.isConnected) put(read(t, { today: today, map: map })); });
    }
    /* made: what a line put on this form, so the next line can take it out again. What was changed by hand since then is no longer ours and stays.
     * held: what is still open, in the notes word for word until it is answered here or in its own box. */
    var made = { box: [], tick: [], note: [] }, held = {}, desc = f.elements.description;
    function write(e, v) { if (e.value === v) return; made.box = made.box.filter(function (x) { return x.e !== e; }); e.value = v; if (v) made.box.push({ e: e, v: e.value }); }
    function tick(e) { if (!e.checked) { e.checked = true; made.tick.push(e); } }
    function addNote(t) { if (('\n' + desc.value + '\n').indexOf('\n' + t + '\n') >= 0) return; desc.value = desc.value.replace(/\s+$/, '') + (/\S/.test(desc.value) ? '\n' : '') + t; made.note.push(t); }
    function dropNote(t) { var i = ('\n' + desc.value + '\n').indexOf('\n' + t + '\n'); if (i >= 0) desc.value = (desc.value.slice(0, i) + desc.value.slice(i + t.length + 1)).replace(/\n$/, ''); made.note = made.note.filter(function (x) { return x !== t; }); }
    function open_(k, t) { held[k] = t; addNote(t); }
    function answered(k) { if (held[k]) { dropNote(held[k]); delete held[k]; } }
    function undo() {
      made.box.forEach(function (x) { if (x.e.value === x.v) x.e.value = ''; }); made.tick.forEach(function (e) { e.checked = false; }); made.note.slice().forEach(dropNote); made = { box: [], tick: [], note: [] }; held = {};
    }
    function put(r) {
      var out = [], own = S().on(f), left, stay = [], ends_ = { pickup: 'Pickup', delivery: 'Delivery' };
      if (r.pickup || r.more) undo();      // a line with towns is a new load. One without them adds to the last
      function row(k, v, more) { out.push('<div class="row"><b>' + k + '</b><span>' + v + (more || '') + '</span></div>'); }
      function ask(q, kind, k, list) { return '<span class="qm-q" data-k="' + k + '"><b>' + q + '</b> ' + (list.length > 6 ? '<label class="pt-sr" for="qm-w-' + k + '">State</label><select id="qm-w-' + k + '" data-w="' + kind + ':' + k + '"><option value="">State</option>' + list.map(function (s) { return '<option>' + s[0] + '</option>'; }).join('') + '</select>' : list.map(function (s) { return '<button type="button" class="qm-w" data-w="' + kind + ':' + k + '" value="' + s[0] + '">' + s[1] + '</button>'; }).join('')) + '</span>'; }
      function tell(t) { return '<small>' + t + '</small>'; }
      function day(d, k, label, id, second) {
        var e = f.elements[k]; if (!d) return; answered(k); write(e, d.is || '');
        row(label, '<i data-v="' + id + '">' + (d.is ? sayWeek(d.is) : esc(d.said)) + (second ? ' or ' + sayWeek(second.is) : '') + '</i>', d.which ? ask('Which day?', 'day', k, d.which.map(function (x) { return [x, sayWeek(x)]; })) + tell('Until you pick one, it goes in your notes.') : ''); if (d.which) open_(k, label + ': ' + d.said);
      }
      if (!own) ['pickup', 'delivery'].forEach(function (k) {
        var p = r[k], q = ''; if (!p) return; write(f.elements[k + '_city'], name(p)); write(f.elements[k + '_zip'], p.zip || '');
        if (p.only) { q = tell('Add the city.'); open_(k + '_city', ends_[k] + ': ' + p.only); } else if (!p.city) q = tell('Add the city for this ZIP.');
        if (p.which) q += ask('Which one?', 'state', k + '_city', p.which.map(function (s) { return [s, s]; })); else if (p.added) q += tell('We added the state. Please check it.'); else if (p.lost) q += tell('Not on our list of towns. Check the spelling and add the state.'); else if (p.odd) q += tell('Not on our list of towns. Please check the spelling.');
        if (p.num) { q += ask(p.num + ': ZIP or weight?', 'num', k + '_zip', [['zip ' + p.num, 'ZIP'], ['lb ' + p.num, 'Weight']]); open_(k + '_zip', 'ZIP or weight: ' + p.num); }
        row(ends_[k], '<i data-v="' + k + '_city">' + esc(p.only || name(p)) + '</i> <i data-v="' + k + '_zip">' + esc(p.zip || '') + '</i>', q);
      });
      if (r.trailer) { write(tr, r.trailer); write(m('trailer2'), r.trailer2 || ''); row('Trailer', esc(r.trailer) + (r.trailer2 ? ' or ' + esc(r.trailer2) : '')); }
      if (!own) { day(r.day, 'pickup_date', 'Ready', 'pickup_date', r.day2); if (r.day) write(m('day2'), r.day2 ? r.day2.is : ''); day(r.by, 'delivery_date', 'Deliver by', 'delivery_date'); }
      if (r.weight) { write(f.elements.weight_lb, r.weight); row('Weight', r.weight + ' lb', r.guess ? tell('We read this number as pounds. Please check it.') : ''); } if (r.po) { write(m('po'), r.po); row('PO number', esc(r.po)); }
      [['any', 'Dates', 'Any day this week'], ['round', 'Round trip', 'Yes'], ['plan', 'Just budgeting', 'Yes']].forEach(function (x) { if (r[x[0]]) { tick(m(x[0])); row(x[1], x[2]); } });
      left = r.left.join(', '); if (left) { addNote(left); row('In your notes', esc(left)); }
      // what stood in the form before and is still there: the customer sees it, so nothing old goes with a new line unseen
      function stays(on, label, v) { if (!on && v) stay.push(label + ' ' + v); }
      if (!own) { stays(r.pickup, 'Pickup', val('pickup_city')); stays(r.delivery, 'Delivery', val('delivery_city')); stays(r.day, 'Ready', date(val('pickup_date')) && sayWeek(val('pickup_date'))); stays(r.by, 'Deliver by', date(val('delivery_date')) && sayWeek(val('delivery_date'))); stays(r.day, 'Second ready day', date(m('day2').value) && sayWeek(m('day2').value)); }
      stays(r.trailer, 'Trailer', tr.value); stays(r.trailer, 'Second trailer', m('trailer2').value); stays(r.weight, 'Weight', val('weight_lb') && val('weight_lb') + (pounds(val('weight_lb')) ? ' lb' : '')); stays(r.po, 'PO', line(m('po').value));
      [['any', 'Any day this week'], ['round', 'Round trip'], ['plan', 'Just budgeting']].forEach(function (x) { if (!r[x[0]] && m(x[0]).checked) stay.push(x[1]); });
      if (out.length && stay.length) row('Also in the form', esc(stay.join(', ')));
      got.innerHTML = (out.length ? '<p><b>We read it like this.</b> Check it, then add what is missing below.</p><div class="pt-spec">' + out.join('') + '</div>' : '<p><b>We could not read that line.</b> Try it like this: Grand Rapids to Dallas, flatbed, Thursday.</p>') +
        (r.more ? '<p>For more than one pickup and one delivery, use Add a stop below.</p>' : '') + (own && (r.pickup || r.day || r.by) ? '<p>Your stops and their days stay as they are.</p>' : '');
      fresh();
    }
    /* A box filled by hand answers the question that was open for it. */
    function byHand(e) { var k = e.target.name, q; if (e.target === f || !k) return; answered(k); if ((q = got.querySelector('.qm-q[data-k="' + k + '"]'))) shut(q); }
    function shut(q) { var n = q.nextElementSibling; if (n && n.tagName === 'SMALL') n.parentNode.removeChild(n); q.parentNode.removeChild(q); }
    f.addEventListener('input', byHand); f.addEventListener('change', byHand);
    got.addEventListener('click', function (e) { if (e.target.className === 'qm-w') choose(e.target, e.target.value); });
    got.addEventListener('change', function (e) { e.stopPropagation(); if (e.target.value) choose(e.target, e.target.value); });
    got.addEventListener('input', function (e) { e.stopPropagation(); });
    function choose(el, v) {
      var w = el.getAttribute('data-w').split(':'), q = el.closest('.qm-q'), k = w[1], e = f.elements[k], i = got.querySelector('[data-v="' + k + '"]'), n = v.split(' ')[1];
      answered(k); if (w[0] === 'state') { write(e, S().place(e.value).city + ', ' + v); i.textContent = e.value; } else if (w[0] === 'day') { write(e, v); i.textContent = sayWeek(v); }
      else if (/^zip/.test(v)) { write(e, n); i.textContent = n; } else { write(f.elements.weight_lb, commas(n)); i.textContent = ''; q.insertAdjacentHTML('afterend', '<small>Weight ' + commas(n) + ' lb</small>'); q.parentNode.removeChild(q); q = null; }
      if (q) shut(q); var next = got.querySelector('.qm-w,.qm-q select'); (next || one).focus(); fresh();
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
