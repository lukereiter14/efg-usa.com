// The header: six links, Who we are last, on every page, evenly spaced from 1101 wide up and in the Menu below that.  node tools/test-header.js   (needs Playwright and Chromium)
// Luke, December 26, 2026: "who we are needs to be back in the header also".
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.log('FAIL ' + m); } };
const WANT = 'How we work,Carrier vetting,Technology,Equipment,Industries,Who we are', pages = fs.readdirSync(root).filter(f => /\.html$/.test(f) && fs.readFileSync(path.join(root, f), 'utf8').includes('<nav aria-label="Main">'));
for (const f of pages) {
  const s = fs.readFileSync(path.join(root, f), 'utf8'), nav = /<nav aria-label="Main">[\s\S]*?<\/nav>/.exec(s)[0], sheet = /<div class="sheet">[\s\S]*?<\/details>/.exec(s)[0];
  ok([...nav.matchAll(/>([^<>]+)<\/a>/g)].map(m => m[1]).join() === WANT, f + ': the menu'); ok(/>Who we are<\/a>/.test(sheet), f + ': Who we are in the phone menu');
  ok(/who-we-are" aria-current="page"/.test(nav) === (f === 'who-we-are.html'), f + ': who we are is lit only on its own page');
}
(async () => {
  const b = await chromium.launch();
  for (const f of ['who-we-are.html', 'index.html', 'technology.html']) for (const w of [360, 393, 768, 1100, 1101, 1180, 1280, 1366, 1440, 1600, 1920, 2560, 3440]) {
    const p = await b.newPage({ viewport: { width: w, height: 900 } }); await p.route(/^http/, r => r.abort()); await p.goto('file://' + path.join(root, f));
    const r = await p.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(), a = [...document.querySelectorAll('.hd nav a')].map(x => x.getBoundingClientRect()), all = a.concat(q('.hd .in>.btn')); return { menu: q('.menu').width > 0, nav: a[0].width > 0, gaps: all.slice(1).map((x, i) => x.left - all[i].right), tops: new Set(a.map(x => Math.round(x.top))).size, logo: a[0].left - q('.hd a.home').right, over: document.documentElement.scrollWidth - innerWidth, room: q('.utin').right - q('.hd .in>.btn').right }; });
    ok(r.over <= 0, f + ' ' + w + ': sideways scroll'); ok(r.menu === w <= 1100 && r.nav === w > 1100, f + ' ' + w + ': links or Menu, one of the two');
    if (w > 1100) { ok(Math.max(...r.gaps) - Math.min(...r.gaps) < 1 && r.gaps[0] >= 17, f + ' ' + w + ': even spaces: ' + r.gaps.map(Math.round)); ok(r.tops === 1 && r.logo >= 17 && r.room > -1, f + ' ' + w + ': one line, clear of the logo, inside the page: ' + JSON.stringify(r)); }
    await p.close();
  }
  await b.close(); console.log(fail ? fail + ' of ' + n + ' failed' : 'ok, ' + n + ' checks'); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
