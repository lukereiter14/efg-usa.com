/* The sample portal: made-up loads of the two months before this one, for Papers and the monthly report. No name of a person or a company is in it, and every rate is one digit over and over.
 * portal-sample.js hands in how a sample load is made, so a load here opens like any other. */
(function () {
  'use strict';
  /* lane, trailer, freight, pieces, pounds, rate in cents. One line for each kind of load; the months below say how often it ran. */
  var KIND = { tulsa: [['Gary', 'IN'], ['Tulsa', 'OK'], 'Flatbed', 'steel coils', 3, 44000, 222200], louis: [['Detroit', 'MI'], ['Louisville', 'KY'], 'Flatbed', 'crated machine parts', 4, 12600, 111100], nash: [['Cleveland', 'OH'], ['Nashville', 'TN'], 'Step deck', 'machinery', 2, 31500, 222200],
    pitt: [['Grand Rapids', 'MI'], ['Pittsburgh', 'PA'], 'Flatbed', 'steel beams', 6, 38200, 111100], atl: [['Toledo', 'OH'], ['Atlanta', 'GA'], 'RGN', 'a wheel loader', 1, 41800, 444400], char: [['Pittsburgh', 'PA'], ['Charlotte', 'NC'], 'Conestoga', 'aluminum coils', 5, 38000, 222200] };
  /* The newest month first. '!' the delivery was late, '*' a claim, settled. */
  var RAN = ['tulsa nash louis tulsa pitt char tulsa louis nash! tulsa atl louis pitt tulsa'.split(' '), 'tulsa louis nash tulsa pitt char! louis tulsa* nash tulsa louis'.split(' ')];
  function row(x, cents) { return [x[0].split(', '), x[1].split(', '), x[2], x[3], x[4], x[5], cents]; }
  window.EFGSampleHistory = function (o) {      // o: {made, set, time, step, off, today, freight: what the visitor ships, or null}
    var K = KIND, f = o.freight, X = f && f.loads, q = f && f.quotes[3]; if (f) K = { tulsa: row(X[3], 222200), louis: row(X[6], 111100), nash: row(X[2], 222200), pitt: row(X[1], 111100), atl: row(X[4], 444400), char: row([q[0], q[1], q[2], q[4].charAt(0).toLowerCase() + q[4].slice(1), q[5], q[6]], 222200) };
    var out = [], no = 39, po = 10309, first = o.today.slice(0, 7);
    RAN.forEach(function (ran) {
      var y = +first.slice(0, 4), m = +first.slice(5, 7), days = [], d, i; if (--m < 1) { m = 12; y--; } first = y + '-' + ('0' + m).slice(-2);
      for (i = 31; i > 2; i--) { d = first + '-' + ('0' + i).slice(-2); if (new Date(d + 'T12:00:00Z').getUTCMonth() === m - 1 && !o.off(d)) days.push(d); }
      ran.forEach(function (r, n) {
        var k = K[r.replace(/\W/g, '')], late = /!/.test(r), bad = /\*/.test(r), end = days[Math.floor(n * (days.length - 1) / (ran.length - 1))], go = o.step(end, -1), ask = o.step(go, -2), t = o.time;
        function win(day, a, b) { return { date: day, from: t(day, a), to: t(day, b), how: 'appointment', said_at: t(ask, '09:30'), source: 'efg' }; }
        out.push(o.made({ id: 'SAMPLE-' + no--, refs: [{ kind: 'po', value: 'PO-' + (po -= 3) }, { kind: 'bol', value: '77' + (29 - Math.floor(out.length / 10)) + '-' + (90 - out.length * 3) }], origin: { city: k[0][0], state: k[0][1] }, dest: { city: k[1][0], state: k[1][1] }, equipment: k[2], freight: { what: k[3], pieces: k[4], weight_lb: k[5] },
          times: [[t(ask, '09:10'), 'efg'], [t(ask, '11:20'), 'efg'], [t(ask, '14:35'), 'carrier'], [t(go, '08:15'), 'tracking'], [t(go, '09:35'), 'tracking'], [t(end, late ? '12:50' : '08:40'), 'tracking'], [t(end, late ? '13:45' : '09:50'), 'carrier'], [t(end, '15:20'), 'efg']], pickup: win(go, '08:00', '11:00'), delivery: win(end, '08:00', '11:00'),
          more: { ontime: { pickup: true, delivery: !late }, agreed: { total_cents: k[6] }, claim: bad ? { kind: 'damage', state: 'settled' } : null }, papers: ['bol', 'pod'], bills: ['invoice', 'signed_quote'] }));
      });
    });
    return out;
  };
})();
