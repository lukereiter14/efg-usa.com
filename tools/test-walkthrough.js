// Checks for the 60-second walkthrough on how-we-work.html.  node tools/test-walkthrough.js   (needs Playwright and Chromium)
// SHOTS=folder saves pictures. FILE=path/to/preview.html also opens a preview straight from disk. Outside requests are blocked.
'use strict';
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), PAGE = 'how-we-work.html', SHOTS = process.env.SHOTS;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let fail = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const html = fs.readFileSync(path.join(root, PAGE), 'utf8'), a = html.indexOf('<section class="band galv wk"'), sec = html.slice(a, html.indexOf('</section>', a));
const words = sec.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const SIX = ['Open', 'Covered', 'Dispatched', 'Pickup', 'Loaded', 'Delivered'];

// ---- the words and the files
ok(sec.length > 1000, 'the section is on the page');
ok([...sec.matchAll(/data-s="(\d+)"/g)].reduce((s, m) => s + +m[1], 0) === 60, 'the scenes add up to 60 seconds');
ok([...sec.matchAll(/<li><button type="button">([^<]+)/g)].map(m => m[1]).join() === ['Quote', ...SIX].join(), 'quote, then the six stages in order');
for (const re of [/broker/i, /partner/i, /\bdesk\b/i, /founder/i, /\$/, /\u2014/, /automatic/i, /guarante/i, /tel:|mailto:|\d{3}[-. ]\d{4}/, /customers? (say|love)/i]) ok(!re.test(sec), 'must not say ' + re);
const text = words.slice(words.indexOf('Read it as text'));
for (const m of sec.slice(0, sec.indexOf('wk-t')).matchAll(/<h3>([^<]+)<\/h3><p>([^<]+)/g)) ok(text.includes(m[1]) && text.includes(m[2]), 'the text version has: ' + m[1]);
const rest = html.slice(0, a) + html.slice(a + sec.length), said = [...sec.slice(0, sec.indexOf('wk-t')).matchAll(/<h3>([^<]+)/g)].map(m => m[1]).concat('Say yes to it and we book the truck.');
ok(!said.some(s => sec.includes(s) && rest.includes(s)), 'no scene repeats a line from the rest of the page: ' + said.filter(s => sec.includes(s) && rest.includes(s)));
const pics = [...new Set([...sec.matchAll(/assets\/img\/walk-[a-z]+-\d+\.(?:jpg|webp)/g)].map(m => m[0]))], size = r => pics.filter(p => r.test(p)).reduce((s, p) => s + fs.statSync(path.join(root, p)).size, 0);
ok(pics.length === 12 && size(/1200/) < 470e3 && size(/700/) < 220e3, 'small pictures: ' + pics.length + ', ' + size(/1200/) + ' and ' + size(/700/));
ok(size(/yard-800\.webp/) > 0 && size(/yard-800\.webp/) < 30e3, 'the one photo that loads before Play is small on a phone and a laptop: ' + size(/yard-800\.webp/));
const credits = fs.readFileSync(path.join(root, 'assets/img/PHOTO-SOURCES.md'), 'utf8'), walk = [...new Set(pics.map(p => p.match(/walk-[a-z]+/)[0]))];
ok(walk.every(w => new RegExp('^- ' + w + ': \\d+ ', 'm').test(credits)), 'every walkthrough picture has its own credit line');
ok(!walk.some(w => /18699603|36003982|8972008/.test((credits.match(new RegExp('^- ' + w + ': (\\d+)', 'm')) || [])[1])), 'no picture with a readable company name, and not the look-alike of the page head');
ok(!fs.readdirSync(path.join(root, 'assets/img')).some(f => /^walk-/.test(f) && !walk.some(w => f.startsWith(w + '-'))), 'no left-over walkthrough picture');
ok(fs.statSync(path.join(root, 'assets/walkthrough.js')).size + fs.statSync(path.join(root, 'assets/walkthrough.css')).size < 16e3, 'css and js under 16 KB together');

