// Concatenates src/ modules + data/data.json into one self-contained HTML file.
// Output: index.html (GitHub Pages) and dist/long-haul.html (offline copy).
const fs = require('fs'), path = require('path');
const S = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'data.json'))); delete d.states;
const h = S('template.html')
  .replace('/*DATA*/', () => JSON.stringify(d))
  .replace('/*CATALOG*/', () => S('catalog.js'))
  .replace('/*VERBS*/', () => S('verbs.js'))
  .replace('/*SPLASH*/', () => S('splash.js'))
  .replace('/*MARKET*/', () => S('market.js'))
  .replace('/*LOADBOARD*/', () => S('loadboard.js'))
  .replace('/*REALMAP*/', () => S('realmap.js'))
  .replace('/*SIM*/', () => S('sim.js'))
  .replace('/*UI*/', () => S('ui.js').replace('/*TRUCKPAGE*/', () => S('truckpage.js')));
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'long-haul.html'), h);
fs.writeFileSync(path.join(__dirname, 'index.html'), h);
console.log('bytes', h.length);
