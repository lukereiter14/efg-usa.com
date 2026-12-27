# Market in the portal

Menu entry **Market**, address `#/market`, in portal.html and portal-sample.html. Drawn from a file, so a new week is a data change only.

| File | What it does |
|---|---|
| `assets/market-updates.json` | The updates. Its `_how` explains every field |
| `assets/portal-market.js`, `.css` | The screen, the line on Home, the rules an update must meet (`faults`), the pick kept on the device |
| `assets/market-note.json` | Read only: the season and the standing advice. The advice goes when the note is over 45 days old |
| `portal-tool-market-data.html`, `assets/portal-market-data.js` | For the sample only. Its policy is `connect-src 'none'` and stays so: this hidden page reads the two files and hands them over, as tool pages already do |
| `tools/market-update-example.json` | A made-up example for the tests. The site never loads it |
| `tools/test-portal-market.js` | The tests. `data` as first word checks the file only |

## Each week
1. Luke says yes to the exact text first. This repository is public: no draft goes in before that.
2. Put the update first in `updates`, set `next` to the following Monday, run `node tools/test-portal-market.js`.

An update shows from its date on (Central time). One that breaks a rule is not shown at all: a money or percent sign or word, a by-the-mile figure, a decimal, a number with a comma or a k (weights too: use words), a word the site does not use, or a fact without a dated source. Dates and plain whole numbers pass, so the check cannot catch "rates hit 3": read the text for that. From 8 days old it says how old it is and leaves Home. `next` goes by itself when its day is over.

## The hooks, for merging
`assets/portal-app.js`, five short places:
1. `MENU`: `['market', 'Market']` after Quotes.
2. `NEWS`: the group "The market".
3. First line of `make`: `market = window.EFGMarket && window.EFGMarket.make({...})`, which also sets `o.screens.market`.
4. `home()`, after its `mount(...)`: `if (market) market.line();`
5. `person(p)`: `if (market) market.person(p);` This separates people and clears the pick at sign out.

`portal.html` and `portal-sample.html`: the style sheet after the other sheets, and `portal-market.js` before `portal-app.js`. `portal.js` and `portal-sample.js` are untouched.

Tests with the old menu or list of sheets: `test-portal-app.js`, `test-portal-tools.js`.

On a conflict keep the other branch's text, put the five hooks back, and give portal-app.js one new `?v=` on both pages.

**With `lane3/pp-front`** (menu: Loads, Get a quote, Messages): add Market to its `MENU`, change its three equal columns to four, and drop the last rule of `portal-market.css` (the phone menu). That branch has another Home: put `market.line()` after the `mount` of its first screen, which must keep the `.ap-h` heading.
