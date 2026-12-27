// approved-vendor.html only. The four rows open one short form under the row that was tapped, already set to that paper. It changes what is
// shown and ticked, never how the form is checked or sent: that is site.js, attach.js and send-request.js.
(function () {
  'use strict';
  var msg = document.getElementById('vendor-form-send'), list = document.querySelector('.vl');
  if (!msg || !list) return;
  var form = msg.querySelector('form'), done = msg.querySelector('.done'), more = msg.querySelector('.vn-more'), own = msg.querySelector('.own'), holder = msg.querySelector('.vq-h');
  var BOX = { coi: 'f-home-pp-coi', w9: 'f-home-pp-w9', form: 'f-home-pp-qa' }, now = '';
  function box(k) { return document.getElementById(BOX[k]); }
  function theirs() { return !!(form.elements.attached.value || form.elements.vendor_link.value.trim()); }      // they already gave us their form
  function set() {
    Object.keys(BOX).forEach(function (k) { box(k).checked = k === now || (k === 'form' && theirs()); });
  }
  // the certificate's name comes first when the certificate is what they asked for, and under its tick box when it is an extra
  function place() {
    var rows = form.querySelectorAll('.fr');
    if (now === 'coi') form.insertBefore(holder, rows[0]); else form.insertBefore(holder, more);
    msg.setAttribute('data-open', now); msg.classList.toggle('has', theirs());
  }
  function draw() {
    [].forEach.call(list.querySelectorAll('[data-item]'), function (li) {
      var b = li.querySelector('.vr'), w = b.querySelector('i'), on = li.getAttribute('data-item') === now;
      b.setAttribute('aria-expanded', on ? 'true' : 'false'); w.textContent = on ? 'Close' : w.getAttribute('data-word');
    });
  }
  function open(k, still) {
    var li = list.querySelector('[data-item="' + k + '"]');
    if (!li) return;
    if (!done.hidden) { done.hidden = true; form.hidden = false; form.reset(); }      // the last one went: a clean form for the next
    now = k; li.appendChild(msg); set(); place(); msg.classList.add('on'); draw();
    if (!still) li.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function shut() { now = ''; msg.classList.remove('on'); draw(); }
  list.addEventListener('click', function (e) {
    var b = e.target.closest('button.vr'); if (!b) return;
    var k = b.parentNode.getAttribute('data-item');
    if (k === now) shut(); else open(k);
  });
  form.addEventListener('reset', function () { setTimeout(function () { if (now) { set(); place(); } }, 0); });
  // a wrong phone number must be in sight before site.js puts the cursor in it
  form.addEventListener('submit', function () { if (form.elements.phone.value.trim()) more.open = true; }, true);
  own.addEventListener('input', function () { if (theirs()) box('form').checked = true; });
  function hash() { if (location.hash === '#vendor-form-send') open('form'); }
  window.addEventListener('hashchange', hash); hash();

  // "Copy all": the lines as they stand on the page, one fact to a line
  function lines(sel) {
    return [].map.call(document.querySelectorAll(sel), function (d) {
      var v = d.querySelector('dd'), t = v.querySelector('span[id]') || v;
      return d.querySelector('dt').textContent.trim() + ': ' + t.textContent.replace(/\s+/g, ' ').trim();
    }).join('\n');
  }
  var facts = lines('.cf>div');
  document.getElementById('vn-facts').textContent = facts;
  document.getElementById('vn-answers').textContent = facts + '\n' + lines('.qa>div');
})();
