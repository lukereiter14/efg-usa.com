// The top of a load, its stops, the truck and the load sheet.  node tools/test-load-show.js   (needs Playwright and Chromium)
// All loads are the made-up ones of the sample. SHOTS=folder saves pictures.
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(b); })).listen(0); await new Promise(r => srv.once('listening', r));
  const b = await chromium.launch();
  for (const width of [393, 1440]) {
    const c = await b.newContext({ viewport: { width, height: 852 }, reducedMotion: 'reduce' }), p = await c.newPage(), errs = []; await c.route(/^https/, r => r.abort()); p.on('pageerror', e => errs.push(e.message));
    const go = async (h, sel) => { await p.goto('about:blank'); await p.goto('http://127.0.0.1:' + srv.address().port + '/portal-sample.html#/' + h); await p.waitForSelector(sel || '.ls-top'); await p.waitForTimeout(300); };
    const text = s => p.$eval(s, e => e.innerText).catch(() => ''), side = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth), say = width + ': ';
    const page = async id => { await go('load/' + id); ok(await side() <= 0, say + id + ' does not scroll sideways'); const t = await text('#pt-view'); ok(!/\bmiles?\b|on time|not heard/i.test(t), say + id + ': no miles, no "on time", no silent truck'); ok(!/undefined|null|NaN/.test(t), say + id + ': nothing unfinished shows'); return t; };

    // the late one: place, new time and what was due stand in the first screen
    await page('SAMPLE-4'); ok(/Near Knoxville, TN/.test(await text('.lt-h')), say + 'where it is');
    ok(/Now expected\s+\w{3}, \w{3} \d+, 9:00 AM CT[\s\S]*was due/.test(await text('.ls-late')), say + 'the new time and the old one: ' + await text('.ls-late'));
    ok(await p.$eval('.ls-late dd', e => e.getBoundingClientRect().bottom) < 852, say + 'the time is in the first screen');
    ok(/Running late[\s\S]*What we are doing[\s\S]*Next update by/.test(await text('.lp-alert')) && (await p.$$('.lp-alert')).length === 1, say + 'late is said once, with what we do');
    ok(await p.$eval('.lp-mapbox', e => e.getBoundingClientRect().top) > await p.$eval('.ls-top', e => e.getBoundingClientRect().bottom), say + 'the map comes after the answer');
    ok((await p.$$('.ls-rail li')).length === 6 && await p.$eval('.ls-rail [aria-current]', e => e.textContent).then(t => /Loaded/.test(t)), say + 'six stages, one is now');
    for (const id of ['ls-who', 'ls-on', 'ls-print']) ok(await p.isVisible('#' + id), say + '#' + id + ' is there');
    await p.click('#ls-on'); ok(await p.isVisible('.lk-onb [data-to=whole]'), say + 'Send this on opens');

    // six stops, planned beside what happened
    await page('SAMPLE-7'); const st = await p.$$eval('.ls-stops > li', a => a.map(x => x.innerText)); ok(st.length === 6, say + 'six stops: ' + st.length);
    ok(/7:00 AM to\s+9:00 AM CT/.test(st[0]) && /7:10 AM/.test(st[0]) && /8:20 AM/.test(st[0]), say + 'planned, arrived and loaded: ' + st[0]); ok(!/Arrived|Unloaded/.test(st[3]), say + 'nothing happened yet at stop 4: ' + st[3]);
    ok(await p.$eval('.ls-stops [data-state=now]', e => e.dataset.stop) === '4', say + 'stop 4 is next');
    ok(/Sample Carrier[\s\S]*USDOT 0000000[\s\S]*MC 000000[\s\S]*Vetted/.test(await text('.ls-truck')) && await p.isVisible('.ls-tel'), say + 'the truck, and the driver to call');

    await page('SAMPLE-8'); ok(/Size[\s\S]*Permits[\s\S]*Escorts[\s\S]*Travel/.test(await text('.ls-wide')), say + 'the oversize move');
    const d = await page('SAMPLE-6'); ok(!/Sample Driver|555-0142|S-/.test(d) && /Sample Carrier/.test(d), say + 'delivered: the driver and the truck are gone'); ok(/Signed POD\s+On file/.test(await text('.ls-cells')), say + 'the POD at once');
    const z = await page('SAMPLE-9'); ok(!/Commodity|Trailer|Carrier|Oversize|Expected/.test(z), say + 'a load with no facts has no empty rows');
    await page('SAMPLE-2'); ok(/Vetted[\s\S]*Sample Driver/.test(await text('.lp-gate')) && !(await p.$('.ls-truck')), say + 'the check at the gate has the truck, once');

    // the sheet
    for (const [id, most] of [['SAMPLE-4', 1], ['SAMPLE-6', 1], ['SAMPLE-5', 1], ['SAMPLE-8', 1], ['SAMPLE-7', 2], ['SAMPLE-9', 1]]) {
      await go('load/' + id + '/sheet', '.sh'); ok(await side() <= 0, say + id + ' sheet does not scroll sideways'); const t = await text('.sh');
      ok(t.includes(id) && /Sample, not a real load/.test(t) && /Luke Reiter/.test(t), say + id + ' sheet: number, sample, contact'); ok(!/\$\d|\brate\b|\bmiles?\b|undefined|NaN/i.test(t), say + id + ' sheet: no rate, no miles');
      if (width > 1000) { const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: false }), m = (pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length; ok(m >= 1 && m <= most, id + ' prints on ' + m + ' pages, at most ' + most); }
      if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'sheet-' + id + '-' + width + '.png'), fullPage: true });
    }
    await go('load/SAMPLE-7/sheet', '.sh'); const mine = await text('.sh'); await go('l/whole-SAMPLE-7', '.sh'); const on = await text('.sh');
    ok(/555-0142/.test(mine) && !/555-0142/.test(on) && /Sample Driver/.test(on), say + 'the sheet that is passed on has no phone of the driver'); ok(!/\$/.test(await text('#pt-view')), say + 'and no rate');
    if (width === 1440) {      // only when the office allows it, and nothing the office did not send
      const r = await p.evaluate(() => {
        const L = window.EFGLoad, S = window.EFGShow, box = document.createElement('div'), pg = { who: 'customer', stage: 'loaded', refs: [], from: {}, to: {}, facts: { steps: [] } }, tos = whole => { window.EFGLink.onward(box, { page: pg, links: [], whole, live: () => true }); return [...box.querySelectorAll('[data-to]')].map(x => x.dataset.to); };
        const l = (m, c, dr) => ({ facts: { milestone: m, steps: [], carrier: c, driver: dr } }), C = { name: 'A', usdot: '12', vetted: 'yes' }, D = { truck: '7', name: 'B', phone: '+1 616 555 0100' };
        return { off: tos(false), on: tos(true), open: S.truck(l('booked', C, D)), covered: S.truck(l('truck', C, D)), out: S.truck(l('picked_up', C, D)), done: S.truck(l('delivered', C, D)), none: S.truckBox(l('picked_up', null, null)), wide: S.wideBox(l('picked_up')) };
      });
      ok(!r.off.includes('whole') && r.on[0] === 'whole', 'the whole load is offered only when allowed: ' + r.off + ' / ' + r.on); ok(!r.open.carrier && r.covered.carrier === 'A' && !r.covered.driver && r.covered.vetted === false, 'carrier from Covered, no driver yet, Vetted only when it is true');
      ok(r.out.phone === '(616) 555-0100' && !r.done.driver && !r.done.number && !r.done.phone, 'driver until delivered'); ok(!r.none && !r.wide, 'no part without its facts');
    }
    ok(!errs.length, say + 'no errors: ' + errs.join(' | ')); await c.close();
  }
  await b.close(); srv.close(); console.log(n - fail + ' of ' + n + ' checks passed'); process.exit(fail ? 1 : 0);
})();
