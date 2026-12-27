# Quotes in the portal

`assets/quote-page.js` and `assets/quote-page.css` draw the quote history, one quote, the answers and the copy to print. `portal.js` hands in the office, `portal-sample.js` hands in made-up quotes. There is no second copy of a screen.

`EFGQuotes.page(quote, {day, back, me, print, ask})` makes the quote page from its facts alone, so another page can draw the same thing.

| Address | What it shows |
|---|---|
| `#/quotes` | The history, with Get a quote on top. The form, when quotes are off or there is nothing yet |
| `#/quotes/new` | The request form |
| `#/quotes/5101` | One quote. Once it is booked: its load, and later the papers |
| `#/quotes/5101/print` | One page for their files |

Quotes show only when the office answers `on: true`. Any other answer, or none: the portal is as it was before this file.

## Shown only when the office sends it

| Name | On | What it does |
|---|---|---|
| `mail_history: true`, `mailed[]`, `mailed_on` | the list, a quote | The line about emailed quotes, those quotes, and the mark |
| `next_by` (a time) | a quote, a request, `facts` of a load | "Next update here by 2 PM". A time that is over is not shown |
| `load` (a load number) | a quote that is `won` | Opens that load. Without it: the one load with the same towns and pickup day |
| `rates[]`, `accepted`, `stops[]`, `extras`, `tarps_in`, `standard_day` | a quote | A rate for each trailer, the stops, the extra charges of that version |
| `pair: [5102]` | a quote | Two ways side by side. Without it: two open quotes for the same lane, freight and weight, made within three days |
| `needs: ["pickup hours"]` | a quote that is `taken` | "Details needed" and what is missing |
| `trucks`, `per_truck` | a quote | More than one truck |

The three extra charges for an office that sends no `extras` stand once, in `EXTRAS` at the top of `quote-page.js`.

## A request goes one way

With quotes on it goes through `{do: "request"}`. It goes the old way when quotes are off, when the office refuses it, or when a filled box is one the door does not take (urgent, trucks, options, files). When nobody can say whether it came in, it is not sent the other way: the page says so, and pressing again carries the same key.

Test: `node tools/test-portal-quotes.js`
