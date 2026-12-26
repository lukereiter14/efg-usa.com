// Ties the trailer table on Home to the deck above it: the row of the trailer on the deck is marked, and says so.
(function () {
  'use strict';
  var deck = document.querySelector('[data-live-deck]'), rows = [].slice.call(document.querySelectorAll('.tv tbody tr[data-t]')); if (!deck || !rows.length || !window.MutationObserver) return;
  function mark() { var t = deck.getAttribute('data-trailer'); rows.forEach(function (r) { r.classList.toggle('on', r.getAttribute('data-t') === t); }); }
  new MutationObserver(mark).observe(deck, { attributes: true, attributeFilter: ['data-trailer'] }); mark();
})();
