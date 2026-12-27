# Heavy haul page and first visit: what the office sends

Every field is optional. What is not sent is not shown. All text goes out as typed, so it must be fit for the customer to read. The page works nothing out: no permit from a width, no road from a map, no hours from a state.

## Heavy haul: `heavy`, inside `facts`

Send it in the list of loads (the call with `{}`) and in `{do:'load'}`. In the list it gives the line "Permits: 1 of 3 in hand", the line under "Needs you" and "Heavy haul" in the menu under the name of the person. Leave it out, or `null`, for a load that is none.

| Field | What | Shows |
|---|---|---|
| `as_of` | Time of the last change to these fields | "As of" at the foot of the page |
| `size` | `{length, width, height, weight}` of the piece. Text such as `"11 ft 6 in"`. `weight` in pounds as a number, or as text | The piece |
| `loaded` | `{length, width, height, gross}`, on the truck | Loaded, with the truck |
| `axles[]` | `{name, weight}`, such as `{"name": "Drive axles, 3", "weight": 54000}`. Only when the carrier gave them | Axle weights |
| `states[]` | One for each state the truck enters, also for a few miles, in the order of the road. A state it comes back to stands once | State by state, and the map |
| `states[].state` | Two letters | The state |
| `states[].permit` | `needed`, `ordered` or `in_hand`. Any other word shows "Not here yet" | The state of the permit |
| `states[].from`, `to` | Days the permit is good, `YYYY-MM-DD` | Under the permit |
| `states[].road`, `escort`, `travel`, `note` | Short text for this state: roads on the permit, escorts, allowed times, anything else | In its row |
| `route`, `escorts`, `travel` | The same for the whole trip, when it is not typed by state | Route, escorts, allowed times |
| `needs[]` | `{what, why, by}`: what we still need from the shipper, why in one short sentence, and the day (`YYYY-MM-DD`) | "We still need this from you", with one button to a message about this load. The message lists the same things and takes files |

Rules for the office side:

1. `in_hand` only when somebody has seen the permit.
2. Take a line out of `needs` when it came. An empty list takes the box away.
3. No permit numbers of the carrier, no cost of a permit or an escort, no driver phone.
4. We line up permits and escorts with the carrier. Do not type that we pull a permit or run an escort.
5. The older `oversize` (four short lines, `PORTAL-29-LOAD.md`) still works for a load without `heavy`. Do not send both for one load. The page behind an email (`l.html`) shows `oversize` only, never `heavy`.
6. A new permit state or a new need sends no email by itself.

The print of this page is one sheet for up to about five states: our name, the load, the customer's company name from the sign-in, and everything above. The sample says Sample on it twice.

## A message with files

Most needs are a drawing, so the Messages screen takes files now: up to 3, each up to 4 MB (PDF, Word, Excel, CSV, photo). A larger photo is made smaller first. This holds for every message, not only for heavy haul.

What the office gets:

1. The mail, as today. `description` ends with `Files: drawing.pdf (212 KB)` and `attached` has the same names. The file itself is never in the mail.
2. `site_request` with the same fields, `form: "other"`.
3. `site_request_file` once for each file: `{key, name, data}`, with the key of that request. These are the two calls the quote form already uses.

What must be true at the office **before this goes live**:

- `site.requests_on` stays on. The office handover lists it as true since December 26 (release 10). Only if it is ever off, no file gets in, and the customer reads "Not received", the name of the file and Luke's email address.
- `site_request_file` takes a file for a request of the form `other`. The code of `core.site_file_take` that was read (migration 006681) looks at the key only, not at the form. No live office was asked. **This is the open step: send one test file.**
- The screen where Luke reads a portal message shows its files. This was not checked.

## First visit, a customer without loads

No new field. The page uses what it has today: the company name of the signed-in person, whether the company is connected (`linked`), and an empty list of loads that the office really answered. A connected customer whose list we could not get sees that said instead, never a first visit.

It shows no lanes, no examples and no numbers. The first load in the list takes the screen away.

## The visitor's own freight

Only in the sample (`assets/sample-freight.js`). The pick stays in the visitor's browser under `efg-sample-freight`. The office gets nothing and sends nothing.

Tests: `node tools/test-sample-freight.js`, and the heavy load in `node tools/test-portal-stages.js`.
