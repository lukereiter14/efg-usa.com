#!/usr/bin/env python3
"""Builds the 26 industry pages and 5 trailer pages from their text-only versions in commit 7247384.
Run from the repo root: python3 tools/roll-sections.py
It overwrites the 31 pages, so hand edits to their <main> belong in this file (or retire this script first)."""
import re,glob,html,json,collections,os,subprocess
BASE='7247384'
TRAILER={'flatbed','step-deck','conestoga','hotshot','rgn'}
IND=[f for f in sorted(glob.glob('*-freight.html')) if f[:-13] not in TRAILER]
old=lambda f:subprocess.check_output(['git','show',BASE+':'+f]).decode()
now={f:open(f,encoding='utf-8').read() for f in glob.glob('*-freight.html')}
EQUIP=open('equipment.html',encoding='utf-8').read()
SVG={m[1]:m[0] for m in re.finditer(r'<svg class="tr" viewBox="[^"]*" role="img" aria-label="([^"]+?)[,:][^"]*">.*?</svg>',EQUIP,re.S)}
def drawing(name,crop):
    s=SVG[name]
    if crop: s=re.sub(r'viewBox="[^"]*"','viewBox="%s"'%crop,s,count=1)
    return re.sub(r' role="img" aria-label="[^"]*"',' aria-hidden="true" focusable="false"',s,count=1)
# key: (name, link, deck, freight height, drawing, crop)
TR={'flatbed':('Flatbed','flatbed-freight.html',"48' or 53'","about 8'6\" tall",'Flatbed trailer',"2 12 220 58"),
 'step-deck':('Step deck','step-deck-freight.html',"about 37' lower, 11' upper","about 10' tall",'Step deck trailer',"2 12 220 58"),
 'rgn':('RGN','rgn-freight.html',"about 29' well","about 11'6\" tall",'RGN trailer',"2 12 220 58"),
 'conestoga':('Conestoga','conestoga-freight.html',"48' or 53'","about 8' tall",'Conestoga trailer',"2 12 220 58"),
 'hotshot':('Hotshot','hotshot-freight.html',"about 30' to 40'","about 10' tall",'Hotshot',"2 12 236 58"),
 'stretch':('Stretch','equipment.html#stretch',"48' to about 80'","about 8'4\" tall",'Stretch trailer',"2 12 220 58"),
 'double-drop':('Double drop','equipment.html#double-drop',"about 29' well","about 11'6\" tall",'Double drop trailer',"2 12 220 58"),
 'heavy-haul':('Heavy haul','heavy-haul.html',None,None,'Double drop trailer',"2 12 220 58")}
TFIG=('<p class="tfig">Typical figures for a 13\'6" height limit. We confirm the trailer against your load before we quote.</p>')
ALT={
'aggregates-crushing-equipment':'A mine haul truck chassis riding on a multi-axle trailer',
'agricultural-equipment':'Two combine headers sitting on header trailers in a field',
'boats-marine':'A boat sitting on a transport cradle beside the water',
'brick-block-pavers':'Banded stacks of pavers in a yard',
'building-materials':'Roof trusses seen from below against a blue sky',
'containers-storage-units':'A storage container being set onto a trailer by crane',
'conveyors-material-handling':'Roller conveyor sections in a warehouse',
'crane-mats-timber':'Stacked square timbers, end on',
'equipment-rental':'A wheel loader chained on a lowbed trailer at a jobsite',
'formwork-scaffold':'Galvanized scaffold frames and braces',
'guardrail-highway-products':'Steel guardrail along the shoulder of a highway',
'hvac-rooftop-units':'Rooftop cooling units with their fans and pipework',
'lumber':'Stacks of square cut lumber, end on',
'machinery':'A roll forming machine line',
'nursery-landscape':'Young trees in pots outside a nursery greenhouse',
'pipe-tube':'Steel pipe stacked in tiers, end on',
'playground-site-furnishings':'A play structure with two towers and slides',
'precast':'Rows of precast concrete pipe and structures in a plant yard, seen from above',
'solar-racking':'Galvanized steel posts strapped in bundles',
'steel-metals':'A tied bundle of reinforcing bar',
'tanks-vessels':'A large pressure vessel moving as an oversize load on the highway',
'transformers-electrical':'A power transformer on its pad in a substation',
'truck-bodies-trailers':'Truck cabs and beds stacked on a trailer',
'utility-poles-towers':'Line crew working on a utility pole',
'wind-energy':'A wind tower section on a multi-axle trailer',
}
# ---------- the words, page by page. h = headings: moves, trailers, rules, ask, questions ----------
G='49 CFR 393.106 and 393.110'
P={}
def page(slug,h,cards,rules,sec,q,fix=()):
    P[slug]=dict(h=h,cards=cards,rules=rules,sec=sec,q=q,fix=fix)

page('aggregates-crushing-equipment',
 ['Crushers and screens, unit by unit.','Low decks for tall plants.','Chains, width and folded parts.','Tell me about the plant.','Before a plant moves.'],
 [('rgn','Tracked plants driven on over the front.'),('step-deck','Screens, conveyors and stackers.'),('heavy-haul','Plants too wide or heavy for a standard trailer.'),('flatbed','Wear parts and liners.')],
 [('49 CFR 393.130','A tracked crusher takes four chains or more.','At 10,000 lb or more, a machine on tracks or wheels is held by at least four tiedowns.'),
  (G,'Loose frames go by weight and length.','For units with no wheels, rated tiedown strength reaches half the unit weight. A folded conveyor is pinned or strapped so it cannot swing.'),
  ('23 CFR 658.15','Tracks often decide the permit.','Past 8\'6", each state on the route issues a permit for the crusher.')],
 'Tracked and wheeled plants: 49 CFR 393.130.',
 [('Can you move a plant in pieces?','Yes. Many plants split into units that each get their own truck. A unit list with the install sequence lets me quote the whole move.'),
  ('Do you move the loader that feeds it?','Yes. A loader rides a step deck or RGN, with the plant or separately.'),
  ('What if it has to be taken apart?','Say what comes off and how much width or height that saves. Folding a conveyor or removing a hopper can get it under a permit limit.'),
  ('Why an RGN?','A tracked plant is heavy and tall. The well keeps it low, and it drives on over the front instead of being lifted.')],
 [('Permit and escort needs. We find them out with the carrier that hauls it','Any state permit you already hold for this plant')])

