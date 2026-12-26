// Carrier vetting on Home: a truck's sightings are drawn down the road it drove while its record is read, system by system, and then cleared. It plays once and stays finished.
// index.html carries the finished record, so with no script, reduced motion or a print it reads complete. The looks are in front.css (.vt); this only says when each part starts.
//   on a computer the parts follow one clock. Where the record stands under the map, each part waits until it is on the screen, and never starts before the one above it
(function () {
  'use strict';
  var box = document.querySelector('.vt'); if (!box || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var map = box.querySelector('.vt-map'), parts = [].slice.call(box.querySelectorAll('.vt-rows>li')).concat(box.querySelector('.vt-end')), ROAD = 3600, GAP = 1050, seen = [], began = 0, last = 0, next = 0, timer = 0;
  box.classList.add('vt-wait');
  // the earliest moment part i may start: a beat after the one before it; the sightings are counted when the last one is in
  function due(i) { var t = i ? last + GAP : began + 500; return i === 2 ? Math.max(t, began + ROAD) : t; }
  function step() {
    clearTimeout(timer); if (!began || next === parts.length || seen.indexOf(parts[next]) < 0) return;
    var left = due(next) - performance.now(); if (left > 0) { timer = setTimeout(step, left); return; }
    last = performance.now(); parts[next++].classList.add('go');
    if (next === parts.length) setTimeout(function () { box.classList.remove('vt-wait', 'vt-run'); parts.forEach(function (p) { p.classList.remove('go'); }); }, 900); else step();
  }
  var io = new IntersectionObserver(function (e) {
    e.forEach(function (x) { if (!x.isIntersecting) return; io.unobserve(x.target); if (x.target === map) { began = performance.now(); box.classList.add('vt-run'); } else seen.push(x.target); }); step();
  }, { threshold: .35 });
  parts.concat(map).forEach(function (p) { io.observe(p); });
})();
