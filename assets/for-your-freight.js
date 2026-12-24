// for-your-freight.html: reads the picks from the part of the link after the # and fills in the page.
// The link carries a signature, a name, a city and keys. Every sentence shown comes from this file or the page, never from the link,
// and the name and city go in as plain text only. No link, or one that does not read, leaves the general page as it is.
// The wording for each kind of freight is the wording of its own industry page. tools/test-company-page.js fails when the two differ.
(function () {
  'use strict';
  var C = window.CompanyLink;
  // rides and how: the load shown. trailers: used when the link names none. head and photo: [file, width, height, what it shows, width of the small copy].
  var FREIGHT = {
    steel: {
      rides: "Coils on a flatbed", how: "Eye to the side, each in a cradle, chained through the eye.",
      trailers: ["flatbed", "conestoga", "stepdeck"],
      head: ["assets/img/u-steel2-1600.jpg", 1600, 760, "", 900], photo: ["assets/img/s-steel-metals-1500.jpg", 1500, 1000, "A tied bundle of reinforcing bar", 900],
      facts: [["What moves", "Coil, plate, beams, bar"], ["Trailers", "Flatbed, conestoga, step deck"], ["Coil rule", "49 CFR 393.120, coils of 5,000 lb or more, alone or together"], ["Cover", "Tarps, no tarps, or a conestoga"], ["Loads by", "Overhead crane or forklift"]],
      ride: [["Cradle", "A cradle of timbers, chocks and wedges keeps each coil from rolling and holds it off the deck. 49 CFR 393.120."], ["Tiedowns", "One holds the coil from moving forward, one from moving back."], ["Open deck", "Three coils can reach the weight a flatbed carries with half the deck empty."], ["Width", "Legal width is 8'6\"."]],
      sec: "Coils: 49 CFR 393.120. Plate and beam: 49 CFR 393.106.",
      ask: ["Coil weight, width and outside diameter, and whether it ships eye to the sky or eye to the side", "Coil racks, chains or straps, and edge protection, per your mill or plant rules", "Tarps or no tarps, or a conestoga", "How it loads: overhead crane or forklift, and the dock hours", "PPE and site rules at the mill", "Weight per load"]
    },
    lumber: {
      rides: "Lumber on a flatbed", how: "Two tiers on dunnage, strapped, the edges protected.",
      trailers: ["flatbed", "conestoga", "hotshot"],
      head: ["assets/img/p-lumber-1200.jpg?v=3", 1200, 800, "", 640], photo: ["assets/img/s-lumber-1500.jpg", 1500, 1000, "Stacks of square cut lumber, end on", 900],
      facts: [["What moves", "Lumber, timbers, panels, engineered wood"], ["Trailers", "Flatbed or conestoga"], ["Rule", "49 CFR 393.118, dressed lumber and building products"], ["Cover", "Tarps or a conestoga"], ["Loads by", "Forklift, from the side"]],
      ride: [["Dunnage", "Spacers under each tier hold up every piece in the row, and are at least as wide as they are tall. 49 CFR 393.118(d)."], ["Edge protection", "Under any strap that would be cut or worn at the corner of a bundle. 49 CFR 393.104(f)(4)."], ["Tiers", "Bundles sit tight side by side. Stacked tiers are tied down the way 49 CFR 393.118 sets out."], ["Width and height", "Two bundles wide and two tiers high, within the 8'6\" legal width."]],
      sec: "Packaged lumber and board: 49 CFR 393.118.",
      ask: ["What it is: species, grade, sizes, and the bundle count", "Bundle size and weight, or the total weight", "Tarps or no tarps, and whether the mill wrap is enough", "Who supplies dunnage, and how much", "How it unloads: side forklift, yard or jobsite, and the receiving hours", "Every stop, in order, if it delivers to more than one place"]
    },
    precast: {
      rides: "Precast on a step deck", how: "A vault up front, wall panels standing on an A-frame.",
      trailers: ["flatbed", "stepdeck", "rgn"],
      head: ["assets/img/h-precast-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-precast-1500.jpg", 1500, 1000, "Rows of precast concrete pipe and structures in a plant yard, seen from above", 900],
      facts: [["What moves", "Panels, vaults, barriers, culverts, pipe"], ["Trailers", "Flatbed, step deck, RGN"], ["Pipe rule", "49 CFR 393.124, concrete pipe"], ["Watch for", "Width, height and weight together"], ["Loads by", "Crane at both ends"]],
      ride: [["Vault", "Heavy for its size. Weight fills the load before the deck does."], ["A-frame", "Panels stand on edge and lean on it, chained over the top."], ["Lower deck", "It sits lower than a flatbed, so a taller panel fits."], ["Width and height", "One panel on each side of the frame, within the 8'6\" legal width."]],
      sec: "Concrete pipe: 49 CFR 393.124. Panels and vaults: 49 CFR 393.106.",
      ask: ["Weight and dimensions of each piece, and how many ship per load", "Whether any piece is wider than 8'6\" or taller than the deck allows. Either one can make it a permit load.", "The crane at the plant and at the site, and who supplies it", "Jobsite access: ground, gate, room to turn, and a site contact", "The delivery window, and whether the crew is waiting", "Lifting points and dunnage", "Which piece is set first, and how many trucks a day the crane can take", "Where the truck waits, and any street permit or lane closure"]
    },
    brick: {
      rides: "Banded brick pallets on a flatbed", how: "Banded pallets in a row, strapped over each stack.",
      trailers: ["flatbed", "stepdeck", "conestoga"],
      head: ["assets/img/h-brick-block-pavers-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-brick-block-pavers-1500.jpg", 1500, 1000, "Banded stacks of pavers in a yard", 900],
      facts: [["What moves", "Brick, block, pavers, stone, wall units"], ["Trailers", "Flatbed, with a forklift or a piggyback"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Usually open, or tarped"], ["Loads by", "Forklift or piggyback forklift"]],
      ride: [["Pallets", "Banded and wrapped. The load is weight, not size."], ["Tiedowns", "Over each stack with edge guards at the band corners."], ["Gaps", "Stacks sit tight to each other so nothing walks."], ["Width and height", "Low and narrow. Weight is what sets the load."]],
      sec: "Palletized masonry: 49 CFR 393.106.",
      ask: ["Product and the number of pallets, with the weight of each", "Banded and wrapped, or loose, and the pallet size", "How it unloads: forklift on site, or a piggyback forklift on the truck", "Drop-off address and any limits on the street or the gate", "The day the masons run out", "Tarped or open, and anything that cannot be chipped or marked"]
    },
    building: {
      rides: "Trusses and brick on a flatbed", how: "Strapped down. A wide truss stack is a permit load.",
      trailers: ["flatbed", "stepdeck", "conestoga"],
      head: ["assets/img/h-building-materials-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-building-materials-1500.jpg?v=2", 1500, 1000, "Roof trusses seen from below against a blue sky", 900],
      facts: [["What moves", "Trusses, roofing, drywall, brick, block"], ["Trailers", "Flatbed, step deck, conestoga"], ["Rule", "49 CFR 393.118 for drywall and panels"], ["Watch for", "Truss stacks wider than 8'6\""], ["Unloads by", "Jobsite forklift, or one the truck carries"]],
      ride: [["Trusses", "Laid flat, stacked and strapped."], ["Brick and block", "Cubes on pallets, strapped, with the corners covered."], ["The drop", "No dock? Tell us how it comes off and what the ground is like."], ["Width and height", "A truss stack often runs wider than 8'6\", and wider than that is a permit load. 23 CFR 658.15."]],
      sec: "Board and panels: 49 CFR 393.118. Pallets: 393.106.",
      ask: ["What it is and how many pallets or pieces, with the weight per pallet", "For trusses: span, stack height and stack width", "Jobsite or yard, and the site contact", "How it unloads: a forklift on site, or one the truck carries", "Tarps or a conestoga for anything that has to stay dry", "The delivery window, and whether a crew is waiting"]
    },
    formwork: {
      rides: "Forming panel bundles on a flatbed", how: "Panel bundles banded, then strapped down.",
      trailers: ["flatbed", "stepdeck", "conestoga"],
      head: ["assets/img/h-formwork-scaffold-1500.jpg?v=2", 1500, 1000, "", 900], photo: ["assets/img/s-formwork-scaffold-1500.jpg", 1500, 1000, "Galvanized scaffold frames and braces", 900],
      facts: [["What moves", "Forming panels, shoring, scaffold frames"], ["Trailers", "Flatbed, step deck, conestoga"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, or tarped"], ["Loads by", "Forklift or crane"]],
      ride: [["Bundles", "Panels and frames are banded. The bundle is the unit."], ["Tiedowns", "A strap across every bundle stack, corners guarded."], ["Blocking", "Dunnage under and between the bundles."], ["Width and height", "Narrow and low. Weight sets the load."]],
      sec: "Forming and shoring gear: 49 CFR 393.106.",
      ask: ["The list of gear: panels, frames and hardware, with the count", "Bundle size and weight", "Where it loads and unloads, and with what: forklift or crane", "The pour or erection dates, and the order the site needs it", "Where a truck can stop on site, and when the gate opens", "Returns: when the gear goes back, and to where"]
    },
    pipe: {
      rides: "Steel pipe on a flatbed", how: "Three tiers between stakes, chained over the top, the overhang flagged.",
      trailers: ["flatbed", "conestoga", "stepdeck"],
      head: ["assets/img/u-pipe2-1600.jpg", 1600, 761, "", 900], photo: ["assets/img/s-pipe-tube-1500.jpg", 1500, 1000, "Steel pipe stacked in tiers, end on", 900],
      facts: [["What moves", "Steel pipe, plastic pipe, tube, conduit"], ["Trailers", "Flatbed, stretch, conestoga"], ["Rule", "49 CFR 393.106(c), kept from rolling"], ["Watch for", "The longest piece, and overhang"], ["Loads by", "Forklift, side loader or crane"]],
      ride: [["Stakes", "Hold the rows in at the sides."], ["Tiedowns", "Over the top of the stack. The count goes up with the length. 49 CFR 393.110."], ["Overhang", "More than 4' past the rear carries warning flags. 49 CFR 393.87. Past the state's limit it rides a stretch trailer or takes a permit."], ["Chocks", "Chocks and stakes keep round freight from rolling. 49 CFR 393.106(c)."]],
      sec: "Loose pipe: stakes and chocks, 49 CFR 393.106.",
      ask: ["Outside diameter, wall and length of each piece, and the count", "Steel, plastic or coated, and whether your spec calls for straps or chains", "Bundled or loose, and who supplies the stakes and chocks", "The longest piece, so the trailer length is right the first time", "How it loads: forklift with pipe forks, side load, or crane", "Loading hours at both ends"]
    },
    cranemats: {
      rides: "A stack of crane mats on a flatbed", how: "In level layers, on blocking, chained at each end of the stack.",
      trailers: ["flatbed", "stepdeck", "conestoga"],
      head: ["assets/img/h-crane-mats-timber-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-crane-mats-timber-1500.jpg", 1500, 1000, "Stacked square timbers, end on", 900],
      facts: [["What moves", "Crane mats, access mats, timbers, ties"], ["Trailers", "Flatbed, step deck"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open"], ["Loads by", "Forklift, loader or crane"]],
      ride: [["Stack", "Mats lie in level layers, the layers crossed where the maker builds them that way."], ["Blocking", "Strips under the stack keep it off the deck and let the forks in."], ["Tiedowns", "Over the stack, with edge protection where a chain bears on a corner."], ["Width and height", "Within the 8'6\" legal width. The weight, not the width, sets the load."]],
      sec: "Mats and timbers: 49 CFR 393.106.",
      ask: ["Mat type, size and count, and the weight per piece", "Whether the wood is wet, treated or kiln-dried", "How it loads and unloads: forklift, loader or crane", "Dates, and whether the job site road holds a loaded truck", "Whether it is one stack or several loads that go together", "Any mat wider than 8'6\""]
    },
    machinery: {
      rides: "A press on an RGN", how: "On its skid, chained at four corners, with a crate up front.",
      trailers: ["stepdeck", "conestoga", "rgn"],
      head: ["assets/img/u-machinery2-1600.jpg?v=2", 1600, 639, "", 900], photo: ["assets/img/s-machinery-1500.jpg", 1500, 1000, "A roll forming machine line", 900],
      facts: [["What moves", "Machine tools, presses, crated equipment"], ["Trailers", "Step deck, conestoga, RGN"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Tarps, shrink-wrap, or a conestoga"], ["Loads by", "Rigger, crane or forklift"]],
      ride: [["Crate", "Strapped on the upper deck, with the corners covered."], ["Center of gravity", "Where it sits decides where the chains go."], ["Tiedowns", "At the base, pulling to the front, the back and both sides."], ["Width and height", "Chained in an X to the deck edges, within the 8'6\" legal width."]],
      sec: "Skidded machines: 49 CFR 393.106. Wheeled: 393.130.",
      ask: ["Make, model and weight, or the exact dimensions", "Center of gravity and lifting points. A drawing if you have one", "Skidded, crated or bare", "Who rigs it at both ends: crane, forklift or rigging crew", "Cover: tarps, shrink-wrap, or a conestoga", "Whether it is one load, or a line moving in order"]
    },
    farm: {
      rides: "A combine on an RGN", how: "Driven on over the front, chained at four points.",
      trailers: ["rgn", "stepdeck", "flatbed"],
      head: ["assets/img/h-agricultural-equipment-1500.jpg?v=3", 1500, 1000, "", 900], photo: ["assets/img/s-agricultural-equipment-1500.jpg", 1500, 1000, "Two combine headers sitting on header trailers in a field", 900],
      facts: [["What moves", "Tractors, combines, sprayers, implements"], ["Trailers", "RGN, step deck, flatbed"], ["Rule", "49 CFR 393.130, equipment on wheels"], ["Cover", "Open"], ["Loads by", "Drives on, or a forklift"]],
      ride: [["Machine", "Drives on over the front. The widest point, usually the tires or the header, sets the permits."], ["Tires", "The tires are the load point. The chains go to the frame, not the tires."], ["Tiedowns", "Four points, two forward and two back, tied to the deck."], ["Width and height", "Tires and the cab set the width. Past 8'6\" wide, it is a permit load."]],
      sec: "Machines of 10,000 lb or more: 49 CFR 393.130. Loose implements: 393.106.",
      ask: ["Make, model and operating weight, or the exact dimensions", "The widest point: tires, header or folded boom", "Whether it runs and drives on under its own power", "What comes off: header, duals, ladders, mirrors", "Pickup and delivery with dates. The season sets the deadline", "Whether it is one machine or several moving in order"]
    },
    containers: {
      rides: "A container on a step deck", how: "On the lower deck, chained at the corners.",
      trailers: ["stepdeck", "flatbed", "rgn"],
      head: ["assets/img/h-containers-storage-units-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-containers-storage-units-1500.jpg?v=3", 1500, 1000, "Two workers guiding a storage container down onto a truck bed", 900],
      facts: [["What moves", "Containers, storage units, site offices"], ["Trailers", "Step deck, RGN, flatbed"], ["Rule", "Shipping containers, 49 CFR 393.126"], ["Cover", "The box is its own cover"], ["Loads by", "Crane or forklift"]],
      ride: [["Box", "It is a rigid frame. The corners carry the load."], ["Tiedowns", "At the corner fittings or the frame, never on the skin."], ["Lower deck", "A step deck keeps the box lower, so more routes clear."], ["Width and height", "Width is the 8'6\" line. Height sets the route."]],
      sec: "Shipping containers: 49 CFR 393.126, chained at every corner. Storage units and site offices: 393.106 and 393.110.",
      ask: ["What it is: a container, a storage unit, a flat rack or an office", "Length, width and height as it ships, and the weight", "Corner castings or lift points, and their condition", "How it loads and unloads: crane, forklift, or tilt and slide", "Dates, and the space and ground where it gets set down", "The number of units, if it is more than one"]
    },
    truckbodies: {
      rides: "A truck body on a step deck", how: "On its frame, chained at the maker's points.",
      trailers: ["stepdeck", "rgn", "flatbed"],
      head: ["assets/img/h-truck-bodies-trailers-1500.jpg?v=3", 1500, 1181, "", 900, "0% 30%"],
      facts: [["What moves", "Truck bodies, dump bodies, plows, trailers"], ["Trailers", "RGN, step deck, flatbed"], ["Rule", "General rules, or 49 CFR 393.130 on wheels"], ["Cover", "Open"], ["Loads by", "Crane, forklift or drive on"]],
      ride: [["Body", "A heavy steel or aluminum box. It rides on its frame or on blocking."], ["Wheels", "A trailer on wheels takes the rule for equipment on wheels."], ["Tiedowns", "At the frame or the maker's points, never on lights, hoists or panels."], ["Width and height", "Width sets the permits."]],
      sec: "Bodies: 49 CFR 393.106. Rolling units over 10,000 lb: 393.130.",
      ask: ["What it is, and its make, model and weight", "Length, width and height as shipped, with hoists and booms stowed", "Whether it is on wheels, on a frame or loose", "Where the maker's tie-down and lift points are", "The build slot it has to meet", "Anything that folds, drops or bolts off for the trip"]
    },
    conveyors: {
      rides: "A conveyor section on a flatbed", how: "Laid flat, chained at the frame, with the length measured to the end.",
      trailers: ["flatbed", "stepdeck", "conestoga"],
      head: ["assets/img/h-conveyors-material-handling-1500.jpg?v=3", 1500, 1000, "", 900, "10% 70%"], photo: ["assets/img/s-conveyors-material-handling-1500.jpg", 1500, 1000, "Roller conveyor sections in a warehouse", 900],
      facts: [["What moves", "Conveyors, hoppers, sorters, racking"], ["Trailers", "Flatbed, step deck, stretch"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, or tarped for controls"], ["Loads by", "Forklift or crane"]],
      ride: [["Frame", "The rigid part. Rollers and belts stay inside it."], ["Tiedowns", "Chains go at the frame, never on rollers or the belt."], ["End", "If it hangs past the deck, the overhang is measured and flagged when it should be."], ["Width and height", "Narrow, so width rarely sets the load. Length does."]],
      sec: "Conveyor frames: 49 CFR 393.106. Overhang flags: 393.87.",
      ask: ["Section list with the length, width, height and weight of each", "Which pieces ship first, and the order for the install", "Where chains can go, and any part that must not be touched", "How it loads and unloads: forklift, crane or dock", "Install dates, and how a truck gets to the door", "Whether it hangs past the deck, and by how much"]
    },
    tanks: {
      rides: "A vessel on a step deck", how: "On its saddles, chained at the saddles, wider than the deck.",
      trailers: ["stepdeck", "heavyhaul", "flatbed"],
      head: ["assets/img/h-tanks-vessels-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-tanks-vessels-1500.jpg", 1500, 1000, "A large pressure vessel moving as an oversize load on the highway", 900],
      facts: [["What moves", "Tanks, vessels, exchangers, columns"], ["Trailers", "Step deck, double drop, heavy haul"], ["Watch for", "Diameter past 8'6\", and height on the trailer"], ["Rides on", "Its saddles, chained at the saddles"], ["Loads by", "Crane at both ends"]],
      ride: [["Saddles", "The shell rides on its saddles, and the chains go there."], ["Nozzles", "Never a tiedown point."], ["Axles", "A heavier vessel rides on more axles, on an overweight permit."], ["Width and height", "Round and wide. Past 8'6\" wide it is a permit load. 23 CFR 658.15."]],
      sec: "Round vessels: saddles plus 49 CFR 393.106.",
      ask: ["Diameter, length, height on its saddles, and weight", "Saddles, lift lugs and center of gravity. A drawing if you have one", "Nozzles, flanges and anything that sticks out", "Whether it ships empty and clean", "The crane or rigger at both ends, and who supplies it", "Site access at the drop: ground, gate, overhead lines"]
    },
    rental: {
      rides: "Two machines on an RGN", how: "Driven on, bucket down, platform lowered, chained at the corners.",
      trailers: ["rgn", "stepdeck", "hotshot"],
      head: ["assets/img/h-equipment-rental-1500.jpg", 1500, 1000, "", 900],
      facts: [["What moves", "Excavators, loaders, lifts, telehandlers"], ["Trailers", "RGN, step deck, hotshot"], ["Rule", "49 CFR 393.130, 10,000 lb and up"], ["Tiedowns", "At least four, booms and buckets down"], ["Loads by", "Drives on"]],
      ride: [["Bucket down", "Buckets, booms and blades are lowered all the way and secured. 49 CFR 393.130(b)."], ["Tiedowns", "At least four on a machine of 10,000 lb or more, near the front and rear or at its tiedown points. 49 CFR 393.130(c)."], ["Platform down", "A lift travels lowered and stowed."], ["Ramps", "It drives on over the front. Tell us if it runs."]],
      sec: "Machines on wheels or crawlers: 49 CFR 393.130.",
      ask: ["Make, model and operating weight, with attachments", "Width at the widest point, and the height on the trailer", "Whether it runs and drives on under its own power", "Jobsite address, gate hours, ground conditions and a site contact", "The return: date, pickup window, and who releases it", "Every unit and stop, if it is more than one machine"]
    },
    hvac: {
      rides: "Rooftop units on a flatbed", how: "On their skids, strapped over the top, edge guards at the corners.",
      trailers: ["flatbed", "stepdeck", "conestoga"],
      head: ["assets/img/h-hvac-rooftop-units-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-hvac-rooftop-units-1500.jpg", 1500, 1000, "Rooftop cooling units with their fans and pipework", 900],
      facts: [["What moves", "Rooftop units, chillers, air handlers"], ["Trailers", "Flatbed, step deck, conestoga"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Tarped or conestoga"], ["Loads by", "Crane or forklift"]],
      ride: [["Unit", "A finished machine on a skid. Coils and fins are easy to dent."], ["Skids", "The maker marks where forks and lift points are."], ["Tiedowns", "Over the unit with edge guards, so the cabinet is not marked."], ["Width and height", "Within the 8'6\" legal width. Height is what sets the deck."]],
      sec: "Skidded units: 49 CFR 393.106.",
      ask: ["Make and model, or the length, width, height and weight", "Lift points, and whether it comes crated or on a skid", "How it loads and unloads: crane, forklift or dock", "The crane date and how the truck reaches the building", "Tarped or covered, and any coil or finish that cannot be marked", "Whether the load is one unit or several for a project"]
    },
    crushing: {
      rides: "A tracked crusher on an RGN", how: "Driven on over the front, chained at the tracks, conveyor folded.",
      trailers: ["rgn", "stepdeck", "heavyhaul"],
      head: ["assets/img/h-aggregates-crushing-equipment-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-aggregates-crushing-equipment-1500.jpg?v=2", 1500, 1000, "A tracked crusher working in a quarry", 900],
      facts: [["What moves", "Crushers, screens, conveyors, stackers"], ["Trailers", "RGN, multi-axle heavy haul, step deck"], ["Rule", "49 CFR 393.130, equipment on wheels or tracks"], ["Cover", "Open"], ["Loads by", "Drives on, or a crane"]],
      ride: [["Hopper", "The tall end of the machine. It sets the height, and it often folds to shorten it."], ["Tracks", "Tracked units drive on. The chains go to the frame, to the maker's points."], ["Tiedowns", "Four points on the machine frame, to the deck, plus the folded conveyor secured."], ["Width and height", "Track width and the hopper set the width. Past 8'6\" wide, it is a permit load."]],
      sec: "Tracked and wheeled plants: 49 CFR 393.130.",
      ask: ["Make and model, or the weight and the length, width and height as shipped", "Tracked or wheeled, and what folds", "Whether it drives on or loads by crane", "Pickup and delivery site, with access and any turns", "Anything that can come off to make it smaller", "Any state permit you already hold for this plant"]
    },
    electrical: {
      rides: "A transformer on an RGN", how: "In the well, chained at the base, bushings up.",
      trailers: ["stepdeck", "rgn", "heavyhaul"],
      head: ["assets/img/h-transformers-electrical-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-transformers-electrical-1500.jpg?v=2", 1500, 1000, "The upper half of a power transformer in a substation, with its bushings and lines", 900],
      facts: [["What moves", "Transformers, switchgear, generators"], ["Trailers", "Step deck, RGN, multi-axle heavy haul"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, or tarped for cabinets"], ["Loads by", "Crane or rigging crew"]],
      ride: [["Bushings", "The tall parts on top set the height, and they are what a low bridge hits first."], ["Tank", "The heavy body. The maker marks the lift points and the tie-down points."], ["Tiedowns", "At the base corners, to the maker's points, never to the bushings or the radiators."], ["Width and height", "Within the 8'6\" legal width, with the bushings setting the height."]],
      sec: "Maker's tie-down points, under 49 CFR 393.106.",
      ask: ["Nameplate weight and the overall dimensions", "The maker's lift points, tie-down points and tilt limit", "Whether it ships filled, or empty with the bushings off", "Who lifts at each end: crane, rigging crew or forklift", "Pickup and delivery site, with the pad and the access road", "The outage window and the energize date"]
    },
    poles: {
      rides: "A load of poles on a flatbed", how: "Stacked, chained at three points, with a flag on the end.",
      trailers: ["flatbed", "stepdeck", "heavyhaul"],
      head: ["assets/img/h-utility-poles-towers-1500.jpg", 1500, 1000, "", 900],
      facts: [["What moves", "Poles, crossarms, tower sections"], ["Trailers", "Flatbed, step deck, stretch, RGN"], ["Rule", "General tiedown rules, 49 CFR 393.110, and 393.87 flags"], ["Cover", "Open, with edge protection"], ["Loads by", "Crane, boom truck or forklift"]],
      ride: [["Stack", "Poles lie in layers, level, with the tapered ends alternating so the load stays flat."], ["Tiedowns", "The count goes up with the length. Edge protection goes where a chain bears on the pole."], ["Flag", "A load that hangs more than 4 feet past the rear carries a flag."], ["Width", "The stack stays within the 8'6\" legal width."]],
      sec: "Pole stacks: 49 CFR 393.106 and 393.110.",
      ask: ["The pole or part, the count and the length of the longest piece", "Weight per piece, and the coating or treatment", "How it loads and unloads: crane, boom truck or forklift", "Set dates, and the yard or right-of-way where they drop", "Whether the load hangs past the deck, and by how much", "How many trucks the line section needs"]
    },
    wind: {
      rides: "A tower section on a multi-axle trailer", how: "On two saddles, strapped over each one, the overhang flagged.",
      trailers: ["rgn", "stepdeck", "heavyhaul"],
      head: ["assets/img/h-wind-energy-1500.jpg", 1500, 1000, "", 900],
      facts: [["What moves", "Tower sections, nacelles, hubs, blades"], ["Trailers", "RGN, multi-axle heavy haul, step deck"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, with edge protection"], ["Loads by", "Crane at both ends"]],
      ride: [["Tower section", "Round, widest at the base, and long. It has to ride low to clear bridges."], ["Saddles", "Shaped blocks under the section keep it from rolling."], ["Tiedowns", "Over the section at each saddle, with edge protection under them."], ["Width and height", "A round section is as wide as it is tall. Past 8'6\" wide, it is a permit load."]],
      sec: "Saddled sections: 49 CFR 393.106.",
      ask: ["Part name, weight and the widest and longest dimensions", "Lifting points, saddles and who supplies them", "Pickup and delivery site, with the access road and the crane window", "Whether it is one piece or a set that has to arrive in order", "Anything that can come off to make it smaller", "Turbine maker's transport drawing, if you have it"]
    },
    solar: {
      rides: "Racking bundles on a flatbed", how: "In bundles, on blocking, chained over each bundle.",
      trailers: ["flatbed", "conestoga", "stepdeck"],
      head: ["assets/img/h-solar-racking-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-solar-racking-1500.jpg?v=2", 1500, 1000, "Galvanized steel posts strapped in bundles", 900],
      facts: [["What moves", "Racking, torque tubes, piles, drives"], ["Trailers", "Flatbed, conestoga, step deck"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, or conestoga for drives"], ["Loads by", "Forklift or loader"]],
      ride: [["Bundle", "Steel pieces strapped as a set, often long."], ["Blocking", "Strips under the bundle so forks can get in."], ["Tiedowns", "Over each bundle, with edge protection on the corners."], ["Width and height", "Narrow. Length and weight set the load."]],
      sec: "Banded steel: 49 CFR 393.106.",
      ask: ["What is shipping, the count and the length of the longest piece", "Weight per bundle, and how it is banded", "How it loads and unloads: forklift, loader or crane", "Site address, hours and the order the site needs the loads", "Mill ship dates and the build sequence", "Whether part of it is crated or has to stay dry"]
    },
    guardrail: {
      rides: "Guardrail bundles on a flatbed", how: "Bundled and strapped flat, with a flag where it reaches past the rear.",
      trailers: ["flatbed", "stepdeck", "hotshot"],
      head: ["assets/img/h-guardrail-highway-products-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-guardrail-highway-products-1500.jpg", 1500, 1000, "Steel guardrail along the shoulder of a highway", 900],
      facts: [["What moves", "Guardrail, posts, signs, barrier"], ["Trailers", "Flatbed, step deck for tall pieces"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Flags", "49 CFR 393.87 when it hangs past the rear"], ["Loads by", "Forklift or crane"]],
      ride: [["Bundles", "Beams are bundled and stacked flat on blocking."], ["Tiedowns", "Over the stack with edge guards. Sharp edges cut a strap."], ["Overhang", "If it reaches more than 4 feet past the rear, it gets a flag."], ["Width and height", "Narrow. Length sets the load, not width."]],
      sec: "Rail and post bundles: 49 CFR 393.106 and 393.110.",
      ask: ["Product, piece length and the number of bundles or pieces", "Weight, and how the maker bundles it", "Whether it hangs past the deck, and by how much", "Delivery site, whether it is a work zone, and the hours it is open", "Ship date and the night or day the crew sets it", "How it unloads: forklift, crane or by hand"]
    },
    nursery: {
      rides: "Rootballed trees on a flatbed", how: "Standing in rows, secured at the ball and the trunk.",
      trailers: ["flatbed", "conestoga", "stepdeck"],
      head: ["assets/img/h-nursery-landscape-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-nursery-landscape-1500.jpg", 1500, 1000, "Young trees in pots outside a nursery greenhouse", 900],
      facts: [["What moves", "Trees, shrubs, potted stock, sod"], ["Trailers", "Flatbed, conestoga"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, or covered if needed"], ["Loads by", "Forklift, loader or by hand"]],
      ride: [["Rootballs", "The weight is in the ball. It is blocked so it cannot roll."], ["Top growth", "The branches are the fragile part. They are not strapped."], ["Tiedowns", "At the ball and the trunk, never across the branches."], ["Width and height", "Height sets the route. Width is rarely the issue."]],
      sec: "Balled and potted stock: 49 CFR 393.106.",
      ask: ["What it is, the sizes, and the count", "Ball size or pot size, and the weight", "How it loads and unloads: loader, forklift or by hand", "Delivery site, the gate, and when someone is there to receive it", "Dig date and planting date", "Whether it has to be covered"]
    },
    modular: {
      rides: "A modular unit on a step deck", how: "On the lower deck, chained at the corners, wrapped for the road.",
      trailers: ["stepdeck", "rgn", "heavyhaul"],
      head: ["assets/img/h-modular-buildings-1500.jpg", 1500, 1000, "", 900],
      facts: [["What moves", "Modules, office and classroom units, restrooms"], ["Trailers", "Step deck, RGN, multi-axle heavy haul"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Wrapped by the maker, or tarped"], ["Loads by", "Crane, at the set"]],
      ride: [["Module", "A finished box. Its width sets the permits and its height sets the deck."], ["Lift points", "The maker marks where the crane lifts and where the chains go."], ["Tiedowns", "At the maker's points, with edge protection so the finish is not marked."], ["Width and height", "Past 8'6\" wide, it is a permit load."]],
      sec: "Units chained at the maker's points: 49 CFR 393.106 and 393.110. Over 8'6\" wide is a permit load, 23 CFR 658.15.",
      ask: ["Unit sizes: length, width, height and weight", "Lift points, and who supplies the spreader or the crane", "Pickup and set address, with the access and the turn-in", "Whether it is one unit or several, and the order for the set", "Wrap, tarp or bare, and any finish that cannot be marked", "Travel hour limits your city or site sets for wide units"]
    },
    boats: {
      rides: "A boat on a step deck", how: "On its cradle, strapped at both ends, kept low.",
      trailers: ["stepdeck", "rgn", "heavyhaul"],
      head: ["assets/img/h-boats-marine-1500.jpg?v=3", 1500, 1000, "", 900],
      facts: [["What moves", "Boats, hulls, pontoons, docks, lifts"], ["Trailers", "Step deck, RGN, heavy haul"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Open, or shrink-wrapped"], ["Loads by", "Crane or travel lift"]],
      ride: [["Hull", "The widest part sets the permits. A boat is often past 8'6\"."], ["Cradle", "Blocks or a cradle carry the hull so it does not rest on its keel."], ["Tiedowns", "Wide straps with edge protection, never on railings or fittings."], ["Width and height", "Past 8'6\" wide, it is a permit load."]],
      sec: "Cradle and hull: 49 CFR 393.106, with pads at every strap.",
      ask: ["Boat make, length, beam, height and weight with the cradle", "Where the straps and lift points go", "Whether it is on its own trailer, a cradle or loose", "Pickup and delivery with dates, and the crane or lift", "Shrink-wrap, cover or bare, and any fitting that cannot be marked", "Marina or yard rules on wide loads and gate times"]
    },
    playground: {
      rides: "Playground crates on a flatbed", how: "In crates and bundles, strapped over each piece.",
      trailers: ["flatbed", "conestoga", "stepdeck"],
      head: ["assets/img/h-playground-site-furnishings-1500.jpg", 1500, 1000, "", 900], photo: ["assets/img/s-playground-site-furnishings-1500.jpg", 1500, 1000, "A play structure with two towers and slides", 900],
      facts: [["What moves", "Playground gear, shade, benches, bleachers"], ["Trailers", "Flatbed, conestoga, step deck"], ["Rule", "General tiedown rules, 49 CFR 393.106"], ["Cover", "Tarped or conestoga"], ["Loads by", "Forklift, or by hand"]],
      ride: [["Crates", "Crated structures stack and ride on blocking."], ["Tall crates", "Slides and towers. The height sets the deck."], ["Posts and rails", "Long bundles that hang, and are strapped as a set."], ["Width and height", "Within the 8'6\" legal width."]],
      sec: "Crated equipment: 49 CFR 393.106.",
      ask: ["Crate and piece count, with the size and weight of each", "Which parts are one set, and the order for the install", "Whether there is a dock, a forklift, or hand unload only", "Park or school address and when a truck may enter", "Ship date and install date", "Tarped or covered, for fabric and finished parts"]
    }
  };
  var MORE = {   // tools and printed lists made for one kind of freight
    steel: [['steel-weight-calculator.html', 'Steel weight calculator'], ['shipper-checklists.html#steel', 'Printable checklist']],
    pipe: [['steel-weight-calculator.html', 'Steel pipe weight calculator']],
    precast: [['shipper-checklists.html#precast', 'Printable precast checklist']]
  };
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function add(parent) { for (var i = 1; i < arguments.length; i++) parent.appendChild(arguments[i]); return parent; }
  function link(href, text, cls) { var a = el('a', cls, text); a.setAttribute('href', href); return a; }
  function picture(p, sizes, lazy) {
    var i = el('img');
    if (lazy) { i.loading = 'lazy'; i.decoding = 'async'; }
    i.width = p[1]; i.height = p[2]; i.alt = p[3]; i.sizes = sizes;
    // the copies tools/make-photos.py cuts, by the same rule. The jpg is for a browser too old for them (site.js drops srcset when a copy fails). A copy carries its jpg's ?v=, so a changed picture is fetched again.
    i.srcset = [480, 800, 1100, 1500].filter(function (w) { return w < p[1] * .85; }).concat(p[1]).map(function (w) { return p[0].replace(/-\d+\.jpg/, '-' + w + '.webp') + ' ' + w + 'w'; }).join(', ');
    if (p[5]) i.style.objectPosition = p[5];
    i.src = p[0].replace(/-\d+\.jpg/, '-' + p[4] + '.jpg');
    return i;
  }
  function pairs(rows) {
    var dl = el('dl', 'lbs');
    rows.forEach(function (r) { add(dl, add(el('div'), el('dt', '', r[0]), el('dd', '', r[1]))); });
    return dl;
  }
  function lower(name) { return /^[A-Z]{2}/.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1); }

  // one kind of freight: the load and how it is secured, then what to have ready beside its photograph
  function freight(key) {
    var f = FREIGHT[key], name = C.PRODUCTS[key][0], page = C.PRODUCTS[key][1], box = document.createDocumentFragment();
    var top = add(el('div', 'lbt'), add(el('div', 'lbh'), el('h2', '', name), el('p', 'ln', f.rides + '. ' + f.how), el('p', 'for', 'A typical load, not a real shipment.')), pairs(f.facts));
    var ol = el('ol', 'k4');
    f.ride.forEach(function (r) { add(ol, add(el('li'), el('b', '', r[0]), el('span', '', r[1]))); });
    var ride = add(el('div', 'lbk'), el('h3', '', 'How it is secured'), ol, el('p', 'fy-sec', f.sec));
    var band = el('section', 'band tight fy-load'), pad = el('div', 'pad'), inn = el('div', 'in');
    add(box, add(band, add(pad, add(inn, add(el('article', 'lb'), top, ride)))));

    var ps = el('section', f.photo ? 'ps' : 'ps np'), tx = el('div', 'pstx'), ul = el('ul', 'hexl iask'), links = el('p', 'fy-links');
    if (f.photo) add(ps, add(el('figure'), picture(f.photo, '(max-width:1100px) 100vw, 56vw', true)));
    f.ask.forEach(function (t) { add(ul, el('li', '', t)); });
    add(links, link(page, 'The full ' + lower(name) + ' page', 'more'));
    (MORE[key] || []).forEach(function (m) { add(links, link(m[0], m[1], 'more')); });
    add(tx, el('div', 'label', name), el('h2', 'big', 'What to have ready.'), ul, links);
    if (f.photo) add(ps, tx); else add(ps, add(el('div', 'pad'), add(el('div', 'in'), tx)));
    return add(box, ps);
  }

  function fill(k) {
    var names = k.products.map(function (p) { return lower(C.PRODUCTS[p][0]); }).join(', and ');
    // with none named, every trailer that any of its kinds of freight takes, each once
    var trailers = k.trailers.length ? k.trailers : k.products.reduce(function (a, p) {
      return a.concat(FREIGHT[p].trailers.filter(function (t) { return a.indexOf(t) < 0; }));
    }, []);
    document.title = 'Open deck freight for ' + k.company + ' | Engineered Freight Group';
    $('fy-label').textContent = 'Prepared for ' + k.company;
    $('fy-h1').textContent = 'Open deck freight for ' + k.company;
    $('fy-sub').textContent = 'We put this page together for the shipping team at ' + k.company + (k.city ? ' in ' + k.city + ', ' + C.STATES[k.state] : '') +
      '. It covers ' + names + ': how it rides, the trailer it takes and what to have ready. If we have your freight wrong, tell us.';
    if (k.sentBy) { $('fy-by').textContent = 'Sent to you by ' + k.sentBy; $('fy-by').hidden = false; }
    k.products.forEach(function (p) { add($('fy-freight'), freight(p)); });
    $('fy-general').hidden = true;
    [].forEach.call(document.querySelectorAll('[data-trailer]'), function (li) { li.hidden = trailers.indexOf(li.getAttribute('data-trailer')) < 0; });
    var cards = document.querySelector('.scards');
    cards.classList.add('fy-few');
    cards.setAttribute('data-n', trailers.length);
    if (k.lanes.length) {
      k.lanes.forEach(function (x) {
        add($('fy-lanes-list'), add(el('div'), el('dt', '', x.from === x.to ? 'Within ' + C.STATES[x.from] : C.STATES[x.from] + ' to ' + C.STATES[x.to]), el('dd', '', C.SOURCES[x.source])));
      });
      $('fy-lanes').hidden = false;
    }
  }

  // the company version shows only for a link that was signed with our key. Everything else is the general page.
  var picks = C.read(location.hash);
  C.signed(picks, window.CompanyKey).then(function (ours) {
    if (ours) fill(picks);
    var photo = ours ? FREIGHT[picks.products[0]].head : ['assets/img/s-flatbed-1500.jpg?v=2', 1500, 1000, 'Steel beams stacked and chained on a flatbed load', 900];
    add($('fy-photo'), picture(photo, '(max-width:900px) 100vw, 64vw'));
    document.documentElement.setAttribute('data-fy', ours ? 'company' : 'general');
  });

  var print = $('fy-print');
  print.hidden = false;
  print.addEventListener('click', function () { window.print(); });
  // links inside this page move the view and the focus but leave the address alone, because the address holds the picks
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'), to = a && $(a.getAttribute('href').slice(1));
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView();
    to.focus({ preventScroll: true });
  });
  // another link pasted into the same tab
  window.addEventListener('hashchange', function () { location.reload(); });
})();
