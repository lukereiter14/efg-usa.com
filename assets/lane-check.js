// Lane check (lane-check.html): up to 10 lanes, what the federal freight figures say about each, on the dark lane map. Plain code, no server: the lanes stay in this browser until somebody presses the quote button.
//   assets/lane-check-data.json   tons between every two federal areas and between states, and the lines the rank is cut at   (tools/make-lane-check.js)
//   assets/lane-check-towns.txt   where every town of assets/city-list.js is and which area it belongs to                     (same)
//   assets/front-land.json, assets/freight/group-open.json, first.json   the land and the pale lines, the same as on Home
// The rules are in judge(), and in words on the page under "How we rank a lane". They rank the country's freight. They are never our rate, our trucks or our lanes.
// Tests: node tools/test-lane-check.js (rules, reading a pasted list) and node tools/test-lane-check-page.js (browser)
(function (root) {
  'use strict';
  var MAX = 10, BASE = 92, A0 = 35;
  var TRAILERS = ['Flatbed', 'Step deck', 'Conestoga', 'Hotshot', 'Double drop', 'RGN', 'Stretch', 'Not sure'];
  function tname(t) { return t === 'RGN' ? 'RGN / lowboy' : t; }
  /* ================================================================ towns and miles */
  // the picture of assets/us-states.json: Albers for the lower 48, 975 by 610. It runs on over Canada
  var R = Math.PI / 180, S1 = Math.sin(29.5 * R), N = (S1 + Math.sin(45.5 * R)) / 2, C2 = 1 - S1 * S1 + 2 * N * S1, P0 = Math.sqrt(C2) / N;
  function raw(lat, lon) { var p = Math.sqrt(C2 - 2 * N * Math.sin(lat * R)) / N, t = N * (lon + 96) * R; return [p * Math.sin(t), P0 - p * Math.cos(t)]; }
  var MID = raw(38.7, -96.6);
  function flat(lat, lon) { var q = raw(lat, lon); return [487.5 + 1300 * (q[0] - MID[0]), 305 - 1300 * (q[1] - MID[1])]; }
  function spot(D, T, i, st) {      // what the towns file says about town i
    var a = i * 5, c = function (k) { return T.charCodeAt(a + k) - A0; }, lat = (c(0) * BASE + c(1)) / 10, lon = (c(2) * BASE + c(3)) / 10 - 180, own = [];
    D.about && D.areas.forEach(function (n, k) { if (home(D, k).indexOf(st) >= 0) own.push(k); });
    return { lat: lat, lon: lon, area: own.length ? own[c(4)] : -1 };
  }
  function home(D, k) {      // the states an area lies in: "Boston, MA-NH-RI", "Rest of Ohio", "Maine"
    if (!D.at) D.at = D.areas.map(function (n) { var m = /, ([A-Z-]+)$/.exec(n); if (m) return m[1].split('-'); n = n.replace(/^Rest of /, ''); return D.states.filter(function (s) { return s[1] === n; }).map(function (s) { return s[0]; }); });
    return D.at[k];
  }
  function straight(a, b) { var h = Math.pow(Math.sin((b.lat - a.lat) * R / 2), 2) + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.pow(Math.sin((b.lon - a.lon) * R / 2), 2); return 7917.6 * Math.asin(Math.sqrt(h)); }
  // road miles, estimated: the straight line and 17 percent, going around Lake Michigan, Lake Erie and the Gulf where the straight line crosses water
  function miles(a, b) {
    function way() { var m = 0, p = [].slice.call(arguments); for (var i = 1; i < p.length; i++) m += straight(p[i - 1], p[i]); return m; }
    function pt(lat, lon) { return { lat: lat, lon: lon }; }
    function mitten(p) { return p.st === 'MI' && p.lat < 45.8 && p.lon > -86.9; }
    function gulf(p) { return p.st === 'FL' && p.lat < 30 && p.lon > -83.4; }
    var x = mitten(a) ? a : mitten(b) ? b : null, y = x === a ? b : a, m = way(a, b);
    if (x && !mitten(y)) { if (y.lon < -87.1 || y.st === 'MI') m = Math.min(way(x, pt(41.62, -87.1), y), way(x, pt(45.8, -84.73), y)); else if (y.lon > -83.2 && y.lat > 39) m = y.lon > -81.6 ? way(x, pt(41.65, -83.5), pt(41.4, -81.7), y) : way(x, pt(41.65, -83.5), y); }
    x = gulf(a) ? a : gulf(b) ? b : null; y = x === a ? b : a; if (x && y.lon < -85 && y.lat < 33) m = way(x, pt(30.3, -83), y);
    return m * 1.17;
  }
  var BANDS = [[100, 'Under 100 miles'], [250, '100 to 249 miles'], [500, '250 to 499 miles'], [750, '500 to 749 miles'], [1000, '750 to 999 miles'], [1500, '1,000 to 1,499 miles'], [2000, '1,500 to 1,999 miles'], [1e9, '2,000 miles or more']];
  function band(m) { for (var i = 0; m >= BANDS[i][0]; i++); return BANDS[i][1]; }

  /* ================================================================ the one word
   * strong: the busiest tenth of all area pairs, some: the busiest quarter. A pair is one direction between two areas.
   *   Strong both ways     one direction is strong and the quieter one carries at least a third of the busier one
   *   Strong going out     one direction is strong, more goes out, and less than a third of that comes back
   *   Strong coming back   the same, turned round
   *                        Strong or not is asked of the ranked figure (NO LEAPS in tools/make-lane-check.js). Which way it leans is asked of the official tons, the ones shown
   *   Steady               neither is strong, one of them is in the busiest quarter. Or both are thin, but the two whole states are in the busiest quarter of state pairs
   *   Thin                 none of these
   *   Local                both towns are in one area: the figures show no direction there
   *   Not ranked           Canada, Alaska, Hawaii and Puerto Rico */
  var SAY = {
    both: ['Strong both ways', 3, 'Trucks have open deck freight to haul in each direction.', 'Normal notice and a one day pickup window are a fair start.'],
    out: ['Strong going out', 3, 'Much more freight leaves on this lane than comes back, so fewer trucks from the other end unload near your pickup.', 'Give more notice, and a pickup window of two days or more.'],
    back: ['Strong coming back', 3, 'More freight comes in than goes out, so trucks that unload near your pickup need a load this way.', 'Keep the pickup day flexible, so a truck that just unloaded nearby can take it.'],
    steady: ['Steady', 2, 'Open deck freight moves here, but this is not one of the busiest lanes.', 'Give a few days of notice and a pickup window of two days or more.'],
    thin: ['Thin', 1, 'Little open deck freight moves either way between these two areas.', 'Give as much notice as you can, a wide pickup window, and a second trailer type if the freight allows it.'],
    local: ['Local', 2, 'Both towns are in the same federal area, so the figures show no direction.', 'Short runs turn on the hours. Give the pickup and delivery hours at both ends.'],
    none: ['Not ranked', 0, '', 'Send it to us as a quote request and we look at it by hand.']
  };
  function pair(L, n, o, d) { var i = o * n + d, r = L.tons[i]; L.leap.some(function (x) { return x[0] === i && (r = x[1], true); }); return { tons: L.tons[i], rank: r }; }
  function word(L, out, back) {
    var hi = Math.max(out.rank, back.rank);
    if (hi >= L.strong) return Math.min(out.tons, back.tons) * 3 >= Math.max(out.tons, back.tons) ? 'both' : out.tons > back.tons ? 'out' : 'back';
    return hi >= L.some ? 'steady' : 'thin';
  }
  function judge(D, a, b) {      // a, b: { name, st, lat, lon, area }
    var r = { k: 'none', why: '' }, far = /^(AK|HI|PR)$/, us = D.states.map(function (s) { return s[0]; }), can = [a, b].filter(function (p) { return us.indexOf(p.st) < 0 && p.st !== 'PR'; });
    if (can.length) { r.why = 'The federal figures have no lane for Canada, so we cannot rank this one.'; return r; }
    if (far.test(a.st) || far.test(b.st)) { r.why = 'The truck figures do not cover freight that goes part of the way by water, so we do not rank Alaska, Hawaii or Puerto Rico.'; return r; }
    r.miles = miles(a, b); r.from = D.areas[a.area]; r.to = D.areas[b.area]; var n = D.areas.length;
    if (a.area === b.area) { r.k = 'local'; r.out = D.area.tons[a.area * n + a.area]; r.why = SAY.local[2]; return r; }
    var o = pair(D.area, n, a.area, b.area), c = pair(D.area, n, b.area, a.area); r.k = word(D.area, o, c); r.out = o.tons; r.back = c.tons; r.why = SAY[r.k][2]; r.leap = o.rank < o.tons || c.rank < c.tons;
    if (r.k === 'thin' && a.st !== b.st) {
      var m = us.length, i = us.indexOf(a.st), j = us.indexOf(b.st), so = pair(D.state, m, i, j), sc = pair(D.state, m, j, i);
      if (word(D.state, so, sc) !== 'thin') { r.k = 'steady'; r.whole = true; r.from = D.states[i][1]; r.to = D.states[j][1]; r.out = so.tons; r.back = sc.tons; r.leap = so.rank < so.tons || sc.rank < sc.tons; r.why = 'Thin between these two areas, but a fair amount moves between the two states as a whole.'; }
    }
    if (r.k === 'steady' && !r.whole && Math.min(r.out, r.back) * 3 < Math.max(r.out, r.back)) r.why = r.out > r.back ? 'Open deck freight moves here, most of it going out. Not one of the busiest lanes.' : 'Open deck freight moves here, most of it coming back. Not one of the busiest lanes.';
    return r;
  }
  /* freight that is mostly counted in a group the tons leave out (tools/freight-map-groups.js): said beside the tons, so nobody reads them as his own freight */
  var LEFT = {
    'Precast concrete': 'Precast is not in this count.', 'Brick, block and pavers': 'Brick, block and pavers are not in this count.', 'Truck bodies and trailers': 'Truck bodies and trailers are not in this count.', 'Modular buildings': 'Modular buildings are not in this count.',
    'Transformers and electrical': 'Transformers and switchgear are not in this count.', 'Nursery and landscape': 'Nursery stock and pavers are not in this count.', 'Building materials': 'Wallboard, asphalt shingles and block are not in this count.', 'Data center equipment': 'Generators, transformers and switchgear are not in this count.', 'Playground equipment': 'The source does not name playground equipment.'
  };
  function left(l) { return l.r.k !== 'none' && LEFT[l.freight] ? LEFT[l.freight] + ' It shows how busy the ' + (l.r.k === 'local' ? 'area' : 'lane') + ' is with other open deck freight.' : ''; }
  function tons(k) { return k < .05 ? 'None recorded' : k < 1 ? 'Under 1,000 tons' : k >= 999.5 ? (Math.round(k / 100) / 10).toLocaleString('en-US', { minimumFractionDigits: 1 }) + ' million tons' : Math.round(k) + ',000 tons'; }

  /* ================================================================ the trailer. The figures are those of equipment.html and the trailer pages. All are typical */
  var FIT = {
    'Flatbed': 'Right for freight up to about 8\u20324\u2033 tall, loaded from the side or from above. If no piece is longer than about 37\u2032, allow a step deck too. More trucks can take it.',
    'Step deck': 'Right for freight up to about 9\u203210\u2033 tall. If yours is under about 8\u20324\u2033, allow a flatbed too. More trucks can take it.',
    'Conestoga': 'Right for freight a tarp would mark, up to about 8\u2032 tall and 8\u2032 wide. If a tarp is fine, allow a tarped flatbed too. More trucks can take it.',
    'Hotshot': 'Right for small loads, about 8,000 lb on a rig that needs no CDL. If a full-size trailer can get in, allow a flatbed too. More trucks can take it.',
    'Double drop': 'Right for freight up to about 11\u20324\u2033 tall that a crane or forklift sets in the well. Allow an RGN too: it does the same job. Under about 9\u203210\u2033 tall, a step deck may do.',
    'RGN': 'Right for machines that drive on, and freight up to about 11\u20324\u2033 tall. If yours is under about 9\u203210\u2033 and can climb ramps, allow a step deck too. More trucks can take it.',
    'Stretch': 'Right for one piece longer than 53\u2032. If the longest piece is 53\u2032 or less, a standard flatbed does it, and more trucks can take it.',
    'Not sure': 'Height decides first. Up to about 8\u20324\u2033 is a flatbed, up to about 9\u203210\u2033 a step deck, taller than that an RGN or a double drop.'
  };
  function low(t) { return t === 'RGN' ? t : t.toLowerCase(); }
  function fits(D, trailer, freight) {
    var f = trailer === 'Not sure' && D.freight.filter(function (x) { return x[0] === freight; })[0], t = f && f[1].filter(function (x) { return x !== 'Heavy haul'; });
    return t ? freight + ' most often: ' + low(t[0]) + (t.length > 1 ? ', also ' + t.slice(1).map(low).join(' or ').replace(/ or (?=.* or )/g, ', ') : '') + '. ' + FIT['Not sure'] : FIT[trailer];
  }

  /* ================================================================ a pasted list. Any columns, with or without a heading: the first two places on a line are the lane */
  var KIND = [['Step deck', /\b(?:step[\s-]?decks?|drop[\s-]?decks?|stepdecks?)\b/i], ['Double drop', /\bdouble[\s-]?drops?\b/i], ['RGN', /\b(?:rgns?|low[\s-]?boys?|removable goose\s?necks?)\b/i], ['Conestoga', /\bcon[ie]stogas?\b/i], ['Hotshot', /\bhot[\s-]?shots?\b/i], ['Stretch', /\b(?:stretch(?:ed)?|extendable)\b(?: (?:flatbed|step deck|trailer|rgn))?/i], ['Flatbed', /\bflat[\s-]?beds?\b|\bflats?\b|\bfb\b/i], ['Double drop', /\bdd\b/i]];
  var ARROW = '(?:to|-+>|=>|>|\\u2192|\\/|[-\\u2013\\u2014])', LA1 = new RegExp('^\\s*"?L\\.?A\\.?"?(?=\\s+' + ARROW + '\\s|\\t)', 'i'), LA2 = new RegExp('(\\s' + ARROW + '\\s+)L\\.?A\\.?(?=\\s*(?:$|[,;|\\t]))(?!\\s*,\\s*CA\\b)', 'i');
  var WORDS = [['Steel and metals', /\b(steel|metal|coils?|plate|beams?|rebar|alumin|iron)/i], ['Pipe and tube', /\b(pipe|tub(e|ing)|conduit)/i], ['Lumber', /\b(lumber|plywood|osb|timbers?|wood)\b/i], ['Building materials', /\b(roofing|shingles|drywall|truss|building material|siding|insulation)/i], ['Precast concrete', /\b(precast|concrete|culvert|vaults?)\b/i], ['Brick, block and pavers', /\b(brick|block|paver)/i], ['Construction equipment', /\b(excavator|loader|dozer|telehandler|skid steer|construction equip|lifts?\b)/i], ['Agricultural equipment', /\b(tractor|combine|farm|agricultur)/i], ['Transformers and electrical', /\b(transformer|switchgear|electrical)/i], ['Tanks and vessels', /\b(tanks?|vessels?)\b/i], ['Containers', /\bcontainers?\b/i], ['Solar racking', /\bsolar/i], ['Wind and energy', /\bwind\b/i], ['Boats and marine', /\bboats?\b/i], ['HVAC and rooftop units', /\b(hvac|rooftop|chillers?)\b/i], ['Conveyors', /\bconveyor/i], ['Guardrail', /\bguardrail/i], ['Modular buildings', /\bmodular/i], ['Machinery', /\b(machine|machinery|press(es)?\b|equipment)/i]];
  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/^[\s"']+|[\s"',]+$/g, ''); }
  /* read(text): EFGCityFill.read on the list of towns, { e } when it is one place for sure. place(text): EFGStops.place, { city, state, zip } */
  function parse(text, read, place) {
    var out = { lanes: [], lost: [], over: 0, twice: 0 }, turn = false, rows = String(text || '').split(/\r?\n/).filter(function (r) { return clean(r); });
    var head = rows[0] || '', o = head.search(/\b(origin|pick\s?-?up|from|ship(per|s)?|load(ing)?)\b/i), d = head.search(/\b(dest(ination)?|deliver(y|s)?|drop(\s?off)?|to|consignee|receiver)\b/i);
    rows.forEach(function (row, n) {
      var t = row.replace(LA1, 'Los Angeles, CA').replace(LA2, '$1Los Angeles, CA'), kind = 'Not sure', freight = '', cells, got = [], i, p, e, z;
      KIND.some(function (k) { if (!k[1].test(t)) return false; kind = k[0]; t = t.replace(k[1], ' | '); return true; });
      t = t.replace(/([a-z.)])\s*\/\s*(?=[a-z])|\s\/\s/gi, '$1 | ').replace(/\b([A-Z]{2})\s+SD\s*$/i, function (all, s) { return state(s) ? s + ' | SD' : all; });      // "OK SD": the second one is a step deck
      cells = t.replace(/"([^"]*)"/g, '$1').replace(/\s+(?:to|->|-->|=>|>|\u2192|[-\u2013\u2014])\s+|\u2192|\s*->\s*/gi, ' | ').split(/[\t;|,]/).map(clean).filter(Boolean);
      function town(words, zip) { var r = read(words + (zip ? ' ' + zip : '')); if (r && r.ask && zip) r = read(words); return r && r.e || null; }
      function state(c) { return c && (/^[A-Za-z]{2}$/.test(c) || /^[A-Za-z ]{4,}$/.test(c)) ? place('X, ' + c).state || '' : ''; }
      // a cell with a town and its state in it, or a town with its state, and maybe its ZIP code, in the cells after it
      for (i = 0; i < cells.length && got.length < 2; i++) {
        var c = cells[i]; if (!/[a-z]{2}|^\d{5}(-\d{4})?$/i.test(c)) continue;
        p = place(c); e = null; z = '';
        if (p.state && p.city && p.city !== c && !state(cells[i + 1] || '') ) e = town(p.city + ', ' + p.state, p.zip);
        if (!e && (z = /^([A-Za-z ]+?)\s+(\d{5})$/.exec(cells[i + 1] || '')) && state(z[1])) { e = town(c + ', ' + state(z[1]), z[2]); if (e) i++; }
        if (!e && state(cells[i + 1])) { e = town(c + ', ' + state(cells[i + 1]), /^\d{5}$/.test(cells[i + 2] || '') ? cells[i + 2] : ''); if (e) i += /^\d{5}$/.test(cells[i + 2] || '') ? 2 : 1; }
        if (!e && /^\d{5}/.test(c)) e = town(c.slice(0, 5), '');
        if (!e && p.state && p.city && p.city !== c) e = town(p.city + ', ' + p.state, p.zip);
        if (!e && !/\d/.test(c)) e = town(c, '');
        if (e) got.push(e);
      }
      if (kind === 'Not sure' && got.length > 1 && cells.slice(i).some(function (c) { return /^SD$/i.test(c); })) kind = 'Step deck';
      if (got.length < 2) (function (w) {      // "Houston TX Dallas TX", nothing between them: cut after a state, and only when both halves are towns for sure
        for (var k = 1, m, a, b; k < w.length; k++) if (state(w[k]) && (a = town(w.slice(0, k + 1).join(' '), ''))) for (m = k + 2; m < w.length; m++) if (state(w[m]) && (b = town(w.slice(k + 1, m + 1).join(' '), ''))) { got = [a, b]; if (kind === 'Not sure' && /^SD$/i.test(w[m + 1] || '')) kind = 'Step deck'; return; }
      })(t.replace(/[",;|\s]+/g, ' ').trim().split(' '));
      if (n === 0 && got.length < 2 && o >= 0 && d >= 0) { turn = d < o; return; }
      if (got.length < 2) { out.lost.push(clean(row).slice(0, 80)); return; }
      WORDS.some(function (w) { if (!w[1].test(t)) return false; freight = w[0]; return true; });
      var l = { from: got[turn ? 1 : 0], to: got[turn ? 0 : 1], trailer: kind, freight: freight };
      if (out.lanes.some(function (x) { return x.from === l.from && x.to === l.to && x.trailer === l.trailer && x.freight === l.freight; })) out.twice++; else if (out.lanes.length < MAX) out.lanes.push(l); else out.over++;
    });
    return out;
  }
  /* ================================================================ what goes along to the quote form (assets/lane-hand.js): the first lane is the load, the rest stand in the description */
  function hand(lanes) {
    function one(l, i) { return 'Lane ' + (i + 1) + ': ' + l.from.name + ' to ' + l.to.name + ', ' + (l.trailer === 'Not sure' ? 'trailer not sure' : tname(l.trailer)) + (l.freight ? ', ' + l.freight : ''); }
    var a = lanes[0], x = { pickup_city: a.from.name, delivery_city: a.to.name, trailer: a.trailer }; if (a.freight) x.commodity = a.freight;
    if (lanes.length > 1) x.description = 'Please quote these ' + lanes.length + ' lanes. Lane 1 is in the boxes above.\n' + lanes.map(one).slice(1).join('\n'); return x;
  }
  function told(lanes) {      // the list as words, to copy
    return 'Lane check, Engineered Freight Group\n\n' + lanes.map(function (l, i) {
      var r = l.r; return (i + 1) + '. ' + l.from.name + ' to ' + l.to.name + '\n   ' + SAY[r.k][0] + (r.miles ? ', ' + band(r.miles).toLowerCase() + ' by road, estimated' : '') + '\n   ' + (r.k === 'none' ? r.why : r.k === 'local' ? 'Stayed in the area: ' + tons(r.out) : 'Going out: ' + tons(r.out) + '. Coming back: ' + tons(r.back)) + (r.whole ? ' (' + r.from + ' and ' + r.to + ', whole states)' : '') + (left(l) ? '\n   ' + left(l) : '') + '\n   Trailer: ' + tname(l.trailer) + (l.freight ? '. Freight: ' + l.freight : '') + '\n   What helps: ' + SAY[r.k][3];
    }).join('\n\n') + '\n\nOpen deck freight by truck, all shippers, 2022. Tons are for the federal area around each town, or the whole state where it says so, not the town itself. Freight Analysis Framework 6.0, Bureau of Transportation Statistics, https://www.bts.gov/faf. It says how busy a lane is, not what trucks are open today.\nhttps://efg-usa.com/lane-check.html\n';
  }
  var pure = { MAX: MAX, TRAILERS: TRAILERS, SAY: SAY, FIT: FIT, flat: flat, spot: spot, miles: miles, band: band, judge: judge, tons: tons, fits: fits, LEFT: LEFT, left: left, parse: parse, hand: hand, told: told, home: home, tname: tname };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }
  root.EFGLaneCheck = pure;

  /* ================================================================ on the page */
  var doc = root.document, box = doc.querySelector('[data-lane-check]'), me = doc.currentScript.src, KEY = 'efg-lane-check', still = matchMedia('(prefers-reduced-motion: reduce)'); if (!box || !root.EFGCityFill || !root.EFGStops) return;
  var F = root.EFGCityFill, place = root.EFGStops.place, D = null, X = null, T = '', lanes = [], lit = 0, opened = {}, editing = -1, serial = 0;
  function $(s, c) { return (c || box).querySelector(s); }
  function el(t, c, x) { var e = doc.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function get(n, how) { return fetch(new URL(n + new URL(me).search, me)).then(function (r) { if (!r.ok) throw new Error(n); return r[how || 'json'](); }); }
  var ready = null;
  // the figures and the towns, asked for with the first touch of the form
  function load() {
    return ready || (ready = Promise.all([get('lane-check-data.json'), get('lane-check-towns.txt', 'text'), new Promise(function (ok, no) { var s = doc.createElement('script'); s.src = new URL('city-list.js?v=1', me); s.onload = function () { ok(F.index(root.EFGCities)); }; s.onerror = no; doc.head.appendChild(s); })])
      .then(function (r) { D = r[0]; T = r[1]; X = r[2]; X.all.forEach(function (e, i) { e.i = i; }); if (T.length !== X.all.length * 5) throw new Error('towns do not match the list'); }).catch(function (e) { ready = null; throw e; }));
  }
  function town(e) { var s = spot(D, T, e.i, e.st); return { name: F.named(e), st: e.st, lat: s.lat, lon: s.lon, area: s.area, p: flat(s.lat, s.lon) }; }
  function read(t) { return F.read(X, t, place); }
  function lane(a, b, trailer, freight) { var l = { id: ++serial, from: town(a), to: town(b), trailer: TRAILERS.indexOf(trailer) >= 0 ? trailer : 'Not sure', freight: freight || '' }; l.r = judge(D, l.from, l.to); return l; }
  // the example (eg) is only to look at: it is not kept, does not go to the quote form, and leaves when he adds, pastes or saves a lane of his own
  function own() { return lanes.filter(function (l) { return !l.eg; }); }
  function twin(l, but) { return own().filter(function (x) { return x !== but && x.from.name === l.from.name && x.to.name === l.to.name && x.trailer === l.trailer && x.freight === l.freight; })[0]; }

  /* ---- the form */
  var form = $('form'), from = form.elements.from_city, to = form.elements.to_city, trailer = form.elements.trailer, freight = form.elements.freight, go = $('.lc-go'), status = $('.lc-say'), paste = $('.lc-paste'), area = $('textarea');
  function say(t, bad) { status.textContent = t; status.classList.toggle('bad', !!bad); }
  form.addEventListener('focusin', function () { load().catch(function () {}); });
  function wrong(e, t) { var p = doc.getElementById(e.id + '-e'); p.textContent = t; p.hidden = !t; if (t) e.setAttribute('aria-invalid', 'true'); else e.removeAttribute('aria-invalid'); }
  // a name that can be more than one place: one question with the places to tap. The same question of city-fill.js is hidden while this one stands (lane-check.css)
  function which(e, r) {
    var p = doc.getElementById(e.id + '-e'); wrong(e, r.why === 'which' ? 'Which one?' : 'Did you mean'); r.ask.forEach(function (c) { var b = el('button', 'cf-w', F.named(c)); b.type = 'button'; p.appendChild(doc.createTextNode(' ')); p.appendChild(b); b.addEventListener('click', function () { e.value = F.named(c); wrong(e, ''); var o = [from, to].filter(function (x) { return x.getAttribute('aria-invalid'); })[0]; (o || go).focus(); }); });
  }
  [from, to].forEach(function (e) { e.addEventListener('input', function () { wrong(e, ''); }); });
  var FAULT = 'The freight figures did not load. Check your connection and press it again.';
  form.addEventListener('submit', function (v) {
    v.preventDefault(); say(D ? '' : 'Loading the freight figures.');
    load().then(function () {
      var got = [from, to].map(function (e) { var r = read(e.value); if (r && r.ask) which(e, r); else wrong(e, r && r.e ? '' : !e.value.trim() ? 'Add a city or ZIP code.' : 'Pick a city from the list.'); return r && r.e; });
      if (!got[0] || !got[1]) { say(''); (got[0] ? to : from).focus(); return; }
      if (editing < 0 && own().length >= MAX) { say('That is ' + MAX + ' lanes, the most at one time. Remove one to add another.', true); return; }
      var l = lane(got[0], got[1], trailer.value, freight.value), had = twin(l, lanes[editing]);
      if (had) { light(lanes.indexOf(had)); say(l.from.name + ' to ' + l.to.name + ' is already on your list.'); return; }
      if (editing >= 0) lanes[editing] = l; else lanes.push(l);
      lanes = own(); opened = {}; opened[l.id] = true; lit = lanes.indexOf(l); mode(-1); from.value = to.value = ''; show(true); verdict(l);
      if (matchMedia('(hover:hover)').matches) from.focus({ preventScroll: true }); else if (doc.activeElement) doc.activeElement.blur();
    }).catch(function (e) { say(FAULT, true); if (e && e.stack && D) setTimeout(function () { throw e; }); });
  });
  function mode(i) { editing = i; go.textContent = i >= 0 ? 'Save this lane' : own().length ? 'Add this lane' : 'Check this lane'; $('.lc-stop').hidden = i < 0; }
  function verdict(l) {
    status.classList.remove('bad'); status.textContent = ''; var b = el('b', '', SAY[l.r.k][0]), a = el('a', '', 'See why'); a.href = '#lc-list'; status.appendChild(el('span', '', l.from.name + ' to ' + l.to.name)); status.appendChild(doc.createTextNode(' ')); status.appendChild(b); status.appendChild(doc.createTextNode(' ')); status.appendChild(a);
    a.addEventListener('click', function (e) { e.preventDefault(); see(lanes.indexOf(l)); });
  }
  function see(i) { var li = $('#lc-list').children[i]; if (!li) return; li.scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); $('.lc-h button', li).focus({ preventScroll: true }); }
  $('.lc-stop').addEventListener('click', function () { from.value = to.value = ''; mode(-1); say(''); });
  $('.lc-eg').addEventListener('click', function () { say('Loading the example.'); many([['Pittsburgh, PA', 'Chicago, IL', 'Conestoga', 'Steel and metals'], ['Birmingham, AL', 'Houston, TX', 'Flatbed', 'Pipe and tube'], ['Miami, FL', 'Atlanta, GA', 'RGN', 'Construction equipment'], ['Boise, ID', 'Charleston, SC', 'Not sure', 'Machinery']].map(function (r) { return r.join('\t'); }).join('\n'), true); });
  $('.lc-pb').addEventListener('click', function () { var on = paste.hidden; paste.hidden = !on; this.setAttribute('aria-expanded', String(on)); if (on) { area.focus(); load().catch(function () {}); } });
  $('.lc-take').addEventListener('click', function () { if (!area.value.trim()) { say('Paste your lanes first, one on each line.', true); area.focus(); return; } say('Reading your lanes.'); many(area.value, false); });
  function many(text, sample) {
    load().then(function () {
      if (sample && own().length) { say(''); return; }      // his own list from last time came in first
      var r = parse(text, read, place), had = own(), fresh = r.lanes.map(function (l) { return lane(l.from, l.to, l.trailer, l.freight); }).filter(function (l) { l.eg = sample; return !twin(l); }), twice = r.twice + r.lanes.length - fresh.length, add = fresh.slice(0, MAX - had.length), over = r.over + fresh.length - add.length, full = had.length + add.length >= MAX;
      if (!r.lanes.length) { say('We could not find a pickup and a delivery on any line. Put one lane on each line, like this: Gary, IN to Tulsa, OK, flatbed.', true); return; }
      if (!fresh.length) { say(r.lanes.length === 1 ? 'That lane is already on your list.' : 'Those lanes are already on your list.'); return; }
      if (!add.length) { say('That is ' + MAX + ' lanes, the most at one time. Remove one to add another.', true); return; }
      var at = had.length; lanes = had.concat(add); opened = {}; lit = at; opened[lanes[at].id] = true; mode(-1); show(true);
      say((sample ? 'Four example lanes are on the map.' : add.length + (add.length === 1 ? ' lane is' : ' lanes are') + ' on the map.') + (twice ? ' ' + twice + (twice === 1 ? ' was' : ' were') + ' already on the list.' : '') + (over ? ' ' + over + ' more did not fit. The list holds ' + MAX + '.' : '') + (r.lost.length ? ' Not read: ' + r.lost.slice(0, 3).join('. ') + (r.lost.length > 3 ? ', and ' + (r.lost.length - 3) + ' more' : '') + (full ? '. Remove a lane to add ' + (r.lost.length === 1 ? 'it' : 'them') + '.' : '. Add ' + (r.lost.length === 1 ? 'it' : 'them') + ' by hand.') : ''), r.lost.length > 0);
      if (!sample) { if (r.lost.length) area.value = r.lost.join('\n'); else { area.value = ''; paste.hidden = true; $('.lc-pb').setAttribute('aria-expanded', 'false'); } }
    }).catch(function (e) { say(FAULT, true); if (e && e.stack && D) setTimeout(function () { throw e; }); });
  }

  /* ---- the list */
  var res = $('.lc-res'), ol = $('#lc-list');
  function save() { try { var o = own(); if (o.length) localStorage.setItem(KEY, JSON.stringify(o.map(function (l) { return [l.from.name, l.to.name, l.trailer, l.freight]; }))); else localStorage.removeItem(KEY); } catch (e) { /* not kept, the page still works */ } }
  // the bars say how much is on the side of a truck for this pickup: going out has two, because few trucks come back this way
  function meter(k) { var m = el('i', 'lc-m'); m.setAttribute('aria-hidden', 'true'); m.dataset.n = k === 'out' ? 2 : SAY[k][1]; for (var i = 0; i < 3; i++) m.appendChild(el('u')); return m; }
  function bars(r) {
    var b = el('dl', 'lc-b'), most = Math.max(r.out || 0, r.back || 0) || 1; (r.k === 'local' ? [['Stays in the area', r.out, 'o']] : [['Going out', r.out, 'o'], ['Coming back', r.back, 'k']]).forEach(function (x) { var d = el('div', x[2]), i = el('i'); i.style.setProperty('--w', Math.max(x[1] / most, x[1] >= .05 ? .012 : 0).toFixed(3)); d.appendChild(el('dt', '', x[0])); var v = el('dd', '', tons(x[1])); d.appendChild(v); d.appendChild(i); b.appendChild(d); }); return b;
  }
  function show(run) {
    save(); res.hidden = !lanes.length; ol.textContent = ''; $('.lc-eg').hidden = lanes.length > 0; if (lit >= lanes.length) lit = Math.max(0, lanes.length - 1);
    var c = { 3: 0, 2: 0, 1: 0, 0: 0 }; lanes.forEach(function (l) { if (l.r.k !== 'local') c[SAY[l.r.k][1]]++; }); var loc = lanes.filter(function (l) { return l.r.k === 'local'; }).length;
    $('.lc-n').textContent = !own().length ? 'Example lanes' : lanes.length === 1 ? 'Your lane' : 'Your ' + lanes.length + ' lanes';
    $('.lc-sum').textContent = lanes.length > 1 ? [[c[3], 'strong'], [c[2], 'steady'], [c[1], 'thin'], [loc, 'local'], [c[0], 'not ranked']].filter(function (x) { return x[0]; }).map(function (x) { return x[0] + ' ' + x[1]; }).join(', ') + '.' : '';
    $('.lc-q').textContent = !own().length ? 'Request a quote' : lanes.length === 1 ? 'Request a quote on this lane' : 'Request a quote on these lanes';
    lanes.forEach(function (l, i) {
      var li = el('li'), h = el('h3', 'lc-h'), b = el('button'), body = el('div', 'lc-d'), id = 'lc-d' + l.id, r = l.r; b.type = 'button'; li.dataset.k = r.k; body.id = id; b.setAttribute('aria-controls', id);
      b.appendChild(el('span', 'lc-i', i + 1)); var w = el('span', 'lc-w'); w.appendChild(el('b', '', l.from.name + ' to ' + l.to.name)); w.appendChild(el('small', '', [r.miles ? band(r.miles) : '', l.trailer === 'Not sure' ? '' : tname(l.trailer), l.freight].filter(Boolean).join(', '))); b.appendChild(w);
      var q = el('span', 'lc-o', r.k === 'none' ? '' : r.k === 'local' ? tons(r.out) + ' stay' : tons(r.out) + ' out, ' + tons(r.back).toLowerCase() + ' back'); if (r.whole) q.appendChild(el('small', '', 'whole states')); b.appendChild(q);
      var v = el('span', 'lc-v'); v.appendChild(meter(r.k)); v.appendChild(el('b', '', SAY[r.k][0])); b.appendChild(v); h.appendChild(b); li.appendChild(h);
      b.addEventListener('click', function () { var on = !opened[l.id]; opened[l.id] = on; if (on) light(i); set(); });
      b.addEventListener('focus', function () { if (b.matches(':focus-visible')) light(i); });
      if (r.k !== 'none') { var f = el('div', 'lc-f'); f.appendChild(bars(r)); f.appendChild(el('p', '', (r.k === 'local' ? r.from + ', one federal area' : r.from + ' and ' + r.to) + (r.whole ? ', whole states' : r.k === 'local' ? '' : ', by federal area') + ', 2022')); if (left(l)) f.appendChild(el('p', 'lc-left', left(l))); body.appendChild(f); }
      var dl = el('dl', 'lc-t'); [['Why', r.why + (r.leap ? ' The 2022 count is far above the earlier edition, so we ranked it with care.' : '')], ['What helps', SAY[r.k][3]], [l.trailer === 'Not sure' ? 'Trailer' : tname(l.trailer), fits(D, l.trailer, l.freight)]].forEach(function (x) { var d = el('div'); d.appendChild(el('dt', '', x[0])); d.appendChild(el('dd', '', x[1])); dl.appendChild(d); }); body.appendChild(dl);
      var act = el('p', 'lc-a'), ed = el('button', '', 'Change'), rm = el('button', '', 'Remove'); [[ed, 'Change '], [rm, 'Remove ']].forEach(function (x) { x[0].type = 'button'; x[0].setAttribute('aria-label', x[1] + l.from.name + ' to ' + l.to.name); act.appendChild(x[0]); });
      ed.addEventListener('click', function () { from.value = l.from.name; to.value = l.to.name; trailer.value = l.trailer; freight.value = l.freight; wrong(from, ''); wrong(to, ''); mode(i); say('Change the lane, then save it.'); form.scrollIntoView({ block: 'center', behavior: still.matches ? 'auto' : 'smooth' }); from.focus({ preventScroll: true }); });
      rm.addEventListener('click', function () { lanes.splice(i, 1); if (lit >= i && lit) lit--; mode(-1); say('Lane removed.'); show(false); var n = ol.children[Math.min(i, lanes.length - 1)]; if (n) $('button', n).focus(); else from.focus(); });
      body.appendChild(act); li.appendChild(body); ol.appendChild(li);
    });
    set(); mode(editing); draw(run); paper();
  }
  function set() { [].forEach.call(ol.children, function (li, i) { var on = !!opened[lanes[i].id]; $('.lc-h button', li).setAttribute('aria-expanded', String(on)); $('.lc-d', li).hidden = !on; li.classList.toggle('on', i === lit); }); }
  function light(i) { if (i === lit) return; lit = i; set(); draw(false); }
  $('.lc-clear').addEventListener('click', function () { lanes = []; opened = {}; mode(-1); show(false); say('The list is empty.'); from.focus(); });
  $('.lc-copy').addEventListener('click', function () { var b = this, t = told(lanes); function done(ok) { b.textContent = ok ? 'Copied' : 'Could not copy'; setTimeout(function () { b.textContent = 'Copy'; }, 2000); }
    function old() { var a = el('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;opacity:0'; doc.body.appendChild(a); a.select(); var ok = false; try { ok = doc.execCommand('copy'); } catch (e) {} doc.body.removeChild(a); b.focus({ preventScroll: true }); done(ok); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { done(true); }, old); else old(); });
  $('.lc-print').addEventListener('click', function () { root.print(); });
  /* the quote button: this browser carries the lanes to the form. A new tab has a store of its own, so there they ride behind the #, which no server sees */
  var q = $('.lc-q'); function link() { return 'send-a-load.html#lanes=' + encodeURIComponent(JSON.stringify(hand(lanes))); }
  q.addEventListener('click', function (e) { q.href = 'send-a-load.html#message'; if (!own().length) return; if (e.ctrlKey || e.metaKey || e.shiftKey) { q.href = link(); return; } try { sessionStorage.setItem('efg-lanes', JSON.stringify(hand(lanes))); } catch (x) { q.href = link(); } });
  q.addEventListener('mousedown', function (e) { if (e.button === 1) q.href = own().length ? link() : 'send-a-load.html#message'; });

  /* ---- the page that is printed: one table, never the dark map */
  function paper() {
    var b = $('.lc-paper tbody'); b.textContent = ''; $('.lc-paper .day').textContent = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    lanes.forEach(function (l, i) { var r = l.r, tr = el('tr'); function fig(t) { return [t, r.whole ? 'whole states' : '', 'span']; } [String(i + 1), [[l.from.name, l.to.name].map(function (n) { return n.replace(/ (?=[A-Z]{2}$)/, '\u00a0'); }).join(' to '), [l.trailer === 'Not sure' ? 'Trailer not sure' : tname(l.trailer), l.freight].filter(Boolean).join(', ')], [SAY[r.k][0], r.miles ? band(r.miles) : ''], fig(r.k === 'none' ? 'No figure' : tons(r.out)), fig(r.k === 'none' ? 'No figure' : r.k === 'local' ? 'Not split' : tons(r.back)), [r.k === 'none' ? r.why : SAY[r.k][3], left(l), 'span']].forEach(function (x) { var td = el('td'); if (Array.isArray(x)) { td.appendChild(el(x[2] || 'b', '', x[0])); if (x[1]) td.appendChild(el('small', '', x[1])); } else td.textContent = x; tr.appendChild(td); }); b.appendChild(tr); });
  }

  /* ================================================================ the map: the land and the pale lines of Home, drawn as shapes, and the lanes over them */
  var NS = 'http://www.w3.org/2000/svg', svg = $('.lc-map svg'), LAND = null, ground = null, wires = null, over = null, W = 0, H = 0, Z = 1;
  function s(t, a, x) { var e = doc.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (x != null) e.textContent = x; return e; }
  function curve(a, b) { var x = b[0] - a[0], y = b[1] - a[1], d = Math.hypot(x, y) || 1, bend = Math.min(70, 6 + d * .17); return [(a[0] + b[0]) / 2 - y / d * bend, (a[1] + b[1]) / 2 + x / d * bend]; }
  function on(a, m, b, t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]; }
  function base(L) {
    LAND = L; ground = s('g', {}); var g = s('g', { transform: 'scale(.1)' }), all = Object.keys(L.states).map(function (c) { return L.states[c][5]; }).join('');
    [['land', L.land], ['prov', L.prov], ['lakes', L.lakes], ['country', all], ['lakes', L.inland], ['lines', L.lines], ['coast', L.coast]].forEach(function (p) { g.appendChild(s('path', { d: p[1], 'class': 'm-' + p[0] })); }); ground.appendChild(g); wires = s('g', {}); ground.appendChild(wires); over = s('g', {}); svg.appendChild(ground); svg.appendChild(over); box.classList.add('lc-up'); size();
  }
  function net(first, g) {      // the country's busiest open deck lanes, pale, in three weights
    var L = [], d = ['', '', '']; g.areas.from.forEach(function (r, o) { for (var i = 0; i < r.length; i += 3) L.push([o, r[i], r[i + 1]]); });
    L.filter(function (l) { return !/^(AK|HI)$/.test(first.areas[l[0]][2]) && !/^(AK|HI)$/.test(first.areas[l[1]][2]); }).sort(function (a, b) { return b[2] - a[2]; }).slice(0, 1000).forEach(function (l, i) { var A = first.areas[l[0]].slice(4), B = first.areas[l[1]].slice(4), m = curve(A, B); d[i < 90 ? 0 : i < 360 ? 1 : 2] += 'M' + A + 'Q' + m.map(function (v) { return v.toFixed(1); }) + ' ' + B; });
    d.forEach(function (p, i) { wires.appendChild(s('path', { d: p, 'class': 'm-w' + i })); });
  }
  function size() { var r = svg.getBoundingClientRect(); W = svg.clientWidth || r.width; H = svg.clientHeight || r.height; Z = r.width / W || 1; draw(false); }
  function fit(b, px, py) { var k = Math.min((W - 2 * px) / (b[2] - b[0]), (H - 2 * py) / (b[3] - b[1])); return { s: k, x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }; }
  function seen(l) { return !/^(AK|HI|PR|YT|NT|NU)$/.test(l.from.st) && !/^(AK|HI|PR|YT|NT|NU)$/.test(l.to.st); }
  function draw(run) {
    if (!ground || !W) return; var small = W < 560, list = lanes.map(function (l, i) { return { l: l, i: i, a: l.from.p, b: l.to.p, m: curve(l.from.p, l.to.p) }; }).filter(function (x) { return seen(x.l); }), full = fit([10, 8, 958, 594], small ? 6 : 14, small ? 6 : 14), c = full;
    if (list.length) {      // around the lanes, never closer than 2.6 times the whole country, and all of them always in view
      var b = [1e9, 1e9, -1e9, -1e9]; list.forEach(function (x) { [x.a, x.b, on(x.a, x.m, x.b, .5)].forEach(function (p) { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; }); }); b[2] = Math.max(b[2], b[0] + 1); b[3] = Math.max(b[3], b[1] + 1);
      c = fit(b, small ? 58 : 120, small ? list.length > 1 ? 44 : 84 : 80);      // one lane on a phone: both ends on the first screen
      c.s = Math.min(c.s, full.s * (small ? 2.6 : 2.1)); if (c.s < full.s * 1.12 && b[1] > 0) c = full; else if (small && list.length === 1) c.y += 14 / c.s;
      if (c !== full) [['x', W, 10, 958], ['y', H, Math.min(8, b[1]), 594]].forEach(function (k) { var half = k[1] / 2 / c.s, e = 26 / c.s, lo = k[2] - e + half, hi = k[3] + e - half; c[k[0]] = lo > hi ? (k[2] + k[3]) / 2 : Math.max(lo, Math.min(hi, c[k[0]])); });
    }
    function xy(p) { return [W / 2 + (p[0] - c.x) * c.s, H / 2 + (p[1] - c.y) * c.s]; }
    ground.setAttribute('transform', 'translate(' + (W / 2 - c.x * c.s) + ' ' + (H / 2 - c.y * c.s) + ') scale(' + c.s + ')'); ground.style.setProperty('--k', small ? .75 : 1); over.textContent = ''; over.efg = {}; svg.classList.toggle('run', !!run && !still.matches); svg.classList.toggle('many', list.length > 0);
    list.sort(function (x, y) { return (x.i === lit) - (y.i === lit); });
    var taken = [], dots = [], path = [], pins = s('g', {}), names = s('g', {});
    list.forEach(function (x) {
      var hot = x.i === lit, A = xy(x.a), B = xy(x.b), m = xy(x.m), n = SAY[x.l.r.k][1], w = (hot ? 2 : 0) + [1.6, 1.6, 2.4, 3.4][n], g = s('g', { 'class': 'm-l' + (hot ? ' hot' : '') + (n < 2 ? ' dash' : '') }); x.A = A; x.B = B; x.M = m; over.efg[x.i] = [A, m, B];
      var len = Math.hypot(B[0] - A[0], B[1] - A[1]), head = Math.min(hot ? 13 : 9, len * .3), T_ = Math.max(.5, 1 - head / (len || 1)), E = on(A, m, B, T_), dx = B[0] - E[0], dy = B[1] - E[1], dd = Math.hypot(dx, dy) || 1; dx /= dd; dy /= dd; var q1 = [A[0] + (m[0] - A[0]) * T_, A[1] + (m[1] - A[1]) * T_], d = 'M' + A + 'Q' + q1 + ' ' + E;
      if (hot) g.appendChild(s('path', { d: d, 'class': 'edge', 'stroke-width': w + 4 })); g.appendChild(s('path', { d: d, 'class': 'l', 'stroke-width': w, pathLength: n < 2 ? '' : 1, style: '--i:' + x.i })); g.appendChild(s('path', { d: 'M' + B + 'L' + [B[0] - dx * head - dy * head * .5, B[1] - dy * head + dx * head * .5] + ' ' + [B[0] - dx * head + dy * head * .5, B[1] - dy * head - dx * head * .5] + 'z', 'class': 'h', style: '--i:' + x.i }));
      over.appendChild(g); dots.push(A.concat(hot)); dots.push(B.concat(false)); for (var t = 0; t <= 1; t += .05) path.push(on(A, m, B, t).concat(hot));
    });
    // a number on every lane, in the middle where nothing else stands
    list.slice().reverse().forEach(function (x) { var r = small ? 9 : 11, p = [.5, .42, .58, .34, .66, .26, .74].map(function (t) { return on(x.A, x.M, x.B, t); }), q = p.filter(function (v) { return !hits([v[0] - r, v[1] - r, v[0] + r, v[1] + r]) && !dots.some(function (o) { return Math.hypot(o[0] - v[0], o[1] - v[1]) < r + 4; }); })[0]; if (!q || lanes.length < 2) return; taken.push([q[0] - r - 1, q[1] - r - 1, q[0] + r + 1, q[1] + r + 1]); var g = s('g', { 'class': 'm-n' + (x.i === lit ? ' hot' : '') }); g.appendChild(s('circle', { cx: q[0], cy: q[1], r: r })); g.appendChild(s('text', { x: q[0], y: q[1], dy: '.36em' }, x.i + 1)); pins.appendChild(g); });
    dots.forEach(function (o) { pins.appendChild(s('circle', { cx: o[0], cy: o[1], r: small ? 3 : 3.8, 'class': 'm-d' })); });
    function hits(r) { return taken.some(function (t) { return r[0] < t[2] && t[0] < r[2] && r[1] < t[3] && t[1] < r[3]; }); }
    var px = small ? 13 : 15, done = {};
    list.slice().reverse().forEach(function (x) { [[x.l.from.name, x.A, x.B], [x.l.to.name, x.B, x.A]].forEach(function (e) {
      if (done[e[0]]) return; done[e[0]] = true; var hot = x.i === lit, z = hot ? px + 2 : px, t = s('text', { 'class': 'm-t' + (hot ? ' hot' : ''), 'font-size': z }, e[0].replace(/, [A-Z]{2}$/, '')); names.appendChild(t); var w = measure(t), h = z * 1.1, p = e[1], g = 9, best = null, least = 1e9;
      [[g, -h / 2], [-g - w, -h / 2], [-w / 2, -g - h], [-w / 2, g], [g, -h - 2], [g, 2], [-g - w, -h - 2], [-g - w, 2], [6 - w, -g - h], [-6, -g - h], [6 - w, g], [-6, g]].forEach(function (o, k) { var r = [p[0] + o[0], p[1] + o[1], p[0] + o[0] + w, p[1] + o[1] + h]; if (r[0] < 4 || r[2] > W - 4 || r[1] < 4 || r[3] > H - 4 || hits(r) || dots.some(function (d) { return d[0] > r[0] - 4 && d[0] < r[2] + 4 && d[1] > r[1] - 3 && d[1] < r[3] + 3; })) return; var n = k * .2; path.forEach(function (q) { if (q[0] > r[0] - 2 && q[0] < r[2] + 2 && q[1] > r[1] && q[1] < r[3]) n += q[2] ? 2 : 1; }); if (n < least) { least = n; best = r; } });
      if (!best) { names.removeChild(t); return; } taken.push([best[0] - 4, best[1] - 1, best[2] + 4, best[3] + 1]); t.setAttribute('x', best[0]); t.setAttribute('y', best[1] + z * .86);
    }); });
    over.appendChild(pins); over.appendChild(names);
    svg.setAttribute('aria-label', list.length ? 'Map of the United States with the lanes in orange: ' + lanes.filter(seen).map(function (l) { return l.from.name + ' to ' + l.to.name; }).join('. ') + '.' : 'Map of the United States. Pale lines show the busiest open deck lanes in 2022, all shippers.');
    $('.lc-off').hidden = list.length === lanes.length;
  }
  function measure(t) { over.appendChild(t.parentNode); return t.getComputedTextLength(); }
  svg.addEventListener('click', function (e) { var r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / Z, y = (e.clientY - r.top) / Z, best = 24, k = -1; lanes.forEach(function (l, i) { var g = over.efg && over.efg[i]; if (!g) return; for (var t = 0; t <= 1; t += .04) { var p = on(g[0], g[1], g[2], t), d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; k = i; } } }); if (k >= 0) { opened = {}; opened[lanes[k].id] = true; light(k); set(); verdict(lanes[k]); } });
  get('front-land.json').then(function (L) { base(L); new ResizeObserver(function () { if (svg.clientWidth !== W || svg.clientHeight !== H) size(); }).observe(svg); if (doc.fonts) doc.fonts.ready.then(function () { draw(false); });
    return Promise.all([get('freight/first.json'), get('freight/group-open.json')]).then(function (r) { net(r[0], r[1]); }); }).catch(function () { if (!LAND) box.classList.add('lc-nomap'); });

  /* ---- the list from last time */
  /* from a state on the freight map of Home (front-map.js): lane-check.html#from=OH&freight=Lumber. The pickup box asks for a city in that state, and the freight is picked already */
  var start = /^#from=([A-Z]{2})(?:&freight=([^&]+))?$/.exec(location.hash); if (start) { from.placeholder = 'City, ' + start[1]; try { freight.value = start[2] ? decodeURIComponent(start[2]) : ''; } catch (e) { freight.value = ''; } if (freight.selectedIndex < 0) freight.value = ''; }
  mode(-1); try { var kept = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(kept) && kept.length) load().then(function () { if (lanes.length) return; kept.slice(0, MAX).forEach(function (r) { var a = read(String(r[0])), b = read(String(r[1])); if (a && a.e && b && b.e) lanes.push(lane(a.e, b.e, r[2], D.freight.some(function (f) { return f[0] === r[3]; }) ? r[3] : '')); }); if (lanes.length) { opened[lanes[0].id] = true; lit = 0; show(false); say('Your list from last time.'); } }).catch(function () {}); } catch (e) { /* none, or not readable */ }
  /* a button that was tapped before this file was here (the small script in the page kept it) */
  var tap = box.efgTap && box.efgTap(); if (tap) { say(''); tap.click(); }
  root.EFGLaneCheck.at = function () { return { lanes: lanes, lit: lit, names: [].map.call(svg.querySelectorAll('.m-t'), function (t) { return t.textContent; }) }; };
})(typeof window === 'object' ? window : this);
