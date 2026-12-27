// The count behind shutdown-freight-planner.html. No browser, no network.   node tools/test-shutdown.js
// Runs itself once for each time zone: a date must never move with the clock.
'use strict';
const { spawnSync } = require('child_process');
if (!process.env.SD_ZONE) {
  const got = ['America/Detroit', 'UTC', 'Asia/Tokyo'].map(TZ => { const r = spawnSync(process.execPath, [__filename], { env: Object.assign({}, process.env, { TZ, SD_ZONE: TZ }), encoding: 'utf8' }); console.log(TZ + ': ' + (r.stdout + r.stderr).split('\n').filter(l => !l.startsWith('=')).join('\n').trim()); return r; });
  const same = got.every(r => r.stdout === got[0].stdout); if (!same) console.log('FAIL the time zone changes the answer');
  process.exit(same && got.every(r => r.status === 0) ? 0 : 1);
}
const S = require('../assets/shutdown.js');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const eq = (a, b, m) => { console.log('= ' + JSON.stringify(a)); ok(JSON.stringify(a) === JSON.stringify(b), m + ': ' + JSON.stringify(a) + ' is not ' + JSON.stringify(b)); };
ok(new Date(2027, 0, 1).getTimezoneOffset() === { 'America/Detroit': 300, UTC: 0, 'Asia/Tokyo': -540 }[process.env.SD_ZONE], 'the time zone took');
const cal = (closed, sat) => ({ sat: !!sat, closed: (closed || []).map(S.num) });
const run = (needed, spare, road, book, c) => { const r = S.count(S.num(needed), spare, road, book, c || cal()); return ['deliver', 'pickup', 'ready', 'booked'].map(k => S.long(r[k])); };

// the known answers
eq(run('2027-04-12', 2, 3, 5), ['Thursday, April 8, 2027', 'Monday, April 5, 2027', 'Friday, April 2, 2027', 'Monday, March 29, 2027'], 'the worked plan');
eq(run('2027-04-12', 2, 3, 5, cal(['2027-04-02'])), ['Thursday, April 8, 2027', 'Monday, April 5, 2027', 'Thursday, April 1, 2027', 'Friday, March 26, 2027'], 'with Friday April 2 closed');
eq(run('2027-04-12', 2, 3, 5, cal([], true)), ['Friday, April 9, 2027', 'Tuesday, April 6, 2027', 'Monday, April 5, 2027', 'Wednesday, March 31, 2027'], 'Saturdays on');
eq(run('2027-01-05', 1, 2, 3, cal(['2027-01-01'])), ['Monday, January 4, 2027', 'Wednesday, December 30, 2026', 'Tuesday, December 29, 2026', 'Friday, December 25, 2026'], 'over New Year');
eq(run('2028-03-02', 1, 1, 1), ['Wednesday, March 1, 2028', 'Tuesday, February 29, 2028', 'Monday, February 28, 2028', 'Monday, February 28, 2028'], 'a leap day is a day');
eq(run('2027-03-01', 1, 0, 0), ['Friday, February 26, 2027', 'Friday, February 26, 2027', 'Thursday, February 25, 2027', 'Friday, February 26, 2027'], 'and 2027 has none');
eq(run('2027-03-16', 1, 1, 1), ['Monday, March 15, 2027', 'Friday, March 12, 2027', 'Thursday, March 11, 2027', 'Thursday, March 11, 2027'], 'over the spring clock change');
eq(run('2027-11-09', 1, 1, 1), ['Monday, November 8, 2027', 'Friday, November 5, 2027', 'Thursday, November 4, 2027', 'Thursday, November 4, 2027'], 'over the fall clock change');
eq(run('2027-03-15', 1, 1, 1, cal([], true)), ['Saturday, March 13, 2027', 'Friday, March 12, 2027', 'Thursday, March 11, 2027', 'Thursday, March 11, 2027'], 'clock change with Saturdays');
eq(run('2027-04-12', 0, 0, 0)[0], 'Monday, April 12, 2027', 'no spare days is the day itself');

// a needed date off the calendar: the count says so, and leaves it alone when it is kept
const sun = S.num('2027-04-11');
ok(!S.works(sun, cal()) && !S.works(sun, cal([], true)) && !S.works(S.num('2027-04-10'), cal()) && S.works(S.num('2027-04-10'), cal([], true)) && !S.works(S.num('2027-04-12'), cal(['2027-04-12'])), 'Sunday, Saturday and a closed Monday');
eq(S.long(S.count(sun, 0, 1, 1, cal()).needed), 'Sunday, April 11, 2027', 'never moved silently'); eq(run('2027-04-11', 1, 1, 1)[0], 'Friday, April 9, 2027', 'one day back from a kept Sunday');

// every working day of ten years, against a slow count the other way
for (let a = S.num('2026-01-01'); a < S.num('2036-01-01'); a += 17) { const b = S.back(a, 7, cal()); let k = 0; for (let i = b; i < a; i++) if (![0, 6].includes(new Date(i * 864e5).getUTCDay())) k++; ok(k === 7 && S.works(b, cal()), 'seven days back from ' + S.iso(a)); }

