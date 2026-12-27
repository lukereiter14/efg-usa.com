/* For portal-tool-market-data.html: reads our three market files and gives them to the sample portal around it. Opened by itself it goes there. */
(function () {
  'use strict';
  if (window.parent === window) { location.replace('portal-sample.html#/market'); return; }
  function json(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(function () { return null; }); }
  Promise.all([json('assets/market-updates.json'), json('assets/market-note.json'), json('assets/market-trend.json')]).then(function (a) { window.parent.postMessage({ efg: 'market', updates: a[0], note: a[1], trend: a[2] }, location.origin); });
})();
