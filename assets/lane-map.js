// The open deck lane map. EFGLaneMap.draw(box, options) draws it into any element.
//   options.small    the short version for Home: a shorter list and a link to the full page
//   options.freight  what it opens on: all, steel, lumber, machinery, concrete, pipe
//   options.longer  true opens on lanes of 500 miles or more
//   options.url      keep the choice in the page address (the full page only)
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
    all: { name: 'All these goods', say: 'all these goods', codes: ['10', '26', '31', '32', '33', '34'], page: 'for-your-freight.html', link: 'Find your freight' },
    steel: { name: 'Steel and metals', say: 'steel and metals', codes: ['32', '33'], page: 'steel-metals-freight.html', link: 'How steel and metals ride' },
    lumber: { name: 'Lumber and wood', say: 'lumber and wood', codes: ['26'], page: 'lumber-freight.html', link: 'How lumber rides', note: 'The source counts lumber together with wood chips, pallets, doors, windows and other wood products, so this shows that whole group.' },
    machinery: { name: 'Machinery', say: 'machinery', codes: ['34'], page: 'machinery-freight.html', link: 'How machinery rides', note: 'The source counts machinery together with engines, pumps, valves, dishwashing machines and household refrigerators, so this shows that whole group.' },
    concrete: { name: 'Concrete and stone', say: 'concrete and stone products', codes: ['10', '31'], page: 'precast-freight.html', link: 'How precast concrete rides', note: 'The source counts precast and other concrete together with bulk cement, ready-mix, brick, glass, wallboard and lime, so this shows that whole group. Building stone is added in.' },
    pipe: { name: 'Pipe', say: 'pipe and other finished metal goods', codes: ['33'], page: 'pipe-tube-freight.html', link: 'How pipe and tube ride', note: 'The source counts metal pipe together with other finished metal goods, so this shows that whole group. These tons are also part of Steel and metals.' }
  };
  var ORDER = ['all', 'steel', 'lumber', 'machinery', 'concrete', 'pipe'];
  // states with their own size and weight page
  var LIMITS = 'AL AR DE FL KY LA MI MO NY OH OK OR TN TX WA WV WI'.split(' ');

  // "Longer lanes": 500 miles or more, straight between the two dots on the map. The outlines are the Census Albers picture at 1,300 units to the earth's radius of 3,959 miles.
  // Alaska and Hawaii sit in insets, but both are more than 500 miles from every other state.
  var LONG = 500, DRAWN = 60, DRAWN_LONG = 40, DRAWN_STATE = 12;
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
  var api = { survey: survey, FREIGHT: FREIGHT, ORDER: ORDER, LIMITS: LIMITS, LONG: LONG, DRAWN: DRAWN, DRAWN_LONG: DRAWN_LONG, DRAWN_STATE: DRAWN_STATE, longer: longer, model: model, tons: tons };
  if (typeof document === 'undefined') return api;

  var NS = 'http://www.w3.org/2000/svg', serial = 0, files = {};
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
    var M = model(data), id = 'lm' + (++serial), now = { freight: FREIGHT[o.freight] ? o.freight : 'all', state: US[o.state] ? o.state : '', far: !!o.longer }, FAR = longer(US);
    if (o.url) { var q = new URLSearchParams(location.search), f = q.get('freight'), s = (q.get('state') || '').toUpperCase(); if (ORDER.indexOf(f) > -1) now.freight = f; if (US[s]) now.state = s; if (q.get('lanes') === 'longer') now.far = true; }
    var name = function (c) { return US[c][0]; };

    box.textContent = ''; box.hidden = false; box.classList.add('lm'); if (o.small) box.classList.add('lm-s');

    // what you ship
    var pick = el('fieldset', 'lm-pick'); pick.appendChild(el('legend', '', 'What you ship'));
    var row = el('div', 'lm-chips'); pick.appendChild(row);
    ORDER.forEach(function (k) {
      var l = el('label', 'lm-chip'), i = el('input'); i.type = 'radio'; i.name = id; i.value = k; i.checked = k === now.freight;
      i.addEventListener('change', function () { now.freight = k; show(); });
      l.appendChild(i); l.appendChild(el('span', '', FREIGHT[k].name)); row.appendChild(l);
    });

    // the map
    var map = el('div', 'lm-map'), svg = sv('svg', { viewBox: '-6 0 978 612', role: 'img' }), land = sv('g', { 'class': 'lm-land' }), dots = sv('g', { 'class': 'lm-dots' }), arcs = sv('g', { 'class': 'lm-arcs' }), tags = sv('g', { 'class': 'lm-tags' });
    var shape = {};
    Object.keys(US).forEach(function (c) { dots.appendChild(sv('circle', { cx: US[c][1], cy: US[c][2], r: 2.6 })); shape[c] = sv('path', { d: US[c][3], 'data-s': c }); land.appendChild(shape[c]); });
    svg.appendChild(land); svg.appendChild(dots); svg.appendChild(arcs); svg.appendChild(tags); map.appendChild(svg); var cap = el('p', 'lm-cap'); map.appendChild(cap);

    // your state, and the lanes in words
    var side = el('div', 'lm-side'), lab = el('label', 'lm-lab', 'Your state'), sel = el('select'); sel.id = id + '-s'; lab.htmlFor = sel.id;
    sel.appendChild(new Option('Whole country', ''));
    Object.keys(US).sort(function (a, b) { return name(a) < name(b) ? -1 : 1; }).forEach(function (c) { sel.appendChild(new Option(name(c), c)); });
    sel.addEventListener('change', function () { now.state = sel.value; show(); });
    var words = el('div', 'lm-words'), live = el('p', 'lm-vh'), links = el('div', 'lm-links'), src = el('p', 'lm-src'); live.setAttribute('role', 'status');
    var where = el('div', 'lm-where'); where.appendChild(lab); where.appendChild(sel); side.appendChild(words); side.appendChild(live); 
    // how far: every distance, or the longer lanes. The small one leaves this to the full page.
    var far = el('fieldset', 'lm-pick lm-far'), fr = el('div', 'lm-chips'); far.appendChild(el('legend', '', 'How far')); far.appendChild(fr);
    [['any', 'All lanes'], ['longer', 'Longer lanes']].forEach(function (k) {
      var l = el('label', 'lm-chip'), i = el('input'); i.type = 'radio'; i.name = id + '-f'; i.value = k[0]; i.checked = (k[0] === 'longer') === now.far;
      i.addEventListener('change', function () { now.far = k[0] === 'longer'; show(); });
      l.appendChild(i); l.appendChild(el('span', '', k[1])); fr.appendChild(l);
    });
    src.textContent = 'Tons moved by truck, ' + data.year + (api.survey(data) ? ' survey. ' : ' estimate. ') + data.source + ', version ' + data.version + '. The trailer is not recorded. Not a count of our loads.';
    var top = el('div', 'lm-top'); top.appendChild(pick); top.appendChild(where); box.appendChild(top); if (!o.small) box.appendChild(far); box.appendChild(map); box.appendChild(side); box.appendChild(links); box.appendChild(src);

    // a tap goes to the state under it. A small state takes it only when its dot is within a finger's slip and nearer than the dot of the state under the finger. On water the nearest dot in reach takes it: a tap between two islands of Hawaii still counts
    function at(e) {
      var b = svg.getBoundingClientRect(), z = b.width / 978, under = (e.target.getAttribute && e.target.getAttribute('data-s')) || '', best = under;
      var away = function (c) { return Math.hypot(b.left + (US[c][1] + 6) * z - e.clientX, b.top + US[c][2] * z - e.clientY); }, d = !under ? 9 : e.pointerType === 'mouse' ? 0 : Math.min(9, away(under));
      (under ? ['RI', 'DE', 'DC', 'CT', 'NJ', 'MD', 'MA', 'NH', 'VT'] : Object.keys(US)).forEach(function (c) { var h = away(c); if (h < d) { d = h; best = c; } });
      return best;
    }
    svg.addEventListener('click', function (e) { var c = at(e); if (!c) return; now.state = c === now.state ? '' : c; show(); });
    land.addEventListener('pointerover', function (e) { var c = e.target.getAttribute('data-s'); if (c) svg.setAttribute('data-over', c); });

    var lines = [], rank = [];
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
    function list(rows, kind, title, total, most, begin) {
      var w = el('div', 'lm-list ' + kind); w.appendChild(el('h3', '', title));
      if (total) w.appendChild(el('p', 'lm-tot', total));
      if (!rows.length) { w.appendChild(el('p', '', 'The source shows no lane of 1,000 tons or more.')); return w; }
      var ol = el('ol');
      rows.forEach(function (l, i) {
        var li = el('li'), b = el('button'), t = el('span', 'n'), to = now.state ? (l.from === now.state ? l.to : l.from) : l.from; b.type = 'button';
        t.textContent = now.state ? name(to) : name(l.from) + ' to ' + name(l.to);
        b.appendChild(t); b.appendChild(el('span', 't', tons(l.k))); var bar = el('i'); bar.style.setProperty('--w', l.k / most); b.appendChild(bar);
        b.appendChild(el('span', 'lm-vh', '. Show ' + name(to)));
        var g = lines[begin + i], on = function () { svg.classList.add('one'); g.classList.add('on'); arcs.appendChild(g); }, off = function () { svg.classList.remove('one'); g.classList.remove('on'); };
        b.addEventListener('pointerenter', on); b.addEventListener('focus', on); b.addEventListener('pointerleave', off); b.addEventListener('blur', off);
        b.addEventListener('click', function () { now.state = to; show(); sel.focus({ preventScroll: true }); });
        li.appendChild(b); ol.appendChild(li);
      });
      w.appendChild(ol); return w;
    }
    // postal codes on the states a lit lane touches, busiest first, dropped where two would sit on each other
    function label() {
      tags.textContent = ''; var wide = svg.getBoundingClientRect().width || 978, z = 978 / wide, size = (wide < 560 ? 11 : wide < 1000 ? 13 : 16) * z, put = [], seen = {};
      (now.state ? [now.state] : []).concat(lines.reduce(function (a, g) { return a.concat(g.ends); }, [])).concat(now.state ? [] : wide < 700 ? rank.slice(0, 14) : rank).forEach(function (c) {
        if (seen[c]) return; seen[c] = 1;
        var p = { x: US[c][1], y: US[c][2] - size * .95 }, w = size * 1.7, h = size * 1.15;
        if (put.some(function (k) { return Math.abs(k.x - p.x) < w && Math.abs(k.y - p.y) < h; })) return;
        put.push(p); var t = sv('text', { x: p.x, y: p.y, 'font-size': size.toFixed(1), 'stroke-width': (size * .3).toFixed(1) }); t.textContent = c; t.setAttribute('class', c === now.state ? 'me' : lines.some(function (g) { return g.ends.indexOf(c) > -1; }) ? '' : 'q'); tags.appendChild(t);
      });
    }
    function show() {
      var F = FREIGHT[now.freight], few = o.small ? 3 : 5, rows, most, title, more = [], far = now.far ? FAR : null, span = now.far ? ' of ' + LONG + ' miles or more' : '';
      arcs.textContent = ''; words.textContent = ''; links.textContent = ''; lines = []; svg.classList.remove('one');
      sel.value = now.state;
      if (now.state) {
        var v = M.state(now.freight, now.state, far), out = v.out.slice(0, few), into = v.into.slice(0, few); most = Math.max(out.length ? out[0].k : 0, into.length ? into[0].k : 0) || 1;
        rows = out.concat(into); title = name(now.state) + ', ' + F.say + (far ? ', lanes' + span : '');
        more = v.out.slice(few, DRAWN_STATE).map(function (l) { return [l, 'go rest']; }).concat(v.into.slice(few, DRAWN_STATE).map(function (l) { return [l, 'come rest']; }));
        rows.forEach(function (l, i) { lines.push(line(l, i < out.length ? 'go' : 'come', most, i)); });
        words.appendChild(el('h2', '', name(now.state)));
        if (far) words.appendChild(el('p', 'lm-tot', 'Lanes' + span + '.'));
        words.appendChild(list(out, 'go', 'Leaves for', tons(v.leaves) + ' to all other states', most, 0));
        words.appendChild(list(into, 'come', 'Arrives from', tons(v.arrives) + ' from all other states', most, out.length));
        words.appendChild(el('p', 'lm-stay', 'Stays inside ' + name(now.state) + ': ' + tons(v.stays) + '.'));
      } else {
        var all = M.drawn(now.freight, far ? DRAWN_LONG : DRAWN, far), head = far ? 'Busiest longer lanes' : 'Busiest lanes between states'; rows = all.slice(0, o.small ? 5 : 8); most = rows.length ? rows[0].k : 1; title = 'Busiest lanes between states' + span + ', ' + F.say;
        more = all.slice(rows.length).map(function (l) { return [l, 'go rest']; });
        rows.forEach(function (l, i) { lines.push(line(l, 'go', most, i)); });
        words.appendChild(el('h2', '', head));
        words.appendChild(list(rows, 'go', F.name, '', most, 0));
      }
      if (F.note) words.appendChild(el('p', 'lm-note', F.note));
      // the biggest lane goes on last, so it sits on top
      lines.forEach(function (g, i) { g.ends = [rows[i].from, rows[i].to]; }); more.sort(function (a, b) { return a[0].k - b[0].k; }).forEach(function (m, i) { arcs.appendChild(line(m[0], m[1], most, (more.length - i) * .3)); });
      lines.slice().reverse().forEach(function (g) { arcs.appendChild(g); });
      cap.textContent = caption(more.length + rows.length, rows.length);
      // the country: the more a state sends to other states, the lighter it is. One state: that state and the ones it trades with
      var sends = {}, peak = 1; if (!now.state) M.states.forEach(function (c) { sends[c] = M.state(now.freight, c).leaves; peak = Math.max(peak, sends[c]); });
      rank = M.states.slice().sort(function (a, b) { return sends[b] - sends[a]; });
      Object.keys(shape).forEach(function (c) {
        shape[c].style.fill = now.state ? '' : 'color-mix(in srgb,#76899A ' + Math.round(100 * Math.sqrt(sends[c] / peak)) + '%,#2B3238)';
        shape[c].setAttribute('class', c === now.state ? 'me' : now.state && rows.some(function (l) { return l.from === c || l.to === c; }) ? 'lit' : '');
      });
      label();
      var a = el('a', '', F.link); a.href = F.page; links.appendChild(a);
      if (o.small) { var m = el('a', '', 'Every state on the full map'); m.href = 'open-deck-lanes.html?freight=' + now.freight + (now.state ? '&state=' + now.state : ''); links.appendChild(m); }
      else if (now.state && LIMITS.indexOf(now.state) > -1) { var z = el('a', '', name(now.state) + ' size and weight limits'); z.href = 'size-weight-limits-' + name(now.state).toLowerCase().replace(/ /g, '-') + '.html'; links.appendChild(z); }
      svg.setAttribute('aria-label', 'Map. ' + title + '. The same lanes are listed in words beside it.');
      live.textContent = title + (rows.length ? '. ' + name(rows[0].from) + ' to ' + name(rows[0].to) + ', ' + tons(rows[0].k) + '.' : '. No lanes of 1,000 tons or more.');
      if (o.url) history.replaceState(null, '', url());
    }
    // says exactly which lanes are drawn
    function caption(n, listed) {
      var t, far = now.far, miles = far ? ' of ' + LONG + ' miles or more' : '';
      if (now.state) t = 'Lines: up to ' + DRAWN_STATE + ' of the busiest lanes' + miles + ' out of ' + name(now.state) + ' and up to ' + DRAWN_STATE + ' in, ' + n + ' in all. The brightest are in the list. Thicker means more tons.';
      else t = 'Lines: the ' + (far ? DRAWN_LONG : DRAWN) + ' busiest lanes between states' + miles + ', plus each state\u2019s own busiest lane out' + (far ? ' at that distance' : '') + ', ' + n + ' in all. The brightest ' + listed + ' are in the list. Thicker means more tons. A lighter state sends more tons to other states.';
      return t + (far ? ' Miles are straight between the dots.' : '') + ' Lanes that round to less than 1,000 tons are not drawn.';
    }
    // one draw-in, the first time the map is on the screen. After that every choice shows at once.
    function run() { svg.classList.add('run'); setTimeout(function () { svg.classList.remove('run'); }, 4900); }
    function url() {
      var q = new URLSearchParams(location.search); now.freight === 'all' ? q.delete('freight') : q.set('freight', now.freight); now.state ? q.set('state', now.state) : q.delete('state'); now.far ? q.set('lanes', 'longer') : q.delete('lanes');
      var t = q.toString(); return location.pathname + (t ? '?' + t : '') + location.hash;
    }
    show();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e, w) { if (e.some(function (x) { return x.isIntersecting; })) { w.disconnect(); run(); } }, { threshold: .3 }).observe(map);
    var last = 0; if ('ResizeObserver' in window) new ResizeObserver(function () { var w = Math.round(map.clientWidth); if (w !== last) { last = w; label(); } }).observe(map);
  }

  // any <div data-lane-map> on a page draws itself when it comes near the screen: data-lane-map="small" or "full"
  function auto() {
    document.querySelectorAll('[data-lane-map]').forEach(function (b) {
      var full = b.getAttribute('data-lane-map') !== 'small', go = function () { api.draw(b, { small: !full, url: full, freight: b.getAttribute('data-freight') }).then(function (ok) { if (full) document.documentElement.classList.toggle('lm-none', !ok); }); };
      if (full || !('IntersectionObserver' in window)) return go();
      // a hidden box has no place on the screen, so its section is watched
      new IntersectionObserver(function (e, w) { if (e.some(function (x) { return x.isIntersecting; })) { w.disconnect(); go(); } }, { rootMargin: '600px 0px' }).observe(b.parentElement);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
  return api;
});
