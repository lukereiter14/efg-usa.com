# In the sample, not in the real portal

Release check of December 27, 2026. `portal-sample.html` and `portal.html` draw with the same files. This is what a visitor sees in the sample that a customer does not get after sign-in.

## 1. The real portal has no code for it, on purpose

These belong to the sample and need nothing.

| In the sample | Where | In the real portal |
|---|---|---|
| "What do you ship?" and "Change freight" | `#/freight`, `sample-freight.js` | Not needed. A customer has real loads |
| The three emails as the first screen | `#/emails` | It opens on Loads. The real emails are sent by the office |
| "A first visit", for anybody | `#/welcome` | The same screen, from the same code, only for a customer without loads |
| The pages behind an email, inside the portal | `#/l/...`, `link-sample.js` | A page of its own: `l.html` with `link-live.js` |
| The yellow bar, "Send a real load", "Get my own portal" | `portal-sample.html` | Not there |
| "Use sample rows" for the packing list | `papers-prints.js`, `o.sample` | Not there |

## 2. The sample does more than the real one can today

| In the sample | What really happens |
|---|---|
| A rate stands there right after a quote request | Luke types each rate. The sample says so beside it |
| A file on a message is taken at once | It goes to the office behind the message, once one test file has gone through. If the office does not take it, the page says it was not received and names Luke's email (`PORTAL-30.md`) |
| A change or a message is taken at once | It goes to the office, and the page says what came of it |

## 3. The code is there and waits for the office

Nothing of it shows in the real portal until the field or the answer comes. **Check each one before a customer is told that "it is like the sample".**

| In the sample | What it waits for | Written down in |
|---|---|---|
| Heavy haul: the box on the load, its page, the list, the line under "Needs you" | `facts.heavy` | `PORTAL-30.md` |
| The quote history, accepting a rate, asking for a new one | `on: true` | `PORTAL-QUOTES.md` |
| Quotes sent by email in the same list | `mail_history: true` and `mailed` | `PORTAL-QUOTES.md` |
| "Send this on" | `page_links` answers `on: true` | `LINK-PAGE.md` |
| The load sheet as a link | `whole: true` and `may_send_whole: true` | `PORTAL-29-LOAD.md` |
| "Moving tonight" | `night_ok: true` | `PORTAL-PAPERS.md` |
| Carrier, USDOT number, truck and driver | `carrier`, `driver` | `PORTAL-29-LOAD.md` |
| Now expected, and what we are doing about a late load | `eta`, `plan`, once EFG shared it | `PORTAL-29-LOAD.md` |
| Street address and site of a stop, pickup number | `street`, `zip`, `site`, `pickup_no` | `PORTAL-29-LOAD.md` |
| Invoice and signed quote | `pays: true`, the kind `signed_quote` | `PORTAL-29-PAPERS.md` |
| On time, spend and claims in the monthly report | `ontime`, `agreed`, `claim` in the list | `PORTAL-29-PAPERS.md` |
| "At pickup" and "At delivery" on a photo | `taken` | `PORTAL-PAPERS.md` |

The check was made by comparing the two pages, their scripts and their screens. What the office sends today was not looked at from here: no live system was asked.
