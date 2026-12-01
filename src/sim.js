// ===== LONG HAUL — simulation core (no DOM) =====
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
const MAKES = ['Ironhorse', 'Ridgeline', 'Bison', 'Northway', 'Lonestar'];
const FIRST = ['Marcus', 'Dale', 'Rosa', 'Tyrell', 'Jim', 'Carla', 'Luis', 'Bobby', 'Denise', 'Ray', 'Hector', 'Tammy', 'Earl', 'Keisha', 'Wade', 'Gloria', 'Andre', 'Shane', 'Lupe', 'Curtis', 'Brenda', 'Darnell', 'Hank', 'Mei', 'Travis', 'Vic', 'Rhonda', 'Omar', 'Cody', 'Jolene'];
const LAST = ['Hollis', 'Barajas', 'Pruitt', 'Washington', 'Kowalski', 'Nguyen', 'Delgado', 'McCray', 'Fontenot', 'Begay', 'Sutter', 'Okafor', 'Rhodes', 'Garza', 'Lindqvist', 'Boudreaux', 'Tran', 'Whitfield', 'Castillo', 'Pickett', 'Yazzie', 'Hargrove', 'Mendez', 'Stroud'];
const HUB = { 'Chicago': 1.6, 'Los Angeles': 1.5, 'San Bernardino': 1.6, 'Dallas': 1.5, 'Atlanta': 1.4, 'Memphis': 1.6, 'Houston': 1.4, 'Laredo': 2.4, 'Savannah': 1.5, 'Columbus': 1.3, 'Indianapolis': 1.4, 'Kansas City': 1.3, 'Louisville': 1.3, 'St. Louis': 1.2, 'Harrisburg': 1.5, 'Nashville': 1.2, 'Charlotte': 1.2, 'Phoenix': 1.1, 'Salt Lake City': 1.1, 'Joplin': 1.4, 'Yuma': 1.4, 'Stockton': 1.3, 'Modesto': 1.3, 'Bakersfield': 1.2 };
const OUTBOUND = { CA: 1.22, TX: 1.05, WA: 1.04, OR: 1.02, FL: 0.8, GA: 0.97, NY: 0.92, NJ: 0.92, MA: 0.9, CT: 0.9, ME: 0.86, CO: 0.88, NV: 0.86, NM: 0.85, MT: 0.86, WY: 0.86, ND: 0.88, SD: 0.9, ID: 0.95, UT: 0.95, AZ: 0.93, IL: 1.1, IN: 1.1, OH: 1.1, MI: 1.1, KY: 1.08, PA: 1.03, TN: 1.04, MO: 1.02, AR: 1.03 };
const FUEL_MULT = { CA: 1.28, WA: 1.18, OR: 1.14, NV: 1.12, AZ: 1.04, UT: 1.04, ID: 1.03, MT: 1.0, WY: 0.98, CO: 1.0, NM: 0.98, TX: 0.92, LA: 0.93, MS: 0.92, AL: 0.94, OK: 0.92, AR: 0.94, KS: 0.95, MO: 0.94, NE: 0.97, IA: 0.97, MN: 1.0, WI: 0.99, IL: 1.04, IN: 1.02, MI: 1.02, OH: 1.01, KY: 0.98, TN: 0.95, GA: 0.97, FL: 1.0, SC: 0.96, NC: 0.98, VA: 1.0, WV: 1.02, PA: 1.12, NY: 1.12, NJ: 1.05, CT: 1.1, MA: 1.08, ME: 1.06, DC: 1.08, ND: 0.99, SD: 0.98 };
const ZONE = { E: 'America/New_York', C: 'America/Chicago', M: 'America/Denver', A: 'America/Phoenix', P: 'America/Los_Angeles' };
const ST_ZONE = { CT: 'E', DC: 'E', DE: 'E', FL: 'E', GA: 'E', IN: 'E', KY: 'E', ME: 'E', MD: 'E', MA: 'E', MI: 'E', NH: 'E', NJ: 'E', NY: 'E', NC: 'E', OH: 'E', PA: 'E', RI: 'E', SC: 'E', VT: 'E', VA: 'E', WV: 'E', AL: 'C', AR: 'C', IL: 'C', IA: 'C', KS: 'C', LA: 'C', MN: 'C', MS: 'C', MO: 'C', NE: 'C', ND: 'C', OK: 'C', SD: 'C', TN: 'C', TX: 'C', WI: 'C', AZ: 'A', CO: 'M', ID: 'M', MT: 'M', NM: 'M', UT: 'M', WY: 'M', CA: 'P', NV: 'P', OR: 'P', WA: 'P' };
const CITY_ZONE = { Pensacola: 'C', Knoxville: 'E', Chattanooga: 'E', 'El Paso': 'M', 'Rapid City': 'M', 'North Platte': 'C', Spokane: 'P' };
const SPEEDS = [0, 1, 60, 600, 3600, 14400];
const SPEED_LABEL = ['Pause', 'Real', '1m/s', '10m/s', '1h/s', '4h/s'];
const CREDIT = 30000;
const DIESEL_TARGET = 6.0; // EIA national on-highway diesel was $6.13 on Nov 9, 2026 and slipped under $6 mid-November
const PAINT = ['#b3261e', '#1f4e8c', '#f2f2ee', '#1d1f22', '#2f6b3a', '#c9a227', '#6b2d5c', '#8a8f96', '#d4602a', '#3f7f95'];

