# Marks of an urgent request (truck canceled page)

`truck-canceled.html` sends through the same form service, key and field names as the quote form. These marks make it different.
Treat a request as urgent when ANY of the marks in one row below is there. Change a mark here, on the page and in HQ together.

## In the mail (today)
The sender is the form service, `notify@web3forms.com`. Never raise the alarm on a mail from anyone else: a person can type the same words.

| Where | Exact text |
|---|---|
| Subject starts with | `URGENT truck canceled, Website RFQ: ` then `<name>`, then ` at <company>` when a company was typed |
| Body field `urgent` | `Truck canceled` |

Two cautions for whoever builds the HQ side:
- The subject still contains `Website RFQ: `, but no longer starts with it. A rule that needs it at the start must also accept the urgent start.
- With the saving door on, the subject ends in ` [W-XXXXXX]`, and HQ ties the mail to the saved request by that. Only the fallback
  (`core.site_mail_subject`, the whole subject, when the reference is missing) needs the urgent start added. Until then that rare mail shows as a second item.

## In a saved request (once `send-request.js` is installed; add its two lines to this page too)
| Column in `core.site_requests` | Exact value |
|---|---|
| `fields ->> 'urgent'` | `Truck canceled` |
| `page` | `/truck-canceled.html` |
| `form` | `quote` (the page keeps the source `Request a quote page`, so the request lands on the Quote desk with no change to the door) |

The signed-in portal sends the same two marks from Tools, "The truck didn't show". There the saved row differs in two columns:

| Column in `core.site_requests` | Exact value |
|---|---|
| `fields ->> 'urgent'` | `Truck canceled` |
| `page` | `/portal.html` |
| `form` | `portal_quote` (source `portal quote request`), with `portal_email` in the fields |

To check in HQ before it goes live: a rule that looks for `form = 'quote'` as well as the mark misses these.

Test `fields ->> 'urgent' = 'Truck canceled'` first. The subject is not saved there. Anyone can post to a public form, so the mark means
"look now", never "trust this". Leave out rows with `junk`, `is_test` or `rush`.

## What the alarm can show
`name`, `company`, `phone`, `email`, `commodity`, `length_ft`, `width_ft`, `height_ft`, `weight_lb`, `pickup_city`, `delivery_city`,
`pickup_date` (YYYY-MM-DD). Only `name` and one of `phone` or `email` are sure to be there. Sizes arrive as typed: `102 in` is possible.
`came_from` says where the visit started.

The mail and the saved copy are one request: alert once, by the `W-` reference when there is one.
The page promises no truck, no answer time and no availability. The alarm must not send the shipper anything that does.
