/* Inside one tool of the portal (portal-tool-<key>.html). The tool's own script does the work; this file only
 *   - tells the portal how tall the tool is,
 *   - hands a finished plan to the portal's quote request, with the cities typed in the tool,
 *   - makes room for the list under a city box (city-fill.js), and
 *   - keeps links to the other tools inside the portal.
 * It sends nothing to a server and the page's content policy would not let it. */
(function () {
  'use strict';
  var KEY = document.documentElement.getAttribute('data-tool'), Q = window.EFGQuote;
  if (window.parent === window) {      // opened by itself, for example from a copied link: the portal is the place for it
    location.replace('portal.html#/tools/' + KEY + (/^#plan=[\w.~=-]+$/.test(location.hash) ? '/' + location.hash.slice(1) : ''));
    return;
  }
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function tell(what, more) { var m = more || {}; m.efgTool = KEY; m['do'] = what; window.parent.postMessage(m, location.origin); }
  function text(e) { e = typeof e === 'string' ? $(e) : e; return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
  // in the sample portal nobody signs in, so nobody signs out: the line about it says what is true there
  if (window.name === 'efg-sample') $$('[data-sample]').forEach(function (e) { if (/sign out/.test(e.textContent)) e.textContent = e.getAttribute('data-sample'); });
  function val(s) { var e = $(s); return e ? e.value.trim() : ''; }
  // inches as the quote request reads them: whole feet as a number, the rest as 8' 6"
  function feet(i) { var n = Math.round(i * 4) / 4, f = Math.floor(n / 12), r = n - f * 12; return r ? (f ? f + "' " + r + '"' : r + ' in') : String(f); }
  function top(a) { return Math.max.apply(null, a); }
  var KINDS = [[/conestoga/i, 'Conestoga'], [/step/i, 'Step deck'], [/rgn/i, 'RGN'], [/stretch/i, 'Stretch'], [/double drop/i, 'Double drop'], [/flatbed/i, 'Flatbed']];
  function trailer(t) { var k = KINDS.filter(function (x) { return x[0].test(t); })[0]; return k ? k[1] : ''; }
  function box(p, n, each) {      // one size for the four boxes; several pieces: the largest of each, and the whole weight
    return { pieces: String(n), length_ft: feet(p.l), width_ft: p.w ? feet(p.w) : '', height_ft: p.h ? feet(p.h) : '', weight_lb: Q.commas(each) };
  }
  function add(o, more) { Object.keys(more).forEach(function (k) { o[k] = more[k]; }); return o; }
  function rows(sel) {      // a plan's table, one line a row: "Truck 1. Wall panels. Be there at: 7:00 AM"
    return $$(sel + ' tr').map(function (tr) { return [].map.call(tr.children, function (c) { var k = c.getAttribute('data-k'), x = c.cloneNode(true), own = $('.cd-from', x); if (own) own.remove(); return (k ? k + ': ' : '') + text(x); }).join(', '); });
  }
  function lane(f, from, to) { f.pickup_city = val(from); f.delivery_city = val(to); return f; }      // an empty box stays empty in the request
  function sheet() { return $$('#cd-sheet > div').filter(function (d) { return !$('.cd-blank', d) && !d.hasAttribute('data-lane'); }).map(function (d) { return text($('dt', d)) + ': ' + text($('dd', d)); }); }
  // steel lines as steel-calc.js writes them: [shape, how many, length, width, height, lb each, ...]
  function steel(list) {
    var s = Q.steelLoad(list);
    return { commodity: 'Steel ' + s.kinds.join(', '), pieces: String(s.pieces), weight_lb: Q.commas(s.weight), length_ft: s.longest ? feet(s.longest) : '', width_ft: s.allWidths ? feet(s.widest) : '', height_ft: s.pieces === 1 && s.allHeights ? feet(s.tallest) : '',
      description: 'Steel weights are estimates from the sizes:\n' + s.lines.join('\n') };
  }
  function numbers(load) { return load.split(';').map(function (g) { return g.split(',').map(Number); }); }
  function wait(t) { return { stop: t }; }

  /* what each tool puts in the request. load: the numbers its own button carries (l,w,h,lb in inches and pounds, or steel lines) */
  var TAKE = {
    'load-plan': function () {
      if ($('#lp-result').hidden) return wait('');
      if (val('#lp-name') === 'Example plan') return wait('This is still the example. Change the plan name and the pieces to yours first.');
      var list = $$('#lp-pieces tbody tr').map(function (tr) { var c = {}; $$('td', tr).forEach(function (d) { c[d.getAttribute('data-k')] = text(d); }); return { name: text($('th', tr)), n: +c['How many'].replace(/,/g, ''), l: c.Length, w: c.Width, h: c.Height, wt: c['Weight each'] }; });
      function most(k) { return top(list.map(function (x) { return Q.parseSize(x[k]).inches; })); }
      var n = 0, lb = 0; list.forEach(function (x) { n += x.n; lb += x.n * Q.parseWeight(x.wt).lb; });
      var names = list.map(function (x) { return x.name.replace(/^\d+(\. )?/, ''); }).filter(Boolean).join(', '), plan = val('#lp-name'), picked = text('#lp-pick');
      return add(box({ l: most('l'), w: most('w'), h: most('h') }, n, lb), { commodity: names || plan, pickup_city: val('#lp-from'), delivery_city: val('#lp-to'), trailer: trailer(picked),
        description: ['Load plan' + (plan ? ': ' + plan : '')].concat(list.map(function (x) { return x.name + (/^\d+$/.test(x.name) ? '.' : ':') + ' ' + x.n + ' x ' + x.l + ' long, ' + x.w + ' wide, ' + x.h + ' tall, ' + x.wt + ' each'; }), [text('#lp-lead') + ': ' + picked + '. ' + text('#lp-line')]).join('\n') });
    },
    'how-many': function (load) {
      if (load) return add(steel(numbers(load)), { trailer: 'Flatbed' });
      var line = text('#tf-line'), n = /^([\d,]+)/.exec(line), all = /([\d,]+) lb in all/.exec(line);
      return !n || $('#tf-go').hidden ? wait('') : { commodity: 'Lumber or other bundles', pieces: n[1], weight_lb: all ? all[1] : '', length_ft: feet(Q.parseSize(val('#tf-l')).inches), trailer: 'Flatbed', description: line };
    },
    steel: function (load) { return load ? lane(steel(numbers(load)), '#sl-from', '#sl-to') : wait(''); },
    machine: function (load) {
      if (!load) return {};
      var a = numbers(load)[0], c = $('.mz-card');
      return add(box({ l: a[0], w: a[1], h: a[2] }, 1, a[3]), { commodity: text($('h3', c)), trailer: trailer(text($('.mz-name', c))), description: 'Machine: ' + text($('h3', c)) + ". Maker's size and weight. " + text($('.mz-as', c)) });
    },
    metric: function (load) {
      if (!load) return wait('');
      var a = numbers(load)[0];
      return add(box({ l: a[0], w: a[1], h: a[2] }, 1, a[3]), { trailer: trailer(text('.mt-name')), description: 'Metric: ' + text('.mt-same dd') });
    },
    states: function () {
      var r = window.EFGPermitCenter.carry(); if (!r) return wait('');
      function in_(i) { return i == null ? '' : feet(i); }
      return { pickup_city: r.from, delivery_city: r.to, length_ft: in_(r.load.l), width_ft: in_(r.load.w), height_ft: in_(r.load.h), weight_lb: r.load.wt == null ? '' : Q.commas(r.load.wt), description: r.lines.join('\n') };
    },
    'crane-day': function () {
      if (!$('.cd-ex').hidden) return wait('This is still the example. Type your own trucks over it, then press Use this plan.');
      if ($('#cd-res').hidden) return wait('The truck times are not ready yet. ' + text('#cd-wait'));
      var s = sheet(), t = $$('#cd-tb tr').length, day = text('#cd-pd');
      // Each truck is a load of its own, so another pickup is not a stop of this one. It is said in words, near the top where a long plan is never cut
      var own = $$('#cd-tb tr[data-from]').map(function (r) { return r.getAttribute('data-from'); });
      var towns = $$('#cd-tb tr').map(function (r) { return r.getAttribute('data-city'); }), all = !val('#cd-pickup') && towns[0] && towns.every(function (c) { return c === towns[0]; }) ? towns[0] : '';      // every truck has the same one, typed on the rows
      if (all) own = [];
      var f = lane({ commodity: 'Crane day, ' + t + (t === 1 ? ' truck' : ' trucks'), description: ['Crane day plan' + (/_/.test(day) ? '' : ', ' + day), text('#cd-lead')].concat(own.length ? ['', 'Trucks that load somewhere else'].concat(own, '') : [], rows('#cd-tb'), s.length ? ['', 'Site sheet'].concat(s) : []).join('\n') }, '#cd-pickup', '#cd-delivery');
      if (all) f.pickup_city = all; return f;
    },
    shutdown: function () {
      if (!$('.sd-ex').hidden) return wait('This is still the example. Type your own pieces over it, then press Use this plan.');
      if ($('#sd-res').hidden) return wait('The dates are not ready yet. ' + text('#sd-wait'));
      var n = $$('#sd-tb tr').length;
      return lane({ commodity: 'Shutdown freight, ' + n + (n === 1 ? ' piece' : ' pieces'), description: ['Shutdown freight plan', text('#sd-lead')].concat(rows('#sd-tb')).join('\n') }, '#sd-pickup', '#sd-delivery');
    }
  };
  function carry(fields) { if (fields) tell('carry', { fields: fields }); }
  function hand(load) {
    var f = TAKE[KEY] ? TAKE[KEY](load) : {}, say = $('.tool-say');
    if (f.stop !== undefined) { if (say) say.textContent = f.stop; return; }
    if (say) say.textContent = '';
    carry(f);
  }

  document.addEventListener('input', function () { $$('.tool-say').forEach(function (e) { e.textContent = ''; }); });

  /* links: a tool of ours opens in the portal, the quote page is the portal's own request, everything else is a new tab */
  var HERE = { 'load-planner.html': 'load-plan', 'load-plan.html': 'load-plan', 'how-many-per-truck.html': 'how-many', 'steel-weight-calculator.html': 'steel', 'machine-sizes.html': 'machine', 'crane-day-planner.html': 'crane-day', 'shutdown-freight-planner.html': 'shutdown',
    'project-freight.html': 'project', 'size-weight-limits-by-state.html': 'states', 'us-trailer-sizes-metric.html': 'metric', 'shipper-checklists.html': 'checklists', 'machine-moves.html': 'branch', 'branch-transfers.html': 'branch' };
  function taken() {      // the tool's own button leaves its numbers here for the public quote page
    var x = null; try { x = sessionStorage.getItem('efg-load'); ['efg-load', 'efg-machine', 'efg-industry'].forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) { /* no storage: they are in the link instead */ }
    return x;
  }
  function onLink(e) {
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || (e.type === 'auxclick' && e.button !== 1)) return;
    var h = a.getAttribute('href'), page = h.split(/[?#]/)[0];
    if (!page) return;      // a place inside this tool
    if (page === 'send-a-load.html') {
      e.preventDefault(); var m = /#load=([0-9.,;]+)$/.exec(h), left = taken(); hand(m ? m[1] : left || ''); return;
    } else if (page === 'truck-canceled.html') { e.preventDefault(); tell('rush'); return; }
    else if (/^portal\.html#\/tools\/[\w-]+$/.test(h)) { e.preventDefault(); tell('open', { key: h.split('/').pop() }); return; }
    else if (HERE[page]) { e.preventDefault(); tell('open', { key: HERE[page] }); return; }
    if (/^(blob|mailto|tel):/.test(h)) return;
    a.target = '_blank'; a.rel = 'noopener';
  }
  document.addEventListener('click', onLink); document.addEventListener('auxclick', onLink);

  // the two tools that are a form: their own check runs first and fills the boxes, then this takes them
  $$('.msg[data-fp] form').forEach(function (f) {
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var o = {}; ['commodity', 'pieces', 'length_ft', 'width_ft', 'height_ft', 'weight_lb', 'pickup_city', 'delivery_city', 'pickup_date', 'description'].forEach(function (n) { if (f.elements[n]) o[n] = f.elements[n].value; });
      carry(o);
    });
  });

  /* pieces go on to the load planner, beside what is there */
  function toPlan(more, say) {
    var K = 'efg-load-plan', d = null; try { d = JSON.parse(localStorage.getItem(K)); } catch (e) { /* none, or not readable */ }
    if (!d || !Array.isArray(d.rows)) d = { name: '', from: '', to: '', show: '', made: '', rows: [] };
    d.rows = d.rows.filter(function (r) { return r && (r.name || r.n || r.l || r.w || r.h || r.wt); });
    if (d.rows.length + more.length > 10) { say.textContent = 'The load plan holds 10 lines and has ' + d.rows.length + '. Take some out there first.'; return; }
    d.rows = d.rows.concat(more); d.t = Date.now();
    if (KEY === 'steel') { d.from = d.from || val('#sl-from').slice(0, 60); d.to = d.to || val('#sl-to').slice(0, 60); }
    try { localStorage.setItem(K, JSON.stringify(d)); } catch (e) { say.textContent = 'This browser does not keep what you type, so it cannot be carried over.'; return; }
    tell('open', { key: 'load-plan', fresh: true });
  }
  function button(host, before, make) {
    var b = document.createElement('button'), say = document.createElement('p');
    b.type = 'button'; b.className = 'qt-mini tool-plan'; b.textContent = 'Add to the load plan'; say.className = 'tool-say'; say.setAttribute('role', 'status');
    b.addEventListener('click', function () { toPlan(make(), say); });
    host.insertBefore(b, before); host.insertBefore(say, before);
  }
  function row(name, n, l, w, h, wt) { return { name: name.slice(0, 60), n: String(n), l: l ? Q.say(l) : '', w: w ? Q.say(w) : '', h: h ? Q.say(h) : '', wt: String(Math.round(wt)) }; }
  if (KEY === 'steel') {
    var LANE = ['#sl-from', '#sl-to'], kept = null; try { kept = JSON.parse(sessionStorage.getItem('efg-steel-lane')); } catch (e) { /* none */ }
    LANE.forEach(function (s, i) {      // kept as long as the list is: until this tab closes or he signs out
      if (Array.isArray(kept) && typeof kept[i] === 'string') $(s).value = kept[i].slice(0, 120);
      $(s).addEventListener('input', function () { try { sessionStorage.setItem('efg-steel-lane', JSON.stringify(LANE.map(val))); } catch (e) { /* no storage: they stay in the boxes */ } });
    });
    $('#sl-send a').textContent = 'Put this in a quote request';
    button($('#sl-send'), null, function () { return JSON.parse(sessionStorage.getItem('efg-steel-list') || '[]').map(function (a) { return row(Q.steelLine(a).replace(/^\d+ x /, '').replace(/, [\d,.]+ lb each$/, ''), a[1], a[2] || a[3], a[3], a[4], a[5]); }); });
  }
  if (KEY === 'how-many') {
    var go = $('#tf-go'), same = function () { if (go.textContent !== 'Put this in a quote request') go.textContent = 'Put this in a quote request'; };
    new MutationObserver(same).observe(go, { childList: true, characterData: true, subtree: true }); same();
  }
  if (KEY === 'machine') {
    new MutationObserver(function () {      // a machine was picked: offer the planner too, after the question about how it is built
      var c = $('.mz-card'), ask = $('.mz-ask', c); if (!ask || $('.tool-plan', c)) return;
      var a = $('.mz-btns a', ask); if (!a) return;
      button(ask, null, function () { var v = $$('.mz-n dd', c).map(text); return [{ name: text($('h3', c)).slice(0, 60), n: '1', l: v[0], w: v[1], h: v[2], wt: v[3].replace(/ lb$/, '') }]; });
    }).observe($('.mz-in'), { childList: true, subtree: true });
    fetch('assets/machine-sizes.json?v=4').then(function (r) { return r.json(); }).then(function (d) {
      var kinds = {}, out = $('#tool-machines'); d.machines.forEach(function (m) { (kinds[m.type] = kinds[m.type] || []).push(m); });
      Object.keys(kinds).forEach(function (k) {
        var x = document.createElement('details'), s = document.createElement('summary'), ul = document.createElement('ul'); x.className = 'tool-more'; s.textContent = k.charAt(0).toUpperCase() + k.slice(1) + ', ' + kinds[k].length; x.appendChild(s); x.appendChild(ul);
        kinds[k].forEach(function (m) { var li = document.createElement('li'), a = document.createElement('a'); a.href = '#m=' + m.id; a.textContent = m.make + ' ' + m.model; li.appendChild(a); ul.appendChild(li); });
        out.appendChild(x);
      });
    }).catch(function () { /* the box above still finds a machine, or says the list did not load */ });
  }
  if (KEY === 'load-plan') {
    $('#lp-go').textContent = 'Put this in a quote request';
    // once a shared plan is changed or left, the portal's address lets go of it too
    var had = /^#plan=/.test(location.hash), let_ = function () { if (had && !location.hash) { had = false; tell('mine'); } };
    ['input', 'click'].forEach(function (t) { document.addEventListener(t, function () { setTimeout(let_, 0); }); });
  }

  /* how tall it is */
  var last = 0;
  function size() {
    var h = Math.ceil(document.body.getBoundingClientRect().height), l = $('.cf-list');
    if (l) h = Math.max(h, Math.ceil(l.getBoundingClientRect().bottom + window.pageYOffset + 12));      // the cities under the last box are not cut off
    if (h && h !== last) { last = h; tell('height', { px: h }); }
  }
  if (window.ResizeObserver) new ResizeObserver(size).observe(document.body); else setInterval(size, 500);
  /* The frame is as tall as the tool, so only the page around it can scroll: a list that opens under the edge of the screen, or under the keyboard of a phone, is brought up. */
  var open_ = false;
  new MutationObserver(function () {
    var l = $('.cf-list'), p = window.parent, v, y; if (!l) { if (open_) { open_ = false; size(); } return; }
    open_ = true; size();
    try {
      v = p.visualViewport; y = window.frameElement.getBoundingClientRect().top;
      if (y + l.getBoundingClientRect().bottom > (v ? v.height + v.offsetTop : p.innerHeight)) p.scrollBy({ top: Math.max(0, y + l.previousElementSibling.getBoundingClientRect().top - 110), behavior: 'instant' });
    } catch (e) { /* the list is there, a little lower */ }
  }).observe(document.body, { childList: true, subtree: true });
  size(); tell('ready');
})();
