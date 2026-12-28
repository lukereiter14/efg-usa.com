// approved-vendor.html only. One form for the whole vendor file, always open: one request, one email (Luke, Dec 28). It only ticks "Our form filled out"
// when they gave us a form, and opens the fold when something in it needs a look. Checking and sending: site.js, attach.js and send-request.js.
(function () {
  'use strict';
  var msg = document.getElementById('vendor-form-send');
  if (!msg) return;
  var form = msg.querySelector('form'), more = msg.querySelector('.vn-more'), E = form.elements, own = document.getElementById('f-home-pp-qa');
  function given() { own.checked = !!(E.attached.value || E.vendor_link.value.trim()); }
  form.addEventListener('input', given); form.addEventListener('change', given);
  form.addEventListener('reset', function () { more.open = false; setTimeout(given, 0); });
  // before the form is read: the tick is right, and the phone is in sight when it is wrong or when neither an email nor a phone was given
  form.addEventListener('submit', function () { given(); if (E.phone.value.trim() || !E.email.value.trim()) more.open = true; }, true);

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
