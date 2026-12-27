/* The whole load on one sheet to print or to pass on: numbers, stops, freight, truck, papers on file and who to contact. Plain JavaScript, no libraries.
 *
 * window.EFGSheet.html(l, docs, o) -> the sheet.  l: a load as load-page.js has it, with facts.  docs: its papers, or null when we could not get them.
 *   o: {logo: html, tel: {n, h} or null, sample, quiet: a copy that is passed on, so without the driver's phone}
 * papers-prints.js draws it in the portal and the sample, link-page.js behind an emailed link. It asks nobody for anything.
 *
 * RULES IT KEEPS
 *   The same facts as the page of the load, through the same rules (load-show.js). What the office does not send has no row. No rate, no miles.
 *   What EFG shared as late or wrong stands under the top, always, also without a new time.
 *   It is ink on white and holds without any color: nothing on it is told by color alone.
 */
(function () {
  'use strict';
  function trim(x) { return String(x == null ? '' : x).replace(/^\s+|\s+$/g, ''); }
  var PAPER = { signed_quote: 'Signed quote', bol: 'Bill of lading (BOL)', pod: 'Proof of delivery (POD)', invoice: 'Invoice', ratecon: 'Rate confirmation', securement_photo: 'Photo' };
  function html(l, docs, o) {
    var L = window.EFGLoad, S = window.EFGShow, esc = L.esc, city = L.city, f = l.facts || {}, fr = f.freight || {}, st = S.stops(l), t = S.truck(l), r = window.EFGTrack.road(l), k = L.stage(f.milestone), plan = {}, w = S.where(l, r), due = r.over || r.dead ? '' : S.expected(l, r), on = L.freight(l), commas = L.commas;
    function row(a, b) { return b ? '<div><dt>' + a + '</dt><dd>' + b + '</dd></div>' : ''; }
    function sec(h, b, c) { return b ? '<section' + (c ? ' class="' + c + '"' : '') + '><h4>' + h + '</h4>' + b + '</section>' : ''; }
    function dl(b) { return b ? '<dl>' + b + '</dl>' : ''; }
    function ref(kind) { return esc(L.refsOf(l.refs).filter(function (x) { return x.kind === kind; }).map(function (x) { return trim(x.value); }).join(', ')); }
    if (f.late) L.plan(f).forEach(function (x) { plan[x[0]] = x[1]; });
    var wide = S.wide(l), seen = r.here || r.there || w[2];
    var now = '<dl class="sh-now">' + row('Stage', esc(L.stageName(k))) + (seen ? row('Where it is', esc(w[0]) + (w[1] ? '<small>' + esc(w[1]) + '</small>' : '')) : '') + (due ? row(f.late ? 'Now expected' : 'Expected arrival', esc(due) + (plan['Was due'] ? '<small>Was due ' + esc(plan['Was due']) + '</small>' : '')) : '') + '</dl>' +
      S.wrong(l, r).map(function (a) { return '<div class="sh-bad"><p><b>' + esc(a.head) + '</b><small>' + esc(a.src) + '</small></p>' + dl(a.rows.map(function (x) { return row(x[0], esc(x[1])); }).join('')) + '</div>'; }).join('');
    var numbers = dl(row('PO number', ref('po')) + row('BOL number', ref('bol')) + row('Pickup number', esc(trim(l.pickup_no))) + row('Serial', ref('serial')) + row('Container', ref('container')) + row('Marks', ref('mark')));
    var freight = dl(row('Commodity', esc(on.what)) + row('Pieces', on.n ? commas(on.n) : '') + row('Weight', on.w ? commas(on.w) + ' lb' : '') + row('Trailer', esc(trim(l.equipment))) + row('Tarps', esc(trim(fr.tarp))) + wide.map(function (x) { return row(x[0], esc(x[1])); }).join(''));
    var truck = dl(row('Carrier', t.carrier && esc(t.carrier) + S.under(t)) + row('Truck number', esc(t.number || '')) + row('Trailer number', esc(t.trailer || '')) + row('Driver', esc(t.driver || '')) + (o.quiet ? '' : row('Driver phone', t.phone || '')));
    var table = !st.length ? '' : '<table class="sh-stops"><thead><tr><th scope="col">Stop</th><th scope="col">Planned</th><th scope="col">Arrived</th><th scope="col">Finished</th></tr></thead><tbody>' + st.map(function (s) {
      var at = [s.site, s.street].filter(Boolean).join(', ');
      return '<tr><td><b>' + s.n + '. ' + (s.kind === 'pickup' ? 'Pickup' : 'Delivery') + ', ' + esc(city(s)) + '</b>' + (at ? '<span>' + esc(at) + '</span>' : '') + (s.load ? '<span>' + esc(s.load) + '</span>' : '') + (s.say ? '<span>EFG: ' + esc(s.say) + '</span>' : '') + '</td><td data-l="Planned">' + esc(s.plan || 'No day yet') + (s.plan && s.how === 'Appointment' ? '<span>Appointment</span>' : '') + (due && s.last && s.kind === 'delivery' && !s.came && !s.done ? '<span class="sh-ex">' + (f.late ? 'Now expected ' : 'Expected ') + esc(due) + '</span>' : '') +
        '</td><td data-l="Arrived">' + esc(S.told(s.came, 'Yes')) + '</td><td data-l="Finished">' + (s.done ? esc(S.told(s.done, 'Yes')) + '<span>' + (s.kind === 'pickup' ? 'Loaded' : 'Unloaded') + '</span>' : '') + '</td></tr>';
    }).join('') + '</tbody></table>';
    var list = (docs || []).map(function (d) { var x = (PAPER[d.type] || 'Paper') + (d.taken ? ', at the ' + d.taken : ''); return [x, d.date && !isNaN(Date.parse(d.date)) ? L.fdate(L.dayIso(d.date)) : '']; });
    var papers = docs && docs.lost ? '' : list.length ? '<ul>' + list.map(function (x) { return '<li>' + esc(x[0]) + (x[1] ? '<span>' + esc(x[1]) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '<p>None yet.</p>';
    var who = '<p><b>Luke Reiter</b>, Engineered Freight Group</p><p>' + [o.tel ? esc(o.tel.n) : '', 'luke.reiter@efg-usa.com'].filter(Boolean).join('<br>') + '</p>';
    return '<div class="pp-sheet sh"' + (st.length > 4 ? ' data-many' : '') + '><div class="sh-top"><div class="pp-top">' + o.logo + '<div><h3>Load sheet</h3></div></div>' +
      '<div class="sh-h"><p class="pp-no1"><span>Load number</span><b>' + esc(l.id) + '</b></p><p class="sh-lane">' + esc(city(l.origin) || 'Pickup not set yet') + ' to ' + esc(city(l.dest) || 'delivery not set yet') + '</p></div></div><div class="sh-body">' + now +
      sec('Stops', table) + '<div class="sh-two">' + '<div>' + sec('Numbers', numbers, 'sh-num') + sec('Truck', truck, 'sh-truck') + '</div><div>' + sec('Freight', freight, 'sh-fr') + sec('Papers on file', papers, 'sh-pap') + sec('Contact', who, 'sh-who') + '</div></div>' +
      '<p class="pp-foot">Load ' + esc(l.id) + '. ' + (f.as_of ? 'As of ' + esc(L.at(f.as_of)) + '.' : '') + ' Printed ' + esc(L.at(new Date().toISOString())) + '.' + (o.sample ? ' <b>Sample, not a real load.</b>' : '') + '</p></div></div>';
  }
  window.EFGSheet = { html: html };
})();
