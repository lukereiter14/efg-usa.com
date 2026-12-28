// The five trailer pages are one set: same five figures in the same order, one height basis (also on equipment.html and machinery-freight.html), a source for each number, no drawings, short.  node tools/test-trailer-pages.js   (Playwright, no outside requests)
'use strict';
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright'), root = path.join(__dirname, '..');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const read = f => fs.readFileSync(path.join(root, f), 'utf8'), txt = h => h.replace(/<svg[^]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,)])/g, '$1').trim();
const inch = t => { if (/^\d+"$/.test(t)) return parseInt(t, 10); const m = t.match(/(\d+)'(?:(\d+)")?/); return m ? +m[1] * 12 + +(m[2] || 0) : NaN; };
const BASIS = "Typical sizes. Freight height is under a 13'6\" limit, with 2\" to spare. The carrier's own deck height decides.", LABELS = ['Deck length', 'Deck height', 'Freight height', 'Freight width', 'Freight weight'];
// the figures: deck length, deck height, freight height, width, weight. photo, old ids that other pages may link to, the tiedown rule
const P = {
  flatbed: { f: ["48' or 53'", "5'", "8'4\"", "8'6\"", '48,000 lb'], ph: 'trailer-flatbed', ids: ['flatbed-page', 'flatbed-freight-load', 'flatbed-freight-fit', 'flatbed-freight-tiedowns', 'flatbed-freight-questions'], law: ['393.110', '393.106'] },
  'step-deck': { f: ["37'", "3'6\"", "9'10\"", "8'6\"", '48,000 lb'], ph: 'b-open-deck', law: ['393.130', '393.110', '393.106'] },
  conestoga: { f: ["48' or 53'", "5'", "8'", "8'", '44,000 lb'], ph: 'trailer-conestoga', law: ['393.106', '393.120'] },
  hotshot: { f: ["30' to 40'", "34\"", "9'10\"", "8'6\"", '8,000 lb'], ph: 'trailer-hotshot', ids: ['hotshot-freight-cdl'], law: ['393.106', '393.110', '393.130'] },
  rgn: { f: ["24' to 30'", "2'", "11'4\"", "8'6\"", '35,000 to 44,000 lb'], ph: 'b-excavator-rgn', law: ['393.130'] } };
