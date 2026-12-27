/* The page behind the link in our email, l.html: who it asks. link-page.js draws.
 *
 * It asks one address, the door "load-link" of our office, and nobody else: no visit is counted and no other file of ours is read that could.
 * THE KEY of the page stands behind the #. It stays in this page: it is in no address that a server sees, it is never written down on the device, and the address bar is left as it came, so a saved link still works.
 * WHAT A CODE OPENED ("open") stays on this device for as long as the office says, under a fingerprint of the key. "Lock this page" throws it away. */
(function () {
  'use strict';
  var DOOR = 'https://axyntpuyafmslzarlgds.supabase.co/functions/v1/load-link', MY = 'efg-link-';
  var me = document.currentScript, file = me ? { load: me.getAttribute('data-load'), track: me.getAttribute('data-track'), show: me.getAttribute('data-show'), sheet: me.getAttribute('data-sheet'), quote: me.getAttribute('data-quote'), map: me.getAttribute('data-map') } : {}, view = document.getElementById('pt-view'), link = '', open = '', slot = '', got = null, first = true; if (!view || !window.EFGLink) return;

  /* ---- what stays on this device */
  function store(fn) { try { return fn(window.localStorage); } catch (e) { return null; } }      // blocked or full: the code is asked for again next time
  function read(s, k) { try { var x = JSON.parse(s.getItem(k)); return x && typeof x.open === 'string' && Date.parse(x.until) > Date.now() ? x.open : ''; } catch (e) { return ''; } }
  function clean() { store(function (s) { for (var i = s.length - 1, k; i >= 0; i--) { k = s.key(i); if (k && k.indexOf(MY) === 0 && !read(s, k)) s.removeItem(k); } }); }
  function mark(key) { return window.crypto && crypto.subtle ? crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)).then(function (b) { return MY + [].map.call(new Uint8Array(b).slice(0, 12), function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }).catch(function () { return ''; }) : Promise.resolve(''); }
  function drop() { open = ''; if (slot) store(function (s) { s.removeItem(slot); }); }

  function call(body, ms) {
    var stop = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (stop) stop.abort(); }, ms), o = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }; if (stop) o.signal = stop.signal;
    return fetch(DOOR, o).then(function (r) { return { r: r, end: function () { clearTimeout(t); } }; }, function (e) { clearTimeout(t); throw e; });
  }
  function ask(w) {
    var q = { link: link }, k, mine = link; for (k in w) q[k] = w[k]; if (open && w.do !== 'code' && w.do !== 'open' && w.do !== 'press' && w.do !== 'photo') q.open = open; if (!mine) return Promise.resolve({ ok: false, why: 'closed' });
    return call(q, w.do === 'photo' ? 90000 : 20000).then(function (x) { return x.r.json().then(function (j) { x.end(); if (mine !== link) return new Promise(function () { /* another page is open now */ }); if (j && j.ok && w.do === 'send_on' && typeof j.url === 'string') j.url = here(j.url); return j; }, function (e) { x.end(); throw e; }); });
  }
  /* The office writes the longer address (load.html), which leads here. What people pass on is the short one. */
  function here(u) { var m = /#([0-9a-f]{64})$/.exec(u); return m ? 'https://efg-usa.com/l.html#' + m[1] : u; }
  function paper(id) {
    return call({ do: 'paper', link: link, open: open, paper: id }, 60000).then(function (x) {
      var r = x.r, type = r.headers.get('content-type') || ''; if (!r.ok || /json/.test(type)) { x.end(); throw new Error('no paper'); } var m = /filename="?([\w. -]+)"?/.exec(r.headers.get('content-disposition') || '');
      return r.blob().then(function (b) { x.end(); return { blob: b, name: m ? m[1] : 'EFG-paper' + ({ 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/heic': '.heic' }[b.type] || '') }; }, function (e) { x.end(); throw e; });
    });
  }
  /* The files that draw a load, its tracking and a quote: read once, in this order. */
  function need() {
    if (!got) got = Promise.all([file.load, file.track, file.show, file.sheet, file.quote].map(function (src) { return new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.async = false; s.onload = ok; s.onerror = bad; document.head.appendChild(s); }); })).catch(function (e) { got = null; throw e; });
    return got;
  }
  function mount(html, title, quiet) {
    view.innerHTML = html; view.removeAttribute('aria-busy'); document.title = title + ' | Engineered Freight Group'; if (first || quiet) { first = false; return; }      // the first screen leaves the focus where the page starts
    var h = view.querySelector('[data-focus]'); window.scrollTo(0, 0); if (h) h.focus({ preventScroll: true });
  }
  var page = window.EFGLink.make({ view: view, mount: mount, ask: ask, paper: paper, need: need, map: file.map, all: 'portal.html', drop: drop, keep: function (o, until) { open = o; if (slot) store(function (s) { s.setItem(slot, JSON.stringify({ open: o, until: until })); }); } });

  function start() {
    var m = /^#\/?([0-9a-f]{64})$/i.exec(location.hash.trim()), my = link = m ? m[1].toLowerCase() : ''; open = slot = ''; page.forget(); clean();
    if (!my) { page.open(); return; }      // no key, or one that was cut off: the same words as for one that is over
    mark(my).then(function (s) { if (my !== link) return; slot = s; open = s && store(function (x) { return read(x, s); }) || ''; if (open) need().catch(function () { /* asked again when it is drawn */ }); page.open(); });
  }
  window.addEventListener('hashchange', start); start();
  document.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); view.focus(); });      // the address holds the key: it stays as it is
})();