page('agricultural-equipment',
 ['Tractors, combines and implements.','What a combine or baler rides on.','Width comes first at harvest.','Six facts about the machine.','Before the season gets busy.'],
 [('rgn','Tractors, combines and sprayers that drive on.'),('step-deck','Implements that clear the height limit.'),('flatbed','Balers and attachments lifted on.'),('heavy-haul','Combines past legal width.')],
 [('49 CFR 393.130','A big tractor takes four tiedowns.','Wheeled or crawler equipment from 10,000 lb up is restrained forward, back, sideways and up.'),
  ('23 CFR 658.15','A combine is often too wide.','Tires, headers and folded booms count. Over 8\'6" it moves on state permits.'),
  ('State law. In Michigan, MCL 257.719','The cab can set the height.','No federal number exists. Each state adds the deck to the machine and applies its own limit.')],
 'Machines of 10,000 lb or more: 49 CFR 393.130. Loose implements: 393.106.',
 [('Can the header ride on the combine?','Often it comes off and travels separately, on a flatbed or its own cart. That narrows the load and can change the permits.'),
  ('Do you move during planting and harvest?','Send the dates early. They drive the booking, and I will say up front what we can cover.'),
  ('Can you move several machines at once?','Yes. List the machines and which one the field needs first.'),
  ('What about equipment that has to be towed?','Say whether it tows or has to be loaded. Those are different bookings.')],
 [])

page('boats-marine',
 ['Hulls, docks and lifts.','Decks chosen by hull height.','Cradles, pads and beam.','Beam, height and lift points.','What boat owners and yards ask.'],
 [('step-deck','Most hulls, kept low.'),('rgn','Tall boats that clear only in the well.'),('heavy-haul','Wide beams and heavy hulls.'),('flatbed','Docks, lifts and small craft.')],
 [(G,'The cradle carries, the straps hold.','Strap strength adds to half of boat and cradle weight or more, over wide pads where a strap meets the hull.'),
  ('23 CFR 658.15','Beam decides the permit.','A beam over 8\'6" means a permit in every state crossed, with escorts as it grows.'),
  ('23 CFR 658.17','A big hull can be heavy too.','The federal limit counts truck, trailer, cradle and boat on each axle group.')],
 'Cradle and hull: 49 CFR 393.106, with pads at every strap.',
 [('Do you move boats on their own trailers?','Often yes. Send both the trailer and boat sizes.'),
  ('What if the boat is too tall?','A step deck or RGN keeps it lower. If it still will not clear, the carrier plans a route around the low spots.'),
  ('Do you move docks and lifts?','Yes. They ride in sets on a flatbed or step deck.'),
  ('How do you protect the hull?','It sits on a cradle or blocking, and straps cross wide pads. The carrier and its driver make the final securement call.')],
 [('Permit and escort needs. We find them out with the carrier that hauls it','Marina or yard rules on wide loads and gate times')])

page('brick-block-pavers',
 ['Pallets of masonry.','Three decks and a hotshot.','Weight before space.','Pallet count and unload.','Forklifts, chips and load counts.'],
 [('flatbed','Nearly every masonry load.'),('step-deck','Tall cubes or large single pieces.'),('conestoga','Bagged mortar that has to stay dry.'),('hotshot','A few pallets a mason needs by a set day.')],
 [(G,'Each cube is strapped down.','Across the load, rated strength comes to half the pallet weight at least, with guards so bands and corners do not break.'),
  ('23 CFR 658.17','The axles fill first.','Block is dense. The truck reaches its federal weight with much of the deck still bare.')],
 'Palletized masonry: 49 CFR 393.106.',
 [('Does the truck have a forklift?','Some carriers carry a piggyback forklift on the trailer. If the site has none, say so and the quote names it.'),
  ('Can you keep the corners from chipping?','Edge guards go where straps cross the bands, and the cubes sit tight together.'),
  ('Do you move whole projects?','Yes. An order list with drop dates gets every truck quoted together.')],
 [('Pickup and delivery with dates','The day the masons run out')])

page('building-materials',
 ['Dense pallets and wide trusses.','Where trusses and drywall ride.','Rules for board, block and trusses.','What the jobsite needs.','Jobsite questions.'],
 [('flatbed','Brick, roofing and most trusses.'),('step-deck','Tall truss stacks and crated stone.'),('conestoga','Drywall and siding out of the rain.'),('hotshot','A top-up for a site short a few pallets.')],
 [('49 CFR 393.118','Drywall follows the lumber rule.','The section for dressed lumber also covers plywood, gypsum board and similar stacked building products.'),
  (G,'Block and shingles on pallets.','These follow the general rule: rated strength to half the weight, and a count set by length.'),
  ('23 CFR 658.15','Trusses get wide fast.','A truss bundle past 102 inches is a permit load, state by state.')],
 'Board and panels: 49 CFR 393.118. Pallets: 393.106.',
 [('Can you send a truck with its own forklift?','Ask early. A truck with a forklift on board is a different booking.'),
  ('Can you deliver to a jobsite with no dock?','Yes. Describe the ground at the drop, how it comes off and who meets the truck.'),
  ('Will drywall and roofing arrive dry?','Ask for tarps or a conestoga and it goes on the quote.'),
  ('Can brick and roofing ride on one truck?','Yes, when the weights and stops line up.')],
 [])

page('containers-storage-units',
 ['Containers, storage units and site offices.','Keeping a tall box low.','Two securement rules, not one.','Size, corners and set-down room.','Lifting, chaining and unloading.'],
 [('step-deck','Most boxes, held low.'),('flatbed','Flat racks and short units.'),('rgn','Tall or heavy units that need a well.'),('hotshot','One small unit due on site.')],
 [('49 CFR 393.126','Shipping containers: every corner.','Intermodal containers have their own rule. A loaded one on a flatbed is chained at all the corners.'),
  (G,'Storage units and site offices.','Portable storage and office units follow the general rules: half the weight in rated tiedowns, and a count by length.'),
  ('23 CFR 658.15','Width past 8\'6" needs a permit.','Site offices are often wider than a shipping box.')],
 'Shipping containers: 49 CFR 393.126, chained at every corner. Storage units and site offices: 393.106 and 393.110.',
 [('Do you move containers?','On open deck, yes: a step deck, an RGN, or a flat rack on a flatbed.'),
  ('Why a step deck?','A container is tall. The lower deck lets more routes clear without a height permit.'),
  ('Who unloads it?','A crane, a forklift or a tilt and slide at the site. Say what is there.')],
 [('Pickup and delivery with dates, and the room to set it down','Dates, and the space and ground where it gets set down'),('Where the chains or lift points are, and the condition of the corners','Corner castings or lift points, and their condition')])

