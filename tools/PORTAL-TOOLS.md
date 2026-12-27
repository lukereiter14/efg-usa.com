# Tools in the customer portal

Signed in (portal.html) and in the sample (portal-sample.html): **Tools** in the menu, a short list, one tool at a time in a frame.

| File | What it does |
|---|---|
| `assets/portal-tools.js`, `portal-tools.css` | The list, the frame, the hand-over, and whose typed numbers stay on a device. Talks to no server |
| `portal-tool-<key>.html` | One tool. Loads the site's own calculation file, the same one the public page uses or used. Its content policy lets it send nothing |
| `assets/portal-tool.js`, `portal-tool.css` | Inside each tool: its height, "Put this in a quote request", links kept in the portal |
| `assets/portal.js` | `viewQuote`: the one request form. `fillCarried` fills it from a tool. `urgent.js` gives it the Urgent button |
| `assets/permit-center.js`, `.css` | The permit and oversize center, key `states` (it took the place of the state limits check, so old links still open it) |
| `assets/permit-check.js` | Its sums: the loaded truck from quote-tools.js, the legal limits through state-limits-check.js, the escort lines |
| `assets/permit-route.js` | The likely states between two cities, from main roads written as lists of cities and the towns in load-map-data.js |
| `assets/permit-lines.json` | When a state asks for an escort. Library figures with the label Rule only; its note says what is left out and why |
| `tools/test-permit-center.js` | Its tests |
| `tools/test-portal-tools.js` | The tests |

Rules it keeps: a tool only hands named text fields to the page around it (`CARRY` in portal-tools.js), each cut to length; the portal listens only to the open frame, from this site. A person presses Send. What is typed is kept apart by person and company, and wiped at sign out.

## Cities
A tool that ends in a quote asks from where to where, with one optional pair of boxes: load plan, project, crane day, shutdown, steel, permit center, machine moves. Name such a box `..._city` and load `city-fill.css`, `stops.js`, `city-fill.js` before `portal-tool.js`: the list then works in the frame. `portal-tool.js` keeps the list from being cut off at the bottom of the frame and brings it up on a phone. Crane day: each truck is a load of its own, so a truck with another pickup goes in the notes, never in the list of stops.

## Add a tool
1. Copy a small one (`portal-tool-metric.html`), keep its head and content policy, put the tool's own markup in `<main>`, load its own script and css, then `portal-tool.js` last. `connect-src 'self'` only if it reads a json file of ours.
2. Add its line to `GROUPS` in `portal-tools.js`. If it has its own print button, add the key to `OWNPRINT`. If it saves on the device, add its storage name to `LOCAL` or `TAB`, or it will not be wiped at sign out.
3. In `portal-tool.js`: old page name to key in `HERE`; if a plan can go in a request, one entry in `TAKE`.
4. Add the key to the lists in `test-portal-tools.js`. Raise the `?v=`.

## Waiting on their own branches, not merged here
| Branch | Key, group and name | What it needs |
|---|---|---|
| `lane3/n-cratesize` f3ac0f8 | `crate-size`, Check, "Check a crate before it is built" | `crate-size.js/.css` and `quote-tools.js`. Already links to the quote page with `#load=`, so `TAKE` is the same few lines as `metric`. Own print button. Its link holds the crate in the address: let `route()` in portal-tools.js pass it, as it does `plan=`, or drop the copy-link button. Saves nothing |
| `lane3/n-frostlaws` 608676a | `frost-laws`, Check, "Check spring weight limits" | `frost-laws.js/.css`. `node tools/test-frost-laws.js --write` puts the state table in the public page: point it at the tool's page too. No hand-over, only a print button of its own. Saves nothing. The reading half can stay a public page without the form |
| `lane3/n-receiving` 9c69903 | `receiving`, Get ready, as a third part beside "Any load" and "Steel and precast" | `receiving.js/.css` and `quote-tools.js`. Own print button. **To decide first:** its link is meant for the person who unloads, who has no portal sign-in. In the portal keep Print and Copy as text, and drop the link, or keep a public page that only shows a sheet from a link. Saves nothing |
| `lane3/n-loadready` 77a3ea1 | already here: `load-ready` | Its work was in lane3/next6 as `load-prep.js` |

## Needs a new database call, so it is not built
- A plan saved to the account, seen on another computer or by a colleague. Today it stays on the device.
- HQ showing urgent requests first (`URGENT-MARKS.md`).
