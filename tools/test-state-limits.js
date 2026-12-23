// The state limits table, the pages made from it, and the route check against loads worked by hand.
// node tools/test-state-limits.js   (no browser needed)
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
const T = JSON.parse(fs.readFileSync(path.join(root, 'assets/state-limits.json'), 'utf8')), R = require('../assets/state-limits-check.js'), M = require('./make-state-pages.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const codes = Object.keys(T.states), day = /^20\d\d-\d\d-\d\d$/;

// every number has an official page, a place on it and the day it was opened
ok(codes.length === 51, 'a row for every state and DC, got ' + codes.length);
const GOV = /\.(gov|us)(:\d+)?\/|^https:\/\/(www\.modot\.org|www\.scdot\.org|fdotwww\.blob\.core\.windows\.net\/sitefinity|media\.ark\.org\/ardot)\//;   // MoDOT, SCDOT, and where Florida and Arkansas DOT keep their files
for (const [k, s] of Object.entries(T.sources)) {
  ok(/^https:\/\//.test(s.url) && GOV.test(s.url), k + ' is not an official address: ' + s.url);
  ok(s.title && s.publisher && day.test(s.opened), k + ' lacks a title, a publisher or the day it was opened');
  ok(!s.savedCopy || day.test(s.savedCopy) && s.savedCopy <= s.opened, k + ' saved copy date');
}
const cond = x => typeof x === 'string' && x.length > 5;
const cited = (f, m) => ok(f && T.sources[f.src] && f.at && f.at.length > 3, m + ' has no source or place');
for (const c of codes) {
  const s = T.states[c];
  ok(GOV.test(s.office.url + '/') && s.office.name, c + ' permit office link');
  ok(R.LIMITS.every(k => k in s.limits), c + ' lists every limit, null when not verified');
  for (const k of R.LIMITS) {
    const l = s.limits[k]; if (!l) continue;
    cited(l, c + ' ' + k); ok(l.max === null && k === 'overall' || Number.isInteger(l.max) && l.max > (k === 'gross' ? 40000 : 90), c + ' ' + k + ' number');
    ok(l.max === null && !l.open || k === 'gross' && l.condition === null || cond(l.condition), c + ' ' + k + ' has no condition and does not say so');
    ok(!('where' in l), c + ' ' + k + ' keeps its condition under an old name');
    if (l.lower) { ok((l.max === null || l.lower.max < l.max) && cond(l.lower.condition), c + ' ' + k + ' lower figure'); if (l.lower.src) cited(l.lower, c + ' ' + k + ' lower'); }
  }
  for (const f of s.notes) cited(f, c + ' note');
  for (const k of R.LIMITS) for (const f of (s.limits[k] || {}).also || []) cited(f, c + ' ' + k + ' second source');
  ok(Object.keys(s).sort().join() === 'limits,name,notes,office', c + ' holds something other than limits: ' + Object.keys(s));
}

// a page only with the state's own four numbers and three notes, and every page the same as the table
const own = x => x && !x.federal, four = c => { const s = T.states[c], l = s.limits; return !!(own(l.width) && own(l.height) && (own(l.trailer) || own(l.overall) && l.overall.max) && own(l.gross) && s.notes.length > 2); };
const pages = fs.readdirSync(root).filter(f => /^size-weight-limits-(?!by-state).*\.html$/.test(f));
for (const f of pages) ok(codes.some(c => M.slug(c) === f && four(c)), f + ' has not earned a page');
ok(pages.length === M.FULL.length, 'pages ' + pages.length + ' for ' + M.FULL.length + ' states');
ok(!fs.readdirSync(root).some(f => /^oversize-(state-rules|permits-(?!guide))/.test(f)), 'an old page is still there');
try { execFileSync(process.execPath, [path.join(__dirname, 'make-state-pages.js'), '--check']); ok(true); } catch (e) { ok(false, 'run tools/make-state-pages.js: ' + e.stdout); }

// THE RULING ON CONDITIONS: a limit never appears without its condition, or the words that the page states none
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), cap = t => t[0].toUpperCase() + t.slice(1);
const words = (k, l) => R.when(k, l) === R.NONE ? cap(R.NONE) : 'If: ' + esc(R.when(k, l));
{ const t = read('size-weight-limits-by-state.html'), tab = t.slice(t.indexOf('id="sizes"'), t.indexOf('id="partial"'));
  for (const c of codes) {
    const row = tab.split('<tr role="row">').find(x => x.includes('>' + T.states[c].name + '</a></th>')), own = M.FULL.includes(c) ? read(M.slug(c)) : t.slice(t.indexOf('id="s-' + c + '"')).split('</details>')[0];
    for (const k of R.LIMITS) { const l = T.states[c].limits[k]; if (!l) continue;
      const num = l.max == null ? '<b>No limit</b>' : '<b class="num">' + R.say(k, l.max) + '</b>';
      if (l.max != null || l.open) ok(own.includes(num + '<span class="but">' + words(k, l) + '</span>'), c + ' ' + k + ' on its page lacks the condition next to the number');
      if (l.max != null) ok(new RegExp(R.say(k, l.max).replace(/[.]/g, '.') + '</a>[^<]*<span class="but">').test(row) && row.includes(words(k, l)), c + ' ' + k + ' in the table lacks its condition');
      if (l.lower) ok(own.includes(esc(l.lower.condition)) && (k === 'overall' && l.open === undefined && l.max == null || row.includes(esc(l.lower.condition)) || k === 'overall'), c + ' ' + k + ' lower figure lacks its condition');
    }
  } }

// THE RULING ON WEIGHT: every gross weight ends with one axle clause, added by the builder and the script and never typed, on the page, in the table row and on the card
const STATE = "the axles meet the state's axle weight and spacing limits", FED = 'the axles meet the federal bridge formula', ENDS = new RegExp('(' + STATE + '|' + FED + ')$');
{ const t = read('size-weight-limits-by-state.html'), tab = t.slice(t.indexOf('id="sizes"'), t.indexOf('id="partial"')), plain = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  // each figure in its own span: the first condition after the number, and the smaller figure
  const spans = h => (h.match(/<span class="but">.*?<\/span>/g) || []).map(x => x.replace(/<[^>]+>/g, '')), isIf = x => /^If: |^[\d,]+ lb /.test(x);
  let seen = 0;
  for (const c of codes) {
    const g = T.states[c].limits.gross, has = M.FULL.includes(c), own = has ? read(M.slug(c)) : t.slice(t.indexOf('id="s-' + c + '"')).split('</details>')[0];
    const cell = (tab.split('<tr role="row">').find(x => x.includes('>' + T.states[c].name + '</a></th>')).match(/<td role="cell" data-k="Weight">(.*?)<\/td>/) || [])[1];
    ok(!/no condition stated/i.test(cell), c + ' weight in the table says no condition stated');
    if (g) {
      seen++;
      const mine = has ? own.match(/<td role="cell">Gross weight<\/td><td role="cell" data-k="Limit">(.*?)<\/td>/)[1] : own.split('<b>Gross weight</b>')[1].split('</li>')[0], figs = g.lower ? 2 : 1;
      for (const [where, h] of [['page', mine], ['table', cell]]) { const f = spans(h).filter(isIf); ok(f.length === figs && f.every(x => ENDS.test(x) && x.split('the axles meet').length === 2), c + ' ' + where + ' weight does not end with one axle clause: ' + f.join(' | ')); }
      ok(!/no condition stated/i.test(mine), c + ' weight on its page says no condition stated');
      for (const x of [g, g.lower].filter(Boolean)) {
        const fed = /^Interstates(, the federal figure)?$/.test(x.condition || '');
        ok(R.when('gross', x).endsWith(fed ? FED : STATE) && (x.src !== 'FHWA_QA' || fed), c + ' has the wrong axle clause: ' + R.when('gross', x));
        ok(!/axles? (meet|limit|weight)|far enough|spac(ed|ing)|no condition/i.test(x.condition || ''), c + ' types an axle clause in the table: ' + x.condition); ok(!x.rest, c + ' marks a weight as fitting either way');
        ok(!/^Interstates/.test(x.condition || '') || fed || c === 'KY', c + ' names Interstates first but is not taken as an Interstate figure');
      }
      ok(!g.lower || g.lower.condition, c + ' smaller weight has no road or truck');
    }
    // any typed weight: never a plain within, and the card says the clause, each one once
    const tries = new Set([1000, 5000, 40000]); for (let x = 44000; x <= 140000; x += 2000) tries.add(x); for (const x of [g && g.max, g && g.lower && g.lower.max]) if (x) [x - 1, x, x + 1].forEach(y => tries.add(y));
    for (const x of tries) for (const extra of [{}, { width: 90 }]) {
      const r = R.checkState(T.states[c], Object.assign({ gross: x }, extra)), q = r.limits.find(l => l.kind === 'gross');
      ok(r.verdict !== 'ok' && q.result === (g ? x > g.max ? (g.measured ? 'depends' : 'over') : g.lower && x > g.lower.max ? 'depends' : 'if' : 'unknown'), c + ' at ' + x + ' lb: ' + r.verdict + ' ' + q.result);
      if (!g) continue;
      const say = R.tell(T.states[c].name, q), line = g.measured && x > g.max ? say.replace(' ' + g.measured, '') : say;
      ok(ENDS.test(line.replace(/\.$/, '')) && [STATE, FED].every(k => say.split(k).length <= 2) && !/no condition|null|undefined/.test(say), c + ' card at ' + x + ' lb: ' + say);
      const two = g.lower && x <= g.max; if (two && R.axles(g.lower) !== R.axles(g)) ok(say.includes(FED) && say.includes(STATE), c + ' card needs both clauses: ' + say);
    }
    // a whole truck's weight in the fine print
    for (const n of T.states[c].notes) if (M.heavy(n.text)) ok(own.includes(esc(n.text) + '</p><span class="but">If: ' + STATE), c + ' note lacks the axle clause: ' + n.text);
  }
  ok(seen === 48, 'weights read: ' + seen);
  for (const c of codes) for (const n of T.states[c].notes) for (const m of n.text.match(/\d{2,3},\d{3} lb/g) || []) ok(parseInt(m.replace(',', ''), 10) < 40000 || M.heavy(n.text), c + ' note weight');
}
ok(read('heavy-haul.html').includes('<h3>The escorts</h3><p>An oversize load may need escorts, the permit office decides.</p>'), 'heavy haul has the ruled escort line');

// THE RULING: no escort, police or travel-hour rule in public. Only the one plain line may use those words.
const RULE = /escort|police|pilot car|patrol(?!, the state's permit office| Commercial Carrier| E-Permits)|law enforcement|\bflag|amber|height pole|daylight|sunrise|sunset|curfew|rush hour|holiday|weekend|night|\b\d+(:\d\d)? ?[AP]M\b|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day/i;
const strip = t => t.split(M.ESCORT).join(' ').replace(/https?:[^"'\s)]+/g, ' ');
const bad = t => { const m = strip(t).match(RULE); return m && strip(t).slice(Math.max(0, m.index - 40), m.index + 60).replace(/\s+/g, ' '); };
const flat = JSON.stringify(T.states) + JSON.stringify(T.sources);
ok(!bad(flat), 'the public table states a rule it must not: ' + bad(flat));
for (const f of ['assets/state-limits-check.js', 'assets/state-limits-route.js']) { const t = fs.readFileSync(path.join(root, f), 'utf8').replace(/ESCORT/g, ''); ok(!bad(t), f + ': ' + bad(t)); }
for (const f of pages.concat('size-weight-limits-by-state.html')) {
  const h = fs.readFileSync(path.join(root, f), 'utf8'), head = h.slice(0, h.indexOf('</head>')), main = h.slice(h.indexOf('<main'), h.indexOf('</main>'));
  const ld = (head.match(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g) || []).join(' '), meta = (head.match(/<title>.*?<\/title>|<meta [^>]*>/g) || []).join(' ');
  ok(!/escort|police|travel hour|permit rules/i.test(ld + meta), f + ' title, description or structured data');
  ok(!bad(main), f + ' states a rule: ' + bad(main));
  ok(main.includes(M.ESCORT), f + ' lacks the plain line');
}
for (const c of codes) { const h = fs.readFileSync(path.join(root, M.FULL.includes(c) ? M.slug(c) : 'size-weight-limits-by-state.html'), 'utf8'); ok(h.includes(M.ESCORT + ' <a href="' + T.states[c].office.url.replace(/&/g, '&amp;') + '"'), c + ' plain line with its permit office'); }

// the escort draft is not verified, and this whole folder is the website: the draft lives outside it
const walk = d => fs.readdirSync(path.join(root, d), { withFileTypes: true }).flatMap(e => e.name === '.git' || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk('.')) {
  ok(!/escort/i.test(path.basename(f)), f + ' is an escort file in the website folder');
  if (/\.(html|js|json|css|xml|txt|md|yml|svg|py)$/.test(f) && f !== path.join('tools', 'test-state-limits.js')) { const s = read(f); ok(!/state-escorts|escorts-draft|DRAFT NOT VERIFIED/.test(s), f + ' names or holds the draft'); }
}
// every public page keeps to the ruling too, overview/ and its PDFs included: escorts may be named, a rule may not be stated
const HOURS = /pilot car|rotating|flashing|daylight|day ?time|sunrise|sunset|holiday|blackout|curfew|weekend|\bnights?\b|\bnoon\b|until \d+ ?[AP]M|escorts? (?:cars? )?(?:in front|behind|at larger|as it grows)|larger (?:sizes|widths)/gi;
// about answering the phone, tracking and a crew's own hours, not about when a load may move
const FINE = ['we answer nights and weekends', 'Nights and weekends', 'the night or day the crew sets it', 'nights and weekends included'];
const hours = t => { t = FINE.reduce((x, f) => x.split(f).join(' '), t.replace(/\s+/g, ' ')); const m = HOURS.exec(t); HOURS.lastIndex = 0; return m && t.slice(Math.max(0, m.index - 50), m.index + 60); };
const html = walk('.').filter(f => f.endsWith('.html'));
ok(html.length > 60 && html.some(f => f.startsWith('overview')), 'every public page is read, got ' + html.length);
for (const f of html) {
  const s = read(f); ok(!hours(s), f + ' states a travel or escort rule: ' + hours(s));
  ok(!(s.match(/<title>.*?<\/title>|<meta [^>]*>|"description": ?"[^"]*"/g) || []).some(m => /escort/i.test(m)), f + ' names escorts in its title or description');
}
ok(hours('Many states hold oversize loads to daylight') && hours('escorts at larger sizes') && !hours('we answer nights and weekends.'), 'the travel-hour search finds what it should');
for (const f of walk('.').filter(f => f.endsWith('.pdf'))) { let t; try { t = execFileSync('pdftotext', ['-layout', path.join(root, f), '-'], { encoding: 'utf8' }) + execFileSync('pdftotext', [path.join(root, f), '-'], { encoding: 'utf8' }); } catch (e) { console.log('pdftotext is missing, PDFs not read'); break; } ok(!hours(t), f + ' states a travel or escort rule: ' + hours(t)); }
{ const s = read('oversize-permits-guide.html'); ok(s.includes(M.ESCORT) && s.includes('<a href="' + T.states.MI.office.url + '">'), 'the guide has the plain line and the MDOT permit office'); ok(s.includes('A single trip costs $15 over size at legal weight, $50 over weight.'), 'the Michigan permit price line is as it was'); }

const map = read('sitemap.xml');
for (const f of pages.concat('size-weight-limits-by-state.html')) {
  const h = read(f), main = h.slice(h.indexOf('<main'), h.indexOf('</main>')), t = main.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  ok(map.includes('efg-usa.com/' + f + '<'), f + ' is not in the sitemap');
  ok(/Rules change\./.test(t) && /Dec(ember)? 23, 2026/.test(t), f + ' caveat and check date');
  ok(!/\$|\bfees?\b|\bprices?\b|\bcosts?\b|broker|\bpartner|\bdesk\b|\bfounder|\u2014|no permit needed|without getting a permit/i.test(t), f + ' wording: ' + (t.match(/.{20}(\$|\bfees?\b|\bprices?\b|\bcosts?\b|broker|\bpartner|\bdesk\b|\u2014).{20}/i) || [''])[0]);
  ok(!/\(?\d{3}\)?[ -]\d{3}-\d{4}/.test(t), f + ' phone number');
  ok((h.match(/<title>(.*?)<\/title>/)[1].replace(/&amp;/g, '&')).length <= 62, f + ' title length');
  for (const m of main.matchAll(/href="([^"#:]+\.html)/g)) ok(fs.existsSync(path.join(root, m[1])), f + ' links to missing ' + m[1]);
}
const table = read('size-weight-limits-by-state.html');
for (const c of codes) if (!M.FULL.includes(c)) ok(table.includes('id="s-' + c + '"'), c + ' has no line in the last section');
ok((table.match(/Not verified, <a href=/g) || []).length > 25, 'missing numbers say so and link to the state');
for (const f of ['oversize-permits-guide.html', 'heavy-haul.html', 'resources.html']) ok(read(f).includes('size-weight-limits-by-state.html'), f + ' does not link to the table');

// loads worked by hand from the official pages. sizes: w h t(railer) o(verall) in feet and inches, g in pounds
const L = o => { const m = { w: 'width', h: 'height', t: 'trailer', o: 'overall' }, r = {}; for (const k in o) if (k === 'g') r.gross = R.pounds(o[k]); else r[m[k]] = R.size(o[k]); return r; };
const CASES = [
  [{ w: "8'6", h: "13'6", t: '53', g: '80,000' }, { MI: 'depends', OH: 'if', IN: 'if', IL: 'unknown' }],                 // legal on the button; Michigan's other roads are 96 in
  [{ w: "8'7", h: '13', t: '48', g: '70000' }, { MI: 'over width', OH: 'over width', KY: 'over width', DC: 'over width' }],
  [{ w: '8', h: "13'9", t: '48', g: '70000' }, { MI: 'over height', TX: 'if', MO: 'depends height', OK: 'depends height', TN: 'over height', LA: 'depends height' }],
  [{ w: '8', h: '14', t: '48', g: '79,000' }, { NC: 'if', TX: 'if', AR: 'if', NE: 'if', CO: 'if', GA: 'over height', DC: 'over height' }],
  [{ w: '8', h: "14'6", t: '48' }, { NE: 'ok', CO: 'if', TX: 'over height', NC: 'over height' }],
  [{ w: '8', h: '13', t: '57', g: '70000' }, { TX: 'if', CO: 'if', LA: 'if', OH: 'over trailer', AL: 'depends trailer', FL: 'depends trailer' }],
  [{ w: '8', h: '13', t: '59', g: '70000' }, { TX: 'if', OK: 'depends trailer', CO: 'over trailer', AL: 'over trailer', FL: 'over trailer' }],
  [{ t: '50' }, { MI: 'ok', NY: 'depends trailer', PA: 'if', FL: 'depends trailer', TN: 'if', VA: 'depends trailer' }],
  [{ w: '8' }, { NY: 'if', PA: 'ok' }],                                                                          // 96 in, legal on every road
  [{ w: '102 in' }, { NY: 'depends width', PA: 'depends width', OH: 'if' }],                                    // 102 in, not on New York lanes under 10 ft
  [{ w: '102.5 in' }, { NY: 'over width' }],
  [{ t: '51' }, { MI: 'depends trailer', TN: 'depends trailer', IA: 'ok' }],
  [{ o: '80' }, { WI: 'depends overall', MN: 'depends overall', GA: 'depends overall', NE: 'if', NV: 'depends overall', CO: 'depends overall', NY: 'depends overall', WV: 'depends overall', MI: 'if', VA: 'if' }],
  [{ o: '60' }, { NY: 'if', DE: 'ok', OR: 'if', DC: 'depends overall' }],
  [{ o: "60'1" }, { DE: 'depends overall', OR: 'depends overall', MO: 'depends overall', KY: 'ok' }],
  [{ o: '101' }, { GA: 'depends overall', OH: 'none', MS: 'depends overall', NE: 'if', WI: 'depends overall' }],
  [{ g: '85,000' }, { OH: 'over gross', OK: 'depends gross', NE: 'depends gross', CO: 'depends gross', MI: 'depends gross', KS: 'unknown', FL: 'over gross' }],
  [{ g: '90,001' }, { OK: 'over gross', NE: 'depends gross', CO: 'over gross', ND: 'depends gross', HI: 'over gross' }],
  [{ g: '105,501' }, { WA: 'over gross', ND: 'over gross', DC: 'unknown' }],
  [{ g: '66,000' }, { WV: 'depends gross', KY: 'depends gross', IN: 'if' }],
  [{ w: "8'6", g: '81,000' }, { VT: 'depends gross', WY: 'depends gross', AK: 'unknown', UT: 'over gross', NC: 'over gross', MT: 'depends gross' }],
  [{ w: '10', h: '14' }, { SC: 'over width', KS: 'over width', CA: 'over width', AK: 'over width' }, { SC: ['height'], KS: ['height'], CA: [], AK: [] }],
  // a 53' trailer whose 53' hangs on an axle distance, a road or a sign: never a bare within
  [{ t: '53' }, { CT: 'depends trailer', WV: 'if', IN: 'if', KY: 'if', DE: 'if', GA: 'if', TN: 'depends trailer', WI: 'depends trailer', NY: 'depends trailer', IL: 'unknown', ME: 'unknown', IA: 'ok' }],
  [{ t: '53', g: '80,000' }, { DE: 'if', GA: 'depends gross', CT: 'depends trailer' }],
  [{ t: '45' }, { CT: 'if', TN: 'if', FL: 'ok', AL: 'ok' }]
];
CASES.forEach(([o, want, unknown], i) => {
  const load = L(o), id = 'load ' + (i + 1) + ' ' + JSON.stringify(o), run = c => R.checkState(T.states[c], load);
  for (const c in want) { const r = run(c), [v, k] = want[c].split(' '); ok(r.verdict === v && (!k || r[v].map(l => l.kind).join() === k), `${id} ${c}: want ${want[c]}, got ${r.verdict}`); }
  for (const c in unknown || {}) ok(run(c).unknown.map(l => l.kind).join() === unknown[c].join(), `${id} ${c}: want unknown ${unknown[c]}, got ${run(c).unknown.map(l => l.kind)}`);
});
// every limit in the table, at the number and just past it
for (const c of codes) for (const k of R.LIMITS) {
  const l = T.states[c].limits[k], step = k === 'gross' ? 1 : .5, own = (l && l.condition) || (k === 'gross' ? 'the axles meet' : ''), v = x => R.checkState(T.states[c], { [k]: x }).verdict; if (!l) continue;
  if (l.lower) ok(v(l.lower.max) === (l.lower.rest ? 'ok' : 'if') && v(l.lower.max + step) === 'depends', `${c} ${k} at its lower figure`);
  if (l.max != null) ok(v(l.max) === (l.lower ? 'depends' : l.condition === R.NONE && k !== 'gross' ? 'ok' : 'if') && v(l.max + step) === (l.measured || l.apart ? 'depends' : 'over'), `${c} ${k} at its limit`);
  // the card: never the number alone, and never within unless the condition is met or there is none
  for (const x of [l.lower && l.lower.max, l.lower && l.lower.max + step, l.max, l.max != null && l.max + step, l.open && 1e4].filter(Boolean)) {
    const q = R.checkState(T.states[c], { [k]: x }).limits[0], t = R.tell(T.states[c].name, q), under = l.lower && x <= l.lower.max;
    if (l.max != null && t.includes(R.say(k, l.max))) ok(t.includes(own), `${c} ${k} card at ${x} lacks the condition: ${t}`);
    if (under || q.result === 'depends' && l.lower && !(l.max != null && x > l.max)) ok(t.includes(l.lower.condition), `${c} ${k} card at ${x} lacks the lower condition: ${t}`);
    if (q.result === 'ok') ok(under && l.lower.rest || l.condition === R.NONE, `${c} ${k} says within without its condition`);
    if (q.result === 'if') ok(l.apart || /if:|if one of these fits:/.test(t), `${c} ${k} card at ${x} does not say if: ${t}`);
  }
  if (l.max == null) ok(l.open || l.lower, `${c} ${k} says nothing`);
}
// a tractor with one semitrailer: Nebraska's 65' leaves it out (60-6,290), and no state may cap it on the National Network (23 CFR 658.13(b)(3))
for (const c of codes) { const o = T.states[c].limits.overall; if (o && o.max) ok(/National Network/.test(o.measured) && (o.also || []).some(f => f.src === 'US_13'), c + ' overall figure does not say where it stops applying'); }
ok(T.states.NE.notes.some(f => /65'/.test(f.text) && /one semitrailer/.test(f.text) && f.src === 'NE2') && !/whole combination stops/.test(JSON.stringify(T.states.NE)), 'Nebraska 65 ft leaves out a tractor and one semitrailer');
// a figure measured another way is never set against the length typed
const tell = (c, load) => R.checkState(T.states[c], L(load)).depends.map(l => R.tell(T.states[c].name, l)).join(' ');
const said = (c, load) => { const r = R.checkState(T.states[c], L(load)); return r.limits.filter(l => l.rule).map(l => R.tell(T.states[c].name, l)).join(' '); };
for (const t of ['45', '50', '53']) ok(/^Tennessee gives 50', but not for the whole trailer\. It is measured from the kingpin to the rear/.test(said('TN', { t })) && /48' or less.*rearmost axle.*41' or less\. Measure yours\.$/.test(said('TN', { t })) && !/is (over|within)/.test(said('TN', { t })), 'Tennessee card at ' + t + ': ' + said('TN', { t }));
ok(T.states.TN.notes.some(f => /41'/.test(f.text) && f.src === 'TN1'), "Tennessee's 41' is a note");
for (const [c, want] of [['CT', /over 45' on a trailer without the 43' kingpin.*within 53', if: a trailer with a 43' kingpin/], ['WV', /within 53', if: 37' or less from the tractor's rear axle/], ['IN', /within 53', if: .*40'6" or less from the kingpin/], ['KY', /within 53', if: Interstates and designated/], ['DE', /within 53', if: Interstates and US routes/], ['GA', /within 53', if: no sign on the road/]]) ok(want.test(said(c, { t: '53' })), c + " card at 53': " + said(c, { t: '53' }));
ok(/53' is over 48' on /.test(tell('NY', { t: '53' })) && /^Width 8'6" is over 8' on .*lanes under 10'/.test(tell('NY', { w: "8'6" })), 'New York card: ' + tell('NY', { w: "8'6" }));
ok(T.states.PA.notes.some(f => /can't be divided/.test(f.text) && /8'6"/.test(f.text)), 'Pennsylvania 8 ft leaves out a load that cannot be divided on a wide enough road');

// 80,000 lb is never a bare within where the cited page ties it to axles, spacing or the class of road
for (const [c, g, want] of [
  ['WI', '80,000', /over 48,000 lb, .*class B highways.*60%.*within 80,000 lb, if: class A highways, and the axles meet the state's axle weight and spacing limits\.$/],
  ['GA', '80,000', /over 56,000 lb, .*county roads, unless picking up or delivering.*within 80,000 lb, if: five axles.*70,000 lb on four axles.*, and the axles meet the state's axle weight and spacing limits\.$/],
  ['TX', '80,000', /within 80,000 lb, if: the axles meet the state's axle weight and spacing limits\.$/], ['IA', '80,000', /within 80,000 lb, if: the axles meet the state's axle weight and spacing limits\.$/],
  ['OH', '80,000', /if: the bridge formula allows it on the Interstate, and the axles meet the state's axle weight and spacing limits/], ['NY', '80,000', /if: three axles or more under the state's formula, and/],
  ['OR', '80,000', /if: the tires and the state's Weight Table 1/], ['ID', '80,000', /if: the bridge formula .*own table/], ['IL', '80,000', /if: the state's bridge formula/],
  ['AR', '80,000', /if: five axles or more under the federal bridge formula, and/], ['AZ', '80,000', /if: five axles or more, and/], ['CA', '80,000', /76,800 lb/], ['UT', '80,000', /bridge formula/], ['MS', '80,000', /federal bridge formula/], ['MO', '80,000', /outside commercial zones, and/],
  ['OK', '80,000', /80,000 lb if: Interstates, and the axles meet the federal bridge formula; or 90,000 lb if: state highways, under federal Formula B, and the axles meet the state's axle weight and spacing limits\.$/],
  ['OK', '90,000', /is over 80,000 lb, .*within 90,000 lb, if: state highways, under federal Formula B, and the axles meet the state's axle weight and spacing limits\.$/],
  ['NE', '80,000', /80,000 lb if: Interstates, and the axles meet the federal bridge formula; or 94,000 lb if: US and state routes, and the axles meet the state's axle weight and spacing limits\.$/],
  ['AL', '80,000', /within 80,000 lb, if: Interstates, and the axles meet the federal bridge formula\.$/],
  ['WV', '80,000', /if: a tractor and trailer with five or six axles on Interstates, US and WV routes, or another setup the federal bridge formula allows, and the axles meet the state's axle weight and spacing limits\.$/],
  ['LA', '80,000', /if: no tridem or quadrum axle group, under the federal bridge formula on Interstates, and the axles meet the state's axle weight and spacing limits\.$/],
  ['SC', '80,000', /if: Interstates, the federal figure, and the axles meet the federal bridge formula\.$/]
]) { const v = R.checkState(T.states[c], L({ g })).verdict, t = said(c, { g }); ok((v === 'if' || v === 'depends') && want.test(t), c + ' at ' + g + ' lb: ' + v + ', ' + t); }
ok(T.states.OK.notes.some(f => /Formula B or Table B/.test(f.text)), 'the Oklahoma note names Formula B');
ok(/^Width 8'6" is within 8'6", if: roads the state hasn't closed to 8'6" vehicles\.$/.test(said('OH', { w: "8'6" })), 'Ohio width: ' + said('OH', { w: "8'6" }));

// a length nobody gave is named, never passed over
ok(R.checkState(T.states.OH, L({ w: '8', o: '80' })).unread.map(l => l.kind).join() === 'overall' && R.checkState(T.states.NV, L({ w: '8', t: '53' })).unread.map(l => l.kind).join() === 'trailer', 'the length not read is named');
// what people type
for (const [t, v] of [["12'6\"", 150], ["12' 6", 150], ['12 ft 6 in', 150], ['12-6', 150], ['12.5', 150], ['150 in', 150], ['12\u2019 6\u201d', 150], ['', null]]) ok(R.size(t) === v, 'size ' + t);
for (const t of ['12 14', 'wide', '-3', "12'13"]) ok(Number.isNaN(R.size(t)), 'bad size ' + t);
for (const [t, v] of [['80,000 lb', 80000], ['80k', 80000], ['', null]]) ok(R.pounds(t) === v, 'weight ' + t);
ok(R.feet(150) === "12'6\"" && R.feet(144) === "12'" && R.say('gross', 80000) === '80,000 lb', 'wording of sizes');

ok(R.doubt(L({ w: '102' })).length === 1 && R.doubt(L({ g: '80' })).length === 1 && !R.doubt(L({ w: '30', h: '18', g: '1000' })).length, 'inches or thousands are asked about');
// the length column says which length it is
ok((table.match(/<\/a> (trailer|kingpin to rear|truck and trailer together)<|together on some roads/g) || []).length > 45 && /<\/a> kingpin to rear/.test(table), 'each length says what it measures');

console.log(n + ' checks, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
