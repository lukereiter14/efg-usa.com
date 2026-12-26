/* guides.js: the two checks on the guide pages (securement-guide, oversize-permits-guide). Plain script, no libraries, no network, nothing stored.
   Each check is a <form class="gcalc" data-gcalc="tiedown|bridge" hidden> that the page reads fine without: this file un-hides it and fills its <output>s.
   The one-line result is a role="status" paragraph, so a screen reader hears it after a change.
   Rules: tiedown count 49 CFR 393.110(b),(c); aggregate working load limit 393.106(d); bridge formula 23 CFR 658.17(e), limits (b),(c),(d); a tandem is two or more axles 8 ft apart or less, 23 CFR 658.5.
   2026-12-04 fix: any group 8 ft or less is held to the tandem limit (it was only the two-axle case); whole feet only; the cap on the whole rig is said in words, never as a figure. */
(function () {
  'use strict';
  // a typed number: digits, with commas or one decimal point allowed ("48,000", "8.5"), with or without ft or lb after it. Anything else is not a number.
  function num(v) { var s = String(v == null ? '' : v).replace(/[,\s]/g, ''); s = s.replace(/(ft|feet|foot|'|lbs?|pounds)\.?$/i, ''); if (!/^\d+(\.\d+)?$/.test(s)) return NaN; var n = parseFloat(s); return isFinite(n) ? n : NaN; }
  function fmt(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  var CAP = 8e4;                                  // 23 CFR 658.17(b), the cap on the whole rig. Kept as a number for the arithmetic; the page never prints it.
  var MAXLEN = 200, MAXWT = 200000, MINWLL = 100, MAXWLL = 50000, MAXSPAN = 150;   // the widest inputs the checks answer

  // 393.110: the minimum number of tiedowns for one article, by its length (ft) and weight (lb)
  function countByLength(len, wt, blocked) {
    if (blocked) return Math.max(1, Math.ceil(len / 10));          // (c): 1 for every 10 ft or part of 10 ft
    if (len <= 5) return wt <= 1100 ? 1 : 2;                         // (b)(1), (b)(2)
    if (len <= 10) return 2;                                         // (b)(2)
    return 2 + Math.ceil((len - 10) / 10);                           // (b)(3): 2, plus 1 for every 10 ft or part past the first 10
  }
  // 658.17(e): W = 500 (LN/(N-1) + 12N + 36), to the nearest 500 lb. A result exactly halfway goes down, as FHWA's printed table does (3 axles at 9 ft is 42,500).
  function bridge(len, n) {
    var w = 500 * (len * n / (n - 1) + 12 * n + 36);
    return Math.ceil(w / 500 - 0.5) * 500;
  }

  function setup(form) {
    var kind = form.getAttribute('data-gcalc');
    var out = function (k) { return form.querySelector('[data-o="' + k + '"]'); };
    var say = out('say');
    var timer = null;
    function announce(text, bad) {
      // the visible line changes at once; the same node is the live region, so it is spoken once typing pauses
      clearTimeout(timer);
      timer = setTimeout(function () { if (say.textContent !== text) say.textContent = text; }, 250);
      say.className = 'gres' + (bad ? ' bad' : '');
    }
    function invalid(el, on) { if (on) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }

    function tiedown() {
      var eLen = form.elements.len, eWt = form.elements.wt, eWll = form.elements.wll;
      var len = num(eLen.value), wt = num(eWt.value), wll = num(eWll.value);
      var blocked = form.elements.blocked.checked;
      var full = form.querySelector('input[name="path"]:checked').value === 'full';
      // sane caps: one article on an open deck trailer. Past these the answer would be a number nobody should act on, so the check says so instead.
      var okLen = len > 0 && len <= MAXLEN, okWt = wt > 0 && wt <= MAXWT, okWll = wll >= MINWLL && wll <= MAXWLL;
      invalid(eLen, !okLen); invalid(eWt, !okWt); invalid(eWll, !okWll);
      if (!(okLen && okWt && okWll)) {
        out('count').textContent = '-'; out('need').textContent = '-'; out('bywll').textContent = '-';
        var msg = 'Enter a length, a weight and a working load limit above zero.';
        if (len > MAXLEN) msg = 'This check stops at ' + MAXLEN + ' ft. Contact us about a longer piece.';
        else if (wt > MAXWT) msg = 'This check stops at ' + fmt(MAXWT) + ' lb. Contact us about a heavier piece.';
        else if (wll > MAXWLL || (wll > 0 && wll < MINWLL)) msg = 'Enter the working load limit marked on one tiedown, from ' + fmt(MINWLL) + ' to ' + fmt(MAXWLL) + ' lb.';
        announce(msg, true);
        return;
      }
      var c = countByLength(len, wt, blocked);
      var need = wt / 2;
      var each = full ? wll : wll / 2;
      var n = Math.max(1, Math.ceil(need / each - 1e-9));
      var use = Math.max(c, n);
      out('count').textContent = fmt(c); out('need').textContent = fmt(need); out('bywll').textContent = fmt(n);
      announce('Use at least ' + fmt(use) + ' tiedown' + (use === 1 ? '' : 's') + '. ' + (c >= n ? 'Length sets the count.' : 'Weight sets the count.'), false);
    }

    function bridgeCheck() {
      var eL = form.elements.l, n = parseInt(form.elements.n.value, 10), typed = num(eL.value);
      var note = out('note');
      var ok = typed >= 4 && typed <= MAXSPAN && n >= 2;
      invalid(eL, !ok);
      if (!ok) {
        out('formula').textContent = '-'; out('axle').textContent = '-'; out('limit').textContent = '-';
        note.hidden = true;
        announce(typed > MAXSPAN ? 'This check stops at ' + MAXSPAN + ' ft, first axle to last.' : 'Enter the distance from the first axle to the last, 4 ft or more.', true);
        return;
      }
      // Whole feet only, and a part of a foot is dropped, so the answer is never above the row FHWA's table would give
      // (its row for "more than 8 ft, less than 9 ft" carries the 8 ft figures).
      var len = Math.floor(typed + 1e-9);
      var f = bridge(len, n), axle = 20000 * n, limit = Math.min(f, axle, CAP), why = [];
      // 23 CFR 658.5: two OR MORE consecutive axles more than 40 in and not more than 96 in apart are a tandem; 658.17(d) holds a tandem to 34,000 lb.
      // The test is on the distance as typed: 8 ft and under is a tandem, anything past 8 ft is not.
      var tandem = typed <= 8;
      if (tandem) { limit = Math.min(limit, 34000); why.push('Axles 8 ft apart or less, first to last, are a tandem, however many there are. A tandem is held to 34,000 lb, and that takes the place of the formula (23 CFR 658.5, 658.17(d)).'); }
      else if (n === 4 && len >= 36 && f < 68000) { why.push('If these are two tandems, each may carry 34,000 lb, 68,000 lb together, because the first and last axles are 36 ft or more apart (658.17(e)).'); }
      else if (limit === CAP && f > CAP) { why.push('The formula gives more, but the federal cap on the Interstate applies (658.17(b)).'); }
      else if (limit === axle && f > axle) { why.push('The formula gives more, but each axle is held to 20,000 lb (658.17(c)).'); }
      if (len !== typed) why.push('The check works in whole feet and drops the part of a foot, so ' + String(typed) + ' ft is read as ' + len + ' ft.');
      // Luke's rule: the figure for the federal cap is never printed on this site, so it is said in words here too.
      out('formula').textContent = f === CAP ? 'the federal cap' : f > CAP ? 'more than the federal cap' : fmt(f) + ' lb';
      out('axle').textContent = axle === CAP ? 'the federal cap' : axle > CAP ? 'more than the federal cap' : fmt(axle) + ' lb';
      out('limit').textContent = limit === CAP ? 'the federal cap' : fmt(limit) + ' lb';
      note.textContent = why.join(' '); note.hidden = !why.length;
      announce(limit === CAP ? 'At most the federal cap on this group of ' + n + ' axles.' : 'At most ' + fmt(limit) + ' lb on this group of ' + n + ' axles.', false);
    }

    var run = kind === 'tiedown' ? tiedown : kind === 'bridge' ? bridgeCheck : null;
    if (!run) return;
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('input', run);
    form.addEventListener('change', run);
    form.hidden = false;
    run();
  }

  function start() {
    var forms = document.querySelectorAll('form.gcalc[data-gcalc]');
    for (var i = 0; i < forms.length; i++) setup(forms[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
