/* Reads a pasted email, a load sheet or one typed line for the quote request. Plain code, no server, nothing leaves the page.
 *
 * THE RULE   A wrong fill is worse than an empty box. Only what the text says plainly is given back: a pickup and a delivery that are the only two places in it, a day with a word for it, a weight that is the whole weight. Two answers to one question give none.
 *            More than one load or stop: the cities and what hangs on them stay empty (more). The text itself always goes with the request, so nothing is lost.
 * read(text, {today, map, stops}) -> {pickup, delivery: {city, state, zip, which}, trailers, day, dayTo, byFrom, by, weight, pieces, commodity, tarps, po, loading, dock, length_ft, width_ft, height_ft, places, more, today, clash}
 * day to dayTo: earliest and latest pickup. byFrom to by: earliest and latest delivery. loading, dock: how it loads and the dock hours, in his words. places: how many towns stand in it.
 * rate: the day he needs the rate by, as one of the choices of that box: ASAP, Today, Tomorrow, This week, No rush.
 * broke: one part of the reader failed on this text. The other parts still give what they read, and the page says it.
 * today: it asks for a pickup today. clash: the days in it do not go together, so none is given.
 * One line goes through read() of quote-more.js first: that one also knows "Gary to Tulsa, flatbed, Friday". tools/test-one-form.js holds the emails both are tried on.
 */
