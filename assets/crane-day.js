// Crane day planner. The sums are plain functions on whole minutes since midnight; tools/test-crane-day.js calls them without a browser.
// Nothing typed here is sent anywhere. It is kept in this browser (localStorage) until Clear.
(function (root) {
  'use strict';
  var DAY = 1440;

  /* ---- the sums ---- */
  function clock(m) { var h = Math.floor(m / 60) % 24, n = m % 60; return (h % 12 || 12) + ':' + (n < 10 ? '0' : '') + n + (h < 12 ? ' AM' : ' PM'); }
  function mins(s) { var m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; }
  function whole(s) { s = String(s == null ? '' : s).trim(); return /^\d{1,4}$/.test(s) ? +s : null; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function label(t, i) { return (t.name || '').trim() || 'Truck ' + (i + 1); }

  /* ---- from where to where. All of it is optional ---- */
  function tidy(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function lane(from, to) { from = tidy(from); to = tidy(to); return [from && 'Pickup: ' + from + '.', to && 'Delivery: ' + to + '.'].filter(Boolean).join(' '); }
  // where a truck goes, one line each: the address, the town when the address does not have it already, the pin
  function spot(address, city, pin) {
    address = String(address || '').trim(); city = tidy(city); var has = tidy(address).toLowerCase().indexOf(city.replace(/ \d{5}$/, '').toLowerCase()) >= 0;
    return [address, city && !has ? city : '', pin ? 'Entrance pin ' + pin : ''].filter(Boolean).join('\n');
  }

  // d: first, perPick, between, early, trucks [{name, load, picks, from, other}]; may be null: open, close, breakStart, breakEnd, hold
  function plan(d) {
    var bs = d.breakStart, be = d.breakEnd, brk = bs != null && be != null && be > bs, rows = [], t = d.first, i;
    for (i = 0; i < d.trucks.length; i++) {
      var k = d.trucks[i], name = label(k, i), start = brk && t >= bs && t < be ? be : t, end = start + k.picks * d.perPick;
      if (brk && start < bs && end > bs) end += be - bs;
      if (end >= DAY) return { error: name + ' would not be clear before midnight. A plan has to fit in one day. Move the last trucks to another day.' };
      if (start - d.early < 0) return { error: name + ' would have to be there before midnight, the day before. A plan has to fit in one day. Start later or bring the truck in less early.' };
      rows.push({ name: name, load: (k.load || '').trim(), picks: k.picks, id: k.id, from: tidy(k.from), other: !!k.other, arrive: start - d.early, start: start, clear: end });
      t = end + d.between;
    }
    return { rows: rows, gaps: gaps(rows, brk ? bs : null, be), flags: flags(d, rows), moved: brk && rows.length && rows[0].start !== d.first };
  }
  // time between one truck clear and the next one starting, with the break taken out
  function gaps(rows, bs, be) {
    var out = [];
    for (var i = 1; i < rows.length; i++) {
      var a = rows[i - 1].clear, b = rows[i].start, m = b - a;
      if (bs != null) m -= Math.max(0, Math.min(b, be) - Math.max(a, bs));
      if (m > 0) out.push(m);
    }
    return out;
  }
  // trucks that are on site and not yet unloading, at the minute each truck arrives
  function waiting(rows) {
    return rows.map(function (r) { return { at: r.arrive, who: rows.filter(function (x) { return x.arrive <= r.arrive && x.start > r.arrive; }).map(function (x) { return x.name; }) }; });
  }
  function flags(d, rows) {
    var out = [], names = function (a) { return list(a.map(function (r) { return r.name; })); };
    if (d.open != null) {
      var soon = rows.filter(function (r) { return r.arrive < d.open; });
      if (soon.length) out.push(soon.length === 1 ? soon[0].name + ' is there at ' + clock(soon[0].arrive) + ', before the site opens at ' + clock(d.open) + '.' : many(soon.length, 'truck') + ' are there before the site opens at ' + clock(d.open) + ': ' + names(soon) + '.');
    }
    if (d.close != null) {
      var late = rows.filter(function (r) { return r.clear > d.close; });
      if (late.length) out.push(late.length === 1 ? late[0].name + ' is clear at ' + clock(late[0].clear) + ', after the site closes at ' + clock(d.close) + '.' : many(late.length, 'truck') + ' are clear after the site closes at ' + clock(d.close) + ': ' + names(late) + '.');
    }
    if (d.hold != null) {
      var over = waiting(rows).filter(function (w) { return w.who.length > d.hold; });
      if (over.length) {
        var top = over.reduce(function (a, b) { return b.who.length > a.who.length ? b : a; });
        out.push('At ' + clock(top.at) + ', ' + many(top.who.length, 'truck is', 'trucks are') + ' waiting (' + list(top.who) + ') and the site has room for ' + d.hold + '.' + (over.length > 1 ? ' The site is over its room at ' + over.length + ' arrivals in all.' : ''));
      }
    }
    return out;
  }
  function idle(g) {
    if (!g.length) return '';
    var sum = g.reduce(function (a, b) { return a + b; }, 0);
    return 'Between trucks the crane is idle ' + many(sum, 'minute') + (g.length > 1 ? ' in all, over ' + g.length + ' gaps.' : ', in one gap.');
  }

  // 42°57'48"N 85°40'5"W, the way a map prints it, as two plain numbers. Anything else comes back untouched.
  function dms(s) {
    var one = '(\\d{1,3})\\s*°\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*\'(?:\\s*(\\d{1,2}(?:\\.\\d+)?)\\s*")?\\s*';
    var m = new RegExp('^' + one + '([NS])[\\s,;]*' + one + '([EW])$', 'i').exec(s.replace(/[\u2032\u2018\u2019]/g, "'").replace(/[\u2033\u201c\u201d]|''/g, '"'));
    if (!m || [m[2], m[3], m[6], m[7]].some(function (n) { return +(n || 0) >= 60; })) return s;
    var num = function (i) { return (+m[i] + m[i + 1] / 60 + (m[i + 2] || 0) / 3600).toFixed(6) + m[i + 3]; };
    return num(1) + ', ' + num(5);
  }
  // "42.9634, -85.6681", also in brackets, with degree signs and N S E W. Latitude first.
  function pin(s) {
    s = String(s || '').trim(); if (!s) return null;
    s = s.replace(/^\((.*)\)$|^\[(.*)\]$/, function (x, a, b) { return a == null ? b : a; }).trim();
    s = dms(s);
    var m = /^([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([NS])?\s*[,;\s]\s*([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([EW])?$/i.exec(s.replace(/[\u2212\u2013]/g, '-'));
    if (!m) return { error: 'Type two plain numbers with a comma between them, latitude first. Like 12.3456, -65.4321.' };
    var a = +m[1], b = +m[3];
    if (m[2]) a = Math.abs(a) * (/s/i.test(m[2]) ? -1 : 1);
    if (m[4]) b = Math.abs(b) * (/w/i.test(m[4]) ? -1 : 1);
    if (Math.abs(a) > 90) return { error: 'Latitude comes first and runs from -90 to 90.' };
    if (Math.abs(b) > 180) return { error: 'Longitude comes second and runs from -180 to 180.' };
    a = +a.toFixed(6); b = +b.toFixed(6);
    return { lat: a, lon: b, text: a + ', ' + b, url: 'https://www.google.com/maps/search/?api=1&query=' + a + '%2C' + b, note: b > 0 ? 'This pin is east of zero longitude. For most US sites the second number starts with a minus.' : '' };
  }

  // 'YYYY-MM-DD' for a real day from 2000 to 2099, else ''. A date box can hand over a year of 5 or 6 digits, or 0002 while a year is being typed.
  function day(s) { var m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(s || ''), d = m && new Date(+m[1], m[2] - 1, +m[3]); return d && d.getMonth() === m[2] - 1 && d.getDate() === +m[3] ? s : ''; }

  /* ---- the calendar file: floating local times, no time zone ---- */
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, ' '); }
  function bytes(c) { var n = c.codePointAt(0); return n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4; }
  function fold(line) {   // no line over 75 bytes, and no letter cut in half
    var out = '', n = 0;
    Array.from(line).forEach(function (c) { var b = bytes(c); if (n + b > 75) { out += '\r\n '; n = 1; } out += c; n += b; });
    return out;
  }
  // o: date 'YYYY-MM-DD', rows from plan(), where (text), to (the delivery city), seq, now (Date), example
  function ics(o) {
    var two = function (n) { return (n < 10 ? '0' : '') + n; }, day = o.date.replace(/-/g, ''), at = function (m) { return day + 'T' + two(Math.floor(m / 60)) + two(m % 60) + '00'; };
    var stamp = o.now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Engineered Freight Group//Crane day planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    o.rows.forEach(function (r) {
      L.push('BEGIN:VEVENT', 'UID:' + r.id + '.crane-day.efg-usa.com', 'DTSTAMP:' + stamp, 'SEQUENCE:' + (o.seq || 0), 'DTSTART:' + at(r.arrive), 'DTEND:' + at(r.clear),
        'SUMMARY:' + esc((o.example ? 'Example, not a real job: ' : '') + r.name + (r.load ? ', ' + r.load : '') + (r.from ? ', from ' + r.from : '')),
        'DESCRIPTION:' + esc('Be there at ' + clock(r.arrive) + '\nUnload from ' + clock(r.start) + '\nClear by ' + clock(r.clear) + '\n' + many(r.picks, 'pick') + (r.from ? '\nLoads in ' + r.from : '') + (tidy(o.to) ? '\nDelivers to ' + tidy(o.to) : '') + '\nTimes are local to the jobsite. A plan, not a promise.'));
      if (o.where) L.push('LOCATION:' + esc(o.where));
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  var api = { plan: plan, waiting: waiting, idle: idle, clock: clock, mins: mins, whole: whole, pin: pin, day: day, ics: ics, fold: fold, lane: lane, spot: spot };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---- the page ---- */
  var box = document.getElementById('cd'); if (!box) return;
  var $ = function (id) { return document.getElementById(id); }, KEY = 'efg-crane-day', MAX = 40;
  var DAYF = ['date', 'open', 'close', 'first', 'perPick', 'between', 'early', 'breakStart', 'breakEnd', 'hold'];
  var LANE = ['pickup', 'delivery'];      // the cities
  var SITE = [['address', 'Site address'], ['pin', 'Entrance pin'], ['gate', 'Gate and hours'], ['wires', 'Overhead wires'], ['turn', 'Room to turn'], ['ground', 'Ground'], ['wait', 'Where trucks wait'], ['gear', 'Protective gear'], ['crane', 'Who runs the crane'], ['contact', 'Site contact']];
  var st, now = null, sayT = 0;

  function uid() { var a = new Uint32Array(3); crypto.getRandomValues(a); return Array.from(a, function (n) { return n.toString(36); }).join(''); }
  function row(n, l, p, from) { return { id: uid(), name: n || '', load: l || '', picks: p || '', from: from || '' }; }      // from: only when it loads somewhere else
  function blank() { return { lane: {}, day: {}, site: {}, trucks: [row(), row(), row()], seq: 0, example: false, edited: false }; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function typed() { return [st.lane, st.day, st.site].some(function (o) { return Object.keys(o).some(function (k) { return o[k]; }); }) || st.trucks.some(used); }
  function used(t) { return !!(t.name.trim() || t.load.trim() || String(t.picks).trim() || t.from.trim()); }
  function other(t) { var a = tidy(t.from); return !!a && a.toLowerCase() !== tidy(st.lane.pickup).toLowerCase(); }
  function others() { return st.trucks.map(function (t, i) { return other(t) ? label(t, i) + ': ' + tidy(t.from) : ''; }).filter(Boolean); }

  function save() { try { if (typed()) localStorage.setItem(KEY, JSON.stringify(st)); else localStorage.removeItem(KEY); $('cd-kept').hidden = true; } catch (e) { $('cd-kept').hidden = false; } }
  function load() {
    var s = null, out = blank(), str = function (v) { return typeof v === 'string' ? v.slice(0, 400) : ''; };
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || typeof s !== 'object') return out;
    LANE.forEach(function (k) { out.lane[k] = str((s.lane || {})[k]); });      // a plan saved before there were cities has none
    DAYF.forEach(function (k) { out.day[k] = str((s.day || {})[k]); });
    SITE.forEach(function (f) { out.site[f[0]] = str((s.site || {})[f[0]]); });
    if (Array.isArray(s.trucks) && s.trucks.length) out.trucks = s.trucks.slice(0, MAX).map(function (t) { t = t || {}; var r = row(str(t.name), str(t.load), str(t.picks), str(t.from)); if (/^[a-z0-9]{6,30}$/.test(t.id)) r.id = t.id; return r; });
    out.seq = whole(s.seq) || 0; out.example = s.example === true; out.edited = out.example && s.edited === true;
    return out;
  }
  function sample() {
    var d = new Date(); d.setDate(d.getDate() + 7);
    var s = blank(), two = function (n) { return (n < 10 ? '0' : '') + n; };
    s.lane = { pickup: 'Grand Rapids, MI', delivery: 'Lansing, MI' };
    s.day = { date: d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()), open: '06:30', close: '15:30', first: '07:00', perPick: '15', between: '10', early: '20', breakStart: '12:00', breakEnd: '12:30', hold: '1' };
    s.trucks = ['Wall panels 1 to 4', 'Wall panels 5 to 8', 'Wall panels 9 to 12', 'Wall panels 13 to 16', 'Stairs and landings', 'Roof planks'].map(function (l, i) { return row('Truck ' + (i + 1), l, '4', i === 4 ? 'Toledo, OH' : ''); });
    s.site = { address: 'Example site, north entrance', gate: 'North gate, opens 6:30 AM', wires: 'One line over the south drive. Stay out of it.', turn: 'Loop around the building. No backing.', ground: 'Packed gravel, soft at the edges', wait: 'One truck inside the gate, on the right', gear: 'Hard hat, vest, boots, glasses' };
    s.example = true; return s;
  }

  /* truck rows */
  function rowsUp(focus) {
    var ol = $('cd-rows'); ol.textContent = '';
    st.trucks.forEach(function (t, i) {
      var li = el('li', 'cd-row'), grip = el('span', 'cd-grip'), last = st.trucks.length - 1, who = 'truck ' + (i + 1);
      li.setAttribute('role', 'group'); li.setAttribute('aria-label', 'Truck ' + (i + 1));
      grip.draggable = true; grip.title = 'Drag to move'; grip.setAttribute('aria-hidden', 'true'); grip.appendChild(el('b', '', String(i + 1)));
      grip.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', 'truck'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setDragImage(li, 10, 10); drag = i; li.classList.add('go'); });
      grip.addEventListener('dragend', function () { drag = -1; li.classList.remove('go'); });
      li.addEventListener('dragover', function (e) { if (drag > -1) { e.preventDefault(); li.classList.toggle('to', drag !== i); } });
      li.addEventListener('dragleave', function () { li.classList.remove('to'); });
      li.addEventListener('drop', function (e) { if (drag > -1) { e.preventDefault(); var from = drag; drag = -1; move(from, i, ''); } });
      li.appendChild(grip);
      [['name', 'Truck name', 'Truck ' + (i + 1), 60], ['load', 'What is on it', 'Pieces, in order', 120], ['picks', 'Picks', '', 3]].forEach(function (f) {
        var w = el('div', 'cd-f cd-' + f[0]), l = el('label', '', f[1]), n = el('input'), id = 'cd-t-' + t.id + '-' + f[0];
        l.htmlFor = n.id = id; n.type = 'text'; n.autocomplete = 'off'; n.placeholder = f[2]; n.maxLength = f[3]; n.value = t[f[0]]; if (f[0] === 'picks') n.inputMode = 'numeric';
        n.addEventListener('input', function () { t[f[0]] = n.value; changed(); });
        w.appendChild(l); w.appendChild(n);
        if (f[0] === 'picks') { var er = el('p', 'cd-err'); er.id = id + '-e'; er.hidden = true; li.err = er; }
        li.appendChild(w);
      });
      li.appendChild(elsewhere(t, i));
      var b = el('div', 'cd-b');
      [['up', 'Up', 'Move ' + who + ' up', i === 0, function () { move(i, i - 1, 'up'); }], ['down', 'Down', 'Move ' + who + ' down', i === last, function () { move(i, i + 1, 'down'); }], ['rm', 'Remove', 'Remove ' + who, false, function () { drop(i); }]].forEach(function (x) {
        var k = el('button', 'qt-mini', x[1]); k.type = 'button'; k.dataset.k = x[0]; k.setAttribute('aria-label', x[2]); k.disabled = x[3]; k.addEventListener('click', x[4]); b.appendChild(k);
      });
      li.appendChild(b); li.appendChild(li.err); ol.appendChild(li);
    });
    $('cd-add').disabled = st.trucks.length >= MAX;
    if (focus) { var r = ol.children[focus[0]], f = r && (r.querySelector(focus[1] + ':not(:disabled)') || r.querySelector('button:not(:disabled)')); if (f) f.focus(); }
  }
  // a quiet link on the row. Tapped, it is one city box for this truck alone; tapped again, the truck loads with the others
  function elsewhere(t, i) {
    var w = el('div', 'cd-own'), f = el('div', 'cd-f'), l = el('label', '', 'Pickup city for truck ' + (i + 1)), n = el('input'), b = el('button', 'cd-link'), open = !!t.from.trim();
    l.htmlFor = n.id = 'cd-t-' + t.id + '-from'; n.name = 'cd_truck_city'; n.type = 'text'; n.autocomplete = 'off'; n.setAttribute('autocapitalize', 'words'); n.maxLength = 120; n.placeholder = 'City, state'; n.value = t.from;
    b.type = 'button'; b.setAttribute('aria-controls', n.id);
    function draw_() { f.hidden = !open; b.textContent = open ? 'Loads with the others' : 'Loads somewhere else'; b.setAttribute('aria-label', b.textContent + ', truck ' + (i + 1)); b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    n.addEventListener('input', function () { t.from = n.value; changed(); });
    b.addEventListener('click', function () { open = !open; if (!open && t.from) { t.from = n.value = ''; changed(); } draw_(); if (open) n.focus(); });
    f.appendChild(l); f.appendChild(n); w.appendChild(f); w.appendChild(b); draw_(); return w;
  }
  var drag = -1;
  function move(a, b, k) {
    if (b < 0 || b >= st.trucks.length || a === b) { rowsUp(); return; }
    st.trucks.splice(b, 0, st.trucks.splice(a, 1)[0]); rowsUp(k ? [b, '[data-k=' + k + ']'] : null); changed();
    say(label(st.trucks[b], b) + ' is now number ' + (b + 1) + '.');
  }
  function drop(i) {
    var n = label(st.trucks[i], i); st.trucks.splice(i, 1); if (!st.trucks.length) st.trucks.push(row());
    rowsUp([Math.min(i, st.trucks.length - 1), 'input']); changed(); say(n + ' is removed.');
  }

  /* reading what is typed */
  function bad(id, msg) { var n = $(id), e = $(id + '-e'); if (e) { e.textContent = msg || ''; e.hidden = !msg; } if (msg) { n.setAttribute('aria-invalid', 'true'); if (e) n.setAttribute('aria-describedby', e.id); } else { n.removeAttribute('aria-invalid'); n.removeAttribute('aria-describedby'); } return !!msg; }
  function read() {
    var v = st.day, d = { trucks: [] }, need = [], wrong = 0;
    ['open', 'close', 'first', 'breakStart', 'breakEnd'].forEach(function (k) { d[k] = mins(v[k]); });
    if (d.first == null) need.push('the first pick time');
    [['perPick', 'minutes for each pick', 1], ['between', 'minutes between trucks', 0], ['early', 'minutes early', 0], ['hold', '', 0]].forEach(function (f) {
      var t = (v[f[0]] || '').trim(), n = whole(t), no = t && (n == null || n < f[2]);
      d[f[0]] = no ? null : n;
      if (bad('cd-' + f[0], no ? (f[2] ? 'Type a whole number, 1 or more.' : 'Type a whole number. 0 is fine.') : '')) wrong++; else if (n == null && f[1]) need.push(f[1]);
    });
    if (bad('cd-close', d.open != null && d.close != null && d.close <= d.open ? 'This has to be later than the opening time.' : '')) wrong++;
    var b = d.breakStart, e = d.breakEnd;
    if (bad('cd-breakEnd', b != null && e != null && e <= b ? 'The break has to end after it starts.' : '')) wrong++;
    if ((b == null) !== (e == null)) need.push(b == null ? 'the start of the break' : 'the end of the break');
    var some = 0;
    st.trucks.forEach(function (t, i) {
      var id = 'cd-t-' + t.id + '-picks', p = String(t.picks).trim(), n = whole(p), no = p && !n;
      if (bad(id, no ? 'Type how many times the crane lifts for this truck: 1 or more.' : '')) wrong++;
      if (!used(t)) return;
      some++;
      if (!p) need.push('picks for ' + label(t, i));
      d.trucks.push({ id: t.id, name: label(t, i), load: t.load, picks: n, from: tidy(t.from) || st.lane.pickup, other: other(t) });
    });
    if (!some) need.push('at least one truck with its picks');
    return { d: d, need: need, wrong: wrong };
  }

  /* what comes out */
  function chart(p, d) {
    var c = $('cd-chart'); c.textContent = '';
    var R = p.rows, lo = Math.floor(Math.min(R[0].arrive, d.open == null ? DAY : d.open) / 60) * 60, hi = Math.ceil(Math.max(R[R.length - 1].clear, d.close == null ? 0 : d.close) / 60) * 60, span = hi - lo;
    var x = function (m) { return (m - lo) / span * 100 + '%'; }, put = function (host, cls, a, b) { var e = el('i', cls); e.style.left = x(a); if (b != null) e.style.width = (b - a) / span * 100 + '%'; host.appendChild(e); return e; };
    var bs = d.breakStart, be = d.breakEnd, brk = bs != null && be != null, step = span > 720 ? 120 : 60, h;
    var head = el('div', 'cd-cr cd-ax'), ht = el('div', 'cd-tr'); head.appendChild(el('span')); head.appendChild(ht);
    for (h = lo; h <= hi; h += step) { var t = put(ht, 'cd-h', h); t.textContent = h === DAY ? '12 AM' : clock(h).replace(':00', ''); if (h === lo) t.className += ' a'; if (h === hi) t.className += ' z'; if ((h - lo) / step % 2) t.className += ' odd'; }
    c.appendChild(head);
    R.forEach(function (r) {
      var w = el('div', 'cd-cr'), t = el('div', 'cd-tr'); w.appendChild(el('span', '', r.name)); w.appendChild(t);
      for (h = lo; h <= hi; h += step) put(t, 'cd-g', Math.min(h, hi));
      if (brk && bs < hi && be > lo) put(t, 'cd-k', Math.max(bs, lo), Math.min(be, hi));
      if (r.start > r.arrive) put(t, 'cd-w', r.arrive, r.start);
      if (brk && r.start < bs && r.clear > bs) { put(t, 'cd-u', r.start, bs); put(t, 'cd-u', be, r.clear); } else put(t, 'cd-u', r.start, r.clear);
      c.appendChild(w);
    });
    $('cd-lk').hidden = !(brk && bs < hi && be > lo); $('cd-lw').hidden = !d.early;
  }
  function table(p) {
    var b = $('cd-tb'); b.textContent = '';
    p.rows.forEach(function (r) {
      var tr = el('tr'); tr.setAttribute('role', 'row'); if (r.other) { tr.dataset.from = r.name + ': ' + r.from; tr.dataset.city = r.from; }
      [['Truck', r.name], ['What is on it', r.load || 'Not filled in'], ['Be there at', clock(r.arrive)], ['Unload from', clock(r.start)], ['Clear by', clock(r.clear)]].forEach(function (c, i) {
        var td = el(i ? 'td' : 'th', '', c[1]); td.setAttribute('role', i ? 'cell' : 'rowheader'); if (!i) td.scope = 'row'; else td.dataset.k = c[0]; if (i === 1 && r.other) td.appendChild(el('span', 'cd-from', 'Loads in ' + r.from)); tr.appendChild(td);
      });
      b.appendChild(tr);
    });
  }
  function dateText() { var m = day(st.day.date).split('-'); return m[2] ? new Date(+m[0], m[1] - 1, +m[2]).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : ''; }
  function sheet() {
    var dl = $('cd-sheet'), pn = pin(st.site.pin); dl.textContent = '';
    bad('cd-s-pin', pn && pn.error);
    var m = $('cd-map'); m.textContent = ''; m.hidden = !pn || !!pn.error;
    if (pn && !pn.error) { var a = el('a', '', 'Check the pin on a map'); a.href = pn.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; m.appendChild(a); m.appendChild(document.createTextNode(' Opens Google Maps, which then gets the pin and nothing else you typed.' + (pn.note ? ' ' + pn.note : ''))); }
    [['Loads in', [tidy(st.lane.pickup)].concat(others()).filter(Boolean).join('\n')], ['Delivery city', tidy(st.lane.delivery)]].forEach(function (f) {      // no city, no line
      if (!f[1]) return; var w = el('div'); w.dataset.lane = ''; w.appendChild(el('dt', '', f[0])); w.appendChild(el('dd', '', f[1])); dl.appendChild(w);
    });
    SITE.forEach(function (f) {
      var w = el('div'), v = (st.site[f[0]] || '').trim(), dd = el('dd');
      if (f[0] === 'pin') v = pn && !pn.error ? pn.text : '';
      if (v) dd.textContent = v; else { dd.className = 'cd-blank'; dd.appendChild(el('span', 'cd-sr', 'Blank, to fill in by hand')); }
      w.appendChild(el('dt', '', f[1])); w.appendChild(dd); dl.appendChild(w);
    });
  }
  function draw() {
    var r = read(), wait = $('cd-wait'), p = null, on = day(st.day.date), odd = !!st.day.date && !on; now = null;
    bad('cd-date', odd && (/^\d{5}/.test(st.day.date) || document.activeElement !== $('cd-date')) ? 'Type a year with four digits, 2000 to 2099.' : '');   // a year half typed is not a mistake yet
    if (r.wrong) wait.textContent = 'Fix the marked ' + (r.wrong === 1 ? 'box' : 'boxes') + ' above and the times show here.';
    else if (r.need.length) wait.textContent = (r.need.length > 6 ? 'Type the first pick, your crew\'s minutes and the trucks above. The times show here.' : 'Still needed: ' + list(r.need) + '.');
    else { p = plan(r.d); if (p.error) wait.textContent = p.error; else now = p; }
    wait.classList.toggle('cd-stop', !!(p && p.error) || !!r.wrong);
    wait.hidden = !!now; $('cd-res').hidden = !now; document.body.classList.toggle('cd-none', !now);
    if (!now) ['cd-lead', 'cd-flags', 'cd-ok', 'cd-chart', 'cd-tb'].forEach(function (id) { $(id).textContent = ''; });   // an old answer never stays behind
    if (now) {
      var R = now.rows, f = $('cd-flags'), miss = [];
      $('cd-lead').textContent = many(R.length, 'truck') + '. First one there at ' + clock(R[0].arrive) + ', last one clear at ' + clock(R[R.length - 1].clear) + '.';
      f.textContent = '';
      now.flags.forEach(function (x) { f.appendChild(el('li', '', x)); }); f.hidden = !now.flags.length;
      if (r.d.open == null) miss.push('site opening'); if (r.d.close == null) miss.push('site closing'); if (r.d.hold == null) miss.push('room to wait');
      $('cd-ok').textContent = [now.flags.length || miss.length === 3 ? '' : 'Nothing clashes with the site times and waiting room you typed.', now.moved ? 'The first pick falls in the break, so it moves to ' + clock(R[0].start) + '.' : '', idle(now.gaps), miss.length ? 'Not checked, because the box is empty: ' + list(miss) + '.' : ''].filter(Boolean).join(' ');
      chart(now, r.d); table(now);
    }
    $('cd-pd').textContent = dateText() || 'Date: ____________________';
    $('cd-pd2').textContent = $('cd-pd').textContent;
    $('cd-way').textContent = lane(st.lane.pickup, st.lane.delivery); $('cd-way').hidden = !$('cd-way').textContent;
    sheet();
    $('cd-ics').disabled = !now || !on;
    $('cd-icsw').textContent = !now ? 'The calendar file is ready once the times are.' : odd ? 'Fix the year in the date at the top to get the calendar file.' : !on ? 'Pick a date at the top to get the calendar file.' : 'One event for each truck, starting when it should be there. The file holds local times with no time zone, so open it on a device set to the jobsite\'s time.';
    [].forEach.call(document.querySelectorAll('.cd-ex'), function (e) { e.hidden = !st.example; });
    $('cd-as').hidden = st.edited; $('cd-ed').hidden = !st.edited;
    return r;
  }
  function keep() { if (st.example) st.edited = true; save(); }   // an example someone typed over is their work
  function changed() {
    keep(); draw(); clearTimeout(sayT);
    sayT = setTimeout(function () { say(now ? $('cd-lead').textContent + ' ' + now.flags.join(' ') : $('cd-wait').textContent); }, 900);
  }
  function say(t) { clearTimeout(sayT); $('cd-say').textContent = t; }
  function fill() {
    LANE.forEach(function (k) { $('cd-' + k).value = st.lane[k] || ''; });
    DAYF.forEach(function (k) { $('cd-' + k).value = st.day[k] || ''; });
    SITE.forEach(function (f) { $('cd-s-' + f[0]).value = st.site[f[0]] || ''; });
    rowsUp(); draw();
  }

  /* example and clear: asked once more when something would be lost */
  var ask = $('cd-ask'), then = null, from = null;
  function sure(q, yes, fn, b) { $('cd-askq').textContent = q; $('cd-yes').textContent = yes; then = fn; from = b; ask.hidden = false; $('cd-yes').focus(); }
  function shut() { ask.hidden = true; if (from) from.focus(); }
  function mine() { return typed() && (!st.example || st.edited); }
  function example() { st = sample(); save(); fill(); say('Example, not a real job. ' + $('cd-lead').textContent); }
  function wipe() { st = blank(); try { localStorage.removeItem(KEY); } catch (e) {} fill(); say('Everything is cleared from this device.'); }
  $('cd-eg').addEventListener('click', function () { if (mine()) sure('The example takes the place of what you typed.', 'Load the example', example, this); else { ask.hidden = true; example(); } });
  $('cd-clear').addEventListener('click', function () { if (mine()) sure('This clears the whole plan and the site sheet from this device.', 'Yes, clear it', wipe, this); else { ask.hidden = true; wipe(); } });
  $('cd-yes').addEventListener('click', function () { then(); shut(); });
  $('cd-no').addEventListener('click', shut);

  $('cd-use').addEventListener('click', function () { st.example = st.edited = false; save(); draw(); $('cd-date').focus(); say('This is your plan now. The example mark is off.'); });
  $('cd-date').addEventListener('blur', draw);

  $('cd-add').addEventListener('click', function () { if (st.trucks.length < MAX) { st.trucks.push(row()); rowsUp([st.trucks.length - 1, 'input']); changed(); } });
  LANE.forEach(function (k) { $('cd-' + k).addEventListener('input', function () { st.lane[k] = this.value; changed(); }); });
  DAYF.forEach(function (k) { $('cd-' + k).addEventListener('input', function () { st.day[k] = this.value; changed(); }); });
  SITE.forEach(function (f) { $('cd-s-' + f[0]).addEventListener('input', function () { st.site[f[0]] = this.value; keep(); draw(); }); });
  [].forEach.call(document.querySelectorAll('#cd form,#cd-site form'), function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); }); });
  $('cd-print').addEventListener('click', function () { window.print(); });
  $('cd-ics').addEventListener('click', function () {
    if (!now || !day(st.day.date)) return;
    st.seq++; save();
    var pn = pin(st.site.pin), where = spot(st.site.address, st.lane.delivery, pn && !pn.error ? pn.text : '');
    var url = URL.createObjectURL(new Blob([ics({ date: st.day.date, rows: now.rows, where: where, to: st.lane.delivery, seq: st.seq, now: new Date(), example: st.example })], { type: 'text/calendar;charset=utf-8' })), a = el('a');
    a.href = url; a.download = 'crane-day-' + st.day.date + '.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    say('The calendar file is made.');
  });

  st = load(); [].forEach.call(document.querySelectorAll('[data-cd]'), function (e) { e.hidden = false; }); fill();
})(this);
