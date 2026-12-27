# Market in the portal

Menu entry **Market**, address `#/market`, in portal.html and portal-sample.html. One view a shipper reads in ten seconds: a headline, one line, the trend with now marked, three things to do. Everything else is behind a quiet link.

| File | What it does |
|---|---|
| `assets/market-updates.json` | The Monday updates. Its `_how` explains every field |
| `assets/market-trend.json` | The line, the standing headline and the season. Written by `tools/make-insights.js` from the figures behind open-deck-market.html, so the two pages always agree. Never edit it by hand: the words are `plain`, `line`, `when` and `now` in `assets/insights.js` |
| `assets/market-note.json` | Only `portal.src` and `sources`: the reports that stand under Sources beside the federal figures |
| `assets/portal-market.js`, `.css` | The view, the line on Home, the rules an update must meet (`faults`) |
| `portal-tool-market-data.html`, `assets/portal-market-data.js` | For the sample only. Its policy is `connect-src 'none'` and stays so: this hidden page reads the three files and hands them over |
| `tools/market-update-example.json` | A made-up example for the tests. The site never loads it |
| `tools/test-portal-market.js` | The tests. `data` as first word checks the files only |

## What shows when
- **No update yet:** the standing reading, dated by its newest month, with the season's three things to do. `next` shows as one small line until its day is over.
- **An update, up to 7 days old:** its headline, line, things to do, and regions and trailers in one short table. The trend stays, with its own month.
- **From 8 days on:** it moves to Past updates, leaves Home, and the standing reading is back.
- **Trend figures more than 4 months behind:** the headline only names the month, and the line no longer says Now.

## Each week
1. Luke says yes to the exact text first. This repository is public: no draft goes in before that.
2. Put the update first in `updates`, set `next` to the following Monday, run `node tools/test-portal-market.js`.

Keep to the view: `head` 60 letters, `text` one sentence of 160 at most, up to three `suggest` of 36 letters each. The test prints TOO LONG FOR THE VIEW when something is over. It still shows: the first sentence and the first three stand in the view, and every word is behind The full update. An update in the older shape (no `head`, a `why` beside each `do`) works as it is.

For `dir` use tight, tighter, flat, looser or loose. The view turns them into Hard to get, Getting harder, No change, Getting easier, Easy to get.

An update that breaks a rule is not shown at all: a money or percent sign or word, a by-the-mile figure, a decimal, a number with a comma or a k (weights too: use words), a word the site does not use, or a fact without a dated source. Dates and plain whole numbers pass, so the check cannot catch "rates hit 3": read the text for that.

## Each month
`node tools/make-insights.js --get` rebuilds open-deck-market.html and `market-trend.json` together. In market-note.json set `portal.src` to the newest report that shows how flatbed stands against last year. Then run `test-insights.js`, `test-market-note.js` and `test-portal-market.js`.

## The hooks, for merging
`assets/portal-app.js`, five short places:
1. `MENU`: `['market', 'Market']` after Quotes.
2. `NEWS`: the group "The market".
3. First line of `make`: `market = window.EFGMarket && window.EFGMarket.make({...})`, which also sets `o.screens.market`.
4. `home()`, after its `mount(...)`: `if (market) market.line();`
5. `person(p)`: `if (market) market.person(p);` This only clears what an earlier version kept on the device.

`portal.html` and `portal-sample.html`: the style sheet after the other sheets, and `portal-market.js` before `portal-app.js`. On a conflict keep the other branch's text, put the hooks back, and give portal-app.js one new `?v=` on both pages.
