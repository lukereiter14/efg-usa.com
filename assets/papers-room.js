/* EFG Portal, the papers of all loads: find a BOL, a POD, a signed quote or an invoice by PO, load number, town or month, see what is still missing, and get several in one press. Plain JavaScript, no libraries.
 * The portal and the sample both use it, through papers-prints.js, which hands in the loads, the papers and the small tools (kit).
 *
 * RULES IT KEEPS
 *   An invoice, a signed quote and a rate confirmation have a price on them: they come here only for the company that pays (paid() below, called by portal.js before a page is drawn).
 *   "Delivered" and "Picked up" stand before a day only when it is the time of that step. A planned day is called "Delivery" or "Pickup", as in the list of loads.
 *   "Missing" is said for a BOL from Loaded on and a POD from Delivered on, and only on a load the office spoke about. An invoice is never called missing.
 *   Several papers go into one zip file, stored as they came: a PDF is never opened or joined here. Nothing is sent from here: Share opens the phone's own list.
 *   The office gives a person 60 papers in ten minutes. MOST is that number (tools/PORTAL-29-PAPERS.md).
 */
(function (root) {
  'use strict';
  var FIRST = 20, MOST = 60, BILL = { invoice: 1, signed_quote: 1, ratecon: 1 }, KINDS = [['pod', 'POD'], ['bol', 'BOL'], ['invoice', 'Invoice'], ['signed_quote', 'Signed quote'], ['ratecon', 'Rate confirmation']];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function trim(x) { return String(x == null ? '' : x).trim(); }
  /* The wall for papers with a price: only with the office's own word that this company pays. No word: not here. */
  function paid(p) { return !BILL[p && p.kind] || p.pays === true; }
  function monthName(k) { return MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4); }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
  /* Every word they type has to be on the load, in any order: "tulsa november", "PO 10341". first: the search of the list of loads, which knows "Gary to Tulsa". */
  function squeeze(s) { return String(s == null ? '' : s).toLowerCase().replace(/[\s\-\u2010-\u2015.,/\\#]+/g, ''); }
  function finds(words, q) { var a = words.map(squeeze), t = String(q || '').split(/[\s,]+/).map(squeeze).filter(Boolean); return t.every(function (w) { return a.some(function (x) { return x.indexOf(w) >= 0; }); }) || whole(words, q); }
  /* What they typed stands on the load as one piece: "EFG 2" is EFG-2, not each load of 2026. When a load has it like that, only such loads are shown. */
  function whole(words, q) { var s = squeeze(q); return !!s && words.some(function (x) { return squeeze(x).indexOf(s) >= 0; }); }
  /* No two files of one zip have the same name. */
  function apart(names) { var seen = {}; return names.map(function (n) { var dot = /\.[A-Za-z0-9]{1,5}$/.exec(n), base = dot ? n.slice(0, dot.index) : n, end = dot ? dot[0] : '', out = n, i = 2; while (seen[out.toLowerCase()]) out = base + ' (' + i++ + ')' + end; seen[out.toLowerCase()] = 1; return out; }); }

  var pure = { paid: paid, finds: finds, whole: whole, apart: apart, monthName: monthName, many: many, MOST: MOST };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }
  var L = root.EFGLoad, esc = L.esc;
  function $(s, c) { return c.querySelector(s); }
  function $$(s, c) { return [].slice.call(c.querySelectorAll(s)); }

  /* o: what the page handed to papers-prints.js.   kit: {to, missing, word, dayOf, stageOf, stepAt, ref, fileName, save, zip, numbered} */
  function show(o, kit) {
    var view = o.view, live = o.app.now();
    o.app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Papers</h2><p class="ap-as" id="pr-rep"></p></div><div id="pp-all"><p class="ap-wait">Getting your papers.</p></div>', 'paperwork', 'Papers');
    o.every().catch(function () { return null; }).then(function (rows) {
      if (!live()) return; var box = $('#pp-all', view);
      if (!rows) { box.innerHTML = '<section class="ap-p ap-note"><h3>We can\u2019t show your papers right now</h3><p>Something went wrong on the way to our office. Try again in a minute.</p><button class="btn line" type="button">Try again</button></section>'; $('button', box).addEventListener('click', function () { show(o, kit); }); return; }
      if (rows.linked === false) { box.innerHTML = kit.unlinked; return; }
      if (root.EFGReport && root.EFGReport.months(rows.map(function (r) { return r.load; })).length) { $('#pr-rep', view).innerHTML = '<a href="#/report">Monthly report</a>'; o.app.reported(true); }
      room(box, rows);
    });

    function room(box, rows) {
      var state = { q: '', month: '', kind: '', gone: false, all: false }, picked = {}, got = {}, busy = false;
      var list = rows.map(function (r, i) {
        kit.numbered(r.docs); var l = r.load, when = dated(l), day = when[1], rank = KINDS.map(function (k) { return k[0]; });
        return { i: i, l: l, day: day, month: day.slice(0, 7), what: when[0], photos: r.docs.filter(function (d) { return d.type === 'securement_photo'; }).length, docs: r.docs.filter(function (d) { return rank.indexOf(d.type) >= 0; }).sort(function (a, b) { return rank.indexOf(a.type) - rank.indexOf(b.type) || a.nth - b.nth; }), miss: l.told === false ? [] : kit.missing(l, r.docs),
          words: [l.id, l.number, l.ref, L.city(l.origin), L.city(l.dest), day && monthName(day.slice(0, 7)), L.fdate(day), day && monthName(day.slice(0, 7)).split(' ')[0] + ' ' + +day.slice(8, 10)].concat((L.stops(l) || []).map(L.city), (l.refs || []).reduce(function (a, x) { return a.concat(x.value, x.kind + x.value); }, [])).filter(Boolean) };
      }), have = list.filter(function (r) { return r.docs.length || r.miss.length || r.photos; }).sort(function (a, b) { return a.day < b.day ? 1 : a.day > b.day ? -1 : 0; });
      var set = '<p class="ap-all"><a href="#/settings/prints">Name your files your way</a></p>';
      if (!have.length) { box.innerHTML = '<section class="ap-p"><p class="pt-none">No papers yet. They show here as your loads move.</p></section>'; return; }
      var months = have.map(function (r) { return r.month; }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }), kinds = KINDS.filter(function (k) { return have.some(function (r) { return r.docs.some(function (d) { return d.type === k[0]; }); }); });
      function sel(id, name, first, opts) { return opts.length > 1 ? '<div class="fld"><label for="' + id + '">' + name + '</label><select id="' + id + '"><option value="">' + first + '</option>' + opts.map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('') + '</select></div>' : ''; }
      box.innerHTML = '<section class="ap-p" id="pr">' + (have.length > 3 ? '<div class="msgf pr-find"><div class="fld"><label for="pr-q">PO, load number, town or month</label><input id="pr-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60"></div>' + sel('pr-m', 'Month', 'All months', months.map(function (m) { return [m, monthName(m).replace(/^(\w{3})\w*/, '$1')]; })) + sel('pr-k', 'Paper', 'All papers', kinds) + '</div>' : '') +
        '<div class="pr-say"><p id="pr-n" role="status"></p><button class="pt-linkbtn" id="pr-gone" type="button" aria-pressed="false" hidden></button></div><div class="pr-get" id="pr-get"></div><div id="pr-list"></div><div class="pr-get" id="pr-foot"></div>' + set + '</section>';

      /* The day of a load, and what that day is. */
      function dated(l) {
        var s = kit.stageOf(l), over = s === 'delivered', step = over ? kit.stepAt(l, 'delivered') : s === 'loaded' && kit.stepAt(l, 'picked_up'), plan = over && kit.dayOf(l, 'delivery');
        return step && step.at && !isNaN(Date.parse(step.at)) ? [over ? 'Delivered' : 'Picked up', L.dayIso(step.at)] : plan ? ['Delivery', plan] : ['Pickup', kit.dayOf(l, 'pickup')];
      }
      function shown(any) { var one = have.some(function (r) { return whole(r.words, state.q); }); return have.filter(function (r) { return (!state.month || r.month === state.month) && (!state.kind || r.docs.some(is)) && (any || !state.gone || r.miss.length) && (!trim(state.q) || (one ? whole(r.words, state.q) : finds(r.words, state.q) || root.EFGApp.finds(r.l, state.q))); }); }
      function is(d) { return !state.kind || d.type === state.kind; }
      function take(now) { var t = now.filter(function (r) { return picked[r.i]; }), out = []; (t.length ? t : now).forEach(function (r) { r.docs.filter(is).forEach(function (d) { out.push({ d: d, l: r.l }); }); }); return { list: out, loads: t.length }; }

      function row(r) {
        var l = r.l, docs = r.docs.filter(is), po = L.refs(l), id = 'pr-c' + r.i;
        return '<li' + (picked[r.i] ? ' class="on"' : '') + '><span class="pr-t">' + (docs.length ? '<label><input type="checkbox" id="' + id + '" data-i="' + r.i + '" aria-label="Pick the papers of ' + esc(l.id) + '"' + (picked[r.i] ? ' checked' : '') + '></label>' : '') + '</span><div class="pr-l"><p><a href="' + kit.to(l) + '"><b>' + esc(l.id) + '</b></a> ' + po + '</p><p class="pr-w">' + (L.lane(l) ? '<span>' + esc(L.lane(l)) + '</span>' : '') + (r.day ? '<span class="nb">' + r.what + ' ' + esc(L.fdate(r.day)) + '</span>' : '') + '</p></div>' +
          '<div class="pr-d">' + docs.map(function (d) { var t = kit.word(d); return '<button class="pt-linkbtn" type="button" data-r="' + r.i + '" data-d="' + r.docs.indexOf(d) + '"><span class="pt-sr">Download </span>' + esc(t) + '<span class="pt-sr"> for ' + esc(l.id) + '</span></button>'; }).join('') + (r.photos && !state.kind ? '<a href="' + kit.to(l) + '">' + many(r.photos, 'photo') + '</a>' : '') + '</div>' + (r.miss.length ? '<p class="pr-miss">Still missing: ' + r.miss.join(' and ') + '</p>' : '') + '</li>';
      }
      function count() {
        var now = shown(), t = take(now), n = t.list.length, g = $('#pr-get', box), foot = $('#pr-foot', box), m = n > MOST && !t.loads && !state.month && !trim(state.q) && fits(now); if (busy) return;
        /* Ticked far down a long list: the button stands under the list too. */
        foot.innerHTML = t.loads && n <= MOST && $$('#pr-list li', box).length > 5 ? '<button class="btn" type="button">Download ' + many(n, 'paper') + '</button><p class="pr-msg"></p>' : ''; if (foot.firstChild) foot.firstChild.addEventListener('click', function () { together(false); });
        if (m) { g.innerHTML = '<button class="btn" id="pr-down" type="button">Download ' + monthName(m.k).split(' ')[0] + ', ' + many(m.n, 'paper') + '</button>'; $('#pr-down', g).addEventListener('click', function () { state.month = m.k; $('#pr-m', box).value = m.k; paint(); together(false); }); return; }
        if (!n) { g.innerHTML = ''; return; }
        g.innerHTML = n > MOST ? '<p class="pt-none">' + (t.loads || state.month || state.kind || trim(state.q) ? 'That is ' + n + ' papers. Up to ' + MOST + ' go in one file.' : 'Pick a month or tick loads to download them together.') + '</p>' :
          '<button class="btn" id="pr-down" type="button">Download ' + (t.loads || n === 1 ? many(n, 'paper') : 'all ' + n + ' papers') + '</button>' + (can() ? '<button class="btn line" id="pr-share" type="button">Share</button>' : '') + (t.loads ? '<button class="pt-linkbtn" id="pr-none" type="button">Untick ' + (t.loads === 1 ? 'it' : 'all ' + t.loads) + '</button>' : '') + '<p class="pr-msg" id="pr-msg" role="status"></p>';
        if ($('#pr-down', g)) $('#pr-down', g).addEventListener('click', function () { together(false); });
        if ($('#pr-share', g)) $('#pr-share', g).addEventListener('click', function () { together(true); });
        if ($('#pr-none', g)) $('#pr-none', g).addEventListener('click', function () { picked = {}; paint(); var c = $('#pr-list input', box); if (c) c.focus(); });
      }
      /* All is more than one file holds: the last full month in one press, or the newest one that fits. */
      function fits(now) {
        var a = $('#pr-m', box) ? months.map(function (k) { return { k: k, n: take(now.filter(function (r) { return r.month === k; })).list.length }; }).filter(function (x) { return x.n && x.n <= MOST; }) : [], d = new Date(L.today().slice(0, 7) + '-01T12:00:00Z'); d.setUTCDate(0); d = d.toISOString().slice(0, 7);
        return a.filter(function (x) { return x.k === d; })[0] || a[0];
      }
      function paint() {
        var now = shown(), some = state.all || now.length <= FIRST ? now : now.slice(0, FIRST), miss = shown(true).filter(function (r) { return r.miss.length; }).length, b = $('#pr-gone', box), bare = !now.length && trim(state.q) && list.filter(function (r) { return !r.docs.length && !r.miss.length && !r.photos && finds(r.words, state.q); })[0];
        Object.keys(picked).forEach(function (i) { if (!now.some(function (r) { return String(r.i) === i; })) delete picked[i]; });      // what is out of sight is not taken along
        $('#pr-n', box).textContent = many(now.length, 'load') + (state.gone ? ' with a paper missing' : trim(state.q) ? ' found' : '');
        b.hidden = !miss && !state.gone; b.textContent = state.gone ? 'Show all loads' : many(miss, 'load') + (miss === 1 ? ' is' : ' are') + ' missing a paper'; b.setAttribute('aria-pressed', state.gone ? 'true' : 'false');
        $('#pr-list', box).innerHTML = now.length ? '<ul class="pr-rows">' + some.map(row).join('') + '</ul>' + (some.length < now.length ? '<button class="pt-linkbtn" id="pr-more" type="button">Show all ' + now.length + ' loads</button>' : '') :
          '<div class="ap-miss"><p>' + (bare ? 'No papers yet for ' + esc(bare.l.id) + '. They show here as it moves.' : 'Nothing found. Check the number, or show all loads.') + '</p><button class="btn line" id="pr-clear" type="button">Show all loads</button></div>';
        if ($('#pr-more', box)) $('#pr-more', box).addEventListener('click', function () { state.all = true; paint(); var x = $$('#pr-list li', box)[FIRST]; if (x) $('a', x).focus(); });
        if ($('#pr-clear', box)) $('#pr-clear', box).addEventListener('click', function () { state = { q: '', month: '', kind: '', gone: false, all: false }; ['q', 'm', 'k'].forEach(function (k) { var x = $('#pr-' + k, box); if (x) x.value = ''; }); paint(); ($('#pr-q', box) || $('#pr-list a', box)).focus(); });
        count();
      }
      function msg(t, bad) { $$('#pr-msg,.pr-msg', box).forEach(function (m) { m.textContent = t; m.classList.toggle('err', !!bad); }); }

      /* One paper, read once: a second press, or Share after it, does not ask the office again. */
      function read(x) { return got[x.d.id] || (got[x.d.id] = o.open(x.d).then(function (f) { return { blob: f.blob, name: f.name }; }, function (e) { delete got[x.d.id]; throw e; })); }
      function together(share) {
        var t = take(shown()).list, out = [], bad = [], next = 0, done = 0; busy = true; $$('.pr-get button', box).forEach(function (b) { b.disabled = true; }); msg('Getting ' + (t.length === 1 ? 'the paper.' : '1 of ' + t.length + '.'));
        function one() { var i = next++, x = t[i]; if (i >= t.length || !live()) return Promise.resolve(); return read(x).then(function (f) { out[i] = { x: x, f: f }; }, function () { bad.push(x); }).then(function () { done++; if (live() && done < t.length) msg('Getting ' + (done + 1) + ' of ' + t.length + '.'); return one(); }); }
        Promise.all([one(), one(), one()]).then(function () {
          if (!live()) return; out = out.filter(Boolean); var names = apart(out.map(function (y) { return kit.fileName(y.x.d, y.x.l, y.f.name, out.length > 1 || share); })), lost = bad.length ? ' Not here: ' + bad.slice(0, 3).map(function (x) { return kit.word(x.d) + ' for ' + x.l.id; }).join(', ') + (bad.length > 3 ? ' and ' + (bad.length - 3) + ' more' : '') + '. Try again in a few minutes.' : '';
          if (!out.length) { end('That did not go through. Try again in a few minutes.', true); return; }
          if (share) { give(out, names, lost); return; }
          if (t.length === 1) { kit.save(out[0].f.blob, names[0]); end('Downloaded.'); return; }
          Promise.all(out.map(function (y) { return y.f.blob.arrayBuffer(); })).then(function (b) { if (!live()) return; kit.save(new Blob([kit.zip(b.map(function (x, i) { return [names[i], new Uint8Array(x)]; }))], { type: 'application/zip' }), title() + '.zip'); end(many(out.length, 'paper') + ' downloaded in one zip file.' + lost, !!lost); }).catch(function () { if (live()) end('That did not go through. Try again in a few minutes.', true); });
        });
      }
      function end(t, bad) { busy = false; count(); msg(t, bad); }
      function title() { var now = shown().filter(function (r) { return r.docs.some(is); }), p = now.filter(function (r) { return picked[r.i]; }), a = p.length ? p : now; return ('EFG papers ' + (a.length === 1 ? kit.ref(a[0].l, 'po')[0] || a[0].l.id : state.month ? monthName(state.month) : L.today())).replace(/[<>:"/\\|?*\u0000-\u001f]+/g, '-'); }
      /* On a phone: the phone's own Share, with each paper as a file of its own, so an email to accounts payable has them attached. A browser lets a page open it only right after a press: when reading took longer, the second press opens it at once. */
      function can() { try { return !!navigator.canShare && matchMedia('(pointer:coarse)').matches && navigator.canShare({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }); } catch (e) { return false; } }
      function give(out, names, lost) {
        var files = out.map(function (y, i) { return new File([y.f.blob], names[i], { type: y.f.blob.type || 'application/pdf' }); });
        navigator.share({ files: files }).then(function () { end(lost.trim(), !!lost); }, function (e) { end(e && e.name === 'NotAllowedError' ? 'Ready. Press Share once more.' + lost : lost.trim(), !!lost); });
      }

      if ($('#pr-q', box)) $('#pr-q', box).addEventListener('input', function () { state.q = this.value; paint(); });
      if ($('#pr-m', box)) $('#pr-m', box).addEventListener('change', function () { state.month = this.value; paint(); });
      if ($('#pr-k', box)) $('#pr-k', box).addEventListener('change', function () { state.kind = this.value; paint(); });
      $('#pr-gone', box).addEventListener('click', function () { state.gone = !state.gone; paint(); });
      $('#pr-list', box).addEventListener('change', function (e) { var i = e.target.getAttribute('data-i'); if (i === null) return; if (e.target.checked) picked[i] = true; else delete picked[i]; e.target.closest('li').classList.toggle('on', e.target.checked); count(); });
      $('#pr-list', box).addEventListener('click', function (e) {
        var b = e.target.closest('button[data-d]'); if (!b) return; var r = list[+b.getAttribute('data-r')], d = r.docs[+b.getAttribute('data-d')], er = $('.err', b.parentNode); if (er) er.remove(); b.disabled = true;
        read({ d: d }).then(function (f) { b.disabled = false; if (live()) kit.save(f.blob, kit.fileName(d, r.l, f.name)); }, function () { b.disabled = false; if (live()) b.parentNode.insertAdjacentHTML('beforeend', '<span class="err" role="alert">That did not open. Try again in a minute.</span>'); });
      });
      paint();
    }
  }
  root.EFGRoom = { show: show, paid: paid, pure: pure };
})(typeof window === 'object' ? window : this);
