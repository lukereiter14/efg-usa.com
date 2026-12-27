# The freight map's data

For whoever draws the map. The figures are made by code from official files; nothing here is typed by hand except words and the city dots.

## Source, and why this one

**Tons: Freight Analysis Framework 6.0, year 2022.** Released by the Bureau of Transportation Statistics in July 2026. It is the current edition, it is built on the newest Commodity Flow Survey (2022), and 2022 is a survey year. The older 5.7.1 goes to 2024, but its 2024 is an estimate carried forward from the 2017 survey, on 2017 zone borders. Six also has Des Moines, Toledo and Allentown as areas of their own.

**Miles: Freight Analysis Framework 5.7.1.** Version 6 has no ton-miles yet (its guide says a later release). Miles are 5.7.1's 2022 ton-miles divided by its 2022 tons, truck, the five core groups. Always say "on average". Lanes to or from Des Moines, Toledo, Allentown, Remainder of Iowa and Remainder of Ohio have no miles (`null`): those borders changed too much (Remainder of Ohio used to hold Toledo). A state's own miles, Ohio's and Iowa's too, are not affected. Show nothing there. A few other borders moved less than that, so miles are for "about" and for bands.

Files, addresses and checksums: `tools/freight-sources.json`. `assets/lane-map-data.json` and `open-deck-lanes.html` still use 5.7.1 for 2024. Their figures will not match these. Do not show both on one page.

## What must be said on the map, once

These are the country's truck freight in 2022, from the federal Freight Analysis Framework 6.0. They are not EFG's loads. The source does not record the trailer.

## The first view on Home: all open deck freight together

Home opens on `open`, five of the twelve federal groups added together: steel, fabricated, wood, machinery and boats (boats, rail equipment, aircraft and containers). Each is counted once, however many industries share it. 840 million tons in 2022. The lanes follow the same rules as every other view: a pair of places once in its busier direction, city lanes of 250 miles or more, and no lane `jumps` marks. The marks are worked out on the five groups added together.

Seven groups the industries use are left out, because so much of what they count moves another way:

| Group | Million tons | What fills it |
|---|---|---|
| concrete | 1,463 | ready-mix and bulk cement. With it in, New Jersey to New York leads the country on ready-mix and cement |
| nursery | 541 | vegetables, fruit, soybeans |
| poles | 379 | saw logs and pulpwood on log trucks |
| vehicles | 204 | cars and parts |
| plastics | 194 | resin, packaging, tires |
| electrical | 128 | computers, televisions, appliances |
| buildings | 112 | toys and other small goods |

So precast, brick, transformers, truck bodies, modular buildings and nursery stock are not in the total. The page says so beside the list and, with the reasons, under What these figures count. The heading over the figures names what is in them (`open.name`), not "all open deck freight". The words and the list of groups are `OPEN` in `tools/freight-map-groups.js`.

It lists and lights 18 lanes and draws 1,000 pale ones, where an industry has 6 and 650. It has no section of its own (`How it ships` is hidden) and no page: the list of industries is right under it. `tools/make-front-guide.js` writes its lanes into `index.html`.

## Rules for printing a number

1. Every printed number carries its group's `label`. Never `name`, and never an industry's name. `name` is for buttons and menus with no figure on them. `EFGFreight.what(first, id)` gives both, for `all` too. Not "farm equipment: 123 million tons". Yes: "Machinery, not counting tractors and generators: 123.2 million tons. Combines, planters and other farm machines are counted in here." Home (assets/front-map.js) shortens this for a heading: it names the whole group over the figures, says in a sentence what the industry is counted with, and prints the full `label` and `holds` under What these figures count.
2. `holds` says what the code counts. `industries[].part` says where that industry sits inside it. Show one of them wherever the number is shown.
3. `core: false` groups also count a lot of freight that never rides an open deck (cars, computers, saw logs, soybeans). They are not in `all`. Show them with `holds` beside them. Nursery is the weakest: live trees are a small part of 540 million tons of farm products. Naming the industry without a figure is a fair choice there.
4. `all` is steel, fabricated, wood, concrete and machinery. Never caption it as open deck freight: concrete is 64 percent of it, and that code includes ready-mix and bulk cement. It has its own `label` and `holds` in `first.json`, under `all`. Gravel and crushed stone are in no group. Home's first view is `open`, not `all`.
5. `jumps` marks lanes where the 2022 survey is more than four times what the older edition gave for the same year, and lanes where the older edition had no tons at all, such as Phoenix to Kansas City concrete. West Virginia to Kentucky machinery is 2.0 million tons in one and 67,000 in the other. The figure is official and stays in the data. Do not use a marked lane as a headline, in a sentence or as an example. The marks are in `first.json` for its lists and in every place file for its lanes, and `.lanes()` and `.of()` hand them over as `jump`: `true` is marked, `null` means one end is an area in `notCompared` (the five without miles), so nobody can tell; treat `null` like `true`. Group files carry no marks: do not pick a lane to name from them. Home lists busy lanes without the marked ones, says so beside the list, and leaves a pair of places out whole when its busier direction is marked.
6. A lane under 1,000 tons reads "under 1,000 tons" or is not shown. Use `EFGFreight.tons()`. A 0 in the files is none at all or less than 50 tons, because figures are rounded to 100 tons: leave it out, or print what `tons()` gives, "none, or less than 50 tons". Group files hold state lanes from 500 tons, and `.of()` returns lanes from 500 tons, so both can give one.
7. Imports and exports count for the part of the trip inside the country, so Savannah to Atlanta holds goods that came by ship.
8. The `ports` figures include the Great Lakes (Chicago, Detroit, Cleveland). Title them "arrives by ship" and "leaves by ship", never "ocean".

