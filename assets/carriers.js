// carriers.html: checks what only the carrier sign-up needs (company, USDOT number, a trailer) together with the name and contact.
// The form itself is sent by site.js, like every other form here. This runs first and stops the send when something is missing.
(function () {
  'use strict';
  var sec = document.getElementById('carrier-interest'), f = sec && sec.querySelector('form');
  if (!f) return;
  var set = f.querySelector('.cs-trailers'), setErr = document.getElementById('f-cs-trailers-e'), boxes = [].slice.call(set.querySelectorAll('input'));
  function v(n) { return f.elements[n].value.trim(); }
  function mark(n, msg) {
    var el = f.elements[n], e = document.getElementById('f-cs-' + n + '-e');
    el.closest('.fld').classList.toggle('bad', !!msg);
    if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    e.textContent = msg; e.hidden = !msg;
  }
  function markTrailers(msg) { set.classList.toggle('bad', !!msg); setErr.textContent = msg; setErr.hidden = !msg; }
  function dot(x) { return !x ? 'Add your USDOT number.' : /^(?:us\s*)?(?:dot)?\s*(?:number|no\.?|#)?\s*:?\s*\d{1,8}$/i.test(x) ? '' : 'Check that USDOT number. It is 8 digits or fewer.'; }
  document.addEventListener('submit', function (e) {          // on the way down, so it runs before site.js
    if (e.target !== f) return;
    var phone = v('phone'), email = v('email'), none = !phone && !email, first = null;
    var bad = {
      company: v('company') ? '' : 'Add your company.',
      usdot_number: dot(v('usdot_number')),
      trailers: boxes.some(function (b) { return b.checked; }) ? '' : 'Pick at least one trailer.',
      name: v('name') ? '' : 'Add your name.',
      phone: phone && phone.replace(/\D/g, '').length < 7 ? 'Check that phone number. Include the area code.' : '',
      email: email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? 'Check that email. It should look like name@company.com.' : ''
    };
    Object.keys(bad).forEach(function (n) {
      if (n === 'trailers') markTrailers(bad[n]); else mark(n, bad[n]);
      if (!first && (bad[n] || (n === 'phone' && none))) first = n === 'trailers' ? boxes[0] : f.elements[n];
    });
    f.querySelector('.pair').classList.toggle('bad', none);
    if (!first) return;
    if (none) ['phone', 'email'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', 'true'); });
    e.preventDefault(); e.stopPropagation();
    f.querySelector('.fail[role=alert]').hidden = true;
    first.focus();
  }, true);
  set.addEventListener('change', function () { markTrailers(''); });
  f.addEventListener('reset', function () { ['company', 'usdot_number'].forEach(function (n) { mark(n, ''); }); markTrailers(''); });
})();