page('conveyors-material-handling',
 ['Long sections, many pieces.','Decks for long conveyor runs.','Overhang and tiedowns.','The section list.','Planning an install delivery.'],
 [('flatbed','Most sections and racking.'),('step-deck','Wide or tall frames.'),('conestoga','Controls and cabinets kept dry.'),('stretch','Runs longer than the deck.')],
 [(G,'Each section is tied on its own frame.','Count goes up with length, and the chains or straps together rate at half the section weight or better.'),
  ('49 CFR 393.87','Long sections get flags.','Once a frame sticks out more than 4 feet behind the trailer, or over 4 inches beside it, flags go on.')],
 'Conveyor frames: 49 CFR 393.106. Overhang flags: 393.87.',
 [('Can you move a whole system?','Yes. With the piece list and install order, every truck goes on one quote.'),
  ('What if a section is longer than the deck?','It can hang past the back within each state\'s limit. Longer than that, it takes a stretch trailer or a permit.'),
  ('Where do the chains go?','On the frame, never on rollers or belting. The carrier and its driver make the final call.'),
  ('Do you move racking?','Yes, bundled. Weight can set the count per load.')],
 [('Pickup and delivery with dates, and the site access','Install dates, and how a truck gets to the door')])

page('crane-mats-timber',
 ['Mats and heavy timbers.','Flatbed first, then lower.','Weight sets the count.','Species, count and moisture.','Mat moves, out and back.'],
 [('flatbed','Most mats, loaded from any side.'),('step-deck','Stacks too tall for a flatbed.'),('conestoga','Finished timber kept dry.'),('heavy-haul','Mats wide enough to need permits.')],
 [(G,'Stacks are chained over the top.','Rated chain strength reaches half the stack weight or more, with protection at corners that would cut in.'),
  ('49 CFR 393.118','Bundled lumber is separate.','Dimensional lumber in bundles has its own section. Mats and big timbers usually do not fall under it.'),
  ('23 CFR 658.17','Wet hardwood is heavy.','The legal weight is reached long before the deck is full.')],
 'Mats and timbers: 49 CFR 393.106.',
 [('How many mats fit on a truck?','Size and weight decide it. Send the dimensions and species and I work the count.'),
  ('Do you move used mats?','Yes. A count and a photo help, since used mats vary in size and weight.'),
  ('Do you move mats back after the job?','Yes. Give the job site, the yard and the count, and pickup is set around the loader.'),
  ('Who loads and unloads?','A forklift, loader or crane at each end, booked by you or your yard.')],
 [('Anything oversized that could take a permit','Any mat wider than 8\'6"'),('Pickup and delivery with dates, and the site access','Dates, and whether the job site road holds a loaded truck')])

page('equipment-rental',
 ['Out to the job and back.','Ramps, wells and hotshots.','What the rule says about machines.','Machine, jobsite, return date.','Rental yard questions, answered.'],
 [('rgn','Excavators drive on over the front.'),('step-deck','Lifts and loaders that climb ramps.'),('hotshot','Skid steers and attachments, fast.'),('heavy-haul','Machines past legal width or weight.')],
 [('49 CFR 393.130(a) and (c)','Four tiedowns on the big ones.','A wheeled or crawler machine of 10,000 lb or more is held by at least four.'),
  ('49 CFR 393.130(b)','Booms and buckets come down.','Attachments are lowered and secured, and an articulated machine is locked so it cannot steer.'),
  ('49 CFR 393.130(a)','Small machines have options.','Under 10,000 lb, a skid steer may be tied under this rule, the car rule (393.128) or the general rules.'),
  ('23 CFR 658.15','Wide buckets count.','Widest point over 8\'6" means permits.')],
 'Machines on wheels or crawlers: 49 CFR 393.130.',
 [('Can you book the return when you book the delivery?','Yes. Give both windows and one quote covers both legs.'),
  ('Can two machines ride on one truck?','Often, when weight and deck length allow.'),
  ('Is a hotshot enough for a skid steer?','For smaller models, often. Send the model number.'),
  ('Can parts come off to make it smaller?','A bucket, counterweight or guard often can, and that may change the trailer.'),
  ('Who meets the truck at the jobsite?','Your site contact. Their number goes on the load for the driver.')],
 [])

page('formwork-scaffold',
 ['Panels, frames and hardware.','Decks for forming gear.','Bundles, weight and width.','The gear list.','Pour dates and returns.'],
 [('flatbed','Nearly every formwork load.'),('step-deck','Tall baskets and stacks.'),('conestoga','Hardware that should stay dry.'),('hotshot','Missing parts before a pour.')],
 [(G,'Every bundle stack gets a strap.','Loose pieces are banded first. Total strap rating is half the load weight or higher.'),
  ('23 CFR 658.17','Steel forms add up.','Axle limits are usually reached before the deck runs out.')],
 'Forming and shoring gear: 49 CFR 393.106.',
 [('Do you move whole projects?','Yes. With the gear list and schedule, deliveries and returns are quoted together.'),
  ('How do you load panels?','Banded bundles on blocking, with guarded corners under each strap.'),
  ('Can you do returns?','Yes. Name the yard and the strip date.'),
  ('Who unloads?','The site forklift or tower crane, usually.')],
 [('Delivery site, gate hours and where the truck can stop','Where a truck can stop on site, and when the gate opens'),('Banded bundles strapped over each stack.','Panel bundles banded, then strapped down.'),('Over each stack, with edge guards at the corners.','A strap across every bundle stack, corners guarded.')])

page('guardrail-highway-products',
 ['Beams, posts, barrier and signs.','Decks for work zone freight.','Securement, overhang and width.','Piece lengths and zone hours.','Delivering into a work zone.'],
 [('flatbed','Most rail, posts and signs.'),('step-deck','Barrier and tall pieces.'),('hotshot','A shortfall the crew needs today.'),('heavy-haul','Very wide or heavy barrier.')],
 [(G,'Half the bundle weight, at least.','Tiedown ratings total no less than half the cargo weight, and longer bundles need more of them.'),
  ('49 CFR 393.87','Full-length beam may need flags.','Mark it if it reaches over 4 feet past the tail of the trailer or 4 inches past its side.'),
  ('State law. In Michigan, MCL 257.719','Overhead signs ride tall.','Height limits are set by each state, trailer included.')],
 'Rail and post bundles: 49 CFR 393.106 and 393.110.',
 [('Do you deliver to work zones?','Yes. Give the closure hours, the entry point and a name.'),
  ('Who unloads?','A forklift, a boom truck or the crew.'),
  ('Can you keep sign faces from getting scratched?','Sign panels travel between boards, with guards under any strap.')],
 [('Pickup and delivery with dates','Ship date and the night or day the crew sets it')])

