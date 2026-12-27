/* The city boxes of a quote request: a list while you type, one tap sets it as "Chicago, IL", and the ZIP code and the city keep each other right. Plain JavaScript, no libraries, no server.
 *
 * Works on every box named ..._city, on the city of a stop card (stops.js) and on the new city of a load (load-page.js), also on boxes that come later. The list of cities (city-list.js) is read when somebody goes to such a box; without it the boxes are plain ones.
 * WHAT IT CHANGES   Only what it knows for sure: "phoenix arizona" becomes "Phoenix, AZ". A name that could be two places is asked, never guessed. Words it does not know stay as they were typed, and nothing here ever stops a request.
 * ZIP CODES         A city with one ZIP code gets it. A city with many does not: we cannot know which one. A ZIP code always gives its city. A ZIP code that came with a city goes when that city changes or is emptied. A ZIP code of another town than the city is said in one line.
 */
(function (root) {
  'use strict';
  var US = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC PR'.split(' ');
  var NAMES = 'AL alabama|AK alaska|AZ arizona|AR arkansas|CA california|CO colorado|CT connecticut|DE delaware|FL florida|GA georgia|HI hawaii|ID idaho|IL illinois|IN indiana|IA iowa|KS kansas|KY kentucky|LA louisiana|ME maine|MD maryland|MA massachusetts|MI michigan|MN minnesota|MS mississippi|MO missouri|MT montana|NE nebraska|NV nevada|NH new hampshire|NJ new jersey|NM new mexico|NY new york|NC north carolina|ND north dakota|OH ohio|OK oklahoma|OR oregon|PA pennsylvania|RI rhode island|SC south carolina|SD south dakota|TN tennessee|TX texas|UT utah|VT vermont|VA virginia|WA washington|WV west virginia|WI wisconsin|WY wyoming|DC district of columbia|PR puerto rico|AB alberta|BC british columbia|MB manitoba|NB new brunswick|NL newfoundland|NS nova scotia|NT northwest territories|NU nunavut|ON ontario|PE prince edward island|QC quebec|SK saskatchewan|YT yukon'
    .split('|').map(function (x) { return [x.slice(0, 2), x.slice(3)]; });
  function line(x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').replace(/^ | $/g, ''); }
  function low(s) { s = String(s).toLowerCase(); return /[^\x00-\x7f]/.test(s) && s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s; }
  /* "Saint Louis", "St. Louis" and "st louis" are one town. So are "Winston-Salem" and "Winston Salem". */
  function key(s) { return low(s).replace(/\b(?:saint|fort|mount)\b(?=.*[a-z])/g, function (w) { return w === 'saint' ? 'st' : w === 'fort' ? 'ft' : 'mt'; }).replace(/[^a-z0-9]+/g, ''); }

  /* ================================================================ the list */
  function index(data) {      // data: one text for each size, the biggest towns last. In a text the towns stand by name
    var X = { all: [], key: {}, codes: null }, n, i, a, s, c, e;
    for (n = data.length - 1; n >= 0; n--) for (a = data[n] ? data[n].split('|') : [], i = 0; i < a.length; i++) {
      s = a[i]; c = s.indexOf(';'); e = { city: s.slice(0, c), st: s.substr(c + 1, 2), size: n, k: '', raw: s.slice(c + 3) }; e.k = key(e.city); X.all.push(e); (X.key['.' + e.k] || (X.key['.' + e.k] = [])).push(e);
    }
    return X;
  }
  function zips(e) { var at = 0; return e.zips || (e.zips = e.raw ? e.raw.split('.').map(function (d) { at += parseInt(d, 36); return ('0000' + at).slice(-5); }) : []); }
  function zip_(X, z) { if (!X.codes) { X.codes = {}; X.all.forEach(function (e) { zips(e).forEach(function (c) { if (!X.codes[c]) X.codes[c] = e; }); }); } return X.codes[z]; }
  function named(e) { return e.city + ', ' + e.st; }
  var ALSO = { newyorkcity: 'newyork', nyc: 'newyork', quebeccity: 'quebec', sudbury: 'greatersudbury' };      // what people call them
  function isState(t) { return NAMES.some(function (n) { return n[1] === low(t); }) && !/^(new york|washington)$/i.test(t); }
  function exact(X, city) { var k = key(city), a = X.key['.' + k] || []; return ALSO[k] ? (X.key['.' + ALSO[k]] || []).concat(a) : a; }
  function states(t) {      // the states a half-typed word can mean: "m", "mi", "mich", "new j"
    t = low(line(t)).replace(/\./g, ''); if (!t) return null; var a = NAMES.filter(function (n) { return n[0].toLowerCase() === t; }); if (t.length === 2 && a.length) return a.map(function (n) { return n[0]; });
    return NAMES.filter(function (n) { return n[1].indexOf(t) === 0 || n[0].toLowerCase().indexOf(t) === 0; }).map(function (n) { return n[0]; });
  }
  /* What stands in the list while somebody types. The name itself first, then what begins like it, the bigger town first. */
  function suggest(X, text, max) {
    var t = line(text), out = [], m = /^(\d{5})$/.exec(t), c, i, words;
    function add(e, zip) { if (out.length < max && !out.some(function (o) { return o.e === e; })) out.push({ e: e, zip: zip || '' }); }
    if (m) { if (zip_(X, t)) add(zip_(X, t), t); return out; }
    m = /^(.*\S)[,\s]+(\d{5})$/.exec(t); if (m) { if (zip_(X, m[2])) add(zip_(X, m[2]), m[2]); return out; }
    function find(name, st) { var k = key(name), a; if (k.length < 2) return; a = exact(X, name); a.forEach(function (e) { if (!st || st.indexOf(e.st) >= 0) add(e); }); for (var n = 0; n < X.all.length && out.length < max; n++) { var e = X.all[n]; if (e.k.indexOf(k) === 0 && (!st || st.indexOf(e.st) >= 0)) add(e); } }
    c = t.indexOf(','); if (c >= 0) { find(t.slice(0, c), states(t.slice(c + 1))); return out; }
    words = t.split(' '); for (i = Math.max(1, words.length - 3); i < words.length; i++) { var st = states(words.slice(i).join(' ')); if (st && st.length) { var had = out.length; exact(X, words.slice(0, i).join(' ')).forEach(function (e) { if (st.indexOf(e.st) >= 0) add(e); }); if (out.length > had) break; } }
    find(t, null); return out;
  }
  /* What was typed, when he leaves the box.  {e, zip} when it is one place for sure, {ask: [..]} when it can be more, else null: it stays as it is. */
  function read(X, text, place) {
    var t = line(text), p, a, e; if (!t) return null;
    if (/^\d{5}$/.test(t)) return zip_(X, t) ? { e: zip_(X, t), zip: t } : null;
    p = place(t); if (/[^A-Za-z\u00c0-\u024f .,'\u2019()-]/.test(p.city || '')) return null; a = exact(X, p.city);
    function sure(e) { var o = p.zip && !fits(X, e, p.zip, true) && zip_(X, p.zip); return o ? { ask: [e, o], why: 'which' } : { e: e, zip: p.zip || '' }; }      // "Dallas 60601": two places, so it is asked
    if (p.state) {
      e = a.filter(function (x) { return x.st === p.state; })[0]; if (e) return sure(e);
      a = a.filter(function (x) { return x.size >= 9; }).slice(0, 1).concat(near(X, p.city, p.state)).slice(0, 3); return a.length ? { ask: a, why: 'near' } : null;
    }
    if (isState(t)) return null;      // a state by itself is not a town we would guess
    if (p.zip) { e = a.filter(function (x) { return zips(x).indexOf(p.zip) >= 0; })[0]; if (e) return { e: e, zip: p.zip }; }
    /* Without a state only a real city is taken: a village that happens to have the name (Toluca, IL) is asked. So is a Canadian city with a namesake in the States. */
    if (a.length && a[0].size >= 9 && (a.length === 1 || a[0].size - a[1].size >= (a[1].size > 7 ? 5 : 4) && US.indexOf(a[0].st) >= 0)) return sure(a[0]);
    if (a.length === 1) return { ask: a, why: 'near' };
    if (a.length) return { ask: a.slice(0, 3), why: 'which', more: a.length > 3 };
    a = key(p.city).length < 3 ? [] : suggest(X, p.city, 3).map(function (o) { return o.e; }); if (!a.length) a = near(X, p.city, ''); return a.length ? { ask: a, why: 'near' } : null;
  }
  /* One letter wrong, missing, too many or two turned round. Only long names, and without a state only real cities. */
  function near(X, city, st) { var k = key(city), out = []; if (k.length < (st ? 4 : 5)) return out; for (var i = 0; i < X.all.length && out.length < 3; i++) { var e = X.all[i]; if (st ? e.st === st : e.size >= 7) if (off(k, e.k)) out.push(e); } return out; }
  function off(a, b) {
    if (Math.abs(a.length - b.length) > 1 || a === b) return false; var i = 0, x, y; while (i < a.length && a.charAt(i) === b.charAt(i)) i++;
    x = a.slice(i); y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || x.length === y.length && x.charAt(0) === y.charAt(1) && x.charAt(1) === y.charAt(0) && x.slice(2) === y.slice(2);
  }
  /* Can this ZIP code be right for this city? A neighbor in the same area is fine: many plants say the bigger town. A code we do not know is fine too.
   * wide: he gave both, so the suburbs around a big city count (Ada is 493, Grand Rapids 495). Not wide: the code came with another city. */
  function fits(X, e, zip, wide) {
    var z = /^\d{5}/.exec(zip || ''), o; if (!z) return true; z = z[0]; if (zips(e).indexOf(z) >= 0) return true; o = zip_(X, z); if (!o) return true;
    return o.st === e.st && (!zips(e).length || zips(e).some(function (x) { return x.slice(0, wide ? 2 : 3) === z.slice(0, wide ? 2 : 3); }));
  }
  var API = { US: US, key: key, index: index, suggest: suggest, read: read, fits: fits, named: named, zips: zips };
  if (typeof module === 'object' && module.exports) { module.exports = API; return; }

  /* ================================================================ on the page */
  var doc = root.document, me = doc.currentScript && doc.currentScript.src || 'assets/city-fill.js', X = null, wait = null, own = false, made = 0, now = null;
  var BOX = 'input[name$="_city"],.st-city input,#lp-c-city';
  root.EFGCityFill = API;
  function list() {
    if (!wait) wait = new Promise(function (ok) { var s = doc.createElement('script'); s.src = me.replace(/city-fill\.js(\?.*)?$/, 'city-list.js?v=1'); s.onload = function () { try { X = index(root.EFGCities); } catch (e) { X = null; } root.EFGCities = null; ok(X); }; s.onerror = function () { wait = null; s.parentNode.removeChild(s); ok(null); }; doc.head.appendChild(s); });
    return wait;
  }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function place(t) { return root.EFGStops ? root.EFGStops.place(t) : { city: t }; }
  function isCity(e) { return !!e && e.matches && e.matches(BOX) && !e.readOnly && !e.disabled; }
  function zipOf(e) { return e.name && e.form && e.form.elements[e.name.replace(/_city$/, '_zip')] || e.id && /-city$/.test(e.id) && doc.getElementById(e.id.replace(/-city$/, '-zip')) || null; }
  function cityOf(z) { return /_zip$/.test(z.name || '') && z.form && z.form.elements[z.name.replace(/_zip$/, '_city')] || /-zip$/.test(z.id || '') && doc.getElementById(z.id.replace(/-zip$/, '-city')) || null; }
  function stateOf(e) { return e.id === 'lp-c-city' ? doc.getElementById('lp-c-state') : null; }      // a load has its own box for the state
  function put(e, v) { if (!e || e.value === v) return; own = true; try { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } finally { own = false; } }

  /* ---- the note under the box: one question or one fact, never a wall */
  function noteOf(e) { var w = e.parentNode, n = w.querySelector('.cf-note'); if (!n) { n = el('p', 'cf-note'); n.setAttribute('role', 'status'); n.hidden = true; w.appendChild(n); } return n; }
  function hush(e) { clearTimeout(e.efgNote); var n = e.parentNode && e.parentNode.querySelector('.cf-note'); if (n) { n.hidden = true; n.textContent = ''; } }
  function note(e, text, picks, stay) {      // a moment later, so a press on Send does not move away under the finger.  stay: he pressed Enter and is still in the box
    clearTimeout(e.efgNote); var was = e.value; e.efgNote = setTimeout(function () {
      if (!e.isConnected || !stay && doc.activeElement === e || e.value !== was) return; var n = noteOf(e); n.efgBox = e; n.efgFor = was; n.textContent = text + (picks && picks.length ? ' ' : '');
      (picks || []).forEach(function (p) { var b = el('button', 'cf-w', (p.use ? 'Use ' : '') + named(p.e) + (p.zip && !p.use ? ' ' + p.zip : '')); b.type = 'button'; b.addEventListener('click', function () { if (e.value !== was) { hush(e); return; } choose(e, p.e, p.zip); var z = zipOf(e); (z && z.offsetParent && !z.value ? z : e).focus(); }); n.appendChild(b); }); n.hidden = false;
    }, 250);
  }

  /* Something else filled or emptied the box (the one line, Start over, a saved address): the question under it is about words that are gone. */
  function stale() { setTimeout(function () { [].forEach.call(doc.querySelectorAll('.cf-note:not([hidden])'), function (n) { if (n.efgBox && n.efgBox.value !== n.efgFor) hush(n.efgBox); }); }, 0); }
  ['click', 'change', 'input', 'reset'].forEach(function (k) { doc.addEventListener(k, stale); });

  /* ---- one place is set: the city as "City, ST", and its ZIP code */
  function choose(e, c, zip) {
    var z = zipOf(e), s = stateOf(e), wide = !!z && (!line(e.efgHad) || line(e.efgHad) === line(e.efgZip)), old, o; shut(); hush(e);      // wide: the ZIP code was there first
    put(e, s ? c.city : named(c) + (zip && !z ? ' ' + zip : '')); if (s) put(s, c.st); e.efgWas = e.efgHad = e.value; if (!z) return;
    old = line(z.value); if (zip) { put(z, zip); came(z, e); return; }
    o = old && zip_(X, old.slice(0, 5)); if (old && !(z.efgCame === old && line(z.efgFor) !== line(e.value)) && fits(X, c, old, wide)) { if (o && o !== c && zips(c).indexOf(old.slice(0, 5)) < 0) note(e, old + ' is in ' + named(o) + '. Please check it.', [{ e: o, zip: old, use: true }]); return; }
    put(z, zips(c).length === 1 ? zips(c)[0] : ''); came(z, e);
    if (o && z.efgTyped) note(e, 'We took out ' + old + '. It is in ' + named(o) + '.'); z.efgTyped = false;
  }
  function came(z, e) { z.efgCame = line(z.value); z.efgFor = e.value; }      // this ZIP code came with this city
  /* The ZIP code that came with the city before this one goes with that city, also when the box is empty now or we do not know the new one. One he typed in its own box stays. */
  function drop(e) {
    var z = zipOf(e), v = line(z && z.value), had = v && line(e.efgHad) && line(e.efgHad) !== line(e.value) && read(X, e.efgHad, place), ours = v && v === z.efgCame && line(z.efgFor) !== line(e.value); e.efgHad = e.value;
    if (ours || had && had.e && !z.efgTyped && zips(had.e).length === 1 && zips(had.e)[0] === v) { put(z, ''); z.efgCame = ''; }
  }
  /* One box for both: "Dallas, TX 75201" became "Nuevo Laredo, Mexico 75201". The code still is the one of the town before. */
  function stray(e, v, had) {
    var m = /^(.*?)[,\s]+(\d{5})$/.exec(v), w = m && /^(.*?)[,\s]+(\d{5})$/.exec(line(had)), r, o; if (!m || !w || m[2] !== w[2] || key(m[1]) === key(w[1]) || zipOf(e)) return v;
    r = read(X, m[1], place); o = zip_(X, m[2]); if (r && r.e && fits(X, r.e, m[2], true)) return v; put(e, m[1]); e.efgWas = e.value; if (o) note(e, 'We took out ' + m[2] + '. It is in ' + named(o) + '.'); return m[1];
  }
  function asks(e, r, stay) { var z = (/(\d{5})\s*$/.exec(e.value) || [])[1]; e.efgAsk = z && r.why === 'which' && r.ask.some(function (c) { return zip_(X, z) === c; }) ? e.value : '';      // two places in one box: the quote form asks once more at Send (quote-more.js)
    note(e, r.why === 'which' ? 'Which one?' : 'Did you mean', r.ask.map(function (c) { return { e: c, zip: z && zip_(X, z) === c ? z : '' }; }), stay || !!e.efgAsk); }
  function settle(e) {      // he left the box, or he sends
    if (!X || !e.isConnected) return; var v = line(e.value), had = e.efgWas; if (v === line(had) || e.offsetParent === null) return; e.efgWas = e.value; if (!v) { hush(e); drop(e); return; }
    v = stateOf(e) ? v : stray(e, v, had); var r = stateOf(e) ? null : read(X, v, place); if (r && r.e) { choose(e, r.e, r.zip); return; }
    drop(e); if (r) asks(e, r); else if (/^\d{5}$/.test(v) && !stateOf(e) && !zip_(X, v)) note(e, 'We do not know the ZIP code ' + v + '. Please check it, or type the city.');
  }

  /* ---- the list */
  function shut() { if (!now) return; var b = now.box; now.ul.parentNode && now.ul.parentNode.removeChild(now.ul); b.setAttribute('aria-expanded', 'false'); b.removeAttribute('aria-activedescendant'); now = null; }
  function mark(i) { var a = now.ul.children; now.i = i; [].forEach.call(a, function (li, n) { li.setAttribute('aria-selected', n === i ? 'true' : 'false'); }); if (i < 0) now.box.removeAttribute('aria-activedescendant'); else now.box.setAttribute('aria-activedescendant', a[i].id); }
  function open(e) {
    var a = X && doc.activeElement === e ? suggest(X, e.value, 6) : [], ul, id, s = stateOf(e); if (!a.length || a.length === 1 && !s && !a[0].zip && line(e.value) === named(a[0].e)) { shut(); return; }
    if (now && now.box !== e) shut();
    if (!now) { ul = el('ul', 'cf-list'); id = 'cf-' + ++made; ul.id = id; ul.setAttribute('role', 'listbox'); ul.setAttribute('aria-label', 'Cities'); now = { box: e, ul: ul, i: -1 }; e.setAttribute('aria-controls', id); e.parentNode.classList.add('cf'); e.parentNode.insertBefore(ul, e.nextSibling); }
    now.a = a; now.ul.textContent = ''; a.forEach(function (o, n) { var li = el('li', '', named(o.e) + (o.zip ? ' ' + o.zip : '')); li.id = now.ul.id + '-' + n; li.setAttribute('role', 'option'); now.ul.appendChild(li); });
    now.ul.style.top = e.offsetTop + e.offsetHeight + 'px'; if (!now.seen) { now.seen = true; var vv = root.visualViewport; if (now.ul.getBoundingClientRect().bottom > (vv ? vv.height : root.innerHeight)) root.scrollBy(0, Math.max(0, e.getBoundingClientRect().top - 110)); } e.setAttribute('aria-expanded', 'true'); mark(-1);
  }
  function take(i) { var o = now.a[i]; choose(now.box, o.e, o.zip); }
  function first(e) {      // Enter with nothing marked: the first one, when it is clearly the one
    var a = now.a, r = read(X, e.value, place); if (r && r.e && !stateOf(e)) { choose(e, r.e, r.zip); return; }
    if (r && r.ask && /\d{5}/.test(e.value)) { shut(); e.efgWas = e.value; drop(e); asks(e, r, true); return; }      // a city and the ZIP code of another one: asked, as when he leaves the box
    if (a[0].zip || !(r && r.why === 'which') && !isState(line(e.value)) && !exact(X, line(e.value)).length && key(e.value).length > 3 && a[0].e.size >= 7 && (a.length === 1 || a[0].e.size - a[1].e.size >= 4)) take(0); else mark(0);
  }
  doc.addEventListener('focusin', function (v) {
    var e = v.target; if (!isCity(e)) return; e.efgWas = e.efgHad = e.value;
    if (!e.efgCity) { e.efgCity = true; e.setAttribute('role', 'combobox'); e.setAttribute('aria-autocomplete', 'list'); e.setAttribute('aria-expanded', 'false'); e.setAttribute('spellcheck', 'false'); }
    list().then(function () { if (doc.activeElement === e) { if (line(e.value) !== line(e.efgWas)) open(e); } else settle(e); });
  });
  doc.addEventListener('focusout', function (v) { var e = v.target; if (!isCity(e)) return; shut(); settle(e); });
  doc.addEventListener('input', function (v) {
    var e = v.target, c, z, o; if (own || !e.matches) return;
    if (isCity(e)) { hush(e); if (doc.activeElement === e) open(e); return; }
    if (doc.activeElement !== e || !(c = cityOf(e)) || !isCity(c)) return; e.efgTyped = true; z = line(e.value); if (!/^\d{5}(-\d{4})?$/.test(z)) return;      // a question under the city stays until it is answered
    list().then(function () {
      if (!X || line(e.value) !== z || !(o = zip_(X, z.slice(0, 5)))) return; var v_ = line(c.value), r = v_ && read(X, v_, place);
      if (!v_ || v_ === c.efgZip) { put(c, named(o)); c.efgZip = c.efgWas = c.value; } else if (r && r.ask && r.ask.indexOf(o) >= 0) { put(c, named(o)); c.efgWas = c.value; } else if (!(r && r.e && (r.e === o || zips(r.e).indexOf(z.slice(0, 5)) >= 0))) note(c, z + ' is in ' + named(o) + '. Please check it.', [{ e: o, zip: z, use: true }]);
    });
  });
  doc.addEventListener('focusin', function (v) { var c = v.target.matches && v.target.matches('input') && cityOf(v.target); if (c && isCity(c)) list(); });
  doc.addEventListener('keydown', function (v) {
    var e = v.target, n; if (!now || now.box !== e || v.isComposing) return; n = now.a.length;
    if (v.key === 'ArrowDown' || v.key === 'ArrowUp') { v.preventDefault(); mark(v.key === 'ArrowDown' ? (now.i + 1) % n : (now.i <= 0 ? n : now.i) - 1); }
    else if (v.key === 'Enter') { v.preventDefault(); if (now.i >= 0) take(now.i); else first(e); }
    else if (v.key === 'Tab' && now.i >= 0) take(now.i);
    else if (v.key === 'Escape') { v.preventDefault(); v.stopPropagation(); shut(); }
  }, true);
  doc.addEventListener('mousedown', function (v) { if (now && now.ul.contains(v.target)) v.preventDefault(); });      // the box keeps the cursor
  doc.addEventListener('click', function (v) { if (!now) return; var li = v.target.closest && v.target.closest('.cf-list li'); if (li && now.ul.contains(li)) take([].indexOf.call(now.ul.children, li)); });
  /* Before the page reads the form: what was typed last is set. The list is still on its way: it is waited for, a few seconds at most, then the request goes on by itself. */
  root.addEventListener('submit', function (v) {
    var f = v.target, open_ = [].filter.call(f.querySelectorAll ? f.querySelectorAll(BOX) : [], function (e) { return isCity(e) && e.efgCity && e.offsetParent !== null && line(e.value) !== line(e.efgWas); }), gone = false; if (!open_.length) return;
    function all() { shut(); open_.forEach(settle); } if (X || f.efgCityGo) { all(); return; }
    v.preventDefault(); v.stopImmediatePropagation(); if (f.efgCityWait) return; f.efgCityWait = true;
    function on() { if (gone) return; gone = true; f.efgCityWait = false; if (!f.isConnected) return; all(); f.efgCityGo = true; try { if (f.requestSubmit) f.requestSubmit(); else f.querySelector('[type=submit]').click(); } finally { f.efgCityGo = false; } }
    setTimeout(on, 3000); list().then(on);
  }, true);
})(typeof window === 'object' ? window : this);
