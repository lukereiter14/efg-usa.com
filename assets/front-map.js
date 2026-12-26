// The freight map on Home. <section data-front-map>: 27 industries to pick by hand, the lanes of the picked one on a canvas, the same lanes in words beside it.
// Figures come from assets/freight-data.js (guide: tools/FREIGHT-MAP.md), outlines from assets/us-states.json. index.html carries the first industry in words, so the page reads without this script.
//   pale lines   the 650 busiest lanes between areas for that freight
//   orange       the lanes in the list, one of them lit with its arrow and its two ends named
// Tests: node tools/test-front-page.js
(function () {
  'use strict';
  // page: [short name, what it is]. The order is the order of the list and of the arrows.
  var SAY = {
    'steel-metals': ['Steel and metals', 'Coil, plate, beams, bar and fabricated steel. It loads by crane or by forklift from the side.'],
    'building-materials': ['Building materials', 'Trusses, roofing, siding, drywall and stone, often for a site with no dock.'],
    'lumber': ['Lumber', 'Boards, timbers, panels and engineered wood, tarped or in mill wrap.'],
    'containers-storage-units': ['Containers and storage units', 'Shipping containers, storage units and site offices. The height of the box decides the trailer.'],
    'machinery': ['Machinery', 'Machine tools, presses and process equipment, on skids, in crates or bare.'],
    'precast': ['Precast concrete', 'Wall panels, vaults, barriers, box culverts and pipe, lifted off by crane at the site.'],
    'pipe-tube': ['Pipe and tube', 'Steel and plastic pipe, tube and conduit, loaded in bundles or by the joint.'],
    'agricultural-equipment': ['Agricultural equipment', 'Tractors, combines, sprayers, planters and headers. The widest point is usually the tires, the header or a folded boom.'],
    'transformers-electrical': ['Transformers and electrical', 'Transformers, switchgear and generators, heavy for their size and lifted on and off.'],
    'boats-marine': ['Boats and marine', 'Boats, hulls, pontoons, docks and lifts. A beam over 8\u20326\u2033 needs permits.'],
    'equipment-rental': ['Construction equipment', 'Excavators, loaders, lifts and telehandlers, out to the jobsite and back.'],
    'utility-poles-towers': ['Utility poles and towers', 'Wood, steel and concrete poles and tower sections. The longest piece decides the trailer.'],
    'tanks-vessels': ['Tanks and vessels', 'Storage tanks, pressure vessels, heat exchangers and columns. The diameter decides the trailer.'],
    'truck-bodies-trailers': ['Truck bodies and trailers', 'Truck bodies, dump bodies, plows and trailers.'],
    'wind-energy': ['Wind and energy', 'Tower sections, nacelles, blades and plant parts, most of it oversize.'],
    'modular-buildings': ['Modular buildings', 'Modules, offices, classrooms and restrooms. The width decides the permits.'],
    'hvac-rooftop-units': ['HVAC and rooftop units', 'Rooftop units, chillers and air handlers, timed to the crane that sets them.'],
    'data-center': ['Data center equipment', 'Generators, chillers, switchgear and transformers, all going to one site.'],
    'crane-mats-timber': ['Crane mats and timber', 'Crane mats, access mats, heavy timbers and ties. The weight runs out before the deck does.'],
    'conveyors-material-handling': ['Conveyors', 'Conveyors, hoppers, sorters and racking, loaded in the order they install.'],
    'solar-racking': ['Solar racking', 'Racking, torque tubes, piles and tracker drives.'],
    'brick-block-pavers': ['Brick, block and pavers', 'Brick, block, pavers and stone on pallets. It reaches legal weight with much of the deck still open.'],
    'aggregates-crushing-equipment': ['Crushing equipment', 'Crushers, screens, stackers and wash plants, on tracks or on wheels.'],
    'nursery-landscape': ['Nursery and landscape', 'Trees, shrubs, sod and landscape supplies.'],
    'guardrail-highway-products': ['Guardrail', 'Guardrail, posts, sign panels and barrier for road work.'],
    'playground-site-furnishings': ['Playground equipment', 'Playground equipment, shade structures, benches and bleachers.'],
    'formwork-scaffold': ['Formwork and scaffold', 'Forming panels, shoring and scaffold frames, out to the jobsite and back.']
  };
  var ORDER = Object.keys(SAY), ROWS = 6, NET = 650;
  // the lanes to list: none the source marks as doubtful, both ends in the lower 48
  function off(first, layer, i) { return /^(AK|HI)$/.test(layer === 'states' ? first.states[i][0] : first.areas[i][2]); }
  function rows(F, first, group, list) { var y = list === 'states' ? 'states' : 'areas'; return F.lanes(first, group, list).filter(function (l) { return l.jump === false && !off(first, y, l.from) && !off(first, y, l.to); }).slice(0, ROWS); }
  // under 1,000 tons is never printed as a number
  function tons(k) { return k < 1 ? 'under 1,000' : (Math.round(k) * 1000).toLocaleString('en-US'); }
  function miles(m) { return (m < 100 ? m : Math.round(m / 10) * 10).toLocaleString('en-US'); }
  function trailers(a) { a = a.map(function (t, i) { return i && t !== 'RGN' ? t.toLowerCase() : t; }); return a[0] + (a.length > 1 ? ', also ' + (a.length > 2 ? a.slice(1, -1).join(', ') + ' or ' : '') + a[a.length - 1] : ''); }
  // the two ends each keep to one line where they can: "Chicago, IL-IN" and "to Cleveland, OH"
  function lane(name) { return name.split(/ (?=to )/).map(function (s) { return '<span>' + s.replace(/&/g, '&amp;') + '</span>'; }).join(' '); }
  var api = { SAY: SAY, ORDER: ORDER, ROWS: ROWS, rows: rows, tons: tons, miles: miles, lane: lane, trailers: trailers };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  var box = document.querySelector('[data-front-map]'), F = window.EFGFreight; if (!box) return;
  var me = document.currentScript.src, still = matchMedia('(prefers-reduced-motion: reduce)');
  function $(s) { return box.querySelector(s); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function out(x) { return 1 - Math.pow(1 - clamp(x), 3); }
  function fail() { box.classList.add('fm-off'); }
  if (!F) return fail();
  Promise.all([F.first(), fetch(new URL('us-states.json', me)).then(function (r) { if (!r.ok) throw 0; return r.json(); })]).then(function (r) { start(r[0], r[1]); }).catch(function (e) { fail(); if (e && e.stack) setTimeout(function () { throw e; }); });

  function start(first, US) {
    var info = {}; first.industries.forEach(function (i) { info[i.page.replace('-freight.html', '')] = i; });
    var at = 0, group, list = 'long', lanes = [], net = [], lit = 0, ask = 0;
    var cv = $('canvas'), cx = cv.getContext('2d'), ol = $('.fm-rows'), zoomB = $('.fm-zoom'), status = $('.fm-status');

    /* ---- the controls ---- */
    var pick = el('div', 'fm-pick'), prev = el('button', 'fm-prev'), next = el('button', 'fm-next'), lab = el('label', 'fm-sel'), sel = el('select');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous industry'); next.setAttribute('aria-label', 'Next industry'); sel.id = 'fm-industry'; sel.setAttribute('aria-label', 'Industry');
    ORDER.forEach(function (k, i) { var o = el('option', '', SAY[k][0]); o.value = i; sel.appendChild(o); });
    lab.appendChild(sel); pick.appendChild(prev); pick.appendChild(lab); pick.appendChild(next); $('.fm-name').after(pick); $('.fm-name').hidden = true;
    var all = $('.fm-all'), ul = el('ul'); ORDER.forEach(function (k, i) { var li = el('li'), b = el('button', '', SAY[k][0]); b.type = 'button'; b.addEventListener('click', function () { choose(i); }); li.appendChild(b); ul.appendChild(li); }); all.textContent = ''; all.appendChild(el('h3', '', 'All ' + ORDER.length + ' industries')); all.appendChild(ul); all.hidden = false;
    prev.addEventListener('click', function () { choose((at + ORDER.length - 1) % ORDER.length); }); next.addEventListener('click', function () { choose((at + 1) % ORDER.length); });
    sel.addEventListener('change', function () { choose(+sel.value); });
    var tabs = [].slice.call(box.querySelectorAll('.fm-tabs button')); tabs.forEach(function (b) { b.addEventListener('click', function () { if (list === b.value) return; list = b.value; show(); }); }); $('.fm-tabs').hidden = false;

    function choose(i) { at = i; group = info[ORDER[i]].from[0]; show(true); }
    function show(told) {
      var k = ORDER[at], I = info[k], G = F.what(first, group), link = $('.fm-link'), also = $('.fm-also');
      sel.value = at; [].forEach.call(ul.children, function (li, i) { li.firstChild.setAttribute('aria-pressed', i === at); });
      $('.fm-say').textContent = SAY[k][1]; $('.fm-trailer').textContent = trailers(I.trailers); link.textContent = SAY[k][0] + ' freight'; link.href = I.page;
      $('.fm-label').textContent = G.label; $('.fm-part').textContent = I.part; $('.fm-holds').textContent = G.holds;
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', b.value === list); });
      also.textContent = ''; also.hidden = I.from.length < 2;
      if (I.from.length > 1) also.appendChild(el('span', '', 'Show lanes for')), I.from.forEach(function (g) { var b = el('button', '', F.what(first, g).name); b.type = 'button'; b.setAttribute('aria-pressed', g === group); b.addEventListener('click', function () { if (g === group) return; group = g; show(); }); also.appendChild(b); });
      lanes = rows(F, first, group, list); var most = lanes[0].tons, layer = list === 'states' ? 'states' : 'areas';
      ol.textContent = '';
      lanes.forEach(function (l, i) {
        var li = el('li'), b = el('button'); b.type = 'button'; var nm = el('span', 'n'); nm.innerHTML = lane(l.name); b.appendChild(nm); b.appendChild(el('span', 't', tons(l.tons) + ' tons')); b.appendChild(el('span', 'm', miles(l.miles) + ' miles')); var bar = el('i'); bar.style.setProperty('--w', (l.tons / most).toFixed(3)); b.appendChild(bar);
        b.setAttribute('aria-label', l.name + ', ' + tons(l.tons) + ' tons, about ' + miles(l.miles) + ' miles by road on average');
        b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') light(i); }); b.addEventListener('click', function () { light(i); }); b.addEventListener('focus', function () { if (b.matches(':focus-visible')) light(i); });
        li.appendChild(b); ol.appendChild(li);
        var A = first[layer][l.from], B = first[layer][l.to], n = A.length; l.a = [A[n - 2], A[n - 1]]; l.b = [B[n - 2], B[n - 1]]; l.w = 2 + 4.2 * Math.sqrt(l.tons / most); l.na = layer === 'states' ? A[0] : A[1]; l.nb = layer === 'states' ? B[0] : B[1]; curve(l);
      });
      cv.setAttribute('aria-label', 'Map of the United States. The busiest lanes for ' + G.label.charAt(0).toLowerCase() + G.label.slice(1) + ', drawn in orange. The same lanes are listed in words beside it.');
      lit = 0; mark(); aim(); t0 = performance.now(); litAt = t0 + 250 + lanes.length * 110; if (still.matches) t0 = litAt = -1e5;
      if (told) status.textContent = SAY[k][0] + '. Busiest lane: ' + lanes[0].name + ', ' + tons(lanes[0].tons) + ' tons.';
      var mine = ++ask, g = group;
      F.group(g).then(function (f) { if (mine !== ask) return; net = web(f); netAt = still.matches ? -1e5 : performance.now(); kick(); }).catch(function () { if (mine === ask) { net = []; kick(); } });
      kick();
    }
    var nets = {};
    function web(f) {
      if (nets[f.id]) return nets[f.id];
      var L = F.all(f, 'areas').filter(function (l) { return !off(first, 'areas', l.from) && !off(first, 'areas', l.to); }).slice(0, NET), top = L[0].tons;
      L.forEach(function (l) { var A = first.areas[l.from], B = first.areas[l.to]; l.a = [A[4], A[5]]; l.b = [B[4], B[5]]; curve(l); l.o = .13 + .42 * Math.pow(l.tons / top, .4); });
      return nets[f.id] = L;
    }

    /* ---- the map ---- */
    function curve(l) { var x = l.b[0] - l.a[0], y = l.b[1] - l.a[1], d = Math.hypot(x, y) || 1, bend = Math.min(70, 6 + d * .17); l.d = d; l.m = [(l.a[0] + l.b[0]) / 2 - y / d * bend, (l.a[1] + l.b[1]) / 2 + x / d * bend]; }
    function pt(l, t) { var u = 1 - t; return [u * u * l.a[0] + 2 * u * t * l.m[0] + t * t * l.b[0], u * u * l.a[1] + 2 * u * t * l.m[1] + t * t * l.b[1]]; }
    var codes = Object.keys(US).filter(function (c) { return !/^(AK|HI)$/.test(c) && US[c][3]; }), land = {}, room = {};
    codes.forEach(function (c) {
      land[c] = new Path2D(US[c][3]);
      // the size of each state, from its outline, says when its letters fit
      var x = 0, y = 0, b = [1e9, 1e9, -1e9, -1e9]; US[c][3].replace(/([MmLl])?\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/g, function (q, k, p, r) { if (k === 'M') { x = +p; y = +r; } else { x += +p; y += +r; } b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }); room[c] = [b[2] - b[0], b[3] - b[1]];
    });
    var W = 0, H = 0, dpr = 1, small = false, cam = null, from = null, to = null, camAt = -1e5, near = false, t0 = 0, litAt = 0, netAt = 0, raf = 0, seen = true;
    function fit(b, px, py) { var s = Math.min((W - 2 * px) / (b[2] - b[0]), (H - 2 * py) / (b[3] - b[1])); return { s: s, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; }
    function country() { return fit([10, 8, 958, 594], small ? 8 : 6, small ? 6 : 8); }
    function close() {
      // around the lit lane, taking in as many of the other listed lanes as still leave the map at least 1.6 times closer
      var w = country(), px = small ? 62 : 120, py = small ? 40 : 70, b = null, c = null;
      [lanes[lit]].concat(lanes).forEach(function (l) { var n = b || [1e9, 1e9, -1e9, -1e9]; [l.a, l.b, pt(l, .5)].forEach(function (p) { n = [Math.min(n[0], p[0]), Math.min(n[1], p[1]), Math.max(n[2], p[0]), Math.max(n[3], p[1])]; }); var f = fit(n, px, py); if (!c || f.s >= w.s * 1.6) { b = n; c = f; } });
      c.s = Math.max(w.s, Math.min(c.s, w.s * 2.6)); return c;
    }
    function aim(byHand) {
      if (!W || !lanes.length) return; var w = country(), c = close(), can = c.s > w.s * 1.18; if (!byHand) near = small && can;
      zoomB.hidden = !can; zoomB.textContent = near ? 'Whole country' : 'Zoom in'; from = cam || w; to = near && can ? c : w; camAt = still.matches ? -1e5 : performance.now(); kick();
    }
    zoomB.addEventListener('click', function () { near = !near; aim(true); });
    function size() { W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(2.5, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); small = W < 560; var n = near; cam = null; aim(); if (n !== near) { near = n; aim(true); } camAt = -1e5; }
    function ribbon(l, t, w, z) {
      // thin where it leaves, full width where it arrives; the lit one ends in an arrow
      var L = [], R = [], n = 26, i, r, p, q, dx, dy, d, k, head = l.on ? Math.min((7 + l.w * 1.7) * z, l.d * .45) : 0, stop = 1 - head / (l.d * 1.04), e = Math.min(t, stop);
      for (i = 0; i <= n; i++) { r = e * i / n; p = pt(l, r); q = pt(l, r + .01); dx = q[0] - p[0]; dy = q[1] - p[1]; d = Math.hypot(dx, dy) || 1; k = w * z * (.2 + .3 * r); L.push([p[0] - dy / d * k, p[1] + dx / d * k]); R.push([p[0] + dy / d * k, p[1] - dx / d * k]); }
      cx.beginPath(); L.concat(R.reverse()).forEach(function (p, i) { cx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); cx.closePath(); cx.fill();
      if (head && t >= stop) { p = pt(l, stop - .01); q = l.b; dx = q[0] - p[0]; dy = q[1] - p[1]; d = Math.hypot(dx, dy) || 1; k = head * .54; cx.beginPath(); cx.moveTo(q[0], q[1]); cx.lineTo(p[0] - dy / d * k, p[1] + dx / d * k); cx.lineTo(p[0] + dy / d * k, p[1] - dx / d * k); cx.closePath(); cx.fill(); }
    }
    function xy(p) { return [W / 2 + (p[0] - cam.x) * cam.s, H / 2 + (p[1] - cam.y) * cam.s]; }
    var taken = [];
    function free(r) { return r[0] >= 2 && r[2] <= W - 2 && r[1] >= 2 && r[3] <= H - 2 && !taken.some(function (t) { return r[0] < t[2] + 4 && t[0] < r[2] + 4 && r[1] < t[3] + 2 && t[1] < r[3] + 2; }); }
    // a name beside its dot: right, left, above or below, the first place that is free. must: it is written even where it is tight
    function tag(words, p, px, color, weight, must, away) {
      cx.font = weight + ' ' + px + 'px Overpass,sans-serif'; var w = cx.measureText(words).width, g = px * .62 + (must ? 5 : 2), S = [[g, -px * .55], [-g - w, -px * .55], [-w / 2, -g - px], [-w / 2, g], [g, -px * 1.4], [g, px * .35], [-g - w, -px * 1.4], [-g - w, px * .35]], r = null, i, x, y;
      if (away) S.sort(function (a, b) { function d(s) { return (s[0] + w / 2) * away[0] / (w / 2 + g) + (s[1] + px * .55) * away[1] / (px + g); } return d(b) - d(a); });
      for (i = 0; i < S.length && !r; i++) { x = p[0] + S[i][0]; y = p[1] + S[i][1]; r = [x, y, x + w, y + px * 1.1]; if (!free(r)) r = null; }
      if (!r) { if (!must) return; x = Math.max(4, Math.min(W - w - 4, p[0] + S[0][0])); y = Math.max(4, Math.min(H - px - 4, p[1] + S[0][1])); r = [x, y, x + w, y + px * 1.1]; }
      taken.push(r); cx.textAlign = 'left'; cx.textBaseline = 'top'; cx.lineJoin = 'round'; cx.lineWidth = px * .32; cx.strokeStyle = 'rgba(22,25,28,.92)'; cx.strokeText(words, r[0], r[1]); cx.fillStyle = color; cx.fillText(words, r[0], r[1]);
    }
    function paint(T) {
      var g = ease((T - camAt) / 750), wide = country(), i, l, p, z; cam = { s: from.s * Math.pow(to.s / from.s, g), x: from.x + (to.x - from.x) * g, y: from.y + (to.y - from.y) * g }; z = Math.max(.5, Math.min(1.1, .3 + 1 / cam.s * .8)) * (small ? .85 : 1);
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (W / 2 - cam.x * cam.s), dpr * (H / 2 - cam.y * cam.s));
      cx.globalAlpha = 1; cx.lineJoin = 'round'; cx.lineWidth = 1.2 / cam.s; cx.strokeStyle = '#1F2328'; cx.fillStyle = '#343C44'; codes.forEach(function (c) { cx.fill(land[c]); cx.stroke(land[c]); });
      // the pale network, drawn out from the busiest lane down
      cx.strokeStyle = '#C9D0D5'; cx.lineCap = 'round'; var since = (T - netAt) / 900; for (i = net.length - 1; i >= 0; i--) { l = net[i]; p = clamp((since - i / net.length * .8) / .35); if (!p) continue; cx.globalAlpha = l.o * p; cx.lineWidth = (small ? .8 : .95) / cam.s; cx.beginPath(); cx.moveTo(l.a[0], l.a[1]); cx.quadraticCurveTo(l.m[0], l.m[1], l.b[0], l.b[1]); cx.stroke(); }
      var on = clamp((T - litAt) / 260);
      cx.fillStyle = '#F2641B'; for (i = lanes.length - 1; i >= 0; i--) { l = lanes[i]; l.on = false; p = ease((T - t0 - 150 - i * 110) / 620); if (!p || i === lit && on === 1) continue; cx.globalAlpha = 1 - .28 * on; ribbon(l, p, l.w, z); }
      cx.globalAlpha = 1; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var L = lanes[lit], a = xy(L.a), b = xy(L.b), v = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(v[0], v[1]) || 1, big = small ? 15 : Math.round(Math.min(23, 13 + W / 170)), mid = small ? 0 : Math.round(Math.min(17, 10 + W / 220));
      taken = zoomB.hidden ? [] : [[W - 150, H - 44, W, H]];
      if (on) {
        cx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (W / 2 - cam.x * cam.s), dpr * (H / 2 - cam.y * cam.s));
        L.on = true; cx.fillStyle = '#16191C'; cx.globalAlpha = .75 * on; ribbon(L, 1, L.w + 3.2, z * 1.25); cx.globalAlpha = on; cx.fillStyle = '#FF7A35'; ribbon(L, 1, L.w, z * (1.2 + .5 * on)); cx.globalAlpha = 1; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      // dots, then names: the lit lane first, then the other listed ends where there is room, then the state letters
      var ends = []; lanes.forEach(function (l, i) { if (T - t0 < 150 + i * 110) return; [[l.a, l.na, i], [l.b, l.nb, i]].forEach(function (e) { if (!ends.some(function (x) { return x[1] === e[1]; })) ends.push(e); }); });
      ends.forEach(function (e) { var q = xy(e[0]), mine = on && (e[1] === L.na || e[1] === L.nb); if (mine && e[1] === L.nb) return; cx.beginPath(); cx.arc(q[0], q[1], mine ? 5 : small ? 2.6 : 3.4, 0, 7); cx.fillStyle = mine ? '#fff' : '#E9EDEF'; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = '#1F2328'; cx.stroke(); });
      if (on > .3) { tag(L.na, a, big, '#fff', 800, true, [-v[0] / d, -v[1] / d]); tag(L.nb, b, big, '#fff', 800, true, [v[0] / d, v[1] / d]); }
      ends.forEach(function (e) { if (e[1] !== L.na && e[1] !== L.nb) tag(e[1], xy(e[0]), mid || 12, '#DDE3E6', 700, false); });
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; var px = small ? 11 : Math.round(Math.min(15, 9 + W / 260)); cx.font = '700 ' + px + 'px Overpass,sans-serif'; cx.fillStyle = '#97A3AC';
      codes.forEach(function (c) { if (!room[c] || room[c][0] * cam.s < px * 2.5 || room[c][1] * cam.s < px * 1.9) return; var q = xy([US[c][1], US[c][2]]), r = [q[0] - px, q[1] - px * .7, q[0] + px, q[1] + px * .7]; if (free(r)) { cx.lineWidth = 3; cx.strokeStyle = 'rgba(43,50,57,.8)'; cx.strokeText(c, q[0], q[1]); cx.fillText(c, q[0], q[1]); } });
      return T - camAt < 800 || T - netAt < 1500 || T - t0 < 1600 || T - litAt < 320;
    }
    function frame(T) { raf = 0; if (W && lanes.length && paint(T) && seen) kick(); }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function mark() { [].forEach.call(ol.children, function (li, i) { li.firstChild.setAttribute('aria-pressed', i === lit); }); }
    function light(i) { if (i === lit) return; lit = i; litAt = still.matches ? -1e5 : performance.now(); if (performance.now() - t0 < 1500) t0 = -1e5; mark(); aim(true); kick(); }
    // the lanes on the map can be pointed at or tapped too
    function hit(e, far) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = far, k = -1; if (!cam) return -1; lanes.forEach(function (l, i) { for (var t = 0; t <= 1; t += .04) { var q = xy(pt(l, t)), d = Math.hypot(q[0] - x, q[1] - y); if (d < best) { best = d; k = i; } } }); return k; }
    cv.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var i = hit(e, 12); cv.style.cursor = i < 0 ? '' : 'pointer'; if (i >= 0) light(i); }); cv.addEventListener('click', function (e) { var i = hit(e, 26); if (i >= 0) light(i); });

    box.classList.add('fm-up'); group = info[ORDER[0]].from[0]; size(); show();
    new ResizeObserver(function () { if (cv.clientWidth !== W || cv.clientHeight !== H) { size(); kick(); } }).observe(cv);
    if (document.fonts) document.fonts.load('800 16px Overpass').then(kick);
    api.at = function () { return { industry: ORDER[at], group: group, list: list, lit: lit, near: near, lanes: lanes.length, net: net.length, moving: !!raf }; };
  }
  window.EFGFrontMap = api;
})();
