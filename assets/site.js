// The photo copies named in srcset are WebP, and a browser that knows srcset but not WebP (Safari before 14) takes one and stops there. A copy that won't show is dropped, so the jpg in src loads.
(function () {
  function drop(i) {
    if (!i || i.tagName !== 'IMG' || !/\.webp/.test(i.getAttribute('srcset') || '')) return;
    [].slice.call(i.parentNode.querySelectorAll('source')).forEach(function (s) { s.parentNode.removeChild(s); });   // a picture tag offers its own copies first
    i.removeAttribute('srcset');
  }
  document.addEventListener('error', function (e) { drop(e.target); }, true);
  [].slice.call(document.images).forEach(function (i) { if (i.complete && !i.naturalWidth) drop(i); });   // those that failed before this ran
})();

// The soft change between pages needs both pages to ask for it (look.css). The portal and the moved addresses don't, and the browser then logs an error, so it is not started for those.
window.addEventListener('pageswap', function (e) {
  var t = e.viewTransition, to = e.activation && e.activation.entry && e.activation.entry.url; if (!t) return;
  [t.ready, t.finished].forEach(function (p) { if (p) p.catch(function () {}); });
  if (!to || /\/portal(?:[-.\/?#]|$)/.test(to)) t.skipTransition();
});

// Escape closes the phone menu and puts the focus back on its button.
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  var m = document.querySelector('details.menu[open]');
  if (!m) return;
  m.open = false;
  var s = m.querySelector('summary');
  if (s) s.focus();
});

// A tap anywhere outside the open menu closes it.
document.addEventListener('click', function (e) {
  var m = document.querySelector('details.menu[open]');
  if (m && !m.contains(e.target)) m.open = false;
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

// where this visit started: the site that linked here and the first page opened. Kept in this tab only, gone when it closes, sent only inside a form the visitor sends
var EFG_CK = 'efg-from';
try {
  if (!sessionStorage.getItem(EFG_CK)) {
    var rh = ''; try { rh = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
    if (rh === location.hostname) rh = '';
    sessionStorage.setItem(EFG_CK, (rh || 'no linking site') + ', first page ' + location.pathname.slice(0, 80));
  }
} catch (e) {}
function cameFrom() { try { return sessionStorage.getItem(EFG_CK) || ''; } catch (e) { return ''; } }

// A page keeps room for its tool from the start, so nothing jumps. Once everything has loaded, a tool still hidden is one whose script never came: html.late gives its room back.
window.addEventListener('load', function () { document.documentElement.classList.add('late'); });

// The message form (home page and Send a load page). The build sets data-mode on each .msg:
//   preview  the private preview: shows the thank-you and sends nothing
//   mailto   opens the visitor's email app with the message filled in, addressed to data-to (no form service needed)
//   post     sends the message to the form service named in data-endpoint. With data-service="web3forms" it sends only the fields that were filled in, as Web3Forms expects, and counts it sent only when Web3Forms answers success
(function () {
  var cards = [].slice.call(document.querySelectorAll('.msg'));
  if (!cards.length) return;
  // every field the form can send, in the order the email lists them (the message box, "description", goes last under its own heading)
  var FIELDS = [['name', 'Name'], ['company', 'Company'], ['phone', 'Phone'], ['email', 'Email'], ['reply_by', 'Best way to reach'], ['pickup_city', 'Pickup'], ['pickup_date', 'Ready to load'],
    ['delivery_city', 'Delivery'], ['delivery_date', 'Needs to deliver by'], ['delivery_flexible', 'Delivery date is flexible'], ['dock_hours', 'Dock hours or appointments'], ['commodity', 'What is it'],
    ['pieces', 'Pieces'], ['length_ft', 'Length (ft)'], ['width_ft', 'Width (ft)'], ['height_ft', 'Height (ft)'], ['weight_lb', 'Weight (lb)'], ['trailer', 'Trailer'], ['tarps', 'Tarps'],
    ['load_method', 'How it loads'], ['frequency', 'How often it ships'], ['target', 'Target rate']];
  var TRAP = 'botcheck';   // the hidden trap field (the form service's own name for it); it never leaves the page
  function trim(x) { return String(x || '').replace(/^\s+|\s+$/g, ''); }
  // one field's value as text. A tick box counts only when ticked; several boxes with one name come back as "a, b"
  function val(f, n) {
    var el = f.elements[n];
    if (!el) return '';
    var list = el.tagName ? [el] : [].slice.call(el);
    if (list[0] && list[0].type === 'checkbox') return list.filter(function (c) { return c.checked; }).map(function (c) { return c.value; }).join(', ');
    return trim(el.value);
  }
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
    var m = val(f, 'description');
    var st = window.EFGStops ? window.EFGStops.words(f) : '';      // a load with more than two stops: they come first
    return (st ? st + '\n\n' : '') + L.join('\n') + (m ? (L.length ? '\n\n' : '') + 'Message:\n' + m : '');
  }
  function subjectOf(f) { var c = val(f, 'company'), k = f.closest('.msg') && f.closest('.msg').getAttribute('data-subject'); return (k || 'Website RFQ') + ': ' + val(f, 'name') + (c ? ' at ' + c : ''); }
  function mailUrl(to, subject, body) {
    return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body).replace(/%0A/g, '%0D%0A');
  }
  // "40", "40.5", "40 ft", "40' 6\"", "40 ft 6 in" and "102 in" all read as feet; anything else reads as nothing
  function feet(x) {
    var m = /^(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet|foot)?\s*(?:(\d+(?:\.\d+)?)\s*(?:"|''|in\.?|inch|inches)?)?$/i.exec(x), i = /^(\d+(?:\.\d+)?)\s*(?:"|''|in\.?|inch|inches)$/i.exec(x);
    var v = i ? parseFloat(i[1]) / 12 : m ? parseFloat(m[1]) + (m[2] ? parseFloat(m[2]) / 12 : 0) : 0;
    return v > 0 && v < 1000 ? v : 0;
  }
  function say(v) { var ft = Math.floor(v + 1e-9), inch = Math.round((v - ft) * 12); if (inch === 12) { ft++; inch = 0; } return ft + ' ft' + (inch ? ' ' + inch + ' in' : ''); }
  function set(el, a) { for (var k in a) el.setAttribute(k, a[k]); }
  function openMail(url) {
    var a = document.createElement('a');
    a.href = url;
    a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  }
  cards.forEach(function (card) {
    var f = card.querySelector('form'), done = card.querySelector('.done'), head = card.querySelector('.mhead'), fail = card.querySelector('.fail'), btn = f.querySelector('button[type=submit]');
    var mode = card.getAttribute('data-mode'), label = btn.textContent;
    // The piece on the deck (the load details): two plain drawings, from the side and from above, at 10 units to the foot on a 53 ft by 8 ft 6 in deck.
    // The words under the drawing are page text, never text inside the drawing, so they stay readable on a phone. Nothing here can stop a send: a size it cannot read is left undrawn.
    var fig = card.querySelector('[data-ldraw]');
    function draw() {
      if (!fig) return;
      var L = feet(val(f, 'length_ft')), W = feet(val(f, 'width_ft')), H = feet(val(f, 'height_ft')), lb = parseFloat(val(f, 'weight_lb').replace(/[^0-9.]/g, ''));
      var side = fig.querySelector('.ld-side'), sp = side.querySelector('.pc'), pp = fig.querySelector('.ld-plan .pc'), t = fig.querySelector('.ldt'), fl = fig.querySelector('.ldf');
      var l = L ? Math.min(L, 54.4) * 10 : 0, top = H ? 110 - Math.min(H, 20) * 10 : 110, w = W ? Math.min(W, 10.3) * 10 : 0;
      set(sp, { x: 15, y: top, width: l && H ? l : 0, height: l && H ? 110 - top : 0 });
      set(pp, { x: 15, y: 52.5 - w / 2, width: l && W ? l : 0, height: l && W ? w : 0 });
      var minY = Math.min(40, top - 8);
      side.setAttribute('viewBox', '0 ' + minY + ' 560 ' + (170 - minY));
      sp.classList.toggle('over', L > 53); pp.classList.toggle('over', L > 53 || W > 8.5);
      var parts = [];
      if (L) parts.push(say(L) + ' long');
      if (W) parts.push(say(W) + ' wide');
      if (H) parts.push(say(H) + ' tall');
      t.textContent = parts.length ? 'Your piece: ' + parts.join(', ') + '.' : t.getAttribute('data-empty');
      var flags = [];
      if (L > 53) flags.push('Longer than a 53 ft deck. We work out the trailer.');
      if (W > 8.5) flags.push('Wider than 8 ft 6 in, the legal width. That means permits, and we work out what it takes.');
      if (lb > 48000) flags.push('Past about 48,000 lb, more than a flatbed typically carries.');
      // height: each state sets its own limit for the whole load and the figure is never printed here, so the note is in words. About 11 ft 6 in is the tallest freight the well of an RGN carries (the Equipment page's typical figure).
      if (H > 11.5) flags.push('Taller than about 11 ft 6 in, more than fits under the state height limit on the lowest standard trailer. That means a permit and a checked route, and we work out what it takes.');
      // the flags are a live region (role=status in _form.html): they are rewritten only when they change, so a screen reader hears each new one once
      var key = flags.join('|');
      if (fl.getAttribute('data-k') !== key) {
        fl.setAttribute('data-k', key); fl.textContent = '';
        flags.forEach(function (x) { var s = document.createElement('span'); s.textContent = x; fl.appendChild(s); });
      }
    }
    if (fig) ['length_ft', 'width_ft', 'height_ft', 'weight_lb'].forEach(function (n) { if (f.elements[n]) f.elements[n].addEventListener('input', draw); });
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
      if (val(f, TRAP)) { finish(); return; }          // a robot filled the hidden field: look like it worked, send nothing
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
          var seen = {};
          [].forEach.call(f.elements, function (el) {
            var n = el.name;
            if (!n || n === TRAP || el.type === 'submit' || seen[n]) return;
            seen[n] = 1;
            var v = val(f, n);
            if (v) fd.append(n, v);
          });
          var cf = cameFrom(); if (cf) fd.append('came_from', cf);
          fd.append('subject', subject);
        } else { fd = new FormData(f); fd.append('_subject', subject); }
        if (window.EFGStops) window.EFGStops.put(fd, f);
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
      f.reset(); ['name', 'phone', 'email'].forEach(function (n) { mark(f, n, ''); }); draw();
      var p = f.querySelector('.pair'); if (p) p.classList.remove('bad');
      fail.hidden = true; done.hidden = true; f.hidden = false; if (head) head.hidden = false;
      f.elements.name.focus();
    });
  });
})();
