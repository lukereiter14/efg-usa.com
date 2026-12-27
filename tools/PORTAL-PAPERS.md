# What the portal reads for papers and prints
assets/papers-prints.js asks nobody. The function `portal-loads` has to send these; until it does, the line is not on the page.

| Field | Where | What it does |
|---|---|---|
| `refs: [{kind: 'serial', value}]`, also `'container'` and `'mark'` (piece mark) | the list of loads and `{do:'load'}`, beside `po` and `bol` | search by them, a small line on the load, three columns of the export |
| `taken: 'pickup'` or `'delivery'` | a photo (`kind: 'securement_photo'`) in `{do:'papers'}` | before and after, side by side |
| `agreed: {total_cents: 245000}` | the facts of `{do:'load'}`: the total the customer said yes to, whole cents, never truck pay | the rate on the page for accounts payable |
| `carrier: {name, usdot}` | facts, from Covered on. Agreed in the office's branch, not live yet | gate pass, "Carrier" in what changed |
| `driver: {truck}` | facts, from Dispatched until Delivered. The same | gate pass, "Truck number" in what changed |
| `freight: {pieces: 6}` | facts of `{do:'load'}` | how many piece tags. Without it the stops say it, or the customer types it |

Whoever holds back late, quiet or a problem does it before sending. The page holds it a second time (`shown()` in load-page.js) and "Moving tonight" is then left out too.
