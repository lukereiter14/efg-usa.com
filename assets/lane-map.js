// The open deck lane map. EFGLaneMap.draw(box, options) draws it into any element.
//   options.small    the short version for Home: fewer lanes and a link to the full page
//   options.freight  what it opens on: all, steel, lumber, machinery, concrete, pipe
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
    all: { name: 'All open deck freight', say: 'open deck freight', codes: ['10', '26', '31', '32', '33', '34'], page: 'for-your-freight.html', link: 'Find your freight' },
    steel: { name: 'Steel and metals', say: 'steel and metals', codes: ['32', '33'], page: 'steel-metals-freight.html', link: 'How steel and metals ride' },
    lumber: { name: 'Lumber and wood', say: 'lumber and wood', codes: ['26'], page: 'lumber-freight.html', link: 'How lumber rides' },
    machinery: { name: 'Machinery', say: 'machinery', codes: ['34'], page: 'machinery-freight.html', link: 'How machinery rides' },
    concrete: { name: 'Concrete and stone', say: 'concrete and stone products', codes: ['10', '31'], page: 'precast-freight.html', link: 'How precast concrete rides' },
    pipe: { name: 'Pipe', say: 'pipe and other finished metal goods', codes: ['33'], page: 'pipe-tube-freight.html', link: 'How pipe and tube ride', note: 'The source counts metal pipe together with other finished metal goods, so this shows that whole group.' }
  };
  var ORDER = ['all', 'steel', 'lumber', 'machinery', 'concrete', 'pipe'];
  // states with their own size and weight page
  var LIMITS = 'AL AR DE FL KY LA MI MO NY OH OK OR TN TX WA WV WI'.split(' ');

  function model(data) {
    var S = data.states, n = S.length, memo = {};
    function grid(freight) {
      if (memo[freight]) return memo[freight];
      var g = new Array(n * n).fill(0);
      FREIGHT[freight].codes.forEach(function (c) { data.codes[c].forEach(function (v, i) { g[i] += v; }); });
      return (memo[freight] = g);
    }
    function sort(rows) { return rows.filter(function (r) { return r.k > 0; }).sort(function (a, b) { return b.k - a.k || (a.from + a.to < b.from + b.to ? -1 : 1); }); }
    return {
      states: S,
      // the busiest lanes between two different states
      top: function (freight, count) {
        var g = grid(freight), rows = [];
        for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) if (i !== j) rows.push({ from: S[i], to: S[j], k: g[i * n + j] });
        return sort(rows).slice(0, count);
      },
      // everything about one state: what leaves for other states, what arrives from them, what never leaves
      state: function (freight, code) {
        var g = grid(freight), s = S.indexOf(code), out = [], into = [], sum = function (a, r) { return a + r.k; };
        for (var i = 0; i < n; i++) if (i !== s) { out.push({ from: code, to: S[i], k: g[s * n + i] }); into.push({ from: S[i], to: code, k: g[i * n + s] }); }
        return { out: sort(out), into: sort(into), leaves: out.reduce(sum, 0), arrives: into.reduce(sum, 0), stays: g[s * n + s] };
      }
    };
  }
  function tons(k) {
    if (!k) return 'under 1,000 tons';
    return k >= 1000 ? (Math.round(k / 100) / 10).toLocaleString('en-US', { minimumFractionDigits: 1 }) + ' million tons' : Math.round(k) + ',000 tons';
  }
  // each edition is built on one survey year; its other past years are the source's estimates
  function survey(data) { return data.year === ({ 5: 2017, 6: 2022 })[parseInt(data.version, 10)]; }
  var api = { survey: survey, FREIGHT: FREIGHT, ORDER: ORDER, LIMITS: LIMITS, model: model, tons: tons };
  if (typeof document === 'undefined') return api;

  var NS = 'http://www.w3.org/2000/svg', serial = 0, files = {};
  var here = (document.currentScript && document.currentScript.src) || location.href;
  function get(name) { return files[name] || (files[name] = fetch(new URL(name, here)).then(function (r) { if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); })); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function sv(tag, at) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); return e; }

  api.draw = function (box, options) {
    var o = options || {};
    return Promise.all([get('us-states.json'), get('lane-map-data.json')]).then(function (r) { build(box, o, r[0], r[1]); return true; }).catch(function () { box.hidden = true; return false; });
  };

  function build(box, o, US, data) {
    var M = model(data), id = 'lm' + (++serial), now = { freight: FREIGHT[o.freight] ? o.freight : 'all', state: US[o.state] ? o.state : '' };
    if (o.url) { var q = new URLSearchParams(location.search), f = q.get('freight'), s = (q.get('state') || '').toUpperCase(); if (ORDER.indexOf(f) > -1) now.freight = f; if (US[s]) now.state = s; }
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
    var map = el('div', 'lm-map'), svg = sv('svg', { viewBox: '-6 0 978 612', role: 'img' }), land = sv('g', { 'class': 'lm-land' }), arcs = sv('g', { 'class': 'lm-arcs' }), tags = sv('g', { 'class': 'lm-tags' });
    var shape = {};
    Object.keys(US).forEach(function (c) { shape[c] = sv('path', { d: US[c][3], 'data-s': c }); land.appendChild(shape[c]); });
    svg.appendChild(land); svg.appendChild(arcs); svg.appendChild(tags); map.appendChild(svg);

    // your state, and the lanes in words
    var side = el('div', 'lm-side'), lab = el('label', 'lm-lab', 'Your state'), sel = el('select'); sel.id = id + '-s'; lab.htmlFor = sel.id;
    sel.appendChild(new Option('Whole country', ''));
    Object.keys(US).sort(function (a, b) { return name(a) < name(b) ? -1 : 1; }).forEach(function (c) { sel.appendChild(new Option(name(c), c)); });
    sel.addEventListener('change', function () { now.state = sel.value; show(); });
    var words = el('div', 'lm-words'), live = el('p', 'lm-vh'), links = el('div', 'lm-links'), src = el('p', 'lm-src'); live.setAttribute('role', 'status');
    var where = el('div', 'lm-where'); where.appendChild(lab); where.appendChild(sel); side.appendChild(words); side.appendChild(live); map.appendChild(links);
    src.textContent = 'Tons moved by truck, ' + data.year + (api.survey(data) ? ' survey. ' : ' estimate. ') + data.source + ', version ' + data.version + '. Not a count of our loads.';
    var top = el('div', 'lm-top'); top.appendChild(pick); top.appendChild(where); box.appendChild(top); box.appendChild(map); box.appendChild(side); box.appendChild(src);

    // a tap goes to the state under it, or to a small state whose middle is right beside it
    function at(e) {
      var b = svg.getBoundingClientRect(), z = b.width / 978, best = '', d = e.pointerType === 'mouse' ? 0 : 16;
      ['RI', 'DE', 'DC', 'CT', 'NJ', 'MD', 'MA', 'NH', 'VT'].forEach(function (c) { var h = Math.hypot(b.left + (US[c][1] + 6) * z - e.clientX, b.top + US[c][2] * z - e.clientY); if (h < d) { d = h; best = c; } });
      return best || (e.target.getAttribute && e.target.getAttribute('data-s')) || '';
    }
    land.addEventListener('click', function (e) { var c = at(e); now.state = c === now.state ? '' : c; show(); });
    land.addEventListener('pointerover', function (e) { var c = e.target.getAttribute('data-s'); if (c) svg.setAttribute('data-over', c); });

    var lines = [], timer;
    function line(l, kind, most, i) {
      var a = US[l.from], b = US[l.to], x = b[1] - a[1], y = b[2] - a[2], len = Math.hypot(x, y) || 1, bend = Math.min(90, 10 + len * .2);
      var mx = (a[1] + b[1]) / 2 - y / len * bend, my = (a[2] + b[2]) / 2 + x / len * bend, w = 2 + 6 * Math.sqrt(l.k / most);
      // stop short of the middle of the state, so the arrow point lands on it
      var tx = b[1] - mx, ty = b[2] - my, t = Math.hypot(tx, ty) || 1, head = 7 + w * 1.5, ex = b[1] - tx / t * head, ey = b[2] - ty / t * head, nx = -ty / t, ny = tx / t, h = head * .55;
      var d = 'M' + a[1] + ' ' + a[2] + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + ex.toFixed(1) + ' ' + ey.toFixed(1);
      var g = sv('g', { 'class': 'lm-arc ' + kind, style: '--i:' + i });
      g.appendChild(sv('path', { 'class': 'l', d: d, pathLength: 1, 'stroke-width': w.toFixed(1) }));
      g.appendChild(sv('path', { 'class': 'p', d: d, pathLength: 1, 'stroke-width': Math.max(2, w * .45).toFixed(1) }));
      g.appendChild(sv('path', { 'class': 'h', d: 'M' + b[1] + ' ' + b[2] + 'L' + (ex + nx * h).toFixed(1) + ' ' + (ey + ny * h).toFixed(1) + 'L' + (ex - nx * h).toFixed(1) + ' ' + (ey - ny * h).toFixed(1) + 'z' }));
      g.appendChild(sv('circle', { cx: a[1], cy: a[2], r: (2 + w * .5).toFixed(1) }));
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
      tags.textContent = ''; var wide = svg.getBoundingClientRect().width || 978, z = 978 / wide, size = (wide < 560 ? 11 : 13) * z, put = [], seen = {};
      (now.state ? [now.state] : []).concat(lines.reduce(function (a, g) { return a.concat(g.ends); }, [])).forEach(function (c) {
        if (seen[c]) return; seen[c] = 1;
        var p = { x: US[c][1], y: US[c][2] - size * .95 }, w = size * 1.7, h = size * 1.15;
        if (put.some(function (k) { return Math.abs(k.x - p.x) < w && Math.abs(k.y - p.y) < h; })) return;
        put.push(p); var t = sv('text', { x: p.x, y: p.y, 'font-size': size.toFixed(1), 'stroke-width': (size * .3).toFixed(1) }); t.textContent = c; if (c === now.state) t.setAttribute('class', 'me'); tags.appendChild(t);
      });
    }
    function show() {
      var F = FREIGHT[now.freight], few = o.small ? 3 : 5, rows, most, title;
      arcs.textContent = ''; words.textContent = ''; links.textContent = ''; lines = []; svg.classList.remove('one');
      sel.value = now.state;
      if (now.state) {
        var v = M.state(now.freight, now.state), out = v.out.slice(0, few), into = v.into.slice(0, few); most = Math.max(out.length ? out[0].k : 0, into.length ? into[0].k : 0) || 1;
        rows = out.concat(into); title = name(now.state) + ', ' + F.say;
        rows.forEach(function (l, i) { lines.push(line(l, i < out.length ? 'go' : 'come', most, i)); });
        words.appendChild(el('h2', '', name(now.state)));
        words.appendChild(list(out, 'go', 'Leaves for', tons(v.leaves) + ' to all other states', most, 0));
        words.appendChild(list(into, 'come', 'Arrives from', tons(v.arrives) + ' from all other states', most, out.length));
        words.appendChild(el('p', 'lm-stay', 'Stays inside ' + name(now.state) + ': ' + tons(v.stays) + '.'));
      } else {
        rows = M.top(now.freight, o.small ? 5 : 8); most = rows.length ? rows[0].k : 1; title = 'Busiest lanes between states, ' + F.say;
        rows.forEach(function (l, i) { lines.push(line(l, 'go', most, i)); });
        words.appendChild(el('h2', '', 'Busiest lanes between states'));
        words.appendChild(list(rows, 'go', F.name, '', most, 0));
      }
      if (F.note) words.appendChild(el('p', 'lm-note', F.note));
      // the biggest lane goes on last, so it sits on top
      lines.forEach(function (g, i) { g.ends = [rows[i].from, rows[i].to]; }); lines.slice().reverse().forEach(function (g) { arcs.appendChild(g); });
      Object.keys(shape).forEach(function (c) { shape[c].setAttribute('class', c === now.state ? 'me' : rows.some(function (l) { return l.from === c || l.to === c; }) ? 'lit' : ''); });
      label();
      var a = el('a', '', F.link); a.href = F.page; links.appendChild(a);
      if (o.small) { var m = el('a', '', 'Every state on the full map'); m.href = 'open-deck-lanes.html?freight=' + now.freight + (now.state ? '&state=' + now.state : ''); links.appendChild(m); }
      else if (now.state && LIMITS.indexOf(now.state) > -1) { var z = el('a', '', name(now.state) + ' size and weight limits'); z.href = 'size-weight-limits-' + name(now.state).toLowerCase().replace(/ /g, '-') + '.html'; links.appendChild(z); }
      svg.setAttribute('aria-label', 'Map. ' + title + '. The same lanes are listed in words beside it.');
      live.textContent = title + (rows.length ? '. ' + name(rows[0].from) + ' to ' + name(rows[0].to) + ', ' + tons(rows[0].k) + '.' : '. No lanes of 1,000 tons or more.');
      if (o.url) history.replaceState(null, '', url());
      // the light runs along the lanes for a few seconds after each choice, then the map is still
      if (seen) run();
    }
    function run() { clearTimeout(timer); svg.classList.remove('run'); void svg.getBoundingClientRect(); svg.classList.add('run'); timer = setTimeout(function () { svg.classList.remove('run'); }, 4900); }
    function url() {
      var q = new URLSearchParams(location.search); now.freight === 'all' ? q.delete('freight') : q.set('freight', now.freight); now.state ? q.set('state', now.state) : q.delete('state');
      var t = q.toString(); return location.pathname + (t ? '?' + t : '') + location.hash;
    }
    var seen = false; show();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e, w) { if (e.some(function (x) { return x.isIntersecting; })) { w.disconnect(); seen = true; run(); } }, { threshold: .3 }).observe(map);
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
