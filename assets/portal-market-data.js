/* For portal-tool-market-data.html: reads our three market files and gives them to the sample portal around it. Opened by itself it goes there. */
(function () {
  'use strict';
  if (window.parent === window) { location.replace('portal-sample.html#/market'); return; }
  function json(f) { return fetch('assets/market-' + f + '.json', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  Promise.all(['updates', 'note', 'data'].map(json)).then(function (a) { window.parent.postMessage({ efg: 'market', updates: a[0], note: a[1], data: a[2] }, location.origin); });
})();
