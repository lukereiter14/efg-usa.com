# What the portal reads for papers and prints
assets/papers-prints.js asks nobody. The function `portal-loads` has to send these; until it does, the line is not on the page.

| Field | Where | What it does |
|---|---|---|
| `refs: [{kind: 'serial', value}]`, also `'container'` and `'mark'` (piece mark) | the list of loads and `{do:'load'}`, beside `po` and `bol` | search by them, a small line on the load, three columns of the export |
| `taken: 'pickup'` or `'delivery'` | a photo (`kind: 'securement_photo'`) in `{do:'papers'}` | before and after, side by side |
| `agreed: {total_cents: 245000}` | the facts of `{do:'load'}`: the total the customer said yes to, whole cents, never truck pay | the rate on the page for accounts payable |
| `carrier: {name, usdot}` | facts, from Covered on. Agreed in the office's branch, not live yet | gate pass, "Carrier" in what changed |
| `driver: {truck}` | facts, from Dispatched until Delivered. The same | gate pass, "Truck number" in what changed |
| `night_ok: true` | facts of `{do:'load'}` | "Moving tonight". Send it only when the load is loaded, moves this night and nothing at all about it is held back. In every other case leave it out, whatever the reason |
| `freight: {pieces: 6}` | facts of `{do:'load'}` | how many piece tags: a whole number, for all of the load. Without it the box is empty and the customer types it. Nothing else fills it: not the stops, not the packing list |

Whoever holds back late, quiet or a problem does it before sending. The page then gets a load that looks clean and cannot know that something is held. So "Moving tonight" needs `night_ok: true` from the side that does know; without it the line is never there. Work it out new at every answer, from the facts before anything is taken out, and never log or explain a missing one to the customer. "Moving tonight" is not named in What's new; when `night_ok` is live, add it back in NEWS (portal-app.js).

The packing list never works out a count, a total or a weight. It prints the rows as they were pasted. That is decided: do not add it.
The page also holds back late, quiet and a problem a second time (`shown()` in load-page.js), and it still wants word on the truck from the last six hours.
