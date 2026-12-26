// Loads and reads the freight map's figures, assets/freight/*.json. It draws nothing. Shapes of the files: tools/FREIGHT-MAP.md.
//   EFGFreight.first()       what the first view needs: groups, industries, places, totals, busiest lanes
//   EFGFreight.group('steel'), .place('pittsburgh') or .place('PA'), .border(), .shapes()   loaded once, when asked for
// Tons are thousands of tons by truck. tons() and miles() put them in words, the same way everywhere.
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.EFGFreight = make(); })(this, function () {
  'use strict';
  var BANDS = [[100, 'Under 100 miles'], [250, '100 to 249 miles'], [500, '250 to 499 miles'], [750, '500 to 749 miles'], [1000, '750 to 999 miles'], [1500, '1,000 to 1,499 miles'], [2000, '1,500 to 1,999 miles'], [Infinity, '2,000 miles or more']];
  var api = {
    tons: function (k) { if (k < .5) return 'under 1,000 tons'; return k >= 999.5 ? (Math.round(k / 100) / 10).toLocaleString('en-US', { minimumFractionDigits: 1 }) + ' million tons' : Math.round(k) + ',000 tons'; },
    // the source's distance bands. No figure, no band: say nothing
    band: function (mi) { return mi == null ? '' : BANDS.find(function (b) { return mi < b[0]; })[1]; },
    miles: function (mi) { return mi == null ? '' : 'about ' + (mi < 100 ? mi : Math.round(mi / 10) * 10).toLocaleString('en-US') + ' miles by road on average'; },
    // a place's name with its state: "Columbus, OH", "Chicago, IL-IN", "Remainder of Ohio", "Arkansas". i is a row number, layer is 'states' or 'areas'
    name: function (first, layer, i) { var p = first[layer][i]; return layer === 'areas' && p[3] === 'metro' ? p[1] + ', ' + p[2] : p[1]; },
    // a ranked list from first.json as objects. list is 'states', 'areas', 'metros' or 'long'
    lanes: function (first, group, list) { var layer = list === 'states' ? 'states' : 'areas'; return first.lanes[group][list].map(function (r) { return { from: r[0], to: r[1], tons: r[2], miles: r[3], parts: r[4] || null, name: api.name(first, layer, r[0]) + ' to ' + api.name(first, layer, r[1]) }; }); },
    // every lane of a group file, busiest first
    all: function (file, layer) { var out = []; file[layer].from.forEach(function (r, o) { for (var i = 0; i < r.length; i += 3) out.push({ from: o, to: r[i], tons: r[i + 1], miles: r[i + 2] }); }); return out.sort(function (a, b) { return b.tons - a.tons; }); },
    // a place's busiest lanes for one group or 'all'. way is 'to' (what leaves) or 'from' (what arrives)
    of: function (place, way, group, first) {
      var at = group === 'all' ? first.groups.map(function (g, i) { return g.core ? i : -1; }).filter(function (i) { return i >= 0; }) : [place.groups.indexOf(group)];
      return place[way].map(function (r) { return { place: r[0], miles: r[1], tons: at.reduce(function (s, i) { return s + r[i + 2]; }, 0), parts: r.slice(2) }; }).filter(function (l) { return l.tons >= .5; }).sort(function (a, b) { return b.tons - a.tons; }).slice(0, group === 'all' ? 12 : 5);
    }
  };
  if (typeof document === 'undefined') return api;
  var here = (document.currentScript && document.currentScript.src) || location.href, had = {};
  // a failed load is forgotten, so the next tap tries again. The data carries this script's ?v=
  function get(n) { var u = new URL('freight/' + n + '.json', here); if (here !== location.href) u.search = new URL(here).search; return had[n] || (had[n] = fetch(u).then(function (r) { if (!r.ok) throw new Error(n + ' ' + r.status); return r.json(); }).catch(function (e) { delete had[n]; throw e; })); }
  api.first = function () { return get('first'); }; api.border = function () { return get('border'); }; api.shapes = function () { return get('shapes'); };
  api.group = function (id) { return get('group-' + id); }; api.place = function (id) { return get('place-' + id.toLowerCase()); };
  return api;
});
