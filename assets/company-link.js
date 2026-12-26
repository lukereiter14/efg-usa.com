// The link behind for-your-freight.html: the key lists, how a link is written and how it is read back.
// Used by the page (window.CompanyLink) and by tools/make-company-link.js (require), so the two cannot drift apart.
// Everything sits after the # of the address. A browser never sends that part to a server. Never move it to the query string.
// Every link is signed with a private key that is kept outside this repository. The page checks the signature with the public key
// in assets/company-key.js, so a link somebody makes up or changes goes to the Industries page, whatever words are in it.
// Keys already in links that were sent must keep working: add keys, do not rename or remove them.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.CompanyLink = make();
})(this, function () {
  'use strict';
  // key: [name, the industry page it stands for]
  var PRODUCTS = {
    steel: ['Steel and metals', 'steel-metals-freight.html'],
    lumber: ['Lumber', 'lumber-freight.html'],
    precast: ['Precast concrete', 'precast-freight.html'],
    brick: ['Brick, block and pavers', 'brick-block-pavers-freight.html'],
    building: ['Building materials', 'building-materials-freight.html'],
    formwork: ['Formwork and scaffold', 'formwork-scaffold-freight.html'],
    pipe: ['Pipe and tube', 'pipe-tube-freight.html'],
    cranemats: ['Crane mats and timber', 'crane-mats-timber-freight.html'],
    machinery: ['Machinery', 'machinery-freight.html'],
    farm: ['Agricultural equipment', 'agricultural-equipment-freight.html'],
    containers: ['Containers and storage units', 'containers-storage-units-freight.html'],
    truckbodies: ['Truck bodies and trailers', 'truck-bodies-trailers-freight.html'],
    conveyors: ['Conveyors and material handling', 'conveyors-material-handling-freight.html'],
    tanks: ['Tanks and vessels', 'tanks-vessels-freight.html'],
    rental: ['Equipment rental', 'equipment-rental-freight.html'],
    hvac: ['HVAC and rooftop units', 'hvac-rooftop-units-freight.html'],
    crushing: ['Aggregates and crushing equipment', 'aggregates-crushing-equipment-freight.html'],
    electrical: ['Transformers and electrical', 'transformers-electrical-freight.html'],
    poles: ['Utility poles and towers', 'utility-poles-towers-freight.html'],
    wind: ['Wind and energy', 'wind-energy-freight.html'],
    solar: ['Solar racking and trackers', 'solar-racking-freight.html'],
    guardrail: ['Guardrail and highway products', 'guardrail-highway-products-freight.html'],
    nursery: ['Nursery stock and landscape', 'nursery-landscape-freight.html'],
    modular: ['Modular buildings', 'modular-buildings-freight.html'],
    boats: ['Boats and marine equipment', 'boats-marine-freight.html'],
    playground: ['Playground and site furnishings', 'playground-site-furnishings-freight.html']
  };
  var TRAILERS = {
    flatbed: ['Flatbed', 'flatbed-freight.html'],
    stepdeck: ['Step deck', 'step-deck-freight.html'],
    conestoga: ['Conestoga', 'conestoga-freight.html'],
    hotshot: ['Hotshot', 'hotshot-freight.html'],
    rgn: ['RGN', 'rgn-freight.html'],
    heavyhaul: ['Heavy haul', 'heavy-haul.html']
  };
  var STATES = {
    AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida',
    GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland',
    MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
    NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
    SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming',
    AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador', NS: 'Nova Scotia', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan'
  };
  // where a lane came from. A lane with neither is never shown.
  var SOURCES = { p: 'From public information', s: 'From your team' };
  var MAX = { products: 2, trailers: 3, lanes: 4, company: 60, city: 40, link: 1200 };

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  // Plain names only: letters, digits and common punctuation, no web address, no phone number. The signature is what keeps
  // other people's words off the page; oddText() below is only the maker's second look at what was typed into the CSV.
  var ABBR = /^(?:[a-z]|inc|co|cos|corp|ltd|mfg|mfrs|mnfg|bros|st|ste|ft|mt|no|jr|sr|dr|intl|int|ind|inds|assoc|dist|div|eng|engr|equip|fab|hwy|mach|natl|prod|prods|sons|sys|tech|gen|amer|am|us|usa|llc|lp|llp|plc|geo|wm|chas|bldg|bldgs|hldg|hldgs|svc|svcs|mtl|mtls|const|constr|stl)$/i;
  var TALK = /^(?:is|are|was|were|am|be|been|you|your|yours|you're|we're|we|our|ours|us|they|them|their|he|she|his|her|my|me|please|click|call|text|email|visit|pay|pays|paid|owe|owes|owed|send|sends|must|should|could|would|will|won't|can't|cannot|has|have|had|does|did|don't|never|stop|avoid|beware|warning|scam|scams|fraud|fraudulent|lawsuit|sued|stole|steals|stealing|bankrupt|liar|liars|lies|cheats|cheated|sucks|hate|hates|worst|broker|brokers|http|https|www|html|script|javascript)$/i;
  var RUDE = /fuck|shit|cunt|bitch|asshole|nigg|faggot/i;

  // '' when the text can go on the page, or a plain reason. kind: 'company' or 'city'
  function badText(t, kind) {
    var city = kind === 'city', what = city ? 'the city' : 'the name';
    if (typeof t !== 'string' || !t) return what + ' is missing';
    if (t.length > MAX[city ? 'city' : 'company']) return what + ' is longer than ' + MAX[city ? 'city' : 'company'] + ' characters';
    if (t.indexOf('@') >= 0) return what + ' has an @ in it';
    if (/[^A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u024F0-9 &'\u2019.,()+\/-]/.test(t)) return what + ' has a character that is not a plain letter, digit or common punctuation';
    if (city && /[&()+]/.test(t)) return 'the city has a sign in it';
    if (!/^[A-Za-z0-9\u00C0-\u024F]/.test(t) || !/[A-Za-z\u00C0-\u024F]/.test(t)) return what + ' has to start with a letter or digit and have a letter in it';
    if (/ {2}|[.,&'\u2019+\/-]{2}/.test(t.replace(/\.,/g, '.'))) return what + ' has doubled spaces or punctuation';
    if (/[A-Za-z0-9\u00C0-\u024F-]{2,}\.[A-Za-z]{2,}/.test(t) || /\.(?:com|net|org|io|co|ly|me|us|ai|biz|info)\b(?!\.)/i.test(t.replace(/\. /g, ' ')) || /\bwww\b|\bdot (?:com|net|org)\b/i.test(t)) return what + ' reads as a web address';
    if (t.replace(/\D/g, '').length >= 7 || /(?:^|\D)1[ .(-]*8(?:00|33|44|55|66|77|88)[ .)-]|(?:^|\D)8(?:00|33|44|55|66|77|88)[.-][A-Za-z0-9]{3}/.test(t)) return what + ' reads as a phone number';
    return '';
  }

  // '' when the text looks like a name, or why it does not. For the maker, not the page.
  function oddText(t, kind) {
    var city = kind === 'city', what = city ? 'the city' : 'the name';
    var words = t.replace(/[()]/g, '').split(' '), loose = (t.match(/-/g) || []).length > 1 ? t.replace(/[()]/g, '').split(/[ -]/) : words, i, w;
    if (RUDE.test(t)) return what + ' has a word that does not belong on the page';
    if (words.length > (city ? 4 : 7)) return what + ' has many words for a name';
    for (i = 0; i < words.length; i++) {
      w = words[i];
      // a period ends an abbreviation or an initial, not a sentence
      if (/\.,?$/.test(w) && !/^(?:[A-Za-z]\.)+,?$/.test(w) && !ABBR.test(w.replace(/[.,]+$/, ''))) return what + ' reads as a sentence';
    }
    for (i = 0; i < loose.length; i++) {
      w = loose[i].replace(/\u2019/g, "'").replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
      if (TALK.test(w) && !/^(?:US|WE|ME|MY|AM|BE|HE)$/.test(w) && !(i === 0 && /^(?:Will|My)$/.test(w))) return what + ' reads as a sentence ("' + w + '")';
    }
    return '';
  }

  function clean(t) { return String(t == null ? '' : t).normalize('NFKC').replace(/\s+/g, ' ').trim(); }

  function enc(t) { return encodeURIComponent(t).replace(/[!'()*]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }).replace(/%20/g, '_'); }
  function dec(t) {
    var out = decodeURIComponent(t.replace(/\+/g, '%2B'));
    if (/%[0-9A-Fa-f]{2}/.test(out)) out = decodeURIComponent(out);   // a mail program encoded it a second time
    return out.replace(/_/g, ' ').normalize('NFC');
  }

  // picks: {company, products:[key], trailers:[key], city, state, lanes:[{from, to, source}], sentBy, sentByOk}. Write only picks that check() passes.
  function write(k) {
    var a = ['n=' + enc(k.company)];
    if (k.sentBy && k.sentByOk) a.push('b=' + enc(k.sentBy), 'y=1');
    if (k.city) a.push('c=' + enc(k.city), 's=' + k.state);
    if (k.lanes && k.lanes.length) a.push('l=' + k.lanes.map(function (x) { return x.from + '-' + x.to + (x.source ? '-' + x.source : ''); }).join('.'));
    if (k.trailers && k.trailers.length) a.push('t=' + k.trailers.join('.'));
    a.push('p=' + k.products.join('.'));
    return '#' + a.join('&');
  }

  function keys(text, table, max) {
    var a = text.split('.'), i;
    if (a.length > max) return null;
    for (i = 0; i < a.length; i++) if (!has(table, a[i]) || a.indexOf(a[i]) !== i) return null;
    return a;
  }

  // Reads a link's # part. Returns the picks, or null for anything empty or wrong: the page then sends the visitor to the Industries page.
  function read(hash) {
    try {
      hash = String(hash || '').replace(/^#/, '');
      if (!hash || hash.length > MAX.link) return null;
      hash = hash.split('?')[0].replace(/[^A-Za-z0-9]+$/, '');      // a tag or a full stop that a mail program added to the end
      var v = {}, parts = hash.split('&'), i, m, lanes, k;
      for (i = 0; i < parts.length; i++) {
        m = /^([knbycsltp])=(.+)$/.exec(parts[i]);
        if (!m) continue;
        if (has(v, m[1])) return null;
        v[m[1]] = m[2];
      }
      if (!v.n || !v.p) return null;
      k = { company: dec(v.n), products: keys(v.p, PRODUCTS, MAX.products), trailers: v.t ? keys(v.t, TRAILERS, MAX.trailers) : [], city: '', state: '', lanes: [], sentBy: '', sentByOk: false, sig: /^[A-Za-z0-9_-]{86}$/.test(v.k || '') ? v.k : '' };
      if (!k.products || !k.trailers || badText(k.company, 'company')) return null;
      if (v.c || v.s) {
        if (!v.c || !has(STATES, v.s)) return null;
        k.city = dec(v.c); k.state = v.s;
        if (badText(k.city, 'city')) return null;
      }
      if (v.l) {
        lanes = v.l.split('.');
        if (lanes.length > MAX.lanes) return null;
        for (i = 0; i < lanes.length; i++) {
          m = /^([A-Z]{2})-([A-Z]{2})(?:-([a-z]))?$/.exec(lanes[i]);
          if (!m || !has(STATES, m[1]) || !has(STATES, m[2])) return null;
          if (m[3] && has(SOURCES, m[3])) k.lanes.push({ from: m[1], to: m[2], source: m[3] });
        }
      }
      if (v.b && v.y === '1') {
        k.sentBy = dec(v.b); k.sentByOk = true;
        if (badText(k.sentBy, 'company')) return null;
      }
      return k;
    } catch (e) { return null; }
  }

  // What is signed is the link written out again from its picks, so what a mail program does to a link does not break it.
  function signedText(k) { return 'efg-fy1' + write(k); }
  function bytes(t) {
    var s = atob(t.replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }
  // Promises true only when these picks carry a signature made with the private half of publicKey
  function signed(k, publicKey) {
    var no = function () { return false; }, how = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
    if (!k || !k.sig || !publicKey) return Promise.resolve(false);
    return new Promise(function (done) { done(crypto.subtle.importKey('spki', bytes(publicKey), how, false, ['verify'])); })
      .then(function (key) { return crypto.subtle.verify(how, key, bytes(k.sig), new TextEncoder().encode(signedText(k))); })
      .then(Boolean, no);
  }

  return { PRODUCTS: PRODUCTS, TRAILERS: TRAILERS, STATES: STATES, SOURCES: SOURCES, MAX: MAX, has: has, clean: clean, badText: badText, oddText: oddText, write: write, read: read, signedText: signedText, signed: signed };
});
