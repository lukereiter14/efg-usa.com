// Home (Dec 23). Two small things, and the page reads the same without any of them.
(function () {
  'use strict';

  // 1. the lane map has its own file. Its place is kept from the start (home.css), and the section goes if a file is missing.
  var DRAW = {
    'home-lanes': function (box) { return window.EFGLaneMap ? window.EFGLaneMap.draw(box, { small: true }) : false; }   // resolves to false when the data file is not there
  };
  function bring(sec) {
    var css = document.createElement('link'), js = document.createElement('script');
    css.rel = 'stylesheet'; css.href = sec.getAttribute('data-css');
    js.src = sec.getAttribute('data-load');
    js.onerror = function () { css.remove(); sec.remove(); };
    js.onload = function () {
      var box = sec.querySelector('.slot');
      sec.hidden = false;                                  // a piece measures its box, so the box has to be laid out first
      Promise.resolve().then(function () { return DRAW[sec.id](box); }).then(function (ok) { if (!ok) sec.remove(); }, function () { sec.remove(); });
    };
    css.onload = function () { document.body.appendChild(js); };
    css.onerror = function () { css.remove(); sec.remove(); };
    document.head.appendChild(css);
  }
  // its files wait until the reader is about a screen and a half away. The section before it is the one to watch.
  [].forEach.call(document.querySelectorAll('.piece[data-load]'), function (sec) {
    sec.setAttribute('data-on', '');
    var near = sec.previousElementSibling;
    if (!near || !window.IntersectionObserver) return bring(sec);
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); bring(sec); } }, { rootMargin: '99999px 0px 1200px 0px' });
    io.observe(near);
  });

  // 2. one load in four steps: pick a step, see its paper
  var run = document.querySelector('.run4');
  if (run) {
    var steps = [].slice.call(run.children), wide = window.matchMedia('(min-width:901px)');
    var open = function (li, on) { li.classList.toggle('now', on); li.querySelector('h3 button').setAttribute('aria-expanded', String(on)); };
    steps.forEach(function (li, n) {
      var h = li.querySelector('h3'), b = document.createElement('button'), s = li.querySelector('.sheet');
      s.id = 'step-' + (n + 1); b.type = 'button'; b.setAttribute('aria-controls', s.id);
      while (h.firstChild) b.appendChild(h.firstChild);
      h.appendChild(b); open(li, n === 0);
      li.addEventListener('click', function (e) {
        if (e.target.closest('.sheet')) return;
        var was = li.classList.contains('now');
        if (was && wide.matches) return;                   // on a wide screen one paper is always showing
        if (wide.matches) steps.forEach(function (x) { open(x, x === li); }); else open(li, !was);
      });
    });
    run.classList.add('on');
    var size = function () {                               // the tallest paper sets the height, so nothing jumps
      if (!wide.matches) return;
      if (steps.filter(function (x) { return x.classList.contains('now'); }).length !== 1) steps.forEach(function (x, n) { open(x, n === 0); });
      run.style.removeProperty('--h');
      run.style.setProperty('--h', Math.max.apply(null, steps.map(function (x) { var s = x.querySelector('.sheet'); s.style.minHeight = '0'; var v = s.offsetHeight; s.style.minHeight = ''; return v; })) + 'px');
    };
    size(); window.addEventListener('resize', size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  }
})();
