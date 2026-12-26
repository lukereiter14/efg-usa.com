// Route helper on size-weight-limits-by-state.html. Reads assets/state-limits.json; the checking is in state-limits-check.js.
(function () {
  'use strict';
  var R = window.EFGStateLimits, form = document.getElementById('sr'), out = document.getElementById('sr-out'), err = document.getElementById('sr-err');
  if (!R || !form || !window.fetch) return;
  var WORD = { over: 'Oversize', depends: 'Depends on the road or axles', unknown: 'Not fully verified', 'if': 'Within, if:', ok: 'Within the limits we verified', none: '' };
  var TINY = { over: 'over', depends: 'road', unknown: 'ask', 'if': 'if', ok: 'within', none: 'ask' };
  var PLAIN = { width: 'width', height: 'height', trailer: 'trailer length', overall: 'length', gross: 'weight' };
  var ESCORT = 'Oversize loads may also need escorts, police or set travel hours here. The permit office decides.';
  var table, shown = false, sure = '';
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function link(url, text) { var a = el('a', '', text); a.href = url; if (/^http/.test(url)) a.rel = 'noopener'; return a; }
  function list(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function boxes() { return Array.prototype.slice.call(form.querySelectorAll('#sr-map input')); }
  function wipe() { boxes().forEach(function (b) { b.parentNode.removeAttribute('data-r'); b.parentNode.querySelector('i').textContent = ''; }); }

  function read() {
    var load = {}, bad = [], any = false;
    R.LIMITS.forEach(function (k) {
      var i = document.getElementById('sr-' + k), v = k === 'gross' ? R.pounds(i.value) : R.size(i.value);
      var wrong = v !== null && !(v > 0 && v < (k === 'gross' ? 2e6 : 6000));
      i.setAttribute('aria-invalid', wrong ? 'true' : 'false');
      if (wrong) bad.push(PLAIN[k]); else if (v !== null) { load[k] = v; any = true; }
    });
    return { load: load, bad: bad, any: any };
  }
  // no limit of the kind typed was read for this state: name the kind
  function verdict(r, load) {
    if ((r.verdict === 'depends' || r.verdict === 'if') && r.depends.concat(r.iffy).every(function (l) { return l.rule.apart; })) return 'Measure the trailer first';
    if (r.verdict !== 'none') return WORD[r.verdict];
    return 'No ' + list(Object.keys(load).map(function (k) { return k === 'overall' ? 'overall length' : PLAIN[k]; })) + ' limit read, ask the state';
  }
  function card(r, load) {
    var s = table.states[r.code], c = el('article', 'src-c ' + r.verdict), h = el('h3', '', r.name), ul = el('ul'), page = document.querySelector('#sizes tbody a[href="size-weight-limits-' + r.name.toLowerCase().replace(/ /g, '-') + '.html"]');
    c.appendChild(h); c.appendChild(el('p', 'v', verdict(r, load)));
    function li(text) { var x = el('li', '', text); ul.appendChild(x); return x; }
    r.over.concat(r.depends, r.iffy, r.limits.filter(function (l) { return l.result === 'ok'; })).forEach(function (l) { li(R.tell(r.name, l)); });
    var ask = r.unknown.concat(r.unread).map(function (l) { return l.kind === 'overall' ? 'overall length' : PLAIN[l.kind]; });
    if (ask.length) { var x = li('Not verified, '); x.className = 'ask'; x.appendChild(link(s.office.url, 'ask the state')); x.appendChild(document.createTextNode(': ' + list(ask) + '.')); }
    var e = li(ESCORT + ' '); e.className = 'esc'; e.appendChild(link(s.office.url, r.name + ' permit office'));
    c.appendChild(ul);
    var p = el('p', 'go'); p.appendChild(page ? link(page.getAttribute('href'), r.name + ' limits and sources') : link('#s-' + r.code, 'What we read for ' + r.name)); c.appendChild(p);
    return c;
  }
  function run(loud) {
    var picked = boxes().filter(function (b) { return b.checked; }).map(function (b) { return b.value; }), d = read();
    wipe(); out.textContent = ''; err.textContent = '';
    var odd = d.bad.length ? [] : R.doubt(d.load), key = JSON.stringify(d.load);
    if (odd.length && sure !== key) {
      // sent a second time unchanged, the number is taken as typed
      if (loud) { sure = key; err.textContent = odd.join(' ') + ' To use it as typed, press Check the route again.'; (d.load.width > 360 ? document.getElementById('sr-width') : d.load.height > 360 ? document.getElementById('sr-height') : document.getElementById('sr-gross')).focus(); }
      return;
    }
    var say = d.bad.length ? 'We could not read the ' + list(d.bad) + '. Try 12\' 6" for a size and 80,000 for a weight.' : !picked.length ? 'Pick at least one state.' : !d.any ? 'Type at least one size or the weight.' : '';
    if (say) { if (loud) { err.textContent = say; var f = d.bad.length || picked.length ? form.querySelector('[aria-invalid="true"]') || document.getElementById('sr-width') : boxes()[0]; f.focus(); } return; }
    var rs = R.check(table, picked, d.load), order = { over: 0, depends: 1, unknown: 2, none: 3, 'if': 4, ok: 5 }, over = rs.filter(function (r) { return r.verdict === 'over'; });
    rs.sort(function (a, b) { return order[a.verdict] - order[b.verdict]; });
    rs.forEach(function (r) { var t = form.querySelector('[data-s="' + r.code + '"]'); t.setAttribute('data-r', r.verdict); t.querySelector('i').textContent = verdict(r, d.load) === 'Measure the trailer first' ? 'ask' : TINY[r.verdict]; });
    var h = el('h2', 'srsum', over.length ? 'Oversize in ' + (rs.length === 1 ? over[0].name : over.length + ' of ' + rs.length + ' states: ' + list(over.map(function (r) { return r.name; }))) + '.' : rs.every(function (r) { return r.verdict === 'none'; }) ? 'No limit read for what you typed. Ask each state below.' : 'Not past a statewide limit we read. Look at each state below.');
    out.appendChild(h);
    var g = el('div', 'srcards'); rs.forEach(function (r) { g.appendChild(card(r, d.load)); }); out.appendChild(g);
    var q = el('p', 'srgo'), a = link('send-a-load.html', 'Request a quote'); a.className = 'btn'; q.appendChild(a); out.appendChild(q);
    shown = true;
    if (loud) { out.focus({ preventScroll: true }); var y = out.getBoundingClientRect().top; if (y > innerHeight * .6 || y < 0) out.scrollIntoView({ block: 'start' }); }
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); if (table) run(true); });
  form.addEventListener('change', function () { if (table && shown) run(false); });
  document.getElementById('sr-clear').addEventListener('click', function () { form.reset(); shown = false; sure = ''; wipe(); out.textContent = ''; err.textContent = ''; R.LIMITS.forEach(function (k) { document.getElementById('sr-' + k).removeAttribute('aria-invalid'); }); boxes()[0].focus(); });
  // a link to a state in the last section opens it
  function open() { var d = /^#s-[A-Z]{2}$/.test(location.hash) && document.getElementById(location.hash.slice(1)); if (d) { d.open = true; d.scrollIntoView(); } }
  window.addEventListener('hashchange', open); open();
  form.setAttribute('data-on', '');                       // the table is on its way, so the form's room stays
  fetch('assets/state-limits.json?v=1').then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (t) { table = t; form.hidden = false; }).catch(function () {
    form.removeAttribute('data-on'); form.insertAdjacentElement('beforebegin', el('p', 'lead', 'The route check did not load. The tables below have the same numbers.'));
  });
})();
