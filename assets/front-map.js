// The freight map on Home. <section data-front-map>: all open deck freight together, then 27 industries to pick by hand, the lanes of the picked one on a canvas, the same lanes in words beside it.
// Figures come from assets/freight-data.js (guide: tools/FREIGHT-MAP.md), outlines from assets/front-land.json. index.html carries the first view in words, so the page reads without this script.
//   pale lines   the 650 busiest lanes between areas for that freight, 1,000 for all of it together
//   orange       the lanes in the list, one of them lit with its arrow and its two ends named
//   the land     assets/front-land.json (tools/make-front-land.js): the country in full, its neighbours and the lakes darker behind it
//   lighter     the states an official source names for that freight, where one does (assets/front-guide.json, tools/front-guide-words.js)
// Each industry's section under the map (.fm-guide) and its own lanes come from assets/front-guide.json, fetched when somebody reaches for the picker. The first view has none: the list of industries stands in its place.
// The canvas is the whole first screen on a computer. The country sits in the part the words leave free, and the sea runs on under them.
// The country is always shown whole: no zoom, no pinch, no panning. A tap or a click on a state, or its name in the state list, lights it: its five busiest lanes out (orange) and in (white) are drawn from it, and .fm-st says what leaves, what comes in and the usual trailer,
// for the freight picked. The figures come from assets/freight/tap-<group>.json (tools/make-front-states.js), fetched when a finger or a pointer first reaches the map. The same state, the sea, Clear or Escape puts the first map back.
// Tests: node tools/test-front-page.js
(function () {
  'use strict';
  // page: [short name, what it is, what the federal figures count for each of its groups, in the order of from[] in first.json]
  var SAY = {
    'all-open-deck': ['All open deck freight', 'Steel, pipe, tanks, lumber, machinery, boats and containers on one map. Pick an industry to see its own lanes.', ['']],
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
  // the first view: every industry's freight together, from first.open. It is not an industry, so it has no page and no section of its own
  var ALL = 'all-open-deck';
  // the list, in the order that puts first what ships open deck most often and what a buyer knows at once (Luke, Dec 27, 2026). index.html has the same order in its plain links, and its four photographs are the first four
  var LIST = 'steel-metals building-materials lumber machinery equipment-rental agricultural-equipment precast pipe-tube brick-block-pavers truck-bodies-trailers tanks-vessels conveyors-material-handling modular-buildings hvac-rooftop-units containers-storage-units aggregates-crushing-equipment guardrail-highway-products crane-mats-timber formwork-scaffold utility-poles-towers transformers-electrical solar-racking wind-energy data-center nursery-landscape playground-site-furnishings boats-marine'.split(' ');
  // the arrows keep to that order as closely as they can: a few industries stand up to two places away from it, so that two in a row never share a federal group or open on the same lit lane, and every tap draws a different map
  var ORDER = 'all-open-deck steel-metals building-materials lumber machinery precast equipment-rental pipe-tube agricultural-equipment brick-block-pavers truck-bodies-trailers tanks-vessels conveyors-material-handling modular-buildings hvac-rooftop-units containers-storage-units guardrail-highway-products aggregates-crushing-equipment formwork-scaffold crane-mats-timber utility-poles-towers transformers-electrical solar-racking data-center wind-energy playground-site-furnishings nursery-landscape boats-marine'.split(' ');
  var ROWS = 6, NET = 650;
  // everything together lists and lights three times as many lanes, on a fuller network
  function count(group) { return group === 'open' ? 18 : ROWS; }
  // a freight opens on states, or on cities where its states are six short hops in one corner. A tab picked by hand stays picked
  var CITIES = { steel: 1, open: 1 };
  function opens(group, entry) { return CITIES[group] || entry && entry.into && entry.into.cities ? 'long' : 'states'; }
  // the lanes to list: both ends in the lower 48, a pair of places once, in its busier direction, and none the source marks as doubtful. A pair whose busier direction is doubtful is left out whole. The page says so under the list (.fm-src)
  function off(first, layer, i) { return /^(AK|HI)$/.test(layer === 'states' ? first.states[i][0] : first.areas[i][2]); }
  function rows(F, first, group, list) { var y = list === 'states' ? 'states' : 'areas', had = {}; return F.lanes(first, group, list).filter(function (l) { if (off(first, y, l.from) || off(first, y, l.to) || had[l.to + ' ' + l.from]) return false; had[l.from + ' ' + l.to] = true; return l.jump === false; }).slice(0, count(group)); }
  // under 1,000 tons is never printed as a number
  function tons(k) { return k < 1 ? 'under 1,000' : (Math.round(k) * 1000).toLocaleString('en-US'); }
  function miles(m) { return (m < 100 ? m : Math.round(m / 10) * 10).toLocaleString('en-US'); }
  function trailers(a) { a = a.map(function (t, i) { return i && t !== 'RGN' ? t.toLowerCase() : t; }); return a[0] + (a.length > 1 ? ', also ' + (a.length > 2 ? a.slice(1, -1).join(', ') + ' or ' : '') + a[a.length - 1] : ''); }
  // on the row and on the map a metro area goes by its name alone; the state letters are in the label read aloud
  function ends(first, list, l) { return [l.from, l.to].map(function (i) { return list === 'states' ? first.states[i][1] : first.areas[i][1]; }); }
  // an industry with places of its own: the lanes made for it by tools/make-front-guide.js, in the shape rows() gives. Null: the whole federal group
  function cut(F, first, entry, group, list) { var y = list === 'states' ? 'states' : 'areas', c = entry && entry.lanes && entry.lanes[group]; return c && c[list].length ? c[list].map(function (r) { return { from: r[0], to: r[1], tons: r[2], miles: r[3], jump: false, name: F.name(first, y, r[0]) + ' to ' + F.name(first, y, r[1]) }; }) : null; }
  // for the panel of a state: whole figures in words, and short ones for its rows
  function big(k) { return k < 1 ? 'under 1,000 tons' : k >= 999.5 ? (k / 1000).toFixed(1) + ' million tons' : Math.round(k) + ',000 tons'; }
  function short(k) { return k >= 999.5 ? (k / 1000).toFixed(1) + 'M' : Math.round(k) + 'K'; }
  function join(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  // the section as it stands on the page; tools/make-front-guide.js writes the first one with this too
  var PARTS = ['When the trailer changes', 'Loading', 'Securing', 'Cover', 'Permits', 'Send us', 'Busiest states'];
  // the line that calls the sizes typical stands only under a section that gives one: in the table, or in what to send us (boats)
  function sized(e) { return e.rows.map(function (r) { return r[2]; }).concat(e.parts[5]).some(function (x) { return /\d (ft|in|lb|tons|gallons)\b/.test(x); }); }
  function guide(e) {
    function t(x) { return x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/(\d) (ft|in|lb|tons|kW|kVA)\b/g, '$1\u00a0$2').replace(/\{(\d+) CFR ([\d.]+)\}/g, function (m, a, b) { return '<a href="https://www.ecfr.gov/current/title-' + a + '/section-' + b + '">' + a + ' CFR ' + b + '</a>'; }); }
    function told(a, b) { return '<dl class="fg-d">' + e.parts.slice(a, b).map(function (p, i) { return '<div><dt>' + PARTS[a + i] + '</dt><dd>' + t(p) + '</dd></div>'; }).join('') + '</dl>'; }
    // on a computer: the table and when the trailer changes on the left, the rest on the right, so both sides end close together
    return '<div class="fg-l"><table class="fg-t"><thead><tr><th scope="col">Freight</th><th scope="col">Usual trailer</th><th scope="col">What decides it</th></tr></thead><tbody>' + e.rows.map(function (r) { return '<tr><th scope="row">' + t(r[0]) + '</th><td>' + t(r[1]) + '</td><td>' + t(r[2]) + '</td></tr>'; }).join('') + '</tbody></table>' + told(0, 1) + (sized(e) ? '<p class="fg-n">Sizes and weights are typical, for planning. The piece you ship decides.</p>' : '') + '</div>' + told(1);
  }
  // why these lanes: the places, who says so, and how the list is made
  function why(first, name, e, list) { var i = e.into, city = list !== 'states' && i.whoCities; return ['Lanes for ' + low(name) + (i.out ? ' out of ' : ' into ') + (city ? i.whoCities : i.who) + (city ? '' : ': ' + join(i.st.map(function (c) { return first.states.find(function (s) { return s[0] === c; })[1]; }))) + ' (', i.by, '). The busiest for each ' + (city ? 'area' : 'state') + ', then the next busiest.']; }
  function low(w) { return w.charAt(0).toLowerCase() + w.slice(1); }
  function counted(k, group, from) { if (k === ALL) return 'Five federal groups, each counted once. Precast, brick, transformers, trailers, modular buildings and nursery stock are not in these totals. Each has its own map.'; var x = SAY[k][2][from.indexOf(group)]; return x ? 'The federal figures count ' + x + ' with ' + WITH[group] + '.' : 'The federal figures do not name playground equipment. This is one of the two nearest groups.'; }
  var api = { opens: opens, SAY: SAY, ORDER: ORDER, LIST: LIST, ALL: ALL, ROWS: ROWS, count: count, rows: rows, tons: tons, big: big, short: short, miles: miles, ends: ends, low: low, counted: counted, trailers: trailers, cut: cut, guide: guide, sized: sized, why: why };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  var box = document.querySelector('[data-front-map]'), F = window.EFGFreight; if (!box) return;
  var me = document.currentScript.src, still = matchMedia('(prefers-reduced-motion: reduce)');
  function $(s) { return box.querySelector(s); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ease(x) { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function out(x) { return 1 - Math.pow(1 - clamp(x), 3); }
  var off27 = false, late = setTimeout(fail, 20000);
  // no figures, no land, or something broke on the way: the words, the first view's lanes and the 27 links stand in
  function fail() { off27 = true; clearTimeout(late); var p = $('.fm-pick'); if (p) p.remove(); $('.fm-name').hidden = false; $('.fm-all').hidden = true; box.classList.remove('fm-up'); box.classList.add('fm-off'); }
  if (!F) return fail();
  F.group('open').catch(function () {}); // the first view's lanes, asked for while the land is still on its way
  Promise.all([F.first(), fetch(new URL('front-land.json', me)).then(function (r) { if (!r.ok) throw 0; return r.json(); })]).then(function (r) { start(r[0], r[1]); }).catch(function (e) { fail(); if (e && e.stack) setTimeout(function () { throw e; }); });

  function start(first, LAND) {
    if (off27) return; clearTimeout(late);
    var info = {}; first.industries.forEach(function (i) { info[i.page.replace('-freight.html', '')] = i; }); info[ALL] = { from: ['open'], trailers: first.open.trailers };
    var at = 0, group, list, byTab = false, BOOK = null, goal = [], US = LAND.states, lanes = [], net = [], lit = 0, ask = 0;
    var cv = $('canvas'), cx = cv.getContext('2d'), ol = $('.fm-rows'), cover = $('.fm-cover'), mapBox = $('.fm-map'), askBox = $('.fm-ask'), capBox = $('.fm-nt'), panel = $('.fm-st'), yourB = $('.fm-your b'), yourS = $('.fm-your label').appendChild(el('select')), status = $('.fm-status');

    // after a click the page may move under a mouse that lies still: what comes to lie under it was not pointed at
    var rest = null; function moved(e) { if (rest && Math.hypot(e.clientX - rest[0], e.clientY - rest[1]) < 6) return false; rest = null; return true; }
    /* ---- the controls ---- */
    var pick = el('div', 'fm-pick'), prev = el('button', 'fm-prev'), next = el('button', 'fm-next'), lab = el('label', 'fm-sel'), sel = el('select');
    prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous industry'); next.setAttribute('aria-label', 'Next industry'); sel.id = 'fm-industry'; sel.setAttribute('aria-label', 'Industry');
    var shown = el('b'); shown.setAttribute('aria-hidden', 'true'); lab.appendChild(shown);
    var all = $('.fm-all'), grid = el('ul', 'fm-cols'), press = []; all.textContent = ''; all.appendChild(el('h3', '', 'All ' + (ORDER.length - 1) + ' industries')); all.appendChild(grid); all.hidden = false;
    // everything together stands first, above the 27, in both lists
    (function () { var p = el('option', '', SAY[ALL][0]), b = el('button', 'fm-every', SAY[ALL][0]); p.value = 0; sel.appendChild(p); b.type = 'button'; press[0] = b; b.addEventListener('click', function () { choose(0); look(true); }); all.insertBefore(b, grid); })();
    LIST.forEach(function (k) { var i = ORDER.indexOf(k), p = el('option', '', SAY[k][0]), li = el('li'), b = el('button', '', SAY[k][0]); p.value = i; sel.appendChild(p); b.type = 'button'; press[i] = b; b.addEventListener('click', function () { choose(i); look(true); }); li.appendChild(b); grid.appendChild(li); });
    lab.appendChild(sel); pick.appendChild(prev); pick.appendChild(lab); pick.appendChild(next); $('.fm-name').after(pick); $('.fm-name').hidden = true;
    var gb = $('.fm-group b'), gs = el('select'); gs.setAttribute('aria-label', 'Show lanes for'); $('.fm-group').appendChild(gs); gs.addEventListener('change', function () { group = gs.value; if (!byTab) list = opens(group, entry()); show(); look(); });
    prev.addEventListener('click', function () { choose((at + ORDER.length - 1) % ORDER.length); }); next.addEventListener('click', function () { choose((at + 1) % ORDER.length); });
    sel.addEventListener('change', function () { choose(+sel.value); });
    var tabs = [].slice.call(box.querySelectorAll('.fm-tabs button')); tabs.forEach(function (b) { b.addEventListener('click', function () { byTab = true; if (list === b.value) return; list = b.value; show(); look(); }); }); $('.fm-tabs').hidden = false;
    // a phone shows the three busiest lanes. The rest, the note and the source are one tap away (front.css, .fm-short)
    var lower = $('.fm-under'), restB = $('.fm-rest');
    restB.addEventListener('click', function () { var shut = lower.classList.toggle('fm-short'); restB.setAttribute('aria-expanded', String(!shut)); restB.textContent = shut ? 'More lanes and the source' : 'Show less'; if (shut) restB.scrollIntoView({ block: 'center' }); });

    // the arrows and the list above the map never move the page: the arrow stays under the thumb. Only the 27 names further down bring the map back into view
    // the 27 sections and their lanes come with the first touch of the picker. If they take over four seconds the map moves on without them, and they join it when they are here
    var asked = null, book = $('.fm-guide'), flipped = false, turnTo = 0;
    function entry() { return BOOK && BOOK[ORDER[at]]; }
    function fetchBook() { return asked || (asked = fetch(new URL('front-guide.json' + new URL(me).search, me)).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { BOOK = j; }).catch(function () { asked = null; })); }
    [pick, all].forEach(function (b) { ['pointerenter', 'touchstart', 'focusin'].forEach(function (n) { b.addEventListener(n, function () { fetchBook(); }, { passive: true }); }); });
    function choose(i) {
      at = i; sel.value = i; shown.textContent = SAY[ORDER[i]][0]; var mine = ++turnTo, drawn = false;
      function go() { if (mine !== turnTo || drawn && !BOOK) return; var again = drawn; drawn = true; group = info[ORDER[i]].from[0]; if (!byTab) list = opens(group, entry()); if (!flipped) { flipped = true; if (!restB.offsetParent) book.open = true; } show(!again); if (!again) seen(); }
      if (BOOK) return go(); setTimeout(function () { if (!drawn) go(); }, 4000); fetchBook().then(function () { if (!drawn || BOOK) go(); });
    }
    // the one exception: a phone held sideways and scrolled a little, with the lit lane gone up under the header. The whole cover fits that screen, so it comes back once and then stands still
    function seen() {
      if (!wide || W > 999 || !to) return; var hd = document.querySelector('.hd'), h = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0, r = cv.getBoundingClientRect(), l = lanes[lit], p = pick.getBoundingClientRect();
      if (p.top < h || p.bottom > innerHeight || [l.a, l.b].some(function (e) { var y = r.top + (my() + (e[1] - to.y) * to.s) * Z; return y < h + 8 || y > innerHeight - 8; })) scrollTo(0, scrollY + cover.getBoundingClientRect().top - h);
    }
    function show(told) {
      var k = ORDER[at], I = info[k], G = F.what(first, group), own = entry(), mineToo = cut(F, first, own, group, list), into = mineToo && own.into, link = $('.fm-link'), many = I.from.length > 1;
      sel.value = at; shown.textContent = SAY[k][0]; press.forEach(function (b, i) { b.setAttribute('aria-pressed', i === at); });
      $('.fm-of').textContent = SAY[k][0]; $('.fm-kind').textContent = low(G.name) + (into ? (into.out ? ' out of ' : ' into ') + (list !== 'states' && into.cities ? 'six metro areas' : join(into.st)) : ''); $('.fm-the').hidden = !!into; $('.fm-most').textContent = into ? 'busy' : 'busiest'; $('.fm-lead').textContent = into ? 'Busy' : 'Busiest'; goal = into && !(list !== 'states' && into.cities) ? into.st : [];
      var because = $('.fm-why'); because.hidden = !into; if (into) { var bits = why(first, G.name, own, list), src = el('a', '', bits[1]); src.href = into.url; because.textContent = bits[0]; because.appendChild(src); because.appendChild(document.createTextNode(bits[2])); }
      if (own && $('.fm-gd').dataset.of !== k) { $('.fm-gd').innerHTML = guide(own); $('.fm-gd').dataset.of = k; } book.hidden = !own; box.classList.toggle('fm-many', k === ALL); $('.fm-say').textContent = SAY[k][1]; $('.fm-trailer').textContent = trailers(I.trailers); link.textContent = SAY[k][3] || SAY[k][0] + ' freight'; if (I.page) link.href = I.page;
      $('.fm-label').textContent = G.label + '.'; $('.fm-holds').textContent = G.holds; $('.fm-counted').textContent = counted(k, group, I.from);
      gb.textContent = low(G.name); gs.hidden = !many; $('.fm-group').classList.toggle('many', many); gs.textContent = ''; if (many) { I.from.forEach(function (g) { var o = el('option', '', F.what(first, g).name); o.value = g; gs.appendChild(o); }); gs.value = group; }
      tabs.forEach(function (b) { b.setAttribute('aria-pressed', b.value === list); });
      lanes = mineToo || rows(F, first, group, list); var most = lanes[0].tons, layer = list === 'states' ? 'states' : 'areas';
      ol.textContent = '';
      lanes.forEach(function (l, i) {
        var li = el('li'), b = el('button'), e = ends(first, list, l), bar = el('i'); b.type = 'button'; b.appendChild(el('span', 'n', e[0] + ' to ' + e[1])); b.appendChild(el('span', 't', tons(l.tons) + ' tons')); bar.style.setProperty('--w', (l.tons / most).toFixed(3)); b.appendChild(bar);
        b.setAttribute('aria-label', l.name + ', ' + tons(l.tons) + ' tons, about ' + miles(l.miles) + ' miles by road on average');
        b.addEventListener('pointerenter', function (e) { if (!st && e.pointerType === 'mouse' && moved(e)) light(i); }); b.addEventListener('click', function (e) { rest = [e.clientX, e.clientY]; if (st) clear(); light(i); look(); }); b.addEventListener('focus', function () { if (!st && b.matches(':focus-visible')) light(i); });
        li.appendChild(b); ol.appendChild(li);
        var A = first[layer][l.from], B = first[layer][l.to], n = A.length; l.a = [A[n - 2], A[n - 1]]; l.b = [B[n - 2], B[n - 1]]; l.w = 1.6 + 2.4 * Math.sqrt(l.tons / most); l.na = e[0]; l.nb = e[1]; l.ca = layer === 'states' ? A[0] : ''; l.cb = layer === 'states' ? B[0] : ''; curve(l);
      });
      if (st) state(st); else cv.setAttribute('aria-label', 'Map of the United States. The lanes listed for ' + low(G.label) + ', drawn in orange. The same lanes are in words below it.');
      if (W) textEdge(); lit = 0; mark(); aim(); t0 = performance.now(); litAt = t0 + 550 + lanes.length * 110; namesAt = litAt; if (still.matches) t0 = litAt = namesAt = -1e5;
      if (told) status.textContent = SAY[k][0] + '. First lane listed: ' + lanes[0].name + ', ' + tons(lanes[0].tons) + ' tons.';
      var mine = ++ask, g = group;
      F.group(g).then(function (f) { if (mine !== ask) return; net = web(f, into); netAt = still.matches ? -1e5 : performance.now(); kick(); }).catch(function () { if (mine === ask) { net = []; kick(); } });
      kick();
    }
    var nets = {};
    function web(f, into) {
      // with places of its own, only the lanes that go there (or leave there), so the pale lines tell the same story as the orange ones
      var id = f.id + (into ? (into.out ? '>' : '<') + into.st : ''); if (nets[id]) return nets[id];
      var L = F.all(f, 'areas').filter(function (l) { return !off(first, 'areas', l.from) && !off(first, 'areas', l.to) && (!into || first.areas[into.out ? l.from : l.to][2].split('-').some(function (c) { return into.st.indexOf(c) >= 0; })); }).slice(0, f.id === 'open' ? 1000 : NET);
      // three weights, by tons: the busiest 45 lanes, the next 135, the rest. With everything together twice as many of each
      L.forEach(function (l, i) { var A = first.areas[l.from], B = first.areas[l.to]; l.a = [A[4], A[5]]; l.b = [B[4], B[5]]; curve(l); if (f.id === 'open') i = i / 2; l.o = i < 45 ? .46 : i < 180 ? .28 : .14; l.t = i < 45 ? 1.75 : i < 180 ? 1 : .5; });
      // the cities most of that freight passes through, to name on the map
      var sum = {}; L.forEach(function (l) { [l.from, l.to].forEach(function (i) { if (first.areas[i][3] === 'metro') sum[i] = (sum[i] || 0) + l.tons; }); });
      L.hubs = Object.keys(sum).sort(function (a, b) { return sum[b] - sum[a]; }).slice(0, 40).map(function (i) { var A = first.areas[i]; return { n: A[1], p: [A[4], A[5]] }; });
      return nets[id] = L;
    }

    /* ---- the map ---- */
    function curve(l) { var x = l.b[0] - l.a[0], y = l.b[1] - l.a[1], d = Math.hypot(x, y) || 1, bend = Math.min(70, 6 + d * .17); l.d = d; l.m = [(l.a[0] + l.b[0]) / 2 - y / d * bend, (l.a[1] + l.b[1]) / 2 + x / d * bend]; }
    function pt(l, t) { var u = 1 - t; return [u * u * l.a[0] + 2 * u * t * l.m[0] + t * t * l.b[0], u * u * l.a[1] + 2 * u * t * l.m[1] + t * t * l.b[1]]; }
    var codes = Object.keys(US), land = {}, P = {}; codes.forEach(function (c) { land[c] = new Path2D(US[c][5]); });
    ['land', 'prov', 'lakes', 'inland', 'lines', 'coast'].forEach(function (k) { P[k] = new Path2D(LAND[k]); });
    P.country = new Path2D(codes.map(function (c) { return US[c][5]; }).join(''));
    // Z is the zoom the site puts on wide screens: boxes are measured with it, the canvas is drawn without it
    // V is the part of the canvas the country sits in: all of it on a phone, right of the words on a computer
    var W = 0, H = 0, Z = 1, V = { l: 0, t: 0, r: 0, b: 0, h: 0 }, dpr = 1, small = false, wide = false, cam = null, from = null, to = null, camAt = -1e5, noteL = 0, wordsR = 0, lift = 0, t0 = 0, litAt = 0, namesAt = 0, netAt = 0, raf = 0;
    function fit(b, px, py) { var s = Math.min((V.r - V.l - 2 * px) / (b[2] - b[0]), (V.h - V.t - 2 * py) / (b[3] - b[1])); return { s: s, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; }
    function country() { return fit([10, 8, 958, 594], small ? 5 : 8, small ? 4 : 8); }
    // the whole country, always. On a phone it moves up while a state is picked, into the room the map has to spare, so the state's figures stand on the same screen
    function aim() {
      if (!W) return; var w = country(); w.y += lift / 2 / w.s;
      if (to && Math.abs(w.s - to.s) < 1e-6 && Math.abs(w.y - to.y) < .01 && Math.abs(w.x - to.x) < .01) return kick();
      from = cam || w; to = w; camAt = still.matches || !cam ? -1e5 : performance.now(); kick();
    }
    // a big screen is drawn with fewer pixels while the map moves, and sharp again as soon as it rests
    function pixels(sharp) {
      var d = Math.min(2.5, (devicePixelRatio || 1) * Z, Math.sqrt((sharp ? 9e6 : 5e6) / (W * H || 1))); if (d === dpr) return;
      dpr = d; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); [under, over, web1].forEach(function (c) { c.canvas.width = cv.width; c.canvas.height = cv.height; }); landKey = webKey = '';
    }
    // how far the words reach over the map. The note names the freight, so it is measured again with every pick
    function textEdge() {
      var r = cv.getBoundingClientRect(), g = document.createRange(); function box4(s) { g.selectNodeContents(cover.querySelector(s)); return g.getBoundingClientRect(); }
      var n = box4('.fm-nt p:not([hidden])'), p = box4('.fm-top p'); noteL = (n.left - r.left) / Z; wordsR = (p.right - r.left) / Z; if (!onNote()) wordsR = Math.max(wordsR, (n.right - r.left) / Z);
    }
    function onNote() { return wide && noteL > V.l - W * .1; }
    function size() {
      W = cv.clientWidth; H = cv.clientHeight; Z = cv.getBoundingClientRect().width / W || 1; dpr = 0; pixels(true); small = W < 560; wide = getComputedStyle(mapBox).position === 'absolute';
      var r = cv.getBoundingClientRect(), a = askBox.getBoundingClientRect(), k = capBox.getBoundingClientRect(); V = wide ? { l: (a.right - r.left) / Z + W * .012, t: 6, r: W - W * .006, b: (k.top - r.top) / Z - 2 } : { l: 0, t: 0, r: W, b: H };
      textEdge();
      V.h = V.b; V.b -= lift; cam = to = null; aim();
    }
    function ribbon(l, t, w) {
      // w is in screen pixels: thin where it leaves, full width where it arrives. The lit one ends in an arrow, 14 px at most and never more than about a sixth of the lane
      var L = [], R = [], n = 26, i, r, p, q, dx, dy, d, k, long = l.d * 1.04, px = l.on ? Math.min(14, Math.max(st && small ? 5.5 : 9, long * cam.s * .15)) : 0, head = px / cam.s, stop = 1 - head / long, e = Math.min(t, stop);
      if (px) w = Math.min(w, px * .42);
      for (i = 0; i <= n; i++) { r = e * i / n; p = pt(l, r); q = pt(l, r + .01); dx = q[0] - p[0]; dy = q[1] - p[1]; d = Math.hypot(dx, dy) || 1; k = w / cam.s * (.2 + .3 * r); L.push([p[0] - dy / d * k, p[1] + dx / d * k]); R.push([p[0] + dy / d * k, p[1] - dx / d * k]); }
      if (px && t >= stop) { p = pt(l, stop - .01); q = l.b; dx = q[0] - p[0]; dy = q[1] - p[1]; d = Math.hypot(dx, dy) || 1; k = head * .5; L.push([p[0] - dy / d * k, p[1] + dx / d * k], q); R.push([p[0] + dy / d * k, p[1] - dx / d * k]); }
      cx.beginPath(); L.concat(R.reverse()).forEach(function (p, i) { cx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); cx.closePath(); if (px) { cx.lineWidth = (st && small ? 2.4 : 4) / cam.s; cx.strokeStyle = '#16191C'; cx.stroke(); } cx.fill(); return px;
    }
    function mx() { return V.l + (V.r - V.l) / 2; } function my() { return V.t + (V.h - V.t) / 2; }
    function xy(p) { return [mx() + (p[0] - cam.x) * cam.s, my() + (p[1] - cam.y) * cam.s]; }
    function onMap(k) { var s = dpr * cam.s; cx.setTransform(s / k, 0, 0, s / k, dpr * mx() - cam.x * s, dpr * my() - cam.y * s); }
    function onGlass() { cx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    // while the map lies still the land and the settled pale lanes are drawn once, on sheets of their own, and laid down again each frame
    function sheet() { return document.createElement('canvas').getContext('2d'); }
    var under = sheet(), over = sheet(), web1 = sheet(), landKey = '', webKey = '', webNet = null, webN = 0;
    function on(c, draw) { var was = cx; cx = c; draw(); cx = was; }
    function wipe() { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.clearRect(0, 0, cv.width, cv.height); cx.lineJoin = cx.lineCap = 'round'; }
    function lay(c) { cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.drawImage(c.canvas, 0, 0); }
    // back to front: neighbours, lakes, the country; then, over the two states of the lit lane, state lines and coast
    function ground() { var k = 10 / cam.s; onGlass(); cx.globalAlpha = 1; cx.fillStyle = SEA; cx.fillRect(0, 0, W, H); onMap(10); cx.lineJoin = cx.lineCap = 'round'; cx.fillStyle = '#292F35'; cx.fill(P.land); cx.strokeStyle = SEA; cx.lineWidth = k; cx.stroke(P.prov); cx.fillStyle = SEA; cx.fill(P.lakes); cx.fillStyle = '#3A444D'; cx.fill(P.country); cx.fillStyle = '#4A5762'; if (!st) goal.forEach(function (c) { cx.fill(land[c]); }); }
    function edges() { var k = 10 / cam.s; onMap(10); cx.fillStyle = cx.strokeStyle = SEA; cx.fill(P.inland); cx.lineWidth = (small ? 1 : 1.3) * k; cx.stroke(P.lines); cx.strokeStyle = '#82909B'; cx.lineWidth = (small ? .7 : 1) * k; cx.stroke(P.coast); }
    function thread(l, p) { cx.globalAlpha = l.o * p; cx.lineWidth = l.t * (small ? .7 : 1) / cam.s; cx.beginPath(); cx.moveTo(l.a[0], l.a[1]); cx.quadraticCurveTo(l.m[0], l.m[1], l.b[0], l.b[1]); cx.stroke(); }
    // names: [words, left, top, right, bottom, x and y of its own dot]. dots: every dot on the map, [x, y, name]
    var taken = [], names = [], dots = [], turn = [], turnOf = null, turnAt = '', seek = null;
    function gap(r, q) { return Math.hypot(Math.max(r[0] - q[0], 0, q[0] - r[2]), Math.max(r[1] - q[1], 0, q[1] - r[3])); }
    // how much nearer the words are to their own dot than to any other. Under CLEAR they could be read as the other one's name
    var CLEAR = 5, AIR = 4;
    function lead(r, p) { var own = gap(r, p), d = 1e3; dots.forEach(function (q) { if (Math.hypot(q[0] - p[0], q[1] - p[1]) > .5) d = Math.min(d, gap(r, q) - own); }); return d; }
    function free(r) { return r[0] >= V.l + 2 && r[2] <= V.r - 2 && r[1] >= V.t + 2 && r[3] <= V.b - 2 && !taken.some(function (t) { return r[0] < t[2] + 7 && t[0] < r[2] + 7 && r[1] < t[3] + 2 && t[1] < r[3] + 2; }); }
    // where dots stand too close for that, an end of the lit lane is named a little way off, with a thin line from the name to its dot, as an atlas names New Jersey
    function meet(a, b, c, d) { function side(p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) > 0; } return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b); }
    // a thin line from a to b, anywhere along it, over a name or within AIR of one. Only the two ends of the lit lane, which are always written, may come closer, never onto the name, where 4 leaves them no place: a name's box already has room under its letters
    function strikes(a, b, l, t, r, m) { var lo = 0, hi = 1; [[a[0], b[0] - a[0], l - AIR, r + AIR], [a[1], b[1] - a[1], t - AIR, m + AIR]].forEach(function (k) { if (!k[1]) { if (k[0] <= k[2] || k[0] >= k[3]) hi = -1; return; } var u = (k[2] - k[0]) / k[1], v = (k[3] - k[0]) / k[1]; lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v)); }); return lo < hi; }
    function leader(p, w, px, clear, room, cross, step) {
      var best = 1e9, hit = null, x, y; function far(q, a, b) { var u = b[0] - a[0], v = b[1] - a[1], t = clamp(((q[0] - a[0]) * u + (q[1] - a[1]) * v) / (u * u + v * v || 1)); return Math.hypot(a[0] + u * t - q[0], a[1] + v * t - q[1]); }
      for (y = p[1] - 76; y < p[1] + 76; y += step || 4) for (x = p[0] - w - 60; x < p[0] + 60; x += 6) {
        var q = [x, y, x + w, y + px * 1.1], e = [Math.max(x, Math.min(x + w, p[0])), Math.max(y, Math.min(q[3], p[1]))], d = gap(q, p); if (d < 14 || d > 70 || d >= best || !free(q) || onLine(q)) continue;
        // its line runs over no other name, and over or close past no other such line unless nothing else is left
        if (!cross && names.some(function (o) { return o[7] && (meet(p, e, [o[5], o[6]], o[7]) || cross !== 0 && (far(o[7], p, e) < 9 || far(e, [o[5], o[6]], o[7]) < 9)); })) continue;
        if (names.some(function (o) { return strikes(p, e, o[1], o[2], o[3], o[4]); })) continue;
        if (dots.some(function (o) { return Math.hypot(o[0] - p[0], o[1] - p[1]) > .5 && (gap(q, o) < 10 || far(o, p, e) < (room || 8)); }) || clear && clear.some(function (o) { return gap(q, o) < 3 || Math.hypot(o[0] - p[0], o[1] - p[1]) > 10 && far(o, p, e) < 4; })) continue;
        best = d; hit = [q, e];
      }
      return hit;
    }
    function packed() { return small && list === 'states' && lanes.length > ROWS; }
    // how hard the thin lines are to follow: one for each, ten more where it crosses another or a listed lane that is not its own, or runs within 12 of another dot
    function tangle() {
      var L = names.filter(function (m) { return m[7]; }), n = L.length;
      L.forEach(function (m, i) {
        var p = [m[5], m[6]], e = m[7];
        L.slice(i + 1).forEach(function (o) { if (meet(p, e, [o[5], o[6]], o[7])) n += 10; });
        lanes.forEach(function (l) { if (l.na === m[0] || l.nb === m[0]) return; for (var t = 0; t < 12; t++) if (meet(p, e, xy(pt(l, t / 12)), xy(pt(l, (t + 1) / 12)))) { n += 10; return; } });
        dots.forEach(function (q) { if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1) return; for (var t = 0; t <= 20; t++) if (Math.hypot(p[0] + (e[0] - p[0]) * t / 20 - q[0], p[1] + (e[1] - p[1]) * t / 20 - q[1]) < 12) { n += 10; return; } });
      });
      return n;
    }
    // how badly a name sits on a phone, where the lanes run close together: every few pixels of a listed lane under it, and standing within 8 of the edge of the screen
    var paths = [], tight = false;
    function crowd(r) { if (!small) return 0; var n = r[0] < 8 || r[2] > W - 8 ? 3 : 0; paths.forEach(function (q) { if (q[0] > r[0] - 3 && q[0] < r[2] + 3 && q[1] > r[1] - 2 && q[1] < r[3] + 2) n++; }); return n; }
    // a name beside its dot: right, left, above, below or between, the first place that is free and plainly its own; else no name. must: the two ends of the lit lane are always written, in the best place there is. near: its line may start right beside another dot, for a small state and its busiest lane, and for a listed state that has only room for its letters
    // a name does not stand on the thin line of another, or close by it
    function onLine(q) { return names.some(function (o) { return o[7] && strikes([o[5], o[6]], o[7], q[0], q[1], q[2], q[3]); }); }
    function tag(words, p, px, color, weight, must, away, clear, dry, full, near) {
      cx.font = weight + ' ' + px + 'px Overpass,sans-serif'; var w = cx.measureText(words).width, g = px * .62 + (must ? 5 : 1), up = -g - px, S = [[g, -px * .55], [-g - w, -px * .55], [-w / 2, up], [-w / 2, g], [g, -px * 1.4], [g, px * .35], [-g - w, -px * 1.4], [-g - w, px * .35], [-px * .5, up], [px * .5 - w, up], [-px * .5, g], [px * .5 - w, g]], r = null, best = -1e9;
      if (away) S.sort(function (a, b) { function d(s) { return (s[0] + w / 2) * away[0] / (w / 2 + g) + (s[1] + px * .55) * away[1] / (px + g); } return d(b) - d(a); });
      function cut(r) { var e = must ? 1 : 4; return clear && clear.some(function (q) { return q[0] > r[0] - e && q[0] < r[2] + e && q[1] > r[1] - 3 && q[1] < r[3] + 3; }); }
      S = S.map(function (s) { return [p[0] + s[0], p[1] + s[1], p[0] + s[0] + w, p[1] + s[1] + px * 1.1]; });
      // at the edge of the map a name above or below its dot slides in until it fits
      [up, g].forEach(function (y) { [V.l + 3, V.r - w - 3].forEach(function (x) { if (p[0] > x - 4 && p[0] < x + w + 4) S.push([x, p[1] + y, x + w, p[1] + y + px * 1.1]); }); });
      // of those places, the one that covers least of the listed lanes and does not crowd the edge of the screen; the first one where they are even
      var least = 1e9; S.forEach(function (q) { if (!free(q) || onLine(q) || lead(q, p) < CLEAR || cut(q)) return; var n = crowd(q); if (n < least) { least = n; r = q; } });
      // a listed end with no room beside it is named from a little way off too, over a pale stretch of a lane if there is no other place (Cleveland, between Chicago, Buffalo and New York)
      var hint = !r && !must && weight === 700; if (!r && !must && !hint) return false;
      // on the narrowest phones, and on every phone with everything together, a crowded state goes by its letters beside its dot, before a line is drawn to its name. With everything together the line, where one is needed, goes to the letters too, so it is short, and it never crosses another
      var brief = hint && !full && (W < 380 || packed()) && list === 'states' && codes.find(function (c) { return US[c][0] === words; }); if (brief && tag(brief, p, px, color, weight, must, away, clear, dry, words)) return true; if (hint && full && !packed() && !near) return false;
      var led = !r && (leader(p, w, px, hint ? paths : clear) || must && (leader(p, w, px, clear, 0, false, 2) || (tight = true) && (leader(p, w, px, clear, 0, 0) || (AIR = 2) && leader(p, w, px, clear, 0, false, 2) || (AIR = .5) && leader(p, w, px, clear, 0, 0, 2)))) || hint && !r && (leader(p, w, px, null, 6) || !packed() && leader(p, w, px, null, 6, true)) || near && !r && leader(p, w, px, null, 2.5, true); AIR = 4; if (led) r = led[0]; else if (hint) return false;
      if (!r) S.forEach(function (q) { var x = Math.max(V.l + 4, Math.min(V.r - w - 4, q[0])), y = Math.max(V.t + 4, Math.min(V.b - px * 1.1 - 4, q[1])), k = [x, y, x + w, y + px * 1.1], n = Math.min(lead(k, p), 12) - (cut(k) ? 6 : 0) - (free(k) ? 0 : 40) - gap(k, p) / 4; if (n > best) { best = n; r = k; } });
      taken.push(r); names.push([full || words].concat(r, p, led ? [led[1]] : [])); if (dry) return true; if (led) [[must ? 4 : 3, '#16191C'], [must ? 1.4 : 1, color]].forEach(function (k) { cx.lineWidth = k[0]; cx.strokeStyle = k[1]; cx.beginPath(); cx.moveTo(p[0], p[1]); cx.lineTo(led[1][0], led[1][1]); cx.stroke(); }); if (led) dot(p, must ? 4.5 : 2.6, must ? '#fff' : '#E9EDEF'); cx.textAlign = 'left'; cx.textBaseline = 'top'; cx.lineJoin = 'round'; cx.lineWidth = px * .3; cx.strokeStyle = weight > 400 ? 'rgba(22,25,28,.92)' : 'rgba(45,53,60,.9)'; cx.strokeText(words, r[0], r[1]); cx.fillStyle = color; cx.fillText(words, r[0], r[1]); return true;
    }
    function dot(q, r, fill) { cx.beginPath(); cx.arc(q[0], q[1], r, 0, 7); cx.fillStyle = fill; cx.fill(); cx.lineWidth = 1.5; cx.strokeStyle = '#1F2328'; cx.stroke(); }
    // the other states, small and grey, where nothing else stands
    function quiet(line, skip) {
      cx.textAlign = 'center'; cx.textBaseline = 'middle'; var px = small ? 10.5 : Math.round(Math.min(17, 8 + (V.r - V.l) / 190)); cx.font = '700 ' + px + 'px Overpass,sans-serif'; cx.lineWidth = 3;
      // a state by its whole name where that fits inside it, else by its letters, else not at all
      codes.forEach(function (c) { var u = US[c], w = u[3] * cam.s, h = u[4] * cam.s, q = xy([u[1], u[2]]); if (skip(c) || h < px * 1.9) return;
        (small ? [c] : [u[0], c]).some(function (words) { var m = cx.measureText(words).width / 2, r = [q[0] - m, q[1] - px * .6, q[0] + m, q[1] + px * .6]; if (m * 2 > w * (words === c ? .8 : .74) || !free([r[0] - 3, r[1] - 3, r[2] + 3, r[3] + 3]) || dots.some(function (d) { return gap(r, d) < 9; }) || line.some(function (p) { return p[0] > r[0] - 7 && p[0] < r[2] + 7 && p[1] > r[1] - 7 && p[1] < r[3] + 7; })) return false; taken.push(r); names.push([words].concat(r)); cx.strokeStyle = 'rgba(50,59,67,.85)'; cx.strokeText(words, q[0], q[1]); cx.fillStyle = '#93A0AA'; cx.fillText(words, q[0], q[1]); return true; }); });
    }
    function outline(c, color, w) { if (!c) return; onMap(10); cx.globalAlpha = 1; cx.lineJoin = 'round'; cx.strokeStyle = color; cx.lineWidth = w * 10 / cam.s; cx.stroke(land[c]); }
    /* ---- one state: it lights up, its lanes grow out of it and into it, a few bright points run along them, and then all is still */
    var st = '', hov = '', TAP = null, st0 = 0, stL = [], fan = [], froze = 0, rowsIn = 0, hereAt = '', ahead = false, order = [];
    function drawState(T, calmed, key) {
      if (calmed && landKey !== key) { on(under, ground); on(over, function () { wipe(); edges(); }); landKey = key; }
      if (calmed) lay(under); else ground();
      var quick = still.matches, lit1 = quick ? 1 : clamp((T - st0) / 220), i, l, p, end = 260 + stL.length * 45 + 520, S = first.states[rowOf(st)], c0 = xy([S[2], S[3]]), VW = V.r - V.l;
      onMap(10); stL.forEach(function (l) { if (!l.out && stL.some(function (o) { return o.out && o.c === l.c; })) return; cx.globalAlpha = lit1 * (.08 + .3 * l.k * l.k); cx.fillStyle = l.out ? '#F2641B' : '#DDE4E8'; cx.fill(land[l.c]); });
      cx.globalAlpha = lit1; cx.fillStyle = '#D9560F'; cx.fill(land[st]); cx.globalAlpha = 1;
      if (calmed) lay(over); else edges(); if (hov !== st) outline(hov, '#C6CED3', 1.4); outline(st, '#FFB48C', small ? 1.2 : 1.8);
      onMap(1); cx.lineCap = 'round'; cx.strokeStyle = '#CBD3D8'; p = quick ? 1 : clamp((T - st0 - 150) / 500); if (p) fan.forEach(function (l) { thread(l, p); });
      cx.globalAlpha = 1; function grown(i) { return quick ? 1 : out((T - st0 - 200 - i * 45) / 560); }
      for (i = stL.length - 1; i >= 0; i--) { l = stL[i]; p = grown(i); if (!p) continue; l.on = true; cx.fillStyle = l.out ? '#FF7A35' : '#EEF2F4'; ribbon(l, p, l.w); }
      if (!quick && T - st0 > end && T - st0 < end + 3000) stL.forEach(function (l, i) { var q = (T - st0 - end) / 1500 - i * .06; if (q < 0 || q > 1.9) return; q = pt(l, q % 1); cx.beginPath(); cx.arc(q[0], q[1], (small ? 2 : 2.8) / cam.s, 0, 7); cx.fillStyle = l.out ? '#FFE3D3' : '#fff'; cx.fill(); });
      onGlass(); if (wide) veil(); if (lift || onNote()) sill();
      taken = []; names = []; dots = [[c0[0], c0[1], S[1]]]; paths = []; stL.forEach(function (l) { for (var t = 0; t <= 1; t += .05) paths.push(xy(pt(l, t))); if (!dots.some(function (d) { return d[2] === l.n; })) { var q = xy(l.at); dots.push([q[0], q[1], l.n]); } });
      var mean = [0, 0]; dots.slice(1).forEach(function (d) { mean[0] += d[0] - c0[0]; mean[1] += d[1] - c0[1]; }); var far = Math.hypot(mean[0], mean[1]) || 1, bigPx = small ? 16 : Math.round(Math.min(27, 14 + VW / 110)), midPx = small ? 12 : Math.round(Math.min(18, 10 + VW / 150));
      dots.forEach(function (d, i) { dot(d, i ? (small ? 2.4 : 3.2) : (small ? 4 : 5), i ? '#E9EDEF' : '#fff'); });
      // its own name first, then the listed states from the busiest down. Where its own name would leave the busiest one without a place (Rhode Island beside Massachusetts), the busiest is placed before it
      var told = quick ? 1 : clamp((T - st0 - 420) / 260), here = [st, group, list, stL.length, W, H, V.b, cam.s, cam.y, document.fonts && document.fonts.status].join();
      function mine0(dry) { cx.globalAlpha = lit1; tag(NAME(st), c0, bigPx, '#fff', 800, true, [-mean[0] / far, -mean[1] / far], paths, dry, '', true); }
      function other(d, dry) { cx.globalAlpha = told; var c = codeOf(d[2]); return tag(d[2], d, midPx, '#E6EAEC', 750, false, [d[0] - c0[0], d[1] - c0[1]].map(function (v) { return v / 40; }), null, dry) || tag(c, d, midPx, '#E6EAEC', 750, false, null, null, dry, d[2]) || tag(d[2], d, midPx, '#E6EAEC', 700, false, null, null, dry, '', d === dots[1]) || tag(c, d, midPx, '#E6EAEC', 700, false, null, null, dry, d[2], true); }
      function bare() { names = []; taken = dots.map(function (q) { return [q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3]; }); }
      function without(o) { bare(); if (ahead) { other(dots[1], true); mine0(true); } else mine0(true); return o.filter(function (d) { return !(ahead && d === dots[1]) && !other(d, true); }); }
      if (dots[1] && hereAt !== here) { hereAt = here; bare(); mine0(true); ahead = !other(dots[1], true); order = dots.slice(1);
        // a listed state left without a name is tried before the others, and that order is kept only where it leaves fewer out and the busiest still has its name
        var lost = without(order), o = order, n; for (n = 0; lost.length && n < 2; n++) { o = lost.concat(o.filter(function (d) { return lost.indexOf(d) < 0; })); var l2 = without(o); if (l2.length < lost.length && l2.indexOf(dots[1]) < 0) { order = o; lost = l2; } else break; }
        order = order.map(function (d) { return d[2]; }); }
      bare(); var early = dots[1] && ahead; if (early) { early = other(dots[1], !told); mine0(); names.unshift(names.pop()); } else mine0(); if (told) {
        order.forEach(function (n) { var d = dots.slice(1).find(function (d) { return d[2] === n; }); if (d && !(early && d === dots[1])) other(d); }); cx.globalAlpha = told;
        quiet(paths, function (c) { return c === st || stL.some(function (l) { return l.c === c; }); });
      }
      cx.globalAlpha = 1; return !calmed || !quick && T - st0 < end + 3000;
    }
    function NAME(c) { return c === 'DC' ? 'Washington DC' : US[c][0]; }
    function rowOf(c) { return first.states.findIndex(function (s) { return s[0] === c; }); }
    function codeOf(n) { return codes.find(function (c) { return NAME(c) === n; }); }
    var ask0 = yourB.innerHTML, had = {}; function figures(g) { return had[g] || (had[g] = fetch(new URL('freight/tap-' + g + '.json' + new URL(me).search, me)).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { delete had[g]; throw e; })); }
    // one state by hand, and again whenever the freight changes under it
    function state(c, tapped) {
      var fresh = c !== st, g = group; if (!st && !wide) { froze = mapBox.offsetHeight; mapBox.style.flex = 'none'; mapBox.style.height = froze + 'px'; } st = c; yourS.value = c; yourB.textContent = NAME(c); box.classList.add('fm-one'); $('.fm-nt p').hidden = true; $('.fm-legend').hidden = false;
      $('.fm-legend').textContent = F.what(first, g).name + ' by truck, 2022. National figures, not our loads.'; cv.setAttribute('aria-label', 'Map of the United States with the busiest lanes of ' + NAME(c) + '. The same lanes are in words below it.');
      stL = []; fan = []; rowsIn = 0; st0 = performance.now(); fill(c, null); settle(); aim(); kick(); if (!turned) held = sees();
      Promise.all([figures(g), F.group(g)]).then(function (r) {
        if (st !== c || group !== g) return; var d = r[0].of[c], me1 = rowOf(c), ends = [d[3], d[4]], most = Math.max(d[3][1] || 0, d[4][1] || 0);
        function make(from, to, o, k) { var A = first.states[from], B = first.states[to]; o.a = [A[2], A[3]]; o.b = [B[2], B[3]]; curve(o); return o; }
        // the map draws the lanes the panel has room to list, no others
        fill(c, d); rowsIn = room(); var rows3 = 3 * rowsIn;
        ends.forEach(function (L, w) { for (var i = 0; i < Math.min(L.length, rows3); i += 3) { var o = first.states[L[i]], k = Math.sqrt(L[i + 1] / most); stL.push(make(w ? L[i] : me1, w ? me1 : L[i], { out: !w, c: o[0], n: NAME(o[0]), at: [o[2], o[3]], k: k, w: small ? 1.6 + 2.2 * k : 2.2 + 3.4 * k })); } });
        stL.sort(function (a, b) { return b.k - a.k; });
        F.all(r[1], 'states').forEach(function (l) { if (l.from !== me1 && l.to !== me1 || off(first, 'states', l.from) || off(first, 'states', l.to)) return; fan.push(make(l.from, l.to, { o: .3, t: .8 })); });
        st0 = performance.now(); settle(); kick(); if (tapped || fresh) into(); status.textContent = said(c, d);
      }).catch(function (e) { if (st !== c || group !== g) return; fill(c, 0); settle(); kick(); if (e && e.stack && !/fetch|JSON|network/i.test(e.message)) setTimeout(function () { throw e; }); });
    }
    function said(c, d) { var gap = lostOf(d, 3); function l(L) { var a = []; for (var i = 0; i < Math.min(9, L.length); i += 3) a.push(NAME(first.states[L[i]][0])); return join(a); } return NAME(c) + '. ' + big(d[0]) + ' leave' + (d[3].length ? ', the busiest listed are to ' + l(d[3]) : '') + '. ' + big(d[1]) + ' come in' + (d[4].length ? ', the busiest listed are from ' + l(d[4]) : '') + '.' + (gap[0] + gap[1] ? ' ' + unsure(gap) : ''); }
    // how many lanes, bigger than one that is shown, are not in the list, because the official editions differ too much on them: [what leaves, what comes in], with n lanes shown each way
    function lostOf(d, n) { var g = d && d[5] || [0, 0, 0, 0]; return g.slice(n > 3 ? 2 : 0, n > 3 ? 4 : 2); }
    function unsure(gap) { var many = gap[0] > 1 || gap[1] > 1; return (many ? 'Some busy states ' : 'One busy state ') + (!gap[1] ? 'it goes to' : !gap[0] ? 'it comes from' : 'each way') + (many ? ' are' : ' is') + ' left out, because the federal figures do not agree.'; }
    // how many lanes each way this screen has room to list (front.css)
    function room() { return Math.max.apply(null, ['.st-o li', '.st-i li'].map(function (q) { return [].filter.call(panel.querySelectorAll(q), function (e) { return e.offsetParent; }).length; })); }
    // the panel: null while the figures are on their way, 0 when they did not come
    function fill(c, d) {
      var n = NAME(c), k = ORDER[at], gap, under = [0, 0], x; panel.hidden = false; $('.st-io').hidden = d === 0; $('.st-x').setAttribute('aria-label', 'Clear ' + n);
      [['.st-o', 'Goes to', 0, 3], ['.st-i', 'Comes from', 1, 4]].forEach(function (w) {
        var col = $(w[0]), L = d ? d[w[3]] : [], ol2 = col.querySelector('ol'), most = d ? Math.max(d[3][1] || 0, d[4][1] || 0) : 1; col.querySelector('h3').textContent = w[1]; col.querySelector('p').textContent = d ? big(d[w[2]]) + (w[2] ? ' in' : ' out') : '\u00a0'; ol2.textContent = '';
        for (var i = 0; i < L.length; i += 3) { var li = el('li'), bar = el('i'), num = el('span', 't', short(L[i + 1])); num.setAttribute('aria-label', big(L[i + 1])); li.appendChild(el('span', 'n', NAME(first.states[L[i]][0]))); li.appendChild(num); bar.style.setProperty('--w', (L[i + 1] / most).toFixed(3)); li.appendChild(bar); ol2.appendChild(li); }
        if (d === null && !w[2]) ol2.appendChild(el('li', 'st-no st-load', 'Loading the figures.'));
        if (d && !L.length) ol2.appendChild(el('li', 'st-no', lostOf(d, 3)[w[2]] ? 'The federal figures for the busiest lane do not agree, so we leave it out.' : d[w[2]] < 1 ? (w[2] ? 'Almost none comes in by truck.' : 'Almost none leaves by truck.') : 'No one state stands out.'));
      });
      gap = lostOf(d, room()); [3, 4].forEach(function (i, w) { if (d && d[i].length) under[w] = gap[w]; });
      x = !d ? d === 0 ? 'The figures did not load. Pick the state again.' : '' : !d[3].length && !d[4].length && d[0] + d[1] < 10 ? 'Little of this moves here by truck. All open deck freight shows what does.' : d[2] >= 1 && d[2] > d[0] ? 'Another ' + big(d[2]) + ' stay in ' + n + '.' : ''; $('.st-say').textContent = x; $('.st-say').hidden = !x; $('.st-say').classList.toggle('st-stay', /^Another/.test(x)); $('.st-gap').textContent = under[0] + under[1] ? unsure(under) : ''; $('.st-gap').hidden = !(under[0] + under[1]);
      $('.st-tr span').textContent = trailers(info[k].trailers); var go = $('.st-go'); go.textContent = 'Check a lane from ' + n; go.href = 'lane-check.html#from=' + c + (k === ALL ? '' : '&freight=' + encodeURIComponent(SAY[k][0]));
    }
    // on a phone the map keeps its height while a state is picked, so nothing slides under the finger, and what stands below it moves up into the spare room
    function settle() {
      if (st && !wide) { if (!froze) { froze = mapBox.offsetHeight; mapBox.style.flex = 'none'; mapBox.style.height = froze + 'px'; } var w = country(); lift = Math.max(0, Math.round(H - 586 * w.s - 24)); }
      else { lift = 0; if (froze) { froze = 0; mapBox.style.flex = mapBox.style.height = ''; } }
      box.style.setProperty('--lift', lift + 'px'); V.b = V.h - lift; if (W) textEdge();
    }
    // the figures of a state have to be seen: the page moves only as far as that takes, and never so far that the country goes under the header
    function into() {
      var hd = document.querySelector('.hd'), h = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0, down = Math.min(panel.getBoundingClientRect().bottom + 6 - innerHeight, (wide ? askBox : cv).getBoundingClientRect().top - h - (wide ? 6 : -Math.max(0, (my() + (8 - to.y) * to.s) * Z - 4)));
      // a picker cut in half by the header looks broken: then it goes under whole
      var p = pick.getBoundingClientRect(), all2 = cv.getBoundingClientRect().top - h; if (!wide && down > p.top - h - 4 && down < all2) down = all2;
      if (down > 3) scrollTo({ top: scrollY + down, behavior: still.matches ? 'auto' : 'smooth' });
    }
    function clear() {
      if (!st) return; st = ''; stL = []; fan = []; yourS.value = ''; yourB.innerHTML = ask0; box.classList.remove('fm-one'); panel.hidden = true; $('.fm-nt p').hidden = false; $('.fm-legend').hidden = true; status.textContent = 'All states.';
      cv.setAttribute('aria-label', 'Map of the United States. The lanes listed for ' + low(F.what(first, group).label) + ', drawn in orange. The same lanes are in words below it.'); settle(); aim(); kick();
    }
    yourS.setAttribute('aria-label', 'Pick a state to see its lanes'); yourS.id = 'fm-state'; yourS.appendChild(el('option', '', 'All states')).value = '';
    codes.slice().sort(function (a, b) { return US[a][0] < US[b][0] ? -1 : 1; }).forEach(function (c) { var o = el('option', '', US[c][0]); o.value = c; yourS.appendChild(o); });
    yourS.addEventListener('change', function () { if (yourS.value) state(yourS.value, true); else clear(); });
    $('.st-x').addEventListener('click', function (e) { clear(); if (!e.detail) yourS.focus({ preventScroll: true }); });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st) clear(); });
    function warm() { figures(group).catch(function () {}); } ['pointerenter', 'touchstart'].forEach(function (n) { mapBox.addEventListener(n, warm, { passive: true }); $('.fm-your').addEventListener(n, warm, { passive: true }); }); yourS.addEventListener('focus', warm);
    addEventListener('resize', function () { if (!st || cv.clientWidth === W && !(froze && innerWidth !== W)) return; froze = 0; lift = 0; mapBox.style.flex = mapBox.style.height = ''; box.style.setProperty('--lift', '0px'); size(); settle(); aim(); camAt = -1e5;  if (held) { clearTimeout(turned); turned = setTimeout(back, 120); } });
    // a screen that now has room for more lanes, or fewer, gets its list, its map and its words to match
    addEventListener('resize', function () { if (st && rowsIn && room() !== rowsIn) state(st); });
    // a phone turned with a state picked: a map that was in view before the turn comes back into view once after it. held is taken while the page scrolls, never between the turn and that one move
    var held = false, turned = 0; function hdr() { var hd = document.querySelector('.hd'); return hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0; }
    function sees() { var r = cv.getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, hdr()) > r.height / 2; }
    addEventListener('scroll', function () { if (st && !turned && cv.clientWidth === W) held = sees(); }, { passive: true });
    function back() { turned = 0; if (!st || sees() && panel.getBoundingClientRect().bottom <= innerHeight) return; scrollTo({ top: scrollY + (wide ? cover : cv).getBoundingClientRect().top - hdr(), behavior: 'instant' }); held = true; }
    var SEA = '#1F2328';
    function veil() { var f = cx.createLinearGradient(Math.max(V.l - W * .1, Math.min(wordsR + 6, V.l - W * .01)), 0, V.l + W * .012, 0); f.addColorStop(0, SEA); f.addColorStop(1, 'rgba(31,35,40,0)'); cx.globalAlpha = 1; cx.fillStyle = f; cx.fillRect(0, 0, V.l + W * .012, H); }
    function sill() { var f = cx.createLinearGradient(0, V.b - 16, 0, V.b + 2); f.addColorStop(0, 'rgba(31,35,40,0)'); f.addColorStop(1, SEA); cx.fillStyle = f; cx.fillRect(0, V.b - 16, W, H - V.b + 16); }
    function paint(T) {
      pixels(T - camAt >= 420 && T - netAt >= 1100 && T - t0 >= 1700);
      var g = ease((T - camAt) / 420), i, l, p, tip = 0; cam = { s: from.s * Math.pow(to.s / from.s, g), x: from.x + (to.x - from.x) * g, y: from.y + (to.y - from.y) * g };
      var lights = clamp((T - litAt) / 260), L = lanes[lit];
      var calmed = g === 1, key = '', n = net.length, since = (T - netAt) / 1100; if (calmed) { cam = { s: to.s, x: to.x, y: to.y }; key = [cam.s, cam.x, cam.y, st ? '-' : goal].join(); }
      if (st) return drawState(T, calmed, key);
      if (calmed && landKey !== key) { on(under, ground); on(over, function () { wipe(); edges(); }); landKey = key; }
      if (calmed) lay(under); else ground();
      if (L.ca && lights) { onMap(10); cx.globalAlpha = lights; cx.fillStyle = goal.length ? '#5E6E7B' : '#505D68'; cx.fill(land[L.ca]); cx.fill(land[L.cb]); cx.globalAlpha = 1; }
      if (calmed) lay(over); else edges(); outline(hov, '#C6CED3', 1.4);
      // the pale network, drawn out from the busiest lane down. A lane that has fully come up stays on its sheet
      function shows(i) { return clamp((since - i / n * .8) / .2); }
      if (calmed) {
        if (webKey !== key || webNet !== net) { on(web1, wipe); webKey = key; webNet = net; webN = 0; }
        if (webN < n && shows(webN) === 1) on(web1, function () { onMap(1); cx.strokeStyle = '#CBD3D8'; while (webN < n && shows(webN) === 1) thread(net[webN++], 1); });
        lay(web1);
      }
      onMap(1); cx.lineJoin = cx.lineCap = 'round'; cx.strokeStyle = '#CBD3D8'; for (i = calmed ? webN : 0; i < n && (p = shows(i)); i++) thread(net[i], p);
      cx.globalAlpha = 1;
      cx.fillStyle = '#F2641B'; for (i = lanes.length - 1; i >= 0; i--) { l = lanes[i]; l.on = false; p = ease((T - t0 - 350 - i * 110) / 720); if (!p || i === lit && lights === 1) continue; cx.globalAlpha = 1 - .2 * lights; ribbon(l, p, l.w); }
      // the map gives way to the words, and to the note under it where the note stands on the map's own side (a phone held sideways)
      if (wide) { onGlass(); veil(); onMap(1); }
      if (lights) { L.on = true; cx.globalAlpha = lights; cx.fillStyle = '#FF7A35'; tip = ribbon(L, 1, 5); }
      cx.globalAlpha = 1; onGlass();
      if (onNote()) sill();
      var a = xy(L.a), b = xy(L.b), v = [b[0] - a[0], b[1] - a[1]], d = Math.hypot(v[0], v[1]) || 1, VW = V.r - V.l, big = small ? 15 : Math.round(Math.min(26, 13 + VW / 110)), mid = small ? 0 : Math.round(Math.min(19, 10 + VW / 150));
      taken = []; names = []; dots = [];
      // dots, then names: the lit lane first, then the other listed ends where there is room, then cities, then states
      var ends = []; lanes.forEach(function (l, i) { if (T - t0 < 350 + i * 110) return; [[l.a, l.na, i], [l.b, l.nb, i]].forEach(function (e) { if (!ends.some(function (x) { return x[1] === e[1]; })) ends.push(e); }); });
      var lane = []; for (i = 0; i <= 1; i += .05) lane.push(xy(pt(L, i)));
      paths = []; lanes.forEach(function (l) { var A = xy(l.a), B = xy(l.b), k = Math.max(8, Math.min(120, Math.hypot(A[0] - B[0], A[1] - B[1]) / 4)); for (var t = 0; t <= k; t++) paths.push(xy(pt(l, t / k))); });
      ends.forEach(function (e) { var mine = lights && (e[1] === L.na || e[1] === L.nb); var q = xy(e[0]); if (q[0] < V.l) return; dots.push([q[0], q[1], e[1]]); if (!(mine && e[1] === L.nb)) dot(q, mine ? 4.5 : small ? 2.6 : 3.6, mine ? '#fff' : '#E9EDEF'); });
      if (lights > .3) { cx.globalAlpha = lights; var bare = taken.slice(), two = [function (dry) { tag(L.na, a, big, '#fff', 800, true, [-v[0] / d, -v[1] / d], lane, dry); }, function (dry) { tag(L.nb, b, big, '#fff', 800, true, [v[0] / d, v[1] / d], lane, dry); }];
        // the start of the lane is named first; where that leaves its end no clear place, the end goes first
        tight = false; two[0](true); two[1](true); var turned = tight; if (turned) { taken = bare.slice(); names = []; tight = false; two[1](true); two[0](true); turned = !tight; } taken = bare; names = []; two[turned ? 1 : 0](); two[turned ? 0 : 1](); if (turned) names.reverse(); cx.globalAlpha = 1; taken.push([b[0] - tip, b[1] - tip, b[0] + tip, b[1] + tip]); }
      // no other name so close to the two lit dots that it could be read as theirs
      taken = taken.concat(dots.map(function (q) { return [q[0] - 2, q[1] - 2, q[0] + 2, q[1] + 2]; })); if (lights > .3) [a, b].forEach(function (q) { taken.push([q[0] - 11, q[1] - 9, q[0] + 11, q[1] + 9]); });
      // a name with no place that is plainly its own is left off; its dot stays. Who is written first decides who finds room, so the ones left over are tried first until no more fit
      var named = lights > .3 ? [a, b] : [], told = clamp((T - namesAt) / 260), seeking = false; cx.globalAlpha = told;
      if (told) {
        var ask4 = ends.filter(function (e) { return e[1] !== L.na && e[1] !== L.nb; }), kept = taken.slice(), wrote = names.slice(), turnKey = [key, lit, lights > .3, ask4.length, !!(document.fonts && document.fonts.check('800 16px Overpass'))].join();
        var write = function (list, dry) { taken = kept.slice(); names = wrote.slice(); return list.filter(function (e) { return !tag(e[1], xy(e[0]), mid || 12, '#E6EAEC', 700, false, null, null, dry); }); };
        // with everything together on a phone the states are many and close: there the names that needed a thin line are tried first too, and the order with the fewest and clearest lines wins.
        // That is up to 30 tries, so they wait for the lit lane, run once, and stop after a few milliseconds to go on in the next frame. Until the first order is found those names are not up; after that the last order stands while a new one is sought
        var many = packed(); if (calmed && (!many || lights > .3) && (turnOf !== lanes || turnKey !== turnAt)) {
          if (!seek || seek.of !== lanes || seek.key !== turnKey) seek = { of: lanes, key: turnKey, go: ask4, i: 0, least: 1e9, turn: turn }; var till = performance.now() + 6;
          do { var go = seek.go, lost = write(go, true), bad = lost.length * (many ? 1e3 : 1) + (many ? tangle() : 0), late = !many ? lost : lost.concat(go.filter(function (e) { return names.some(function (m) { return m[7] && m[0] === e[1]; }); })); if (bad < seek.least) { seek.least = bad; seek.turn = go.map(function (e) { return e[1]; }); } seek.go = late.concat(go.filter(function (e) { return late.indexOf(e) < 0; })); seek.i++; } while (seek.i < (many ? 30 : 14) && seek.least && (!many || performance.now() < till));
          if (seek.i < (many ? 30 : 14) && seek.least) seeking = true; else { if (many && turnOf !== lanes && !still.matches) { namesAt = T; told = 0; } turn = seek.turn; turnOf = lanes; turnAt = turnKey; seek = null; }
        }
        if (many && turnOf !== lanes) { told = 0; seeking = seeking || calmed; }
        if (turnOf === lanes) ask4.sort(function (x, y) { return turn.indexOf(x[1]) - turn.indexOf(y[1]); });
        cx.globalAlpha = told; if (!told) { taken = kept; names = wrote; } else write(ask4, false); names.slice(wrote.length).forEach(function (m) { named.push([m[5], m[6]]); });
      }
      cx.globalAlpha = 1;
      // the quiet names wait until the map has come to rest, and stay clear of every listed lane
      var calm = Math.min(clamp((T - camAt - 420) / 300), clamp((T - netAt - 700) / 400), told); if (calm) {
        cx.globalAlpha = calm; var line = []; lanes.forEach(function (l) { for (var t = 0; t <= 1; t += .04) line.push(xy(pt(l, t))); });
        if (!small && net.hubs) net.hubs.forEach(function (h) { var q = xy(h.p); if (q[0] < V.l || named.some(function (o) { return Math.hypot(o[0] - q[0], o[1] - q[1]) < Math.max(56, VW * .06); }) || list !== 'states' && ends.some(function (e) { return e[1] === h.n; }) || !free([q[0] - 3, q[1] - 3, q[0] + 3, q[1] + 3]) || names.some(function (m) { return gap(m.slice(1, 5), q) - gap(m.slice(1, 5), [m[5], m[6]]) < CLEAR; })) return; if (tag(h.n, q, Math.max(12, mid - 2), '#C6CED3', 400, false, null, line)) { named.push(q); dots.push([q[0], q[1], h.n]); dot(q, 2.4, '#C6CED3'); } });
        quiet(line, function (c) { return list === 'states' && lanes.some(function (l) { return l.ca === c || l.cb === c; }); }); var px = small ? 10.5 : Math.round(Math.min(17, 8 + VW / 190));
        if (!small) { cx.font = '400 ' + Math.round(px * 1.35) + 'px Overpass,sans-serif'; cx.fillStyle = '#7D8993'; [['Canada', [610, -42], [470, -30], [770, 70]], ['Mexico', [330, 575], [300, 520], [360, 640]]].forEach(function (n) { n.slice(1).some(function (p) { var q = xy(p), m = cx.measureText(n[0]).width / 2, r = [q[0] - m, q[1] - px, q[0] + m, q[1] + px]; if (!free(r)) return false; cx.fillText(n[0], q[0], q[1]); return true; }); }); }
        cx.globalAlpha = 1;
      }
      return seeking || T - namesAt < 320 || T - camAt < 740 || T - netAt < 1700 || T - t0 < 1900 || T - litAt < 320;
    }
    function frame(T) { raf = 0; if (W && lanes.length && paint(T)) kick(); }
    function kick() { if (!raf) raf = requestAnimationFrame(frame); }
    function mark() { [].forEach.call(ol.children, function (li, i) { li.firstChild.setAttribute('aria-pressed', i === lit); }); var l = lanes[lit]; $('.fm-far').textContent = l.na + ' to ' + l.nb + ' averages ' + miles(l.miles) + ' miles by road.'; }
    // a lane lit out of sight is no use. A lane picked in the list moves the page only as far as it takes to see both its ends and most of the map;
    // a freight picked further down brings back the cover
    function look(all) {
      var r = cv.getBoundingClientRect(), hd = document.querySelector('.hd'), h = hd ? Math.max(0, hd.getBoundingClientRect().bottom) : 0, l = lanes[lit]; if (!l || !to) return;
      var y = [l.a, l.b].map(function (p) { return r.top + (my() + (p[1] - to.y) * to.s) * Z; }), up = Math.min(Math.min(y[0], y[1]) - 56, r.bottom - .64 * r.height) - h, down = Math.max(Math.max(y[0], y[1]) + 40, r.top + .64 * r.height) - innerHeight;
      if (up >= 0 && down <= 0) return; if (all) up = (wide ? cover : askBox).getBoundingClientRect().top - h - (wide ? 0 : 12);
      scrollTo({ top: scrollY + (all || up < 0 ? up : Math.min(down, up)), behavior: still.matches ? 'auto' : 'smooth' });
    }
    function light(i) { if (i === lit) return; lit = i; litAt = still.matches ? -1e5 : performance.now(); if (performance.now() - t0 < 1500) t0 = namesAt = -1e5; mark(); kick(); }
    // the state under a finger or a pointer. A finger that lands just beside a small one, or off the coast, still means it
    function hit(e) {
      if (!cam) return ''; var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / Z, y = (e.clientY - r.top) / Z, touch = e.pointerType !== 'mouse', near = '', best = touch ? 11 : 6;
      function at2(a, b) { var u = (cam.x + (a - mx()) / cam.s) * 10, v = (cam.y + (b - my()) / cam.s) * 10; return codes.find(function (c) { return cx.isPointInPath(land[c], u, v); }); }
      cx.setTransform(1, 0, 0, 1, 0, 0); function off2(c) { var q = xy([US[c][1], US[c][2]]); return Math.hypot(q[0] - x, q[1] - y); } var c = at2(x, y), k, a; if (c) best = Math.min(best, off2(c));
      codes.forEach(function (c) { var d = off2(c); if (Math.min(US[c][3], US[c][4]) * cam.s < 16 && d < (c === 'DC' ? Math.min(best, 4) : best)) { best = d; near = c; } }); if (near) return near;
      for (k = 4; !c && k <= (touch ? 20 : 4); k += 4) for (a = 0; !c && a < 12; a++) c = at2(x + k * Math.cos(a * .5236), y + k * Math.sin(a * .5236)); return c || '';
    }
    cv.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var c = hit(e); cv.style.cursor = c ? 'pointer' : ''; if (c !== hov) { hov = c; kick(); } }); cv.addEventListener('pointerleave', function () { if (hov) { hov = ''; kick(); } });
    cv.addEventListener('click', function (e) { var c = hit(e); if (!c || c === st) clear(); else state(c, true); });

    box.classList.add('fm-up'); group = info[ORDER[0]].from[0]; list = opens(group); size(); show();
    new ResizeObserver(function () { if (cv.clientWidth !== W || cv.clientHeight !== H) { size(); kick(); } }).observe(cv);
    if (document.fonts) document.fonts.load('800 16px Overpass').then(kick);
    api.at = function () { return { industry: ORDER[at], ready: SAY[ORDER[at]][0] === $('.fm-of').textContent, own: goal.join(), book: !!BOOK, group: group, list: list, lit: lit, state: st, out: stL.filter(function (l) { return l.out; }).map(function (l) { return l.c; }), into: stL.filter(function (l) { return !l.out; }).map(function (l) { return l.c; }), at: function (c) { var r = cv.getBoundingClientRect(), q = xy([US[c][1], US[c][2]]); return [r.left + q[0] * Z, r.top + q[1] * Z]; }, ends: lanes.length && to ? [lanes[lit].a, lanes[lit].b].map(function (p) { return (my() + (p[1] - to.y) * to.s) * Z; }) : [], lanes: lanes.length, net: net.length, moving: !!raf, names: names, dots: dots, view: V, pixels: cv.width * cv.height }; };
  }
  window.EFGFrontMap = api;
})();
