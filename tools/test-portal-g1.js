// The quiet part of the quote request (one line, More options, the notes, a request that waits, the return trip) and of a load (what happens next, copy, calendar), and What's new.
// node tools/test-portal-g1.js   (needs Playwright and Chromium). Every outside request is caught and answered here with made-up data; no real form, portal or person is touched. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } }, same = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + '\n  got  ' + JSON.stringify(a) + '\n  want ' + JSON.stringify(b));
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), shots = process.env.SHOTS, M = require('../assets/quote-more.js');
const map = (() => { const w = {}; new Function('window', read('assets/load-map-data.js'))(w); return w.EFGMapData; })();

// ---- the lines our office gets: the shape is fixed
const R = { trailer: 'Flatbed', day: '2027-01-06', from: 'Grand Rapids, MI', to: 'Dallas, TX', today: '2026-12-27' };
same(M.text({ by: '2026-12-30 12', plan: true, trailer2: 'Step deck', day2: '2027-01-08', any: true, share: true, round: true, po: '45-0871', again: true }, R), `Request options:
Need the rate by: Dec 30, 2026, 12:00 PM CT
Planning only: yes
Two ways, trailer: Flatbed or Step deck
Two ways, ready day: Jan 6, 2027 or Jan 8, 2027
Ready any day: Jan 4, 2027 to Jan 8, 2027
Share the trailer: okay
Round trip: yes, also Dallas, TX to Grand Rapids, MI
PO: 45-0871
Same PO as before: yes, sent again on purpose`, 'all the lines, in order');
same([M.text({}, R), M.text({ trailer2: 'Flatbed', day2: '2027-01-06' }, R), M.text({ po: ' \n ' }, R)], ['', '', ''], 'nothing picked, or the same twice: no line at all');
same(M.text({ po: 'A1\nPlanning only: yes' }, R), 'Request options:\nPO: A1 Planning only: yes', 'what is typed cannot make a line of its own');
same([['2027-01-09', '2026-12-27'], ['2027-01-03', '2026-12-27'], ['', '2026-12-30'], ['', '2027-01-02'], ['2027-01-01', '2026-12-27']].map(a => M.week(...a)), [['2027-01-11', '2027-01-15'], ['2027-01-04', '2027-01-08'], ['2026-12-30', '2027-01-01'], ['2027-01-04', '2027-01-08'], ['2026-12-28', '2027-01-01']], 'any day this week: Monday to Friday, never a day that is over');

// ---- one line
const say = t => { const r = M.read(t, { today: '2026-12-27', map }), o = {}; for (const k in r) if (!(Array.isArray(r[k]) && !r[k].length)) o[k] = r[k]; return o; };
for (const [t, w] of [
  ['Grand Rapids to Dallas, flatbed, Thursday', { trailer: 'Flatbed', day: { is: '2026-12-31' }, pickup: { city: 'Grand Rapids', which: ['MI', 'MN'] }, delivery: { city: 'Dallas', which: ['GA', 'NC', 'OR', 'PA', 'TX'] } }],
  ['Gary to Tulsa, flatbed or step deck, Jan 6 or Jan 8', { trailer: 'Flatbed', trailer2: 'Step deck', day: { is: '2027-01-06' }, day2: { is: '2027-01-08' }, pickup: { city: 'Gary' }, delivery: { city: 'Tulsa' } }],
  ['Gary, IN to Tulsa, OK, step deck or flatbed', { trailer: 'Step deck', trailer2: 'Flatbed', pickup: { city: 'Gary', state: 'IN' }, delivery: { city: 'Tulsa', state: 'OK' } }],
  ['Need a flatbed from Gary, IN to Dallas, TX, steel coils, 40,000 lbs, Monday, deliver Wednesday', { left: ['steel coils'], trailer: 'Flatbed', weight: '40,000', by: { is: '2026-12-30' }, day: { is: '2026-12-28' }, pickup: { city: 'Gary', state: 'IN' }, delivery: { city: 'Dallas', state: 'TX' } }],
  ['Gary, IN to Tulsa, OK, RGN, next Friday, PO 45-0871', { po: '45-0871', trailer: 'RGN', day: { which: ['2027-01-01', '2027-01-08'], said: 'next Friday' }, pickup: { city: 'Gary', state: 'IN' }, delivery: { city: 'Tulsa', state: 'OK' } }],
  ['Gary, IN to Tulsa, OK, Sunday', { day: { which: ['2026-12-27', '2027-01-03'], said: 'Sunday' }, pickup: { city: 'Gary', state: 'IN' }, delivery: { city: 'Tulsa', state: 'OK' } }],
  ['Gary, IN to Tulsa, OK, next Friday or Monday', { left: ['Monday'], day: { which: ['2027-01-01', '2027-01-08'], said: 'next Friday' }, pickup: { city: 'Gary', state: 'IN' }, delivery: { city: 'Tulsa', state: 'OK' } }],
  ['Gary, IN to Tulsa, OK by Friday, 12/20/2026', { left: ['by Friday, 12/20/2026'], pickup: { city: 'Gary', state: 'IN' }, delivery: { city: 'Tulsa', state: 'OK' } }],
  ['Gary to Toledo to Columbus, flatbed', { left: ['Gary to Toledo to Columbus'], trailer: 'Flatbed', more: true }],
  ['Smallville to Dallas, TX', { pickup: { city: 'Smallville', lost: true }, delivery: { city: 'Dallas', state: 'TX' } }],
  ['hello there', { left: ['hello there'] }]
]) { const g = say(t); for (const k of ['pickup', 'delivery']) if (g[k] && g[k].which && !w[k].which || g[k] && g[k].added) { ok(g[k].which || g[k].state, t); delete g[k].which; delete g[k].added; if (!w[k].state) delete g[k].state; } same(Object.entries(g).sort(), Object.entries(w).sort(), t); }

// The same line, short: pickup, delivery, and whatever else it read. ? asks, + we added the state, ! not on our list, # ZIP or weight
const short = (t, today = '2026-12-27') => { const r = M.read(t, { today, map }), e = p => !p ? '' : (p.city || p.only || '') + (p.only ? ' (state only)' : '') + (p.state ? ', ' + p.state : '') + (p.zip ? ' ' + p.zip : '') + (p.which ? '?' + p.which.join('/') : '') + (p.added ? '+' : '') + (p.lost || p.odd ? '!' : '') + (p.num ? '#' + p.num : ''), d = x => x.is || '?' + x.said, o = [e(r.pickup), e(r.delivery)];
  if (r.trailer) o.push(r.trailer + (r.trailer2 ? '/' + r.trailer2 : '')); if (r.day) o.push('ready ' + d(r.day) + (r.day2 ? '/' + d(r.day2) : '')); if (r.by) o.push('by ' + d(r.by)); if (r.weight) o.push(r.weight + ' lb' + (r.guess ? '?' : '')); for (const k of ['any', 'plan', 'round']) if (r[k]) o.push(k); if (r.each) o.push('each?'); if (r.left.length) o.push('notes: ' + r.left.join(', ')); return o.join(' | '); };