let D = null, G = null;
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- static data ----------
function initData(data) {
  D = data;
  const N = D.nodes.length;
  D.adj = Array.from({ length: N }, () => []);
  D.edges.forEach((e, i) => {
    D.adj[e.a].push({ e: i, to: e.b }); D.adj[e.b].push({ e: i, to: e.a });
    const p = e.p, cl = [0];
    for (let k = 2; k < p.length; k += 2) cl.push(cl[cl.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]));
    e.cl = cl; e.L = cl[cl.length - 1] || 1e-6;
    if (!e.i) e.i = e.c ? 'Interstate' : 'Highway';
  });
  D.cities = [];
  D.nodes.forEach((n, i) => { if (n.c) { n.ci = D.cities.length; D.cities.push(i); n.c.label = /D\.C\./.test(n.c.n) ? 'Washington, DC' : n.c.n + ', ' + n.c.s; n.c.w = Math.pow(n.c.p / 1e6, 0.55) * (HUB[n.c.n] || 1); } });
  // nearest city per node -> state, zone
  D.nodes.forEach(n => {
    let best = 1e9, bc = null;
    for (const ci of D.cities) { const c = D.nodes[ci]; const d = (c.x - n.x) ** 2 + (c.y - n.y) ** 2; if (d < best) { best = d; bc = c; } }
    n.st = bc.c.s; n.z = CITY_ZONE[bc.c.n] || ST_ZONE[bc.c.s] || 'C';
  });
  // metro congestion factor per node
  const MPU = 3.08;
  D.nodes.forEach(n => {
    let m = 0;
    for (const ci of D.cities) { const c = D.nodes[ci]; if (c.c.p < 700000) continue; const dmi = Math.hypot(c.x - n.x, c.y - n.y) * MPU; if (dmi > 30) continue; const ps = clamp(Math.log10(c.c.p / 5e5) / 1.3, 0.25, 1); m = Math.max(m, (1 - dmi / 30) * ps); }
    n.metro = m;
  });
  // all-pairs city distances via Dijkstra from each city
  D.spt = new Map();
  D.cd = D.cities.map(ci => { const s = spt(ci); return D.cities.map(cj => s.miles[cj]); });
}
const HWY_SPEED = 0.87; // US and state highways average ~55 mph vs ~63 on interstates
const edgeCost = e => e.m / (e.c ? 1 : HWY_SPEED);
function spt(src) {
  if (D.spt.has(src)) return D.spt.get(src);
  const N = D.nodes.length, dist = new Float64Array(N).fill(Infinity), miles = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), pe = new Int32Array(N).fill(-1);
  miles[src] = 0;
  dist[src] = 0; const h = [[0, src]];
  while (h.length) {
    // binary heap pop
    const top = h[0], last = h.pop();
    if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[i], h[m]] = [h[m], h[i]]; i = m; } }
    const [d, u] = top; if (d > dist[u]) continue;
    for (const { e, to } of D.adj[u]) {
      const nd = d + edgeCost(D.edges[e]);
      if (nd < dist[to]) { dist[to] = nd; miles[to] = miles[u] + D.edges[e].m; prev[to] = u; pe[to] = e; h.push([nd, to]); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[i], h[p]] = [h[p], h[i]]; i = p; } }
    }
  }
  const r = { dist, miles, prev, pe }; if (D.spt.size > 400) D.spt.clear(); D.spt.set(src, r); return r;
}
function route(a, b) {
  const s = spt(a); if (!isFinite(s.dist[b])) return null;
  const e = [], d = []; let n = b;
  while (n !== a) { const ei = s.pe[n]; e.push(ei); d.push(D.edges[ei].b === n ? 1 : -1); n = s.prev[n]; }
  e.reverse(); d.reverse();
  const cum = [0]; for (const ei of e) cum.push(cum[cum.length - 1] + D.edges[ei].m);
  return { from: a, to: b, e, d, cum, total: cum[cum.length - 1], pos: 0 };
}
function cdist(a, b) { return D.cd[D.nodes[a].ci][D.nodes[b].ci]; }
function cityLabel(n) { return D.nodes[n].c ? D.nodes[n].c.label : 'Hwy junction'; }
// A route step covers part or all of an edge: u = fraction along the edge from its `a` end, [start, end] in travel order.
// Routes built by route() use whole edges; routeVia() starts and ends partway along an edge at an exact spot.
const stepU = (r, i) => r.u ? r.u[i] : (r.d[i] > 0 ? [0, 1] : [1, 0]);
function edgeAt(ei, u) { // [segment index, x, y] at fraction u along an edge
  const ed = D.edges[ei], p = ed.p, cl = ed.cl, n = p.length / 2, tg = clamp(u, 0, 1) * ed.L;
  if (n < 2) return [0, p[0], p[1]]; // a few short connector edges are a single point
  let k = 0; while (k < n - 2 && cl[k + 1] < tg) k++;
  const sf = cl[k + 1] > cl[k] ? clamp((tg - cl[k]) / (cl[k + 1] - cl[k]), 0, 1) : 0;
  return [k, p[2 * k] + (p[2 * k + 2] - p[2 * k]) * sf, p[2 * k + 1] + (p[2 * k + 3] - p[2 * k + 1]) * sf];
}
function edgePts(ei, u0, u1) { // polyline from u0 to u1, in travel order
  const p = D.edges[ei].p; if (p.length < 4) return [[p[0], p[1]]];
  const [k0, x0, y0] = edgeAt(ei, u0), [k1, x1, y1] = edgeAt(ei, u1), out = [[x0, y0]];
  if (u1 >= u0) for (let k = k0 + 1; k <= k1; k++) out.push([p[2 * k], p[2 * k + 1]]);
  else for (let k = k0; k > k1; k--) out.push([p[2 * k], p[2 * k + 1]]);
  out.push([x1, y1]); return out;
}
function routePts(r, fromPos = 0) { // the road geometry still ahead on a route
  const out = []; if (!r) return out;
  for (let i = 0; i < r.e.length; i++) {
    if (r.cum[i + 1] < fromPos) continue;
    let [u0, u1] = stepU(r, i); const len = r.cum[i + 1] - r.cum[i] || 1e-9;
    if (fromPos > r.cum[i]) u0 += (u1 - u0) * Math.min(1, (fromPos - r.cum[i]) / len);
    for (const q of edgePts(r.e[i], u0, u1)) out.push(q);
  }
  return out;
}
function routePoint(r) {
  if (!r || !r.e.length) return null;
  let i = 0; while (i < r.e.length - 1 && r.cum[i + 1] <= r.pos) i++;
  const ed = D.edges[r.e[i]], [u0, u1] = stepU(r, i), len = r.cum[i + 1] - r.cum[i] || 1e-9, u = u0 + (u1 - u0) * clamp((r.pos - r.cum[i]) / len, 0, 1);
  const [, x, y] = edgeAt(r.e[i], u);
  return { x, y, ei: r.e[i], fa: u * ed.m, fb: (1 - u) * ed.m, name: ed.i };
}
// Route between two exact spots (shipper, receiver, yard) that sit partway along edges. a/b are the city nodes the
// game logic uses; A/B are the spots ({ei, f}); either may be missing, then the route starts/ends at the city node.
function routeVia(a, b, A, B) {
  const sp = ei => D.edges[ei].c ? 1 : HWY_SPEED;
  const ends = (P, node) => P && P.ei != null ? [[D.edges[P.ei].a, 0], [D.edges[P.ei].b, 1]].map(([n, u]) => ({ n, u, mi: Math.abs(u - P.f) * D.edges[P.ei].m })) : [{ n: node, u: null, mi: 0 }];
  let best = null;
  if (A && B && A.ei != null && A.ei === B.ei) best = { direct: true, cost: Math.abs(A.f - B.f) * D.edges[A.ei].m / sp(A.ei) };
  for (const s0 of ends(A, a)) { const s = spt(s0.n); for (const s1 of ends(B, b)) {
    if (!isFinite(s.dist[s1.n])) continue;
    const cost = (s0.mi ? s0.mi / sp(A.ei) : 0) + s.dist[s1.n] + (s1.mi ? s1.mi / sp(B.ei) : 0);
    if (!best || cost < best.cost) best = { s0, s1, cost };
  } }
  if (!best) return null;
  const e = [], d = [], u = [];
  const push = (ei, u0, u1) => { if (Math.abs(u1 - u0) * D.edges[ei].m < 0.01) return; e.push(ei); d.push(u1 >= u0 ? 1 : -1); u.push([u0, u1]); };
  if (best.direct) push(A.ei, A.f, B.f);
  else {
    if (best.s0.u != null) push(A.ei, A.f, best.s0.u);
    const s = spt(best.s0.n), mid = []; let n = best.s1.n;
    while (n !== best.s0.n) { const ei = s.pe[n]; mid.push([ei, D.edges[ei].b === n ? 1 : -1]); n = s.prev[n]; }
    for (const [ei, dir] of mid.reverse()) push(ei, dir > 0 ? 0 : 1, dir > 0 ? 1 : 0);
    if (best.s1.u != null) push(B.ei, best.s1.u, B.f);
  }
  if (!e.length) return null;
  const cum = [0]; e.forEach((ei, i) => cum.push(cum[i] + Math.abs(u[i][1] - u[i][0]) * D.edges[ei].m));
  return { from: a, to: b, e, d, u, cum, total: cum[cum.length - 1], pos: 0 };
}
// ---------- time zones ----------
const tzCache = {};
function local(t, z) {
  const key = z + Math.floor(t / HOUR);
  if (tzCache[key]) return tzCache[key];
  const f = new Intl.DateTimeFormat('en-US', { timeZone: ZONE[z], hour: 'numeric', hourCycle: 'h23', weekday: 'short', day: 'numeric', month: 'short', timeZoneName: 'short' });
  const parts = Object.fromEntries(f.formatToParts(new Date(t)).map(p => [p.type, p.value]));
  const r = { h: +parts.hour % 24, wd: parts.weekday, day: +parts.day, mon: parts.month, tz: parts.timeZoneName };
  if (Object.keys(tzCache).length > 3000) for (const k in tzCache) delete tzCache[k];
  return (tzCache[key] = r);
}
function rush(t, z) {
  const L = local(t, z), h = L.h + (new Date(t).getUTCMinutes()) / 60, we = L.wd === 'Sat' || L.wd === 'Sun';
  const bump = (c, w) => Math.max(0, 1 - Math.abs(h - c) / w);
  return we ? 0.3 * bump(14, 4) : Math.max(bump(7.75, 1.6), bump(17.25, 2));
}
// ---------- dock hours ----------
function genHours(type) { if (Math.random() < (DOCK_24H[type] ?? 0.4)) return { h24: true }; const o = ri(5, 8); return { h24: false, o, c: o + ri(8, 10) }; }
function isOpen(t, z, hr) { if (!hr || hr.h24) return true; const L = local(t, z); return L.wd !== 'Sat' && L.wd !== 'Sun' && L.h >= hr.o && L.h < hr.c; }
function nextOpen(t, z, hr) { if (isOpen(t, z, hr)) return t; let x = Math.ceil(t / HOUR) * HOUR; for (let i = 0; i < 24 * 8; i++, x += HOUR) if (isOpen(x, z, hr)) return x; return t; }
function closeOf(t, z, hr) { if (!hr || hr.h24) return Infinity; let x = Math.floor(t / HOUR) * HOUR; for (let i = 0; i < 26; i++, x += HOUR) if (!isOpen(x, z, hr)) return x; return x; }
// When loading can start if the truck gets to the shipper at `arr` (no early work-in assumed).
function pickupStart(L, arr) {
  if (L.dropHook) return Math.max(arr, L.ps);                                    // preloaded trailer, gate open 24 hrs
  if (L.sched === 'fcfs') return nextOpen(Math.max(arr, L.ps), D.nodes[L.o].z, L.ph); // first come, first served inside the window
  return Math.max(arr, L.ps);                                                     // appointment
}
// When unloading can start if the truck gets to the receiver at `arr`.
function dropStart(L, arr) { return nextOpen(arr, D.nodes[L.d].z, L.rh); }
// Yards sit out on the interstate at the edge of town, not downtown: 7 mi out along the interstate toward one of the
// nearby cities (US highway if the city has no interstate). Deterministic per city.
function cityOuts(ci) { // routes out of a city toward its nearest neighbors, cached
  D.outs = D.outs || {}; if (D.outs[ci]) return D.outs[ci];
  return (D.outs[ci] = D.cities.filter(c => c !== ci).sort((a, b) => cdist(ci, a) - cdist(ci, b)).slice(0, 8).map(c => route(ci, c)).filter(r => r && r.total >= 12));
}
function yardSite(ci) {
  D.yards = D.yards || {}; if (D.yards[ci]) return D.yards[ci];
  const outs = cityOuts(ci);
  const inter = outs.filter(r => D.edges[r.e[0]].c), pool = inter.length ? inter : outs;
  if (!pool.length) return (D.yards[ci] = { x: D.nodes[ci].x, y: D.nodes[ci].y, road: '', dir: '', mi: 0 });
  const r = { ...pool[(ci * 7919) % Math.min(3, pool.length)], pos: 7 };
  const p = routePoint(r), road = D.edges[p.ei].i || '';
  const dir = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][Math.round(Math.atan2(p.y - D.nodes[ci].y, p.x - D.nodes[ci].x) / (Math.PI / 4) + 8) % 8];
  return (D.yards[ci] = { x: p.x, y: p.y, road, dir, mi: 7, ei: p.ei, f: p.fa / D.edges[p.ei].m });
}
// Shippers and receivers: each load's pickup and delivery get their own spot in the metro, just off one of the highways
// 1.5-14 mi from the city's center node, like the industrial parks and DCs that line them. Deterministic per load.
const MI_PER_UNIT = 3.05; // map units are Albers at scale 1300: about 3 miles each
function metroPts(ci) { // points along every highway within ~14 mi of a city, with the road's direction there
  D.metro = D.metro || {}; if (D.metro[ci]) return D.metro[ci];
  const n = D.nodes[ci], lo = 1.5 / MI_PER_UNIT, hi = 14 / MI_PER_UNIT, out = [];
  const s = spt(ci); // keep only spots you can actually reach from town without a long way around (no causeway mid-points)
  D.edges.forEach((ed, ei) => { const p = ed.p; for (let k = 0; k + 3 < p.length; k += 2) {
    const d = Math.hypot(p[k] - n.x, p[k + 1] - n.y); if (d < lo || d > hi) continue;
    const ma = ed.cl[k / 2] / ed.L * ed.m, reach = Math.min(ma + s.miles[ed.a], ed.m - ma + s.miles[ed.b]);
    if (reach <= d * MI_PER_UNIT * 1.5 + 3) out.push([p[k], p[k + 1], p[k + 2] - p[k], p[k + 3] - p[k + 1], ei, k / 2]);
  } });
  return (D.metro[ci] = out);
}
const SITES = new Map();
function siteFor(L, end) {
  const key = L.id + end; if (SITES.has(key)) return SITES.get(key);
  const ci = end === 'o' ? L.o : L.d, pts = metroPts(ci);
  let h = (L.id * 2654435761 + (end === 'o' ? 97 : 31)) >>> 0; const rnd01 = () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296);
  let s = { x: D.nodes[ci].x, y: D.nodes[ci].y };
  if (pts.length) {
    const [x, y, dx, dy, ei, kv] = pts[Math.floor(rnd01() * pts.length)], len = Math.hypot(dx, dy) || 1, along = rnd01(), ed = D.edges[ei];
    const off = (0.2 + rnd01() * 0.4) / MI_PER_UNIT * (rnd01() < 0.5 ? -1 : 1); // 0.2-0.6 mi off the highway
    s = { x: x + dx * along - dy / len * off, y: y + dy * along + dx / len * off, ei, f: (ed.cl[kv] + (ed.cl[kv + 1] - ed.cl[kv]) * along) / ed.L };
  }
  if (SITES.size > 5000) SITES.clear();
  SITES.set(key, s); return s;
}
// Where a truck that isn't moving actually sits: at the shipper or receiver, at the yard, or where it last delivered.
function anchorOf(t) {
  const j = t.job, at = t.at; if (at == null) return null;
  if (j && j.type === 'load') { const L = loadById(j.loadId); if (L) { if (!j.loaded && at === L.o) return siteFor(L, 'o'); if (j.loaded && at === L.d) return siteFor(L, 'd'); } }
  if ((!j || j.type === 'home' || j.type === 'shop') && G.terminals.includes(at)) return yardSite(at);
  if (!j) { const L = G.done.find(x => x.truckId === t.id); if (L && L.d === at) return siteFor(L, 'd'); }
  return null;
}
// Where a moving truck is headed within its destination city.
function targetOf(t) {
  const j = t.job, r = t.route; if (!r || !j) return null;
  if (j.type === 'load') { const L = loadById(j.loadId); if (L) { if (!j.loaded && r.to === L.o) return siteFor(L, 'o'); if (j.loaded && r.to === L.d) return siteFor(L, 'd'); } }
  if ((j.type === 'home' || j.type === 'move' || j.type === 'shop') && G.terminals.includes(r.to)) return yardSite(r.to);
  return null;
}
// ---------- money ----------
function money(cat, amt, note) { // amt: negative = expense
  G.cash += amt;
  const w = G.week; w[cat] = (w[cat] || 0) + amt;
}
function accrue(cat, amt) { const w = G.week; w[cat] = (w[cat] || 0) + amt; }
function fuelPrice(node) { return G.market.diesel * (FUEL_MULT[D.nodes[node].st] || 1); }
function alert(msg, kind = 'info', truckId = null) { G.alerts.unshift({ t: G.t, msg, kind, truckId }); if (G.alerts.length > 250) G.alerts.length = 250; G.newAlerts.push(G.alerts[0]); }