page('hvac-rooftop-units',
 ['Rooftop units and chillers.','Deck height decides.','Cabinets that dent easily.','Model numbers and lift points.','Crane day questions.'],
 [('flatbed','Most units, side or crane loaded.'),('step-deck','Tall cabinets.'),('conestoga','Coils kept dry and unmarked.'),('rgn','Big chillers that need the well.')],
 [(G,'Straps over skids, not coils.','The rated total is half the unit weight or more, with guards where a strap meets sheet metal.'),
  ('State law. In Michigan, MCL 257.719','Cabinet plus deck plus curb.','Each state caps the loaded height. Measure the unit as it ships.'),
  ('23 CFR 658.17','Large chillers run heavy.','Past axle limits it takes more axles or a permit.')],
 'Skidded units: 49 CFR 393.106.',
 [('Do you move whole projects?','Yes. A unit schedule in roof-set order is all it takes to quote them together.'),
  ('Who unloads?','The contractor\'s crane or a forklift. Tell us the pick time.'),
  ('Why not a regular flatbed for tall units?','A step deck sits lower, so more routes clear without a height permit.'),
  ('Can you keep coils from getting dented?','Guards go where straps cross, and a conestoga keeps weather off.')],
 [('Pickup and delivery with dates, and the site access','The crane date and how the truck reaches the building')])

page('lumber',
 ['Bundles, tiers and dunnage.','Flatbed, curtain or hotshot.','Lumber has its own section.','Bundle counts and tarps.','Mill, yard and jobsite questions.'],
 [('flatbed','Most lumber, forklift loaded.'),('conestoga','No tarping at the dock.'),('hotshot','A beam package that cannot wait.'),('step-deck','Tall packs that need a lower deck.')],
 [('49 CFR 393.118','Tiers are held a set way.','Packaged lumber and plywood sit tight side by side, with stakes, blocking or tiedowns holding the upper tiers.'),
  ('49 CFR 393.104(f)(4)','Straps get corner guards.','Where a bundle edge would cut a strap, protection goes under it.'),
  ('49 CFR 393.106','Half the weight still applies.','A single tier of bundles follows the general strength and count rules.')],
 'Packaged lumber and board: 49 CFR 393.118.',
 [('Does lumber ride under tarps?','When it must stay dry. Tarps go on the quote, or ask for a conestoga.'),
  ('Who supplies the dunnage?','Sometimes the mill, sometimes the truck. It gets settled before the quote.'),
  ('Can one load make two drops?','Yes. List the stops in order.'),
  ('Can you deliver to a jobsite?','Yes. Describe the forklift, or the side unload, and the ground at the drop.'),
  ('Can a smaller truck do it?','A hotshot suits a short, light load that would leave a 48\' trailer mostly empty.')],
 [])

page('machinery',
 ['Presses, lathes and whole lines.','Low decks for tall machines.','Skids, wheels and finished surfaces.','Weight, balance and rigging.','Plant move questions.'],
 [('step-deck','Most machine tools.'),('conestoga','Painted and finished machines, covered.'),('rgn','The tallest and heaviest.'),('heavy-haul','Past legal size or weight.')],
 [(G,'A skidded press is strapped or chained down.','Rated tiedowns add to half its weight or more, placed with the center of gravity in mind.'),
  ('49 CFR 393.130','Drive-on machines differ.','From 10,000 lb up, wheeled or crawler equipment needs four tiedowns at minimum.'),
  ('49 CFR 393.104(f)(4)','Protect the finish.','Edge guards sit wherever a chain or strap would cut, and they spare paint and machined faces.')],
 'Skidded machines: 49 CFR 393.106. Wheeled: 393.130.',
 [('Do you supply riggers?','Rigging is booked separately, by you or a rigger you choose. The trailer is picked to suit their crane or forklift.'),
  ('Conestoga or tarps for a finished machine?','A conestoga skips the tarp. A machine too tall for it goes shrink-wrapped and tarped on a step deck.'),
  ('Can you move a whole line, in order?','Yes. Give the piece list and the set-up sequence on the new floor.'),
  ('Can parts come off to make it smaller?','Often. A removed column or cabinet can change the trailer.')],
 [])

page('modular-buildings',
 ['A building on the road.','Trailers for finished units.','','Unit sizes and set day.','Set day questions.'],
 [('step-deck','Most units, low for bridges.'),('rgn','Taller modules.'),('heavy-haul','Wide or heavy sections.'),('flatbed','Panels, stairs and ramps.')],
 [('23 CFR 658.15','',''),],
 'Units chained at the maker\'s points: 49 CFR 393.106 and 393.110. Over 8\'6" wide is a permit load, 23 CFR 658.15.',
 [('Can you move several units for one set?','Yes. Give the unit list and the set sequence.'),
  ('Who sets the unit?','Your crane at the site. Share its booked window.'),
  ('Do you move used and relocated units?','Yes. Photos and lift points first, since condition changes how it is chained and wrapped.'),
  ('Why a step deck and not a flatbed?','A flatbed deck sits higher and often pushes a module past the height a state allows without a permit.')],
 [('A modular unit on an RGN','A modular unit on a step deck'),('Permit and escort needs. We find them out with the carrier that hauls it','Travel hour limits your city or site sets for wide units')])

page('nursery-landscape',
 ['Trees, sod and stone.','Covered or open.','Live freight, ordinary rules.','Sizes, counts and who receives.','Growers ask.'],
 [('flatbed','Most nursery loads.'),('conestoga','Stock that must stay covered.'),('step-deck','Tall specimen trees.'),('hotshot','A small order due today.')],
 [(G,'Root balls are blocked and strapped.','Straps sit on the ball and trunk, rated in total for half the load weight at least.'),
  ('49 CFR 393.87','Leaning tops get flags.','Branches or trunks more than 4 feet off the back, or 4 inches off a side, are flagged.')],
 'Balled and potted stock: 49 CFR 393.106.',
 [('Can you keep trees from being damaged?','Branches stay free of straps, and a cover goes on if you ask.'),
  ('Is there a time limit on the truck?','Shorter is better, so the run is planned around your receiving window.'),
  ('Do you move sod?','Yes, palletized on a flatbed, for a set date.'),
  ('Who unloads?','A loader, a forklift or hand crew.')],
 [('Pickup and delivery with dates','Dig date and planting date')])

page('pipe-tube',
 ['Stakes, chocks and length.','Where long pipe goes.','Rolling, count and overhang.','Diameter, wall and length.','Coated, plastic and concrete pipe.'],
 [('flatbed','Most pipe, with stakes when loose.'),('stretch','Joints longer than a 53\' deck.'),('conestoga','Coated tube out of the weather.'),('step-deck','Large diameter that stacks tall.')],
 [('49 CFR 393.106(c)','Round stock is chocked.','Anything likely to roll needs chocks, wedges or a cradle that cannot work loose.'),
  ('49 CFR 393.110','Length adds tiedowns.','Two for a piece over 5\' up to 10\', then one more for each further 10\' or part of it.'),
  ('49 CFR 393.124','Concrete pipe is separate.','It has its own section for blocking and tiedowns on a flatbed or lowboy.'),
  ('49 CFR 393.87','Long joints past the tail.','Flags go on beyond 4 feet at the rear or 4 inches at the side. State law caps the total.')],
 'Loose pipe: stakes and chocks, 49 CFR 393.106.',
 [('Chains or straps on coated pipe?','Follow your spec. The truck is booked with matching gear and padding.'),
  ('How long can a piece be?','Send the longest. Beyond the deck it is overhang, a stretch trailer or a permit.'),
  ('Who supplies stakes and chocks?','Shipper or truck. It gets settled before the quote.'),
  ('Plastic pipe is light. How is it priced?','By the number of trucks it fills, not by weight.'),
  ('Does pipe need tarps?','Steel often ships open. Plastic and coated pipe may need cover.')],
 [('<b>Width and height</b>','<b>Chocks</b>'),('Pickup and delivery, with dates and windows','Loading hours at both ends')])

