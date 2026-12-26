// The freight map on Home. <section data-front-map>: 27 industries to pick by hand, the lanes of the picked one on a canvas, the same lanes in words beside it.
// Figures come from assets/freight-data.js (guide: tools/FREIGHT-MAP.md), outlines from assets/us-states.json. index.html carries the first industry in words, so the page reads without this script.
//   pale lines   the 650 busiest lanes between areas for that freight
//   orange       the lanes in the list, one of them lit with its arrow and its two ends named
// Tests: node tools/test-front-page.js
(function () {
  'use strict';
  // page: [short name, what it is, what the federal figures count for each of its groups, in the order of from[] in first.json]
  var SAY = {
    'steel-metals': ['Steel and metals', 'Coil, plate, beams, bar and fabricated steel. It loads by crane or by forklift from the side.', ['coil, plate, beams and bar', 'fabricated steel']],
    'building-materials': ['Building materials', 'Trusses, roofing, siding, drywall and stone, often for a site with no dock.', ['wallboard, shingles and block', 'trusses, siding and panels', 'metal roofing']],
    'lumber': ['Lumber', 'Boards, timbers, panels and engineered wood, tarped or in mill wrap.', ['boards, timbers and panels']],
    'containers-storage-units': ['Containers', 'Shipping containers, storage units and site offices. The height of the box decides the trailer.', ['shipping containers', 'site offices'], 'Container freight'],
    'machinery': ['Machinery', 'Machine tools, presses and process equipment, on skids, in crates or bare.', ['machine tools and presses']],
    'precast': ['Precast concrete', 'Wall panels, vaults, barriers, box culverts and pipe, lifted off by crane at the site.', ['precast concrete']],
    'pipe-tube': ['Pipe and tube', 'Steel and plastic pipe, tube and conduit, loaded in bundles or by the joint.', ['metal pipe', 'plastic pipe', 'concrete pipe']],
    'agricultural-equipment': ['Agricultural equipment', 'Tractors, combines, sprayers, planters and headers. The widest point is usually the tires, the header or a folded boom.', ['combines, planters and other farm machines', 'tractors']],
    'transformers-electrical': ['Transformers and electrical', 'Transformers, switchgear and generators, heavy for their size and lifted on and off.', ['transformers and switchgear', 'substation steel']],
    'boats-marine': ['Boats and marine', 'Boats, hulls, pontoons, docks and lifts. A beam over 8\u20326\u2033 needs permits.', ['boats']],
    'equipment-rental': ['Construction equipment', 'Excavators, loaders, lifts and telehandlers, out to the jobsite and back.', ['excavators, loaders and lifts', 'generators', 'mobile cranes']],
    'utility-poles-towers': ['Utility poles and towers', 'Wood, steel and concrete poles and tower sections. The longest piece decides the trailer.', ['steel poles and tower sections', 'treated wood poles', 'concrete poles']],
    'tanks-vessels': ['Tanks and vessels', 'Storage tanks, pressure vessels, heat exchangers and columns. The diameter decides the trailer.', ['metal tanks', 'process machinery']],
    'truck-bodies-trailers': ['Truck bodies and trailers', 'Truck bodies, dump bodies, plows and trailers.', ['truck bodies and trailers']],
    'wind-energy': ['Wind and energy', 'Tower sections, nacelles, blades and plant parts, most of it oversize.', ['metal tower sections', 'generators', 'windmills']],
    'modular-buildings': ['Modular buildings', 'Modules, offices, classrooms and restrooms. The width decides the permits.', ['prefabricated buildings']],
    'hvac-rooftop-units': ['HVAC and rooftop units', 'Rooftop units, chillers and air handlers, timed to the crane that sets them.', ['HVAC units']],
    'data-center': ['Data center equipment', 'Generators, chillers, switchgear and transformers, all going to one site.', ['generators, transformers and switchgear', 'chillers and air handlers']],
    'crane-mats-timber': ['Crane mats and timber', 'Crane mats, access mats, heavy timbers and ties. The weight runs out before the deck does.', ['mats and timbers']],
    'conveyors-material-handling': ['Conveyors', 'Conveyors, hoppers, sorters and racking, loaded in the order they install.', ['conveyors']],
    'solar-racking': ['Solar racking', 'Racking, torque tubes, piles and tracker drives.', ['metal tubes and piles', 'tracker motors']],
    'brick-block-pavers': ['Brick, block and pavers', 'Brick, block, pavers and stone on pallets. It reaches legal weight with much of the deck still open.', ['brick, block and pavers']],
    'aggregates-crushing-equipment': ['Crushing equipment', 'Crushers, screens, stackers and wash plants, on tracks or on wheels.', ['crushers, screens and stackers']],
    'nursery-landscape': ['Nursery and landscape', 'Trees, shrubs, sod and landscape supplies.', ['live trees and plants', 'pavers and cut stone']],
    'guardrail-highway-products': ['Guardrail', 'Guardrail, posts, sign panels and barrier for road work.', ['metal rail and posts', 'concrete barrier']],
    'playground-site-furnishings': ['Playground equipment', 'Playground equipment, shade structures, benches and bleachers.', ['', '']],
    'formwork-scaffold': ['Formwork and scaffold', 'Forming panels, shoring and scaffold frames, out to the jobsite and back.', ['metal frames and forms', 'wood panels']]
  };
  // what else each federal group holds, to finish the sentence "The federal figures count X with ..."
  var WITH = { steel: 'every other metal in basic shapes', fabricated: 'all finished metal goods', wood: 'all lumber and wood products', concrete: 'all concrete, brick, glass and cement', machinery: 'all other machinery', electrical: 'all electrical and electronic equipment', vehicles: 'cars, trucks and vehicle parts', boats: 'rail cars, aircraft and other transport equipment', buildings: 'miscellaneous manufactured goods', poles: 'logs and rough wood', plastics: 'all plastics and rubber', nursery: 'fruit, vegetables, soybeans and other farm products' };
  // the list: five columns of five or six, by kind of freight
  var LIST = [['Metals', 'steel-metals pipe-tube tanks-vessels utility-poles-towers solar-racking wind-energy'], ['Wood, concrete and brick', 'lumber crane-mats-timber building-materials precast brick-block-pavers'], ['Machines and equipment', 'machinery agricultural-equipment equipment-rental hvac-rooftop-units conveyors-material-handling aggregates-crushing-equipment'], ['Electrical, vehicles and boats', 'transformers-electrical data-center truck-bodies-trailers boats-marine containers-storage-units'], ['Buildings and sites', 'modular-buildings formwork-scaffold guardrail-highway-products playground-site-furnishings nursery-landscape']].map(function (g) { return [g[0], g[1].split(' ')]; });
  // the arrows go another way round: two industries in a row never share a group, so every tap draws a different map
  var ORDER = 'steel-metals building-materials lumber containers-storage-units machinery pipe-tube precast agricultural-equipment transformers-electrical tanks-vessels equipment-rental truck-bodies-trailers utility-poles-towers boats-marine hvac-rooftop-units modular-buildings wind-energy data-center crane-mats-timber solar-racking conveyors-material-handling brick-block-pavers formwork-scaffold aggregates-crushing-equipment guardrail-highway-products playground-site-furnishings nursery-landscape'.split(' ');
  var ROWS = 6, NET = 650;
  // the lanes to list: both ends in the lower 48, a pair of places once, in its busier direction, and none the source marks as doubtful. A pair whose busier direction is doubtful is left out whole. The page says so under the list (.fm-src)
  function off(first, layer, i) { return /^(AK|HI)$/.test(layer === 'states' ? first.states[i][0] : first.areas[i][2]); }
  function rows(F, first, group, list) { var y = list === 'states' ? 'states' : 'areas', had = {}; return F.lanes(first, group, list).filter(function (l) { if (off(first, y, l.from) || off(first, y, l.to) || had[l.to + ' ' + l.from]) return false; had[l.from + ' ' + l.to] = true; return l.jump === false; }).slice(0, ROWS); }
  // under 1,000 tons is never printed as a number
  function tons(k) { return k < 1 ? 'under 1,000' : (Math.round(k) * 1000).toLocaleString('en-US'); }
  function miles(m) { return (m < 100 ? m : Math.round(m / 10) * 10).toLocaleString('en-US'); }
  function trailers(a) { a = a.map(function (t, i) { return i && t !== 'RGN' ? t.toLowerCase() : t; }); return a[0] + (a.length > 1 ? ', also ' + (a.length > 2 ? a.slice(1, -1).join(', ') + ' or ' : '') + a[a.length - 1] : ''); }
  // on the row and on the map a metro area goes by its name alone; the state letters are in the label read aloud
  function ends(first, list, l) { return [l.from, l.to].map(function (i) { return list === 'states' ? first.states[i][1] : first.areas[i][1]; }); }
  function low(w) { return w.charAt(0).toLowerCase() + w.slice(1); }
  function counted(k, group, from) { var x = SAY[k][2][from.indexOf(group)]; return x ? 'The federal figures count ' + x + ' with ' + WITH[group] + '.' : 'The federal figures do not name playground equipment. This is one of the two nearest groups.'; }
  var api = { SAY: SAY, ORDER: ORDER, LIST: LIST, ROWS: ROWS, rows: rows, tons: tons, miles: miles, ends: ends, low: low, counted: counted, trailers: trailers };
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
    var at = 0, group, list = 'states', lanes = [], net = [], lit = 0, ask = 0;
    var cv = $('canvas'), cx = cv.getContext('2d'), ol = $('.fm-rows'), zoomB = $('.fm-zoom'), status = $('.fm-status');

    /* ---- the controls ---- */
    var pick = el('div', 'fm-pick'), prev = el('button', 'fm-prev'), next = el('button', 'fm-next'), lab = el('label', 'fm-sel'), sel = el('select');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous industry'); next.setAttribute('aria-label', 'Next industry'); sel.id = 'fm-industry'; sel.setAttribute('aria-label', 'Industry');
    var shown = el('b'); shown.setAttribute('aria-hidden', 'true'); lab.appendChild(shown);
    var all = $('.fm-all'), grid = el('div', 'fm-cols'), press = []; all.textContent = ''; all.appendChild(el('h3', '', 'All ' + ORDER.length + ' industries')); all.appendChild(grid); all.hidden = false;
    LIST.forEach(function (g) {
      var o = el('optgroup'), d = el('div'), ul = el('ul'); o.label = g[0]; d.appendChild(el('h4', '', g[0])); d.appendChild(ul); grid.appendChild(d); sel.appendChild(o);
      g[1].forEach(function (k) { var i = ORDER.indexOf(k), p = el('option', '', SAY[k][0]), li = el('li'), b = el('button', '', SAY[k][0]); p.value = i; o.appendChild(p); b.type = 'button'; press[i] = b; b.addEventListener('click', function () { choose(i); }); li.appendChild(b); ul.appendChild(li); });
    });
    lab.appendChild(sel); pick.appendChild(prev); pick.appendChild(lab); pick.appendChild(next); $('.fm-name').after(pick); $('.fm-name').hidden = true;
    var gb = $('.fm-group b'), gs = el('select'); gs.setAttribute('aria-label', 'Show lanes for'); $('.fm-group').appendChild(gs); gs.addEventListener('change', function () { group = gs.value; show(); look(); });
    prev.addEventListener('click', function () { choose((at + ORDER.length - 1) % ORDER.length); }); next.addEventListener('click', function () { choose((at + 1) % ORDER.length); });
    sel.addEventListener('change', function () { choose(+sel.value); });
    var tabs = [].slice.call(box.querySelectorAll('.fm-tabs button')); tabs.forEach(function (b) { b.addEventListener('click', function () { if (list === b.value) return; list = b.value; show(); look(); }); }); $('.fm-tabs').hidden = false;

    function choose(i) { at = i; group = info[ORDER[i]].from[0]; show(true); look(); }
    function show(told) {
      var k = ORDER[at], I = info[k], G = F.what(first, group), link = $('.fm-link'), many = I.from.length > 1;
      sel.value = at; shown.textContent = SAY[k][0]; press.forEach(function (b, i) { b.setAttribute('aria-pressed', i === at); });
      $('.fm-say').textContent = SAY[k][1]; $('.fm-trailer').textContent = trailers(I.trailers); link.textContent = SAY[k][3] || SAY[k][0] + ' freight'; link.href = I.page;
      $('.fm-label').textContent = G.label + '.'; $('.fm-holds').textContent = G.holds; $('.fm-counted').textContent = counted(k, group, I.from);
      gb.textContent = low(G.name); gs.hidden = !many; $('.fm-group').classList.toggle('many', many); gs.textContent = ''; if (many) { I.from.forEach(function (g) { var o = el('option', '', F.what(first, g).name); o.value = g; gs.appendChild(o); }); gs.value = group; }
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', b.value === list); });
      lanes = rows(F, first, group, list); var most = lanes[0].tons, layer = list === 'states' ? 'states' : 'areas';
      ol.textContent = '';
      lanes.forEach(function (l, i) {
        var li = el('li'), b = el('button'), e = ends(first, list, l), bar = el('i'); b.type = 'button'; b.appendChild(el('span', 'n', e[0] + ' to ' + e[1])); b.appendChild(el('span', 't', tons(l.tons) + ' tons')); bar.style.setProperty('--w', (l.tons / most).toFixed(3)); b.appendChild(bar);
        b.setAttribute('aria-label', l.name + ', ' + tons(l.tons) + ' tons, about ' + miles(l.miles) + ' miles by road on average');
        b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') light(i); }); b.addEventListener('click', function () { light(i); look(); }); b.addEventListener('focus', function () { if (b.matches(':focus-visible')) light(i); });
        li.appendChild(b); ol.appendChild(li);
        var A = first[layer][l.from], B = first[layer][l.to], n = A.length; l.a = [A[n - 2], A[n - 1]]; l.b = [B[n - 2], B[n - 1]]; l.w = 1.6 + 2.4 * Math.sqrt(l.tons / most); l.na = e[0]; l.nb = e[1]; l.ca = layer === 'states' ? A[0] : ''; l.cb = layer === 'states' ? B[0] : ''; curve(l);
      });
      cv.setAttribute('aria-label', 'Map of the United States. The lanes listed for ' + low(G.label) + ', drawn in orange. The same lanes are in words below it.');
      lit = 0; mark(); aim(); t0 = performance.now(); litAt = t0 + 250 + lanes.length * 110; if (still.matches) t0 = litAt = -1e5;
      if (told) status.textContent = SAY[k][0] + '. First lane listed: ' + lanes[0].name + ', ' + tons(lanes[0].tons) + ' tons.';
      var mine = ++ask, g = group;
      F.group(g).then(function (f) { if (mine !== ask) return; net = web(f); netAt = still.matches ? -1e5 : performance.now(); kick(); }).catch(function () { if (mine === ask) { net = []; kick(); } });
      kick();
    }
    var nets = {};
    function web(f) {
      if (nets[f.id]) return nets[f.id];
      var L = F.all(f, 'areas').filter(function (l) { return !off(first, 'areas', l.from) && !off(first, 'areas', l.to); }).slice(0, NET);
      // three weights, by tons: the busiest 45 lanes, the next 135, the rest
      L.forEach(function (l, i) { var A = first.areas[l.from], B = first.areas[l.to]; l.a = [A[4], A[5]]; l.b = [B[4], B[5]]; curve(l); l.o = i < 45 ? .5 : i < 180 ? .3 : .15; l.t = i < 45 ? 1.75 : i < 180 ? 1 : .5; });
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
      // around the lit lane, taking in as many of the other listed lanes as still leave the map clearly closer (1.6 times on a phone)
      var w = country(), px = small ? 62 : 150, py = small ? 40 : 90, more = small ? 1.6 : 1.35, most = small ? 2.6 : 1.8, b = null, c = null;
      [lanes[lit]].concat(lanes).forEach(function (l) { var n = b || [1e9, 1e9, -1e9, -1e9]; [l.a, l.b, pt(l, .5)].forEach(function (p) { n = [Math.min(n[0], p[0]), Math.min(n[1], p[1]), Math.max(n[2], p[0]), Math.max(n[3], p[1])]; }); var f = fit(n, px, py); if (!c || f.s >= w.s * more) { b = n; c = f; } });
      c.s = Math.max(w.s, Math.min(c.s, w.s * most));
      // the picture stays on the country: no empty sea or border beyond a small edge
      [['x', W, 10, 958], ['y', H, 8, 594]].forEach(function (k) { var half = k[1] / 2 / c.s, e = 26 / c.s, lo = k[2] - e + half, hi = k[3] + e - half; c[k[0]] = lo > hi ? (k[2] + k[3]) / 2 : Math.max(lo, Math.min(hi, c[k[0]])); }); return c;
    }
    // it opens close when the listed lanes still show: all of them on a computer, four of the six on a phone
    function aim(byHand) {
      if (!W || !lanes.length) return; var w = country(), c = close(), can = c.s > w.s * 1.18; if (!byHand) near = can && lanes.filter(function (l) { return [l.a, l.b].every(function (p) { return Math.abs(p[0] - c.x) * c.s < W / 2 - 14 && Math.abs(p[1] - c.y) * c.s < H / 2 - 14; }); }).length >= (small ? 4 : lanes.length);
      zoomB.hidden = !can; zoomB.textContent = near ? 'Whole country' : 'Zoom in'; from = cam || w; to = near && can ? c : w; camAt = still.matches ? -1e5 : performance.now(); kick();
    }
    zoomB.addEventListener('click', function () { near = !near; aim(true); });
    function size() { W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(2.5, devicePixelRatio || 1); cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); small = W < 560; var n = near; cam = null; aim(); if (n !== near) { near = n; aim(true); } camAt = -1e5; }
    function ribbon(l, t, w) {
      // w is in screen pixels: thin where it leaves, full width where it arrives. The lit one ends in an arrow, 14 px at most and never more than about a sixth of the lane
      var L = [], R = [], n = 26, i, r, p, q, dx, dy, d, k, long = l.d * 1.04, px = l.on ? Math.min(14, Math.max(9, long * cam.s * .15)) : 0, head = px / cam.s, stop = 1 - head / long, e = Math.min(t, stop);
      if (px) w = Math.min(w, px * .42);
      for (i = 0; i <= n; i++) { r = e * i / n; p = pt(l, r); q = pt(l, r + .01); dx = q[0] - p[0]; dy = q[1] - p[1]; d = Math.hypot(dx, dy) || 1; k = w / cam.s * (.2 + .3 * r); L.push([p[0] - dy / d * k, p[1] + dx / d * k]); R.push([p[0] + dy / d * k, p[1] - dx / d * k]); }
      if (px && t >= stop) { p = pt(l, stop - .01); q = l.b; dx = q[0] - p[0]; dy = q[1] - p[1]; d = Math.hypot(dx, dy) || 1; k = head * .5; L.push([p[0] - dy / d * k, p[1] + dx / d * k], q); R.push([p[0] + dy / d * k, p[1] - dx / d * k]); }
      cx.beginPath(); L.concat(R.reverse()).forEach(function (p, i) { cx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); cx.closePath(); if (px) { cx.lineWidth = 4 / cam.s; cx.strokeStyle = '#16191C'; cx.stroke(); } cx.fill(); return px;
    }
    function xy(p) { return [W / 2 + (p[0] - cam.x) * cam.s, H / 2 + (p[1] - cam.y) * cam.s]; }
    var taken = [], names = [], dots = [];
    function dotted(r, p) { return dots.some(function (d) { return d !== p && d[0] > r[0] - 4 && d[0] < r[2] + 4 && d[1] > r[1] - 3 && d[1] < r[3] + 3; }); }
    function free(r) { return r[0] >= 4 && r[2] <= W - 4 && r[1] >= 2 && r[3] <= H - 2 && !taken.some(function (t) { return r[0] < t[2] + 7 && t[0] < r[2] + 7 && r[1] < t[3] + 2 && t[1] < r[3] + 2; }); }
    function over(r) { return taken.reduce(function (s, t) { return s + Math.max(0, Math.min(r[2], t[2] + 4) - Math.max(r[0], t[0] - 4)) * Math.max(0, Math.min(r[3], t[3] + 2) - Math.max(r[1], t[1] - 2)); }, 0); }
    // a name beside its dot: right, left, above or below, the first place that is free. must: where none is free it takes the place that covers least, looking further out, inside the canvas
    function tag(words, p, px, color, weight, must, away) {
      cx.font = weight + ' ' + px + 'px Overpass,sans-serif'; var w = cx.measureText(words).width, g = px * .62 + (must ? 5 : 2), S = [[g, -px * .55], [-g - w, -px * .55], [-w / 2, -g - px], [-w / 2, g], [g, -px * 1.4], [g, px * .35], [-g - w, -px * 1.4], [-g - w, px * .35]], r = null, i, x, y;
      if (away) S.sort(function (a, b) { function d(s) { return (s[0] + w / 2) * away[0] / (w / 2 + g) + (s[1] + px * .55) * away[1] / (px + g); } return d(b) - d(a); });
      for (i = 0; i < S.length && !r; i++) { x = p[0] + S[i][0]; y = p[1] + S[i][1]; r = [x, y, x + w, y + px * 1.1]; if (!free(r) || dotted(r, p)) r = null; }
      if (!r) {
        if (!must) return false; var least = 1e9;
        [1, 1.6, 2.4].forEach(function (k) { S.forEach(function (s, i) { x = Math.max(4, Math.min(W - w - 4, p[0] + s[0] + (k - 1) * (s[0] > 0 ? g : s[0] < -w ? -g : 0))); y = Math.max(4, Math.min(H - px * 1.1 - 4, p[1] + s[1] + (k - 1) * (s[1] + px * .55 > 1 ? px : s[1] + px * .55 < -1 ? -px : 0))); var q = [x, y, x + w, y + px * 1.1], c = over(q) * 10 + i * .5 + 2 * Math.hypot(Math.max(q[0] - p[0], 0, p[0] - q[2]), Math.max(q[1] - p[1], 0, p[1] - q[3])) + (dotted(q) ? 400 : 0) + (p[0] > q[0] - 3 && p[0] < q[2] + 3 && p[1] > q[1] - 3 && p[1] < q[3] + 3 ? 400 : 0); if (c < least) { least = c; r = q; } }); });
      }
      taken.push(r); names.push([words, r, !!must]); cx.textAlign = 'left'; cx.textBaseline = 'top'; cx.lineJoin = 'round'; cx.lineWidth = px * .32; cx.strokeStyle = 'rgba(22,25,28,.92)'; cx.strokeText(words, r[0], r[1]); cx.fillStyle = color; cx.fillText(words, r[0], r[1]); return true;
    }
    function paint(T) {
      var g = ease((T - camAt) / 750), wide = country(), i, l, p, tip = 0; cam = { s: from.s * Math.pow(to.s / from.s, g), x: from.x + (to.x - from.x) * g, y: from.y + (to.y - from.y) * g };
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); cx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (W / 2 - cam.x * cam.s), dpr * (H / 2 - cam.y * cam.s));
      cx.globalAlpha = 1; cx.lineJoin = 'round'; cx.lineWidth = 1.2 / cam.s; cx.strokeStyle = '#1F2328'; cx.fillStyle = '#343C44'; codes.forEach(function (c) { cx.fill(land[c]); cx.stroke(land[c]); });
      // the pale network, drawn out from the busiest lane down
      cx.strokeStyle = '#C9D0D5'; cx.lineCap = 'round'; var since = (T - netAt) / 900; for (i = net.length - 1; i >= 0; i--) { l = net[i]; p = clamp((since - i / net.length * .8) / .35); if (!p) continue; cx.globalAlpha = l.o * p; cx.lineWidth = l.t * (small ? .8 : 1) / cam.s; cx.beginPath(); cx.moveTo(l.a[0], l.a[1]); cx.quadraticCurveTo(l.m[0], l.m[1], l.b[0], l.b[1]); cx.stroke(); }
      var on = clamp((T - litAt) / 260);
      cx.fillStyle = '#F2641B'; for (i = lanes.length - 1; i >= 0; i--) { l = lanes[i]; l.on = false; p = ease((T - t0 - 150 - i * 110) / 620); if (!p || i === lit && on === 1) continue; cx.globalAlpha = 1 - .28 * on; ribbon(l, p, l.w); }
      cx.globalAlpha = 1; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the land and the lanes die away at the edges; the lit lane, the dots and the names are drawn after, whole
      cx.globalCompositeOperation = 'destination-out'; (small ? [[0, 0, 0, 18], [0, H, 0, H - 26]] : [[0, 0, W * .04, 0], [W, 0, W * .95, 0], [0, 0, 0, H * .06], [0, H, 0, H * .9]]).forEach(function (e) { var f = cx.createLinearGradient(e[0], e[1], e[2], e[3]); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); cx.fillStyle = f; cx.fillRect(0, 0, W, H); }); cx.globalCompositeOperation = 'source-over';
      var L = lanes[lit], a = xy(L.a), b = xy(L.b), v = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(v[0], v[1]) || 1, big = small ? 15 : Math.round(Math.min(23, 13 + W / 170)), mid = small ? 0 : Math.round(Math.min(17, 10 + W / 220));
      names = []; taken = zoomB.hidden ? [] : [[zoomB.offsetLeft - 4, H - 46, W, H]];
      if (on) {
        cx.setTransform(dpr * cam.s, 0, 0, dpr * cam.s, dpr * (W / 2 - cam.x * cam.s), dpr * (H / 2 - cam.y * cam.s));
        L.on = true; cx.globalAlpha = on; cx.fillStyle = '#FF7A35'; tip = ribbon(L, 1, 5); cx.globalAlpha = 1; cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      // dots, then names: the lit lane first, then the other listed ends where there is room, then the state letters
      var ends = []; lanes.forEach(function (l, i) { if (T - t0 < 150 + i * 110) return; [[l.a, l.na, i], [l.b, l.nb, i]].forEach(function (e) { if (!ends.some(function (x) { return x[1] === e[1]; })) ends.push(e); }); });
      dots = ends.map(function (e) { return e[2] = xy(e[0]); });
      ends.forEach(function (e) { var q = e[2], mine = on && (e[1] === L.na || e[1] === L.nb); if (mine && e[1] === L.nb) return; cx.beginPath(); cx.arc(q[0], q[1], mine ? 4.5 : small ? 2.6 : 3.4, 0, 7); cx.fillStyle = mine ? '#fff' : '#E9EDEF'; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = '#1F2328'; cx.stroke(); });
      function at2(n) { return ends.find(function (e) { return e[1] === n; })[2]; }
      if (on > .3) { a = at2(L.na); b = at2(L.nb); tag(L.na, a, big, '#fff', 800, true, [-v[0] / d, -v[1] / d]); tag(L.nb, b, big, '#fff', 800, true, [v[0] / d, v[1] / d]); taken.push([b[0] - tip, b[1] - tip, b[0] + tip, b[1] + tip]); }
      // a name that would crowd one already written is left off; its dot stays
      var gap = small ? 40 : 26, named = on > .3 ? [a, b] : [];
      ends.forEach(function (e) { var q = e[2]; if (e[1] !== L.na && e[1] !== L.nb && !named.some(function (o) { return Math.hypot(o[0] - q[0], o[1] - q[1]) < gap; }) && tag(e[1], q, mid || 12, '#DDE3E6', 700, false)) named.push(q); });
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; var px = small ? 11 : Math.round(Math.min(15, 9 + W / 260)); cx.font = '700 ' + px + 'px Overpass,sans-serif'; cx.fillStyle = '#97A3AC';
      // no letters under a listed lane, against a name, or in a state that is already named
      var near10 = []; lanes.forEach(function (l) { for (var t = 0; t <= 1; t += .05) near10.push(xy(pt(l, t))); });
      codes.forEach(function (c) { if (lanes.some(function (l) { return l.ca === c || l.cb === c; }) || !room[c] || room[c][0] * cam.s < px * 2.5 || room[c][1] * cam.s < px * 1.9) return; var q = xy([US[c][1], US[c][2]]), r = [q[0] - px, q[1] - px * .7, q[0] + px, q[1] + px * .7]; if (free([r[0] - 6, r[1] - 6, r[2] + 6, r[3] + 6]) && !near10.some(function (p) { return p[0] > r[0] - 10 && p[0] < r[2] + 10 && p[1] > r[1] - 10 && p[1] < r[3] + 10; })) { cx.lineWidth = 3; cx.strokeStyle = 'rgba(43,50,57,.8)'; cx.strokeText(c, q[0], q[1]); cx.fillText(c, q[0], q[1]); } });
      return T - camAt < 800 || T - netAt < 1500 || T - t0 < 1600 || T - litAt < 320;
    }
    function frame(T) { raf = 0; if (W && lanes.length && paint(T) && seen) kick(); }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function mark() { [].forEach.call(ol.children, function (li, i) { li.firstChild.setAttribute('aria-pressed', i === lit); }); var l = lanes[lit]; $('.fm-far').textContent = l.na + ' to ' + l.nb + ' averages ' + miles(l.miles) + ' miles by road.'; }
    // a lane lit out of sight is no use: when under 80 percent of the map shows, or an end of the lit lane does not, the map comes back under the header
    function look() {
      var r = cv.getBoundingClientRect(), hd = document.querySelector('.hd'), h = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0, a = Math.max(r.top, h), b = Math.min(r.bottom, innerHeight), l = lanes[lit]; if (!l || !to) return;
      var out = [l.a, l.b].some(function (p) { var y = r.top + H / 2 + (p[1] - to.y) * to.s; return y < a + 8 || y > b - 8; });
      if (out || b - a < .8 * Math.min(r.height, innerHeight - h)) scrollTo({ top: scrollY + r.top - h, behavior: still.matches ? 'auto' : 'smooth' });
    }
    function light(i) { if (i === lit) return; lit = i; litAt = still.matches ? -1e5 : performance.now(); if (performance.now() - t0 < 1500) t0 = -1e5; mark(); aim(true); kick(); }
    // the lanes on the map can be pointed at or tapped too
    function hit(e, far) { var r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, best = far, k = -1; if (!cam) return -1; lanes.forEach(function (l, i) { for (var t = 0; t <= 1; t += .04) { var q = xy(pt(l, t)), d = Math.hypot(q[0] - x, q[1] - y); if (d < best) { best = d; k = i; } } }); return k; }
    cv.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var i = hit(e, 12); cv.style.cursor = i < 0 ? '' : 'pointer'; if (i >= 0) light(i); }); cv.addEventListener('click', function (e) { var i = hit(e, 26); if (i >= 0) light(i); });

    box.classList.add('fm-up'); group = info[ORDER[0]].from[0]; size(); show();
    new ResizeObserver(function () { if (cv.clientWidth !== W || cv.clientHeight !== H) { size(); kick(); } }).observe(cv);
    if (document.fonts) document.fonts.load('800 16px Overpass').then(kick);
    api.at = function () { return { industry: ORDER[at], group: group, list: list, lit: lit, near: near, ends: lanes.length && to ? [lanes[lit].a, lanes[lit].b].map(function (p) { return H / 2 + (p[1] - to.y) * to.s; }) : [], lanes: lanes.length, net: net.length, moving: !!raf, names: names, zoom: zoomB.hidden ? null : [zoomB.offsetLeft, zoomB.offsetTop, zoomB.offsetLeft + zoomB.offsetWidth, zoomB.offsetTop + zoomB.offsetHeight], size: [W, H] }; };
  }
  window.EFGFrontMap = api;
})();
