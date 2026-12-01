# Long Haul

A trucking business management game. Start as a leased-on owner-operator, under your own authority, with a small fleet, or with a first-truck loan, and grow from there. It runs as one self-contained HTML file, is designed mobile first, and works offline.

**Play:** open `index.html`, or host it: `npm start` serves it on `$PORT` (used by Railway).

## Map
- **Online in a regular browser:** an OpenStreetMap street map (MapLibre GL 4.7.1 with OpenFreeMap tiles, no API key).
- **Offline, or inside a sandboxed viewer that blocks outside requests:** a built-in SVG map drawn from `data/data.json`.

Known issue: the built-in map and the routing network come from Natural Earth 1:10M roads. That data is too coarse for city zooms and is missing I-610, I-2, I-11, I-14, I-22, I-41, I-42, I-73, most three-digit loops and spurs, and labels I-69 in Texas as US-59. The plan is to replace it with US Census TIGER/Line roads.

## Layout
| Path | What |
|---|---|
| `src/template.html` | Page shell and CSS. Placeholders (`/*SIM*/` etc.) are filled by the build |
| `src/catalog.js` | Nouns: vehicles, trailers, cargo, brokers, shippers, businesses. Add equipment and freight here |
| `src/sim.js` | Simulation: loads, routing (Dijkstra by drive time), hours of service, traffic, weather, money, starting modes, save migrations |
| `src/verbs.js` | Truck actions |
| `src/truckpage.js` | Vehicle page |
| `src/loadboard.js` | Dispatcher load board |
| `src/market.js` | Businesses and equipment for sale |
| `src/splash.js` | Title screen, save slots (localStorage) |
| `src/realmap.js` | MapLibre street map plus the Albers inverse projection |
| `src/ui.js` | Views, built-in map, main loop |
| `data/data.json` | Road graph, cities, outlines. `data_v1/v2.json` are older graphs kept so old saves can be remapped |
| `pipeline/` | Builds `data/data.json` from source GIS data |
| `tests/` | `test.js` is a headless 60-day sim run. The `*.py` files are Playwright UI checks |

## Build
```
npm install
npm run build     # writes index.html and dist/long-haul.html
npm test
```
To rebuild the road graph, put the Natural Earth `roads.geojson` and `places.geojson` in `pipeline/raw/`, then run `npm run graph` (needs Python with shapely and networkx).
