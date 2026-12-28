// "Where it moves": the drawn map answers. Each lane is as thick as its tons, a dot runs the way the freight goes, and a tap on a lane or on its row lights that one. The figures are the ones in the table beside it.
(function () {
  'use strict';
  var drawn = document.querySelector('section svg .arc'), svg = drawn && drawn.ownerSVGElement, box = svg && svg.closest('section');
  if (!svg) return;
  var arcs = [].slice.call(svg.querySelectorAll('.arc')), table = !!box.querySelector('.lt'), rows = [].slice.call(box.querySelectorAll(table ? '.lt tbody tr' : '.lns li'));
  if (rows.length !== arcs.length) return;
  function name(r) { return table ? r.querySelector('th').textContent : r.firstChild.textContent; }
  function value(r) { return table ? r.querySelector('td').textContent + ' thousand tons' : r.querySelector('span').textContent; }
  var NS = 'http://www.w3.org/2000/svg', still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var tons = rows.map(function (r) { var v = value(r); return (parseFloat(v.replace(/,/g, '')) || 0) * (/million/.test(v) ? 1e6 : /thousand/.test(v) ? 1e3 : 1); }), most = Math.max.apply(null, tons) || 1;
  var css = document.createElement('style');
  css.textContent = '.wm svg .arc{stroke:#FF7A35;vector-effect:non-scaling-stroke;transition:opacity .2s}.wm svg .hit{fill:none;stroke:transparent;stroke-width:22;vector-effect:non-scaling-stroke;pointer-events:stroke;cursor:pointer}.wm svg .go{fill:#fff;pointer-events:none;transition:opacity .2s}.wm svg text,.wm svg .sq{pointer-events:none}'
    + '.wm .lt tbody tr,.wm .lns li{cursor:pointer;-webkit-tap-highlight-color:transparent}.wm .lt tbody tr:hover,.wm .lns li:hover{background:#262E35}.wm .lt tbody tr:focus-visible,.wm .lns li:focus-visible{outline:3px solid #FF7A35;outline-offset:-3px}.wm .lt tbody tr.on,.wm .lns li.on{background:#262E35}.wm .lt tbody tr.on>th,.wm .lns li.on{box-shadow:inset 4px 0 0 #FF7A35;padding-left:12px}'
    + '.wm svg .off{opacity:.16}.wm-tap{margin-left:.5em;line-height:1;color:#FF7A35;font-weight:700}';
  document.head.appendChild(css); box.classList.add('wm');
  // the call to tap shares a line that is already there, so the page gets no longer
  var say = document.createElement('span'), line = box.querySelector('.lt caption') || box.querySelector('.lnk'), on = -1;
  say.className = 'wm-tap'; say.textContent = (window.matchMedia('(pointer:fine)').matches ? 'Click' : 'Tap') + ' a lane to follow it.'; if (line) line.appendChild(say);
  var first = svg.querySelector('.sq'), dots = arcs.map(function (a, i) {
    a.style.strokeWidth = (2 + 5 * Math.sqrt(tons[i] / most)).toFixed(1) + 'px';
    if (still) return null;
    var c = document.createElementNS(NS, 'circle'), m = document.createElementNS(NS, 'animateMotion');
    c.setAttribute('class', 'go'); c.setAttribute('r', '6');
    m.setAttribute('path', a.getAttribute('d')); m.setAttribute('dur', (2.6 + a.getTotalLength() / 260).toFixed(2) + 's'); m.setAttribute('repeatCount', 'indefinite');
    c.appendChild(m); svg.insertBefore(c, first); return c;
  });
  function pick(i) {
    on = i === on ? -1 : i;
    arcs.forEach(function (a, k) { var off = on >= 0 && k !== on; a.classList.toggle('off', off); if (dots[k]) dots[k].classList.toggle('off', off); rows[k].classList.toggle('on', k === on); rows[k].setAttribute('aria-pressed', String(k === on)); });
  }
  arcs.forEach(function (a, i) { var h = document.createElementNS(NS, 'path'); h.setAttribute('class', 'hit'); h.setAttribute('d', a.getAttribute('d')); h.addEventListener('click', function () { pick(i); }); svg.insertBefore(h, first); });
  rows.forEach(function (r, i) {
    r.tabIndex = 0; r.setAttribute('aria-pressed', 'false');
    r.addEventListener('click', function () { pick(i); });
    r.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(i); } });
  });
})();