// ---------- generation ----------
function uid() { return ++G.nextId; }
function genDriver(home) {
  const exp = ri(1, 28), cdl = Math.random() < 0.7;
  return { id: uid(), name: pick(FIRST) + ' ' + pick(LAST), exp, cdl, cpm: +((cdl ? 0.52 : 0.4) + Math.min(exp, 20) * (cdl ? 0.009 : 0.006) + rnd(-0.02, 0.03)).toFixed(2), safety: clamp(Math.round(62 + exp * 1.2 + rnd(-10, 12)), 50, 99), home, morale: 85, daysOut: 0, truckId: null, isYou: false };
}
function truckValue(year, miles, cond, kind = 'semi') {
  const age = Math.max(0, new Date(G.t).getUTCFullYear() - year), v = VEHICLES[kind] || VEHICLES.semi;
  return Math.round(v.price * Math.pow(0.88, age) * clamp(1 - miles / v.life, 0.35, 1) * (0.6 + 0.4 * cond) / 100) * 100;
}
function genListing(isNew, kind = 'semi') {
  const yr = new Date(G.t).getUTCFullYear(), v = VEHICLES[kind], pkg = v.package || null; // e.g. hotshot rigs sell with a gooseneck
  if (isNew) return { id: uid(), kind, make: pick(MAKES), year: yr + 1, miles: 0, cond: 1, mpg: v.newMpg, price: v.price + ri(-4, 6) * 1000 + (pkg ? TRAILERS[pkg].price : 0), apr: 0.079, trailer: pkg };
  const age = ri(v.usedAge[0], v.usedAge[1]), year = yr - age, miles = Math.round(age * rnd(v.milesPerYr[0], v.milesPerYr[1]) / 1000) * 1000;
  const cond = +clamp(0.97 - miles / v.life * 0.5 + rnd(-0.08, 0.06), 0.45, 0.92).toFixed(2);
  const price = Math.round((truckValue(year, miles, cond, kind) * rnd(0.95, 1.12) + (pkg ? TRAILERS[pkg].price * 0.6 : 0)) / 500) * 500;
  return { id: uid(), kind, make: pick(MAKES), year, miles, cond, mpg: +rnd(v.mpg[0], v.mpg[1]).toFixed(1), price, apr: +rnd(0.105, 0.145).toFixed(3), trailer: pkg };
}
function genMarket() {
  return [genListing(true, 'box'), genListing(false, 'box'), genListing(false, 'box'), genListing(false, 'hotshot'), genListing(true, 'hotshot'), genListing(false, 'daycab'), genListing(false, 'semi'), genListing(false, 'semi'), genListing(true, 'semi')];
}
function newTruck(l, at, trailer, trailerOwned) {
  const n = G.trucks.length + 1, kind = l.kind || 'semi', v = VEHICLES[kind];
  if (v.builtIn) { trailer = v.builtIn; trailerOwned = true; }
  else if (l.trailer) { trailer = l.trailer; trailerOwned = true; }
  else if (trailer === undefined) { const carrierOk = G.authority !== 'own' && v.trailers.includes('van'); trailer = carrierOk ? 'van' : null; trailerOwned = false; }
  return { id: uid(), name: 'T-' + String(n).padStart(2, '0'), kind, color: pick(PAINT), events: [{ t: G.t, msg: `Joined the fleet in ${cityLabel(at)} · ${Math.round(l.miles).toLocaleString()} mi` }], make: l.make, year: l.year, odo: l.miles, cond: l.cond, condCap: clamp(1 - l.miles / (v.life * 1.6), 0.6, 1), mpg: l.mpg, at, route: null, job: null, status: 'idle', driverId: null, trailer, trailerOwned, auto: false, broken: 0, idleSince: G.t, loanId: null, hos: freshHos(), st: { rev: 0, cost: 0, miles: 0, loaded: 0 } };
}
function freshHos() { return { drv: 0, duty: 0, shift: false, sinceBrk: 0, cycle: 0, off: 0, nd: 0, rest: 0, kind: '' } }
function addLoan(name, amt, apr, months) {
  const r = apr / 12, pmt = amt * r / (1 - Math.pow(1 + r, -months));
  const L = { id: uid(), name, bal: amt, apr, wk: Math.round(pmt * 12 / 52 * 100) / 100 }; G.loans.push(L); return L;
}
function estMin(miles) { const drv = miles / 50 * 60; return drv + Math.floor(drv / 660) * 600 + Math.floor(drv / 480) * 30; }
function rpmFor(type, o, miles) {
  const so = D.nodes[o].st;
  let r = CARGO[type].rpm * G.market.idx * (OUTBOUND[so] || 1);
  if (miles < 250) r *= 1 + (250 - miles) / 250 * 0.45;
  return r;
}
function genLoad(o, opts = {}) {
  const oc = D.nodes[o].c, so = oc.s;
  let type = opts.type;
  if (!type) {
    const w = {}; let tot = 0;
    for (const k in CARGO) { w[k] = CARGO[k].weight * (CARGO[k].boost ? CARGO[k].boost(oc) : 1); tot += w[k]; }
    let x = Math.random() * tot; type = 'van'; for (const k in w) { x -= w[k]; if (x <= 0) { type = k; break; } }
  }
  const cg = CARGO[type], geo = [cg.miles[0], cg.miles[1], cg.decay, cg.lbs[0], cg.lbs[1], cg.minPay];
  let d = opts.d;
  if (d == null) {
    let tot = 0; const ws = [];
    for (const cj of D.cities) { if (cj === o) { ws.push(0); continue; } const mi = cdist(o, cj); const w = (mi < geo[0] || mi > geo[1]) ? 0 : D.nodes[cj].c.w * Math.pow(mi, -geo[2]); ws.push(w); tot += w; }
    let x = Math.random() * tot; d = D.cities[0];
    for (let k = 0; k < ws.length; k++) { x -= ws[k]; if (x <= 0) { d = D.cities[k]; break; } }
  }
  const miles = Math.round(cdist(o, d));
  const dropHook = !opts.contractId && Math.random() < (cg.dropHook || 0);
  // About 40% of posts are ready now or within a couple of hours: those come from docks running around the clock.
  const readyNow = !opts.ps && !opts.contractId && Math.random() < 0.4;
  const zo = D.nodes[o].z, zd = D.nodes[d].z, ph = dropHook || readyNow ? { h24: true } : genHours(type), rh = genHours(type);
  const sched = dropHook ? 'dh' : opts.contractId || Math.random() < 0.45 ? 'fcfs' : 'appt';
  const ps = nextOpen(opts.ps || (readyNow ? Math.ceil(G.t / (15 * MIN)) * 15 * MIN + ri(0, 6) * 15 * MIN : (Math.ceil(G.t / HOUR) + ri(2, 36)) * HOUR), zo, ph); let pe;
  if (dropHook) pe = ps + ri(18, 36) * HOUR;          // preloaded trailer sits ready at the shipper
  else if (sched === 'appt') pe = ps + 2 * HOUR;      // appointment: about 2 hrs late and it's a missed appt
  else pe = Math.max(ps + 2 * HOUR, Math.min(closeOf(ps, zo, ph) - HOUR, ps + ri(4, 10) * HOUR)); // FCFS window, inside dock hours
  let due = nextOpen(pe + estMin(miles) * MIN + 3 * HOUR + ri(4, 20) * HOUR, zd, rh);
  if (!rh.h24) due = Math.min(due + ri(1, 3) * HOUR, closeOf(due, zd, rh)); // deliver while the receiver is open
  due = Math.ceil(due / HOUR) * HOUR;
  const broker = opts.contractId ? null : pick(Object.keys(BROKERS)), bk = broker && BROKERS[broker];
  const rpm = opts.rpm || rpmFor(type, o, miles) * rnd(0.9, 1.1) * (bk ? bk.rate : 1);
  return { id: uid(), o, d, miles, type, com: pick(cg.items), lbs: ri(geo[3] / 1000, geo[4] / 1000) * 1000, rate: Math.max(geo[5], Math.round(rpm * miles / 5) * 5), ps, pe, due, dropHook, sched, ph, rh, broker, posted: G.t - (opts.age || 0), status: 'open', truckId: null, contractId: opts.contractId || null };
}
// Open loads per city per equipment type, scaled by market size and that equipment's share of freight.
// Houston: ~30 van, ~18 box truck, ~12 reefer, ~8 flatbed open at a time. Each hour refills part of the gap
// as brokers post and other carriers cover.
const LOAD_DENSITY = 20;
function loadTarget(ci, k) { const c = D.nodes[ci].c, cg = CARGO[k]; return c.w * LOAD_DENSITY * cg.weight * (cg.boost ? cg.boost(c) : 1) * G.market.idx; }
function genLoadsHourly(frac = 0.3) {
  const open = {}; for (const l of G.loads) if (l.status === 'open' && !l.contractId) { const key = l.o + ':' + l.type; open[key] = (open[key] || 0) + 1; }
  for (const ci of D.cities) for (const k in CARGO) {
    const def = loadTarget(ci, k) - (open[ci + ':' + k] || 0); if (def <= 0) continue;
    const n = def * frac, cnt = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let i = 0; i < cnt; i++) G.loads.push(genLoad(ci, { type: k, age: frac >= 1 ? ri(0, 14) * HOUR : ri(0, 50) * MIN }));
  }
}
function genContractOffer(termArg, typeArg) {
  const term = termArg != null ? termArg : pick(G.terminals), have = G.trucks.filter(t => t.trailer).map(t => TRAILERS[t.trailer].hauls[0]), type = typeArg || (have.length && Math.random() < 0.8 ? pick(have) : pick(['van', 'van', 'reefer', 'flat', 'box']));
  const [lo, hi] = CARGO[type].lane;
  const cands = D.cities.filter(c => { const m = cdist(term, c); return m > lo && m < hi; });
  const d = pick(cands), miles = Math.round(cdist(term, d));
  // Contract rates are steadier than spot; with spot this hot (late 2026) they sit at or a bit under spot.
  const rate = Math.round(rpmFor(type, term, miles) * rnd(0.92, 1.05) * miles / 5) * 5;
  const shipper = `${pick(SHIPPER_A)} ${pick(SHIPPER_B[type] || SHIPPER_B.van)}`;
  return { id: uid(), shipper, o: term, d, type, miles, perWk: ri(2, 4), rate, weeks: ri(8, 26), exp: G.t + 6 * DAY };
}
function scheduleContractWeek(c) {
  for (let k = 0; k < c.perWk; k++) {
    const dayOff = Math.floor(k * 5 / c.perWk);
    const ps = Math.ceil((G.t + dayOff * DAY + ri(10, 20) * HOUR) / HOUR) * HOUR;
    const ld = genLoad(c.o, { d: c.d, type: c.type, ps, rpm: c.rate / c.miles, contractId: c.id }); ld.pe = ps + 12 * HOUR; ld.due = Math.max(ld.due, ld.pe + Math.ceil(estMin(ld.miles) * 1.3 / 60 + 6) * HOUR); G.loads.push(ld);
  }
}
function spawnStorm() {
  const mon = new Date(G.t).getUTCMonth(), winter = mon >= 10 || mon <= 2, summer = mon >= 5 && mon <= 9;
  const ci = pick(D.cities), n = D.nodes[ci];
  let kind = 'Thunderstorms', sev = 0.75;
  if (winter && n.y < 300) { kind = 'Winter storm'; sev = 0.5; }
  else if (summer && n.y > 470 && n.x > 430 && Math.random() < 0.15) { kind = 'Tropical storm'; sev = 0.4; }
  else if (winter && n.x > 450 && n.y < 470 && Math.random() < 0.5) { kind = 'Freezing rain'; sev = 0.6; }
  else if (winter && n.x <= 450) { kind = 'High winds'; sev = 0.7; }
  else if (!summer && !winter && Math.random() < 0.3) { kind = 'High winds'; sev = 0.7; }
  const s = { id: uid(), x: n.x, y: n.y, r: rnd(22, kind === 'Tropical storm' ? 70 : 55), vx: rnd(3, 9), vy: rnd(-2.5, 2.5), life: ri(10, 40), kind, sev };
  G.storms.push(s);
  const mine = G.trucks.some(t => t.route && hypot(truckXY(t), s) < s.r * 3);
  if (mine || Math.random() < 0.35) alert(`${kind} developing near ${n.c.label}`, mine ? 'warn' : 'info');
}
function hypot(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

// ---------- truck sim ----------
function driverOf(t) { return G.drivers.find(d => d.id === t.driverId); }
function truckXY(t) { if (t.route) { const p = routePoint(t.route); if (p) return p; } const n = D.nodes[t.at]; return { x: n.x, y: n.y }; }
function speedAt(t) {
  const p = routePoint(t.route); if (!p) return 60;
  const ed = D.edges[p.ei], na = D.nodes[ed.a], nb = D.nodes[ed.b]; t._node = ed.a;
  let cong = 0;
  if (p.fa < 25 && na.metro) cong = Math.max(cong, na.metro * (1 - p.fa / 25) * rush(G.t, na.z));
  if (p.fb < 25 && nb.metro) cong = Math.max(cong, nb.metro * (1 - p.fb / 25) * rush(G.t, nb.z));
  let v = (vehOf(t).speed - (t.job && t.job.loaded ? 2 : 0)) * (ed.c ? 1 : HWY_SPEED) * (1 - 0.62 * cong);
  for (const s of G.storms) if (Math.hypot(p.x - s.x, p.y - s.y) < s.r) v *= s.sev;
  t.cong = cong; return v;
}
function startRest(t, min, kind) { t.hos.rest = min; t.hos.kind = kind; }
function offMinute(h) {
  h.off++; h.nd++; if (h.shift) h.duty++;
  if (h.nd >= 30) h.sinceBrk = 0;
  if (h.off >= 600) { h.drv = 0; h.duty = 0; h.shift = false; }
  if (h.off >= 2040) h.cycle = 0;
}
function onDutyMinute(h, driving) {
  h.off = 0; h.shift = true; h.duty++; h.cycle++;
  if (driving) { h.drv++; h.sinceBrk++; h.nd = 0; } else { h.nd++; if (h.nd >= 30) h.sinceBrk = 0; }
}
function hosBlock(h) {
  if (h.cycle >= 4200) return [2040, '34-hr restart'];
  if (h.drv >= 660 || h.duty >= 840) return [600, '10-hr break'];
  if (h.sinceBrk >= 480) return [30, '30-min break'];
  return null;
}
function hosDriveLeft(h) { return Math.max(0, Math.min(660 - h.drv, 840 - h.duty, 4200 - h.cycle)); }
function setRoute(t, to, B, A = anchorOf(t)) { // A: the exact spot the truck leaves from; B: the stop it's headed to
  const same = to === t.at && (!A || !B || Math.hypot(A.x - B.x, A.y - B.y) < 0.02);
  t.route = same ? null : (A && A.ei != null) || (B && B.ei != null) ? routeVia(t.at, to, A, B) : route(t.at, to);
  if (t.route) { t.dep = A && { x: A.x, y: A.y }; const p0 = routePoint({ ...t.route, pos: 0 }), p1 = routePoint({ ...t.route, pos: t.route.total }); t.route.a = A ? { x: A.x, y: A.y } : { x: p0.x, y: p0.y }; t.route.b = B ? { x: B.x, y: B.y } : { x: p1.x, y: p1.y }; }
  t.at = null; if (!t.route) t.at = to;
}
function stepTruck(t) {
  const h = t.hos;
  if (!t.job) { offMinute(h); t.status = 'idle'; return; }
  if (t.broken > 0) { offMinute(h); t.broken--; t.status = 'broken'; if (!t.broken) alert(`${t.name} repaired and rolling again`, 'info', t.id); return; }
  if (h.rest > 0) { offMinute(h); h.rest--; t.status = 'resting'; return; }
  const j = t.job;
  if (j.phase === 'drive') {
    const blk = hosBlock(h);
    if (blk) { startRest(t, blk[0], blk[1]); offMinute(h); t.status = 'resting'; return; }
    if (!t.route) { arrive(t); return; }
    const mph = speedAt(t), mi = mph / 60, r = t.route;
    r.pos = Math.min(r.total, r.pos + mi); onDutyMinute(h, true);
    const fuel = mi / t.mpg * fuelPrice(t._node == null ? r.from : t._node), maint = mi * vehOf(t).maint, dr = driverOf(t), pay = dr && !dr.isYou ? mi * dr.cpm : 0;
    money('fuel', -fuel); money('maint', -maint); if (pay) money('pay', -pay);
    t.st.cost += fuel + maint + pay; t.st.miles += mi; if (j.loaded) t.st.loaded += mi; t.odo += mi; G.stats.miles += mi;
    t.cond = Math.max(0.2, t.cond - mi / 260000);
    const safety = dr ? dr.safety : 80;
    if (Math.random() < mi / 70000 * (0.35 + (1 - t.cond) * 4) * (1.4 - safety / 200)) breakdown(t);
    t.status = j.loaded ? 'loaded' : !curTrailer(t) && isTractor(t) ? 'bobtail' : (j.type === 'load' ? 'deadhead' : j.type === 'home' ? 'home' : 'moving');
    if (r.pos >= r.total) { t.at = r.to; t.route = null; arrive(t); }
    return;
  }
  if (j.phase === 'wait') { // off duty at the dock; a long enough wait counts as the 10-hr break
    offMinute(h); t.status = 'waiting'; const L = loadById(j.loadId);
    if (G.t >= (j.until ?? L.ps)) { j.what = j.what === 'unload' ? 'unload' : 'load'; j.phase = 'work'; j.left = j.what === 'unload' ? undockFor(L) : dockFor(L); }
    return;
  }
  if (j.phase === 'work') {
    if (j.what === 'home' || j.what === 'shop') offMinute(h); else onDutyMinute(h, false);
    j.left--; t.status = j.what === 'load' ? 'loading' : j.what === 'unload' ? 'unloading' : j.what === 'shop' ? 'shop' : 'hometime';
    if (j.left <= 0) workDone(t);
    return;
  }
}
function serviceCost(t) { return Math.round((t.condCap - t.cond) * 14000 * vehOf(t).price / 172000 + 400 + 250 * (vehOf(t).price / 172000)); }
function breakdown(t) {
  const hrs = ri(5, 30), cost = Math.round(rnd(900, 3500) + (1 - t.cond) * 6000);
  t.broken = hrs * 60; money('repair', -cost); t.st.cost += cost; t.cond = Math.min(t.condCap, t.cond + 0.04);
  const p = truckXY(t); let near = D.cities[0], bd = 1e9; for (const ci of D.cities) { const d = hypot(D.nodes[ci], p); if (d < bd) { bd = d; near = ci; } }
  alert(`${t.name} broke down near ${cityLabel(near)} — $${cost.toLocaleString()} repair, ~${hrs}h`, 'bad', t.id);
  tlog(t, `Broke down near ${cityLabel(near)} · $${cost.toLocaleString()} repair`, 'bad');
}
function tlog(t, msg, kind = '') { t.events = t.events || []; t.events.unshift({ t: G.t, msg, kind }); if (t.events.length > 40) t.events.length = 40; }
function loadById(id) { return G.loads.find(l => l.id === id) || G.done.find(l => l.id === id); }
function arrive(t) {
  const j = t.job;
  if (j.type === 'load') {
    const L = loadById(j.loadId);
    if (!j.loaded) {
      if (G.t > L.pe) { L.latePick = true; }
      let s = pickupStart(L, G.t);
      // Early for a live load: if the dock is running and has a door, they may work you in.
      if (s - G.t >= HOUR && !L.dropHook && isOpen(G.t, D.nodes[L.o].z, L.ph) && Math.random() < (L.ph && L.ph.h24 ? 0.5 : 0.25)) {
        tlog(t, `Worked in early at the shipper in ${cityLabel(L.o)}, ${Math.round((s - G.t) / HOUR)} hr ahead of ${L.sched === 'fcfs' ? 'the window' : 'the appointment'}`, 'good'); s = G.t;
      }
      if (s > G.t) { j.phase = 'wait'; j.what = 'load'; j.until = s; } else { j.phase = 'work'; j.what = 'load'; j.left = dockFor(L); }
    } else {
      const s = dropStart(L, G.t);
      if (s > G.t) { j.phase = 'wait'; j.what = 'unload'; j.until = s; tlog(t, `Receiver in ${cityLabel(L.d)} is closed, opens ${Math.round((s - G.t) / HOUR)} hr from now`); }
      else { j.phase = 'work'; j.what = 'unload'; j.left = undockFor(L); }
    }
  } else if (j.type === 'home') { j.phase = 'work'; j.what = 'home'; j.left = 2040; }
  else if (j.type === 'shop') { j.phase = 'work'; j.what = 'shop'; j.left = 600; }
  else { finishJob(t); alert(`${t.name} arrived in ${cityLabel(t.at)}`, 'info', t.id); }
}
function workDone(t) {
  const j = t.job;
  if (j.what === 'load') {
    const L = loadById(j.loadId); L.pickedAt = G.t; j.loaded = true; j.phase = 'drive'; if (powerOnly(t, L)) { t.hooked = L.type === 'reefer' ? 'reefer' : 'van'; j.powerOnly = true; } setRoute(t, L.d, siteFor(L, 'd'), siteFor(L, 'o'));
  } else if (j.what === 'unload') deliver(t);
  else if (j.what === 'shop') {
    const cost = serviceCost(t); money('maint', -cost); t.st.cost += cost; t.cond = t.condCap;
    alert(`${t.name} service done — $${cost.toLocaleString()}`, 'info', t.id); tlog(t, `Serviced · $${cost.toLocaleString()} · condition ${Math.round(t.cond * 100)}%`); finishJob(t);
  } else if (j.what === 'home') {
    const dr = driverOf(t); if (dr) { dr.morale = 100; dr.daysOut = 0; }
    t.hos = freshHos(); alert(dr && dr.isYou ? `${t.name}: 34-hr reset done, hours refreshed` : `${t.name}: ${dr ? dr.name.split(' ')[0] : 'Driver'} is back from home time`, 'info', t.id); finishJob(t);
  }
}
function finishJob(t) {
  t.job = null; t.status = 'idle'; t.idleSince = G.t;
  if (!t.auto && G.settings.pauseOnIdle) G.pauseReq = true;
}
function deliver(t) {
  const L = loadById(t.job.loadId);
  const lateH = Math.max(0, (G.t - L.due) / HOUR);
  let gross = L.rate, pen = 0;
  if (lateH > 0) pen += Math.round(gross * Math.min(0.4, 0.1 + lateH * 0.02));
  if (L.latePick) pen += 250;
  const share = G.authority === 'own' ? 1 : G.carrierCut;
  const rev = Math.round(gross * share);
  accrue('rev', rev); if (pen) accrue('penalty', -pen); t.st.rev += rev - pen; t.wkRev = (t.wkRev || 0) + rev - pen;
  const net = rev - pen;
  const B = L.broker && BROKERS[L.broker], K = contractOf(L), who = B ? B.name : K ? K.shipper : 'Shipper';
  if (G.authority !== 'own') G.recv.push({ amt: net, due: G.t + 7 * DAY, desc: `Lone Star settlement · load #${L.id}` });
  else if (G.settings.quickPay && (!B || B.cs >= FACTOR_MIN_CS)) { const fee = Math.round(net * 0.03); G.recv.push({ amt: net - fee, due: G.t + DAY, desc: `Factored · ${who}` }); accrue('fees', -fee); }
  else {
    const slow = B && B.cs < 80 ? ri(0, 25) : 0, days = (B ? B.dtp : CONTRACT_TERMS_DAYS) + slow;
    if (B && B.cs < 70 && Math.random() < 0.04) { alert(`${B.name} stopped answering. Load #${L.id} (${'$' + net.toLocaleString()}) may never get paid.`, 'bad'); accrue('baddebt', -net); }
    else G.recv.push({ amt: net, due: G.t + days * DAY, desc: `${who} · load #${L.id}${G.settings.quickPay && B && B.cs < FACTOR_MIN_CS ? ' (factor declined — low credit)' : ''}` });
  }
  L.status = 'done'; L.deliveredAt = G.t; L.paid = net; L.late = lateH > 0; t.hooked = null;
  G.loads = G.loads.filter(x => x !== L); G.done.unshift(L); if (G.done.length > 80) G.done.length = 80;
  G.stats.delivered++; if (lateH > 0) G.stats.late++; G.stats.rev += net;
  if (L.contractId) { const c = G.contracts.find(c => c.id === L.contractId); if (c) c.done++; }
  alert(`${t.name} delivered ${L.com.toLowerCase()} in ${cityLabel(L.d)} — $${net.toLocaleString()}${lateH > 0 ? ` (${Math.ceil(lateH)}h late, −$${pen})` : ''}`, lateH > 0 ? 'warn' : 'good', t.id);
  const dr = driverOf(t);
  finishJob(t);
  if (dr && !dr.isYou && dr.morale < 25 && Math.random() < 0.5) quit(dr);
}
function quit(dr) {
  const t = G.trucks.find(t => t.id === dr.truckId); if (t) { t.driverId = null; t.auto = false; }
  G.drivers = G.drivers.filter(d => d !== dr);
  alert(`${dr.name} quit after ${dr.daysOut} days out. ${t ? t.name + ' is parked in ' + cityLabel(t.at) : ''}`, 'bad', t && t.id);
}

// ---------- actions ----------
function canDispatch(t) { return !t.job && t.driverId && !t.broken && canDrive(driverOf(t), t); }
// Lane average (what RateView would show): market all-in rate for this equipment, origin and length of haul.
function laneRpm(L) { return rpmFor(L.type, L.o, L.miles); }
// Counter a posted rate. Brokers flex more on stale posts and pickups that are close; asking far over the lane average usually fails.
function counterOffer(L, amt) {
  const B = L.broker && BROKERS[L.broker]; if (!B || L.countered) return 'fixed';
  L.countered = true;
  const ask = L.rate + amt, over = ask / (laneRpm(L) * L.miles) - 1, ageH = (G.t - (L.posted || G.t)) / HOUR, soon = clamp(1 - (L.ps - G.t) / DAY, 0, 1);
  const p = clamp(0.5 - over * 2.2 + Math.min(ageH, 12) * 0.025 + soon * 0.25 - (B.cs > 92 ? 0.1 : 0), 0.05, 0.9);
  if (Math.random() < p) { L.rate = ask; return 'yes'; }
  if (Math.random() < 0.25) { L.status = 'covered'; return 'covered'; }
  return 'no';
}
// Rough all-in break-even per mile for a truck: running costs plus fixed costs spread over ~2,500 mi a week.
function breakEven(t, at) {
  const dr = driverOf(t), loan = G.loans.find(l => l.id === t.loanId);
  const ins = G.authority === 'own' ? vehOf(t).ins * (mcAgeDays() < 365 ? FIRST_YEAR_INS : 1) : vehOf(t).insLease;
  const fixed = (ins + 45 + (loan ? loan.wk : 0)) / 2500;
  return fuelPrice(at != null ? at : (t.at != null ? t.at : G.hq)) / t.mpg + vehOf(t).maint + (dr && !dr.isYou ? dr.cpm : 0) + fixed;
}
// Trip facts a dispatcher looks at: all-in rate per mile, empty %, days out, whether it doubles back, where it leaves you.
function tripFacts(t, L, p) {
  const share = G.authority === 'own' ? 1 : G.carrierCut, pay = L.rate * share, all = p.dh + L.miles;
  const direct = cdist(t.at, L.d), backtrack = p.dh > 80 && all - direct > p.dh * 1.6;
  const dc = D.nodes[L.d].c, mkt = (OUTBOUND[dc.s] || 1) * Math.min(1.3, Math.sqrt(dc.w));
  return { pay, allIn: pay / Math.max(1, all), emptyPct: Math.round(p.dh / Math.max(1, all) * 100), days: (p.eta - G.t) / DAY, wait: Math.max(0, (p.start ?? L.ps) - p.arr) / MIN, dwait: Math.max(0, (p.dStart || 0) - (p.dArr || 0)) / MIN, backtrack, reload: mkt >= 1.05 ? 'strong' : mkt >= 0.75 ? 'average' : 'weak' };
}
function plan(t, L) { // estimate for booking a load
  let dh = cdist(t.at, L.o); if (dh < 1) { const A = anchorOf(t), S = siteFor(L, 'o'); if (A) dh = Math.hypot(A.x - S.x, A.y - S.y) * MI_PER_UNIT * 1.3; } // across town
  dh = Math.round(dh); const arr = G.t + estMin(dh) * MIN + (dh > 0 ? 0 : 0);
  const share = G.authority === 'own' ? 1 : G.carrierCut, dr = driverOf(t);
  const cpm = (dr && !dr.isYou ? dr.cpm : 0) + vehOf(t).maint + fuelPrice(L.o) / t.mpg;
  const net = L.rate * share - cpm * (dh + L.miles);
  let extra = hosDriveLeft(t.hos) / 60 < dh / 50 ? 10 * HOUR : 0; // out of hours before reaching pickup
  if (4200 - t.hos.cycle < (dh + L.miles) / 50 * 60 + 200) extra += 34 * HOUR; // 70-hr cycle runs out en route
  const arrX = arr + extra, start = pickupStart(L, arrX), dArr = start + (dockFor(L) + estMin(L.miles)) * MIN, dStart = dropStart(L, dArr), dl = dStart + undockFor(L) * MIN;
  return { dh, arr: arrX, start, dArr, dStart, ok: arrX <= L.pe, onTime: dl + (dl - G.t) * 0.08 <= L.due, eta: dl, net, hours: (dl - G.t) / HOUR, perHr: net / Math.max(1, (dl - G.t) / HOUR) };
}
function book(t, L) {
  if (!canDispatch(t) || L.status !== 'open' || !canBook(t, L)) return false;
  const A = anchorOf(t); // where the truck sits now, before the new job changes what that means
  L.status = 'booked'; L.truckId = t.id;
  t.job = { type: 'load', loadId: L.id, phase: 'drive', loaded: false, from: t.at, bookedAt: G.t };
  setRoute(t, L.o, siteFor(L, 'o'), A); if (!t.route) arrive(t);
  t.status = t.route ? (!t.trailer && isTractor(t) ? 'bobtail' : 'deadhead') : t.job.phase === 'wait' ? 'waiting' : 'loading';
  return true;
}
function sendTo(t, node, type = 'move') {
  if (t.job || t.broken) return false;
  if (type === 'shop') { t.job = { type: 'shop', phase: 'drive' }; arrive(t); t.status = 'shop'; return true; }
  if (!canDispatch(t)) return false;
  const A = anchorOf(t); t.job = { type, phase: 'drive', from: t.at, bookedAt: G.t }; setRoute(t, node, G.terminals.includes(node) ? yardSite(node) : null, A); if (!t.route) arrive(t);
  if (t.job) t.status = t.route ? (type === 'home' ? 'home' : 'moving') : type === 'shop' ? 'shop' : type === 'home' ? 'hometime' : t.status; return true;
}
function autoDispatch(t) {
  if (!t.auto || !canDispatch(t)) return;
  const dr = driverOf(t);
  if (dr && !dr.isYou && dr.morale < 35 && dr.home != null) { sendTo(t, dr.home, 'home'); alert(`${t.name} auto: home time for ${dr.name.split(' ')[0]}`, 'info', t.id); return; }
  if (t.cond < 0.5) { sendTo(t, t.at, 'shop'); alert(`${t.name} auto: into the shop for service`, 'info', t.id); return; }
  if (4200 - t.hos.cycle < 360) { t.job = { type: 'home', phase: 'drive', reset: true }; arrive(t); return; }
  let best = null, bs = -1e9;
  for (const L of G.loads) {
    if (L.status !== 'open' || !canBook(t, L)) continue;
    const dh = cdist(t.at, L.o); if (dh > 250) continue;
    const p = plan(t, L); if (!p.ok || !p.onTime) continue;
    const f = tripFacts(t, L, p);
    const s = p.perHr * (f.backtrack ? 0.6 : 1) * (f.emptyPct > 25 ? 0.8 : 1) + (L.contractId ? 250 : 0);
    if (s > bs) { bs = s; best = L; }
  }
  if (best && bs > 5) { book(t, best); return; }
  if (G.t - t.idleSince > 10 * HOUR) { // reposition toward a better freight market
    let bc = null, bv = 0;
    for (const ci of D.cities) { const m = cdist(t.at, ci); if (m < 60 || m > 380) continue; const v = D.nodes[ci].c.w / Math.sqrt(m); if (v > bv) { bv = v; bc = ci; } }
    if (bc != null && D.nodes[bc].c.w > D.nodes[t.at].c.w * 1.3) { const from = t.at; sendTo(t, bc); alert(`${t.name} auto: no freight in ${cityLabel(from)}, deadheading to ${cityLabel(bc)}`, 'info', t.id); }
  }
}

// ---------- periodic ----------
let lastWeekKey = null;
function hourly() {
  // expire & penalize
  for (const L of G.loads) if (L.status === 'open' && G.t > L.pe) {
    L.status = 'expired';
    if (L.contractId) { const c = G.contracts.find(c => c.id === L.contractId); money('penalty', -750); if (c) { c.miss++; alert(`Missed a tendered load for ${c ? c.shipper : 'a contract customer'} (${cityLabel(L.o)} → ${cityLabel(L.d)}): −$750`, 'bad'); if (c.miss >= 3 && c.active) { c.active = false; alert(`${c.shipper} pulled your ${cityLabel(c.o)} → ${cityLabel(c.d)} lane after 3 missed loads`, 'bad'); } } }
  }
  for (const L of G.loads) if (L.status === 'open' && !L.contractId && Math.random() < 0.035 * Math.pow(L.rate / L.miles / (CARGO[L.type].rpm * G.market.idx), 3)) L.status = 'covered';
  G.loads = G.loads.filter(l => l.status !== 'expired' && l.status !== 'covered');
  genLoadsHourly();
  // storms
  for (const s of G.storms) { s.x += s.vx; s.y += s.vy; s.life--; }
  G.storms = G.storms.filter(s => s.life > 0 && s.x < 1000);
  const mon = new Date(G.t).getUTCMonth(), p = (mon >= 10 || mon <= 2) ? 0.035 : 0.025;
  if (Math.random() < p && G.storms.length < 5) spawnStorm();
  // market
  const m = G.market; m.idx = clamp(m.idx + (1 - m.idx) * 0.004 + rnd(-0.006, 0.006), 0.78, 1.3); m.diesel = clamp(m.diesel + (DIESEL_TARGET - m.diesel) * 0.003 + rnd(-0.008, 0.008), 4.2, 7.4);
  // receivables
  for (const r of G.recv) if (G.t >= r.due) { G.cash += r.amt; r.paid = true; }
  G.recv = G.recv.filter(r => !r.paid);
  // authority
  if (G.authority === 'pending' && G.t >= G.authorityAt) {
    G.authority = 'own'; G.authorityStart = G.t;
    let need = 0; for (const t of G.trucks) if (!t.trailerOwned) { if (!t.job) t.trailer = null; else t.returnTrailer = true; need++; }
    alert(`Your operating authority is active. ${need ? need + ' carrier trailer(s) go back — buy your own trailers.' : ''}`, 'good');
  }
  for (const t of G.trucks) if (t.returnTrailer && !t.job) { t.trailer = null; t.returnTrailer = false; }
  for (const t of G.trucks) autoDispatch(t);
  // daily (HQ midnight)
  const L = local(G.t, D.nodes[G.hq].z);
  if (L.h === 0) daily(L);
  if (G.cash < 0) money('interest', G.cash * 0.18 / 365 / 24);
}
function daily(L) {
  for (const d of G.drivers) {
    if (d.training && G.t >= d.training) { d.training = 0; d.cdl = true; alert(`${d.isYou ? 'You' : d.name} passed the CDL-A skills test. Tractors unlocked${d.isYou ? ' for you' : ''}.`, 'good'); }
    if (d.isYou) continue;
    const t = G.trucks.find(t => t.id === d.truckId);
    const home = t && t.job && t.job.what === 'home';
    if (!home) d.daysOut++;
    if (d.daysOut > 12) d.morale -= 4;
    if (d.cpm < 0.58) d.morale -= 1; else if (d.cpm > 0.66) d.morale += 1;
    if (!t) d.morale -= 2;
    d.morale = clamp(d.morale, 0, 100);
    if (d.morale < 20 && (!t || !t.job) && Math.random() < 0.2) quit(d);
    else if (d.morale < 30 && d.morale + 4 >= 30) alert(`${d.name} is unhappy — ${d.daysOut} days out. Send them home.`, 'warn', t && t.id);
  }
  // bankruptcy
  if (G.cash < -CREDIT) { G.negDays++; alert(`Over your credit line by $${Math.round(-CREDIT - G.cash).toLocaleString()} — day ${G.negDays} of 7`, 'bad'); if (G.negDays >= 7) G.over = true; }
  else G.negDays = 0;
  if (L.wd === 'Mon') weekly();
}
function weekly() {
  // fixed costs
  const nT = G.trucks.length;
  const firstYear = mcAgeDays() < 365 ? FIRST_YEAR_INS : 1;
  const ins = Math.round(G.trucks.reduce((s, t) => s + (G.authority === 'own' ? vehOf(t).ins * firstYear : vehOf(t).insLease), 0));
  money('insurance', -ins);
  money('overhead', -45 * nT);
  const rent = G.terminals.filter(n => n !== G.hq || G.mode === 'yard').length * 750;
  if (rent) money('rent', -rent);
  for (const l of G.loans) { const int = l.bal * l.apr / 52, pmt = Math.min(l.wk, l.bal + int); money('loans', -pmt); l.bal = Math.max(0, l.bal - (pmt - int)); }
  G.loans = G.loans.filter(l => l.bal > 1);
  for (const t of G.trucks) if (t.loanId && !G.loans.find(l => l.id === t.loanId)) t.loanId = null;
  // close week
  for (const t of G.trucks) { t.lastWkRev = t.wkRev || 0; t.wkRev = 0; }
  G.week.end = G.t; G.weeks.unshift(G.week); if (G.weeks.length > 26) G.weeks.length = 26;
  G.week = { start: G.t };
  // refresh markets
  G.market.trucks = genMarket();
  G.pool = {}; for (const n of G.terminals) G.pool[n] = Array.from({ length: ri(3, 5) }, () => genDriver(n));
  for (const c of G.contracts) if (c.active) { c.weeks--; if (c.weeks <= 0) { c.active = false; alert(`Contract ${cityLabel(c.o)} → ${cityLabel(c.d)} completed`, 'good'); } else scheduleContractWeek(c); }
  G.offers = G.offers.filter(o => o.exp > G.t);
  refreshBiz();
  if (G.authority === 'own' && Math.random() < 0.7) { const o = genContractOffer(); G.offers.push(o); alert(`${o.shipper} offers a dedicated lane: ${o.perWk} loads/wk ${TYPES[o.type]} ${cityLabel(o.o)} → ${cityLabel(o.d)} at $${o.rate.toLocaleString()}/load`, 'good'); }
  alert(`Weekly costs paid: insurance $${ins.toLocaleString()}${rent ? ', rent $' + rent.toLocaleString() : ''}, loans & overhead`, 'info');
}
function stepMinute() {
  G.t += MIN;
  for (const t of G.trucks) stepTruck(t);
  if (G.t % HOUR === 0) hourly();
}

// ---------- new game ----------
// Starting situations, modeled on how people actually get into trucking.
const MODES = {
  lease: { name: 'Leased on to a carrier', diff: 'Easy',
    blurb: 'You own a paid-off used box truck and lease it on to Lone Star Freight Lines, an expedite carrier. You run under their USDOT/MC. They carry primary liability and cargo insurance, plates and ELD, and find the freight. You pay fuel, maintenance, physical damage and bobtail insurance. Settlement: 75% of linehaul, paid weekly.' },
  authority: { name: 'New authority', diff: 'Medium',
    blurb: 'Your own USDOT and MC number just went active, with one financed used box truck. You keep 100% of the rate but pay your own primary liability and cargo insurance at new-authority prices. Many brokers won’t load an MC under 90 days old. Brokers pay net 30, or factor for 3%.' },
  yard: { name: 'Buy a small fleet', diff: 'Medium',
    blurb: 'Buy an established local box-truck company with an SBA 7(a) loan: 10% down, 10-year term. You get its three trucks and drivers, a dedicated customer, its terminal and its seasoned authority. You run the office.' },
  loan: { name: 'First truck', diff: 'Hard',
    blurb: 'Fifteen thousand saved and no truck. Lenders treat you as a first-time buyer with no business credit: 20% down and a high rate for your first 6 months. Buy a box truck or hotshot rig, then lease on to a carrier or file for your own authority.' }
};
const NEW_MC_DAYS = 90, FIRST_YEAR_INS = 1.4;
const mcAgeDays = () => G.authority === 'own' && G.authorityStart != null ? (G.t - G.authorityStart) / DAY : Infinity;
const brokerOk = L => !!L.contractId || mcAgeDays() >= NEW_MC_DAYS || (L.broker ? BROKERS[L.broker].newMc : L.newMcOk !== false); // many brokers require 90+ days of authority
const canBook = (t, L) => trailerOk(t, L) && brokerOk(L);
function finTerms(l) { // equipment financing: first-time buyers put more down and pay a higher rate
  const first = G.firstBuyerUntil && G.t < G.firstBuyerUntil;
  return { down: Math.round(l.price * (first ? 0.2 : 0.15)), apr: +(l.apr + (first ? 0.08 : 0)).toFixed(3), months: l.miles ? 48 : 60, first };
}
function newGame(name, mode, hq) {
  G = {
    v: 1, name, mode, hq, t: Math.floor(Date.now() / MIN) * MIN, speed: 1, prevSpeed: 2, wall: Date.now(), cash: 0, authority: 'leased', authorityAt: 0, authorityStart: null, carrierCut: 0.75,
    trucks: [], drivers: [], loads: [], done: [], terminals: [hq], contracts: [], offers: [], recv: [], loans: [], alerts: [], newAlerts: [], week: {}, weeks: [], storms: [],
    market: { idx: 1.0, diesel: 6.0, trucks: [] }, pool: {}, stats: { delivered: 0, late: 0, miles: 0, rev: 0 }, nextId: 0, negDays: 0, over: false,
    settings: { pauseOnIdle: true, quickPay: true, awayRealtime: true }, created: Date.now(), ratesV2: true, graphV: D.graphV
  };
  G.week = { start: G.t };
  G.market.trucks = genMarket();
  G.pool[hq] = Array.from({ length: 4 }, () => genDriver(hq));
  const you = () => { const d = genDriver(hq); d.name = 'You'; d.isYou = true; d.cdl = false; d.cpm = 0; d.morale = 100; G.drivers.push(d); return d; };
  const box = () => { const l = genListing(false, 'box'); l.cond = Math.max(l.cond, 0.72); return l; };
  if (mode === 'lease') {
    G.cash = 6000; const t = newTruck(box(), hq); G.trucks.push(t); const d = you(); d.truckId = t.id; t.driverId = d.id;
  } else if (mode === 'authority') {
    G.authority = 'own'; G.authorityStart = G.t; G.cash = 10000;
    const l = box(); const t = newTruck(l, hq); G.trucks.push(t);
    const ln = addLoan(`${t.name} equipment loan`, Math.round(l.price * 0.85), 0.135, 48); t.loanId = ln.id;
    const d = you(); d.truckId = t.id; t.driverId = d.id;
  } else if (mode === 'yard') {
    G.authority = 'own'; G.authorityStart = G.t - ri(3, 9) * 365 * DAY;
    let equip = 0;
    for (let k = 0; k < 3; k++) { const l = box(); equip += truckValue(l.year, l.miles, l.cond, 'box'); const t = newTruck(l, hq); G.trucks.push(t); const d = genDriver(hq); d.truckId = t.id; t.driverId = d.id; G.drivers.push(d); t.auto = true; tlog(t, 'Came with the business'); }
    const price = Math.round((equip + 45000) / 1000) * 1000, down = Math.round(price * 0.1);
    addLoan('SBA 7(a) acquisition loan', price - down, 0.105, 120);
    G.cash = 25000; // working capital left after the 10% down payment
    const o = genContractOffer(hq, 'box'); o.perWk = 3; o.d = pick(D.cities.filter(c => { const m = cdist(hq, c); return m > 120 && m < 450; })); o.miles = Math.round(cdist(hq, o.d)); o.rate = Math.round(rpmFor('box', hq, o.miles) * 1.15 * o.miles / 5) * 5; o.weeks = 26; acceptContract(o, true);
  } else {
    G.cash = 15000; G.firstBuyerUntil = G.t + 182 * DAY; you();
  }
  genLoadsHourly(1);
  G.biz = Array.from({ length: 4 }, genBusiness);
  alert(`${name} opens for business in ${cityLabel(hq)}. ${MODES[mode].name}.`, 'good');
}
// ---------- businesses for sale ----------
function wpick(items, w) { let tot = 0; const ws = items.map(x => { const v = Math.max(0, w(x)); tot += v; return v; }); let r = Math.random() * tot; for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; } return items[items.length - 1]; }
function genBusiness() {
  const pk = pick(Object.keys(BIZ_PROFILES)), P = BIZ_PROFILES[pk], rk = pick(Object.keys(BIZ_REASONS)), R = BIZ_REASONS[rk];
  const city = wpick(D.cities, ci => P.where(D.nodes[ci].c) * Math.sqrt(D.nodes[ci].c.w)), n = ri(P.size[0], P.size[1]);
  const trucks = [], drivers = [];
  for (let i = 0; i < n; i++) {
    const [kind, tr] = wpick(P.fleet, f => f[2]), l = genListing(false, kind);
    l.trailer = VEHICLES[kind].builtIn ? null : tr; if (R.wear) l.cond = Math.max(0.4, +(l.cond - R.wear).toFixed(2));
    l.value = truckValue(l.year, l.miles, l.cond, kind) + (l.trailer ? Math.round(TRAILERS[l.trailer].price * 0.55) : 0);
    l.sale = Math.round(l.value * R.mult / 100) * 100; trucks.push(l);
    if (R.whole) { const d = genDriver(city); d.cdl = d.cdl || VEHICLES[kind].cdl; d.morale = ri(55, 90); drivers.push(d); }
  }
  const spare = R.assets ? P.spare.filter(() => Math.random() < 0.6).map(k => ({ id: uid(), k, sale: Math.round(TRAILERS[k].price * 0.45 * R.mult / 100) * 100 })) : [];
  const contracts = [];
  if (R.whole) { const nc = ri(P.contracts[0], P.contracts[1]); for (let i = 0; i < nc; i++) { const l = pick(trucks); const ty = TRAILERS[l.trailer || VEHICLES[l.kind].builtIn].hauls[0]; const c = genContractOffer(city, ty); c.weeks = ri(6, 16); contracts.push(c); } }
  const equip = trucks.reduce((s, l) => s + l.value, 0), goodwill = R.whole ? 15000 + 9000 * contracts.length + 1500 * drivers.length : 0;
  const debt = R.whole ? Math.round(equip * rnd(0, 0.45) / 1000) * 1000 : 0;
  const price = Math.max(5000, Math.round(((equip + goodwill) * R.mult - debt) / 1000) * 1000);
  return { id: uid(), name: `${pick(BIZ_NAMES)} ${pick(P.words)}`, profile: pk, reason: rk, city, trucks, drivers, spare, contracts, debt, equip, goodwill, price, authority: R.whole, listed: G.t, exp: G.t + ri(21, 45) * DAY };
}
function bizTruck(b, l) {
  const t = newTruck({ ...l }, b.city); t.trailerOwned = true; if (!VEHICLES[l.kind].builtIn) t.trailer = l.trailer || null;
  G.trucks.push(t); return t;
}
function ensureTerminal(ci) { if (!G.terminals.includes(ci)) { G.terminals.push(ci); G.pool[ci] = Array.from({ length: 3 }, () => genDriver(ci)); return true; } return false; }
function buyBusiness(b, financed) {
  const R = BIZ_REASONS[b.reason]; if (!R.whole) return 'This one only sells equipment';
  const down = financed ? Math.round(b.price * 0.2) : b.price;
  if (G.cash < down) return `Need ${'$' + down.toLocaleString()} cash`;
  money('acquisition', -down);
  if (financed) addLoan(`Acquisition loan — ${b.name}`, b.price - down, 0.105, 84);
  if (b.debt) addLoan(`Assumed debt — ${b.name}`, b.debt, 0.09, 60);
  const newTerm = ensureTerminal(b.city);
  if (b.authority && G.authority !== 'own') {
    G.authority = 'own'; G.authorityStart = G.t - ri(2, 8) * 365 * DAY; // you take over their seasoned MC
    for (const t of G.trucks) if (!t.trailerOwned && t.trailer && !t.job) t.trailer = null; else if (!t.trailerOwned && t.trailer) t.returnTrailer = true;
  }
  b.trucks.forEach((l, i) => { const t = bizTruck(b, l), d = b.drivers[i]; if (d) { d.truckId = t.id; t.driverId = d.id; G.drivers.push(d); } t.auto = true; tlog(t, `Came with the ${b.name} acquisition`); });
  for (const c of b.contracts) acceptContract(c, true);
  G.biz = G.biz.filter(x => x !== b);
  alert(`Acquired ${b.name}: ${b.trucks.length} trucks, ${b.drivers.length} drivers${b.contracts.length ? ', ' + b.contracts.length + ' contracts' : ''}${newTerm ? ', terminal in ' + cityLabel(b.city) : ''}`, 'good');
  return null;
}
function buyBizAsset(b, id, targetId) {
  const l = b.trucks.find(x => x.id === id), sp = b.spare.find(x => x.id === id);
  if (l) {
    if (G.cash < l.sale) return `Need $${l.sale.toLocaleString()} cash`;
    money('equipment', -l.sale); const t = bizTruck(b, l); tlog(t, `Bought at the ${b.name} ${BIZ_REASONS[b.reason].label.toLowerCase()}`);
    b.trucks = b.trucks.filter(x => x !== l);
    const d = G.drivers.find(d => !d.truckId && !d.training && canDrive(d, t)); if (d) { d.truckId = t.id; t.driverId = d.id; }
    alert(`Bought ${t.name}: ${l.year} ${VEHICLES[l.kind].name.toLowerCase()} in ${cityLabel(b.city)}${t.driverId ? '' : ' — needs a driver'}`, 'good', t.id);
  } else if (sp) {
    const t = G.trucks.find(x => x.id === targetId); if (!t) return 'Pick a truck for it';
    if (G.cash < sp.sale) return `Need $${sp.sale.toLocaleString()} cash`;
    money('equipment', -sp.sale); t.trailer = sp.k; t.trailerOwned = true; tlog(t, `Got a used ${TRAILERS[sp.k].name.toLowerCase()} from ${b.name}`);
    b.spare = b.spare.filter(x => x !== sp);
    alert(`${t.name} now pulls a used ${TRAILERS[sp.k].name.toLowerCase()}`, 'good', t.id);
  } else return 'Already sold';
  if (!b.trucks.length && !b.spare.length) G.biz = G.biz.filter(x => x !== b);
  else if (BIZ_REASONS[b.reason].whole) { b.reason = 'downsizing'; b.drivers = []; b.contracts = []; } // partial sale ends the whole-company offer
  return null;
}
function refreshBiz() {
  G.biz = (G.biz || []).filter(b => b.exp > G.t);
  if (G.biz.length < 6 && Math.random() < 0.65) { const b = genBusiness(); G.biz.push(b); if (BIZ_REASONS[b.reason].whole) alert(`For sale: ${b.name}, a ${BIZ_PROFILES[b.profile].name.toLowerCase()} in ${cityLabel(b.city)} — ${b.trucks.length} trucks`, 'info'); }
}
const CDL_COST = 5500, CDL_DAYS = 21;
function startCDL(d) {
  if (d.cdl || d.training || G.cash < CDL_COST) return false;
  const t = G.trucks.find(t => t.id === d.truckId); if (t && t.job) return false;
  if (t) { t.driverId = null; t.auto = false; tlog(t, `${d.isYou ? 'You' : d.name} left for CDL school`); }
  d.truckId = null; d.training = G.t + CDL_DAYS * DAY; money('equipment', -CDL_COST);
  alert(`${d.isYou ? 'You start' : d.name + ' starts'} CDL-A school — back ${CDL_DAYS} days from now`, 'info'); return true;
}
function remapGraph(g) {
  if ((g.graphV || 1) === D.graphV) return;
  const map = D.remap[g.graphV || 1] || {}; const R = id => id == null ? id : (map[id] != null ? map[id] : id);
  g.hq = R(g.hq); g.terminals = [...new Set(g.terminals.map(R))];
  const pool = {}; for (const k in g.pool || {}) pool[R(+k)] = g.pool[k]; g.pool = pool;
  for (const d of g.drivers) d.home = R(d.home);
  for (const L of [...g.loads, ...g.done]) { L.o = R(L.o); L.d = R(L.d); if (L.status === 'open' || L.status === 'booked') L.miles = Math.max(1, Math.round(cdist(L.o, L.d))); }
  for (const c of [...(g.contracts || []), ...(g.offers || [])]) { c.o = R(c.o); c.d = R(c.d); c.miles = Math.max(1, Math.round(cdist(c.o, c.d))); }
  for (const b of g.biz || []) b.city = R(b.city);
  for (const t of g.trucks) {
    t.at = R(t.at); if (t.job && t.job.from != null) t.job.from = R(t.job.from);
    if (t.route) { const frac = t.route.total ? t.route.pos / t.route.total : 0, from = R(t.route.from), to = R(t.route.to); const r = route(from, to); if (r) { r.pos = frac * r.total; t.route = r; } else { t.route = null; t.at = to; } }
  }
  g.graphV = D.graphV;
}
function migrate(g) { // older saves: everything was a sleeper tractor driven by CDL holders
  remapGraph(g);
  for (const c of [...(g.contracts || []), ...(g.offers || [])]) if (!c.shipper) c.shipper = `${pick(SHIPPER_A)} ${pick(SHIPPER_B[c.type] || SHIPPER_B.van)}`;
  if (!g.ratesV2) { g.ratesV2 = true; g.market.diesel = DIESEL_TARGET; g.market.idx = 1.0; const f = { van: 3.11 / 2.05, reefer: 3.7 / 2.4, flat: 3.61 / 2.6, step: 3.85 / 2.85, box: 2.4 / 1.85, hotshot: 2.2 / 1.85, cars: 2.4 / 2.05 }; for (const L of g.loads) if (L.status === 'open' && !L.contractId) L.rate = Math.round(L.rate * (f[L.type] || 1) / 5) * 5; }
  if (g.authority === 'own' && g.authorityStart == null) g.authorityStart = g.t - 365 * DAY;
  for (const t of g.trucks) { if (!t.kind) t.kind = 'semi'; if (!t.events) t.events = []; }
  for (const d of g.drivers) if (d.cdl === undefined) d.cdl = true;
  if (g.market && g.market.trucks && g.market.trucks.some(l => !l.kind)) g.market.trucks.forEach(l => l.kind = l.kind || 'semi');
}
function acceptContract(o, silent) {
  const c = { ...o, active: true, miss: 0, done: 0 }; delete c.exp; G.contracts.push(c); G.offers = G.offers.filter(x => x.id !== o.id); scheduleContractWeek(c);
  if (!silent) alert(`Signed with ${c.shipper}: ${c.perWk} loads/wk ${cityLabel(c.o)} → ${cityLabel(c.d)} for ${c.weeks} weeks`, 'good');
}
if (typeof module !== 'undefined') module.exports = { VEHICLES, TRAILERS, CARGO, startCDL, migrate, genBusiness, buyBusiness, buyBizAsset, initData, newGame, stepMinute, get G() { return G }, set G(v) { G = v }, get D() { return D }, book, plan, autoDispatch, routePoint, truckXY, MIN, HOUR, DAY, cityLabel };
