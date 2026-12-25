// Today and Tomorrow buttons that fill a "ready when" date: on truck-canceled.html, and in the portal's "My truck didn't show" request (portal.js calls EFGDays).
// The form itself is sent by the page it is on.
(function () {
  'use strict';
  window.EFGDays = days;
  days(document.getElementById('f-urg-pickup_date'));
  function days(input) {
  if (!input) return;
  function day(n) {                              // the visitor's own calendar day, not the UTC one
    var d = new Date(); d.setDate(d.getDate() + n);
    function two(x) { return (x < 10 ? '0' : '') + x; }
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }
  var buttons = [['Today', 0], ['Tomorrow', 1]].map(function (p) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'tc-day'; b.textContent = p[0];
    b.addEventListener('click', function () { input.value = day(p[1]); show(); });
    input.parentNode.insertBefore(b, input);
    return [b, p[1]];
  });
  function show() { buttons.forEach(function (x) { x[0].setAttribute('aria-pressed', String(input.value === day(x[1]))); }); }
  input.addEventListener('input', show);
  input.form.addEventListener('reset', function () { setTimeout(show, 0); });
  show();
  }
})();
