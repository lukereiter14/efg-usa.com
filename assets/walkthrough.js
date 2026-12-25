/* The 60-second walkthrough on How we work. No library, no video file, no network calls beyond its own five pictures.
   Nothing moves until the visitor presses Play. It never takes over the scroll, the keyboard or the focus.
   One clock (t, in seconds) drives it. Pause stops the clock, and the css animations stop with it. */
(function () {
  'use strict';
  var box = document.querySelector('.wk-p'); if (!box) return;
  var $$ = function (s) { return [].slice.call(box.querySelectorAll(s)); };
  var scenes = $$('.wk-s>li'), tabs = $$('.wk-n button'), play = box.querySelector('.wk-play'), say = box.querySelector('.wk-say'), at = box.querySelector('.wk-at');
  var rail = box.querySelector('.wk-r'), still = matchMedia('(prefers-reduced-motion:reduce)');
  var len = scenes.map(function (s) { return +s.getAttribute('data-s'); });
  var from = scenes.map(function (s) { return s.getAttribute('data-x').split(' ').map(Number); });      // where the mark is when the scene starts and ends
  var start = [], total = 0; len.forEach(function (n) { start.push(total); total += n; });
  var stage = scenes.map(function (s) { return +s.getAttribute('data-n'); });      // which of the seven buttons the scene belongs to
  var t = 0, now = -1, on = false, was = 0, raf = 0;
  var ICON = { Play: 'M4 2l13 7-13 7z', Pause: 'M3 2h4v14H3zM11 2h4v14h-4z', 'Play again': 'M4 2l13 7-13 7z' };

  function ease(p) { return p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function pictures() { $$('img[data-src]').forEach(function (i) { i.srcset = i.getAttribute('data-srcset'); i.src = i.getAttribute('data-src'); i.removeAttribute('data-src'); }); }
  function label(w) { play.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="' + ICON[w] + '"/></svg><span>' + w + '</span>'; }
  function draw() {
    var k = scenes.length - 1; while (k && t < start[k]) k--;
    if (k !== now) {
      scenes.forEach(function (s, i) { s.classList.toggle('on', i === k); });
      tabs.forEach(function (b, i) { if (i === stage[k]) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      at.textContent = tabs[stage[k]].textContent + ', ' + (stage[k] + 1) + ' of ' + tabs.length;      // on phones the bars carry no names, so this line does
      now = k;
    }
    var p = Math.min(1, (t - start[k]) / len[k]), x = from[k];
    rail.style.setProperty('--x', still.matches ? x[1] : x[0] + (x[1] - x[0]) * ease(Math.min(1, p * 1.25)));
    tabs.forEach(function (b, i) {
      var a = 0, n = 0; stage.forEach(function (s, j) { if (s === i) { n += len[j]; a += Math.max(0, Math.min(len[j], t - start[j])); } });
      b.style.setProperty('--p', still.matches ? (i < stage[k] || (i === stage[k] && t > 0) ? 1 : 0) : a / n);
    });
  }
  function tick(ms) {
    if (!on) return;
    t = Math.min(total, t + Math.min(100, ms - (was || ms)) / 1000); was = ms; draw();      // a hidden tab gets no ticks, so it waits where it was
    if (t >= total) stop('Play again'); else raf = requestAnimationFrame(tick);
  }
  function go() { pictures(); if (t >= total) { t = 0; now = -1; } on = true; was = 0; box.classList.add('go', 'run'); label('Pause'); draw(); raf = requestAnimationFrame(tick); }
  function stop(w) { on = false; cancelAnimationFrame(raf); box.classList.remove('run'); label(w || 'Play'); if (w) box.classList.remove('go'); }

  play.addEventListener('click', function () { if (on) stop(); else go(); });
  tabs.forEach(function (b, i) {
    b.addEventListener('click', function () {      // go to a stage: it keeps playing if it was playing, and stands still, fully shown, if it was not
      var k = stage.indexOf(i), s = scenes[k]; pictures(); t = start[k]; now = -1;
      if (on) was = 0; else { box.classList.remove('go'); label('Play'); }
      scenes.forEach(function (x) { x.classList.remove('on'); }); void box.offsetWidth; draw();
      say.textContent = b.textContent + '. ' + s.querySelector('h3').textContent + ' ' + s.querySelector('.wk-w p').textContent;
    });
  });
  label('Play'); box.classList.add('wk-on'); draw();
})();
