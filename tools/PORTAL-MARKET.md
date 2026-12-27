# The market: portal, public page and Monday report

One set of figures and one drawing code feed three places:
- **Market in the portal** (`#/market`, portal.html and portal-sample.html)
- **open-deck-market.html**, the public page
- **The Monday report** (`#/market/2026-12-28` in the portal, `open-deck-market.html?report=2026-12-28` as a link to forward; it prints on two pages)

| File | What it does |
|---|---|
| `tools/get-market-data.mjs` | Fetches the public series into `tools/data/market.json`. All of it or nothing |
| `tools/make-insights.js` | Turns that file into `assets/market-data.json` and the page. `--check` says if they are behind |
| `assets/market-report.js`, `.css` | Draws every chart and sentence, for Node and the browser. Holds the rules a report must meet (`faults`) |
| `assets/market-updates.json` | The Monday reports. Its `_how` explains every field |
| `assets/market-note.json` | Written by hand: the load board facts, with a last day, and what comes out next |
| `assets/portal-market.js`, `.css` | The screen in the portal and the line on Home |
| `assets/insights.js` | Starts the public page |
| `portal-tool-market-data.html`, `assets/portal-market-data.js` | For the sample only. Its policy is `connect-src 'none'` and stays so: this hidden page reads the three files and hands them over |
| `tools/market-update-example.json` | Two made-up test reports. The site never loads them |

No headline about the public series is typed by hand. The rules in `market-report.js` choose the words from the figures, so they turn when the figures do.

## What shows when
- **No report yet:** the market now, whole: headline, takeaway, six figures, six charts, load board facts, what lands next.
- **A report less than 8 days old:** it leads both pages and stands on Home. After that it is in the list of Monday reports.
- **Load board facts** leave after `until`. **Dates** leave when they pass. Nothing is left empty.
- **Figures more than 4 months old:** the headline only names the month and the takeaway goes.

## Each week
1. Write the report outside this repository. It is public: no draft goes in before the owner's yes to the exact text.
2. Put it first in `updates`, set `next` to the following Monday.
3. Bring `assets/market-note.json` up to date: facts, `until`, `next`, sources.
4. Refresh the figures (below), then run the tests.

## The figures
```
node tools/get-market-data.mjs      # behind a proxy: NODE_USE_ENV_PROXY=1 in front
node tools/make-insights.js
node tools/test-insights.js && node tools/test-market-note.js && node tools/test-portal-market.js
```
Diesel is weekly, the rest monthly. No AI and no key. Nothing runs it on a timer yet.

## What a report may say
- **Never a freight rate.** A sentence about rates, prices, pay or costs in trucking holds no figure at all, only up, down or level. The producer price series reaches the site as heights with no numbers.
- Every other figure is listed once in `figures`, with the series or the named source behind it. The test works the ones from our own file out again.
- One fault and the report is not shown. The test names it. `READS LONG` is advice, not a fault.
- Posted words stay fixed. Its lines are drawn from the newest file up to `through`, so a later revision can move a line a little. The test prints `REVISED SINCE` for that.
- DAT, Cass, Truckstop and the press: short facts in our own words, with credit. Never their tables or charts.

## The hooks, for merging
`assets/portal-app.js`, five short places:
1. `MENU`: `['market', 'Market']` after Quotes.
2. `NEWS`: the group "The market".
3. First line of `make`: `market = window.EFGMarket && window.EFGMarket.make({...})`, which also sets `o.screens.market`.
4. `home()`, after its `mount(...)`: `if (market) market.line();`
5. `person(p)`: `if (market) market.person(p);` This only clears what an earlier version kept on the device.

`portal.html` and `portal-sample.html`: `market-report.css` then `portal-market.css` after the other sheets; `market-report.js` then `portal-market.js` before `portal-app.js`. On a conflict keep the other branch's text, put the hooks back, and give each changed file one new `?v=` on every page that loads it.
