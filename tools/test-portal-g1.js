// The quiet part of the quote request (one line, More options, the notes, a request that waits, the return trip) and of a load (what happens next, copy, calendar), and What's new.
// node tools/test-portal-g1.js   (needs Playwright and Chromium). Every outside request is caught and answered here with made-up data; no real form, portal or person is touched. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n  got  ' + JSON.stringify(a) + '\n  want ' + JSON.stringify(b));
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), shots = process.env.SHOTS, M = require('../assets/quote-more.js');
const map = (() => { const w = {}; new Function('window', read('assets/load-map-data.js'))(w); return w.EFGMapData; })();

const R = { trailer: 'Flatbed', day: '2027-01-06', from: 'Grand Rapids, MI', to: 'Dallas, TX', today: '2026-12-27' };
// ---- one line, by example. ALL OR MODEST: every word known, and the days and the weight are filled; one word left over, and only the two towns and the trailer are
const TODAY = '2026-12-27', line1 = (t, more) => M.read(t, { today: TODAY, map, ...more });      // a Sunday
// Short: pickup | delivery | what else. + we added the state, ? asks which state, # we moved it behind the ready day, notes: the whole line, as typed
const short = (t, more) => { const r = line1(t, more), e = p => !p ? '-' : [p.city + (p.state ? ', ' + p.state : ''), p.zip].filter(Boolean).join(' ') + (p.added ? '+' : '') + (p.which ? '?' + p.which.join('/') : ''), o = [e(r.pickup), e(r.delivery)];
  if (r.trailer) o.push(r.trailer + (r.trailer2 ? '/' + r.trailer2 : '')); if (r.day) o.push('ready ' + r.day); if (r.by) o.push('by ' + r.by + (r.after ? '#' : '')); if (r.weight) o.push(r.weight + ' lb'); for (const k of ['more', 'miss']) if (r[k]) o.push(k); if (r.left) o.push(r.left === t ? 'notes' : 'CUT ' + r.left); return o.join(' | '); };