(function (root) {
  'use strict';
  var node = typeof module === 'object' && module.exports, More = node ? require('./quote-more.js') : null, Stops = node ? require('./stops.js') : null;
  function M() { return More || root.EFGMore; }
  function S() { return Stops || root.EFGStops; }
  var MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?', WEEKDAY = '(?:mon|tue|tues|wed|wednes|thu|thur|thurs|fri|sat|satur|sun)(?:day)?\\.?,? +';
  var MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec', EMPTY = /^(?:tbd|tba|n\/?a|none|see (?:attached|below)|attached|unknown|pending|\?+|-+|\.+)?$/i;

  /* ================================================================ which part of an email is the request */
  function plain(t) {
    return String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ').replace(/[\u200b-\u200d\ufeff]/g, '').replace(/[\u2018\u2019\u2032\u00b4]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').replace(/''/g, '"').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/[\u2192\u21d2]|[-=]+>/g, ' to ').replace(/(, ?[A-Z]{2}(?: \d{5})?) ?> ?(?=[A-Z])/g, '$1 to ').replace(/\u00d7/g, 'x').replace(/^[ \t]*[\u2022\u25cf\u25aa*\u00b7-][ \t]+/gm, '');
  }
  var HEADER = /^\s*\*?(from|to|cc|bcc|sent|date|subject|reply-to|importance|attachments?)\*?\s*:/i, SPLIT = /^\s*(?:-{2,} ?(?:original|forwarded) message ?-{2,}|-+ ?forwarded by .*|_{8,}|begin forwarded message:?|on .{6,160} wrote:)\s*$/i;
  /* The pieces of a mail thread, the newest first. A block of From, Sent, To, Subject starts an older one. Its subject stays as a line of text, the rest of the block goes. */
  function threads(t) {
    var L = t.replace(/^(on [^\n]{4,120})\n([^\n]{0,80}wrote:)$/gim, '$1 $2').split('\n'), out = [[]], i, j, keys, mail, cut = false;
    for (i = 0; i < L.length; i++) {
      var s = L[i].replace(/^(?:\s*>)+ ?/, ''), quoted = s !== L[i];
      if (SPLIT.test(s)) { if (out[out.length - 1].length) out.push([]); cut = false; continue; }
      if (HEADER.test(s)) {
        for (j = i, keys = 0, mail = false; j < L.length && HEADER.test(L[j].replace(/^(?:\s*>)+ ?/, '')); j++) { keys++; if (/@|^\s*>*\s*\*?(sent|subject|cc)\b/i.test(L[j])) mail = true; }
        if (mail) {
          if (keys > 1 && out[out.length - 1].some(function (x) { return x.trim(); })) out.push([]); cut = false;
          for (; i < j; i++) { s = L[i].replace(/^(?:\s*>)+ ?/, ''); if (/^\s*\*?subject/i.test(s)) out[out.length - 1].push(s.replace(/^[^:]*:\s*/, '').replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/i, '')); } i--; continue;
        }
      }
      if (quoted && !out[out.length - 1].quoted) { if (out[out.length - 1].some(function (x) { return x.trim(); })) out.push([]); out[out.length - 1].quoted = true; cut = false; }
      if (/^\s*-- ?$/.test(s) || /^\s*(?:thanks|thank you|many thanks|thx|tks|regards|(?:best|kind|warm) regards|best|sincerely|cheers|respectfully|sent from my|get outlook)\b[^\n]{0,40}$/i.test(s) && !/\d{3}|\bto\b|:/.test(s)) { cut = true; continue; }      // the signature: a name, an address, a phone, and none of it is the load
      if (!cut) out[out.length - 1].push(s);
    }
    return out.map(function (a) { return a.join('\n').trim(); }).filter(Boolean);
  }
  var STOP = /\b(?:cancel(?:l?ed)?|disregard|ignore (?:the|my|this)|no longer|on hold|already (?:covered|moved|booked|shipped)|instead(?: of)?|correction|scratch that|not going to ship)\b/i;
  var SIGNAL = /\d{4,}|\d\/\d|\b(?:flat ?bed|step ?deck|drop ?deck|conestoga|low ?boy|rgn|hot ?shot|lbs?|pounds|tarps?)\b|[a-z], ?[A-Z]{2}\b/;
  function wanted(t) {      // the newest part that speaks of a load. A newer one that takes something back: then nothing is sure
    var a = threads(t), i; for (i = 0; i < a.length; i++) { if (STOP.test(a[i])) return ''; if (SIGNAL.test(a[i]) || SIGNAL.test(a[i].toLowerCase())) return a[i]; } return a[0] || '';
  }

  /* ================================================================ lines with a label: "Pickup: Gary, IN" */
  var LABEL = [
    ['skip', '(?:bill(?:ing)?(?: to)?|remit(?: to)?|invoice(?: to)?|sold to|third party|notify(?: party)?|carrier|contact|phone|tel|email|e-mail|fax|attn|attention|website|company|customer|account|requested by|quote (?:due|by|needed(?: by)?)|rate (?:needed|due)(?: by)?|(?:bids?|rfqs?|rfps?|rates?|pricing|prices?|proposals?|responses?|po|payments?|invoices?|quotes?) (?:is |are )?due(?: (?:by|on|date))?|terms|value|insurance|special instructions|hours)'],
    ['dayTo', '(?:latest|last) (?:pick ?-?up|ready|ship(?:ping)?|load(?:ing)?)(?: ?(?:date|day))?|(?:must )?(?:pick ?-?up|ship|load) (?:by|no later than)'],
    ['byFrom', '(?:earliest|first) (?:deliver(?:y)?|del|drop|arrival|unload(?:ing)?|receiving)(?: ?(?:date|day))?|(?:deliver(?:y)?) (?:no earlier than|not before)'],
    ['day', '(?:earliest|first) (?:pick ?-?up|ready|ship(?:ping)?|load(?:ing)?)(?: ?(?:date|day))?|(?:pick ?-?up|p\\/?u|ready|load(?:ing)?|ship(?:ping)?|available|origin)(?: to load| to ship)? ?(?:dates?|day|on)(?:\\/time)?|ready(?: to (?:load|ship))?|available'],
    ['by', '(?:latest|last) (?:deliver(?:y)?|del|drop|arrival|unload(?:ing)?|receiving)(?: ?(?:date|day))?|(?:deliver(?:y)?|del|drop|due|arrival|unload(?:ing)?|destination|needed|receiving) ?(?:dates?|day)(?:\\/time)?|deliver by|delivery by|due|must deliver(?: by)?|need(?:ed)? by|rdd'],
    ['po', '(?:p\\.?o\\.?|purchase order)(?: ?(?:#|no\\.?|num(?:ber)?))?'],
    ['ozip', '(?:origin|pick ?-?up|ship(?:per)?|from) (?:zip|postal)(?: code)?'], ['dzip', '(?:dest(?:ination)?|deliver(?:y)?|consignee|to) (?:zip|postal)(?: code)?'],
    ['ost', '(?:origin|pick ?-?up|ship(?:per)?|from) (?:state|st)'], ['dst', '(?:dest(?:ination)?|deliver(?:y)?|consignee|to) (?:state|st)'],
    ['from', '(?:pick ?-?up|p\\/?u|origin|ship(?:ping)? from|shipper|from|loads? (?:at|in|from)|loading|collect(?:ion)?)(?: ?(?:location|address|city(?:,? ?(?:&|and|\\/)? ?st(?:ate)?)?|site|point|from|at|in|place|facility))?(?: ?#? ?[1-9])?'],
    ['to', '(?:deliver(?:y|ing)?|del|drop(?: ?-?off)?|dest(?:ination)?|ship to|consignee|receiver|to|unloads? (?:at|in)|unloading)(?: ?(?:location|address|city(?:,? ?(?:&|and|\\/)? ?st(?:ate)?)?|site|point|to|at|in|place|facility))?(?: ?#? ?[1-9])?'],
    ['weight', '(?:total |gross |approx(?:imate|\\.)? |est(?:imated|\\.)? |load |shipping )*(?:weight|wt)\\.?(?: ?\\(?(?:in )?(?:lbs?|pounds)\\)?)?|lbs|pounds'],
    ['dims', '(?:overall |load |piece |largest |approx(?:imate|\\.)? )*(?:dims?|dimensions?|sizes?|measurements|l ?x ?w ?x ?h)(?: ?\\(?(?:in )?(?:ft|feet|in|inches|l ?x ?w ?x ?h)\\)?)*'],
    ['length', '(?:overall |longest |total )?length|longest(?: piece)?'], ['width', '(?:overall )?width|widest(?: piece)?'], ['height', '(?:overall )?height|tallest(?: piece)?'],
    ['pieces', '(?:# ?(?:of )?|no\\.? (?:of )?|number of |total |piece )*(?:pieces|pcs|piece count|qty|quantity|count)'],
    ['trailer', '(?:trailer|equipment|equip|truck)(?: ?(?:type|needed|required|requested|req))?'],
    ['tarps', 'tarp(?:s|ed|ing)?(?: ?(?:required|needed|req|type))?|type of tarps?'],
    ['commodity', '(?:commodity|product|freight|cargo|material|description|item)s?(?: description| type)?|what(?: is it)?']
  ];
  var WHOLE = LABEL.map(function (l) { return new RegExp('^(?:' + l[1] + ')$', 'i'); }), ANYLABEL = '(?:' + LABEL.map(function (l) { return l[1]; }).join('|') + ')';
  var ATSTART = new RegExp('^\\s*[*_#]*(' + ANYLABEL + ')[*_]*\\s*(?::|=|\\s-\\s|\\t|\\|)[*_]*\\s*(.*)$', 'i'), INSIDE = new RegExp('([^\\n:])(?:[ ,;|\\t]+)(?=[*_]*(?:' + ANYLABEL + ')[*_]*\\s*[:=](?!\\d\\d))', 'gi'), ALONE = new RegExp('^\\s*[*_#]*(' + ANYLABEL + ')[*_]*\\s*[:.]?\\s*$', 'i');
  /* "Tarps (yes or no): no", the way our own list is written: the words in brackets are no answer. A bracket at a number can be its unit, so it stays. "Freight (what it is, how many pieces): steel beams, 12" is two answers. */
  var HINT = new RegExp('^([ \\t]*' + ANYLABEL + ')[ \\t]*\\(([^()\\n]*)\\)[ \\t]*:(.*)$', 'gim'), OTHERLABEL = /^[A-Z][\w \/]{1,30}(?:\([^()]*\))?\s*:/;
  var NOLABEL = /(?:^|[.,;!] *)(?:please |we )*(?:no|do not|don'?t|can'?t|can ?not|won'?t)$/i;      // "No pickup: 1/5" is one thought. "Tarps: no Pickup: 1/5" is two
  function kindOf(word) { var w = word.trim().replace(/\s+/g, ' '); for (var i = 0; i < WHOLE.length; i++) if (WHOLE[i].test(w)) return LABEL[i][0]; return ''; }
  /* [{k, v, rest}]: rest are the lines under it up to the next label or an empty line (an address). free: every line that belongs to no label. */
  function labels(t) {
    t = t.replace(HINT, function (all_, name, hint, v) {
      var k = kindOf(name), m; if (!k || /^(weight|dims|length|width|height|pieces)$/.test(k)) return all_; if (k === 'commodity' && /how many/i.test(hint)) { if ((m = /^ *(\d{1,3}) ([a-z].*)$/i.exec(v))) m = [0, m[2], m[1]]; else m = /^(.*[a-z)]),? +(\d{1,3})(?: ?(?:pcs?|pieces?))?\.?$/i.exec(v); }
      return name + ':' + (m ? m[1] + '\nPieces: ' + m[2] : v);
    });
    var out = [], free = [], cur = null, L = t.replace(INSIDE, function (all_, c, at) { if (/ $/.test(all_) && NOLABEL.test(t.slice(0, at + 1).split('\n').pop())) return all_; var pre = (t.slice(0, at + 1).split('\n').pop().match(/[A-Za-z\/#.-]+(?: [A-Za-z\/#.-]+)?$/) || [''])[0], next = t.slice(at + all_.length).split(/[:=]/)[0], p = pre.split(' '); return kindOf(pre + ' ' + next) || kindOf(p[p.length - 1] + ' ' + next) ? all_ : c + '\n'; }).split('\n');
    L.forEach(function (s, i) {
      var m = ATSTART.exec(s), a = !m && ALONE.exec(s), k;
      if (m && (k = kindOf(m[1]))) { cur = { k: k, v: m[2].trim(), rest: [], name: m[1] }; out.push(cur); return; }
      if (a && (k = kindOf(a[1])) && /\S/.test(L[i + 1] || '') && (/:\s*$/.test(s) || /^(from|to|skip)$/.test(k) && !/^(from|to)$/i.test(a[1]))) { cur = { k: k, v: '', rest: [] }; out.push(cur); return; }
      if (!/\S/.test(s)) { if (cur && (cur.v || cur.rest.length)) cur = null; free.push(''); return; }
      if (cur && /^(from|to|skip)$/.test(cur.k) && cur.rest.length < 5) { cur.rest.push(s.trim()); return; }
      if (cur && !cur.v && !cur.rest.length && !OTHERLABEL.test(s)) { cur.v = s.trim(); cur.below = true; return; }
      cur = null; free.push(s.trim());
    });
    out.free = free.join('\n'); return out;
  }
  /* A table: a row of column names with rows of values under it. One row reads like labels. More rows are more loads. */
  function table(t) {
    var L = t.split('\n').map(function (s) { return s.trim(); }), i, h, sep, rows, j, c, out;
    function cells(s, by) { var a = [], cur = '', q = false, n; if (by !== ',') return s.split(by).map(clean); for (n = 0; n < s.length; n++) { if (s[n] === '"') q = !q; else if (s[n] === ',' && !q) { a.push(cur); cur = ''; } else cur += s[n]; } a.push(cur); return a.map(clean); }
    function clean(x) { return x.replace(/^[\s"|]+|[\s"|]+$/g, ''); }
    for (i = 0; i < L.length - 1; i++) for (j = 0; j < 4; j++) {
      sep = ['\t', '|', ',', / {2,}/][j]; h = cells(L[i].replace(/^\||\|$/g, ''), sep); c = h.map(kindOf); if (h.length < 3 || c.filter(Boolean).length < 3 || c.filter(Boolean).length < h.length - 2) continue;
      rows = []; for (var k = i + 1; k < L.length; k++) { if (/^[\s|:+-]*$/.test(L[k])) { if (rows.length && !L[k]) break; continue; } var r = cells(L[k].replace(/^\||\|$/g, ''), sep); if (r.length < h.length - 1 || r.filter(Boolean).length < 2) break; rows.push(r); }
      if (!rows.length) continue; if (rows.length > 1) return { more: true };
      out = c.map(function (key, n) { return key && { k: key, v: rows[0][n] || '', rest: [], head: h[n] }; }).filter(Boolean); out.free = L.slice(0, i).concat(L.slice(k)).join('\n'); return { list: out };
    }
    return null;
  }

  /* ================================================================ towns */
  var STATE = null;
  function states() {      // every way to write a state, the long names first
    if (STATE) return STATE; var names = 'alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|west virginia|virginia|washington|wisconsin|wyoming|ontario|quebec|manitoba|saskatchewan|alberta|british columbia';
    STATE = new RegExp("([A-Za-z][A-Za-z.' -]{1,40}?)(,\\s*|\\s+)(" + names + "|[A-Za-z]\\.?[A-Za-z])\\b\\.?(?:[, ]+(\\d{5})(?:-\\d{4})?\\b|[, ]+([A-Za-z]\\d[A-Za-z] ?\\d[A-Za-z]\\d)\\b)?", 'gi'); return STATE;
  }
  var CODE = {}; 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC AB BC MB NB NL NS ON PE QC SK'.split(' ').forEach(function (c, i) { CODE[c] = i > 50 ? 'CA' : 'US'; });
  /* Every "City, ST" of a text that is a town on our map, or that has a ZIP code of that state: [{city, state, zip, a, b}]. a and b: where it stands. */
  function towns(t, map) {
    var out = [], re = states(), m, w, i, st, city, code, x, zip; re.lastIndex = 0; if (!map) return out;
    while ((m = re.exec(t))) {
      code = m[3].replace(/\./g, ''); x = code.length === 2 ? code.toUpperCase() : (S().place('X, ' + code).state || ''); zip = m[4] || (m[5] || '').toUpperCase();
      w = m[1].replace(/^.*[\n\t]/, '').split(' '); st = '';
      if (CODE[x] && (code.length > 2 || code === code.toUpperCase() || /,/.test(m[2]) && code !== 'to')) for (i = Math.max(0, w.length - 4); i < w.length && !st; i++) {
        city = w.slice(i).join(' ').replace(/^[ .'-]+|[ ,-]+$/g, ''); if (!city || !/^[A-Za-z]/.test(city)) continue;
        if (M().statesOf(map, city).indexOf(x) >= 0 && (!/^(in|or|me|hi|ok|oh)$/.test(code) || zip || /,/.test(m[2]))) st = x;
      }
      if (!st && CODE[x] && zip && (CODE[x] === 'CA' || M().zipIn(zip, [x])) && /^[A-Z]/.test(m[1].trim())) { city = m[1].replace(/^.*[,\n\t]/, '').trim(); if (/^[A-Z][A-Za-z.' -]+$/.test(city) && city.split(' ').length < 4 && !/\b(st|street|rd|road|ave|avenue|dr|drive|blvd|hwy|highway|ln|lane|way|pkwy|suite|unit)\b/i.test(city)) st = x; }
      /* A place our map does not have, with its state spelled out behind a comma: "Smallville, Kansas". It is written like a name, and none of its words is a firm, a street or a word of the request. */
      if (!st && CODE[x] && code.length > 2 && /,/.test(m[2]) && (city = /(?:^|[^A-Za-z.'-])([A-Z][a-z][A-Za-z.'-]*(?: [A-Z][A-Za-z.'-]*){0,2})$/.exec(m[1])) && (city = city[1].replace(NOTNAME, '')) && /^[A-Z][a-z]/.test(city) && !NOPLACE.test(city)) { st = x; w = m[1].split(' '); i = w.length - city.split(' ').length + 1; }
      if (!st) { re.lastIndex = m.index + Math.max(1, m[1].length); continue; }      // "to Tulsa, OK": try again from the next word
      if (zip && CODE[x] === 'US' && !M().zipIn(zip, [x])) { out.odd = true; }
      if (/^[a-z ]+$/.test(city) || city === city.toUpperCase()) city = city.toLowerCase().replace(/(^|[\s-])([a-z])/g, function (a, p, c) { return p + c.toUpperCase(); });
      out.push({ city: city, state: x, zip: zip && (CODE[x] === 'CA' || M().zipIn(zip, [x])) ? zip : '', a: m.index + m[1].length - w.slice(i - 1).join(' ').length, b: re.lastIndex });
    }
    return out;
  }
  var NOTNAME = /^(?:(?:Pick(?:ing)?|Up|Pickup|From|To|Deliver(?:y|ing)?|Drop|Load(?:s|ing)?|Unload(?:ing)?|Ship(?:s|ping)?|Origin|Destination|In|At|Near|Need|Going|The|Our|And|Then|Flatbed|Conestoga|RGN|Hotshot)(?: |$))+/,
    NOPLACE = /\b(?:steel|inc|llc|co|corp|company|supply|metals?|industries|manufacturing|mfg|fabricat\w*|construction|logistics|transport\w*|trucking|freight|services?|group|plant|yard|warehouse|site|dock|street|st|road|rd|avenue|ave|drive|dr|blvd|highway|hwy|lane|ln|way|suite|unit|building|thanks|regards|hi|hello|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today|tomorrow)\b\.?/i;
  function id(p) { return p.city.toLowerCase().replace(/^saint /, 'st ').replace(/[^a-z]/g, '') + p.state; }
  /* What a town is, by the words before it: P a pickup, D a delivery, '' we do not know. */
  var ROLE = /\b(from|out of|pick(?:ing|s|ed)?[ -]?(?:it |them |this )?up(?: is| will be)?|p\/u|loads?(?: is)? (?:in|at)|loading|ships?|shipping|origin(?:ates?|ating)?|located|sitting|sits|coming|deliver(?:s|y|ing|ed)?(?: is| will be)?|going|unload(?:s|ing)?|drop(?:s|ping)?(?: off)?|headed|bound for|destination|consignee|into|to|for)\b/gi;
  function role(t, from, at) {
    var s = t.slice(from, at + 1), m, last = null; if (/\n\s*\n/.test(s)) s = s.slice(s.lastIndexOf('\n\n')); ROLE.lastIndex = 0; while ((m = ROLE.exec(s))) if (!/^(to|for)$/i.test(m[1]) || /^\s*(?:the |our |a |job ?site |plant |yard |site |in |at |near |\d+[^,\n]{3,40},\s*|(?:[A-Z][\w&.']* ){1,4}(?:in|at|-|,) )*\s*$/.test(s.slice(ROLE.lastIndex, -1))) last = { w: m[1].toLowerCase(), n: ROLE.lastIndex };
    if (!last || s.length - last.n > 80 || /[.!?]\s+[A-Z]/.test(s.slice(last.n)) && !/\b(st|dr|rd|ave|blvd|hwy|co|inc)\.\s+[A-Z]/i.test(s.slice(last.n))) return ''; return /^(from|out|pick|p\/u|load|ship|origin|locat|sit|com)/.test(last.w) ? 'P' : 'D';
  }
  var BYDAY = /\b(?:deliver(?:y|ed)?|due|arrive) (?:by|on|before) [^,.;\n]*(?:\d|day),\s*$/i;      // "deliver by 1/12, Gary, IN to Tulsa, OK": the word belongs to the day
  function lane(list, free, map, out) {
    var P = {}, D = {}, U = {}, odd = false, L = {}, unread = []; function put(o, p) { var k = id(p); if (o[k]) { if (!o[k].zip) o[k].zip = p.zip; } else o[k] = p; }
    list.forEach(function (l) {
      if (/^(ost|dst|ozip|dzip)$/.test(l.k)) { L[l.k] = l.v; return; } if (l.k !== 'from' && l.k !== 'to') { if (l.k !== 'skip') towns(l.v, map).forEach(function (p) { put(U, p); }); return; }
      var all = [l.v].concat(l.rest).join('\n'), a = towns(all, map), z = /\b(\d{5})(?:-\d{4})?\s*$/.exec(l.v), o = l.k === 'from' ? P : D, two; if (a.odd) odd = true;
      if (a.length) {      // "From: Gary, IN to Tulsa, OK"
        two = a.length === 2 && l.k === 'from' && /^[\s,\d-]*\bto\b\s*$/i.test(all.slice(a[0].b, a[1].a)); if (two) { put(P, a[0]); put(D, a[1]); } else a.forEach(function (p) { put(o, p); }); return;
      }
      if (EMPTY.test(l.v) && !l.rest.length || onlyDay(l.v) || /^(?:un)?loading$/i.test(l.name || '')) return; L[l.k] = L[l.k] ? 'twice' : l.v; unread.push([l.k, all]); if (z) L[l.k + 'zip'] = z[1];
    });
    /* A column for the city and one for the state. */
    [['from', 'ost', 'ozip', P], ['to', 'dst', 'dzip', D]].forEach(function (x) { if (!L[x[0]] || !L[x[1]]) return; towns(L[x[0]] + ', ' + L[x[1]] + (L[x[2]] ? ' ' + L[x[2]] : ''), map).forEach(function (p) { put(x[3], p); }); delete L[x[0]]; });
    /* Origin and Destination each gave their town. Then "Delivery: call ahead" is a word about the stop, unless it could name a place we do not know. */
    if (Object.keys(P).length === 1 && Object.keys(D).length === 1 && !unread.some(function (u) { return placey(u[1]); })) { delete L.from; delete L.to; }
    var a = towns(free, map), roles = [], i, gap; if (a.odd) odd = true;
    a.forEach(function (p, n) { roles[n] = role(free, n ? a[n - 1].b : 0, p.a); });
    for (i = 1; i < a.length; i++) {
      gap = free.slice(a[i - 1].b, a[i].a); if (a.length === 2 && roles[0] === 'D' && /^\s*to\s*$/i.test(gap) && BYDAY.test(free.slice(0, a[0].a))) roles[0] = ''; if (roles[i - 1]) continue;
      if (/^[\s,.]*(?:to|-|down to|over to|up to|and (?:then )?deliver(?:ing|s)?(?: to| in)?|deliver(?:ing|s|y)?(?: to| in)?|going to|for delivery (?:to|in))\s*(?:our |the |a )?(?:job ?site |plant |yard |site )?(?:in |at )?$/i.test(gap)) { roles[i - 1] = 'P'; if (!roles[i]) roles[i] = 'D'; }
      else if (/^[\s,.]*(?:from|out of)\s*$/i.test(gap)) { roles[i - 1] = 'D'; roles[i] = 'P'; }
    }
    a.forEach(function (p, n) { put(roles[n] === 'P' ? P : roles[n] === 'D' ? D : U, p); });
    var p = Object.keys(P), d = Object.keys(D), u = Object.keys(U).filter(function (k) { return !P[k] && !D[k]; }); out.places = p.length + d.length + u.length;
    if (p.length > 1 || d.length > 1 || p.length && d.length && u.length) { if (out.places > 2) out.more = true; return; }      // two towns and no way to tell which is which: no guess, and no word about more loads
    if (odd || L.from || L.to || p.length !== 1 || d.length !== 1 || p[0] === d[0]) return; out.pickup = pick(P[p[0]]); out.delivery = pick(D[d[0]]);
  }
  /* "Pick up: 1/5/27", "Delivery: 1/6 appt" and "Pickup: next week" are days and hours, no places. "Loading: forklift" says how. */
  var WHEN = /\b(?:\d{1,2}(?::?\d\d)?\s*(?:am|pm|a|p|hrs?)?|\d{1,2}(?:st|nd|rd|th)|(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|today|tonight|tomorrow|asap|now|noon|midnight|early|mid|late|morning|afternoon|evening|night|overnight|eod|eow|cob|days?|weeks?|weekdays?|weekends?|months?|dates?|times?|hours?|hrs?|hr|windows?|shifts?|next|this|same|any|anytime|all|first|last|come|served?|basis|fcfs|appts?|appointments?|scheduled?|set|by|at|on|or|and|to|from|thru|through|until|till|between|before|after|within|around|about|approx|no|not|later|earlier|than|earliest|latest|soon|possible|as|immediate(?:ly)?|ready|available|flex|flexible|open|closed?|required?|req'?d?|needed|need|necessary|must|only|strict|firm|confirmed|confirm|pending|tb[da]|prior|advance|notice|call|contact|email|ahead|for|the|a|is|are|be|will|can|if|please|see|below|above|attached|standard|normal|business|live|un|load(?:ing|s)?|unload(?:ing|s)?|pick(?:ed)?|up|pickup|drop|deliver(?:y|ed)?|receiving|shipping|dock|e[sd]?t|c[sd]?t|m[sd]t|p[sd]?t)\b/gi;
  function bare(v) { return v.replace(DATE, ' ').replace(WHEN, ' ').replace(/[^A-Za-z\d]+/g, ' ').trim(); }
  function onlyDay(v) { return /[a-z\d]/i.test(v) && !bare(v); }
  /* Could this name a place? A ZIP, a state behind a comma, a number with a name behind it, a word for a site, or a word with a capital that is none of WHEN. */
  function placey(v) { return /\b\d{5}\b|,\s*[a-z]{2}\b|\b(?:st|street|rd|road|ave|avenue|hwy|highway|yard|plant|site|jobsite|warehouse|mill|terminal|port|facility|farm|shop|store|branch|location|address)\b/i.test(v.replace(DATE, ' ')) && !!bare(v) || /(?:^| )(?:[A-Z]|\d{2,} [a-z])/.test(bare(v)); }
  function pick(p) { return { city: p.city, state: p.state, zip: p.zip }; }

  /* ================================================================ days: only one with a word that says which day it is */
  function dayAt(m, today) {      // the parts of DATE below -> '2027-01-07', or '' for a day that is over or far away
    var y, mo, d, x, D = M().date; if (m[1]) { y = +m[1]; mo = +m[2]; d = +m[3]; } else if (m[4]) { mo = +m[4]; d = +m[5]; y = m[6] ? +m[6] : 0; } else if (m[7]) { mo = MONTHS.indexOf(m[7].toLowerCase().slice(0, 3)) / 3 + 1; d = +m[8]; y = +m[9] || 0; } else { mo = MONTHS.indexOf(m[11].toLowerCase().slice(0, 3)) / 3 + 1; d = +m[10]; y = +m[12] || 0; }
    if (y && y < 100) y += 2000; function at(yy) { return yy + '-' + ('0' + mo).slice(-2) + '-' + ('0' + d).slice(-2); }
    x = at(y || +today.slice(0, 4)); if (!y && x < today) { x = at(+today.slice(0, 4) + 1); if (D(x) && D(x) - D(today) > 92 * 864e5) return ''; } return D(x) && x >= today && D(x) - D(today) < 330 * 864e5 ? x : '';
  }
  var DATE = new RegExp('(?:' + WEEKDAY + ')?(?:\\b(20\\d\\d)-(\\d\\d)-(\\d\\d)\\b|\\b(\\d{1,2})[\\/](\\d{1,2})(?:[\\/](20\\d\\d|\\d\\d))?(?![\\/\\d])|\\b(' + MONTH + ')\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:lbs?|pcs|pieces|x|\'|"|ft|feet))(?:,?\\s+(20\\d\\d)\\b)?|\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + MONTH + ')\\b(?:,?\\s+(20\\d\\d)\\b)?)(?:\\s*\\((?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\))?', 'gi');
  var READYW = /\b(?:ready|pick(?:ing|s)?[ -]?(?:it |them |this )?up|p\/u|pu|available|ship(?:s|ping)?(?: date| on)?|load(?:s|ing)?(?= (?:on|date|day)| ?:|\s*$)|picks?(?=\s*:?\s*$))/gi, DROPW = /\b(?:deliver(?:s|y|ed|ing)?|(?:del|unloads?)(?=\s*:?\s*$)|due|arriv(?:e|es|al)|needed (?:by|on ?site)|need (?:it|them|this) (?:by|on ?site|there)|(?:must|needs?|has|have|needed) (?:to )?be (?:there|on ?site|delivered)|on ?site (?:by|on)|receiv(?:e|es|ing)|drop(?:s)?)\b/gi;
  var OTHER = /\b(?:quot\w*|rates?|pric\w*|bids?|respon\w*|reply|answer|call|confirm\w*|back to (?:me|us)|let (?:me|us) know|order(?:ed)?|invoice\w*|sent|dated|expires?|valid|last|holiday|closed|not|can'?t|cannot|won'?t|after|before|between|week of|earliest|or)\b/i;
  var RANGE = /^\s*(?:(?:-|to|thru|through)\s*)$/i, SAME = /^\s*(?:-|to|thru|through)\s*(\d{1,2})(?:st|nd|rd|th)?\b(?!\s*(?:[\/:.,]\s*\d|am\b|pm\b|a\.?m|p\.?m|o'?clock|lbs?|k\b|pcs|ft|"|'|x\b|hours?|pieces))/i;
  var CHANGED = /\b(?:(?:moved|changed|pushed|re-?scheduled|bumped|slipped|slid|delayed|postponed|revised)\b|(?:move|change|push|re-?schedule|bump|delay) (?:it |that |the |our |this )?(?:(?:pick ?-?up|delivery|load|ship)(?: date)?|date|to)\b)(?: \w+){0,5}\W*$/i;
  /* A day he rules out: "do not pick up on 1/5", "won't be ready 1/5", "pickup 1/5 won't work". RULED stands right before the word for the pickup or the delivery, with only small words between. With UNTIL behind it the day is the first one that works. */
  var RULED = /(?:\b(?:no|not|never|cannot|nor|unable|avoid)|\b(?:do|does|did|is|are|was|were|wo|ca|would|could|should|must|have|has)n'?t)(?: (?:be|been|to|it|them|this|that|the|our|any|a|an|we|you|able|possible|going|gonna|have|has|had|get|got|do|make|meet|hit|take|accept|schedule|arrange|confirm|guarantee|promise|plan|on|for|or|and|early|ready|available|pick|picking|picked|up|pick-?up|load|loads|loading|ship|shipping|deliver|delivery|delivering|freight|material|order|shipment|product))*\W*$/i;
  var UNTIL = /\b(?:until|till?|before|(?:earlier|sooner) than)\b/i, WONT = /^\s*(?:(?:for )?(?:pick ?-?up|deliver(?:y|ies)|loading|ready|ship(?:ping|ment)?) )?(?:(?:is|are|will|does|do|can) )?(?:not|cannot|(?:wo|do|does|is|are|ca)n'?t) (?:be )?(?:an? )?(?:work|possible|available|happen|ok\b|okay|good|option|ready|open|doable|done)/i;
  /* "Bid due 1/3", "our bids are due by 1/3": the day of the paper, not of the freight. */
  var PAPER = /\b(?:bids?|bidding|rfqs?|rfps?|rates?|pricing|prices?|proposals?|offers?|submissions?|submittals?|tenders?|responses?|repl(?:y|ies)|po|purchase order|payments?|invoices?|quotes?|quotations?)\b(?:(?!\b(?:deliver\w*|pick ?-?up|ready|ship\w*)\b)[^.;,\n]){0,40}\bdue\b(?:(?!\b(?:deliver\w*|pick ?-?up|ready|ship\w*|on ?site)\b)[^.;,\n]){0,30}$/i;
  /* R: earliest pickup. L: latest pickup. E: earliest delivery. D: latest delivery. Each keeps every answer it gets, and two different ones give none. */
  function days(list, free, today, out) {
    var R = {}, L = {}, E = {}, D = {}; function put(o, x) { o[x || 'none'] = 1; }
    function scan(s) {      // every day of a text. "12/29 - 12/31" and "Jan 5-6" are one entry with an end (to)
      var a = [], m, x, r, p; DATE.lastIndex = 0; while ((m = DATE.exec(s))) if (!/^\s*(?:"|'|in\b|inch|ft\b|x\s*\d|%)/i.test(s.slice(DATE.lastIndex))) {
        x = { a: m.index, b: DATE.lastIndex, is: dayAt(m, today) }; p = a[a.length - 1];
        if (p && !p.to && (RANGE.test(s.slice(p.b, x.a)) || /\bbetween\s*$/i.test(s.slice(0, p.a)) && /^\s*and\s*$/i.test(s.slice(p.b, x.a)))) { p.to = p.is && x.is && x.is > p.is ? x.is : 'none'; p.b = x.b; continue; }
        r = SAME.exec(s.slice(x.b)); if (r && x.is && !/\d{4}$/.test(m[0].replace(/\s*\([^)]*\)$/, ''))) { p = x.is.slice(0, 8) + ('0' + r[1]).slice(-2); x.to = M().date(p) && p > x.is ? p : 'none'; x.b += r[0].length; DATE.lastIndex = x.b; } a.push(x);
      } return a;
    }
    /* A day that was changed. off: the old day, or it cannot be told. "moved from 1/5 to 1/7": the 7th, and no window. */
    function moved(pre, post, x) {
      if (/\b(?:was|were|originally|had been|used to be|supposed to be|no longer)\b[^.;]*$/i.test(pre) || CHANGED.test(post)) return 'off'; if (!CHANGED.test(pre)) return '';
      if (/\bfrom\W*$/i.test(pre)) return x.to && x.to !== 'none' ? 'last' : 'off'; return x.to && !/\bto\W*$/i.test(pre) ? 'off' : '';
    }
    function open_(s, x) { return /^\s*(?:-|to|thru|through|or|and|\/|&)\s*(?:\d|mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(s.slice(x.b)) || /(?:\d|day)\s*(?:-|to|thru|through|or|and|&)\s*$/i.test(s.slice(0, x.a)); }      // "1/4 or 1/5": it is not said which
    function two(x, from, to) { if (x.to === 'none') { put(from); put(to); } else { put(from, x.is); put(to, x.to); } }
    list.forEach(function (l) {
      var o = { day: R, dayTo: L, byFrom: E, by: D }[l.k], v = l.v, a, x, k; if (!o || EMPTY.test(v)) return; a = scan(v); x = a[0]; k = x && moved(v.slice(0, x.a), v.slice(x.b), x); if (k === 'last' && a.length === 1) { put(o, x.to); return; } if (x && (RULED.test(v.slice(0, x.a)) || WONT.test(v.slice(x.b)))) return;
      if (a.length !== 1 || k || open_(v, x) || /\b(?:or|after|before|week of|tbd)\b/i.test(v)) { put(o); return; }
      if (x.to && l.k === 'day') two(x, R, L); else if (x.to && l.k === 'by') two(x, E, D); else put(o, x.to || /\bbetween\b/i.test(v) ? '' : x.is);
    });
    var body = free + '\n' + list.filter(function (l) { return l.k === 'from' || l.k === 'to'; }).map(function (l) { return (l.k === 'from' ? 'pickup ' : 'delivery ') + [l.v].concat(l.rest).join(' '); }).join('\n');
    body.replace(/\b(ft|st|mt)\. /gi, '$1 ').split(/\n|[.;!?]\s+(?=[A-Z])/).forEach(function (s) {
      var a = scan(s), ruled = false; a.forEach(function (x, i) {
        var pre = s.slice(i ? a[i - 1].b : 0, x.a), post = s.slice(x.b, a[i + 1] ? a[i + 1].a : s.length), r = last(pre.replace(/\b(?:ready|available|pick ?-?up)(?= (?:now|today|asap|any ?time|immediately)\b[,.]?\s+(?:and |but |must |needs? |has |have |deliver|due|arriv))/gi, function (q) { return q.replace(/./g, '_'); }), READYW), d = last(pre, DROPW), k = Math.max(r, d), o = null, tail = pre.slice(Math.max(0, k)), end, bad, before = ruled, was = moved(pre, a[i + 1] ? post : '', x);
        if (PAPER.test(pre)) return;
        ruled = k >= 0 && RULED.test(pre.slice(0, k)) || WONT.test(post) || before && /^\s*,?\s*(?:or|nor|and)\b/i.test(pre);      // "can't pick up 1/5 or deliver 1/7" rules out both
        if (ruled) { if (!UNTIL.test(tail)) return; ruled = false; if (d > r) { if (!OTHER.test(tail.replace(UNTIL, ' ')) && !open_(s, x)) put(E, x.to ? '' : x.is); return; } }      // "can't deliver until 1/7" is the first day, not the last
        if (x.to) tail = tail.replace(/\bbetween\s*$/i, ''); end = /\b(?:by|no later than|not later than|latest)\s*(?:the )?$/i.test(tail); bad = OTHER.test(end ? tail.replace(/\b(?:no|not) later than\s*$/i, '') : tail);
        if (k >= 0 && pre.length - k < 70) { if (r >= 0 && d >= 0 && Math.abs(r - d) < 12) bad = true; if (/\bquot\w*\s+$/i.test(pre.slice(0, k))) bad = true; o = r > d ? R : D; if (o === R && end && !/^(?:ready|available)/i.test(pre.slice(r))) o = L; }      // "pick up by 1/6" is the latest pickup. "ready by 1/6" is the earliest
        else if (k < 0 && /^\s*\(?(?:pick ?-?up|p\/u|pu|ready|ship)\b/i.test(post)) o = R; else if (k < 0 && /^\s*\(?(?:deliver|del\b|drop|due)/i.test(post)) o = D; if (!o) return;
        if (was) put(o, was === 'last' ? x.to : ''); else if (open_(s, x)) put(o); else if (x.to && !bad) { if (o === D) two(x, E, D); else two(x, R, L); } else if (!bad) put(o, x.is); else if (/\b(?:between|after|before|week of|or|earliest)\b/i.test(tail)) put(o);
      });
    });
    function only(o) { var k = Object.keys(o); return k.length === 1 && k[0] !== 'none' ? k[0] : ''; }
    out.day = only(R); out.dayTo = only(L); out.byFrom = only(E); out.by = only(D);
    if (out.dayTo && out.day && out.dayTo < out.day || out.by && (out.byFrom && out.by < out.byFrom || out.day && out.by < out.day) || out.byFrom && out.day && out.byFrom < out.day || out.dayTo && out.by && out.by < out.dayTo) { out.day = out.dayTo = out.byFrom = out.by = ''; out.clash = true; }
  }
  function last(s, re) { var m, at = -1; re.lastIndex = 0; while ((m = re.exec(s))) { at = m.index; if (!m[0]) re.lastIndex++; } return at; }

  /* ================================================================ the trailer */
  var TRAILER = /\b(?:(double ?-?drop(?: ?-?deck)?)|(stretch(?:ed|able)? (?:trailer|flat ?bed|step ?-?deck|rgn|low ?boy|double ?drop|deck))|(flat ?-?beds?)|((?:step|drop) ?-?decks?)|(conestogas?)|(rgns?|low ?-?boys?|(?:removable )?goose ?-?neck)|(hot ?-?shots?)|(any (?:type of |kind of )?open[ -]deck)|(van|reefer|dry van|box truck|power only|sprinter|ltl))\b/gi, KIND = ['Double drop', 'Stretch', 'Flatbed', 'Step deck', 'Conestoga', 'RGN', 'Hotshot', 'open', 'other'];
  function trailers(list, all, out) {
    var own = list.filter(function (l) { return l.k === 'trailer' && !EMPTY.test(l.v); }), s = own.length ? own.map(function (l) { return l.v; }).join('\n') : all, m, a = [], bad = false; s = bareDeck(s); TRAILER.lastIndex = 0;
    if (own.length && /^\s*(?:fb|f|sd|flat|step)\s*$/i.test(s)) { out.trailers = [/^\s*f/i.test(s) ? 'Flatbed' : 'Step deck']; return; }
    while ((m = TRAILER.exec(s))) {
      var pre = s.slice(Math.max(0, m.index - 34), m.index).replace(/^.*[\n.;]/, ''), post = s.slice(TRAILER.lastIndex, TRAILER.lastIndex + 26).replace(/[\n.;].*$/, ''); if (/\btoo \w+ (?:for|on)\b|\b(?:no|not|can'?t|cannot|don'?t|won'?t|doesn'?t|without|instead of|never|except)\b/i.test(pre) || /^s? (?:won'?t|will not|not|doesn'?t|does not|can'?t|is too|is not)\b/i.test(post)) { bad = true; continue; }
      if (/\b(?:last|previous\w*|usually|normally|used|if|unless)\b/i.test(pre) || /\?/.test(post) && /\b(?:or|is|does|will|would|can)\b/i.test(pre)) { bad = true; continue; }
      if (/\bor (?:an? )?$/i.test(pre) && !(a.length && m.index - a[a.length - 1].b < 14) || /^s?(?: trailer)? or (?!(?:an? |on )?(?:tarped )?(?:any|double|stretch|flat|step|drop|conestoga|rgn|low|goose|removable|hot))/i.test(post)) bad = 'or';      // "sd or rgn": the other half is a word we do not know
      a.push({ k: KIND[m.slice(1).findIndex(Boolean)], a: m.index, b: TRAILER.lastIndex });
    }
    var names = a.map(function (x) { return x.k; }).filter(function (x, i, l) { return l.indexOf(x) === i; }); if (!names.length) return; if (bad === 'or' || names.indexOf('other') >= 0 || bad && names.length > 1) { out.deck = true; return; }      // deck: it names a trailer, and nobody can say which one to pick
    if (names.length > 1 && !own.length && !a.every(function (x, i) { return !i || a[i - 1].k === x.k || /^[\s,]*(?:trailer)?[\s,]*(?:or|and|\/|,|&|and\/or|either works with)?[\s,]*(?:an? |on )?(?:tarped )?$/i.test(s.slice(a[i - 1].b, x.a)); })) { out.deck = true; return; }
    if (names.indexOf('open') < 0) out.trailers = names;      // "any open deck" picks nothing. The words stand in the box
  }
  /* "flat or step", "FB/SD": two short names beside each other. Alone they can mean anything. */
  function longNames(s) { return s.replace(/\b(flat|fb)s?( ?\/ ?| or | and | ?& ?)(?:a )?(step|sd)s?\b(?! ?-?deck)/gi, 'flatbed$2step deck').replace(/\b(step|sd)s?( ?\/ ?| or | and | ?& ?)(?:a )?(flat|fb)s?\b(?! ?-?bed)/gi, 'step deck$2flatbed').replace(/\b(?:flat|fb)( ?\/ ?| or | and | ?& ?)(?=(?:a )?(?:step|drop) ?-?deck)/gi, 'flatbed$1').replace(/\b(?:step|sd)( ?\/ ?| or | and | ?& ?)(?=(?:a )?flat ?-?bed)/gi, 'step deck$1'); }
  /* Two or more trailers: one rate because any of them works, or a rate for each? 'any', 'each', or '' when the text does not say. */
  function bareDeck(s) { return s.replace(/\b(?:non|un)[ -]?(?=tarped )/gi, ''); }      // "conestoga or non-tarped flatbed": still two trailers
  function quoteAs(s) {
    s = bareDeck(s);
    var each = /\b(?:quote|price|rate)s?(?: me| us| it)?(?: on| for)? (?:both|each|all (?:two|three|of them)|separately|them separately|it both ways)\b(?! (?:loads?|lanes?|stops?|pieces?|trucks?|ways? (?:to|from)|shipments?|way\b))|\b(?:rates?|prices?|quotes?|pricing) (?:on|for) (?:both|each|all three)\b(?! (?:loads?|lanes?|stops?|pieces?|trucks?|shipments?|ways?\b))|\bseparate (?:rates?|prices?|quotes?|pricing)\b|\b(?:both|each) (?:quoted|priced)\b/i.test(s);
    var any = /\beither(?: one| trailer| type)? (?:works|will work|would work|is (?:fine|ok|okay|good)|ok\b)|\b(?:any|whichever)(?: one)? of (?:these|those|them|the two) (?:works?|will work|is (?:fine|ok|okay))|\bwhichever (?:one )?(?:you (?:can )?(?:find|get|have)|is (?:available|cheaper|cheapest))|\b(?:don'?t|do not) care which|\bone rate\b/i.test(s), a = [], m, or = false, other = false, gap;
    TRAILER.lastIndex = 0; while ((m = TRAILER.exec(s))) a.push({ k: KIND[m.slice(1).findIndex(Boolean)], a: m.index, b: TRAILER.lastIndex });
    a.forEach(function (x, i) { if (!i || a[i - 1].k === x.k) return; gap = s.slice(a[i - 1].b, x.a); if (/^(?:s? ?trailers?)?(?: ?\/ ?|,? or (?:an? |on )?)(?:tarped )?$/i.test(gap)) or = true; else if (!/^\s*,\s*$/.test(gap)) other = true; });
    return each && any ? '' : each ? 'each' : any || or && !other ? 'any' : '';
  }

  /* ================================================================ numbers: weight, pieces, sizes */
  function weight(list, all, out) {
    var own = {}, total = {}, plain_ = {}, each = false, re = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k)? ?(lbs?\b\.?|pounds\b|#(?!\w))|(\d{2,3}(?:\.\d)?)(k)\b(?! ?(?:lbs?|pounds|#|miles|mi\b))/gi, m, n, pre, post;
    function lb(x, k) { var v = Math.round(+x.replace(/,/g, '') * (k ? 1000 : 1)); return v >= 100 && v <= 500000 ? v : 0; }
    list.forEach(function (l) {
      if (l.k !== 'weight' || EMPTY.test(l.v)) return; if (/\bea(?:ch)?\b|\bper\b|\/ ?(?:pc|ea)/i.test(l.v)) { each = true; return; } m = /^(?:approx\.?|approximately|about|~|est\.?)? ?(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?) ?(k)? ?(?:lbs?\.?|pounds|#)?(?: ?(?:total|gross|approx\.?|\(.*\)))?[.,]?$/i.exec(l.v);
      n = m && lb(m[1], m[2]); if (m && !m[2] && !/lb|pound|#/i.test(l.v) && n < 1000 && !/lb|pound/i.test(l.head || '')) n = 0; own[n || 'none'] = 1;
    });
    while ((m = re.exec(all))) {
      pre = all.slice(Math.max(0, m.index - 30), m.index).replace(/^.*\n/, ''); post = all.slice(re.lastIndex, re.lastIndex + 24).replace(/\n.*$/, ''); n = lb(m[1] || m[4], m[2] || m[5]); if (m[4] && (/[$\d.,]$/.test(pre) || n < 10000 || n > 200000 || /\b(?:rate|target|price|pay|budget|value|insur\w*)\b[^,.]*$/i.test(pre))) continue;
      if (/(?:\b(?:not|never|no longer|instead of|rather than)|n'?t)(?: (?:be|weigh|weighing|the|at|about|actually|really|a))* $/i.test(pre) || /\d ?(?:k|lbs?\.?|pounds)[, -]+(?:no|sorry|actually|i mean|make (?:that|it))[, ]+$/i.test(pre)) { total.none = plain_.none = 1; continue; }      // "not 45,000 lbs but 40,000"
      if (/^\s*(?:each|ea\b|per\b|\/ ?(?:pc|ea|bundle|coil)|a ?piece|apiece)/i.test(post) || /\beach\b[^,.]*$/i.test(pre)) { each = true; continue; }
      if (/\d ?k?\s*(?:lbs?)?\s*(?:-|to|or)\s*$/i.test(pre) || /^\s*(?:-|to|or)\s*\d/i.test(post)) { plain_.none = 1; continue; }
      if (/\b(?:max(?:imum)?|up to|under|over|less than|more than|at least|min(?:imum)?|exceed|below|above|capacity|limit)\b[^,.]*$/i.test(pre) || /^\s*(?:max|min|capacity|limit|\+|or (?:less|more)|and (?:up|under))/i.test(post) || /^\s*(?:fork ?lift|crane)/i.test(post) && !(/\.$/.test(m[0]) && /^\s+[A-Z]/.test(post)) || /\b(?:fork ?lift|crane|axle)s?\b[^,.]*$/i.test(pre)) continue;
      (/\b(?:total|gross|weigh(?:s|ing|t)?)\b[^,.\d]*$/i.test(pre) || /^\s*(?:total|gross|all in|in all)/i.test(post) ? total : plain_)[n || 'none'] = 1;
    }
    var o = [own, total, plain_].filter(function (x) { return Object.keys(x).length; })[0], k = o && Object.keys(o); if (k && k.length === 1 && k[0] !== 'none' && !(o === plain_ && each)) out.weight = M().commas(+k[0]);
  }
  /* A count of part of the load ("the last 3 bundles", "2 of the crates", "stack 2 crates high") or of another load ("last week we shipped 12 beams") is not how many pieces there are. */
  var ONCE = /\b(?:yesterday|last|previous(?:ly)?|prior|earlier|ago|in (?:january|february|march|april|may|june|july|august|september|october|november|december))\b/i, DID = /\b(?:shipped|sent|moved|hauled|did|had|ran|took|was|were)\b/i;
  function parts(t) {
    return t.split(/(\n|[.;!?]\s)/).map(function (s) { return ONCE.test(s) && DID.test(s) ? s.replace(/\b\d{1,3}\b(?![,.\/]\d)/g, 'some') : s; }).join('')
      .replace(/\b\d{1,3} (?:to|or|-) \d{1,3}\b(?= [a-z])/gi, 'some')
      .replace(/\b(first|last|top|bottom|other|remaining|up to|(?:no )?(?:more|less|fewer) than|not over|over|under|at least|at most|min(?:imum)?(?: of)?|max(?:imum)?(?: of)?|stack(?:ed|ing)?|keep(?:ing)?|except(?: for)?|another|half of|bring back|return|holds?|fits?|can take)( the| these| those)? \d{1,3}\b/gi, '$1 some')
      .replace(/\b\d{1,3} of (?:the|these|those|our) \d{1,3}\b|\b\d{1,3}(?= (?:[a-z]+ )?of (?:the|them|these|those)\b| [a-z]+ (?:high|on top|max|maximum|minimum)\b)/gi, 'some');
  }
  function pieces(list, all, out) { all = parts(all);
    var a = {}, m, re = /(?:^|[^\d.,'"\/x-])(\d{1,3})\s*(?:pcs?\b\.?|pieces?\b)(?!\s*(?:per|each|\/))/gi, own = list.filter(function (l) { return l.k === 'pieces' && !EMPTY.test(l.v); });
    if (own.length) own.forEach(function (l) { m = /^(\d{1,4})\b(?!\s*(?:-|to|or|per|x)\b)(?!\s*-\s*\d)/i.exec(l.v); a[m ? +m[1] : 'none'] = 1; });
    else { while ((m = re.exec(all))) a[/\bper\s*$/i.test(all.slice(Math.max(0, m.index - 5), m.index)) ? 'none' : +m[1]] = 1; if (!Object.keys(a).length) { re = /(?:^|[\s(])(\d{1,3})\s+(?:(?!(?:ft|foot|feet|in|inch|lbs?|tons?|x)\b)[a-z-]+ ){0,2}?(?:bundles|coils|crates|skids|pallets|beams|plates|boxes|rolls|sections|panels|machines|trusses|tanks|units|forms)\b(?!\s*(?:per|each|\/))/gi; while ((m = re.exec(all))) a[+m[1]] = 1; } }
    var k = Object.keys(a); if (k.length === 1 && +k[0] > 0) out.pieces = k[0];
  }
  var NUM = "(\\d+(?:\\.\\d+)?)\\s*(\"|'|feet|foot|ft\\b\\.?|inches|inch|in\\b\\.?)?(?:\\s*-?\\s*(\\d+(?:\\.\\d+)?)\\s*(\"|inches|inch|in\\b\\.?))?\\s*(?:\\(?(long|wide|high|tall|deep|length|width|height|l|w|h)\\b\\)?)?";
  var TRIPLE = new RegExp(NUM + '\\s*(?:x|by|\\*)\\s*' + NUM + '\\s*(?:x|by|\\*)\\s*' + NUM + '(?!\\s*(?:x|by)\\s*\\d)', 'gi');
  var NOTIT = /^\s*(?:door|gate|bay|clear\w*|opening|fence|trailer|deck|dock|tarps?|building|ceiling|bed\b|flat|step|conestoga|well\b|forks?|aisle|bridge)/i, NOTPRE = /\b(?:door|gate|clearance|opening|fence|trailer|deck|dock|tarps?|ceiling|well|forks?|crate each|under|over|up to|max(?:imum)?|bridge)\b[^,.;\n]*$/i;
  function unit(u) { return !u ? '' : /^(?:'|f)/i.test(u) ? 'ft' : 'in'; }
  function inches(v, u, v2) { return u === 'in' ? +v : +v * 12 + (+v2 || 0); }
  function write(n) { n = Math.round(n * 4) / 4; var ft = Math.floor(n / 12), i = n - ft * 12; return i ? (ft ? ft + "' " + i + '"' : i + ' in') : String(ft); }
  function sizes(list, all, out) {
    var set = {}, m, L = { length: {}, width: {}, height: {} }, NAME = { l: 'length', w: 'width', h: 'height' }, head = '';
    function put(a) { var k = a.join('|'); set[k] = a; }
    list.forEach(function (l) { if (l.k === 'dims') head += '\n' + l.v + (/\b(?:in|inches)\b/i.test(l.head || '') && !/["']|ft|in/i.test(l.v) ? ' in' : /\b(?:ft|feet)\b/i.test(l.head || '') && !/["']|ft|in/i.test(l.v) ? ' ft' : ''); });
    var s = all + head; TRIPLE.lastIndex = 0;
    while ((m = TRIPLE.exec(s))) {
      var pre = s.slice(Math.max(0, m.index - 30), m.index).replace(/^.*\n/, ''), post = s.slice(TRIPLE.lastIndex, TRIPLE.lastIndex + 20), u = [unit(m[2]), unit(m[7]), unit(m[12])], w = [m[5], m[10], m[15]].map(function (x) { return x ? x.charAt(0).toLowerCase() : ''; }), v, o = {};
      if (NOTIT.test(post) || NOTPRE.test(pre) || /\d\s*$/.test(pre)) { continue; }
      if (!u[2] && !u[0] || u[2] && !(u[0] && u[1]) && (u[0] || u[1]) && u[0] !== u[2]) { set.none = 1; continue; } u = u.map(function (x) { return x || u[2] || u[0]; });
      v = [inches(m[1], u[0], m[3]), inches(m[6], u[1], m[8]), inches(m[11], u[2], m[13])]; w = w.map(function (x) { return { l: 'l', w: 'w', h: 'h', t: 'h', d: 'l' }[x] || ''; });
      if (w.filter(Boolean).length === 3) { w.forEach(function (x, i) { o[x] = v[i]; }); if (Object.keys(o).length < 3) { set.none = 1; continue; } v = [o.l, o.w, o.h]; } else if (w.some(Boolean) || v[0] < v[1]) { set.none = 1; continue; }
      if (v[0] > 2400 || v[1] > 288 || v[2] > 240 || v.some(function (x) { return x < 1; })) { set.none = 1; continue; } put(v);
    }
    var k = Object.keys(set); if (k.length) { if (k.length === 1 && k[0] !== 'none') { out.length_ft = write(set[k[0]][0]); out.width_ft = write(set[k[0]][1]); out.height_ft = write(set[k[0]][2]); } return; }
    list.forEach(function (l) {
      if (!L[l.k] || EMPTY.test(l.v)) return; var x = new RegExp('^' + NUM + '$', 'i').exec(l.v.trim()), u = x && (unit(x[2]) || (/\b(?:in|inches)\b/i.test(l.head || '') ? 'in' : /\b(?:ft|feet)\b/i.test(l.head || '') ? 'ft' : '')); L[l.k][x && u ? inches(x[1], u, x[3]) : 'none'] = 1;
    });
    var re = new RegExp(NUM.replace('\\s*(?:\\(?(long', '\\s*(?:in\\s+)?(?:\\(?(long'), 'gi'); while ((m = re.exec(all))) { if (!m[5] || !m[2]) { re.lastIndex = m.index + Math.max(1, (m[1] || '').length); continue; } var key = NAME[{ t: 'h', d: '' }[m[5].charAt(0).toLowerCase()] || m[5].charAt(0).toLowerCase()]; if (key && !NOTIT.test(all.slice(re.lastIndex)) && !NOTPRE.test(all.slice(Math.max(0, m.index - 30), m.index))) L[key][inches(m[1], unit(m[2]), m[3])] = 1; }
    if (!Object.keys(L.length).length && !Object.keys(L.width).length && !Object.keys(L.height).length) { re = new RegExp('\\b' + THING + '[ ,]+(\\d{2,3}) ?(?:ft|foot|feet)\\b(?=\\.?\\s*(?:$|[,.;\\n]|[\\d,.]+k? ?(?:lbs?|pounds)\\b))', 'gi'); while ((m = re.exec(all))) L.length[+m[1] >= 10 ? +m[1] * 12 : 'none'] = 1; }      // "beams 40 ft": right behind the freight it is how long they are
    Object.keys(L).forEach(function (n) { var x = Object.keys(L[n]); if (x.length === 1 && x[0] !== 'none' && +x[0] >= 1 && +x[0] <= { length: 2400, width: 288, height: 240 }[n]) out[n + '_ft'] = write(+x[0]); });
  }

  /* ================================================================ words: what it is, tarps, PO */
  var SIZE1 = /^(?:\d[\d.]*(?:\s*-?\s*(?:ft|foot|feet|')(?:[\s-]*(?:long|wide|tall|high))?|\s*-?\s*(?:in|inch|inches|")[\s-]*(?:long|wide|tall|high))\.?\s+)+/i;      // "53 ft long beam" is a beam
  var NOTFREIGHT = /\b(?:(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?s?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|today|tonight|tomorrow|morning|afternoon|evening|noon|daily|days?|weeks?|weekly|weekends?|months?|monthly|years?|times?|once|twice|asap|soon|now|early|late|later|again|both|regularly|directly?|often|usually|only|separately|together|everything|anything|out|pick-?ups?|deliver(?:y|ies))\b/i;      // when and how often it ships, not what it is
  /* Behind "move", "ship" or "quote for" can stand anything: a day, a person, an address. So there it is freight only when every word is one of these, the last one the thing itself. A make goes with its model: "CAT 320 excavator". */
  var THING = '(?:steel|iron|aluminum|metal|coils?|beams?|plates?|sheets?|rebar|pipes?|piping|tubing|tubes?|bars?|angles?|channels?|joists?|decking|lumber|plywood|timbers?|trusses|truss|poles?|logs?|machines?|machinery|excavators?|loaders?|skid ?steers?|forklifts?|tractors?|dozers?|bulldozers?|backhoes?|generators?|transformers?|compressors?|boilers?|chillers?|pumps?|motors?|press(?:es)?|precast|pavers|bricks?|blocks?|stone|granite|shingles|roofing|drywall|insulation|crates?|pallets?|skids?|bundles?|containers?|tanks?|vessels?|panels?|glass|castings?|forgings?|girders?|barriers?|culverts?|scaffolding|equipment)';
  var KNOWN = new RegExp('^(?:(?:' + THING + '|used|new|heavy|large|small|long|short|structural|fabricated|galvanized|stainless|carbon|copper|concrete|wood|poly|pvc|hdpe|ductile|crated|palletized|farm|construction|industrial|cnc|solar|storage|of|and|\\d+\\/\\d+"|\\d[\\w."\'-]*) )*' + THING + '$', 'i'), MAKE = /\b[A-Z][A-Za-z]+ [A-Z]{0,3}-?\d\d[\w-]* /;
  /* "lumber Boise, ID": the last words of it are a town. Then where the freight ends is not sure. */
  function runsIn(x, after, map) {
    if (!map) return false; var w = x.split(' '), n, t; for (n = 1; n <= 3 && n <= w.length; n++) { t = w.slice(-n).join(' '); if ((/^[A-Z]/.test(t) || /^ (?:to|from)\b/.test(after)) && M().statesOf(map, t).length || towns(t + after.slice(0, 24), map).some(function (p) { return p.a < t.length; })) return true; } return false;
  }
  function commodity(list, all, out, map) {
    var own = list.filter(function (l) { return l.k === 'commodity' && !EMPTY.test(l.v); }).map(function (l) { return l.v; }), v = own.length === 1 ? own[0] : '', m, seen = {};
    if (own.length > 1) return;
    if (v) v = v.split(/\s*(?:;|\||\t| - )\s*/)[0].replace(/,?\s*(?:approx\.? |about )?\d[\d,.]*k? ?(?:lbs?|pounds|#).*$/i, '').replace(/,?\s*\d[^,]*?\d ?(?:'|"|ft|in)\b.*$/i, '');
    else {
      var re = /\b(?:((?:load|truckload|shipment|loads) of|(?:lbs?|pounds) of)|(?:move|haul|ship|transport|moving|hauling|shipping|quote (?:for|on)|\d[\d,.]*k? ?(?:lbs?|pounds)(?! of\b))) (?:a |an |one |some |this |our |the )?([a-z0-9][^,.;:!?\n]*?)(?= (?:from|to|out of|going|ready|weighing|at|in|on|for|that|which|by|is|are|with|picking|via)\b|[,.;:!?(\n]| - |$)/gi;
      while ((m = re.exec(all))) { var x = m[2].replace(/^(?:approx(?:imately)?\.?|about|around|roughly|~) ?/i, '').replace(/^(?:\d[\d,.]*k? ?(?:lbs?|pounds) of )/i, '').replace(SIZE1, '').replace(/^\d{1,3} (?:x )?/, '').replace(/^(?:pieces|pcs)\b(?: of)? ?/i, '').trim(); if (!m[1] && !KNOWN.test(x.replace(MAKE, '')) || NOTFREIGHT.test(x) || runsIn(x, all.slice(re.lastIndex), map)) continue; if (x.length > 2 && x.length <= 60 && /[a-z]{3}/i.test(x) && !/^(?:from|to|out|in|on|at|thanks|mine|yours|ours|theirs|whatever|anything)\b/i.test(x) && !/^(?:(?:the|this|that|it|them|these|following|below|attached|new|next|another|\d+|full|partial|one|two|your|a|an|flat ?bed|step ?deck|conestoga|hot ?shot|rgn|low ?boy|open deck|truck|trailer|load|loads|freight|shipment|material|item|items|something|stuff|lane|lanes|move|rate|quote|legal|standard|ltl|ftl|tarped|untarped)\s*)+$/i.test(x) && !/\b(?:load|loads|lane|lanes|shipment|quote|rate|truck|trucks)\b/i.test(x) && !towns(x + ' ', map).length) seen[x.toLowerCase()] = x; }
      m = Object.keys(seen); if (m.length === 1) v = seen[m[0]];
      if (!m.length) { re = /(?:^|[\s(])\d{1,3} ((?:bundles?|pieces?|pcs|sections?|sheets?|rolls?|racks?|crates?|pallets?|skids?) of [a-z][a-z -]*?)(?= (?:from|to|out of|going|ready|weighing|at|in|on|for|that|which|by|is|are|with|via|each)\b| \d|[,.;:!?(\n]| - |$)/gi; all = parts(all); while ((m = re.exec(all))) if (KNOWN.test(m[1].replace(/^pcs/i, 'pieces').replace(/^(?:pieces?|sections?|rolls?|racks?) of /i, ''))) seen[m[1].toLowerCase()] = m[1]; m = Object.keys(seen); if (m.length === 1) v = seen[m[0]]; }      // "6 bundles of rebar"
      if (!m.length) { re = /(?:^|[\s(])\(?\d{1,3}\)? (?:(?:pcs|pieces|bundles|sections|loads?) (?:of )?)?((?:(?!(?:x|ft|foot|feet|in|inch|lbs?|tons?|or|to|and|at|of|more|other|big|same)\b)[a-z-]+ ){0,2}(?:beams|coils|plates|crates|panels|machines|trusses|tanks|poles|pipes|joists|transformers|generators|excavators))\b(?!\s*(?:tarps?\b|tarping|per|each|long|wide|\/))/gi; all = parts(all); while ((m = re.exec(all))) seen[m[1].toLowerCase()] = m[1]; m = Object.keys(seen); if (m.length === 1) v = seen[m[0]]; }
    }
    if (!own.length && / tarp/i.test(v) && !new RegExp('^' + KIND_ + ' tarps?$', 'i').test(v)) v = '';      // the freight and the kind of tarp in one breath: where one ends is not sure
    v = M().line(v).replace(/ ?\(\d+\)/g, '').replace(/[ ,.;-]+$/, ''); if (v && v.length <= 120 && !EMPTY.test(v) && /[a-z]{3}/i.test(v) && !/@|https?:/.test(v)) out.commodity = v;
  }
  /* Tarps are in the rate, so an answer needs one plain yes or one plain no. A no is one word of NEVER with only small words between it and the tarp (NOTARP). Two of them in one breath, a no beside a yes, or a word of doubt: no answer. */
  var UNSURE = /\?|\b(?:if|unless|until|may(?! \d)|maybe|might|depend\w*|prefer\w*|optional|possibl\w*|either way|(?:not |un)sure|no (?:idea|problem)|half|partial(?:ly)?|partly|semi[ -]?tarp\w*|last (?:one|time|load)|previous\w*|usually|normally|sometimes)\b|\bno tarps?,? no\b/i;
  /* "Are tarps needed", "do we need tarps", with or without the question mark: he asks, so it is no answer. */
  var ASKED = /\b(?:do|does|did|is|are|am|will|would|should|shall|can|could|must) (?:(?:we|i|it|they|he|this|that|these|the|a|an|any|our|your) (?:[a-z]+ ){0,4}?)?tarp(?:s|ing)? ?(?:needed|required|necessary|on\b|$)|\b(?:do|does|did|is|are|am|will|would|should|shall|can|could|must) (?:we|i|it|they|he|this|that|these|the|a|an|any|our|your) (?:[a-z]+ ){0,4}?tarp/i;
  /* "Tarps, no", "tarps... no", "tarps needed? no": the no belongs to the tarps in front of it. Not behind "needs tarps" or "with tarps": those say yes first. */
  function answered(t) {
    return t.replace(/\b(tarp(?:s|ing)?)( (?:needed|required))?[ \t]*(?:[,?:;-]|\.{2,}|\u2026)+[ \t]*(?:no|none|nope|not (?:needed|required|necessary))(?=[ \t]*(?:$|[.,;!\n]|thanks|thank you))/gi, function (x, a, b, at) { return /\b(?:with|and|needs?|required?s?|wants?|use|no|not|without)\s+(?:the |a |\d+ ?(?:ft|'|foot) )?$/i.test(t.slice(Math.max(0, at - 24), at)) ? x : a + ' not needed'; })
      .replace(/\bw ?\/ ?o\.?(?= ?tarp)/gi, 'without').replace(/\btarp[ -]?(?:free|less)\b/gi, 'untarped').replace(/\b(tarps?) (?:un(?:needed|wanted)|refused|declined|n(?=[ \t]*(?:$|[.,;!\n]))|ain'?t (?:needed|required))/gi, '$1 not needed').replace(/\bno \d+ ?(?:ft|foot|') ?(?=tarps?\b)/gi, 'no ');
  }
  var NEVER = /\b(?:no|not|none|never|nothing|neither|nor|hardly|barely|rarely|without|unnecessary|untarped|cannot|(?:do|does|did|is|are|was|were|wo|ca|would|could|should|must|need|has|have)n'?t)\b/gi;
  var NOTARP = /\buntarped\b|\b(?:no|not|never|nothing|hardly|unnecessary|cannot|(?:do|does|is|are|wo|ca|should|need)n'?t)(?: (?:need(?:s|ed)?|require[sd]?|necessary|want|use|going|have to|has to|for|to|be|is|are|it|them|this|that|the|load|freight|any|a))* tarp|\btarp(?:s|ing|ed)? (?:(?:is|are) )?(?:not |un|isn'?t |aren'?t )(?:req(?:uire)?'?d|req|needed|necessary)\b|\btarps? no(?:ne)?\W*$/i;
  var TARPED = /tarps?\s+(?:is |are )?(?:required|needed|reqd?\b|please)|tarping required|(?:must|needs?|has|have|should|will need) (?:to )?(?:be )?tarp|\bfull(?:y)? tarp|\btarped\b|\btarp (?:it|the)|\b[468] ?(?:'|ft|foot)\s*tarps?|\b(?:requires?|with|need(?:s)?) (?:\d ?(?:'|ft|foot) )?tarp|\btarps? yes\W*$/i;
  /* Tarps on part of the load: "the last 3 bundles do not need tarps", "crates no, but the presses do". One answer for the whole load would be wrong. */
  var NOTLOAD = '(?!(?: ?of (?:the )?)?(?:driver|carrier|site|truck|trailer|dock|plant|yard|receiver|shipper|customer|crane|straps?|chains?|day|week|way|trip|gate|load|freight|shipment)s?\\b)';
  var PARTOF = new RegExp('\\b(?:some|part|half|most|one|two|three|\\d+|none) of (?:it\\b|them\\b|(?:the|these|those|our) ' + NOTLOAD + ')|\\bexcept\\b|\\bother than\\b|\\bapart from\\b|\\bthe (?:rest|others?|remaining|remainder)\\b' + NOTLOAD + '(?! of the (?:site|day|week|way|trip))|\\bbut (?:not )?(?:they\\b|those\\b|these\\b|(?:the|our) ' + NOTLOAD + '|\\d+ )|\\b(?:first|last|top|bottom|upper|lower|outer) (?:\\d+|two|three|four|five|six|few|couple|layers?|tiers?|rows?|bundles?|pieces?|crates?)\\b|\\btarp(?:s|ed|ing)?\\b[^,.;]*\\bonly\\b|\\bonly needs? tarp|\\b(?:only|just) (?:the |tarp )|\\b(?:some|other) (?:[a-z]+ )?(?:pieces|crates|bundles|coils|beams|items|skids|pallets|parts)\\b|\\btarp[a-z]* [^,.;]*\\bsome\\W*$|\\b(?:ride|fine|go|ok|okay|travel) (?:open|uncovered|without)\\b|\\buncovered\\b', 'i'), ONPART = /\btarp(?:s|ed|ing)? (?:(?:needed|required) )?(?:on|for|over) (?!(?:this|it|all|everything|the (?:load|freight|whole|entire|trip|way)|entire|whole|\d+\/)\b)[a-z]|\btarp (?:the )?(?!(?:load|freight|it|this|that|all|everything|whole|entire|is|and|or|required|needed|needs|please|yes|no)\b)[a-z]{3}/gi;
  /* "Crates need tarps, pipe does not": the other half of the answer, with no word about a tarp in it. */
  var HALFNO = /\b(?:do|does|is|are|need)(?:n'?t| not)(?: need(?:ed)?(?: (?:it|them|any))?)?\W*$|^\W*not (?:needed|required) (?:on|for)\b|\b(?:open|bare)\W*$/i, PLAINALL = /\btarp(?:s|ing)? (?:(?:needed|required) )?(?:(?:on|for|over) )?(?:everything|all\b|both\b)/i;
  /* "Lumber tarps", "steel tarps\", "coil tarps": the kind of tarp, not the freight. Behind "load of" or "ship" the tarps are the freight. */
  var KIND_ = '(?:(?:steel|metal|structural|flat ?-?bed) )?' + THING, TARPKIND = new RegExp('(^|[^a-z])' + KIND_ + ' (?=tarp(?:s|ing)?\\b)', 'gi'), TARPIS = /^(?:lumber|steel|coils?|machine(?:ry)?|equipment|pipe)(?: tarps?)?(?=[ .!]*(?:$|[,;(]| - ))/i, TARPLOAD = /\b(?:of|move|moving|haul|hauling|ship|shipping|transport|transporting) (?:the |some |our |\d+ |new |used )*$/i;
  /* "Flatbed w/o tarps" is a no when nothing comes behind it. "Drivers without tarps will be turned away" is not. */
  var WITHOUT = new RegExp('(?:^|\\b(?:trailer|flat ?-?beds?|(?:step|drop) ?-?decks?|conestoga|rgn|low ?-?boy|hot ?-?shot|ships?|shipped|go|goes|move|moves|moved|load|freight|' + THING + ')) ?without (?:a |any )?tarps?\\W*$', 'i'), REFUSE = /\b(?:refus\w*|reject\w*|turn\w*|return\w*|den(?:y|ied)|sent?|avoid|late|fine[ds]?|charge\w*)\b/i;
  var ONEOFTWO = /(\bor (?:an? )?|\/ ?)tarped (?=(?:flat|step|drop|double|hot|low|rgn))|\btarped (?=(?:flat ?-?bed|(?:step|drop) ?-?deck)s?(?: or |\/| ?\/ ))/gi;      // "a conestoga or a tarped flatbed": tarps only with one of the two, so it is no answer
  function tarps(list, all, out) {
    var ANSWER = /^\W*(?:y|yes|n|no|none|full|untarped|(?:not )?(?:required|needed)|\d+ ?(?:'|ft|foot))(?: tarps?)?\W*$/i;      // under an empty "Tarps:" may stand the next line of the mail, "No pickup 1/8"
    function same(t) { return t.replace(/\b(?:non|un)[ -]*(?=tarp(?:s|ed|ing)?\b)tarp(?:s|ed|ing)?/gi, 'untarped').replace(/\b(no|not)-(?=tarp)/gi, '$1 ').replace(/\bw\/ ?o(?:ut)?\b/gi, 'without').replace(/\bw\/ ?(?=[a-z\d])/gi, 'with '); }
    all = same(answered(all)).replace(ONEOFTWO, '$1');
    var own = list.filter(function (l) { return l.k === 'tarps' && !EMPTY.test(l.v) && (!l.below || ANSWER.test(same(l.v))); }).map(function (l) { return same(l.v); }).join(' '), yes, no;
    if (/^conestoga(?: only)?[.!]?$/i.test(own)) { if (!out.trailers) out.trailers = ['Conestoga']; return; }      // a trailer, not an answer on tarps
    if (own) { yes = /^(?:(?:y|yes|required|needed|full|true)\b|(?:[2-9]|1[0-2]) ?(?:'|ft\b|foot)(?! ?(?:long|wide|x)))/i.test(own) || TARPIS.test(own); if (yes && !/^y/i.test(own) && own.search(NEVER) >= 0) return; no = /^(?:n|no|none|untarped|without|not (?:required|needed)|false)\b/i.test(own); if (UNSURE.test(own) || PARTOF.test(own) || /\bonly\b/i.test(own) || /\byes\b[^]*\bno\b|\bno\b[^]*\byes\b/i.test(own)) return; }
    else {
      if ((all.match(ONPART) || []).length && (all.match(/tarp/gi) || []).length > 1) yes = no = true;      // "no tarps on the pipe, tarps on the valves"
      if (/tarp/i.test(all) && /\b(?:ride|go|travel|fine) (?:open|uncovered)\b/i.test(all)) yes = no = true;
      all.split(/\n|[.;!]\s/).forEach(function (t) {
        if (!/tarp/i.test(t)) return; if (UNSURE.test(t) || ASKED.test(t) || PARTOF.test(t)) yes = no = true; if (PLAINALL.test(t) && t.search(NEVER) < 0) yes = true; if (t.split(/,| and | but /i).some(function (c) { return !/tarp/i.test(c) && HALFNO.test(c); })) yes = no = true;
        t.split(/[,:]/).forEach(function (c) { var n = (c.match(NEVER) || []).length, many = (c.match(/tarp/gi) || []).length, kind = false; if (!many) return;
          c = c.replace(TARPKIND, function (all_, p, at) { if (TARPLOAD.test(c.slice(0, at) + p)) return all_; kind = true; return p; });
          if (n === 1 && many === 1 && (NOTARP.test(c) || WITHOUT.test(c.trim()) && !REFUSE.test(c))) no = true; else if (n) yes = no = true; else if (kind || TARPED.test(c)) yes = true; });
      });
    }
    if (yes !== no) out.tarps = yes ? 'Yes' : 'No';
  }
  /* "Crane at pickup, forklift at delivery" and "Dock is open 7 to 3": only when it says which end, or whose hours. */
  function loading(all, out) {
    var A = [], B = [], m, re = /\b(overhead crane|crane|fork ?lift|dock)s? (?:at|for|on) (?:the |our )?(pick ?-?up|shipper|origin|plant|deliver(?:y)?|receiver|destination|jobsite|site)\b/gi, pre, h = [];
    while ((m = re.exec(all))) { pre = all.slice(Math.max(0, m.index - 24), m.index); if (/\b(?:no|not|without|or|if|need|needs)\b[^,.;]*$/i.test(pre)) return; (/^(pick|ship|orig|plant)/i.test(m[2]) ? A : B).push(m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase()); }
    if (A.length < 2 && B.length < 2) out.loading = [A[0] && A[0] + ' at pickup', B[0] && B[0] + ' at delivery'].filter(Boolean).join(', ');
    re = /\b(?:docks?|shipping|receiving)(?: hours?)?(?: (?:is|are))?(?: open)?:? \d{1,2}(?::\d\d)? ?(?:am|pm|a|p)? ?(?:-|to|until) ?\d{1,2}(?::\d\d)? ?(?:am|pm|a\b|p\b)?/gi; while ((m = re.exec(all))) h.push(M().line(m[0]).replace(/^[a-z]/, function (c) { return c.toUpperCase(); })); if (h.length === 1) out.dock = h[0];
  }
  function order(list, all, out) {
    var a = {}, m, re = /\b(?:P\.?O\.?|purchase order)(?: ?(?:#|no\.?(?= ?[\d#:])|number|num\.?))*\s*[:#]?\s*([A-Z]{0,5}-?\d[A-Z0-9\/-]{1,24})(?![A-Z0-9])/gi;
    list.forEach(function (l) { if (l.k === 'po' && !EMPTY.test(l.v)) { m = /^#?\s*([A-Z0-9][A-Z0-9\/-]{1,24})\s*[.]?$/i.exec(l.v); a[m && /\d/.test(m[1]) ? m[1].toUpperCase() : 'none'] = 1; } });
    while ((m = re.exec(all))) if (!/box\s*$/i.test(m[0].slice(0, m[0].length - m[1].length)) && !/^\d\d?\/\d/.test(m[1])) a[m[1].replace(/^-/, '').toUpperCase()] = 1; var k = Object.keys(a); if (k.length === 1 && k[0] !== 'none') out.po = k[0];
  }

  /* ================================================================ all together */
  var MANY = /(?:\b(?:two|three|four|five|several|multiple|both|\d{1,2}) (?:(?:separate|different|full|more|flat ?bed|step ?deck|truck) ?)*(?:loads|shipments|truckloads|trucks|lanes)|\b(?:load|shipment|lane|truck|stop|option) ?#? ?[2-9]\b|(?:^|\n)\s*(?:our |the |my )?(?:loads|lanes):|\b(?:(?:pick ?-?up|stop|drop|delivery) ?#? ?[2-9]\s*[:.)-]|second (?:load|stop|drop|pickup|delivery)|multi-?stop|another load|also (?:have|need|got)))/i;
  var NOW = /(\bnot |n't )?\b(?:pick(?:ed|ing|s)?[ -]?(?:it |them |this )?up|p\/u|ready|load(?:ed|s|ing)?|ship(?:ped|s|ping)?)(?: (?!not\b|quote|rate|price|by\b|tomorrow)[\w']+){0,3}:? (?:by )?today\b(?!')/i;
  function isNow(t) { var m = NOW.exec(t); return !!m && !m[1] && !RULED.test(t.slice(0, m.index)); }
  /* "Pickup Monday" is a day, not a town: a town keeps its capital. "Pickup Friday, TX" stays. */
  function dayWord(t) { return t.replace(/\b(pick(?:ing|s)? ?-?up|p\/u|pu|deliver(?:y|s|ing)?|del|ready|load(?:s|ing)?|ship(?:s|ping)?|arrives?)((?: (?:it|on|by|this|next))*,? )((?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?)\b(?! ?[,(]? ?[A-Z]{2}\b)/gi, function (all_, a, b, c) { return a + b + c.toLowerCase(); }); }
  /* "Tarps yes pickup Jan 6": where the next part of the request starts, the answer on the tarps is over. Behind a no only a day counts, and only when the part starts with the tarps: "no pickup" can be one thought. */
  var DAYW = '(?:today|tomorrow|(?:mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\\b|' + MONTH + ' \\d|\\d{1,2}\\/\\d)', STOPW = '(?:pick(?:ing|s)? ?-?up|p\\/u|ready|deliver(?:y|s|ing)?|due|load(?:s|ing)?|ship(?:s|ping)?)';
  var TARPYES = new RegExp('\\b(tarps? yes)[ \\t]+(?=(?:' + STOPW + '|drops?|from|flat ?-?bed|step ?-?deck|conestoga|rgn|hot ?-?shot|crane|fork ?lift|dock|need|please|po)\\b|' + DAYW + '|\\d[\\d,.]*k? ?(?:lbs?|pounds)\\b)', 'gi'), TARPNO = new RegExp('((?:^|[,.;\\n])[ \\t]*tarps? no)[ \\t]+(?=(?:' + STOPW + '(?: (?:on|by|date))? )?' + DAYW + '|\\d[\\d,.]*k? ?(?:lbs?|pounds)\\b)', 'gi');
  function tarpEnds(t) { return t.replace(TARPYES, '$1, ').replace(TARPNO, '$1, '); }

  /* ================================================================ when he needs the rate: "get back to me by tomorrow", "quote due: 12/28"
   * Only small words may stand between the word for the rate or the answer and the day, so a day for the freight is never taken. A day the box has no choice for gives none, and the box stays on Today: too early is safe, too late is not. A mail that was sent on another day gives none. */
  var RATEBY = new RegExp("\\b(?:(?:get|hear) back|let (?:me|us) know|reply|replies|respond|responses?|answers?|(?:quot|rat|pric)(?:es?|ed|ing)|bids?|rfqs?|numbers?)(?: (?:me|us|back|to|from|you|with|on|this|it|that|these|your|the|a|an|best|please|over|in|is|are|all|quotes?|rates?|prices?|pricing|bids?|numbers?|for))*(?:( asap\\b)|,? (?:by|no later than|not later than) |[ :]+(?:due|needed|required)(?: (?:by|on))?:? |:? by:? )", 'gi');
  var CLOCK = '(?:e\\.?o\\.?d|c\\.?o\\.?b|close of business|(?:the )?end of (?:the |this )?(?:business |work ?)?day|noon|\\d{1,2}(?::\\d\\d)? ?[ap]\\.?m|\\d{1,2}(?= (?:on|today|tomorrow)\\b))\\b\\.?', BYWHEN = new RegExp('^(' + CLOCK + ')?[ ,]*(?:on |of |at )?(?:(today|tonight|tomorrow|(?:the )?end of (?:the |this )?week|e\\.?o\\.?w|this week)\\b|(?:this )?(mon|tue|wed|thu|fri|sat|sun)(?:s|nes|rs?|ur)?(?:day)?\\b(?!,? (?:' + MONTH + '|\\d)))?', 'i');
  function rateBy(t, raw, today) {
    var got = {}, D = M().date, now = D(today), wd = now.getDay(), h = /^[ \t>*]*(?:sent|date)\*?[ \t]*:(.*)$/im.exec(raw), m, s, w, x, k, pre, n; function one(v) { DATE.lastIndex = 0; var d = DATE.exec(v); return d ? { is: dayAt(d, today), a: d.index, b: DATE.lastIndex } : null; }
    if (h && (x = one(h[1])) && x.is !== today) return ''; if (/\bno (?:rush|hurry) (?:on|for|with) (?:the |this |your |a )?(?:quote|rate|price|pricing|bid)\b/i.test(t)) got['No rush'] = 1;
    t = t.replace(/[ \t]*\n[ \t]*(?=(?:by|no later than) )/gi, ' '); RATEBY.lastIndex = 0;
    while ((m = RATEBY.exec(t))) {
      pre = t.slice(Math.max(0, m.index - 30), m.index).replace(/^.*[\n.;!?]/, ''); if (/\b(?:no|not|never|\w+n'?t|(?:i|we|they)(?:'ll| will| can| could))\b[^,]*$/i.test(pre)) continue; s = t.slice(RATEBY.lastIndex); k = '';
      if (m[1]) k = 'ASAP';
      else {
        w = BYWHEN.exec(s); x = one(s); if (x && x.a > (w && w[1] ? w[0].length : 0) + 3) x = null;
        if (/^asap\b/i.test(s)) { k = 'ASAP'; w = /^asap/i.exec(s); } else if (x) { n = x.is && Math.round((D(x.is) - now) / 864e5); k = !x.is ? '' : !n ? 'Today' : n === 1 ? 'Tomorrow' : n < 6 && D(x.is).getDay() === 5 ? 'This week' : ''; w = [s.slice(0, x.b)]; if (!k) k = 'none'; }
        else if (w[2]) k = /^to[dn]/i.test(w[2]) ? 'Today' : /^tom/i.test(w[2]) ? 'Tomorrow' : wd === 5 ? 'Today' : wd === 6 ? 'none' : 'This week';
        else if (w[3]) { n = (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w[3].toLowerCase()) - wd + 7) % 7; k = n === 1 ? 'Tomorrow' : n && w[3].toLowerCase() === 'fri' && wd < 5 ? 'This week' : 'none'; } else if (w[1]) k = 'Today';
        s = s.slice(w[0].length);
      }
      if (/^[ ]*(?:pick|deliver|load|ship|ready|or\b)/i.test(s)) continue; if (k) got[k] = 1;
    }
    k = Object.keys(got); return k.length === 1 && k[0] !== 'none' ? k[0] : '';
  }
  function read(input, o) {
    var out = readAll(input, o), raw = plain(input), by = ''; try { by = rateBy(wanted(raw) || '', raw, o.today); } catch (e) { out.broke = true; if (root.console && !node) root.console.error(e); } if (by) out.rate = by; return out;
  }
  function readAll(input, o) {
    var raw = tarpEnds(longNames(plain(input))), said = raw, out = {}, one = !/\n/.test(raw.trim()) && raw.trim().length <= 300, r, t, tab, list, free, all, broke = false;
    if (one || !/[:@>|\t]/.test(raw) && raw.trim().length <= 300 && raw.trim().split('\n').length <= 6) {      // a short note typed on a few lines is read like one line, when every word of it is known
      r = part(function () { return M().read(dayWord(raw.trim().replace(/\s*\n\s*/g, ', ')), o); }) || { left: raw }; if (one && r.more) return { more: true };
      if (one || !r.left) { ['pickup', 'delivery', 'day', 'dayTo', 'by', 'weight', 'commodity', 'pieces', 'tarps'].forEach(function (k) { if (r[k]) out[k] = r[k]; }); if (r.trailer) out.trailers = r.trailer === 'Heavy haul' ? undefined : [r.trailer].concat(r.trailer2 || []); if (out.by && (out.day && out.by < out.day || out.dayTo && out.by < out.dayTo)) { delete out.by; delete out.day; delete out.dayTo; out.clash = true; } }
      if (isNow(raw)) out.today = true;
      if (!r.left && !r.more) { if (out.pickup) out.places = 2; return drop(out); }
    }
    t = part(function () { return wanted(raw); }); if (t === undefined) t = raw; if (!t) return drop({}); said = t;
    tab = part(function () { return table(t); }); if (tab && tab.more) return { more: true }; list = tab ? tab.list : part(function () { return labels(t); }); if (!list) { list = []; list.free = t; } free = list.free; var x = {}, many = MANY.test(t);
    if (!o.stops && o.map) part(function () { lane(list, dayWord(free), o.map, x); }); if (x.more) return { more: true };
    if (many) { if (x.places > 2 || !x.pickup) return { more: true }; }
    all = free + '\n' + list.filter(function (l) { return !/^(skip|day|dayTo|by|byFrom|weight|dims|po|tarps|trailer)$/.test(l.k); }).map(function (l) { return [l.v].concat(l.rest).join('\n'); }).join('\n');
    var flat = all + '\n' + list.filter(function (l) { return /^(weight|dims)$/.test(l.k); }).map(function (l) { return l.v; }).join('\n');
    if (isNow(t)) x.today = true; if (!o.stops && !many) part(function () { days(list, free, o.today, x); });
    [trailers, tarps, commodity, order].concat(many ? [] : [weight, pieces]).forEach(function (f) { part(function () { f(list, all, x, o.map); }); }); part(function () { loading(all, x); }); if (!many) part(function () { sizes(list, flat, x); });
    if (one) { if (out.pickup) { x.pickup = out.pickup; x.delivery = out.delivery; x.places = 2; } if (out.trailers) x.trailers = out.trailers; }      // the one line reader has asked its own questions about these
    return drop(x);
    /* Each part by itself: when one fails, the towns, the trailer and the days of the others still stand. */
    function part(f) { try { return f(); } catch (e) { broke = true; if (root.console && !node) root.console.error(e); } }
    function drop(x) { var o = {}, k; if (broke) x.broke = true; if (x.trailers && x.trailers.length > 1) x.mode = part(function () { return quoteAs(said); }); for (k in x) if (x[k]) o[k] = x[k]; return o; }
  }

  var API = { read: read, threads: threads, wanted: wanted };
  if (node) module.exports = API; else root.EFGRead = API;
})(typeof window === 'object' ? window : this);
