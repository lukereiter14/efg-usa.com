/* EFG Portal, papers and prints: what changed since the last look, loads somebody follows, a load that moves tonight, papers still missing, the page for accounts payable, the gate pass, piece tags, the packing list,
 * photos side by side, the names of downloads and the columns of an export. Plain JavaScript, no libraries. The portal (portal.js) and the sample (portal-sample.js) both use this file.
 *
 * RULES IT KEEPS
 *   It asks nobody for anything: the page hands in the loads and the papers. It reads only facts that went through EFGLoad.shown, so what is held stays held, and it never says that something is held.
 *   What is kept on the device is kept apart by person and company. What holds facts of a load (the last look, followed loads, packing lists) goes at sign out. The two settings (file names, columns) hold none and stay.
 *   A cell of an export that could be read as a formula is written as text.
 *   The fields it reads that the office has to send stand in tools/PORTAL-PAPERS.md. A field that is not there: the line is not there.
 */
(function (root) {
  'use strict';
  function trim(x) { return String(x == null ? '' : x).trim(); }

  /* ================================================================ rows from a spreadsheet */
  var ROWS = 300, COLS = 10, MOST = 9999, RUN = 200;      // MOST: tags of one load. RUN: tags in one print
  /* Pasted cells: tabs between them, as Excel and Sheets hand them over, or commas or semicolons when every row has the same number. A quoted cell may hold a line break. */
  function cells(text) {
    var t = String(text || '').replace(/\r\n?/g, '\n').replace(/^\ufeff/, ''), d = '\t', out = [], row = [], i = 0, m, e;
    if (t.indexOf('\t') < 0) {
      var L = t.split('\n').filter(trim);
      d = L.length > 1 && [';', ','].filter(function (c) { var n = split(L[0], c).length; return n > 1 && L.every(function (x) { return split(x, c).length === n; }); })[0] || '\t';
    }
    function split(line, c) { return line.replace(/"(?:[^"]|"")*"/g, '').split(c); }
    while (i <= t.length) {
      m = t.charAt(i) === '"' && /^"((?:[^"]|"")*)"/.exec(t.slice(i)); e = m ? t.charAt(i + m[0].length) : '';
      if (m && (e === '' || e === d || e === '\n')) { row.push(m[1].replace(/""/g, '"')); i += m[0].length; }
      else { e = i; while (e < t.length && t.charAt(e) !== d && t.charAt(e) !== '\n') e++; row.push(t.slice(i, e)); i = e; }
      if (t.charAt(i) !== d) { out.push(row); row = []; }
      i++;
    }
    out = out.map(function (r) { return r.map(function (c) { return trim(c.replace(/\s+/g, ' ')); }); }).filter(function (r) { return r.some(Boolean); });
    var wide = out.reduce(function (n, r) { return Math.max(n, r.length); }, 0), use = [];
    for (i = 0; i < wide; i++) if (out.some(function (r) { return r[i]; })) use.push(i);      // a column with nothing in it goes
    return out.map(function (r) { return use.map(function (k) { return r[k] || ''; }); });
  }
  function commas(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function filled(r) { return r.filter(Boolean).length; }
  function plain(s) { return /^(?:\d[\d,]*)?(?:\.\d+)?$/.test(s) && /\d/.test(s); }
  /* A pasted list, as it is: every row, also their own total rows. DECIDED: this page never works out a count, a sum or a weight, and says nothing about them. Do not add that.
   * -> above: the rows over the heading, names: the heading or what they typed ('' for none), rows: all other rows, head: there is a heading.
   * The heading is the first row that fills more than half of the columns. We take it for one when it has no digit in it; head, true or false, is the tick of the person. given: the names they typed. */
  function packing(text, head, given) {
    var a = cells(text), out = { above: [], names: [], rows: [], head: false, right: [], numbers: [], bad: '' }, wide, h = 0; if (!a.length) return out; wide = a[0].length;
    if (a.length > ROWS + 1) out.bad = 'That is more than ' + ROWS + ' rows. Paste up to ' + ROWS + ' at a time.';
    if (wide > COLS) out.bad = 'That is more than ' + COLS + ' columns. Copy only the columns the list needs.';
    if (out.bad) return out;
    while (h < a.length && filled(a[h]) <= wide / 2) h++;
    out.head = h < a.length && head !== false && (head === true || wide > 1 && h < a.length - 1 && !/\d/.test(a[h].join('')));
    if (out.head) out.above = a.slice(0, h); out.rows = out.head ? a.slice(h + 1) : a;
    out.names = a[0].map(function (x, i) { return trim(given && given[i]) || (out.head ? a[h][i] : ''); });
    function every(ok) { return out.names.map(function (x, i) { var c = out.rows.map(function (r) { return r[i]; }).filter(Boolean); return c.length > 0 && c.every(ok); }); }
    out.right = every(plain); out.numbers = every(function (c) { return typeof typed(c) === 'number'; });      // how a column is set, and whether Excel gets it as numbers
    return out;
  }
  /* The piece marks on the list, for the search: under a heading that says so. A value with no digit, or alone in its row, is a title or a total. */
  function marksOf(p) {
    var i = [/\bmarks?\b/i, /\btag\b/i, /serial/i, /^(?:item|part)\b/i].map(function (re) { return p.names.findIndex(function (n) { return re.test(n); }); }).filter(function (k) { return k >= 0; })[0];
    return i === undefined ? [] : p.rows.filter(function (r) { return filled(r) > 1 && /\d/.test(r[i]); }).map(function (r) { return r[i]; }).filter(function (x, k, a) { return a.indexOf(x) === k; });
  }
  /* How wide each column of a printed list is, in parts of 100: by what most of its cells need, so one long mark breaks and does not take the room of the description. An amount never breaks. */
  function widths(p) {
    var rows = p.rows.filter(function (r) { return filled(r) > 1 || r.length === 1; });
    var w = p.names.map(function (n, i) { var c = rows.map(function (r) { return r[i] || ''; }).filter(Boolean), all = c.every(plain), len = c.map(function (x) { return x.length; }), long = Math.max.apply(null, [0].concat(len)), mean = c.length ? len.reduce(function (s, x) { return s + x; }, 0) / c.length : 0, head = Math.max.apply(null, n.split(/[\s/-]+/).map(function (x) { return x.length; })); return Math.max(5, Math.min(10, head) + (all && p.names.length < 7 ? 4 : 1), all ? long + (p.names.length < 7 ? 4 : 2) : Math.min(34, long + 1, mean * 1.3 + 1)); });
    var sum = w.reduce(function (s, x) { return s + x; }, 0); return { chars: sum, of: w.map(function (x) { return Math.round(x / sum * 1000) / 10; }) };
  }

  /* ================================================================ export files. table: {name, above: [[value]] or none, cols: [text] or null for no heading, rows: [[value]]}. A value is text, a number, or {day: 'YYYY-MM-DD'} */
  var RISKY = /^[\s\u0000-\u001f]*[=+\-@\uff1d\uff0b\uff0d\uff20]/;      // what a spreadsheet would run as a formula, also in its wide form and behind blanks
  function risky(s) { return RISKY.test(s) || /^[\t\r\n]/.test(s); }
  function whole(t) { return (t.above || []).concat(t.cols ? [t.cols] : [], t.rows); }
  function csv(t) {
    function cell(v) { var s = v == null ? '' : v.day !== undefined ? v.day : String(v); if (typeof v !== 'number' && risky(s)) s = "'" + s; return /[",\r\n]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
    return '\ufeff' + whole(t).map(function (r) { return r.map(cell).join(','); }).join('\r\n') + '\r\n';
  }
  var CRC = null;
  function crc(b) { var c, i, k; if (!CRC) { CRC = []; for (i = 0; i < 256; i++) { c = i; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ c >>> 1 : c >>> 1; CRC[i] = c >>> 0; } } c = 0xFFFFFFFF; for (i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {      // stored, not packed: small files, and nothing to go wrong
    var enc = new TextEncoder(), parts = [], dir = [], off = 0;
    function n(v, w) { var o = [], i; for (i = 0; i < w; i++) o.push(v >>> 8 * i & 255); return o; }
    files.forEach(function (f) {
      var name = enc.encode(f[0]), b = enc.encode(f[1]), h = [].concat(n(20, 2), n(0x800, 2), n(0, 2), n(0, 2), n(33, 2), n(crc(b), 4), n(b.length, 4), n(b.length, 4), n(name.length, 2), n(0, 2));
      parts.push(new Uint8Array([80, 75, 3, 4].concat(h)), name, b); dir.push([h, name, off]); off += 30 + name.length + b.length;
    });
    var start = off; dir.forEach(function (d) { parts.push(new Uint8Array([80, 75, 1, 2].concat(n(20, 2), d[0], n(0, 2), n(0, 2), n(0, 2), n(0, 4), n(d[2], 4))), d[1]); off += 46 + d[1].length; });
    parts.push(new Uint8Array([80, 75, 5, 6].concat(n(0, 4), n(dir.length, 2), n(dir.length, 2), n(off - start, 4), n(start, 4), n(0, 2))));
    var out = new Uint8Array(off + 22), at = 0; parts.forEach(function (p) { out.set(p, at); at += p.length; }); return out;
  }
  function xlsx(t) {
    function x(s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function col(i) { return (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26); }
    function show(v) { return v == null ? '' : v.day !== undefined ? v.day : String(v); }
    function cell(v, r, c, head) {
      var ref = ' r="' + col(c) + r + '"', s = show(v); if (s === '') return '';
      if (typeof v === 'number') return '<c' + ref + '><v>' + v + '</v></c>';
      if (v.day !== undefined && /^\d{4}-\d\d-\d\d$/.test(v.day)) return '<c' + ref + ' s="2"><v>' + Math.round((Date.parse(v.day + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 864e5) + '</v></c>';
      return '<c' + ref + ' t="inlineStr" s="' + (head ? risky(s) ? 4 : 1 : risky(s) ? 3 : 0) + '"><is><t xml:space="preserve">' + x(s) + '</t></is></c>';      // text for good: a formula has no way in
    }
    var all = whole(t), top = t.cols ? (t.above || []).length : -1, H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/', O = M + 'officeDocument/2006/relationships', S = M + 'spreadsheetml/2006/main';
    return zip([
      ['[Content_Types].xml', H + '<Types xmlns="' + M + 'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', H + '<Relationships xmlns="' + M + 'package/2006/relationships"><Relationship Id="rId1" Type="' + O + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', H + '<workbook xmlns="' + S + '" xmlns:r="' + O + '"><sheets><sheet name="' + x(t.name.replace(/[\[\]:*?\/\\']/g, ' ').slice(0, 31)) + '" sheetId="1" r:id="rId1"/></sheets></workbook>'],
      ['xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="' + M + 'package/2006/relationships"><Relationship Id="rId1" Type="' + O + '/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="' + O + '/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', H + '<styleSheet xmlns="' + S + '"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" quotePrefix="1"/><xf numFmtId="49" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" quotePrefix="1"/></cellXfs></styleSheet>'],
      ['xl/worksheets/sheet1.xml', H + '<worksheet xmlns="' + S + '"><sheetViews><sheetView workbookViewId="0">' + (top < 0 ? '' : '<pane ySplit="' + (top + 1) + '" topLeftCell="A' + (top + 2) + '" activePane="bottomLeft" state="frozen"/>') + '</sheetView></sheetViews><cols>' + (all[0] || []).map(function (c, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + Math.min(44, Math.max(9, all.reduce(function (n, r) { return Math.max(n, show(r[i]).length); }, 0) + 2)) + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' +
        all.map(function (r, i) { return '<row r="' + (i + 1) + '">' + r.map(function (v, k) { return cell(v, i + 1, k, i === top); }).join('') + '</row>'; }).join('') + '</sheetData></worksheet>']
    ]);
  }
  /* A pasted amount is a number in Excel when the number, written back, is the same text, and short enough that Excel shows all of it. 5.50 and 007 are not, and stay as they are. A column is numbers only when every cell in it is. */
  function typed(s) { var t = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(s) ? s.replace(/,/g, '') : s; return t.length < 12 && /^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(t) && String(+t) === t ? +t : s; }
  function cut(s, most) { s = String(s); return s.length > most ? trim(s.slice(0, most - 1).replace(/[\ud800-\udbff]$/, '')) + '\u2026' : s; }
  /* The first few of many numbers, and how many more there are: a tag has room for so much. */
  function few(a, most) { var out = [], n = 0; a.some(function (x) { if (out.length && (out.length === 3 || n + x.length + 2 > most)) return true; out.push(cut(x, most)); n += x.length + 2; return false; }); return out.join(', ') + (a.length > out.length ? ' and ' + (a.length - out.length) + ' more' : ''); }

  /* ================================================================ names of files */
  var PARTS = [['po', 'PO number'], ['bol', 'BOL number'], ['load', 'Load number'], ['date', 'Date'], ['paper', 'Kind of paper'], ['lane', 'From and to']], KIND = { pod: 'POD', bol: 'BOL', ratecon: 'Rate confirmation', invoice: 'Invoice', securement_photo: 'Photo', packing: 'Packing list', sheet: 'Load sheet', ap: 'Accounts payable', gate: 'Gate pass', tags: 'Piece tags', photos: 'Photos' };
  /* More than one paper of a kind on a load: each gets a number, the oldest first, so a later one does not change the number of the ones before. */
  function numbered(docs) {
    var by = {}; docs.forEach(function (d) { var k = (KIND[d.type] || 'Paper') + '|' + (d.taken || ''); (by[k] = by[k] || []).push(d); });
    Object.keys(by).forEach(function (k) { by[k].sort(function (a, b) { var x = Date.parse(a.date) || 0, y = Date.parse(b.date) || 0; return x - y || (String(a.id) < String(b.id) ? -1 : 1); }).forEach(function (d, i) { d.nth = i + 1; d.of = by[k].length; }); }); return docs;
  }
  function paperWord(d) { return (KIND[d.type] || 'Paper') + (d.type === 'securement_photo' && d.taken ? ' ' + d.taken : '') + (d.of > 1 ? ' ' + d.nth : ''); }
  function clean(s) { return trim(String(s).replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e<>:"/\\|?*]+/g, '-').replace(/\s+/g, ' ')); }
  /* set: {parts: [key], by: ' '}. v: the value of each part. A part that is empty is left out; the kind of paper, with its number where a load has more than one, is always in the name and never cut, so two papers of one load never get one name. */
  function nameOf(set, v, was) {
    var parts = set && Array.isArray(set.parts) ? set.parts.filter(function (p, i, a) { return PARTS.some(function (x) { return x[0] === p; }) && a.indexOf(p) === i; }) : [], dot = /\.[A-Za-z0-9]{1,5}$/.exec(was || ''), out;
    if (!parts.length) return was; if (!parts.some(function (p) { return p !== 'paper' && clean(v[p] || ''); })) return was;      // nothing to name it by: our own name says more
    if (parts.indexOf('paper') < 0) parts = parts.concat('paper');
    var by = set.by === '_' || set.by === '-' ? set.by : ' ', w = parts.map(function (p) { return { p: p, s: clean(v[p] || '') }; }).filter(function (x) { return x.s; }), over = w.map(function (x) { return x.s; }).join(by).length - 140, big;
    while (over > 0 && (big = w.filter(function (x) { return x.p !== 'paper' && x.s.length > 1; }).sort(function (a, b) { return b.s.length - a.s.length; })[0])) { big.s = big.s.slice(0, -1); over--; }
    out = w.map(function (x) { return trim(x.s.replace(/[\ud800-\udbff]$/, '')); }).join(by).replace(/^[.\s]+|[.\s]+$/g, ''); if (/^(?:con|prn|aux|nul|com\d|lpt\d)$/i.test(out)) out = 'EFG ' + out;
    return out ? out + (dot ? dot[0] : '') : was;
  }

  /* ================================================================ what changed since the last look. o, n: two pictures of one load (snap), the older first */
  var RANK = ['open', 'covered', 'dispatched', 'pickup', 'loaded', 'delivered'];
  function changes(o, n, stageName) {
    var out = [], a = RANK.indexOf(o.s), b = RANK.indexOf(n.s);
    if (n.s !== o.s) { if (n.s === 'cancelled') out.push(['stage', 'This load was cancelled']); else if (b > a && b > 0) out.push(['stage', 'Stage: ' + stageName(n.s)]); }      // a step back says nothing here
    function other(x, y) { return !!x && x !== y && !(y && hours(x) !== hours(y) && x.split(',')[0] === y.split(',')[0]); }      // one side with no hours: the day is compared with the day
    function hours(x) { return /\d:\d\d/.test(x); }
    if (other(n.p, o.p) && b < 4) out.push(['', 'Pickup: ' + n.p]); if (other(n.d, o.d) && b < 5) out.push(['', 'Delivery: ' + n.d]);
    if (n.e && b < 5 && (!o.e || Math.abs(Date.parse(n.e) - Date.parse(o.e)) >= 18e5)) out.push(['', 'Expected arrival: ' + n.es]);
    if (n.sn && o.sn && n.sn !== o.sn) out.push(['', n.sn + ' stops on this load now']); if (n.sd && n.sd > (o.sd || 0)) out.push(['', n.sd + ' of ' + n.sn + ' stops done']);
    (n.al || []).forEach(function (x) { if ((o.al || []).indexOf(x) < 0) out.push(['', x]); });
    if (n.an != null && o.an != null && n.an > o.an) out.push(['', n.an - o.an === 1 ? 'We answered what you asked' : 'We answered ' + (n.an - o.an) + ' things you asked']);
    if (n.c && o.c !== null && n.c !== o.c) out.push(['', 'Carrier: ' + n.c]); if (n.t && o.t !== null && n.t !== o.t) out.push(['', 'Truck number: ' + n.t]);
    if (n.r && o.r != null && n.r !== o.r) out.push(['', 'Numbers on this load: ' + n.r]);
    return out;
  }

  var pure = { cells: cells, packing: packing, marksOf: marksOf, widths: widths, few: few, numbered: numbered, paperWord: paperWord, csv: csv, xlsx: xlsx, risky: risky, typed: typed, nameOf: nameOf, changes: changes, PARTS: PARTS };
  if (typeof module === 'object' && module.exports) { module.exports = pure; return; }

  /* ================================================================ what is kept on this device */
  var L = root.EFGLoad; if (!L) return;
  var FACT = 'efg-pp-', SET = 'efg-pset-', who = '', mem = null;      // FACT: goes at sign out. SET: stays. mem: the sample, nothing leaves the page
  function safe(fn) { try { return fn(); } catch (e) { return null; } }
  function keys() { return safe(function () { return Object.keys(localStorage).filter(function (k) { return k.indexOf(FACT) === 0; }); }) || []; }
  function get(k) { var v = mem ? mem[k] : who && safe(function () { return JSON.parse(localStorage.getItem(k + ':' + who)); }); return v && typeof v === 'object' ? v : null; }
  function put(k, v) { if (mem) { mem[k] = JSON.parse(JSON.stringify(v)); return true; } return !!who && safe(function () { localStorage.setItem(k + ':' + who, JSON.stringify(v)); return true; }) === true; }
  function owner(uid, co) { who = String(uid || '') + ':' + String(co || ''); keys().forEach(function (k) { if (k.indexOf(':' + uid + ':') < 0) safe(function () { localStorage.removeItem(k); }); }); }
  function wipe() { keys().forEach(function (k) { safe(function () { localStorage.removeItem(k); }); }); who = ''; }
  function keeps() { return mem ? 'In the sample it stays in this page only.' : 'Kept on this device, for you only, until you sign out.'; }
  function sets() { return mem ? keeps() : 'Kept on this device, for you and this company.'; }
  function trimmed(o, most) { var k = Object.keys(o); if (k.length > most) k.sort(function (a, b) { return o[a].at - o[b].at; }).slice(0, k.length - most).forEach(function (x) { delete o[x]; }); return o; }

  /* ================================================================ small readings of a load */
  var esc = L.esc, city = L.city, VISIT = 18e5;
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return [].slice.call((c || document).querySelectorAll(s)); }
  function key(l) { return l.uid || l.id; }
  function stageOf(l) { return l.facts ? L.stage(l.facts.milestone) : l.status; }
  function ref(l, kind) { return L.refsOf(l.refs).filter(function (r) { return r.kind === kind; }).map(function (r) { return r.value; }); }
  function stepAt(l, k) { return l.facts ? l.facts.steps.filter(function (s) { return s.key === k && s.done; })[0] || null : null; }
  function end(l, k) { var s = l.facts ? l.facts[k] || {} : l[k] || {}; return l.facts && s.from ? L.win(s.from, s.to) : L.fdate(s.date); }
  function dayOf(l, k) { var s = (l.facts ? l.facts[k] : l[k]) || {}; return l.facts && s.from && !isNaN(Date.parse(s.from)) ? L.dayIso(s.from) : s.date || ''; }
  function eta(l) { var t = l.facts ? l.facts.eta && l.facts.eta.at : l.expectedAt; return t && Date.parse(t) > Date.now() && !L.there(l) && !/^(delivered|cancelled)$/.test(stageOf(l)) ? t : ''; }
  function carrier(l) { var c = l.facts && l.facts.carrier; return c && trim(c.name) && RANK.indexOf(stageOf(l)) >= 1 ? { name: trim(c.name), usdot: /^\d{1,8}$/.test(trim(c.usdot)) ? trim(c.usdot) : '' } : null; }      // from Covered on, and only when the office sent it
  function truckNo(l) { var d = l.facts && l.facts.driver, r = RANK.indexOf(stageOf(l)); return d && r >= 2 && r < 5 ? trim(d.truck) : ''; }      // from Dispatched until Delivered
  function phone() { var t = $('.ab-tel'), m = t && /\(\d{3}\) \d{3}-\d{4}/.exec(t.textContent); return m ? { n: m[0], h: t.getAttribute('href') } : null; }
  function tel(p) { return '<a class="nb" href="' + esc(p.h) + '">' + p.n + '</a>'; }

  function snap(l) {
    var a = L.stops(l), e = eta(l), c = carrier(l);
    return { s: stageOf(l), p: a ? '' : end(l, 'pickup'), d: a ? '' : end(l, 'delivery'), e: e, es: e ? L.at(e) : '', sn: a ? L.total(l, a) : 0, sd: a ? a.filter(function (s) { return s.status === 'done'; }).length : 0, al: l.facts ? L.alerts(l).map(function (x) { return x[1]; }) : [],
      an: l.asks ? l.asks.filter(function (x) { return x.answered_at; }).length : null, c: !l.facts ? null : c ? c.name : '', t: l.facts ? truckNo(l) : null, r: L.refsOf(l.refs).filter(function (x) { return x.kind === 'po' || x.kind === 'bol'; }).map(function (x) { return x.value; }).join(', ') };
  }
  /* The look before this one. Within half an hour it is still the same visit, so a second look or Check again does not take the marks away. */
  /* The office did not send the dated facts this time: only the stage is news, and all else stays as it was last known. Our own list can be a step behind the facts, so it never takes the stage back. */
  function bare(n, was) { var o = {}, k; for (k in was) o[k] = was[k]; if (n.s === 'cancelled' || was.s !== 'cancelled' && RANK.indexOf(n.s) > RANK.indexOf(was.s)) o.s = n.s; return o; }
  function look(l) {
    var all = get(FACT + 'look') || {}, k = key(l), was = all[k], n = snap(l), t = Date.now(), base, i;
    if (was && was.s) { if (!l.facts) n = bare(n, was.s); for (i in n) if (n[i] === null) n[i] = was.s[i]; base = was.base && t - was.at < VISIT ? was.base : { at: was.at, s: was.s, papers: was.papers || null }; } else base = { at: t, s: n, papers: null };
    all[k] = { at: t, s: n, papers: was ? was.papers || null : null, base: base }; put(FACT + 'look', trimmed(all, 200));
    return { at: base.at, list: changes(base.s, n, L.stageName).filter(function (c) { return l.facts || c[0] === 'stage'; }) };
  }
  function lookPapers(l, docs) {      // -> the papers that were not there at the last look
    var all = get(FACT + 'look') || {}, e = all[key(l)], ids = docs.map(function (d) { return String(d.id); }), old; if (!e) return [];
    old = e.base && e.base.papers; e.papers = ids; if (!old) e.base.papers = ids; put(FACT + 'look', all);
    return old ? docs.filter(function (d) { return old.indexOf(String(d.id)) < 0; }) : [];
  }
  function newBox(view, l, at, list) {
    var b = $('#pp-new', view), ul; if (!list.length) return;
    if (!b) { var slot = $('.lt-new', view); b = document.createElement(slot ? 'details' : 'div'); b.id = 'pp-new'; b.innerHTML = (slot ? '<summary>' : '<p>') + '<b>New since you looked</b> <span>' + esc(L.at(new Date(at).toISOString())) + '</span>' + (slot ? '</summary>' : '</p>') + '<ul></ul>'; if (slot) slot.appendChild(b); else $('.lp-x', view).insertAdjacentElement('beforebegin', b); }
    ul = $('ul', b); list.forEach(function (x) { ul.insertAdjacentHTML('beforeend', '<li>' + esc(x) + '</li>'); }); if (b.localName === 'details') $('span', b).textContent = L.at(new Date(at).toISOString()) + ', ' + ul.children.length + (ul.children.length === 1 ? ' update' : ' updates');
  }

  function follows(l) { return (get(FACT + 'follow') || { list: [] }).list.indexOf(key(l)) >= 0; }
  function follow(l, on) { var a = (get(FACT + 'follow') || { list: [] }).list.filter(function (k) { return k !== key(l); }); if (on) a.push(key(l)); return put(FACT + 'follow', { list: a.slice(-200) }); }

  /* Moving tonight: loaded, the next stop is after this night, there was word of the truck in the last six hours, and HQ says yes (night_ok). Without that yes there is no line: HQ takes out what it holds back, so a clean load says nothing. steady, from EFGLoad.shown, is the second look. From 5 PM to 7:30 AM Central. */
  function tonight(l, now) {
    if (stageOf(l) !== 'loaded' || L.there(l)) return null; now = now || l.night && l.facts && Date.parse(l.facts.as_of) || Date.now();      // the sample has its own hour
    var f = l.facts, d = new Date(now), hm = d.toLocaleTimeString('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit' }), late = hm >= '17:00', early = hm < '07:30', today = L.dayIso(d.toISOString()), nx = L.nextStop(l), to, seen, i;
    if (!l.night && !late && !early) return null;
    if (!f || f.night_ok !== true || !f.steady || f.late || f.quiet_since || f.problem || nx && nx.status !== 'planned') return null;
    to = nx ? { t: nx.from, d: nx.from ? L.dayIso(nx.from) : nx.day, s: L.stopWhen(nx) + ', ' + city(nx) } : eta(l) ? { t: eta(l), d: L.dayIso(eta(l)), s: 'Expected ' + L.at(eta(l)) } : f.delivery && f.delivery.from ? { t: f.delivery.from, d: L.dayIso(f.delivery.from), s: end(l, 'delivery') } : { d: dayOf(l, 'delivery'), s: end(l, 'delivery') };
    if (!to.d || !l.night && !(late ? to.d > today : to.t ? Date.parse(to.t) > now : to.d >= today)) return null;
    seen = [f.word && f.word.at, f.place && f.place.at]; for (i = 0; i < f.steps.length; i++) if (f.steps[i].done) seen.push(f.steps[i].at);
    if (!seen.some(function (x) { return x && now - Date.parse(x) < 6 * 36e5; })) return null;
    return { next: to.s };
  }

  function missing(l, docs) { var s = stageOf(l), out = []; function no(k) { return !docs.some(function (d) { return d.type === k; }); } if (/^(loaded|delivered)$/.test(s) && no('bol')) out.push('BOL'); if (s === 'delivered' && no('pod')) out.push('POD'); return out; }
  function pairs(docs) { function at(w) { return docs.filter(function (d) { return d.type === 'securement_photo' && d.taken === w; }); } var a = at('pickup'), b = at('delivery'); return a.slice(0, Math.min(a.length, b.length)).map(function (x, i) { return [x, b[i]]; }); }

  /* ================================================================ columns of the list of loads */
  var COL = [['load', 'Load number', 1, function (l) { return l.id; }], ['po', 'PO number', 1, function (l) { return ref(l, 'po').join(', '); }], ['bol', 'BOL number', 1, function (l) { return ref(l, 'bol').join(', '); }], ['stage', 'Stage', 1, function (l) { return L.stageName(stageOf(l)); }],
    ['from', 'From', 1, function (l) { return city(l.origin); }], ['to', 'To', 1, function (l) { return city(l.dest); }], ['pickup', 'Pickup day', 1, function (l) { return { day: dayOf(l, 'pickup') }; }], ['delivery', 'Delivery day', 1, function (l) { return { day: dayOf(l, 'delivery') }; }],
    ['trailer', 'Trailer', 1, function (l) { return l.equipment || ''; }], ['eta', 'Expected arrival', 0, function (l) { var t = eta(l); return t ? L.at(t) : ''; }], ['stops', 'Stops', 0, function (l) { var a = L.stops(l); return a ? L.total(l, a) : 2; }],
    ['serial', 'Serial numbers', 0, function (l) { return ref(l, 'serial').join(', '); }], ['container', 'Container numbers', 0, function (l) { return ref(l, 'container').join(', '); }], ['mark', 'Piece marks', 0, function (l) { return ref(l, 'mark').join(', '); }]];
  function columns() {      // the saved order, and at its end what it does not know yet
    var s = get(SET + 'cols'), a = s && Array.isArray(s.list) ? s.list : [], out = [];
    function add(k, on, name) { var c = COL.filter(function (x) { return x[0] === k; })[0]; if (c && !out.some(function (x) { return x.k === k; })) out.push({ k: k, on: !!on, name: trim(name) || c[1], std: c[1], get: c[3] }); }
    a.forEach(function (x) { if (x) add(x.k, x.on, x.name); }); COL.forEach(function (c) { add(c[0], a.length ? 0 : c[2]); }); return out;
  }
  function table(loads) { var c = columns().filter(function (x) { return x.on; }); return { name: 'Loads', cols: c.map(function (x) { return x.name; }), rows: loads.map(function (l) { return c.map(function (x) { return x.get(l); }); }) }; }

  function save(data, name, type) { var url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type })), a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 5000); }
  function saveTable(t, name, kind) { if (kind === 'csv') save(csv(t), name + '.csv', 'text/csv;charset=utf-8'); else save(xlsx(t), name + '.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
  function fileName(doc, l, was) {
    var d = doc.date && !isNaN(Date.parse(doc.date)) ? /^\d{4}-\d\d-\d\d$/.test(doc.date) ? doc.date : L.dayIso(doc.date) : dayOf(l, doc.type === 'pod' ? 'delivery' : 'pickup'), po = ref(l, 'po')[0] || '', bol = ref(l, 'bol')[0] || '';
    return nameOf(get(SET + 'name'), { po: po && (/^PO(?![a-z])/i.test(po) ? po : 'PO ' + po), bol: bol && (/^BOL(?![a-z])/i.test(bol) ? bol : 'BOL ' + bol), load: l.id, date: d, lane: [city(l.origin), city(l.dest)].filter(Boolean).join(' to ').replace(/,/g, ''), paper: paperWord(doc) }, was);
  }

  /* ================================================================ the screens
   * make(o): o.view, o.app, o.sample, o.loads() -> Promise<{loads, answered}>, o.papers(load) -> Promise<docs>, o.every() -> Promise<[{load, docs}] or null>, o.open(doc) -> Promise<{blob, name}>, o.email
   * a doc: {id, type, name, date, taken}. docs.lost: nobody answered. */
  function make(o) {
    var view = o.view;      // o.app is put there after this: the frame needs this first
    var WHAT = { sheet: 'Load sheet', ap: 'For accounts payable', gate: 'Gate pass', tags: 'Piece tags', packing: 'Packing list', photos: 'Photos, before and after' };
    function to(l, w) { return '#/load/' + encodeURIComponent(key(l)) + (w ? '/' + w : ''); }
    function can(l, w, docs) { var s = stageOf(l); return w === 'sheet' ? !!(root.EFGSheet && l.facts) && s !== 'quote' : w === 'ap' ? s === 'delivered' : w === 'gate' ? L.ahead(l).length > 0 : w === 'tags' ? !/^(delivered|cancelled|quote)$/.test(s) : w === 'packing' ? !/^(cancelled|quote)$/.test(s) : pairs(docs).length > 0; }
    var SAY = { sheet: 'Everything about the load on one page.', ap: 'The POD, your PO and the dates on one page.', gate: 'One page for the guard.', tags: 'One tag for each piece.', packing: 'Paste rows from Excel, print a clean list.', photos: 'At the pickup and at the delivery, side by side.' };

    /* ---- on the load page: called once it is drawn. papers: the same answer the page itself waits for */
    function load(l, papers) {
      var live = o.app.now(), x = $('.lp-x', view), seen = look(l), n = tonight(l), p = phone(), over = /^(delivered|cancelled|quote)$/.test(stageOf(l)); if (!x) return;
      newBox(view, l, seen.at, seen.list.map(function (c) { return c[1]; }));
      if (seen.list.some(function (c) { return c[0] === 'stage'; })) { var now = $('.pt-steps [data-state=now] .pt-sn', view) || $('.pt-steps li:last-child[data-state=done] .pt-sn', view); if (now) now.insertAdjacentHTML('beforeend', ' <span class="pp-tag">New</span>'); }
      if (n) ($('.lp-now', view) || x).insertAdjacentHTML($('.lp-now', view) ? 'beforeend' : 'beforebegin', '<p class="pp-night"><b>Moving tonight.</b>' + ($('a[href^="tel:"]', view) ? ' Our direct line is on this page.' : p ? ' Direct line ' + tel(p) + '.' : '') + ' Contact Luke any time.' + (l.night ? ' <small>In the sample this always shows. On a real load, it shows in the evening and overnight.</small>' : '') + '</p>');
      if (!over || follows(l)) {
        var b = document.createElement('button'); b.className = 'pt-linkbtn'; b.id = 'pp-follow'; b.type = 'button'; paint(); x.insertBefore(b, $('#lp-xs', x));
        b.addEventListener('click', function () { var on = !follows(l), kept = follow(l, on); paint(); $('#lp-xs', x).textContent = !kept ? 'This browser does not let us keep it. Check its privacy settings.' : on ? 'You follow this load. It is under Following in Loads. ' + keeps() : 'You no longer follow this load.'; });
      }
      function paint() { var on = follows(l); b.textContent = on ? 'Stop following' : 'Follow this load'; }
      var s = document.createElement('section'), secs = $$('.pt-card > .pt-sec,.lt-side > .pt-sec', view), last = secs[secs.length - 1]; s.className = 'pt-sec'; s.innerHTML = '<details class="lp-more" id="pp-box"><summary><h3>Papers and prints</h3></summary><div id="pp-in"></div></details>';
      if (last && $('.lp-hist,.lp-more', last)) last.insertAdjacentElement('beforebegin', s); else $('.pt-card', view).appendChild(s);
      fill([], true); if (can(l, 'sheet')) { var pr = $('#ls-print', view); if (pr) { pr.href = to(l, 'sheet'); pr.hidden = false; } }
      papers.then(function (docs) {
        if (!live()) return; fill(docs); if (docs.lost) return; if (root.EFGShow) root.EFGShow.pod(view); if (root.EFGTrack) root.EFGTrack.photos(view, l, docs, o.open);
        var fresh = lookPapers(l, docs), by = {}; fresh.forEach(function (d) { by[d.name] = (by[d.name] || 0) + 1; var t = $$('.pt-dl', view).filter(function (z) { return z.getAttribute('data-doc') === String(d.id); })[0], li = t && t.closest('li'); if (li) $('.pt-dn b', li).insertAdjacentHTML('afterend', ' <span class="pp-tag">New</span>'); });
        newBox(view, l, seen.at, Object.keys(by).map(function (k) { return k + ' added' + (by[k] > 1 ? ' (' + by[k] + ')' : ''); }));
      });
      function fill(docs, wait) {
        var m = wait || docs.lost ? [] : missing(l, docs), h = m.length ? '<p class="pp-miss"><b>Papers still missing:</b> ' + m.join(', ') + '. We add each one as soon as we have it.</p>' : '';
        h += '<ul class="pp-list">' + Object.keys(WHAT).filter(function (w) { return can(l, w, docs); }).map(function (w) { return '<li><a href="' + to(l, w) + '"><b>' + WHAT[w] + '</b><span>' + SAY[w] + '</span></a></li>'; }).join('') + '</ul>';
        $('#pp-in', view).innerHTML = h + '<p class="ap-all"><a href="#/paperwork">Papers for all loads</a></p>';
      }
    }

    /* ---- one page to print */
    function logo() { var s = $('.ab-logo svg'); return s ? s.outerHTML.replace(/#FFFFFF/gi, '#14263D') : '<b>Engineered Freight Group</b>'; }
    function row(k, v) { return v ? '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>' : ''; }
    function top(t, l) { return '<div class="pp-top">' + logo() + '<div><h3>' + t + '</h3></div></div><p class="pp-no1"><span>Load number</span><b>' + esc(l.id) + '</b></p>'; }
    function foot() { var p = phone(); return '<p class="pp-foot">Engineered Freight Group' + (p ? ', ' + p.n : '') + '. Printed ' + esc(L.at(new Date().toISOString())) + '.' + (o.sample ? ' <b>Sample, not a real load.</b>' : '') + '</p>'; }
    var part = '';      // which tags are in this print: two prints of one load do not get one name
    function frame(l, w, body, acts) {
      o.app.mount('<div class="pp"><div class="pp-hide"><a class="more pt-back" href="' + to(l) + '">Back to load ' + esc(l.id) + '</a><div class="ap-h"><h2 data-focus tabindex="-1">' + WHAT[w] + '</h2></div></div>' + body + '</div>', 'load', WHAT[w] + ', load ' + l.id);
      $$('.pp-print', view).forEach(function (b) { b.addEventListener('click', function () { var t = document.title; document.title = (fileName({ type: w === 'packing' ? 'packing' : w }, l, '') || WHAT[w] + ' ' + l.id) + (w === 'tags' ? part : ''); window.print(); document.title = t; }); });
    }
    function acts(more) { return '<div class="fact pp-hide pp-acts"><button class="btn pp-print" type="button">Print</button>' + (more || '') + '<p class="err" id="pp-err" role="alert" hidden></p></div>'; }
    function lost() { return '<p class="pt-none">We could not get the paperwork just now. Go back to the load and try again.</p>'; }
    function down(b, d, l) {
      var err = $('#pp-err', view); b.addEventListener('click', function () { b.disabled = true; if (err) err.hidden = true; var live = o.app.now(); o.open(d).then(function (f) { b.disabled = false; if (live()) save(f.blob, fileName(d, l, f.name)); }).catch(function () { b.disabled = false; if (!live()) return; var e = err || b.parentNode.appendChild(Object.assign(document.createElement('span'), { className: 'err' })); e.setAttribute('role', 'alert'); e.textContent = 'That did not open. Try again in a minute.'; e.hidden = false; }); });
    }

    function sheet(l, docs) { frame(l, 'sheet', (docs.lost ? lost() : '') + acts() + root.EFGSheet.html(l, docs, { logo: logo(), tel: phone(), sample: o.sample })); }

    function ap(l, docs) {
      var files = docs.filter(function (d) { return d.type === 'pod'; }).concat(docs.filter(function (d) { return d.type === 'bol'; })).sort(function (a, b) { return (b.type === 'pod') - (a.type === 'pod') || a.nth - b.nth; }), pod = files.filter(function (d) { return d.type === 'pod'; }), got = stepAt(l, 'picked_up'), del = stepAt(l, 'delivered'), a = L.stops(l), g = l.facts && l.facts.agreed, c = g && +g.total_cents > 0 && +g.total_cents % 1 === 0 ? +g.total_cents : 0, po = ref(l, 'po');
      var rate = c ? '$' + (c / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',') : o.sample ? 'Sample: the rate you agreed to stands here' : '';
      frame(l, 'ap', (docs.lost ? lost() : '') + acts(files.map(function (d) { return '<button class="btn line" id="pp-' + d.type + (d.nth > 1 ? d.nth : '') + '" type="button">Download ' + (d.of > 1 ? '' : 'the ') + paperWord(d) + '</button>'; }).join('')) + '<div class="pp-sheet">' + top('For accounts payable', l) + '<dl class="pp-dl">' + row('Your PO', po.length ? '<b>' + esc(po.join(', ')) + '</b>' : 'No PO number on this load') + row('BOL number', esc(ref(l, 'bol').join(', '))) +
        row('Agreed rate', rate && '<b>' + rate + '</b>') + row('From', esc(city(l.origin))) + row('To', esc(city(l.dest))) + row('Stops', a ? String(L.total(l, a)) : '') + row('Trailer', esc(l.equipment)) + row('Picked up', got && got.at ? esc(L.at(got.at)) : '') + row('Delivered', del && del.at ? esc(L.at(del.at)) : 'Yes') +
        (docs.lost ? '' : row('Proof of delivery (POD)', pod.length ? 'On file' + (pod.length > 1 ? ', ' + pod.length + ' papers' : pod[0].date && L.at(pod[0].date) ? ', ' + esc(L.fdate(L.dayIso(pod[0].date))) : '') + '. Attach ' + (pod.length > 1 ? 'the files' : 'the file') + ' to this page.' : 'Not here yet. We add the POD as soon as we have it.')) + '</dl><p class="pp-small">This page is not an invoice.</p>' + foot() + '</div>');
      files.forEach(function (d) { down($('#pp-' + d.type + (d.nth > 1 ? d.nth : ''), view), d, l); });
    }

    function gate(l) {
      var at = L.ahead(l), i = 0, c = carrier(l), t = truckNo(l);
      function pass(s) {
        var all = L.stops(l), st = all && all.filter(function (x) { return (x.id || x.n) === s.id; })[0], when = s.from ? L.win(s.from, s.to) : s.day ? L.fdate(s.day) : '', po = ref(l, 'po'), bol = ref(l, 'bol');
        return top('Gate pass', l) + '<dl class="pp-dl pp-big">' + row(s.kind === 'pickup' ? 'Pickup' : 'Delivery', '<b>' + esc([s.site, s.city].filter(Boolean).join(', ')) + '</b>') + row('When', esc(when)) + row('PO', esc(po.join(', '))) + row('BOL number', esc(bol.join(', '))) + row('Freight', st && st.pieces ? esc(commas(st.pieces) + (st.pieces === 1 ? ' piece' : ' pieces') + (trim(st.what) ? ', ' + trim(st.what) : '')) : '') + row('Trailer', esc(l.equipment)) +
          row('Carrier', c ? '<b>' + esc(c.name) + '</b>' + (c.usdot ? ', USDOT ' + c.usdot : '') : '') + row('Truck number', t ? '<b>' + esc(t) + '</b>' : '') + '</dl><h4>Write in at the gate</h4><div class="pp-lines">' + (c ? [] : ['Carrier']).concat(t ? [] : ['Truck number'], ['Trailer number', 'Time in', 'Time out', 'Guard']).map(function (x) { return '<p><span>' + x + '</span></p>'; }).join('') + '</div>' + foot();
      }
      if (!at.length) { frame(l, 'gate', '<p class="pt-none">No pickup or delivery is ahead on this load.</p>'); return; }
      frame(l, 'gate', (at.length > 1 ? '<div class="msgf pp-hide pp-pick"><div class="fld"><label for="pp-gate">Which gate?</label><select id="pp-gate">' + at.map(function (s, k) { return '<option value="' + k + '">' + (s.kind === 'pickup' ? 'Pickup' : 'Delivery') + ', ' + esc([s.site, s.city].filter(Boolean).join(', ')) + '</option>'; }).join('') + '</select></div></div>' : '') + acts() + (c && t ? '' : '<p class="pp-hint pp-hide">' + (c ? 'We do not have the truck number here, so there is a line to write it in.' : 'We do not have the carrier or the truck number here' + (t ? '' : ' yet') + ', so there are lines to write them in.') + '</p>') + '<div class="pp-sheet" id="pp-pass">' + pass(at[i]) + '</div>');
      if ($('#pp-gate', view)) $('#pp-gate', view).addEventListener('change', function () { $('#pp-pass', view).innerHTML = pass(at[+this.value]); });
    }

    function pack(l) { var p = (get(FACT + 'pack') || {})[key(l)]; return p && p.raw ? packing(p.raw, p.head, p.names) : null; }
    function tags(l) {
      part = ''; var f = l.facts && l.facts.freight, n0 = f && +f.pieces > 0 && +f.pieces % 1 === 0 ? +f.pieces : 0, a = L.stops(l), drops = a ? a.filter(function (s) { return s.kind === 'delivery'; }).length : 1, po = few(ref(l, 'po'), 40);      // the number: from HQ, or the person types it. Never from a list or the stops
      frame(l, 'tags', '<div class="msgf pp-hide pp-pick"><div class="fr"><div class="fld"><label for="pp-n">How many pieces?</label><input id="pp-n" type="text" inputmode="numeric" maxlength="4" value="' + (n0 && n0 <= MOST ? n0 : '') + '" aria-describedby="pp-nh"></div><div class="fld"><label for="pp-size">Tags on a page</label><select id="pp-size"><option value="4">4 on a page</option><option value="1">1 on a page</option></select></div><div class="fld" id="pp-runs" hidden><label for="pp-run">Which tags to print</label><select id="pp-run"></select></div></div><p class="help" id="pp-nh">' + (n0 > MOST ? 'The load has ' + commas(n0) + ' pieces. This page makes tags for up to ' + commas(MOST) + '.' : n0 ? 'From the load.' : 'One tag prints for each piece.') + '</p></div>' + acts() + '<div id="pp-tags"></div><p class="pp-hint pp-hide" id="pp-more" role="status"></p>');
      function draw() {
        var n = /^\d+$/.test(trim($('#pp-n', view).value)) ? +$('#pp-n', view).value : 0, per = +$('#pp-size', view).value, h = '', i, k, okay = n > 0, sel = $('#pp-run', view), runs = Math.ceil(n / RUN), a0, z;
        if (+sel.getAttribute('data-n') !== n) { sel.setAttribute('data-n', n); sel.innerHTML = Array.apply(null, { length: runs }).map(function (x, j) { return '<option value="' + j + '">' + (j * RUN + 1) + ' to ' + Math.min(n, j * RUN + RUN) + '</option>'; }).join(''); $('#pp-runs', view).hidden = runs < 2; }
        a0 = okay ? +sel.value * RUN : 0; z = Math.min(n, a0 + RUN); part = runs > 1 ? ' ' + (a0 + 1) + ' to ' + z : '';
        $('.pp-print', view).disabled = !okay; $('#pp-more', view).textContent = !okay ? 'Type a number from 1 to ' + commas(MOST) + '.' : (runs > 1 ? RUN + ' tags at a time. This print is' + part + ' of ' + n + '. ' : '') + (z - a0 > per ? Math.ceil((z - a0) / per) + ' pages will print. The first one is shown.' : '');
        for (i = a0; okay && i < z; i += per) { h += '<div class="pp-tp" data-per="' + per + '">'; for (k = i; k < i + per && k < z; k++) h += '<div class="pp-tg">' + logo() + '<p class="pp-of"><b>' + (k + 1) + ' of ' + n + '</b></p><dl>' + row('Load', '<b>' + esc(l.id) + '</b>') + row('PO', po && '<b>' + esc(po) + '</b>') + row('To', drops === 1 ? esc(city({ city: cut(l.dest.city || '', 34), state: l.dest.state })) : '') + '</dl>' + (o.sample ? '<p class="pp-small">Sample</p>' : '') + '</div>'; h += '</div>'; }
        $('#pp-tags', view).innerHTML = h;
      }
      $('#pp-n', view).addEventListener('input', draw); $('#pp-size', view).addEventListener('change', draw); $('#pp-run', view).addEventListener('change', draw); draw();
    }

    var DEMO = 'Mark\tDescription\tQty\tLength\tWeight each (lb)\nB-12\tBeam W12x40\t4\t40 ft\t1,600\nB-13\tBeam W12x26\t6\t30 ft\t780\nP-01\tBase plate\t8\t2 ft\t145\nC-04\tColumn W10x49\t2\t28 ft\t1,372\nTotal\t\t20';
    function packs(l) {
      var all = get(FACT + 'pack') || {}, s = all[key(l)] || { raw: '', head: null, names: [] }, p, live = o.app.now();
      frame(l, 'packing', '<div class="msgf pp-hide pp-pick"><div class="fld"><label for="pp-raw">Paste the rows from your spreadsheet</label><textarea id="pp-raw" rows="5" spellcheck="false" autocapitalize="off" wrap="off" maxlength="60000" aria-describedby="pp-rh">' + esc(s.raw) + '</textarea></div><p class="help" id="pp-rh">Copy the cells in Excel or Sheets, with the heading row if there is one. ' + keeps() + ' It is not sent to us.</p>' + (o.sample ? '<p><button class="pt-linkbtn" id="pp-demo" type="button">Use sample rows</button></p>' : '') +
        '<p class="err" id="pp-bad" role="alert" hidden></p><div id="pp-opt" hidden><label class="pp-tick"><input type="checkbox" id="pp-head"> The list has a heading row</label><details class="pp-names"><summary>Column names</summary><div id="pp-cols"></div></details></div></div><div id="pp-out" hidden>' + acts('<button class="btn line" id="pp-xls" type="button">Download for Excel</button><button class="btn line" id="pp-csv" type="button">Download CSV</button><button class="pt-linkbtn" id="pp-clear" type="button">Empty the list</button>') + '<div class="pp-sheet" id="pp-sheet"></div></div>');
      function keep() { all = get(FACT + 'pack') || {}; s.at = Date.now(); if (trim(s.raw)) all[key(l)] = s; else delete all[key(l)]; return put(FACT + 'pack', trimmed(all, 40)); }
      function draw(cols) {
        p = packing(s.raw, s.head, s.names); var has = !p.bad && p.names.length > 0, bad = $('#pp-bad', view); bad.textContent = p.bad; bad.hidden = !p.bad; $('#pp-out', view).hidden = $('#pp-opt', view).hidden = !has; if (!has) return; $('#pp-head', view).checked = p.head;
        if (cols) $('#pp-cols', view).innerHTML = p.names.map(function (n, i) { return '<div class="fld"><label for="pp-c' + i + '">Column ' + (i + 1) + '</label><input id="pp-c' + i + '" data-i="' + i + '" type="text" maxlength="40" value="' + esc(n) + '"></div>'; }).join('');
        var po = ref(l, 'po'), bol = ref(l, 'bol'), w = widths(p), n = p.names.length;
        function tr(r, t) { return '<tr>' + (n > 1 && r[0] && filled(r) === 1 ? '<' + t + ' colspan="' + n + '">' + esc(r[0]) + '</' + t + '>' : r.map(function (c, i) { return '<' + t + (p.right[i] ? ' class="r"' : '') + '>' + esc(c) + '</' + t + '>'; }).join('')) + '</tr>'; }      // a line that stands alone gets the whole width
        $('#pp-sheet', view).innerHTML = top('Packing list', l) + '<dl class="pp-dl">' + row('PO', esc(po.join(', '))) + row('BOL number', esc(bol.join(', '))) + row('From', esc(city(l.origin))) + row('To', esc(city(l.dest))) + '</dl>' + (p.above.length ? '<div class="pp-above">' + p.above.map(function (r) { return '<p>' + esc(r.filter(Boolean).join(' ')) + '</p>'; }).join('') + '</div>' : '') +
          '<div class="pp-scroll" tabindex="0" role="region" aria-label="Packing list rows"><table' + (n > 6 ? ' class="wide"' : '') + '><colgroup>' + w.of.map(function (x) { return '<col width="' + x + '%">'; }).join('') + '</colgroup>' + (filled(p.names) ? '<thead>' + tr(p.names, 'th') + '</thead>' : '') + '<tbody>' + p.rows.map(function (r) { return tr(r, 'td'); }).join('') + '</tbody></table></div>' + foot();
        $('#pp-sheet table', view).style.minWidth = Math.round(w.chars * 0.62) + 'em';
      }
      function file(kind) { return function () { saveTable({ name: 'Packing list', above: p.above, cols: filled(p.names) ? p.names : null, rows: kind === 'csv' ? p.rows : p.rows.map(function (r) { return r.map(function (c, i) { return p.numbers[i] ? typed(c) : c; }); }) }, fileName({ type: 'packing' }, l, '') || 'Packing list ' + clean(l.id), kind); }; }
      function changed(cols) { draw(cols); if (!keep()) { $('#pp-bad', view).textContent = 'This browser does not let us keep the list. Print or download it before you leave.'; $('#pp-bad', view).hidden = false; } }
      $('#pp-raw', view).addEventListener('input', function () { if (!live()) return; s.raw = this.value; s.head = null; s.names = []; changed(true); });
      if (o.sample) $('#pp-demo', view).addEventListener('click', function () { $('#pp-raw', view).value = s.raw = DEMO; s.head = null; s.names = []; changed(true); });
      $('#pp-head', view).addEventListener('change', function () { s.head = this.checked; s.names = []; changed(true); });
      $('#pp-cols', view).addEventListener('input', function (e) { s.names[+e.target.getAttribute('data-i')] = e.target.value; changed(false); });
      $('#pp-clear', view).addEventListener('click', function () { s = { raw: '', head: null, names: [] }; $('#pp-raw', view).value = ''; changed(true); $('#pp-raw', view).focus(); });
      $('#pp-xls', view).addEventListener('click', file('xlsx')); $('#pp-csv', view).addEventListener('click', file('csv')); draw(true);
    }

    function photos(l, docs) {
      var a = pairs(docs), i = 0, live = o.app.now(), got = {};
      if (docs.lost || !a.length) { frame(l, 'photos', docs.lost ? lost() : '<p class="pt-none">There is no photo from both the pickup and the delivery yet.</p>'); return; }
      frame(l, 'photos', '<div class="fact pp-hide pp-acts"><button class="btn pp-print" type="button">Print</button>' + (a.length > 1 ? '<button class="btn line" id="pp-next" type="button">Next pair</button><span class="pp-hint" id="pp-at"></span>' : '') + '</div><div class="pp-sheet">' + top('Photos', l) + '<div class="pp-two" id="pp-two"></div>' + foot() + '</div>');
      function shot(d, name, k) {      // read into the page as data: the rules of the page let no other address in
        var f = $('#pp-f' + k, view); f.innerHTML = '<div class="pp-pic"><p>Getting the photo.</p></div><figcaption><b>' + name + '</b>' + (d.date && L.at(d.date) ? '<span>' + esc(L.at(d.date)) + '</span>' : '') + '<button class="pt-linkbtn pp-hide" type="button">Download</button></figcaption>'; down($('button', f), d, l);
        var mine = i; (got[d.id] = got[d.id] || o.open(d).then(function (r) { if (!/^image\/(jpeg|png|webp|gif)$/.test(r.blob.type)) throw new Error('no picture'); return new Promise(function (ok, bad) { var z = new FileReader(); z.onload = function () { ok(z.result); }; z.onerror = bad; z.readAsDataURL(r.blob); }); })).then(function (src) { if (!live() || mine !== i) return; var m = new Image(); m.alt = name + ', load ' + l.id; m.onerror = none; m.src = src; $('.pp-pic', f).innerHTML = ''; $('.pp-pic', f).appendChild(m); }).catch(function () { delete got[d.id]; none(); });
        function none() { if (live() && mine === i) $('.pp-pic', f).innerHTML = '<p>This photo can\u2019t be shown here. Download it instead.</p>'; }
      }
      function draw() { $('#pp-two', view).innerHTML = '<figure id="pp-f0"></figure><figure id="pp-f1"></figure>'; shot(a[i][0], 'Before, at the pickup', 0); shot(a[i][1], 'After, at the delivery', 1); if ($('#pp-at', view)) $('#pp-at', view).textContent = (i + 1) + ' of ' + a.length; }
      if ($('#pp-next', view)) $('#pp-next', view).addEventListener('click', function () { i = (i + 1) % a.length; draw(); }); draw();
    }

    function screen(w, l) {
      var live = o.app.now(), f = { sheet: sheet, ap: ap, gate: gate, tags: tags, packing: packs, photos: photos }[w];
      if (w !== 'photos' && !can(l, w, [])) { location.replace(to(l)); return; }
      if (w === 'ap' || w === 'photos' || w === 'sheet') o.papers(l).then(function (docs) { if (live()) f(l, numbered(docs)); }); else f(l);
    }

    /* ---- Paperwork, all loads: what is missing, and what is here */
    var FIRST = 20;
    function paperwork() {
      var live = o.app.now(); o.app.mount('<div class="ap-h"><h2 data-focus tabindex="-1">Papers</h2></div><div id="pp-all"><p class="ap-wait">Getting your paperwork.</p></div>', 'paperwork', 'Papers');
      o.every().catch(function () { return null; }).then(function (rows) {
        if (!live()) return; var box = $('#pp-all', view), miss, have, set = '<p class="ap-all"><a href="#/settings/prints">File names and export columns</a></p>';
        if (!rows) { box.innerHTML = '<section class="ap-p ap-note"><h3>We can\u2019t show your paperwork right now</h3><p>Something went wrong on the way to our office. Try again in a minute.</p><button class="btn line" type="button">Try again</button></section>'; $('button', box).addEventListener('click', paperwork); return; }
        if (rows.linked === false) { box.innerHTML = '<section class="ap-p ap-note" id="pp-unlinked"><h3>We are connecting your loads.</h3><p>Until then we send updates by email. You can ask for a quote right now.</p><a class="btn" href="#/quotes/new">Get a quote</a></section>'; return; }      // no company yet: the same words as on Loads
        rows.forEach(function (r) { numbered(r.docs); }); miss = rows.map(function (r) { return { l: r.load, m: r.load.told === false ? [] : missing(r.load, r.docs) }; }).filter(function (r) { return r.m.length; }); have = rows.filter(function (r) { return r.docs.length; });
        function name(l) { var r = L.refs(l); return '<a href="' + to(l) + '"><b>' + esc(l.id) + '</b></a> ' + r + (L.lane(l) ? '<span>' + esc(L.lane(l)) + '</span>' : ''); }
        function mores(n) { return n > FIRST ? '<button class="pt-linkbtn pp-rest" type="button">Show all ' + n + '</button>' : ''; }
        function hide(i) { return i >= FIRST ? ' hidden' : ''; }
        box.innerHTML = '<section class="ap-p"><h3>Papers still missing</h3>' + (miss.length ? '<ul class="pp-rows">' + miss.map(function (r, i) { return '<li' + hide(i) + '><div>' + name(r.l) + '</div><p class="pp-m">' + r.m.join(', ') + '</p></li>'; }).join('') + '</ul>' + mores(miss.length) + '<p class="pt-none">We add each one as soon as we have it. A BOL counts from the time it is loaded, a proof of delivery (POD) from the delivery.</p>' : '<p class="pt-none">Nothing is missing on the loads we have here.</p>') + '</section>' +
          '<section class="ap-p"><h3>Papers by load</h3>' + (have.length ? '<ul class="pp-rows">' + have.map(function (r, i) { return '<li' + hide(i) + '><div>' + name(r.load) + '</div><div class="pp-btns">' + r.docs.map(function (d, k) { var t = paperWord(d); return '<button class="btn line" type="button" data-r="' + i + '" data-d="' + k + '"><span class="pt-sr">Download </span>' + esc(t) + '<span class="pt-sr"> for ' + esc(r.load.id) + '</span></button>'; }).join('') + '</div></li>'; }).join('') + '</ul>' + mores(have.length) : '<p class="pt-none">No paperwork yet. It shows here as your loads move.</p>') + set + '</section>';
        $$('.pp-btns .btn', box).forEach(function (b) { var r = have[+b.getAttribute('data-r')]; down(b, r.docs[+b.getAttribute('data-d')], r.load); });
        $$('.pp-rest', box).forEach(function (b) { b.addEventListener('click', function () { $$('li[hidden]', b.parentNode).forEach(function (x) { x.hidden = false; }); b.remove(); }); });
      });
    }

    /* ---- under the list of loads. now(): the loads that are in view */
    function under(box, now) {
      box.innerHTML = '<div class="lp-x"><span>Download this list</span><button class="pt-linkbtn" id="pp-lx" type="button">Excel</button><button class="pt-linkbtn" id="pp-lc" type="button">CSV</button><a href="#/settings/prints">Pick the columns</a><a href="#/paperwork">Papers</a></div>';
      function go(kind) { return function () { saveTable(table(now()), 'EFG loads ' + L.today(), kind); o.app.say('Downloaded.'); }; } $('#pp-lx', box).addEventListener('click', go('xlsx')); $('#pp-lc', box).addEventListener('click', go('csv'));
    }

    /* ---- Account: one part, two settings that open */
    var EX = { id: 'EFG-1024', refs: [{ kind: 'po', value: '4471' }, { kind: 'bol', value: '7730-31' }], origin: { city: 'Gary', state: 'IN' }, dest: { city: 'Tulsa', state: 'OK' }, delivery: {}, pickup: {} };
    function settings() {
      var s = get(SET + 'name') || {}, parts = s.parts || [];
      function sel(i) { return '<div class="fld"><label for="pp-p' + i + '">' + ['First', 'Then', 'Then', 'Last'][i] + '</label><select id="pp-p' + i + '" class="pp-part"><option value="">' + (i ? 'Nothing more' : 'Keep the name it comes with') + '</option>' + PARTS.map(function (p) { return '<option value="' + p[0] + '"' + (parts[i] === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select></div>'; }
      return ['prints', 'Papers and prints', '<p>How your downloads are named, and which columns your export has. ' + sets() + '</p><details class="lp-more" id="pp-names"><summary><b>Names of the files you download</b></summary><div class="msgf"><div class="fr">' + [0, 1, 2, 3].map(sel).join('') + '</div><div class="fld pp-by"><label for="pp-by">Between them</label><select id="pp-by"><option value=" ">A space</option><option value="-"' + (s.by === '-' ? ' selected' : '') + '>A dash</option><option value="_"' + (s.by === '_' ? ' selected' : '') + '>An underscore</option></select></div><p class="pp-ex" id="pp-ex" role="status"></p></div></details>' +
        '<details class="lp-more" id="pp-colbox"><summary><b>Columns of your export</b></summary><p class="pp-hint">Tick what you want, type your own name for it, and move it up or down. Excel and CSV both follow.</p><ul class="pp-colset" id="pp-colset"></ul><p class="pt-none" id="pp-colsay" role="status"></p><button class="pt-linkbtn" id="pp-std" type="button">Back to standard</button></details>'];
    }
    function bindSettings(open) {
      var list = columns(), ul = $('#pp-colset', view), say = $('#pp-colsay', view); if (!ul) return; if (open) { $('#pp-names', view).open = true; $('#pp-colbox', view).open = true; }
      function names(first) {
        var parts = $$('.pp-part', view).map(function (x) { return x.value; }), off = !parts[0]; $$('.pp-part', view).forEach(function (x, i) { if (i) x.disabled = off; }); $('#pp-by', view).disabled = off;
        var set = { parts: off ? [] : parts.filter(function (x, i, a) { return x && a.indexOf(x) === i; }), by: $('#pp-by', view).value }, kept = first || put(SET + 'name', set);
        $('#pp-ex', view).textContent = !kept ? 'This browser does not let us keep it. Check its privacy settings.' : off ? 'Each file keeps the name it comes with.' : 'A POD will be named: ' + nameOf(set, { po: 'PO ' + EX.refs[0].value, bol: 'BOL ' + EX.refs[1].value, load: EX.id, date: L.today(), paper: 'POD', lane: 'Gary IN to Tulsa OK' }, 'pod.pdf') + (set.parts.indexOf('paper') < 0 ? '. The kind of paper is always added at the end.' : '');
      }
      $$('.pp-part', view).concat($('#pp-by', view)).forEach(function (x) { x.addEventListener('change', function () { names(); }); }); names(true);
      function keep(t) { var kept = put(SET + 'cols', { list: list.map(function (c) { return { k: c.k, on: c.on, name: c.name === c.std ? '' : c.name }; }) }); say.textContent = kept ? t || 'Saved.' : 'This browser does not let us keep it. Check its privacy settings.'; }
      function draw() {
        ul.innerHTML = list.map(function (c, i) { return '<li data-i="' + i + '"><input type="checkbox" aria-label="Show ' + c.std + '"' + (c.on ? ' checked' : '') + '><input type="text" maxlength="40" value="' + esc(c.name) + '" aria-label="Your name for ' + c.std + '"><button type="button" data-m="-1" aria-label="Move ' + c.std + ' up"' + (i ? '' : ' disabled') + '><i></i></button><button type="button" data-m="1" aria-label="Move ' + c.std + ' down"' + (i < list.length - 1 ? '' : ' disabled') + '><i></i></button></li>'; }).join('');
      }
      ul.addEventListener('change', function (e) { var c = list[+e.target.closest('li').getAttribute('data-i')]; if (e.target.type === 'checkbox') { c.on = e.target.checked; if (!list.some(function (x) { return x.on; })) { c.on = e.target.checked = true; say.textContent = 'Keep one column at least.'; return; } } else { c.name = trim(e.target.value) || c.std; e.target.value = c.name; } keep(); });
      ul.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var i = +b.parentNode.getAttribute('data-i'), m = +b.getAttribute('data-m'), c = list.splice(i, 1)[0], n = i + m; list.splice(n, 0, c); draw(); keep(c.name + ' is column ' + (n + 1) + ' now.'); var x = $('li[data-i="' + n + '"] [data-m="' + m + '"]', ul); if (x.disabled) x = $('li[data-i="' + n + '"] [data-m="' + -m + '"]', ul); x.focus(); });
      $('#pp-std', view).addEventListener('click', function () { put(SET + 'cols', { list: [] }); list = columns(); draw(); say.textContent = 'Back to standard.'; }); draw();
    }
    return { load: load, screen: screen, has: function (w) { return Object.prototype.hasOwnProperty.call(WHAT, w); }, paperwork: paperwork, under: under, settings: settings, bindSettings: bindSettings, fileName: fileName, follows: follows, words: function (l) { var p = pack(l); return p ? marksOf(p) : []; }, seed: function (l, s, at) { var all = get(FACT + 'look') || {}, n = snap(l), k; for (k in s) n[k] = s[k]; all[key(l)] = { at: at, s: n, papers: s.papers || null }; put(FACT + 'look', all); } };
  }
  root.EFGPapers = { make: make, owner: owner, wipe: wipe, inPage: function () { mem = mem || {}; }, numbered: numbered, tonight: tonight, pure: pure };
})(typeof window === 'object' ? window : this);