page('playground-site-furnishings',
 ['Crates, posts and canopies.','Flatbed, curtain or hotshot.','Crates, long posts, wide pieces.','Crate list and drop-off.','Schools, parks and installers.'],
 [('flatbed','Most crates and long parts.'),('conestoga','Fabric and finished parts, dry.'),('step-deck','Tall crates.'),('hotshot','A late part before install day.')],
 [(G,'Crates are strapped with guards.','Strap ratings together reach half the shipment weight or better.'),
  ('49 CFR 393.87','Long posts may need flags.','The line is over 4 feet behind the trailer, or over 4 inches beyond its edge.')],
 'Crated equipment: 49 CFR 393.106.',
 [('What if the site has no dock?','Options are a side unload, a liftgate truck or a rented forklift. The quote names one.'),
  ('Do you deliver to schools and parks?','Yes. Share gate hours and street limits.'),
  ('Can you keep fabric dry?','Ask for a conestoga or tarps.'),
  ('Do you move whole playgrounds?','Yes. Send the parts list and the install date.')],
 [('Drop-off address, any limits on the street, and the hours','Park or school address and when a truck may enter'),('Pickup and delivery with dates','Ship date and install date')])

page('precast',
 ['Barriers, vaults, panels and pipe.','The piece picks the deck.','Pipe, panels and permits.','Piece sizes and cranes.','Plant to site questions.'],
 [('flatbed','Barriers, vaults and pipe up to about 8\'6".'),('step-deck','Taller panels and culverts.'),('rgn','The tallest and heaviest.'),('heavy-haul','Past legal width or weight.')],
 [('49 CFR 393.124','Concrete pipe is blocked to stop rolling.','It has its own tiedown rule. Pipe bundled into one rigid unit follows the general rules instead.'),
  ('49 CFR 393.100 to 393.114','Panels and vaults ride on dunnage.','Their tiedowns rate at half the piece weight or more.'),
  ('23 CFR 658.15','A wide panel needs paper.','Over 102 inches, each state issues a permit and may require escorts.')],
 'Concrete pipe: 49 CFR 393.124. Panels and vaults: 393.106.',
 [('Which trailer does precast ride on?','A flatbed to about 8\'6" tall, a step deck to about 10\', an RGN or double drop above that.'),
  ('Can you deliver to a jobsite with no dock?','Yes. Say crane or forklift, and what the ground is like.'),
  ('Can you take barriers?','Yes. They are dense, so count them by weight.'),
  ('How is it secured on the truck?','On blocking, with chains or straps and edge protection suited to the piece.'),
  ('What if the crane is late?','Give the crane window and a site contact. Ask about waiting time before booking.')],
 [])

page('solar-racking',
 ['Piles, tubes and drives.','Decks for solar steel.','Weight, length and flags.','Counts and site hours.','Remote site questions.'],
 [('flatbed','Most piles and tubes.'),('conestoga','Drives and hardware, dry.'),('step-deck','Tall crated assemblies.'),('hotshot','One missing part, fast.')],
 [(G,'Bundles are tied by weight and length.','Half the bundle weight is the floor for rated strength.'),
  ('49 CFR 393.87','Torque tubes can hang out.','Tubes more than 4 feet beyond the rear get flags, as do any over 4 inches wide of the deck.'),
  ('23 CFR 658.17','Count piles by the pound.','Steel reaches axle limits early.')],
 'Banded steel: 49 CFR 393.106.',
 [('Can you move a whole site?','Yes. A delivery schedule and receiving hours cover all the trucks.'),
  ('Who unloads?','The contractor\'s telehandler or loader.'),
  ('What if the site is remote?','Describe the access road. It can change the trailer or the pickup time.'),
  ('Do you move panels?','Panels are van freight, which we do not quote here. Racking, tubes, piles and drives go open deck.')],
 [('Pickup and delivery with dates','Mill ship dates and the build sequence')])

page('steel-metals',
 ['Coil, plate, beam and bar.','Heavy steel, matched to a deck.','Coil rules and mill rules.','Coil weights and dock rules.','Coil and beam questions.'],
 [('flatbed','Most coil, plate and beam.'),('conestoga','Cold-rolled and coated coil.'),('step-deck','Tall fabrications.'),('heavy-haul','One oversize piece.')],
 [('49 CFR 393.120','The eye direction sets the coil rule.','At 5,000 lb or more, coils are secured by which way the eye faces, with cradles or chocks when it lies flat.'),
  (G,'Plate and beam go by weight.','Rated chain strength is half the load or better, plus a minimum count.'),
  ('Your mill or plant','Dock rules come on top.','Chains only, coil racks, mats or PPE. Send yours before the quote.')],
 'Coils: 49 CFR 393.120. Plate and beam: 393.106.',
 [('Can you haul coils on a conestoga?','Yes, if the coil fits under the cover and the trailer is rated for it.'),
  ('Do your carriers use coil racks?','Racks are booked with the truck when the load calls for them.'),
  ('How many coils fit on one load?','Weight decides, not deck space. Send coil weights.'),
  ('Eye to the sky or eye to the side: does it matter?','Yes. The rule and the hardware both change.'),
  ('Does steel ride covered?','Hot-rolled often rides bare. Cold-rolled and coated usually needs cover.'),
  ('Can you take plate and beams too?','Yes. Over-length beams go on a stretch, or overhang with flags where allowed.')],
 [])