const G = 'Gary, IN+ | Tulsa, OK+', list = (s, pre = '') => { for (const x of s.trim().split('\n')) { const [t, w] = x.split(' => '); same(short(pre + t), w.replace(/^G\b(?!ary)/, G), 'one line: ' + pre + t); } };
list(`
Grand Rapids to Dallas, flatbed, Thursday => Grand Rapids?MI/MN | Dallas?GA/NC/OR/PA/TX | Flatbed | ready 2026-12-31
Need a flatbed from Gary, IN to Dallas, TX, steel coils, 40,000 lbs, ready Monday, deliver Wednesday => Gary, IN | Dallas, TX | Flatbed | ready 2026-12-28 | by 2026-12-30 | 40,000 lb
from Gary, IN to Tulsa, OK => Gary, IN | Tulsa, OK
Gary, IN - Tulsa, OK - flatbed - Friday => Gary, IN | Tulsa, OK | Flatbed | ready 2027-01-01
Gary – Tulsa, RGN => G | RGN
Pickup Gary, IN, deliver to Tulsa, OK => Gary, IN | Tulsa, OK
Pick up Gary deliver Tulsa => G
pick up in Gary and deliver to Tulsa => G
Pickup: Gary, IN; Delivery: Tulsa, OK => Gary, IN | Tulsa, OK
Gary to Tulsa. Flatbed. Friday. => G | Flatbed | ready 2027-01-01
Gary to Tulsa on a flatbed Friday => G | Flatbed | ready 2027-01-01
GARY TO TULSA ON A FLATBED FRIDAY => Gary, IN+ | Tulsa, OK+ | Flatbed | ready 2027-01-01
gary in to tulsa ok flatbed => Gary, IN | Tulsa, OK | Flatbed
Gary to Columbus in a flatbed => Gary, IN+ | Columbus?GA/IN/KS/MN/MS/MT/NC/NE/NM/OH/TX/WI | Flatbed
Portland me to Boston ma => Portland, ME | Boston, MA
Gary Indiana to Albany New York => Gary, IN | Albany, NY
Washington DC to New York => Washington, DC | New York, NY+
Tulsa, TX to Gary => Tulsa?TX/OK | Gary, IN+ | notes
Toronto to Detroit => Toronto?OH/ON | Detroit, MI+
Windsor, ON to Gary, IN => Windsor, ON | Gary, IN
Calgary to Gary => Calgary, AB+ | Gary, IN+
Nevada, MO to Gary => Nevada, MO | Gary, IN+
Gary to Nevada => - | - | miss | notes
Gary to Texas => - | - | miss | notes
Gary, IN 46402 to Dallas, TX 75201 => Gary, IN 46402 | Dallas, TX 75201
Grand Rapids 49503 to Dallas 75201 => Grand Rapids, MI 49503+ | Dallas, TX 75201+
49503 to 75201 flatbed => 49503 | 75201 | Flatbed
Gary, IN to Tulsa, OK 45000 => Gary, IN | Tulsa, OK | notes
Gary to Tulsa 74103 lbs => G | 74,103 lb
Gary via Joliet to Tulsa => - | - | miss | notes
Gary and Hammond to Tulsa => - | - | miss | notes
Gary, Hammond to Tulsa => - | - | more | notes
Gary to Tulsa or Dallas => - | - | more | notes
Gary to Tulsa, then Dallas => - | - | more | notes
Gary to Toledo to Columbus, flatbed => - | - | Flatbed | more | notes
Gary - Toledo - Columbus => - | - | more | notes
Smallville to Dallas, TX => - | - | miss | notes
Gran Rapids to Tulsa, Friday => - | - | miss | notes
Gary to Tulsa Heights => - | - | miss | notes
Need a flatbed to Tulsa from Gary => - | - | miss | notes
Gary, IN 1/4 to Tulsa, OK 1/6 => - | - | miss | notes
hello there => - | - | notes`);
// behind the two towns
list(`
deliver 8am Friday => G | notes
deliver to site Friday => G | notes
deliver in Tulsa Friday => G | notes
delivery appointment 8am 1/6 => G | notes
10 ft tall Friday => G | notes
call me Monday => G | notes
I am out Monday => G | notes
rate please today => G | notes
20 Jan 27 => G | notes
weight 45000 => G | notes
under 48000 lbs => G | notes
any day but Monday, no flatbed => G | notes
Friday => G | ready 2027-01-01
ready Friday => G | ready 2027-01-01
Ready: Friday => G | ready 2027-01-01
loads on 1/6 => G | ready 2027-01-06
pick up by Jan 6th => G
available January 6, 2027 => G | ready 2027-01-06
1/6/2027 => G | ready 2027-01-06
due 1/6 => G | by 2027-01-06
delivery by: Friday => G | by 2027-01-01
arrive on Jan 6 => G | by 2027-01-06
Friday, January 8 => G | ready 2027-01-08
deliver Friday 1/8 => G | by 2027-01-08
ready Friday, deliver Monday => G | ready 2027-01-01 | by 2027-01-04#
ready Monday deliver Wednesday => G | ready 2026-12-28 | by 2026-12-30
Monday, deliver Wednesday => G | notes
Monday, Wednesday => G | notes
ready Monday, Wednesday => G | notes
ready Monday, deliver Wednesday, Friday => G | notes
deliver early, Friday => G | notes
needed there, Friday => G | notes
steel coils, call me Monday, Friday => G | notes
Friday pickup Monday => G | notes
Friday pickup => G | notes
Friday Monday => G | notes
Friday - Monday => G | notes
Friday or Monday => G | notes
by Friday => G | notes
Monday 1/12 => G | notes
ready Monday, 1/12 => G | notes
ready Thursday, 1/7 or so => G | notes
ready Friday, ready Monday => G | notes
next Friday => G | notes
deliver next Friday => G | notes
Sunday => G | notes
12/20 => G | notes
ready 3/30 => G | notes
13/45 => G | notes
1/4 steel plate => G | notes
1/4, steel plate => G | notes
steel plate 3/4 => G | notes
1/4, flatbed => G | Flatbed | notes
flatbed or step deck => G | Flatbed/Step deck
flatbed, step deck => G | notes
not flatbed => G | notes
flatbed steel coils 42k => G | Flatbed | 42,000 lb
42k => G | 42,000 lb
42 k lbs => G | 42,000 lb
42,000# => G | notes
total weight 42,000 lbs => G | 42,000 lb
steel coils, 42k lbs => G | 42,000 lb
10 x 8 x 8, 42k => G | notes
45,000 => G | notes
40-45k => G | notes
40 - 45k => G | notes
42, 500 lb => G | notes
$3k => G | notes
3 pcs 12000 lb each => G | notes
2 coils, 20k => G | 20,000 lb
12000 lb, 8000 lb => G | notes
20 tons, 500 lbs => G | notes
crane at the dock, PO 45-0871 => G | notes`, 'Gary to Tulsa, ');
// what the checks found: sizes, pieces, money, small words that are states, how a request opens, plain words that are towns, a letter whose small form is longer
list(`
Gary to Tulsa, conestoga, Wednesday => G | Conestoga | ready 2026-12-30
Gary to Tulsa, flatbed or conestoga => G | Flatbed/Conestoga
Gary to Tulsa - conestoga - Friday => G | Conestoga | ready 2027-01-01
Conestoga, PA to Tulsa => Conestoga, PA | Tulsa, OK+
Gary to Tulsa, steel plate, flatbed, 3/4 => G | Flatbed | notes
Gary to Tulsa, plate, flatbed, 1/4 => G | Flatbed | notes
Gary to Tulsa, 1/4, flatbed, steel plate => G | Flatbed | notes
Gary to Tulsa, bolts, flatbed, 3/8 => G | Flatbed | notes
Gary to Tulsa, load 1/2 => G | notes
Gary to Tulsa, loads 1/3 => G | notes
Gary to Tulsa, loads on 1/3 => G | ready 2027-01-03
Gary to Tulsa, on 48000 lb => G | notes
Gary to Tulsa, in 10000 lb => G | notes
Gary to Tulsa, or to steel site => G | notes
Gary to Tulsa, me 12345 => G | notes
gary, in 46402 to tulsa, ok => Gary, IN 46402 | Tulsa, OK
toronto, on m5v 2t6 to gary, in => Toronto, ON M5V 2T6 | Gary, IN
Gary to Tulsa, qty 3, 20,000 lbs => G | notes
Gary to Tulsa, 3x, 20,000 lbs => G | notes
Gary to Tulsa, steel coils x3, 20,000 lbs => G | notes
Gary to Tulsa, coils 3, 20,000 lbs => G | notes
Gary to Tulsa, insurance, 100k => G | notes
Gary to Tulsa, value, 250k => G | notes
Gary to Tulsa, 250k, flatbed, cargo coverage => G | Flatbed | notes
Gary to Tulsa, value 1000, 25000 lbs => G | notes
Need a flatbed from Gary IN to Tulsa OK on Friday => Gary, IN | Tulsa, OK | Flatbed | ready 2027-01-01
Please quote Gary, IN to Tulsa, OK, flatbed, 40k => Gary, IN | Tulsa, OK | Flatbed | 40,000 lb
Quote Gary to Tulsa flatbed Friday => G | Flatbed | ready 2027-01-01
Need a quote: Gary to Tulsa => G
Quote for Gary, IN to Tulsa, OK: flatbed, 45000 lbs, ready 1/6 => Gary, IN | Tulsa, OK | Flatbed | ready 2027-01-06 | 45,000 lb
I need a truck from Gary to Tulsa on Friday => G | ready 2027-01-01
I need a flatbed Gary to Tulsa => G | Flatbed
Need a quote Friday, Gary to Tulsa => G | notes
Need a quote, today, Gary to Tulsa => G | notes
Gary to Tulsa, rate please, today => G | notes
Gary to Tulsa, on Friday, deliver on Monday => G | notes
Gary To Tulsa, Pick Up Friday, Drop Deck => G | Step deck | ready 2027-01-01
Gary to Tulsa, Delivery Appointment 8am => G | notes
Gary to Tulsa, deliver Tulsa Friday => G | notes
Gary to Tulsa, crane at the dock => G | notes
Gary to Tulsa 74103 Friday => Gary, IN+ | Tulsa, OK 74103+ | ready 2027-01-01
Hi, please quote Gary, IN to Tulsa, OK, flatbed, ready 1/6, deliver Friday 1/8, 42,000 lbs. Thanks! => Gary, IN | Tulsa, OK | Flatbed | ready 2027-01-06 | by 2027-01-08 | 42,000 lb
Gary to Tulsa, flatbed, Friday please => G | Flatbed | ready 2027-01-01
Gary to Tulsa, flatbed, Friday, need a quote => G | Flatbed | notes
Gary to Tulsa, quote due Friday => G | notes
Gary to Tulsa, quote please, on Friday => G | notes
Gary to Tulsa, ready Friday, please quote => G | ready 2027-01-01
Gary to Tulsa, 42,000 lbs x 2, flatbed => G | Flatbed | notes
Gary to Tulsa, both 42,000 lbs => G | notes
Gary to Tulsa, pair, 42,000 lbs => G | notes
Gary to Tulsa, 42,000 lbs, 42,000 lbs => G | notes
Gary to Tulsa, ready Jan 6, 2027, 42,000 pounds => G | ready 2027-01-06 | 42,000 lb
Gary to Tulsa, deliver 1/6, 1/8 => G | notes
Gary to Tulsa, 42.000 lbs => G | notes
Pick up Gary deliver Tulsa Friday => G | notes
Gary to Tulsa, flatbed, ready Sunday => G | Flatbed | notes
Gary to Tulsa, flatbed, Sunday 12/27 => G | Flatbed | ready 2026-12-27
İİİ, Gary to Tulsa, flatbed => G | Flatbed | notes
Gary to Tulsa, flatbed, İ Friday => G | Flatbed | notes
Smallville - Dallas, TX => - | - | miss | notes
Gary - Smallville => - | - | miss | notes
Smallville to Dallas => - | - | miss | notes
Gary - Tulsa => G
Gary - flatbed => - | - | Flatbed | notes
49503 - 75201 => - | - | miss | notes
Dallas, TX - flatbed => - | - | Flatbed | notes
crane to Tulsa, flatbed => - | - | Flatbed | miss | notes
Crane to Tulsa, flatbed => Crane?MO/TX | Tulsa, OK+ | Flatbed
crane, tx to Tulsa, flatbed => Crane, TX | Tulsa, OK+ | Flatbed
crane 79731 to Tulsa, flatbed => Crane, TX 79731+ | Tulsa, OK+ | Flatbed
Gary to early, Friday => - | - | miss | notes
Gary to Early, Friday => Gary, IN+ | Early, TX+ | ready 2027-01-01
Gary to Tulsa, price => G
Gary to Tulsa, energy, Friday => G | notes
hello => - | -
hi, thanks => - | -
please quote => - | -`);
same(short(','), '- | -', 'one line: a comma');
same(short('Gary to Tulsa, flatbed, 42,000 lbs', { stops: true }), '- | - | Flatbed | notes', 'with a list of stops: only the trailer'); same(short('flatbed, ready Friday, 42,000 lbs', { stops: true }), '- | - | Flatbed | notes', 'and a day is a note'); same(short('flatbed, 42,000 lbs', { stops: true }), '- | - | Flatbed | 42,000 lb', 'and all understood is filled'); same(short('Gary to Tulsa, flatbed', { map: null }), '- | - | Flatbed | miss | notes', 'without the map no town is known');
same(M.read('Gary to Tulsa, 12/28/2026', { today: '2027-01-03', map }).day, undefined, 'a day that is over'); same(M.read('Gary to Tulsa, ready 12/28', { today: '2027-01-03', map }).day, undefined, 'the end of last year, typed in January: not eleven months from now'); same(['2026-12-27', '2026-12-28'].map(today => M.read('Gary to Tulsa, tomorrow', { today, map }).day), ['2026-12-28', '2026-12-29'], 'tomorrow hangs on the day it is asked');
for (const t of `
Pick up Gary, pick up Hammond, IN, deliver Tulsa, flatbed, Friday
Pickup Gary, IN, pickup Joliet, IL, deliver Tulsa, OK
Pick up Gary, deliver Tulsa, deliver Dallas, TX
Gary to Tulsa, deliver Dallas Friday
Pickup Joliet, Gary to Tulsa
Gary to Tulsa, second drop in Dallas
Gary to Tulsa, drop half Joliet
Gary to Tulsa, stop at Joliet
Gary to Tulsa, in Joliet
Gary to Tulsa, unload Dallas, Friday
gary to tulsa, then pick up in hammond
Gary to Tulsa, half at Dallas, TX
Gary to Tulsa, pickup in Tulsa Friday
Pick up Smallville, pick up Hammond, deliver Tulsa
Gary to Tulsa, Smallville, KS
Gary to Tulsa, Conestoga, PA
Gary to Tulsa, deliver Tulsa, TX`.trim().split('\n')) same(short(t).replace(/ (Flatbed|Conestoga) \|/, ''), '- | - | more | notes', 'a third place: neither is filled, and the line is in the notes whole: ' + t);
{ const bad = [], T = { flatbed: 'Flatbed', 'step deck': 'Step deck', stepdeck: 'Step deck', 'drop deck': 'Step deck', 'double drop': 'Double drop', RGN: 'RGN', 'removable gooseneck': 'RGN', lowboy: 'RGN', conestoga: 'Conestoga', Conestoga: 'Conestoga', hotshot: 'Hotshot', stretch: 'Stretch', 'heavy haul': 'Heavy haul' };
  for (const k in T) for (const f of ['Gary to Tulsa, #, Friday', 'Gary to Tulsa # Friday', 'Gary to Tulsa - # - Friday', 'Gary - Tulsa - # - Friday', 'Gary to Tulsa, Friday, #', '#, Gary to Tulsa, Friday', '# Gary to Tulsa, Friday', '# from Gary to Tulsa, Friday', 'need a # Gary to Tulsa on Friday', 'pick up Gary, deliver Tulsa, #, ready Friday', 'Gary to Tulsa on a # on Friday', 'Gary to Tulsa, # trailer, Friday']) { const t = f.replace('#', k), w = G + ' | ' + T[k] + ' | ready 2027-01-01'; if (short(t) !== w) bad.push(t + ' => ' + short(t)); } same(bad, [], 'every trailer, in every place'); }
{ const bad = []; let n = 0; for (const a of ['pick up', 'pickup', 'load', 'deliver', 'delivery', 'drop', 'stop', 'unload', '2nd pickup', 'extra stop', 'one more drop']) for (const b of ['', 'in ', 'at ', 'to ', 'from ', 'off in ', 'also in ']) for (const c of ['Joliet', 'joliet', 'Dallas, TX', 'St. Louis', 'grand rapids']) for (const d of ['', ' Friday', ', flatbed', ' 8am', ', 42k']) for (const f of ['Gary to Tulsa, #', '#, Gary to Tulsa', 'pick up Gary, deliver Tulsa, #', 'Gary, IN to Tulsa, OK; #', 'Pick up Gary, #, deliver Tulsa']) { const t = f.replace('#', a + ' ' + b + c + d), r = line1(t); n++; if (r.pickup || r.delivery || r.day || r.by || r.weight || r.left !== t || !(r.more || r.miss)) bad.push(t + ' => ' + short(t)); } same(bad.slice(0, 5), [], 'a second pickup or delivery, ' + n + ' ways: ' + bad.length); }
// ---- one line, by property. The pieces are written down here a second time, on their own
{ let seed = 7; const rnd = k => (seed = (seed * 48271) % 2147483647) % k, of = a => a[rnd(a.length)], runs = 60000;
  const DAYS = [['today', '2026-12-27'], ['tomorrow', '2026-12-28'], ['Friday', '2027-01-01'], ['Mon', '2026-12-28'], ['Jan 6', '2027-01-06'], ['January 8th', '2027-01-08'], ['Jan 6, 2027', '2027-01-06'], ['1/8/2027', '2027-01-08'], ['Friday 1/8', '2027-01-08'], ['Friday, Jan 8', '2027-01-08'], ['1/6', '2027-01-06'], ['1/4', '2027-01-04']];
  const READY_ = ['ready', 'Ready:', 'pickup', 'pick up', 'available', 'ready on', 'ready by', 'loads on'], DROP_ = ['deliver', 'delivery', 'Delivery:', 'due', 'del', 'arrive', 'deliver by', 'due on'], WT = [['42,000 lbs', '42,000'], ['8000 lb', '8,000'], ['42k lbs', '42,000'], ['42 k lbs', '42,000'], ['total weight 42000 pounds', '42,000']];
  const ROUTE = [['Gary to Tulsa', 'Gary', 'Tulsa'], ['Gary, IN to Tulsa, OK', 'Gary', 'Tulsa'], ['from Gary to Dallas, TX', 'Gary', 'Dallas'], ['Gary - Tulsa', 'Gary', 'Tulsa'], ['pick up Gary deliver Tulsa', 'Gary', 'Tulsa'], ['Grand Rapids, MI 49503 to Dallas', 'Grand Rapids', 'Dallas']], TRL = [['flatbed', 'Flatbed'], ['step deck', 'Step deck'], ['on a flatbed', 'Flatbed'], ['an RGN', 'RGN'], ['conestoga', 'Conestoga'], ['need a hotshot', 'Hotshot'], ['flatbed or RGN', 'Flatbed']], NICE = ['please', 'thanks', 'thank you', 'hi'];
  // words the reader does not know: of freight, of time, of number, and made up
  const ODD = 'crane each both pair pcs qty 2 3x x2 @ # $3k 45000 42,000# 5/8 7 8am noon next this before after not no maybe around early late weekly every except instead changed cancelled hold unless value insured budget firm site dock appointment call me him bob the but with 48ft 102in 6\' ? ... & % 1-6 the5th tons kg gizmos qzx \u0130 \u0130stanbul \u00e9t\u00e9 \u{1F69A} next-week mon-fri fri/sat 13/45 12/20 2/30'.split(' ');
  const line_ = () => { const p = [], w = {}, d = rnd(5), a = of(DAYS), b = of(DAYS); if (d === 1 || d === 3) { p.push(of(READY_) + ' ' + a[0]); w.day = a[1]; } if (d === 2 || d === 3) { p.push(of(DROP_) + ' ' + b[0]); w.by = b[1]; } if (d === 4 && !/^1\/\d$/.test(a[0])) { p.push(a[0]); w.day = a[1]; w.bare = true; } if (rnd(2)) { const x = of(WT); p.push(x[0]); w.weight = x[1]; } if (rnd(3)) { const x = of(TRL); p.push(x[0]); w.trailer = x[1]; } if (!rnd(4)) p.push(of(NICE)); p.sort(() => rnd(2) ? 1 : -1); const r = of(ROUTE); if (/^pick/.test(r[0]) && w.bare) return line_(); w.from = r[1]; w.to = r[2]; p.splice(rnd(p.length + 1), 0, r[0]); let t = p.join(of([', ', '; ', ', '])); return [rnd(6) ? t : t.toLowerCase(), w]; };
  const low = p => p && p.city.toLowerCase(), bad = { full: [], day: [], left: [], town: [], trailer: [], grammar: [] }; let kept = 0, days = 0;
  for (let i = 0; i < runs; i++) { const [t, w] = line_(), r = line1(t);
    // 1. all understood: every box is right
    const by = w.by && w.day && r.after ? r.by > w.by && r.by >= w.day && new Date(r.by) - new Date(w.by) <= 28 * 864e5 && (new Date(r.by) - new Date(w.by)) % (7 * 864e5) === 0 : r.by === w.by; if (r.left || r.day !== w.day || !by || r.weight !== w.weight || r.trailer !== w.trailer || low(r.pickup) !== w.from.toLowerCase() || low(r.delivery) !== w.to.toLowerCase()) bad.full.push(t + ' => ' + JSON.stringify(r)); if (r.day || r.by) days++;
    // 2. the same line with one unknown word anywhere: no day, no weight, the whole line in the notes, and a town or a trailer is the right one or none
    const s = t.split(' '), odd = of(ODD); s.splice(rnd(s.length + 1), 0, odd + (rnd(5) ? '' : ',')); const u = s.join(' '), q = line1(u); if (q.day || q.by || q.weight) bad.day.push(u + ' => ' + JSON.stringify(q)); if (q.left !== u) bad.left.push(u + ' => ' + q.left);
    if (!q.pickup !== !q.delivery || q.pickup && (low(q.pickup) !== w.from.toLowerCase() || low(q.delivery) !== w.to.toLowerCase())) bad.town.push(u + ' => ' + JSON.stringify(q)); if (q.trailer && q.trailer !== w.trailer && !(odd === 'or' || /flatbed or/.test(t))) bad.trailer.push(u + ' => ' + q.trailer); if (q.pickup) kept++; }
  // 3. parts in any order and number, known and not: a day or a weight is filled only when the whole line is made of these shapes, one ready day, one delivery day, one weight at most
  const D1 = '(?:today|tomorrow|(?:mon|fri)(?:day)?|jan(?:uary)? \\d(?:th)?(?:,? 2027)?|1/\\d(?:/2027)?)', D = '(?:' + D1 + '(?:,? ' + D1 + ')?)', SH = { ready: '(?:ready|pick ?up|available|loads):? (?:(?:on|by) )?' + D, drop: '(?:deliver|delivery|due|del|arrive):? (?:(?:on|by) )?' + D, bare: '(?:on )?' + D, weight: '(?:total weight )?\\d[\\d,]* ?k? ?(?:lbs?|pounds)', nice: '(?:please|thanks|thank you|hi|quote|please quote|need a quote|i need a truck)', trailer: '(?:need |on )?(?:an? )?(?:flatbed|step deck|rgn|conestoga|hotshot)(?: or (?:rgn|conestoga))?', route: '(?:from |pick up )?(?:gary|grand rapids)(?:, in|, mi 49503)? (?:to|-|deliver) (?:tulsa|dallas)(?:, ok|, tx|, or)?' }, cut = t => { const out = []; let s = t.toLowerCase(); while (s) { let m = null; for (const k in SH) { const x = new RegExp('^' + SH[k] + '(?=$|[\\s,;])').exec(s); if (x && (!m || x[0].length > m[1].length)) m = [k, x[0]]; } if (!m) return null; out.push(m); s = s.slice(m[1].length).replace(/^(?:[\s,;]+|- )+/, ''); } return out; };
  const HEAD_ = ['quote', 'please quote', 'need a quote', 'I need a truck'], part = () => { const k = rnd(9); return k < 1 ? of(DAYS)[0] : k < 2 ? of(READY_) + ' ' + of(DAYS)[0] : k < 3 ? of(DROP_) + ' ' + of(DAYS)[0] : k < 4 ? of(WT)[0] : k < 5 ? of(TRL)[0] : k < 6 ? of(HEAD_) : k < 7 ? of(ODD) : k < 8 ? of(NICE) : 'on ' + of(DAYS)[0]; }; let some = 0;
  for (let i = 0; i < runs; i++) { const p = [of(ROUTE)[0]]; for (let k = 1 + rnd(3); k > 0; k--) p.splice(rnd(p.length + 1), 0, part()); let t = p[0]; for (const x of p.slice(1)) t += of([', ', '; ', ' - ', ' ']) + x; const r = line1(t); if (!r.day && !r.by && !r.weight) { if (r.left && r.left !== t) bad.left.push(t); continue; } some++;
    const c = cut(t), k = x => c.filter(y => y[0] === x), n_ = c && ['ready', 'drop', 'bare', 'weight'].map(x => k(x).length); if (!c || r.left || n_[0] + n_[2] > 1 || n_[1] > 1 || n_[2] && (n_[1] || /^(on )?1\/\d$/.test(k('bare')[0][1])) || n_[3] > 1) bad.grammar.push(t + ' => ' + JSON.stringify(r)); }
  for (const k in bad) same(bad[k].slice(0, 5), [], runs + ' lines, ' + k + ': ' + bad[k].length); ok(kept > runs / 2 && days > runs / 2 && some > 5000, 'and the lines do fill: ' + [kept, days, some]);
}
{ const bad = []; for (let i = 0; i < 90; i++) { const d = new Date(2026, 11, 27 + i), f = o => d.toLocaleDateString('en-US', o), md = (d.getMonth() + 1) + '/' + d.getDate(), is = d.toLocaleDateString('en-CA'); for (const x of [f({ weekday: 'short' }) + ' ' + md, f({ weekday: 'long' }) + ', ' + f({ month: 'long' }) + ' ' + d.getDate(), f({ month: 'short' }) + ' ' + d.getDate() + ' ' + f({ weekday: 'short' }), md + '/' + d.getFullYear(), f({ month: 'short', day: 'numeric', year: 'numeric' })]) for (const [h, k] of [['ready ', 'day'], ['deliver by ', 'by'], ['', 'day']]) { const r = line1('Gary to Tulsa, ' + h + x); if (!r[k] || r[k] !== is || r[k === 'by' ? 'day' : 'by'] || r.left) bad.push(h + x); } } same(bad, [], 'ninety days, five ways, ready and deliver'); }

