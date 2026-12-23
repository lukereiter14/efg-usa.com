# Marks of a carrier sign-up (carriers.html)

Sent through the same form service and key as the quote form (`notify@web3forms.com`), so these marks tell a carrier from a shipper.
Change a mark here, on the page and in the mail reader together.

| Where | Exact text |
|---|---|
| Subject starts with | `Carrier sign-up: ` then `<contact name>`, then ` at <company>` |
| Body field `form` | `carrier` |
| Body field `source` | `Carrier sign-up form` |

Always there: `company`, `usdot_number`, `name`, `trailers` (comma list), and one of `phone` or `email`.
Sometimes: `trucks`, `home_base`, `lanes`, `gear` (comma list), `came_from`.
Trailers are any of: Flatbed, Step deck, Double drop, RGN, Stretch, Conestoga, Hotshot.

Everything is as typed by a stranger. A sign-up is not a vetted carrier: vetting runs through the back office's own tools (Highway).
The older page `carrier-list.html` (not linked, not indexed) also sends `form` = `carrier`, with the subject start `EFG carrier form: `, `mc_number` and no `usdot_number`.
