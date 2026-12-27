/* A heavy haul load: its own page with the size, the permits state by state, the escorts, the roads, the travel times and what we still need from the shipper. Plain JavaScript, no libraries.
 *
 * The portal and the sample both use it: #/load/ID/heavy for one load, #/heavy for the list of them. It asks nobody for anything. What it reads is facts.heavy, in the words of our office (tools/PORTAL-30.md).
 *
 * RULES IT KEEPS
 *   Everything stands as our office typed it. What was not sent is not here: no permit, escort, road or hour is worked out from the size or from the map.
 *   A permit is needed, ordered or in hand. Any other word is no state at all, and the row says "Not here yet".
 *   We line up permits and escorts with the carrier. The page never says that we pull a permit or run an escort. No rate, and no road length.
 */
(function () {
  'use strict';
  var L = window.EFGLoad; if (!L) return;
  var esc = L.esc, city = L.city, NONE = '<span class="pt-soft">Not here yet</span>', STANDS = { in_hand: 'In hand', ordered: 'Ordered', needed: 'Needed' };
  var NAMES = 'AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|AB Alberta|BC British Columbia|MB Manitoba|NB New Brunswick|NL Newfoundland and Labrador|NS Nova Scotia|ON Ontario|PE Prince Edward Island|QC Quebec|SK Saskatchewan'.split('|').reduce(function (o, t) { o[t.slice(0, 2)] = t.slice(3); return o; }, {});
  function trim(x) { return typeof x === 'string' ? x.replace(/^\s+|\s+$/g, '') : ''; }
  function $(s, c) { return (c || document).querySelector(s); }
  function name(k) { return NAMES[k] || k; }
  function and(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function lb(v) { return typeof v === 'number' && v > 0 ? L.commas(Math.round(v)) + ' lb' : trim(v); }
  function list(v) { return Array.isArray(v) ? v.filter(function (x) { return x && typeof x === 'object'; }) : []; }
  function days(a, b) { var x = L.fdate(a), y = L.fdate(b); return x && y ? (x === y ? x : x + ' to ' + y) : x ? 'From ' + x : y ? 'Through ' + y : ''; }

  /* What the office sent, read once. Nothing usable: null, and the load is an ordinary one. */
  function of(l) {
    var h = l && l.facts && l.facts.heavy, o, s, g; if (!h || typeof h !== 'object') return null; s = h.size && typeof h.size === 'object' ? h.size : {}; g = h.loaded && typeof h.loaded === 'object' ? h.loaded : {};
    o = { size: [['Length', trim(s.length)], ['Width', trim(s.width)], ['Height', trim(s.height)], ['Weight', lb(s.weight)]].filter(two), loaded: [['Length', trim(g.length)], ['Width', trim(g.width)], ['Height', trim(g.height)], ['Gross weight', lb(g.gross)]].filter(two),
      axles: list(h.axles).map(function (a) { return [trim(a.name), lb(a.weight)]; }).filter(function (a) { return a[0] && a[1]; }),
      states: list(h.states).map(function (r) { return { state: trim(r.state).toUpperCase(), permit: Object.prototype.hasOwnProperty.call(STANDS, r.permit) ? r.permit : '', valid: days(r.from, r.to), road: trim(r.road), escort: trim(r.escort), travel: trim(r.travel), note: trim(r.note) }; }).filter(function (r) { return r.state; }),
      route: trim(h.route), escorts: trim(h.escorts), travel: trim(h.travel), needs: list(h.needs).map(function (n) { return { what: trim(n.what), why: trim(n.why), by: L.fdate(n.by) }; }).filter(function (n) { return n.what; }), as_of: h.as_of };
    return o.size.length || o.loaded.length || o.states.length || o.route || o.escorts || o.travel || o.needs.length ? o : null;
  }
  function two(x) { return !!x[1]; }
  function sizeSay(h) { var w = { Length: ' long', Width: ' wide', Height: ' high' }; return h.size.filter(function (x) { return w[x[0]]; }).map(function (x) { return x[1] + w[x[0]]; }).join(', '); }
  function permitSay(h) {
    var a = h.states, n = a.filter(function (r) { return r.permit === 'in_hand'; }).length; if (!a.some(function (r) { return r.permit; })) return '';
    return n + ' of ' + a.length + ' in hand';
  }
  function escortSay(h) {
    if (h.escorts) return h.escorts; var by = [], a = h.states.filter(function (r) { return r.escort; }); if (!a.length || a.length < h.states.length) return '';      // one state still open: no sum of them all
    a.forEach(function (r) { if (/^none\b/i.test(r.escort)) return; var g = by.filter(function (x) { return x[0] === r.escort; })[0]; if (g) g[1].push(name(r.state)); else by.push([r.escort, [name(r.state)]]); });
    return by.length ? by.map(function (g) { return g[0] + ' in ' + and(g[1]); }).join('. ') : 'None';
  }
  /* The four short lines on the load and on the load sheet (load-show.js). */
  function lines(l) { var h = of(l); return h ? [['Size', sizeSay(h)], ['Permits', permitSay(h)], ['Escorts', escortSay(h)], ['Travel', h.travel]].filter(two) : []; }
  function over(l) { return /^(delivered|cancelled)$/.test(L.stage(l.facts ? l.facts.milestone : l.status)); }
  function needs(l) { var h = !over(l) && of(l); return h ? h.needs.length : 0; }
  function need(l) { var n = needs(l); return n ? 'We need ' + (n === 1 ? 'one thing' : n + ' things') + ' from you' : ''; }
  function asks(l) { var h = !over(l) && of(l); return h ? h.needs.map(function (n) { return n.what; }) : []; }      // for the message about this load
  function href(l) { return '#/load/' + encodeURIComponent(l.uid || l.id) + '/heavy'; }

  function cell(k, v, small) { return v ? '<div><dt>' + k + '</dt><dd>' + v + (small ? '<small>' + small + '</small>' : '') + '</dd></div>' : ''; }
  function sec(id, t, b) { return b ? '<section class="hv-s" aria-labelledby="hv-' + id + '"><h3 id="hv-' + id + '">' + t + '</h3>' + b + '</section>' : ''; }
  function dl(rows) { return rows.length ? '<dl class="ls-d hv-d">' + rows.map(function (r) { return '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>' : ''; }
  function stop(l, k) {
    var s = l.facts[k] || {}, c = city(k === 'pickup' ? l.origin : l.dest), t = s.how === 'appointment' && s.from ? L.win(s.from, s.to) : L.fdate(s.date);
    return cell(k === 'pickup' ? 'Pickup' : 'Delivery', esc(t || 'No day yet'), esc(c) + (t && !(s.how === 'appointment' && s.from) ? ', no set time yet' : ''));
  }
  function badge(p) { return p ? '<span class="hv-b" data-k="' + p + '">' + STANDS[p] + '</span>' : NONE; }
  function table(h) {      // a column is there when at least one state has something in it
    var cols = [['permit', 'Permit'], ['road', 'Roads'], ['escort', 'Escort'], ['travel', 'Travel times']].filter(function (c) { return h.states.some(function (r) { return r[c[0]]; }); }); if (!h.states.length) return '';
    return '<table class="hv-t"><thead><tr><th scope="col">State</th>' + cols.map(function (c) { return '<th scope="col">' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + h.states.map(function (r) {
      return '<tr><th scope="row">' + esc(name(r.state)) + '</th>' + cols.map(function (c) { return '<td data-c="' + c[0] + '" data-l="' + c[1] + '">' + (c[0] === 'permit' ? badge(r.permit) + (r.valid ? '<small>' + esc(r.valid) + '</small>' : '') + (r.note ? '<small>' + esc(r.note) + '</small>' : '') : esc(r[c[0]]) || NONE) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  /* The paper has to stand alone: our name, the load, the customer, and in the sample that it is one. The screen has all of it in its bar, so these two show in print only. */
  function band(l, o) { var logo = $('.ab-logo svg'); return '<div class="hv-pr"><div class="qs-band">' + (logo ? logo.outerHTML : '<b>Engineered Freight Group</b>') + (o.sample ? '<b class="hv-sm">Sample</b>' : '') + '</div><p class="hv-id"><b>Load ' + esc(l.id) + '</b>' + (trim(o.company) ? '<span>' + esc(trim(o.company)) + '</span>' : '') + '</p></div>'; }
  function foot(o) { var t = $('.ab-tel'), n = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent); return '<div class="hv-pr"><div class="qs-f"><span><b>Luke Reiter</b>, Engineered Freight Group</span>' + (n ? '<span>' + n[0] + '</span>' : '') + '<span>efg-usa.com</span></div>' + (o.sample ? '<p class="qs-s">Sample. The load and its permits are made up.</p>' : '') + '</div>'; }
  function page(l, o) {
    var h = of(l), k = encodeURIComponent(l.uid || l.id), wait = !over(l) ? h.needs : [], p = permitSay(h), left = [], map = h.states.length ? '<figure class="hv-map" hidden></figure>' : '';
    ['ordered', 'needed'].forEach(function (s) { var n = h.states.filter(function (r) { return r.permit === s; }).length; if (n) left.push(n + ' ' + s); });
    return '<div class="pt-card pt-wide lp hv">' + band(l, o) + '<a class="more pt-back" href="#/load/' + k + '">Load ' + esc(l.id) + '</a><div class="ls-head"><div class="pt-lh"><div><div class="label">' + esc(L.lane(l)) + '</div><h2 data-focus tabindex="-1">Heavy haul details</h2></div></div><div class="ls-acts"><button class="btn line" id="hv-print" type="button">Print</button></div></div>' +
      '<section class="lp-now ls-top" aria-label="At a glance"><dl class="lt-dl ls-cells">' + cell('Permits', esc(p), esc(left.join(', '))) + stop(l, 'pickup') + stop(l, 'delivery') + '</dl></section>' +
      (wait.length ? '<section class="hv-need" aria-labelledby="hv-n"><h3 id="hv-n">We still need this from you</h3><ol>' + wait.map(function (n) { return '<li><b>' + esc(n.what) + '</b><span>' + esc([n.why, n.by ? 'By ' + n.by + '.' : ''].filter(Boolean).join(' ')) + '</span></li>'; }).join('') + '</ol><a class="btn" href="#/messages/' + k + '">Send it to us</a></section>' : '') +
      '<div class="hv-c"><div>' + sec('s', 'State by state', map + table(h)) + '</div><div>' + sec('p', 'The piece', dl(h.size)) + sec('l', 'Loaded, with the truck', dl(h.loaded)) + sec('a', 'Axle weights', dl(h.axles)) + sec('w', h.escorts ? 'Escorts and travel' : h.route ? 'Route and travel' : 'Travel', dl([['Route', h.route], ['Escorts', h.escorts], ['Allowed times', h.travel]].filter(two))) + '</div></div>' +
      '<p class="lp-src hv-f">' + (L.at(h.as_of) ? 'As of ' + esc(L.at(h.as_of)) + '. ' : '') + 'We line up the permits and the escorts with the carrier.' + (wait.length ? '' : ' <a href="#/messages/' + k + '">Ask about this load</a>') + '</p>' + foot(o) + '</div>';
  }

  /* ---------------------------------------------------------------- the map: the states of this load, each in the color of its permit. No road is drawn: the roads are the ones on the permits, and they stand in words */
  var got = {};
  function read(src, w) {
    if (window[w]) return Promise.resolve(window[w]);
    if (!got[src]) got[src] = new Promise(function (ok, bad) { var s = document.createElement('script'); s.src = src; s.onload = function () { if (window[w]) ok(window[w]); else bad(new Error('no map')); }; s.onerror = function () { delete got[src]; s.remove(); bad(new Error('no map')); }; document.head.appendChild(s); });
    return got[src];
  }
  function box(d) { var b = [1e9, 1e9, -1e9, -1e9], x = 0, y = 0; (d.match(/[Ml]-?\d+ -?\d+/g) || []).forEach(function (t) { var n = t.slice(1).split(' '), abs = t.charAt(0) === 'M'; x = (abs ? 0 : x) + +n[0]; y = (abs ? 0 : y) + +n[1]; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }); return b; }
  /* A state's letters move to a free spot inside their own state when a town's name is in the way. With no free spot they go: the town's name says the state. */
  function settle(fig, s, ox, oy) {
    var svg = $('svg', fig), cities = [].map.call(fig.querySelectorAll('.hv-city, circle'), function (t) { return t.getBBox(); });
    [].forEach.call(fig.querySelectorAll('.hv-on'), function (t) {
      var path = $('path[data-s="' + t.textContent + '"]', fig), b = t.getBBox(), best = null, top = b.height * .22, low = b.height * .78, dx, dy;
      /* m: how far the letters keep from the border. Every spot along them is looked at, so a river bend does not run through the middle. */
      function ok(x, y, m) {
        if (cities.some(function (c) { return x < c.x + c.width + 3 && x + b.width > c.x - 3 && y < c.y + c.height && y + b.height > c.y; })) return false;
        return [0, .25, .5, .75, 1].every(function (q) { return [top - m, low + m].every(function (h) { var p = svg.createSVGPoint(); p.x = (x - m + q * (b.width + 2 * m) - ox) / s; p.y = (y + h - oy) / s; return path.isPointInFill(p); }); });
      }
      [4, 2, 0].forEach(function (m) { if (!best) for (dy = -72; dy <= 72; dy += 3) for (dx = -96; dx <= 96; dx += 3) if ((!best || dx * dx + dy * dy < best[2]) && ok(b.x + dx, b.y + dy, m)) best = [dx, dy, dx * dx + dy * dy]; });
      if (!best) t.remove(); else if (best[2]) t.setAttribute('transform', 'translate(' + best[0] + ' ' + best[1] + ')');
    });
    /* A neighbor's grey letters go when a town, a letter of this trip or another neighbor stands there. */
    var full = [].map.call(fig.querySelectorAll('.hv-city, circle, .hv-on'), function (t) { return t.getBoundingClientRect(); });
    [].forEach.call(fig.querySelectorAll('.hv-off'), function (t) {
      var b = t.getBoundingClientRect(); if (full.some(function (c) { return b.left < c.right + 5 && b.right > c.left - 5 && b.top < c.bottom + 2 && b.bottom > c.top - 2; })) t.remove(); else full.push(b);
    });
  }
  function draw(fig, l, towns) {
    var h = of(l), T = window.EFGTrack; if (!fig || !h.states.length) return Promise.resolve();
    return Promise.all([read('assets/heavy-map-data.js?v=1', 'EFGHeavyMap'), T && towns ? read(towns, 'EFGMapData').catch(function () { return null; }) : null]).then(function (a) {
      var S = a[0], b = [1e9, 1e9, -1e9, -1e9], W, H, s, ox, oy, svg = '', on = {}, ends, tags = ''; if (!fig.isConnected) return; h.states.forEach(function (r) { if (S[r.state]) on[r.state] = r; }); if (!Object.keys(on).length) return;
      Object.keys(on).forEach(function (k) { var x = box(S[k][3]); b = [Math.min(b[0], x[0]), Math.min(b[1], x[1]), Math.max(b[2], x[2]), Math.max(b[3], x[3])]; });
      fig.hidden = false; W = Math.round(fig.clientWidth); H = Math.round(Math.max(240, Math.min(W * .8, 420, (b[3] - b[1] + 40) * W / (b[2] - b[0] + 40)))); s = Math.min((W - 48) / (b[2] - b[0]), (H - 56) / (b[3] - b[1])); ox = W / 2 - (b[0] + b[2]) / 2 * s; oy = H / 2 - (b[1] + b[3]) / 2 * s;
      function X(x) { return Math.round((x * s + ox) * 10) / 10; } function Y(y) { return Math.round((y * s + oy) * 10) / 10; }
      ends = a[1] ? [l.origin, l.dest].map(function (p) { var q = T.point(a[1], p); return q && { x: X(q.x / 5), y: Y(q.y / 5), t: city(p) }; }).filter(Boolean) : [];
      ['', 'on'].forEach(function (w) { Object.keys(S).forEach(function (k) { if (!!on[k] === !!w) svg += '<path d="' + S[k][3] + '"' + (w ? ' data-s="' + k + '" data-k="' + (on[k].permit || 'none') + '"' : '') + '/>'; }); });
      Object.keys(S).forEach(function (k) {
        var x = X(S[k][1]), y = Y(S[k][2]); if (x < 14 || y < 14 || x > W - 14 || y > H - 14) return;
        tags += '<text class="' + (on[k] ? 'hv-on' : 'hv-off') + '"' + (on[k] ? ' data-k="' + (on[k].permit || 'none') + '"' : '') + ' x="' + x + '" y="' + (y + 5) + '">' + k + '</text>';
      });
      var up = ends.length > 1 && ends[0].y <= ends[1].y; tags += ends.map(function (q, i) { var w = q.t.length * 4.4, x = Math.max(w + 8, Math.min(W - w - 8, q.x)), above = i ? !up : up; return '<circle cx="' + q.x + '" cy="' + q.y + '" r="6"/><text class="hv-city" x="' + x + '" y="' + (above ? q.y - 13 : q.y + 24) + '">' + esc(q.t) + '</text>'; }).join('');
      var seen = ['in_hand', 'ordered', 'needed'].filter(function (k) { return h.states.some(function (r) { return r.permit === k; }); });
      fig.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Map of ' + esc(and(h.states.map(function (r) { return name(r.state); }))) + '. The list beside it says how each permit stands."><g transform="translate(' + ox.toFixed(1) + ' ' + oy.toFixed(1) + ') scale(' + s.toFixed(4) + ')">' + svg + '</g>' + tags + '</svg><figcaption>' + seen.map(function (k) { return '<span data-k="' + k + '">Permit ' + STANDS[k].toLowerCase() + '</span>'; }).join('') + '</figcaption>'; settle(fig, s, ox, oy);
    }).catch(function () { fig.hidden = true; });      // the list says it all without a picture
  }
  /* o: {app, view, map: the file with the towns, company: whose load it is, sample}. false: this load is no heavy haul load */
  function show(l, o) {
    if (!of(l)) return false; o.app.mount(page(l, o), 'load', 'Heavy haul details, load ' + l.id); $('#hv-print', o.view).addEventListener('click', function () { var t = document.title; document.title = 'EFG heavy haul, load ' + l.id; window.print(); document.title = t; }); draw($('.hv-map', o.view), l, o.map); return true;
  }
  /* One line for a load that waits for the shipper, among what needs them on the first screen. */
  function line(l) { return '<li><a href="' + href(l) + '"><b>Load ' + esc(l.id) + '</b><span class="ap-ql-l">' + esc(L.lane(l)) + '</span><span class="ap-ql-s">' + esc(need(l)) + '</span><span class="ap-ql-k">' + esc(L.freight(l).what) + '</span></a></li>'; }
  /* All of them: what each one is, how its permits stand, and what it waits for. */
  function all(loads) {
    var a = loads.filter(of);
    return '<div class="ap-h"><h2 data-focus tabindex="-1">Heavy haul</h2></div><section class="ap-p">' + (a.length ? '<ul class="ap-ql hv-l">' + a.map(function (l) { var h = of(l); return '<li><a href="' + href(l) + '"><b>Load ' + esc(l.id) + '</b><span class="ap-ql-l">' + esc(L.lane(l)) + '</span><span class="ap-ql-s">' + esc([permitSay(h) && 'Permits: ' + permitSay(h), need(l)].filter(Boolean).join('. ')) + '</span><span class="ap-ql-k">' + esc([L.freight(l).what, sizeSay(h)].filter(Boolean).join(', ')) + '</span></a></li>'; }).join('') + '</ul>' : '<p class="pt-none">No heavy haul load right now. One with permits shows here, state by state.</p>') + '</section>';
  }
  window.EFGHeavy = { of: of, lines: lines, need: need, needs: needs, asks: asks, permits: function (l) { var h = !over(l) && of(l); return h ? permitSay(h) : ''; }, line: line, href: href, show: show, all: all, draw: draw };
})();
