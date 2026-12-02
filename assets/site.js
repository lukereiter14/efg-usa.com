// Escape closes the phone menu and puts the focus back on its button.
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  var m = document.querySelector('details.menu[open]');
  if (!m) return;
  m.open = false;
  var s = m.querySelector('summary');
  if (s) s.focus();
});

// Copy the load list. Falls back to selecting the text when the browser refuses clipboard access.
document.addEventListener('click', function (e) {
  var b = e.target.closest ? e.target.closest('[data-copy]') : null;
  if (!b) return;
  var src = document.getElementById(b.getAttribute('data-copy'));
  var note = b.parentNode.querySelector('.copied');
  function say(t) { if (note) note.textContent = t; }
  function pick() {
    var r = document.createRange(); r.selectNodeContents(src);
    var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    say('Selected. Press Ctrl+C to copy.');
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(src.innerText).then(function () { say('Copied. Paste it into an email or a text.'); }).catch(pick);
  } else { pick(); }
});

// The message form (home page and Send a load page). The build sets data-mode on each .msg:
//   preview  the private preview: shows the thank-you and sends nothing
//   mailto   opens the visitor's email app with the message filled in, addressed to data-to (no form service needed)
//   post     sends the message to the form service named in data-endpoint. With data-service="web3forms" it sends only the fields that were filled in, as Web3Forms expects, and counts it sent only when Web3Forms answers success
(function () {
  var cards = [].slice.call(document.querySelectorAll('.msg'));
  if (!cards.length) return;
  var FIELDS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['trailer', 'Trailer'], ['pickup', 'Pickup'], ['delivery', 'Delivery'], ['commodity', 'What is it'], ['size', 'Size and weight'], ['when', 'When it needs to move']];
  function val(f, n) { var el = f.elements[n]; return el ? String(el.value || '').replace(/^\s+|\s+$/g, '') : ''; }
  function wrap(f, n) { return f.querySelector('[data-f="' + n + '"]'); }
  function mark(f, n, msg) {
    var w = wrap(f, n), el = f.elements[n], e = w && w.querySelector('.err');
    if (!w) return;
    w.classList.toggle('bad', !!msg);
    if (el) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
    if (e) { e.textContent = msg || ''; e.hidden = !msg; }
  }
  // returns the name of the first field to fix, or '' when the form is fine
  function check(f) {
    var name = val(f, 'name'), phone = val(f, 'phone'), email = val(f, 'email'), first = '';
    var pair = f.querySelector('.pair'), neither = !phone && !email;
    mark(f, 'name', name ? '' : 'Add your name.');
    if (!name) first = 'name';
    var pe = phone && phone.replace(/\D/g, '').length < 7 ? 'Check that phone number. Include the area code.' : '';
    var ee = email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? 'Check that email. It should look like name@company.com.' : '';
    mark(f, 'phone', pe); mark(f, 'email', ee);
    if (neither) {
      ['phone', 'email'].forEach(function (n) { f.elements[n].setAttribute('aria-invalid', 'true'); });
      if (!first) first = 'phone';
    }
    if (pair) pair.classList.toggle('bad', neither);
    if (!first && pe) first = 'phone';
    if (!first && ee) first = 'email';
    return first;
  }
  function compose(f) {
    var L = [];
    FIELDS.forEach(function (p) { var x = val(f, p[0]); if (x) L.push(p[1] + ': ' + x); });
    var m = val(f, 'message');
    return L.join('\n') + (m ? (L.length ? '\n\n' : '') + 'Message:\n' + m : '');
  }
  function subjectOf(f) { var c = val(f, 'company'); return 'Website RFQ: ' + val(f, 'name') + (c ? ' at ' + c : ''); }
  function mailUrl(to, subject, body) {
    return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body).replace(/%0A/g, '%0D%0A');
  }
  function openMail(url) {
    var a = document.createElement('a');
    a.href = url;
    a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  cards.forEach(function (card) {
    var f = card.querySelector('form'), done = card.querySelector('.done'), head = card.querySelector('.mhead'), fail = card.querySelector('.fail'), btn = f.querySelector('button[type=submit]');
    var mode = card.getAttribute('data-mode'), label = btn.textContent;
    function finish() {
      f.hidden = true; if (head) head.hidden = true; done.hidden = false;
      done.focus({ preventScroll: true }); card.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    function busy(on) { btn.disabled = on; btn.textContent = on ? 'Sending…' : label; if (on) btn.setAttribute('aria-busy', 'true'); else btn.removeAttribute('aria-busy'); }
    function failed() { busy(false); fail.hidden = false; fail.focus(); }
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      fail.hidden = true;
      var bad = check(f);
      if (bad) { f.elements[bad].focus(); return; }
      if (val(f, 'contact_ref')) { finish(); return; }          // a robot filled the hidden field: look like it worked, send nothing
      var subject = subjectOf(f), text = compose(f), to = card.getAttribute('data-to');
      if (mode === 'mailto') {
        card.querySelector('.cpy').textContent = 'To: ' + to + '\nSubject: ' + subject + '\n\n' + text;
        var url = mailUrl(to, subject, text), lg = done.querySelector('.m-long');
        if (lg) lg.hidden = url.length < 1900;                  // some email apps cut a very long link short: say so, and the copy box has the whole message
        openMail(url); finish();
      } else if (mode === 'post') {
        busy(true);
        var w3f = card.getAttribute('data-service') === 'web3forms', fd;
        if (w3f) {                                              // only what was typed goes out, with Web3Forms' own subject field; the hidden trap field stays home
          fd = new FormData();
          [].forEach.call(f.elements, function (el) {
            var n = el.name, v = el.type === 'submit' ? '' : String(el.value || '').replace(/^\s+|\s+$/g, '');
            if (n && n !== 'contact_ref' && v) fd.append(n, v);
          });
          fd.append('subject', subject);
        } else { fd = new FormData(f); fd.append('_subject', subject); }
        var ctl = window.AbortController ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 20000) : 0;
        fetch(card.getAttribute('data-endpoint'), { method: 'POST', body: fd, headers: { 'Accept': 'application/json' }, signal: ctl ? ctl.signal : undefined })
          .then(function (r) {
            clearTimeout(timer);
            if (!w3f) return r.ok;
            return r.json().then(function (j) { return r.ok && !!j && j.success === true; }, function () { return false; });   // Web3Forms answers {"success":true} when the message went through
          })
          .then(function (good) { if (good) { busy(false); finish(); } else failed(); })
          .catch(function () { clearTimeout(timer); failed(); });
      } else { finish(); }                                       // preview: nothing is sent
    });
    // a field that was marked stops being marked as soon as the visitor edits it
    f.addEventListener('input', function (e) {
      var w = e.target.closest ? e.target.closest('[data-f]') : null;
      if (w && w.classList.contains('bad')) mark(f, w.getAttribute('data-f'), '');
      if (e.target.name === 'phone' || e.target.name === 'email') {
        var p = f.querySelector('.pair'); if (p) p.classList.remove('bad');
        ['phone', 'email'].forEach(function (n) { if (!wrap(f, n).classList.contains('bad')) f.elements[n].removeAttribute('aria-invalid'); });
      }
    });
    done.querySelector('.again').addEventListener('click', function () {
      f.reset(); ['name', 'phone', 'email'].forEach(function (n) { mark(f, n, ''); });
      var p = f.querySelector('.pair'); if (p) p.classList.remove('bad');
      fail.hidden = true; done.hidden = true; f.hidden = false; if (head) head.hidden = false;
      f.elements.name.focus();
    });
  });
})();
