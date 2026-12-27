/* Tools in the portal: the list, and the frame one tool opens in. Used by portal.js (signed in) and portal-sample.js (the demo).
 * Each tool is its own small page, portal-tool-<key>.html, loaded only when somebody opens it. The sums stay in the site's own script files (load-plan.js and the rest); nothing is counted here.
 * A tool page may not send anything (its own content policy says so). It can only hand its numbers to this file, and the portal puts them in the quote request, where a person presses Send.
 * This file talks to no server. What somebody types in a tool stays on their device; it is kept apart by person and by company, and wiped on sign out. */
(function () {
  'use strict';
  var RUSH = '#/quote/rush';
  // parts: tools that belong together open side by side, as tabs. own: the tool has its own print button
  var GROUPS = [
    { name: 'Plan', items: [
      { key: 'load-plan', name: 'Plan a load', line: 'Type the pieces. See which trailer they fit, with a drawing to print.', parts: [['load-plan', 'Plan the load'], ['how-many', 'How many fit'], ['steel', 'Steel weights'], ['machine', 'Machine sizes']] },
      { key: 'project', name: 'Count the trucks for a project', line: 'List what ships and what the site can take. Get a likely truck count.' },
      { key: 'crane-day', name: 'Time trucks around a crane', line: 'An arrival time for each truck and a site sheet for the drivers.' }
    ] },
    { name: 'Check', items: [
      { key: 'states', name: 'Permit and oversize center', line: 'See which states are likely to need a permit or an escort.' },
      { key: 'bridge', name: 'Check axle weight with the bridge formula', line: 'Axles and the distance between them in, pounds out.' },
      { key: 'tiedowns', name: 'Check how many tiedowns it takes', line: 'By length and by weight, for one piece.' },
      { key: 'metric', name: 'Turn metric sizes into US trailers', line: 'Millimeters and kilograms in, trailer out.' }
    ] },
    { name: 'Get ready', items: [
      { key: 'load-ready', name: 'Get a load ready for pickup', line: 'A list to tick before the truck comes.', parts: [['load-ready', 'Any load'], ['checklists', 'Steel and precast']] },
      { key: 'branch', name: 'Move machines between branches', line: 'Which machines, which yards, and who hands them over.' }
    ] }
  ];
  var OWNPRINT = ['load-plan', 'crane-day', 'load-ready', 'checklists'];
  var CARRY = { commodity: 160, pieces: 12, length_ft: 24, width_ft: 24, height_ft: 24, weight_lb: 24, pickup_city: 120, delivery_city: 120, pickup_date: 10, trailer: 40, description: 4000, stops: 6000 };
  var WAIT = 12000;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function find(key) {
    var hit = null;
    GROUPS.forEach(function (g) { g.items.forEach(function (t) { if (t.key === key || (t.parts || []).some(function (p) { return p[0] === key; })) hit = t; }); });
    return hit;
  }

  /* ---- what stays on the device */
  var LOCAL = ['efg-load-plan', 'efg-crane-day', 'efg-shutdown-plan', 'efg-project-draft', 'efg-load-ready', 'efg-machine-draft', 'efg-machine-linked'], TAB = ['efg-steel-list', 'efg-steel-lane', 'efg-load', 'efg-machine', 'efg-industry'];
  var OWNER = 'efg-tools-owner', SHELF = 'efg-tools-kept:', HELD = 'efg-tools-held';
  function safe(f) { try { return f(); } catch (e) { return null; } }      // no storage: the tools still work, they just forget
  function pack() {
    var o = { l: {}, s: {} };
    LOCAL.forEach(function (k) { var v = localStorage.getItem(k); if (v !== null) o.l[k] = v; });
    TAB.forEach(function (k) { var v = sessionStorage.getItem(k); if (v !== null) o.s[k] = v; });
    return JSON.stringify(o);
  }
  function clear() { LOCAL.forEach(function (k) { localStorage.removeItem(k); }); TAB.forEach(function (k) { sessionStorage.removeItem(k); }); }
  function unpack(text) {
    clear(); var o = safe(function () { return JSON.parse(text); }) || {};
    LOCAL.forEach(function (k) { if (o.l && typeof o.l[k] === 'string') localStorage.setItem(k, o.l[k]); });
    TAB.forEach(function (k) { if (o.s && typeof o.s[k] === 'string') sessionStorage.setItem(k, o.s[k]); });
  }
  function shelves() { return Object.keys(localStorage).filter(function (k) { return k.indexOf(SHELF) === 0; }); }
  function wipe() { safe(function () { clear(); shelves().forEach(function (k) { localStorage.removeItem(k); }); localStorage.removeItem(OWNER); localStorage.removeItem(HELD); }); }
  // whose numbers these are: another person starts clean, another company of the same person gets its own
  function owner(uid, co) {
    uid = String(uid || ''); co = String(co || '');
    safe(function () {
      back();
      var was = safe(function () { return JSON.parse(localStorage.getItem(OWNER)); });
      if (was && was.uid !== uid) { wipe(); was = null; }
      if (was && was.co !== co) {
        localStorage.setItem(SHELF + was.co, pack());
        unpack(localStorage.getItem(SHELF + co)); localStorage.removeItem(SHELF + co);
      }
      localStorage.setItem(OWNER, JSON.stringify({ uid: uid, co: co }));
    });
  }
  // the demo: what is really on this device is set aside while it is open, and comes back after
  function aside() { safe(function () { if (localStorage.getItem(HELD) === null) localStorage.setItem(HELD, pack()); clear(); }); }
  function back() { safe(function () { var h = localStorage.getItem(HELD); if (h !== null) { unpack(h); localStorage.removeItem(HELD); } }); }

  /* ---- numbers handed over by a tool: only these fields, only text, never longer than the box they go in */
  // notes longer than their box stop at the end of a line, and the first line says how much is missing
  function fit(v, most) {
    if (v.length <= most) return v;
    var all = v.split('\n'), kept = [], room = most - 160;
    while (all.length && all[0].length + 1 <= room) { room -= all[0].length + 1; kept.push(all.shift()); }
    if (!kept.length) { kept.push(all[0].slice(0, room)); all[0] = all[0].slice(room); }
    var n = all.filter(function (l) { return l.trim(); }).length;
    return 'The last ' + (n === 1 ? 'line of this plan does' : n + ' lines of this plan do') + ' not fit in this box. Print the plan and email it to us with this request.\n\n' + kept.join('\n').trim();
  }
  function clean(d) {
    var out = {}, any = false;
    Object.keys(CARRY).forEach(function (k) {
      var v = d && typeof d[k] === 'string' ? d[k].replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim() : '';
      if (k !== 'description') v = v.replace(/\s+/g, ' ');
      if (k === 'pickup_date' && !/^\d{4}-\d\d-\d\d$/.test(v)) v = '';
      if (k === 'stops' && v.length > CARRY.stops) v = '';      // a list that is cut is no list. The form checks what is in it
      if (v) { out[k] = k === 'description' ? fit(v, CARRY[k]) : v.slice(0, CARRY[k]); any = true; }
    });
    return any ? out : null;
  }

  function make(o) {      // o.sample: the sample portal, where nobody signs in. o.view: where the portal draws. o.mount(node or html, name). o.carry(fields, tool). o.title(name)
    var view = o.view, host = document.createElement('div'), frame = null, now = '', timer = 0;
    host.className = 'pt-toolhost'; host.hidden = true; view.parentNode.insertBefore(host, view.nextSibling);

    function list() {
      host.hidden = true;
      o.mount('<div class="pt-card pt-wide pt-tools"><a class="more pt-back" href="#/quotes/new">Get a quote</a><h2 data-focus tabindex="-1">What do you need to do?</h2><p class="pt-lede">Print what you work out, or put it in a quote request with the details filled in. Nothing is sent until you send it there.</p>' +
        GROUPS.map(function (g) { return '<h3>' + g.name + '</h3><ul class="pt-tl">' + g.items.map(function (t) { return '<li><a class="pt-tool" href="#/tools/' + t.key + '"><b>' + esc(t.name) + '</b><span>' + esc(t.line) + '</span></a></li>'; }).join('') + '</ul>'; }).join('') + '</div>', 'tools', 'Tools');
    }
    function drop() { clearTimeout(timer); if (frame) { frame.remove(); frame = null; } now = ''; host.textContent = ''; }
    function close() { drop(); host.hidden = true; }
    function status(html) { var s = host.querySelector('.pt-toolwait'); s.innerHTML = html; s.hidden = !html; }
    function open(key, plan) {
      var t = find(key), name = t && t.parts ? t.parts.filter(function (p) { return p[0] === key; })[0][1] : t && t.name;
      if (!t) { list(); return; }
      var print = OWNPRINT.indexOf(key) < 0;
      o.mount('<div class="pt-card pt-wide pt-toolhd"><p class="pt-toolback"><a href="#/tools">All tools</a></p><div class="pt-toolrow"><h2 data-focus tabindex="-1">' + esc(t.name) + '</h2>' + (print ? '<button class="btn line pt-toolprint" type="button">Print</button>' : '') + '</div>' +
        (t.parts ? '<nav class="pt-parts" aria-label="Parts of this tool">' + t.parts.map(function (p) { return '<a href="#/tools/' + p[0] + '"' + (p[0] === key ? ' aria-current="page"' : '') + '>' + esc(p[1]) + '</a>'; }).join('') + '</nav>' : '') + '</div>', 'tool', t.name);
      host.hidden = false;
      if (print) view.querySelector('.pt-toolprint').addEventListener('click', function () { if (frame && frame.contentWindow) frame.contentWindow.print(); });
      if (now === key && frame && !plan) return;      // still here from before: what was typed is as it was left
      start(key, name, plan);
    }
    function start(key, name, plan) {
      drop(); now = key;
      host.innerHTML = '<p class="pt-toolwait" role="status">Opening\u2026</p>';
      var f = frame = document.createElement('iframe');
      f.className = 'pt-toolframe'; if (o.sample) f.name = 'efg-sample'; f.title = name; f.setAttribute('data-wait', '');
      f.src = 'portal-tool-' + key + '.html' + (plan ? '#' + plan : '');
      host.appendChild(f);
      timer = setTimeout(function () {
        if (f !== frame) return;
        f.remove(); frame = null; now = '';
        status('This tool did not open. Check your connection. <button class="btn line" type="button">Try again</button>');
        host.querySelector('button').addEventListener('click', function () { start(key, name, plan); });
      }, WAIT);
    }
    window.addEventListener('message', function (e) {
      if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;      // only the tool that is open, only from this site
      var d = e.data; if (!d || d.efgTool !== now) return;
      if (d.do === 'ready') { clearTimeout(timer); status(''); frame.removeAttribute('data-wait'); }
      else if (d.do === 'height') { if (d.px > 0 && d.px < 60000 && !host.hidden) frame.style.height = Math.ceil(d.px) + 'px'; }
      else if (d.do === 'open') { if (find(d.key)) { if (d.fresh) { var k = now; if (k !== d.key) drop(); } location.hash = '#/tools/' + d.key; } }
      else if (d.do === 'rush') location.hash = RUSH;
      else if (d.do === 'mine') { if (/^#\/tools\/[\w-]+\/plan=/.test(location.hash)) safe(function () { history.replaceState(null, '', location.pathname + location.search + '#/tools/' + now); }); }
      else if (d.do === 'carry') o.carry(clean(d.fields), { key: now, name: find(now).name });
    });
    return {
      list: list, open: open, close: close,
      hide: function () { host.hidden = true; },      // another screen is up; the tool keeps what was typed
      // '#/tools', '#/tools/<key>' or '#/tools/<key>/plan=...'
      route: function (hash) { var m = /^#\/tools\/([a-z-]+)(?:\/(plan=[\w.~=-]{1,20000}))?$/.exec(hash); if (m) open(m[1], m[1] === 'load-plan' ? m[2] : ''); else list(); }
    };
  }
  /* One tool inside another screen, under the box that asked for it (the quote request). It has its own frame and its own ears, so the tools screen is not touched.
   * o.carry(fields): its numbers.  o.close(): the person closes it. */
  function place(host, key, o) {
    var t = find(key), f = document.createElement('iframe'), head = document.createElement('div'), timer; if (!t) return { close: function () {} };
    head.className = 'pt-inhd'; head.innerHTML = '<b>' + esc(t.name) + '</b><button class="pt-linkbtn" type="button">Close</button>'; head.querySelector('button').addEventListener('click', o.close);
    f.className = 'pt-toolframe'; if (o.sample) f.name = 'efg-sample'; f.title = t.name; f.setAttribute('data-wait', ''); f.src = 'portal-tool-' + key + '.html'; host.appendChild(head); host.appendChild(f);
    timer = setTimeout(function () { f.remove(); head.insertAdjacentHTML('afterend', '<p class="pt-none">This tool did not open. You can send the request without it.</p>'); }, WAIT);
    function hear(e) {
      if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data || e.data.efgTool !== key) return; var d = e.data;
      if (d.do === 'ready') { clearTimeout(timer); f.removeAttribute('data-wait'); } else if (d.do === 'height') { if (d.px > 0 && d.px < 60000) f.style.height = Math.ceil(d.px) + 'px'; } else if (d.do === 'open') { if (find(d.key)) location.hash = '#/tools/' + d.key; } else if (d.do === 'carry') o.carry(clean(d.fields));
    }
    window.addEventListener('message', hear);
    return { close: function () { clearTimeout(timer); window.removeEventListener('message', hear); f.remove(); } };
  }
  window.EFGTools = { make: make, place: place, clean: clean, owner: owner, wipe: wipe, aside: aside, back: back, groups: GROUPS, rush: RUSH };
})();
