# Marks of an urgent request

Every quote request has one button, "Need this picked up today" (a tick box named `urgent`; `assets/urgent.js`, and its days in `assets/quote-more.js`): `send-a-load.html`, the request in the portal, and the sample. It sets the pickup day to today and carries the marks below. There is no other urgent tick and no separate rush form.
Treat a request as urgent when ANY of these marks is there. Change a mark here, in urgent.js and in HQ together.

| Where | Public form | Portal |
|---|---|---|
| Mail subject starts with | `URGENT: Website RFQ: ` | `URGENT: Portal quote request: ` |
| Field `urgent`, in the mail and in `core.site_requests.fields` | `Truck needed ASAP` | the same |
| `form` in the saved row | `quote` | `portal_quote` |

The mail comes from the form service, `notify@web3forms.com`. Never raise the alarm on a mail from anyone else: a person can type the same words.
With the saving door on, the subject ends in ` [W-XXXXXX]`, and HQ ties the mail to the saved request by that.

## What HQ still has to learn
Until then an urgent request lands with the other quote requests, with "Urgent: Truck needed ASAP" in its text, and nothing rings.
- `core.urgent_list`, `core.canceled_mail` and `core.site_mail_subject` know only the old mark (`Truck canceled`, subject `URGENT truck canceled, Website RFQ: `). They must take both.
- `core.site_mail_subject`: the fallback without a reference needs the new start, else that rare mail shows as a second item.
- The red strip is behind `site.urgent_on`, which is off.

Anyone can post to a public form, so the mark means "look now", never "trust this". Leave out rows with `junk`, `is_test` or `rush`.
The page promises no truck, no answer time and no availability. An alarm must not send the shipper anything that does.
Sure to be there: `name`, one of `phone` or `email`, both cities, the trailer.
