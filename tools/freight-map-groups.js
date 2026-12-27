// What the freight map can be asked for. Words only: every number is made by tools/make-freight-map.js.
// The federal source sorts all goods into 42 two-digit SCTG codes and stops there. A group here is one code (concrete is two).
//   holds  what the code counts, from the 2022 SCTG list, https://www2.census.gov/programs-surveys/cfs/technical-documentation/code-list/2022%20CFS-1200.pdf
//          Checked against that booklet and the 1997 list, https://rosap.ntl.bts.gov/view/dot/54846/dot_54846_DS1.pdf, through a page reader. What that found is at the end of tools/FREIGHT-MAP.md.
//          The 2022 booklet lists windmills under 34222, machinery, and does not name wind turbines. Generating sets are 35110, electrical.
//   label  the title for a number. Every printed number carries this, never name.
//   name   for buttons and menus with no number on them. As wide as the code, but short, so it leaves things out.
//   core   true: steel, fabricated, wood, concrete and machinery, the five groups that add up to "all". It means only that. Each of them also holds freight that never rides an open deck,
//          concrete most of all (ready-mix, bulk cement and lime), so "all" is not a figure for open deck freight.
//          false: a code that also counts a lot of freight that never rides an open deck. It gets its own view with its note, and stays out of "all".
'use strict';
const GROUPS = [
  { id: 'steel', name: 'Steel and metals', codes: ['32'], core: true, official: 'Base metals', label: 'Steel, aluminum, copper and other metals in basic shapes',
    holds: 'Coil, sheet, plate, bar, rod, beams, angles, channel and wire of iron or steel, the same shapes in aluminum and copper, and metal in ingots, slabs, billets and powder.' },
  { id: 'fabricated', name: 'Metal pipe, tanks and metal goods', codes: ['33'], core: true, official: 'Articles-base metal', label: 'Metal pipe, tanks, structures and other finished metal goods',
    holds: 'Metal pipe, tube and fittings, structural and other fabricated metal, metal doors and windows, tanks and other metal containers, railway track material, fasteners, wire products, hand tools, cutlery, locks and hardware. Plastic pipe and concrete pipe are not counted here.' },
  { id: 'wood', name: 'Lumber and wood products', codes: ['26'], core: true, official: 'Wood prods.', label: 'Lumber, panels and other wood products',
    holds: 'Treated and untreated lumber, plywood, particle board and fiberboard, veneer, shingles, wood doors and windows, other building joinery, pallets, crates and wood chips.' },
  { id: 'concrete', name: 'Concrete, cement, brick and glass', codes: ['10', '31'], core: true, official: 'Nonmetal min. prods. and Building stone', label: 'Concrete, brick, glass, wallboard, cement and cut stone',
    holds: 'Precast concrete, concrete pipe, block, brick, tile, cut stone, wallboard, asphalt shingles, glass and mineral insulation. The same code also counts bulk cement, lime and ready-mix concrete, which do not ride on open decks. Gravel and crushed stone are not counted.' },
  { id: 'machinery', name: 'Machinery', codes: ['34'], core: true, official: 'Machinery', label: 'Machinery, not counting tractors and generators',
    holds: 'Machine tools, farm machinery, earth-moving and excavating machinery, lifting and handling equipment, air conditioning equipment, pumps, compressors, boilers, turbines and engines. The same code also counts valves, bearings, powered hand tools, dishwashers, laundry machines and refrigerators. Tractors and mobile cranes are counted with vehicles, and electric motors and generators with electrical equipment.' },
  { id: 'electrical', name: 'Electrical and electronic equipment', codes: ['35'], core: false, official: 'Electronics', label: 'Electrical and electronic equipment, computers included',
    holds: 'Transformers, generators, electric motors, switchgear, batteries and insulated cable. The same code also counts computers, telephones, televisions, electric stoves, microwave ovens and electronic parts. Refrigerators, dishwashers, laundry machines and powered hand tools are counted with machinery.' },
  { id: 'vehicles', name: 'Vehicles, trailers and parts', codes: ['36'], core: false, official: 'Motorized vehicles', label: 'Cars, trucks, tractors, trailers and vehicle parts',
    holds: 'Farm and track-laying tractors, trucks, truck bodies, trailers, mobile cranes and other special-purpose trucks. The same code also counts cars, buses, motorcycles, bicycles and vehicle parts. Forklifts and earth-moving machines are counted with machinery, and rail cars and aircraft with boats and containers.' },
  { id: 'boats', name: 'Boats, rail, aircraft and containers', codes: ['37'], core: false, official: 'Transport equip.', label: 'Boats, rail equipment, aircraft and shipping containers',
    holds: 'Boats, ships and floating structures, locomotives, rail cars, track fixtures and shipping containers. The same code also counts aircraft and aircraft parts.' },
  { id: 'buildings', name: 'Miscellaneous goods and prefabricated buildings', codes: ['40'], core: false, official: 'Misc. mfg. prods.', label: 'Miscellaneous manufactured goods, prefabricated buildings included',
    holds: 'Prefabricated buildings and sporting equipment. The same code also counts toys, arms and ammunition, jewelry, clocks, musical instruments, brushes and other small manufactured goods.' },
  { id: 'poles', name: 'Logs, poles and rough wood', codes: ['25'], core: false, official: 'Logs', label: 'Logs, poles and other wood in the rough',
    holds: 'Round wood treated with preservative, such as poles and piling. The same code also counts saw logs, pulpwood and firewood, which move on log trucks.' },
  { id: 'plastics', name: 'Plastics and rubber', codes: ['24'], core: false, official: 'Plastics/rubber', label: 'Plastics and rubber, resin and tires included',
    holds: 'Plastic pipe, tube, sheet and building products. The same code also counts plastic resin, packaging, household plastics, tires and other rubber goods.' },
  { id: 'nursery', name: 'Farm products and nursery stock', codes: ['03'], core: false, official: 'Other ag prods.', label: 'Farm products other than grain, feed and livestock, nursery stock included',
    holds: 'Live trees and other plants. The same code also counts vegetables, fruit, nuts, soybeans, cotton and sugar cane, which do not ride on open decks.' }
];
// The five core groups added together, for totals.all and every list called all.
const ALL = { id: 'all', name: 'The five main groups together', label: 'Metals, metal goods, wood products, machinery, and concrete, cement, glass and stone products',
  holds: 'Five federal groups added together. They include ready-mix concrete and bulk cement, which do not ride on open decks, so this is not a figure for open deck freight. Gravel and crushed stone are not counted.' };
