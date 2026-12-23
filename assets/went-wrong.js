// The damage note maker. It builds plain text from what is typed, on this page only: no request, no storage.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById('ww-' + id); }, box = $('n');
  if (!box) return;
  var out = $('text'), msg = $('msg'), ids = ['load', 'date', 'time', 'what', 'count', 'pack', 'sign'], BLANK = '(not filled in)';
  function val(id) { return $(id).value.trim(); }
  // A date box takes "26" as the year 0026. Read that as 2026; any other year outside 2000 to 2099 is a slip and stays out of the note.
  function day() {
    var p = val('date').split('-'), y = +p[0];
    if (p.length !== 3) return null;
    if (y < 100) y += 2000;
    return { y: y, m: p[1], d: p[2], ok: y >= 2000 && y < 2100 };
  }
  function warn(on) { var e = $('date-e'); e.hidden = !on; e.textContent = on ? 'Check the year.' : ''; if (on) $('date').setAttribute('aria-invalid', 'true'); else $('date').removeAttribute('aria-invalid'); }
  function settle() {  // once the person leaves the box, so it never fights the typing
    var d = day();
    if (d && d.ok && +val('date').split('-')[0] !== d.y) $('date').value = d.y + '-' + d.m + '-' + d.d;
    warn(!!d && !d.ok);
  }
  function when() {
    var d = day(), t = val('time'), a = [];
    if (d && d.ok) { a.push(new Date(d.y, d.m - 1, +d.d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })); }
    if (t) { var h = +t.slice(0, 2); a.push((h % 12 || 12) + t.slice(2, 5) + (h < 12 ? ' AM' : ' PM')); }
    return a.join(', ');
  }
  function build() {
    var ph = $('ph-y').checked ? 'Yes' : $('ph-n').checked ? 'No' : '';
    return 'DAMAGE NOTE\n\n' + [
      ['Load or bill of lading number', val('load')], ['Date and time', when()], ['Damaged or missing', val('what')], ['How many pieces', val('count')],
      ['Packaging', val('pack')], ['Delivery receipt signed by', val('sign')], ['Photos taken', ph]
    ].map(function (r) { return r[0] + ':\n' + (r[1] || BLANK); }).join('\n\n');
  }
  function draw() { out.textContent = build(); msg.textContent = ''; }
  function pick() {
    var r = document.createRange(), s = window.getSelection();
    r.selectNodeContents(out); s.removeAllRanges(); s.addRange(r); out.focus();
    msg.textContent = 'The note is selected. Copy it from here.';
  }
  box.addEventListener('input', draw);
  box.addEventListener('change', draw);
  $('date').addEventListener('blur', function () { settle(); draw(); });
  $('date').addEventListener('input', function () { var d = day(); if (!d || d.ok) warn(false); });
  $('copy').addEventListener('click', function () {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return pick();
    navigator.clipboard.writeText(build()).then(function () { msg.textContent = 'Copied. Paste it into an email or a text.'; }, pick);
  });
  $('print').addEventListener('click', function () { document.body.classList.add('ww-one'); window.print(); });
  window.addEventListener('afterprint', function () { document.body.classList.remove('ww-one'); });
  function clear() { ids.forEach(function (id) { $(id).value = ''; }); $('ph-y').checked = $('ph-n').checked = false; warn(false); draw(); }
  $('clear').addEventListener('click', function () { clear(); $('load').focus(); msg.textContent = 'Cleared.'; });
  window.addEventListener('pageshow', function () { settle(); draw(); });  // the back button may bring typed words back: show the note that matches them
  box.hidden = false;
  draw();
})();