// ---- around the lakes and the Sierra
{ const mi = (a, b) => { const c = x => { const p = x.split(', '); return { city: p[0], state: p[1] }; }; return M.miles(map, c(a), c(b)); }; for (const [a, b, lo, hi] of [['Muskegon, MI', 'Milwaukee, WI', 260, 300], ['Detroit, MI', 'Milwaukee, WI', 360, 410], ['Grand Rapids, MI', 'Chicago, IL', 170, 200], ['Green Bay, WI', 'Traverse City, MI', 300, 420], ['Cleveland, OH', 'Detroit, MI', 160, 190], ['Salt Lake City, UT', 'Fresno, CA', 740, 830], ['Grand Rapids, MI', 'Dallas, TX', 1080, 1150], ['Sacramento, CA', 'Los Angeles, CA', 370, 450]]) { const g = Math.round(mi(a, b)), h = Math.round(mi(b, a)); ok(g >= lo && g <= hi && g === h, 'miles ' + a + ' to ' + b + ': ' + g + ', and back ' + h); }
  ok(/^This looks tight/.test(M.tightSay(M.tight(map, [{ city: 'Muskegon', state: 'MI', day: '2027-01-04', to: '12:00' }, { city: 'Milwaukee', state: 'WI', day: '2027-01-04', to: '15:00' }]))), 'across the lake in three hours: a note'); }

