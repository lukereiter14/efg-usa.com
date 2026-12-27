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
  function sayWeek(s) { return WK[date(s).getDay()] + ', ' + sayDay(s); }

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
   * 50 miles an hour is the planning speed for open deck. A day with no hour is read as loaded by noon and delivered by 5 PM. */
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
  function miles(map, a, b) { var t = towns(map), p = has(t, want(a.city)) && t[want(a.city)][a.state], q = has(t, want(b.city)) && t[want(b.city)][b.state]; return p && q && !/^(AK|HI)$/.test(a.state + b.state) && a.state !== 'AK' && b.state !== 'AK' && a.state !== 'HI' && b.state !== 'HI' ? Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)) * STEP * ROAD : null; }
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
   * read(text, {today, map}) -> {pickup, delivery, trailer, trailer2, day, day2, by, weight, po, any, plan, round, left, more}.
   * pickup, delivery: {city, state, zip, added, which}. added: we put the state there, it is the only one on our list. which: the states it could be, and none is taken. day: {is: '2027-01-07'} or {which: [two days]}. left: what was not read, word for word. */
  var TRAILERS = [['Double drop', 'double[ -]?drop'], ['Step deck', '(?:step|drop)[ -]?deck'], ['Flatbed', 'flat[ -]?bed'], ['RGN', 'rgn|removable gooseneck|low[ -]?boy'], ['Conestoga', 'conestoga'], ['Hotshot', 'hot[ -]?shot'], ['Stretch', 'stretch(?: trailer)?'], ['Heavy haul', 'heavy haul']];
  var D = '(?:today|tomorrow|(?:(?:this|next) )?(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?|(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*\\.? \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?|\\d{4}-\\d\\d-\\d\\d|\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?)';
  function dayOf(t, today) {
    var s = t.toLowerCase(), m, d, n, y = +today.slice(0, 4), out;
    if (s === 'today') return { is: today }; if (s === 'tomorrow') return { is: plus(today, 1) };
    if ((m = /^(?:(this|next) )?(sun|mon|tue|wed|thu|fri|sat)/.exec(s))) {
      n = (WK.indexOf(m[2].charAt(0).toUpperCase() + m[2].slice(1)) - date(today).getDay() + 7) % 7; d = plus(today, n);
      return m[1] === 'next' || !n ? { which: n ? [d, plus(d, 7)] : [d, plus(d, 7)] } : { is: d };      // "next Thursday", or Thursday on a Thursday: two people mean two days by it
    }
    if (/^\d{4}-/.test(s)) return date(s) ? { is: s } : null;
    m = /^([a-z]{3})[a-z]*\.? (\d{1,2})(?:st|nd|rd|th)?(?:,? (\d{4}))?$/.exec(s); if (m) n = [MON.indexOf(m[1].charAt(0).toUpperCase() + m[1].slice(1)) + 1, +m[2], m[3]]; else { m = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/.exec(s); if (!m) return null; n = [+m[1], +m[2], m[3]]; }
    if (n[2]) n[2] = n[2].length === 2 ? '20' + n[2] : n[2]; out = (n[2] || y) + '-' + two(n[0]) + '-' + two(n[1]); if (!n[2] && date(out) && out < today) out = (y + 1) + out.slice(4);
    return date(out) && out >= today ? { is: out } : null;
  }
  var EMPTY = /^(?:(?:hi|hello|luke|please|thanks|thank you|need(?:s|ed)?|we|i|have|has|got|a|an|the|and|or|for|on|with|quote|rate|truck|trailer|load|loads|loading|one|ready|pick(?:s|ing)?|up|pickup|from|going|is|it|to|weight|weighs|at|shipping|ship|of)\b[\s,.:;!?&-]*)*$/i;
  function town(map, words, last) {      // the longest run of words at the end (last) or the start that is a place. {place, rest} or null
    var a = words.split(' '), n, t, p;
    for (n = a.length; n > 0; n--) { t = (last ? a.slice(a.length - n) : a.slice(0, n)).join(' ').replace(/^[,\s]+|[,\s]+$/g, ''); if (!t || !last && n < a.length && /^,?[a-z]{2}$/i.test(a[n]) && S().place(t + ' ' + a[n]).state) continue; p = S().place(t); if ((p.state && !/,.*,/.test(t) || p.zip || statesOf(map, p.city).length) && (!p.state || statesOf(map, p.city).length || last || n === a.length || /,/.test(t))) return { place: p, rest: (last ? a.slice(0, a.length - n) : a.slice(n)).join(' ') }; }
    return null;
  }
  function read(input, o) {
    var out = { left: [] }, t = ' ' + line(input).slice(0, 300) + ' ', today = o.today, m, found = [], second = '', SEP = ' ; ';
    function take(re, fn) { t = t.replace(re, function () { var r = fn.apply(null, arguments); return r === false ? arguments[0] : SEP; }); }
    take(/\bp\.?o\.?(?![a-z])(?: ?(?:#|no\.?|number))?:? ?([a-z0-9][\w\/-]*)/i, function (all, v) { if (!/\d/.test(v)) return false; out.po = v; });
    take(/\b(?:any day this week|any day|flexible(?: dates?)?)\b/i, function () { out.any = true; });
    take(/\b(?:just budgeting|budget(?:ing)?(?: only)?|planning only)\b/i, function () { out.plan = true; });
    take(/\bround[ -]?trip\b/i, function () { out.round = true; });
    TRAILERS.forEach(function (x) { t = t.replace(new RegExp('\\b(?:an? )?(?:' + x[1] + ')s?\\b', 'gi'), function (all, i) { if (!found.some(function (f) { return f[0] === x[0]; })) found.push([x[0], arguments[arguments.length - 2]]); return SEP; }); });
    // the order in which they were typed, counted in the line as it came
    found.sort(function (a, b) { return spot(a[0]) - spot(b[0]); }); function spot(n) { return line(input).search(new RegExp(TRAILERS.filter(function (x) { return x[0] === n; })[0][1], 'i')); }
    if (found[0]) out.trailer = found[0][0]; if (found[1]) out.trailer2 = found[1][0]; found.slice(2).forEach(function (f) { out.left.push(f[0]); });
    take(/\b(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k(?: ?lbs?\b\.?)?|lbs?\b\.?|pounds\b|#)(?![\w])/i, function (all, n, u) { n = +n.replace(/,/g, '') * (/^k/i.test(u) ? 1000 : 1); if (n < 1 || n > 999999) return false; out.weight = commas(Math.round(n)); });
    take(new RegExp('\\b(?:deliver(?:y|s|ed|ing)?|drop(?:s|ping)?)(?: (?:by|on|is|day))*:? (' + D + ')\\b', 'i'), function (all, d) { var x = dayOf(d, today); if (!x) return false; out.by = x; });
    take(new RegExp('\\bby (' + D + ')\\b', 'i'), function (all) { out.left.push(line(all)); });      // by Friday: loaded, delivered or quoted by then? Not ours to say
    t = t.replace(new RegExp('\\b(?:on |ready (?:on )?|pick(?:s|ing)? ?up (?:on )?)?(' + D + ')\\b', 'gi'), function (all, d) { var x = dayOf(d, today); if (!x || out.day2 || out.day && x.which) { out.left.push(line(all)); return SEP; } if (out.day) { out.day2 = x; second = line(all); } else out.day = x; return SEP; });
    if (out.day && out.day.which && out.day2) { out.left.push(second); delete out.day2; }
    t.split(';').map(function (c) { return c.replace(/(?:^[\s,.]+|[\s,.]+$)/g, '').replace(/^(?:and|or)\b\s*/i, '').replace(/\s*\b(?:and|or)$/i, ''); }).filter(Boolean).forEach(function (c) {
      var p = c.split(/\s+(?:to|->|=>|\u2192)\s+/i), a, b, bits, i, rest;
      if (p.length < 2 || out.pickup) { if (!EMPTY.test(c)) out.left.push(c); return; }
      if (p.length > 2) { out.more = true; out.left.push(c); return; }
      m = /^(.*)\bfrom\s+(.+)$/i.exec(p[0]); a = m ? [m[1], m[2]] : ['', p[0]];
      b = town(o.map, a[1], true); out.pickup = b ? b.place : S().place(a[1]); rest = [a[0], b ? b.rest : ''];
      bits = p[1].split(/\s*,\s*/); b = bits[1] && S().place(bits[0] + ', ' + bits[1]); if (b && (b.state || b.zip)) { out.delivery = b; i = 2; } else { b = town(o.map, bits[0], false); out.delivery = b ? b.place : S().place(bits[0]); rest.push(b ? b.rest : ''); i = 1; }
      rest.concat(bits.slice(i)).forEach(function (x) { x = line(x).replace(/^[,\s]+|[,\s]+$/g, ''); if (x && !EMPTY.test(x)) out.left.push(x); });
    });
    ['pickup', 'delivery'].forEach(function (k) { var p = out[k], s; if (!p) return; p.city = p.city.charAt(0).toUpperCase() + p.city.slice(1); if (p.city === p.city.toLowerCase() || /^[A-Z][^A-Z]*\s[a-z]/.test(p.city)) p.city = p.city.replace(/(^|[\s-])([a-z])/g, function (a, x, y) { return x + y.toUpperCase(); });
      if (p.state || p.zip) return; s = statesOf(o.map, p.city); if (s.length === 1) { p.state = s[0]; p.added = true; } else if (s.length) p.which = s; else p.lost = true; });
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
  var keep = {
    inPage: function () { mem = mem || {}; },
    /* Whose request this is. What another person left here goes; another company of the same person keeps its own. */
    owner: function (uid, co) { who = String(uid || '') + ':' + String(co || ''); keys().forEach(function (k) { if (k.indexOf(':' + uid + ':') < 0) dropItem(k); }); },
    wipe: function () { keys().forEach(dropItem); who = ''; },
    draft: function () { var d = getItem(DRAFT + who); if (d && (!d.fields || !(Date.now() - d.at < KEEP))) { keep.drop(); d = null; } return d; },
    save: function (d) { return !!(who || mem) && setItem(DRAFT + who, d); },
    drop: function () { dropItem(DRAFT + who); },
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
      '<div class="qm-two" role="group" aria-labelledby="qm-2h"><p class="grph" id="qm-2h">Quote it two ways<small>Pick another trailer or another day, and you get a rate for each.</small></p><div class="fr"><div class="fld"><label for="qm-t2">Second trailer</label><select id="qm-t2" data-m="trailer2"><option value="">None</option>' + opts.map(function (t) { return '<option>' + esc(t) + '</option>'; }).join('') + '</select></div>' +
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
    function put(r) {
      var out = [], own = S().on(f), n = f.elements.description, left;
      function row(k, v, more) { out.push('<div class="row"><b>' + k + '</b><span>' + v + (more || '') + '</span></div>'); }
      function pick(kind, k, list) { return list.length > 6 ? '<label class="pt-sr" for="qm-w-' + k + '">State</label><select id="qm-w-' + k + '" data-w="' + kind + ':' + k + '"><option value="">State</option>' + list.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select>' : list.map(function (s) { return '<button type="button" class="qm-w" data-w="' + kind + ':' + k + '" value="' + s + '">' + (kind === 'day' ? sayWeek(s) : s) + '</button>'; }).join(''); }
      if (!own) ['pickup', 'delivery'].forEach(function (k) {
        var p = r[k]; if (!p) return; f.elements[k + '_city'].value = name(p); f.elements[k + '_zip'].value = p.zip || '';
        row(k === 'pickup' ? 'Pickup' : 'Delivery', '<i data-v="' + k + '">' + esc(name(p) + (p.zip ? ' ' + p.zip : '')) + '</i>', p.which ? '<span class="qm-q"><b>Which one?</b> ' + pick('state', k, p.which) + '</span>' : p.added ? '<small>We added the state. Please check it.</small>' : p.lost ? '<small>Not on our list of towns. Check the spelling and add the state.</small>' : '');
      });
      if (r.trailer) { tr.value = r.trailer; row('Trailer', esc(r.trailer) + (r.trailer2 ? ' or ' + esc(r.trailer2) : '')); if (r.trailer2) m('trailer2').value = r.trailer2; }
      if (r.day && !own) { if (r.day.is) f.elements.pickup_date.value = r.day.is; row('Ready', '<i data-v="ready">' + (r.day.is ? sayWeek(r.day.is) : '') + (r.day2 && r.day2.is ? ' or ' + sayWeek(r.day2.is) : '') + '</i>', r.day.which ? '<span class="qm-q"><b>Which day?</b> ' + pick('day', 'pickup_date', r.day.which) + '</span>' : ''); if (r.day2 && r.day2.is) m('day2').value = r.day2.is; }
      if (r.by && !own) { if (r.by.is) f.elements.delivery_date.value = r.by.is; row('Deliver by', '<i data-v="by">' + (r.by.is ? sayWeek(r.by.is) : '') + '</i>', r.by.which ? '<span class="qm-q"><b>Which day?</b> ' + pick('day', 'delivery_date', r.by.which) + '</span>' : ''); }
      if (r.weight) { f.elements.weight_lb.value = r.weight; row('Weight', r.weight + ' lb'); } if (r.po) { m('po').value = r.po; row('PO number', esc(r.po)); }
      [['any', 'Dates', 'Any day this week'], ['round', 'Round trip', 'Yes'], ['plan', 'Just budgeting', 'Yes']].forEach(function (x) { if (r[x[0]]) { m(x[0]).checked = true; row(x[1], x[2]); } });
      left = r.left.join(', '); if (left && !r.more) { if ((n.value + '\n').indexOf(left + '\n') < 0) n.value = (n.value.replace(/\s+$/, '') ? n.value.replace(/\s+$/, '') + '\n' : '') + left; row('In your notes', esc(left)); }
      got.innerHTML = (out.length ? '<p><b>We read it like this.</b> Check it, then add what is missing below.</p><div class="pt-spec">' + out.join('') + '</div>' : '<p><b>We could not read that line.</b> Try it like this: Grand Rapids to Dallas, flatbed, Thursday.</p>') +
        (r.more ? '<p>For more than one pickup and one delivery, use Add a stop below.</p>' : '') + (own && (r.pickup || r.day || r.by) ? '<p>Your stops and their days stay as they are.</p>' : '');
      fresh();
    }
    got.addEventListener('click', function (e) { if (e.target.className === 'qm-w') choose(e.target, e.target.value); });
    got.addEventListener('change', function (e) { e.stopPropagation(); if (e.target.value) choose(e.target, e.target.value); });
    got.addEventListener('input', function (e) { e.stopPropagation(); });
    function choose(el, v) {
      var w = el.getAttribute('data-w').split(':'), q = el.closest('.qm-q'), k = w[1], e = f.elements[w[0] === 'state' ? k + '_city' : k], i = q.parentNode.querySelector('i');
      if (w[0] === 'state') { e.value = S().place(e.value).city + ', ' + v; i.textContent = e.value; } else { e.value = v; i.textContent = sayWeek(v); }
      q.parentNode.removeChild(q); var next = got.querySelector('.qm-w,select'); (next || one).focus(); fresh();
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
   * o.open()  draws an empty form.  o.carry: the request came from a load or a tool. It never takes the place of one that waits: that one gets a line to open it. */
  function wait(f, o) {
    if (!on(f)) return; var c = o.carry, d = keep.draft(), first = shape(f), box = doc.createElement('p');
    box.className = 'qm-kept';
    function note(t, b, fn) { box.innerHTML = t + ' <button class="pt-linkbtn" type="button">' + b + '</button>'; f.parentNode.insertBefore(box, f); box.querySelector('button').addEventListener('click', fn); }
    if (d && c && !c.kept) { note('A request you started is still here.', 'Open that one', o.open); return; }
    if (d) { back(f, d); if (!c) note('You started this request on ' + sayDay(iso(new Date(d.at))) + '. Nothing has been sent yet.', 'Start over', function () { keep.drop(); o.open(); }); }
    function save() {
      if (!f.isConnected || f.hidden) return; var g = grab(f);
      if (JSON.stringify([g.fields, g.more, g.stops]) === first) { keep.drop(); f.efgMore.saved(''); } else if (keep.save(g)) { if (c) c.kept = true; f.efgMore.saved(mem ? 'Kept in this page while you look around. In the real portal it waits on your device.' : 'Saved on this device as you type. You can finish it later.'); }
    }
    f.addEventListener('input', save); f.addEventListener('change', save);
  }
  /* It went in: nothing waits any more, and its PO is known. */
  function sent(f) { if (!on(f)) return; keep.sent(f.efgMore.po()); keep.drop(); }

  root.EFGMore = { mount: mount, words: words, put: putIn, wait: wait, sent: sent, owner: keep.owner, wipe: keep.wipe, inPage: keep.inPage, hold: function (f) { return !!on(f) && f.efgMore.hold(); }, get: function (f) { return on(f) ? f.efgMore.get() : {}; }, set: function (f, x) { if (on(f)) f.efgMore.set(x); } };
  for (var k in pure) root.EFGMore[k] = pure[k];
})(typeof window === 'object' ? window : this);