page('tanks-vessels',
 ['Diameter decides.','Lower decks for round loads.','Saddles, width and height.','Drawings and nozzles.','Vessel permit questions.'],
 [('step-deck','Vessels that clear on the low deck.'),('double-drop','Taller vessels set in by crane.'),('heavy-haul','Over legal size or weight.'),('flatbed','Small tanks of legal size.')],
 [(G,'Saddles stop the roll.','Tiedowns at the saddles or lugs carry a rating of at least half the vessel weight.'),
  ('23 CFR 658.15','Most large tanks are permit loads.','Anything over 102 inches across needs each state\'s approval.'),
  ('State law. In Michigan, MCL 257.719','Add deck, saddle and diameter.','That sum has to clear the state limit, or the route is surveyed under a height permit.')],
 'Round vessels: saddles plus 49 CFR 393.106.',
 [('Who arranges escorts?','Escorts are set up with the hauling carrier when a permit requires them.'),
  ('What if the vessel stands too tall on the trailer?','A lower deck may solve it. Otherwise it needs a height permit and a cleared route.'),
  ('How much lead time do permit loads need?','Call when the drawing is done. States work at their own pace.'),
  ('Where do the chains go?','Saddles or lift lugs, never nozzles.')],
 [])

page('transformers-electrical',
 ['Transformers, switchgear and control houses.','Keeping bushings under the limit.','Lift points, weight and height.','Nameplate and tilt limit.','Heavy piece questions.'],
 [('step-deck','Most transformers and cabinets.'),('rgn','The heaviest and tallest.'),('heavy-haul','Past legal weight, with route surveys.'),('conestoga','Crated parts, kept dry.')],
 [(G,'Chains go where the maker marks.','Their combined rating is half the unit weight or higher.'),
  ('23 CFR 658.17','One heavy piece means a permit.','It cannot be split, so the axles and the route have to carry it.'),
  ('State law. In Michigan, MCL 257.719','Bushings count toward height.','Measure to the highest point as it ships.')],
 'Maker\'s tie-down points, under 49 CFR 393.106.',
 [('Do you move large power transformers?','Those take heavy haul and a surveyed route. Send the nameplate and drawing, and you get an honest yes or no.'),
  ('Who supplies riggers and cranes?','You or your rigger. The trailer is picked to suit their equipment.'),
  ('What about the tilt limit?','The maker sets it, and it goes to the carrier with the lift points.'),
  ('Can the bushings ship separately?','Often, and removing them lowers the load.'),
  ('Do you move switchgear and control houses?','Yes, on a step deck or RGN to hold the height down.')],
 [('Pickup and delivery dates, and any outage window','The outage window and the energize date'),('On the lower deck, chained at the base','In the well, chained at the base')])

page('truck-bodies-trailers',
 ['Bodies, plows and trailers as cargo.','What upfit freight rides on.','Wheels change the rule.','What it is and where it chains.','Upfitter questions.'],
 [('step-deck','Most bodies and plows.'),('rgn','Wheeled and tall pieces.'),('flatbed','Small bodies and parts.'),('heavy-haul','Very heavy or wide units.')],
 [('49 CFR 393.130','Heavy rolling units: four tiedowns.','Equipment on wheels or tracks of 10,000 lb or more is held by at least four.'),
  (G,'Loose bodies follow the general rules.','A dump body or plow is tied for half its weight or more, at the frame.'),
  ('23 CFR 658.15','Mirrors off, width down.','A body wider than 8\'6" travels on permits.')],
 'Bodies: 49 CFR 393.106. Rolling units over 10,000 lb: 393.130.',
 [('Do you move the whole truck?','Bodies, trailers and equipment ride open deck. Driving a truck away under its own power is a different service.'),
  ('How do you chain a dump body?','At the frame or maker\'s points, with the hoist blocked.'),
  ('Who loads it?','The upfitter\'s forklift, crane or ramps.'),
  ('Why an RGN for a trailer?','A trailer is tall. The well keeps it low, and it loads over the front.')],
 [('Permit and escort needs. We find them out with the carrier that hauls it','Anything that folds, drops or bolts off for the trip'),('Pickup and delivery with dates, and the loading gear','The build slot it has to meet')])

page('utility-poles-towers',
 ['Long poles and tower steel.','Length, weight and deck.','Tiedown count and overhang.','Longest piece first.','Line project questions.'],
 [('flatbed','Most poles and crossarms.'),('step-deck','Heavy poles and tower bundles.'),('stretch','Poles far longer than the deck.'),('heavy-haul','Very long or wide pieces.')],
 [(G,'One more chain every ten feet.','A long stack adds tiedowns with length, and their rating reaches half its weight.'),
  ('49 CFR 393.87','Butts past the trailer are flagged.','That applies over 4 feet at the back, or 4 inches off either side.'),
  ('49 CFR 393.104(f)(4)','Guards under the chains.','They spare wood and coating where a chain bites.')],
 'Pole stacks: 49 CFR 393.106 and 393.110.',
 [('Who handles the flags and the overhang rules?','The carrier flags the load. You hear up front if a state on the route wants a permit for length.'),
  ('Can you move poles longer than the trailer?','Often, within state overhang limits.'),
  ('Do you move steel and concrete poles?','Yes. Their weight can push them to a step deck or RGN.'),
  ('How do you keep poles from rolling?','Level layers, chained over the stack.'),
  ('Can you move tower sections?','Yes. Wide bundles can need width permits.')],
 [('<dd>Flatbed, stretch, RGN</dd>','<dd>Flatbed, step deck, stretch, RGN</dd>'),('Pickup and delivery with dates, and the site access','Set dates, and the yard or right-of-way where they drop'),('Whether it is one load or several moving in order','How many trucks the line section needs')])

page('wind-energy',
 ['Towers, nacelles, hubs and blades.','Carrying it low.','Saddles, escorts and clearances.','Dimensions and crane window.','Project questions.'],
 [('rgn','Tower sections and nacelles.'),('step-deck','Hubs, drive parts and cabinets.'),('heavy-haul','Very long or wide parts.'),('flatbed','Anchor bolt cages and foundation steel.')],
 [(G,'Round sections sit in saddles.','Straps cross at each saddle with padding, rated together for half the weight or more.'),
  ('23 CFR 658.15','Base sections run very wide.','Permits and escorts are planned state by state.'),
  ('State law. In Michigan, MCL 257.719','Every bridge gets checked.','A tall nacelle must clear the lowest structure on the route.')],
 'Saddled sections: 49 CFR 393.106.',
 [('Do you move blades?','Blades need a specialized trailer and a surveyed route. Send length and endpoints first.'),
  ('Who loads and unloads?','The project\'s crane at each end.'),
  ('Can you move a whole set, in order?','Yes. Give the component list and the erection sequence.'),
  ('Why not a flatbed for a tower section?','Its deck is too high for something that wide at the base. An RGN carries it low.')],
 [('A tower section on a flatbed','A tower section on a multi-axle trailer'),('It sits low in the well to clear bridges.','It has to ride low to clear bridges.'),('Permit and escort needs. We find them out with the carrier that hauls it','Turbine maker\'s transport drawing, if you have it')])

