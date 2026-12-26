// What one load is likely to need in each state, for the permit and oversize center (portal-tool-states.html).
// The legal limits and how they are read stay in state-limits.json and state-limits-check.js. The trailer and its planning figures stay in quote-tools.js. The escort lines are in permit-lines.json.
// Two rules it keeps: a figure we lack is never shown as fine, and nothing is called likely unless even the lowest reading of the truck is past the figure.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(require('./state-limits-check.js'), require('./quote-tools.js'));
  else root.EFGPermitCheck = make(root.EFGStateLimits, root.EFGQuote);
})(this, function (R, Q) {
  'use strict';
  var T = Q.TRAILERS, KINDS = ['width', 'height', 'trailer', 'gross'], WORD = { width: 'width', height: 'height', trailer: 'trailer length', gross: 'weight' };
  var ROAD = { flatbed: 60, step_deck: 42, rgn: 24 };      // how far the deck is off the road, as the trailer pages say it: about 5', 3'6" and 2'
  // An ordinary legal truck. A lower figure some small roads have is told with the source; it is not a reason to doubt a truck of this size.
  var PLAIN = { width: 102, height: 162, trailer: 636, gross: 80000 };
  // Two states let a longer trailer through up to a figure of its own (the words are in state-limits.json, measured). Freight longer than that figure has no way around the limit.
  var CEILING = { AR: { max: 720, text: 'or 60\' for the whole rig' }, GA: { max: 900, text: 'or 75\' for one that extends' } };
  function span(kind, a, b) { return a === b ? R.say(kind, a) : (kind === 'gross' ? Math.round(a).toLocaleString('en-US') : R.say(kind, a)) + ' to ' + R.say(kind, b); }
  function list(a, or) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + (or ? ' or ' : ' and ') + a[a.length - 1]; }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // The loaded truck, as the lowest and the highest it is likely to be. load: l, w, h in inches, wt in pounds, null when not typed.
  // quote-tools.js plans every trailer against 13'6" and 80,000 lb, so what is left of those two is the deck and the empty truck: a range, with room for a tall deck or a heavy one.
  // hi null: it can be more than we can say.
  function truck(load) {
    var all = load.l != null && load.w != null && load.h != null && load.wt != null, e = all ? Q.evaluate([load]) : null, key = e && e.trailer, long = load.l != null && load.l > 636, o = { key: key || '', name: key ? (key === 'step_deck' ? 'step deck' : key === 'rgn' ? 'RGN' : e.stretch ? 'stretch flatbed' : 'flatbed') : '', load: load };
    var hs = key ? [162 - T[key].h[1], 162 - T[key].h[0]] : [162 - T.rgn.h[1], 162 - T.flatbed.h[0]], ws = key ? [80000 - T[key].wt[1], 80000 - T[key].wt[0]] : [80000 - T.flatbed.wt[1], 80000 - T.rgn.wt[0]];
    // the deck is 8'6" wide whatever rides on it
    o.width = load.w == null ? null : { lo: Math.max(PLAIN.width, load.w), hi: Math.max(PLAIN.width, load.w) };
    o.height = load.h == null ? null : { lo: load.h + hs[0], hi: load.h + hs[1], about: key ? load.h + ROAD[key] : null };
    o.gross = load.wt == null ? null : { lo: load.wt + ws[0], hi: load.wt + ws[1] };
    // a flatbed or a step deck is 48' or 53'. An RGN, or a trailer stretched for long freight, is as long as the one that comes
    var own = !long && (key === 'flatbed' ? (load.l <= 576 ? 576 : 636) : key === 'step_deck' ? (load.l <= T.step_deck.len[0] ? 576 : 636) : 0);
    o.trailer = load.l == null ? null : own ? { lo: own, hi: own } : { lo: load.l, hi: null };
    o.blank = [['length', 'l'], ['width', 'w'], ['height', 'h'], ['weight', 'wt']].filter(function (k) { return load[k[1]] == null; }).map(function (k) { return k[0]; });
    o.say = key ? 'Planned on a ' + o.name + ', deck about ' + R.feet(ROAD[key]) + ' off the road' + (own ? ', trailer ' + R.feet(own) + ' long' : '') + '. Loaded, that is about ' + R.feet(Math.round(o.height.about)) + ' high and ' + span('gross', o.gross.lo, o.gross.hi) + ', truck included.'
      : all ? 'No standard trailer is a sure fit for these sizes, so what depends on the trailer says we\u2019ll confirm.' : 'Add the ' + list(o.blank) + ' and we can say more.';
    if (key === 'rgn') o.say = o.say.replace('Planned on a RGN', 'Planned on an RGN');
    return o;
  }

  function one(state, kind, t, code) {      // one limit: over, ok or ask, with the words for it
    var v = t[kind], rule = state.limits[kind], out = { kind: kind, rule: rule, src: rule && rule.src };
    if (!v) { out.r = 'blank'; return out; }
    if (!rule) { out.r = 'unknown'; return out; }
    function read(n) { var l = {}; l[kind] = n; return R.checkState(state, l).limits[0].result; }
    var lo = read(v.lo), hi = v.hi === null ? '' : read(v.hi), max = R.say(kind, rule.max), it = kind === 'width' ? R.feet(v.lo) + ' wide' : kind === 'height' ? 'About ' + (v.about == null ? R.feet(v.lo) + ' or more' : R.feet(Math.round(v.about))) + ' high on the trailer' : kind === 'trailer' ? R.feet(v.lo) + ' long' : span('gross', v.lo, v.hi) + ' with the truck';
    if (lo === 'over') { out.r = 'over'; out.text = it + '. The limit is ' + max + (kind === 'trailer' ? ' for the trailer' : '') + '.'; return out; }
    if (hi && v.hi <= PLAIN[kind] && v.hi <= rule.max || (lo === 'ok' || lo === 'if') && (hi === 'ok' || hi === 'if')) { out.r = 'ok'; return out; }
    var top = kind === 'trailer' && CEILING[code];
    if (top && v.lo > top.max) { out.r = 'over'; out.text = it + '. The limit is ' + max + ' for the trailer, ' + top.text + '.'; return out; }
    out.r = 'ask';
    if (rule.apart && v.lo > PLAIN.trailer) out.text = it + '. ' + state.name + ' gives ' + max + ', from the kingpin to the rear of the trailer, so it has to be measured.';
    else if (rule.apart) out.text = state.name + ' measures the trailer from the kingpin back, so it has to be measured.';
    else if (v.lo > rule.max) out.text = it + '. The limit is ' + max + '. ' + rule.measured;
    else if (hi === '') out.text = (t.key === 'rgn' ? 'RGN trailers differ in length' : v.lo > 636 ? R.feet(v.lo) + ' of freight takes a longer trailer' : 'The trailer is not settled') + ', and the limit is ' + max + '.';
    else if (v.hi > rule.max) out.text = cap(WORD[kind]) + ' comes to ' + span(kind, v.lo, v.hi) + ' with the truck, and the limit is ' + max + '.';
    else out.text = cap(WORD[kind]) + ' comes to ' + span(kind, v.lo, v.hi) + ' with the truck. Some roads allow ' + max + ', others ' + R.say(kind, rule.lower.max) + '.';
    return out;
  }

  var HOW = { width: ' wide', height: ' high', length: ' long', gross: '' };
  function past(line, n) { return line.from != null ? n >= line.from : n > line.over; }
  function told(kind, line, whole) { var n = line.from != null ? line.from : line.over; return (line.from != null ? 'at ' : 'over ') + (kind === 'gross' ? R.say('gross', n) : R.feet(n)) + HOW[kind] + (line.from != null ? ' or more' : '') + (whole ? ', truck included' + (line.where ? ',' : '') : '') + (line.where ? ' ' + line.where : ''); }
  // Escorts. likely only when the freight itself is past a figure that holds on every road the source covers
  // over: the limits this load is past here. Where one of them has no escort figure, the line says so
  function escort(lines, t, over) {
    var L = t.load, v = { width: [L.w, L.w], height: t.height ? [t.height.lo, t.height.hi] : [null, null], length: [L.l, L.l], gross: t.gross ? [t.gross.lo, t.gross.hi] : [null, null] }, sure = [], road = [], near = [], under = [], blank = [], open = false, whole = '';
    if (!lines) return { r: 'confirm', text: 'We have no sourced escort figure for this state.' };
    ['width', 'height', 'length', 'gross'].forEach(function (k) {
      var ls = lines[k] || []; if (!ls.length) return;
      if (k === 'length') open = true;      // the figure is for the whole truck, which we never add up, so the freight can be past it and never under it
      if (v[k][0] == null) { if (k !== 'length') blank.push(WORD[k]); return; }
      var hit = ls.filter(function (x) { return !x.where && past(x, v[k][0]); })[0], some = ls.filter(function (x) { return x.where && past(x, v[k][0]); })[0], close = ls.filter(function (x) { return past(x, v[k][1]); })[0];
      if (hit) sure.push(told(k, hit)); else if (some) road.push(told(k, some)); else if (close) near.push(told(k, close)); else if (k !== 'length') under.push(WORD[k]); else if (L.l > 636) whole = told(k, ls[ls.length - 1], true);
    });
    var src = lines.source, gap = (over || []).filter(function (k) { return !(lines[k === 'trailer' ? 'length' : k] || []).length; }).map(function (k) { return k === 'trailer' ? 'length' : WORD[k]; }), none = gap.length ? ' We have no sourced ' + list(gap, true) + ' figure.' : '';
    if (sure.length) return { r: 'likely', text: 'The state asks for one ' + list(sure, true) + '.', src: src };
    if (road.length) return { r: 'confirm', text: 'The state asks for one ' + list(road, true) + '.' + none, src: src, road: true };
    if (near.length) return { r: 'confirm', text: 'The state asks for one ' + list(near, true) + ', and this load is close.' + none, src: src, road: true };
    if (whole) return { r: 'confirm', text: 'The state asks for one ' + whole + '. That length is still open.' + none, src: src, road: true };
    // only what was compared is called under
    var left = [blank.length ? list(blank) + (blank.length > 1 ? ' are' : ' is') + ' missing' : '', open ? 'the whole truck\u2019s length is not checked' : ''].filter(Boolean).join(', and ');
    return { r: 'confirm', text: ((under.length ? 'Under the ' + list(under) + (under.length > 1 ? ' figures' : ' figure') + ' we have for this state.' : '') + none + (under.length || none ? ' ' : '') + (left ? cap(left) + ', so we\u2019ll confirm.' : 'The state can still ask for one.')).trim(), src: src };
  }

  // a limit in words, with everything it hangs on
  function limitText(kind, rule) {
    var w = R.when(kind, rule), low = rule.lower;
    return cap(WORD[kind]) + ': ' + R.say(kind, rule.max) + (w && w !== R.NONE ? ', if: ' + w : '') + '.' + (low ? ' ' + R.say(kind, low.max) + ' on: ' + low.condition + '.' : '') + (rule.measured ? ' ' + rule.measured : '');
  }
  // permit: past a limit. within: every one of the four is read and inside. confirm: anything else
  function state(table, lines, code, t) {
    var s = table.states[code], ls = KINDS.map(function (k) { return one(s, k, t, code); }), of = function (r) { return ls.filter(function (l) { return l.r === r; }); };
    var over = of('over'), ask = of('ask'), none = of('unknown'), blank = of('blank'), o = { code: code, name: s.name, office: s.office, why: [], sources: [], escort: null };
    o.verdict = over.length ? 'permit' : ask.length || none.length || blank.length ? 'confirm' : 'within';
    function src(k) { if (k && o.sources.indexOf(k) < 0) o.sources.push(k); }
    if (over.length) {
      over.forEach(function (l) { o.why.push(l.text); src(l.src); });
      var open = ls.filter(function (l) { return l.r === 'ask' || l.r === 'unknown' || l.r === 'blank'; }).map(function (l) { return WORD[l.kind]; });
      if (open.length) o.why.push(cap(list(open)) + (open.length > 1 ? ' are' : ' is') + ' still to confirm.');
    }
    else if (o.verdict === 'confirm') {
      ask.forEach(function (l) { o.why.push(l.text); src(l.src); });
      if (none.length) o.why.push('We have no verified ' + list(none.map(function (l) { return WORD[l.kind]; }), true) + ' limit for this state.');
      if (blank.length && !none.length && !ask.length) o.why.push('Nothing typed is past a limit we have. The ' + list(t.blank) + (t.blank.length > 1 ? ' are' : ' is') + ' missing.');
    } else { o.why.push('All four are inside the legal limits, on the conditions listed below.'); ls.forEach(function (l) { src(l.src); }); }
    o.limits = ls.filter(function (l) { return l.rule; }).map(function (l) { return { text: limitText(l.kind, l.rule), src: l.rule.src }; });
    o.missing = KINDS.filter(function (k) { return !s.limits[k]; }).map(function (k) { return WORD[k]; });
    var e = escort(lines.states[code], t, over.map(function (l) { return l.kind; }));
    if (over.length || o.verdict === 'confirm' && (e.r === 'likely' || e.road && e.src && ask.length)) o.escort = e;
    o.heavy = over.concat(ask).some(function (l) { return l.kind === 'gross'; });
    return o;
  }
  function check(table, lines, codes, load) { var t = truck(load); return { truck: t, states: codes.map(function (c) { return state(table, lines, c, t); }) }; }
  var BADGE = { permit: 'Permit likely', confirm: 'We\u2019ll confirm', within: 'Within the limits we verified' };
  function names(rs) { return list(rs.map(function (r) { return r.name; })); }
  // the answer in a line or two. A state we could not settle is always named or counted, and so is a likely escort
  function sum(rs) {
    var p = rs.filter(function (r) { return r.verdict === 'permit'; }), c = rs.filter(function (r) { return r.verdict === 'confirm'; }), e = rs.filter(function (r) { return r.escort && r.escort.r === 'likely'; }), n = rs.length;
    function where(a) { return a.length === n && n > 2 ? 'all ' + n + ' states' : a.length > 4 ? a.length + ' of ' + n + ' states' : names(a); }
    var escorts = e.length ? ' Escort likely in ' + where(e) + '.' : '';
    if (p.length) return 'Permit likely in ' + where(p) + '.' + escorts + (c.length ? ' We\u2019ll confirm ' + (c.length > 4 && p.length + c.length === n ? 'the other ' + c.length : where(c)) + '.' : '');
    if (c.length) return 'We\u2019ll confirm this for ' + where(c) + '.' + escorts + (c.length < n ? ' The rest are within the limits we verified.' : '');
    return 'Within the limits we verified in ' + where(rs) + '.';
  }
  return { truck: truck, state: state, check: check, escort: escort, sum: sum, BADGE: BADGE, ROAD: ROAD, list: list };
});
