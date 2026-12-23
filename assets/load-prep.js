/* The ready list on load-prep-guide.html: counts, names what is missing, remembers the ticks in this browser. Sends nothing. */
(function (root) {
  'use strict';
  var KEY = 'efg-load-ready';
  function line(items) {   // items: [{ on: true, s: 'weights' }]
    var miss = items.filter(function (i) { return !i.on; }).map(function (i) { return i.s; });
    return { count: (items.length - miss.length) + ' of ' + items.length + ' ready', missing: miss.length ? 'Still to get: ' + miss.join(', ') + '.' : 'Nothing missing.' };
  }
  if (typeof module !== 'undefined' && module.exports) { module.exports = { line: line, KEY: KEY }; return; }
  var sheet = document.querySelector('.lp-sheet'); if (!sheet) return;
  var boxes = [].slice.call(sheet.querySelectorAll('input[type=checkbox]')), bar = sheet.querySelector('.lp-bar'), out = sheet.querySelector('.lp-n'), undo = sheet.querySelector('[data-lp=undo]'), last = null, store = null;
  try { store = root.localStorage; store.getItem(KEY); } catch (e) { undo = sheet.querySelector('[data-lp=undo]'), last = null, store = null; }
  function show() {
    var r = line(boxes.map(function (b) { return { on: b.checked, s: b.getAttribute('data-s') }; }));
    out.querySelector('b').textContent = r.count; out.querySelector('span').textContent = r.missing;
  }
  function save() {
    var on = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.id; });
    try { if (store) { if (on.length) store.setItem(KEY, JSON.stringify(on)); else store.removeItem(KEY); } } catch (e) {}
  }
  function keep(on) { last = on; undo.hidden = !on; }   // the ticks Clear took away, until the next tick
  function load() {
    var on = []; try { on = JSON.parse((store && store.getItem(KEY)) || '[]'); } catch (e) {}
    if (!Array.isArray(on)) on = [];
    keep(null); boxes.forEach(function (b) { b.checked = on.indexOf(b.id) > -1; }); show();
  }
  sheet.addEventListener('change', function () { keep(null); show(); save(); });
  sheet.addEventListener('click', function (e) {
    var b = e.target.closest('[data-lp]'); if (!b) return;
    if (b.getAttribute('data-lp') === 'print') return root.print();
    if (b === undo) {
      boxes.forEach(function (x) { x.checked = last.indexOf(x) > -1; }); keep(null);
      sheet.querySelector('[data-lp=clear]').focus();      // the button that had the focus is gone
    } else {
      var on = boxes.filter(function (x) { return x.checked; }); if (!on.length) return;
      boxes.forEach(function (x) { x.checked = false; }); keep(on);
    }
    show(); save();
  });
  root.addEventListener('pageshow', load);   // also when Back brings the page out of memory
  root.addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) load(); });   // ticked or cleared in another tab
  bar.hidden = false; load();
})(typeof window !== 'undefined' ? window : this);
