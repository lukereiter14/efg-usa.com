/* Project freight (project-freight.html): a piece list becomes a likely truck count, and one request for many loads. No price anywhere.
   Reading sizes, the trailer figures and "which trailer" come from quote-tools.js, steel weights from steel-calc.js: one set of formulas.
   The form is sent by site.js with the field names every form here uses; what is new goes into the Message text.
   Tests: node tools/test-project-count.js and node tools/test-project-page.js */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var q = node ? require('./quote-tools.js') : root.EFGQuote, steel = node ? require('./steel-calc.js') : root.EFGSteel;
  var T = q.TRAILERS, WIDE = 102, E = 1e-6, MAXROWS = 20, MAXPIECES = 20000;

  /* ---------- 1. the trailers, as decks to fill (inches, pounds) ----------
     sec: the deck sections planned on, top: the most a measured or lighter trailer takes. The flatbed is planned at 48 ft, the common one. */
  var DECK = {
    flatbed: { name: 'flatbed', sec: [{ len: 576, h: T.flatbed.h[0] }], len: T.flatbed.len[1], jump: T.flatbed.len[1] },
    step_deck: { name: 'step deck', sec: [{ len: T.step_deck.upper, h: T.flatbed.h[0], upper: true }, { len: T.step_deck.len[0], h: T.step_deck.h[0] }], len: T.step_deck.len[1], all: T.step_deck.all[1] },
    rgn: { name: 'RGN', sec: [{ len: T.rgn.len[0], h: T.rgn.h[0] }], len: T.rgn.len[1] },
    conestoga: { name: 'conestoga', sec: [{ len: T.conestoga.len[0], h: T.conestoga.h[0] }], len: T.conestoga.len[1] },
    stretch: { name: 'stretch flatbed', sec: [{ len: 576, h: T.flatbed.h[0] }], len: 960 }
  };
  Object.keys(DECK).forEach(function (k) { var t = T[k] || T.flatbed; DECK[k].h = t.h[1]; DECK[k].wt = t.wt; });
  function main(d) { return d.sec[d.sec.length - 1]; }
  // small sizes in inches as typed, so a 6.625 in pipe is never read back as 6.75
  function dim(x) { return x < 24 ? Math.round(x * 1000) / 1000 + ' in' : q.say(x); }
  function lines(a) { return (a.length > 1 ? 'lines ' : 'line ') + said(a); }
  function trucks(n, name) { return q.commas(n) + ' ' + name + (n === 1 ? '' : 's'); }

  // why a piece cannot ride this trailer inside the usual limits. '' when it can.
  function cannot(key, p) {
    var d = DECK[key];
    if (p.wt > d.wt[1]) return 'too heavy';
    if (p.h > d.h) return 'too tall';
    if (p.l > d.len) return 'too long';
    if (key === 'conestoga' && p.w > WIDE) return 'too wide for the cover';
    return '';
  }

  /* ---------- 2. loading it ----------
     Pieces lie as typed: length along the deck. A deck fills in spots; in a spot, lanes sit side by side; in a lane, stacks stand end to end.
     When a piece finds no spot, the deck is laid out again with lanes that run its whole length, each with its own running length. */
  function high(p, h) { return p.stack ? Math.max(1, Math.floor(h / p.h + E)) : 1; }
  function bin(key, p, o) {
    var d = DECK[key], best = o && o.best, s = d.sec.map(function (x) { return { len: x.len, h: x.h, upper: x.upper, used: 0, area: 0, spots: [], open: {}, n: {} }; }), m = s[s.length - 1];
    if (best) { m.len = d.len; m.h = d.h; }
    if (p.l > m.len) m.len = d.jump || p.l;
    m.h = Math.max(m.h, p.h);
    if (s.length > 1) s[0].len = Math.min(s[0].len, d.all - m.len);
    return { sec: s, wt: 0, cap: o && o.room ? Infinity : Math.max(d.wt[best ? 1 : 0], p.wt), n: {} };
  }
  function put(b, p) {
    if (b.wt + p.wt > b.cap + E) return false;
    if (b.flat) { b.wt += p.wt; b.n[p.i] = (b.n[p.i] || 0) + 1; return true; }
    for (var i = 0; i < b.sec.length; i++) if (into(b.sec[i], p) || again(b, b.sec[i], p)) { b.wt += p.wt; b.n[p.i] = (b.n[p.i] || 0) + 1; b.sec[i].n[p.i] = (b.sec[i].n[p.i] || 0) + 1; return true; }
    return false;
  }
  // the pieces on this deck and one more, laid out new. seen: every piece list tried so far, so the same question is worked out once.
  var laid = 0;                                                    // steps spent here, for the search in fewer()
  function again(b, s, p) {
    var seen = b.seen, ids;
    if (!seen || s.area + floor(p) > WIDE * s.len + E || p.h > s.h + E || p.l > s.len + E || !(ids = Object.keys(s.n)).length || (ids.length === 1 && s.n[p.i])) return false;
    var n = Object.assign({}, s.n), k, got; n[p.i] = (n[p.i] || 0) + 1;
    k = s.len + '|' + s.h + JSON.stringify(n);
    if (!(k in seen)) seen[k] = layout(s.len, Object.keys(n).map(function (i) { return { p: seen.ps[i], n: Math.ceil(n[i] / high(seen.ps[i], s.h)) }; }));
    if (!(got = seen[k])) return false;
    s.spots = got.map(function (x) { return { len: x.len, w: x.w, lanes: x.lanes.map(function (y) { return { w: y.w, used: y.used }; }) }; });
    s.used = got.reduce(function (t, x) { return t + x.len; }, 0);
    Object.keys(n).forEach(function (i) { var up = high(seen.ps[i], s.h); s.open[i] = Math.ceil(n[i] / up) * up - n[i]; });
    s.area += floor(p);
    return true;
  }
  // list: [{p, n: stacks}]. The widest kinds ride in rows of their own at the front, the rest in full-length lanes behind them. The split moves until it fits.
  function layout(len, list) {
    list.sort(function (a, b) { return b.p.w - a.p.w || b.p.l - a.p.l; });
    var thin = list[list.length - 1].p.w, front = [], used = 0, t, k, a, lanes;
    for (t = 0; t < list.length; t++) {
      var x = list[t];
      if (x.p.w + thin <= WIDE + E && (lanes = inLanes(len - used, list.slice(t)))) return front.concat(lanes);
      a = Math.max(1, Math.floor(WIDE / x.p.w + E));
      for (k = x.n; k > 0; k -= a) { front.push({ len: x.p.l, w: x.p.w * Math.min(a, k), lanes: Array.apply(null, Array(Math.min(a, k))).map(function () { return { w: x.p.w, used: x.p.l }; }) }); used += x.p.l; if (used > len + E) return null; }
    }
    return front;
  }
  // The widest piece left sets a lane's width. A lane is filled every way that leaves no room for one more piece, fullest first.
  function inLanes(len, list) {
    var steps = 600, failed = {};
    if (list.some(function (x) { return x.p.l > len + E; })) return null;
    function fills(n, i) {
      var out = [];
      (function next(j, on, used) {
        if (steps-- < 0 || out.length > 40) return;
        if (j === list.length) { if (!list.some(function (x, m) { return m >= i && on[m] < n[m] && used + x.p.l <= len + E; })) out.push({ on: on, used: used }); return; }
        for (var c = Math.min(n[j], Math.floor((len - used) / list[j].p.l + E)); c >= (j === i ? 1 : 0); c--) { var o = on.slice(); o[j] = c; next(j + 1, o, used + c * list[j].p.l); }
      })(i, n.map(function () { return 0; }), 0);
      return out.sort(function (a, b) { return b.used - a.used; });
    }
    function rest(n, wide) {
      var i = n.findIndex(Boolean), k = n.join(), got = null;
      if (i < 0) return [];
      if (steps < 0 || list[i].p.w > wide + E || failed[k] >= wide || n.reduce(function (t, c, j) { return t + c * list[j].p.l * list[j].p.w; }, 0) > wide * len + E) return null;
      fills(n, i).some(function (f) {
        got = rest(n.map(function (c, j) { return c - f.on[j]; }), wide - list[i].p.w);
        if (got) got.unshift({ w: list[i].p.w, used: f.used });
        return got || steps < 0;
      });
      if (!got) failed[k] = wide;
      return got;
    }
    var lanes = rest(list.map(function (x) { return x.n; }), WIDE);
    laid += (600 - steps) / 4;
    return lanes && [{ len: len, w: lanes.reduce(function (t, x) { return t + x.w; }, 0), lanes: lanes }];
  }
  function into(s, p) {
    if (p.h > s.h + E || p.l > s.len + E) return false;
    if (s.open[p.i] > 0) { s.open[p.i]--; return true; }          // room left on top of the last stack of the same piece
    var j, k, sp, ln;
    for (j = 0; j < s.spots.length; j++) {
      sp = s.spots[j];
      for (k = 0; k < sp.lanes.length; k++) {
        ln = sp.lanes[k];
        if (p.w <= ln.w + E && ln.used + p.l <= sp.len + E) { ln.used += p.l; return stand(s, p); }
      }
      if (p.l <= sp.len + E && sp.w + p.w <= WIDE + E) { sp.w += p.w; sp.lanes.push({ w: p.w, used: p.l }); return stand(s, p); }
    }
    if (s.used + p.l > s.len + E) return false;
    s.used += p.l; s.spots.push({ len: p.l, w: p.w, lanes: [{ w: p.w, used: p.l }] });
    return stand(s, p);
  }
  function floor(p) { return p.l * Math.min(p.w, WIDE); }
  function stand(s, p) { s.area += floor(p); s.open[p.i] = high(p, s.h) - 1; return true; }
  function first(ps, by, open) {
    var bins = [];
    ps.slice().sort(by).forEach(function (p) {
      var at = 0;                                                  // a truck that turned this piece away turns the next one like it away too
      for (var c = 0; c < p.n; c++) {
        while (at < bins.length && !put(bins[at], p)) at++;
        if (at === bins.length) { bins.push(open(p)); put(bins[at], p); }
      }
    });
    return bins;
  }
  function longest(a, b) { return b.l - a.l || b.w - a.w || b.wt - a.wt; }
  function heaviest(a, b) { return b.wt - a.wt || b.l - a.l; }
  // ps: [{l, w, h, wt, n, stack, i}]. Longest first and heaviest first are tried, then fewer() looks for a list with one truck less.
  // o: room = no weight limit, flat = weight only, as if the deck had no end, best = the longest deck and the lightest truck
  function load(key, ps, o) {
    var seen = { ps: {} }, best, lanes = false;
    ps.forEach(function (p) { seen.ps[p.i] = p; });
    function open(p) { var b = bin(key, p, o); b.flat = !!(o && o.flat); b.seen = lanes && seen; return b; }
    function better(by) { var x = first(ps, by, open); if (!best || x.length < best.length) best = x; }
    function search() { var less; while (ps.length > 1 && (less = fewer(key, ps, o, open, best.length - 1))) best = less; }
    better(longest); better(heaviest); search();
    // once more with full-length lanes, which only matters where two pieces can ride side by side
    if (ps.length > 1 && !(o && o.flat) && ps.some(function (p) { return p.w * 2 <= WIDE; })) { lanes = true; better(longest); better(heaviest); search(); }
    return best;
  }
  function copy(b) {
    return { wt: b.wt, cap: b.cap, flat: b.flat, seen: b.seen, n: Object.assign({}, b.n), sec: b.flat ? b.sec : b.sec.map(function (s) {
      return { len: s.len, h: s.h, upper: s.upper, used: s.used, area: s.area, open: Object.assign({}, s.open), n: Object.assign({}, s.n), spots: s.spots.map(function (x) { return { len: x.len, w: x.w, lanes: x.lanes.map(function (y) { return { w: y.w, used: y.used }; }) }; }) };
    }) };
  }
  /* The whole list on `goal` trucks, or null. Each truck in turn is filled every way that leaves no room for one more piece, fullest first,
     and the rest of the list is tried on the trucks left. WORK caps the search (a short list gets three times as much), so on a long list it may stop before it has tried everything. */
  var WORK = 20000;
  function fewer(key, ps, o, open, goal) {
    ps = ps.slice().sort(longest);
    var d = DECK[key], pay = Math.max(d.wt[o && o.best ? 1 : 0], ps.reduce(function (m, p) { return Math.max(m, p.wt); }, 0)), work = ps.length < 5 ? WORK * 3 : WORK, failed = {};
    var deck = Math.max(d.all || d.len, ps[0].l), tall = Math.max(d.h, ps.reduce(function (m, p) { return Math.max(m, p.h); }, 0));
    var need = ps.map(function (p) { var up = high(p, tall); return { wt: o && o.room ? 0 : p.wt / pay, area: o && o.flat ? 0 : p.l * Math.min(p.w, WIDE) / up / WIDE / deck, run: o && o.flat || p.w * 2 <= WIDE ? 0 : p.l / up / deck }; });
    function sum(n, k) { return n.reduce(function (t, c, i) { return t + c * need[i][k]; }, 0); }
    function least(n) { return Math.ceil(Math.max(sum(n, 'wt'), sum(n, 'area'), sum(n, 'run')) - E); }
    var all = ps.map(function (p) { return p.n; }), W = sum(all, 'wt'), A = Math.max(sum(all, 'area'), sum(all, 'run'));
    function full(n) { return n.reduce(function (t, c, i) { return t + c * (W * need[i].wt + A * Math.max(need[i].area, need[i].run)); }, 0); }

    function fills(left) {
      var out = [], a = left.findIndex(function (c) { return c > 0; }), stop = work - Math.max(800, work / 4), seen = {};
      function size(b) { return b.flat ? 1 : b.sec.reduce(function (t, s) { return t + s.spots.reduce(function (m, x) { return m + 1 + x.lanes.length; }, 0); }, 1); }
      function on(b, p) { work -= size(b); laid = 0; var ok = put(b, p); work -= laid; return ok; }
      function twin(b) { work -= 5 + 3 * size(b); return copy(b); }
      function next(b, n, j) {
        if (work < stop && out.length) return;
        if (j === ps.length) {
          var k = n.join();
          if (seen[k] || ps.some(function (p, i) { return n[i] < left[i] && on(b, p); })) return;
          seen[k] = 1; out.push({ b: b, n: n, full: full(n) }); return;
        }
        var ways = [[b, n]];
        while (ways[0][1][j] < left[j]) {
          var c = twin(ways[0][0]), m = ways[0][1].slice();
          if (!on(c, ps[j])) break;
          m[j]++; ways.unshift([c, m]);
        }
        ways.forEach(function (w) { if (work >= stop || !out.length) next(twin(w[0]), w[1], j + 1); });
      }
      // the first piece left has to ride somewhere; a piece that needs a measured deck may be the one that picks the truck
      var kinds = {};
      ps.forEach(function (p, i) {
        if (!left[i]) return;
        var b = open(p), m = main(b), kind = [m.len, m.h, b.cap].join(), n = left.map(function () { return 0; });
        if (kinds[kind]) return;
        kinds[kind] = 1; put(b, p); n[i] = 1;
        if (i !== a) { if (!put(b, ps[a])) return; n[a] = 1; }
        next(b, n, 0);
      });
      return out.sort(function (x, y) { return y.full - x.full; });
    }
    function rest(left, t) {
      if (!left.some(Boolean)) return [];
      var k = left.join(), got = null;
      if (least(left) > t || failed[k] >= t || work < 0) return null;
      fills(left).some(function (f) {
        // far from the end the fullest truck is repeated; the last trucks are where the choice matters
        var times = t > 12 ? Math.max(1, Math.min.apply(null, [t - 10].concat(left.map(function (c, i) { return f.n[i] ? Math.floor(c / f.n[i]) : Infinity; })))) : 1, i;
        got = rest(left.map(function (c, j) { return c - times * f.n[j]; }), t - times);
        if (got) for (i = 0; i < times; i++) got.unshift(f.b);
        return got || work < 0;
      });
      if (!got) failed[k] = t;
      return got;
    }
    var found = goal > 0 ? rest(all, goal) : null;
    function at(b) { return JSON.stringify(ps.map(function (p) { return 1e5 - (b.n[p.i] || 0); })); }
    return found && found.sort(function (x, y) { return at(x) < at(y) ? -1 : at(x) > at(y) ? 1 : 0; });   // trucks loaded alike stand together
  }
  function total(ps) { return ps.reduce(function (t, p) { return t + p.n * p.wt; }, 0); }
  function pieces(ps) { return ps.reduce(function (t, p) { return t + p.n; }, 0); }
  function inches(x) { return Math.round(x * 1000) / 1000 + ' in'; }
  function round(x) { return Math.round(x * 100) / 100; }

  // one kind of trailer for these pieces: how many, what ran out first, and the arithmetic in plain steps
  function count(key, ps) {
    var d = DECK[key], bins = load(key, ps), n = bins.length, room = Math.min(n, load(key, ps, { room: true }).length), wt = Math.min(n, load(key, ps, { flat: true }).length);
    var out = { key: key, name: d.name, n: n, low: Math.min(n, load(key, ps, { best: true }).length), room: room, weight: wt, lb: total(ps), bins: bins, limit: [], why: '', steps: [] };
    if (n > 1) {
      if (wt >= room) out.limit.push('weight');
      if (room >= wt) out.limit.push('deck length');
      if (wt < n && room < n) out.limit = ['weight', 'deck length'];
    }
    if (out.limit.indexOf('deck length') > -1) {
      // the line that takes the most deck says why the deck ran out
      var p = ps.map(function (x) { return { p: x, use: x.n * x.l / Math.max(1, Math.floor(WIDE / x.w + E)) / high(x, main(d).h) }; }).sort(function (a, b) { return b.use - a.use; })[0].p;
      var a = Math.floor(WIDE / p.w + E);
      if ((p.w > WIDE || a < 2) && p.n > 1) { out.why = q.say(p.w) + ' wide pieces do not sit side by side on an 8 ft 6 in deck.'; out.limit.push('width'); }
      if (p.stack && p.n / a > high(p, main(d).h)) { out.why += (out.why ? ' ' : '') + 'The stack stops at ' + high(p, main(d).h) + ' high.'; out.limit.push('height'); }
      else if (!p.stack && p.h * 2 <= main(d).h) out.why += (out.why ? ' ' : '') + 'It is counted one high' + (p.asked ? ', because stacking is set to No.' : ' until you say it can be stacked.');
    }
    ps.forEach(function (p) {
      var b = bin(key, p), m = b.sec[b.sec.length - 1], across = Math.max(1, Math.floor(WIDE / p.w + E)), up = high(p, m.h), along = Math.floor(m.len / p.l + E), fit = across * up * along, extra = 0;
      if (b.sec.length > 1 && p.h <= b.sec[0].h && p.l <= b.sec[0].len) extra = across * high(p, b.sec[0].h) * Math.floor(b.sec[0].len / p.l + E);
      var pay = Math.max(1, Math.floor(b.cap / p.wt + E));
      out.steps.push({ i: p.i, text: q.commas(p.n) + ' x ' + p.name + '. Side by side: ' + (p.w > WIDE ? 'one, it is wider than the deck' : '102 in ÷ ' + inches(p.w) + ' = ' + across) +
        '. Stacked: ' + (p.stack ? inches(m.h) + ' ÷ ' + inches(p.h) + ' = ' + up : p.asked ? 'no, 1 high' : 'not sure, counted 1 high') +
        '. Along the ' + (b.sec.length > 1 ? 'lower deck' : 'deck') + ': ' + q.say(m.len) + ' ÷ ' + q.say(p.l) + ' = ' + along +
        '. ' + (extra ? 'With ' + q.commas(extra) + ' on the upper deck, room' : 'Room') + ' for ' + q.commas(fit + extra) + ' on one truck. By weight: ' + q.commas(b.cap) + ' lb ÷ ' + q.commas(p.wt) + ' lb = ' + q.commas(pay) + '.' });
    });
    out.steps.push({ text: 'Weight: ' + q.commas(out.lb) + ' lb in all ÷ ' + q.commas(d.wt[0]) + ' lb a truck = ' + round(out.lb / d.wt[0]) + '. Put on in whole pieces, that takes ' + wt + '.' });
    out.steps.push({ text: 'Room: with no weight limit, loaded this way, the deck takes ' + room + '. One line is never stacked on another here, though a carrier may do it.' });
    out.steps.push({ text: 'Both at once, loaded piece by piece: ' + trucks(n, d.name) + '.' + (n > 1 && ps.length > 1 ? ' On a mixed list a tight load plan may save a truck.' : '') });
    return out;
  }

  // trucks with the same pieces on them, said once
  function loads(c, rows) {
    var out = [], last = '';
    c.bins.forEach(function (b, i) {
      var t = Object.keys(b.n).map(Number).sort(function (x, y) { return x - y; }).map(function (k) { return q.commas(b.n[k]) + ' x ' + rows.filter(function (r) { return r.i === k; })[0].name; }).join(', ') + ', ' + q.commas(b.wt) + ' lb';
      if (t === last) out[out.length - 1].to = i + 1; else out.push({ from: i + 1, to: i + 1, text: t });
      last = t;
    });
    return out.map(function (x) { return (x.from === x.to ? 'Truck ' + x.from : 'Trucks ' + x.from + ' to ' + x.to) + ': ' + x.text; });
  }

  /* ---------- 3. the whole list ---------- */
  var ORDER = ['flatbed', 'step_deck', 'rgn', 'stretch', 'special'];
  // rows: [{name, n, l, w, h, wt, stack, i}], i the line number shown to the visitor
  function plan(rows) {
    var by = {}, out = { trucks: 0, low: 0, groups: [], types: [], over: [], notes: [], lb: total(rows), pieces: 0 };
    rows.forEach(function (p) {
      var e = q.evaluate([p]), key = e.over.weight || !e.trailer ? 'special' : e.stretch ? 'stretch' : e.trailer, o = [];
      out.pieces += p.n; p.key = key;
      (by[key] = by[key] || []).push(p);
      if (p.w > WIDE) o.push(q.say(p.w) + ' wide, over 8 ft 6 in');
      if (e.over.height) o.push('over 13 ft 6 in tall once it is on the trailer');
      if (e.over.weight) o.push('one piece is likely over 80,000 lb gross with the truck and trailer');
      if (e.longLoad) o.push('longer than a 53 ft deck, so it hangs over or takes a stretch trailer');
      if (o.length) out.over.push({ i: p.i, name: p.name, n: p.n, text: o.join('; ') });
      if (!e.over.height && e.close.height) out.notes.push('Line ' + p.i + ' is close on height. It takes a trailer with a measured deck.');
      if (key !== 'special' && e.close.length) out.notes.push('Line ' + p.i + (key === 'rgn' ? ' needs a longer well than the usual 24 ft.' : ' needs a longer lower deck than the usual 37 ft.') + ' The trailer has to be measured.');
      if (key !== 'special' && e.close.weight) out.notes.push('Line ' + p.i + ' is at the top of what this trailer carries. It depends on what the truck and trailer weigh empty.');
      if (p.wt > 40000 || (p.wt > 30000 && p.l < 96)) out.notes.push('Line ' + p.i + ' is a lot of weight in one spot. The axle weights have to be worked out before a trailer is picked.');
      var dense = p.wt / (p.l * p.w * p.h / 1728);
      if (dense > 500) out.notes.push('Line ' + p.i + ' is heavier than solid steel for its size. Check the sizes and the weight.');
      else if (dense < 1) out.notes.push('Line ' + p.i + ' is very light for its size. Were the width and height meant in inches?');
    });
    ORDER.forEach(function (k) {
      if (!by[k]) return;
      var g;
      if (k === 'special') {
        var n = by[k].reduce(function (t, p) { return t + p.n; }, 0);
        g = { key: k, name: 'heavy haul or special trailer', n: n, low: n, lb: total(by[k]), limit: ['the piece itself'], why: 'No usual trailer covers it on paper, so each piece is counted as one truck. We work out the trailer.', steps: [{ text: q.commas(n) + ' piece' + (n === 1 ? '' : 's') + ', one truck each = ' + q.commas(n) + '.' }], bins: null };
      } else {
        g = count(k, by[k]);
        if (k === 'stretch') g.why = (g.why ? g.why + ' ' : '') + 'A stretch trailer carries less the longer it opens, so take this as the least it could be.';
      }
      g.rows = by[k]; out.groups.push(g); out.trucks += g.n; out.low += g.low;
    });
    ['flatbed', 'step_deck', 'conestoga', 'rgn'].forEach(function (k) {
      var ok = [], no = [];
      rows.forEach(function (p) { var w = p.key === k ? '' : cannot(k, p); if (w) no.push({ i: p.i, why: w }); else ok.push(p); });
      var t = { key: k, name: DECK[k].name, no: no, n: 0, limit: [], need: k !== 'rgn' || !!by.rgn, high: ok.filter(function (p) { return p.h > DECK[k].h; }).map(function (p) { return p.i; }) };
      if (ok.length && t.need) { var same = out.groups.filter(function (g) { return g.key === k && g.rows.length === ok.length; })[0], c = same || count(k, ok); t.n = c.n; t.limit = c.limit; t.why = c.why; t.steps = c.steps; }
      out.types.push(t);
    });
    out.one = out.types.filter(function (t) { return t.n && !t.no.length && t.n < out.trucks; }).sort(function (a, b) { return a.n - b.n; })[0] || null;
    return out;
  }
  function mix(r) { return r.groups.map(function (g) { return (g.key === 'stretch' ? 'at least ' : '') + trucks(g.n, g.name); }).join(', '); }
  function said(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  function limitOf(g) { return !g.limit.length ? 'Nothing ran out: it goes on one truck.' : 'Limited by ' + said(g.limit) + '.' + (g.why ? ' ' + g.why : ''); }
  function days(n, a) { a = Math.floor(+a); return n > 0 && a > 0 ? trucks(n, 'truck') + ' at ' + a + ' a day is ' + Math.ceil(n / a) + (Math.ceil(n / a) === 1 ? ' day' : ' days') + ' of unloading.' : ''; }

  /* ---------- 4. a line as typed ---------- */
  var DIMS = [['l', 'Length', 'length', '40'], ['w', 'Width', 'width', '6.5 in'], ['h', 'Height', 'height', '12 in'], ['wt', 'Weight each, lb', 'weight', '1,040']];
  // a comma only where thousands have one: 10,00 is a slip, not a thousand
  function whole(t) { t = String(t || '').trim(); return /^(\d{1,4}|\d,\d{3})$/.test(t) ? +t.replace(',', '') : 0; }
  // 1.040 is a slip for 1,040, and next to nothing on this page weighs a pound
  function lightSlip(t, v) {
    var three = /^\d{1,3}\.\d{3}(?!\d)/.test(t), k = three ? q.commas(+t.match(/^[\d.]+/)[0] * 1000) : '';
    if (three && v.unit === 'lb' && v.lb < 1000) return { q: 'Is ' + t + ' meant as ' + k + ' lb?', opts: [[k + ' lb', k]], keep: 'No, it is ' + q.commas(v.lb) + ' lb', hold: true };
    return v.lb < 2 || (v.unit === 'lb' && v.n < 2) ? { q: 'Does one piece weigh ' + q.commas(v.lb) + ' lb? If not, type the weight again.', opts: [], keep: 'Yes, ' + q.commas(v.lb) + ' lb', hold: true } : null;
  }
  // wider than it is long and over legal width, or wider than 16 ft: the two boxes may have been mixed up
  function widthSlip(p) {
    var turned = p.w > p.l && p.w > WIDE;
    if (!turned && p.w <= 192) return null;
    return { q: turned ? 'Is it ' + q.say(p.l) + ' long and ' + q.say(p.w) + ' wide, or were the two swapped?' : 'Is it really ' + q.say(p.w) + ' wide? If not, type the width again.', opts: turned ? [['Swap them', 'swap']] : [], keep: 'It is ' + q.say(p.w) + ' wide', hold: true };
  }
  function both(raw) { return String(raw.l || '').trim() + ' x ' + String(raw.w || '').trim(); }
  // raw: {name, n, l, w, h, wt, stack: Yes, No or '' when not answered, ex, kept: {l: text, lw: both texts}}. state: empty, example, missing, bad, ask, ok
  function readRow(raw, i) {
    var p = { i: i, name: String(raw.name || '').replace(/\s+/g, ' ').trim() || 'piece', stack: raw.stack === true || raw.stack === 'Yes', asked: !!raw.stack, n: whole(raw.n) }, missing = [], bad = [], ask = null, any = String(raw.name || '').trim() || String(raw.n || '').trim();
    if (!String(raw.n || '').trim()) missing.push('count'); else if (!p.n) bad.push('count');
    DIMS.forEach(function (d) {
      var t = String(raw[d[0]] || '').trim(), v = d[0] === 'wt' ? q.parseWeight(t) : q.parseSize(t);
      if (t) any = true;
      if (!t) return missing.push(d[2]);
      if (!v) return bad.push(d[2]);
      p[d[0]] = d[0] === 'wt' ? v.lb : v.inches;
      var s = raw.kept && raw.kept[d[0]] === t ? null : d[0] === 'wt' && lightSlip(t, v) || q.slip(d[2], t);
      if (s && (!ask || (s.hold && !ask.s.hold))) ask = { key: d[0], s: s };
    });
    if (p.l && p.w && !(ask && ask.s.hold) && !(raw.kept && raw.kept.lw === both(raw))) { var ws = widthSlip(p); if (ws) ask = { key: 'w', s: ws, lw: true }; }
    var state = !any ? 'empty' : bad.length ? 'bad' : missing.length ? 'missing' : ask && ask.s.hold ? 'ask' : raw.ex ? 'example' : 'ok';
    return { state: state, p: p, missing: missing, bad: bad, ask: ask, raw: raw, i: i };
  }
  function check(bad) {
    return 'Check the ' + said(bad) + '.' + (bad.indexOf('count') > -1 ? ' The count is a whole number up to 9,999.' : '') +
      (bad.some(function (b) { return b !== 'count' && b !== 'weight'; }) ? ' Type sizes like 40, 12.5, 6.5 in or 12 ft 6 in.' : '') + (bad.indexOf('weight') > -1 ? ' Type pounds, like 1,040.' : '');
  }
  function sizeOf(p) { return dim(p.l) + ' long x ' + dim(p.w) + ' wide x ' + dim(p.h) + ' tall, ' + q.commas(p.wt) + ' lb each'; }
  function lineText(r) {
    if (r.state === 'ok') return '  ' + r.i + ') ' + q.commas(r.p.n) + ' x ' + r.p.name + ': ' + sizeOf(r.p) + ', ' + q.commas(r.p.n * r.p.wt) + ' lb in all' + (r.p.stack ? ', can be stacked' : r.p.asked ? ', not stacked' : ', stacking not answered (counted one high)');
    var a = r.raw; function t(x) { return String(x || '').trim() || '?'; }
    return '  ' + r.i + ') ' + t(a.n) + ' x ' + t(a.name) + ': ' + t(a.l) + ' x ' + t(a.w) + ' x ' + t(a.h) + ', ' + t(a.wt) + ' lb each, as typed (PLEASE CHECK, not in the count)';
  }

  /* ---------- 5. what the mail says ---------- */
  function mail(read, site) {
    var L = ['--- Project freight: many loads, one request ---'], ok = read.filter(function (r) { return r.state === 'ok'; }), some = read.filter(function (r) { return r.state !== 'empty'; });
    [['Jobsite', site.jobsite], ['First loads on site', site.first], ['Weeks of deliveries', site.weeks], ['Has to arrive first', site.sequence], ['Loads a day the site can unload', site.perday], ['Unloads with', site.unload], ['Laydown space', site.laydown]]
      .forEach(function (x) { if (String(x[1] || '').trim()) L.push(x[0] + ': ' + String(x[1]).trim()); });
    if (some.length) { L.push('', 'PIECE LIST (length x width x height)'); some.forEach(function (r) { L.push(lineText(r)); }); }
    if (ok.length) {
      var ps = ok.map(function (x) { return x.p; }), n = pieces(ps);
      L.push('  Total: ' + q.commas(n) + ' pieces, ' + q.commas(total(ps)) + ' lb');
      if (n > MAXPIECES) return L.concat('', 'LIKELY TRUCKS: not counted, too many pieces').join('\n');
      var r = plan(ps);
      L.push('', 'LIKELY TRUCKS (website count, not confirmed): ' + q.commas(r.trucks), '  ' + mix(r));
      r.groups.forEach(function (g) { L.push('  ' + g.name.charAt(0).toUpperCase() + g.name.slice(1) + ', ' + lines(g.rows.map(function (p) { return p.i; })) + ': ' + limitOf(g)); g.steps.forEach(function (s) { L.push('    ' + s.text); }); });
      L.push('  If it all rode one kind: ' + r.types.map(typeText).join('; '));
      L.push('', 'OVER LEGAL SIZE OR WEIGHT: ' + (r.over.length ? '' : 'nothing, by the general limits'));
      r.over.forEach(function (o) { L.push('  Line ' + o.i + ', ' + o.name + ': ' + o.text); });
      r.notes.forEach(function (n) { L.push('  ' + n); });
      var d = days(r.trucks, site.perday); if (d) L.push('', d);
    }
    return L.join('\n');
  }
  // a line too tall for any trailer still rides its own one, over height
  function highText(t) { return t.high.length ? lines(t.high) + ' over height, needs a permit' : ''; }
  function typeText(t) {
    var no = t.no.map(function (x) { return 'line ' + x.i + ' ' + x.why; }).join(', '), up = highText(t);
    return t.name + ' ' + (!t.need ? 'not needed' : t.n ? q.commas(t.n) + (no ? ' for the rest, ' + no : '') + (up ? ', ' + up : '') : 'no, ' + no);
  }

  /* ---------- 6. example lines. The weights come from the steel calculator. ---------- */
  function starter(kind) {
    function lb(shape, raw) { return q.commas(steel.weigh(shape, raw).lb); }
    var S = {
      steel: [['W12x26 beam', '40', '40 ft', '6.5 in', '12.25 in', lb('beam', { name: 'W12x26', l: '40' })], ['1/2 in plate', '12', '20 ft', '8 ft', '0.5 in', lb('plate', { t: '1/2', w: '96', l: '20' })]],
      pipe: [['6.625 in pipe, 0.280 wall', '120', '21 ft', '6.625 in', '6.625 in', lb('pipe', { od: '6.625', t: '0.280', l: '21' })], ['12.75 in pipe, 0.375 wall', '30', '40 ft', '12.75 in', '12.75 in', lb('pipe', { od: '12.75', t: '0.375', l: '40' })]],
      solar: [['W6x9 pile', '400', '15 ft', '4 in', '6 in', lb('beam', { name: 'W6x9', l: '15' })], ['4 in square torque tube, 1/8 wall', '200', '40 ft', '4 in', '4 in', lb('tube', { a: '4', b: '4', t: '1/8', l: '40' })]]
    };
    return (S[kind] || []).map(function (a) { return { name: a[0], n: a[1], l: a[2], w: a[3], h: a[4], wt: a[5], stack: true, ex: true }; });
  }

  var api = { plan: plan, count: count, loads: loads, mail: mail, readRow: readRow, check: check, starter: starter, mix: mix, days: days, limitOf: limitOf, DECK: DECK };
  if (node) { module.exports = api; return; }

  /* ---------- the page ---------- */
  var doc = root.document, box = doc.getElementById('pf'), f = doc.querySelector('.msg[data-fp="project"] form');
  if (!box || !f) return;
  function $(id) { return doc.getElementById(id); }
  function el(tag, attrs, kids) {
    var e = doc.createElement(tag), k;
    for (k in attrs || {}) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c); });
    return e;
  }
  var rowsBox = $('pf-rows'), out = $('pf-out'), add = $('pf-add'), carried = $('pf-carried'), done = f.parentNode.querySelector('.done');
  var KEY = 'efg-project-draft', MAXAGE = 30 * 864e5, uid = 0, timer = 0, last = '', now = null, warned = '';
  var store = null; try { store = root.localStorage; store.getItem(KEY); } catch (e) { store = null; }

  function get(row, k) { return row.querySelector('[data-k="' + k + '"]'); }
  function rawOf(row) {
    var o = { kept: row.kept, ex: row.ex };
    ['name', 'n', 'l', 'w', 'h', 'wt'].forEach(function (k) { o[k] = get(row, k).value; });
    o.stack = get(row, 'stack').value.replace('Not sure', '');
    return o;
  }
  function rows() { return [].slice.call(rowsBox.children); }
  function addRow(v, focus) {
    if (rows().length >= MAXROWS) return;
    var id = 'pf-' + (++uid), g = el('div', { 'class': 'pf-fs' }), row = el('fieldset', { 'class': 'pf-row' }, [el('legend'), g, el('div', { 'class': 'pf-say' })]);
    function field(k, label, attrs) { var i = el('input', Object.assign({ id: id + k, type: 'text', autocomplete: 'off', maxlength: '24', 'data-k': k }, attrs)); i.value = v && v[k] || ''; g.appendChild(el('div', { 'class': 'pf-f pf-' + k }, [el('label', { 'for': id + k, text: label }), i])); }
    field('name', 'What is it', { maxlength: '80', placeholder: 'Steel beam' });
    field('n', 'How many', { inputmode: 'numeric', maxlength: '9', placeholder: '40' });
    DIMS.forEach(function (d) { field(d[0], d[1], { placeholder: d[3] }); });
    var s = el('select', { id: id + 'stack', 'data-k': 'stack' }, [el('option', { text: 'Not sure' }), el('option', { text: 'No' }), el('option', { text: 'Yes' })]);
    s.value = v && v.stack ? (v.stack === 'No' ? 'No' : 'Yes') : 'Not sure';
    g.appendChild(el('div', { 'class': 'pf-f pf-stack' }, [el('label', { 'for': id + 'stack', text: 'Can it be stacked?' }), s]));
    var rm = el('button', { type: 'button', 'class': 'qt-mini pf-rm', text: 'Remove' });
    rm.addEventListener('click', function () { row.remove(); if (!rows().length) addRow(); number(); run(); save(); add.focus(); });
    g.appendChild(rm);
    row.kept = v && v.kept || {}; row.ex = !!(v && v.ex); row.left = row.ex ? (v.left || ['n', 'l', 'w', 'h', 'wt']) : [];
    rowsBox.appendChild(row); number();
    if (focus) get(row, 'name').focus();
    return row;
  }
  function number() {
    rows().forEach(function (r, i) { r.querySelector('legend').textContent = 'Line ' + (i + 1); r.querySelector('.pf-rm').setAttribute('aria-label', 'Remove line ' + (i + 1)); });
    add.hidden = rows().length >= MAXROWS;
  }
  function under(row, r) {
    var s = row.querySelector('.pf-say'), n = [], key;
    function button(text, act, cls) { var b = el('button', { type: 'button', 'class': 'qt-mini' + (cls || ''), text: text }); b.addEventListener('click', function () { act(); run(); save(); }); return b; }
    if (r.ask) {
      var i = get(row, r.ask.key);
      n.push(el('p', { 'class': 'pf-ask' }, [el('span', { text: r.ask.s.q })].concat(r.ask.s.opts.concat([[r.ask.s.keep, null]]).map(function (o) {
        return button(o[0], function () { if (o[1] === null) row.kept[r.ask.lw ? 'lw' : r.ask.key] = r.ask.lw ? both(rawOf(row)) : i.value.trim();
          else if (o[1] === 'swap') { var l = get(row, 'l'), was = l.value; l.value = i.value; i.value = was; }
          else i.value = o[1]; i.focus(); });
      }))));
    }
    if (r.state === 'example') n.push(el('p', { 'class': 'pf-ask pf-ex' }, [el('span', { text: 'This line is an example. Change what is different, then say it is yours.' }), button('These are my numbers', function () { row.ex = false; get(row, 'n').focus(); }, ' pf-ok')]));
    if (r.state === 'bad') n.push(el('p', { 'class': 'pf-read', text: check(r.bad) }));
    else if (r.state === 'missing') n.push(el('p', { 'class': 'pf-read', text: 'Still needed: ' + said(r.missing) + '.' }));
    else if (r.state === 'ok' || r.state === 'example') n.push(el('p', { 'class': 'pf-read', text: 'Reads as: ' + sizeOf(r.p) + '.' }));
    key = r.i + r.state + n.map(function (x) { return x.textContent; }).join('|');
    if (s.getAttribute('data-s') === key) return;
    s.setAttribute('data-s', key); s.textContent = ''; n.forEach(function (x) { s.appendChild(x); });
    ['n', 'l', 'w', 'h', 'wt'].forEach(function (k) { get(row, k).removeAttribute('aria-invalid'); });
    r.bad.forEach(function (b) { get(row, b === 'count' ? 'n' : DIMS.filter(function (d) { return d[2] === b; })[0][0]).setAttribute('aria-invalid', 'true'); });
  }
  function readAll() { return rows().map(function (row, i) { return readRow(rawOf(row), i + 1); }); }
  function steps(title, g) {
    var d = el('details', { 'class': 'qt-why' }, [el('summary', { text: title }), el('ol', {}, g.steps.map(function (s) { return el('li', { text: s.text }); }))]);
    if (g.bins) {
      var t = loads(g, g.rows), extra = t.length - 12;
      d.appendChild(el('p', { 'class': 'pf-h', text: 'One way to load it' }));
      d.appendChild(el('ul', {}, t.slice(0, 12).concat(extra > 0 ? ['And ' + extra + ' more like these.'] : []).map(function (x) { return el('li', { text: x }); })));
    }
    return d;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function run() {
    var all = readAll(), ok = all.filter(function (r) { return r.state === 'ok'; }), some = all.filter(function (r) { return r.state !== 'empty'; }), left = some.filter(function (r) { return r.state !== 'ok'; });
    rows().forEach(function (row, i) { under(row, all[i]); });
    var big = pieces(ok.map(function (r) { return r.p; })) > MAXPIECES, key = JSON.stringify([ok.map(function (r) { return r.p; }), left.map(function (r) { return r.i + r.state; })]);
    if (key === last) return;
    last = key; now = null; out.textContent = '';
    function say(tag, cls, text) { var e = el(tag, { 'class': cls, text: text }); out.appendChild(e); return e; }
    var ex = left.filter(function (r) { return r.state === 'example'; });
    if (!ok.length || big) {
      say('p', 'qt-wait', big ? 'That is more pieces than this page counts (' + q.commas(MAXPIECES) + '). List bundles as one piece each.' : ex.length ? 'The example lines are not counted yet. Change them to your job, or press “These are my numbers”.' : left.length ? 'Finish line ' + left[0].i + ' and the count shows here.' : 'Type a line and the likely truck count shows here.');
      return tell();
    }
    var r = now = plan(ok.map(function (x) { return x.p; }));
    say('p', 'qt-lead', left.length ? 'Likely, for ' + lines(ok.map(function (x) { return x.i; })) : 'Likely');
    say('p', 'qt-name', trucks(r.trucks, 'truck'));
    say('p', 'pf-mix', cap(mix(r)) + '. ' + q.commas(r.pieces) + (r.pieces === 1 ? ' piece, ' : ' pieces, ') + q.commas(r.lb) + ' lb in all.');
    if (left.length) say('p', 'qt-over', cap(lines(left.map(function (x) { return x.i; }))) + (left.length === 1 ? ' is' : ' are') + ' not counted yet.');
    if (r.low < r.trucks) say('p', '', 'With the longest decks and the lightest trucks it could come to ' + r.low + '.');
    if (r.one) say('p', '', 'All on ' + r.one.name + 's it comes to ' + r.one.n + ', because the pieces share decks.');
    r.groups.forEach(function (g) {
      out.appendChild(el('div', { 'class': 'pf-g' }, [el('h3', { text: cap((g.key === 'stretch' ? 'at least ' : '') + trucks(g.n, g.name)) }), el('p', { text: cap(lines(g.rows.map(function (p) { return p.i; }))) + '. ' + limitOf(g) }), steps('The arithmetic', g)]));
    });
    say('h3', 'pf-h', 'If it all rode one kind of trailer');
    out.appendChild(el('dl', { 'class': 'qt-facts pf-types' }, r.types.map(function (t) {
      return el('div', {}, [el('dt', { text: cap(t.name) }), el('dd', { text: t.n ? trucks(t.n, 'truck') : t.need ? 'Does not fit' : 'Not needed' }),
        el('p', { text: !t.need ? 'No line here calls for one.' : (t.n ? (t.limit.length ? 'Limited by ' + said(t.limit) + '.' : 'Fits on one.') : '') + (t.high.length ? ' ' + cap(highText(t)) + '.' : '') + (t.no.length ? ' Not for ' + t.no.map(function (x) { return 'line ' + x.i + ' (' + x.why + ')'; }).join(', ') + '.' : '') })]);
    })));
    say('h3', 'pf-h', 'What would be oversize');
    if (!r.over.length) say('p', '', 'Nothing here is over 8 ft 6 in wide, over 13 ft 6 in tall on its trailer, or over 80,000 lb gross in one piece.');
    else out.appendChild(el('ul', { 'class': 'pf-over' }, r.over.map(function (o) { return el('li', { text: 'Line ' + o.i + ', ' + o.name + ': ' + o.text + '.' }); }).concat([el('li', { text: 'A permit is usually needed, and it can change how many ride on one truck.' })])));
    r.notes.forEach(function (x) { say('p', 'qt-call', x); });
    out.appendChild(el('p', { 'class': 'qt-note' }, ['These are the general limits. ', el('a', { href: 'size-weight-limits-by-state.html', text: 'Check the states on your route' }), '. This is a likely count, not a load plan. The carrier’s real axle weights and how the load is tied down decide what rides on each truck.']));
    tell();
  }
  // the count said back above the request, with the unloading days once a number of loads a day is typed
  function tell() {
    var s = some_().length, d = now ? days(now.trucks, $('f-prj-perday').value) : '';
    var t = now ? 'Your list goes with this: ' + q.commas(now.pieces) + (now.pieces === 1 ? ' piece' : ' pieces') + ', likely ' + trucks(now.trucks, 'truck') + '.' + (d ? ' ' + d : '') : s ? 'Your piece list goes with this. It has no count yet.' : 'No piece list yet. You can send this without one, and we ask for it.';
    if (carried.textContent !== t) carried.textContent = t;
  }
  function some_() { return readAll().filter(function (r) { return r.state !== 'empty'; }); }

  /* the unfinished request, kept on this device only, like the quote form's */
  function own() { return [].filter.call(f.elements, function (e) { return e.id && e.type !== 'hidden' && e.name !== 'botcheck' && /^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName); }); }
  function save() {
    if (!store || !done.hidden) return;
    var d = { t: Date.now(), f: {}, rows: rows().map(function (r) { var o = rawOf(r); o.left = r.left; return o; }) }, any = some_().length > 0;
    own().forEach(function (e) { if (e.value) { d.f[e.id] = e.value; any = true; } });
    try { if (any) store.setItem(KEY, JSON.stringify(d)); else store.removeItem(KEY); } catch (e) {}
  }
  function forget() { clearTimeout(timer); try { if (store) store.removeItem(KEY); } catch (e) {} }
  function restore() {
    var d = null; try { d = store && JSON.parse(store.getItem(KEY)); } catch (e) {}
    if (!d || !d.f || !Array.isArray(d.rows) || Date.now() - d.t > MAXAGE) { forget(); return; }
    own().forEach(function (e) { if (typeof d.f[e.id] === 'string' && !e.value) e.value = d.f[e.id]; });
    d.rows.slice(0, MAXROWS).forEach(function (r) { addRow(r); });
  }
  function clearAll() { f.reset(); forget(); rowsBox.textContent = ''; addRow(); warned = ''; note(''); last = ''; run(); }
  function later() { clearTimeout(timer); timer = setTimeout(function () { run(); save(); }, 450); }

  rowsBox.addEventListener('input', function (e) {
    var row = e.target.closest('.pf-row'), k = e.target.getAttribute('data-k');
    // an example line becomes the visitor's own once every number in it was typed over, or when they say so
    if (row.ex) { row.left = row.left.filter(function (x) { return x !== k; }); if (!row.left.length) row.ex = false; }
    later();
  });
  // never at once: leaving a box to press a button must not redraw the button under the finger
  rowsBox.addEventListener('change', later);
  rowsBox.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    var all = [].slice.call(rowsBox.querySelectorAll('input,select')); (all[all.indexOf(e.target) + 1] || add).focus();
  });
  add.addEventListener('click', function () { addRow(null, true); run(); });
  function bring(list) {
    rows().forEach(function (r) { var s = readRow(rawOf(r), 1).state; if (s === 'empty' || r.ex) r.remove(); });
    var first = null; list.forEach(function (v) { var r = addRow(v); first = first || r; });
    if (!rows().length) addRow();
    number(); run(); save(); if (first) get(first, 'n').focus();
  }
  [].forEach.call(box.querySelectorAll('[data-start]'), function (b) { b.addEventListener('click', function () { bring(starter(b.getAttribute('data-start'))); }); });
  // a load list left in this tab by the steel weight calculator
  var mine = []; try { mine = (JSON.parse(root.sessionStorage.getItem('efg-steel-list')) || []).filter(function (a) { return a.length === 9 && a[1] > 0 && a[5] > 0; }); } catch (e) {}
  if (mine.length) {
    var sb = $('pf-steel'); sb.hidden = false;
    sb.addEventListener('click', function () {
      bring(mine.map(function (a) { return { name: q.steelLine(a).replace(/^\d+ x /, '').replace(/, [\d,]+ lb each$/, '').replace(/, [^,]* long$/, '').slice(0, 80), n: String(a[1]), l: a[2] ? a[2] + ' in' : '', w: a[3] ? a[3] + ' in' : '', h: a[4] ? a[4] + ' in' : '', wt: q.commas(a[5]), stack: a[0] !== 3 }; }));
      sb.hidden = true;
    });
  }

  /* the request */
  f.noValidate = true;   // the page's own checks speak instead of the browser's
  var fix = $('pf-fix'), desc = f.elements.description, typed = null;
  function note(t) { fix.textContent = t; fix.hidden = !t; }
  f.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { tell(); save(); }, 450); });
  f.addEventListener('change', function () { tell(); save(); });
  function site() {
    function v(k) { return $('f-prj-' + k).value; }
    return { jobsite: f.elements.delivery_city.value, first: v('first'), weeks: v('weeks'), sequence: v('sequence'), perday: v('perday'), unload: v('unload'), laydown: v('laydown') };
  }
  function feet(i) { var t = Math.round(i * 4) / 4, ft = Math.floor(t / 12), r = t - ft * 12; return r ? (ft ? ft + "' " : '') + r + (ft ? '"' : ' in') : String(ft); }
  doc.addEventListener('submit', function (e) {           // capture: before site.js reads the boxes
    if (e.target !== f) return;
    clearTimeout(timer); run();
    var all = readAll(), some = all.filter(function (r) { return r.state !== 'empty'; }), ex = some.filter(function (r) { return r.state === 'example'; })[0], open = some.filter(function (r) { return r.state !== 'ok'; }), key = JSON.stringify(open.map(function (r) { return r.raw; }));
    // an example is never sent as if it were the visitor's; a half typed line stops the send once, then goes as typed
    if (ex || (open.length && warned !== key)) {
      e.preventDefault(); e.stopImmediatePropagation();
      warned = key;
      note(ex ? 'Line ' + ex.i + ' is still the example. Say it is yours, change it, or remove it. Then send.' : cap(lines(open.map(function (r) { return r.i; }))) + ' in the piece list ' + (open.length > 1 ? 'are' : 'is') + ' not finished. Fix that, or press the button again to send it as typed.');
      var row = rows()[(ex || open[0]).i - 1]; (ex ? row.querySelector('.pf-ok') : get(row, open[0].bad[0] === 'count' || open[0].missing[0] === 'count' ? 'n' : (DIMS.filter(function (d) { return d[2] === (open[0].bad[0] || open[0].missing[0]); })[0] || [open[0].ask ? open[0].ask.key : 'l'])[0])).focus();
      return;
    }
    note('');
    var ps = all.filter(function (r) { return r.state === 'ok'; }).map(function (r) { return r.p; });
    function top(k) { return Math.max.apply(null, ps.map(function (p) { return p[k]; })); }
    function put(n, x) { f.elements[n].value = x; }
    put('commodity', ('Project: ' + (some.length ? some.map(function (r) { return r.p.name; }).join(', ') : 'list to follow')).slice(0, 160));
    put('pieces', now ? q.commas(now.pieces) : ''); put('weight_lb', now ? q.commas(now.lb) : '');
    put('length_ft', now ? feet(top('l')) : ''); put('width_ft', now ? feet(top('w')) : ''); put('height_ft', now ? feet(top('h')) : '');
    typed = desc.value;
    desc.value = (typed.trim() ? typed.trim() + '\n\n' : '') + mail(all, site());
  }, true);
  doc.addEventListener('submit', function (e) { if (e.target === f && typed !== null) { desc.value = typed; typed = null; } });
  new MutationObserver(function () {
    if (done.hidden) return;
    forget();
    if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) f.parentNode.scrollIntoView({ block: 'start', behavior: 'instant' });
  }).observe(done, { attributes: true, attributeFilter: ['hidden'] });
  done.querySelector('.again').addEventListener('click', clearAll);
  $('pf-over').addEventListener('click', function () { clearAll(); get(rows()[0], 'name').focus(); });
  if (!store) $('pf-saved').textContent = 'Start over clears what you typed.';
  root.addEventListener('pagehide', save);

  box.hidden = false; $('pf-site').hidden = false;
  restore();
  if (!rows().length) addRow();
  run(); tell();
})(this);
