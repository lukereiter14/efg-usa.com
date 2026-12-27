// Shutdown freight planner. Counts back in working days. The sums are plain functions on day numbers (days since January 1, 1970, UTC),
// so a time zone or a clock change can't move a date; tools/test-shutdown.js calls them without a browser.
// Nothing typed here is sent anywhere. It is kept in this browser (localStorage) until Clear.
(function (root) {
  'use strict';
  var MS = 864e5, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MO = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // key, column head, what to do next, short name in a flag
  var STEPS = [['booked', 'Truck booked by', 'Book the truck', 'truck booked'], ['ready', 'Ready to load', 'Have it ready to load', 'ready to load'], ['pickup', 'Pick up', 'Pick up', 'pick up'], ['deliver', 'Deliver by', 'Deliver', 'deliver'], ['needed', 'Needed on site', 'Needed on site', 'needed on site']];

  /* ---- days ---- */
  // 'YYYY-MM-DD' for a real day from 2000 to 2099 becomes a day number, else null. A date box can hand over 0002 while a year is being typed.
  function num(s) {
    var m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) return null;
    var d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d.getTime() / MS : null;
  }
  function iso(n) { return new Date(n * MS).toISOString().slice(0, 10); }
  function dow(n) { return new Date(n * MS).getUTCDay(); }
  function long(n) { var d = new Date(n * MS); return WD[d.getUTCDay()] + ', ' + MO[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
  function short(n) { var d = new Date(n * MS); return WD[d.getUTCDay()].slice(0, 3) + ', ' + MO[d.getUTCMonth()].slice(0, 3) + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); }
  function whole(s) { s = String(s == null ? '' : s).trim(); return /^\d{1,3}$/.test(s) ? +s : null; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

  // cal: { sat: true or false, closed: [day numbers] }
  function works(n, cal) { var w = dow(n); return w !== 0 && (w !== 6 || !!cal.sat) && cal.closed.indexOf(n) < 0; }
  function back(n, k, cal) { while (k > 0) { n--; if (works(n, cal)) k--; } return n; }
  function count(needed, spare, road, book, cal) {
    var deliver = back(needed, spare, cal), pickup = back(deliver, road, cal);
    return { needed: needed, deliver: deliver, pickup: pickup, ready: back(pickup, 1, cal), booked: back(pickup, book, cal) };
  }

  // d: cal, book, today, start, end (day numbers or null), pieces [{id, name, needed, spare, road, before, oversize}]
  function plan(d) {
    var rows = d.pieces.map(function (p) {
      var r = count(p.needed, p.spare, p.road, d.book, d.cal), left = STEPS.filter(function (s) { return r[s[0]] >= d.today; });
      r.id = p.id; r.name = p.name; r.before = !!p.before; r.oversize = !!p.oversize; r.spare = p.spare; r.road = p.road;
      r.off = !works(p.needed, d.cal);   // only a day off the visitor chose to keep gets this far
      r.next = left.length ? Math.min.apply(null, left.map(function (s) { return r[s[0]]; })) : null;
      r.todo = left.filter(function (s) { return r[s[0]] === r.next; });
      r.past = STEPS.filter(function (s) { return r[s[0]] < d.today; });
      return r;
    });
    rows = rows.map(function (r, i) { return [r, i]; }).sort(function (a, b) {
      var x = a[0].next, y = b[0].next;
      return x === y ? a[1] - b[1] : x == null ? 1 : y == null ? -1 : x - y;
    }).map(function (a) { return a[0]; });
    return { rows: rows, flags: flags(d, rows) };
  }
  function flags(d, rows) {
    var out = [], past = rows.filter(function (r) { return r.past.length; }), days = {};
    if (past.length) out.push('Already past: ' + list(past.map(function (r) { return r.name + ' (' + r.past.map(function (s) { return s[3]; }).join(', ') + ')'; })) + '. Check that each is done, or change the plan.');
    if (d.start != null) {
      var late = rows.filter(function (r) { return r.before && r.deliver >= d.start; });
      if (late.length) out.push('The outage starts ' + short(d.start) + '. Marked to be there before it, but not due until that day or later: ' + list(late.map(function (r) { return r.name + ' (' + short(r.deliver) + ')'; })) + '.');
    }
    if (d.end != null) {
      var after = rows.filter(function (r) { return r.needed > d.end; });
      if (after.length) out.push('Needed after the outage ends on ' + short(d.end) + ': ' + list(after.map(function (r) { return r.name; })) + '. Check the date.');
    }
    var off = rows.filter(function (r) { return r.off; });
    if (off.length) out.push('Needed on a day off, kept on purpose: ' + list(off.map(function (r) { return r.name + ' (' + short(r.needed) + ')'; })) + '.');
    rows.forEach(function (r) { (days[r.deliver] = days[r.deliver] || []).push(r.name); });
    var busy = Object.keys(days).map(Number).filter(function (n) { return days[n].length > 1; }).sort(function (a, b) { return a - b; });
    if (busy.length) out.push('More than one delivery on a day. ' + busy.map(function (n) { return short(n) + ': ' + list(days[n]) + '.'; }).join(' '));
    return out;
  }

  /* ---- the calendar file: all-day entries, no times and no time zone. esc and fold are the crane day planner's. ---- */
  function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, ' '); }
  function bytes(c) { var n = c.codePointAt(0); return n < 128 ? 1 : n < 2048 ? 2 : n < 65536 ? 3 : 4; }
  function fold(line) {   // no line over 75 bytes, and no letter cut in half
    var out = '', n = 0;
    Array.from(line).forEach(function (c) { var b = bytes(c); if (n + b > 75) { out += '\r\n '; n = 1; } out += c; n += b; });
    return out;
  }
  // from where to where, for the page and the calendar file
  function lane(from, to) { from = (from || '').trim(); to = (to || '').trim(); return [from && 'Pickup: ' + from + '.', to && 'Delivery: ' + to + '.'].filter(Boolean).join(' '); }
  // o: rows from plan(), lane (text), seq, now (Date), example
  function ics(o) {
    var at = function (n) { return iso(n).replace(/-/g, ''); }, stamp = o.now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Engineered Freight Group//Shutdown freight planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    o.rows.forEach(function (r) {
      var all = STEPS.map(function (s) { return s[1] + ': ' + short(r[s[0]]); }).join('\n');
      STEPS.forEach(function (s) {
        L.push('BEGIN:VEVENT', 'UID:' + r.id + '-' + s[0] + '.shutdown.efg-usa.com', 'DTSTAMP:' + stamp, 'SEQUENCE:' + (o.seq || 0),
          'DTSTART;VALUE=DATE:' + at(r[s[0]]), 'DTEND;VALUE=DATE:' + at(r[s[0]] + 1), 'TRANSP:TRANSPARENT',
          'SUMMARY:' + esc((o.example ? 'Example, not a real job: ' : '') + s[1] + ': ' + r.name),
          'DESCRIPTION:' + esc((o.lane ? o.lane + '\n' : '') + all + (r.off ? '\nThe needed date is a day off, kept on purpose.' : '') + (r.oversize ? '\nOversize: the states decide when it may travel. Check the permit office.' : '') + '\nA plan, not a promise.'), 'END:VEVENT');
      });
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }

  var api = { num: num, iso: iso, long: long, short: short, whole: whole, works: works, back: back, count: count, plan: plan, ics: ics, lane: lane, STEPS: STEPS };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---- the page ---- */
  var box = document.getElementById('sd'); if (!box) return;
  var $ = function (id) { return document.getElementById(id); }, KEY = 'efg-shutdown-plan', MAX = 40, MAXC = 60, TOPF = ['start', 'end', 'book'], LANE = ['pickup', 'delivery'];      // LANE: the cities, optional
  var st, now = null, sayT = 0;

  function uid() { var a = new Uint32Array(3); crypto.getRandomValues(a); return Array.from(a, function (n) { return n.toString(36); }).join(''); }
  function piece(o) { return Object.assign({ id: uid(), name: '', needed: '', spare: '', road: '', before: false, oversize: false, okay: '' }, o); }   // okay: a day off the visitor said to keep
  function blank() { return { lane: {}, top: {}, sat: false, closed: [], pieces: [piece(), piece(), piece()], seq: 0, example: false, edited: false }; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function used(p) { return !!(p.name.trim() || p.needed || p.spare.trim() || p.road.trim() || p.before || p.oversize); }
  function typed() { return TOPF.some(function (k) { return st.top[k]; }) || LANE.some(function (k) { return st.lane[k]; }) || st.sat || st.closed.length > 0 || st.pieces.some(used); }
  function label(p) { return p.name.trim() || 'Piece ' + (st.pieces.indexOf(p) + 1); }
  function today() { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / MS; }   // the day on the visitor's own clock
  function cal() { return { sat: st.sat, closed: st.closed.map(num) }; }

  function save() { try { if (typed()) localStorage.setItem(KEY, JSON.stringify(st)); else localStorage.removeItem(KEY); $('sd-kept').hidden = true; } catch (e) { $('sd-kept').hidden = false; } }
  function load() {
    var s = null, out = blank(), str = function (v) { return typeof v === 'string' ? v.slice(0, 120) : ''; };
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || typeof s !== 'object') return out;
    LANE.forEach(function (k) { out.lane[k] = str((s.lane || {})[k]); });      // a plan saved before there were cities has none
    TOPF.forEach(function (k) { out.top[k] = str((s.top || {})[k]); });
    out.sat = s.sat === true;
    if (Array.isArray(s.closed)) out.closed = s.closed.filter(function (v, i, a) { return num(v) != null && a.indexOf(v) === i; }).slice(0, MAXC).sort();
    if (Array.isArray(s.pieces) && s.pieces.length) out.pieces = s.pieces.slice(0, MAX).map(function (p) {
      p = p || {}; var r = piece({ name: str(p.name), needed: str(p.needed), spare: str(p.spare), road: str(p.road), okay: str(p.okay), before: p.before === true, oversize: p.oversize === true });
      if (/^[a-z0-9]{6,30}$/.test(p.id)) r.id = p.id; return r;
    });
    out.seq = Number.isInteger(s.seq) && s.seq > 0 ? s.seq : 0; out.example = s.example === true; out.edited = out.example && s.edited === true;
    return out;
  }
  function sample() {
    var s = blank(), a = today() + 63; while (dow(a) !== 1) a++;   // a Monday about nine weeks out
    s.lane = { pickup: 'Toledo, OH', delivery: 'Gary, IN' };
    s.top = { start: iso(a), end: iso(a + 11), book: '5' }; s.closed = [iso(a - 10)];
    s.pieces = [
      piece({ name: 'Pump skid', needed: iso(a - 3), spare: '2', road: '2', before: true }), piece({ name: 'Heat exchanger', needed: iso(a), spare: '3', road: '4', before: true, oversize: true }),
      piece({ name: 'Pipe spools', needed: iso(a - 3), spare: '2', road: '1', before: true }), piece({ name: 'Replacement motor', needed: iso(a + 3), spare: '1', road: '3' })];
    s.example = true; return s;
  }

  /* closed dates */
  function closedUp(focus) {
    var ul = $('sd-closed'); ul.textContent = ''; ul.hidden = !st.closed.length;
    st.closed.forEach(function (c, i) {
      var li = el('li', '', short(num(c))), b = el('button', 'qt-mini', 'Remove'); b.type = 'button'; b.setAttribute('aria-label', 'Remove closed date ' + long(num(c)));
      b.addEventListener('click', function () { st.closed.splice(i, 1); closedUp(i); changed(); }); li.appendChild(b); ul.appendChild(li);
    });
    if (focus != null) { var x = ul.querySelectorAll('button')[Math.min(focus, st.closed.length - 1)] || $('sd-close'); x.focus(); }
  }
  function addClosed() {
    var n = $('sd-close'), v = n.value, d = num(v), msg = d == null ? 'Pick a date first, from 2000 to 2099.' : st.closed.indexOf(v) > -1 ? 'That date is already on the list.' : st.closed.length >= MAXC ? 'The list holds ' + MAXC + ' dates.' : '';
    if (bad('sd-close', msg)) { n.focus(); return; }
    st.closed.push(v); st.closed.sort(); n.value = ''; closedUp(); changed(); n.focus(); say(long(d) + ' is closed.');
  }

  /* piece rows */
  function rowsUp(focus) {
    var ol = $('sd-rows'); ol.textContent = '';
    st.pieces.forEach(function (p, i) {
      var li = el('li', 'sd-row'), who = 'Piece ' + (i + 1), g = el('div', 'sd-rg'), num1 = el('b', 'sd-n', String(i + 1));
      li.setAttribute('role', 'group'); li.setAttribute('aria-label', who); num1.setAttribute('aria-hidden', 'true'); li.appendChild(num1);
      [['name', 'What it is', 'text', who, 40], ['needed', 'Needed on site by', 'date'], ['spare', 'Spare days', 'text', 'your number', 3], ['road', 'Days on the road', 'text', 'your number', 3]].forEach(function (f) {
        var w = el('div', 'sd-f sd-' + f[0]), l = el('label', '', f[1]), n = el('input'), e = el('p', 'sd-err'), id = 'sd-p-' + p.id + '-' + f[0];
        l.htmlFor = n.id = id; n.type = f[2]; n.autocomplete = 'off'; if (f[3]) { n.placeholder = f[3]; n.maxLength = f[4]; } else { n.min = '2000-01-01'; n.max = '2099-12-31'; n.addEventListener('blur', draw); }
        if (f[4] === 3) n.inputMode = 'numeric';
        n.value = p[f[0]]; n.addEventListener('input', function () { p[f[0]] = n.value; changed(); });
        e.id = id + '-e'; e.hidden = true; w.appendChild(l); w.appendChild(n); w.appendChild(e); g.appendChild(w);
      });
      var b = el('button', 'qt-mini sd-rm', 'Remove'); b.type = 'button'; b.setAttribute('aria-label', 'Remove piece ' + (i + 1)); b.addEventListener('click', function () { drop(i); }); li.appendChild(g);
      var t = el('div', 'sd-ticks');
      [['before', 'Has to be there before the outage'], ['oversize', 'Oversize']].forEach(function (f) {
        var l = el('label', 'sd-tick'), n = el('input'); n.type = 'checkbox'; n.checked = p[f[0]]; n.id = 'sd-p-' + p.id + '-' + f[0];
        n.addEventListener('change', function () { p[f[0]] = n.checked; changed(); }); l.appendChild(n); l.appendChild(el('span', '', f[1])); t.appendChild(l);
      });
      t.appendChild(b); li.appendChild(t);
      var o = el('p', 'sd-over'); o.id = 'sd-p-' + p.id + '-over'; o.innerHTML = 'The states decide when an oversize piece may travel. Check the permit office before you set the date: <a href="oversize-permits-guide.html">oversize permits guide</a>, <a href="size-weight-limits-by-state.html">limits by state</a>.'; li.appendChild(o);
      var a = el('div', 'sd-ask'); a.id = 'sd-p-' + p.id + '-ask'; a.setAttribute('role', 'group'); a.setAttribute('aria-labelledby', a.id + 'q');
      var q = el('p'), y = el('button', 'qt-mini'), k = el('button', 'qt-mini'); q.id = a.id + 'q'; y.type = k.type = 'button'; y.dataset.k = 'use'; k.dataset.k = 'keep';
      y.addEventListener('click', function () { var n = back(num(p.needed), 1, cal()); p.needed = iso(n); $('sd-p-' + p.id + '-needed').value = p.needed; changed(); $('sd-p-' + p.id + '-needed').focus(); say(label(p) + ' is now needed ' + long(n) + '.'); });
      k.addEventListener('click', function () { p.okay = p.needed; changed(); $('sd-p-' + p.id + '-needed').focus(); say(label(p) + ' stays on ' + long(num(p.needed)) + '.'); });
      a.appendChild(q); a.appendChild(y); a.appendChild(k); li.appendChild(a); ol.appendChild(li);
    });
    $('sd-add').disabled = st.pieces.length >= MAX;
    if (focus != null) ol.children[focus].querySelector('input').focus();
  }
  function drop(i) {
    var n = label(st.pieces[i]); st.pieces.splice(i, 1); if (!st.pieces.length) st.pieces.push(piece());
    rowsUp(Math.min(i, st.pieces.length - 1)); changed(); say(n + ' is removed.');
  }

  /* reading what is typed */
  function bad(id, msg) { var n = $(id), e = $(id + '-e'); e.textContent = msg || ''; e.hidden = !msg; if (msg) { n.setAttribute('aria-invalid', 'true'); n.setAttribute('aria-describedby', e.id); } else { n.removeAttribute('aria-invalid'); n.removeAttribute('aria-describedby'); } return !!msg; }
  function badDate(id, v) { return bad(id, v && num(v) == null && (/^\d{5}/.test(v) || document.activeElement !== $(id)) ? 'Type a year with four digits, 2000 to 2099.' : ''); }   // a year half typed is not a mistake yet
  function days(id, v) { var no = v.trim() && whole(v) == null; bad(id, no ? 'Type a whole number, 0 to 999.' : ''); return no ? null : whole(v); }
  function read() {
    var c = cal(), d = { cal: c, today: today(), start: num(st.top.start), end: num(st.top.end), pieces: [] }, wait = [], some = 0;
    badDate('sd-start', st.top.start);
    if (!badDate('sd-end', st.top.end) && bad('sd-end', d.start != null && d.end != null && d.end < d.start ? 'This has to be the start date or later.' : '')) d.end = null;
    d.book = days('sd-book', st.top.book || '');
    st.pieces.forEach(function (p) {
      var id = 'sd-p-' + p.id + '-', n = num(p.needed), spare = days(id + 'spare', p.spare), road = days(id + 'road', p.road), need = [], a = $(id + 'ask');
      badDate(id + 'needed', p.needed); $(id + 'over').hidden = !p.oversize;
      var off = n != null && !works(n, c), open = off && p.okay !== p.needed; a.hidden = !open;
      if (open) {
        a.children[0].textContent = long(n) + ' is ' + (c.closed.indexOf(n) > -1 ? 'on your closed list' : 'not a working day in this plan') + '. Which day should this count from?';
        a.children[1].textContent = 'Use ' + short(back(n, 1, c)); a.children[2].textContent = 'Keep ' + short(n);
      } else a.children[0].textContent = a.children[1].textContent = a.children[2].textContent = '';
      if (!used(p)) return;
      some++;
      if (n == null) need.push('the date it is needed'); if (spare == null) need.push('spare days'); if (road == null) need.push('days on the road');
      if (open) need.push('your answer about ' + short(n));
      if (need.length) wait.push(label(p) + ' still needs ' + list(need) + '.');
      else d.pieces.push({ id: p.id, name: label(p), needed: n, spare: spare, road: road, before: p.before, oversize: p.oversize });
    });
    if (d.book == null) wait.unshift('Still needed: working days to book a truck before pickup.');
    return { d: d, wait: wait, some: some };
  }

  /* what comes out */
  function table(rows, t) {
    var b = $('sd-tb'); b.textContent = '';
    rows.forEach(function (r) {
      var tr = el('tr'), th = el('th', '', r.name); tr.setAttribute('role', 'row'); th.scope = 'row'; th.setAttribute('role', 'rowheader'); if (r.oversize) th.appendChild(el('span', 'sd-tag', 'Oversize')); tr.appendChild(th);
      var date = function (n) { return short(n).replace(/ (?!\d{4})/g, '\u00a0'); };   // a date only breaks before its year
      var cell = function (head, text, tag) { var td = el('td', '', text); td.setAttribute('role', 'cell'); td.dataset.k = head; if (tag) td.appendChild(el('span', 'sd-tag', tag)); tr.appendChild(td); return td; };
      var nx = cell('Next due', r.next == null ? 'Every date is past' : list(r.todo.map(function (s) { return s[2]; })) + ': ');
      if (r.next != null) nx.appendChild(el('span', 'sd-on', (r.next === t ? 'Today, ' : '') + date(r.next)));
      STEPS.forEach(function (s) { var td = cell(s[1], date(r[s[0]]), r[s[0]] < t ? 'Past' : ''); td.dataset.d = iso(r[s[0]]); });
      b.appendChild(tr);
    });
  }
  function draw() {
    var r = read(), d = r.d, w = $('sd-wait'); now = d.book != null && d.pieces.length ? plan(d) : null;
    if ($('sd-close').value === '') bad('sd-close', '');
    w.textContent = ''; (r.some ? r.wait : ['Type how many days you need to book a truck, then each piece and its date. The dates show here.']).forEach(function (t) { w.appendChild(el('li', '', t)); });
    w.hidden = !w.children.length; w.classList.toggle('sd-stop', !!r.some && !!now); $('sd-part').hidden = !(now && r.wait.length);
    $('sd-res').hidden = !now;
    if (!now) ['sd-lead', 'sd-flags', 'sd-ok', 'sd-tb', 'sd-how'].forEach(function (id) { $(id).textContent = ''; });   // an old answer never stays behind
    if (now) {
      var R = now.rows, f = $('sd-flags'), top = R[0], same = R.filter(function (x) { return x.next === top.next; }).length;
      $('sd-lead').textContent = top.next == null ? 'Every date in this plan is past.' : 'Next due ' + (top.next === d.today ? 'today, ' : '') + long(top.next) + ': ' + top.name + ', ' + list(top.todo.map(function (s) { return s[2].toLowerCase(); })) + (same > 1 ? ', and ' + many(same - 1, 'more piece') : '') + '.';
      f.textContent = ''; now.flags.forEach(function (x) { f.appendChild(el('li', '', x)); }); f.hidden = !now.flags.length;
      $('sd-ok').textContent = d.start == null && R.some(function (x) { return x.before; }) ? 'Not checked against the outage, because its start date is empty.' : now.flags.length ? '' : 'Nothing is past and no two deliveries share a day.';
      $('sd-how').textContent = 'Counted in working days, Monday to ' + (st.sat ? 'Saturday' : 'Friday') + (d.cal.closed.length ? ', not counting ' + d.cal.closed.map(short).join('; ') : '') + '. Truck booked ' + many(d.book, 'working day') + ' before pickup.';
      $('sd-ov').hidden = !R.some(function (x) { return x.oversize; });
      table(R, d.today);
    }
    var a = d.start, b = d.end; $('sd-pd').textContent = a != null && b != null ? 'Outage ' + short(a) + ' to ' + short(b) : a != null ? 'Outage starts ' + short(a) : b != null ? 'Outage ends ' + short(b) : 'Outage dates: ____________________';
    $('sd-way').textContent = lane(st.lane.pickup, st.lane.delivery); $('sd-way').hidden = !$('sd-way').textContent;
    $('sd-ics').disabled = $('sd-print').disabled = !now;
    $('sd-icsw').textContent = now ? 'The calendar file holds one all-day entry for each date in the table.' + (r.wait.length ? ' It leaves out the pieces that are not counted yet.' : '') : 'Both are ready once the dates are.';
    [].forEach.call(document.querySelectorAll('.sd-ex'), function (e) { e.hidden = !st.example; });
    $('sd-as').hidden = st.edited; $('sd-ed').hidden = !st.edited;
  }
  function changed() {
    if (st.example) st.edited = true;   // an example someone typed over is their work
    save(); draw(); clearTimeout(sayT);
    sayT = setTimeout(function () { say(now ? $('sd-lead').textContent + ' ' + now.flags.join(' ') : $('sd-wait').textContent); }, 900);
  }
  function say(t) { clearTimeout(sayT); $('sd-say').textContent = t; }
  function fill() { LANE.forEach(function (k) { $('sd-' + k).value = st.lane[k] || ''; }); TOPF.forEach(function (k) { $('sd-' + k).value = st.top[k] || ''; }); $('sd-sat').checked = st.sat; $('sd-close').value = ''; closedUp(); rowsUp(); draw(); }

  /* example and clear: asked once more when something would be lost */
  var ask = $('sd-ask'), then = null, from = null;
  function sure(q, yes, fn, b) { $('sd-askq').textContent = q; $('sd-yes').textContent = yes; then = fn; from = b; ask.hidden = false; $('sd-yes').focus(); }
  function shut() { ask.hidden = true; if (from) from.focus(); }
  function mine() { return typed() && (!st.example || st.edited); }
  function example() { st = sample(); save(); fill(); say('Example, not a real job. ' + $('sd-lead').textContent); }
  function wipe() { st = blank(); try { localStorage.removeItem(KEY); } catch (e) {} fill(); say('Everything is cleared from this device.'); }
  $('sd-eg').addEventListener('click', function () { if (mine()) sure('The example takes the place of what you typed.', 'Load the example', example, this); else { ask.hidden = true; example(); } });
  $('sd-clear').addEventListener('click', function () { if (mine()) sure('This clears the whole plan from this device.', 'Yes, clear it', wipe, this); else { ask.hidden = true; wipe(); } });
  $('sd-yes').addEventListener('click', function () { then(); shut(); });
  $('sd-no').addEventListener('click', shut);
  $('sd-use').addEventListener('click', function () { st.example = st.edited = false; save(); draw(); $('sd-start').focus(); say('This is your plan now. The example mark is off.'); });

  LANE.forEach(function (k) { $('sd-' + k).addEventListener('input', function () { st.lane[k] = this.value; changed(); }); });
  TOPF.forEach(function (k) { $('sd-' + k).addEventListener('input', function () { st.top[k] = this.value; changed(); }); $('sd-' + k).addEventListener('blur', draw); });
  $('sd-sat').addEventListener('change', function () { st.sat = this.checked; changed(); });
  $('sd-closeb').addEventListener('click', addClosed);
  $('sd-close').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addClosed(); } });
  $('sd-close').addEventListener('blur', function (e) { if (e.relatedTarget !== $('sd-closeb')) bad('sd-close', this.value ? 'Not counted yet. Press Add this date.' : ''); });
  $('sd-add').addEventListener('click', function () { if (st.pieces.length < MAX) { st.pieces.push(piece()); rowsUp(st.pieces.length - 1); changed(); } });
  box.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) draw(); });   // a tab left open overnight
  $('sd-print').addEventListener('click', function () { window.print(); });
  $('sd-ics').addEventListener('click', function () {
    draw(); if (!now) return;
    st.seq++; save();
    var url = URL.createObjectURL(new Blob([ics({ rows: now.rows, lane: lane(st.lane.pickup, st.lane.delivery), seq: st.seq, now: new Date(), example: st.example })], { type: 'text/calendar;charset=utf-8' })), a = el('a');
    a.href = url; a.download = 'shutdown-plan' + (num(st.top.start) != null ? '-' + st.top.start : '') + '.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    say('The calendar file is made.');
  });

  st = load(); [].forEach.call(document.querySelectorAll('[data-sd]'), function (e) { e.hidden = false; }); fill();
})(this);
