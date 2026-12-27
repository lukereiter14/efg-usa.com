# The load page and the load sheet: what the office sends

Every field is optional. What is not sent is not shown. All text goes out as typed, so it must be fit for the customer to read.

## On a load, inside `facts`

| Field | What | Shows |
|---|---|---|
| `carrier` | `{name, usdot, mc, vetted}`. `vetted: true` only with a passed check for this carrier on this load | From Covered on |
| `driver` | `{truck, trailer, name, phone}`. Ten digits for the phone: one with an extension is not shown | From Dispatched until Delivered. The page hides it outside that time, but the office must stop sending it too |
| `pickup`, `delivery` | as today, and `street`, `zip`, `site` | With the stop |
| `stops[]` | as today, and `street`, `zip`, `site`, `came` (when the truck got there) | With each stop |
| `eta` | `{at, said_at, source}`, as today | Expected arrival |
| `plan` | `{was, now, doing, next_by}`, as today, only once EFG shared that it is late | Now expected, was due, what we are doing |
| `freight.tarp` | short words | Load sheet |
| `oversize` | `{size, permits, escorts, travel}`, each a short line | Oversize |

On the load itself: `pickup_no`, the pickup number, for the load sheet.

The arrival at a stop comes from `history` (`at_pickup` or `at_delivery` with the `stop_id`), or from `came`.
A carrier that changes after Covered stays held until Luke shows it, as before.

## The load sheet

`#/load/ID/sheet` in the portal, "Print" on the page behind an email. It uses the fields above and the papers on file. It never has a rate. What EFG shared as late or wrong always stands on it, also without a new time.

## The sheet as a link

Off until the office allows it.

1. The office answers `whole: true` beside `on: true` where the portal reads the links of a load, and `may_send_whole: true` on the customer's own page.
2. `send_on` takes `to: "whole"` and gives a `url`, like `plant`. Links in the list have `who: "whole"`.
3. That page answers with `who: "whole"`, `open: true` and: `stage, as_of, number, refs, from, to, trailer, freight, pieces, weight_lb, pickup_no, pickup_at, delivery_at, facts` (with `history`) and `papers` (kind and date only).
4. Leave out: rate, invoice, quote, the driver's phone. The page drops the phone too.
