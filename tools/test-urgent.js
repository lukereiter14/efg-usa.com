// The Urgent button on the public quote form (send-a-load.html). The portal's and the sample's are in test-portal-tools.js and test-portal-load.js.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'); let bad = 0, n = 0; const ok = (x, t) => { n++; if (!x) { bad++; console.log('FAIL ' + t); } };
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
const field = (b, k) => { const m = new RegExp('name="' + k + '"\\r\\n\\r\\n([^\\r]*)').exec(b); return m ? m[1] : undefined; };
srv.listen(0, async () => {
  const base = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch();
  for (const w of [360, 393, 1440]) {
    const c = await b.newContext({ viewport: { width: w, height: 900 } }), sent = [];
    await c.route(u => !u.href.startsWith(base), r => { if (/web3forms/.test(r.request().url())) { sent.push(r.request().postData()); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"success":true}' }); } return r.abort(); });
    const p = await c.newPage(); await p.goto(base + 'send-a-load.html'); await p.waitForSelector('.qt-saved', { state: 'attached' });
    const fill = async () => { await p.fill('#f-send-pickup_city', 'Gary, IN'); await p.fill('#f-send-delivery_city', 'Tulsa, OK'); await p.selectOption('#f-send-trailer', 'Flatbed'); await p.fill('#f-send-name', 'Ann Example'); await p.fill('#f-send-phone', '616 555 0100'); };
    const send = async () => { await p.click('#message button[type=submit]'); await p.waitForSelector('#message .done:visible'); };
    ok(!await p.isChecked('#f-send-urgent') && await p.inputValue('#f-send-urgent') === '', w + ' off at first');
    const box = await p.locator('.ug').boundingBox(); ok(box.height >= 48 && box.height < 90 && box.width > 250, w + ' one wide button: ' + JSON.stringify(box)); ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), w + ' no side scroll');
    await fill(); await send(); ok(sent.length === 1 && field(sent[0], 'urgent') === undefined && /^Website RFQ: Ann Example/.test(field(sent[0], 'subject')) && await p.isHidden('.ug-said'), w + ' a normal request is as it was');
    await p.click('#message .again'); await fill(); await p.locator('#f-send-urgent').click(); await p.fill('#f-send-name', 'Ann Two'); await p.waitForTimeout(700); await p.reload(); await p.waitForSelector('.qt-saved', { state: 'attached' }); ok(await p.isChecked('#f-send-urgent') && await p.inputValue('#f-send-urgent') !== '', w + ' it is still urgent after a reload');
    if (process.env.SHOTS) await p.locator('#message').screenshot({ path: process.env.SHOTS + '/urgent-' + w + '.png' });
    await send(); ok(sent.length === 2 && field(sent[1], 'urgent') === 'Truck needed ASAP' && /^URGENT: Website RFQ: Ann Two/.test(field(sent[1], 'subject')) && await p.isVisible('.ug-said'), w + ' the urgent one is marked: ' + field(sent[1] || '', 'subject'));
    await p.click('#message .again'); ok(!await p.isChecked('#f-send-urgent') && await p.inputValue('#f-send-urgent') === '', w + ' the next one is not urgent'); await fill(); await send(); ok(field(sent[2] || '', 'urgent') === undefined && /^Website RFQ: /.test(field(sent[2] || '', 'subject')), w + ' and goes as a normal one');
    await p.click('#message .again'); await p.locator('#f-send-urgent').click(); await p.click('.qt-saved .qt-mini'); ok(!await p.isChecked('#f-send-urgent'), w + ' Start over takes it off'); await c.close();
  }
  await b.close(); srv.close(); console.log(bad ? bad + ' failed' : n + ' passed'); process.exit(bad ? 1 : 0);
});
