/* Loads with more than two stops: the list of stops, its checks, its words, and the cards a person fills. Plain JavaScript, no libraries, no server.
 *
 * Used by the quote request in the portal (portal.js), the same request in the sample (portal-sample.js), the public one (send-a-load.html, with site.js and quote-tools.js) and "Add or drop a stop" on a load (load-page.js).
 * A load with a pickup and a delivery is not touched by this file: its form looks, checks and sends as if the file were not there, but for one quiet button.
 *
 * THE LIST   [{ seq, kind, city, state, zip, site, contact, phone, day, from, to, pieces, what, note, saved, id }]. Only kind and city are needed, an empty key is left out. Our office reads the same list; tools/stops.cases.json holds the cases both sides are tested on.
 *            pieces is one number: it goes ON at a pickup and comes OFF at a delivery.
 * HOW IT GOES   As plain words at the top of the notes, always. Also as the list itself, but only when SEND_LIST below is on.
 */
(function (root) {
  'use strict';
  /* Our office cannot take the list yet. Turn this on when it can (its file 007520 is live), and raise ?v= of this file. The words at the top of the notes go either way. */
  var SEND_LIST = false;
  var MAX = 6, LONG = 6000, CAP = { city: 80, zip: 10, site: 80, contact: 80, phone: 40, what: 120, note: 300 };

  /* ================================================================ the list, without a page */
  function line(x) { return String(x == null ? '' : x).replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/ {2,}/g, ' ').replace(/^ +| +$/g, ''); }
  var CODES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS NT NU ON PE QC SK YT'.split(' ');
  var NAMES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME',
    maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK',
    oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', 'west virginia': 'WV', virginia: 'VA', washington: 'WA', wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC',
    ontario: 'ON', quebec: 'QC', manitoba: 'MB', saskatchewan: 'SK', alberta: 'AB', 'british columbia': 'BC', 'new brunswick': 'NB', 'nova scotia': 'NS', newfoundland: 'NL', 'prince edward island': 'PE' };
  var FULL = new RegExp('^(.+?)(,\\s*|\\s+)(' + Object.keys(NAMES).join('|') + ')$', 'i');
  /* "Gary, IN 46402" -> {city, state, zip}. A state we cannot tell stays in the city, as it was typed. */
  function place(text) {
    var t = line(text), o = {}, m = /^(.*?\S)[,\s]+(\d{5}(?:-\d{4})?|[a-z]\d[a-z] ?\d[a-z]\d)$/i.exec(t.replace(/[,\s]+(?:usa|canada)\.?$/i, ''));
    if (m) { o.zip = m[2].toUpperCase(); t = m[1]; } else if (/[,\s]+(?:usa|canada)\.?$/i.test(t)) t = t.replace(/[,\s]+(?:usa|canada)\.?$/i, '');
    t = t.replace(/[,\s]+$/, '');
    m = /^(.*?[^,\s])(?:\s*,\s*|\s+)\(?([a-z])\.? ?([a-z])\.?\)?$/i.exec(t);
    if (m && /\s|,/.test(t.slice(m[1].length, m[1].length + 1)) && CODES.indexOf((m[2] + m[3]).toUpperCase()) >= 0) { o.city = m[1]; o.state = (m[2] + m[3]).toUpperCase(); }
    else if ((m = FULL.exec(t)) && (/,/.test(m[2]) || !/^(washington|virginia|new york)$/i.test(m[3]))) { o.city = m[1]; o.state = NAMES[m[3].toLowerCase()]; }      // "Fort Washington" is a town
    else o.city = t;
    return o;
  }
  function isDay(v) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v || ''), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3])); return !!d && d.toISOString().slice(0, 10) === v; }
  function isTime(v) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(v || ''); }
  /* What was typed in the box of pieces: the first number in it. "2 coils and 3" is 2, "1,200" is 1200. */
  function number(v) { return ((/\d+/.exec(String(v || '').replace(/(\d),(?=\d{3}(?!\d))/g, '$1')) || [''])[0]).replace(/^0+/, '').slice(0, 4); }
  /* One stop as it was typed: every key in its right shape or not there at all. */
  function tidy(s) {
    var o = {}, k, v;
    if (!s || typeof s !== 'object' || Array.isArray(s)) return o;
    if (s.kind === 'pickup' || s.kind === 'delivery') o.kind = s.kind;
    v = line(s.city).slice(0, CAP.city); if (v) o.city = v;
    v = line(s.state).toUpperCase(); if (CODES.indexOf(v) >= 0) o.state = v;
    ['zip', 'site', 'contact', 'phone'].forEach(function (n) { var t = line(s[n]).slice(0, CAP[n]); if (t) o[n] = t; });
    if (isDay(s.day)) o.day = s.day;
    if (isTime(s.from)) o.from = s.from; if (isTime(s.to)) o.to = s.to;
    v = typeof s.pieces === 'number' ? s.pieces : /^\d{1,4}$/.test(line(s.pieces)) ? +line(s.pieces) : 0; if (v === Math.floor(v) && v >= 1 && v <= 9999) o.pieces = v;
    ['what', 'note'].forEach(function (n) { var t = line(s[n]).slice(0, CAP[n]); if (t) o[n] = t; });
    ['saved', 'id'].forEach(function (n) { if (typeof s[n] === 'string' && /^[\w-]{1,64}$/.test(s[n])) o[n] = s[n]; });
    return o;
  }
  /* A list that can be used, numbered 1, 2, 3 in its own order, or null: not a list, more than six, fewer than two, or a stop with no kind or no city. */
  function clean(list) {
    var a = list;
    if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { a = null; } }
    if (!Array.isArray(a) || a.length < 2 || a.length > MAX) return null;
    a = a.map(tidy); if (!a.every(function (s) { return s.kind && s.city; })) return null;
    return a.map(function (s, i) { var o = { seq: i + 1 }, k; for (k in s) o[k] = s[k]; return o; });
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function sayDay(d, year) { return isDay(d) ? MON[+d.slice(5, 7) - 1] + ' ' + +d.slice(8) + (year ? ', ' + d.slice(0, 4) : '') : ''; }
  function sayTime(t) { var h = +t.slice(0, 2); return (h % 12 || 12) + t.slice(2) + ' ' + (h < 12 ? 'AM' : 'PM'); }
  function hours(s) { return s.from && s.to ? sayTime(s.from) + ' to ' + sayTime(s.to) : s.from ? 'from ' + sayTime(s.from) : s.to ? 'by ' + sayTime(s.to) : ''; }
  function town(s) { return s.city + (s.state ? ', ' + s.state : ''); }
  function many(n) { return n + (n === 1 ? ' piece' : ' pieces'); }
  /* A stop with details and no city. They cannot stand in the notes of a plain load, for nobody could tell where they belong. A day alone is not a detail: the form keeps it. */
  function lost(s) { var x = {}, k; if (s.city) return false; for (k in s) if (k !== 'day') x[k] = s[k]; return !!(s.zip || facts(x)); }
  function name(s) { return s.kind === 'delivery' ? 'Delivery' : 'Pickup'; }
  /* What is known of a stop beside its town, as short sentences. */
  function facts(s) {
    var out = [], when = [sayDay(s.day, true), hours(s)].filter(Boolean).join(', '), load = [s.pieces ? many(s.pieces) : '', s.what].filter(Boolean).join(', ');
    if (s.site) out.push('Site: ' + s.site);
    if (s.contact || s.phone) out.push('Contact: ' + [s.contact, s.phone].filter(Boolean).join(', '));
    if (when) out.push(when.charAt(0).toUpperCase() + when.slice(1));
    if (load) out.push((s.kind === 'delivery' ? 'Off: ' : 'On: ') + load);
    if (s.note) out.push('Note: ' + s.note);
    return out.map(function (t) { return /[.!?]$/.test(t) ? t : t + '.'; }).join(' ');
  }
  /* The words at the top of the notes. Our office finds them by the first line and by "1. Pickup: ", so the shape is fixed. */
  function text(list) {
    return 'Stops, in this order (' + list.length + '):\n' + list.map(function (s, i) { var w = town(s) + (s.zip ? ' ' + s.zip : ''), f = facts(s); return (i + 1) + '. ' + name(s) + ': ' + w + (/\.$/.test(w) ? '' : '.') + (f ? ' ' + f : ''); }).join('\n');
  }
  /* What is wrong with a list, in the order of the stops: [{stop, key, say, once}]. once: it is asked one time, and may be right. A box that is empty is never wrong, but for the city. */
  function problems(list) {
    var out = [], n = list.length, on = 0, counts = true, dated = 0;
    function bad(i, key, say, once) { var p = { stop: i + 1, key: key, say: say }; if (once) p.once = true; out.push(p); }
    list.forEach(function (s, i) {
      var up = list[i - 1];
      if (!s.city) bad(i, 'city', 'What city is stop ' + (i + 1) + ' in?');
      if (!i && s.kind === 'delivery') { bad(i, 'kind', 'The first stop has to be a pickup. Move a pickup to the top.'); counts = false; }
      if (i === n - 1 && i && s.kind === 'pickup') { bad(i, 'kind', 'The last stop has to be a delivery.'); counts = false; }
      if (!s.pieces) counts = false;
      if (counts && s.kind === 'pickup') on += s.pieces;
      else if (counts && s.pieces > on) { bad(i, 'pieces', 'Stop ' + (i + 1) + ' drops ' + many(s.pieces) + ', but ' + (on ? 'only ' + on + (on === 1 ? ' is' : ' are') : 'none are') + ' on the truck by then.'); counts = false; }
      else if (counts) on -= s.pieces;
      if (counts && i === n - 1 && on > 0) bad(i, 'left', many(on) + (on === 1 ? ' is' : ' are') + ' never dropped. Is that right?', true);
      if (s.day) { if (dated && s.day < list[dated - 1].day) bad(i, 'day', 'Stop ' + (i + 1) + ' is a day before stop ' + dated + '. Check the dates or the order.'); dated = i + 1; }
      if (s.from && s.to && s.to < s.from) bad(i, 'to', 'Does this window run past midnight?', true);      // a dock that receives at night
      if (up && up.kind === s.kind && up.city && s.city && town(up).toLowerCase() === town(s).toLowerCase() && !(up.site && s.site && up.site.toLowerCase() !== s.site.toLowerCase())) bad(i, 'same', 'Stops ' + i + ' and ' + (i + 1) + ' are the same. Send both?', true);
    });
    return out;
  }
  /* The hour at the stop itself. A time with its own offset says it. One in UTC is turned by the state, with the office's own table; a state that is not in it gives nothing. */
  var ZONES = { 'America/New_York': 'CT DE DC FL GA IN KY ME MD MA MI NH NJ NY NC OH PA RI SC VT VA WV', 'America/Chicago': 'AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI', 'America/Phoenix': 'AZ', 'America/Denver': 'CO MT NM UT WY', 'America/Boise': 'ID', 'America/Los_Angeles': 'CA NV OR WA', 'America/Anchorage': 'AK', 'Pacific/Honolulu': 'HI' };
  var TWO = 'AK FL ID IN KS KY MI ND NE OR SD TN TX'.split(' ');      // states with two time zones: the table has one, so the hour can be one off
  function unsure(iso, state) { return /(Z|00:?00)$/.test(iso || '') && TWO.indexOf(state) >= 0; }
  function clockAt(iso, state) {
    var m = /T(\d\d:\d\d)[\d:.]*(Z|[+-]\d\d:?\d\d)$/.exec(iso || ''), z = Object.keys(ZONES).filter(function (k) { return state && ZONES[k].split(' ').indexOf(state) >= 0; })[0];
    if (!m) return ''; if (m[2] !== 'Z' && !/00:?00$/.test(m[2])) return m[1];
    return z ? new Date(iso).toLocaleTimeString('en-GB', { timeZone: z, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : '';
  }

  var pure = { place: place, clean: clean, text: text, problems: problems, clockAt: clockAt, unsure: unsure, count: number, sendsList: SEND_LIST, max: MAX };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ the cards */
  var doc = root.document, count = 0;
  function el(tag, a, kids) { var e = doc.createElement(tag), k; for (k in a || {}) if (k === 'text') e.textContent = a[k]; else if (a[k] != null) e.setAttribute(k, a[k]); (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; }
  function find(s, e) { return e.querySelector(s); }
  function button(cls, t, fn, label) { var b = el('button', { type: 'button', 'class': cls, text: t, 'aria-label': label }); b.addEventListener('click', fn); return b; }
  function localToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* Days a dock is often closed: a word beside the day, never a stop. */
  function closed(d) {
    if (!isDay(d)) return ''; var w = new Date(d + 'T12:00:00Z').getUTCDay();
    if (/^\d-(01-01|07-04|12-25)$|^1-05-(2[5-9]|3[01])$|^1-09-0[1-7]$|^4-11-2[2-8]$/.test(w + d.slice(4))) return sayDay(d) + ' is a holiday. Is the site open?';
    return w === 0 || w === 6 ? sayDay(d) + ' is a ' + (w ? 'Saturday' : 'Sunday') + '. Is the site open?' : '';
  }
  var wide = root.matchMedia ? root.matchMedia('(min-width:900px)') : { matches: false };
  var BOXES = ['day', 'from', 'to', 'site', 'zip', 'contact', 'phone', 'pieces', 'what', 'note'];

  /* board(host, o): the cards in host.  o.changed()  something about the list is different.  o.min  the fewest cards (2).  o.pair()  two cards that make a plain load are left.  o.ask  the stops of a load that runs: what is on it already is not asked about.  o.more()  what stands in place of the button at six. */
  function board(host, o) {
    var uid = 'st' + (++count), cards = [], saved = [], asked = {}, made = 0;
    var ol = el('ol', { 'class': 'st-list' }), live = el('p', { 'class': 'st-live', role: 'status', 'aria-live': 'polite' }), full = el('p', { 'class': 'st-full', text: 'More than 6 stops? Tell us in the notes.', hidden: '' });
    var add = button('st-add', 'Add a stop', function () { addOne(); });
    host.appendChild(ol); host.appendChild(add); host.appendChild(full); host.appendChild(live);

    function say(t) { live.textContent = ''; setTimeout(function () { live.textContent = t; }, 30); }
    function at(c) { return cards.indexOf(c); }
    function raw(c) {      // as typed: a stop can be half done
      if (c.locked) return c.was;
      var p = place(c.f.city.value), s = { kind: c.kind, city: p.city, state: p.state, zip: line(c.f.zip.value) || p.zip, saved: c.saved, id: c.id };
      BOXES.forEach(function (k) { if (k !== 'zip') s[k] = k === 'pieces' ? number(c.f[k].value) : c.f[k].value; });
      return tidy(s);
    }
    function blank(c) { return !c.locked && !line(c.f.city.value) && BOXES.every(function (k) { return !line(c.f[k].value); }); }
    function list() { return cards.map(function (c, i) { var o = { seq: i + 1 }, s = raw(c), k; for (k in s) o[k] = s[k]; return o; }); }
    function sum(c) {      // the closed card, in one line
      var s = raw(c), i = at(c) + 1, bits = [name(s) + (s.city ? ', ' + town(s) : '')];
      if (s.day) bits.push(sayDay(s.day)); if (s.pieces) bits.push(many(s.pieces) + (s.kind === 'delivery' ? ' off' : ' on'));
      if (c.status) bits.push(c.status);
      return i + '. ' + bits.join('. ') + '.';
    }
    /* Everything that hangs on the place in the list or on the kind. */
    function draw() {
      cards.forEach(function (c, i) {
        var n = i + 1, who = 'stop ' + n;
        c.li.setAttribute('aria-label', 'Stop ' + n + ' of ' + cards.length); c.num.textContent = n;
        c.head.textContent = c.open ? 'Stop ' + n : sum(c); if (c.locked) return;
        c.head.setAttribute('aria-expanded', c.open ? 'true' : 'false'); c.body.hidden = !c.open; c.li.setAttribute('data-open', c.open ? '1' : '0');
        c.up.disabled = i <= floor(c); c.down.disabled = i === cards.length - 1; c.rm.hidden = cards.length <= (o.min || 2);
        c.up.setAttribute('aria-label', 'Move ' + who + ' up'); c.down.setAttribute('aria-label', 'Move ' + who + ' down'); c.rm.setAttribute('aria-label', 'Remove ' + who);
        c.kinds.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-k') === c.kind ? 'true' : 'false'); });
        c.lab.pieces.textContent = c.kind === 'delivery' ? 'Pieces off' : 'Pieces on';
      });
      add.hidden = cards.length >= MAX; full.hidden = !add.hidden;
    }
    function mark(c, key, t) {
      if (c.locked) return; c.err.textContent = t || ''; c.err.hidden = !t;
      var by = c.f[key] ? c.f[key].closest('.st-2,.st-row') || c.f[key].parentNode : c.kinds[0].parentNode; if (t && by.nextSibling !== c.err) by.parentNode.insertBefore(c.err, by.nextSibling);      // under the box it is about
      Object.keys(c.f).forEach(function (k) { if (t && k === key) { c.f[k].setAttribute('aria-invalid', 'true'); c.f[k].setAttribute('aria-describedby', c.err.id); } else if (c.f[k].hasAttribute('aria-invalid')) { c.f[k].removeAttribute('aria-invalid'); c.f[k].removeAttribute('aria-describedby'); } });
      c.li.classList.toggle('bad', !!t);
    }
    function calm() { cards.forEach(function (c) { mark(c, '', ''); }); }
    function changed() { draw(); if (o.changed) o.changed(); }
    function pair() { return cards.length === 2 && cards[0].kind === 'pickup' && cards[1].kind === 'delivery' && !cards.some(function (c) { return lost(raw(c)); }); }      // a stop that waits for its city stays a card, or its details would have no place
    function settle() {      // the list has another shape now
      calm(); changed(); if (pair() && o.pair) { o.pair(); return true; }
      look(); return false;
    }
    /* Two cards that do not make a load, or a stop with details and no city: the words stand there at once, on an open card. */
    function look() {
      var l = cards.length === 2 ? problems(list()).filter(function (p) { var c = cards[p.stop - 1]; return !c.locked && (p.key === 'kind' || p.key === 'city' && lost(raw(c))); }) : [];
      l.forEach(function (p) { cards[p.stop - 1].open = true; }); if (l.length) { draw(); show(l); }
    }
    /* One thing at a time on a card. Gives back what is shown. A question says how to answer yes; the words of the shared cases stay as they are, our office shows them too. */
    function show(list_) {
      var seen = {}, to = { kind: '', left: 'pieces', same: 'city' };
      return list_.filter(function (p) { if (seen[p.stop]) return false; seen[p.stop] = 1; mark(cards[p.stop - 1], to[p.key] == null ? p.key : to[p.key], p.say + (p.once ? ' If so, send it again.' : '')); return true; });
    }
    function go(c, key) {      // to the box that needs a look
      if (c.locked) return; if (!c.open) { c.open = true; draw(); }
      var f = c.f[{ left: 'pieces', same: 'city' }[key] || key]; if (f && c.more.contains(f)) c.more.open = true;
      (f || c.kinds[c.kind === 'delivery' ? 1 : 0]).focus();
    }
    function lay(c) {      // on a wide screen city, day and pieces stand on one row; on a phone the last two are folded away
      var box = wide.matches ? c.row : c.first; if (c.day.parentNode === box) return;
      c.sum.textContent = wide.matches ? 'Times, contact, freight' : 'Date, contact, freight'; box.parentNode.insertBefore(c.warn, box.nextSibling);
      var a = doc.activeElement; box.appendChild(c.day); box.appendChild(c.pcs); if (c.day.contains(a) || c.pcs.contains(a)) { if (!wide.matches) c.more.open = true; a.focus(); }
    }
    function hint(c) { var t = closed(c.f.day.value); c.warn.textContent = t; c.warn.hidden = !t; c.dock.textContent = c.hours ? 'Dock hours: ' + c.hours : ''; c.dock.hidden = !c.hours;
      if (/[^\d,\s]/.test(c.f.pieces.value)) { c.warn.textContent = 'Only the number goes in Pieces. Put the words in Which freight.'; c.warn.hidden = false; }
      c.set.textContent = c.now ? 'On the load: ' + c.now + '.' + (c.unsure ? ' This state has two time zones, so the hours above can be one off.' : '') + (sameWindow(c) ? ' To keep it, leave the times alone.' : '') : ''; c.set.hidden = !c.now; }
    function sameWindow(c) { return c.f.from.value === c.from0 && c.f.to.value === c.to0; }
    function chip(c) { if (c.pick) return; if (!saved.length || c.locked) return;
      var id = uid + '-' + c.no + '-saved', s = el('select', { id: id }, [el('option', { value: '', text: 'Choose one' })].concat(saved.map(function (x) { return el('option', { value: x.item, text: x.name + ', ' + town(x) }); })));
      c.pick = el('div', { 'class': 'fld st-saved' }, [el('label', { 'for': id, text: 'Use a saved address' }), s]); c.body.insertBefore(c.pick, c.body.firstChild); s.value = c.saved || '';
      s.addEventListener('change', function () {      // it fills what the address has. Everything stays open to change
        var x = saved.filter(function (y) { return y.item === s.value; })[0]; c.saved = x ? x.item : undefined; c.hours = x ? line(x.hours) : ''; hint(c); if (!x) return;
        c.f.city.value = town(x); ['site', 'zip', 'note', 'contact', 'phone'].forEach(function (k) { var v = line(k === 'site' ? x.name : x[k]); if (v || k === 'site' || k === 'zip') c.f[k].value = v.slice(0, CAP[k]); });
        mark(c, '', ''); changed(); say('Filled in from ' + line(x.name) + '.');
      });
    }
    function card(s, open) {
      s = s || {}; var no = ++made, id = uid + '-' + no, c = { no: no, kind: s.kind === 'pickup' ? 'pickup' : 'delivery', id: s.id, saved: s.saved, f: {}, lab: {}, open: !!open, locked: !!s.locked, status: s.status || '', was: s.locked ? tidy(s) : null };
      function box(k, label, a, tag) {
        var i = el(tag || 'input', a), l = el('label', { 'for': id + '-' + k, text: label }); i.id = id + '-' + k; if (!tag) i.setAttribute('type', a.type || 'text'); i.setAttribute('autocomplete', 'off');
        if (CAP[k] && k !== 'city') i.setAttribute('maxlength', CAP[k]); c.f[k] = i; c.lab[k] = l; return el('div', { 'class': 'fld st-' + k }, [l, i]);
      }
      c.num = el('span', { 'class': 'st-n', 'aria-hidden': 'true' });
      if (c.locked) {      // the truck was there already: it stands in the list and nothing on it can be changed
        c.head = el('p', { 'class': 'st-h' }); c.li = el('li', { 'class': 'st-c st-lock', tabindex: '-1' }, [el('div', { 'class': 'st-top' }, [c.num, c.head])]); return c;
      }
      c.head = button('st-h', '', function () { c.open = !c.open; draw(); });
      c.grip = el('span', { 'class': 'st-grip', 'aria-hidden': 'true', title: 'Drag to move' });
      c.up = button('st-b', 'Up', function () { move(c, -1, c.up); }); c.down = button('st-b', 'Down', function () { move(c, 1, c.down); }); c.rm = button('st-b st-rm', 'Remove', function () { remove(c); });
      c.kinds = [['pickup', 'Pickup'], ['delivery', 'Delivery']].map(function (k) { var b = button('st-k', k[1], function () { if (c.kind === k[0]) return; c.kind = k[0]; settle(); }); b.setAttribute('data-k', k[0]); return b; });
      var cityBox = box('city', 'City and state', { placeholder: 'City, state', autocapitalize: 'words', maxlength: '120' });
      c.day = box('day', 'Date', { type: 'date', min: localToday() }); c.pcs = box('pieces', '', { inputmode: 'numeric', maxlength: '40' });
      c.warn = el('p', { 'class': 'st-hint', role: 'status', hidden: '' }); c.dock = el('p', { 'class': 'st-hint', hidden: '' }); c.set = el('p', { 'class': 'st-hint', hidden: '' }); c.first = el('div', { 'class': 'st-2 st-first' }); c.row = el('div', { 'class': 'st-row' }, [cityBox]);
      c.more = el('details', { 'class': 'st-more' }, [c.sum = el('summary', { text: 'Date, contact, freight' }), el('div', { 'class': 'st-in' }, [c.first,
        o.ask ? el('p', { 'class': 'st-local', text: 'Local time at the stop' }) : null, el('div', { 'class': 'st-2', role: o.ask ? 'group' : null, 'aria-label': o.ask ? 'Local time at the stop' : null }, [box('from', 'From', { type: 'time' }), box('to', 'To', { type: 'time' })]), c.dock, c.set,
        el('div', { 'class': 'st-2 st-zipr' }, [box('site', 'Site name', { placeholder: 'North yard', autocapitalize: 'words' }), box('zip', 'Zip', {})]),
        el('div', { 'class': 'st-2' }, [box('contact', 'Contact at the site', { autocapitalize: 'words' }), box('phone', 'Phone at the site', { type: 'tel', inputmode: 'tel' })]),
        box('what', 'Which freight', { placeholder: '2 coils' }), box('note', 'Note for this stop', { rows: '2' }, 'textarea')])]);
      c.err = el('p', { 'class': 'err', id: id + '-e', hidden: '' });
      c.body = el('div', { 'class': 'st-body', id: id + '-b' }, [el('div', { 'class': 'st-ks', role: 'group', 'aria-label': 'Pickup or delivery' }, c.kinds), c.err, c.row, c.more]);
      c.head.setAttribute('aria-controls', c.body.id);
      c.li = el('li', { 'class': 'st-c' }, [el('div', { 'class': 'st-top' }, [c.grip, c.num, c.head]), c.body, el('div', { 'class': 'st-bs' }, [c.up, c.down, c.rm])]);
      c.f.city.value = s.city ? town(s) : ''; BOXES.forEach(function (k) { if (s[k] != null) c.f[k].value = s[k]; });
      c.day0 = c.f.day.value; c.from0 = c.f.from.value; c.to0 = c.f.to.value; c.now = s.now || ''; c.unsure = !!s.unsure; c.hours = line(s.hours); c.f.pieces.addEventListener('change', function () { c.f.pieces.value = number(c.f.pieces.value); }); c.li.addEventListener('input', function (e) {
        if (e.target === c.f.pieces && /^\d*$/.test(e.target.value) && number(e.target.value) !== e.target.value) e.target.value = number(e.target.value);      // words stay to be seen until he leaves the box, then the number is kept
        mark(c, '', ''); hint(c); if (o.changed) o.changed();
      });
      lay(c); hint(c); chip(c); drag(c); return c;
    }

    /* ---- add, move, remove */
    function addOne() {
      if (cards.length >= MAX) return;
      cards.forEach(function (c) { if (!c.locked && line(c.f.city.value)) c.open = false; });      // what is filled in becomes one line, so the new one is easy to see
      var c = card({ kind: 'delivery' }, true), i = cards.length && !cards[cards.length - 1].locked ? cards.length - 1 : cards.length; cards.splice(i, 0, c); ol.insertBefore(c.li, ol.children[i] || null);
      calm(); changed(); c.f.city.focus(); say('Stop ' + (i + 1) + ' added. ' + cards.length + ' stops.');
    }
    function put(c, i) { cards.splice(at(c), 1); cards.splice(i, 0, c); ol.insertBefore(c.li, ol.children[i] === c.li ? c.li.nextSibling : cards[i + 1] ? cards[i + 1].li : null); }
    function floor(c) { var i = at(c); while (i > 0 && !cards[i - 1].locked) i--; return i; }      // never above a stop where the truck was already
    function move(c, by, b, to) {
      var i = to == null ? at(c) + by : to; if (i < floor(c) || i >= cards.length || i === at(c)) return;
      put(c, i); if (settle()) return;
      if (b) (b.disabled ? b === c.up ? c.down : c.up : b).focus();
      say((raw(c).city || 'The stop') + ' is now stop ' + (i + 1) + ' of ' + cards.length + '.');
    }
    function drop(c) { var i = at(c); cards.splice(i, 1); ol.removeChild(c.li); return i; }
    function remove(c) {
      if (cards.length <= (o.min || 2)) return; var t = raw(c).city || 'The stop', i = drop(c), next = cards[Math.min(i, cards.length - 1)], asks = cards.length === 2 && cards.filter(function (x) { return !x.locked && lost(raw(x)); })[0];
      if (settle()) return; if (asks) go(asks, 'city'); else if (next.locked) add.focus(); else next.head.focus(); say(t + ' is removed. ' + cards.length + ' stops left.');
    }
    /* Drag is an extra beside Up and Down: the grip only, so a finger anywhere else still scrolls the page. Escape puts it back. */
    function drag(c) {
      c.grip.addEventListener('pointerdown', function (e) {
        if (e.button) return; e.preventDefault(); var y0 = e.pageY, to = at(c), still = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { c.grip.setPointerCapture(e.pointerId); } catch (x) { /* an old browser follows the pointer over the grip only */ }
        c.li.classList.add('st-drag');
        function line_() { cards.forEach(function (x, i) { x.li.classList.toggle('st-over', to < at(c) && i === to); x.li.classList.toggle('st-under', to > at(c) && i === to); }); }
        function moved(v) {
          if (v.clientY < 70) root.scrollBy(0, -14); else if (v.clientY > root.innerHeight - 50) root.scrollBy(0, 14);
          if (!still) c.li.style.transform = 'translateY(' + (v.pageY - y0) + 'px)';
          to = 0; cards.forEach(function (x) { if (x === c) return; var r = x.li.getBoundingClientRect(); if (v.clientY > r.top + r.height / 2) to++; }); to = Math.max(to, floor(c)); line_();
        }
        function end(go_) { c.li.classList.remove('st-drag'); c.li.style.transform = ''; cards.forEach(function (x) { x.li.classList.remove('st-over', 'st-under'); }); ['pointermove', 'pointerup', 'pointercancel'].forEach(function (n, i) { c.grip.removeEventListener(n, [moved, up, off][i]); }); doc.removeEventListener('keydown', esc_, true); if (go_ && to !== at(c)) move(c, 0, null, to); }
        function up() { end(true); } function off() { end(false); } function esc_(k) { if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); end(false); } }
        c.grip.addEventListener('pointermove', moved); c.grip.addEventListener('pointerup', up); c.grip.addEventListener('pointercancel', off); doc.addEventListener('keydown', esc_, true);
      });
    }
    function relay() { if (!host.isConnected) return; cards.forEach(function (c) { if (!c.locked) lay(c); }); }
    if (wide.addEventListener) wide.addEventListener('change', relay); else if (wide.addListener) wide.addListener(relay);

    function set(a) {
      cards.forEach(function (c) { ol.removeChild(c.li); }); cards = []; asked = {};
      a.forEach(function (s) { var c = card(s, !s.locked && !s.city); cards.push(c); ol.appendChild(c.li); }); draw(); look();
    }
    /* Ready to go? A card with nothing in it is taken out, as long as a load is left. The first thing that is wrong gets the cursor, its words stand on its card. */
    function ready() {
      var some = cards.filter(function (c) { return !blank(c); });
      if (some.length < cards.length && some.length >= 2 && some[0].kind === 'pickup' && some[some.length - 1].kind === 'delivery') { cards.filter(blank).forEach(drop); changed(); }
      calm(); draw(); var l = list(), all = problems(l).filter(function (p) { var c = cards[p.stop - 1]; return !c.locked && !(o.ask && p.key === 'to' && sameWindow(c)); }), today = localToday();      // a stop where the truck was already is not his to mend, and a window that is on the load and was left alone is right as it is
      cards.forEach(function (c, i) { if (!c.locked && l[i].day && l[i].day < today && c.f.day.value !== c.day0) all.push({ stop: i + 1, key: 'day', say: 'Pick today or a later date.' }); });
      function key(p) { var c = cards[p.stop - 1]; return JSON.stringify([c.no, p.key, p.say, p.key === 'to' ? c.f.from.value + c.f.to.value : '']); }      // the card, not its number: a question belongs to what he typed there
      var hard = all.filter(function (p) { return !p.once; }), now = hard.length ? hard : all.filter(function (p) { return !asked[key(p)]; });
      if (!now.length) { if (pair() && o.pair) o.pair(); return true; }      // two cards that waited for a city are a plain load now
      now = show(now.sort(function (a, b) { return a.stop - b.stop; })); if (!hard.length) now.forEach(function (p) { asked[key(p)] = 1; });      // only what he has seen counts as asked
      var first = now.filter(function (p) { return !cards[p.stop - 1].locked; })[0]; if (first) go(cards[first.stop - 1], first.key); return false;
    }
    return { list: list, set: set, ready: ready, size: function () { return cards.length; }, add: addOne, say: say, open: function (i, key, t) { var c = cards[i < 0 ? cards.length - 1 : i]; mark(c, key, t); go(c, key); },
      addresses: function (a) { saved = a; cards.forEach(chip); } };
  }

  /* ================================================================ the cards on a quote request */
  var PLAIN = ['pickup_city', 'pickup_zip', 'pickup_date', 'delivery_city', 'delivery_zip', 'delivery_date'];
  /* mount(form, o): puts "Add a stop" under the delivery line.  o.saved() -> Promise of the customer's saved addresses, asked once, when the cards first open. */
  function mount(f, o) {
    if (!f || f.efgBoard) return; o = o || {};
    var row = find('[data-f="delivery_city"]', f), host = el('div', { 'class': 'st', 'data-off': '' }), box = el('div', { 'class': 'st-box', role: 'group', 'aria-label': 'Stops', hidden: '' }), word = el('p', { 'class': 'st-word', role: 'status' }), B = null, kept = null, told = false;
    if (!row) return; while (row.parentNode !== f) row = row.parentNode;      // the whole delivery line
    var first = button('st-add', 'Add a stop', start); host.appendChild(box); host.appendChild(first); host.appendChild(word); f.insertBefore(host, row.nextSibling);
    function el_(n) { return f.elements[n]; } function val(n) { return el_(n) ? line(el_(n).value) : ''; }
    function hide(on) {
      PLAIN.forEach(function (n) { var w = find('[data-f="' + n + '"]', f); if (w) w.hidden = on; });
      [].forEach.call(f.querySelectorAll('.fr'), function (r) { if (PLAIN.some(function (n) { return find('[data-f="' + n + '"]', r); })) r.hidden = [].every.call(r.children, function (x) { return x.hidden; }); });
      first.hidden = on; box.hidden = !on; if (on) host.removeAttribute('data-off'); else host.setAttribute('data-off', '');
    }
    function on() { return !box.hidden; }
    function fresh() { f.dispatchEvent(new Event('input', { bubbles: true })); }      // the page keeps a draft by this
    /* The first and the last stop always stand in the plain boxes too: whoever reads only those still has a true load. */
    function sync() {
      var a = B.list(); [['pickup', a[0]], ['delivery', a[a.length - 1]]].forEach(function (p) {
        var s = p[1], z = el_(p[0] + '_zip'), d = el_(p[0] + '_date'); el_(p[0] + '_city').value = s.city ? town(s) + (s.zip && !z ? ' ' + s.zip : '') : ''; if (z) z.value = s.zip || ''; if (d) d.value = s.day || '';
      });
      fresh();
    }
    function end(k) { var p = place(val(k + '_city')), s = { kind: k, city: p.city, state: p.state, zip: val(k + '_zip') || p.zip, day: val(k + '_date') }; return tidy(s); }
    function make(a) {
      box.textContent = ''; B = board(box, { changed: sync, pair: plain }); B.set(a); hide(true); word.textContent = '';
      if (o.saved && !told) { told = true; o.saved().then(function (s) { kept_ = s || []; if (B) B.addresses(kept_); }, function () { told = false; }); } else if (kept_.length) B.addresses(kept_);
    }
    var kept_ = [];
    function start() {      // two plain ends become two cards, with one new card between them. What was in the notes from last time comes back
      var a = [end('pickup'), end('delivery')], n = el_('description');
      if (kept && n && a.every(function (s, i) { var was = kept.a[i]; return !was.city || !!s.city && town(s) === town(was); }) && (n.value === kept.t || n.value.slice(-kept.t.length - 1) === '\n' + kept.t)) {
        n.value = n.value.slice(0, n.value.length - kept.t.length).replace(/\n+$/, '');
        a = a.map(function (s, i) { var was = kept.a[i], x = {}, k; for (k in was) x[k] = was[k]; ['city', 'state', 'zip', 'day'].forEach(function (k) { if (s[k] || el_(s.kind + { city: '_city', state: '_city', zip: '_zip', day: '_date' }[k])) x[k] = s[k]; }); return x; });
      }
      kept = null; make(a); B.add();
    }
    /* Two stops again: the plain form. What has no box there is written at the end of the notes, and it says so. */
    function plain() {
      var a = B.list(); sync(); hide(false); B = null; box.textContent = ''; kept = null; delete f.efgStops; toNotes(a);
      var d = root.document.activeElement; if (!d || d === doc.body || !d.offsetParent) first.focus(); fresh();
    }
    function toNotes(a) {
      var n = el_('description'), t = a.map(function (s, i) { var x = tidy(s); if (el_(s.kind + '_date')) delete x.day; var w = facts(x); return w ? name(s) + (s.city ? ', ' + town(s) : '') + ': ' + w : ''; }).filter(Boolean).join('\n');
      if (t && n) { if (('\n' + n.value).slice(-t.length - 1) !== '\n' + t) n.value = (n.value.replace(/\s+$/, '') ? n.value.replace(/\s+$/, '') + '\n' : '') + t; kept = { t: t, a: a }; word.textContent = 'We put the stop details in your notes.'; if (n.closest('details')) n.closest('details').open = true; }
    }
    f.efgBoard = {
      on: on, list: function () { return on() ? B.list() : null; },
      ready: function () { return !on() || B.ready(); },
      open: function (n) { var w = find('[data-f="' + n + '"] .err', f); B.open(/^pickup/.test(n) ? 0 : -1, /_date$/.test(n) ? 'day' : 'city', w ? w.textContent : ''); },
      /* A pickup and then a delivery is a plain load: the plain boxes, and the rest in the notes. Any other list, two pickups too, stands as cards. */
      fill: function (a) {
        kept = null; if (a.length > 2 || a[0].kind === 'delivery' || a[1].kind === 'pickup' || a.some(lost)) { make(a); sync(); return; }
        if (on()) { hide(false); B = null; box.textContent = ''; } a = a.map(function (s, i) { var x = {}, k; for (k in s) x[k] = s[k]; x.kind = i ? 'delivery' : 'pickup'; return x; });
        a.forEach(function (s, i) { ['city', 'zip', 'day'].forEach(function (k) { var e = el_((i ? 'delivery' : 'pickup') + { city: '_city', zip: '_zip', day: '_date' }[k]); if (e) e.value = k === 'city' ? town(s) : s[k] || ''; }); }); toNotes(a);
      },
      reset: function () { kept = null; delete f.efgStops; word.textContent = ''; if (on()) { hide(false); B = null; box.textContent = ''; } }
    };
    f.addEventListener('reset', function () { f.efgBoard.reset(); });
  }
  function boardOf(f) { return f && f.efgBoard; }
  function isOn(f) { var b = boardOf(f); return !!b && b.on(); }
  /* The list of a request with three stops or more, else nothing. */
  function read(f) { var b = boardOf(f), a = b && b.list(); a = a && clean(a); return a && a.length > 2 ? a : null; }
  function words(f) { var a = read(f); return a ? text(a) : ''; }
  /* Before it goes: the words on top of his own, and the ends filled from the list. A plain request leaves here as it came. */
  function put(fd, f) {
    if (!f) return; delete f.efgStops; var a = read(f), own, z, j; if (!a) return;
    own = String(fd.get('description') || ''); fd.set('description', text(a) + (own ? '\n\n' + own : ''));
    z = a[a.length - 1]; [['pickup', a[0]], ['delivery', z]].forEach(function (p) { fd.set(p[0] + '_city', town(p[1])); if (p[1].zip) fd.set(p[0] + '_zip', p[1].zip); if (p[1].day) fd.set(p[0] + '_date', p[1].day); });
    j = JSON.stringify(a); if (SEND_LIST && j.length <= LONG) f.efgStops = j;      // send-request.js puts it beside the copy for our office, never in the mail
  }
  /* A list from a tool, a load or a kept draft. any: a draft may be half done. A list that cannot be used changes nothing. */
  function fill(f, list, any) {
    var b = boardOf(f), a; if (any && typeof list === 'string') { try { list = JSON.parse(list); } catch (e) { return false; } }
    a = any && Array.isArray(list) && list.length > 1 && list.length <= MAX ? list.map(tidy) : clean(list); if (!b || !a) return false; b.fill(a); return true;
  }
  // Send stops here first when a stop needs a look. On the window, so it comes before every other listener of the page
  root.addEventListener('submit', function (e) { var b = boardOf(e.target); if (b && b.on() && !b.ready()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  root.EFGStops = { mount: mount, read: read, text: text, check: problems, fill: fill, put: put, words: words, on: isOn, draft: function (f) { var b = boardOf(f); return b ? b.list() : null; }, open: function (f, n) { boardOf(f).open(n); },
    board: board, clean: clean, place: place, clockAt: clockAt, unsure: unsure, sendsList: SEND_LIST };
  mount(find('.msg[data-fp="send"] form', doc));      // the public quote request
})(typeof window === 'object' ? window : this);
