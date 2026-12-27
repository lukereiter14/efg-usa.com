// The Urgent button on every quote request: the public form, the portal and the sample. It is the button "Need this picked up today", a tick box named "urgent". What it does with the pickup days is in quote-more.js.
// Every reader of these forms takes a box's value, ticked or not, so here the value is empty while it is off. What it marks: tools/URGENT-MARKS.md.
(function () {
  'use strict';
  var YES = 'Truck needed ASAP', START = 'URGENT: ';
  function mount(f) {
    var box = f && f.querySelector('input[data-urgent]'), card, done, line; if (!box || f.efgUrgent) return;
    card = f.closest('.msg'); done = f.parentNode.querySelector('.done');
    function put(on) {
      box.checked = on; box.value = on ? YES : '';
      if (card) { if (on) card.setAttribute('data-subject', START + 'Website RFQ'); else card.removeAttribute('data-subject'); }
    }
    f.efgUrgent = { set: put, sync: function () { put(box.checked || !!box.value); } };
    f.addEventListener('input', function (e) { if (e.target === box) put(box.checked); else f.efgUrgent.sync(); }, true);
    f.addEventListener('change', function (e) { if (e.target === box) put(box.checked); }, true);
    f.addEventListener('reset', function () { put(false); });
    if (done) {
      line = document.createElement('p'); line.className = 'ug-said'; line.hidden = true;
      line.innerHTML = 'It is marked for a pickup today. Please also contact us by phone at <a class="nb" href="tel:+16162725369">(616) 272-5369</a>. No truck is booked until we confirm it in writing, so keep your other options open.';
      done.insertBefore(line, done.querySelector('pre, .pt-sum, .qpaper-box, .again').closest('.done > *'));
      f.addEventListener('submit', function () { line.hidden = !box.checked; }, true);
    }
    put(box.checked);
  }
  window.EFGUrgent = {
    mount: mount, start: START,
    set: function (f, on) { if (f && f.efgUrgent) f.efgUrgent.set(on); },
    sync: function (f) { if (f && f.efgUrgent) f.efgUrgent.sync(); }
  };
  [].forEach.call(document.querySelectorAll('form'), mount);
})();