const H2 = ['What fits', 'What rides on it', 'When to pick another', 'How it is tied down', 'What we need to quote it', 'Questions'], css = read('assets/trailer-pages.css'), eq = read('equipment.html'), said = {};
for (const [k, p] of Object.entries(P)) { const file = k + '-freight.html', s = read(file), main = s.slice(s.indexOf('<main'), s.indexOf('</main>')), t = said[k] = txt(main), F = m => file + ': ' + m;
  ok(!/broker|partner|founder|\bdesks?\b|\bcall(s|ed)?\b|[\u2013\u2014]|\bI\b|\bmy\b|automatic|guarantee|\$\d|\balways\b|seamless|our (trucks|trailers|drivers)|we (pull|run|get) (the )?(permits|escorts)|dry van|reefer/i.test(t), F('a word the owner does not use'));
  ok(!/<svg|<form|<input|send-a-load|request-a-quote|tel:|mailto:|portal|vendor/i.test(main), F('a drawing, a form, a second quote button or a contact link'));
  ok(JSON.stringify([...main.matchAll(/<h2[^>]*>(.*?)<\/h2>/g)].map(m => txt(m[1]))) === JSON.stringify(H2), F('the same headings in the same order'));
  const fig = main.match(/<dl class="fig">([^]*?)<\/dl>/)[1]; ok(JSON.stringify([...fig.matchAll(/<dt>(.*?)<\/dt>/g)].map(m => m[1])) === JSON.stringify(LABELS), F('the same five figures in the same order'));
  const v = [...fig.matchAll(/<dd class="n">(.*?)<\/dd>/g)].map(m => txt(m[1])); ok(JSON.stringify(v) === JSON.stringify(p.f), F('figures ' + v));
  // height is the 13'6" limit less the deck and 2 inches; the conestoga cover takes the rest
  const room = 162 - inch(p.f[1]) - 2; ok(k === 'hotshot' ? inch(v[2]) === 118 && 118 <= room && t.includes('leaves room for a higher deck') : k === 'conestoga' ? inch(v[2]) === 96 && 96 <= room : inch(v[2]) === room, F('freight height is not 13\'6" less the deck and 2"'));
  ok(t.includes(BASIS), F('the one stated basis')); ok(main.includes('size_regs_final_rpt'), F('the source of the height limit'));
  for (const r of p.law) ok(main.includes('ecfr.gov/current/title-49/section-' + r), F('rule ' + r));
  for (const r of ['title-23/section-658.17', 'title-23/section-658.15']) ok(k === 'hotshot' && r.endsWith('17') || main.includes(r), F('source ' + r)); if (k === 'hotshot') for (const r of ['383.5', '383.91']) ok(main.includes('section-' + r), F('source ' + r));
  for (const id of [k + '-freight-questions', ...(p.ids || [])]) ok(main.includes('id="' + id + '"'), F('lost id ' + id));
  const ids = [...s.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); ok(new Set(ids).size === ids.length, F('an id twice'));
  ok((main.match(/<img/g) || []).length === 1 && main.indexOf('assets/img/' + p.ph) < main.indexOf('<h2'), F('one photograph, on the first screen')); ok(read('assets/img/PHOTO-SOURCES.md').includes('- ' + p.ph + ':'), F('photo not in PHOTO-SOURCES.md'));
  for (const m of main.matchAll(/href="([^":#]*)(?:#([^"]+))?"/g)) { const f = m[1] || file; ok(fs.existsSync(path.join(root, f)) && (!m[2] || read(f).includes('id="' + m[2] + '"')), F('dead link ' + m[0])); }
  const ld = [...s.matchAll(/<script type="application\/ld\+json"[^>]*>([^]*?)<\/script>/g)].map(m => JSON.parse(m[1])).find(x => x['@type'] === 'FAQPage'); ok(ld && ld.mainEntity.length === 3, F('three questions')); if (ld) for (const q of ld.mainEntity) ok(t.includes(q.name) && t.includes(q.acceptedAnswer.text), F('structured data and page differ: ' + q.name)); }
ok(/48,000 lb at most/.test(said['step-deck']), 'step deck: up to 48,000 lb, set by the owner');
// equipment.html and machinery-freight.html give the same heights on the same basis
{ const row = id => txt(eq.match(new RegExp('<tr id="' + id + '">([^]*?)</tr>'))[1]), E = txt(eq), M = txt(read('machinery-freight.html'));
  for (const [id, ...v] of [['flatbed', "8'4\"", '48,000 lb', "48' or 53'", "5'"], ['step-deck', "9'10\"", '48,000 lb', "37'", "3'6\""], ['conestoga', "8'", '44,000 lb', "48' or 53'", "5'"], ['hotshot', "9'10\"", '8,000 lb', "30' to 40'", '34"'], ['double-drop', "11'4\"", '35,000 to 40,000 lb', "24' to 30'", "2'"], ['rgn', "11'4\"", '35,000 to 44,000 lb', "24' to 30'", "2'"], ['stretch', "8'4\"", '43,000 lb', "48' to 80'", "5'"]]) {
    const r = eq.match(new RegExp('<tr id="' + id + '">([^]*?)</tr>'))[1], got = [...r.matchAll(/<b>(.*?)<\/b>/g)].map(m => txt(m[1])); ok(JSON.stringify(got) === JSON.stringify(v), 'equipment.html ' + id + ': ' + got); ok(/href="[a-z-]+\.html"/.test(r), 'equipment.html ' + id + ': no link to a page');
    if (P[id]) { const [dl, dh, fh, , w] = P[id].f; ok(JSON.stringify([fh, w, dl, dh]) === JSON.stringify(v), id + ': its page and equipment.html differ'); } }
  const em = eq.slice(eq.indexOf('<main'), eq.indexOf('</main>')), et = txt(em); ok(!/<svg|<form|send-a-load|tel:|mailto:|portal|vendor/i.test(em), 'equipment.html: a drawing, a form or a contact link'); ok(!/broker|partner|founder|\bdesks?\b|\bcall(s|ed)?\b|[\u2013\u2014]|\bI\b|\bmy\b|automatic|guarantee|drawn/i.test(et), 'equipment.html: a word the owner does not use');
  for (const id of ['also-open-deck', 'which-trailer', 'will-it-fit', 'equipment-sources', 'flatbed', 'step-deck', 'conestoga', 'hotshot', 'rgn', 'double-drop', 'stretch']) ok(em.split('id="' + id + '"').length === 2, 'equipment.html: lost id ' + id);
  for (const u of ['23/section-658.15', '23/section-658.17', '49/section-383.5', '49/section-383.91', '49/section-393.100', 'mcl-257-719', 'size_regs_final_rpt', 'utilitytrailer', 'texaspride', 'globetrailers', 'heavy-haul.html', 'industries.html', 'securement-guide.html', 'oversize-permits-guide.html']) ok(em.includes(u), 'equipment.html: link gone: ' + u);
  ok((em.match(/<img/g) || []).length === 1 && em.includes('equipment-rig') && read('assets/img/PHOTO-SOURCES.md').includes('- equipment-rig:'), 'equipment.html: one photograph, in the log');
  for (const f of ['load-plan.html', 'us-trailer-sizes-metric.html']) ok(read(f).includes('equipment.html'), f + ' no longer forwards to equipment.html');
  for (const [w, x] of [['equipment.html', et], ['flatbed', said.flatbed], ['rgn', said.rgn]]) ok(/may need escorts, and the permit office decides/.test(x), w + ': escorts');
  ok(E.includes("Freight height is under a 13'6\" limit, with 2\" to spare. The carrier's own deck height decides") && !/about 10'|11'6"/.test(E), 'equipment.html: the same basis, no old heights');
  ok(M.includes("under a 13'6\" limit, with 2\" to spare. The carrier's own deck height decides.") && M.includes("8' Conestoga") && M.includes("9'10\" Step deck") && M.includes("11'4\" RGN"), 'machinery-freight.html: the same heights'); }
// every other place that names a planning height: 8'4", 9'10" and 11'4", never the round ones of before
{ const OLD = /(?:up to |under |over |to )(?:about )?(?:10(?:'|\u2032| ft)|8['\u2032]6["\u2033]|11['\u2032]6["\u2033])(?! wide| across)[^.]{0,24}(?:tall|flatbed|step deck|climb)|freight up to about 10'/i, plain = f => read(f).replace(/\\u2032/g, '\u2032').replace(/\\u2033/g, '\u2033').replace(/&#x27;|\\'/g, "'").replace(/&quot;|\\"/g, '"');
  for (const f of ['open-deck-answers.html', 'equipment.html', 'assets/front-guide.json', 'assets/lane-check.js', 'assets/live-deck.js', ...['flatbed', 'step-deck', 'conestoga', 'hotshot', 'rgn'].map(k => 'overview/' + k + '/index.html')]) { const m = OLD.exec(plain(f)); ok(!m, f + ': an old height: ' + (m && m[0])); }
  const a = plain('open-deck-answers.html'); ok(a.split("Up to about 8'4\" it rides a flatbed. Up to about 9'10\", a step deck.").length === 3 && a.split("under about 9'10\" and can climb ramps").length === 3, 'open-deck-answers.html: both answers, on the page and in the structured data'); }
// "Which trailer fits?" in the portal and the sample says what equipment.html says: height, weight, deck length, deck height
{ const w = {}; new Function('window', read('assets/trailer-guide.js'))(w); const T = w.EFGTrailers.list, u = t => t.replace(/\u2032/g, "'").replace(/\u2033/g, '"'); ok(T.length === 5, 'trailer guide: five trailers');
  for (const [name, h, wt, deck] of T) { const id = name.toLowerCase().replace(' ', '-'), v = [...eq.match(new RegExp('<tr id="' + id + '">([^]*?)</tr>'))[1].matchAll(/<b>(.*?)<\/b>/g)].map(m => txt(m[1])), d = u(deck).match(/^(.*?)(?: lower and .*?)? (?:deck|well), about (\S+) high$/);
    ok(d && JSON.stringify([u(h), wt, d[1], d[2]]) === JSON.stringify(v), 'trailer guide ' + name + ': ' + [h, wt, deck] + ' / equipment.html ' + v); }
  const V = ['portal.html', 'portal-sample.html'].map(f => read(f).match(/trailer-guide\.js\?v=(\d+)/)[1]); ok(V[0] === V[1] && +V[0] >= 4, 'trailer guide: the same version on both pages'); }
// the planning tools use lower figures, and say so. The picker on Home does not send an 8'3" piece past a flatbed without a word
for (const f of ['load-plan', 'project', 'metric']) ok(read('portal-tool-' + f + '.html').includes('a little under the figures on the Equipment page on purpose'), 'portal-tool-' + f + ': why its figures are lower');
ok(!/position:(fixed|sticky)|scroll-snap|animation|transition|filter/.test(css), 'something held, moving or filtered');
const type = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', woff2: 'font/woff2', webp: 'image/webp', jpg: 'image/jpeg' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': type[f.split('.').pop()] || 'application/octet-stream' }); r.end(b); }); }).listen(0); await new Promise(r => srv.once('listening', r));
  const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch();
  for (const k of [...Object.keys(P), 'equipment']) { const file = k === 'equipment' ? 'equipment.html' : k + '-freight.html';
    const c = await b.newContext({ viewport: { width: 393, height: 852 } }), g = await c.newPage(); g.on('pageerror', e => ok(false, k + ': ' + e.message)); await g.route(u => u.origin !== base, r => r.abort()); await g.goto(base + '/' + file); await g.evaluate(() => document.fonts.ready);
    const y = await g.evaluate(() => document.querySelector('main').offsetHeight) / 852; console.log(k + ': ' + y.toFixed(2) + ' phone screens'); ok(y < (k === 'equipment' ? 6 : 3.5), k + ' too long: ' + y.toFixed(2));  // Equipment holds the deck tool since Luke moved it from Home (Dec 27)
    // folds open by keyboard, then every word on every width is readable and inside the page
    await g.focus('main details.f summary'); await g.keyboard.press('Enter'); ok(await g.evaluate(() => document.querySelector('main details.f').open), k + ': a question opens by keyboard'); await g.evaluate(() => document.querySelectorAll('main details').forEach(d => d.open = true));
    for (const [w, h] of [[320, 640], [360, 640], [393, 852], [699, 900], [768, 1024], [899, 900], [900, 900], [1024, 768], [1440, 900], [1920, 1080], [2560, 1300], [3440, 1300], [852, 393]]) { await g.setViewportSize({ width: w, height: h }); await g.waitForTimeout(60);
      const out = await g.evaluate(() => { const r = [], M = document.querySelector('main'), rgb = c => c.match(/[\d.]+/g).map(Number), lum = c => { const [a, b, d] = rgb(c).slice(0, 3).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * a + .7152 * b + .0722 * d; };
        const back = e => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor, v = rgb(c); if (v.length < 4 || v[3] > .99) return c; } return 'rgb(255,255,255)'; };
        if (document.documentElement.scrollWidth > document.documentElement.clientWidth) r.push('side to side');
        M.querySelectorAll('h1,h2,h3,p,li,dt,dd,th,td,a').forEach(e => { const c = getComputedStyle(e), x = e.getBoundingClientRect(), t = e.textContent.slice(0, 30); if (/sticky|fixed/.test(c.position)) r.push('held ' + t); if ((!x.height && !e.closest('.ldk-ask')) || +c.opacity < 1 || c.visibility !== 'visible') r.push('hidden ' + t); if (e.closest('thead') && (c.position === 'absolute' || getComputedStyle(e.closest('thead')).position === 'absolute')) return; if (x.left < 0 || x.right > innerWidth + 1) r.push('off the page ' + t);
          for (const s of e.tagName === 'TD' ? [null, '::before'] : [null]) { const L = [lum(getComputedStyle(e, s).color), lum(back(e))].sort((a, b) => b - a); if ((L[0] + .05) / (L[1] + .05) < 4.5) r.push('hard to read ' + (s || '') + t); } });
        const p = document.querySelector('.cov').getBoundingClientRect(), i = document.querySelector('.cov img').getBoundingClientRect(), x = document.querySelector('.cv .say1').getBoundingClientRect(); if (Math.abs(p.right - document.documentElement.clientWidth) > 1 || Math.abs(i.width - p.width) > 1 || i.height < p.height - 1) r.push('photo short of its frame'); if (!(x.right <= p.left || x.bottom <= p.top)) r.push('photo over the words'); if (document.documentElement.clientWidth > 380 && innerHeight > 700 && p.top + p.height * .9 > innerHeight + 1) r.push('photo below the first screen'); return [...new Set(r)]; });
      ok(!out.length, k + ' ' + w + 'x' + h + ': ' + out.slice(0, 6).join(' | ')); }
    await c.close(); }
  await b.close(); srv.close(); console.log(n + ' checks, ' + bad + ' failed'); process.exit(bad ? 1 : 0);
})();
