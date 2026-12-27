/* EFG Portal, the monthly report: one letter page a customer can hand to a boss. Loads delivered, on time, lanes, trailers, spend and claims, one month beside the one before. Plain JavaScript, no libraries.
 *
 * RULES IT KEEPS
 *   A load belongs to the month it was delivered in, by the time of its own delivered step and nothing else: the day it was planned for can be another month. No time: in no month, and the page says how many. A cancelled load is in no month.
 *   On time is the office's own word for each load (facts.ontime). This page never works it out: a late load EFG has not shared yet would be given away. No word: the load is not in the count, and neither the page nor the Excel file points at it: it can be a late one that is not shared yet (PLAN.md section 8, Scorecard).
 *   A percentage only from ten loads on, always with its count. Fewer: the count alone.
 *   Spend only from the rates this person may see (facts.agreed). Claims only from facts.claim, and "None" only when the office answered for every load of the month. Answered for some: the line is called "Claims on file".
 *   One letter page, always: LANES and CLAIMS are what fits (the full case is in tools/test-portal-papers.js).
 *   What the office does not send has no line. No answer from the office: no report, because a count could be short.
 */
(function (root) {
  'use strict';
  var ENOUGH = 10, LANES = 8, CLAIMS = 5, MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], CLAIM = { damage: 'Damage', shortage: 'Pieces missing', loss: 'Lost freight' }, STAND = { open: 'open', settled: 'settled', closed: 'closed' };
  function name(k) { return MONTHS[+k.slice(5, 7) - 1] + ' ' + k.slice(0, 4); }
  function short(k) { return MONTHS[+k.slice(5, 7) - 1]; }
  function before(k) { var y = +k.slice(0, 4), m = +k.slice(5, 7) - 1; return m ? y + '-' + ('0' + m).slice(-2) : y - 1 + '-12'; }
  function many(n, one, more) { return n + ' ' + (n === 1 ? one : more || one + 's'); }
  /* 199 of 200 is not 100%, and 1 of 300 is not 0%. */
  function share(ok, of) { var p = Math.round(ok / of * 100); return ok === of ? 100 : ok ? Math.min(99, Math.max(1, p)) : 0; }
  function part(x) { return !x.of ? '' : x.of < ENOUGH ? x.ok + ' of ' + x.of : share(x.ok, x.of) + '% ' + x.ok + ' of ' + x.of; }
  function money(c) { var a = (c / 100).toFixed(2).split('.'); return '$' + a[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (a[1] === '00' ? '' : '.' + a[1]); }
  function cents(l) { var a = l.facts && l.facts.agreed, c = a && +a.total_cents; return c > 0 && c % 1 === 0 ? c : 0; }
  function group(a, key) { var by = {}, out = []; a.forEach(function (l) { var k = key(l); if (!by[k]) out.push(by[k] = { k: k, n: 0, cents: 0 }); by[k].n++; by[k].cents += cents(l); }); return out.sort(function (x, y) { return y.n - x.n || y.cents - x.cents || (x.k < y.k ? -1 : 1); }); }
  function sum(a, lane) {
    var o = { n: a.length, pickup: { ok: 0, of: 0 }, delivery: { ok: 0, of: 0 }, cents: 0, priced: 0, claims: [], told: 0 };
    a.forEach(function (l) {
      var f = l.facts || {}, t = f.ontime || {}, c = cents(l); ['pickup', 'delivery'].forEach(function (k) { if (typeof t[k] === 'boolean') { o[k].of++; if (t[k]) o[k].ok++; } });
      if (c) { o.cents += c; o.priced++; } if (f.claim !== undefined) o.told++; if (f.claim && typeof f.claim === 'object') o.claims.push({ l: l, what: CLAIM[f.claim.kind] || 'Claim', state: STAND[f.claim.state] || '' });
    });
    o.known = o.n > 0 && (o.claims.length > 0 || o.told === o.n); o.lanes = group(a, lane); o.trailers = group(a, function (l) { return trim(l.equipment) || 'Not named'; }); return o;
  }
  function trim(x) { return String(x == null ? '' : x).trim(); }
  /* How this month stands to the one before, in words. */
  function versus(n, was, k) { var d = n - was; return !was ? '' : d ? ', ' + Math.abs(d) + (d > 0 ? ' more' : ' fewer') + ' than in ' + short(k) : ', the same as in ' + short(k); }

  var pure = { part: part, share: share, sum: sum, before: before, versus: versus, money: money };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }
  var L = root.EFGLoad, esc = L.esc;
  function $(s, c) { return c.querySelector(s); }
  /* The day it was delivered. null: it is not delivered. '': delivered, and nobody told us when. */
  function day(l) { var f = l.facts, s = f && f.steps.filter(function (x) { return x.key === 'delivered' && x.done; })[0]; return (f ? L.stage(f.milestone) : l.status) !== 'delivered' ? null : s && s.at && !isNaN(Date.parse(s.at)) ? L.dayIso(s.at) : ''; }
  function months(loads) { var by = {}; loads.forEach(function (l) { var d = day(l); if (d) (by[d.slice(0, 7)] = by[d.slice(0, 7)] || []).push(l); }); return Object.keys(by).sort().reverse().map(function (k) { return { k: k, loads: by[k] }; }); }
  function full(d) { return MONTHS[+d.slice(5, 7) - 1] + ' ' + +d.slice(8, 10); }

  /* o.list() -> {loads, answered, linked}.   kit: {ref, saveTable, unlinked} */
  function show(o, kit, want) {
    var view = o.view, live = o.app.now();
    o.app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Monthly report</h2></div><p class="ap-wait">Getting your loads.</p>', 'report', 'Monthly report');
    o.list().catch(function () { return { loads: [], answered: false }; }).then(function (r) {
      if (!live()) return; var all = months(r.loads), now = L.today().slice(0, 7), lost = r.loads.filter(function (l) { return day(l) === ''; }).length, cur, wait = $('.ap-wait', view);
      if (r.linked === false) { wait.outerHTML = kit.unlinked; return; }
      if (!r.answered) { wait.outerHTML = '<section class="ap-p ap-note"><h3>We can\u2019t make the report right now</h3><p>Something went wrong on the way to our office. Try again in a minute.</p><button class="btn line" type="button">Try again</button></section>'; $('.ap-note button', view).addEventListener('click', function () { if (o.fresh) o.fresh(); show(o, kit, want); }); return; }
      if (!all.length) { wait.outerHTML = '<section class="ap-p"><p class="pt-none">' + (lost ? 'No report yet. The delivery days of your loads are not on file.' : 'Your first report is here after your first delivery.') + '</p></section>'; return; }
      o.app.reported(true); cur = all.filter(function (m) { return m.k === want; })[0] || all.filter(function (m) { return m.k === before(now); })[0] || all[0];      // the last full month first
      view.innerHTML = '<div class="mr"><div class="pp-hide"><a class="more pt-back" href="#/paperwork">Papers</a><div class="ap-h"><h2 data-focus tabindex="-1">Monthly report</h2></div><div class="msgf mr-go">' + (all.length > 1 ? '<div class="fld"><label for="mr-m">Month</label><select id="mr-m">' + all.map(function (m) { return '<option value="' + m.k + '"' + (m === cur ? ' selected' : '') + '>' + name(m.k) + (m.k === now ? ', so far' : '') + '</option>'; }).join('') + '</select></div>' : '') +
        '<button class="btn" id="mr-p" type="button">Print or save as PDF</button><button class="pt-linkbtn" id="mr-x" type="button">Download for Excel</button></div></div><div id="mr-s"></div></div>';
      $('[data-focus]', view).focus({ preventScroll: true });
      /* A month without a load between two that have some is a true 0. */
      function draw() { var k = before(cur.k); $('#mr-s', view).innerHTML = sheet(cur, all.filter(function (m) { return m.k === k; })[0] || (!lost && all[all.length - 1].k < k ? { k: k, loads: [] } : null)); }
      if ($('#mr-m', view)) $('#mr-m', view).addEventListener('change', function () { var v = this.value; cur = all.filter(function (m) { return m.k === v; })[0]; try { history.replaceState(null, '', '#/report/' + v); } catch (e) { /* the page stands all the same */ } draw(); });
      $('#mr-p', view).addEventListener('click', function () { var t = document.title; document.title = 'EFG freight report ' + name(cur.k); window.print(); document.title = t; });
      $('#mr-x', view).addEventListener('click', function () { kit.saveTable(table(cur), 'EFG loads ' + name(cur.k), 'xlsx'); }); draw();

      function sheet(m, was) {
        var a = sum(m.loads, lane), b = was && sum(was.loads, lane), run = m.k === now, me = o.me ? o.me() : {}, rows = [], some = a.told < a.n || b && b.known && b.told < b.n, logo = document.querySelector('.ab-logo svg'), tel = document.querySelector('.ab-tel'), t = tel && /\(\d{3}\) \d{3}-\d{4}/.exec(tel.textContent), rates = a.priced === a.n, more = a.lanes.slice(LANES), few = a.claims.length > CLAIMS ? CLAIMS - 1 : CLAIMS;
        function spend(x) { return !x.priced ? '' : money(x.cents) + (x.priced < x.n ? ' on ' + x.priced + ' of ' + x.n + ' loads' : ''); }
        function line(k, now_, then) { if (now_) rows.push('<tr><th scope="row">' + k + '</th><td>' + big(now_) + '</td>' + (b ? '<td>' + (then ? soft(then) : b.n ? '<span class="mr-no">Not on file</span>' : '') + '</td>' : '') + '</tr>'); }
        function big(s) { return soft(s.replace(/^[^ ]+(?: of \d+$)?/, '<b>$&</b>')); }
        function soft(s) { return s.replace(/ ((?:on )?\d+ of \d+(?: loads)?)$/, ' <span>$1</span>'); }
        line('Loads delivered', String(a.n), b && String(b.n)); line('Picked up on time', part(a.pickup), b && part(b.pickup)); line('Delivered on time', part(a.delivery), b && part(b.delivery)); line('Spend', spend(a), b && spend(b)); line(some ? 'Claims on file' : 'Claims', a.known ? String(a.claims.length || 'None') : '', b && b.known && String(b.claims.length || 'None'));
        return '<div class="qs mr-s"><div class="qs-band">' + (logo ? logo.outerHTML : '<b>Engineered Freight Group</b>') + '</div><div><div class="qs-h"><h3>Freight report</h3><span>' + name(m.k) + (run ? ', through ' + full(L.today()) : '') + '</span></div>' +
          '<div class="mr-top">' + (me.company ? '<p>' + esc(me.company) + '</p>' : '') + '<p class="mr-say">' + many(a.n, 'load') + ' delivered' + (run ? ' so far' : !b || lost ? '' : b.n ? versus(a.n, b.n, was.k) : ', none in ' + short(was.k)) + '</p></div>' +
          '<table class="mr-t"><thead><tr><td></td><th scope="col">' + short(m.k) + '</th>' + (b ? '<th scope="col">' + short(was.k) + '</th>' : '') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>' +
          '<h4>Lanes</h4><table class="mr-l"><thead class="pt-sr"><tr><th scope="col">Lane</th><th scope="col">Loads</th>' + (rates ? '<th scope="col">Spend</th>' : '') + '</tr></thead><tbody>' + a.lanes.slice(0, LANES).map(function (x) { return lrow(esc(x.k), x.n, x.cents); }).join('') + (more.length ? lrow(many(more.length, 'other lane'), more.reduce(function (s, x) { return s + x.n; }, 0), more.reduce(function (s, x) { return s + x.cents; }, 0)) : '') + '</tbody></table>' +
          '<h4>Trailers</h4><p class="mr-p">' + a.trailers.map(function (x) { return '<span>' + esc(x.k) + ' <b>' + x.n + '</b></span>'; }).join(' ') + '</p>' +
          (a.claims.length ? '<h4>Claims</h4><ul class="mr-c">' + a.claims.slice(0, few).map(function (c) { var po = kit.ref(c.l, 'po')[0]; return '<li>' + esc([c.l.id, po && (/^PO(?![a-z])/i.test(po) ? po : 'PO ' + po), lane(c.l)].filter(Boolean).join(', ')) + '. ' + c.what + (c.state ? ', ' + c.state : '') + '.</li>'; }).join('') + (a.claims.length > few ? '<li>And ' + (a.claims.length - few) + ' more.</li>' : '') + '</ul>' : '') +
          (lost ? '<p class="mr-hold">Not in any month: ' + many(lost, 'delivered load') + ' with no delivery day on file.</p>' : '') +
          '<div class="qs-f"><span><b>Luke Reiter</b>, Engineered Freight Group</span>' + (t ? '<span>' + t[0] + '</span>' : '') + '<span>efg-usa.com</span></div>' + (o.sample ? '<p class="qs-s">Sample. The loads and the rates are made up.</p>' : '') + '</div></div>';
        function lrow(k, n, c) { return '<tr><td>' + k + '</td><td>' + many(n, 'load') + '</td>' + (rates ? '<td>' + money(c) + '</td>' : '') + '</tr>'; }
      }
      function lane(l) { return L.lane(l) || 'Cities not set'; }
      /* The loads behind the counts. A column nobody sent anything for is not in it. On time only when the office answered both for every load: one empty cell would point at the load that is held back. */
      function table(m) {
        var f = function (l) { return l.facts || {}; }, told = m.loads.every(function (l) { var t = f(l).ontime || {}; return typeof t.pickup === 'boolean' && typeof t.delivery === 'boolean'; }), yes = function (v) { return v === true ? 'Yes' : v === false ? 'No' : ''; }, c = [['Load number', function (l) { return l.id; }], ['PO number', function (l) { return kit.ref(l, 'po').join(', '); }], ['From', function (l) { return L.city(l.origin); }], ['To', function (l) { return L.city(l.dest); }], ['Trailer', function (l) { return l.equipment || ''; }], ['Delivered', function (l) { return { day: day(l) }; }],
          ['Picked up on time', function (l) { return yes((f(l).ontime || {}).pickup); }], ['Delivered on time', function (l) { return yes((f(l).ontime || {}).delivery); }], ['Rate', function (l) { return cents(l) ? cents(l) / 100 : ''; }], ['Claim', function (l) { var x = f(l).claim; return x ? [CLAIM[x.kind] || 'Claim', STAND[x.state]].filter(Boolean).join(', ') : ''; }]].filter(function (x) { return (told || !/on time$/.test(x[0])) && m.loads.some(function (l) { return x[1](l) !== ''; }); });
        return { name: name(m.k), cols: c.map(function (x) { return x[0]; }), rows: m.loads.slice().sort(function (x, y) { return day(x) < day(y) ? -1 : 1; }).map(function (l) { return c.map(function (x) { return x[1](l); }); }) };
      }
    });
  }
  root.EFGReport = { show: show, months: months, pure: pure };
})(typeof window === 'object' ? window : this);
