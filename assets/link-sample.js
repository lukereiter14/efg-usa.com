/* The sample portal: the page behind each email, and the pages that are passed on. link-page.js draws them, the same file as on l.html; the answers come from here, a small made-up office that keeps the same words and rules as the real one (docs/api/load-links.md of the office).
 * Everything stays in this tab. No name of a person or a company is in it, and nothing is sent.
 * The address says which page it is: #/l/quote-SAMPLE-Q1, #/l/customer-SAMPLE-2, #/l/plant-SAMPLE-2, #/l/receiver-SAMPLE-3, #/l/payer-SAMPLE-6. So a link that was "made" here can be copied and opened too. */
(function () {
  'use strict';
  /* o: {view, mount(html, title, quiet), loads(), quotes(), docs(load), file(doc) -> Promise<{blob, name}>, on(days, hour) -> a time, day(n) -> a day, say(words) the answer to a quote, gave(quote) its shipment details came, map} */
  window.EFGLinkSample = function (o) {
    var CODE = '123456', L = window.EFGLoad, opened = {}, said = {}, links = {}, n = 0, now = null, name = '', ok = { ok: true };
    var ZONE = 'ET CT DE FL GA MD MA ME NC NH NJ NY OH PA RI SC VA VT WV|MT CO MT NM UT WY ID|PT CA NV OR WA'.split('|').reduce(function (o, t) { t.split(' ').forEach(function (k, i, a) { if (i) o[k] = { ET: 'America/New_York', MT: 'America/Denver', PT: 'America/Los_Angeles' }[a[0]]; }); return o; }, { AZ: 'America/Phoenix', KY: 'America/Kentucky/Louisville', MI: 'America/Detroit' });      // every other state here is on Central time
    var RATE = { 'SAMPLE-3': 'SAMPLE-Q4', 'SAMPLE-6': 'SAMPLE-Q5' };      // the quote a load came from. The others get one made for them
    function no(why) { return { ok: false, why: why }; }
    function copy(x) { return JSON.parse(JSON.stringify(x)); }
    function words(k) { return said[k] = said[k] || []; }
    function parse(k) { var m = /^(quote|customer|plant|receiver|payer|whole)-(SAMPLE-Q?\d+)$/.exec(k); return m ? { who: m[1] === 'quote' ? 'customer' : m[1], quote: m[1] === 'quote' ? m[2] : '', id: m[2] } : null; }
    function end(s, p) { return s ? { date: s.date, from: s.from, to: s.to, how: s.how, zone: ZONE[p.state] || 'America/Chicago' } : null; }
    function quoteOf(l) {
      var q = o.quotes().filter(function (x) { return x.quote === RATE[l.id]; })[0]; if (q) return copy(q);
      return { quote: 'SAMPLE-Q' + (40 + +l.id.slice(7)), version: 1, stands: 'won', load: l.id, made_on: o.day(-3), pickup: L.city(l.origin), delivery: L.city(l.dest), pickup_on: l.facts.pickup.date, delivery_on: l.facts.delivery.date, trailer: l.equipment, freight: l.commodity, pieces: l.pieces, weight_lb: l.weightLb, total_cents: 222200, valid_until: o.day(1), said: { said: 'yes', version: 1, at: o.on(-2, '10:14'), state: 'taken' }, standard_day: true };
    }
    function papers(l, payer) {
      var a = o.docs(l).filter(function (d) { return !payer || d.type !== 'securement_photo'; }).map(function (d) { return { paper: d.id, kind: d.type, date: d.date, taken: d.taken }; });
      if (l.id === 'SAMPLE-6') a.push({ paper: 'invoice', kind: 'invoice', date: o.day(-1) }); return a;
    }
    function page(k) {
      var w = parse(k), l = w && o.loads().filter(function (x) { return x.id === w.id; })[0], q, f, p, x; if (!w || said[k] === 'off') return null;
      if (w.quote) {      // the quote opens as it is: nobody needs a code to read a rate and to say yes
        q = o.quotes().filter(function (y) { return y.quote === w.quote; })[0]; if (!q) return null; q = window.EFGQuotes.settle([copy(q)], o.quotes())[0];
        return { who: 'customer', stage: 'quote', as_of: new Date().toISOString(), open: false, code: false, typed: false, code_on: true, trailer: q.trailer, from: town(q.pickup), to: town(q.delivery), pickup: { date: q.pickup_on }, delivery: { date: q.delivery_on }, quote: q, may_answer: q.stands === 'open' && !q.said && !q.pair_taken, may_send_on: false, pays: true, links: [], said: copy(words(k)) };
      }
      if (!l) return null; f = l.facts; x = f.steps.filter(function (s) { return s.key === 'delivered' && s.done; })[0];
      p = { who: w.who, stage: L.stage(f.milestone), as_of: f.as_of, open: /^(plant|receiver|whole)$/.test(w.who) || !!opened[k], code: false, typed: false, code_on: true, sent_to: w.who === 'payer' ? 'a***@example.com' : 's***@example.com', trailer: l.equipment, said: copy(words(k)) }; if (!p.open) p.code = true;
      if (w.who !== 'receiver') { p.from = l.origin; p.pickup = end(f.pickup, l.origin); } if (w.who !== 'plant') { p.to = l.dest; p.delivery = end(f.delivery, l.dest); p.eta = f.eta; }
      if (!p.open) { p.said = []; return p; } p.number = l.id; if (w.who !== 'receiver') p.refs = l.refs;
      if (/^(plant|customer|whole)$/.test(w.who)) { p.pickup_no = 'SAMPLE-PU-' + l.id.slice(7); p.pickup_at = { street: '100 Sample Street', zip: '' }; }
      if (w.who === 'plant') { p.truck = f.carrier ? { carrier: f.carrier.name, usdot: f.carrier.usdot, driver: null, number: f.driver && f.driver.truck } : null; p.ready = { freight: l.commodity, pieces: l.pieces, weight_lb: l.weightLb, tarp: 'No tarps', papers: ['Bill of lading', 'Packing list'] }; return p; }
      if (w.who === 'receiver') { p.freight = l.commodity; p.pieces = l.pieces; p.weight_lb = l.weightLb; p.time_ok = p.said.some(function (s) { return s.what === 'time_ok'; }); return p; }
      if (w.who === 'whole') { p.freight = l.commodity; p.pieces = l.pieces; p.weight_lb = l.weightLb; p.delivery_at = { street: '200 Sample Avenue', zip: '' }; p.papers = papers(l, false).filter(function (d) { return d.kind !== 'invoice'; }); p.facts = copy(f); p.facts.history = copy(l.history || []); if (p.facts.driver) delete p.facts.driver.phone; return p; }
      q = quoteOf(l); p.rate_cents = q.total_cents; p.papers = papers(l, w.who === 'payer'); p.invoice = l.id === 'SAMPLE-6' ? { on: o.day(-1), number: 'SAMPLE-INV-6' } : null; p.pays = true;
      if (w.who === 'payer') { p.delivered_at = x && x.at; return p; }
      p.freight = l.commodity; p.pieces = l.pieces; p.weight_lb = l.weightLb; p.delivery_at = { street: '200 Sample Avenue', zip: '' }; p.quote = q; p.may_answer = false; p.may_send_on = true; p.may_send_whole = true; p.links = copy(links[l.id] || []);
      p.facts = copy(f); p.facts.history = copy(l.history || []);
      p.said = p.said.concat(copy(words('receiver-' + l.id)).filter(function (s) { return /^time_/.test(s.what); }).map(function (s) { delete s.words; delete s.name; return s; })); return p;
    }
    function town(t) { var m = /^(.*), ([A-Z]{2})$/.exec(t || ''); return m ? { city: m[1], state: m[2] } : null; }
    function ask(w) {      // the answers of the real door, for what can happen here
      var k = name, me = parse(k), p = page(k), r = null; if (!p) return no('closed');
      if (!w.do) return { ok: true, page: p }; if (w.do === 'press' || w.do === 'photo') { if (w.do === 'photo') words(k).forEach(function (x) { if (x.id === w.word) x.files++; }); return ok; }
      if (w.do === 'code') return ok; if (w.do === 'open') { if (w.code !== CODE) return { ok: false, why: 'code', left: 4 }; opened[k] = true; return { ok: true, open: 'sample', until: new Date(Date.now() + 14 * 864e5).toISOString() }; }
      if (w.do === 'answer') return o.say({ quote: me.quote, version: w.version, said: w.said, reason: w.reason, note: w.note });
      if (w.do === 'say') { if (!w.words && !/^time_/.test(w.what)) return no('words'); r = { id: 'w' + (++n), who: p.who, what: w.what, name: w.name || null, words: w.words || null, wanted_on: w.on || null, wanted_from: w.from || null, wanted_to: w.to || null, files: 0, at: new Date().toISOString(), answer: null }; words(k).unshift(r); if (me.quote && /^Shipment details for /.test(w.words || '')) o.gave(me.quote); return { ok: true, word: r.id }; }
      if (w.do === 'send_on') { r = w.to + '-' + me.id; if (said[r] === 'off') said[r] = []; links[me.id] = (links[me.id] || []).filter(function (x) { return x.who !== w.to; }); links[me.id].unshift({ id: r, who: w.to, to: w.email || null, by: 'customer', made_at: new Date().toISOString(), opened: null }); return { ok: true, to: w.to, url: location.href.replace(/#.*$/, '') + '#/l/' + r }; }
      if (w.do === 'off') { links[me.id] = (links[me.id] || []).filter(function (x) { return x.id !== w.id; }); said[w.id] = 'off'; delete opened[w.id]; return ok; }
      return no('shape');
    }
    function paper(id) { var l = o.loads().filter(function (x) { return x.id === parse(name).id; })[0], d = o.docs(l).filter(function (x) { return x.id === id; })[0] || { id: 'invoice', name: 'Invoice', type: 'invoice', load: l }; return o.file(d); }
    var frame = window.EFGLink.make({ view: o.view, mount: o.mount, sample: true, hint: CODE, map: o.map, all: '#/loads', ask: function (w) { return Promise.resolve(ask(w)); }, paper: paper, need: function () { return Promise.resolve(); }, keep: function () { /* opened[] holds it */ }, drop: function () { delete opened[name]; } });
    return {
      show: function (k) { name = k; now = k; frame.open(); }, leave: function () { if (now) { now = null; frame.forget(); } },
      /* "Send this on" under a load of the signed-in sample: the same links */
      source: function (l) { var k = 'customer-' + l.id; function as(w) { var was = name, r; name = k; r = ask(w); name = was; return Promise.resolve(r); }
        return { read: function () { return Promise.resolve({ on: true, whole: true, links: copy(links[l.id] || []), said: copy(words('receiver-' + l.id)) }); }, send: function (w) { w.do = 'send_on'; return as(w); }, off: function (id) { return as({ do: 'off', id: id }); } }; }
    };
  };
})();
