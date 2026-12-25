// The route check of the signed-in portal (Tools, "Check size and weight limits by state"): the states as tiles and the size boxes.
// tools/make-state-pages.js writes it into portal-tool-states.html. While the public page still has the same form, that builder stops if the two differ.
'use strict';
// column, row of each state in the tile map
const TILE = { AK: [1, 1], ME: [11, 1], VT: [10, 2], NH: [11, 2], WA: [1, 3], ID: [2, 3], MT: [3, 3], ND: [4, 3], MN: [5, 3], IL: [6, 3], WI: [7, 3], MI: [8, 3], NY: [9, 3], RI: [10, 3], MA: [11, 3], OR: [1, 4], NV: [2, 4], WY: [3, 4], SD: [4, 4], IA: [5, 4], IN: [6, 4], OH: [7, 4], PA: [8, 4], NJ: [9, 4], CT: [10, 4], CA: [1, 5], UT: [2, 5], CO: [3, 5], NE: [4, 5], MO: [5, 5], KY: [6, 5], WV: [7, 5], VA: [8, 5], MD: [9, 5], DE: [10, 5], AZ: [2, 6], NM: [3, 6], KS: [4, 6], AR: [5, 6], TN: [6, 6], NC: [7, 6], SC: [8, 6], DC: [9, 6], OK: [4, 7], LA: [5, 7], MS: [6, 7], AL: [7, 7], GA: [8, 7], HI: [1, 8], TX: [4, 8], FL: [9, 8] };
// T: assets/state-limits.json. verified(code): all four limits known. date(text): the day in words
module.exports = (T, verified, date) => {
  const codes = Object.keys(T.states);
  const tile = c => `<label class="srt-t${verified(c) ? '' : ' part'}" data-s="${c}" style="--c:${TILE[c][0]};--r:${TILE[c][1]}"><input type="checkbox" value="${c}"><span class="vh">${T.states[c].name}</span><b aria-hidden="true">${c}</b><i aria-hidden="true"></i></label>`;
  return `<form class="srr" id="sr" novalidate hidden>
      <fieldset class="srmap"><legend>1. States the load crosses</legend>
        <div class="srt" id="sr-map">${codes.map(tile).join('')}</div>
        <p class="srkey"><span class="k1">All four limits verified</span><span class="k2">Something not verified</span></p>
      </fieldset>
      <div class="srin">
        <fieldset><legend>2. The load on the truck</legend>
          <div class="srflds">
            <div class="srfld"><label for="sr-width">Width</label><input id="sr-width" type="text" autocomplete="off" maxlength="14" placeholder="10' 6&quot;"></div>
            <div class="srfld"><label for="sr-height">Height, ground to top</label><input id="sr-height" type="text" autocomplete="off" maxlength="14" placeholder="13' 6&quot;"></div>
            <div class="srfld"><label for="sr-trailer">Trailer with its load, length</label><input id="sr-trailer" type="text" autocomplete="off" maxlength="14" placeholder="53'"></div>
            <div class="srfld"><label for="sr-overall">Whole truck, length</label><input id="sr-overall" type="text" autocomplete="off" maxlength="14" placeholder="75'"></div>
            <div class="srfld"><label for="sr-gross">Truck and load, weight</label><input id="sr-gross" type="text" autocomplete="off" maxlength="14" placeholder="80,000 lb"></div>
          </div>
          <p class="fine">Feet, or feet and inches. Leave out what you don't know.</p>
          <p class="srerr" id="sr-err" role="status"></p>
          <button class="btn dark" type="submit">Check the route</button> <button class="srclr" type="button" id="sr-clear">Clear</button>
        </fieldset>
      </div>
      <div class="srout" id="sr-out" tabindex="-1" aria-live="polite"></div>
    </form>
    <p class="srcav">Rules change. Every number here was checked ${date(T.checked)}. Each state's permit office has the last word, on size and on anything an oversize load needs.</p>`;
};
