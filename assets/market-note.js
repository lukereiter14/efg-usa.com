/* market-note.js: draws "This month for open deck" on open-deck-market.html, and two folded parts, from assets/market-note.json. No libraries, nothing stored.
   Next month's note is a change to the json file only. A note older than STALE days says so at the top and stops reading as current.
   Text goes in with textContent. Direction words only: a direction this file does not know is not shown. */
(function () {
  'use strict';
  var box = document.getElementById('mk'); if (!box) return;
  var STALE = 45, MON = 'January February March April May June July August September October November December'.split(' ');
  var ARROW = { up: 'M12 21V4M5 11l7-7 7 7', down: 'M12 3v17M5 13l7 7 7-7', flat: 'M3 12h17M13 5l7 7-7 7', tight: '', loose: '', tighter: '', looser: '' };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; for (var i = 3; i < arguments.length; i++) if (arguments[i]) e.appendChild(arguments[i]); return e; }
  function day(s) { var p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function long(d) { return MON[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(); }
  function dir(word, tag) {
    var w = String(word || '').toLowerCase(), e = el(tag || 'span', 'mk-dir');
    if (!(w in ARROW)) { e.textContent = 'No reading'; return e; }
    if (ARROW[w]) { var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ARROW[w]); s.appendChild(p); e.appendChild(s); }
    e.appendChild(document.createTextNode(w.charAt(0).toUpperCase() + w.slice(1)));
    return e;
  }

  function draw(d) {
    var made = day(d.updated), now = new Date(), old = Math.floor((now - made) / 864e5) > STALE;
    function src(ids) {
      if (!ids || !ids.length) return null;
      var p = el('p', 'mk-src', 'Source: ');
      ids.forEach(function (id, i) {
        var s = d.sources[id]; if (!s) return;
        if (i) p.appendChild(document.createTextNode('; '));
        if (s.url) { var a = el('a', '', s.name); a.href = s.url; p.appendChild(a); } else p.appendChild(document.createTextNode(s.name));
        p.appendChild(document.createTextNode(', ' + s.when));
      });
      return p;
    }
    function band(id, cls, h, lead) {
      var inn = el('div', 'in'), s = el('section', 'band tight' + cls, null, el('div', 'pad', null, inn)); s.id = id;
      if (h) { var t = el('h2', 'big', h); t.id = id + '-h'; s.setAttribute('aria-labelledby', t.id); inn.appendChild(t); }
      if (lead) inn.appendChild(el('p', 'lead', lead));
      s.inn = inn; return s;
    }
    function table(cls, heads, rows) {
      var t = el('table', 'mk-tab ' + cls), tr = el('tr'), b = el('tbody'); t.setAttribute('role', 'table');
      heads.forEach(function (h) { var th = el('th', '', h); th.scope = 'col'; tr.appendChild(th); });
      t.appendChild(el('thead', '', null, tr)); rows.forEach(function (r) { b.appendChild(r); }); t.appendChild(b); return t;
    }
    function rowhead(text) { var th = el('th', '', text); th.scope = 'row'; return th; }
    function cell(k, node) { var td = el('td'); td.setAttribute('data-k', k); if (typeof node === 'string') td.textContent = node; else if (node) td.appendChild(node); return td; }
    var out = document.createDocumentFragment(), s;

    // 1. the reading
    s = band('mk-now', ' galv');
    if (old) s.inn.appendChild(el('p', 'mk-old', null, el('b', '', 'Last updated ' + long(made)), document.createTextNode('This note is from ' + d.month + '. The market moves week to week, so read it as a look back, not as today.')));
    var left = el('div', '', null, el('h2', 'mk-mo', 'This month for open deck: ' + d.month), el('p', 'mk-big', d.reading.word), el('p', 'mk-say', d.reading.text), old ? null : el('p', 'mk-upd', 'Last updated ' + long(made) + '. ' + d.reading.newest));
    var ul = el('ul', 'mk-sig');
    d.signals.forEach(function (g) { ul.appendChild(el('li', '', null, dir(g.dir, 'p'), el('h3', '', g.name), el('p', '', g.text), src(g.src))); });
    s.inn.appendChild(el('div', 'mk-top', null, left, ul)); out.appendChild(s);

    // 2. by region: the newest week, and against last year
    var r = d.regions;
    var h3 = el('h3', '', r.title), side = el('div', '', null, h3, el('p', '', r.lead), r.note ? el('p', '', r.note) : null, src(r.src)), from = Math.max(0, r.columns.length - 2);
    s.inn.appendChild(el('div', 'mk-reg', null, side, table('', ['Where the load starts'].concat(r.columns.slice(from)), r.rows.map(function (x) { var tr = el('tr', '', null, rowhead(x.name)); x.dirs.slice(from).forEach(function (w, i) { tr.appendChild(cell(r.columns[from + i], dir(w))); }); return tr; }))));

    // 3. Luke's CapacityNow check. Hidden until all three are filled, and it never shows a price.
    var n = d.capacityNow || {};
    if (n.checked && n.lean in ARROW && n.text && !/[$%]|\bpercent\b|\bdollars?\b|\bcents?\b|per mile|a mile\b|\/mi\b/i.test(n.text)) {
      s = band('mk-cn', ' galv', 'What CapacityNow shows'); s.inn.appendChild(el('div', '', null, dir(n.lean, 'p'), el('p', 'lead', n.text), el('p', 'mk-src', 'CapacityNow, checked ' + long(day(n.checked)))));
      out.appendChild(s);
    }

    // 4. the season and what is behind it, folded
    var more = document.getElementById('mk-more'), y = d.season, k = d.behind;
    function fold(title, lead, tab, note) { more.appendChild(el('details', '', null, el('summary', '', title), el('p', '', lead), tab, note ? el('p', '', note) : null)); }
    more.textContent = '';
    fold(k.title, k.lead, table('stk', ['Measure', 'Direction', 'What it says'], k.rows.map(function (x) { return el('tr', '', null, rowhead(x.name), cell('', dir(x.dir)), cell('', el('div', '', null, el('p', '', x.text), src(x.src)))); })), k.note);
    fold(y.title, y.lead, table('stk', ['When', 'What flatbed usually does', 'What to do'], y.rows.map(function (x) {
      var tr = el('tr', !old && x.months.indexOf(now.getMonth() + 1) > -1 ? 'now' : '', null, rowhead(x.when), cell('What flatbed usually does', el('div', '', null, x.dir ? dir(x.dir, 'span') : null, el('p', '', x.text), src(x.src))), cell('What to do', x.act)); return tr;
    })), y.note);

    box.textContent = ''; box.appendChild(out); box.removeAttribute('aria-busy');
  }

  box.setAttribute('data-on', '');                        // the note is on its way, so its room stays
  fetch('assets/market-note.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(draw).catch(function () {
    var p = box.querySelector('p'); if (p) p.textContent = "This month's note did not load. Please refresh the page."; box.removeAttribute('aria-busy');
  });
})();
