// Carrier vetting on Home: a sample record is read by the four systems, one after the other, then cleared. It plays once when it is on the screen and stays finished.
// index.html carries the finished record, so with no script, reduced motion or a print it reads complete. Timing is in front.css (.vt-run); this starts it and counts the open items down.
(function () {
  'use strict';
  var box = document.querySelector('.vt'); if (!box || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var open = box.querySelector('.vt-open b'), AT = [0, 1300, 3000, 4500];
  box.classList.add('vt-wait'); open.textContent = '3';
  new IntersectionObserver(function (e, w) {
    if (!e.some(function (x) { return x.isIntersecting; })) return; w.disconnect(); box.classList.remove('vt-wait'); box.classList.add('vt-run');
    AT.slice(1).forEach(function (t, i) { setTimeout(function () { open.textContent = String(2 - i); }, t); });
    setTimeout(function () { box.classList.remove('vt-run'); }, 6400);
  }, { threshold: .2 }).observe(box);
})();
