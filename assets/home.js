// Home (Dec 23). Three small things, and the page reads the same without any of them.
(function () {
  'use strict';

  // 1. the two pieces with their own file. Each section stays hidden until its piece has drawn, so a missing file leaves no gap.
  var DRAW = {
    'home-deck': function (box) { if (!window.EFGDeck) return false; window.EFGDeck.mount(box, {}); return true; },
    'home-lanes': function (box) { return window.EFGLaneMap ? window.EFGLaneMap.draw(box, { small: true }) : false; }   // resolves to false when the data file is not there
  };
  [].forEach.call(document.querySelectorAll('.piece[data-load]'), function (sec) {
    var css = document.createElement('link'), js = document.createElement('script');
    css.rel = 'stylesheet'; css.href = sec.getAttribute('data-css');
    js.src = sec.getAttribute('data-load');
    js.onerror = function () { css.remove(); };
    js.onload = function () {
      var box = sec.querySelector('.slot');
      sec.hidden = false;                                  // a piece measures its box, so the box has to be laid out first
      Promise.resolve().then(function () { return DRAW[sec.id](box); }).then(function (ok) { sec.hidden = !ok; }, function () { sec.hidden = true; });
    };
    css.onload = function () { document.body.appendChild(js); };
    css.onerror = function () { css.remove(); };
    document.head.appendChild(css);
  });

  // 2. "Will it fit?" opens on a marked example. The first touch clears it, and the quote button waits for the visitor's own numbers.
  var fit = document.querySelector('#will-it-fit[data-example]');
  if (fit) {
    var ins = [].slice.call(fit.querySelectorAll('input[data-d]')), eg = fit.getAttribute('data-example').split('|');
    if (ins.length === eg.length && ins.every(function (i) { return !i.value; })) {
      var note = document.createElement('p');
      note.className = 'qt-eg'; note.textContent = 'Example shown. Type over it with yours.';
      fit.querySelector('form').appendChild(note);
      ins.forEach(function (i, n) { i.value = eg[n]; });
      fit.classList.add('eg');
      ins[0].dispatchEvent(new Event('change', { bubbles: true }));
      fit.addEventListener('focusin', function clear(e) {
        if (ins.indexOf(e.target) < 0) return;
        fit.removeEventListener('focusin', clear);
        ins.forEach(function (i) { i.value = ''; });
        fit.classList.remove('eg'); note.remove();
        ins[0].dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
  }

  // 3. one load in four steps: pick a step, see its paper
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
