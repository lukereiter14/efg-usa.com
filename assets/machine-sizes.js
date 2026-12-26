/* Machine sizes: pick a make and model, see the maker's size and weight, say it ships that way, and use the numbers.
   Runs the lookup page (machine-sizes.html) and the optional helper on the quote form. Data: assets/machine-sizes.json.
   Part 1 has no page in it, so node can test it: node tools/test-machine-sizes.js
   Loads after quote-tools.js, which holds the trailer rules. Nothing here has a name attribute, so the form sends no new field. */
(function (root) {
  'use strict';
  /* ---------- 1. the logic ---------- */
  // what people call them, and what to check on each before the numbers are used
  var KIND = {
    'excavator': ['mini excavator trackhoe digger', 'the arm, the bucket, the track shoes and the counterweight'],
    'dozer': ['bulldozer crawler', 'the blade, the tracks and a ripper'],
    'wheel loader': ['front end loader payloader', 'the bucket, the tires and the counterweight'],
    'skid steer': ['skidsteer skid loader', 'the bucket or other attachment, and the tires'],
    'track loader': ['ctl compact skid steer skidsteer', 'the bucket or other attachment, and the tracks'],
    'telehandler': ['reach forklift lull telescopic handler', 'the forks, the carriage and the tires'],
    'boom lift': ['manlift aerial man lift', 'the jib, the basket and the options'],
    'scissor lift': ['manlift aerial man lift', 'the rails, up or folded, and the options'],
    'roller': ['compactor drum', 'the cab or roll bar, and a blade'],
    'forklift': ['lift truck fork lift', 'the mast, the forks and any attachment'],
    'tractor': ['farm ag', 'the front loader, the wheels, ballast and a cab'],
    'crane': ['rough terrain rt', 'the counterweight, the jib and the hook block']
  };
  var MAKE = { 'Cat': ['caterpillar'], 'John Deere': ['jd', 'deere'] };
  function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function name(m) { return m.make + ' ' + m.model; }
  function full(m) { return name(m) + ' ' + m.type; }
  // every word typed has to be in the make, the model or the kind of machine; an exact model comes first
  function search(list, text) {
    var words = String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean), all = norm(text);
    if (!all) return [];
    var found = list.map(function (m) {
      var model = norm(m.model), mk = norm(m.make), makes = [mk].concat(MAKE[m.make] || []), hay = [makes.join(' '), model, norm(m.type), norm(KIND[m.type] && KIND[m.type][0])].join(' ');
      var whole = all === model || makes.some(function (x) { return all === x + model; });
      // inside the model, or the make and then the model. Never the end of one and the start of the other: D6 is not a Deere 644
      var joined = model.indexOf(all) > -1 || makes.some(function (x) { return (x + model).indexOf(all) === 0; });
      var every = words.every(function (w) { return hay.indexOf(w) > -1 || hay.indexOf(w.replace(/s$/, '')) > -1; });
      var last = words[words.length - 1];
      return { m: m, j: joined, r: whole ? 0 : !(joined || every) ? 9 : words.indexOf(model) > -1 ? 1 : model.indexOf(last) === 0 ? 2 : 3 };
    }).filter(function (x) { return x.r < 9; });
    // an exact model was typed, dash or not: T-650 is the T650, never also the S650
    if (found.some(function (x) { return x.r === 0; })) found = found.filter(function (x) { return x.j; });
    return found.sort(function (a, b) { return a.r - b.r || list.indexOf(a.m) - list.indexOf(b.m); }).map(function (x) { return x.m; });
  }
  // the one machine the words can only mean, or null
  function exact(list, text) {
    var t = norm(text), hit = list.filter(function (m) {
      var mo = norm(m.model), mk = norm(m.make), k = norm(m.type);
      return t === mo || t === mo + k || [mk].concat(MAKE[m.make] || []).some(function (x) { return t === x + mo || t === x + mo + k; });
    });
    return t && hit.length === 1 ? hit[0] : null;
  }
  // up to the next quarter inch, so a machine is never made smaller than its sheet
  function up(i) { return Math.ceil(i * 4 - 0.02) / 4; }
  function piece(m) { return { l: up(m.length_in), w: up(m.width_in), h: up(m.height_in), wt: m.weight_lb }; }
  function feet(i) { var ft = Math.floor(i / 12), r = i - ft * 12; return r ? (ft ? ft + "' " + r + '"' : r + ' in') : String(ft); }
  function boxes(m, Q) { var p = piece(m); return { length_ft: feet(p.l), width_ft: feet(p.w), height_ft: feet(p.h), weight_lb: Q.commas(p.wt) }; }
  function sizeLine(m, Q) { var p = piece(m); return Q.say(p.l) + ' long, ' + Q.say(p.w) + ' wide, ' + Q.say(p.h) + ' tall, ' + Q.commas(p.wt) + ' lb'; }
  // the part the maker's width leaves out, 'bucket' or 'blade', or nothing
  function widthLess(m) { return /width|blade/.test(m.left_out) ? m.left_out.split(/ |,/)[0] : ''; }
  function measureIt(m) { var w = widthLess(m); return w ? 'The width is without the ' + w + '. Measure it with the ' + w + ' on.' : ''; }
  // legal width, height and weight, in the words of the site's own trailer rules
  function checks(m, Q) {
    var p = piece(m), r = Q.evaluate([p]), what = widthLess(m);
    return { r: r, rows: [
      { k: 'Width', v: Q.say(p.w), s: r.over.width ? 'over' : what ? 'close' : 'ok',
        t: r.over.width ? 'Over 8 ft 6 in. A permit is usually needed.' + (what ? ' ' + measureIt(m) : '') : what ? 'Inside 8 ft 6 in without the ' + what + '. Measure it with the ' + what + ' on.' : 'Inside 8 ft 6 in.' },
      { k: 'Height', v: Q.say(p.h) + ' tall', s: r.over.height ? 'over' : r.close.height ? 'close' : 'ok',
        t: r.over.height ? 'Over 13 ft 6 in on the trailer. A permit is usually needed.' : r.close.height ? 'Close to 13 ft 6 in on the trailer. It depends on the measured deck.' : 'Inside 13 ft 6 in on this trailer.' },
      { k: 'Weight', v: Q.commas(p.wt) + ' lb', s: r.over.weight ? 'over' : r.close.weight ? 'close' : 'ok',
        t: r.over.weight ? 'Likely over 80,000 lb with the truck and trailer. A permit is usually needed.' : r.close.weight ? 'Close to 80,000 lb with the truck and trailer. It depends on what they weigh empty.' : 'Inside 80,000 lb with the truck and trailer.' }
    ] };
  }
  var HEAD = 'Machine picked from the size list: ', TAIL = 'Confirmed on the site: built this way', SHIPS = ' and ships this way.', LESS = ['bucket', 'blade'].map(function (w) { return '. Still to be measured: the width with the ' + w + ' on.'; });
  function note(m, Q) {
    return HEAD + full(m) + ' (' + m.id + ')\nMaker\u2019s numbers: ' + sizeLine(m, Q) + '\nBuilt as: ' + m.measured_as + (m.left_out ? '\nNot in the numbers: ' + m.left_out + '.' : '') + '\n' + TAIL + (LESS[['bucket', 'blade'].indexOf(widthLess(m))] || SHIPS);
  }
  function strip(text) {
    var a = text.indexOf(HEAD), b = a < 0 ? -1 : text.indexOf(TAIL, a);
    if (b < 0) return text;
    b += TAIL.length;
    [SHIPS].concat(LESS).some(function (x) { if (text.indexOf(x, b) !== b) return false; b += x.length; return true; });
    return (text.slice(0, a).trim() + '\n\n' + text.slice(b).trim()).trim();
  }
  var api = { KIND: KIND, norm: norm, name: name, full: full, search: search, exact: exact, piece: piece, feet: feet, boxes: boxes, sizeLine: sizeLine, checks: checks, measureIt: measureIt, note: note, strip: strip };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  /* ---------- 2. the picker, the same one on both pages ---------- */
  var doc = root.document, Q = root.EFGQuote, MKEY = 'efg-machine', DATA = 'assets/machine-sizes.json?v=4', loading = null;
  if (!Q) return;
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  function load() {
    if (!loading) {
      loading = root.fetch(DATA).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }).then(function (d) { return d.machines; });
      loading.catch(function () { loading = null; });   // a dropped connection can be tried again
    }
    return loading;
  }
  function day(iso) { var d = iso.split('-'); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d[1] - 1] + ' ' + (+d[2]) + ', ' + d[0]; }
  // host: where it goes. o.id: prefix for ids. o.show(machine, actions): draws what comes after the maker's numbers. o.unknown: words for a model we do not have
  function picker(host, o) {
    var list = null, now = null;
    var input = el('input', { id: o.id + '-q', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '60', placeholder: 'Cat 320', 'aria-describedby': o.id + '-s' });
    var status = el('p', { 'class': 'mz-s', id: o.id + '-s', role: 'status' }), hits = el('ul', { 'class': 'mz-hits' }), card = el('div', { 'class': 'mz-card', tabindex: '-1' });
    card.hidden = true;
    host.appendChild(el('div', { 'class': 'fld' }, [el('label', { 'for': o.id + '-q', text: o.label }), input]));
    host.appendChild(status); host.appendChild(hits); host.appendChild(card);
    // matches follow every key, so an old one can never be picked by mistake; the spoken line waits for a pause
    var t = 0;
    function say(x) { clearTimeout(t); if (!x) { status.textContent = ''; return; } t = setTimeout(function () { status.textContent = x; }, 350); }
    function drop() { now = null; card.hidden = true; card.textContent = ''; }
    function pick(m, focus) {
      now = m; input.value = name(m); hits.textContent = ''; say(''); card.textContent = '';
      var p = piece(m);
      card.appendChild(el('h3', { text: full(m) }));
      card.appendChild(el('dl', { 'class': 'mz-n' }, [['Length', Q.say(p.l)], ['Width', Q.say(p.w)], ['Height', Q.say(p.h)], ['Weight', Q.commas(p.wt) + ' lb']].map(function (x) {
        return el('div', {}, [el('dt', { text: x[0] }), el('dd', { text: x[1] })]);
      })));
      card.appendChild(el('p', { 'class': 'mz-as' }, [el('b', { text: 'Built as: ' }), m.measured_as + (m.left_out ? ' ' : ''), m.left_out ? el('b', { text: 'Not in the numbers: ' }) : null, m.left_out ? m.left_out + '.' : null]));
      card.appendChild(el('p', { 'class': 'mz-src' }, ['From ', el('a', { href: m.source, target: '_blank', rel: 'noopener', text: m.make + (m.source_kind === 'sheet' ? '\u2019s spec sheet' : '\u2019s product page') }), ', read ' + day(m.date_read) + '. Sizes are rounded up to a quarter inch.']));
      o.show(m, card);
      card.hidden = false;
      if (focus) card.focus({ preventScroll: true });
      if (focus) card.scrollIntoView({ block: 'nearest' });
    }
    function find() {
      if (now && input.value === name(now)) return;
      drop(); hits.textContent = '';
      var text = input.value.trim();
      if (!text) { say(''); return; }
      if (!list) { say('Loading the list.'); return; }
      var found = search(list, text), top = found.slice(0, 8);
      if (!found.length) { say(o.unknown); return; }
      say(found.length === 1 ? 'One match. Pick it.' : found.length + ' matches.' + (found.length > 8 ? ' The first 8 are here. Add the model to narrow it.' : ' Pick yours.'));
      top.forEach(function (m) {
        var b = el('button', { type: 'button' }, [el('b', { text: name(m) }), el('span', { text: m.type })]);
        b.addEventListener('click', function () { pick(m, true); });
        hits.appendChild(el('li', {}, [b]));
      });
    }
    function get() {
      return load().then(function (d) { if (!list) { list = d; find(); } return d; }, function () { say('The list did not load. Type the size yourself, or try again.'); });
    }
    input.addEventListener('focus', get);
    input.addEventListener('input', function (e) { e.stopPropagation(); get(); find(); });
    input.addEventListener('change', function (e) { e.stopPropagation(); });
    // Enter picks the machine when the words can only mean one. It never sends the form.
    input.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      get().then(function () {
        if (!list) return;
        if (now && input.value === name(now)) { card.focus(); return; }
        var found = search(list, input.value), m = exact(list, input.value) || (found.length === 1 ? found[0] : null);
        if (m) pick(m, true); else { find(); var b = hits.querySelector('button'); if (b) b.focus(); }
      });
    });
    return { pick: pick, get: get, card: card, reset: function () { input.value = ''; say(''); hits.textContent = ''; drop(); } };
  }
  // the question nobody can skip: the numbers are not used until it is answered
  function confirmBox(m, yes, no) {
    var id = 'mz-c' + Math.random().toString(36).slice(2, 7);
    return el('div', { 'class': 'mz-ask', role: 'group', 'aria-labelledby': id }, [
      el('p', { id: id, 'class': 'mz-askq', text: 'Is yours built this way, and will it ship this way?' }),
      el('p', { text: 'Check ' + KIND[m.type][1] + '. Any of them changes the size or the weight.' }),
      el('div', { 'class': 'mz-btns' }, [yes, no])]);
  }
  function button(text, act) { var b = el('button', { type: 'button', 'class': 'qt-mini', text: text }); b.addEventListener('click', act); return b; }

  /* ---------- 3. the lookup page ---------- */
  var page = doc.getElementById('mz');
  if (page) {
    page.hidden = false;
    var P = picker(page.querySelector('.mz-in'), { id: 'mz', label: 'Make and model', unknown: 'That one is not on the list. Send us the size from its spec plate or a tape, and we take it from there.', show: function (m, card) {
      var c = checks(m, Q), r = c.r;
      card.appendChild(el('div', { 'class': 'mz-t' }, [el('p', { 'class': 'mz-lead', text: r.judgment ? 'Likely trailer' : 'Trailer' }), el('p', { 'class': 'mz-name', text: r.name })]));
      card.appendChild(el('ul', { 'class': 'mz-ck' }, c.rows.map(function (x) {
        return el('li', { 'class': 'mz-' + x.s }, [el('b', { text: x.k }), el('span', { text: x.t })]);
      })));
      r.calls.filter(function (x) { return !/^(Height|Weight) is close/.test(x); }).forEach(function (x) { card.appendChild(el('p', { text: x })); });
      card.appendChild(el('p', { 'class': 'mz-fine' }, ['General limits, on paper. ', el('a', { href: 'size-weight-limits-by-state.html', text: 'States differ' }), '. We confirm the trailer before we price it.']));
      var after = el('p', { 'class': 'mz-after', role: 'status' });
      var yes = Q.handLink(function () { var p = piece(m); return [p.l, p.w, p.h, p.wt].join(','); }, 'Yes, use these numbers in a quote', function () { try { root.sessionStorage.setItem(MKEY, m.id); } catch (e) {} });
      var no = button('No, it is different', function () {
        after.textContent = ''; after.appendChild(doc.createTextNode('Then measure yours as it will ship: longest, widest and tallest points, and the weight. '));
        after.appendChild(el('a', { href: 'send-a-load.html#message', text: 'Type your own numbers' }));
      });
      card.appendChild(confirmBox(m, yes, no)); card.appendChild(after);
    } });
    var fromHash = function () {
      var h = /^#m=([a-z0-9-]+)$/.exec(root.location.hash);
      if (h) P.get().then(function (d) { var m = (d || []).filter(function (x) { return x.id === h[1]; })[0]; if (m) { P.pick(m, true); doc.getElementById('find').scrollIntoView(); } });
    };
    root.addEventListener('hashchange', fromHash); fromHash();
    // the same row clicked twice changes no address, so it is picked here
    doc.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#m="]'); if (a && a.getAttribute('href') === root.location.hash) { e.preventDefault(); fromHash(); } });
  }

  /* ---------- 4. the helper on the quote form ---------- */
  var f = doc.querySelector('.msg[data-fp="send"] form');
  if (f && f.elements.length_ft) {
    var mine = null, last = null, wrote = '', BOX = ['length_ft', 'width_ft', 'height_ft', 'weight_lb'];
    var val = function (n) { return f.elements[n].value.trim(); };
    var put = function (e, x) { e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); };
    var tell = function () { f.elements.weight_lb.dispatchEvent(new Event('change', { bubbles: true })); };   // the form asks its next question
    var same = function (b) { return !!b && BOX.every(function (n) { return val(n) === b[n]; }); };
    var words = function (m) {
      if (!val('commodity') || val('commodity') === wrote) { put(f.elements.commodity, full(m)); wrote = full(m); }
      var was = strip(f.elements.description.value).trim();
      put(f.elements.description, (was ? was + '\n\n' : '') + note(m, Q));
    };
    // take back only what the picker filled, and only while nobody has changed it
    var unfill = function () {
      if (!mine) return;
      var m = mine; mine = null;
      if (same(m.box)) BOX.forEach(function (n) { put(f.elements[n], ''); });
      put(f.elements.description, strip(f.elements.description.value));
      if (val('commodity') === m.name) put(f.elements.commodity, '');
    };
    // several pieces are listed: the machine goes in a row of its own
    var rows = function () { return [].slice.call(f.querySelectorAll('.qt-prow')); };
    var cells = function (row) { return [].slice.call(row.querySelectorAll('[data-d]')); };
    var listed = function () { return rows().some(function (r) { return cells(r).some(function (i) { return i.value.trim(); }); }); };
    var intoRow = function (m) {
      var free = function () { return rows().filter(function (r) { return cells(r).every(function (i) { return !i.value.trim(); }); })[0]; };
      var add = f.querySelector('.qt-ptable + .qt-mini'), row = free();
      if (!row && add && !add.hidden) { add.click(); row = free(); }
      if (!row) return false;
      var b = boxes(m, Q), at = { l: 'length_ft', w: 'width_ft', h: 'height_ft', wt: 'weight_lb' };
      cells(row).forEach(function (i) { put(i, b[at[i.getAttribute('data-d')]]); });
      return true;
    };
    var body = el('div', { 'class': 'mz-in' }), help = el('details', { 'class': 'mz-help' }, [el('summary', { text: 'Moving a machine? Fill in its size from the model' }), body]);
    var H = picker(body, { id: 'mzq', label: 'Make and model', unknown: 'That one is not on the list. The boxes stay as they are. Type the size and weight below.', show: function (m, card) {
      var after = el('p', { 'class': 'mz-after', tabindex: '-1' }), many = listed(), typed = !many && BOX.some(val) && !(mine && same(mine.box));
      var less = el('p', { 'class': 'mz-less', text: measureIt(m) });
      if (measureIt(m)) card.appendChild(less);
      var ask = confirmBox(m, button(many ? 'Yes, add it to the pieces' : typed ? 'Yes, replace the typed sizes' : 'Yes, fill in the boxes', function () {
        var done;
        if (listed()) {
          done = intoRow(m);
          if (done) put(f.elements.description, (f.elements.description.value.trim() + '\n\n' + note(m, Q)).trim());
        } else {
          unfill();
          var b = boxes(m, Q);
          BOX.forEach(function (n) { put(f.elements[n], b[n]); });
          words(m); mine = { box: b, name: full(m) }; last = m; done = true;
        }
        ask.remove(); less.remove(); tell();
        after.textContent = done ? 'Done. The size and weight are in. ' + (measureIt(m) || 'Change any box if yours measures different.') : 'All ten piece rows are in use. Put this one in the first box under Add details.';
        after.focus();
      }), button('No, it is different', function () {
        unfill(); tell(); ask.remove(); less.remove();
        after.textContent = 'Then these are not your numbers, and nothing is filled in. Type yours below, as it will ship.';
        after.focus();
      }));
      card.appendChild(ask); card.appendChild(after);
    } });
    var pieces = f.querySelector('[data-f="pieces"]').closest('.fr');
    pieces.parentNode.insertBefore(help, pieces);
    // a box changed by hand is no longer the maker's number, so the note about it goes
    f.addEventListener('input', function (e) {
      if (mine && BOX.indexOf(e.target.name) > -1 && !same(mine.box)) { mine = null; put(f.elements.description, strip(f.elements.description.value)); }
    });
    // machinery box unticked and ticked again: the same sizes come back, so the note about them does too
    f.addEventListener('change', function (e) {
      if (last && !mine && e.target.hasAttribute && e.target.hasAttribute('data-heavy') && e.target.checked && same(boxes(last, Q))) { words(last); mine = { box: boxes(last, Q), name: full(last) }; }
    });
    f.addEventListener('reset', function () { mine = last = null; wrote = ''; H.reset(); help.open = false; });
    // carried from the lookup page, where it was already confirmed. Used only if its numbers are the ones in the boxes.
    var id = null; try { id = root.sessionStorage.getItem(MKEY); root.sessionStorage.removeItem(MKEY); } catch (e) {}
    if (id) load().then(function (d) {
      var m = d.filter(function (x) { return x.id === id; })[0];
      if (m && same(boxes(m, Q))) { words(m); mine = { box: boxes(m, Q), name: full(m) }; last = m; tell(); }
    }, function () {});
  }
})(this);
