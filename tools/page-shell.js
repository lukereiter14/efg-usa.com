// Head, header and footer for the pages that make-state-freight.js and make-dock-sheets.js write. They come from steel-metals-freight.html,
// so a new version number, menu line or footer line there reaches these pages the next time the two scripts run.
'use strict';
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), FROM = 'steel-metals-freight.html';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// p: file, title, desc, css (list of 'name.css?v=n'), body (class), crumbs [[name, file]], main (inner html), mainClass, js (list), preload (html)
function page(p) {
  const src = fs.readFileSync(path.join(root, FROM), 'utf8'), url = 'https://efg-usa.com/' + p.file, image = 'https://efg-usa.com/assets/og.png';
  let head = src.slice(0, src.indexOf('<main')), foot = src.slice(src.indexOf('</main>') + 7);
  const put = (re, v) => { if (!re.test(head)) throw new Error(FROM + ' head changed: ' + re); head = head.replace(re, () => v); };
  put(/<title>[^<]*<\/title>/, `<!-- Made by tools/${p.by}. Change that, not this file. -->\n<title>${esc(p.title)}</title>`);
  put(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.desc)}">`);
  put(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}">`);
  put(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}">`);
  for (const [k, n] of [['property', 'og'], ['name', 'twitter']]) for (const [f, v] of [['title', p.title], ['description', p.desc], ['image', image], ['image:alt', 'Engineered Freight Group']]) put(new RegExp(`<meta ${k}="${n}:${f}"[^>]*>`), `<meta ${k}="${n}:${f}" content="${esc(v)}">`);
  head = head.replace(/<script type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g, '').replace(/ aria-current="page"/g, '').replace(/<noscript><style>\.msgf[^\n]*\n/, '');
  put(/<link rel="stylesheet" href="assets\/lead-steel\.css[^>]*>/, p.css.map(c => `<link rel="stylesheet" href="assets/${c}">`).join(''));
  put(/<body class="[^"]*">/, `<body class="${p.body}">`);
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Home', '']].concat(p.crumbs).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: 'https://efg-usa.com/' + c[1] })) };
  head = head.replace('</head>', () => `<script type="application/ld+json" data-pb>${JSON.stringify(ld)}</script>\n</head>`);
  if (p.js) foot = foot.replace(/(<script src="assets\/site\.js[^>]*><\/script>)/, (m) => m + p.js.map(j => `\n<script src="assets/${j}" defer></script>`).join(''));
  return `${head}<main id="main" tabindex="-1" class="${p.mainClass}">\n${p.main}\n</main>${foot}`;
}
// writes the pages, or with --check says which are behind
function finish(pages) {
  const check = process.argv.includes('--check'); let behind = 0;
  for (const f in pages) {
    const at = path.join(root, f), old = fs.existsSync(at) ? fs.readFileSync(at, 'utf8') : '';
    // tools/make-photos.py adds srcset and sizes to the photo tags, so those are kept
    const kept = {}; for (const m of old.matchAll(/<img src="([^"]+)"( srcset="[^"]*" sizes="[^"]*")/g)) kept[m[1]] = m[2];
    const now = pages[f].replace(/<img src="([^"]+)"/g, (m, s) => m + (kept[s] || ''));
    if (now === old) continue;
    if (check) { console.log('BEHIND', f); behind++; } else { fs.writeFileSync(at, now); console.log('wrote', f); }
  }
  if (check && !behind) console.log('pages match'); if (behind) process.exit(1);
}
module.exports = { page, finish, esc, root };