// The first view on Home: all open deck freight together. Of the groups the industries use, the five whose goods mostly ride an open deck, each counted once however many industries share it.
// Left out, because so much of what they count moves another way: concrete (ready-mix and bulk cement), nursery (farm produce), poles (saw logs), plastics (resin, packaging and tires), vehicles (cars and parts), electrical (computers and appliances) and buildings (toys and other small goods).
// Concrete alone weighs 1.46 billion tons against 0.84 billion for these five. The page says all of this under What these figures count.
const OPEN = { id: 'open', groups: ['steel', 'fabricated', 'wood', 'machinery', 'boats'], name: 'Metals, lumber, machinery, boats and containers', label: 'Metals, metal goods, wood products, machinery, boats, rail equipment, aircraft and shipping containers',
  holds: 'Five federal groups added together, each counted once. They also hold some goods that ride in closed trailers, such as hand tools, wood pallets and home appliances. Seven groups our industries are counted in are left out, because so much of their weight moves another way: concrete with ready-mix and bulk cement, electrical equipment with computers, vehicles with cars, prefabricated buildings with toys and small goods, poles with saw logs, plastic pipe with resin and tires, and nursery stock with farm produce.',
  trailers: ['Flatbed', 'Step deck', 'Conestoga', 'RGN', 'Stretch'] };
