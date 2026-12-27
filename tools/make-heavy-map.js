// Makes assets/heavy-map-data.js from assets/us-states.json: the state shapes behind the permit map in the portal. The sample page may read nothing with fetch, so the same shapes come as a script.
//   node tools/make-heavy-map.js          node tools/make-heavy-map.js --check
'use strict';
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'assets');
const all = JSON.parse(fs.readFileSync(path.join(dir, 'us-states.json'), 'utf8')); delete all.AK; delete all.HI;
const text = '/* The state shapes behind the permit map (heavy-load.js): [name, middle across, middle down, shape], on a picture of 975 by 610. U.S. Census Bureau, public domain. Made by tools/make-heavy-map.js. */\nwindow.EFGHeavyMap=' + JSON.stringify(all) + ';\n', file = path.join(dir, 'heavy-map-data.js');
if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) { console.log('assets/heavy-map-data.js is not what tools/make-heavy-map.js makes'); process.exit(1); } console.log('heavy map: as made'); } else fs.writeFileSync(file, text);
