// Load sheets and the vendor file page. Shows one trailer's sheet at a time and prints it alone. What is typed is copied to the same line on the other sheets, and goes nowhere else.
(function () {
  'use strict';
  var main = document.querySelector('main.ds'), sheets = [].slice.call(main.querySelectorAll('.sh')), pick = [].slice.call(main.querySelectorAll('.pk a')), pdf = main.querySelector('[data-pdf]'), go = main.querySelector('[data-print]');
  function show() {
    var id = location.hash.slice(1), at = sheets.filter(function (s) { return s.id === id; })[0] || sheets[0];
    sheets.forEach(function (s) { s.hidden = s !== at; });
    pick.forEach(function (a) { if (a.hash === '#' + at.id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (pdf) pdf.href = 'assets/sheets/load-sheet-' + at.id + '.pdf';
  }
  if (pick.length) {
    // a link from a trailer page names its sheet: the browser then jumps to it, sooner or later than this runs. With this margin that jump ends at the top of the page too
    sheets.forEach(function (s) { s.style.scrollMarginTop = '9999px'; });
    // a choice changes the sheet in place: the page does not jump
    pick.forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); history.replaceState(null, '', a.hash); show(); }); });
    addEventListener('hashchange', function () { show(); scrollTo(0, 0); });
    show(); if (location.hash) requestAnimationFrame(function () { scrollTo(0, 0); });
    main.addEventListener('input', function (e) { var n = e.target.getAttribute('data-n'); if (n) [].forEach.call(main.querySelectorAll('[data-n="' + n + '"]'), function (x) { if (x !== e.target) x.value = e.target.value; }); });
  }
  go.hidden = false; go.addEventListener('click', function () { print(); });
})();
