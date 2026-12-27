// The sums behind crane-day-planner.html. No browser, no network.   node tools/test-crane-day.js
'use strict';
const C = require('../assets/crane-day.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' is not ' + JSON.stringify(b));
const T = s => C.mins(s), trucks = (k, p) => Array.from({ length: k }, (_, i) => ({ id: 'id' + i, name: '', load: '', picks: p }));
const base = o => Object.assign({ open: null, close: null, first: T('07:00'), perPick: 15, between: 10, early: 20, breakStart: T('12:00'), breakEnd: T('12:30'), hold: null, trucks: trucks(6, 4) }, o);
const col = (p, k) => p.rows.map(r => C.clock(r[k]));

// the worked example
let p = C.plan(base());
eq(col(p, 'arrive'), ['6:40 AM', '7:50 AM', '9:00 AM', '10:10 AM', '11:20 AM', '1:00 PM'], 'arrivals');
eq(col(p, 'start'), ['7:00 AM', '8:10 AM', '9:20 AM', '10:30 AM', '11:40 AM', '1:20 PM'], 'starts');
eq(col(p, 'clear'), ['8:00 AM', '9:10 AM', '10:20 AM', '11:30 AM', '1:10 PM', '2:20 PM'], 'clear');
eq(p.gaps, [10, 10, 10, 10, 10], 'gaps'); eq(C.idle(p.gaps), 'Between trucks the crane is idle 50 minutes in all, over 5 gaps.', 'idle words');

// the break
const one = o => C.plan(base(Object.assign({ trucks: trucks(1, 4) }, o))).rows[0];
eq(one({ first: T('12:00') }).start, 750, 'a start on the first minute of the break moves');
eq(one({ first: T('12:29') }).start, 750, 'and on the last'); eq(one({ first: T('12:30') }).start, 750, 'the end of the break is work');
eq(one({ first: T('11:00') }).clear, 720, 'done as the break starts: not stretched'); eq(one({ first: T('11:01') }).clear, 751, 'one minute over: stretched');
p = C.plan(base({ first: T('10:55'), trucks: trucks(2, 4) }));   // clear 11:55, next would start 12:05
eq([p.rows[1].start, p.rows[1].arrive], [750, 730], 'the next truck waits for the break to end'); eq(p.gaps, [5], 'break is not crane idle time');
eq(C.plan(base({ between: 0, trucks: trucks(3, 1) })).gaps, [], 'no gap, no idle'); eq(C.idle([]), '', 'and nothing said');
ok(C.plan(base({ first: T('12:10') })).moved && !C.plan(base()).moved, 'says when the first pick moved');

// flags
eq(C.plan(base({ open: T('06:40'), close: T('14:20'), hold: 1 })).flags, [], 'on the minute is fine');
const f = C.plan(base({ open: T('07:00'), close: T('14:00') })).flags;
eq(f, ['Truck 1 is there at 6:40 AM, before the site opens at 7:00 AM.', 'Truck 6 is clear at 2:20 PM, after the site closes at 2:00 PM.'], 'open and close');
eq(C.plan(base({ hold: 0, trucks: trucks(1, 1) })).flags, ['At 6:40 AM, 1 truck is waiting (Truck 1) and the site has room for 0.'], 'no room at all');
p = C.plan(base({ early: 60, perPick: 5, between: 5, hold: 2, breakStart: null, breakEnd: null, trucks: trucks(4, 1) }));   // starts 7:00, 7:10, 7:20, 7:30; arrivals 6:00 to 6:30
eq(p.flags, ['At 6:30 AM, 4 trucks are waiting (Truck 1, Truck 2, Truck 3 and Truck 4) and the site has room for 2. The site is over its room at 2 arrivals in all.'], 'too many waiting');
eq(C.waiting(C.plan(base({ early: 0 })).rows).map(w => w.who.length), [0, 0, 0, 0, 0, 0], 'a truck that starts as it arrives does not wait');
eq(C.waiting(C.plan(base({ early: 10, perPick: 5, between: 5, breakStart: null, breakEnd: null, trucks: trucks(2, 1) })).rows).map(w => w.who.length), [1, 1], 'a truck that starts as another arrives is not waiting');

// one day only
ok(/Truck 1 would not be clear before midnight/.test(C.plan(base({ first: T('23:00'), trucks: trucks(1, 4) })).error), 'midnight is past the day');
ok(C.plan(base({ first: T('22:59'), trucks: trucks(1, 4) })).rows, '11:59 PM is in the day');
ok(/day before/.test(C.plan(base({ first: T('00:10') })).error), 'an arrival the day before');
eq(['00:00', '00:05', '12:00', '23:59'].map(T).map(C.clock), ['12:00 AM', '12:05 AM', '12:00 PM', '11:59 PM'], 'clock');
eq(['', '7', '1.5', '-3', '0', ' 12 ', 'abc', '99999'].map(C.whole), [null, 7, null, null, 0, 12, null, null], 'whole numbers only');

// the pin
eq(C.pin('42.9634, -85.6681').text, '42.9634, -85.6681', 'pin'); eq(C.pin('42.9634° N, 85.6681° W').text, '42.9634, -85.6681', 'pin with letters'); eq(C.pin(''), null, 'no pin');
ok(/-90 to 90/.test(C.pin('-95.1, 42').error) && /-180 to 180/.test(C.pin('42, -185').error) && C.pin('42').error && C.pin('Main St').error, 'pin range');
ok(C.pin('90,180').text && C.pin('-90 -180').text && C.pin('42.9, 85.6').note && !C.pin('42.9, -85.6').note, 'edges, and a missing minus');
eq(C.pin('42.9, -85.6').url, 'https://www.google.com/maps/search/?api=1&query=42.9%2C-85.6', 'map link');

eq(['(42.9634, -85.6681)', '[42.9634,-85.6681]', '42°57\'48.24"N 85°40\'5.16"W', '42°57′48.24″ N, 85°40′5.16″ W', "42° 57.804' N 85° 40.086' W"].map(s => C.pin(s).text), Array(5).fill('42.9634, -85.6681'), 'brackets, and degrees with minutes');
eq(C.pin('33°51\'0"S 151°12\'0"E').text, '-33.85, 151.2', 'south and east'); ok(['42°61\'0"N 85°0\'0"W', '(42.9634, -85.6681', '()', '42°57\'48" 85°40\'5"'].every(s => C.pin(s).error), 'a broken pin is still refused'); ok(/-90 to 90/.test(C.pin('91°0\'0"N 85°0\'0"W').error), 'range holds for degrees too');
eq(['2027-03-04', '2028-02-29', '12027-03-14', '0002-03-04', '2100-01-01', '2027-02-29', '', undefined].map(C.day), ['2027-03-04', '2028-02-29', '', '', '', '', '', ''], 'a real day, four-digit year');

// the calendar file
const rows = C.plan(base()).rows; rows[0].name = 'A, b; c\\d'; rows[0].load = 'Panel é\nEND:VEVENT ' + 'é'.repeat(80);
const text = C.ics({ date: '2027-03-04', rows, where: 'Gate 2, Main St\nEntrance pin 1, 2', seq: 3, now: new Date(Date.UTC(2027, 0, 1)) });
ok(text.split('\r\n').every(l => Buffer.byteLength(l) <= 75) && !/[^\r]\n/.test(text), 'lines end right and stay short');
const flat = text.replace(/\r\n /g, ''), all = re => [...flat.matchAll(re)].map(m => m[1]);
eq(all(/^DTSTART:(.*)\r$/gm), ['064000', '075000', '090000', '101000', '112000', '130000'].map(x => '20270304T' + x), 'floating starts');
eq([all(/^BEGIN:VEVENT(\r)$/gm).length, all(/^END:VEVENT(\r)$/gm).length, new Set(all(/^UID:(.*)\r$/gm)).size], [6, 6, 6], 'six events, six ids');
ok(!/TZID|VTIMEZONE|DTSTART:\S+Z/.test(flat) && flat.includes('SUMMARY:A\\, b\\; c\\\\d\\, Panel é\\nEND:VEVENT ' + 'é'.repeat(80)) && flat.includes('LOCATION:Gate 2\\, Main St\\nEntrance pin 1\\, 2'), 'no zone, all escaped');
ok(!/@|616/.test(text), 'no phone or email');

// from where to where
eq([C.lane(' Gary,  IN ', 'Tulsa, OK'), C.lane('', 'Tulsa, OK'), C.lane('Gary, IN', ''), C.lane()], ['Pickup: Gary, IN. Delivery: Tulsa, OK.', 'Delivery: Tulsa, OK.', 'Pickup: Gary, IN.', ''], 'the two cities in words');
eq([C.spot('1 Main St', 'Tulsa, OK 74103', '1, 2'), C.spot('1 Main St, tulsa, ok', 'Tulsa, OK 74103', ''), C.spot('1 Tulsa Rd', 'Tulsa, OK', ''), C.spot('', 'Tulsa, OK', ''), C.spot('', '', '')], ['1 Main St\nTulsa, OK 74103\nEntrance pin 1, 2', '1 Main St, tulsa, ok', '1 Tulsa Rd\nTulsa, OK', 'Tulsa, OK', ''], 'where a truck goes, the town once');
const two = C.plan(base({ trucks: [{ id: 'a', name: '', load: 'Beams', picks: 1, from: 'Gary, IN' }, { id: 'b', name: '', load: '', picks: 1, from: 'Toledo, OH', other: true }] })).rows; eq(two.map(r => [r.from, r.other]), [['Gary, IN', false], ['Toledo, OH', true]], 'a truck keeps its pickup'); eq(rows[1].from, '', 'no city, nothing said');
const cal = C.ics({ date: '2027-03-04', rows: two, where: 'Tulsa, OK', to: 'Tulsa, OK', now: new Date(0) }).replace(/\r\n /g, '');
ok(cal.includes('SUMMARY:Truck 1\\, Beams\\, from Gary\\, IN\r') && cal.includes('SUMMARY:Truck 2\\, from Toledo\\, OH\r') && cal.includes('LOCATION:Tulsa\\, OK\r') && cal.includes('\\nLoads in Toledo\\, OH\\nDelivers to Tulsa\\, OK\\n'), 'the calendar says where from and where to'); ok(!/, from |Loads in|Delivers/.test(flat), 'and nothing of it without cities');
console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
