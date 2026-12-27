/* "Which trailer do I need?" beside the trailer box of a quote request, in the portal and in the sample. One tap on a row picks that trailer.
 * Typical figures for legal loads, the same ones as on equipment.html. Asks nobody for anything. */
(function () {
  'use strict';
  var T = [      // name in the select, freight height, weight, deck, best for
    ['Flatbed', '8\u20326\u2033', '48,000 lb', '48\u2032 or 53\u2032 deck, about 5\u2032 high', 'Steel, lumber and building materials, loaded from the side or overhead'],
    ['Step deck', '10\u2032', '48,000 lb', '37\u2032 lower and 11\u2032 upper deck, about 3\u20326\u2033 high', 'Machinery and crated freight too tall for a flatbed'],
    ['RGN', '11\u20326\u2033', '35,000 to 44,000 lb', '24\u2032 to 30\u2032 well, about 2\u2032 high', 'Equipment that drives on, and the tallest pieces'],
    ['Conestoga', '8\u2032', '44,000 lb', '48\u2032 or 53\u2032 deck, about 5\u2032 high', 'Coated steel and finished freight that has to stay covered'],
    ['Hotshot', '10\u2032', '8,000 lb', '30\u2032 to 40\u2032 deck, about 3\u20326\u2033 high', 'Small loads and short-notice parts']
  ];
  window.EFGTrailers = { list: T, mount: function (f) {
    var s = f.elements.trailer, at = f.querySelector('[data-f="trailer"]'); if (!s || !at || f.querySelector('.tg')) return;
    var d = document.createElement('details'); d.className = 'tg';
    d.innerHTML = '<summary>Which trailer do I need?</summary><ul>' + T.map(function (t) {
      return '<li><button type="button" value="' + t[0] + '" aria-pressed="false"><b>' + t[0] + '</b><span class="tg-h">up to <b>' + t[1] + '</b> tall</span><span class="tg-w">' + t[2] + '. ' + t[3] + '</span><span class="tg-f">' + t[4] + '</span></button></li>'; }).join('') +
      '</ul><p>Typical figures for legal loads. Some states differ, and the hotshot weight is for a rig that needs no CDL. Not sure? Pick \u201cNot sure\u201d and give us the size. We pick the trailer from there.</p>';
    at.parentNode.parentNode.insertBefore(d, at.parentNode.nextSibling);
    function mark() { [].forEach.call(d.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(b.value === s.value)); }); }
    d.addEventListener('toggle', mark); s.addEventListener('change', mark);
    d.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; s.value = b.value; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); d.open = false; s.focus(); });
  } };
})();