// Every industry page and data center equipment. from: the groups its freight is counted in, first the one to show. part: where inside that code it sits. trailers: from the industry's own page.
const F = 'Flatbed', S = 'Step deck', C = 'Conestoga', R = 'RGN', H = 'Hotshot', V = 'Heavy haul', X = 'Stretch', D = 'Double drop';
const INDUSTRIES = [
  ['steel-metals-freight.html', 'Steel and metals', ['steel', 'fabricated'], 'Coil, plate, beams and bar are in steel and metals. Fabricated steel is in fabricated metal.', [F, C, X]],
  ['pipe-tube-freight.html', 'Pipe and tube', ['fabricated', 'plastics', 'concrete'], 'Metal pipe and tube are in fabricated metal. Plastic pipe is in plastics and concrete pipe is in concrete.', [F, C, S, X]],
  ['tanks-vessels-freight.html', 'Tanks and vessels', ['fabricated', 'machinery'], 'Metal tanks over 300 liters are in fabricated metal. Process machinery is in machinery.', [S, F, R, D, V]],
  ['guardrail-highway-products-freight.html', 'Guardrail and highway products', ['fabricated', 'concrete'], 'Metal rail and posts are in fabricated metal. Concrete barrier is in concrete.', [F, H, S]],
  ['formwork-scaffold-freight.html', 'Formwork and scaffold', ['fabricated', 'wood'], 'Metal frames and forms are in fabricated metal. Wood panels are in wood products.', [F, S, C, H]],
  ['solar-racking-freight.html', 'Solar racking and trackers', ['fabricated', 'electrical'], 'Metal tubes, piles and structures are in fabricated metal. Tracker motors are in electrical equipment.', [F, X, C, S]],
  ['lumber-freight.html', 'Lumber', ['wood'], 'Boards, timbers and panels are in wood products.', [F, C, H]],
  ['crane-mats-timber-freight.html', 'Crane mats and timber', ['wood'], 'Mats and timbers are in wood products.', [F, S, C, V]],
  ['utility-poles-towers-freight.html', 'Utility poles and towers', ['fabricated', 'poles', 'concrete'], 'Steel poles and tower sections are in fabricated metal, treated wood poles are in logs and rough wood, and concrete poles are in concrete.', [F, X, S, R]],
  ['building-materials-freight.html', 'Building materials', ['concrete', 'wood', 'fabricated'], 'Wallboard, asphalt shingles and block are counted with concrete. Trusses, siding and panels of wood are in wood products, and metal roofing is in fabricated metal.', [F, C, S, H]],
  ['precast-freight.html', 'Precast concrete', ['concrete'], 'Panels, vaults, barriers and box culverts are counted with concrete.', [F, S, R, V]],
  ['brick-block-pavers-freight.html', 'Brick, block and pavers', ['concrete'], 'Brick, block, pavers and cut stone are counted with concrete.', [F, S, C, H]],
  ['machinery-freight.html', 'Machinery', ['machinery'], 'Machine tools, presses and process equipment are in machinery.', [F, S, C, R]],
  ['agricultural-equipment-freight.html', 'Agricultural equipment', ['machinery', 'vehicles'], 'Combines, planters and other farm machines are in machinery. Tractors are in vehicles.', [R, S, F, V]],
  ['equipment-rental-freight.html', 'Equipment rental', ['machinery', 'electrical', 'vehicles'], 'Excavators, loaders and lifts are in machinery. Generators are in electrical equipment, and track-laying tractors and mobile cranes are in vehicles.', [R, S, F, H]],
  ['aggregates-crushing-equipment-freight.html', 'Aggregates and crushing equipment', ['machinery'], 'Crushers, screens and stackers are in machinery.', [R, S, F, V]],
  ['hvac-rooftop-units-freight.html', 'HVAC and rooftop units', ['machinery'], 'Rooftop units, chillers and air handlers are in machinery.', [F, S, C, R]],
  ['conveyors-material-handling-freight.html', 'Conveyors and material handling', ['machinery'], 'Conveyors and other handling machinery are in machinery. The source does not say where steel racking is counted.', [F, S, C, X]],
  ['transformers-electrical-freight.html', 'Transformers and electrical', ['electrical', 'fabricated'], 'Transformers, switchgear and generators are in electrical equipment. Substation steel is in fabricated metal.', [S, R, F, C]],
  ['data-center-freight.html', 'Data center equipment', ['electrical', 'machinery'], 'Generators, transformers and switchgear are in electrical equipment. Chillers and air handlers are in machinery.', [F, S, R, C]],
  ['wind-energy-freight.html', 'Wind and energy', ['fabricated', 'electrical', 'machinery'], 'Metal tower sections are in fabricated metal and generators are in electrical equipment. The federal list puts windmills with machinery and does not name wind turbines.', [R, V, S, F]],
  ['truck-bodies-trailers-freight.html', 'Truck bodies and trailers', ['vehicles'], 'Truck bodies, trailers and trucks are in vehicles.', [F, S, R]],
  ['boats-marine-freight.html', 'Boats and marine', ['boats'], 'Boats and floating structures are counted with rail equipment, aircraft and containers.', [S, R, F, C]],
  ['containers-storage-units-freight.html', 'Containers and portable storage', ['boats', 'buildings'], 'Shipping containers are counted with boats, rail equipment and aircraft. Site offices are prefabricated buildings, counted with miscellaneous manufactured goods.', [S, R, F, H]],
  ['modular-buildings-freight.html', 'Modular buildings', ['buildings'], 'Prefabricated buildings are counted with miscellaneous manufactured goods.', [S, R, V]],
  ['playground-site-furnishings-freight.html', 'Playground and site furnishings', ['buildings', 'fabricated'], 'The source does not name playground equipment. The nearest codes are miscellaneous manufactured goods and fabricated metal.', [F, C, S, H]],
  ['nursery-landscape-freight.html', 'Nursery and landscape', ['nursery', 'concrete'], 'Live trees and plants are a small part of farm products. Pavers and cut stone are counted with concrete.', [F, H, C, S]]
].map(r => ({ page: r[0], name: r[1], from: r[2], part: r[3], trailers: r[4] }));

