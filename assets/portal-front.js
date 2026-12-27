/* EFG Portal, the front: the quote request, what was sent and still waits, one quote, Messages, and the name we ask for once. Plain JavaScript, no libraries.
 *
 * The portal (portal.js, real loads) and the sample (portal-sample.js, made-up loads) both draw with this one file. It has no address of its own and asks nobody for anything:
 * the page hands in how a request or a message goes out (o.send, o.write) and this file calls it, once for each press.
 *
 * RULES IT KEEPS
 *   A rate is shown on one quote only, the one Luke typed for it, never in a list. A yes books nothing until EFG confirms, and the page says so before and after.
 *   What waits here is what the customer sent, and the page says so. It never says that we have started on it.
 * WHAT IS KEPT  A request that was sent, on this device, for the person and the company that sent it. At sign out the words, the name and the phone go; the towns, the trailer and the time stay for that person.
 *               When somebody else signs in, all of it goes. After 60 days it goes too. The sample keeps it in the page only.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, DAY = 864e5, KEEP = 60 * DAY, OPEN = 14 * DAY, AGAIN = DAY, MAX = 40, SENT = 'efg-sent:';
  var PROMISE = 'Quotes by <span class="nb">7:30 AM</span> Central the next business day.';
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more); }
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* When it was sent, in the customer's own time: "today 9:14 AM", "yesterday 4:02 PM", "Dec 22, 9:14 AM". */
  function when(ms) {
    var d = new Date(ms), t = (d.getHours() % 12 || 12) + ':' + ('0' + d.getMinutes()).slice(-2) + ' ' + (d.getHours() < 12 ? 'AM' : 'PM'), n = Math.round((Date.parse(iso(new Date())) - Date.parse(iso(d))) / DAY);
    return (n === 0 ? 'today ' : n === 1 ? 'yesterday ' : L.fdate(iso(d)) + ', ') + t;
  }

  /* ================================================================ what was sent from here */
  var who = '', mem = null;
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function all() {
    var a = mem || safe(function () { return JSON.parse(localStorage.getItem(SENT + who)); });
    return (Array.isArray(a) ? a : []).filter(function (r) { return r && r.id && Date.now() - r.at < KEEP; });
  }
  function put(a) { a = a.slice(0, MAX); if (mem) mem = a; else if (who) safe(function () { if (a.length) localStorage.setItem(SENT + who, JSON.stringify(a)); else localStorage.removeItem(SENT + who); }); }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(SENT) === 0; }); }) || []; }
  var sent = {
    inPage: function () { mem = mem || []; },
    owner: function (uid, co) { who = String(uid || '') + ':' + String(co || ''); keys().forEach(function (k) { if (k.indexOf(SENT + uid + ':') !== 0) safe(function () { localStorage.removeItem(k); }); }); },
    /* Signed out: the short line stays for this person, everything they typed goes. */
    out: function () { keys().forEach(function (k) { safe(function () { var a = JSON.parse(localStorage.getItem(k)); if (!Array.isArray(a)) { localStorage.removeItem(k); return; } a.forEach(function (r) { delete r.words; }); localStorage.setItem(k, JSON.stringify(a)); }); }); who = ''; },
    all: all,
    one: function (id) { return all().filter(function (r) { return r.id === id; })[0] || null; },
    add: function (r) { put([r].concat(all().filter(function (x) { return x.id !== r.id; }))); return r; },
    drop: function (id) { put(all().filter(function (r) { return r.id !== id; })); },
    /* The same words sent within a day. */
    same: function (sig) { return all().filter(function (r) { return r.kind !== 'note' && r.sig === sig && Date.now() - r.at < AGAIN; })[0] || null; },
    /* The quotes that were there when it was sent. None of them can be its answer. */
    knew: function (id, q) { var r = sent.one(id); if (r && q && q.on === true && Array.isArray(q.quotes)) { r.knew = q.quotes.filter(Boolean).map(mark); put(all().map(function (x) { return x.id === id ? r : x; })); } },
    /* What still waits for a rate: sent in the last two weeks, and no quote has come since for the same two towns and the same trailer. */
    waiting: function (q) {
      var made = q && q.on === true && Array.isArray(q.quotes) ? q.quotes : []; if (q) shows = q.on === true;
      return all().filter(function (r) { return r.kind !== 'note' && !r.quote && Date.now() - r.at < OPEN && !made.some(function (x) { return x && answers(x, r); }); });
    }
  };
  var shows = false;      // the office shows quotes here. Until it does, a rate comes by email only and this page cannot know that it came
  function mark(x) { return x.quote + '/' + (x.version || 1); }
  function answers(x, r) {
    var t = [r.trailer, r.trailer2].filter(function (v) { return v; }).map(plain), any = !t.length || !x.trailer || /^(Not sure|Other)/.test(r.trailer);
    return plain(x.pickup) === plain(r.pickup) && plain(x.delivery) === plain(r.delivery) && (any || t.some(function (v) { return plain(x.trailer).indexOf(v) >= 0; })) && !(x.made_on && x.made_on < iso(new Date(r.at))) && (r.knew || []).indexOf(mark(x)) < 0;
  }
  /* A rate that comes by email is not seen here. So once the next working day is over, the page no longer says that the customer waits for it. */
  function mailedBy(r) { var d = new Date(r.at); do { d.setDate(d.getDate() + 1); } while (d.getDay() % 6 === 0); return !shows && iso(new Date()) > iso(d); }
  function status(r) { return mailedBy(r) ? 'Your rate comes by email' : 'Waiting for your rate'; }
  function plain(t) { return trim(t).toLowerCase().replace(/\b\d{5}(-\d{4})?\b/g, '').replace(/[^a-z]+/g, ''); }
  function hash(t) { var a = 0x811c9dc5, i; for (i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619); return (a >>> 0).toString(36) + t.length; }
  function id() { var a = new Uint8Array(6); window.crypto.getRandomValues(a); return [].map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function lane(r) { var n = Array.isArray(r.stops) ? r.stops.length : +r.stops || 0; return esc(r.pickup || 'Pickup not set yet') + ' <i>to</i> ' + esc(r.delivery || 'delivery not set yet') + (n > 2 ? ', ' + n + ' stops' : ''); }
  function kind(r) { return [r.trucks > 1 ? r.trucks + ' trucks' : '', r.trailer && !/^(Not sure|Other)/.test(r.trailer) ? r.trailer : '', r.day ? 'ready ' + L.fdate(r.day) : ''].filter(Boolean).join(', '); }
  /* One line for a request, the same on Loads and in the history. */
  function line(r, waits) {
    return '<li><a href="#/quotes/sent/' + esc(r.id) + '"><b>' + (waits ? 'Your request' : 'Request') + (r.urgent ? ', urgent' : '') + '</b><span class="ap-ql-l">' + lane(r) + '</span><span class="ap-ql-s">Sent ' + esc(when(r.at)) + (waits ? '. ' + status(r) + (mailedBy(r) ? '.' : '') : '') + '</span>' + (kind(r) ? '<span class="ap-ql-k">' + esc(kind(r)) + '</span>' : '') + '</a></li>';
  }

  /* ================================================================ the quote request */
  var STATE_AB = /[\s,](A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[DLNA]|K[SY]|LA|M[EDAINSOT]|N[EVHJMYCD]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[TA]|W[AVIY]|AB|BC|MB|N[BLSTU]|ON|PE|QC|SK|YT)$/i;
  var STATE_NAME = /[\s,](alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|wisconsin|wyoming|district of columbia|ontario|quebec|manitoba|saskatchewan|alberta|british columbia|new brunswick|nova scotia|newfoundland|canada|mexico)$/i;
  function hasState(t) {      // a zip, a state or province at the end, or anything after a comma
    t = trim(t.replace(/\./g, '').replace(/[()]/g, ' ').replace(/\s+/g, ' '));
    return /\d{5}/.test(t) || /,\s*[a-z]{2}/i.test(t) || STATE_AB.test(t) || STATE_NAME.test(t);
  }
  var FIELDS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['pickup_city', 'Pickup'], ['pickup_zip', 'Pickup zip'], ['pickup_date', 'Ready to load'],
    ['delivery_city', 'Delivery'], ['delivery_zip', 'Delivery zip'], ['delivery_date', 'Deliver by'], ['commodity', 'Commodity'], ['pieces', 'Pieces'], ['length_ft', 'Length (ft)'], ['width_ft', 'Width (ft)'], ['height_ft', 'Height (ft)'],
    ['weight_lb', 'Weight (lb)'], ['trailer', 'Trailer'], ['trucks', 'Trucks'], ['first_truck', 'First truck'], ['minutes_apart', 'Minutes apart'], ['tarps', 'Tarps'], ['urgent', 'Urgent'], ['attached', 'Files'], ['portal_email', 'Signed in as'], ['source', 'Source']];
  function clock(t) { var m = /^(\d\d):(\d\d)/.exec(t || ''); return m ? (+m[1] % 12 || 12) + ':' + m[2] + ' ' + (+m[1] < 12 ? 'AM' : 'PM') : ''; }

  /* The trucks in plain words, for the notes: our office reads them there also when it does not know the boxes. */
  function trucksSay(n, first, apart) { return n > 1 ? n + ' trucks.' + (first ? ' First truck at ' + clock(first) + (apart ? ', then one every ' + apart + ' minutes' : '') + '.' : apart ? ' One every ' + apart + ' minutes.' : '') : ''; }
  function count(v) { v = +String(v || '').replace(/[^\d.]/g, ''); return v > 0 ? Math.min(200, Math.floor(v)) : 1; }

  /* Over the legal limits: what is over, in words, or ''. Width 8 ft 6 in, length 53 ft and 48,000 lb are what a standard flatbed carries without a permit. A height over 11 ft 6 in is over on every trailer we have. */
  function over(M, f) {
    function v(n) { return f.elements[n] ? trim(f.elements[n].value) : ''; }
    var w = M.size(v('width_ft')), h = M.size(v('height_ft')), l = M.size(v('length_ft')), p = M.pounds(v('weight_lb')), out = [];
    if (w > 102 && w <= 300) out.push('wider than 8 ft 6 in'); if (h > 138 && h <= 240) out.push('taller than 11 ft 6 in'); if (l > 636 && l < 3000) out.push('longer than 53 ft'); if (p > 48000 && p < 1e6) out.push('heavier than 48,000 lb');
    return out.length ? 'This load is ' + out.join(', ').replace(/, ([^,]*)$/, ' and $1') + '. It likely needs permits. You can send it as it is, or check your states first.' : '';
  }

  /* ask(o): draws the request and looks after it until it is sent.
   *   o.app, o.view     the frame.      o.carry() / o.setCarry(c)   what came along from a load or a tool.      o.me   {name, company, phone, email} as far as we know them
   *   o.loads, o.saved, o.map            for the lines of quote-more.js and stops.js.      o.urgent   an old link to the rush request
   *   o.send(f, x) -> Promise<'real'|'mail'|false>      x: {subject, fields(fd), text}      o.after(r, card)   it went      o.know(me)   a name was typed for the first time */
  function ask(o) {
    var app = o.app, view = o.view, T = $('#tpl-quote'), M = window.EFGMore, U = window.EFGUrgent, S = window.EFGStops, c = o.carry(), box = document.createElement('div');
    box.appendChild(T.content.cloneNode(true)); app.mount(box.firstElementChild, 'quote', 'Get a quote');
    var card = $('.pt-card', view), f = $('#pt-qf', card), done = $('.pt-done', card), fail = $('.fail', f), btn = $('button[type=submit]', f), label = btn.textContent, details = $('#qk-more', f), many_ = $('.qk-many', f), me = o.me || {}, tool = null, heldSame = '';
    f.insertAdjacentHTML('afterend', window.EFGApp.who()); if (o.history && o.history()) card.insertAdjacentHTML('afterbegin', '<a class="more pt-back" href="#/quotes/all">Quote history</a>');
    ['name', 'company', 'phone', 'email'].forEach(function (k) { if (f.elements[k] && me[k]) f.elements[k].value = me[k]; }); if (f.elements.portal_email) f.elements.portal_email.value = me.email || '';
    function val(n) { var el = f.elements[n]; return el ? trim(el.value) : ''; }
    function today() { return iso(new Date()); }      // asked again when it is sent: a page can stay open over night
    f.elements.pickup_date.min = today();
    /* Who asks: known already, so one line with a way to change it. */
    var whoLine = $('.qk-who', f), whoBox = $('.qk-me', f), knows = !!me.name;
    function named(open) { whoBox.hidden = !open; whoLine.hidden = open; if (!open) $('span', whoLine).innerHTML = 'From <b>' + esc(val('name')) + '</b>' + (val('company') ? ', ' + esc(val('company')) : ''); }
    named(!knows); $('button', whoLine).addEventListener('click', function () { named(true); f.elements.name.focus(); });

    if (S) S.mount(f, { saved: o.saved }); if (U) U.mount(f);
    if (M) M.mount(f, { map: o.map, loads: o.loads });
    if (window.EFGAttach) window.EFGAttach.mount(f);
    var made = $('.qm', f); if (made) $('.qk-opt', f).appendChild(made);
    if (c) carried();
    if (M) M.wait(f, { carry: c, open: function () { o.setCarry(null); ask(o); } });
    if (U) { U.sync(f); if (o.urgent) { U.set(f, true); window.history.replaceState(null, '', '#/quotes'); } }

    function carried() {
      Object.keys(c.fields).forEach(function (n) { var el = f.elements[n]; if (!el || !el.name) return; el.value = c.fields[n]; if (el.tagName === 'SELECT' && el.value !== c.fields[n]) el.value = ''; });
      if (c.load && !f.elements.trailer.value) f.elements.trailer.value = 'Not sure';      // an older load with no trailer, or one that is not in the list, is still one press away
      if (c.fields.stops && S) S.fill(f, c.fields.stops, true);
      if (c.more && M) M.set(f, c.more);
      var b = document.createElement('div'); b.className = 'pt-carried';
      b.innerHTML = '<p><b>' + (c.load ? (c.back ? 'The way back of load ' : 'Same as load ') + esc(c.load.id) : c.quote ? 'Same as ' + esc(c.named || 'quote ' + c.quote) : 'Filled in from Tools: ' + esc(c.tool.name)) + '.</b> ' + (c.load ? 'Pick the new day, then press Send.' : 'Check it, then press Send.') + ' Nothing has been sent yet.</p>' + (c.load ? '<a href="#/load/' + encodeURIComponent(c.load.uid || c.load.id) + '">Go back to the load</a>' : c.quote ? '<a href="#/quotes/' + encodeURIComponent(c.quote) + '">Go back to the quote</a>' : '<a href="#/tools/' + esc(c.tool.key) + '">Go back and change it</a>') + '<button class="pt-linkbtn" type="button">Start with an empty form</button>';
      f.parentNode.insertBefore(b, f);
      $('button', b).addEventListener('click', function () { o.setCarry(null); if (M) M.leave(f); ask(o); });
      f.addEventListener('input', function (e) {
        if (o.carry() !== c) return; var n = e.target === f ? '' : e.target.name, d = S && S.draft(f); if (n && n !== 'botcheck' && e.target.type !== 'file') c.fields[n] = e.target.value;
        if (d) c.fields.stops = d; else delete c.fields.stops; if (M) c.more = M.get(f);
        if (e.target === f) ['pickup_city', 'pickup_zip', 'pickup_date', 'delivery_city', 'delivery_zip', 'delivery_date', 'description'].forEach(function (k) { c.fields[k] = f.elements[k].value; });      // the stops wrote these
      });
    }

    /* ---- what follows from the boxes: the trucks, the details that are set, and a tool when the sizes call for it */
    var sum = $('summary span', details), plainSum = sum.textContent, note = $('.qk-note', f), toolBox = $('.qk-tool', f);
    function draw() {
      var n = count(val('trucks')), w = M && M.pounds(val('weight_lb')), set = [], t = M ? over(M, f) : '';
      many_.hidden = n < 2; $('label[for=q-weight_lb]', f).textContent = n > 1 ? 'Weight on each truck, in pounds' : 'Weight, in pounds';
      if (val('commodity')) set.push(val('commodity')); if (w) set.push(commas(Math.round(w)) + ' lb');
      if (val('length_ft') || val('width_ft') || val('height_ft')) set.push('size'); if (val('tarps') === 'Yes') set.push('tarps'); if (val('attached')) set.push('files'); if (val('description')) set.push('notes');
      sum.textContent = set.length ? set.join(', ').replace(/^[a-z]/, function (c) { return c.toUpperCase(); }).slice(0, 120) : plainSum;
      if ($('p', note).textContent !== t) { $('p', note).textContent = t; if (!t && tool === 'states') shut(); } note.hidden = !t;
    }
    function shut() { if (o.place) o.place.close(); tool = null; toolBox.hidden = true; toolBox.textContent = ''; $$('[data-tool]', f).forEach(function (b) { b.setAttribute('aria-expanded', 'false'); }); }
    $$('[data-tool]', f).forEach(function (b) {      // the tool opens here, in its place, and the request stays as it is
      if (!window.EFGTools || !window.EFGTools.place) { b.hidden = true; return; }
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-tool'), was = tool === k; shut(); if (was) return; tool = k; b.setAttribute('aria-expanded', 'true'); toolBox.hidden = false;
        b.closest('.qk-note,.qk-many').insertAdjacentElement('afterend', toolBox);
        o.place = window.EFGTools.place(toolBox, k, { sample: o.sample, close: function () { shut(); b.focus(); }, carry: function (x) { Object.keys(x || {}).forEach(function (n) { var el = f.elements[n]; if (!el || !el.name || n === 'stops') return; if (n === 'description') el.value = (trim(el.value) ? trim(el.value) + '\n' : '') + x[n]; else if (!trim(el.value)) el.value = x[n]; }); shut(); f.dispatchEvent(new Event('input', { bubbles: true })); details.open = true; } });
      });
    });
    f.addEventListener('input', function () { draw(); if (heldSame && same_() !== heldSame) { heldSame = ''; twice.hidden = true; } }); f.addEventListener('change', draw);
    var twice = document.createElement('p'); twice.className = 'qm-note'; twice.setAttribute('role', 'alert'); twice.hidden = true; $('.fact', f).insertAdjacentElement('beforebegin', twice);
    draw();

    /* ---- the check: only what we cannot do without */
    function mark(n, msg) {
      var w = $('[data-f="' + n + '"]', f), el = f.elements[n], e = w && $('.err', w); if (!w) return;
      w.classList.toggle('bad', !!msg); if (el) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
      if (e) { e.textContent = msg || ''; e.hidden = !msg; }
    }
    function check() {
      var bad = {}, d = val('pickup_date'), phone = val('phone');
      ['pickup', 'delivery'].forEach(function (n) { var k = n + '_city', v = val(k); bad[k] = !v ? 'Add the ' + n + ' city and state.' : val(n + '_zip') || hasState(v) ? '' : 'Add the state too, like Grand Rapids, MI.'; });
      bad.trailer = val('trailer') ? '' : 'Choose a trailer. Not sure is fine.'; bad.pickup_date = d && d < today() ? 'Pick today or a later date.' : '';
      bad.name = val('name') ? '' : 'Add your name.'; bad.phone = phone && phone.replace(/\D/g, '').length < 7 ? 'Check that phone number. Include the area code.' : '';
      Object.keys(bad).forEach(function (k) { mark(k, bad[k]); });
      return ['pickup_city', 'delivery_city', 'trailer', 'pickup_date', 'name', 'phone'].filter(function (k) { return bad[k]; })[0] || '';
    }
    function go(n) {
      var el = f.elements[n]; if (/^(pickup|delivery)_/.test(n) && S && S.on(f)) { S.open(f, n); return; }
      if (details.contains(el)) details.open = true; if (whoBox.contains(el)) named(true); el.focus();
    }
    function trucks() { return trucksSay(count(val('trucks')), val('first_truck'), val('minutes_apart')); }
    function flat(x) { return trim(x).toLowerCase().replace(/\s+/g, ' '); }
    function notes(own) { var t = trucks(), i = $('#qm-line', f), l = i ? trim(i.value) : ''; if (l && flat(own).indexOf(flat(l)) < 0) own = l + (own ? '\n' + own : '');      // the whole line always goes along, also when the notes were typed over
       return t ? t + (own ? '\n' + own : '') : own; }
    function text(screen) {      // on the screen: what the customer wrote, without the two lines that only the office needs
      var a = [], st = S ? S.words(f) : '', op = M ? M.words(f) : '';
      FIELDS.forEach(function (p) {
        var x = screen && (p[0] === 'portal_email' || p[0] === 'source' || (st && /^(pickup|delivery)_/.test(p[0]))) ? '' : val(p[0]); if (p[0] === 'trucks' && count(x) < 2 || /^(first_truck|minutes_apart)$/.test(p[0]) && count(val('trucks')) < 2) x = '';
        if (x && screen && /_date$/.test(p[0])) x = L.fdate(x) || x; if (x && p[0] === 'first_truck') x = clock(x); if (x) a.push(p[1] + ': ' + x);
      });
      var m = screen ? val('description') : notes(val('description')); return (st ? st + '\n\n' : '') + (op ? op + '\n\n' : '') + a.join('\n') + (m ? '\n\nNotes:\n' + m : '');
    }
    /* Only what was typed goes out. A ZIP typed behind the town goes in its own box. */
    function fields(fd) {
      var seen = {}; if (M && S && S.on(f)) seen.delivery_date = 1;      // the stops say it themselves
      [].forEach.call(f.elements, function (el) {
        var n = el.name, v; if (!n || n === 'botcheck' || el.type === 'submit' || el.type === 'file' || seen[n]) return; seen[n] = 1; v = val(n);
        if (n === 'trucks') v = count(v) > 1 ? String(count(v)) : ''; if (/^(first_truck|minutes_apart)$/.test(n) && count(val('trucks')) < 2) v = ''; if (v) fd.append(n, v);
      });
      ['pickup', 'delivery'].forEach(function (k) { var m = /^(.*?[a-z.,)])[\s,]+(\d{5}(?:-\d{4})?)$/i.exec(val(k + '_city')); if (m && !val(k + '_zip')) { fd.set(k + '_city', m[1].replace(/[\s,]+$/, '')); fd.set(k + '_zip', m[2]); } });
      var d = notes(val('description')); if (d) fd.set('description', d);
      if (M) M.put(fd, f); if (S) S.put(fd, f); return fd;
    }
    function same_() { return hash(text(true).toLowerCase().replace(/\s+/g, ' ')); }
    function finish(mode, sig, ref) {
      var st = S && S.read(f), a = val('pickup_city'), z = val('delivery_city'), words = text(true), r = { id: id(), at: Date.now(), sig: sig, pickup: a, delivery: z, stops: st ? st.length : 0, trailer: val('trailer'), trailer2: M ? M.get(f).trailer2 : '', trucks: count(val('trucks')), day: val('pickup_date'), urgent: !!val('urgent'), words: words }; if (ref) r.ref = ref;
      $('#pt-sum', card).textContent = words; o.setCarry(null); shut(); if (M) M.sent(f);
      if (mode === 'real') { sent.add(r); if (o.quotes) o.quotes().then(function (q) { sent.knew(r.id, q); }, function () { /* then the day decides */ }); var n = { name: val('name'), company: val('company'), phone: val('phone') }; if (o.know && (n.name !== trim(me.name) || n.company !== trim(me.company) || n.phone !== trim(me.phone))) o.know(n); }
      app.say(window.EFGApp.received(card, mode)); if (o.after) o.after(mode === 'real' ? r : null, card);
    }
    function busy(on) { btn.disabled = on; btn.textContent = on ? 'Sending\u2026' : label; if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy'); }
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (btn.disabled) return; if (fail) fail.hidden = true;
      if (M && M.ready && M.ready(f)) { M.ready(f).then(function () { f.requestSubmit(); }); return; }      // Send right after the line was typed: it is read first
      var bad = check(); if (bad) { go(bad); return; }
      if (val('botcheck')) { $('#pt-sum', card).textContent = text(true); o.setCarry(null); app.say(window.EFGApp.received(card, 'real')); return; }       // a robot filled the hidden field: look like it worked, send nothing
      if (M && M.hold(f)) return;      // a day that is gone, or a PO we have seen: it is asked once
      var sig = same_(), was = sent.same(sig);
      if (was && heldSame !== sig) { heldSame = sig; twice.textContent = 'You already sent this one ' + when(was.at) + ', and it is waiting for your rate. If you want to send it a second time, press Send once more.'; twice.hidden = false; return; }
      busy(true);
      o.send(f, { subject: (U && val('urgent') ? U.start : '') + 'Portal quote request: ' + val('name') + (val('company') ? ' at ' + val('company') : ''), fields: fields, text: text }).then(function (m) { busy(false); if (m) finish(m.how || m, sig, m.ref); else if (fail) { fail.hidden = false; fail.focus(); } }, function () { busy(false); if (fail) { fail.hidden = false; fail.focus(); } });
    });
    f.addEventListener('input', function (e) {
      var w = e.target.closest ? e.target.closest('[data-f]') : null; if (w && w.classList.contains('bad')) mark(w.getAttribute('data-f'), '');
      if (/_zip$/.test(e.target.name)) mark(e.target.name.replace('_zip', '_city'), '');
    });
    $('.again', done).addEventListener('click', function () { ask(o); });
  }

  /* ================================================================ one request that was sent */
  function request(app, rid, o) {
    var r = sent.one(rid);
    if (!r) { app.mount('<div class="pt-card pt-wide"><h2 data-focus tabindex="-1">This request is not on this device</h2><p class="pt-lede">Requests you send from another device are in your email. We have them all the same.</p><a class="btn line" href="#/loads">Back to your loads</a></div>', 'quote', 'Request'); return; }
    app.mount('<div class="pt-card pt-wide"><a class="more pt-back" href="#/loads">Loads</a><h2 data-focus tabindex="-1">Your request, ' + lane(r) + '</h2><p class="pt-lede"><b>Sent ' + esc(when(r.at)) + '. ' + (r.quote ? 'Your rate is here' : status(r)) + '.</b> ' + (r.quote ? '<a href="#/quotes/' + esc(r.quote) + '">Open the quote</a>' : mailedBy(r) ? 'Can\u2019t find it? Send us a message.' : PROMISE) + '</p>' +
      (r.words ? '<h3 class="qk-h">What you sent</h3><pre class="qk-pre">' + esc(r.words) + '</pre>' : '<p class="pt-none">What you typed was cleared from this device when you signed out. We have it.</p>') +
      '<div class="lp-two"><a class="btn line" href="#/messages/' + esc(r.id) + '">Change something or ask</a><button class="btn line" id="qk-drop" type="button">Take it off this list</button></div><p class="lp-src qk-src">This is what you sent from this device. ' + (o && o.sample ? 'In the sample it stays in this page.' : 'Taking it off the list does not cancel it. To cancel, send us a message.') + '</p></div>', 'quote', 'Your request');
    $('#qk-drop').addEventListener('click', function () { sent.drop(r.id); location.hash = '#/loads'; });
  }

  /* ================================================================ quotes. A small page of its own: when assets/quote-page.js (window.EFGQuotes) is on the page, that one draws instead (portal.js asks for it first). */
  function money(c) { if (typeof c !== 'number' || !(c > 0)) return ''; var r = c % 100; return '$' + commas(Math.floor(c / 100)) + (r ? '.' + ('0' + r).slice(-2) : ''); }
  function row(k, v) { return v ? '<div class="row"><b>' + k + '</b><span>' + v + '</span></div>' : ''; }
  var STANDS = { won: ['Booked', 'This load is booked with EFG. Follow it under Loads.'], taken: ['Accepted', 'We have your yes. Nothing is booked until EFG confirms.'], updating: ['Being updated', 'We are updating this quote.'], refused: ['Not available', 'We can\u2019t do this one as quoted. Ask again and we send a new rate.'],
    replaced: ['Replaced', 'A newer version took its place.'], expired: ['Expired', 'This quote has expired. Ask again and we send a new rate.'], closed: ['Closed', 'This quote is closed.'], open: ['Quoted', ''] };
  function stand(q) { return q.said && q.said.said === 'yes' && (q.said.version == null || q.version == null || +q.said.version === +q.version) && q.stands === 'open' ? 'taken' : STANDS[q.stands] ? q.stands : 'closed'; }
  function mailed(app) {
    app.mount('<div class="pt-card pt-wide"><a class="more pt-back" href="#/loads">Loads</a><h2 data-focus tabindex="-1">Your quote is in our email to you</h2><p class="pt-lede">We send each quote by email, and you can say yes by answering it. Can\u2019t find it? Send us a message and we send it again.</p><div class="lp-two"><a class="btn" href="#/messages">Send a message</a><a class="btn line" href="#/quotes/new">Get a new quote</a></div>' + window.EFGApp.who() + '</div>', 'quote', 'Quote');
  }
  /* one(app, q, o)   o.say(q, 'yes') -> Promise<{ok}>.  o.again(q): ask for it again. */
  function one(app, q, o) {
    var k = stand(q), s = STANDS[k], open = k === 'open', rate = money(q.total_cents), n = +q.trucks > 1 ? +q.trucks : 0, each = n && q.per_truck, size = [q.pieces ? many(+q.pieces, 'piece', 'pieces') : '', q.weight_lb ? commas(q.weight_lb) + ' lb' : '', q.size].filter(Boolean).join(', ');
    app.mount('<div class="pt-card pt-wide qv"><a class="more pt-back" href="#/loads">Loads</a><div class="pt-lh"><div><h2 data-focus tabindex="-1">' + lane(q) + '</h2><p class="pt-refs"><span class="pt-ref">Quote ' + esc(q.quote) + '</span></p></div><span class="pt-chip" data-s="' + (open ? 'you' : k) + '">' + s[0] + '</span></div>' +
      (rate ? '<p class="qv-rate"><b>' + rate + '</b><span>' + (o.sample ? 'A made-up rate. ' : '') + (each ? 'For each of the ' + n + ' trucks' : 'For this load') + (q.valid_until && open ? '. Good until ' + esc(L.fdate(q.valid_until)) : '') + '.</span></p>' : '') +
      (s[1] ? '<p class="qv-say" role="status">' + s[1] + '</p>' : '') +
      (open ? '<div class="lp-two qv-go"><button class="btn" id="qv-yes" type="button">Accept this quote</button><a class="btn line" href="#/messages/quote-' + esc(q.quote) + '">Ask about this</a></div><div class="qv-sure" id="qv-sure" hidden><p><b>Accept ' + (rate || 'this quote') + (each ? ' for each of the ' + n + ' trucks' : '') + '?</b> We confirm the truck in writing. Nothing is booked until then.</p><div class="lp-two"><button class="btn" id="qv-send" type="button">Yes, accept</button><button class="btn line" id="qv-no" type="button">Not yet</button></div><p class="err" role="alert" hidden></p></div>' :
        '<div class="lp-two qv-go"><button class="btn line" id="qv-again" type="button">Get this quoted again</button></div>') +
      '<div class="pt-spec qv-spec">' + row('Trailer', esc(q.trailer)) + row('Trucks', n ? String(n) : '') + row('Commodity', esc(q.freight)) + row('Size', esc(size)) + row('Pickup', q.pickup_on ? esc(L.fdate(q.pickup_on)) : '') + row('Delivery', q.delivery_on ? esc(L.fdate(q.delivery_on)) : '') + row('Tarps', esc(q.tarp)) + row('Included', esc(q.included)) + '</div>' +
      window.EFGApp.who() + '</div>', 'quote', 'Quote ' + q.quote);
    var sure = $('#qv-sure'), yes = $('#qv-yes');
    if (yes) { yes.addEventListener('click', function () { $('.qv-go').hidden = true; sure.hidden = false; $('#qv-send').focus(); }); $('#qv-no').addEventListener('click', function () { sure.hidden = true; $('.qv-go').hidden = false; yes.focus(); });
      $('#qv-send').addEventListener('click', function () { var b = this, e = $('.err', sure); b.disabled = true; e.hidden = true; o.say(q, 'yes').then(function (r) { if (!r || !r.ok) throw r; q.said = { said: 'yes' }; one(app, q, o); }).catch(function () { b.disabled = false; e.textContent = 'That did not go through. Press it again, or contact us. It goes only once.'; e.hidden = false; }); }); }
    if ($('#qv-again')) $('#qv-again').addEventListener('click', function () { o.again(q); });
  }
  /* Everything they asked for, newest first: the quotes the office shows, and the requests sent from this device. */
  function history(app, q) {
    var made = q && q.on === true && Array.isArray(q.quotes) ? q.quotes.filter(function (x) { return x && x.quote; }) : [], asked = all().filter(function (r) { return r.kind !== 'note'; }), wait = sent.waiting(q).map(function (r) { return r.id; });
    app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Your requests and quotes</h2></div><section class="ap-p">' + (made.length || asked.length ? '<ul class="ap-ql">' + made.map(function (x) { return quoteLine(x); }).join('') + asked.filter(function (r) { return !r.quote; }).map(function (r) { return line(r, wait.indexOf(r.id) >= 0); }).join('') + '</ul>' : '<p class="pt-none">Nothing here yet. A request you send from this device shows here.</p>') +
      '<p class="lp-src qk-src">' + (made.length ? 'Each quote is also in the email we sent you.' : 'We send each quote by email.') + '</p><p class="ap-act"><a class="btn" href="#/quotes/new">Get a quote</a></p></section>', 'quotes', 'Your requests and quotes');
  }
  function quoteLine(x) { var k = stand(x); return '<li><a href="#/quotes/' + encodeURIComponent(x.quote) + '"><b>' + esc(quoteName(String(x.quote))) + '</b><span class="ap-ql-l">' + lane(x) + '</span><span class="ap-ql-s">' + (k === 'open' ? 'Your rate is ready' + (L.fdate(x.valid_until) ? '. Good until ' + esc(L.fdate(x.valid_until)) : '') : STANDS[k][0]) + '</span>' + (x.trailer ? '<span class="ap-ql-k">' + (x.trucks > 1 ? +x.trucks + ' trucks, ' : '') + esc(x.trailer) + '</span>' : '') + '</a></li>'; }

  function quoteName(n) { return 'Quote ' + (/^\d+$/.test(n) ? 'Q-' : '') + n; }
  /* What we need to run a load that was accepted. The office has no boxes for it yet, so it goes as a message with the lines ready to fill in. */
  var DETAILS = ['Pickup', 'Delivery'].map(function (k) { return k.toUpperCase() + '\nStreet address: \nContact, with phone or email: \nHours: \nFirst come first served, or by appointment: '; }).join('\n\n') + '\n\nPO number: ';
  /* ================================================================ Messages: who to contact, and one box to write in. Email stays the main way: the answer comes there. */
  function messages(o, at, time) {      // time: the hour that was picked on the load
    var app = o.app, live, at_ = at; try { at_ = decodeURIComponent(at || ''); } catch (e) { /* as it stands */ }
    app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Messages</h2></div><div class="ap-secs"><section class="ap-p">' + window.EFGApp.who() + '<form class="msgf" id="ms-f" novalidate><div class="fld"><label for="ms-about">About</label><select id="ms-about"><option value="">Something else</option></select></div>' +
      '<div class="fld"><label for="ms-t">Your message</label><textarea id="ms-t" rows="5" maxlength="3500"></textarea><p class="err" role="alert" hidden></p></div><p class="fail" role="alert" tabindex="-1" hidden>That did not go through. What you typed is still here. Contact us at the number above, or press Send again.</p><div class="fact"><button class="btn send" type="submit">Send the message</button></div></form>' +
      '<p class="lp-src qk-src">We answer by email' + (o.me && o.me.email ? ', to <b>' + esc(o.me.email) + '</b>' : '') + '.</p></section>' + '<section class="ap-p" id="ms-sent" hidden><h3>What you wrote from this device</h3><ul class="ms-l"></ul></section></div>', 'messages', 'Messages');
    var f = $('#ms-f'), sel = $('#ms-about'), t = $('#ms-t'), err = $('.err', f), fail = $('.fail', f), btn = $('button', f), hist = $('#ms-sent'); live = app.now();
    function opt(v, w) { var x = document.createElement('option'); x.value = v; x.textContent = w; sel.insertBefore(x, sel.lastElementChild); if (v === at_) sel.value = v; }
    if (time && time !== 'details') t.value = 'Please contact me about this load. Contact me at: ' + time + '.';
    function text_(r) { return (r.pickup || '') + ' to ' + (r.delivery || ''); }
    if (/^quote-/.test(at_)) opt(at_, quoteName(at_.slice(6))); if (time === 'details') t.value = DETAILS;
    all().filter(function (r) { return r.kind !== 'note'; }).slice(0, 8).forEach(function (r) { opt(r.id, 'Request, ' + text_(r)); });
    o.loads().then(function (list) { if (live()) (list || []).slice(0, 60).forEach(function (l) { opt(String(l.uid || l.id), 'Load ' + l.id + (L.lane(l) ? ', ' + L.lane(l) : '')); }); }, function () { /* the box still works */ });
    function draw() { var a = all().filter(function (r) { return r.kind === 'note'; }); hist.hidden = !a.length; $('ul', hist).innerHTML = a.slice(0, 10).map(function (r) { return '<li><b>' + esc(r.about || 'Message') + '</b><span class="lp-src">Sent ' + esc(when(r.at)) + '</span>' + (r.words ? '<q>' + esc(r.words) + '</q>' : '') + '</li>'; }).join(''); }
    draw();
    t.addEventListener('input', function () { err.hidden = true; t.removeAttribute('aria-invalid'); });
    f.addEventListener('submit', function (e) {
      e.preventDefault(); if (btn.disabled) return; fail.hidden = true; var w = trim(t.value), about = sel.value ? sel.options[sel.selectedIndex].text : '';
      if (!w) { err.textContent = 'Type your message first.'; err.hidden = false; t.setAttribute('aria-invalid', 'true'); t.focus(); return; }
      btn.disabled = true; btn.textContent = 'Sending\u2026';
      o.write({ about: about, text: w }).catch(function () { return false; }).then(function (good) {
        if (!live()) return; btn.disabled = false; btn.textContent = 'Send the message'; if (!good) { fail.hidden = false; fail.focus(); return; }
        sent.add({ id: id(), kind: 'note', at: Date.now(), about: about, words: w }); t.value = ''; draw();
        var p = $('.ms-ok', f) || document.createElement('p'); p.className = 'ms-ok'; p.tabIndex = -1; p.textContent = o.sample ? 'This is the sample, so nothing was sent. On your own portal, Luke has it now and answers by email.' : 'Sent. Luke has it, and answers by email.'; f.appendChild(p); p.focus(); app.say(p.textContent);
      });
    });
  }

  /* ================================================================ the name and the company, asked once after the first sign-in */
  function hello(o) {
    o.app.mount('<div class="pt-card hi"><h2 data-focus tabindex="-1">Who are we working with?</h2><p class="pt-lede">We ask once. Your quotes and papers carry these.</p><form class="msgf" id="hi-f" novalidate><div class="fld"><label for="hi-n">Your name</label><input id="hi-n" type="text" autocomplete="name" autocapitalize="words" maxlength="120"><p class="err" role="alert" hidden></p></div>' +
      '<div class="fld"><label for="hi-c">Company</label><input id="hi-c" type="text" autocomplete="organization" autocapitalize="words" maxlength="120"></div><div class="fact"><button class="btn send" type="submit">Continue</button><button class="pt-linkbtn" id="hi-no" type="button">Not now</button></div></form></div>', 'hello', 'Welcome');
    var n = $('#hi-n'), c = $('#hi-c'), e = $('#hi-f .err'); if (o.me.company) c.value = o.me.company; if (o.me.name) n.value = o.me.name;
    n.addEventListener('input', function () { e.hidden = true; n.removeAttribute('aria-invalid'); });
    $('#hi-f').addEventListener('submit', function (x) { x.preventDefault(); if (!trim(n.value)) { e.textContent = 'Add your name.'; e.hidden = false; n.setAttribute('aria-invalid', 'true'); n.focus(); return; } o.done({ name: trim(n.value), company: trim(c.value) }); });
    $('#hi-no').addEventListener('click', function () { o.done(null); });
  }

  window.EFGFront = { sent: sent, mailedBy: mailedBy, when: when, line: line, quoteLine: quoteLine, ask: ask, request: request, one: one, mailed: mailed, history: history, messages: messages, hello: hello, stand: stand, trucksSay: trucksSay, over: over, promise: PROMISE };
})();