// ---- hours: 49 CFR 395.3, one driver, 50 miles an hour
same([400, 401, 550, 551, 1100, 1101].map(m => +M.hours(m).toFixed(2)), [8, 8.52, 11.5, 21.52, 33, 43.02], 'eleven hours of driving, a break after eight, ten hours off');
const go = (day, more = {}, less = {}) => M.tight(map, [{ city: 'Grand Rapids', state: 'MI', day: '2027-01-04', ...less }, { city: 'Dallas', state: 'TX', day, ...more }]);
ok(go('2027-01-05') && !go('2027-01-06') && go('2027-01-04') && go('2027-01-03').order, 'Grand Rapids to Dallas: one day is tight, two are fine, backwards says so'); ok(go('2027-01-06', { to: '06:00' }), 'an early hour on the third day is tight');
ok(M.tight(map, [{ city: 'Gary', state: 'IN', day: '2027-01-04', to: '08:00' }, { city: 'Chicago', state: 'IL', day: '2027-01-04', to: '09:00' }]) === null, 'a short run the same morning is fine'); ok(M.tight(map, [{ city: 'Smallville', state: 'KS', day: '2027-01-04' }, { city: 'Dallas', state: 'TX', day: '2027-01-04' }]) === null && !M.tight(map, [{ city: 'Gary', day: '2027-01-04' }, { city: 'Dallas', state: 'TX', day: '2027-01-04' }]), 'a town we do not know, or no state: nothing is said');
ok(M.tight(map, [{ city: 'Gary', state: 'IN', day: '2027-01-04' }, { city: 'Tulsa', state: 'OK' }, { city: 'Reno', state: 'NV', day: '2027-01-05' }]), 'three stops: the way through the middle one counts');

