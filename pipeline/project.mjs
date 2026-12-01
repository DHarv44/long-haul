import fs from 'fs';
import { geoAlbersUsa, geoPath, geoIdentity } from 'd3-geo';
import { feature, mesh } from 'topojson-client';
const us = JSON.parse(fs.readFileSync('node_modules/us-atlas/states-albers-10m.json'));
const proj = geoAlbersUsa().scale(1300).translate([487.5, 305]);
const id = geoIdentity();
const r = n => Math.round(n * 10) / 10;
const path = geoPath(id).digits(1);
// drop Alaska (02) and Hawaii (15) insets: sim is lower 48 only
const states = { type: 'GeometryCollection', geometries: us.objects.states.geometries.filter(g => !['02','15'].includes(g.id)) };
const nation = path(mesh(us, states, (a, b) => a === b));
const borders = path(mesh(us, states, (a, b) => a !== b));
const stateFeats = feature(us, states).features.map(f => ({ n: f.properties.name, d: path(f) }));
const g = JSON.parse(fs.readFileSync('pipeline/graph_raw.json'));
const nodes = g.nodes.map(n => { const [x, y] = proj([n.lon, n.lat]); return n.city ? { x: r(x), y: r(y), c: { n: n.city.name, s: n.city.st, p: n.city.pop } } : { x: r(x), y: r(y) }; });
const edges = g.edges.map(e => {
  const pts = []; let last = '';
  for (const c of e.coords) { const p = proj(c); if (!p) continue; const k = r(p[0]) + ',' + r(p[1]); if (k !== last) { pts.push(r(p[0]), r(p[1])); last = k; } }
  return { a: e.a, b: e.b, m: e.miles, i: e.name, c: e.cls === 'I' ? 1 : 0, p: pts };
});
const bad = nodes.filter(n => Number.isNaN(n.x)).length;
// map city node ids from older road networks to this one, so existing saves keep working
const mapFrom = file => { const old = JSON.parse(fs.readFileSync(file)); const m = {}; old.nodes.forEach((on, oi) => { if (!on.c) return; let best = -1, bd = 1e9; nodes.forEach((nn, ni) => { if (!nn.c) return; const d = nn.c.n === on.c.n && nn.c.s === on.c.s ? -1 : Math.hypot(nn.x - on.x, nn.y - on.y); if (d < bd) { bd = d; best = ni; } }); m[oi] = best; }); return m; };
const remap = { 1: mapFrom('data/data_v1.json'), 2: mapFrom('data/data_v2.json') };
// true highway geometry for drawing (independent of the routing graph)
const drawPath = cls => { let d = ''; for (const f of g.draw) { if (f.c !== cls) continue; let first = true, last = ''; for (const c of f.coords) { const p = proj(c); if (!p) { first = true; continue; } const k = r(p[0]) + ' ' + r(p[1]); if (k === last) continue; d += (first ? 'M' : 'L') + k; first = false; last = k; } } return d; };
fs.writeFileSync('data/data.json', JSON.stringify({ graphV: 3, remap, roadsI: drawPath(1), roadsUS: drawPath(0), nation, borders, nodes, edges }));
console.log('nodes', nodes.length, 'edges', edges.length, 'bad', bad, 'bytes', fs.statSync('data/data.json').size, 'states path bytes', stateFeats.reduce((s, f) => s + f.d.length, 0), nation.length, borders.length);
