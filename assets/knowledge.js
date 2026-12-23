// The search box on resources.html. Plain script over assets/knowledge-index.json, which tools/make-knowledge.js builds from the pages.
// What is typed stays in the browser. Nothing is sent anywhere.
(function (root) {
  'use strict';
  var STOP = {}, SAME = [
    // what people type            what our pages call it
    ['lowboy', 'rgn'], ['low boy', 'rgn'], ['removable gooseneck', 'rgn'], ['double drop', 'rgn'], ['drop deck', 'step deck'], ['dropdeck', 'step deck'], ['stepdeck', 'step deck'], ['flat bed', 'flatbed'],
    ['hot shot', 'hotshot'], ['rolling tarp', 'conestoga'], ['curtain side', 'conestoga'], ['tie down', 'tiedown'], ['tie downs', 'tiedown'], ['tie-down', 'tiedown'], ['tie-downs', 'tiedown'], ['strapping', 'tiedown'], ['straps', 'tiedown'], ['strap', 'tiedown'], ['chains', 'tiedown'],
    ['over size', 'oversize'], ['over weight', 'overweight'], ['wide load', 'oversize'], ['rebar', 'steel'], ['i-beam', 'beam'], ['i beam', 'beam'], ['h beam', 'beam'],
    ['skid steer', 'equipment'], ['forklift', 'equipment'], ['bulldozer', 'equipment'], ['dozer', 'equipment'], ['conex', 'container'], ['sea can', 'container'], ['silo', 'tank'],
    ['generator', 'electrical'], ['genset', 'electrical'], ['cnc', 'machinery'], ['lathe', 'machinery'], ['truss', 'trusses'], ['tarping', 'tarp'], ['detention', 'wait time'], ['bol', 'checklist']
  ];
  'a an and are at be by can do does for from how i if in is it my of on or our the to we what when which who will with you your need much many load loads freight ship shipping shipped haul hauling transport transporting transportation trucking company companies vs versus near moving move cost'.split(' ').forEach(function (w) { STOP[w] = 1; });
  var plain = function (s) { return String(s || '').toLowerCase().replace(/[\u2018\u2019']/g, '').replace(/[^a-z0-9.]+/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim(); };
  var stem = function (w) { return w.length > 4 && /[^su]s$/.test(w) ? w.slice(0, -1) : w; };
  function words(q) {
    var raw = String(q || '').slice(0, 120).trim(), code = /^[A-Za-z]{2}$/.test(raw) ? raw.toLowerCase() : '';
    var s = ' ' + plain(raw) + ' ';
    SAME.forEach(function (p) { s = s.split(' ' + plain(p[0]) + ' ').join(' ' + p[1] + ' '); });
    var a = s.trim().split(' ').filter(Boolean), b = a.filter(function (w) { return !STOP[w] && (w.length > 1 || /\d/.test(w)); });
    if (code) return [code];                                     // "OR", "IN" and "OK" on their own are states
    return (b.length ? b : a).map(stem).filter(function (w, i, l) { return l.indexOf(w) === i; });
  }
  // one letter wrong, missing, added or swapped
  function near(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0; while (i < a.length && a.charAt(i) === b.charAt(i)) i++;
    var x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x.charAt(0) === y.charAt(1) && x.charAt(1) === y.charAt(0) && x.slice(2) === y.slice(2));
  }
  function hit(w, list, loose) {                                 // 3 whole word, 2 starts with, 1 a slip of the finger
    var best = 0;
    for (var i = 0; i < list.length && best < 3; i++) {
      var t = stem(list[i]);
      if (t === w) best = 3;
      else if (w.length > 2 && t.indexOf(w) === 0) best = Math.max(best, 2);
      else if (loose && w.length > 4 && t.length > 4 && near(w, t)) best = Math.max(best, 1);
    }
    return best;
  }
  function ready(index) {
    index.pages.forEach(function (p) { if (!p._) p._ = [[10, p.t], [8, p.k], [4, p.h], [3, p.d]].map(function (f) { return [f[0], plain(f[1]).split(' ')]; }); });
    return index.pages;
  }
  function search(index, q) {
    var ws = words(q), pages = ready(index), out = [];
    if (!ws.length) return [];
    if (ws.length === 1 && /^[a-z]{2}$/.test(ws[0])) {            // a state's two letters: its own page first, then the table
      out = pages.filter(function (p) { return p._[1][1].indexOf(ws[0]) >= 0; });
      return out.sort(function (a, b) { return a.k.length - b.k.length; }).map(function (p) { return { u: p.u, t: p.t, d: p.d, g: p.g, all: true, score: 8 }; });
    }
    [false, true].some(function (loose) {
      out = [];
      pages.forEach(function (p, n) {
        var score = 0, got = 0;
        ws.forEach(function (w) {
          var s = 0;
          p._.forEach(function (f) { s = Math.max(s, f[0] * hit(w, f[1], loose)); });
          if (s) { got++; score += s; }
        });
        if (got) out.push({ page: p, all: got === ws.length, got: got, score: score + (p.w || 0), n: n });
      });
      return out.some(function (r) { return r.all; });
    });
    var full = out.filter(function (r) { return r.all; });
    if (full.length) out = full;
    else { var most = Math.max.apply(null, out.map(function (r) { return r.got; }).concat(0)); out = most * 2 > ws.length || ws.length < 3 && most ? out.filter(function (r) { return r.got === most; }) : []; }
    out.sort(function (a, b) { return b.score - a.score || a.n - b.n; });
    return out.map(function (r) { return { u: r.page.u, t: r.page.t, d: r.page.d, g: r.page.g, all: r.all, score: r.score }; });
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { search: search, words: words, near: near }; return; }

  var doc = root.document, form = doc.getElementById('kn-form'), box = doc.getElementById('kn-q'), list = doc.getElementById('kn-list'), say = doc.getElementById('kn-say'), more = doc.getElementById('kn-more');
  if (!form || !box || !list || !say || !more || !root.fetch) return;
  var index = null, asked = null, open = false, timer = 0, SHOW = 6;
  function load() {
    if (!asked) asked = root.fetch(form.getAttribute('data-index')).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) { index = j; });
    return asked;
  }
  function draw(toFirstNew) {
    var q = box.value.trim(), got = q ? search(index, q) : [], shown = open ? got : got.slice(0, SHOW);
    list.textContent = '';
    shown.forEach(function (r) {
      var li = doc.createElement('li'), a = doc.createElement('a'), t = doc.createElement('span'), d = doc.createElement('i');
      a.href = r.u; t.textContent = r.t; d.textContent = r.d; a.appendChild(t); a.appendChild(d); li.appendChild(a); list.appendChild(li);
    });
    list.hidden = !shown.length;
    more.hidden = shown.length === got.length;
    more.textContent = 'Show all ' + got.length;
    say.textContent = !q ? '' : !got.length ? 'Nothing here on that. The questions below cover everything on the site.' : !got[0].all ? 'No page has all of those words. The closest:' : got.length === 1 ? '1 page' : got.length + ' pages';
    if (toFirstNew) { var n = list.querySelectorAll('a')[SHOW]; if (n) n.focus(); }
    try { root.history.replaceState(root.history.state, '', address(q)); } catch (e) { /* an address we can't change is no reason to stop */ }
  }
  function address(q) {                                          // so Back brings the results back; anything else in the address stays
    var u = new URL(root.location.href); if (q) u.searchParams.set('q', q.slice(0, 120)); else u.searchParams.delete('q');
    return u.pathname + u.search + u.hash;
  }
  function go() {
    load().then(function () { draw(false); }).catch(function () { asked = null; say.textContent = "The search didn't load. The questions below cover everything on the site."; });
  }
  form.hidden = false;
  box.addEventListener('focus', function () { load().catch(function () { asked = null; }); });
  box.addEventListener('input', function () { open = false; root.clearTimeout(timer); timer = root.setTimeout(go, 120); });
  form.addEventListener('submit', function (e) { e.preventDefault(); root.clearTimeout(timer); go(); });
  more.addEventListener('click', function () { open = true; draw(true); });
  var first = ''; try { first = new URL(root.location.href).searchParams.get('q') || ''; } catch (e) { first = ''; }
  if (first) { box.value = first.slice(0, 120); go(); }
})(typeof window === 'undefined' ? this : window);
