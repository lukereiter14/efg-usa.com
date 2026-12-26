// The open deck lane map. EFGLaneMap.draw(box, options) draws it into any element, with a button for each kind of freight over the map.
//   options.small    the short version for Home: a shorter list and a link to the full page
//   options.freight  what it shows first: all, steel, lumber, machinery, concrete, pipe
// The version with a state choice and a distance choice is in git before December 24, 2026 (commit 62514fb).
// draw() resolves to true when the map is up. With no data file it resolves to false and leaves the box hidden, so a page never shows an empty map.
// Figures: assets/lane-map-data.json, made by tools/make-lane-map.js from the federal Freight Analysis Framework. Thousands of tons by truck.
// tools/make-lane-map.js also loads this file, so the tables on the page and the map can't disagree.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.EFGLaneMap = make();
})(this, function () {
  'use strict';
  // The source sorts goods by two-digit SCTG code. These are the codes behind each choice.
  var FREIGHT = {
    all: { name: 'All these goods', say: 'all these goods', codes: ['10', '26', '31', '32', '33', '34'], page: 'industries.html', link: 'Freight by industry' },
    steel: { name: 'Steel and metals', say: 'steel and metals', codes: ['32', '33'], page: 'steel-metals-freight.html', link: 'How steel and metals ride' },
    lumber: { name: 'Lumber and wood', say: 'lumber and wood', codes: ['26'], page: 'lumber-freight.html', link: 'How lumber rides', note: 'The source counts lumber together with wood chips, pallets, doors, windows and other wood products, so this shows that whole group.' },
    machinery: { name: 'Machinery', say: 'machinery', codes: ['34'], page: 'machinery-freight.html', link: 'How machinery rides', note: 'The source counts machinery together with engines, pumps, valves, dishwashing machines and household refrigerators, so this shows that whole group.' },
    concrete: { name: 'Concrete and stone', say: 'concrete and stone products', codes: ['10', '31'], page: 'precast-freight.html', link: 'How precast concrete rides', note: 'The source counts precast and other concrete together with bulk cement, ready-mix, brick, glass, wallboard and lime, so this shows that whole group. Building stone is added in.' },
    pipe: { name: 'Pipe', say: 'pipe and other finished metal goods', codes: ['33'], page: 'pipe-tube-freight.html', link: 'How pipe and tube ride', note: 'The source counts metal pipe together with other finished metal goods, so this shows that whole group. These tons are also part of Steel and metals.' }
  };
  var ORDER = ['all', 'steel', 'lumber', 'machinery', 'concrete', 'pipe'];

  // "Longer lanes": 500 miles or more, straight between the two dots on the map. The outlines are the Census Albers picture at 1,300 units to the earth's radius of 3,959 miles.
  // Alaska and Hawaii sit in insets, but both are more than 500 miles from every other state.
  var LONG = 500, DRAWN = 60, DRAWN_LONG = 40;
  function longer(US) {
    return function (a, b) { return a !== b && ([a, b].some(function (c) { return c === 'AK' || c === 'HI'; }) || Math.hypot(US[a][1] - US[b][1], US[a][2] - US[b][2]) * 3959 / 1300 >= LONG); };
  }
  function model(data) {
    var S = data.states, n = S.length, memo = {};
    function grid(freight) {
      if (memo[freight]) return memo[freight];
      var g = new Array(n * n).fill(0);
      FREIGHT[freight].codes.forEach(function (c) { data.codes[c].forEach(function (v, i) { g[i] += v; }); });
      return (memo[freight] = g);
    }
    // a lane counts once it rounds to 1,000 tons
    function sort(rows) { return rows.filter(function (r) { return r.k >= .5; }).sort(function (a, b) { return b.k - a.k || (a.from + a.to < b.from + b.to ? -1 : 1); }); }
    return {
      states: S,
      // the busiest lanes between two different states
      top: function (freight, count, far) {
        var g = grid(freight), rows = [];
        for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (i !== j && (!far || far(S[i], S[j]))) rows.push({ from: S[i], to: S[j], k: g[i * n + j] });
        return sort(rows).slice(0, count);
      },
      // what the country map draws: the busiest lanes, and every state's own busiest lane out, busiest first
      drawn: function (freight, count, far) {
        var had = {}; return this.top(freight, n * n, far).filter(function (l, i) { var first = !had[l.from]; had[l.from] = 1; return i < count || first; });
      },
      // everything about one state: what leaves for other states, what arrives from them, what never leaves
      state: function (freight, code, far) {
        var g = grid(freight), s = S.indexOf(code), out = [], into = [], sum = function (by) { return FREIGHT[freight].codes.reduce(function (t, c) { return t + by[c][s]; }, 0); };
        for (var i = 0; i < n; i++) if (i !== s) { out.push({ from: code, to: S[i], k: g[s * n + i] }); into.push({ from: S[i], to: code, k: g[i * n + s] }); }
        var ok = function (l) { return !far || far(l.from, l.to); };
        return { out: sort(out.filter(ok)), into: sort(into.filter(ok)), leaves: sum(data.leaves), arrives: sum(data.arrives), stays: g[s * n + s] };
      }
    };
  }
  function tons(k) {
    if (k < .5) return 'under 1,000 tons';
    return k >= 999.5 ? (Math.round(k / 100) / 10).toLocaleString('en-US', { minimumFractionDigits: 1 }) + ' million tons' : Math.round(k) + ',000 tons';
  }
  // each edition is built on one survey year; its other past years are the source's estimates
  function survey(data) { return data.year === ({ 5: 2017, 6: 2022 })[parseInt(data.version, 10)]; }
  var api = { survey: survey, FREIGHT: FREIGHT, ORDER: ORDER, LONG: LONG, DRAWN: DRAWN, DRAWN_LONG: DRAWN_LONG, longer: longer, model: model, tons: tons };
  if (typeof document === 'undefined') return api;

  var NS = 'http://www.w3.org/2000/svg', files = {};
  var here = (document.currentScript && document.currentScript.src) || location.href;
  // the data carries the script's ?v=, so a new script never meets an old file from the browser's store
  function address(name) { var u = new URL(name, here); if (here !== location.href) u.search = new URL(here).search; return u; }
  function get(name) { return files[name] || (files[name] = fetch(address(name)).then(function (r) { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); })); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function sv(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }

  api.draw = function (box, options) {
    var o = options || {};
    return Promise.all([get('us-states.json'), get('lane-map-data.json')]).then(function (r) { build(box, o, r[0], r[1]); return true; }).catch(function () { box.hidden = true; return false; });
  };

  function build(box, o, US, data) {
    var M = model(data), freight = FREIGHT[o.freight] ? o.freight : 'all';
    var name = function (c) { return US[c][0]; };

    box.textContent = ''; box.hidden = false; box.classList.add('lm'); if (o.small) box.classList.add('lm-s');

    // the map
    var map = el('div', 'lm-map'), svg = sv('svg', { viewBox: '-6 0 978 612', role: 'img' }), land = sv('g', { 'class': 'lm-land' }), dots = sv('g', { 'class': 'lm-dots' }), arcs = sv('g', { 'class': 'lm-arcs' }), tags = sv('g', { 'class': 'lm-tags' });
    var shape = {};
    Object.keys(US).forEach(function (c) { dots.appendChild(sv('circle', { cx: US[c][1], cy: US[c][2], r: 2.6 })); shape[c] = sv('path', { d: US[c][3], 'data-s': c }); land.appendChild(shape[c]); });
    svg.appendChild(land); svg.appendChild(dots); svg.appendChild(arcs); svg.appendChild(tags); map.appendChild(svg); var cap = el('p', 'lm-cap'); map.appendChild(cap);

    // the lanes in words
    var side = el('div', 'lm-side'), words = el('div', 'lm-words'), links = el('div', 'lm-links'), src = el('p', 'lm-src'); side.appendChild(words);
    src.textContent = 'Tons moved by truck, ' + data.year + (api.survey(data) ? ' survey. ' : ' estimate. ') + data.source + ', version ' + data.version + '. The trailer is not recorded. Not a count of our loads.';
    box.appendChild(map); box.appendChild(side); box.appendChild(links); box.appendChild(src);

    // one button for each kind of freight; the small version has none
    var pick = el('div', 'lm-pick'), PICK = { all: 'All', steel: 'Steel', lumber: 'Lumber', machinery: 'Machinery', concrete: 'Concrete', pipe: 'Pipe' };
    if (!o.small) {
      pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Show the lanes for');
      ORDER.forEach(function (k) { var b = el('button', '', PICK[k]); b.type = 'button'; b.setAttribute('aria-pressed', k === freight); b.addEventListener('click', function () { if (k === freight) return; freight = k; [].forEach.call(pick.children, function (x) { x.setAttribute('aria-pressed', x === b); }); show(); run(); }); pick.appendChild(b); });
      box.insertBefore(pick, map);
    }

    var lines = [], rank = [], lit = -1, runs = 0;
    // one lane at a time: its row and its line light together
    function light(i) {
      [].forEach.call(words.querySelectorAll('li'), function (li, k) { li.classList.toggle('on', k === i); });
      lines.forEach(function (g, k) { g.classList.toggle('on', k === i); });
      svg.classList.toggle('one', i > -1); if (i > -1) svg.classList.remove('run'); if (i > -1) arcs.appendChild(lines[i]); lit = i;
    }
    function line(l, kind, most, i) {
      var a = US[l.from], b = US[l.to], x = b[1] - a[1], y = b[2] - a[2], len = Math.hypot(x, y) || 1, bend = Math.min(90, 10 + len * .2), rest = / rest/.test(kind);
      var mx = (a[1] + b[1]) / 2 - y / len * bend, my = (a[2] + b[2]) / 2 + x / len * bend, w = rest ? .9 + 5 * Math.sqrt(l.k / most) : 2 + 6 * Math.sqrt(l.k / most);
      // stop short of the middle of the state, so the arrow point lands on it
      var tx = b[1] - mx, ty = b[2] - my, t = Math.hypot(tx, ty) || 1, head = Math.min(rest ? 5 + w * 1.4 : 7 + w * 1.5, len * .5), ex = b[1] - tx / t * head, ey = b[2] - ty / t * head, nx = -ty / t, ny = tx / t, h = head * .55;
      var d = 'M' + a[1] + ' ' + a[2] + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      var g = sv('g', { 'class': 'lm-arc ' + kind, style: '--i:' + i + (rest ? ';--b:' + (.34 + .5 * Math.sqrt(l.k / most)).toFixed(2) : '') });
      g.appendChild(sv('path', { 'class': 'l', d: d, pathLength: 1, 'stroke-width': w.toFixed(1) }));
      if (!rest) g.appendChild(sv('path', { 'class': 'p', d: d, pathLength: 1, 'stroke-width': Math.max(2, w * .45).toFixed(1) }));
      g.appendChild(sv('path', { 'class': 'h', d: 'M' + b[1] + ' ' + b[2] + 'L' + (ex + nx * h).toFixed(1) + ' ' + (ey + ny * h).toFixed(1) + 'L' + (ex - nx * h).toFixed(1) + ' ' + (ey - ny * h).toFixed(1) + 'z' }));
      if (!rest) g.appendChild(sv('circle', { cx: a[1], cy: a[2], r: (2 + w * .5).toFixed(1) }));
      return g;
    }
    function list(rows, title, most) {
      var w = el('div', 'lm-list'); w.appendChild(el('h3', '', title));
      var ol = el('ol');
      rows.forEach(function (l, i) {
        var li = el('li'); li.appendChild(el('span', 'n', name(l.from) + ' to ' + name(l.to))); li.appendChild(document.createTextNode(' ')); li.appendChild(el('span', 't', tons(l.k)));
        var bar = el('i'); bar.style.setProperty('--w', l.k / most); li.appendChild(bar);
        // a mouse over a row lights its line on the map; a finger taps it on and off
        li.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') light(i); }); li.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') light(-1); });
        li.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') light(lit === i ? -1 : i); });
        ol.appendChild(li);
      });
      w.appendChild(ol); return w;
    }
    // postal codes on the states a lit lane touches, busiest first, dropped where two would sit on each other
    function label() {
      tags.textContent = ''; var wide = svg.getBoundingClientRect().width || 978, z = 978 / wide, size = (wide < 560 ? 11 : wide < 1000 ? 13 : 16) * z, put = [], seen = {};
      lines.reduce(function (a, g) { return a.concat(g.ends); }, []).concat(wide < 700 ? rank.slice(0, 14) : rank).forEach(function (c) {
        if (seen[c]) return; seen[c] = 1;
        var p = { x: US[c][1], y: US[c][2] - size * .95 }, w = size * 1.7, h = size * 1.15;
        if (put.some(function (k) { return Math.abs(k.x - p.x) < w && Math.abs(k.y - p.y) < h; })) return;
        put.push(p); var t = sv('text', { x: p.x, y: p.y, 'font-size': size.toFixed(1), 'stroke-width': (size * .3).toFixed(1) }); t.textContent = c; t.setAttribute('class', lines.some(function (g) { return g.ends.indexOf(c) > -1; }) ? '' : 'q'); tags.appendChild(t);
      });
    }
    function show() {
      light(-1); lines = []; arcs.textContent = words.textContent = links.textContent = '';
      var F = FREIGHT[freight], all = M.drawn(freight, DRAWN), rows = all.slice(0, o.small ? 5 : 8), most = rows.length ? rows[0].k : 1;
      rows.forEach(function (l, i) { var g = line(l, 'go', most, i); g.ends = [l.from, l.to]; lines.push(g); });
      words.appendChild(el('h2', '', 'Busiest lanes between states')); words.appendChild(list(rows, o.home && freight === 'all' ? 'Steel, lumber, machinery and concrete' : F.name, most));
      if (F.note) words.appendChild(el('p', 'lm-note', F.note));
      // the biggest lane goes on last, so it sits on top
      var more = all.slice(rows.length).reverse(); more.forEach(function (l, i) { arcs.appendChild(line(l, 'go rest', most, (more.length - i) * .3)); });
      lines.slice().reverse().forEach(function (g) { arcs.appendChild(g); });
      cap.textContent = 'Lines: the ' + DRAWN + ' busiest lanes between states, plus each state\u2019s own busiest lane out, ' + all.length + ' in all. The brightest ' + rows.length + ' are in the list. Thicker means more tons. A lighter state sends more tons to other states. Lanes that round to less than 1,000 tons are not drawn.';
      // the more a state sends to other states, the lighter it is
      var sends = {}, peak = 1; M.states.forEach(function (c) { sends[c] = M.state(freight, c).leaves; peak = Math.max(peak, sends[c]); });
      rank = M.states.slice().sort(function (a, b) { return sends[b] - sends[a]; });
      Object.keys(shape).forEach(function (c) { shape[c].style.fill = 'color-mix(in srgb,#76899A ' + Math.round(100 * Math.sqrt(sends[c] / peak)) + '%,#2B3238)'; });
      label();
      (o.home ? (freight === 'all' ? [] : [[F.page, F.link]]).concat([['open-deck-lanes.html', 'See every state']]) : [[F.page, F.link]]).concat(o.small ? [['open-deck-lanes.html', 'Every state on the full map page']] : []).forEach(function (x) { var a = el('a', '', x[1]); a.href = x[0]; links.appendChild(a); });
      svg.setAttribute('aria-label', 'Map. Busiest lanes between states, ' + F.say + '. The same lanes are listed in words beside it.');
    }
    // one draw-in, the first time the map is on the screen and each time other freight is picked
    function run() { var me = ++runs; svg.classList.add('run'); setTimeout(function () { if (me === runs) svg.classList.remove('run'); }, 4900); }
    show();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e, w) { if (e.some(function (x) { return x.isIntersecting; })) { w.disconnect(); run(); } }, { threshold: .3 }).observe(map);
    var last = 0; if ('ResizeObserver' in window) new ResizeObserver(function () { var w = Math.round(map.clientWidth); if (w !== last) { last = w; label(); } }).observe(map);
  }

  // any <div data-lane-map> on a page draws itself when it comes near the screen: data-lane-map="small" or "full"
  function auto() {
    document.querySelectorAll('[data-lane-map]').forEach(function (b) {
      var full = b.getAttribute('data-lane-map') !== 'small', go = function () { api.draw(b, { small: !full, home: b.hasAttribute('data-home'), freight: b.getAttribute('data-freight') }).then(function (ok) { if (full) document.documentElement.classList.toggle('lm-none', !ok); }); };
      if (full || !('IntersectionObserver' in window)) return go();
      // a hidden box has no place on the screen, so its section is watched
      new IntersectionObserver(function (e, w) { if (e.some(function (x) { return x.isIntersecting; })) { w.disconnect(); go(); } }, { rootMargin: '600px 0px' }).observe(b.parentElement);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
  return api;
});