# ---------- industry pages ----------
PT=re.compile(r'<div class="pt">(?:<p class="icite">(.*?)</p>)?<h3>(.*?)</h3><p>(.*?)</p></div>',re.S)
LI=re.compile(r'<li><b>(.*?)</b><span>(.*?)</span></li>',re.S)
notes=collections.Counter(s for f in IND for _,s in LI.findall(old(f)))
MISS=[]
def section(t,sid):
    m=re.search(r'<section [^>]*id="%s">.*?</section>\n'%re.escape(sid),t,re.S);assert m,sid;return m
def linkify(t):
    """Cited federal sections become eCFR links, outside links, scripts, forms and drawings."""
    a,b=t.index('<main'),t.index('</main>')
    def cites(x):
        def one(m):
            title=m[1];first=True;out=m[0]
            def num(n):
                label=('%s CFR '%title if n.start()==len('%s CFR '%title) else '')+n[0]
                return n[0]
            u=lambda s:'https://www.ecfr.gov/current/title-%s/section-%s'%(title,s)
            parts=re.split(r'(\d{3}\.\d+(?:\([a-z0-9]\))*)',m[0])
            out='<a href="%s" rel="noopener">%s%s</a>'%(u(parts[1].split('(')[0]),parts[0],parts[1])
            for i in range(2,len(parts)-1,2):
                out+=parts[i]+'<a href="%s" rel="noopener">%s</a>'%(u(parts[i+1].split('(')[0]),parts[i+1])
            return out+parts[-1]
        sec=r'\d{3}\.\d+(?:\([a-z0-9]\))*'
        return re.sub(r'\b(\d\d) CFR %s(?:(?: and | to |, )%s)*'%(sec,sec),one,x)
    out=''
    for i,chunk in enumerate(re.split(r'(<(?:a|script|form|svg)\b.*?</(?:a|script|form|svg)>|<[^>]+>)',t[a:b],flags=re.S)):
        out+=chunk if i%2 else cites(chunk)
    return t[:a]+out+t[b:]

def strip(slug,d):
    cards=''
    for k,why in d['cards']:
        name,href,deck,fits,dn,crop=TR[k]
        rows=(('Deck',deck),('Fits',fits)) if deck else (('Moves on','state permits'),('Escorts','at larger sizes'))
        cards+=('<li><div class="dr">%s</div><div class="sc"><h3><a href="%s">%s</a></h3><p>%s</p><dl>%s</dl></div></li>'
          %(drawing(dn,crop),href,name,why,''.join('<div><dt>%s</dt><dd>%s</dd></div>'%r for r in rows)))
    return cards

def head(sec,h,label=None):
    if label is not None: sec=sec.replace('<div class="label">%s</div>'%label,'')
    return re.sub(r'<h2 class="big">.*?</h2>','<h2 class="big">%s</h2>'%h,sec,count=1,flags=re.S)

def industry(f,n):
    slug=f[:-13];p=slug+'-freight';t=old(f);d=P[slug];H=d['h']
    v=re.search(r'assets/look\.css\?v=(\d+)',now[f])[1];t=re.sub(r'(assets/look\.css\?v=)\d+',r'\g<1>'+v,t)
    S={k:section(t,p+'-'+k)[0] for k in ('load','what-moves','rules','what-we-ask','questions')}
    start=section(t,p+'-load').start();end=section(t,p+'-questions').end()
    # load board: drop the notes every page had
    def lbk(m):
        items=[x for x in LI.finditer(m[2]) if notes[x[2]]<3]
        return '<ol class="k%d">%s</ol>'%(max(3,len(items)),''.join(x[0] for x in items))
    load=re.sub(r'<ol class="k(\d)">(.*?)</ol>',lbk,S['load'],count=1,flags=re.S)
    # what moves: the table stays, the trailer list becomes the spec strip
    sec=S['what-moves']
    a=sec.index('<h3 class="ish">The trailers, and why</h3>');b=sec.index('</p>',sec.index('<p class="fine caveat">',a))+4
    guides=re.search(r'<div class="iguides">.*?</div>',S['rules'],re.S)[0]
    guides=guides.replace('>The cargo securement guide</a>','>Securement guide</a>').replace('>The oversize and overweight permits guide</a>','>Permits guide</a>')
    moves=head((sec[:a].rstrip()+sec[b:]).replace('What it is','Freight').replace('How it usually ships','How it ships'),H[0],'What moves')
    thin=slug=='modular-buildings'
    strip_=('<section class="sstrip" id="%s-trailers">\n  <div class="pad"><div class="in">\n    <div class="label">Trailer and size</div>\n'
        '    <h2 class="big">%s</h2>\n    <ul class="scards">%s</ul>\n    %s\n    <p class="ssec"><b>Securement</b> %s</p>\n%s  </div></div>\n</section>\n'
        )%(p,H[1],strip(slug,d),TFIG,d['sec'],'    %s\n'%guides if thin else '')
    rules=''
    if not thin:
        cards=''.join('<div class="pt"><p class="icite">%s</p><h3>%s</h3><p>%s</p></div>'%x for x in d['rules'])
        rules=head(S['rules'],H[2],'Securement and permits')
        rules=re.sub(r'\s*<p class="lead">.*?</p>','',rules,count=1,flags=re.S)
        rules=re.sub(r'<div class="pts irules">.*?(?=\s*<div class="iguides">)','<div class="pts irules">%s</div>'%cards,rules,count=1,flags=re.S)
        rules=re.sub(r'<div class="iguides">.*?</div>',lambda m:guides,rules,flags=re.S)
        a=rules.index('<h3 class="ish" id="%s-sources">'%p);b=rules.index('</p>',rules.index('<p class="fine caveat">',a))+4
        rules=rules[:a].rstrip()+rules[b:]
    # what we ask: beside the second photograph, sides alternating from page to page
    ul=re.search(r'<ul class="hexl iask">.*?</ul>',S['what-we-ask'],re.S)[0]
    body='    <div class="label">Before we quote</div>\n    <h2 class="big">%s</h2>\n    %s\n'%(H[3],ul)
    if os.path.exists('assets/img/s-%s-1500.jpg'%slug):
        ask=('<section class="ps%s" id="%s-what-we-ask">\n  <figure><img src="assets/img/s-%s-1500.jpg" srcset="assets/img/s-%s-900.jpg 900w, assets/img/s-%s-1500.jpg 1500w" sizes="(max-width:1100px) 100vw, 56vw" width="1500" height="1000" alt="%s" loading="lazy" decoding="async"></figure>\n'
             '  <div class="pstx">\n%s  </div>\n</section>\n')%(' flip' if n%4 in (1,2) else '',p,slug,slug,slug,ALT[slug],body)
    else:
        ask='<section class="ps np" id="%s-what-we-ask">\n  <div class="pad"><div class="in"><div class="pstx">\n%s  </div></div></div>\n</section>\n'%(p,body)
    # questions, in the page and in its FAQ data
    qs=S['questions']
    qs=head(qs,H[4],'Questions')
    qs=re.sub(r'<div class="pts p3">.*?(?=\s*<a class="more")',lambda m:'<div class="pts p3">\n'+''.join('      <div class="pt"><h3>%s</h3><p>%s</p></div>\n'%q for q in d['q'])+'      </div>',qs,count=1,flags=re.S)
    qs=re.sub(r'\s*<a class="more" href="industries.html">All [^<]*industries</a>','',qs)
    photo=os.path.exists('assets/img/s-%s-1500.jpg'%slug)
    if thin: order=[load,moves,strip_,ask,qs]
    elif photo and n%2: order=[load,ask,moves,strip_,rules,qs]
    else: order=[load,moves,ask,strip_,rules,qs]
    t=t[:start]+'\n'.join(order)+t[end:]
    for x,y in d['fix']:
        if x not in t: MISS.append((slug,x))
        t=t.replace(x,y)
    def ld(m):
        j=json.loads(m[2])
        if j.get('@type')!='FAQPage': return m[0]
        j['mainEntity']=[{'@type':'Question','name':q,'acceptedAnswer':{'@type':'Answer','text':a}} for q,a in d['q']]
        return m[1]+json.dumps(j,ensure_ascii=False)+m[3]
    t=re.sub(r'(<script type="application/ld\+json"[^>]*>)(.*?)(</script>)',ld,t,flags=re.S)
    open(f,'w',encoding='utf-8').write(linkify(t))

