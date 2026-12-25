/* Carrier vetting and Technology: draws the first chart at page load, starts each other drawing as it comes into view and fills the long lines with the page's own scroll. Reads the scroll, never changes it.
   Without this file, or when the reader asks for less motion, assets/sys.css shows everything finished. */
(function () {
  var m = document.querySelector('main.sy'), still = matchMedia('(prefers-reduced-motion:reduce)');
  if (!m || still.matches || !('IntersectionObserver' in window)) return;
  m.classList.add('mo');
  var see = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting || e.boundingClientRect.bottom < 0) { e.target.classList.add('go'); see.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -22% 0px', threshold: .12 });
  // the first chart (.zg, .zm) is in the first screen: it draws at once and never waits for a scroll
  m.querySelectorAll('[data-in]').forEach(function (x) { if (x.matches('.zg,.zm')) x.classList.add('go'); else see.observe(x); });
  var rails = [].slice.call(m.querySelectorAll('[data-rail]')), due = 0;
  function fill() {
    due = 0; var h = innerHeight;
    rails.forEach(function (r) {
      var b = r.getBoundingClientRect(), across = r.classList.contains('zs') && getComputedStyle(r).display === 'grid';
      // a tall line fills to a point two thirds down the window; the flat one fills while it crosses the middle of it
      var p = across ? (h * .88 - b.top) / (h * .5) : (h * .68 - b.top) / b.height;
      p = Math.max(+r.dataset.p || 0, Math.min(1, p)); r.dataset.p = p; // what has been read stays filled
      r.style.setProperty('--p', p.toFixed(4));
      if (across || r.classList.contains('zs')) [].forEach.call(r.children, function (c, i, a) { if (p > 0) c.classList.toggle('on', p >= i / a.length); });
    });
  }
  function ask() { if (!due) due = requestAnimationFrame(fill); }
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); fill();
  if (still.addEventListener) still.addEventListener('change', function () { if (still.matches) { m.classList.remove('mo'); rails.forEach(function (r) { r.style.removeProperty('--p'); }); rails = []; } });
})();
