// approved-vendor.html only. The three rows open one short form under the row that was tapped, already set to that paper. It changes what is
// shown and ticked, never how the form is checked or sent: that is site.js, attach.js and send-request.js.
(function () {
  'use strict';
  var msg = document.getElementById('vendor-form-send'), list = document.querySelector('.vl');
  if (!msg || !list) return;
  var form = msg.querySelector('form'), done = msg.querySelector('.done'), more = msg.querySelector('.vn-more'), own = msg.querySelector('.own'), holder = msg.querySelector('.vq-h'), ep = msg.querySelector('.ep'), gl = msg.querySelector('.gl');
  var BOX = { coi: 'f-home-pp-coi', w9: 'f-home-pp-w9', form: 'f-home-pp-qa' }, now = '', hand = {};      // hand: the papers they ticked themselves, kept when they go to another row
  function box(k) { return document.getElementById(BOX[k]); }
  function theirs() { return !!(form.elements.attached.value || form.elements.vendor_link.value.trim()); }      // they already gave us their form
  function set() { Object.keys(BOX).forEach(function (k) { box(k).checked = k === now || (k === 'form' ? theirs() : !!hand[k]); }); }
  // under the other rows a form they gave us is one line, the file's name or the link, with Remove
  function given() {
    var link = form.elements.vendor_link.value.trim();
    msg.classList.toggle('has', theirs()); gl.hidden = now === 'form' || !link; gl.firstChild.textContent = link;
    box('form').checked = now === 'form' || theirs();
  }
  // the certificate's name comes first when the certificate is what they asked for, and under its tick box when it is an extra
  function place() {
    var first = form.querySelector('.fr');
    if (now === 'coi') form.insertBefore(holder, first); else form.insertBefore(holder, ep.nextSibling);
    msg.setAttribute('data-open', now); given();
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
  form.addEventListener('reset', function () { hand = {}; more.open = false; setTimeout(function () { if (now) { set(); place(); } }, 0); });
  // the phone must be in sight when it is wrong, or when neither an email nor a phone was given
  form.addEventListener('submit', function () { var E = form.elements; if (E.phone.value.trim() || !E.email.value.trim()) more.open = true; }, true);
  form.addEventListener('change', function (e) { Object.keys(BOX).forEach(function (k) { if (e.target === box(k)) hand[k] = e.target.checked; }); });
  form.addEventListener('input', given);
  function back() { if (now !== 'form' && !theirs()) list.querySelector('[data-item="' + now + '"] .vr').focus(); }      // the last Remove is gone: the cursor stays in this row
  gl.lastChild.addEventListener('click', function () { form.elements.vendor_link.value = ''; given(); back(); });
  own.querySelector('.at-l').addEventListener('click', function () { setTimeout(back, 0); });
  function hash() { if (location.hash === '#vendor-form-send') open('form'); }
  window.addEventListener('hashchange', hash); hash();

  // "Copy all": the lines as they stand on the page, one fact to a line
  function text(d) { var v = d.querySelector('dd'); return (v.querySelector('span[id]') || v).textContent.replace(/\s+/g, ' ').trim(); }
  function lines(sel) {
    return [].map.call(document.querySelectorAll(sel), function (d) { return d.querySelector('dt').textContent.trim() + ': ' + text(d); });
  }
  var facts = lines('.cf>div'), au = document.getElementById('va-5'), mc = au.nextElementSibling;
  facts.splice(1, 3, 'Authority: Operating under ' + [au, mc, mc.nextElementSibling].map(text).join(', '));      // the three lines a vendor form asks for as one
  facts = facts.join('\n');
  document.getElementById('vn-facts').textContent = facts;
  document.getElementById('vn-answers').textContent = facts + '\n' + lines('.qa>div').join('\n');
})();
