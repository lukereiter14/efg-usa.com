// A likely list of states between two cities, for the permit and oversize center (portal-tool-states.html). It is a starting point for a person to correct, never a legal route.
// Towns come from assets/load-map-data.js, the file the load map already uses. The roads below are the main highways, written as the cities they join, in order. A ~ in front marks a smaller road, counted a little longer than it is.
// Two cities in a row are always in the same state or in states that touch (tools/test-permit-center.js checks it), so the states of the cities are the states crossed.
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.EFGPermitRoute = make();
})(this, function () {
  'use strict';
  var NAMES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  var NEXT = { AL: 'FL GA MS TN', AK: '', AZ: 'CA CO NV NM UT', AR: 'LA MS MO OK TN TX', CA: 'AZ NV OR', CO: 'AZ KS NE NM OK UT WY', CT: 'MA NY RI', DE: 'MD NJ PA', DC: 'MD VA', FL: 'AL GA', GA: 'AL FL NC SC TN', HI: '', ID: 'MT NV OR UT WA WY', IL: 'IN IA KY MO WI', IN: 'IL KY MI OH', IA: 'IL MN MO NE SD WI', KS: 'CO MO NE OK', KY: 'IL IN MO OH TN VA WV', LA: 'AR MS TX', ME: 'NH', MD: 'DE PA VA WV DC', MA: 'CT NH NY RI VT', MI: 'IN OH WI', MN: 'IA ND SD WI', MS: 'AL AR LA TN', MO: 'AR IL IA KS KY NE OK TN', MT: 'ID ND SD WY', NE: 'CO IA KS MO SD WY', NV: 'AZ CA ID OR UT', NH: 'ME MA VT', NJ: 'DE NY PA', NM: 'AZ CO OK TX', NY: 'CT MA NJ PA VT', NC: 'GA SC TN VA', ND: 'MN MT SD', OH: 'IN KY MI PA WV', OK: 'AR CO KS MO NM TX', OR: 'CA ID NV WA', PA: 'DE MD NJ NY OH WV', RI: 'CT MA', SC: 'GA NC', SD: 'IA MN MT NE ND WY', TN: 'AL AR GA KY MS MO NC VA', TX: 'AR LA NM OK', UT: 'AZ CO ID NV WY', VT: 'MA NH NY', VA: 'KY MD NC TN WV DC', WA: 'ID OR', WV: 'KY MD OH PA VA', WI: 'IL IA MI MN', WY: 'CO ID MT NE SD UT' };
  var ROADS = [
    'Seattle WA|Olympia WA|Portland OR|Salem OR|Eugene OR|Medford OR|Redding CA|Sacramento CA|Stockton CA|Fresno CA|Bakersfield CA|Los Angeles CA|San Diego CA',
    'San Diego CA|El Centro CA|Yuma AZ|Casa Grande AZ', 'San Diego CA|San Bernardino CA|Barstow CA|Las Vegas NV|Mesquite NV|Beaver Dam AZ|St. George UT|Cedar City UT|Provo UT|Salt Lake City UT|Ogden UT|Pocatello ID|Idaho Falls ID|Butte MT|Helena MT|Great Falls MT',
    'Bakersfield CA|Barstow CA|Needles CA|Kingman AZ|Flagstaff AZ|Gallup NM|Albuquerque NM|Tucumcari NM|Amarillo TX|Elk City OK|Oklahoma City OK|Fort Smith AR|Little Rock AR|West Memphis AR|Memphis TN|Jackson TN|Nashville TN|Cookeville TN|Knoxville TN|Asheville NC|Statesville NC|Greensboro NC|Durham NC|Raleigh NC|Wilmington NC',
    'Los Angeles CA|San Bernardino CA|Indio CA|Blythe CA|Phoenix AZ|Casa Grande AZ|Tucson AZ|Lordsburg NM|Las Cruces NM|El Paso TX|Fort Stockton TX|San Antonio TX|Houston TX|Beaumont TX|Lake Charles LA|Lafayette LA|Baton Rouge LA|Hammond LA|Slidell LA|Gulfport MS|Mobile AL|Pensacola FL|Marianna FL|Tallahassee FL|Lake City FL|Jacksonville FL',
    'Baton Rouge LA|New Orleans LA|Slidell LA', 'Phoenix AZ|Flagstaff AZ', '~Flagstaff AZ|Page AZ|Kanab UT|Richfield UT', 'Phoenix AZ|Wickenburg AZ|Kingman AZ|Boulder City NV|Las Vegas NV',
    'El Paso TX|Pecos TX|Midland TX|Abilene TX|Fort Worth TX|Dallas TX|Longview TX|Shreveport LA|Monroe LA|Vicksburg MS|Jackson MS|Meridian MS|Tuscaloosa AL|Birmingham AL|Atlanta GA|Augusta GA|Columbia SC|Florence SC', 'Fort Stockton TX|Pecos TX',
    'Memphis TN|Olive Branch MS|Tupelo MS|Birmingham AL', 'Marion IL|Paducah KY|Clarksville TN|Nashville TN|Murfreesboro TN|Trenton GA|Chattanooga TN',
    'Las Cruces NM|Albuquerque NM|Santa Fe NM|Raton NM|Pueblo CO|Colorado Springs CO|Denver CO|Fort Collins CO|Cheyenne WY|Casper WY|Buffalo WY',
    '~Asheville NC|Shelby NC|Charlotte NC', 'Kingsport TN|Asheville NC|Spartanburg SC|Columbia SC|Charleston SC', 'Midland TX|Lubbock TX|Amarillo TX|Dumas TX|Clayton NM|Raton NM', '~Dumas TX|Boise City OK|Lamar CO|Limon CO', 'Amarillo TX|Wichita Falls TX|Fort Worth TX', 'Abilene TX|Lubbock TX',
    'Kansas City MO|St. Joseph MO|Council Bluffs IA|Sioux City IA|Sioux Falls SD|Fargo ND|Grand Forks ND', 'Dallas TX|Texarkana TX|Little Rock AR',
    'Laredo TX|San Antonio TX|Austin TX|Waco TX|Fort Worth TX|Ardmore OK|Oklahoma City OK|Wichita KS|Emporia KS|Kansas City KS|Kansas City MO|Des Moines IA|Albert Lea MN|Minneapolis MN|Duluth MN', 'Waco TX|Dallas TX|Ardmore OK', 'Emporia KS|Topeka KS', 'Wichita KS|Salina KS',
    'San Antonio TX|Corpus Christi TX|Brownsville TX|McAllen TX|Laredo TX', 'Laredo TX|Victoria TX|Houston TX', 'Corpus Christi TX|Victoria TX',
    'Bloomington IL|Rockford IL|Madison WI|Wausau WI|Ironwood MI', 'Wichita Falls TX|Lawton OK|Oklahoma City OK|Tulsa OK|Joplin MO|Springfield MO|Rolla MO|St. Louis MO',
    'Kansas City MO|Joplin MO|Fayetteville AR|Fort Smith AR|Texarkana AR|Shreveport LA|Alexandria LA|Lafayette LA', 'Texarkana TX|Texarkana AR',
    'New Orleans LA|Hammond LA|Jackson MS|Grenada MS|Memphis TN|West Memphis AR|Blytheville AR|Sikeston MO|St. Louis MO|Belleville IL|Springfield IL|Bloomington IL|Joliet IL|Chicago IL',
    'Sikeston MO|Cairo IL|Marion IL|Mount Vernon IL|Effingham IL|Champaign IL|Kankakee IL|Chicago IL', 'Slidell LA|Hattiesburg MS|Meridian MS', 'Birmingham AL|Gadsden AL|Trenton GA|Chattanooga TN',
    'Belleville IL|Mount Vernon IL|Evansville IN|New Albany IN|Louisville KY|Lexington KY|Huntington WV|Charleston WV|Beckley WV|Staunton VA|Charlottesville VA|Richmond VA|Norfolk VA', 'Frankfort KY|Louisville KY',
    'Mobile AL|Montgomery AL|Birmingham AL|Decatur AL|Nashville TN|Bowling Green KY|Elizabethtown KY|Louisville KY|Jeffersonville IN|Indianapolis IN|Lafayette IN|Gary IN', 'New Albany IN|Jeffersonville IN', 'Decatur AL|Huntsville AL|Chattanooga TN',
    'Morgantown WV|Cumberland MD|Hancock MD|Hagerstown MD', 'Paducah KY|Madisonville KY|Henderson KY|Evansville IN|Bloomington IN|Indianapolis IN|Fort Wayne IN|Coldwater MI|Lansing MI|Flint MI|Port Huron MI', 'Paducah KY|Elizabethtown KY|Lexington KY',
    'Cedar City UT|Richfield UT|Price UT|Grand Junction CO|Denver CO|Limon CO|Goodland KS|Salina KS|Topeka KS|Kansas City KS|Kansas City MO|Columbia MO|St. Louis MO|Belleville IL|Effingham IL|Terre Haute IN|Indianapolis IN|Richmond IN|Dayton OH|Columbus OH|Zanesville OH|Wheeling WV|Washington PA|Greensburg PA|Somerset PA|Bedford PA|Hancock MD|Hagerstown MD|Frederick MD|Baltimore MD',
    'Louisville KY|Florence KY|Cincinnati OH|Columbus OH|Mansfield OH|Cleveland OH', 'Hannibal MO|Springfield IL|Decatur IL|Champaign IL', 'Hannibal MO|St. Joseph MO', 'Cincinnati OH|Indianapolis IN|Champaign IL|Bloomington IL|Peoria IL|Moline IL|Davenport IA',
    'Miami FL|Fort Myers FL|Tampa FL|Ocala FL|Gainesville FL|Lake City FL|Valdosta GA|Macon GA|Atlanta GA|Dalton GA|Chattanooga TN|Knoxville TN|London KY|Lexington KY|Florence KY|Cincinnati OH|Dayton OH|Lima OH|Toledo OH|Monroe MI|Detroit MI|Flint MI|Saginaw MI|Gaylord MI|St. Ignace MI|Sault Ste. Marie MI',
    'Cleveland OH|Akron OH|Canton OH|Marietta OH|Parkersburg WV|Charleston WV|Beckley WV|Bluefield WV|Wytheville VA|Mount Airy NC|Statesville NC|Charlotte NC|Rock Hill SC|Columbia SC',
    'Harrisburg PA|Allentown PA|Phillipsburg NJ|Newark NJ', 'Erie PA|Pittsburgh PA|Washington PA|Morgantown WV|Clarksburg WV|Charleston WV',
    'San Francisco CA|Oakland CA|Sacramento CA|Reno NV|Winnemucca NV|Elko NV|Salt Lake City UT|Evanston WY|Rock Springs WY|Rawlins WY|Laramie WY|Cheyenne WY|Sidney NE|North Platte NE|Grand Island NE|York NE|Lincoln NE|Omaha NE|Council Bluffs IA|Des Moines IA|Iowa City IA|Davenport IA|Moline IL|Joliet IL|Gary IN|South Bend IN|Toledo OH|Elyria OH|Cleveland OH|Youngstown OH|DuBois PA|Bloomsburg PA|Stroudsburg PA|Newark NJ|New York City NY', 'Elyria OH|Akron OH|Youngstown OH', 'Chicago IL|Gary IN', 'Oakland CA|Stockton CA',
    'Youngstown OH|Pittsburgh PA|Greensburg PA', 'Bedford PA|Carlisle PA|Harrisburg PA|Lancaster PA|Philadelphia PA', 'Denver CO|Fort Morgan CO|Sidney NE',
    'Knoxville TN|Morristown TN|Kingsport TN|Bristol TN|Wytheville VA|Roanoke VA|Staunton VA|Winchester VA|Martinsburg WV|Hagerstown MD|Chambersburg PA|Carlisle PA|Harrisburg PA|Hazleton PA|Scranton PA|Binghamton NY|Syracuse NY|Watertown NY',
    'Ellensburg WA|Yakima WA|Kennewick WA|Hermiston OR', 'Kennewick WA|Spokane WA', 'Baltimore MD|York PA|Harrisburg PA', 'Portland OR|The Dalles OR|Hermiston OR|Pendleton OR|Ontario OR|Boise ID|Twin Falls ID|Pocatello ID', 'Twin Falls ID|Ogden UT|Evanston WY',
    'Scranton PA|Port Jervis NY|Newburgh NY|Danbury CT|Waterbury CT|Hartford CT|Sturbridge MA|Worcester MA', 'Montgomery AL|Auburn AL|LaGrange GA|Atlanta GA|Greenville SC|Spartanburg SC|Charlotte NC|Greensboro NC|Durham NC|Petersburg VA',
    'Erie PA|Jamestown NY|Corning NY|Binghamton NY|Albany NY', 'Binghamton NY|Middletown NY|Newburgh NY', 'New York City NY|Newburgh NY|Albany NY|Plattsburgh NY', 'Newark NJ|Newburgh NY', 'Concord NH|Lebanon NH|Montpelier VT|Burlington VT',
    'Seattle WA|Ellensburg WA|Spokane WA|Coeur d\'Alene ID|Missoula MT|Butte MT|Bozeman MT|Billings MT|Sheridan WY|Buffalo WY|Gillette WY|Rapid City SD|Mitchell SD|Sioux Falls SD|Worthington MN|Albert Lea MN|La Crosse WI|Madison WI|Rockford IL|Chicago IL',
    'Cleveland OH|Erie PA|Buffalo NY|Rochester NY|Syracuse NY|Utica NY|Albany NY|Pittsfield MA|Springfield MA|Sturbridge MA|Worcester MA|Boston MA', 'New Haven CT|Hartford CT|Springfield MA|Brattleboro VT|White River Junction VT|St. Johnsbury VT', 'White River Junction VT|Lebanon NH',
    'Boston MA|Manchester NH|Concord NH|Littleton NH|St. Johnsbury VT', 'Billings MT|Miles City MT|Glendive MT|Dickinson ND|Bismarck ND|Jamestown ND|Fargo ND|Moorhead MN|St. Cloud MN|Minneapolis MN|Eau Claire WI|Tomah WI|Madison WI|Milwaukee WI|Kenosha WI|Chicago IL', 'La Crosse WI|Tomah WI',
    'Gary IN|Benton Harbor MI|Kalamazoo MI|Battle Creek MI|Jackson MI|Ann Arbor MI|Detroit MI|Port Huron MI', 'Benton Harbor MI|Holland MI|Grand Rapids MI|Lansing MI|Detroit MI', 'Muskegon MI|Grand Rapids MI|Cadillac MI|Traverse City MI', 'Cadillac MI|Gaylord MI', 'South Bend IN|Three Rivers MI|Kalamazoo MI|Grand Rapids MI', 'South Bend IN|Benton Harbor MI', 'Coldwater MI|Battle Creek MI', 'Flint MI|Ann Arbor MI|Toledo OH', 'Lansing MI|Jackson MI', 'Muskegon MI|Holland MI', 'Lansing MI|Mount Pleasant MI|Gaylord MI',
    'Miami FL|Fort Pierce FL|Daytona Beach FL|Jacksonville FL|Savannah GA|Florence SC|Fayetteville NC|Rocky Mount NC|Petersburg VA|Richmond VA|Fredericksburg VA|Alexandria VA|Bowie MD|Baltimore MD|Newark DE|Wilmington DE|Cherry Hill NJ|New Brunswick NJ|Newark NJ',
    'Wilmington DE|Philadelphia PA', '~Philadelphia PA|Trenton NJ|New Brunswick NJ', 'New York City NY|Stamford CT|New Haven CT|New London CT|Providence RI|Boston MA|Portsmouth NH|Portland ME|Bangor ME|Houlton ME', 'Stamford CT|Danbury CT', 'Worcester MA|Providence RI', 'Frederick MD|Rockville MD|Alexandria VA', 'Winchester VA|Manassas VA|Alexandria VA',
    'Daytona Beach FL|Orlando FL|Tampa FL', 'Fort Pierce FL|Orlando FL|Ocala FL', 'Milwaukee WI|Green Bay WI|Escanaba MI|Marquette MI', 'Escanaba MI|St. Ignace MI', 'Duluth MN|Superior WI|Ashland WI|Ironwood MI|Marquette MI|Sault Ste. Marie MI', 'Superior WI|Eau Claire WI', 'Wausau WI|Green Bay WI', 'Milwaukee WI|Appleton WI|Green Bay WI',
    'Fort Wayne IN|Lima OH', 'Toledo OH|Findlay OH|Columbus OH', 'Fort Wayne IN|Toledo OH', '~Columbus OH|Portsmouth OH|Ashland KY|Huntington WV', 'Columbus OH|Gallipolis OH|Charleston WV', 'Iowa City IA|Keokuk IA|Hannibal MO|St. Louis MO', '~Iowa City IA|Cedar Rapids IA|Waterloo IA|Albert Lea MN', '~Waterloo IA|Dubuque IA|Rockford IL', '~Waterloo IA|Fort Dodge IA|Sioux City IA',
    '~Dallas TX|Durant OK|McAlester OK|Muskogee OK|Vinita OK|Joplin MO', 'Muskogee OK|Tulsa OK', '~El Paso TX|Alamogordo NM|Tucumcari NM|Dalhart TX|Guymon OK|Liberal KS|Wichita KS', '~Salina KS|York NE|Norfolk NE|Yankton SD|Sioux Falls SD', '~Rapid City SD|Belle Fourche SD|Bowman ND|Dickinson ND|Williston ND|Minot ND|Bismarck ND', 'Minot ND|Grand Forks ND', '~Rapid City SD|Pierre SD|Aberdeen SD|Jamestown ND',
    'Missoula MT|Kalispell MT', '~Coeur d\'Alene ID|Lewiston ID|McCall ID|Boise ID', 'Winnemucca NV|Ontario OR', '~Twin Falls ID|Elko NV|Ely NV|Las Vegas NV', '~Reno NV|Fallon NV|Tonopah NV|Las Vegas NV', '~Redding CA|Klamath Falls OR|Bend OR|The Dalles OR|Yakima WA', '~Bend OR|Burns OR|Ontario OR', 'Ellensburg WA|Wenatchee WA',
    '~Albuquerque NM|Farmington NM|Durango CO|Cortez CO', '~Gallup NM|Shiprock NM|Cortez CO|Moab UT|Price UT|Provo UT', 'Casper WY|Rawlins WY', '~Casper WY|Thermopolis WY|Cody WY|Billings MT', '~Rock Springs WY|Jackson WY|Idaho Falls ID', '~Rapid City SD|Chadron NE|Scottsbluff NE|Cheyenne WY',
    'Little Rock AR|Jonesboro AR|Poplar Bluff MO|St. Louis MO', '~Springfield MO|Harrison AR|Little Rock AR', 'Roanoke VA|Martinsville VA|Greensboro NC', 'Greensboro NC|Danville VA|Lynchburg VA|Charlottesville VA', 'Norfolk VA|Emporia VA|Petersburg VA', 'Emporia VA|Rocky Mount NC', 'Raleigh NC|Rocky Mount NC', 'Raleigh NC|Fayetteville NC', 'Charlottesville VA|Manassas VA', 'Wilmington NC|Florence SC', 'Charleston SC|Savannah GA', 'Macon GA|Savannah GA',
    'Montgomery AL|Columbus GA|Macon GA', 'Columbus GA|LaGrange GA', 'Montgomery AL|Dothan AL|Marianna FL', 'Jackson MS|Hattiesburg MS|Gulfport MS', 'Hattiesburg MS|Mobile AL', 'Dallas TX|Huntsville TX|Houston TX', 'Houston TX|Nacogdoches TX|Longview TX|Texarkana TX', 'Austin TX|Houston TX', 'Harrisburg PA|Williamsport PA|Corning NY|Rochester NY', 'Bedford PA|Altoona PA|State College PA|Bloomsburg PA', '~DuBois PA|Bradford PA|Buffalo NY', 'Philadelphia PA|Allentown PA|Scranton PA', 'Philadelphia PA|Cherry Hill NJ|Atlantic City NJ',
    '~Wilmington DE|Dover DE|Salisbury MD|Exmore VA', 'Baltimore MD|Annapolis MD|Easton MD|Salisbury MD', '~Burlington VT|Rutland VT|Bennington VT|Albany NY', 'Minneapolis MN|Mankato MN|Worthington MN', 'Duluth MN|Bemidji MN|Grand Forks ND', 'Minneapolis MN|Rochester MN|La Crosse WI', 'Quincy IL|Springfield IL', 'Quincy IL|Hannibal MO'
  ];
  var MILE = .609;      // miles in one step of the town map
  // Long Island and the far shore of Delaware Bay: close on the map, with water between
  function water(a, b) {
    var k = [a.state, b.state].sort().join(), ny = a.state === 'NY' ? a : b, nj = a.state === 'NJ' ? a : b;
    return k === 'CT,NY' && ny.x > 4352 && ny.y > 1079 - (ny.x - 4349) / 2 || k === 'DE,NJ' && nj.y > 1290;
  }
  function touch(a, b) { return a === b || (' ' + NEXT[a] + ' ').indexOf(' ' + b + ' ') >= 0; }
  function want(s) { return String(s).toLowerCase().replace(/[^a-z]/g, '').replace(/^saint(?=.)/, 'st').replace(/^sault(st|saint|sainte|ste)(?=marie)/, 'saultste').replace(/^mount(?=.)/, 'mt').replace(/^ft(?=.)/, 'fort').replace(/^newyork$/, 'newyorkcity').replace(/^nyc$/, 'newyorkcity').replace(/^washingtondc$/, 'washington'); }
  var CODES = Object.keys(NAMES), BYNAME = {}, LONG = CODES.map(function (c) { BYNAME[NAMES[c].toLowerCase()] = c; return NAMES[c].toLowerCase(); }).sort(function (a, b) { return b.length - a.length; });
  BYNAME['washington dc'] = 'DC';
  var AWAY = /(?:^|[,\s])(?:canada|mexico|ontario|quebec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick|newfoundland|on|qc|bc|ab|mb|sk|ns|nb|nl|pe|mx)$/i;

  // "Grand Rapids, MI", "Grand Rapids Michigan 49503", "Reno". Returns {city, state} with state '' when none was typed; away: not in the US
  function read(text) {
    var t = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().replace(/,?\s*(?:usa|u\.s\.a\.|united states)$/i, '').replace(/([^\s\d,])?[,\s]+\d{5}(?:-\d{4})?$/, '$1').trim(), m, i, low;
    if (!t) return null;
    if (/\bd\.? ?c\.?$/i.test(t)) return { city: t.replace(/[,\s]*\bd\.? ?c\.?$/i, '').trim() || 'Washington', state: 'DC' };
    low = t.toLowerCase().replace(/\.$/, '');
    if ((m = /^(.*\S)[,\s]+([a-z]{2})$/.exec(low)) && NAMES[m[2].toUpperCase()]) return { city: t.slice(0, m[1].length).replace(/[,\s]+$/, ''), state: m[2].toUpperCase() };
    for (i = 0; i < LONG.length; i++) if (low.length > LONG[i].length + 1 && low.slice(-LONG[i].length) === LONG[i] && /[,\s]/.test(low.charAt(low.length - LONG[i].length - 1))) {
      // "Kansas, Oklahoma" names two states; a city can still carry a state's name, like Nevada, Missouri
      return { city: t.slice(0, low.length - LONG[i].length).replace(/[,\s]+$/, ''), state: BYNAME[LONG[i]] };
    }
    if (/,/.test(t) && AWAY.test(low) || /\b(?:canada|mexico)$/.test(low) && /\S\s+\S/.test(low)) return { city: t, state: '', away: true };
    return { city: t.replace(/[,\s]+$/, ''), state: '' };
  }
  function xy(t) { var n = t.length - 6; return { x: parseInt(t.slice(n, n + 3), 36), y: parseInt(t.slice(n + 3), 36) }; }
  function town(towns, city, state) {
    var w = want(city), list = (towns[state] || '').split('|'), i, n;
    if (!w) return null;
    for (i = 0; i < list.length; i++) { n = want(list[i].slice(0, -6)); if (n === w) { var p = xy(list[i]); p.state = state; return p; } }
    return null;
  }
  // where a typed place is. ask: true when only the person can say which state (bare: a state was typed and no city). A town that is not on the map still has a state: it is put in the middle of it, and rough says so
  function place(towns, text, state) {
    var p = read(text); if (!p) return null;
    if (p.away) return p;
    if (!p.state && state) p.state = state;
    if (!p.state) {
      var hits = towns ? CODES.filter(function (c) { return town(towns, p.city, c); }) : [];
      if (hits.length !== 1) { p.ask = true; p.bare = !hits.length && !!BYNAME[p.city.toLowerCase()]; return p; }
      p.state = hits[0];
    }
    var at = towns && town(towns, p.city, p.state);
    if (!at && towns) {
      var all = towns[p.state].split('|').map(xy); p.rough = true;
      at = { x: all.reduce(function (n, q) { return n + q.x; }, 0) / all.length, y: all.reduce(function (n, q) { return n + q.y; }, 0) / all.length };
    }
    if (at) { p.x = at.x; p.y = at.y; }
    return p;
  }
  function far(a, b) { return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) * MILE; }
  var net = null, netOf = null;
  function graph(towns) {
    if (netOf === towns) return net;
    var g = {}; netOf = towns;
    ROADS.forEach(function (r) {
      var was = '', slow = r.charAt(0) === '~' ? 1.15 : 1;
      r.replace('~', '').split('|').forEach(function (k) {
        if (!g[k]) { var p = town(towns, k.slice(0, -3), k.slice(-2)); if (!p) return; p.to = {}; g[k] = p; }
        if (was) { var d = far(g[was], g[k]) * slow; g[was].to[k] = d; g[k].to[was] = d; } was = k;
      });
    });
    return (net = g);
  }
  // The states from a to b, in order, each one once. Empty in between when we cannot say: Alaska, Hawaii, or no map
  function states(towns, a, b) {
    if (a.state === b.state) return { list: [a.state], sure: true };
    var ends = [a.state, b.state];
    if (!towns || a.x == null || b.x == null || !NEXT[a.state] || !NEXT[b.state]) return { list: ends, sure: false };
    var g = graph(towns), dist = { A: 0 }, from = {}, done = {}, k, best;
    function near(p) {      // the way to the first main road: a few in the same state, and one just over the line
      var out = {}, mine = Object.keys(g).filter(function (h) { return g[h].state === p.state; }).sort(function (x, y) { return far(p, g[x]) - far(p, g[y]); }).slice(0, 4);
      mine.forEach(function (h) { out[h] = far(p, g[h]) * 1.3; });
      Object.keys(g).forEach(function (h) { var d = far(p, g[h]); if (g[h].state !== p.state && d < 45 && touch(g[h].state, p.state) && !water(p, g[h])) out[h] = d * 1.4; });
      return out;
    }
    var on = near(a), off = near(b);
    if (touch(a.state, b.state) && far(a, b) < 45 && !water(a, b)) on.B = far(a, b) * 1.3;
    for (;;) {
      best = null; for (k in dist) if (!done[k] && (best === null || dist[k] < dist[best])) best = k;
      if (best === null || best === 'B') break;
      done[best] = true;
      var go = best === 'A' ? on : g[best].to; for (k in go) step(k, go[k]);
      if (best !== 'A' && off[best] != null) step('B', off[best]);
    }
    function step(to, d) { if (dist[to] == null || dist[best] + d < dist[to]) { dist[to] = dist[best] + d; from[to] = best; } }
    if (dist.B == null) return { list: ends, sure: false };
    var way = [b.state]; for (k = from.B; k && k !== 'A'; k = from[k]) way.unshift(g[k].state); way.unshift(a.state);
    // a road can clip the delivery state and leave it again (I-15 in Arizona), so that state is kept where the trip ends
    return { list: way.filter(function (c, i) { return c === b.state ? i === way.length - 1 : way.indexOf(c) === i; }), sure: true };
  }
  // where a state somebody adds belongs: beside the ones it touches
  function put(list, code) {
    var at = Math.max(1, list.length - 1), top = -1;
    for (var i = 1; i <= Math.max(1, list.length - 1); i++) { var n = (touch(list[i - 1], code) ? 1 : 0) + (list[i] && touch(code, list[i]) ? 1 : 0); if (n > top) { top = n; at = i; } }
    return list.slice(0, at).concat(code, list.slice(at));
  }
  return { NAMES: NAMES, NEXT: NEXT, ROADS: ROADS, read: read, town: town, place: place, states: states, put: put, touch: touch };
});
