// The words of the 27 sections under the map on Home. tools/make-front-guide.js puts them into assets/front-guide.json, with the lanes, and the first one into index.html.
//   rows     [freight, usual trailer, what decides it]. A size or a weight stands here only if the freight library gives it (Practice, its file 03) or the industry's own page names its source.
//   change   when the usual trailer changes        load, secure, cover, permit, send   what decides the load, and what we need for a right rate
//   {49 CFR 393.120} becomes a link to that section of the federal rules
//   into     the places an official source names for this freight, so industries that share a federal group do not share a map. who: finishes "a lane into each of ...". out: true = lanes that leave them.
//            st: states. cities: rows of the city list, by area id. groups: only for these federal groups (all of the industry's if left out)
//            Read through a page reader on Dec 26, 2026. The figures behind each choice are in tools/FREIGHT-MAP.md. No entry = the whole federal group.
'use strict';
const BLS = c => ({ by: 'Bureau of Labor Statistics, May 2023', url: 'https://www.bls.gov/oes/2023/may/oes' + c + '.htm' });
module.exports = {
  'steel-metals': {
    rows: [
      ['Hot-rolled coil', 'Flatbed with coil racks', '5,000 to 45,000 lb each, so one to three fill the weight'],
      ['Cold-rolled, galvanized and painted coil', 'Conestoga, or tarped flatbed', 'Water stains the finish, so it rides covered'],
      ['Plate and sheet', 'Flatbed', 'Plate runs 4 to 10 ft wide. Over 8\u20326\u2033 is a permit load'],
      ['Beams, channel and angle', 'Flatbed or stretch', 'Usually 20 to 65 ft long. The longest piece sets the deck'],
      ['Rebar and bar', 'Flatbed', 'Bundles of 2,000 to 5,000 lb, 20 to 60 ft long'],
      ['Fabricated steel', 'Step deck or flatbed', 'Height, and where the crane can pick it']
    ],
    change: 'Beams longer than the deck go to a stretch trailer. A fabrication over about 8\u20322\u2033 tall drops to a step deck.',
    load: 'Overhead crane, C-hook or magnet at the mill. Forklift from the side at most service centers.',
    secure: 'From 5,000 lb up, a coil is tied down by the way its eye faces, and one lying on its side needs timbers or chocks under it. {49 CFR 393.120}',
    cover: 'Beams, plate and hot-rolled often ride open. Mills usually name the tarp for cold-rolled and coated coil.',
    permit: 'A load that splits, such as three coils, goes on two trucks before it goes on an overweight permit. {23 CFR 658.5}',
    send: 'Weight, width and outside diameter of each coil and which way the eye faces, or the piece list with the longest length. Tarps or no tarps, and any mill rule on racks, chains or mats.'
  },
  'building-materials': {
    rows: [
      ['Shingles and roofing', 'Flatbed, tarped', 'Pallets of about 3,500 to 4,000 lb. Weight fills first'],
      ['Drywall and sheathing', 'Flatbed, tarped, or conestoga', 'Must stay dry. Boards run 8 to 16 ft'],
      ['Roof and floor trusses', 'Flatbed or step deck', '20 to 60 ft long and 4 to 12 ft tall'],
      ['Siding, trim and windows', 'Conestoga', 'Light and easy to crease or crack'],
      ['Stone and slabs', 'Flatbed or step deck', 'Slabs stand on A-frames']
    ],
    change: 'Tall truss stacks move to a step deck. A site short a few pallets can take a hotshot.',
    load: 'Yard forklift at pickup. At a house or a jobsite there may be no forklift, so a truck that carries its own is booked from the start.',
    secure: 'Drywall and plywood follow the lumber rule: units tight together, and the upper tier tied down in its own right. {49 CFR 393.118}',
    cover: 'Lumber tarps over drywall, sheathing and trusses. Shingles stay wrapped and one pallet high.',
    permit: 'Pallets rarely need one. A truss stack wider than 8\u20326\u2033 does, in every state it crosses. {23 CFR 658.15}',
    send: 'Pallets or units and the weight of each. For trusses, the span, stack height and stack width. Whether the drop has a forklift, and the hours the crew is there.',
    into: { st: ['TX', 'FL', 'CA', 'NC'], who: 'the four states that approved the most new homes', by: 'Census Bureau, 2025', url: 'https://www.census.gov/construction/bps/pdf/state_chart.pdf' }
  },
  'lumber': {
    rows: [
      ['Framing lumber', 'Flatbed, tarped', 'Packages of 2,000 to 5,000 lb, 8 to 24 ft long'],
      ['Plywood and OSB', 'Flatbed, tarped, or conestoga', '4 by 8 ft units, 3 to 4 ft high. Edges swell when wet'],
      ['LVL, glulam and joists', 'Conestoga or flatbed', 'Mill wrap is not a tarp. Some orders need both'],
      ['Timbers', 'Flatbed', 'Long and heavy, set on bunks'],
      ['Treated lumber and posts', 'Flatbed', 'Can ride open. Wet wood weighs more']
    ],
    change: 'A receiver who does not want tarps handled on site gets a conestoga. One beam package can ride a hotshot.',
    load: 'Side forklift at the mill, with spacers between tiers so the forks get back in at the yard.',
    secure: 'Two tiers or more need stakes, blocking or straps on the upper tiers. Spacers are at least as wide as they are tall. {49 CFR 393.118}',
    cover: 'Dry framing lumber and panels almost always ride under lumber tarps, with a 6 or 8 ft drop.',
    permit: 'Two packages side by side stay inside 8\u20326\u2033, so ordinary lumber moves without one.',
    send: 'Species, sizes and package count, green or kiln-dried, and the scale weight. Tarps or mill wrap, who supplies the dunnage, and every stop in order.'
  },
  'containers-storage-units': {
    rows: [
      ['20 ft container', 'Step deck or flatbed', 'About 5,000 lb empty, 8\u20326\u2033 tall'],
      ['40 ft high cube', 'Container chassis or stretch RGN', 'About 8,700 lb empty, 9\u20326\u2033 tall'],
      ['Storage units', 'Flatbed or step deck', 'How it comes off: tilt bed, forklift or crane'],
      ['Site offices', 'Step deck', 'Often wider than 8\u20326\u2033'],
      ['Tank containers and flat racks', 'Step deck or RGN', 'Loaded weight, on the corners only']
    ],
    change: 'Height decides it. A 9\u20326\u2033 box is too tall for a flatbed under a 13\u20326\u2033 limit, and a 40 ft one is longer than the lower deck of most step decks, so it gets measured.',
    load: 'Crane or container handler at the yard. The set-down spot has to hold the box and whatever lifts it.',
    secure: 'A loaded container on an open deck is held at all four bottom corners, or by crossed chains from the top ones. {49 CFR 393.126}',
    cover: 'The box is its own cover. Doors are shut, sealed and faced the way the receiver wants them.',
    permit: 'A site office past 8\u20326\u2033 wide needs one. {23 CFR 658.15} A box over the state height limit needs one too.',
    send: 'Length, height and door type, empty or loaded, and the loaded weight. The condition of the corner castings, and the ground where it gets set.',
    into: { out: true, groups: ['boats'], st: ['CA', 'NY', 'NJ', 'GA', 'TX'], who: 'the five states with the busiest container ports', by: 'Bureau of Transportation Statistics, 2023', url: 'https://www.bts.gov/sites/bts.dot.gov/files/2026-01/BTS_Port-Performance-2026_Annual-Report_Final%2011326.pdf' }
  },
  'machinery': {
    rows: [
      ['Lathes, mills and CNC machines', 'Step deck or conestoga', 'Finished surfaces that cannot get wet'],
      ['Presses', 'Step deck or RGN', 'Tall and top-heavy. Often shipped in pieces'],
      ['Injection molding machines', 'Step deck or flatbed', 'Long, on skids. Clamp and injection ends can split'],
      ['Crated parts and controls', 'Conestoga or flatbed', 'Dry, upright and off the edge of the deck'],
      ['One oversize piece', 'Heavy haul', 'Axles, permits and route before a date']
    ],
    change: 'Up to about 8 ft tall it can ride a conestoga. To about 9 ft 10 in it takes a step deck. Above that it goes in an RGN well.',
    load: 'A rigger with a crane, a forklift or skates at both ends. Riggers are booked by you, and the truck is timed to them.',
    secure: 'Chains hold the base to all four sides, set around the center of gravity. Their rating is at least half the machine\u2019s weight. {49 CFR 393.106}',
    cover: 'Shrink-wrap and a machinery tarp on a step deck, or a conestoga with neither.',
    permit: 'A machine that cannot be split can get an overweight permit. Taking off a column or a cabinet may avoid it.',
    send: 'Make, model and weight, or a drawing with the center of gravity and lift points. Skidded, crated or bare, the value, and who rigs it at each end.'
  },
  'pipe-tube': {
    rows: [
      ['Steel line pipe and casing', 'Flatbed or stretch', '20 to 60 ft joints, up to 48 in across'],
      ['Structural and mechanical tube', 'Flatbed', 'Banded bundles, at legal weight well before the deck is full'],
      ['Coated and polished pipe', 'Conestoga, or padded flatbed', 'Straps over pads, no chain on the coating'],
      ['PVC and HDPE pipe', 'Flatbed or step deck', '20 to 50 ft lengths. It fills the deck long before the weight'],
      ['Ductile iron pipe', 'Flatbed', 'Heavy, with bells that chip']
    ],
    change: 'A joint past the deck by more than the state allows takes a stretch trailer. Large plastic pipe goes lower, on a step deck, to stack another row.',
    load: 'Pipe forks from the side, or a crane with a spreader. Hooks in the ends mark the bevel, so say if they are not allowed.',
    secure: 'Round stock needs chocks, wedges or a cradle that cannot work loose, besides the straps over the top. {49 CFR 393.106}',
    cover: 'Line pipe rides open with its end caps on. Coated steel, conduit and plastic may ask for a tarp.',
    permit: 'Warning flags beyond 4 ft past the rear. Past a state\u2019s own overhang limit it is a length permit. {49 CFR 393.87}',
    send: 'A pipe tally: outside diameter, wall, joint length and count. Bundled or loose, coated or bare, straps or chains, and who supplies stakes and bunks.',
    into: Object.assign({ st: ['TX', 'FL', 'NC', 'GA', 'CA'], who: 'the five states where the most pipelayers work' }, BLS('472151'))
  },
  'precast': {
    rows: [
      ['Wall panels', 'Step deck or RGN, on A-frames', '8 to 12 ft across. Standing up keeps them legal width'],
      ['Beams and columns', 'RGN or heavy haul', '20 to over 100 ft long, in one piece'],
      ['Vaults and manholes', 'Flatbed or step deck', 'Small and very heavy. A few fill the weight'],
      ['Barrier', 'Flatbed', 'Counted by weight, not by deck space'],
      ['Box culverts and pipe', 'Flatbed or step deck', 'Pipe from 12 to 120 in across, in 8 ft lengths']
    ],
    change: 'Panels too tall for a step deck go in an RGN. A piece too heavy for five axles goes on more axles, as heavy haul.',
    load: 'A crane at the plant and another at the site. The site crane sets how many trucks a day can come.',
    secure: 'Concrete pipe has a rule of its own, with blocking by diameter. {49 CFR 393.124} Everything else is blocked and chained to half its weight.',
    cover: 'None. Edges and corners get wood or rubber where a chain crosses.',
    permit: 'Common here: wide panels, long beams and any single piece that puts the truck over 80,000 lb. {23 CFR 658.17}',
    send: 'A piece list with weights and the shop drawing for the largest. The setting order, the crane window, and where a loaded truck can wait.'
  },
  'agricultural-equipment': {
    rows: [
      ['Tractors', 'RGN or step deck', '8 to 14 ft wide with dual wheels on'],
      ['Combines', 'RGN or heavy haul', '30,000 to 50,000 lb and 12 to 14 ft wide'],
      ['Headers', 'Flatbed or step deck', 'Travel apart from the combine, on the deck or their own cart'],
      ['Sprayers', 'RGN or step deck', 'Tall frame, booms folded and pinned'],
      ['Planters, drills and tillage', 'Step deck or flatbed', 'Folded width, not working width']
    ],
    change: 'A compact tractor fits a hotshot or a flatbed. A combine is usually too tall for a step deck, so it takes the RGN well.',
    load: 'Running machines drive on over the front of an RGN or up ramps. Dead ones need a winch or a loader, and a different booking.',
    secure: 'At 10,000 lb and up, four tiedowns at least, on the frame and not the tires. {49 CFR 393.130}',
    cover: 'Rides open. Loose panels, cab doors and monitors are latched or taken off.',
    permit: 'Width is the usual reason. Taking off duals or the header can bring a machine under an escort limit.',
    send: 'Make, model and year, the width as it sits today, and what comes off. Whether it runs and steers, and the day the field or the dealer needs it.',
    into: Object.assign({ st: ['CA', 'TX', 'IA', 'KS', 'MN'], who: 'the five states where the most farm equipment mechanics work' }, BLS('493041'))
  },
  'transformers-electrical': {
    rows: [
      ['Pad-mount transformers', 'Flatbed or step deck', 'Small footprint, high weight'],
      ['Power transformers', 'Heavy haul', 'One piece on many axles, over a surveyed route'],
      ['Switchgear', 'Conestoga or covered step deck', 'Stays upright and dry, split at the shipping breaks'],
      ['Generators', 'Step deck or RGN', 'Enclosure and base tank add height'],
      ['Substation steel', 'Flatbed', 'Bundles in sets, bolts and plates with them']
    ],
    change: 'Taking the bushings and radiators off can bring a transformer from an RGN down to a step deck.',
    load: 'Crane on the maker\u2019s lift lugs only. The pad, the crane and the outage all have to be ready on the same day.',
    secure: 'Chains go to the base or the marked points, never to bushings, fins or cabinet doors. The tilt limit goes to the carrier with the load.',
    cover: 'Oil-filled units ride open. Switchgear, breakers and bushings in crates stay dry.',
    permit: 'One transformer cannot be split, so an overweight permit is possible in each state. Large units also need the bridges checked. {23 CFR 658.17}',
    send: 'The nameplate, the shipping weight, and whether oil is in it. Height to the top of the bushings, the outline drawing, and any impact recorder.'
  },
  'tanks-vessels': {
    rows: [
      ['Storage tanks', 'Step deck or flatbed', 'Diameter. Wide long before it is heavy'],
      ['Pressure vessels', 'RGN or double drop', 'Thick wall, heavy for its length'],
      ['Heat exchangers', 'Step deck or RGN', 'Flanges and nozzles stand proud of the shell'],
      ['Columns and towers', 'Heavy haul or stretch', 'Length and overhang'],
      ['Silos and hoppers', 'Heavy haul', 'Very wide and light, so the route comes first'],
      ['Skids and process modules', 'Step deck or RGN', 'Square, tall and top-heavy']
    ],
    change: 'Add the deck, the saddle and the diameter. Over 13\u20326\u2033 on a step deck, the tank moves down into a double drop or RGN well.',
    load: 'Crane with slings on the lugs. A light tank catches wind, so the pick can wait on the weather.',
    secure: 'The shell sits in saddles and the chains hold the saddles or the lugs. A nozzle is never a tie point.',
    cover: 'Painted steel rides open. Openings are blanked off, and stainless may ask for a wrap.',
    permit: 'Anything over 8\u20326\u2033 across is a wide load. The largest ones also need escorts and a height survey. {23 CFR 658.15}',
    send: 'Diameter, length, height on its saddles and empty weight, with the drawing. Which way the nozzles point, and that it ships empty and clean.',
    into: { st: ['TX', 'LA', 'CA', 'IL', 'WA'], who: 'the five states with the most oil refining capacity', by: 'Energy Information Administration, January 2026', url: 'https://www.eia.gov/petroleum/refinerycapacity/table1.pdf' }
  },
  'equipment-rental': {
    rows: [
      ['Skid steers and mini excavators', 'Hotshot or step deck', 'Skid steers weigh 6,000 to 10,000 lb'],
      ['Excavators', 'RGN', '20 to 80 tons. Boom height once it is folded'],
      ['Dozers', 'RGN or heavy haul', '20 to 100 tons, wide at the blade'],
      ['Wheel loaders and telehandlers', 'Step deck or RGN', 'Cab height, and a bucket wider than the tires'],
      ['Scissor and boom lifts', 'Step deck or flatbed', 'Stowed height. Several to a truck'],
      ['Generators and light towers', 'Hotshot or flatbed', 'Towable units, loaded nose to tail']
    ],
    change: 'It goes by operating weight. To about 8,000 lb a hotshot will do, and past what an RGN carries legally it is a multi-axle move.',
    load: 'It drives on: over the front of an RGN, or up ramps to a step deck. The operator who has the key has to be there.',
    secure: 'Buckets, booms and blades come all the way down, and a machine that bends in the middle is locked straight. {49 CFR 393.130}',
    cover: 'None. The exhaust stack is capped so road wind does not spin the turbo.',
    permit: 'Width at the blade or the tracks. Taking off a bucket or a counterweight can save a permit or an escort.',
    send: 'Make, model and attachments. Site address, gate hours and who has the key. The off-rent date too, so out and back go on one quote.',
    into: Object.assign({ st: ['TX', 'CA', 'FL', 'PA', 'NC'], who: 'the five states where the most construction equipment operators work' }, BLS('472073'))
  },
  'truck-bodies-trailers': {
    rows: [
      ['Dump bodies and hoists', 'Flatbed or step deck', 'Empty steel boxes: wide, and light for the space'],
      ['Service and flatbed bodies', 'Flatbed or step deck', 'Boxes and lights that stick out past the frame'],
      ['Snow plows and spreaders', 'Flatbed', 'Dense. A few to a truck, before the first storm'],
      ['Trailers', 'RGN or step deck', 'Tall on its own wheels. Some nest or stack'],
      ['Truck cranes and liftgates', 'Step deck or RGN', 'Arm stowed and pinned']
    ],
    change: 'A body on a chassis is taller than the same body loose. On wheels it usually needs the RGN.',
    load: 'By forklift or shop crane at the upfitter, or over the front if it rolls.',
    secure: 'Tied at the frame rails, with the hoist blocked so the bed cannot rise. Nothing goes over lights, fenders or panels.',
    cover: 'Rides open. Fresh paint gets pads under every strap.',
    permit: 'A body over 8\u20326\u2033 wide is oversize even when it is empty. {23 CFR 658.15}',
    send: 'The model or a drawing, loose or on a chassis, how many, and whether they nest. The build date at the upfitter, since the shop bay is waiting.'
  },
  'utility-poles-towers': {
    rows: [
      ['Wood poles', 'Flatbed, stretch or pole trailer', '30 to 125 ft long, thick at the butt end'],
      ['Steel and concrete poles', 'Stretch or RGN', 'Heavy, some in sections that sleeve together'],
      ['Composite poles', 'Flatbed', 'Light. Pads under the straps'],
      ['Lattice tower steel', 'Flatbed or step deck', 'Bundles marked by tower and by leg'],
      ['Crossarms and hardware', 'Flatbed or conestoga', 'Counted and boxed. Lost pieces stop a crew']
    ],
    change: 'To about 53 ft a flatbed does it. Longer poles take a stretch or a pole trailer, and the turn into the yard decides if that fits.',
    load: 'Boom truck, loader or crane. On a right-of-way the line crew often unloads, so the drop goes by their day.',
    secure: 'Layers level, butts and tips alternating, and one more tiedown for every ten feet of pole. {49 CFR 393.110}',
    cover: 'None. Treated wood and galvanized steel ride open.',
    permit: 'Length is the usual one. Each state sets its own limit for the whole truck and for what hangs off the rear.',
    send: 'Class, length and count, with the weight of the heaviest. Treated or bare, how each end is handled, and the road in to the yard or the line.',
    into: Object.assign({ st: ['TX', 'CA', 'FL', 'NC', 'IL'], who: 'the five states where the most power line workers work' }, BLS('499051'))
  },
  'boats-marine': {
    rows: [
      ['Powerboats', 'Step deck or RGN', 'Beam, and height with the tower or arch down'],
      ['Sailboats', 'RGN', 'Keel depth. The mast comes off and rides beside the hull'],
      ['Pontoons', 'Step deck or flatbed', 'Wide and light, some stacked'],
      ['Bare hulls and molds', 'RGN or heavy haul', 'One piece, soft where it has no frames'],
      ['Docks and lifts', 'Flatbed', 'Flat sections in sets']
    ],
    change: 'A hull on a low cradle may clear on a step deck. Add a flybridge or a keel and it needs the RGN well.',
    load: 'Travel lift or crane, with slings where the builder marks them. Some boats go on their own trailer.',
    secure: 'The keel sits on blocks and the pads carry the sides. Wide straps cross over padding, never on cleats or rails.',
    cover: 'Shrink-wrap holds better than canvas at road speed. Loose cushions and hatches are taped or stowed.',
    permit: 'A beam of 8\u20326\u2033 or less travels free of one. Over that it takes one in each state, and some add escorts. {23 CFR 658.15}',
    send: 'Make, length and beam, height from keel to the highest fixed part, and weight. Boats usually weigh 5,000 to 30,000 lb. Cradle or trailer, and both yards\u2019 lift times.',
    into: Object.assign({ st: ['FL', 'TX', 'CA', 'NY', 'MI'], who: 'the five states where the most boat mechanics work' }, BLS('493051'))
  },
  'hvac-rooftop-units': {
    rows: [
      ['Rooftop units', 'Flatbed or step deck', 'About 8 by 10 ft. The curb ships ahead or beside it'],
      ['Chillers', 'Step deck or RGN', 'Often 10 to 20 ft long. Weight and height both count'],
      ['Air handlers', 'Conestoga', 'Large, light sections with open ends'],
      ['Cooling towers', 'Flatbed or step deck', 'Hollow panels that crush under a strap'],
      ['Boilers', 'Step deck', 'Pipe stubs and controls on the outside']
    ],
    change: 'Over about 8\u20322\u2033 tall it leaves the flatbed for a step deck. A chiller too tall for that goes in a well.',
    load: 'A roof crane by the hour. The truck is there before the pick, on the side of the building the crane can reach.',
    secure: 'Straps cross the base rail or the skid. A strap over the coil bends the fins and can get the unit refused.',
    cover: 'Coils and controls stay covered: factory wrap, a smoke tarp up front, or a conestoga.',
    permit: 'Most units are inside legal width. The larger chillers and built-up air handlers are not. {23 CFR 658.15}',
    send: 'Model numbers or the submittal sheet with shipping sizes. Crane date and pick time, the street it sets up on, and which unit goes up first.',
    into: Object.assign({ st: ['FL', 'CA', 'TX', 'NY', 'PA'], cities: ['new-york', 'dallas', 'miami', 'philadelphia', 'los-angeles', 'phoenix'], who: 'the five states where the most HVAC mechanics work', whoCities: 'the six metro areas where the most HVAC mechanics work' }, BLS('499021'))
  },
  'modular-buildings': {
    rows: [
      ['Office and classroom units', 'Step deck or heavy haul', 'Sections of 14 to 16 ft are wide loads'],
      ['Restroom units', 'Step deck or RGN', 'Heavy at the wet wall, where the plumbing is'],
      ['Multi-section buildings', 'Several trucks', 'The set order, one section behind another'],
      ['Roof and floor panels', 'Flatbed or step deck', 'Flat, wide and easy to rack'],
      ['Stairs, ramps and skirting', 'Flatbed', 'Goes with the last section, not the first']
    ],
    change: 'A unit on its own axles is towed, which is another kind of carrier. A unit without axles rides a step deck, or an RGN if it is tall.',
    load: 'Lifted with a spreader so the walls are not squeezed. The set crew owns the clock on the day.',
    secure: 'Chained at the floor frame, at the points the builder marks. Marriage walls are braced before it leaves.',
    cover: 'Open sides are wrapped and battened at the factory. Loose wrap tears on the road, so say how it is fastened.',
    permit: 'Expect one in every state, travel in daylight, and escorts at the widths each state names. {23 CFR 658.15}',
    send: 'Length, width, and height with the floor frame. Lift points, the set crew\u2019s date, and the last mile: turns, wires and the pad.',
    into: Object.assign({ groups: ['buildings'], st: ['TX', 'WA', 'PA', 'CA', 'NC'], who: 'the five states where the most manufactured building installers work' }, BLS('499095'))
  },
  'wind-energy': {
    rows: [
      ['Tower sections', 'RGN or heavy haul', '60,000 to over 100,000 lb each, widest at the base'],
      ['Nacelles', 'Heavy haul', 'One heavy piece, often wider than 8\u20326\u2033'],
      ['Blades', 'Blade trailer', '130 to over 250 ft long. Turns decide the road'],
      ['Hubs and drive parts', 'Step deck or RGN', 'Compact and dense, on a shipping frame'],
      ['Anchor cages and rebar', 'Flatbed', 'First to arrive, before the pour']
    ],
    change: 'Only the foundation steel and small parts fit ordinary trailers. A tower section is too tall for any flat deck.',
    load: 'A crane at the port or plant, and the erection crane at the pad. Sites take pieces in a set order, turbine by turbine.',
    secure: 'Each section rides in shaped saddles with a strap over both, and end covers keep the inside clean.',
    cover: 'Nacelles come in the maker\u2019s cover. Towers and blades ride open.',
    permit: 'Every main piece is oversize and overweight. Route survey, state permits and escorts come before a pickup date. {23 CFR 658.17}',
    send: 'The turbine model and the maker\u2019s transport drawing. The number of turbines, the port or plant, the site road plan, and the crane schedule.',
    into: { st: ['TX', 'IA', 'OK', 'KS', 'IL'], who: 'the five states that make the most electricity from wind', by: 'Energy Information Administration, 2025', url: 'https://www.eia.gov/energyexplained/wind/where-wind-power-is-harnessed.php' }
  },
  'data-center': {
    rows: [
      ['Standby generators', 'Step deck or RGN', 'About 10,400 lb at 500 kW, over 50,000 lb at 3,000 kW'],
      ['Chillers', 'Flatbed or step deck', 'One large air-cooled model is 49\u20326\u2033 long'],
      ['Switchgear and UPS', 'Conestoga', 'Upright, dry, and first through the door'],
      ['Pad-mount transformers', 'Flatbed', 'About 13,800 lb at 2,500 kVA'],
      ['Power modules', 'RGN or heavy haul', 'A 42 ft enclosure can weigh 95,000 lb']
    ],
    change: 'The enclosure does it. One 2,000 kW set is 10\u20324\u2033 tall open and 15\u20326\u2033 in its enclosure, so the enclosure may ship apart.',
    load: 'One gate, one crane plan, many makers. Each truck gets a slot, and laydown is agreed for the ones that arrive early.',
    secure: 'Generator skids are chained at the rail, cabinets strapped over boards. Batteries can fall under the hazmat rules, so say the type.',
    cover: 'All indoor gear goes under a conestoga. Generators and transformers can ride open.',
    permit: 'A bare 2,000 kW set is already over legal width. Module and enclosed sets add height and weight. {23 CFR 658.15}',
    send: 'The equipment list with each maker\u2019s shipping sheet and pickup address, the date the site wants each piece, and the badge or gate rules.',
    into: { st: ['VA', 'TX', 'PA'], who: 'the three states with the most data center capacity, built or proposed', by: 'Lawrence Berkeley National Laboratory, October 2026', url: 'https://eta-publications.lbl.gov/sites/default/files/2026-10/eif_webinar_siting_v2.pdf' }
  },
  'crane-mats-timber': {
    rows: [
      ['Timber crane mats', 'Flatbed', 'Hardwood, often wet. Weight runs out at a few layers'],
      ['Laminated and access mats', 'Flatbed', 'Thinner, so more go on each truck'],
      ['Bridge timbers and switch ties', 'Flatbed', 'Treated, in mixed lengths'],
      ['Oversize mats', 'Step deck or heavy haul', 'Wider than 8\u20326\u2033, laid flat'],
      ['Used mats coming back', 'Flatbed', 'Mud, water and broken bolts all add weight']
    ],
    change: 'Seldom. A tall stack of light mats is the one case for a step deck, and finished timber for a conestoga.',
    load: 'Loader or excavator with a grapple on site, forklift in the yard. Someone has to be running it when the truck gets in.',
    secure: 'Chains over each end of the stack, tight on level layers. Mats are heavy timber, so packaged lumber rules usually do not fit them. {49 CFR 393.106}',
    cover: 'None. Rain only adds weight.',
    permit: 'Legal loads need none. Mats split across trucks, so an overweight permit is rarely the way. {23 CFR 658.5}',
    send: 'Mat size, wood and count, new or used, and a scale ticket if there is one. Whether the site road holds a loaded truck after rain, and the return trip.',
    into: Object.assign({ st: ['TX', 'CA', 'FL', 'IN', 'LA'], who: 'the five states where the most crane operators work' }, BLS('537021'))
  },
  'solar-racking': {
    rows: [
      ['Piles and posts', 'Flatbed', 'Pure weight: counted by the pound, not the piece'],
      ['Torque tubes', 'Flatbed or stretch', 'Long and round, in cradled bundles'],
      ['Rails and purlins', 'Flatbed', 'Thin edges that bend if the stack is uneven'],
      ['Tracker drives and motors', 'Conestoga or step deck', 'Crated, kept dry'],
      ['Clamps and hardware', 'Flatbed or hotshot', 'A missing pallet stops a row']
    ],
    change: 'Tubes past the deck may need a stretch. One late crate can follow on a hotshot.',
    load: 'Mill crane at pickup, telehandler in a field at the drop. A soft access road can stop trucks for a day.',
    secure: 'Strips between bundles, chains over each and guards at the corners. Tubes are chocked as round stock. {49 CFR 393.106}',
    cover: 'Galvanized steel rides open. Drives and controllers do not.',
    permit: 'Tubes that hang more than 4 ft off the rear are flagged, and past the state\u2019s limit need a length permit. {49 CFR 393.87}',
    send: 'The bill of materials by truck, bundle weights and the longest piece. Trucks a day the site can unload, its hours, and the mill\u2019s ship dates.',
    into: { st: ['TX', 'AZ', 'CA', 'MI'], who: 'the four states with the most solar planned for 2026', by: 'Energy Information Administration, February 2026', url: 'https://www.eia.gov/todayinenergy/detail.php?id=67205' }
  },
  'conveyors-material-handling': {
    rows: [
      ['Conveyor sections', 'Flatbed or stretch', 'Length to the last roller'],
      ['Pallet rack', 'Flatbed', 'Uprights and beams in bundles. Fills the weight'],
      ['Sorters and merges', 'Conestoga or step deck', 'Sensors and drives already mounted'],
      ['Hoppers and feeders', 'Step deck', 'Wide at the top lip, heavy, and up on legs'],
      ['Control panels', 'Conestoga', 'Tall, crated and kept dry']
    ],
    change: 'Racking and bare frames ride a flatbed. Once the controls are mounted, the same section wants a conestoga.',
    load: 'Dock doors do not suit long frames, so it comes off the side by forklift and goes in through a bay.',
    secure: 'Straps hold the frame. Rollers, belts and side guards carry nothing.',
    cover: 'Painted steel can ride open. Motors, sensors and belts need cover.',
    permit: 'Rare. Long sections are flagged past 4 ft at the rear before they ever need a permit. {49 CFR 393.87}',
    send: 'The section list in install order, with sizes and weights. Which truck the crew needs first, the door it goes through, and the shutdown dates if the plant is running.',
    into: Object.assign({ st: ['CA', 'TX', 'KY', 'MI', 'KS'], who: 'the five states where the most conveyor operators work' }, BLS('537011'))
  },
  'brick-block-pavers': {
    rows: [
      ['Brick', 'Flatbed', 'Cubes of about 4,000 to 5,000 lb'],
      ['Concrete block', 'Flatbed', 'Pallets of about 2,500 lb'],
      ['Pavers and wall units', 'Flatbed', 'Dye lots have to stay together'],
      ['Stone veneer', 'Flatbed or step deck', 'Crates of mixed sizes'],
      ['Mortar and bagged sand', 'Conestoga, or tarped flatbed', 'Ruined once it is wet']
    ],
    change: 'Large wall blocks and tall cubes can want a step deck. A few pallets for a short job can go by hotshot.',
    load: 'Forklift at the plant. At the job, a truck-mounted forklift sets cubes where the masons want them.',
    secure: 'One strap to a row, guards on the corners, and the cubes tight so they cannot walk. The rating is half the weight of the load. {49 CFR 393.106}',
    cover: 'Open in most weather. Say if the finish has to be tarped.',
    permit: 'None for legal loads. The weight is spread over both axle groups, since cubes bunched up front overload the drives. {23 CFR 658.17}',
    send: 'Cubes or pallets and the weight of each. Whether we bring the forklift, where the cubes go, and if the street takes a full-size truck.',
    into: Object.assign({ st: ['TX', 'FL', 'NY', 'PA', 'IL'], who: 'the five states where the most bricklayers work' }, BLS('472021'))
  },
  'formwork-scaffold': {
    rows: [
      ['Forming panels', 'Flatbed', '4 by 8 ft panels, banded face to face'],
      ['Wall and column forms', 'Flatbed or step deck', 'Ganged forms are tall and wide'],
      ['Shoring', 'Flatbed', 'Legs, beams and jacks, sorted by length'],
      ['Scaffold frames and planks', 'Flatbed or conestoga', 'Frames 5 to 6 ft wide, planks 7 to 10 ft'],
      ['Ties, pins and clamps', 'Flatbed', 'Baskets. Small, and very heavy']
    ],
    change: 'Forms that ship assembled may need a step deck. A forgotten basket goes on a hotshot.',
    load: 'Yard forklift out. On site it waits for a gap in the tower crane\u2019s day, so a time slot matters more than a date.',
    secure: 'Loose parts are banded or in baskets first, then each stack is strapped. No loose clamp rides on the deck. {49 CFR 393.100}',
    cover: 'Usually open. Plywood faces last longer dry.',
    permit: 'Only for ganged forms past 8\u20326\u2033. Everything else breaks down to legal size.',
    send: 'The gear list with bundle weights, usually 20,000 to 45,000 lb to a truck. Pour date, gate and crane slot, and the strip date for the trip back.',
    into: Object.assign({ st: ['CA', 'TX', 'FL', 'NY', 'AZ'], who: 'the five states where the most concrete finishers work' }, BLS('472051'))
  },
  'aggregates-crushing-equipment': {
    rows: [
      ['Jaw and cone crushers', 'RGN or heavy haul', 'The weight sits in one spot'],
      ['Screening plants', 'RGN or step deck', 'Hopper wings and side belts folded'],
      ['Stackers and field conveyors', 'Step deck or RGN', 'Length when folded, and the axle at the tail'],
      ['Wash plants and feeders', 'Step deck or RGN', 'Often breaks down to several loads'],
      ['Liners and wear parts', 'Flatbed or hotshot', 'Dense manganese castings, for a plant that is down']
    ],
    change: 'A plant on its own wheels can be towed. On tracks it needs an RGN, and once the crusher box is too heavy for that, more axles.',
    load: 'Tracked plants walk on by remote. Quarry crews want the haul road open, so loading is often early or late in the day.',
    secure: 'Tracks chained four ways, and every folded belt pinned and strapped so it cannot swing out. {49 CFR 393.130}',
    cover: 'None. Belts and hoppers are cleaned out first, because loose rock may not leave the deck. {49 CFR 393.100}',
    permit: 'Usual, for width at the tracks and for weight. Taking the hopper off first can bring it under a permit limit.',
    send: 'Make and model, transport sizes from the maker\u2019s sheet, and what has been added since. Runs or not, both quarry gates, and the date the plant has to be crushing.',
    into: { st: ['TX', 'PA', 'FL', 'MO', 'OH'], who: 'the five states that produce the most crushed stone', by: 'U.S. Geological Survey, 2025', url: 'https://pubs.usgs.gov/periodicals/mcs2026/mcs2026-stone-crushed.pdf' }
  },
  'guardrail-highway-products': {
    rows: [
      ['Guardrail beams', 'Flatbed', 'Nested bundles with sharp edges'],
      ['Steel and wood posts', 'Flatbed', 'Heavy. Shipped with the rail they belong to'],
      ['Concrete barrier', 'Flatbed or step deck', 'Weight sets the count. A crane at both ends'],
      ['Sign panels', 'Flatbed', 'Faces that scratch, carried on edge or between boards'],
      ['End terminals and cushions', 'Flatbed or hotshot', 'Crash-tested kits that cannot be short a part']
    ],
    change: 'A crash repair of a few posts and one terminal fits a hotshot. Wide overhead sign frames go to a step deck.',
    load: 'In a lane closure, off the side by boom truck. The truck enters with the crew and leaves before the lanes open.',
    secure: 'Edge guards under every strap, since rail cuts webbing. Bundles are tied separately so one can come off without loosening the rest. {49 CFR 393.104}',
    cover: 'Open. Galvanized steel stains if it sits wet in tight bundles, so it is not wrapped.',
    permit: 'None for rail and posts at legal length. Overhead sign structures are often oversize.',
    send: 'The DOT job number, bundle count and weights. Closure hours, the mile marker or ramp to enter by, and a phone number on site.',
    into: { st: ['TX', 'CA', 'FL', 'NY', 'PA'], who: 'the five states with the most federal highway money', by: 'Federal Highway Administration, fiscal year 2026', url: 'https://highways.fhwa.dot.gov/laws-regulations/directives/notices/n-4510905' }
  },
  'playground-site-furnishings': {
    rows: [
      ['Play structures', 'Flatbed or conestoga', 'Posts, decks and slides from one parts list'],
      ['Shade structures', 'Flatbed', 'Long columns. The fabric travels in its own box'],
      ['Bleachers', 'Flatbed or step deck', 'Folded or in frames, several to a truck'],
      ['Benches and tables', 'Conestoga or flatbed', 'Powder coat that rubs through at each strap'],
      ['Safety surfacing', 'Flatbed', 'Pallets of tile or bags. The heavy part of the order']
    ],
    change: 'A single slide or a replacement part takes a hotshot. Finished parts with no crate want a conestoga.',
    load: 'A park has no dock and often no forklift. Rented forklift, boom truck or a volunteer crew by hand: one of them is booked first.',
    secure: 'Molded plastic gives under a strap, so slides ride on top and nothing is pulled down over them.',
    cover: 'Fabric, wood and boxed hardware stay dry. Steel posts can ride open.',
    permit: 'Rare. Assembled shelters wider than 8\u20326\u2033 are the exception. {23 CFR 658.15}',
    send: 'The packing list with crate sizes. School or park hours, who unloads and with what, and whether the truck can stand on the grass.'
  },
  'nursery-landscape': {
    rows: [
      ['Balled and burlapped trees', 'Flatbed', 'Rootballs 24 to 60 in across, tops leaning back'],
      ['Potted shrubs', 'Conestoga or flatbed', 'Pots of 1 to 15 gallons, in rows or on racks'],
      ['Specimen trees', 'Step deck', 'Crown height, even laid over'],
      ['Sod', 'Flatbed', 'Cut to order, so it ships on a set date'],
      ['Mulch, stone and timbers', 'Flatbed', 'Pallets. Stone fills the weight, mulch fills the deck']
    ],
    change: 'Plants in leaf ride a conestoga or under mesh. A tall specimen goes to the lower deck to stay under the bridges.',
    load: 'By loader, forklift or many hands. Trees are lifted by the ball or the basket, never by the trunk.',
    secure: 'Each ball is blocked so it cannot roll, and straps cross the balls, not the branches. {49 CFR 393.106}',
    cover: 'Mesh or breathable tarp against windburn. A solid tarp in the sun cooks the load.',
    permit: 'Seldom. Branches that trail more than 4 ft off the back are flagged. {49 CFR 393.87} Some states inspect plants at the line.',
    send: 'Plant list with ball or pot sizes, dig date and planting date. Any plant health papers, the shade or water at the drop, and who is there to receive it.'
  }
};