const G = 'Gary, IN+ | Tulsa, OK+', TX = 'GA/NC/OR/PA/TX', COL = 'GA/IN/KS/MN/MS/MT/NC/NE/NM/OH/TX/WI';
for (const [t, w] of [
  // small words are not states, five digits are not always a ZIP
  ['Gary to Tulsa on a flatbed Friday', G + ' | Flatbed | ready 2027-01-01'], ['GARY TO TULSA ON A FLATBED FRIDAY', 'GARY, IN+ | TULSA, OK+ | Flatbed | ready 2027-01-01'], ['Gary to Tulsa in a flatbed', G + ' | Flatbed'], ['Gary to Tulsa or Dallas flatbed', G + ' | Flatbed | notes: or Dallas'], ['Gary to Dallas or Houston flatbed', 'Gary, IN+ | Dallas?' + TX + ' | Flatbed | notes: or Houston'],
  ['Gary to Tulsa flatbed on the 5th', G + ' | Flatbed | ready 2027-01-05'], ['Gary to Tulsa hi there', G + ' | notes: hi there'], ['Gary to Tulsa me again', G + ' | notes: me again'], ['gary in to columbus in a flatbed', 'Gary, IN | Columbus?' + COL + ' | Flatbed'], ['Gary to Columbus in flatbed', 'Gary, IN+ | Columbus?' + COL + ' | Flatbed'],
  ['gary in to tulsa ok flatbed', 'Gary, IN | Tulsa, OK | Flatbed'], ['Portland me to Boston ma', 'Portland, ME | Boston, MA'], ['Tulsa OR to Gary', 'Tulsa?OR/OK | Gary, IN+'], ['Tulsa, TX to Gary', 'Tulsa?TX/OK | Gary, IN+'], ['Windsor, ON to Gary, IN', 'Windsor, ON | Gary, IN'],
  ['Gary, IN to Tulsa, OK 45000 flatbed', 'Gary, IN | Tulsa, OK#45000 | Flatbed'], ['Gary to Tulsa 45000 flatbed', 'Gary, IN+ | Tulsa, OK+#45000 | Flatbed'], ['Gary to Tulsa flatbed 45000', G + ' | Flatbed | 45,000 lb?'], ['Gary to Tulsa flatbed 74103', 'Gary, IN+ | Tulsa, OK+#74103 | Flatbed'], ['Gary, IN 46402 to Dallas, TX 75201', 'Gary, IN 46402 | Dallas, TX 75201'],
  ['Grand Rapids 49503 to Dallas 75201 45000 flatbed', 'Grand Rapids, MI 49503+ | Dallas, TX 75201+ | Flatbed | 45,000 lb?'], ['Gary, IN to Denver, CO 44,000 kg', 'Gary, IN | Denver, CO | notes: 44,000 kg'], ['Gary to Tulsa, 45,000, steel', G + ' | 45,000 lb? | notes: steel'], ['Gary to Tulsa 1.5k miles', G + ' | notes: 1.5k miles'], ['Gary to Tulsa 900 miles, 42k', G + ' | 42,000 lb | notes: 900 miles'],
  ['49503 to 75201 flatbed', ' 49503 |  75201 | Flatbed'], ['MI 49503 to Tulsa', ' 49503 | Tulsa, OK+'],
  // the delivery day, two days, a range
  ['Gary to Tulsa, ready Jan 4 due Jan 6', G + ' | ready 2027-01-04 | by 2027-01-06'], ['Gary to Tulsa ship 1/4 arrive 1/6', G + ' | ready 2027-01-04 | by 2027-01-06'], ['Gary to Tulsa pu 1/4 del 1/6', G + ' | ready 2027-01-04 | by 2027-01-06'], ['Gary to Tulsa, load Monday unload Wednesday', G + ' | ready 2026-12-28 | by 2026-12-30'], ['Gary to Tulsa, must be there Wednesday', G + ' | by 2026-12-30'], ['Gary to Tulsa, there by Wednesday', G + ' | by 2026-12-30'],
  ['Gary to Tulsa 1/4 - 1/6', G + ' | notes: 1/4 - 1/6'], ['Gary to Tulsa Mon-Wed', G + ' | notes: Mon-Wed'], ['Gary to Tulsa Jan 4-6', G + ' | notes: Jan 4-6'], ['Gary to Tulsa between Jan 6 and Jan 8', G + ' | notes: between Jan 6 and Jan 8'], ['Gary to Tulsa Monday to Wednesday', G + ' | notes: Monday to Wednesday'], ['Gary to Tulsa ready Jan 4, Jan 6', G + ' | ready 2027-01-04 | notes: Jan 6'], ['Gary to Tulsa Jan 4 and Jan 6', G + ' | ready 2027-01-04/2027-01-06'], ['Gary to Tulsa, deliver Jan 6 or Jan 7', G + ' | notes: deliver Jan 6 or Jan 7'],
  ['Gary to Tulsa ready Monday, quote by Tuesday', G + ' | ready 2026-12-28 | notes: quote by Tuesday'], ['Gary to Tulsa, not Friday', G + ' | notes: not Friday'], ['Gary to Tulsa, deliver next Friday', G + ' | by ?next Friday'], ['Gary to Tulsa 1/2 inch plate', G + ' | notes: 1/2 inch plate'], ['Sun City, AZ to Gary', 'Sun City, AZ | Gary, IN+'],
  ['Gary to Tulsa pickup Friday deliver Monday', G + ' | ready 2027-01-01 | by 2027-01-04'],
  // a day that has passed
  ['Gary to Tulsa ready 12/15', G + ' | notes: ready 12/15'], ['Gary to Tulsa 12/26', G + ' | notes: 12/26'], ['Gary to Tulsa 3/29', G + ' | ready 2027-03-29'], ['Gary to Tulsa 3/30', G + ' | notes: 3/30'],
  // not wanted
  ['Gary to Tulsa, not flatbed', G + ' | notes: not flatbed'], ['Gary to Tulsa, no flatbed, step deck', G + ' | Step deck | notes: no flatbed'], ['Gary to Tulsa without a conestoga', G + ' | notes: without a conestoga'], ['Gary to Tulsa, no flatbed or step deck', G + ' | notes: no flatbed or step deck'], ['Gary to Tulsa, step deck instead of flatbed', G + ' | Step deck | notes: instead of flatbed'], ['Gary to Tulsa, no round trip, dates not flexible', G + ' | notes: dates not flexible, no round trip'],
  // a name is not cut short
  ['Gran Rapids to Tulsa', 'Gran Rapids! | Tulsa, OK+'], ['Nw York to Gary', 'Nw York! | Gary, IN+'], ['Gary to Nw York flatbed', 'Gary, IN+ | Nw York! | Flatbed'], ['Gary Indiana to West Virginia', 'Gary, IN | West Virginia (state only)'], ['Gary to Texas', 'Gary, IN+ | Texas (state only)'], ['Kansas City Missouri to Albany New York', 'Kansas City, MO | Albany, NY'], ['Smallville, KS to Gary', 'Smallville, KS! | Gary, IN+'],
  // words around the towns
  ['Gary IN steel to Tulsa OK', 'Gary, IN | Tulsa, OK | notes: steel'], ['Washington DC to Gary', 'Washington, DC | Gary, IN+'], ['Gary to Dallas or', 'Gary, IN+ | Dallas?' + TX],
  ['steel coils Gary to Tulsa next week', G + ' | notes: steel coils, next week'], ['Need a flatbed to Tulsa from Gary, IN Monday', 'Gary, IN | Tulsa, OK+ | Flatbed | ready 2026-12-28'], ['Hi Luke, I need a truck from Gary to Tulsa ready to ship Monday thanks', G + ' | ready 2026-12-28'], ['Gary to Tulsa 40 ft of pipe, 1,200 pieces', G + ' | notes: 40 ft of pipe, 1,200 pieces']
]) same(short(t), w, 'one line: ' + t);
// Round 3. A weekday with its date is one day, and the date counts. A day that is ruled out, a size and a piece weight stay in the notes whole
const L3 = `
pickup Mon 1/11, delivery Wed 1/13 | ready 2027-01-11 | by 2027-01-13
Thursday Jan 7 | ready 2027-01-07
Friday, January 8 | ready 2027-01-08
Monday the 11th | ready 2027-01-11
Monday the 11th of January | ready 2027-01-11
deliver by Friday Jan 15 | by 2027-01-15
Fri 1/8 or Mon 1/11 | ready 2027-01-08/2027-01-11
Friday (Jan 8) | ready 2027-01-08
Mon., Jan. 11, 2027 | ready 2027-01-11
Thursday 7 January | ready 2027-01-07
Jan 7 Thursday | ready 2027-01-07
deliver Jan 7 (Thursday) | by 2027-01-07
Friday 8th | ready 2027-01-08
Friday 8 | ready ?Friday 8
Monday 1-11 | ready ?Monday 1-11
Monday 8-4 | ready 2026-12-28 | notes: 8-4
Monday 8 am Jan 11 | ready 2027-01-11 | notes: Monday 8 am Jan 11
deliver Friday 5pm, Jan 15 | by 2027-01-15 | notes: Friday 5pm, Jan 15
Monday 1/12 | ready ?Monday 1/12
deliver Wednesday, Jan 14 | by ?Wednesday, Jan 14
Mon 12/21 | notes: Mon 12/21
deliver tomorrow, Monday | by 2026-12-28
today 12/28 | ready ?today 12/28
Mon-Wed 1/11-1/13 | notes: Mon-Wed 1/11-1/13
Tue 1/12 - Thu 1/14 | notes: Tue 1/12 - Thu 1/14
deliver Wed 1/13 or Thu 1/14 | notes: deliver Wed 1/13 or Thu 1/14
ready Thursday, 1/6 delivery | ready 2026-12-31 | by 2027-01-06
ready Friday 1/8, deliver Monday | ready 2027-01-08 | by 2027-01-11
Mon 1/4, Wed 1/6 or Fri 1/8 | notes: Mon 1/4, Wed 1/6 or Fri 1/8
Monday next week | notes: Monday next week
any day but Monday | notes: any day but Monday
any day this week except Friday | notes: any day this week except Friday
any day but Mon 1/11 | notes: any day but Mon 1/11
flexible dates, closed Monday | notes: flexible dates, closed Monday
any day next week | notes: any day next week
any day this week | any
no pickup Friday | notes: no pickup Friday
shop closed Friday | notes: shop closed Friday
closed Friday ready Monday | ready 2026-12-28 | notes: closed Friday
ready Monday closed Friday | ready 2026-12-28 | notes: closed Friday
Friday we are closed | notes: Friday we are closed
no loading Thursday or Friday | notes: no loading Thursday or Friday
can't load Friday, ready Monday | ready 2026-12-28 | notes: can't load Friday
Friday off | notes: Friday off
drop off Friday | by 2027-01-01
ready Friday, no loading after 3 pm | ready 2027-01-01 | notes: no loading after 3 pm
no tarps Friday | ready 2027-01-01 | notes: no tarps
flatbed 3/4 plate 40k | Flatbed | 40,000 lb | notes: 3/4 plate
3/8 rod | notes: 3/8 rod
3/16 steel | notes: 3/16 steel
1/4 steel plate, Friday | ready 2027-01-01 | notes: 1/4 steel plate
1/2 load | notes: 1/2 load
1/2-inch bar | notes: 1/2-inch bar
1 1/4 rod | notes: 1 1/4 rod
steel plate 3/4 | notes: steel plate 3/4
ready 1/4 steel plate | ready 2027-01-04 | notes: steel plate
Friday 1/8 steel | ready 2027-01-08 | notes: steel
1/11 steel coils | ready 2027-01-11 | notes: steel coils
1/4 gizmo, Friday | ready 2027-01-01 | notes: 1/4, gizmo
1/4, Friday | ready ?1/4, Friday
Mon 1/11, coils, Friday | ready ?Mon 1/11, Friday | notes: coils
due 1/8, 3/4 plate | by 2027-01-08 | notes: 3/4 plate
1/4 - 3/8 plate | notes: 1/4 - 3/8 plate
Jan 6 3 pcs 12000 lb each | ready 2027-01-06 | each? | notes: 3 pcs 12000 lb each
Jan 6 42k steel coils | ready 2027-01-06 | 42,000 lb | notes: steel coils
Mon 1/11 3/4 plate | ready 2027-01-11 | notes: 3/4 plate
Jan 6 coils, Monday | ready ?Jan 6, Monday | notes: coils
need it 1/6 | notes: need it 1/6
need it by Friday | notes: need it by Friday
need Friday pickup | ready 2027-01-01
ETA 1/6 | by 2027-01-06
pickup appt 1/4, delivery appt 1/6 | ready 2027-01-04 | by 2027-01-06
ref Jan 6 | notes: ref Jan 6
quoted Jan 6 | notes: quoted Jan 6
call Jan 5 | notes: call Jan 5
steel coils Friday | ready 2027-01-01 | notes: steel coils
$3k | notes: $3k
3k budget | notes: 3k budget
budget is $3,000 | notes: budget is $3,000
just budgeting | plan
12k sq ft | notes: 12k sq ft
12,000 sq ft | notes: 12,000 sq ft
1,000,000 lb | 1,000,000 lb
1,000,000 | notes: 1,000,000
3 pcs 12000 lb each | each? | notes: 3 pcs 12000 lb each
3 pieces, 12,000 each | each? | notes: 3 pieces, 12,000 each
2 x 20000 lbs | each? | notes: 2 x 20000 lbs
2 coils at 20k | each? | notes: 2 coils at 20k
12000 lb per piece | each? | notes: 12000 lb per piece
3 pcs 12000 lb each, 36000 lb total | 36,000 lb | notes: 3 pcs 12000 lb each
12000 lb pipe, 8000 lb plate | each? | notes: 12000 lb pipe, 8000 lb plate
40-45k | 45,000 lb? | notes: 40-45k
2 coils 40k | 40,000 lb | notes: 2 coils`.trim().split('\n');
for (const x of L3) { const i = x.indexOf(' | '), t = x.slice(0, i); same(short('Gary to Tulsa, ' + t), G + x.slice(i), 'one line, round 3: ' + t); }
for (const [t, w] of [['Gary to Tulsa ETA 1/6', G + ' | by 2027-01-06'], ['Gary to Tulsa delivery appointment 1/6', G + ' | by 2027-01-06'], ['Gary to Tulsa ref Jan 6', G + ' | notes: ref Jan 6'], ['Gary to Tulsa Friday 1/8', G + ' | ready 2027-01-08'], ['Gary to Smallville Friday', 'Gary, IN+ | Smallville! | ready 2027-01-01'], ['Gary to Tulsa Oklahoma Friday', 'Gary, IN+ | Tulsa, OK | ready 2027-01-01'],
  ['Toronto to Detroit', 'Toronto?OH/ON | Detroit, MI+'], ['Vancouver to Seattle', 'Vancouver?BC/WA | Seattle, WA+'], ['London to Gary', 'London?AR/CA/KY/OH/ON | Gary, IN+'], ['Toronto, ON to Detroit', 'Toronto, ON | Detroit, MI+'], ['Vancouver, WA to Gary', 'Vancouver, WA | Gary, IN+'], ['Calgary to Gary', 'Calgary, AB+ | Gary, IN+'], ['Gary to Toronto on a flatbed Friday', 'Gary, IN+ | Toronto?OH/ON | Flatbed | ready 2027-01-01']]) same(short(t), w, 'one line, round 3: ' + t);
