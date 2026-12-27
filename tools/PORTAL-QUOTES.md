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
| `pair_taken: 5102` | a quote | The customer accepted quote 5102 for the same load. This one reads "Closed" and has no accept button. Without it the page works it out from the quotes it has, by the rule of `pair`, and only for the same pickup day and another trailer. The page only shows it: the office must close the other quote itself |
| `needs: ["pickup hours"]` | a quote that is `taken` | "Details needed" and what is missing. Without it the page reminds only on the device where the customer accepted, until the details are sent |
| `have: {"0-street": "..."}` | a quote that is `taken` | what we know already is filled in in the form. Names: stop number from 0, then `street`, `who`, `reach`, `hours`, `how` (`fcfs` or `appt`), `set`, `day`, `time`. Send it with `needs`: without it the form is empty and asks for everything again. Only the sample has it today |
| `trucks`, `per_truck` | a quote | More than one truck |

The three extra charges for an office that sends no `extras` stand once, in `EXTRAS` at the top of `quote-page.js`.

## A request goes one way

With quotes on it goes through `{do: "request"}`. It goes the old way when quotes are off, when the office refuses it, or when a filled box is one the door does not take (urgent, trucks, options, files). When nobody can say whether it came in, it is not sent the other way: the page says so ("We can't tell if it came in. Press Send again. It goes only once."), and pressing again carries the same key. The key waits on the device with the request (`EFGMore.tries`), for that person and company, so a reload changes nothing. A clear answer or signing out takes it away. A request that was changed in between is a new one, and the page says that too. Before the door is asked, the form is kept on the device like a half-filled request (`EFGMore.stay`), also when it was only filled in from a quote. After a reload Get a quote opens it again.

An old quote that is asked for again and goes the old way says "Same freight as quote Q-5105." in its notes.

## A quote without a rate, and a closed request

`open` with no `total_cents` and no priced `rates[]`: "The rate is in our email to you." It has no accept button, no copy to print, and does not stand under Needs you. `taken` or `won` with no `total_cents`: "We send you the final rate." A quote with `rates[]` and no figure on any of them reads the same way: the trailers are listed only when at least one has a rate.

A request the office calls `closed` reads "Closed" and says nothing about how it ended, because it may have been booked by email.

Test: `node tools/test-portal-quotes.js`

## Shipment details

After Accept the page asks for them in boxes: street address, contact name, phone or email, hours and how trucks are taken in, for the pickup, the delivery and every stop. By appointment asks who sets it. What is missing is named, what was typed is kept. They go to the office as one message with the quote number. The status "Details needed" stands only while the office sends `needs`; the portal does not guess it.
