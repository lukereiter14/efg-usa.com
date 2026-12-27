/* "Which trailer fits?" under the trailers of a quote request, in the portal and in the sample. One tap on a row picks that trailer, another tap takes it out.
 * Typical figures for legal loads, the same ones as on equipment.html (tools/test-trailer-pages.js compares them). Asks nobody for anything. */
(function () {
  'use strict';
  var T = [      // name on the button, freight height, weight, deck, best for
    ['Flatbed', '8\u20324\u2033', '48,000 lb', '48\u2032 or 53\u2032 deck, about 5\u2032 high', 'Steel, building materials and lumber, loaded from the side or overhead'],
    ['Step deck', '9\u203210\u2033', '48,000 lb', '37\u2032 lower and 11\u2032 upper deck, about 3\u20326\u2033 high', 'Machinery and crated freight too tall for a flatbed'],
    ['RGN', '11\u20324\u2033', '35,000 to 44,000 lb', '24\u2032 to 30\u2032 well, about 2\u2032 high', 'Equipment that drives on, and the tallest pieces'],
    ['Conestoga', '8\u2032', '44,000 lb', '48\u2032 or 53\u2032 deck, about 5\u2032 high', 'Coated steel and finished freight that has to stay covered'],
    ['Hotshot', '9\u203210\u2033', '8,000 lb', '30\u2032 to 40\u2032 deck, about 34\u2033 high', 'Small loads and short-notice parts']
  ];
  /* get() -> the trailers picked now.  pick(name) turns one on or off. */
  window.EFGTrailers = { list: T, mount: function (f, get, pick) {
    var at = f.querySelector('.qf-chips'); if (!at || f.querySelector('.tg')) return;
    var d = document.createElement('details'); d.className = 'tg';
    d.innerHTML = '<summary>Which trailer fits?</summary><ul>' + T.map(function (t) {
      return '<li><button type="button" value="' + t[0] + '" aria-pressed="false"><b>' + t[0] + '</b><span class="tg-h">up to <b>' + t[1] + '</b> tall</span><span class="tg-w">' + t[2] + '. ' + t[3] + '</span><span class="tg-f">' + t[4] + '</span></button></li>'; }).join('') +
      '</ul><p>Typical figures for legal loads. Some states differ, and the hotshot weight is for a rig that needs no CDL. Not sure? Pick \u201cNot sure\u201d and tell us what it is and how big. We tell you the trailer from there.</p>';
    at.parentNode.insertBefore(d, at.nextSibling);
    function mark() { var on = get(); [].forEach.call(d.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(on.indexOf(b.value) >= 0)); }); }
    d.addEventListener('toggle', mark); f.addEventListener('change', mark);
    d.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { pick(b.value); mark(); } });
  } };
})();