(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port, url = base + '/' + PAGE, b = await chromium.launch();
  async function open(o, u) {
    const c = await b.newContext(Object.assign({ viewport: { width: 1366, height: 860 } }, o)), p = await c.newPage(); p.errs = []; p.got = [];
    p.on('pageerror', e => p.errs.push(String(e)));
    await c.route('**/*', r => { const x = r.request().url(); if (/walk-/.test(x)) p.got.push(x); return x.startsWith(base) || /^(file|data):/.test(x) ? r.continue() : r.abort(); });
    if (o && o.fake) await p.clock.install();
    await p.goto(u || url); return p;
  }
  const at = p => p.evaluate(() => ({ s: [...document.querySelectorAll('.wk-s>li')].findIndex(x => x.classList.contains('on')), seen: [...document.querySelectorAll('.wk-s>li')].filter(x => getComputedStyle(x).visibility === 'visible').length,
    x: getComputedStyle(document.querySelector('.wk-r')).getPropertyValue('--x'), b: document.querySelector('.wk-play').textContent, run: document.querySelectorAll('.wk-p.run').length, y: scrollY,
    going: document.querySelector('.wk-p').getAnimations({ subtree: true }).filter(q => q.playState === 'running').length }));

  // ---- it waits for Play, plays, pauses, goes on, and ends at 60 seconds
  let p = await open({ fake: true }), r = await at(p);
  ok(r.b === 'Play' && r.s === 0 && r.seen === 1, 'starts on the first scene with Play');
  await p.clock.runFor(5000); r = await at(p); ok(r.s === 0 && !r.run && !r.going, 'nothing moves before Play');
  ok(p.got.length <= 1, 'at most the first picture loads before Play: ' + p.got.length);
  await p.locator('.wk-play').scrollIntoViewIfNeeded(); await p.click('.wk-play'); r = await at(p); ok(r.b === 'Pause' && r.run === 1, 'Play turns into Pause');
  await p.clock.runFor(20000); r = await at(p); ok(r.s === 2, 'at 20 seconds the load is open: ' + r.s);
  const y = r.y; await p.click('.wk-play'); const h = await at(p); await p.clock.runFor(9000); r = await at(p);
  ok(r.s === h.s && r.x === h.x && r.b === 'Play' && !r.going, 'Pause holds everything still');
  await p.click('.wk-play'); await p.clock.runFor(38500); r = await at(p); ok(r.b === 'Pause' && r.s === 7, 'still playing near the end: ' + JSON.stringify(r));
  await p.clock.runFor(2500); r = await at(p); ok(r.b === 'Play again' && r.s === 7 && +r.x === 1 && r.y === y, 'ends on Delivered, the page has not scrolled: ' + JSON.stringify(r));
  await p.click('.wk-play'); r = await at(p); ok(r.s === 0 && r.b === 'Pause', 'Play again starts over');
  await p.click('.wk-n button >> nth=5'); r = await at(p); ok(r.s === 6 && r.b === 'Pause', 'a stage button jumps there and keeps playing');
  ok(!p.errs.length, 'no script errors: ' + p.errs); await p.context().close();

  // ---- keyboard, and the wheel is left alone
  p = await open(); await p.focus('.wk-play'); await p.keyboard.press('Space'); ok((await at(p)).b === 'Pause', 'Space plays');
  await p.keyboard.press('Enter'); ok((await at(p)).b === 'Play', 'Enter pauses');
  await p.keyboard.press('Tab'); await p.keyboard.press('Tab'); await p.keyboard.press('Enter'); r = await at(p);
  ok(r.s === 2 && r.b === 'Play' && /^Open\. Your load is open\./.test(await p.textContent('.wk-say')), 'Tab and Enter open a stage and it is said out loud');
  const o = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.wk-s>li.on h3')); return c.opacity; }); ok(o === '1', 'a stage opened by hand is fully shown');
  await p.locator('.wk-st').scrollIntoViewIfNeeded(); const y0 = await p.evaluate(() => scrollY); await p.mouse.move(600, 400); await p.mouse.wheel(0, 500); await p.waitForTimeout(400); ok(await p.evaluate(() => scrollY) > y0 + 300, 'the wheel scrolls the page over it');
  await p.context().close();

  // ---- reduced motion: the scenes change, nothing slides
  p = await open({ reducedMotion: 'reduce', fake: true }); await p.click('.wk-play'); await p.clock.runFor(8000); r = await at(p);
  ok(r.s === 1 && !r.going, 'reduced motion plays with plain cuts: ' + JSON.stringify(r)); await p.context().close();
  // ---- no script: every scene is there to read
  p = await open({ javaScriptEnabled: false }); ok(await p.locator('.wk-s>li h3:visible').count() === 8 && !await p.locator('.wk-play').isVisible(), 'without script all eight scenes read as a list');
  if (SHOTS) await p.locator('.wk').screenshot({ path: SHOTS + '/noscript.png' }); await p.context().close();

  // ---- the seven widths: no sideways scroll, nothing cut off, the stage keeps its height
  for (const w of [360, 390, 768, 1366, 1920, 2560, 3440]) {
    p = await open({ viewport: { width: w, height: w < 700 ? 800 : 1000 }, reducedMotion: 'reduce' }); const hs = [];
    await p.locator('.wk-st').scrollIntoViewIfNeeded();
    for (let i = 0; i < 9; i++) {
      if (i < 7) await p.click('.wk-n button >> nth=' + i); else if (i === 7) { await p.evaluate(() => scrollTo(0, 0)); break; }
      await p.waitForFunction(() => [...document.querySelectorAll('.wk-s>li.on img')].every(x => x.complete && x.naturalWidth));
      const z = await p.evaluate(() => { const st = document.querySelector('.wk-st'), li = document.querySelector('.wk-s>li.on'), q = li.getBoundingClientRect(); return { h: st.offsetHeight, side: document.documentElement.scrollWidth - innerWidth, cut: [...li.querySelectorAll('h3,p,b,span')].filter(e => { const c = e.getBoundingClientRect(); return c.right > q.right + 1 || c.bottom > q.bottom + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; }).map(e => e.textContent) }; });
      hs.push(z.h); ok(z.side <= 0, w + ': no sideways scroll'); ok(!z.cut.length, w + ' stage ' + i + ' cut off: ' + z.cut);
      if (SHOTS && [360, 768, 1366, 2560].includes(w)) await p.locator('.wk').screenshot({ path: SHOTS + '/' + w + '-' + i + '.png' });
    }
    ok(new Set(hs).size === 1, w + ': the stage keeps one height: ' + hs);
    ok(await p.textContent('.wk-at') === 'Delivered, 7 of 7' && await p.isVisible('.wk-at') === (w <= 760), w + ': phones show the stage by name and its place, wider screens show it on the buttons');
    if (w > 760) ok(await p.evaluate(() => [...document.querySelectorAll('.wk-n button')].every(x => x.scrollWidth <= x.clientWidth)), w + ': stage names do not run together');
    const small = await p.evaluate(() => [...document.querySelectorAll('.wk button')].filter(x => x.offsetHeight < 44 || x.offsetWidth < 40).length); ok(!small, w + ': buttons big enough to tap');
    await p.context().close();
  }
  // ---- played through, not opened by button, so both Quote scenes are measured: every row and picture word sits inside the picture box
  for (const w of [320, 360, 375, 390, 760, 768, 1366]) for (const u of [url, process.env.FILE && 'file://' + path.resolve(process.env.FILE)].filter(Boolean)) {
    const who = w + (u === url ? '' : ' preview'); p = await open({ viewport: { width: w, height: 800 }, fake: true }, u); await p.click('.wk-play'); const hs = []; let was = 0;
    for (const [i, t] of [5, 14, 21, 29, 36, 43, 50, 58].entries()) {
      await p.clock.runFor((t - was) * 1000); was = t;
      const z = await p.evaluate(() => { document.querySelector('.wk-p').getAnimations({ subtree: true }).forEach(x => x.finish()); const li = document.querySelector('.wk-s>li.on'), v = li.querySelector('.wk-v'), q = v.getBoundingClientRect(), rows = [...v.querySelectorAll('li')];
        return { s: [...li.parentNode.children].indexOf(li), rows: rows.length, h: document.querySelector('.wk-st').offsetHeight, side: document.documentElement.scrollWidth - innerWidth,
          cut: rows.flatMap(e => [e, ...e.children]).filter(e => { const c = e.getBoundingClientRect(); return c.top < q.top - .5 || c.bottom > q.bottom + .5 || c.left < q.left - .5 || c.right > q.right + .5 || e.scrollWidth > e.clientWidth + 1 && e.clientWidth; }).map(e => e.textContent) }; });
      hs.push(z.h); ok(z.s === i && z.side <= 0, who + ': scene ' + i + ' is the one playing, no sideways scroll'); ok(!z.cut.length, who + ' scene ' + i + ' rows cut off by the picture box: ' + z.cut);
      if (i === 1) { ok(z.rows === 7, who + ': all seven quote rows are measured'); if (SHOTS) await p.locator('.wk-st').screenshot({ path: SHOTS + '/quote2-' + who.replace(' ', '-') + '.png' }); }
    }
    ok(new Set(hs).size === 1, who + ': one height all the way through: ' + hs); await p.context().close();
  }
  // ---- the tank in the first photo had a company name and a yellow logo: that patch must be plain in every copy big enough to read
  p = await open();
  for (const [f, k] of [['1200.jpg', 1], ['700.jpg', 700 / 1200], ['1200.webp', 1], ['800.webp', 800 / 1200]]) {
    const bad = await p.evaluate(async ([s, k]) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
      const d = g.getImageData(Math.round(574 * k), Math.round(442 * k), Math.round(31 * k), Math.round(14 * k)).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j] < 170 || d[j] - d[j + 2] > 25) n++; return n; }, [base + '/assets/img/walk-yard-' + f, k]);
    ok(!bad, 'walk-yard-' + f + ': no lettering or logo on the tank, marked pixels: ' + bad);
  }
  await p.context().close();
  // ---- the preview file opens by itself
  if (process.env.FILE) {
    p = await open({ fake: true }, 'file://' + path.resolve(process.env.FILE)); await p.click('.wk-play'); await p.clock.runFor(61000); r = await at(p); ok(r.b === 'Play again' && !p.errs.length, 'the preview plays from disk to the end');
    ok(await p.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth)), 'all preview pictures are inside the file');
    ok(!/(src|href)="(?!data:|#)|https?:\/\/(?!www\.w3\.org)/.test(fs.readFileSync(process.env.FILE, 'utf8').replace(/data-src(set)?="[^"]*"/g, m => /"data:/.test(m) ? '' : m)), 'the preview asks for nothing outside itself'); await p.context().close();
  }
  await b.close(); srv.close(); console.log(n + ' checks, ' + fail + ' failed'); process.exit(fail ? 1 : 0);
})();