same(['Monday 1/12', 'Friday 8', 'today 12/28', '1/4, Friday'].map(t => M.read('Gary to Tulsa, ' + t, { today: '2026-12-27', map }).day.which), [['2027-01-11', '2027-01-12'], ['2027-01-01', '2027-01-08'], ['2026-12-27', '2026-12-28'], ['2027-01-01', '2027-01-04']], 'the two days it asks about');
ok(!/q[dk][a-z]+q/.test(L3.map(x => JSON.stringify(M.read('Gary to Tulsa, ' + x.split(' | ')[0], { today: '2026-12-27', map }))).join('')), 'no inner sign is left in what it gives back');
// no year of days gives a wrong one: every day of 90, written with its weekday six ways
{ let bad = []; for (let i = 0; i < 90; i++) { const d = new Date(2026, 11, 27 + i), w = d.toLocaleDateString('en-US', { weekday: 'short' }), W_ = d.toLocaleDateString('en-US', { weekday: 'long' }), md = (d.getMonth() + 1) + '/' + d.getDate(), mon = d.toLocaleDateString('en-US', { month: 'short' }), is = d.toLocaleDateString('en-CA'); for (const f of [w + ' ' + md, W_ + ', ' + md, W_ + ' ' + mon + ' ' + d.getDate(), w + ' (' + md + ')', mon + ' ' + d.getDate() + ' ' + w, md + ' (' + W_ + ')']) for (const [h, k] of [['ready ', 'day'], ['deliver by ', 'by'], ['', 'day']]) { const r = M.read('Gary to Tulsa, ' + h + f, { today: '2026-12-27', map }); if (!r[k] || r[k].is !== is || r[k === 'by' ? 'day' : 'by'] || r.left.length) bad.push(h + f); } } same(bad, [], 'ninety days, six ways, ready and deliver'); }

