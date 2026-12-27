# What the office has to send for Papers and the monthly report
The pages ask nothing new. The function `portal-loads` has to send these; until it does, the part is not on the page.

## Each paper in `{do:'papers'}`
| Field | What it does |
|---|---|
| `pays: true` on an `invoice` and a `signed_quote` | Shows it. Send it only when this company pays for the load, not when it only ships or receives. Without it the paper is nowhere in the portal. The page is the second wall: better not to send the row at all to a company that does not pay, and `{do:'link'}` has to refuse it too |
| `kind: 'signed_quote'` | The signed quote. Today the function does not know this kind |

## Facts of each load, in the list of loads (the call with `{}`), not only in `{do:'load'}`
| Field | What it does |
|---|---|
| `ontime: {pickup: true, delivery: false}` | The two on time lines. The office works it out, the page never does. While a late is held back, leave that key out: the report then says the load is not counted yet |
| `agreed: {total_cents: 245000}` | Spend, whole cents: the total this customer said yes to, never truck pay. Only for a person who may see rates |
| `claim: null` or `{kind, state}` | `kind`: `damage`, `shortage`, `loss`. `state`: `open`, `settled`, `closed`. `null` means there is none. While a problem is held back, leave the key out. "None" is printed only when each load of the month has the key |

The list has to hold every delivered load. If it is ever cut, the report counts short, so say it then.

A load counts in the month of its `delivered` step, or of its delivery day when that step has no time.

One person gets 60 paper links in ten minutes (migration 007202). `MOST` in `assets/papers-room.js` is the same number: change both together.

Several papers come as one zip, each file as it was sent. One joined PDF needs a PDF library, or the office joins them and sends the one file.

Tests: `node tools/test-portal-papers.js`.
