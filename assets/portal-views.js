/* EFG Portal: other ways to look at the same loads. Plain JavaScript, no libraries.
 *
 * Week     #/week/2026-12-28    every pickup and delivery by day, for the dock. Prints on one wide page and goes into a calendar as one file.
 * Map      #/map                every open load on one map, numbered like the list beside it.
 * Lanes    #/lanes              the lanes that were shipped or quoted, with the way back into a new request.
 * Update   #/update             one status note for all open loads, to paste in an email of the customer's own.
 * Wall     #/wall               the open loads on a screen in the shipping office.
 *
 * portal-app.js hands in the frame and the loads. The customer portal and the sample both draw with this file. It asks nobody for anything itself.
 *
 * RULES IT KEEPS
 *   Loads stays the first screen, as it is. These open from one quiet line above the list and one below it, and only for a customer with two loads or more.
 *   Only what EFG has shown is said. Nothing here works out that a load is late, that nothing was heard, or that something is wrong.
 *   No miles, no zoom, no live truck: stops, and the last reported place with its time.
 *   No price anywhere. Nothing is sent, and nothing is kept on the device.
 *   Every time is Central time.
 */
(function () {
  'use strict';
  var L = window.EFGLoad, T = window.EFGTrack; if (!L || !T) return;
  var esc = L.esc, city = L.city, DAY = 864e5;
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var WAYS = [['loads', 'List'], ['week', 'Week'], ['map', 'Map'], ['lanes', 'Lanes']];

  function $(s, c) { return c.querySelector(s); }
  function $$(s, c) { return [].slice.call(c.querySelectorAll(s)); }
  function trim(x) { return String(x == null ? '' : x).trim(); }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
  function iso(t) { return typeof t === 'string' && /^\d{4}-\d\d-\d\dT/.test(t) && !isNaN(Date.parse(t)); }
  function isDay(d) { return typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d + 'T12:00:00Z')); }
  function times(t) { return esc(t).replace(/\d+:\d\d [AP]M(?: CT)?/g, '<span class="nb">$&</span>'); }
  function whole(t) { return esc(t).replace(/[\d,]+ lb/, '<span class="nb">$&</span>'); }      // a weight stays in one piece
  function key(l) { return l.uid || l.id; }
  function href(l) { return '#/load/' + encodeURIComponent(key(l)); }
  function noon(d) { return Date.parse(d + 'T12:00:00Z'); }
  function plus(d, n) { return new Date(noon(d) + n * DAY).toISOString().slice(0, 10); }
  function wday(d) { return new Date(noon(d)).getUTCDay(); }
  function monday(d) { return plus(d, -((wday(d) + 6) % 7)); }
  function big(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function stage(l) { return l.facts ? L.stage(l.facts.milestone) : l.status; }      // without dated facts the status is a stage already
  function gone(l) { return /^(cancelled|quote)$/.test(stage(l)); }
  function open(l) { return !gone(l) && stage(l) !== 'delivered'; }
  function po(l) { var r = L.refsOf(l.refs).filter(function (x) { return x.kind === 'po'; })[0]; return r ? (/^PO(?![a-z])/i.test(r.value) ? '' : 'PO ') + r.value : ''; }
  function what(l) { var x = L.freight(l), w = x.w; return [trim(l.equipment), cargo(l), w ? String(w).replace(/\B(?=(\d{3})+$)/g, ',') + ' lb' : ''].filter(Boolean).join(', '); }
  function cargo(l) { return trim(l.commodity || ((l.facts || {}).freight || {}).what) || L.freight(l).what; }      // as it was written
  /* The hours of a stop. The day stands over it, so it is not said twice. A load of the plain list has only an hour like 08:00. */
  function plainHour(t) { var m = /^(\d\d):(\d\d)/.exec(t || ''); return m ? (+m[1] % 12 || 12) + ':' + m[2] + ' ' + (+m[1] < 12 ? 'AM' : 'PM') : ''; }
  function hours(s) {
    if (iso(s.from)) { var w = L.win(s.from, s.to), m = /^[A-Z][a-z]{2} \d+, ([^,]+) CT$/.exec(w); return m ? m[1] : w; }
    var a = plainHour(s.from), b = plainHour(s.to); return a && b && a !== b ? a + ' to ' + b : a;
  }
  function hourOf(t) { return iso(t) ? L.win(t).replace(/^.*, (.*) CT$/, '$1') : ''; }
  /* The day and the hours together, for a line on its own. */
  function due(s) { return iso(s.from) ? L.win(s.from, s.to) : s.day ? L.fdate(s.day) + (hours(s) ? ', ' + hours(s) : ', no set time yet') : 'no day yet'; }

  /* A stop that is not done, with a time that has passed. That may be late, and EFG tells that, not this screen: until it does, the stop is named without its time, as on the page of the load. */
  function past(l, s) { return s.status === 'planned' && !(l.facts && l.facts.late) && (iso(s.from) ? Date.parse(iso(s.to) ? s.to : s.from) <= Date.now() : isDay(s.day) && s.day < L.today()); }
  function comes(l, s) { return big(s.kind) + ' in ' + city(s) + (past(l, s) ? '' : ', ' + due(s)); }
  function lastDone(r) { return r.stops.filter(function (s) { return s.status === 'done'; }).sort(function (x, y) { return (x.at || '') < (y.at || '') ? -1 : 1; }).pop(); }      // by the clock, not by the order of the stops
  function put(s, t) { return (s.noted ? 'marked ' : '') + t; }      // the time it was written down, not the time it happened
  /* The office answered and did not send this load: only our own list speaks for it. */
  var OLDER = 'We do not have the latest on this one';
  function older(l, heard) { return !!heard && l.told === false && open(l); }

  /* ---------------------------------------------------------------- every stop of a load with its day
   * A stop that is done stands on the day it was done, when that is known. Else on the day it is planned. */
  function events(l) {
    if (gone(l)) return [];
    return T.road(l).stops.map(function (s) {
      var d = s.status === 'done' && iso(s.at) ? L.dayIso(s.at) : iso(s.from) ? L.dayIso(s.from) : isDay(s.day) ? s.day : '';
      return { l: l, s: s, day: d, past: past(l, s), town: city(s), k: s.status === 'done' && iso(s.at) ? new Date(s.at).toISOString() : iso(s.from) ? new Date(s.from).toISOString() : d + '~' };
    });
  }
  /* Where a load stands, in one line, and what comes next. It uses only what the page of the load says too. */
  function where(l, r) {
    var last = lastDone(r), n = r.next, d;
    if (r.over) { d = l.facts ? (l.facts.steps || []).filter(function (s) { return s.key === 'delivered' && s.done; })[0] : r.stops[r.stops.length - 1]; return 'Delivered' + (d && iso(d.at) ? (d.noted ? ', marked ' : ' ') + L.at(d.at) : ''); }
    if (r.there) return 'At the ' + r.there.kind + ' in ' + city(r.there) + (iso(r.there.at) ? ', ' + put(r.there, L.near(r.there.at)) : '');
    if (r.here) return 'Near ' + city(r.here) + ', ' + L.at(r.here.at);
    if (last) return (last.kind === 'pickup' ? 'Loaded in ' : 'Unloaded in ') + city(last) + (iso(last.at) ? ', ' + put(last, L.at(last.at)) : '');
    if (r.stage === 'loaded') return 'Loaded';
    return n ? comes(l, n) : 'Stops not set yet';
  }
  function eta(l, r) { var t = l.facts ? l.facts.eta && l.facts.eta.at : l.expectedAt; return !r.over && !L.there(l) && iso(t) && Date.parse(t) > Date.now() ? t : ''; }
  function rolling(r) { return !r.over && (!!r.here || !!r.there || r.stage === 'loaded' || r.stage === 'pickup' || r.stops.some(function (s) { return s.status === 'done'; })); }
  function docked(r) { return (r.there ? r.there.kind === 'pickup' : r.stage === 'pickup') && !lastDone(r); }      // at the first pickup, nothing loaded yet
  function then_(l, r) {      // the next stop of a load that is on its way
    var n = r.stops.filter(function (s) { return s.status === 'planned'; })[0], e = eta(l, r), last = r.stops[r.stops.length - 1]; if (!n || !rolling(r)) return '';
    if (e && n === last && !(l.facts && l.facts.late === 'eta_late')) return 'Expected in ' + city(n) + ' ' + L.at(e);
    return comes(l, n);
  }
  function flags(l) { return l.facts ? L.needs(l).map(function (a) { return a[1]; }) : []; }      // only what EFG has shown
  /* On the road first, then what comes next by its day. */
  function sorted(loads) {
    return loads.map(function (l) { var r = T.road(l), n = r.next; return { l: l, r: r, k: (flags(l).length ? '0' : rolling(r) ? '1' : '2') + (n ? past(l, n) ? '8' : iso(n.from) ? new Date(n.from).toISOString() : (n.day || '9') + '~' : '9') }; })
      .sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
  }

  /* ---------------------------------------------------------------- the lanes: one line for each pair of towns */
  function flat(t) { return trim(t).toLowerCase().replace(/^saint /, 'st ').replace(/[^a-z]+/g, ''); }
  function lanesOf(loads, quotes) {
    var by = {}, out = [];
    function at(a, b) { var k = flat(a) + '|' + flat(b); if (!flat(a) || !flat(b)) return null; if (!by[k]) out.push(by[k] = { k: k, back: flat(b) + '|' + flat(a), from: a, to: b, loads: [], quotes: [] }); return by[k]; }
    loads.forEach(function (l) { if (gone(l)) return; var x = at(city(l.origin), city(l.dest)); if (x) x.loads.push({ l: l, d: pickDay(l), s: T.road(l).stops[0] }); });
    quotes.forEach(function (q) { var x = q && at(q.pickup, q.delivery); if (x && !(q.stops && q.stops.length > 2)) x.quotes.push(q); });
    out = out.filter(function (x) { return x.loads.length || x.quotes.length; });
    out.forEach(function (x) {
      x.loads.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }); x.quotes.sort(function (a, b) { return (a.made_on || '') < (b.made_on || '') ? 1 : -1; });
      x.last = (x.loads[0] || {}).d || ''; x.next = ''; x.was = '';
      x.loads.forEach(function (y) { if (!y.d || !y.s || y.s.kind !== 'pickup') return; if (y.s.status !== 'planned') { if (y.d > x.was) x.was = y.d; } else if (!past(y.l, y.s) && y.d >= L.today() && (!x.next || y.d < x.next)) x.next = y.d; }); x.quoted = (x.quotes[0] || {}).made_on || ''; x.both = !!by[x.back] && x.back !== x.k; x.rhythm = rhythm(x.loads);
      x.trailers = uniq(x.loads.map(function (y) { return trim(y.l.equipment); }).concat(x.loads.length ? [] : x.quotes.map(function (q) { return trim(q.trailer); }))); x.freight = uniq(x.loads.map(function (y) { return cargo(y.l); }).concat(x.loads.length ? [] : x.quotes.map(function (q) { return trim(q.freight); })));
    });
    return out.sort(function (a, b) { return b.loads.length - a.loads.length || ((a.last || a.quoted) < (b.last || b.quoted) ? 1 : -1); });
  }
  function pickDay(l) { var s = T.road(l).stops[0]; return !s ? '' : iso(s.at) && s.status !== 'planned' ? L.dayIso(s.at) : iso(s.from) ? L.dayIso(s.from) : isDay(s.day) ? s.day : ''; }
  function uniq(a) { var seen = {}; return a.filter(function (x) { var k = x.toLowerCase(); if (!x || seen[k]) return false; return seen[k] = true; }); }
  /* "Mostly on Mondays": four loads or more with a day, and at least two of three on the same one. */
  function rhythm(a) {
    var n = [0, 0, 0, 0, 0, 0, 0], all = 0, top = 0; a.forEach(function (x) { if (x.d) { n[wday(x.d)]++; all++; } }); n.forEach(function (c, i) { if (c > n[top]) top = i; });
    return all >= 4 && n[top] / all >= 2 / 3 ? 'Mostly picks up on ' + DAYS[top] + 's' : '';
  }

  /* ---------------------------------------------------------------- the status note: the same facts as a table and as plain lines */
  function noteRow(l, heard) {
    var r = T.road(l), a = r.stops[0], z = r.stops[r.stops.length - 1], f = flags(l), e = eta(l, r);
    function cell(s) { return !s || past(l, s) ? '' : s.status === 'done' ? iso(s.at) ? 'Done' + (s.noted ? ', marked ' : ' ') + L.at(s.at) : 'Done' : s.day || iso(s.from) ? due(s) : 'No day yet'; }
    var latest = f.concat(rolling(r) || r.over ? [where(l, r)] : [], e && !(l.facts && l.facts.late === 'eta_late') ? ['Expected ' + L.at(e)] : [], older(l, heard) ? ['The latest is not in yet'] : []);
    return { id: l.id, po: po(l), from: city(l.origin), to: city(l.dest), stage: stage(l) === 'unpicked' ? 'Not picked up yet' : L.stageName(stage(l)), latest: latest, pickup: cell(a && a.kind === 'pickup' ? a : null), delivery: cell(z && z.kind === 'delivery' ? z : null), stops: r.many ? r.stops.length + ' stops' : '' };
  }
  function noteText(groups, title, heard) {
    return [title].concat(groups.map(function (g) {
      return '\n' + g[0] + '\n' + g[1].map(function (l) {
        var x = noteRow(l, heard); return '- ' + ['Load ' + x.id, x.po].filter(Boolean).join(', ') + ': ' + (x.from || 'pickup not set yet') + ' to ' + (x.to || 'delivery not set yet') + (x.stops ? ', ' + x.stops : '') + '. ' + x.stage + '.' + x.latest.map(function (t) { return t.indexOf(x.stage) === 0 && t === x.stage ? '' : ' ' + t + '.'; }).join('') +
          (x.pickup && !/^Done/.test(x.pickup) ? ' Pickup ' + low(x.pickup) + '.' : '') + (x.delivery && !/^Done/.test(x.delivery) ? ' Delivery ' + low(x.delivery) + '.' : '');
      }).join('\n');
    })).join('\n');
  }
  function low(t) { return /^No /.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t; }
  /* For an email or a spreadsheet: every style stands on its own cell, because an email program drops a style sheet. */
  function noteTable(groups, title, heard) {
    var TD = 'style="border:1px solid #C5CED6;padding:6px 9px;vertical-align:top;text-align:left"', TH = 'style="border:1px solid #14263D;padding:6px 9px;background:#14263D;color:#ffffff;text-align:left"';
    return '<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#1A222B"><p style="margin:0 0 8px"><b>' + esc(title) + '</b></p><table cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:10.5pt"><tr>' + ['Load', 'PO', 'From', 'To', 'Stage', 'Latest', 'Pickup', 'Delivery'].map(function (h) { return '<th ' + TH + '>' + h + '</th>'; }).join('') + '</tr>' + groups.map(function (g) {
      return '<tr><td colspan="8" style="border:1px solid #C5CED6;padding:6px 9px;background:#EEF2F5"><b>' + esc(g[0]) + '</b></td></tr>' +
        g[1].map(function (l) { var x = noteRow(l, heard); return '<tr>' + [x.id, x.po.replace(/^PO (?=\S)/, ''), x.from, x.to + (x.stops ? ', ' + x.stops : ''), x.stage, x.latest.join('. '), x.pickup, x.delivery].map(function (v) { return '<td ' + TD + '>' + (esc(v) || '&nbsp;') + '</td>'; }).join('') + '</tr>'; }).join('');
    }).join('') + '</table></div>';
  }

  /* ---------------------------------------------------------------- one calendar file for many loads. Each stop is made by load-page.js, so it keeps the same id as from the page of the load */
  function weekFile(loads, from, to, kind, town) {
    var parts = []; loads.forEach(function (l) {
      var a = L.ahead(l); if (!a.length) return; var ev = L.ics(l).match(/BEGIN:VEVENT[\s\S]*?END:VEVENT\r\n/g) || [];
      a.forEach(function (s, i) { var d = iso(s.from) ? L.dayIso(s.from) : s.day; if (ev[i] && d >= from && d <= to && (!kind || kind === 'all' || s.kind === kind) && (!town || s.city === town)) parts.push(ev[i]); });
    });
    return { n: parts.length, text: 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//EFG//EFG Portal//EN\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\n' + parts.join('') + 'END:VCALENDAR\r\n' };
  }
  function save(text, type, name) { var u = URL.createObjectURL(new Blob([text], { type: type })), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); }

  /* ---------------------------------------------------------------- the map */
  var got = {};
  function need(src, name) {
    if (window[name]) return Promise.resolve(window[name]);
    if (!got[src]) got[src] = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = function () { if (window[name]) ok(window[name]); else bad(new Error('no map')); }; s.onerror = function () { delete got[src]; s.remove(); bad(new Error('no map')); }; document.head.appendChild(s); });
    return got[src];
  }
  /* The land without Alaska and Hawaii: the picture carries them in a corner, far from where they are. */
  function main(land) { return land.split(/(?=M)/).filter(function (p) { var a = /^M(-?\d+) (-?\d+)/.exec(p); return !(a && +a[1] < 1600 && +a[2] > 2480); }).join(''); }
  function f1(n) { return Math.round(n * 10) / 10; }
  /* Where the number of a load stands: the last reported place, the stop the truck is at, the last stop that is done, else the next stop. */
  function spot(m, r) {
    var last = lastDone(r), a = [r.here, r.there, last, r.next].filter(Boolean), i, p;
    for (i = 0; i < a.length; i++) if (!/^(AK|HI)$/.test(a[i].state) && (p = T.point(m, a[i]))) return { x: p.x, y: p.y, town: city(a[i]), near: a[i] === r.here };
    return null;
  }

  /* ================================================================ make(o): the screens
   *   o.view, o.mount, o.now, o.say, o.source    from portal-app.js.   o.map  the file with the towns.   o.again(fn)  "Check again"
   *   o.carry.load(l, back), o.carry.quote(q)    a lane goes into the request form
   *   o.source.past() -> Promise<[loads]>        older loads, when the office has them. They count for the lanes only. */
  function make(o) {
    var view = o.view, st = { kind: 'all', place: '', find: '', off: {}, more: {} }, stopNow = null;
    function bar(on) {
      return '<nav class="vw-ways" aria-label="Ways to see your loads">' + WAYS.map(function (w) { return '<a href="#/' + w[0] + '"' + (w[0] === on ? ' aria-current="page"' : '') + '>' + w[1] + '</a>'; }).join('') + '</nav>';
    }
    function more() { return '<p class="ap-all vw-more"><a href="#/update">Status note for your email</a> <a href="#/wall">Wall screen</a></p>'; }
    function head(t, side) { return '<div class="ap-h"><h2 data-focus tabindex="-1">' + t + '</h2>' + (side || '') + '</div>'; }
    function behind(r) { return r.answered ? '' : '<p class="ap-behind">We could not get the latest just now, so this may be behind. <button class="pt-linkbtn vw-again" type="button">Try again</button></p>'; }
    function bind() { $$('.vw-again', view).forEach(function (b) { b.addEventListener('click', function () { o.source.again(); o.route(); }); }); }
    function on(sel, ev, fn) { var n = $(sel, view); if (n) n.addEventListener(ev, fn); return n; }
    /* The loads, then the screen. No loads: Loads says why, and what to do. */
    function read(name, t, on_, fill) {
      o.mount(head(t) + (on_ ? bar(on_) : '') + '<p class="ap-wait">Getting your loads.</p>', name, t); view.setAttribute('aria-busy', 'true'); var live = o.now();
      o.source.loads().catch(function () { return { loads: [], answered: false }; }).then(function (r) { if (!live()) return; view.removeAttribute('aria-busy'); if (!r.loads.length) { location.replace('#/loads'); return; } var had = holds(); fill(r, live); if (had) back(); });
    }
    /* The screen is drawn anew when the loads are here. Who stood on its heading stands there again. */
    function holds() { var a = document.activeElement; return !a || a === document.body || view.contains(a); }
    function back() { var h = $('[data-focus]', view); if (h) h.focus({ preventScroll: true }); }
    function asof(r) { return !r.answered ? '' : '<p class="ap-as">As of ' + esc(L.at(r.as_of || new Date().toISOString())) + '. <button class="pt-linkbtn vw-again" type="button">Check again</button></p>'; }

    /* ---------------------------------------------------------------- the week */
    function week(parts) {
      var today = L.today(), first = isDay(parts[1]) ? monday(parts[1]) : monday(/^[06]$/.test(wday(today)) ? plus(today, wday(today) ? 2 : 1) : today), last = plus(first, 6), now_ = monday(today) === first;
      var t = 'Week of ' + L.fdate(first);
      read('week', t, 'week', function (r) {
        var all = [].concat.apply([], r.loads.map(events)), mine = all.filter(function (e) { return e.day >= first && e.day <= last && (!e.past || e.day === today); }), towns = uniq(mine.map(function (e) { return e.town; })).sort(), loose = all.filter(function (e) { return (!e.day || e.past && e.day !== today) && e.s.status === 'planned' && open(e.l); });
        if (towns.indexOf(st.place) < 0) st.place = '';
        function opt(v, w, is) { return '<option value="' + esc(v) + '"' + (is ? ' selected' : '') + '>' + esc(w) + '</option>'; }
        view.innerHTML = head(t, asof(r)) + bar('week') + behind(r) + '<section class="ap-p vw-w"><div class="vw-top"><p class="vw-step"><a class="btn line" href="#/week/' + plus(first, -7) + '">Earlier<span class="pt-sr"> week</span></a><a class="btn line" href="#/week/' + (now_ ? plus(first, 7) : today) + '">' + (now_ ? 'Next week' : 'This week') + '</a>' + (now_ ? '' : '<a class="btn line" href="#/week/' + plus(first, 7) + '">Later<span class="pt-sr"> week</span></a>') + '</p>' +
          (mine.length > 1 || mine.length && st.kind !== 'all' ? '<div class="vw-pick msgf"><div class="fld"><label for="vw-kind">Show</label><select id="vw-kind">' + opt('all', 'Everything', st.kind === 'all') + opt('pickup', 'Pickups', st.kind === 'pickup') + opt('delivery', 'Deliveries', st.kind === 'delivery') + '</select></div>' + (towns.length > 1 ? '<div class="fld"><label for="vw-place">Place</label><select id="vw-place">' + opt('', 'All places', !st.place) + towns.map(function (c) { return opt(c, c, st.place === c); }).join('') + '</select></div>' : '') + '</div>' : '') + '</div>' +
          '<p class="vw-sum" id="vw-sum" role="status"></p><div id="vw-days"></div><p class="vw-act"><button class="pt-linkbtn" id="vw-print" type="button">Print this week</button><button class="pt-linkbtn" id="vw-cal" type="button">Add this week to your calendar</button></p><p class="lp-src" id="vw-cs" role="status"></p></section>' +
          (loose.length ? '<section class="ap-p"><h3>No day to show yet</h3><ul class="vw-loose">' + loose.slice(0, 50).map(function (e) { return '<li><a href="' + href(e.l) + '"><b>' + esc(e.l.id) + '</b> ' + esc([L.lane(e.l), po(e.l), e.s.kind + ' in ' + e.town].filter(Boolean).join(', ')) + '</a></li>'; }).join('') + '</ul>' + (loose.length > 50 ? '<p class="pt-none">And ' + (loose.length - 50) + ' more. The list has all the loads.</p>' : '') + '</section>' : '');
        bind();
        function pick() { return mine.filter(function (e) { return (st.kind === 'all' || e.s.kind === st.kind) && (!st.place || e.town === st.place); }); }
        function paint() {
          var a = pick(), n = { pickup: 0, delivery: 0 }, days = [], i, d; a.forEach(function (e) { n[e.s.kind]++; });
          for (i = 0; i < 7; i++) { d = plus(first, i); if (i < 5 || a.some(function (e) { return e.day === d; })) days.push(d); }
          $('#vw-sum', view).textContent = a.length ? [n.pickup ? many(n.pickup, 'pickup') : '', n.delivery ? many(n.delivery, 'delivery', 'deliveries') : ''].filter(Boolean).join(' and ') + (st.place ? ' in ' + st.place : '') + '. All times Central.' : '';
          var hid = !a.length && mine.length, next = a.length || hid ? null : all.filter(function (e) { return e.day > last && e.s.status !== 'done'; }).sort(function (x, y) { return x.day < y.day ? -1 : 1; })[0];
          $('#vw-days', view).innerHTML = a.length ? '<ol class="vw-days" style="--n:' + days.length + '">' + days.map(function (d) { return dayHtml(d, a.filter(function (e) { return e.day === d; }), today, r); }).join('') + '</ol>' : '<p class="vw-none">' + (hid ? (st.kind === 'all' ? 'Nothing' : 'No ' + (st.kind === 'pickup' ? 'pickups' : 'deliveries')) + (st.place ? ' in ' + esc(st.place) : '') + ' this week. <button class="pt-linkbtn" id="vw-every" type="button">Show everything</button>' : 'Nothing is planned here this week.') + (next ? ' <a href="#/week/' + next.day + '">See the week of ' + L.fdate(monday(next.day)) + '</a>' : '') + '</p>';
          $('.vw-act', view).hidden = !a.length; $('#vw-cal', view).hidden = !weekFile(r.loads, first, last, st.kind, st.place).n; $('#vw-cs', view).textContent = '';
          on('#vw-every', 'click', function () { st.kind = 'all'; st.place = ''; ['#vw-kind', '#vw-place'].forEach(function (q, i) { var n = $(q, view); if (n) n.value = i ? '' : 'all'; }); paint(); var k = $('#vw-kind', view); if (k) k.focus(); });
        }
        on('#vw-kind', 'change', function (e) { st.kind = e.target.value; paint(); }); on('#vw-place', 'change', function (e) { st.place = e.target.value; paint(); });
        on('#vw-print', 'click', function () { window.print(); });
        on('#vw-cal', 'click', function () { var f = weekFile(r.loads, first, last, st.kind, st.place); save(f.text, 'text/calendar', 'week-' + first + '.ics'); $('#vw-cs', view).textContent = many(f.n, 'stop') + ' in one file. Open it to add them. Your calendar does not change by itself: if a time moves, add it again from here.'; });
        paint();
      });
    }
    /* One day: the towns in it, and under each town its trucks by the hour. */
    function dayHtml(d, a, today, r) {
      var by = [], c = {}; a.sort(function (x, y) { return x.k < y.k ? -1 : x.k > y.k ? 1 : 0; }).forEach(function (e) { if (!c[e.town]) by.push(c[e.town] = { town: e.town, a: [] }); c[e.town].a.push(e); });
      return '<li class="vw-day" data-n="' + a.length + '"' + (d === today ? ' data-today' : '') + '><h3>' + DAYS[wday(d)] + ' <span>' + L.fdate(d) + (d === today ? ', today' : '') + '</span></h3>' + (by.length ? by.map(function (g) {
        var trucks = uniq(g.a.map(function (e) { return key(e.l); })).length;
        return '<div class="vw-town"><h4>' + esc(g.town) + (trucks > 1 ? ' <span>' + trucks + ' trucks</span>' : '') + '</h4><ul>' + g.a.map(function (e) {
          var s = e.s, l = e.l, h = hours(s), done = s.status === 'done', f = done ? [] : flags(l).concat(older(l, r.answered) ? [OLDER] : []), site = trim((L.stops(l) || []).filter(function (x) { return x.n === s.n; }).map(function (x) { return x.site || ''; })[0]);
          var time = done ? 'Done' + (iso(s.at) ? ', ' + put(s, hourOf(s.at)) : '') : s.status === 'there' ? 'Truck is there' : e.past ? 'Today' : h || 'No set time yet';
          return '<li><a href="' + href(l) + '" data-k="' + s.kind + '"' + (done ? ' data-done' : '') + '><b class="vw-t">' + esc(time) + '</b><span class="vw-k">' + big(s.kind) + (s.from && s.how !== 'appointment' && l.facts && !done && s.status !== 'there' ? ', planned' : '') + '</span><span class="vw-id">' + esc([l.id, po(l)].filter(Boolean).join(', ')) + '</span>' + (site ? '<span class="vw-id">' + esc(site) + '</span>' : '') + '<span class="vw-m">' + whole(what(l)) + '</span>' + f.map(function (t) { return '<span class="vw-m lp-flag">' + times(t) + '</span>'; }).join('') + '</a></li>';
        }).join('') + '</ul></div>';
      }).join('') : '<p class="vw-no">Nothing planned</p>') + '</li>';
    }

    /* ---------------------------------------------------------------- the map of every open load */
    var ROUTES = 40, SHOW = 30;
    function map() {
      read('map', 'Map', 'map', function (r, live) {
        var a = sorted(r.loads.filter(open)), sel = null;
        view.innerHTML = head('Map', asof(r)) + bar('map') + behind(r) + (a.length ? '<div class="vw-mp"><div class="vw-mb"><div class="vw-map lt-map" id="vw-map"><p class="vw-mw">Getting the map.</p></div><p class="lt-cap" id="vw-cap"></p></div><section class="vw-ml" aria-label="Open loads"><p class="vw-mh" id="vw-mh" role="status"></p><ol id="vw-list"></ol></section></div>' : '<section class="ap-p"><p>No load is open right now. Delivered loads are in the list.</p><p class="ap-all"><a href="#/loads">See the list</a></p></section>');
        bind(); if (!a.length) return;
        a.forEach(function (x) { x.n = 0; });
        function list() {
          var b = sel ? a.filter(function (x) { return sel.indexOf(x) >= 0; }) : a, some = sel || st.more.map ? b : b.slice(0, SHOW), off = a.filter(function (x) { return x.off; }).length;
          $('#vw-mh', view).innerHTML = sel ? esc(together(sel)) + '. <button class="pt-linkbtn" id="vw-all" type="button">Show all</button>' : esc(many(a.length, 'open load')) + (off ? '. ' + off + ' not on the map' : '');
          $('#vw-list', view).innerHTML = some.map(function (x) {
            var f = flags(x.l).concat(older(x.l, r.answered) ? [OLDER] : []), n = then_(x.l, x.r);
            return '<li><a href="' + href(x.l) + '" data-i="' + a.indexOf(x) + '"><i class="vw-no_"' + (x.n ? '' : ' data-off') + '>' + (x.n || '') + '</i><span class="vw-lt"><b>' + esc(L.lane(x.l) || 'Cities not set yet') + '</b><span class="vw-m">' + esc([x.l.id, po(x.l)].filter(Boolean).join(', ')) + '</span>' + f.map(function (t) { return '<span class="vw-m lp-flag">' + times(t) + '</span>'; }).join('') + '<span class="vw-s">' + times(where(x.l, x.r)) + '</span>' + (n ? '<span class="vw-m">' + times(n) + '</span>' : '') + '</span></a></li>';
          }).join('') + (some.length < b.length ? '<li class="vw-rest"><button class="pt-linkbtn" id="vw-rest" type="button">Show all ' + b.length + '</button></li>' : '');
          on('#vw-all', 'click', function () { sel = null; list(); light(null); $('#vw-list a', view).focus({ preventScroll: true }); }); on('#vw-rest', 'click', function () { st.more.map = true; list(); var n = $$('#vw-list a', view)[SHOW]; if (n) n.focus(); });
        }
        var box = $('#vw-map', view), light = function () {};
        list();
        Promise.all([need(o.map, 'EFGMapData'), need('assets/load-track-data.js?v=1', 'EFGTrackData').catch(function () { return null; }), document.fonts && document.fonts.load ? document.fonts.load('700 14px Overpass').catch(function () {}) : 0]).then(function (g) {
          if (!live()) return; var n = 0, m = g[0], G = g[1] ? T.roads(g[1]) : null;
          a.forEach(function (x) { x.at = spot(m, x.r); if (x.at) x.n = ++n; else x.off = true; }); list();
          if (!n) { $('.vw-mb', view).hidden = true; return; }
          light = draw(box, a, m, G, g[1], live, function (group) { sel = group; list(); var f = $('#vw-list a', view); if (f) f.focus({ preventScroll: true }); });
          $('#vw-cap', view).innerHTML = 'A number stands where the load was last reported, or at its stop. ' + (G ? 'Lines are the usual highway route.' : '') + ' <span>Map: Natural Earth, GeoNames.</span>';
        }).catch(function () { if (live()) { $('.vw-mb', view).hidden = true; $('.vw-mp', view).setAttribute('data-flat', ''); } });
        var ul = $('#vw-list', view); function hot(e) { var x = e.target.closest('a[data-i]'); light(x ? a[+x.getAttribute('data-i')] : null); }
        ul.addEventListener('mouseover', hot); ul.addEventListener('focusin', hot); ul.addEventListener('mouseleave', function () { light(null); }); ul.addEventListener('focusout', function () { light(null); });
      });
    }
    /* Loads that share a mark: near each other, not always in one town. */
    function together(a) {
      var c = uniq(a.map(function (x) { return x.at.town; })), n = a.filter(function (x) { return x.at.near; }).length;
      return many(a.length, 'load') + (c.length > 2 ? ' close to each other' : (n ? n === a.length ? ' last reported near ' : ' in or near ' : ' in ') + c.join(' and '));
    }
    /* The picture. a: [{l, r, at, n}]. pickGroup: several loads at one place were pressed. -> light(x): one load stands out */
    function draw(box, a, m, G, d, live, pickGroup) {
      var on_ = a.filter(function (x) { return x.at; }), land = main(m.land), ends = [], S = null, was = '', lit = null, due_ = on_.slice(0, ROUTES);
      on_.forEach(function (x) { x.pts = x.r.stops.map(function (s) { return /^(AK|HI)$/.test(s.state) ? null : T.point(m, s); }).filter(Boolean); ends.push([x.at.x, x.at.y]); if (on_.length <= 60) x.pts.forEach(function (p) { ends.push([p.x, p.y]); }); });
      function legs(x) { if (!x.legs) { try { x.legs = G && x.pts.length === x.r.stops.length ? T.trip(x.l, x.r, m, G) : { legs: [] }; if (x.legs.straight) x.legs = { legs: [] }; } catch (e) { x.legs = { legs: [] }; } } return x.legs.legs; }
      function paint() {
        var W = Math.round(box.clientWidth), small = W < 560, H = Math.round(small ? W * .82 : Math.max(440, Math.min(W * .68, 640))), pad = small ? 30 : 60; if (!W || W + 'x' + H === was) return; was = W + 'x' + H;
        var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; ends.forEach(function (p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
        var s = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1), (H - 2 * pad) / Math.max(y1 - y0, 1), W / 900), ox = W / 2 - (x0 + x1) / 2 * s, oy = H / 2 - (y0 + y1) / 2 * s; S = { s: s, ox: ox, oy: oy };
        var t = 'transform="translate(' + f1(ox) + ' ' + f1(oy) + ') scale(' + s.toFixed(4) + ')"', two = 'transform="translate(' + f1(ox) + ' ' + f1(oy) + ') scale(' + (s / 2).toFixed(4) + ')"', h = '<rect class="lt-sea" width="' + W + '" height="' + H + '"/>';
        if (d) h += '<g ' + two + '><path class="lt-by" d="' + d.land + '"/><path class="lt-prov" d="' + d.prov + '"/><path class="lt-sea" d="' + d.lakes + '"/></g>';
        h += '<g ' + t + '><path class="lt-us" d="' + land + '"/>' + (d ? '' : '<path class="lt-lines" d="' + m.lines + '"/>') + '</g>' + (d ? '<g ' + two + '><path class="lt-sea" d="' + d.inland + '"/></g><g ' + t + '><path class="lt-lines" d="' + m.lines + '"/></g>' : '');
        /* loads that stand on the same spot share one mark */
        var R = small ? 12 : 14, groups = [], taken = []; on_.forEach(function (x) { var X = x.at.x * s + ox, Y = x.at.y * s + oy, g = groups.filter(function (q) { return Math.hypot(q.x - X, q.y - Y) < 2 * R + 3; })[0]; if (g) g.a.push(x); else groups.push({ x: X, y: Y, a: [x] }); });
        groups.forEach(function (g) { g.t = g.a.length === 1 ? String(g.a[0].n) : g.a.length < 3 ? g.a.map(function (x) { return x.n; }).join(', ') : g.a.length + ' loads'; g.w = Math.max(R, g.t.length * 4.1 + 7); taken.push([g.x - g.w, g.y - R, g.x + g.w, g.y + R]); });
        function free(b, air) { return b[0] > 4 && b[2] < W - 4 && b[1] > 4 && b[3] < H - 4 && !taken.some(function (o) { return b[0] < o[2] + air && o[0] < b[2] + air && b[1] < o[3] + air && o[1] < b[3] + air; }); }
        var names = '', dots = '', px = small ? 12.5 : 14;
        function name(x, y, gap, t, cls) { var w = t.length * px * .56, h_ = px * 1.2; return [[gap, -h_ / 2], [-gap - w, -h_ / 2], [-w / 2, -gap * .9 - h_], [-w / 2, gap * .9]].some(function (c) { var b = [x + c[0], y + c[1], x + c[0] + w, y + c[1] + h_]; if (!free(b, 3)) return false; taken.push(b); names += '<text class="' + cls + '" x="' + f1(b[0]) + '" y="' + f1(b[1] + px * .95) + '" font-size="' + px + '">' + esc(t) + '</text>'; return true; }); }
        var spots = []; if (on_.length <= 25) on_.forEach(function (x) { x.pts.forEach(function (p, i) { var X = p.x * s + ox, Y = p.y * s + oy; if (Math.hypot(x.at.x - p.x, x.at.y - p.y) * s < 6) return; dots += '<circle class="vw-dot" data-l="' + x.n + '" cx="' + f1(X) + '" cy="' + f1(Y) + '" r="4.5"/>'; if (spots.some(function (q) { return q.p.x === p.x && q.p.y === p.y; })) return; var own = [X - 5, Y - 5, X + 5, Y + 5]; spots.push({ p: p, X: X, Y: Y, t: city(x.r.stops[i]), on: !free(own, 0) }); taken.push(own); }); });
        if (groups.length <= 40) groups.forEach(function (g) { var c = uniq(g.a.map(function (x) { return x.at.town; })); if (c.length === 1) name(g.x, g.y, g.w + 6, c[0], 'lt-n1'); });
        spots.forEach(function (q) { if (!q.on) name(q.X, q.Y, 9, q.t, 'lt-n2'); });
        if (d) Object.keys(d.states).forEach(function (c) { var q = d.states[c], X = q[1] * 5 * s + ox, Y = q[2] * 5 * s + oy, z = small ? 9.5 : 11, t_ = (s < .45 ? c : q[0]).toUpperCase(), w = t_.length * z * .4, b = [X - w, Y - z / 2, X + w, Y + z / 2]; if (free(b, 8)) { taken.push(b); names += '<text class="lt-st" x="' + f1(X) + '" y="' + f1(Y + z * .36) + '" font-size="' + z + '" text-anchor="middle">' + esc(t_) + '</text>'; } });
        h += '<g class="vw-ways_"></g>' + dots + '<g class="lt-nm">' + names + '</g>' + groups.map(function (g, i) {
          var one = g.a.length === 1, x = g.a[0], in_ = '<rect x="' + f1(g.x - g.w) + '" y="' + f1(g.y - R) + '" width="' + f1(2 * g.w) + '" height="' + 2 * R + '" rx="' + R + '"/><text x="' + f1(g.x) + '" y="' + f1(g.y + 4.8) + '" font-size="13.5" text-anchor="middle">' + g.t + '</text>', cls = 'class="vw-pin" data-l=" ' + g.a.map(function (y) { return y.n; }).join(' ') + ' "' + (g.a.some(function (y) { return rolling(y.r); }) ? ' data-on' : '');
          return one ? '<a ' + cls + ' href="' + href(x.l) + '" aria-label="' + esc('Load ' + x.l.id + ', ' + where(x.l, x.r)) + '">' + in_ + '</a>' : '<g ' + cls + ' role="button" tabindex="0" data-g="' + i + '" aria-label="' + esc(together(g.a) + '. Show them in the list') + '">' + in_ + '</g>';
        }).join('');
        box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="group" aria-label="' + esc('Map with ' + many(on_.length, 'open load')) + '">' + h + '</svg>';
        $$('[data-g]', box).forEach(function (n) { function go() { pickGroup(groups[+n.getAttribute('data-g')].a); } n.addEventListener('click', go); n.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
        $$('.vw-pin', box).forEach(function (n) { function hot() { var w = n.getAttribute('data-l').trim().split(' '); light(w.length === 1 ? on_[+w[0] - 1] : null); } n.addEventListener('mouseenter', hot); n.addEventListener('focus', hot); n.addEventListener('mouseleave', function () { light(null); }); n.addEventListener('blur', function () { light(null); }); });
        due_.forEach(function (x) { if (x.legs) line(x); }); if (lit) light(lit);
      }
      function line(x) {      // the way of one load into the picture that stands there now
        var g = $('.vw-ways_', box), h = ''; if (!g || !S || $('path[data-l="' + x.n + '"]', g)) return;
        legs(x).forEach(function (w) { var o_ = '', lx = -1e9, ly = -1e9; w.p.forEach(function (q, i) { var X = q[0] * S.s + S.ox, Y = q[1] * S.s + S.oy; if (i && i < w.p.length - 1 && Math.hypot(X - lx, Y - ly) < 2.5) return; o_ += (o_ ? 'L' : 'M') + f1(X) + ' ' + f1(Y); lx = X; ly = Y; }); if (o_) h += '<path class="vw-way" data-l="' + x.n + '"' + (w.gone ? ' data-gone' : '') + ' d="' + o_ + '"/>'; });
        if (h) { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.innerHTML = h; while (s.firstChild) g.appendChild(s.firstChild); }
      }
      function light(x) {
        lit = x; var v = $('svg', box); if (!v) return; if (x && x.at) line(x); v.toggleAttribute('data-dim', !!(x && x.at));
        $$('[data-l]', v).forEach(function (n) { n.toggleAttribute('data-hot', !!x && (' ' + n.getAttribute('data-l').trim() + ' ').indexOf(' ' + x.n + ' ') >= 0); });
      }
      paint();
      /* a few ways at a time, so the page never stands still */
      (function some(i) { if (!live() || i >= due_.length) return; var t0 = Date.now(); while (i < due_.length && Date.now() - t0 < 12) line(due_[i++]); setTimeout(function () { some(i); }, 16); })(0);
      if (window.ResizeObserver) { var ro = new ResizeObserver(function () { if (!live()) { ro.disconnect(); return; } paint(); }); ro.observe(box); }
      return light;
    }

    /* ---------------------------------------------------------------- the lanes */
    function lanes() {
      read('lanes', 'Your lanes', 'lanes', function (r, live) {
        view.setAttribute('aria-busy', 'true');
        Promise.all([o.source.past ? o.source.past().catch(function () { return []; }) : [], r.linked === false ? null : Promise.resolve().then(o.source.quotes).catch(function () { return null; })]).then(function (g) {
          if (!live()) return; view.removeAttribute('aria-busy');
          var q = g[1] && g[1].on === true ? (g[1].quotes || []).concat(g[1].mail_history === true ? g[1].mailed || [] : []).map(function (x) { return x.made_on ? x : Object.assign({}, x, { made_on: x.sent_on || '', mail: true }); }) : [], seen = {}, loads = r.loads.concat(g[0]).filter(function (l) { var k = key(l); if (seen[k]) return false; return seen[k] = true; });
          var all = lanesOf(loads, q), shown = 25, find = all.length > 8, had = holds();
          view.innerHTML = head('Your lanes', '<p class="ap-as">' + many(all.length, 'lane') + ' from the loads and quotes in this portal</p>') + bar('lanes') + behind(r) + '<section class="ap-p">' + (find ? '<div class="ap-find msgf"><div class="fld"><label for="vw-lf">Find a town, a trailer or freight</label><input id="vw-lf" type="search" autocomplete="off" spellcheck="false" maxlength="60" value="' + esc(st.find) + '"></div></div>' : '') + '<p class="pt-sr" id="vw-lc" role="status"></p><div id="vw-ll"></div></section>';
          bind(); if (had) back(); if (!find) st.find = '';
          function row(x, i) {
            var n = x.loads.length, l = n && x.loads[0].l, facts = [x.trailers.slice(0, 3).join(' or ')].concat(x.freight.slice(0, 3)).filter(Boolean).join(', '), side = [x.rhythm, x.both ? 'You ship the other way too' : ''].filter(Boolean);
            return '<li><div class="vw-la"><h3>' + esc(x.from) + ' <i>to</i> ' + esc(x.to) + '</h3>' + (facts ? '<p class="vw-m">' + esc(facts) + '</p>' : '') + (side.length ? '<p class="vw-m">' + esc(side.join('. ')) + '</p>' : '') + '</div>' +
              '<p class="vw-lb"><b>' + (n ? many(n, 'load') : 'Quoted') + '</b><span class="vw-m">' + (n ? x.next ? 'Next pickup ' + L.fdate(x.next) : x.was ? 'Last pickup ' + L.fdate(x.was) : '' : x.quoted ? L.fdate(x.quoted) : '') + '</span></p>' +
              '<p class="vw-lg"><button class="pt-linkbtn" type="button" data-go="' + i + '">New request<span class="pt-sr">, ' + esc(x.from + ' to ' + x.to) + '</span></button>' + (l ? '<button class="pt-linkbtn" type="button" data-back="' + i + '">Back the other way<span class="pt-sr">, ' + esc(x.to + ' to ' + x.from) + '</span></button>' : '') + '</p></li>';
          }
          function paint() {
            var w = trim(st.find).toLowerCase().split(/[\s,]+/).filter(Boolean), a = all.filter(function (x) { var t = [x.from, x.to].concat(x.trailers, x.freight).join(' ').toLowerCase(); return w.every(function (y) { return t.indexOf(y) >= 0; }); }), some = a.slice(0, shown);
            $('#vw-lc', view).textContent = many(a.length, 'lane') + (w.length ? ' found' : '');
            $('#vw-ll', view).innerHTML = a.length ? '<p class="vw-m vw-hint">A new request takes the towns, the trailer and what we have on the freight from the last one. You pick the day.</p><ul class="vw-lanes">' + some.map(function (x) { return row(x, all.indexOf(x)); }).join('') + '</ul>' + (some.length < a.length ? '<button class="pt-linkbtn" id="vw-lm" type="button">Show all ' + a.length + ' lanes</button>' : '') : '<p class="vw-none">' + (all.length ? 'No lane matches. Try one town.' : 'Your lanes show here after the first load or quote.') + '</p>';
            on('#vw-lm', 'click', function () { var at = shown; shown = 1e9; paint(); var n = $$('.vw-lanes [data-go]', view)[at]; if (n) n.focus(); });
          }
          $('#vw-ll', view).addEventListener('click', function (e) { var b = e.target.closest('[data-go],[data-back]'), back, x; if (!b) return; back = b.hasAttribute('data-back'); x = all[+b.getAttribute(back ? 'data-back' : 'data-go')]; if (x.loads.length) o.carry.load(x.loads[0].l, back); else o.carry.quote(x.quotes[0]); });
          on('#vw-lf', 'input', function (e) { st.find = e.target.value; paint(); });
          paint();
        });
      });
    }

    /* ---------------------------------------------------------------- one status note for every open load */
    function update() {
      read('update', 'Status note', '', function (r) {
        var back = L.today(-3), a = sorted(r.loads.filter(function (l) { return open(l) || stage(l) === 'delivered' && (events(l).pop() || {}).day >= back; })), G = [['On the road', a.filter(function (x) { return !x.r.over && rolling(x.r) && !docked(x.r) && !(x.r.there && x.r.there.kind === 'delivery'); })], ['At the delivery', a.filter(function (x) { return !x.r.over && x.r.there && x.r.there.kind === 'delivery'; })], ['At the pickup', a.filter(function (x) { return !x.r.over && docked(x.r); })], ['Picks up next', a.filter(function (x) { return !x.r.over && !rolling(x.r); })], ['Delivered in the last few days', a.filter(function (x) { return x.r.over; })]].filter(function (g) { return g[1].length; }), when = r.answered ? 'Load status, as of ' + L.at(r.as_of || new Date().toISOString()) : 'Load status. The latest was not available on ' + L.at(new Date().toISOString()) + ', so this may be behind';
        view.innerHTML = '<p class="pt-back"><a href="#/loads">All loads</a></p>' + head('Status note', asof(r)) + behind(r) + (a.length ? '<div class="vw-up"><section class="ap-p vw-who" aria-label="Loads in the note">' + G.map(function (g, i) { return '<fieldset><legend>' + g[0] + '</legend>' + (g[1].length > 1 ? '<button class="pt-linkbtn" type="button" data-all="' + i + '"></button>' : '') + g[1].map(function (x) { return '<label class="vw-ck"><input type="checkbox" data-i="' + a.indexOf(x) + '"' + (st.off[key(x.l)] ? '' : ' checked') + '><span><b>' + esc(x.l.id) + '</b> ' + esc(L.lane(x.l)) + (po(x.l) ? ', <span' + (po(x.l).length < 25 ? ' class="nb"' : '') + '>' + esc(po(x.l)) + '</span>' : '') + '</span></label>'; }).join('') + '</fieldset>'; }).join('') + '</section>' +
          '<section class="ap-p vw-note" aria-label="The note"><p class="vw-na"><button class="btn" id="vw-copy" type="button">Copy the note</button><a class="btn line" id="vw-mail" href="#">Open in your email</a></p><p class="lp-src" id="vw-us" role="status"></p><div class="vw-paper" id="vw-paper" tabindex="0" role="region" aria-label="The note as it will look"></div></section></div>' : '<section class="ap-p"><p>No load is open right now, so there is nothing to put in a note.</p></section>');
        bind(); if (!a.length) return; var text = '', html = '', long = false;
        function groups() { return G.map(function (g) { return [g[0], g[1].filter(function (x) { return !st.off[key(x.l)]; }).map(function (x) { return x.l; })]; }).filter(function (g) { return g[1].length; }); }
        function paint() {
          var g = groups(), n = g.reduce(function (s, x) { return s + x[1].length; }, 0); text = noteText(g, when, r.answered); html = noteTable(g, when, r.answered); $('#vw-paper', view).innerHTML = n ? html : '<p class="vw-none">Tick a load to put it in the note.</p>'; $('#vw-us', view).textContent = ''; $('#vw-copy', view).disabled = !n;
          var to = 'mailto:?subject=' + encodeURIComponent('Load status, ' + L.fdate(L.today())), url = to + '&body=' + encodeURIComponent(text.replace(/\n/g, '\r\n')), m = $('#vw-mail', view); long = url.length > 1900; m.hidden = !n; m.href = long ? to : url;      // some email programs cut a long one short: then the note is copied, and the email opens empty
          $$('[data-all]', view).forEach(function (b) { b.textContent = G[+b.getAttribute('data-all')][1].every(function (x) { return !st.off[key(x.l)]; }) ? 'Leave all out' : 'Put all in'; });
        }
        $('.vw-who', view).addEventListener('change', function (e) { var i = e.target.getAttribute('data-i'); if (i == null) return; if (e.target.checked) delete st.off[key(a[+i].l)]; else st.off[key(a[+i].l)] = 1; paint(); });
        $$('[data-all]', view).forEach(function (b) { b.addEventListener('click', function () { var g = G[+b.getAttribute('data-all')][1], out = g.every(function (x) { return !st.off[key(x.l)]; }); g.forEach(function (x) { if (out) st.off[key(x.l)] = 1; else delete st.off[key(x.l)]; $('input[data-i="' + a.indexOf(x) + '"]', view).checked = !out; }); paint(); }); });
        on('#vw-copy', 'click', function () { copy(text, html).then(function (ok) { var n = $('#vw-us', view); if (n) n.textContent = ok === 'both' ? 'Copied. Paste it in an email or a spreadsheet.' : ok ? 'Copied as plain lines. Paste it in an email.' : 'Your browser did not allow the copy. Select the note below and copy it.'; }); });
        on('#vw-mail', 'click', function () { if (long) copy(text, html).then(function (ok) { var n = $('#vw-us', view); if (n) n.textContent = ok ? 'The note is copied. Paste it in the email that opens.' : 'The note is too long to go along by itself. Select it below and copy it into the email.'; }); });
        paint();
      });
    }
    /* The table for an email program, the lines for everything else. */
    function copy(text, html) {
      function old() {      // select a copy of the table and copy that: it carries both
        var d = document.createElement('div'), s = window.getSelection(), g = document.createRange(), ok = false; d.innerHTML = html; d.style.cssText = 'position:fixed;left:-9999px;top:0;background:#fff'; document.body.appendChild(d); g.selectNodeContents(d); s.removeAllRanges(); s.addRange(g);
        try { ok = document.execCommand('copy'); } catch (e) { /* said on the page */ } s.removeAllRanges(); document.body.removeChild(d); return ok ? 'both' : false;
      }
      try { if (navigator.clipboard && navigator.clipboard.write && window.ClipboardItem) return navigator.clipboard.write([new window.ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]).then(function () { return 'both'; }, old); } catch (e) { /* the old way */ }
      return Promise.resolve(old());
    }

    /* ---------------------------------------------------------------- the wall screen */
    function wall() {
      var live = o.now(), data = null, page = 0, pages = 1, held = false, turnT, readT, clockT, awake = null, quietT, failed = false;
      o.mount('<div class="vw-wall" id="vw-wall"><header><h2 data-focus tabindex="-1">' + (trim(o.company && o.company()) ? esc(trim(o.company())) + '<span>Open loads</span>' : 'Open loads') + '</h2><p class="vw-wn" id="vw-wn"></p><p class="vw-wc"><b id="vw-wt"></b><span id="vw-wd"></span></p></header><div class="vw-wb" id="vw-wb"><p class="vw-ww">Getting your loads.</p></div><footer><p id="vw-wa"></p><p class="vw-wp" id="vw-wp"></p><p class="vw-wx"><button type="button" id="vw-hold" aria-pressed="false">Pause</button><button type="button" id="vw-full">Full screen</button><a href="#/loads">Close</a></p></footer></div>', 'wall', 'Wall screen');
      document.body.classList.add('vw-on'); var under = [], up; for (up = view; up && up !== document.body; up = up.parentElement) [].forEach.call(up.parentElement.children, function (n) { if (n !== up && !n.inert && !/^(SCRIPT|STYLE|LINK)$/.test(n.tagName) && !n.matches('[aria-live],[role=status]')) { n.inert = true; under.push(n); } });      // nothing behind the screen takes the keyboard
      var box = $('#vw-wall', view), b = $('#vw-wb', view);
      if (!document.documentElement.requestFullscreen) $('#vw-full', view).hidden = true;
      function tick() { var d = new Date(), z = { timeZone: 'America/Chicago' }; $('#vw-wt', view).textContent = d.toLocaleTimeString('en-US', { timeZone: z.timeZone, hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ') + ' CT'; $('#vw-wd', view).textContent = d.toLocaleDateString('en-US', { timeZone: z.timeZone, weekday: 'long', month: 'long', day: 'numeric' }); }
      function row(x) {
        var today = L.today(), t = events(x.l).filter(function (e) { return e.day === today && e.s.status !== 'done' && !e.past; })[0], f = flags(x.l).concat(older(x.l, data.heard) ? [OLDER] : []), n = then_(x.l, x.r);
        return '<li' + (t ? ' data-today' : '') + '><span class="vw-w1"><b>' + esc(po(x.l) || x.l.id) + '</b>' + (po(x.l) ? '<small>' + esc(x.l.id) + '</small>' : '') + '</span><span class="vw-w2"><b>' + esc(city(x.l.origin) || 'Pickup not set yet') + '</b><small>to ' + esc(city(x.l.dest) || 'delivery not set yet') + '</small></span><span class="vw-w3">' + esc(stage(x.l) === 'unpicked' ? 'Not picked up yet' : L.stageName(stage(x.l))) + '</span><span class="vw-w4"><b>' + times(f[0] || where(x.l, x.r)) + '</b>' + (f[0] ? '<small>' + times(where(x.l, x.r)) + '</small>' : n ? '<small>' + times(n) + '</small>' : '') + '</span></li>';
      }
      function paint() {
        if (!live() || !data) return; var a = data.a, h = b.clientHeight, one, fit, today = L.today(), n = { pickup: 0, delivery: 0 };
        if (!a.length) { b.innerHTML = '<p class="vw-ww">No load is open right now.</p>'; $('#vw-wn', view).textContent = ''; $('#vw-wp', view).textContent = ''; pages = 1; return; }
        data.all.forEach(function (l) { events(l).forEach(function (e) { if (e.day === today) n[e.s.kind]++; }); });
        $('#vw-wn', view).innerHTML = '<span><b>' + a.length + '</b> open</span><span><b>' + n.pickup + '</b> ' + (n.pickup === 1 ? 'pickup' : 'pickups') + ' today</span><span><b>' + n.delivery + '</b> ' + (n.delivery === 1 ? 'delivery' : 'deliveries') + ' today</span>';
        b.innerHTML = '<ul>' + a.slice(0, 1).map(row).join('') + '</ul>'; one = Math.max(60, $('li', b).offsetHeight); fit = Math.min(a.length, Math.max(1, Math.floor(h / one) + 3));
        for (;; fit--) { pages = Math.ceil(a.length / fit); if (page >= pages) page = 0; b.innerHTML = '<ul>' + a.slice(page * fit, page * fit + fit).map(row).join('') + '</ul>'; if (fit === 1 || b.firstChild.offsetHeight <= h + 1) break; }      // a row with a long line is taller: then one less
        $('#vw-wp', view).textContent = pages > 1 ? 'Page ' + (page + 1) + ' of ' + pages : ''; $('#vw-hold', view).hidden = pages < 2;
        $('#vw-wa', view).textContent = (!data.heard ? 'We could not get the latest, so this may be behind' : (failed ? 'We could not get the latest. These are the loads as of ' : 'As of ') + L.at(data.as_of)) + '. All times Central.';
      }
      function get(first) {
        clearTimeout(readT); if (!live()) return; if (document.hidden && !first) { readT = setTimeout(get, 3e5); return; }
        if (!first) o.source.again(true);
        o.source.loads().catch(function () { return { loads: [], answered: false }; }).then(function (r) {
          if (!live()) return; failed = !r.answered; if (r.answered || !data) { if (!r.answered && !r.loads.length) { b.innerHTML = '<p class="vw-ww">We can\u2019t show your loads right now. This screen tries again by itself.</p>'; } else data = { heard: r.answered, all: r.loads, a: sorted(r.loads.filter(open)), as_of: r.as_of || new Date().toISOString() }; } paint(); readT = setTimeout(get, failed ? 6e4 : 3e5);
        });
      }
      function keep() { try { if (navigator.wakeLock && !document.hidden) navigator.wakeLock.request('screen').then(function (w) { if (live()) awake = w; else w.release(); }, function () {}); } catch (e) { /* the screen may go dark by itself */ } }
      function quiet() { box.removeAttribute('data-quiet'); clearTimeout(quietT); quietT = setTimeout(function () { if (live() && !box.contains(document.activeElement.closest('footer'))) box.setAttribute('data-quiet', ''); }, 5000); }
      function onKey(e) { if (e.key === 'Escape' && !document.fullscreenElement) location.hash = '#/loads'; else quiet(); }
      function onSee() { if (!document.hidden) { keep(); get(); } } function onFull() { $('#vw-full', view).textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; page = 0; paint(); } function onSize() { page = 0; paint(); }
      document.addEventListener('keydown', onKey); document.addEventListener('visibilitychange', onSee); document.addEventListener('fullscreenchange', onFull); window.addEventListener('resize', onSize); box.addEventListener('mousemove', quiet); box.addEventListener('focusin', quiet);
      on('#vw-hold', 'click', function () { held = !held; this.setAttribute('aria-pressed', held ? 'true' : 'false'); this.textContent = held ? 'Go on' : 'Pause'; });
      on('#vw-full', 'click', function () { var p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(function () {}); });
      turnT = setInterval(function () { if (!held && pages > 1 && !document.hidden) { page = (page + 1) % pages; paint(); } }, 12000); clockT = setInterval(tick, 5000); tick(); keep(); quiet(); get(true);
      stopNow = function () {
        clearInterval(turnT); clearInterval(clockT); clearTimeout(readT); clearTimeout(quietT); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onSee); document.removeEventListener('fullscreenchange', onFull); window.removeEventListener('resize', onSize); document.body.classList.remove('vw-on'); under.forEach(function (n) { n.inert = false; });
        if (awake) awake.release().catch(function () {}); if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      };
    }

    return { screens: { week: week, map: map, lanes: lanes, update: update, wall: wall }, bar: bar, more: more, leave: function () { if (stopNow) { var f = stopNow; stopNow = null; f(); } }, forget: function () { st = { kind: 'all', place: '', find: '', off: {}, more: {} }; if (stopNow) { var f = stopNow; stopNow = null; f(); } } };
  }

  window.EFGViews = { make: make, events: events, lanes: lanesOf, noteText: noteText, noteTable: noteTable, weekFile: weekFile, sorted: sorted, where: where, monday: monday };
})();
