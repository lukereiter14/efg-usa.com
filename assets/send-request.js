// send-request.js: every website request reaches HQ, and still goes the old way too.
// It never takes a form over. site.js and portal.js send exactly as before; this file watches that one send, saves the same fields to HQ
// at the same moment (the mail never waits on HQ), keeps a copy on this device until HQ says it has it, and adds a short reference to what the
// visitor sees. When HQ has not once said it is on, the copy goes as soon as the mail went: off and unreachable look the same from here.
// While HQ's door is switched off the form is today's form: the same mail, the same words, nothing kept. HQ is asked which it is when a visitor
// first touches a form, with nothing they typed. No answer yet when they press Send: the mail goes as today, and the save finds out by itself.
// Anything here that goes wrong is swallowed, and the form behaves as it did before this file existed.
(function () {
  'use strict';
  // HQ's own public address and publishable key. HQ is the project of `feed` in assets/portal.js, NOT its `url` and `anonKey`: those are the customer
  // sign-in, another project, which has no door for requests. window.EFG_HQ, set before this file, wins (the tests use it). Empty: this file does nothing.
  var HQ = window.EFG_HQ || { url: 'https://axyntpuyafmslzarlgds.supabase.co', key: 'sb_publishable_pCRfA8AKEmbepWYvSeIMCg_1BOHL-At' };
  if (!HQ.url || !HQ.key || !window.fetch || !window.FormData) return;

  var WHO = 'Luke Reiter at EFG';
  var ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  var COPY = 'efg-request-';                  // one entry per request, so two tabs never write over each other
  var SAME = 'efg-same-';                     // the key already used for these exact words, so a reload or a second tab reuses it. A cookie, because
                                              // the browser itself removes one after a day, also when the visitor never comes back
  var KEEP_MS = 7 * 24 * 3600 * 1000, SAME_MS = 24 * 3600 * 1000, KEEP_MAX = 100, SAME_MAX = 8;
  var AGAIN = [5000, 15000, 30000, 60000];    // while the page stays open
  var ASK_MS = 5 * 60 * 1000;                 // HQ's "on" or "off" is asked again after this
  var FILE_MAX = 4 * 1024 * 1024, FILES_MAX = 3;
  var FORMS = { 'Home page': 'home', 'Request a quote page': 'quote', 'Approved vendor page': 'vendor', 'Carrier form': 'carrier',
    'Carrier sign-up form': 'carrier', 'Forwarder form': 'forwarder', 'portal quote request': 'portal_quote' };
  var SKIP = { access_key: 1, from_name: 1, subject: 1, source: 1, ref: 1 };
  var realFetch = window.fetch.bind(window);
  var lastForm = null, sameHere = {}, going = 0;      // going: requests whose files are still on their way

  /* Where an email goes: the portal names Luke's own address on its frame, the website uses quote@ (Luke, Dec 27 2026). */
  function mailbox() { var a = document.getElementById('pt-dash'); return (a && a.getAttribute('data-email')) || 'quote@efg-usa.com'; }
  function quietly(fn) { try { return fn(); } catch (e) { return undefined; } }
  function newKey() {
    var a = new Array(32), r = window.crypto && window.crypto.getRandomValues ? window.crypto.getRandomValues(new Uint8Array(32)) : null, i;
    for (i = 0; i < 32; i++) a[i] = ABC.charAt((r ? r[i] : Math.floor(Math.random() * 256)) % ABC.length);
    return a.join('');
  }
  function refOf(key) { return 'W-' + key.slice(0, 6); }

  // ---- the copy on this device ----------------------------------------------------------------------------------------------------
  function names(prefix) {
    return quietly(function () {
      var out = [], i, k;
      for (i = 0; i < window.localStorage.length; i++) { k = window.localStorage.key(i); if (k && k.indexOf(prefix) === 0) out.push(k); }
      return out;
    }) || [];
  }
  function stored(name) { return quietly(function () { return JSON.parse(window.localStorage.getItem(name)); }) || null; }
  function put(name, value) { return quietly(function () { window.localStorage.setItem(name, JSON.stringify(value)); return true; }) === true; }
  function drop(name) { quietly(function () { window.localStorage.removeItem(name); }); }
  // false when this device could not keep it (storage refused, full, or far more waiting than a person would send)
  function keep(item) {
    if (!stored(COPY + item.key) && names(COPY).length >= KEEP_MAX) return false;
    return put(COPY + item.key, item);
  }
  function forget(key) { drop(COPY + key); }
  function forgetAll(key) { forget(key); codes().forEach(function (c) { if (c.key === key) code(c.sig, '', 0); }); }
  // the short codes in this browser, oldest first
  function codes() {
    return quietly(function () {
      return document.cookie.split('; ').filter(function (c) { return c.indexOf(SAME) === 0; }).map(function (c) {
        var cut = c.indexOf('='), v = c.slice(cut + 1).split('.');
        return { sig: c.slice(SAME.length, cut), key: v[0], at: Number(v[1]) || 0 };
      }).sort(function (a, b) { return a.at - b.at; });
    }) || [];
  }
  function code(sig, value, ms) {
    quietly(function () {
      document.cookie = SAME + sig + '=' + value + '; Path=/; Max-Age=' + Math.max(0, Math.floor(ms / 1000)) + '; SameSite=Strict' + (location.protocol === 'https:' ? '; Secure' : '');
    });
  }
  function remember(sig, key, at) {
    var had = codes().filter(function (c) { return c.sig !== sig; });
    had.slice(0, Math.max(0, had.length - SAME_MAX + 1)).forEach(function (c) { code(c.sig, '', 0); });      // cookies travel with every page: only a few
    code(sig, key + '.' + at, at + SAME_MS - Date.now());
  }
  // two 32 bit hashes of the words: only used to find the key again, never to read them back
  function hash(text) {
    var a = 0x811c9dc5, b = 0x01000193, i, c;
    for (i = 0; i < text.length; i++) { c = text.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); }
    return (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36) + '-' + text.length;
  }
  function keyFor(source, fields) {
    var sig = hash(source + JSON.stringify(Object.keys(fields).sort().filter(function (k) { return k !== 'came_from'; })          // differs from tab to tab
      .map(function (k) { return [k, fields[k]]; })));
    var now = Date.now(), was = codes().filter(function (c) { return c.sig === sig; })[0] || sameHere[sig];
    if (!was || !was.key || !(now - was.at < SAME_MS)) was = { key: newKey(), at: now };
    sameHere[sig] = { key: was.key, at: was.at };
    remember(sig, was.key, was.at);
    return was.key;
  }

  // ---- talking to HQ ----------------------------------------------------------------------------------------------------------------
  function rpc(name, payload, ms) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms) : 0;
    return realFetch(HQ.url.replace(/\/$/, '') + '/rest/v1/rpc/' + name, {
      method: 'POST', credentials: 'omit', keepalive: JSON.stringify(payload).length < 60000, signal: ctl ? ctl.signal : undefined,
      headers: { 'apikey': HQ.key, 'Content-Type': 'application/json', 'Content-Profile': 'api', 'Accept': 'application/json' },
      body: JSON.stringify({ p: payload })
    }).then(function (r) { clearTimeout(timer); return r.ok ? r.json() : null; })
      .catch(function () { clearTimeout(timer); return null; });
  }
  function wait(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  // true when HQ has it, false when it has not yet. The copy stays on this device until then.
  var off = {};                                   // HQ is not taking website forms: nothing to wait for
  var blind = {};                                 // sent before HQ had said whether it is on
  function once(item) {
    return rpc('site_request', { key: item.key, form: item.form, page: item.page, at: item.at, fields: item.fields }, 4000).then(function (a) {
      heard(a);
      if (a && a.ok === true) {
        forget(item.key);
        // mailed before HQ had said anything, so the short code went with the copy: it counts again now
        if (blind[item.key]) Object.keys(sameHere).forEach(function (sig) { var x = sameHere[sig]; if (x.key === item.key) remember(sig, x.key, x.at); });
        return true;
      }
      if (a && a.why === 'off') {
        off[item.key] = true;
        var copy = stored(COPY + item.key);
        // the door was off when it was sent, or it reached us by email: nothing of it stays here
        if (blind[item.key] || (copy && copy.mailed)) forgetAll(item.key);
        return 'off';
      }
      return a && a.why && a.why !== 'busy' ? 'no' : false;     // 'no': HQ will not take these words, so trying again changes nothing
    });
  }
  function save(item, tries) {
    return once(item).then(function (r) {
      if (r === true || r === 'off') return r;
      if (r === false && tries > 1) return wait(1500).then(function () { return save(item, tries - 1); });
      return false;
    });
  }
  // HQ was busy or could not be reached: go on trying while the page is open
  function later(item, n, done) {
    if (off[item.key]) return;
    setTimeout(function () {
      once(item).then(function (r) { if (r === true) { if (done) done(); } else if (r === false) later(item, n + 1, done); });
    }, AGAIN[Math.min(n, AGAIN.length - 1)]);
  }
  function mailed(key) {
    // HQ is off, or has never said it is on: today's form, so nothing stays here. This page still goes on trying HQ while it is open.
    if (off[key] || door !== true) { forgetAll(key); return; }
    var copy = stored(COPY + key);
    if (copy) { copy.mailed = true; put(COPY + key, copy); }
  }

  // ---- is HQ taking website forms? -------------------------------------------------------------------------------------------------------
  // Asked with no words of the visitor's. "off" is off; any other answer means it is on; no answer means not known, and nothing waits for it.
  var door = null, doorAt = 0, asking = false, askedAt = 0;
  function heard(a) { if (a && (a.ok === true || a.why)) { door = a.why !== 'off'; doorAt = Date.now(); } }
  function fresh() { return !!doorAt && Date.now() - doorAt < ASK_MS; }
  // An older "on" stands until HQ says otherwise: a visitor who stops to look something up still gets the reference in the mail. An older "off" is
  // not known, so a door switched on since is not missed.
  function isOn() { return fresh() || door ? door : null; }
  // asked again while a form somebody touched is on the screen, and when they come back to it, so an older answer is rarely needed
  function ask() {
    if (!askedAt) {
      setInterval(function () { if (!document.hidden) ask(); }, 60000);
      document.addEventListener('visibilitychange', function () { if (!document.hidden) ask(); });
    }
    if (asking || fresh() || Date.now() - askedAt < 20000) return;
    asking = true; askedAt = Date.now();
    rpc('site_request', { ask: 'open' }, 4000).then(function (a) { asking = false; heard(a); });
  }
  function ours(f) { return !!(f && f.elements && f.elements.source && FORMS[f.elements.source.value]); }
  ['focusin', 'pointerdown', 'input'].forEach(function (n) {
    document.addEventListener(n, function (e) { quietly(function () { if (e.target && e.target.closest && ours(e.target.closest('form'))) ask(); }); }, true);
  });

  // ---- files (only where a page has <input type="file" data-efg-file>) ------------------------------------------------------------------
  function shrink(file) {
    if (file.size <= FILE_MAX || !/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) return Promise.resolve(file);
    return window.createImageBitmap(file).then(function (img) {
      var s = Math.min(1, 2400 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return new Promise(function (ok) { c.toBlob(function (b) { if (b) { b.name = file.name.replace(/\.\w+$/, '') + '.jpg'; ok(b); } else ok(file); }, 'image/jpeg', 0.85); });
    }).catch(function () { return file; });
  }
  function base64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
      r.onerror = no; r.readAsDataURL(blob);
    });
  }
  function filesOf(form) {
    var out = [];
    if (form) [].forEach.call(form.querySelectorAll('input[type=file][data-efg-file]'), function (i) { [].forEach.call(i.files || [], function (f) { out.push(f); }); });
    return out;
  }
  // resolves to the names that did not get there
  function sendFiles(key, files) {
    var lost = files.slice(FILES_MAX).map(function (f) { return f.name; });
    return files.slice(0, FILES_MAX).reduce(function (p, f) {
      return p.then(function () {
        return shrink(f).then(function (b) {
          if (b.size > FILE_MAX) { lost.push(f.name); return null; }
          return base64(b).then(function (data) { return rpc('site_request_file', { key: key, name: b.name || f.name, data: data }, 60000); })
            .then(function (a) { if (!a || a.ok !== true) lost.push(f.name); });
        }).catch(function () { lost.push(f.name); });
      });
    }, Promise.resolve()).then(function () { return lost; });
  }

  // ---- what the visitor sees. Text only, never a price, never a time ------------------------------------------------------------------
  function cardOf(form) { return form && (form.closest('.msg') || form.closest('.pt-card') || form.parentNode); }
  function line(cls, text) { var p = document.createElement('p'); p.className = 'efg-receipt ' + cls; p.textContent = text; return p; }
  function clear(card) { [].forEach.call(card.querySelectorAll('.efg-receipt'), function (n) { n.parentNode.removeChild(n); }); }
  // a carrier is promised no reply: the page says "when a load fits"
  function reads(form) { return form && form.elements.source && FORMS[form.elements.source.value] === 'carrier' ? '' : ' ' + WHO + ' reads this and replies.'; }
  // the files: on their way (wait), all here, or the ones that did not get here, by name
  function filesLine(names, lost, wait, ref) {
    if (!names.length) return null;
    if (wait) return line('files', 'Sending ' + (names.length === 1 ? 'your file' : 'your ' + names.length + ' files') + '. Please keep this page open.');
    if (!lost.length) return line('files', 'We have your ' + (names.length === 1 ? 'file' : names.length + ' files') + ': ' + names.join(', ') + '.');
    return line('files bad', 'Not received: ' + lost.join(', ') + '. Please email ' + (lost.length === 1 ? 'it' : 'them') + ' to ' + mailbox() + (ref ? ' with your reference.' : '.'));
  }
  function show(form, ref, mailOk, hqOk, lost, kept, names, wait) {
    var card = cardOf(form), files;
    if (!card) return;
    clear(card);
    files = filesLine(names || [], lost, wait, ref); if (files) files.setAttribute('role', 'status');
    if (mailOk) {
      var done = card.querySelector('.done');
      if (!done) return;
      if (ref) { done.appendChild(line('ok', 'Your reference is ' + ref + '.' + reads(form))); var no = done.querySelector('.qpaper-no'); if (no) no.textContent = ref + ', '; }      // on the customer's copy too (quote-paper.js)
      if (files) done.appendChild(files);
    } else if (hqOk) {
      var fail = form.querySelector('.fail') || card.querySelector('.fail');
      var p = line('saved', 'We did get your request here, reference ' + ref + '.' + reads(form) + ' You do not need to send it again.');
      p.setAttribute('role', 'status');
      if (fail && fail.parentNode) fail.parentNode.insertBefore(p, fail.nextSibling); else form.appendChild(p);
      if (files) p.parentNode.insertBefore(files, p.nextSibling);
    } else if (!kept) {
      var box = form.querySelector('.fail') || card.querySelector('.fail');
      var q = line('nocopy', 'This device could not keep a copy. Please contact us at (616) 272-5369 or ' + mailbox() + '.');
      if (box && box.parentNode) box.parentNode.insertBefore(q, box.nextSibling); else form.appendChild(q);
    }
  }

  // an answer about files can come after the visitor went on to another message. It never takes the place of the newer receipt: files that did not get
  // here are named at once in a line of their own above the form, which stays, and good news is left out
  function tell(plan, ref, mailOk, hqOk, lost, kept) {
    var f = plan.form, card = cardOf(f), done = card && card.querySelector('.done'), e;
    if (!f || !card) return;
    if (f.efgNow === plan && !(mailOk && done && done.hidden)) { show(f, ref, mailOk, hqOk, lost, kept, plan.names); return; }
    if (!lost.length) return;
    e = document.createElement('p'); e.className = 'efg-earlier files bad'; e.setAttribute('role', 'status');
    e.textContent = 'From the message you sent before' + (ref ? ', reference ' + ref : '') + ': ' + filesLine(plan.names, lost, false, ref).textContent;
    f.parentNode.insertBefore(e, f);
  }

  // ---- the watch on the form's own send ------------------------------------------------------------------------------------------------
  function read(body) {
    var fields = {}, source = '';
    body.forEach(function (v, k) {
      if (k === 'source') source = String(v);
      if (SKIP[k] || typeof v !== 'string' || !v) return;
      fields[k] = fields[k] ? fields[k] + ', ' + v : v;
    });
    return { source: source, fields: fields };
  }
  function itemFor(source, fields) {
    var key = keyFor(source, fields);                                            // sending the same words again never doubles
    return { key: key, form: FORMS[source] || 'other', page: location.pathname.slice(0, 200), at: new Date().toISOString(), fields: fields };
  }
  window.fetch = function (url, opts) {
    var self = this, args = arguments, plan = null;
    var passOn = function () { return realFetch.apply(self, args); };
    quietly(function () {
      if (!opts || !(opts.body instanceof FormData) || !opts.body.has('access_key') || !opts.body.has('source') || String(url).indexOf(HQ.url) === 0) return;
      var on = isOn(), form = lastForm, files = filesOf(form), called = files.map(function (f) { return f.name; });
      if (on === false) { if (called.length) plan = { saved: Promise.resolve(false), filed: Promise.resolve(called), form: form, ref: '', key: '', names: called, on: false }; if (form) form.efgNow = plan; return; }      // switched off: today's form, untouched; a file has nowhere to go, and the page says so
      var got = read(opts.body);
      if (lastForm && lastForm.efgStops) got.fields.stops = lastForm.efgStops;      // the list of stops (stops.js) goes to HQ only, never in the mail
      var item = itemFor(got.source, got.fields), ref = refOf(item.key);
      if (on === null) blind[item.key] = true; else { delete blind[item.key]; delete off[item.key]; }
      var kept = keep(item);
      if (on && opts.body.set) {                                             // the mail carries the same reference, so HQ shows the two as one
        opts.body.set('subject', String(opts.body.get('subject') || 'Website request') + ' [' + ref + ']');
        opts.body.set('ref', ref);
      }
      var saved = save(item, 3);
      var filed = saved.then(function (ok) { return ok === true && files.length ? sendFiles(item.key, files) : called; });
      if (called.length) { going++; filed.then(function () { going--; }, function () { going--; }); }
      plan = { names: called, saved: saved, filed: filed, form: form, ref: ref, key: item.key, kept: kept, on: on };
      if (form) form.efgNow = plan;
      saved.then(function (ok) { if (ok === false) later(item, 0, function () { if (files.length) sendFiles(item.key, files); }); });
    });
    if (!plan) return passOn();
    var shown = function (mailOk) {
      // the receipt never waits on HQ when the mail went through with the reference in it
      if (mailOk) { if (plan.key) mailed(plan.key); if (plan.on || plan.on === null && plan.names.length) quietly(function () { show(plan.form, plan.on ? plan.ref : '', true, false, [], true, plan.names, true); }); }
      Promise.all([plan.saved, plan.filed]).then(function (r) { return new Promise(function (go) { setTimeout(function () { go(r); }, 60); }); }).then(function (r) {      // the page shows its own thank-you first
        if (!plan.on && r[0] !== true) {                                     // off, or no answer: the page says what it says today, and names the files that did not go
          if (mailOk && r[1].length) tell(plan, '', true, false, r[1], true);
          return;
        }
        tell(plan, plan.ref, mailOk, r[0] === true, r[1], plan.kept);
      }).catch(function () {});
    };
    // the mail goes now, beside the save: a visitor who leaves while HQ is slow has still sent it, as before this file
    return passOn().then(function (res) {
      quietly(function () {
        res.clone().json().then(function (j) { shown(res.ok && !!j && j.success === true); }, function () { shown(false); });
      });
      return res;
    }, function (err) { shown(false); throw err; });
  };

  window.addEventListener('beforeunload', function (e) { if (going > 0) { e.preventDefault(); e.returnValue = ''; } });

  // the form being sent (to place the receipt), and the trap field: site.js sends nothing then, HQ keeps it set aside as junk
  document.addEventListener('submit', function (e) {
    quietly(function () {
      var f = e.target;
      if (!f || !f.elements) return;
      lastForm = f;
      var card = cardOf(f);
      if (card) clear(card);
      var trap = f.elements.botcheck;
      if (!trap || !ours(f) || !(trap.type === 'checkbox' ? trap.checked : trap.value) || isOn() === false) return;      // a tick box has a value also when it is not ticked
      var got = read(new FormData(f)), item = itemFor(got.source, got.fields);
      if (isOn()) keep(item); else { blind[item.key] = true; forgetAll(item.key); }
      save(item, 1);
    });
  }, true);

  // anything HQ has not confirmed yet goes again on the next visit; a copy older than a week is removed instead
  quietly(function () {
    var now = Date.now();
    names(COPY).forEach(function (n) {
      var x = stored(n);
      if (!x || !x.key || !x.fields || !(now - Date.parse(x.at) < KEEP_MS)) { drop(n); return; }
      once(x).then(function (r) { if (r === false) later(x, 0); });
    });
  });
})();