// dates that are not dates, numbers that are not counts
eq(['2027-02-29', '2028-02-29', '0002-04-12', '12027-04-12', '2027-13-01', '', null].map(S.num).map(v => v == null), [true, false, true, true, true, true, true], 'real dates only');
eq(['', '0', '12', '1.5', '-1', 'two', '1000'].map(S.whole), [null, 0, 12, null, null, null, null], 'whole numbers');

// order and flags
const piece = (name, needed, spare, road, o) => Object.assign({ id: 'id' + name.toLowerCase(), name, needed: S.num(needed), spare, road }, o);
const make = (pieces, o) => S.plan(Object.assign({ cal: cal(), book: 5, today: S.num('2027-03-01'), start: S.num('2027-04-12'), end: S.num('2027-04-23'), pieces }, o));
let p = make([piece('Late', '2027-04-20', 1, 1), piece('Early', '2027-04-12', 2, 3, { before: true })]);
eq(p.rows.map(r => [r.name, S.iso(r.next), r.todo.map(s => s[0])]), [['Early', '2027-03-29', ['booked']], ['Late', '2027-04-09', ['booked']]], 'next due first'); eq(p.flags, [], 'nothing to flag');
p = make([piece('Early', '2027-04-12', 2, 3), piece('Late', '2027-04-16', 0, 1)], { today: S.num('2027-04-06') });
eq(p.rows.map(r => [r.name, S.iso(r.next)]), [['Early', '2027-04-08'], ['Late', '2027-04-08']], 'dates behind us are not next');
eq(p.flags, ['Already past: Early (truck booked, ready to load, pick up). Check that each is done, or change the plan.'], 'what is past');
eq(make([piece('A', '2027-04-12', 2, 3)], { today: S.num('2027-03-29') }).flags, [], 'due today is not past');
p = make([piece('Gone', '2027-02-10', 0, 0), piece('Here', '2027-04-20', 1, 1)]); eq(p.rows.map(r => [r.name, r.next == null]), [['Here', false], ['Gone', true]], 'all past goes last');
eq(make([piece('A', '2027-04-12', 0, 1, { before: true }), piece('B', '2027-04-15', 0, 1, { before: true }), piece('C', '2027-04-14', 0, 1)]).flags, ['The outage starts Mon, Apr 12, 2027. Marked to be there before it, but not due until that day or later: A (Mon, Apr 12, 2027) and B (Thu, Apr 15, 2027).'], 'marked before, due after');
eq(make([piece('A', '2027-04-12', 2, 3), piece('B', '2027-04-09', 1, 1), piece('C', '2027-04-08', 0, 2)]).flags, ['More than one delivery on a day. Thu, Apr 8, 2027: A, C and B.'], 'the same day');
eq(make([piece('A', '2027-04-26', 0, 1)]).flags, ['Needed after the outage ends on Fri, Apr 23, 2027: A. Check the date.'], 'after the end');

// a day off that was kept is said, on the page and in the calendar file
p = make([piece('Pump skid', '2027-04-18', 0, 1), piece('Valve', '2027-04-14', 0, 1)], { cal: cal(['2027-04-14']) });
eq(p.flags, ['Needed on a day off, kept on purpose: Valve (Wed, Apr 14, 2027) and Pump skid (Sun, Apr 18, 2027).'], 'kept days off');
ok(S.ics({ rows: p.rows, now: new Date(0) }).replace(/\r\n /g, '').split('The needed date is a day off\\, kept on purpose.').length === 11, 'said in every entry of both');
ok(!/day off/.test(make([piece('A', '2027-04-17', 0, 1)], { cal: cal([], true) }).flags.join()), 'a Saturday that counts is no day off');

// the calendar file
ok(S.lane('Gary, IN', '') === 'Pickup: Gary, IN.' && S.ics({ rows: p.rows, lane: S.lane('Gary, IN', 'Erie, PA'), now: new Date(0) }).replace(/\r\n /g, '').includes('DESCRIPTION:Pickup: Gary\\, IN. Delivery: Erie\\, PA.\\n'), 'the cities are in the calendar file');
const file = S.ics({ rows: make([piece('Pump; big, "one"\nx', '2028-03-01', 1, 1, { id: 'idpump', oversize: true })], { start: null, end: null }).rows, seq: 2, now: new Date(Date.UTC(2027, 0, 2, 3, 4, 5)), example: true });
eq([...file.matchAll(/^DTSTART;VALUE=DATE:(\d+)\r$/gm)].map(m => m[1]), ['20280221', '20280225', '20280228', '20280229', '20280301'], 'one all-day entry for each date');
eq([...file.matchAll(/^DTEND;VALUE=DATE:(\d+)\r$/gm)].map(m => m[1]), ['20280222', '20280226', '20280229', '20280301', '20280302'], 'each ends the next day');
ok(new Set(file.match(/^UID:.*$/gm)).size === 5 && file.split('\r\n').every(l => Buffer.byteLength(l) <= 75) && !/[^\r]\n/.test(file), 'five ids, short lines, right line ends');
ok(/SUMMARY:Example\\, not a real job: Truck booked by: Pump\\; big\\, "one"\\nx/.test(file.replace(/\r\n /g, '')) && /DTSTAMP:20270102T030405Z/.test(file) && /SEQUENCE:2/.test(file), 'text is escaped, the example is marked');
console.log((n - fail) + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