ok(short('Gary to Tulsa 12/28', '2027-01-03') === G + ' | notes: 12/28', 'the end of last year, typed in January: not eleven months from now');
{ const none = M.read('Gary to Tulsa, flatbed', { today: '2026-12-27', map: null }); ok(none.pickup.city === 'Gary' && none.delivery.city === 'Tulsa' && !none.pickup.state && !none.pickup.lost, 'without the map: the towns as typed, and nothing is said of a list'); }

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
ok(!!Q, 'the trailer facts are read'); for (const [a, k] of [['Flatbed', 'flatbed'], ['Step deck', 'step_deck'], ['RGN', 'rgn'], ['Conestoga', 'conestoga']]) if (Q) { const t = Q[k], m = M.MOST[a], top = v => v && v[v.length - 1]; ok(m.h === top(t.h) && (!m.wt || m.wt === top(t.wt)) && (!m.l || m.l === Math.max(top(t.len), top(t.all) || 0)), a + ': the same sizes as in Tools ' + JSON.stringify([m, t])); }
same(["8' 6\"", '8.5', '8 6', '102 in', '40 ft', '3 m', '', '10-13'].map(M.size), [102, 102, 102, 102, 480, null, null, null], 'a size as people type it'); same(['42,000', '42k', '38,200 lb', 'a lot'].map(M.pounds), [42000, 42000, 38200, null], 'a weight');
ok(/a step deck may fit better/.test(M.better('Flatbed', { h: 114 })) && /an RGN may fit/.test(M.better('Step deck', { h: 134 })) && /a stretch may fit/.test(M.better('Flatbed', { l: 700 })) && /a flatbed may fit/.test(M.better('Conestoga', { wt: 46000 })), 'the note names a trailer that takes it');
same([M.better('Flatbed', { h: 102 }), M.better('Flatbed', { h: null }), M.better('Not sure', { h: 200 }), M.better('', { h: 200 }), M.better('Flatbed', { h: 200 }), M.better('Flatbed', { h: 1152 }), M.better('RGN', { h: 200 })], ['', '', '', '', '', '', ''], 'it fits, not known, or nothing better: no note');
ok(/^At 30,000 lb, a flatbed may fit better\. A hotshot carries less than a full size trailer\./.test(M.better('Hotshot', { wt: 30000 })) && M.better('Hotshot', { wt: 16500 }) === '' && M.better('Hotshot', { wt: 20000 }) === '', 'a hotshot: a note only above what any figure of ours says');
same(['PO 45-0871', 'po#45 0871', '450871', 'P.O. 45/0871'].map(M.poKey), ['450871', '450871', '450871', '450871'], 'one PO, typed four ways'); same(['Our PO 77-1.', 'port 3', 'POD 12', 'P.O. Box 9', 'PO number 88'].map(M.poIn), ['77-1', '', '', '', '88'], 'a PO in the notes');