# ---------- trailer pages ----------
LOAD={
'flatbed':('A flatbed, loaded','Structural steel chained down on an open deck.','Structural steel chained to a flatbed trailer',
    [('Deck','48\' or 53\', about 5\' high'),('Freight up to','about 8\'6" tall, 48,000 lb'),('Securement','Tiedown strength of at least half the cargo weight, 49 CFR 393.106(d)')]),
'step-deck':('A step deck, loaded','Two travel trailers on a step deck. The neck rides high over the tractor, the main deck sits low behind it.','Two travel trailers loaded on a step deck behind a tractor',
    [('Lower deck','about 3\'6" off the road'),('Freight up to','about 10\' tall on the lower deck, 48,000 lb')]),
'hotshot':('A hotshot, loaded','A gooseneck flatbed, loaded behind a heavy pickup.','A pickup and gooseneck trailer loaded with logs',
    [('Deck','about 30\' to 40\', about 3\'6" high'),('Freight up to','about 10\' tall, about 8,000 lb with no CDL')]),
'rgn':('A lowbed, loaded','An excavator riding low behind the gooseneck.','An excavator on a lowbed gooseneck trailer crossing an intersection',
    [('Well','about 29\' long, about 2\' off the road'),('Freight up to','about 11\'6" tall, 36,000 to 40,000 lb')]),
'conestoga':None,
}
def trailer(slug):
    f=slug+'-freight.html';t=old(f);p=slug+'-freight'
    v=re.search(r'assets/look\.css\?v=(\d+)',now[f])[1];t=re.sub(r'(assets/look\.css\?v=)\d+',r'\g<1>'+v,t)
    # the five-trailer table lives on the equipment page; this page keeps the chooser and links to it
    m=section(t,p+'-fit');sec=m[0]
    sec=re.sub(r'\s*<table class="tsp".*?</table>','',sec,flags=re.S)
    sec=re.sub(r'\s*<p class="htn">.*?</p>','',sec,flags=re.S)
    sec=re.sub(r'(<div class="which">.*?</div>)',r'\1\n    <a class="more" href="equipment.html#which-trailer">All the trailers, side by side</a>',sec,count=1,flags=re.S)
    t=t[:m.start()]+sec+t[m.end():]
    # the example load gets the trailer drawn beside its notes
    name={'flatbed':'flatbed','step-deck':'step-deck','conestoga':'conestoga','hotshot':'hotshot','rgn':'rgn'}[slug]
    t=t.replace('<div class="exl">','<div class="exl">\n      <div class="exdraw">%s</div>'%drawing(TR[name][4],TR[name][5]),1)
    # where the numbers come from: closed until asked for, under the questions
    m=section(t,p+'-sources');src=m[0];t=t[:m.start()]+t[m.end():]
    table=re.search(r'<table class="srct">.*?</table>',src,re.S)[0]
    more=re.search(r'<p class="fine caveat">.*?</a>',src,re.S)[0]
    block='<details class="nums"><summary>Where the numbers come from</summary>\n    %s\n    %s\n    </details>\n    '%(table,more)
    m=section(t,p+'-questions');q=m[0].replace('<div class="mores">',block+'<div class="mores">',1);t=t[:m.start()]+q+t[m.end():]
    if LOAD[slug]:
        h,line,alt,spec=LOAD[slug]
        ps=('<section class="ps" id="%s-loaded">\n  <figure><img src="assets/img/s-%s-1500.jpg" srcset="assets/img/s-%s-900.jpg 900w, assets/img/s-%s-1500.jpg 1500w" sizes="(max-width:1100px) 100vw, 56vw" width="1500" height="1000" alt="%s" loading="lazy" decoding="async"></figure>\n'
            '  <div class="pstx">\n    <div class="label">The trailer</div>\n    <h2 class="big">%s.</h2>\n    <p class="lead">%s</p>\n    <dl>%s</dl>\n  </div>\n</section>\n'
            )%(p,slug,slug,slug,alt,h,line,''.join('<div><dt>%s</dt><dd>%s</dd></div>'%x for x in spec))
        if slug in ('flatbed','rgn'):
            m=section(t,p+'-fit');t=t[:m.start()]+ps+'\n'+t[m.start():]
        else:
            m=section(t,p+'-load');t=t[:m.end()]+'\n'+ps+t[m.end():]
    if slug=='flatbed':
        t=t.replace('gets edge protection (49 CFR 393.104).','gets edge protection (49 CFR 393.104). A load reaching more than 4 feet past the rear, or more than 4 inches past a side, is flagged (49 CFR 393.87).')
    if slug=='hotshot':
        t=t.replace('The same federal tiedown rules as a full-size flatbed (49 CFR 393.100 to 393.136).','The same federal tiedown rules as a full-size flatbed (49 CFR 393.100 to 393.136), and flags past 4 feet at the rear or 4 inches at a side (393.87).')
        t=t.replace('about 8,000 to 10,000 lb','about 8,000 lb').replace('8,000 to 10,000 lb','about 8,000 lb').replace('about about','about')
    open(f,'w',encoding='utf-8').write(linkify(t))

for n,f in enumerate(IND): industry(f,n)
for s in LOAD: trailer(s)
if MISS: raise SystemExit("fix text not found: %r"%MISS)