## Files, in assets/freight/

Tons are thousands of tons by truck, to one decimal. A place is a row number in `first.json`, in one of two layers: `states` (51) or `areas` (121). An area is a metro area, the "Remainder of" a state, or a whole state the source does not split. Where a metro area crosses a state line the source cuts it into pieces. The pieces the source gives are added together, and freight between them counts as staying. Some pieces across a state line are not given and stay in that state's own area (the South Carolina side of Charlotte and the Wisconsin side of Chicago, for example), so always print the state letters after the metro name, using `EFGFreight.name()`.

| File | Gzipped | Load it |
|---|---|---|
| `first.json` | 40 KB | at once |
| `group-<id>.json`, 14 files with `group-all` and `group-open` | 3 to 61 KB | when a group is picked and every lane is wanted |
| `place-<id>.json`, 172 files | 2 KB or less | when a place is picked |
| `border.json` | 19 KB | for the Canada, Mexico and ports view |
| `shapes.json` | 27 KB | to draw area outlines |

**first.json**
- `about`: source, version, year, unit, milesFrom, files with checksums, made
- `groups[]`: `id, name, label, codes, official, core, holds`. `all`: `id, name, label, holds` for the five core groups together. `open`: the same for the first view on Home, with its `groups` and `trailers`
- `industries[]`: `page, name, from` (group ids, the one to show first), `part, trailers` (as on the industry's own page)
- `totals[group]`, also `all` and `open`
- `states[]`: `[code, name, x, y]`. `areas[]`: `[id, name, state or states, kind, x, y]`, kind is `metro`, `rest` or `state`. x and y sit on the 975 by 610 picture of `assets/us-states.json`. Metro dots are on the main city. Latitude and longitude are in `tools/freight-areas.json`.
- `sums[layer].leaves | arrives | stays [group][row]`: what goes to other places, what comes from them, what never leaves. Add the core groups for `all`.
- `lanes[group].states | areas | metros | long`: busiest lanes, `[from, to, tons, miles]`. 80 for `all` and `open`, 30 for the others. `areas` is any two areas, `metros` is metro to metro, `long` is metro to metro at least 250 miles apart in a straight line. Rows in `all` have a fifth cell: tons in each core group, in the order of `groups`.
- `jumps[group].states | areas`: `[from, to]`, and `notCompared`: area rows, see rule 5

`areas` is mostly short trips out of a city. For lines that read across the country use `long` or `states`.

**group-\<id\>.json**: `{id, year, total, states, areas}`. Each layer has `from[row]`, a flat list `to, tons, miles, to, tons, miles...`, busiest first; `small` (how many lanes were left out, and their tons); `stays`. States keep lanes of 500 tons and up, areas 1,000 and up. `group-open` loads with the page, so it keeps only state lanes of 100,000 tons and up and area lanes of 40,000 and up (17 KB gzipped).

**place-\<id\>.json**: `<id>` is a state code in small letters (`pa`) or an area id (`pittsburgh`, `rest-pa`, `all-ar`). `groups` gives the order of the twelve figures in every row. `leaves, arrives, stays` are twelve figures. `to` and `from` are lanes: `[place row, miles, then twelve tons]`, so a lane's share by commodity is in the row. They hold the 12 busiest for the core groups and the 5 busiest for each group. Read them with `EFGFreight.of()`, which never shows more than that. `jumps.to` and `jumps.from` give, by group and for `all`, the place rows of marked lanes (rule 5).

**border.json**: `canada` and `mexico`, each `in` and `out`, with `total`, `sides` (the area where it crosses), `states` (where it goes to, or comes from), `areas` (the first 40) and `lanes` (`[side, state, ...]`, the first 80). Rows are a place id and twelve tons. Only freight on a truck on both sides of the border. `ports.in | out` is the same by port area, for freight that goes by ship on one leg and by truck on ours, all countries. The source names the zone, not the bridge or the port: say "crosses in the Laredo area". `rest-tx` is the Texas border outside Laredo and El Paso.

**shapes.json**: `areas[id]` is an SVG path at ten times the picture's scale, so draw it in `<g transform="scale(.1)">`. Whole states are in `assets/us-states.json`. The federal outlines run out over the lakes and the sea: clip them to the state shapes.

## The loader

`assets/freight-data.js` draws nothing. `EFGFreight.first()`, `.group(id)`, `.place(id)`, `.border()`, `.shapes()` return promises. `.lanes(first, 'steel', 'long')`, `.all(groupFile, 'states')`, `.of(placeFile, 'to', 'steel', first)`, `.what()`, `.name()`, `.tons()`, `.band()`, `.miles()` read and word them. Raise its `?v=` whenever the data changes; the data carries it.

## The land Home draws it on

`assets/front-land.json` (49 KB gzipped) holds the states, state lines, coast, neighbours and lakes at ten times the picture's scale. States are Census Bureau shapes, the rest is Natural Earth, both public domain. `tools/make-front-land.js` makes it and says how. `assets/us-states.json` is still what the lane map page uses. While the map lies still, the land and the settled pale lanes are drawn once and reused. A name is written only where it is plainly nearest its own dot; if there is no such place the dot stays without a name.

## One state, by a tap

The country is always shown whole. There is no zoom (Luke, December 2026: useless). A tap or a click on a state, or its name in the list, lights it, draws its busiest lanes and says in a panel what leaves, what comes in and the usual trailer, for the freight picked. `assets/freight/tap-<group>.json` (13 files, 2 to 4 KB gzipped each, one fetched when a finger or a pointer first reaches the map) holds, for the 48 states and DC, `[leaves, arrives, stays, [to, tons, miles, ...], [from, tons, miles, ...], doubt]`: the official totals, and the five busiest lanes each way without Alaska, Hawaii, lanes under 1,000 tons and lanes rule 5 marks. `doubt` is there only where rule 5 left out lanes bigger than one the panel shows. It counts them, `[leaves, arrives]` where the panel shows three each way and then the same where it shows five, and the panel then says that a busy state is left out. `node tools/make-front-states.js <folder>` makes them, `--check` compares. The map draws the lanes the panel has room to list: three each way on a phone or a low screen, five on a tall one. The thin lines behind them are every state lane in the group file, never named. `lane-check.html#from=OH&freight=Lumber` opens the lane check ready for that state.

## The 27 sections under the map, and places of their own

`assets/front-guide.json` (16 KB gzipped) holds one section per industry: the freight, the trailer, what decides it, loading, securing, cover, permits, what to send, busiest states. Home fetches it when a finger or a pointer reaches the picker, never before. The first view has none, so none is written in `index.html`. The words are in `tools/front-guide-words.js`. The line "Sizes and weights are typical" stands only where the section gives one (`sized` in `assets/front-map.js`). Sizes and weights there come from the freight library or from the rule linked beside them.

Several industries share one federal group, so they used to draw one map. Where an official page says where that freight is used, the industry now lists **the group's own lanes into those states**: the busiest into each, then the next busiest, six in all. The page says so over the list and links the source. The lanes and tons are still the federal group's, so the printed name is the group's. They never mean that the industry alone moved those tons, and they are not our loads. Lanes that `jumps` marks, and lanes under 1,000 tons, stay out here too.

The "Busiest states" line counts all freight that crosses a state line into the named places (or out of them), the named places as senders too. The state lanes it leaves out are listed by group in `tools/front-guide-left-out.json`, which the site never loads. The test adds the line up again from `group-*.json` without them.

| Industry | Places | Official page, read 26 December 2026 |
|---|---|---|
| Agricultural equipment | CA TX IA KS MN | BLS, May 2023, farm equipment mechanics (4,010, 2,150, 2,100, 1,700, 1,630) |
| Construction equipment | TX CA FL PA NC | BLS, May 2023, construction equipment operators (49,120, 32,690, 27,540, 21,210, 15,510) |
| HVAC | FL CA TX NY PA; six metro areas for the city list | BLS, May 2023, HVAC mechanics (37,370, 35,630, 31,910, 22,700, 18,980) |
| Conveyors | CA TX KY MI KS | BLS, May 2023, conveyor operators (3,500, 2,030, 1,190, 950, 910) |
| Crushing equipment | TX PA FL MO OH | USGS Mineral Commodity Summaries 2026, crushed stone in 2025 |
| Pipe and tube | TX FL NC GA CA | BLS, May 2023, pipelayers (6,340, 3,750, 3,000, 2,180, 1,750) |
| Tanks and vessels | TX LA CA IL WA | EIA, refining capacity on January 1, 2026 |
| Utility poles and towers | TX CA FL NC IL | BLS, May 2023, power line workers (13,710, 9,000, 6,360, 5,420, 4,550) |
| Solar racking | TX AZ CA MI | EIA, utility solar planned for 2026 (40, 6, 6 and 5 percent) |
| Wind and energy | TX IA OK KS IL | EIA, electricity from wind in 2025 |
| Formwork and scaffold | CA TX FL NY AZ | BLS, May 2023, concrete finishers (28,890, 20,900, 15,680, 9,460, 7,270) |
| Guardrail | TX CA FL NY PA | FHWA notice N4510.905, highway money for fiscal year 2026 |
| Building materials | TX FL CA NC | Census Bureau, homes approved in 2025 (15, 12, 7 and 6 percent) |
| Brick, block and pavers | TX FL NY PA IL | BLS, May 2023, bricklayers (4,960, 4,820, 4,160, 3,310, 3,160) |
| Crane mats and timber | TX CA FL IN LA | BLS, May 2023, crane operators (7,610, 2,720, 2,270, 1,840, 1,740) |
| Data center equipment | VA TX PA | Lawrence Berkeley National Laboratory, October 2026, built and proposed |
| Boats and marine | FL TX CA NY MI | BLS, May 2023, motorboat mechanics (4,290, 1,560, 1,380, 1,240, 1,080) |
| Containers | out of CA NY NJ GA TX | BTS Port Performance 2026, loaded containers in 2023 |
| Modular buildings | TX WA PA CA NC | BLS, May 2023, manufactured building installers (880, 250, 160, 150, 140) |

Workers stand for where the machines and the materials are used. They are a sign, not a count of freight, and the page names them as what they are. Steel, lumber, machinery, precast, transformers, truck bodies, nursery and playground keep the whole group: each is the plain case of its group, or no official page separates it. The pages were read through a page reader. Read them again before a new year's edition goes in.

`tools/make-front-outline.js` writes the plain outline of the country in `index.html` that stands until the map is drawn.

## Making it again

    node tools/make-freight-map.js <folder> --get     downloads, checks checksums, writes everything (about 15 seconds after the download)
    node tools/make-freight-map.js <folder> --check   the files on the site are what the source gives
    node tools/make-freight-map.js --words            after a change of words in tools/freight-map-groups.js
    node tools/make-front-guide.js <folder>           after either of the two above, or a change of places (--check compares)
    node tools/make-front-guide.js --words            after a change of words in tools/front-guide-words.js
    node tools/make-front-outline.js                  after a change of assets/front-land.json
    node tools/test-freight-map.js [<folder>]         re-adds all totals; with the folder, from the source again

The build also adds up the source's separate state file and stops if our state tons differ. For the outlines and dots see `tools/make-freight-areas.js`.

## Looked at and not used

- **Finer goods than the two-digit code.** The framework stops there. The Commodity Flow Survey lists five-digit goods, but its tables are on census.gov and data.bts.gov, which could not be reached from the build machine. A finer national split would come from there.
- **BTS TransBorder.** Official, monthly, by port and state, but www.bts.gov refuses scripted downloads from here, and it sorts by customs chapter, which does not line up with these groups. The framework's own Canada and Mexico part is used instead, so every ton on the map is from one source.
- **What the codes hold** was checked against the 2022 booklet (CFS-1200) and the federal five-digit list of 1997 (rosap.ntl.bts.gov, document 54846), both through a page reader, which paraphrases. The main goods sit where the map puts them: shipping containers 37104, mobile cranes 36330, track-laying and farm tractors 36310, forklifts 34511, earth-moving machines 34520, metal structures 33209, large metal tanks 33992, asphalt shingles 31921, wallboard 31931, prefabricated buildings 40920, treated wood in the rough 25092, generators and generating sets 35110. Refrigerators, dishwashers, laundry machines and powered hand tools are in group 34, not with electrical equipment. The 2022 booklet lists windmills under 34222 (other non-electric engines and motors, machinery) and does not name wind turbines, and the map says so. Steel racking, playground equipment, crane mats, guardrail and railroad ties are not named. The map says so for racking and playground equipment, puts mats with other wood products and rail with other metal goods, and leaves ties out. Signs are named only as illuminated signs, 39030, a code the map does not use, so they are left out too. The wording in `holds` is ours.