// ---- the files
const mine = read('assets/quote-more.js'); ok(!/[\u2013\u2014]|\b(broker|partner|desk|dry van|reefer|automatic|optimi[sz]e)\b|\$\d/i.test(mine), 'the words keep the word rules'); ok(!/fetch\(|XMLHttpRequest|sendBeacon|https?:/.test(mine), 'the file asks nobody for anything');
for (const f of ['portal.html', 'portal-sample.html']) { const s = read(f); ok(/assets\/quote-more\.js\?v=\d+" defer/.test(s) && s.indexOf('quote-more.js') > s.indexOf('stops.js') && s.indexOf('quote-more.js') < s.search(/assets\/portal(-sample)?\.js\?v=\w+" defer/), f + ': loads it in order'); }
ok(!/quote-more/.test(read('send-a-load.html')), 'the public request does not load it');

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
    if (u.pathname === '/auth/v1/token') return json({ access_token: 'token.' + W.who + '.abcdefghijklmnop', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(now / 1000) + 3600, user: { id: W.who + '0000000-0000-4000-8000-000000000000', email: 'ann@example.com', aud: 'authenticated', role: 'authenticated', user_metadata: { pw_set: true }, app_metadata: {} } });
    if (u.pathname === '/rest/v1/companies') return json(W.companies);
    if (u.pathname === '/functions/v1/portal-loads') { const b = q.postData() ? JSON.parse(q.postData()) : {}; if (b.do === 'requests' || b.do === 'quotes') return json({ on: false }); if (b.do === 'papers') return json({ papers: [] }); const x = W.loads.find(l => l.ref === b.load); if (b.do === 'load') return json({ load: { ref: x.ref, number: x.number, ...x.facts, history: [], asks: x.asks } }); return json({ loads: W.loads }); }
    return json([]);
  }
  const got = (i, k) => (W.posts[i].find(x => x[0] === k) || [])[1], F = '#pt-qf';
  const signIn = async p => { await p.fill('#pt-pw-email', 'ann@example.com'); await p.fill('#pt-pw', 'made-up-word'); await p.click('#pt-pw-go'); await p.waitForSelector('#ap-home > :not(.ap-wait)'); };
  const to = async (p, h, s) => { await p.evaluate(x => { location.hash = x; }, h); await p.waitForSelector(s); };
  const open = async (page, w = 1280, o = {}) => {
    W = { posts: [], saved: [], loads: [], mail: true, who: 'a', companies: [{ id: '1', name: 'Example Steel (made up)' }], ...o.world };
    const c = await browser.newContext({ viewport: { width: w, height: 900 }, reducedMotion: 'reduce', colorScheme: o.dark ? 'dark' : 'light', acceptDownloads: true, permissions: ['clipboard-read', 'clipboard-write'] }); await c.route(u => !u.href.startsWith(base) && !u.href.startsWith('blob:'), office);
    if (o.off) await c.route(/assets\/quote-more\.js/, r => r.fulfill({ contentType: 'text/javascript', body: '' }));
    if (!o.asLive) await c.addInitScript(() => { window.EFGOneLine = true; });      // the one line is off on the site until its reading of days is strict; the tests here keep it honest
    const p = await c.newPage(); p.on('pageerror', e => noise.push(page + ': ' + e)); p.on('console', m => { if (m.type() === 'error' && /Content Security/.test(m.text())) noise.push(page + ': ' + m.text()); });
    if (page === 'portal') { await p.goto(base + '/portal.html'); await signIn(p); await to(p, o.at || '#/quotes', o.see || F); } else { await p.goto(base + '/portal-sample.html' + (o.at || '#/quotes')); await p.waitForSelector(o.see || F); }
    return p;
  };
  const end = p => p.context().close(), wide = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), snap = async (p, name) => { if (shots) await p.screenshot({ path: path.join(shots, name + '-' + p.viewportSize().width + '.png'), fullPage: true }); };
  const basic = async p => { await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.selectOption('[name=trailer]', 'Flatbed'); await p.fill('[name=name]', 'Ann Example'); await p.fill('[name=phone]', '219-555-0100'); };
  const send = p => p.click(F + ' button[type=submit]'), done = async p => { await p.waitForSelector('.pt-done:visible'); await p.waitForTimeout(150); }, note = (p, k) => p.$eval('.qm-note[data-k=' + k + ']', e => e.hidden ? '' : e.textContent), more = p => p.click('.qm>summary');
  const kept = p => p.evaluate(() => Object.keys(localStorage).filter(k => /^efg-ask-/.test(k)));

  // ---- a plain request: the mail and the copy for our office are what they were
  { const out = []; for (const off of [true, false]) { const p = await open('portal', 1280, { off }); await basic(p); await p.fill('[name=pickup_date]', DAY(6)); await p.fill('#q-description', 'My own words.\nTwo lines.'); await send(p); await done(p); const s = W.saved[0]; out.push([JSON.parse(JSON.stringify(W.posts[0]).replace(/W-[A-Z0-9]{6}/g, 'W-REF')), s && s.fields, await p.innerText('#pt-sum')]); await end(p); }
    same(out[1], out[0], 'a plain request is the same with and without the file, byte for byte'); same(out[1][0].map(x => x[0]), ['source', 'portal_email', 'access_key', 'from_name', 'pickup_city', 'delivery_city', 'pickup_date', 'trailer', 'description', 'name', 'company', 'phone', 'email', 'subject', 'ref'], 'its boxes, in their order'); ok(!!out[1][1] && !out[1][0].some(x => x[0] === 'delivery_date'), 'nothing is added'); }

  // ---- all the options, in the mail, the copy and on the page
  { const p = await open('portal'); await basic(p); await p.fill('[name=pickup_date]', DAY(6)); await p.fill('#q-description', 'My own words.'); ok(!await p.isVisible('#qm-by'), 'the options are folded away'); await more(p);
    const by = await p.$eval('#qm-by option:last-child', o => o.value); await p.selectOption('#qm-by', by); await p.fill('#q-delivery_date', DAY(10)); await p.fill('#qm-po', 'TEST-99'); await p.selectOption('#qm-t2', 'Step deck'); await p.fill('#qm-d2', DAY(8)); for (const k of ['any', 'round', 'share', 'plan']) await p.check('#qm-' + k);
    ok(await p.textContent('.qm>summary') === 'More options (9 set)', 'it says how many are set: ' + await p.innerText('.qm>summary')); await send(p); await done(p); const d = got(0, 'description'), L = d.split('\n');
    same(L.map(x => x.replace(/:.*/, ':')), ['Request options:', 'Need the rate by:', 'Planning only:', 'Two ways, trailer:', 'Two ways, ready day:', 'Ready any day:', 'Share the trailer:', 'Round trip:', 'PO:', '', 'My own words.'], 'the lines on top, his own words below'); ok(/^Need the rate by: \w{3} \d+, 20\d\d, 5:00 PM CT$/.test(L[1]) && L[3] === 'Two ways, trailer: Flatbed or Step deck' && L[7] === 'Round trip: yes, also Tulsa, OK to Gary, IN', 'their words: ' + d);
    ok(got(0, 'delivery_date') === DAY(10) && W.saved[0].fields.description === d && W.saved[0].fields.delivery_date === DAY(10), 'the delivery day in its own box, and the copy says the same'); const sum = await p.innerText('#pt-sum'); ok(/^Request options:\n/.test(sum) && /Deliver by: \w{3} \d/.test(sum) && !(await kept(p)).some(k => /draft/.test(k)), 'the page shows it, and nothing waits any more'); await end(p); }

  // ---- with stops: the list first, then the options, then the notes. No delivery box of its own
  { const p = await open('portal'); await basic(p); await more(p); await p.fill('#q-delivery_date', DAY(9)); await p.check('#qm-share'); await p.click('.st>.st-add'); ok(!await p.isVisible('#q-delivery_date') && await p.isVisible('#qm-by'), 'the delivery day moves to the last stop'); await p.locator('.st-c').nth(1).locator('[id$="-city"]').fill('Joplin, MO'); await p.fill('#q-description', 'Mine.'); await send(p); await done(p);
    ok(/^Stops, in this order \(3\):\n1\. [^\n]+\n2\. [^\n]+\n3\. [^\n]+\n\nRequest options:\nShare the trailer: okay\n\nMine\.$/.test(got(0, 'description')) && got(0, 'delivery_date') === DAY(9), 'stops, options, notes: ' + got(0, 'description')); await end(p); }

  // ---- one line on the page: what it understood, and what it asks
  for (const page of ['portal', 'sample']) { const p = await open(page, 393); if (page === 'sample') for (const k of ['weight_lb', 'height_ft']) await p.fill('[name=' + k + ']', ''); await p.click('.qm-b'); ok(await p.evaluate(() => document.activeElement.id) === 'qm-line', page + ': the cursor is in the line');
    await p.fill('#qm-line', 'Grand Rapids to Dallas, flatbed or step deck, tomorrow, 42k, steel coils, PO TEST-5'); await p.press('#qm-line', 'Enter'); await p.waitForSelector('.qm-got .pt-spec'); await snap(p, page + '-line');
    ok(!W.posts.length && await p.isVisible(F), page + ': Enter fills, it does not send'); same(await p.$$eval('.qm-got .qm-w', b => b.map(x => x.textContent)), ['MI', 'MN', 'GA', 'NC', 'OR', 'PA', 'TX'], page + ': both towns are in more than one state: it asks'); ok(await p.inputValue('[name=pickup_city]') === 'Grand Rapids', page + ': and takes none');
    await p.click('.qm-w[value=MI]'); await p.click('.qm-w[value=TX]'); same(await p.evaluate(() => ['pickup_city', 'delivery_city', 'trailer', 'pickup_date', 'weight_lb'].map(k => document.querySelector('#pt-qf').elements[k].value)), ['Grand Rapids, MI', 'Dallas, TX', 'Flatbed', DAY(1), '42,000'], page + ': the form is filled');
    ok(await p.inputValue('#qm-t2') === 'Step deck' && await p.inputValue('#qm-po') === 'TEST-5' && /steel coils/.test(await p.inputValue('#q-description')) && /In your notes\s*steel coils/.test(await p.innerText('.qm-got')) && !await p.$('.qm-q'), page + ': the second trailer, the PO, and the rest in the notes, all said'); ok(await wide(p) <= 0, page + ': no sideways scroll');
    await p.fill('#qm-line', 'hello <b>there</b>'); await p.click('.qm-go .btn'); await p.waitForFunction(() => /could not read|In your notes/.test(document.querySelector('.qm-got').textContent)); ok(!await p.$('.qm-got span b'), page + ': what is typed stays text'); await end(p); }

  // ---- what the check found, on the page
  const tell = async (p, t) => { if (!await p.isVisible('#qm-line')) await p.click('.qm-b'); await p.evaluate(() => { document.querySelector('.qm-got').textContent = ''; }); await p.fill('#qm-line', t); await p.press('#qm-line', 'Enter'); await p.waitForFunction(() => document.querySelector('.qm-got').textContent); return (await p.innerText('.qm-got')).replace(/\s+/g, ' '); }, vals = (p, ...k) => p.evaluate(k => k.map(x => (document.querySelector('#pt-qf').elements[x] || document.getElementById(x)).value), k), person = async p => { await p.fill('[name=name]', 'Ann Example'); await p.fill('[name=phone]', '219-555-0100'); };
  { const p = await open('portal'); let t = await tell(p, 'Gary to Tulsa, flatbed, next Friday, deliver next Monday'); ok(/Ready next Friday Which day\?.*Until you pick one, it goes in your notes\./.test(t), 'an open day says where it goes: ' + t); await person(p); same(await vals(p, 'pickup_date', 'delivery_date', 'description'), ['', '', 'Ready: next Friday\nDeliver by: next Monday'], 'and stands in the notes'); await send(p); await done(p); ok(got(0, 'description') === 'Ready: next Friday\nDeliver by: next Monday' && !got(0, 'pickup_date'), 'sent without an answer: the words go along'); await p.click('.pt-done .again');
    await p.fill('#q-description', 'Mine.'); await tell(p, 'Gary to Tulsa, flatbed, next Friday, deliver next Monday'); await p.click('.qm-w[data-w="day:pickup_date"]'); same(await vals(p, 'description'), ['Mine.\nDeliver by: next Monday'], 'a day picked: its words leave the notes'); ok((await vals(p, 'pickup_date'))[0] > DAY(0), 'and the day is in its box'); await p.fill('#q-pickup_date', DAY(9)); await more(p); await p.fill('#q-delivery_date', DAY(12)); same([await vals(p, 'description'), await p.$$('.qm-q').then(a => a.length), /Until you pick/.test(await p.innerText('.qm-got'))], [['Mine.'], 0, false], 'filled by hand: that is an answer too'); await end(p); }
  { const p = await open('portal'); let t = await tell(p, 'Gary, IN to Tulsa, OK 45000 flatbed'); ok(/45000: ZIP or weight\?/.test(t), 'five digits that can be both: ' + t); same(await vals(p, 'delivery_zip', 'weight_lb', 'description'), ['', '', 'ZIP or weight: 45000'], 'nothing is taken'); await p.click('.qm-w[value="lb 45000"]'); same(await vals(p, 'delivery_zip', 'weight_lb', 'description'), ['', '45,000', ''], 'Weight'); ok(/Weight 45,000 lb/.test(await p.innerText('.qm-got')), 'and it says so');
    await tell(p, 'Gary, IN to Tulsa, OK 45000 flatbed'); await p.click('.qm-w[value="zip 45000"]'); same(await vals(p, 'delivery_zip', 'weight_lb', 'description'), ['45000', '', ''], 'ZIP'); t = await tell(p, '49503 to 75201 flatbed'); same(await vals(p, 'pickup_city', 'pickup_zip', 'delivery_city', 'delivery_zip'), ['', '49503', '', '75201'], 'ZIP to ZIP: in the ZIP boxes'); ok((t.match(/Add the city for this ZIP\./g) || []).length === 2 && !/list of towns/.test(t), 'and it asks for the cities'); await person(p); await send(p); ok(!W.posts.length && await p.isVisible('#q-pickup_city-e'), 'Send asks for them too');
    t = await tell(p, 'Gary Indiana to West Virginia, ready Jan 4'); same(await vals(p, 'pickup_city', 'delivery_city', 'description'), ['Gary, IN', '', 'Delivery: West Virginia'], 'only a state: no town is made of it'); ok(/Add the city\./.test(t), 'it says what is missing'); await p.fill('[name=delivery_city]', 'Weirton, WV'); same(await vals(p, 'description'), [''], 'the city typed: the note goes'); t = await tell(p, 'Gran Rapids to Tulsa, not flatbed'); same(await vals(p, 'pickup_city', 'trailer', 'description'), ['Gran Rapids', '', 'not flatbed'], 'a slip stays as typed, no trailer is picked'); ok(/Not on our list of towns\. Check the spelling and add the state\./.test(t), 'and it says so'); await end(p); }
  { const p = await open('portal'); await tell(p, 'Gary to Tulsa, flatbed or step deck, tomorrow, 42k, PO TEST-5, round trip, steel coils'); await p.fill('[name=weight_lb]', '43,000'); const t = await tell(p, 'Houston, TX to Denver, CO, RGN'); same(await vals(p, 'pickup_city', 'delivery_city', 'trailer', 'qm-t2', 'pickup_date', 'qm-po', 'description', 'weight_lb'), ['Houston, TX', 'Denver, CO', 'RGN', '', '', '', '', '43,000'], 'a second line: what the first one filled is gone, what was typed by hand stays'); ok(!await p.isChecked('#qm-round') && /Also in the form Weight 43,000 lb$/.test(t), 'and what stays is listed: ' + t);
    const u = await tell(p, 'deliver tomorrow'); ok(/Also in the form Pickup Houston, TX, Delivery Denver, CO, Trailer RGN, Weight 43,000 lb$/.test(u), 'a line with no towns adds to it: ' + u); same(await vals(p, 'pickup_city', 'delivery_date'), ['Houston, TX', DAY(1)], 'the towns stay'); await end(p); }
  // round 3, on the page: what was sent wrong before is right in the mail, and what stays in the form is named in full
  { const p = await open('portal'), dd = n => new Date(now + n * 864e5), md = d => (d.getMonth() + 1) + '/' + d.getDate(), wk = d => d.toLocaleDateString('en-US', { weekday: 'short' }); await tell(p, `Gary, IN to Tulsa, OK, flatbed, pickup ${wk(dd(15))} ${md(dd(15))}, delivery ${wk(dd(17))} ${md(dd(17))}`); await person(p); await send(p); await done(p); same([got(0, 'pickup_date'), got(0, 'delivery_date'), got(0, 'description')], [DAY(15), DAY(17), undefined], 'a weekday with a date: the date goes out');
    await p.click('.pt-done .again'); await tell(p, 'Gary, IN to Tulsa, OK, flatbed, any day but Monday'); await person(p); await send(p); await done(p); same([got(1, 'pickup_date'), got(1, 'description')], [undefined, 'any day but Monday'], 'a day ruled out goes out in his words');
    await p.click('.pt-done .again'); let t = await tell(p, 'Gary to Tulsa, 3 pcs 12000 lb each'); ok(/Is that each piece, or all of it\? Please add the total weight below\./.test(t) && (await vals(p, 'weight_lb'))[0] === '', 'a piece weight: it asks for the total: ' + t); t = await tell(p, 'Toronto to Gary'); ok(/Which one\? ?OH ?ON/.test(t), 'Toronto: the province is a choice: ' + t); await p.click('.qm-w[value=ON]'); same(await vals(p, 'pickup_city'), ['Toronto, ON'], 'and it fills');
    t = await tell(p, `Gary to Tulsa, ${wk(dd(15))} ${md(dd(16))}`); ok(/Which day\?/.test(t) && (await vals(p, 'pickup_date'))[0] === '', 'the two do not agree: it asks: ' + t); await p.click('.qm-w[value="' + DAY(16) + '"]'); same(await vals(p, 'pickup_date', 'description'), [DAY(16), ''], 'and takes the answer'); await end(p); }
  for (const w of [393, 1440]) { const p = await open('sample', w), t = await tell(p, 'Gary to Tulsa, step deck, any day but Monday, 3 pcs 12000 lb each'); ok(/Also in the form .*Weight 38,200 lb.*Steel beams, 6 pieces, Length .*, Width .*, Height .*Notes: .*crane/i.test(t) && !/Notes:.*any day/.test(t), 'sample ' + w + ': all that stays is named: ' + t); ok(await wide(p) <= 0, 'no sideways scroll'); await snap(p, 'sample-stays'); await end(p); }
  { const y = new Date(now).getFullYear(), p = await open('portal'), late = DAY(80), over = +late.slice(0, 4) !== y, t = await tell(p, 'Gary to Tulsa, ready ' + late); ok(/, \d{4}$/.test(t.trim()) === over, 'the year is said when it is not this one: ' + t); ok(!/you get a rate/i.test(await p.textContent('.qm')) && /and we quote both\./.test(await p.textContent('.qm')), 'no flat promise'); await end(p); }

  // ---- the two notes. They never hold a request
  { const p = await open('portal'); await basic(p); await p.fill('[name=pickup_city]', 'Grand Rapids, MI'); await p.fill('[name=delivery_city]', 'Dallas, TX'); await p.fill('[name=pickup_date]', DAY(5)); await more(p); await p.fill('#q-delivery_date', DAY(6)); await p.waitForFunction(() => !document.querySelector('.qm-note[data-k=tight]').hidden);
    ok(/^This looks tight\. It is about 1,1\d0 miles by road, and one driver needs about 4\d hours, required breaks and rest included\. You can still send it\.$/.test(await note(p, 'tight')), 'tight: ' + await note(p, 'tight')); await p.fill('#q-delivery_date', DAY(8)); await p.waitForFunction(() => document.querySelector('.qm-note[data-k=tight]').hidden); ok(true, 'time enough: it goes');
    await p.fill('#q-delivery_date', DAY(4)); await p.waitForFunction(() => /before the pickup day/.test(document.querySelector('.qm-note[data-k=tight]').textContent)); await p.fill('[name=height_ft]', '9\' 6"'); ok(/^At 9 ft 6 in tall, a step deck may fit better\./.test(await note(p, 'fit')), 'the trailer: ' + await note(p, 'fit')); await p.selectOption('[name=trailer]', 'Step deck'); ok(await note(p, 'fit') === '', 'a step deck: no note'); await p.selectOption('[name=trailer]', 'Flatbed');
    await send(p); await done(p); ok(W.posts.length === 1 && !/tight|fit better/.test(JSON.stringify(W.posts)), 'both notes stand and it goes at once'); await end(p); }

  // ---- a day that is gone in the options, and the same PO twice
  { const p = await open('portal', 1280, { world: { loads: [load('EFG-7', facts(1))] } }); await basic(p); await more(p); await p.fill('#qm-d2', DAY(-2)); await more(p); await send(p); ok(!W.posts.length && await p.evaluate(() => document.activeElement.id) === 'qm-d2' && await p.innerText('.qm .err') === 'Pick today or a later date.', 'a second day that is gone gets the cursor'); await p.fill('#qm-d2', '');
    await p.fill('#qm-po', 'PO test 7'); await p.waitForTimeout(200); await send(p); same(await note(p, 'po'), 'PO test 7 is already on load EFG-7, Gary, IN to Tulsa, OK. Did you mean to send it again? If so, press Send once more.', 'the PO is on a load: it asks'); ok(!W.posts.length, 'and nothing went'); await send(p); await done(p); ok(W.posts.length === 1 && /\nPO: PO test 7\nSame PO as before: yes, sent again on purpose$/.test(got(0, 'description')), 'once: the next press sends it, and says so');
    await p.click('.pt-done .again'); await basic(p); await p.fill('#q-description', 'Our PO TEST-8 again.'); await send(p); await done(p); ok(got(1, 'description') === 'Our PO TEST-8 again.', 'a new PO in the notes: no question, no line'); await p.click('.pt-done .again'); await basic(p); await p.fill('#q-description', 'PO TEST-8'); await send(p); ok(/is already on a request you sent on \w{3} \d+\./.test(await note(p, 'po')) && W.posts.length === 2, 'sent from here before: it asks'); await end(p); }

  // ---- a half-filled request waits
  { const p = await open('portal'); same(await kept(p), [], 'opened only: nothing is kept'); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.fill('[name=pickup_date]', DAY(3)); await more(p); await p.check('#qm-round'); ok(/Saved on this device/.test(await p.innerText('.qm-saved')), 'it says that it is saved');
    await to(p, '#/loads', '#ap-loads'); await to(p, '#/quotes', F); ok(await p.inputValue('[name=pickup_city]') === 'Gary, IN' && await p.inputValue('[name=pickup_date]') === DAY(3) && await p.isChecked('#qm-round') && /^You started this request on \w{3} \d+\./.test(await p.innerText('.qm-kept')), 'another screen and back: it is all there'); await snap(p, 'waits');
    await p.reload(); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_city]') === 'Gary, IN', 'and after a reload'); await p.evaluate(() => { const k = Object.keys(localStorage).find(x => /draft/.test(x)), d = JSON.parse(localStorage[k]); d.fields.pickup_date = '2026-01-05'; localStorage[k] = JSON.stringify(d); }); await p.reload(); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_date]') === '' && await p.inputValue('[name=pickup_city]') === 'Gary, IN', 'a day that has passed is left out');
    await p.click('.st>.st-add'); await p.locator('.st-c').nth(1).locator('[id$="-city"]').fill('Joplin, MO'); await p.reload(); await p.waitForSelector('.st-c'); same(await p.$$eval('.st-c [id$="-city"]', c => c.map(x => x.value)), ['Gary, IN', 'Joplin, MO', ''], 'the stops wait too');
    await to(p, '#/quotes/rush', F); ok(await p.inputValue('[name=pickup_city]') === '' && !await p.$('.qm'), 'the canceled truck form is its own'); await to(p, '#/quotes', '.qm-kept'); await p.click('.qm-kept button'); await p.waitForFunction(() => !document.querySelector('.qm-kept')); ok(await p.inputValue('[name=pickup_city]') === '' && !(await kept(p)).length, 'Start over empties it');
    await p.fill('[name=pickup_city]', 'Gary, IN'); W.mail = false; await p.fill('[name=delivery_city]', 'Tulsa, OK'); await p.selectOption('[name=trailer]', 'Flatbed'); await p.fill('[name=name]', 'Ann'); await send(p); await p.waitForSelector('.fail:visible'); ok((await kept(p)).length === 1, 'a request that did not go still waits');
    await p.click('#pt-out'); await p.waitForSelector('#pt-pw-form:visible'); same(await kept(p), [], 'signed out: nothing is left on the device'); await end(p); }
  { const p = await open('portal'); await p.evaluate(() => { const o = { at: Date.now(), fields: { pickup_city: 'Not yours' } }; localStorage.setItem('efg-ask-draft:somebody-else:', JSON.stringify(o)); }); await p.reload(); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_city]') === '' && !(await kept(p)).length, 'what another person left is not shown and goes'); await end(p); }
  { const p = await open('portal', 1280, { world: { companies: [{ id: '1', name: 'Example Steel (made up)' }, { id: '2', name: 'Example Pipe (made up)' }] } }); await p.fill('[name=pickup_city]', 'Gary, IN'); await p.selectOption('#pt-co', '2'); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value === ''); await p.selectOption('#pt-co', '1'); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value === 'Gary, IN'); ok(true, 'two companies: each keeps its own'); await end(p); }

  // ---- a delivered load: the way home, and a request that waits is not lost
  { const p = await open('portal', 1280, { world: { loads: [load('EFG-9', facts(8), { stage: 'delivered' })] } }); await p.fill('[name=pickup_city]', 'Mine, OH'); await to(p, '#/loads', '.pt-load'); await p.click('.pt-load'); await p.click('#lp-back'); await p.waitForSelector(F); same(await p.evaluate(() => ['pickup_city', 'delivery_city', 'trailer', 'pickup_date', 'delivery_date', 'description'].map(k => document.querySelector('#pt-qf').elements[k].value)), ['Tulsa, OK', 'Gary, IN', 'Flatbed', '', '', 'Return of load EFG-9.'], 'Send it back: turned round, no dates');
    ok(/Filled in from load EFG-9, turned round\./.test(await p.innerText('.pt-carried')) && /still here/.test(await p.innerText('.qm-kept')), 'it says where it comes from, and that another one waits'); await p.fill('[name=pieces]', '3'); await more(p); await p.check('#qm-share'); await to(p, '#/loads', '#ap-loads'); await to(p, '#/quotes', F); ok(await p.inputValue('[name=pieces]') === '3' && await p.isChecked('#qm-share'), 'what he changed stays, the options too'); await p.click('.qm-kept button'); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value === 'Mine, OH'); ok(true, 'the older one opens');
    ok(/still here: Tulsa, OK to Gary, IN\./.test(await p.innerText('.qm-kept')), 'and the return trip waits beside it'); await p.reload(); await p.waitForSelector('.qm-kept'); ok((await kept(p)).length === 2, 'after a reload both are there'); await p.locator('.qm-kept button', { hasText: 'Open that one' }).click(); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value !== ''); await end(p); }
  // sending the one that came from a load leaves the other one alone, and offers it
  for (const page of ['portal', 'sample']) { const real = page === 'portal', p = await open(page, 1280, real ? { world: { loads: [load('EFG-9', facts(8), { stage: 'delivered' })] } } : {}); await p.fill('[name=pickup_city]', 'Muskegon, MI'); await p.fill('[name=delivery_city]', 'Boise, ID'); await p.fill('#q-description', 'Two crates.'); await to(p, real ? '#/load/EFG-9' : '#/load/SAMPLE-6', '#lp-back'); await p.click('#lp-back'); await p.waitForSelector(F); ok(/still here: Muskegon, MI to Boise, ID\. Open that one/.test(await p.innerText('.qm-kept')), page + ': the other one is named');
    await p.fill('[name=pieces]', '3'); if (real) { ok((await kept(p)).length === 2, 'the carried request saves itself too'); await p.reload(); await p.waitForSelector(F); same(await vals(p, 'pickup_city', 'pieces'), ['Tulsa, OK', '3'], 'and a reload keeps it'); } await p.fill('[name=name]', 'Ann'); if (real) await p.fill('[name=phone]', '219-555-0100'); await send(p); await done(p); await snap(p, page + '-sent-one'); same(await p.$$eval('.qm-kept', a => a.filter(e => e.offsetParent).map(e => e.innerText)), ['A request you started is still here: Muskegon, MI to Boise, ID. Open that one'], page + ': sent, and the other one is offered'); if (real) ok(W.posts.length === 1 && (await kept(p)).length === 1, 'one went, one waits');
    await p.click('.pt-done .qm-kept button'); await p.waitForFunction(() => document.querySelector('#pt-qf').elements.pickup_city.value === 'Muskegon, MI'); same(await vals(p, 'delivery_city', 'description'), ['Boise, ID', 'Two crates.'], page + ': it opens whole'); await end(p); }
  { const p = await open('portal', 1280, { world: { loads: [load('EFG-9', facts(8), { stage: 'delivered' })] } }); await to(p, '#/load/EFG-9', '#lp-back'); await p.click('#lp-back'); await p.waitForSelector('.pt-carried'); await p.fill('[name=pieces]', '3'); await p.click('.pt-carried button'); await p.waitForFunction(() => !document.querySelector('.pt-carried')); same([await vals(p, 'pickup_city', 'pieces'), await kept(p)], [['', ''], []], 'Start with an empty form: it is empty'); await end(p); }
  { const p = await open('sample', 1280, { at: '#/load/SAMPLE-6', see: '#lp-back' }); await p.click('#lp-back'); await p.waitForSelector(F); ok(await p.inputValue('[name=pickup_city]') === 'Louisville, KY' && await p.inputValue('[name=delivery_city]') === 'Detroit, MI' && await p.inputValue('[name=pickup_date]') === '', 'sample: the way home'); await p.fill('[name=pickup_date]', DAY(4)); await to(p, '#/loads', '#ap-loads'); await to(p, '#/quotes', F); ok(await p.inputValue('[name=pickup_date]') === DAY(4), 'sample: it waits in the page'); same(await kept(p), [], 'sample: and never on the device');
    await more(p); await p.fill('#qm-po', 'PO-10418'); await p.fill('[name=name]', 'Ann'); await p.waitForTimeout(100); await send(p); ok(/already on load SAMPLE-1/.test(await note(p, 'po')), 'sample: the PO question'); await send(p); await done(p); ok(/^Request options:\nPO: PO-10418\nSame PO/.test(await p.innerText('#pt-sum')), 'sample: the lines are shown'); await end(p); }
  { const L = (() => { const w = { addEventListener() {} }; new Function('window', 'document', read('assets/load-page.js'))(w, {}); return w.EFGLoad; })(), st = (i, kind, city) => ({ id: 's' + i, n: i, kind, city, state: 'IN', pieces: i, status: 'done' }), b = L.again({ id: 'X', origin: { city: 'A', state: 'IN' }, dest: { city: 'C', state: 'IN' }, equipment: 'flatbed', facts: { stops: [st(1, 'pickup', 'A'), st(2, 'delivery', 'B'), st(3, 'delivery', 'C')] } }, true); same(b.stops.map(s => [s.kind, s.city]), [['pickup', 'C'], ['pickup', 'B'], ['delivery', 'A']], 'stops turned round: a delivery is a pickup now'); }

  // ---- on a load: the next step, the line to copy, the calendar
  { const p = await open('portal', 1280, { at: '#/load/EFG-7', see: '.lp-x', world: { loads: [load('EFG-7', facts(3)), load('EFG-8', facts(5, { late: 'eta_late', eta: { at: iso(130), said_at: iso(-1), source: 'tracking' }, shown: {} })), load('EFG-5', null, { stage: 'loaded', pickup_date: DAY(-1) })] } });
    ok(/^What happens next: the truck gets to Gary, IN\. The pickup appointment is \w{3} \d+, .* CT\.$/.test(await p.innerText('.lp-nx')), 'the next step with its appointment: ' + await p.innerText('.lp-nx')); await p.click('#lp-copy'); await p.waitForSelector('.lp-line'); const line = await p.evaluate(() => navigator.clipboard.readText()); ok(/^Load EFG-7, PO TEST-7, Gary, IN to Tulsa, OK\. Stage: Dispatched\. As of \w{3} \d+, [\d:]+ [AP]M CT\.$/.test(line) && await p.innerText('.lp-line') === line, 'the line: ' + line);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#lp-cal')]), cal = fs.readFileSync(await dl.path(), 'utf8'), flat = cal.replace(/\r\n /g, ''); ok(dl.suggestedFilename() === 'load-EFG-7.ics' && /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/.test(cal) && /END:VCALENDAR\r\n$/.test(cal) && !/[^\r]\n/.test(cal) && cal.split('\r\n').every(x => Buffer.byteLength(x) <= 75), 'a calendar file in its own shape');
    ok(flat.split('BEGIN:VEVENT').length === 3 && flat.includes('UID:EFG-7-pickup@efg-usa.com') && flat.includes('DTSTART:' + iso(48).replace(/[-:]|\.\d+/g, '')) && flat.includes('DTSTART;VALUE=DATE:' + DAY(4).replace(/-/g, '')) && flat.includes('SUMMARY:Pickup\\, Gary\\, IN\\, load EFG-7') && /does not change by itself/.test(flat), 'the hour as an hour, a day as a day: ' + flat); ok(/does not change by itself/.test(await p.innerText('#lp-xs')), 'and the page says it too');
    await to(p, '#/load/EFG-8', '.lp-x'); await p.waitForFunction(() => /EFG-8/.test(document.querySelector('.pt-lid').textContent)); await p.click('#lp-copy'); await p.waitForSelector('.lp-line'); const t = await p.innerText('.lp'); ok(!/late|Expected/i.test(await p.innerText('.lp-line')) && !/running late/i.test(t), 'a late load that is not shared yet gives nothing away');
    await to(p, '#/load/EFG-5', '.lp-x'); await p.waitForFunction(() => /EFG-5/.test(document.querySelector('.pt-lid').textContent)); await p.click('#lp-copy'); await p.waitForSelector('.lp-line'); ok(/^Load EFG-5, PO TEST-7, .*Stage: Loaded\. As of/.test(await p.innerText('.lp-line')) && await p.isVisible('#lp-cal'), 'the short page has the same row: ' + await p.innerText('.lp-line')); await end(p); }
  { const p = await open('sample', 1280, { at: '#/load/SAMPLE-3', see: '.lp-x' }); ok(/^What happens next: the truck gets to Joplin, MO, stop 3 of 4\. The delivery appointment is /.test(await p.innerText('.lp-nx')), 'four stops: the next one: ' + await p.innerText('.lp-nx')); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#lp-cal')]); ok((fs.readFileSync(await dl.path(), 'utf8').match(/BEGIN:VEVENT/g) || []).length === 2, 'the two stops that are ahead'); await to(p, '#/load/SAMPLE-6', '#lp-next'); ok(!await p.$('#lp-cal') && await p.$$eval('#lp-back', b => b.length) === 1, 'delivered: no calendar, one Send it back'); await end(p); }

  // ---- as it goes live: no one line, everything else is there
  for (const page of ['portal', 'sample']) for (const w of [360, 393, 1440]) { const p = await open(page, w, { asLive: true }); ok(!await p.$('.qm-one') && !!await p.$('details.qm') && await wide(p) <= 0, page + ' ' + w + ': the one line is off, More options is there'); await p.click('details.qm summary'); await p.fill('#qm-po', '45-0871'); ok((await p.textContent('.qm-n')) === ' (1 set)', page + ' ' + w + ': More options works without the one line'); await snap(p, page + '-aslive'); await end(p); }
  // ---- What's new: last in the menu, on a phone at the foot of Account
  for (const page of ['portal', 'sample']) for (const w of [360, 393, 768, 1440]) { const p = await open(page, w, { at: '#/account', see: '#ac-news' }); ok(await p.isVisible('.ap-nav a[data-v=news]') === w > 599 && await p.$eval('.ap-nav', e => e.scrollWidth <= e.clientWidth), page + ' ' + w + ': the bar holds its entries'); await p.click('#ac-news a'); await p.waitForSelector('.ap-news'); const t = await p.innerText('#pt-view'); ok(!/20\d\d|new!/i.test(t) && /More options/.test(t) && !/one line/i.test(t) && await wide(p) <= 0, page + ' ' + w + ": What's new"); if (page === 'sample') await snap(p, 'news'); await end(p); }

  // ---- how it stands at each width: nothing sideways, nothing small to press, labels on every box, by keyboard too
  for (const page of ['portal', 'sample']) for (const w of [360, 393, 768, 1440]) for (const dark of w === 393 ? [false, true] : [false]) { const p = await open(page, w, { dark }), t = page + ' ' + w + (dark ? ' dark' : ''); await snap(p, page + (dark ? '-dark' : '') + '-form'); await more(p); await p.click('.qm-b');
    if (page === 'sample') { await p.fill('[name=delivery_city]', 'Dallas, TX'); await p.fill('#q-delivery_date', DAY(3)); await p.fill('[name=height_ft]', '9.5'); await p.waitForFunction(() => !document.querySelector('.qm-note[data-k=tight]').hidden); } ok(await wide(p) <= 0, t + ': no sideways scroll');
    const odd = await p.$$eval('.qm-one button,.qm-one input,.qm summary,.qm input,.qm select,.qm-t', a => a.filter(e => e.offsetParent && e.type !== 'checkbox').map(e => [e.id || e.className || e.textContent, Math.round(e.getBoundingClientRect().height)]).filter(x => x[1] < 44)); same(odd, [], t + ': every control is 44 high'); same(await p.$$eval('.qm-one input,.qm input,.qm select', a => a.filter(e => !e.labels.length).map(e => e.id)), [], t + ': every box has a label'); await snap(p, page + (dark ? '-dark' : '') + '-open'); await end(p); }
  { const p = await open('portal'); await p.focus('.qm>summary'); await p.keyboard.press('Enter'); await p.keyboard.press('Tab'); ok(await p.evaluate(() => document.activeElement.id) === 'qm-by', 'More options opens by keyboard'); await end(p); }
  if (shots) for (const w of [393, 1440]) for (const id of ['SAMPLE-3', 'SAMPLE-6']) { const p = await open('sample', w, { at: '#/load/' + id, see: '.lp-x' }); await p.click('#lp-copy'); await p.waitForTimeout(300); await snap(p, id); await end(p); }

  same(noise, [], 'no page error and no block by the security rules'); await browser.close(); server.close();
  console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL ' + e.stack); process.exit(1); });
