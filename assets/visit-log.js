// Visit log. OPT-IN: the build adds this file only with --set visit_log=1 (plus the form address and field names), so a default build does not carry it.
// It acts only on a page whose address has ?c=<code> where <code> is one of our own six-character link codes, and then it:
//   1. carries the code on this site's own page links, so the next page opened from here counts too;
//   2. waits for a real person (a tap, a key, a scroll or a mouse move that the browser itself reports) and sends ONE line: the code and the page's path;
//   3. adds one plain sentence to the footer that says so.
// It sends nothing else: no network address from our side, no browser name, no referrer, no cookie, nothing stored in the browser.
// It does nothing at all when the browser says Global Privacy Control or Do Not Track, inside a frame, or when software is driving the browser (mail scanners).
(function () {
  'use strict';
  var CFG = {"url":"https://docs.google.com/forms/d/e/1FAIpQLSetYAdMefkrmYiGcay_-8KhrtDXLo5oMn1KdQd_DmDRLkmEFg/formResponse","fc":"entry.292942474","fp":"entry.1723058992","email":"luke.reiter@efg-usa.com"};   // the build puts {url, fc, fp, email} here; an unbuilt copy of this file does nothing
  if (!CFG || window.top !== window.self) return;
  var nav = navigator;
  if (nav.globalPrivacyControl === true || nav.doNotTrack === '1' || nav.doNotTrack === 'yes' || window.doNotTrack === '1' || nav.msDoNotTrack === '1' || nav.webdriver === true) return;

  var m = /[?&]c=([^&#]*)/.exec(location.search), code = '';
  try { code = m ? decodeURIComponent(m[1]).toLowerCase() : ''; } catch (e) { return; }
  if (!/^[abcdefghjkmnpqrstuvwxyz23456789]{6}$/.test(code)) return;   // the alphabet link_codes.py draws from; anything else is ignored

  // 1. the code rides along on links to this site's own pages (not pictures, files, phone, text or email links)
  var links = document.querySelectorAll('a[href]'), i, a, raw, u, p;
  for (i = 0; i < links.length; i++) {
    a = links[i];
    raw = a.getAttribute('href');
    if (!raw || raw.charAt(0) === '#' || /^(?:mailto:|tel:|sms:|javascript:)/i.test(raw)) continue;
    try { u = new URL(a.href, location.href); } catch (e) { continue; }
    if (u.origin !== location.origin) continue;
    p = u.pathname;
    if (!(/\/$/.test(p) || /\.html?$/i.test(p) || !/\.[A-Za-z0-9]{2,5}$/.test(p))) continue;
    u.searchParams.set('c', code);
    a.setAttribute('href', u.pathname + u.search + u.hash);
  }

  // 3. the sentence, in the footer's small print
  var host = document.querySelector('footer .legal') || document.querySelector('footer');
  if (host) {
    var note = document.createElement('p');
    note.className = 'vl-note';
    note.style.flex = '0 0 100%';   // its own row in the footer's small print
    note.textContent = 'You opened a link we made for you. We note the day and which pages you read, so our follow-up fits. We use no cookie. Want your visit deleted? Email ' + CFG.email + '.';
    host.appendChild(note);
  }

  // 2. one line, once per page view, after a real person touches the page
  function pagePath() {
    var q = location.pathname.replace(/index\.html?$/i, '');
    if (!/^\/[A-Za-z0-9\/_.-]*$/.test(q)) q = '/';
    return q.slice(0, 80) || '/';
  }
  function send() {
    try {
      var b = new URLSearchParams();
      b.append(CFG.fc, code);
      b.append(CFG.fp, pagePath());
      var r = fetch(CFG.url, { method: 'POST', mode: 'no-cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', keepalive: true, body: b });
      if (r && r.catch) r.catch(function () {});
    } catch (e) {}
  }
  var t0 = Date.now(), done = false, EV = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll', 'mousemove'];
  function stop() { for (var k = 0; k < EV.length; k++) window.removeEventListener(EV[k], on, true); }
  function on(e) {
    if (done || !e.isTrusted || Date.now() - t0 < 700 || document.visibilityState !== 'visible') return;
    done = true; stop(); send();
  }
  for (i = 0; i < EV.length; i++) window.addEventListener(EV[i], on, { capture: true, passive: true });
})();