// The metro areas of the source. An area that crosses a state line is cut into one zone for each state there; the map adds together the pieces the source gives. Some pieces are not given and stay in their own state's area, so print the state letters with the name.
// id: [name, zones, latitude and longitude of the main city]. The dot sits on the main city, because the middle of an area like Los Angeles is desert. tools/make-freight-areas.js checks that each dot is inside its own zone.
const METROS = {
  birmingham: ['Birmingham', '011', 33.52, -86.80], mobile: ['Mobile', '012', 30.69, -88.04], phoenix: ['Phoenix', '041', 33.45, -112.07], tucson: ['Tucson', '042', 32.22, -110.97],
  'los-angeles': ['Los Angeles', '061', 34.05, -118.24], sacramento: ['Sacramento', '062', 38.58, -121.49], 'san-diego': ['San Diego', '063', 32.72, -117.16], 'san-francisco': ['San Francisco', '064', 37.77, -122.42], fresno: ['Fresno', '065', 36.74, -119.79],
  denver: ['Denver', '081', 39.74, -104.99], hartford: ['Hartford', '091', 41.76, -72.68], 'new-york': ['New York', '363 341 092', 40.71, -74.00], philadelphia: ['Philadelphia', '421 342 101', 39.95, -75.16], washington: ['Washington', '111 242 513', 38.90, -77.03],
  jacksonville: ['Jacksonville', '121', 30.33, -81.66], miami: ['Miami', '122', 25.77, -80.20], orlando: ['Orlando', '123', 28.54, -81.38], tampa: ['Tampa', '124', 27.95, -82.46], atlanta: ['Atlanta', '131', 33.75, -84.39], savannah: ['Savannah', '132', 32.08, -81.10],
  honolulu: ['Honolulu', '151', 21.32, -157.85], chicago: ['Chicago', '171 181', 41.88, -87.63], 'st-louis': ['St. Louis', '292 172', 38.63, -90.20], indianapolis: ['Indianapolis', '182', 39.77, -86.16], 'fort-wayne': ['Fort Wayne', '183', 41.08, -85.14], 'des-moines': ['Des Moines', '191', 41.59, -93.62],
  'kansas-city': ['Kansas City', '291 201', 39.10, -94.58], wichita: ['Wichita', '202', 37.69, -97.34], cincinnati: ['Cincinnati', '391 211', 39.10, -84.51], louisville: ['Louisville', '212', 38.25, -85.76], 'baton-rouge': ['Baton Rouge', '221', 30.45, -91.15], 'lake-charles': ['Lake Charles-Jennings', '222', 30.23, -93.22], 'new-orleans': ['New Orleans', '223', 29.95, -90.08],
  baltimore: ['Baltimore', '241', 39.29, -76.61], boston: ['Boston', '251 331 441', 42.36, -71.06], detroit: ['Detroit', '261', 42.33, -83.05], 'grand-rapids': ['Grand Rapids', '262', 42.96, -85.67], minneapolis: ['Minneapolis-St. Paul', '271', 44.98, -93.27], omaha: ['Omaha', '311', 41.26, -95.94], 'las-vegas': ['Las Vegas', '321', 36.17, -115.14],
  albany: ['Albany', '361', 42.65, -73.76], buffalo: ['Buffalo', '362', 42.89, -78.88], rochester: ['Rochester', '364', 43.16, -77.61], charlotte: ['Charlotte', '371', 35.23, -80.84], greensboro: ['Greensboro', '372', 36.07, -79.79], raleigh: ['Raleigh-Durham', '373', 35.78, -78.64],
  cleveland: ['Cleveland', '392', 41.49, -81.68], columbus: ['Columbus', '393', 39.96, -83.00], dayton: ['Dayton', '394', 39.76, -84.19], toledo: ['Toledo', '395', 41.65, -83.54], 'oklahoma-city': ['Oklahoma City', '401', 35.47, -97.52], tulsa: ['Tulsa', '402', 36.15, -95.99], portland: ['Portland', '411 532', 45.52, -122.67],
  pittsburgh: ['Pittsburgh', '422', 40.44, -79.99], allentown: ['Allentown', '423', 40.60, -75.48], charleston: ['Charleston', '451', 32.80, -79.95], greenville: ['Greenville', '452', 34.85, -82.39], memphis: ['Memphis', '471', 35.14, -90.04], nashville: ['Nashville', '472', 36.17, -86.78], knoxville: ['Knoxville', '473', 35.96, -83.92],
  austin: ['Austin', '481', 30.27, -97.74], beaumont: ['Beaumont', '482', 30.08, -94.12], 'corpus-christi': ['Corpus Christi', '483', 27.80, -97.41], dallas: ['Dallas-Fort Worth', '484', 32.78, -96.80], 'el-paso': ['El Paso', '485', 31.76, -106.47], houston: ['Houston', '486', 29.76, -95.37], laredo: ['Laredo', '487', 27.52, -99.50], 'san-antonio': ['San Antonio', '488', 29.42, -98.49],
  'salt-lake-city': ['Salt Lake City', '491', 40.76, -111.89], richmond: ['Richmond', '511', 37.54, -77.44], 'virginia-beach': ['Virginia Beach-Norfolk', '512', 36.85, -76.29], seattle: ['Seattle', '531', 47.61, -122.33], milwaukee: ['Milwaukee', '551', 43.04, -87.91]
};
// Zones whose borders were redrawn between the 2017 and 2022 surveys so much that a road distance from the older file does not hold: new in 2022, less than 60 percent the same ground, or, for Remainder of Ohio (399), the old zone with a whole metro area, Toledo, taken out of it.
const NO_MILES = ['191', '199', '395', '399', '423'];
module.exports = { GROUPS, ALL, OPEN, INDUSTRIES, METROS, NO_MILES };
