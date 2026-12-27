# The page behind the link in our email

`l.html#<64 characters>`. The key stands behind the `#`: no server sees it, it is not in a referrer and it is not written down on the device. The office's side is `docs/api/load-links.md` in its own repository; every word that goes and comes is there.

| File | What it is |
|---|---|
| `l.html` | the page. It can talk to `load-link` and to nothing else. No visit is counted. Not in the sitemap, not for search engines |
| `load.html` | the longer address that the office's mails carry today. It leads to `l.html` and keeps the key |
| `assets/link-page.js`, `.css` | the frame: the first look, the code, the plant, the receiver, accounts payable, "Send this on" |
| `assets/link-live.js` | who the real page asks, and what a right code leaves on the device (14 days, "Lock this page" removes it) |
| `assets/link-sample.js` | the same answers, made up, for `portal-sample.html#/l/...`. The code there is on the screen |

A quote is drawn by `quote-page.js` and a load by `load-page.js`, the same files as in the portal. `l.html` names their versions in `data-load`, `data-track` and `data-quote`: raise them together with the ones in `portal.html` and `portal-sample.html`. The test compares them.

## Three things it takes when the office sends them

- **A quote before the code.** When `page.quote` comes with `open: false`, the rate, Accept and Not this time are there at once and no code is asked for. Today the office sends the quote only after the code; then the page asks for the code first. Nothing has to change here.
- **`page.sent_to`**, the address with stars (`s***@example.com`). Without it the page says "the address this link was made for".
- **`page.name`**, who the link was made for. Without it the page asks for the name when somebody accepts, and it goes along as a note.

## In the portal

"Send this on" under a load stands there only when `page_links` answers `on: true`. Otherwise nothing is drawn.
The preview there is drawn from what the portal knows: the facts and the papers of the load. The rate and the invoice are not known there, so they are named in the line under it and never called missing (`undefined` is not drawn, `null` is "Not sent yet").
`page_links` may send `pays: false` for a company that is not billed: then "Accounts payable" is not offered. Without it, the answer `no_load` is told in words.

## Two small rules

- A time: what the receiver said last stands, a yes or another time (`said` is newest first). When the delivery on the page is what they asked for (the day, and the hours if they gave hours), it says so, answered or not. When we confirmed another day and the load has not moved yet, the page says that the day above changes shortly, without the yes button. A declined request asks "Does this day work for you?" again. A second yes to the same time goes with the words "Yes, it works.", because the office keeps only the first yes without words; it is a card in HQ.
- The shipment details have boxes of their own (`quote-page.js`, the same as in the portal). Words that are ready (repeat) go under what was typed. Typed words are never written over, and both are kept when the code runs out.

Test: `node tools/test-link-page.js`.
