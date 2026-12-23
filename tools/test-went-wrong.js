// Browser and wording checks for when-something-goes-wrong.html and its damage note maker.
// node tools/test-went-wrong.js [folder for screenshots]   (needs Playwright and Chromium). Serves this folder; every other request is stopped.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), shots = process.argv[2], FILE = 'when-something-goes-wrong.html';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
let fail = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const squash = s => s.replace(/\s+/g, ' ').trim();

// Everything the page says EFG does, beside the live sentence it rests on: [page, live words, what this page says]
const OURS = [
  ['how-we-work.html', 'You hear it from us first.', 'If something changes, you hear it from us first.'],
  ['carrier-vetting.html', 'We stay on the load until it is delivered.', 'We stay on the load until it is delivered.'],
  ['approved-vendor.html', 'call us the same day. We take it to the carrier and stay on it with you.', 'call us the same day, at the number at the top of the page. We take it to the carrier and stay on it with you.'],
  ['approved-vendor.html', 'Damage or a short count', 'it goes the same way as damage. Call us the same day, and we take it to the carrier.'],
  ['truck-canceled.html', 'How we vet a carrier', 'How we vet a carrier']
];

(async () => {
  const server = http.createServer((req, res) => {
    fs.readFile(path.join(root, decodeURIComponent(req.url.split('?')[0])), (err, body) => {
      if (err) { res.statusCode = 404; return res.end(); }
      res.setHeader('content-type', TYPES[path.extname(req.url.split('?')[0])] || 'application/octet-stream'); res.end(body);
    });
  });
  const port = 19000 + process.pid % 900;
  await new Promise((r, no) => { server.on('error', no); server.listen(port, '127.0.0.1', r); });
  const base = 'http://127.0.0.1:' + port + '/', browser = await chromium.launch(), errors = []; let asked = [];
  async function open(width, opt) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: width || 1366, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] }, opt));
    await ctx.route(u => !u.href.startsWith(base), r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message)); page.on('request', r => asked.push(r.url()));
    await page.goto(base + FILE, { waitUntil: 'load' });
    return page;
  }
  try {
    // ---- the words
    let page = await open(1366, { reducedMotion: 'reduce' });
    const text = squash(await page.innerText('main')), low = text.toLowerCase();
    ok(await page.title() === 'Late Truck, Damaged Freight, Short Count: What to Do | EFG', 'title');
    ok(await page.innerText('h1') === 'When something goes wrong.', 'heading');
    ok(!/\b(broker|partner|desk)/i.test(squash(await page.content())), 'a word that must not appear');
    ok(!/our (trucks|drivers)|we have never|guarantee|\$\s?\d|\(616\)|@efg/i.test(text), 'a promise, a price or contact details in the body');
    for (const s of ['less than 9 months to file a claim', 'less than 2 years to sue after it turns the claim down in writing', 'acknowledge a written claim within 30 days', 'firm offer within 120 days', 'another every 60 days', 'No federal rule sets a minimum for cargo insurance on general freight', 'This is a plain summary, not legal advice. Your bill of lading and your own counsel come first.', 'Rules read on December 23, 2026']) ok(text.includes(s), 'missing: ' + s);
    let rest = text;
    for (const [f, live, here] of OURS) {
      const t = squash(fs.readFileSync(path.join(root, f), 'utf8').replace(/<[^>]+>/g, '')).toLowerCase();
      ok(t.includes(live.toLowerCase()), 'no longer on ' + f + ': ' + live); ok(low.includes(here.toLowerCase()), 'changed here: ' + here); rest = rest.split(here).join(' ');
    }
    rest = rest.replace(/If we booked (?:your|the) truck[,:]/g, '');
    ok(!/\b(we|us|our|EFG)\b/i.test(rest), 'a sentence about us with no live sentence behind it: ' + (rest.match(/.{40}\b(we|us|our|EFG)\b.{40}/i) || [''])[0]);

    // ---- six problems, three parts each, all reachable from the top
    ok(await page.locator('.ww-jump li a').count() === 6 && await page.locator('.ww-s').count() === 6, 'six problems');
    for (const s of await page.locator('.ww-s').all()) ok(squash((await s.locator('h3').allInnerTexts()).join('|')) === 'Do this now|Write this down|How to keep it from happening', 'three parts in ' + await s.getAttribute('id'));
    for (const a of await page.locator('.ww-jump a').all()) ok(await page.locator(await a.getAttribute('href')).count() === 1, 'jump link goes nowhere');
    for (const a of await page.locator('.ww-jump li a').all()) ok(await a.innerText() === await page.innerText((await a.getAttribute('href')) + ' h2'), 'the link and the heading say different things');

    // ---- the note, by keyboard only, with every request watched
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(400); await page.evaluate(() => scrollTo(0, 0)); asked = [];   // the two marks in the page's foot load when it is reached
    const store = () => page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])), before = await store();
    await page.focus('#ww-load'); await page.keyboard.type('BOL 1182'); await page.keyboard.press('Tab');
    await page.fill('#ww-date', '2026-12-23'); await page.fill('#ww-time', '14:05');
    await page.focus('#ww-what'); await page.keyboard.type('Two tubes bent <b>at one end</b>'); await page.keyboard.press('Tab');
    await page.keyboard.type('2 of 48'); await page.keyboard.press('Enter'); await page.keyboard.press('Tab');
    await page.keyboard.type('Wrap torn'); await page.keyboard.press('Tab'); await page.keyboard.type('J. Example'); await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    const want = 'DAMAGE NOTE\n\nLoad or bill of lading number:\nBOL 1182\n\nDate and time:\nDecember 23, 2026, 2:05 PM\n\nDamaged or missing:\nTwo tubes bent <b>at one end</b>\n\nHow many pieces:\n2 of 48\n\nPackaging:\nWrap torn\n\nDelivery receipt signed by:\nJ. Example\n\nPhotos taken:\nYes';
    const got = await page.textContent('#ww-text'); ok(got === want, 'the note reads:\n' + got);
    ok(!/claim|fault|blame|\$/i.test(got), 'the note goes past the facts');
    await page.focus('#ww-copy'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    ok(await page.evaluate(() => navigator.clipboard.readText()) === want && /Copied/.test(await page.textContent('#ww-msg')), 'copy');
    await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await page.click('#ww-print'); await page.emulateMedia({ media: 'print' });
    ok(await page.evaluate(() => window.printed) === 1, 'print opens');
    ok(squash(await page.innerText('body')) === squash(want), 'paper holds more than the note: ' + squash(await page.innerText('body')).slice(0, 200));
    if (shots) await page.pdf({ path: path.join(shots, 'note.pdf') });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    ok(/Do this now/.test(await page.innerText('body')), 'the whole page prints again'); ok(await page.isVisible('.hd .tel'), 'paper loses the number the page points to');
    if (shots) await page.pdf({ path: path.join(shots, 'page.pdf') });
    await page.emulateMedia({ media: 'screen' });
    await page.click('#ww-clear'); ok((await page.textContent('#ww-text')).split('(not filled in)').length === 8, 'clear');
    // a year typed short is this century, in the box and in the note; a year that can't be right is asked about, not printed
    const typed = async keys => { await page.click('#ww-clear'); await page.focus('#ww-date'); await page.keyboard.type(keys); while (await page.evaluate(() => document.activeElement.id) === 'ww-date') await page.keyboard.press('Tab'); return page.textContent('#ww-text'); };
    for (const [keys, box, said] of [['122326', '2026-12-23', 'December 23, 2026'], ['12232026', '2026-12-23', 'December 23, 2026'], ['022928', '2028-02-29', 'February 29, 2028'], ['12231926', '1926-12-23', ''], ['12230202', '0202-12-23', '']]) {
      const t = await typed(keys), line = t.split('Date and time:\n')[1].split('\n')[0];
      ok(await page.inputValue('#ww-date') === box && line === (said || '(not filled in)'), 'typed ' + keys + ': box ' + await page.inputValue('#ww-date') + ', note ' + line);
      ok(await page.isVisible('#ww-date-e') === !said && (await page.getAttribute('#ww-date', 'aria-invalid') === 'true') === !said, 'typed ' + keys + ': the year warning');
    }
    if (shots) await page.locator('#ww-n').screenshot({ path: path.join(shots, 'year.png') });
    await page.fill('#ww-date', '2026-12-23'); ok(!await page.isVisible('#ww-date-e'), 'the warning stays after the year is fixed'); await page.click('#ww-clear');
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined })); await page.click('#ww-copy');
    ok(/selected/.test(await page.textContent('#ww-msg')) && /DAMAGE NOTE/.test(await page.evaluate(() => getSelection().toString())), 'without a clipboard the note is selected');
    ok(asked.length === 0, 'the note maker asked for: ' + asked.join(', ')); ok(await store() === before, 'something was saved');
    ok(await page.locator('main form').count() === 0, 'a form could be sent');
    await page.context().close();

    // ---- widths
    for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
      page = await open(w, { reducedMotion: 'reduce' });
      const bad = await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.srct thead'); }).length]);
      ok(bad[0] <= 0 && !bad[1], w + ' wide runs over: ' + bad);
      ok(await page.$$eval('.ww-jump li a, .ww-act button, .ww-ph label', a => a.every(e => e.getBoundingClientRect().height >= 44)), w + ': a target is too small');
      if (shots && [390, 1366, 1920, 3440].includes(w)) await page.screenshot({ path: path.join(shots, w + '.png'), fullPage: true });
      await page.context().close();
    }
    page = await open(390, { javaScriptEnabled: false });
    ok(/note maker needs JavaScript/.test(await page.locator('#note noscript').innerText()) && !await page.isVisible('#ww-n'), 'without JavaScript it says what to write');
    ok(!errors.length, errors.join('; '));
  } finally { await browser.close(); server.close(); }
  console.log(fail ? fail + ' of ' + n + ' failed' : n + ' checks pass'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
