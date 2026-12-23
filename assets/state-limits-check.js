// Checks one load against assets/state-limits.json, the single table behind the state size pages.
// Used by the route helper in the browser and by tools/test-state-limits.js. All sizes are inches, weights are pounds.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.EFGStateLimits = make();
})(this, function () {
  'use strict';
  var LIMITS = ['width', 'height', 'trailer', 'overall', 'gross'];
  var NAMES = { width: 'Width', height: 'Height', trailer: 'Trailer length with its load', overall: 'Overall length', gross: 'Gross weight' };

  function feet(inches) {
    var f = Math.floor(inches / 12), i = Math.round((inches - f * 12) * 100) / 100;
    if (i === 12) { f++; i = 0; }
    return f + "'" + (i ? i + '"' : '');
  }
  function say(kind, n) { return kind === 'gross' ? Math.round(n).toLocaleString('en-US') + ' lb' : feet(n); }

  // 12'6"   12 ft 6 in   12-6   12.5   150 in   150"      a bare number is feet
  function size(text) {
    var t = String(text == null ? '' : text).toLowerCase().replace(/[\u2018\u2019\u2032`]/g, "'").replace(/[\u201c\u201d\u2033]|''/g, '"').replace(/,/g, '').trim(), m;
    if (!t) return null;
    if ((m = /^(\d+(?:\.\d+)?)\s*(?:"|in|in\.|inch|inches)$/.exec(t))) return +m[1];
    if ((m = /^(\d+(?:\.\d+)?)\s*(?:'|ft|ft\.|foot|feet)?$/.exec(t))) return +m[1] * 12;
    if ((m = /^(\d+)\s*(?:'|ft\.?|feet|foot|-|\s)\s*(\d+(?:\.\d+)?)\s*(?:"|in\.?|inch|inches)?$/.exec(t)) && +m[2] < 12) return +m[1] * 12 + +m[2];
    return NaN;
  }
  function pounds(text) {
    var t = String(text == null ? '' : text).toLowerCase().replace(/,/g, '').trim(), m;
    if (!t) return null;
    if ((m = /^(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds|#)?$/.exec(t))) return +m[1];
    if ((m = /^(\d+(?:\.\d+)?)\s*(?:k|thousand)$/.exec(t))) return +m[1] * 1000;
    return NaN;
  }

  var NONE = 'no condition stated';
  // THE AXLE CLAUSE. Every gross weight ends with one of these two, on every page and card. It is added here and never typed in the table.
  var AXLES = { state: "the axles meet the state's axle weight and spacing limits", federal: 'the axles meet the federal bridge formula' };
  // a figure for the Interstate alone answers to the federal formula, any other to the state's limits
  function axles(rule) { return /^Interstates(, the federal figure)?$/.test(rule.condition || '') ? AXLES.federal : AXLES.state; }
  function and(condition, clause) { return condition && condition !== NONE ? condition + ', and ' + clause : clause; }
  // the whole condition of a figure, as it is printed
  function when(kind, rule) { return kind === 'gross' ? and(rule.condition, axles(rule)) : rule.condition; }
  // One limit. over = past it everywhere we read; depends = past the lower figure some roads have, or measured another way;
  // if = within the number, but only when its condition holds, which nobody has confirmed; ok = within, and nothing left to confirm; unknown
  function limit(kind, rule, value) {
    if (value == null) return null;
    if (!rule) return { kind: kind, result: 'unknown', value: value };
    var out = { kind: kind, value: value, max: rule.max, rule: rule, result: 'ok' }, low = rule.lower;
    if (rule.max != null && value > rule.max) out.result = rule.measured || rule.apart ? 'depends' : 'over';
    else if (low && value > low.max) out.result = 'depends';
    // a weight always hangs on the axles, so it is never a plain within
    else if (kind === 'gross') out.result = 'if';
    // at or under the lower figure: rest means the load fits either way
    else if (low) out.result = low.rest ? 'ok' : 'if';
    else if (rule.condition !== NONE) out.result = 'if';
    return out;
  }
  function checkState(state, load) {
    var limits = LIMITS.map(function (k) {
      if (load[k] == null) return null;
      // a state that gives only one kind of length: the other is named as not read, but does not change the verdict
      if (!state.limits[k] && (k === 'overall' || (k === 'trailer' && state.limits.overall))) return { kind: k, value: load[k], result: 'unread' };
      return limit(k, state.limits[k], load[k]);
    }).filter(Boolean);
    var of = function (r) { return limits.filter(function (l) { return l.result === r; }); };
    var over = of('over'), depends = of('depends'), unknown = of('unknown'), unread = of('unread'), iffy = of('if');
    return {
      verdict: over.length ? 'over' : depends.length ? 'depends' : unknown.length ? 'unknown' : iffy.length ? 'if' : limits.length > unread.length ? 'ok' : 'none',
      over: over, depends: depends, unknown: unknown, unread: unread, iffy: iffy, limits: limits
    };
  }
  var SHORT = { width: 'Width', height: 'Height', trailer: 'Trailer length', overall: 'Overall length', gross: 'Weight' };
  // A weight on a card. When both figures share one axle clause it is said once, at the end of the line.
  function tellGross(l) {
    var r = l.rule, low = r.lower, max = say('gross', r.max), full = when('gross', r), head = 'Weight ' + say('gross', l.value);
    var small = low && say('gross', low.max), lone = low && (axles(low) === axles(r) ? low.condition : when('gross', low));
    if (l.value > r.max) return head + ' is over ' + max + ', the limit if: ' + full + '.' + (l.result === 'depends' ? ' ' + r.measured : '');
    if (l.result === 'depends') return head + ' is over ' + small + ', the limit if: ' + lone + '. It is within ' + max + ', if: ' + full + '.';
    if (!low) return head + ' is within ' + max + ', if: ' + full + '.';
    return head + ' is within, if one of these fits: ' + small + ' if: ' + lone + '; or ' + max + ' if: ' + full + '.';
  }
  // The words on a card. A number never goes out without its condition, or the words "no condition stated".
  // apart: the state measures another length than the one typed, so the two are never compared
  function tell(name, l) {
    if (l.kind === 'gross') return tellGross(l);
    var r = l.rule, low = r.lower, k = l.kind, max = r.max == null ? '' : say(k, r.max), head = SHORT[k] + ' ' + say(k, l.value);
    var with_ = function (n, c) { return n + ' (' + c + ')'; };
    if (r.apart) return name + ' gives ' + max + ', but not for the whole trailer. It is ' + r.condition + '. Measure yours.';
    if (l.result === 'over') return head + ' is over ' + with_(max, r.condition) + '.';
    if (l.result === 'depends') {
      if (r.max != null && l.value > r.max) return head + ' is over ' + with_(max, r.condition) + '. ' + r.measured;
      return head + ' is over ' + say(k, low.max) + ' on ' + low.condition + '.' + (max ? ' It is within ' + max + ', if: ' + r.condition + '.' : r.open ? ' No limit, if: ' + r.condition + '.' : '');
    }
    var both = low ? say(k, low.max) + ' on ' + low.condition + (max ? '; ' + with_(max, r.condition) : r.open ? '; no limit (' + r.condition + ')' : '') : '';
    if (l.result === 'if') return low ? head + ' is within, if one of these fits: ' + both + '.' : r.open ? head + ': no limit, if: ' + r.condition + '.' : head + ' is within ' + max + ', if: ' + r.condition + '.';
    return low ? head + ' is within every figure we read: ' + both + '.' : head + ' is within ' + with_(max, r.condition) + '.';
  }
  function check(table, codes, load) {
    return codes.map(function (c) { var r = checkState(table.states[c], load); r.code = c; r.name = table.states[c].name; return r; });
  }
  // a number far too big or small to be what it looks like: inches typed as feet, or thousands of pounds
  function doubt(load) {
    var out = [];
    ['width', 'height'].forEach(function (k) { if (load[k] > 360) out.push('Is the ' + k + ' really ' + feet(load[k]) + '? If you meant inches, type ' + load[k] / 12 + ' in.'); });
    if (load.gross != null && load.gross < 1000) out.push('Is the weight really ' + say('gross', load.gross) + '? If you meant thousands, type ' + load.gross + 'k.');
    return out;
  }
  return { doubt: doubt, tell: tell, SHORT: SHORT, NONE: NONE, AXLES: AXLES, axles: axles, when: when, LIMITS: LIMITS, NAMES: NAMES, feet: feet, say: say, size: size, pounds: pounds, checkState: checkState, check: check };
});
