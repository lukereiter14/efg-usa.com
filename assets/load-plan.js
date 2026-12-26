/* Load plan (load-plan.html): up to 10 kinds of piece, four trailers side by side, a drawing to scale, and one page to forward.
   Plain code in the browser. Nothing is sent from here. No price anywhere.
   Every limit comes from EFGQuote.TRAILERS and the trailer from EFGQuote.evaluate. The deck rule below repeats tryOn in quote-tools.js, which is
   not exported: tools/test-load-plan.js holds the two together. If that rule changes, change this one with it.
   Tests: node tools/test-load-plan.js, node tools/test-load-plan-page.js */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var q = node ? require('./quote-tools.js') : root.EFGQuote;
  if (!q) return;
  var T = q.TRAILERS, KEYS = ['flatbed', 'step_deck', 'rgn', 'conestoga'];
  var WIDE = 102, LEGAL = 162, LITTLE = 12;                                   // 8 ft 6 in, 13 ft 6 in, and what counts as "over by a little"
  var ROAD = { flatbed: 60, step_deck: 40, rgn: 22, conestoga: 60 };          // typical deck height, for the drawing only. The same as live-deck.js
  var COMMON = 576, NEEDS53 = 'It needs a 53 ft flatbed. Many are 48 ft.';     // evaluate counts a flatbed at 53 ft. The common one is 48 ft, as on project-freight.js
  var MAXROWS = 10, MAXPIECES = 60, MAXLINK = 6000, VERSION = '1';
  var ANSWER = { yes: 'Fits', judge: 'Close', no: 'Does not fit' };
  var DIMS = [['l', 'Length', 'length'], ['w', 'Width', 'width'], ['h', 'Height', 'height'], ['wt', 'Weight, lb', 'weight']];

  function said(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function a(key) { return (key === 'rgn' ? 'an ' : 'a ') + (key === 'rgn' ? 'RGN' : T[key].name.toLowerCase()); }
  function mark(inches) { var t = Math.round(inches * 4) / 4, f = Math.floor(t / 12), i = t - f * 12; return (f ? f + "'" : '') + (i || !f ? (f ? ' ' : '') + i + '"' : ''); }
  function lb(n) { return q.commas(n) + ' lb'; }
  function sum(list, k) { return list.reduce(function (n, p) { return n + p[k]; }, 0); }
  function top(list, k) { return Math.max.apply(null, list.map(function (p) { return p[k]; })); }

  /* ---------- 1. one line of the list ---------- */
  // raw: {name, n, l, w, h, wt, kept}. Sizes are rounded up to the quarter inch, the way they are shown.
  function readRow(raw, i) {
    var r = { i: i, state: 'ok', bad: [], missing: [], asks: [], hold: false, p: { i: i, name: tidy(raw.name, 40), n: 1 } }, kept = raw.kept || {}, c = String(raw.n || '').trim();
    var any = r.p.name || c;
    if (c) { if (/^\d{1,4}$/.test(c) && +c > 0) r.p.n = +c; else r.bad.push('count'); }
    DIMS.forEach(function (d) {
      var t = String(raw[d[0]] == null ? '' : raw[d[0]]).trim(), v = d[0] === 'wt' ? q.parseWeight(t) : q.parseSize(t), s;
      if (!t) return r.missing.push(d[2]);
      any = true;
      if (!v) return r.bad.push(d[2]);
      r.p[d[0]] = d[0] === 'wt' ? Math.max(1, v.lb) : Math.ceil(v.inches * 4 - 0.004) / 4;
      s = q.slip(d[2], t);
      if (s && kept[d[0]] !== t) { r.asks.push({ key: d[0], s: s }); if (s.hold) r.hold = true; }
    });
    r.state = !any ? 'empty' : r.bad.length ? 'bad' : r.missing.length ? 'missing' : r.hold ? 'hold' : 'ok';
    return r;
  }
  // one plain line of text: no control characters, nothing that turns the direction of the text around it
  function tidy(s, max) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).replace(/[\ud800-\udfff]/gu, '').trim(); }
  // one entry for each piece on the deck
  function each(rows) { var out = []; rows.forEach(function (p) { for (var k = 0; k < p.n; k++) out.push({ l: p.l, w: p.w, h: p.h, wt: p.wt, i: p.i, name: p.name }); }); return out; }

  /* ---------- 2. each trailer on its own ---------- */
  function grade(v, l) { return v <= l[0] ? 'yes' : v <= l[1] ? 'judge' : 'no'; }
  function worst(g) { return g.indexOf('no') > -1 ? 'no' : g.indexOf('judge') > -1 ? 'judge' : 'yes'; }
  function sideBySide(ps) {
    var rows = [];
    ps.slice().sort(function (x, y) { return y.l - x.l; }).forEach(function (p) {
      for (var i = 0; i < rows.length; i++) if (rows[i].w + p.w <= WIDE) { rows[i].w += p.w; rows[i].h = Math.max(rows[i].h, p.h); rows[i].set.push(p); return; }
      rows.push({ w: p.w, l: p.l, h: p.h, set: [p] });
    });
    return rows;
  }
  // step deck: low, short pieces fill the upper deck as far as they go. The rest ride below.
  function upper(list) {
    var t = T.step_deck, sums = [{ l: 0, on: [] }], seen = { 0: 1 };
    list.forEach(function (p, i) {
      if (p.h > T.flatbed.h[0] || p.l > t.upper) return;
      sums.slice().forEach(function (s) { var l = s.l + p.l; if (l <= t.upper && !seen[l]) { seen[l] = 1; sums.push({ l: l, on: s.on.concat(i) }); } });
    });
    return sums.reduce(function (m, s) { return s.l > m.l ? s : m; });
  }
  function deckFor(key, list) {
    var t = T[key], total = sum(list, 'l'), up, low;
    if (key !== 'step_deck') return { g: grade(total, t.len), total: total, low: total, up: 0, on: [], over: total - t.len[1], past: total - t.len[0] };
    up = upper(list); low = total - up.l;
    return { g: worst([grade(low, t.len), grade(total, t.all)]), total: total, low: low, up: up.l, on: up.on, over: Math.max(low - t.len[1], total - t.all[1]), past: Math.max(low - t.len[0], total - t.all[0]) };
  }
  function check(key, ps) {
    var t = T[key], h = top(ps, 'h'), wt = sum(ps, 'wt'), w = top(ps, 'w'), list = ps.map(function (p) { return { w: p.w, l: p.l, h: p.h, set: [p] }; });
    var d = deckFor(key, list), len = d.g, side = false, o = { key: key, name: t.name };
    // evaluate only adds a conestoga up end to end. Here it gets the same try as the open decks, or the reason would not be true of the freight.
    if (len !== 'yes' && ps.length > 1) {
      var rows = sideBySide(ps), e = deckFor(key, rows);
      if (e.total < d.total && e.g !== 'no') { len = 'judge'; side = true; list = rows; d = e; }
      else if (e.total < d.total && e.over < d.over) { list = rows; d = e; o.tried = true; }
    }
    // the closed sides of a conestoga: evaluate plans nothing wide or longer than a 53 ft deck on one
    o.w = key === 'conestoga' && w > WIDE ? 'no' : 'yes';
    o.h = grade(h, t.h); o.wt = grade(wt, t.wt); o.len = key === 'conestoga' && top(ps, 'l') > T.flatbed.len[1] ? 'no' : len;
    o.fit = worst([o.h, o.wt, o.len, o.w]); o.side = side; o.rows = list; o.d = d; o.tall = h; o.lb = wt; o.wide = w;
    o.why = why(o, t);
    function whole(i) { return q.say(i).replace(/ /g, '\u00a0'); }
    o.cells = {
      h: whole(h) + ' of ' + whole(t.h[0]),
      len: key !== 'step_deck' ? whole(d.total) + ' of ' + whole(t.len[0]) + (key === 'rgn' ? '\u00a0well' : '') : said([d.low ? whole(d.low) + ' of ' + whole(t.len[0]) + '\u00a0lower' : '', d.up ? whole(d.up) + ' of ' + whole(t.upper) + '\u00a0upper' : ''].filter(Boolean)),
      wt: q.commas(wt) + ' of ' + lb(t.wt[0]).replace(' ', '\u00a0')
    };
    return o;
  }
  // the most some trailers of each kind take. Every "too tall" is counted from here.
  function most(key) {
    var t = T[key];
    return { h: q.say(t.h[1]), len: key === 'step_deck' ? q.say(t.len[1]) + ' lower, ' + q.say(t.all[1]) + ' in all' : q.say(t.len[1]) + (key === 'rgn' ? ' well' : ''), wt: lb(t.wt[1]) };
  }
  // one line under the table, so the amounts can be worked back from the page alone
  function basis(all) {
    var out = [];
    all.forEach(function (o) {
      var m = most(o.key), n = [];
      if (o.h === 'no') n.push(m.h + ' tall');
      if (o.len === 'no') n.push('a deck of ' + m.len);
      if (o.wt === 'no') n.push(m.wt);
      if (n.length) out.push(o.name + ': ' + said(n) + '.');
    });
    return out.length ? 'The amounts over are counted from the most some trailers take, not from the planning figure in the table. ' + out.join(' ') : '';
  }
  function why(o, t) {
    var n = [], d = o.d;
    if (o.fit === 'no') {
      if (o.h === 'no') n.push(q.say(o.tall - t.h[1]) + ' too tall');
      if (o.w === 'no') n.push(q.say(o.wide - WIDE) + ' too wide');
      if (o.len === 'no') n.push(q.say(Math.max(d.over, 0.25)) + ' too long');
      if (o.wt === 'no') n.push(lb(o.lb - t.wt[1]) + ' too heavy');
      return cap(said(n)) + ' for ' + a(o.key) + '.' + (o.len === 'no' && o.tried ? ' That is with pieces side by side.' : '');
    }
    if (o.h === 'judge') n.push('Height is ' + q.say(o.tall - t.h[0]) + ' past the planning figure, so the deck has to be measured.');
    if (o.side) n.push('Only with some pieces side by side.');
    if (o.len === 'judge' && d.past > 0) n.push(o.key === 'rgn' ? 'It needs a well of ' + q.say(d.total) + ' or longer.' : o.key === 'step_deck' ? 'It needs a longer step deck, 53 ft or so.' : 'It needs a longer deck, ' + q.say(d.total) + ' at least.');
    if (o.wt === 'judge') n.push('Weight is ' + lb(o.lb - t.wt[0]) + ' past the planning figure, so it takes a light truck and trailer.');
    if (!n.length) n.push('Inside the planning figures.');
    if (o.key === 'flatbed' && d.total > COMMON) n.push(NEEDS53);
    return n.join(' ');
  }
  // the answer over the drawing. Close means one or more of three things, and only a height or a deck past its planning figure asks for a tape measure.
  function verdict(o) {
    var n = [];
    if (o.fit === 'judge') {
      if (o.h === 'judge' || o.len === 'judge' && o.d.past > 0) n.push('a measured trailer');
      if (o.wt === 'judge') n.push('a light truck' + (n.length ? '' : ' and trailer'));
    }
    return ANSWER[o.fit].toLowerCase() + (n.length ? ', needs ' + said(n) : '') + (o.fit === 'judge' && o.side ? ', with pieces side by side' : '');
  }
  // rows: the finished lines. Everything the page shows comes from here.
  function plan(rows) {
    var ps = each(rows), r = q.evaluate(ps), all = KEYS.map(function (k) { return check(k, ps); });
    var pick = r.trailer || (r.over.height || r.over.weight ? 'rgn' : 'flatbed');
    // the deck a flatbed has to have: for the whole load, or for the longest piece when it goes on more than one truck
    var deck = r.trailer === 'flatbed' && !r.stretch ? (r.trucks ? r.longest : all[0].d.total) : 0, long = deck > COMMON && deck <= T.flatbed.len[1];
    return { rows: rows, ps: ps, r: r, all: all, pick: pick, long: long, settle: settle(rows, ps, r, long) };
  }
  function headline(p) {
    var r = p.r, one = !r.trucks;
    return {
      lead: !one ? 'On paper' : !r.trailer ? 'Trailer' : r.judgment ? 'Likely trailer' : 'Trailer',
      name: one ? r.name : 'More than one truck',
      line: !one ? cap(r.split.replace(/^This looks like more than one truck: /, '')) + (r.trailer ? ' The biggest trailer these pieces call for is ' + (r.stretch ? 'a stretch flatbed' : a(r.trailer)) + '.' : '')
        : !r.trailer ? 'These sizes are past the planning figures below, so the trailer is worked out from the piece.'
          : (r.stretch ? 'Longer than a fixed deck.' : r.fit === 'no' ? 'Past its planning figures. See what to settle.' : r.fit === 'judge' ? 'Close. See what to settle.' : 'It takes these pieces on paper' + (p.long ? ', on a 53 ft deck.' : '.'))
            + (r.conestoga === 'yes' ? ' A conestoga also fits on paper, if it has to stay dry.' : '')
    };
  }

  /* ---------- 3. what to settle ---------- */
  // the reason for a second truck stands in the headline, on the page and on paper, so it is not said again here
  function settle(rows, ps, r, long53) {
    var out = [], wt = sum(ps, 'wt'), long = T.flatbed.len[1], OFF = 'Does something come off, such as a mast, rail, bucket or skid?';
    function who(list) {   // three or more in a row are said as one: pieces 1 to 4 and 7
      var runs = [];
      list.forEach(function (p) { var r = runs[runs.length - 1]; if (r && p.i === r[r.length - 1] + 1) r.push(p.i); else runs.push([p.i]); });
      return (list.length > 1 ? 'pieces ' : 'piece ') + said([].concat.apply([], runs.map(function (r) { return r.length > 2 ? [r[0] + ' to ' + r[r.length - 1]] : r; })));
    }
    function by(list, k, max) {   // the same amount is said once, for all the pieces it is true of
      var sets = [];
      list.forEach(function (p) { var t = q.say(p[k] - max), s = sets.filter(function (s) { return s.t === t; })[0]; if (s) s.on.push(p); else sets.push({ t: t, on: [p] }); });
      var out = sets.map(function (s) { return who(s.on) + ' by ' + s.t + (s.on.length > 1 ? ' each' : ''); });
      return sets.length < list.length ? out.join('; ') : said(out);
    }
    function near(k, max) { return rows.filter(function (p) { return p[k] > max && p[k] - max <= LITTLE; }); }
    if (r.trucks && wt > T.flatbed.wt[1] && wt - T.flatbed.wt[1] <= 2000) out.push({ t: 'The weight is only ' + lb(wt - T.flatbed.wt[1]) + ' past ' + lb(T.flatbed.wt[1]) + '. Is it from a scale or an estimate?' });
    if (long53) out.push({ t: r.trucks ? 'The longest piece needs a 53 ft flatbed. Many are 48 ft.' : NEEDS53 });
    ['flatbed', 'step_deck', 'rgn'].forEach(function (k) {
      var n = near('h', T[k].h[1]);
      if (n.length) out.push({ t: 'A little too tall for ' + a(k) + ': ' + by(n, 'h', T[k].h[1]) + '. ' + OFF + (n.length > 1 ? ' Take that much off and their height is close. At ' : ' Take ' + q.say(n[0].h - T[k].h[1]) + ' off and its height is close. At ') + q.say(T[k].h[0]) + ' or less it can be planned on.' });
    });
    var wide = rows.filter(function (p) { return p.w > WIDE; }), nw = near('w', WIDE);
    if (nw.length) out.push({ t: 'A little over 8 ft 6 in wide: ' + by(nw, 'w', WIDE) + '. ' + OFF });
    if (wide.length) out.push({ t: 'Wider than 8 ft 6 in: ' + who(wide) + '. A permit is usually needed.', link: 'Limits by state' });
    var tall = rows.filter(function (p) { return p.h > T.rgn.h[1] || (p.l > T.step_deck.len[1] && p.h > T.flatbed.h[1]); });
    if (r.over.height && tall.length) out.push({ t: 'Taller than 13 ft 6 in once it is on a trailer: ' + who(tall) + '. A height permit and a checked route are usually needed.' });
    var far = rows.filter(function (p) { return p.l > long; });
    if (far.length) out.push({ t: 'Longer than a 53 ft deck: ' + by(far, 'l', long) + '. It takes a stretch trailer or hangs over, and a permit may be needed.' });
    if (r.over.weight && !(r.trucks && wt > T.flatbed.wt[1] && !rows.some(function (p) { return p.wt > T.flatbed.wt[1]; }))) {
      out.push({ t: 'Likely over 80,000 lb gross with the truck and trailer. Permits for weight are usually only given when the load cannot be split into smaller pieces.' + (rows.length === 1 && wt - T.flatbed.wt[1] <= 2000 ? ' Is the weight from a scale or an estimate?' : '') });
    }
    r.calls.forEach(function (c) { out.push({ t: c }); });
    if (!out.length && !r.trucks) out.push({ t: 'Nothing stands out on paper. Check the sizes and the weight as it ships, with skids, crates and dunnage counted.' });
    out.push({ t: 'Height limits are set by each state, 13 ft 6 in in many of them. The lowest one on the route counts.', link: wide.length ? '' : 'Limits by state' });
    return out;
  }

  /* ---------- 4. where the pieces stand in the drawing ---------- */
  function layout(o) {
    var key = o.key, t = T[key], d = o.d, L, decks, items = [], left = [], fits = o.len !== 'no';
    if (key === 'step_deck') {
      var u = t.upper; L = t.all[0];
      if (d.low > t.len[0] || d.total > t.all[0]) { L = t.all[1]; u = Math.max(120, Math.min(u, d.up)); }
      decks = [{ x: 0, l: u, y: 60, name: 'upper deck' }, { x: u, l: L - u, y: ROAD[key], name: 'lower deck' }];
    } else if (key === 'rgn') {
      var well = Math.max(t.len[0], Math.min(t.len[1], d.total)); L = 139 + well + 139; decks = [{ x: 139, l: well, y: ROAD[key], name: 'well' }];
    } else { L = d.total > t.len[0] ? t.len[1] : t.len[0]; decks = [{ x: 0, l: L, y: ROAD[key], name: 'deck' }]; }
    function stand(list, k) {
      var use = sum(list, 'l'), x = k.x + Math.max(0, (k.l - use) / 2);
      list.forEach(function (row) { items.push({ x: x, y: k.y, l: row.l, h: row.h, set: row.set, deck: k.name }); x += row.l; });
    }
    var on = {}; d.on.forEach(function (i) { on[i] = 1; });
    var low = o.rows.filter(function (row, i) { return !on[i]; }), main = decks[decks.length - 1];
    if (d.on.length) stand(o.rows.filter(function (row, i) { return on[i]; }), decks[0]);
    if (!fits) {     // what goes on is drawn, the rest is named. A piece longer than the deck is drawn hanging over.
      var use = 0, keep = [];
      low.forEach(function (row) { if (!keep.length || use + row.l <= main.l) { keep.push(row); use += row.l; } else left = left.concat(row.set); });
      low = keep;
    }
    stand(low, main);
    return { key: key, L: L, decks: decks, items: items, left: left, end: Math.max(L, items.length ? Math.max.apply(null, items.map(function (i) { return i.x + i.l; })) : 0), top: Math.max.apply(null, items.map(function (i) { return i.y + i.h; })) };
  }
  function counted(list, o) {   // [1, 1, 2] as "piece 1 (2 of 3) and piece 2": how many of the line are in this place, of how many in all
    var n = {}, all = {}, order = [];
    o.rows.forEach(function (row) { row.set.forEach(function (p) { all[p.i] = (all[p.i] || 0) + 1; }); });
    list.forEach(function (p) { if (!n[p.i]) { n[p.i] = 0; order.push(p); } n[p.i]++; });
    return said(order.map(function (p) { return 'piece ' + p.i + (p.name ? ', ' + p.name : '') + (all[p.i] > 1 ? ' (' + n[p.i] + ' of ' + all[p.i] + ')' : ''); }));
  }
  function describe(o, v) {
    var t = cap(a(o.key)) + ' from the side, drawn to scale. ';
    v.decks.forEach(function (k) {
      var on = v.items.filter(function (i) { return i.deck === k.name; }), set = [].concat.apply([], on.map(function (i) { return i.set; }));
      t += cap(k.name) + ', ' + q.say(k.l) + ': ' + (set.length ? counted(set, o) : 'nothing') + '. ';
    });
    t += 'Tallest point about ' + q.say(v.top) + ' above the road, on a deck of typical height. ';
    if (o.side) t += 'Some pieces ride side by side, so one can hide another. ';
    if (v.left.length) t += 'No room for ' + counted(v.left, o) + '. ';
    return t + 'Where each piece sits along the deck is not worked out here.';
  }

  /* ---------- 5. the link. Everything after the #, which a browser does not send. ---------- */
  function b64(s) { return (node ? Buffer.from(s, 'binary').toString('base64') : root.btoa(s)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unb64(s) { s = s.replace(/-/g, '+').replace(/_/g, '/'); return node ? Buffer.from(s, 'base64').toString('binary') : root.atob(s); }
  function tally(s) { for (var h = 2166136261, i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return ('0000000' + h.toString(16)).slice(-8); }
  // m: {name, from, to, show, made, rows}
  function pack(m) {
    var data = [m.name, m.from, m.to, KEYS.indexOf(m.show), m.made, m.rows.map(function (p) { return [p.name, p.n, p.l * 4, p.w * 4, p.h * 4, p.wt]; })];
    var body = b64(unescape(encodeURIComponent(JSON.stringify(data))));
    return 'plan=' + VERSION + '.' + tally(body) + '.' + body;
  }
  function unpack(hash) {
    var s = String(hash || '').replace(/^#/, ''), m, d, rows, ok, n = 0;
    if (s.length > MAXLINK || !(m = /^plan=(\d{1,3})\.([0-9a-f]{8})\.([A-Za-z0-9_-]+)$/.exec(s)) || m[1] !== VERSION || tally(m[3]) !== m[2]) return null;
    try { d = JSON.parse(decodeURIComponent(escape(unb64(m[3])))); } catch (e) { return null; }
    function text(x, max) { return typeof x === 'string' && x === tidy(x, max); }
    function whole(x, lo, hi) { return typeof x === 'number' && x % 1 === 0 && x >= lo && x <= hi; }
    ok = Array.isArray(d) && d.length === 6 && text(d[0], 60) && text(d[1], 60) && text(d[2], 60) && whole(d[3], -1, 3) && typeof d[4] === 'string' && day(d[4]) && Array.isArray(d[5]) && d[5].length > 0 && d[5].length <= MAXROWS;
    if (!ok) return null;
    rows = d[5].map(function (p, i) {
      if (!Array.isArray(p) || p.length !== 6 || !text(p[0], 40) || !whole(p[1], 1, MAXPIECES) || ![2, 3, 4].every(function (k) { return whole(p[k], 1, 48000); }) || !whole(p[5], 1, 9999999)) { ok = false; return null; }
      n += p[1];
      return { i: i + 1, name: p[0], n: p[1], l: p[2] / 4, w: p[3] / 4, h: p[4] / 4, wt: p[5] };
    });
    return ok && n <= MAXPIECES ? { name: d[0], from: d[1], to: d[2], show: KEYS[d[3]] || '', made: d[4], rows: rows } : null;
  }
  var MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  function day(iso) {
    var m = /^(20\d\d)-(\d\d)-(\d\d)$/.exec(iso), d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d && d.toISOString().slice(0, 10) === iso ? MON[m[2] - 1] + ' ' + +m[3] + ', ' + m[1] : '';
  }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  // the quote page reads length,width,height,weight; one group for each piece, the first 10
  function forQuote(ps) { return 'send-a-load.html#load=' + ps.slice(0, 10).map(function (p) { return [p.l, p.w, p.h, p.wt].join(','); }).join(';'); }

  var api = { KEYS: KEYS, ROAD: ROAD, MAXPIECES: MAXPIECES, readRow: readRow, each: each, check: check, most: most, basis: basis, verdict: verdict, plan: plan, headline: headline, layout: layout, describe: describe, pack: pack, unpack: unpack, tally: tally, b64: b64, day: day, forQuote: forQuote, mark: mark, tidy: tidy };
  if (node) { module.exports = api; return; }

  /* ---------- 6. the drawing ---------- */
  var doc = root.document;
  function $(id) { return doc.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  function svg(tag, attrs, text) {
    var e = doc.createElementNS('http://www.w3.org/2000/svg', tag), k;
    for (k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  // px: how wide it will stand, so the lettering keeps its size on a phone and on paper. One unit is one inch.
  function draw(o, v, px, label) {
    var size = px < 520 ? 12.5 : px < 900 ? 13 : 15, end = v.end, u, fs, left = 12, right, W, i;
    for (i = 0; i < 3; i++) { fs = (fs || 14); right = fs * 6.2; W = left + end + right; u = W / px; fs = size * u; }
    var head = Math.max(LEGAL, v.top) + fs * 1.9, foot = fs * 5.2, s = svg('svg', { viewBox: [-left, -head, W, head + foot].map(function (n) { return Math.round(n * 10) / 10; }).join(' '), role: 'img', 'aria-label': label });
    function add(tag, attrs, text) { var e = svg(tag, attrs, text); s.appendChild(e); return e; }
    function words(x, y, text, cls, anchor) { add('text', { x: x, y: y, 'class': cls || '', 'text-anchor': anchor || 'middle', 'font-size': fs }, text); }
    function room(text) { return text.length * fs * 0.56 + fs * 0.5; }
    function across(x1, x2, y, text) {   // a dimension line with a tick at each end and its size in the middle
      if (x2 - x1 < 2) return;
      add('path', { 'class': 'lp-dim', d: 'M' + x1 + ' ' + y + 'H' + x2 + 'M' + x1 + ' ' + (y - fs * .35) + 'v' + fs * .7 + 'M' + x2 + ' ' + (y - fs * .35) + 'v' + fs * .7 });
      if (room(text) <= x2 - x1) words((x1 + x2) / 2, y + fs * 1.05, text);
    }
    add('line', { 'class': 'lp-road', x1: -left, y1: 0, x2: end + fs * .9, y2: 0 });
    // the trailer
    var L = v.L, k = v.decks, th = 9, path;
    if (v.key === 'step_deck') path = 'M0 -60H' + k[1].x + 'V-40H' + L + 'V' + (th - 40) + 'H' + (k[1].x - th) + 'V' + (th - 60) + 'H0Z';
    else if (v.key === 'rgn') path = 'M0 -59H104L139 -22H' + (k[0].x + k[0].l) + 'L' + (k[0].x + k[0].l + 26) + ' -40H' + L + 'V' + (th - 40) + 'H' + (k[0].x + k[0].l + 30) + 'L' + (k[0].x + k[0].l + 4) + ' ' + (th - 22) + 'H134L99 ' + (th - 59) + 'H0Z';
    else path = 'M0 -60H' + L + 'V' + (th - 60) + 'H0Z';
    if (v.key === 'conestoga') {
      var ch = -60 - T.conestoga.h[0], bows = 'M0 -60V' + ch + 'H' + L + 'V-60';
      for (i = 1; i < 12; i++) bows += 'M' + Math.round(L * i / 12) + ' ' + ch + 'V-60';
      add('path', { 'class': 'lp-cover', d: bows });
    }
    var r = v.key === 'flatbed' || v.key === 'conestoga' ? 20 : 15, ax = r === 20 ? [L - 156, L - 36] : [L - 88, L - 44], gear = v.key === 'rgn' ? 80 : 104;
    if (r === 20) add('path', { 'class': 'lp-beam', d: 'M90 -51L140 -40H' + (L - 190) + 'L' + (L - 150) + ' -44' });
    add('path', { 'class': 'lp-leg', d: 'M' + gear + ' -50V-3M' + (gear - 9) + ' -3H' + (gear + 9) });
    add('path', { 'class': 'lp-deck', d: path });
    ax.forEach(function (x) { add('circle', { 'class': 'lp-tire', cx: x, cy: -r, r: r }); add('circle', { 'class': 'lp-hub', cx: x, cy: -r, r: r * .42 }); });
    // the freight
    v.items.forEach(function (it) {
      var set = it.set.slice().sort(function (x, y) { return y.h * y.l - x.h * x.l; }), nums = [], tag, name = it.set[0].name;
      set.forEach(function (p, n) {
        var out = it.x + p.l > v.L + .5 || o.h === 'no' && p.h > T[o.key].h[1];
        add('rect', { 'class': 'lp-pc' + (out ? ' over' : '') + (n ? ' back' : ''), x: it.x, y: -it.y - p.h, width: p.l, height: p.h });
        if (nums.indexOf(p.i) < 0) nums.push(p.i);
      });
      tag = nums.join(', ');
      if (nums.length === 1 && name && room(tag + ' ' + name) <= it.l) tag += ' ' + name;
      if (room(tag) <= it.l + fs * .4 && it.h > fs * 1.1) words(it.x + it.l / 2, -it.y - it.h / 2 + fs * .35, tag, set.length > 1 ? 'lp-tag lp-on' : 'lp-tag');
      across(it.x, it.x + it.l, fs * 1, mark(it.l));
    });
    // the legal height most states use, and the sizes
    add('line', { 'class': 'lp-lim', x1: -left, y1: -LEGAL, x2: end + fs * .3, y2: -LEGAL });   // stops short of the total height, which can stand at the same level
    words(-left, -LEGAL - fs * .5, "13' 6\" above the road", 'lp-limt', 'start');
    k.forEach(function (d) { var t = mark(d.l) + ' ' + d.name; across(d.x, d.x + d.l, fs * 3.2, room(t) <= d.l ? t : mark(d.l)); });
    var hi = v.items.reduce(function (m, it) { return it.y + it.h > m.y + m.h ? it : m; }), x = end + fs * 1.3;
    add('path', { 'class': 'lp-ext', d: 'M' + (hi.x + hi.l) + ' ' + -(hi.y + hi.h) + 'H' + (x + fs * .35) });
    add('path', { 'class': 'lp-dim', d: 'M' + x + ' 0V' + -(hi.y + hi.h) + [0, hi.y, hi.y + hi.h].map(function (y) { return 'M' + (x - fs * .35) + ' ' + -y + 'h' + fs * .7; }).join('') });
    words(x + fs * .6, -hi.y / 2 + fs * .35, mark(hi.y), '', 'start');
    words(x + fs * .6, -hi.y - hi.h / 2 + fs * .35, mark(hi.h), '', 'start');
    words(x - fs * .35, -(hi.y + hi.h) - fs * .5, mark(hi.y + hi.h), 'lp-tag lp-total', 'start');
    return s;
  }

  /* ---------- 7. the page ---------- */
  var box = $('lp'); if (!box) return;
  var form = $('lp-form'), rowsBox = $('lp-rows'), add = $('lp-add'), wait = $('lp-wait'), res = $('lp-result'), sheet = $('lp-sheet'), note = $('lp-note'), copied = $('lp-copied'), link = $('lp-link');
  var top3 = { name: $('lp-name'), from: $('lp-from'), to: $('lp-to') };
  var KEY = 'efg-load-plan', MAXAGE = 30 * 864e5, uid = 0, timer = 0, show = '', made = '', now = null, last = '', lastw = 0, opened = false, sample = false, mine = null, dirty = false;
  var store = null; try { store = root.localStorage; store.getItem(KEY); } catch (e) { store = null; }

  function rows() { return [].slice.call(rowsBox.children); }
  function get(row, k) { return row.querySelector('[data-k="' + k + '"]'); }
  function rawOf(row) { var o = { kept: row.kept }; ['name', 'n', 'l', 'w', 'h', 'wt'].forEach(function (k) { o[k] = get(row, k).value; }); return o; }
  function addRow(v, focus) {
    if (rows().length >= MAXROWS) return;
    var id = 'lp-' + (++uid), g = el('div', { 'class': 'lp-fs' }), row = el('fieldset', { 'class': 'lp-row' }, [el('legend'), g, el('div', { 'class': 'lp-say', id: id + 'say', role: 'status' })]);
    function field(k, label, attrs) {
      var i = el('input', Object.assign({ id: id + k, type: 'text', autocomplete: 'off', maxlength: '24', 'data-k': k, 'aria-describedby': id + 'say' }, attrs)); i.value = v && v[k] || '';
      g.appendChild(el('div', { 'class': 'lp-f lp-' + k }, [el('label', { 'for': id + k, text: label }), i]));
    }
    field('name', 'What is it', { maxlength: '40', placeholder: 'Pump on a skid' });
    field('n', 'How many', { inputmode: 'numeric', maxlength: '4', placeholder: '1' });
    field('l', 'Length', { placeholder: "12' 6\"" }); field('w', 'Width', { placeholder: '8' }); field('h', 'Height', { placeholder: '96 in' }); field('wt', 'Weight each, lb', { placeholder: '18,000' });
    var rm = el('button', { type: 'button', 'class': 'qt-mini lp-rm', text: 'Remove' });
    rm.addEventListener('click', function () { row.remove(); number(); touched(); add.focus(); });
    g.appendChild(rm); row.kept = v && v.kept || {};
    rowsBox.appendChild(row); number();
    if (focus) get(row, 'name').focus();
    return row;
  }
  function number() {
    var all = rows();
    all.forEach(function (r, i) { var b = r.querySelector('.lp-rm'); r.querySelector('legend').textContent = 'Piece ' + (i + 1); b.setAttribute('aria-label', 'Remove piece ' + (i + 1)); b.hidden = all.length === 1; });
    add.hidden = all.length >= MAXROWS;
  }
  function under(row, r) {
    var s = row.querySelector('.lp-say'), key = r.i + r.state + r.bad.join() + r.asks.map(function (x) { return x.s.q; }).join('|');
    ['n', 'l', 'w', 'h', 'wt'].forEach(function (k) { get(row, k).removeAttribute('aria-invalid'); });
    r.bad.forEach(function (b) { get(row, b === 'count' ? 'n' : DIMS.filter(function (d) { return d[2] === b; })[0][0]).setAttribute('aria-invalid', 'true'); });
    if (s.getAttribute('data-s') === key) return;
    s.setAttribute('data-s', key); s.textContent = '';
    if (r.bad.length) s.appendChild(el('p', { text: 'Check the ' + said(r.bad) + '.' + (r.bad.join() === 'count' ? ' A whole number.' : r.bad.join() === 'weight' ? ' Pounds, like 42,000.' : r.bad[0] === 'count' ? '' : " A size like 12, 12' 6\" or 150 in.") }));
    r.asks.forEach(function (x) {
      var i = get(row, x.key), p = el('p', { 'class': 'lp-ask' }, [el('span', { text: x.s.q })]);
      x.s.opts.concat([[x.s.keep, null]]).forEach(function (o) {
        var b = el('button', { type: 'button', 'class': 'qt-mini', text: o[0] });
        b.addEventListener('click', function () { if (o[1] === null) row.kept[x.key] = i.value.trim(); else i.value = o[1]; i.focus(); touched(); });
        p.appendChild(b);
      });
      s.appendChild(p);
    });
  }
  function sized(p) { return q.say(p.l) + ' long, ' + q.say(p.w) + ' wide, ' + q.say(p.h) + ' tall'; }
  function model() { return { name: tidy(top3.name.value, 60), from: tidy(top3.from.value, 60), to: tidy(top3.to.value, 60), show: show, made: made, rows: now.rows }; }
  function address() { return root.location.origin + root.location.pathname + '#' + pack(model()); }

  function table(p) {
    var from = basis(p.all), t = el('table', { 'class': 'itb lp-tab', role: 'table' }), body = el('tbody', { role: 'rowgroup' });
    t.appendChild(el('caption', { text: 'Each trailer by itself. The second number is what to plan on.' }));
    t.appendChild(el('thead', { role: 'rowgroup' }, [el('tr', { role: 'row' }, ['Trailer', 'Answer', 'Height', 'Deck length', 'Weight'].map(function (h) { return el('th', { scope: 'col', role: 'columnheader', text: h }); }))]));
    p.all.forEach(function (o) {
      var best = !p.r.trucks && !p.r.stretch && o.key === p.r.trailer;
      function cell(k, g) { return el('td', { role: 'cell', 'data-k': k === 'h' ? 'Height' : k === 'len' ? 'Deck length' : 'Weight', 'class': 'lp-' + g, text: o.cells[k] }); }
      body.appendChild(el('tr', { role: 'row', 'class': best ? 'lp-best' : '' }, [
        el('th', { scope: 'row', role: 'rowheader', text: o.name }),
        el('td', { role: 'cell', 'data-k': 'Answer' }, [el('b', { 'class': 'lp-ans lp-a-' + o.fit, text: ANSWER[o.fit] }), ' ', el('span', { text: o.why })]),
        cell('h', o.h), cell('len', o.len), cell('wt', o.wt)]));
    });
    t.appendChild(body); return el('div', {}, [t, from ? el('p', { 'class': 'lp-sum', text: from }) : null]);
  }
  function pieces(p) {
    var t = el('table', { 'class': 'lp-list', role: 'table' }), body = el('tbody', { role: 'rowgroup' });
    t.appendChild(el('thead', { role: 'rowgroup' }, [el('tr', { role: 'row' }, ['Piece', 'How many', 'Length', 'Width', 'Height', 'Weight each'].map(function (h) { return el('th', { scope: 'col', role: 'columnheader', text: h }); }))]));
    p.rows.forEach(function (x) { body.appendChild(el('tr', { role: 'row' }, [el('th', { scope: 'row', role: 'rowheader', text: x.i + (x.name ? '. ' + x.name : '') })].concat([['How many', String(x.n)], ['Length', q.say(x.l)], ['Width', q.say(x.w)], ['Height', q.say(x.h)], ['Weight each', lb(x.wt)]].map(function (c) { return el('td', { role: 'cell', 'data-k': c[0], text: c[1] }); })))); });
    t.appendChild(body);
    return el('div', { 'class': 'lp-listw' }, [t, el('p', { 'class': 'lp-sum', text: q.commas(p.ps.length) + (p.ps.length === 1 ? ' piece, ' : ' pieces, ') + lb(p.r.weight) + ' in all. Pieces are laid on the deck, not stacked.' })]);
  }
  function settled(p, paper) {
    return el('ul', { 'class': 'lp-set' }, p.settle.map(function (x) { return el('li', {}, [x.t, !paper && x.link ? ' ' : null, !paper && x.link ? el('a', { href: 'size-weight-limits-by-state.html', text: x.link }) : null]); }));
  }
  function shown() { var k = show || now.pick; return now.all.filter(function (o) { return o.key === k; })[0]; }
  function title(m) { return m.name || 'Load plan'; }
  function lane(m) { return m.from && m.to ? m.from + ' to ' + m.to : m.from ? 'From ' + m.from : m.to ? 'To ' + m.to : ''; }
  var NOTE = 'Planning figures, not limits. Trailers vary. The carrier and the driver decide the final load.', PIC = 'Planning drawing, not a load diagram for the driver.';

  function picture() {
    var o = shown(), v = layout(o), say = describe(o, v), at = $('lp-draw'), w = Math.max(220, Math.round(at.clientWidth || 1100));
    lastw = w; at.textContent = ''; at.appendChild(draw(o, v, w, say));
    $('lp-say').textContent = say; $('lp-dname').textContent = o.name + ': ' + verdict(o);
    [].forEach.call(res.querySelectorAll('input[name="lp-show"]'), function (i) { i.checked = i.value === o.key; });
    paper(o, v, say);
  }
  // the page on paper stands ready all the time, so printing needs no second step
  function paper(o, v, say) {
    var m = model(), h = headline(now), sub = [lane(m), 'Made ' + day(made)].filter(Boolean).join('. ') + '.';
    sheet.textContent = ''; sheet.classList.toggle('lp-tight', now.rows.length + now.settle.length > 8);
    [el('div', { 'class': 'lp-ph' }, [el('div', {}, [el('p', { 'class': 'lp-pt', text: title(m) }), el('p', { text: sub })]), el('p', { 'class': 'lp-po', text: 'efg-usa.com' })]),
      el('p', { 'class': 'lp-pn' }, [el('b', { text: h.lead + ': ' + h.name + '. ' }), h.line]),
      el('h2', { text: 'Pieces' }), pieces(now),
      el('h2', { text: 'Drawing: ' + o.name }), draw(o, v, 720, say), el('p', { 'class': 'lp-pf', text: PIC + (v.left.length ? ' No room for ' + counted(v.left.map(function (p) { return { i: p.i }; }), o) + '.' : '') }),
      el('h2', { text: 'Trailers side by side' }), table(now),
      el('h2', { text: 'What to settle' }), settled(now, true),
      el('p', { 'class': 'lp-pe', text: NOTE + ' Made ' + day(made) + ' at efg-usa.com.' })].forEach(function (x) { sheet.appendChild(x); });
  }
  // the example is only for an empty form: it never takes the place of something typed
  function offer() { $('lp-try').hidden = [].some.call(form.querySelectorAll('input'), function (i) { return i.value.trim(); }); }
  function run() {
    offer();
    var all = rows().map(function (row, i) { var r = readRow(rawOf(row), i + 1); under(row, r); return r; });
    var some = all.filter(function (r) { return r.state !== 'empty'; }), open = some.filter(function (r) { return r.state !== 'ok'; })[0], n = some.reduce(function (t, r) { return t + r.p.n; }, 0), msg = '';
    if (!some.length) msg = 'Type the first piece and the trailers show here.';
    else if (open) msg = 'Piece ' + open.i + ': ' + (open.state === 'bad' ? 'check the ' + said(open.bad) : open.state === 'missing' ? 'add the ' + said(open.missing) : 'answer the question under it') + '. Then the plan shows here.';
    else if (n > MAXPIECES) msg = 'That is ' + q.commas(n) + ' pieces. This page plans up to ' + MAXPIECES + '. List a bundle or a pallet as one piece.';
    doc.body.classList.toggle('lp-has', !msg);
    res.hidden = !!msg; wait.hidden = !msg;
    if (msg) { if (wait.textContent !== msg) wait.textContent = msg; now = null; last = ''; sheet.textContent = ''; return; }
    var key = JSON.stringify([some.map(function (r) { return r.p; }), top3.name.value, top3.from.value, top3.to.value, show, made]);
    if (key === last) return;
    last = key; copied.textContent = ''; link.hidden = true;
    now = plan(some.map(function (r) { return r.p; }));
    var m = model(), h = headline(now), extra = now.ps.length - 10;
    $('lp-title').textContent = title(m);
    $('lp-lane').textContent = [lane(m), 'Made ' + day(made)].filter(Boolean).join('. ') + '.';
    $('lp-lead').textContent = h.lead; $('lp-pick').textContent = h.name; $('lp-line').textContent = h.line;
    function fill(id, node) { var e = $(id); e.textContent = ''; e.appendChild(node); }
    fill('lp-pieces', pieces(now)); fill('lp-table', table(now)); fill('lp-settle', settled(now));
    $('lp-go').setAttribute('href', forQuote(now.ps));
    $('lp-gonote').textContent = extra > 0 ? 'The quote page takes 10 pieces, so the first 10 go with it. Put the other ' + extra + ' in the message.' : '';
    picture();
  }

  /* the unfinished plan, kept in this browser only */
  function save() {
    if (!store || opened || sample || !dirty) return;
    var d = { t: Date.now(), name: top3.name.value, from: top3.from.value, to: top3.to.value, show: show, made: made, rows: rows().map(rawOf) };
    var any = d.name || d.from || d.to || d.rows.some(function (r) { return r.name || r.n || r.l || r.w || r.h || r.wt; });
    try { if (any) store.setItem(KEY, JSON.stringify(d)); else store.removeItem(KEY); } catch (e) {}
  }
  function kept() {
    var d = null; try { d = store && JSON.parse(store.getItem(KEY)); } catch (e) {}
    return d && Array.isArray(d.rows) && Date.now() - d.t < MAXAGE ? d : null;
  }
  function fillFrom(d) {
    clearTimeout(timer); timer = 0; sample = false;
    rowsBox.textContent = ''; ['name', 'from', 'to'].forEach(function (k) { top3[k].value = typeof d[k] === 'string' ? d[k].slice(0, 60) : ''; });
    show = KEYS.indexOf(d.show) > -1 ? d.show : ''; made = day(d.made || '') ? d.made : today();
    (d.rows || []).slice(0, MAXROWS).forEach(function (r) { addRow(r || {}); });
    if (!rows().length) addRow();
    last = ''; run();
  }
  // the visitor changed something: from here on it is their own plan, made today
  function mineNow() {
    dirty = true; sample = false;
    if (opened) { opened = false; tell(''); }
    if (/^#plan=/.test(root.location.hash)) root.history.replaceState(null, '', root.location.pathname + root.location.search);
    made = today();
  }
  function touched() { clearTimeout(timer); timer = 0; mineNow(); run(); save(); }
  // what leaves the page is what stands in the boxes, even if the last key was pressed a moment ago
  function ready() { if (timer) touched(); return !!now; }
  function later() { offer(); clearTimeout(timer); timer = setTimeout(touched, 450); }
  function tell(text, button, act) {
    note.textContent = ''; note.hidden = !text; if (!text) return;
    note.appendChild(el('span', { text: text }));
    if (button) { var b = el('button', { type: 'button', 'class': 'qt-mini', text: button }); b.addEventListener('click', act); note.appendChild(b); }
  }
  function order(planFirst) { (planFirst ? [res, form, wait] : [form, wait, res]).forEach(function (e) { box.appendChild(e); }); }
  function own() { opened = false; root.history.replaceState(null, '', root.location.pathname + root.location.search); order(false); tell(''); fillFrom(mine); form.querySelector('input').focus(); }
  function start() {
    var hash = root.location.hash, got = /^#plan/.test(hash) ? unpack(hash) : null;
    mine = kept(); opened = !!got;
    if (got) {
      // whoever gets the link came for the plan, so it stands above the boxes
      order(true);
      fillFrom({ name: got.name, from: got.from, to: got.to, show: got.show, made: got.made, rows: got.rows.map(function (p) { return { name: p.name, n: String(p.n), l: q.say(p.l), w: q.say(p.w), h: q.say(p.h), wt: q.commas(p.wt) + ' lb' }; }) });
      if (mine) tell('This plan came with the link. You also have a plan of your own in this browser. Changing this one replaces it.', 'Open the saved plan', own);
      else tell('This plan came with the link. To change it, use the boxes under it.');
    } else if (/^#plan/.test(hash)) {
      root.history.replaceState(null, '', root.location.pathname + root.location.search);
      order(false); fillFrom({});
      if (mine) tell('That link is cut short or changed, so the plan in it can’t be read. Ask for it again, or start here.', 'Open the saved plan', own);
      else tell('That link is cut short or changed, so the plan in it can’t be read. Ask for it again, or start here.');
    } else fillFrom(mine || {});
  }

  form.addEventListener('input', later);
  form.addEventListener('submit', function (e) { e.preventDefault(); touched(); });
  form.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault(); var all = [].slice.call(form.querySelectorAll('input')); (all[all.indexOf(e.target) + 1] || add).focus();
  });
  add.addEventListener('click', function () { addRow(null, true); touched(); });
  $('lp-over').addEventListener('click', function () {
    tell('');
    try { if (store && !opened) store.removeItem(KEY); } catch (e) {}
    opened = false; dirty = false;
    if (root.location.hash) root.history.replaceState(null, '', root.location.pathname + root.location.search);
    order(false); fillFrom({}); get(rows()[0], 'name').focus();
  });
  $('lp-try').addEventListener('click', function () {
    fillFrom({ name: 'Example plan', rows: [{ name: 'Pump on a skid', n: '1', l: '12 ft', w: '8 ft', h: '9 ft 4 in', wt: '28,000' }, { name: 'Crated motor', n: '2', l: '5 ft', w: '4 ft', h: '5 ft', wt: '3,200' }] });
    sample = true;   // not kept over a draft until the visitor changes it
    $('lp-title').focus({ preventScroll: true }); res.scrollIntoView({ block: 'start', behavior: root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  $('lp-showing').addEventListener('change', function (e) { show = e.target.value; if (opened) picture(); else { dirty = dirty || !sample; last = ''; run(); save(); } copied.textContent = ''; link.hidden = true; });
  $('lp-copy').addEventListener('click', function () {
    if (!ready()) return;
    var t = address();
    function byHand() { link.hidden = false; link.value = t; link.focus(); link.select(); copied.textContent = 'Your browser did not allow the copy. The link is in the box, ready to copy.'; }
    if (!root.navigator.clipboard) return byHand();
    root.navigator.clipboard.writeText(t).then(function () { link.hidden = true; copied.textContent = 'Link copied. Paste it into an email or a message.'; }, byHand);
  });
  $('lp-print').addEventListener('click', function () { if (ready()) root.print(); });
  $('lp-go').addEventListener('click', function (e) { if (!ready()) e.preventDefault(); });
  var was = doc.title;   // the name a saved PDF starts with
  root.addEventListener('beforeprint', function () { if (ready()) doc.title = 'Load plan' + (top3.name.value.trim() ? ', ' + tidy(top3.name.value, 60) : ''); });
  root.addEventListener('afterprint', function () { doc.title = was; });
  root.addEventListener('hashchange', function () { if (/^#plan/.test(root.location.hash)) start(); });
  root.addEventListener('pagehide', save);
  if (root.ResizeObserver) new ResizeObserver(function () { if (now && Math.abs($('lp-draw').clientWidth - lastw) > 4 && $('lp-draw').clientWidth) picture(); }).observe($('lp-draw'));
  if (!store) $('lp-saved').textContent = 'This browser does not keep what you type. Copy the link to keep the plan.';

  // the second set of figures under "How this is worked out"
  (function () {
    var heads = ['Longest deck', 'Freight height', 'Freight weight'], body = el('tbody', { role: 'rowgroup' });
    KEYS.forEach(function (k) { var m = most(k); body.appendChild(el('tr', { role: 'row' }, [el('td', { role: 'cell', text: T[k].name })].concat([m.len, m.h, m.wt].map(function (x, i) { return el('td', { role: 'cell', 'data-k': heads[i], text: x }); })))); });
    $('lp-most').appendChild(el('table', { 'class': 'itb mv src lp-fig', role: 'table', 'aria-labelledby': 'lp-mosth' }, [el('thead', { role: 'rowgroup' }, [el('tr', { role: 'row' }, ['Trailer'].concat(heads).map(function (h) { return el('th', { scope: 'col', role: 'columnheader', text: h }); }))]), body]));
  })();
  box.hidden = false; $('lp-mostw').hidden = false;
  start();
})(this);