// ---- sizes, against the trailer facts of the site
const Q = (() => { try { return require('../assets/quote-tools.js').TRAILERS; } catch (e) { return null; } })() || (() => { const g = /TRAILERS\s*=\s*(\{[\s\S]*?\n\s*\});/.exec(read('assets/quote-tools.js')); return g && new Function('return ' + g[1])(); })();
same(['PO 45-0871', 'po#45 0871', '450871', 'P.O. 45/0871'].map(M.poKey), ['450871', '450871', '450871', '450871'], 'one PO, typed four ways'); same(['Our PO 77-1.', 'port 3', 'POD 12', 'P.O. Box 9', 'PO number 88'].map(M.poIn), ['77-1', '', '', '', '88'], 'a PO in the notes');

// ---- the files
const mine = read('assets/quote-more.js'); ok(!/[\u2013\u2014]|\b(broker|partner|desk|dry van|reefer|automatic|optimi[sz]e)\b|\$\d/i.test(mine), 'the words keep the word rules'); ok(!/EFGOneLine/.test(mine), 'the one line is on'); ok(!/fetch\(|XMLHttpRequest|sendBeacon|https?:/.test(mine), 'the file asks nobody for anything');
for (const f of ['portal.html', 'portal-sample.html']) { const s = read(f); ok(/assets\/quote-more\.js\?v=\d+" defer/.test(s) && s.indexOf('quote-more.js') > s.indexOf('stops.js') && s.indexOf('quote-more.js') < s.search(/assets\/portal(-sample)?\.js\?v=\w+" defer/), f + ': loads it in order'); }

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream'); r.end(b); }));
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, browser = await chromium.launch(), noise = [], now = Date.now(); let W;
  const DAY = d => new Date(now + d * 864e5).toLocaleDateString('en-CA'), iso = h => new Date(now + h * 36e5).toISOString();
  const ORDER = ['booked', 'truck', 'dispatched', 'at_pickup', 'picked_up', 'at_delivery', 'delivered', 'pod'];
  const facts = (c, more = {}) => ({ as_of: iso(0), milestone: ORDER[c - 1], cancelled_at: null, late: null, quiet_since: null, problem: false, eta: null, place: null, word: null, waiting: 0, may_ask: ['problem'], steps: ORDER.map((key, i) => ({ key, done: i < c, at: i < c ? iso(i * 5 - 60) : null, source: i < c ? 'efg' : null, noted: false })), next: ORDER[c] || 'none',
    pickup: { date: DAY(2), from: iso(48), to: iso(50), how: 'appointment', said_at: iso(-50), source: 'efg' }, delivery: { date: DAY(4), from: null, to: null, how: 'planned', said_at: iso(-50), source: 'efg' }, ...more });
  const load = (ref, f, more = {}) => ({ ref, number: ref, stage: 'planned', origin: { city: 'Gary', state: 'IN' }, destination: { city: 'Tulsa', state: 'OK' }, equipment: 'Flatbed', pickup_date: DAY(2), delivery_date: DAY(4), refs: [{ kind: 'po', value: 'TEST-7' }], ...(f ? { facts: f } : {}), history: [], asks: [], ...more });
  async function office(route) {
    const q = route.request(), u = new URL(q.url()), h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, json = (b, status = 200) => route.fulfill({ status, headers: h, contentType: 'application/json', body: JSON.stringify(b) });
    if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
    if (u.hostname === 'api.web3forms.com') { W.posts.push([...q.postData().matchAll(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n--/g)].map(m => [m[1], m[2].replace(/\r\n/g, '\n')])); return json({ success: W.mail }, W.mail ? 200 : 500); }
    if (/\/rpc\/site_request$/.test(u.pathname)) { const p = JSON.parse(q.postData()).p; if (!p.ask) W.saved.push(p); return json({ ok: true }); }
    if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.' + W.who + '.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(now / 1000) + 3600, user: { id: W.who + '0000000-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true }, app_metadata: {} } });
    if (u.pathname === '/auth/v1/user') return json({ id: W.who + '0000000-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { full_name: 'Ann Example', pw_set: true, ...((JSON.parse(q.postData() || '{}').data) || {}) }, app_metadata: {} });      // the name typed on a request is kept with the sign-in
    if (u.pathname === '/rest/v1/companies') return json(W.companies);
    if (u.pathname === '/functions/v1/portal-loads') { const b = q.postData() ? JSON.parse(q.postData()) : {}; if (b.do === 'requests' || b.do === 'quotes') return json({ on: false }); if (b.do === 'papers') return json({ papers: [] }); const x = W.loads.find(l => l.ref === b.load); if (b.do === 'load') return json({ load: { ref: x.ref, number: x.number, ...x.facts, history: [], asks: x.asks } }); return json({ loads: W.loads }); }
    return json([]);
  }
  const got = (i, k) => (W.posts[i].find(x => x[0] === k) || [])[1], F = '#pt-qf';
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#ap-loads > :not(.ap-wait)'); };
  const unfold = (p, s) => p.waitForFunction(s => { document.querySelectorAll('.lp-more,#qk-more').forEach(d => { d.open = true; }); const w = document.querySelector('#lp-ways'), e = document.querySelector(s); if (w && w.hidden) document.querySelector('#lp-repeat').click(); return !!e && !!e.getClientRects().length; }, s);      // the details of a load and of a request are folded away: the test opens them
  const to = async (p, h, s) => { await p.evaluate(x => { location.hash = x; }, h); await unfold(p, s); };
  const open = async (page, w = 1280, o = {}) => {
    W = { posts: [], saved: [], loads: [], mail: true, who: 'a', companies: [{ id: '1', name: 'Example Steel (made up)' }], ...o.world };
    const c = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce', colorScheme: o.dark ? 'dark' : 'light', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] }); await c.route(u => !u.href.startsWith(base) && !u.href.startsWith('blob:'), office);
    if (o.off) await c.route(/assets\/quote-more\.js/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
    await c.addInitScript(() => { try { sessionStorage.setItem('efg-sc-all', '1'); } catch (e) {} }); const p = await c.newPage(); p.on('pageerror', e => noise.push(page + ': ' + e)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) noise.push(page + ': ' + m.text()); });
    if (page === 'portal') { await p.goto(base + '/portal.html'); await signIn(p); await to(p, o.at || '#/quotes', o.see || F); } else { await p.goto(base + '/portal-sample.html' + (o.at || '#/quotes/new')); await unfold(p, o.see || F); }
    if (await p.$(F)) await more_(p); return p;
  };
  const more_ = p => p.evaluate(() => { const d = document.querySelector('#qk-more'); if (d) d.open = true; }), whoBox = async p => { if (await p.isVisible('.qk-who button')) await p.click('.qk-who button'); };
  const end = p => p.context().close(), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), snap = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + '-' + p.viewportSize().width + '.png'), fullPage: true }); };
  const person = p => p.evaluate(() => { document.querySelector('#q-name').value = 'Ann Example'; const r = document.querySelector('#q-reach'); r.value = '219-555-0100'; r.dispatchEvent(new Event('input', { bubbles: true })); });
  const basic = async p => { await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); if (!await p.isChecked('#q-tr-flatbed')) await p.click('#q-tr-flatbed'); await person(p); };
  const send = p => p.click(F + ' button[type=submit]'), done = async p => { await p.waitForSelector('.pt-done:visible'); await p.waitForTimeout(150); }, note = (p, k) => p.$eval('.qf-note[data-k=' + k + ']', e => e.hidden ? '' : e.textContent);
  const vals = (p, ...k) => p.evaluate(k => k.map(x => { const e = document.getElementById(x) || document.querySelector('#pt-qf').elements[x]; return e ? e.value : undefined; }), k);
  const kept = p => p.evaluate(() => Object.keys(localStorage).filter(k => /^efg-ask-/.test(k)));

  // ---- the same PO twice
  { const p = await open('portal', 1280, { world: { loads: [load('EFG-7', facts(1))] } }); await basic(p); 
    await p.fill('#q-description', 'PO: TEST-7'); await p.press('#q-description', 'Tab'); await p.waitForTimeout(200); await send(p); same(await note(p, 'po'), 'PO TEST-7 is already on load EFG-7, Gary, IN to Tulsa, OK. Did you mean to send it again? If so, press Get my quote once more.', 'the PO is on a load: it asks'); ok(!W.posts.length, 'and nothing went'); await send(p); await done(p); ok(W.posts.length === 1 && /^Request options:\nNeed the rate by: Today, [^\n]+\nRate valid through: [^\n]+\nSame PO as before: yes, sent again on purpose\n/.test(got(0, 'description')) && got(0, 'po') === 'TEST-7', 'once: the next press sends it, and says so');
    await p.click('.pt-done .again'); await basic(p); await p.fill('#q-description', 'Our PO TEST-8 again.'); await send(p); await done(p); ok(/^Request options:\nNeed the rate by: Today, [^\n]+\nRate valid through: [^\n]+\n\n?In their own words:\nOur PO TEST-8 again\.$/.test(got(1, 'description')), 'a new PO in the notes: no question, no line'); await p.click('.pt-done .again'); await basic(p); await p.fill('#q-description', 'PO TEST-8'); await send(p); await p.waitForFunction(() => { const e = document.querySelector('.qf-note[data-k=po]'); return e && !e.hidden && e.textContent; }).catch(() => {}); ok(/is already on a request you sent on \w{3} \d+\./.test(await note(p, 'po')) && W.posts.length === 2, 'sent from here before: it asks'); await end(p); }

  // ---- a half-filled request waits
  { const p = await open('portal'); same(await kept(p), [], 'opened only: nothing is kept'); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=pickup_date]', DAY(3)); await p.check('#q-check'); ok(/Saved on this device/.test(await p.innerText('.qf-saved')), 'it says that it is saved');
    await to(p, '#/loads', '#ap-loads'); await to(p, '#/quotes', F); ok(await p.inputValue('[name=pickup_city]') === 'Gary, IN' && await p.inputValue('[name=pickup_date]') === DAY(3) && await p.isChecked('#q-check') && /^You started this request on \w{3} \d+\./.test(await p.innerText('.qf-kept')), 'another screen and back: it is all there'); await snap(p, 'waits');
    await p.reload(); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_city]') === 'Gary, IN', 'and after a reload'); await p.evaluate(() => { const k = Object.keys(localStorage).find(x => /draft/.test(x)), d = JSON.parse(localStorage[k]); d.fields.pickup_date = '2026-01-05'; localStorage[k] = JSON.stringify(d); }); await p.reload(); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_date]') === '' && await p.inputValue('[name=pickup_city]') === 'Gary, IN', 'a day that has passed is left out');
    await p.click('.st>.st-add'); await p.locator('.st-c').nth(1).locator('[id$="-city"]').fill('Joplin, MO'); await p.reload(); await p.waitForSelector('.st-c'); same(await p.$$eval('.st-c [id$="-city"]', c => c.map(x => x.value)), ['Gary, IN', 'Joplin, MO', ''], 'the stops wait too');
    await to(p, '#/quotes/rush', F); ok(await p.inputValue('[name=pickup_city]') === 'Gary, IN' && await p.isChecked('[name=urgent]'), 'an old rush link marks the request that waits as urgent'); await to(p, '#/tools', '.pt-tool'); await to(p, '#/quotes', '.qf-kept'); await p.click('.qf-kept button'); await p.waitForFunction(() => !document.querySelector('.qf-kept')); ok(await p.inputValue('[name=pickup_city]') === '' && !(await kept(p)).length, 'Start over empties it');
    await p.fill('[name=pickup_city]', 'Gary, IN'); W.mail = false; await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.click('#q-tr-flatbed'); await send(p); await p.waitForSelector('.fail:visible'); ok((await kept(p)).length === 1, 'a request that did not go still waits');
    await p.click('#pt-me'); await p.click('#pt-out'); await p.waitForSelector('#pt-pw-form:visible'); same(await kept(p), [], 'signed out: nothing is left on the device'); await end(p); }
  { const p = await open('portal'); await p.evaluate(() => { const o = { at: Date.now(), fields: { pickup_city: 'Not yours' } }; localStorage.setItem('efg-ask-draft:somebody-else:', JSON.stringify(o)); }); await p.reload(); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_city]') === '' && !(await kept(p)).length, 'what another person left is not shown and goes'); await end(p); }
  { const p = await open('portal', 1280, { world: { companies: [{ id: '1', name: 'Example Steel (made up)' }, { id: '2', name: 'Example Pipe (made up)' }] } }); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.selectOption('#pt-co', '2'); await p.waitForFunction(() => ((document.querySelector('#pt-qf') || {}).elements || { pickup_city: {} }).pickup_city.value === ''); await p.selectOption('#pt-co', '1'); await p.waitForFunction(() => ((document.querySelector('#pt-qf') || {}).elements || { pickup_city: {} }).pickup_city.value === 'Gary, IN'); ok(true, 'two companies: each keeps its own'); await end(p); }

  // ---- a delivered load: the way home, and a request that waits is not lost
  { const p = await open('portal', 1280, { world: { loads: [load('EFG-9', facts(8), { stage: 'delivered' })] } }); await p.fill('[name=pickup_city]', 'Mine, OH'); await to(p, '#/loads', '.pt-load'); await p.click('.pt-load'); await p.click('#lp-repeat'); await p.click('#lp-back'); await p.waitForSelector(F); same(await p.evaluate(() => ['pickup_city', 'delivery_city', 'trailer', 'pickup_date', 'delivery_date', 'description'].map(k => document.querySelector('#pt-qf').elements[k].value)), ['Tulsa, OK', 'Gary, IN', 'Flatbed', '', '', 'Return of load EFG-9.'], 'Send it back: turned round, no dates');
    ok(/The way back of load EFG-9\./.test(await p.innerText('.pt-carried')) && /still here/.test(await p.innerText('.qf-kept')), 'it says where it comes from, and that another one waits: ' + await p.innerText('.pt-carried') + ' | ' + await p.innerText('.qf-kept')); await p.fill('#q-pickup_latest', DAY(9)); await p.check('#q-check'); await to(p, '#/loads', '#ap-loads'); await to(p, '#/quotes', F); ok(await p.inputValue('#q-pickup_latest') === DAY(9) && await p.isChecked('#q-check'), 'what he changed stays, the options too'); await p.click('.qf-kept button'); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value === 'Mine, OH'); ok(true, 'the older one opens');
    ok(/still here: Tulsa, OK to Gary, IN\./.test(await p.innerText('.qf-kept')), 'and the return trip waits beside it'); await p.reload(); await p.waitForSelector('.qf-kept'); ok((await kept(p)).length === 2, 'after a reload both are there'); await p.locator('.qf-kept button', { hasText: 'Open that one' }).click(); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value !== ''); await end(p); }
  // sending the one that came from a load leaves the other one alone, and offers it
  for (const page of ['portal', 'sample']) { const real = page === 'portal', p = await open(page, 1280, real ? { world: { loads: [load('EFG-9', facts(8), { stage: 'delivered' })] } } : {}); await p.fill('[name=pickup_city]', 'Muskegon, MI'); await p.fill('[name=delivery_city]', 'Boise, ID'); await p.fill('#q-description', 'Two crates.'); await to(p, real ? '#/load/EFG-9' : '#/load/SAMPLE-6', '#lp-repeat'); await p.click('#lp-back'); await p.waitForSelector(F); ok(/still here: Muskegon, MI to Boise, ID\. Open that one/.test(await p.innerText('.qf-kept')), page + ': the other one is named');
    await p.fill('#q-pickup_latest', DAY(9)); if (real) { ok((await kept(p)).length === 2, 'the carried request saves itself too'); await p.reload(); await p.waitForSelector(F); same(await vals(p, 'pickup_city', 'q-pickup_latest'), ['Tulsa, OK', DAY(9)], 'and a reload keeps it'); } await send(p); await done(p); await snap(p, page + '-sent-one'); same(await p.$$eval('.qf-kept', a => a.filter(e => e.offsetParent).map(e => e.innerText)), ['A request you started is still here: Muskegon, MI to Boise, ID. Open that one'], page + ': sent, and the other one is offered'); if (real) ok(W.posts.length === 1 && (await kept(p)).filter(k => /draft/.test(k)).length === 1, 'one went, one waits: ' + W.posts.length + ' ' + JSON.stringify(await kept(p)));
    await p.click('.pt-done .qf-kept button'); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value === 'Muskegon, MI'); same(await vals(p, 'delivery_city', 'description'), ['Boise, ID', 'Two crates.'], page + ': it opens whole'); await end(p); }
  { const p = await open('portal', 1280, { world: { loads: [load('EFG-9', facts(8), { stage: 'delivered' })] } }); await to(p, '#/load/EFG-9', '#lp-back'); await p.click('#lp-back'); await p.waitForSelector('.pt-carried'); await p.fill('#q-pickup_latest', DAY(9)); await p.click('.pt-carried button'); await p.waitForFunction(() => !document.querySelector('.pt-carried')); same([await vals(p, 'pickup_city', 'q-pickup_latest'), await kept(p)], [['', ''], []], 'Start with an empty form: it is empty'); await end(p); }
  { const p = await open('sample', 1280, { at: '#/load/SAMPLE-6', see: '#lp-back' }); await p.click('#lp-back'); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_city]') === 'Louisville, KY' && await p.inputValue('[name=delivery_city]') === 'Detroit, MI' && await p.inputValue('[name=pickup_date]') === '', 'sample: the way home'); await p.fill('[name=pickup_date]', DAY(4)); await to(p, '#/loads', '#ap-loads'); await to(p, '#/quotes/new', F); ok(await p.inputValue('[name=pickup_date]') === DAY(4), 'sample: it waits in the page'); same(await kept(p), [], 'sample: and never on the device');
    await p.fill('#q-description', 'PO-10418'); await p.press('#q-description', 'Tab'); await p.waitForTimeout(100); await send(p); ok(/already on load SAMPLE-1/.test(await note(p, 'po')), 'sample: the PO question'); await send(p); await done(p); ok(/PO number\s+(?:PO-)?10418/.test(await p.innerText('#pt-sum')), 'sample: the copy of the request is shown', await p.innerText('#pt-sum')); await end(p); }
  { const L = (() => { const w = { addEventListener() {} }; new Function('window', 'document', read('assets/load-page.js'))(w, {}); return w.EFGLoad; })(), st = (i, kind, city) => ({ id: 's' + i, n: i, kind, city, state: 'IN', pieces: i, status: 'done' }), b = L.again({ id: 'X', origin: { city: 'A', state: 'IN' }, dest: { city: 'C', state: 'IN' }, equipment: 'flatbed', facts: { stops: [st(1, 'pickup', 'A'), st(2, 'delivery', 'B'), st(3, 'delivery', 'C')] } }, true); same(b.stops.map(s => [s.kind, s.city]), [['pickup', 'C'], ['pickup', 'B'], ['delivery', 'A']], 'stops turned round: a delivery is a pickup now'); }

  // ---- on a load: the next step, the line to copy, the calendar
  { const p = await open('portal', 1280, { at: '#/load/EFG-7', see: '.lp-x', world: { loads: [load('EFG-7', facts(3)), load('EFG-8', facts(5, { late: 'eta_late', eta: { at: iso(130), said_at: iso(-1), source: 'tracking' }, shown: {} })), load('EFG-5', null, { stage: 'loaded', pickup_date: DAY(-1) })] } });
    ok(/Pickup\s+\w{3}, \w{3} \d+, .* CT\s+Gary, IN, appointment/.test(await p.innerText('.lt-dl')), 'the next stop with its appointment: ' + await p.innerText('.lt-dl')); await p.click('#lp-copy'); await p.waitForSelector('.lp-line'); const line = await p.evaluate(() => navigator.clipboard.readText()); ok(/^Load EFG-7, PO TEST-7, Gary, IN to Tulsa, OK\. Stage: Dispatched\. As of \w{3} \d+, [\d:]+ [AP]M CT\.$/.test(line) && await p.innerText('.lp-line') === line, 'the line: ' + line);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#lp-cal')]), cal = fs.readFileSync(await dl.path(), 'utf8'), flat = cal.replace(/\r\n /g, ''); ok(dl.suggestedFilename() === 'load-EFG-7.ics' && /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/.test(cal) && /END:VCALENDAR\r\n$/.test(cal) && !/[^\r]\n/.test(cal) && cal.split('\r\n').every(x => Buffer.byteLength(x) <= 75), 'a calendar file in its own shape');
    ok(flat.split('BEGIN:VEVENT').length === 3 && flat.includes('UID:EFG-7-pickup@efg-usa.com') && flat.includes('DTSTART:' + iso(48).replace(/[-:]|\.\d+/g, '')) && flat.includes('DTSTART;VALUE=DATE:' + DAY(4).replace(/-/g, '')) && flat.includes('SUMMARY:Pickup\\, Gary\\, IN\\, load EFG-7') && /does not change by itself/.test(flat), 'the hour as an hour, a day as a day: ' + flat); ok(/does not change by itself/.test(await p.innerText('#lp-xs')), 'and the page says it too');
    await to(p, '#/load/EFG-8', '.lp-x'); await p.waitForFunction(() => /EFG-8/.test(document.querySelector('.pt-lid').textContent)); await p.click('#lp-copy'); await p.waitForSelector('.lp-line'); const t = await p.innerText('.lp'); ok(!/late|Expected/i.test(await p.innerText('.lp-line')) && !/running late/i.test(t), 'a late load that is not shared yet gives nothing away');
    await to(p, '#/load/EFG-5', '.lp-x'); await p.waitForFunction(() => /EFG-5/.test(document.querySelector('.pt-lid').textContent)); await p.click('#lp-copy'); await p.waitForSelector('.lp-line'); ok(/^Load EFG-5, PO TEST-7, .*Stage: Loaded\. As of/.test(await p.innerText('.lp-line')) && await p.isVisible('#lp-cal'), 'the short page has the same row: ' + await p.innerText('.lp-line')); await end(p); }
  { const p = await open('sample', 1280, { at: '#/load/SAMPLE-5', see: '.lp-x' }); ok(/Next stop\s+Indianapolis, IN\s+Stop 3 of 4, delivery\. Appointment \w{3}, \w{3} \d+/.test(await p.innerText('.lt-dl')), 'four stops: the next one: ' + await p.innerText('.lt-dl')); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#lp-cal')]); ok((fs.readFileSync(await dl.path(), 'utf8').match(/BEGIN:VEVENT/g) || []).length === 2, 'the two stops that are ahead'); await to(p, '#/load/SAMPLE-6', '#lp-next'); ok(!await p.$('#lp-cal') && await p.$$eval('#lp-back', b => b.length) === 1, 'delivered: no calendar, one Send it back'); await end(p); }

  // ---- What's new: in the menu behind the name
  for (const page of ['portal', 'sample']) for (const w of [360, 393, 768, 1440]) { const p = await open(page, w, { at: '#/account', see: '#pt-view h2' }); ok(await p.locator('.ap-nav a').count() === 4 && await p.$eval('.ap-nav', e => e.scrollWidth <= e.clientWidth), page + ' ' + w + ': the bar holds its entries'); await p.click('#pt-me'); await p.click('a[href="#/news"]:visible'); await p.waitForSelector('.ap-news'); const t = await p.innerText('#pt-view'); ok(!/20\d\d|new!/i.test(t) && /Paste the email you have/.test(t) && /Pickup today/.test(t) && !/More options/.test(t) && await wide(p) <= 0, page + ' ' + w + ": What's new"); if (page === 'sample') await snap(p, 'news'); await end(p); }

  same(noise, [], 'no page error and no block by the security rules'); await browser.close(); server.close();
  console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
