// ===== Real street map (MapLibre GL + OpenFreeMap / OpenStreetMap tiles) =====
// Used wherever the browser can reach the map servers. Claude's artifact viewer blocks outside requests,
// and there's no network on a plane, so the built-in SVG map stays as the fallback.
// Inverse of d3.geoAlbersUsa (lower 48 part) at scale 1300, translate [487.5, 305]
const ALB = (() => {
  const rad = Math.PI / 180, p0 = 29.5 * rad, p1 = 45.5 * rad, sy0 = Math.sin(p0), n = (sy0 + Math.sin(p1)) / 2, c = 1 + sy0 * (2 * n - sy0), r0 = Math.sqrt(c) / n;
  const raw = (l, p) => { const r = Math.sqrt(c - 2 * n * Math.sin(p)) / n; return [r * Math.sin(l * n), r0 - r * Math.cos(l * n)]; };
  const k = 1300, tx = 487.5, ty = 305, [cx, cy] = raw(-0.6 * rad, 38.7 * rad), dx = tx - k * cx, dy = ty + k * cy;
  return {
    inv(x, y) {
      const X = (x - dx) / k, Y = (dy - y) / k, r0y = r0 - Y;
      let l = Math.atan2(X, Math.abs(r0y)) * Math.sign(r0y); if (r0y * n < 0) l -= Math.PI * Math.sign(X) * Math.sign(r0y);
      const lon = l / n / rad - 96, lat = Math.asin(Math.max(-1, Math.min(1, (c - (X * X + r0y * r0y) * n * n) / (2 * n)))) / rad;
      return [lon, lat];
    },
    fwd(lon, lat) { const [X, Y] = raw((lon + 96) * rad, lat * rad); return [X * k + dx, dy - Y * k]; }
  };
})();


const RM = { state: 'unknown', map: null, ready: false, trucks: {}, stops: [], terms: [], routeKey: '', laneKey: '' };
const RM_VER = '4.7.1';
const RM_JS = [`https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/${RM_VER}/maplibre-gl.js`, `https://unpkg.com/maplibre-gl@${RM_VER}/dist/maplibre-gl.js`];
const RM_CSS = [`https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/${RM_VER}/maplibre-gl.css`, `https://unpkg.com/maplibre-gl@${RM_VER}/dist/maplibre-gl.css`];
const rmDark = () => document.documentElement.dataset.theme === 'dark' || (document.documentElement.dataset.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
const RM_STYLE = () => `https://tiles.openfreemap.org/styles/${rmDark() ? 'dark' : 'liberty'}`;
const ll = (x, y) => ALB.inv(x, y);
const emptyFC = { type: 'FeatureCollection', features: [] };
function rmLoadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); setTimeout(() => rej('timeout'), 9000); }); }
async function rmProbe() {
  if (RM.state === 'ok' || RM.state === 'no') return RM.state === 'ok';
  if (RM.state === 'checking') return false;
  RM.state = 'checking';
  try {
    if (!navigator.onLine) throw 'offline';
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 4500);
    RM.styleUrl = RM_STYLE(); let r = await fetch(RM.styleUrl, { signal: ctl.signal }).catch(() => null);
    if (!r || !r.ok) { RM.styleUrl = 'https://tiles.openfreemap.org/styles/liberty'; r = await fetch(RM.styleUrl, { signal: ctl.signal }); }
    clearTimeout(tm); if (!r.ok) throw 'style';
    if (!window.maplibregl) {
      let ok = false; for (const u of RM_JS) { try { await rmLoadScript(u); ok = !!window.maplibregl; if (ok) break; } catch (e) { } }
      if (!ok) throw 'js';
      for (const h of RM_CSS) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = h; document.head.appendChild(l); }
    }
    RM.state = 'ok';
  } catch (e) { RM.state = 'no'; }
  return RM.state === 'ok';
}
function rmInit() {
  const el = document.createElement('div'); el.id = 'rmap'; $('#mapwrap').prepend(el);
  const m = new maplibregl.Map({ container: el, style: RM.styleUrl || RM_STYLE(), center: [-96, 38.5], zoom: 3.2, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
  m.touchZoomRotate.disableRotation();
  RM.map = m;
  m.on('load', () => {
    m.addSource('lane', { type: 'geojson', data: emptyFC });
    m.addLayer({ id: 'lane', type: 'line', source: 'lane', paint: { 'line-color': '#1f5fd0', 'line-width': 3, 'line-opacity': 0.55, 'line-dasharray': [2, 2] } });
    m.addSource('jobs', { type: 'geojson', data: emptyFC });
    m.addLayer({ id: 'jobs', type: 'circle', source: 'jobs', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 3, 2.5, 7, 4.5, 11, 7],
      'circle-color': ['match', ['get', 'k'], 'good', '#1b9e5a', 'contract', '#8a4fd6', '#8a94a0'],
      'circle-stroke-color': '#fff', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 9, 1.5], 'circle-opacity': 0.92 } });
    m.addSource('route', { type: 'geojson', data: emptyFC });
    m.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#1f5fd0', 'line-width': 5, 'line-opacity': 0.85 } });
    m.addSource('storms', { type: 'geojson', data: emptyFC });
    // radius in meters → pixels: ~123,000 m per pixel at zoom 0 at US latitudes
    m.addLayer({ id: 'storms', type: 'circle', source: 'storms', paint: { 'circle-color': '#5b7fa6', 'circle-opacity': 0.25, 'circle-blur': 0.6, 'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 0, ['/', ['get', 'r'], 123000], 20, ['/', ['*', ['get', 'r'], 1048576], 123000]] } });
    RM.ready = true; RM.routeKey = RM.laneKey = ''; rmDraw(true);
    if (ui.pendingFit) { const f = ui.pendingFit; ui.pendingFit = null; f(); }
  });
  m.on('click', e => rmClick(e));
}
function rmLine(coordsXY) { return { type: 'FeatureCollection', features: coordsXY.length ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coordsXY.map(([x, y]) => ll(x, y)) }, properties: {} }] : [] }; }
function routeXY(r, fromPos = 0) {
  const out = []; if (!r) return out;
  for (let i = 0; i < r.e.length; i++) { if (r.cum[i + 1] < fromPos) continue; const p = D.edges[r.e[i]].p, n = p.length / 2; for (let k = 0; k < n; k++) { const kk = r.d[i] > 0 ? k : n - 1 - k; out.push([p[2 * kk], p[2 * kk + 1]]); } }
  return out;
}
function rmMarker(cls, html) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; return el; }
function rmDraw(force) {
  if (!RM.ready || !G) return;
  const m = RM.map, fid = focusTruckId(), ids = new Set();
  G.trucks.forEach((t, i) => {
    if (t._x == null) return; ids.add(t.id);
    let mk = RM.trucks[t.id];
    if (!mk) { mk = new maplibregl.Marker({ element: rmMarker('rmtruck', '') }).setLngLat(ll(t._x, t._y)).addTo(m); mk.getElement().dataset.id = t.id; RM.trucks[t.id] = mk; }
    mk.setLngLat(ll(t._x, t._y)).setOffset(parkedOffset(t, 13, 16));
    const el = mk.getElement(); el.textContent = String(i + 1); el.title = `${t.name} · ${(STATUS[t.status] || STATUS.idle)[0]}`; el.style.background = (STATUS[t.status] || STATUS.idle)[1]; el.classList.toggle('sel', fid === t.id);
  });
  for (const id in RM.trucks) if (!ids.has(+id)) { RM.trucks[id].remove(); delete RM.trucks[id]; }
  const st = fid != null && G.trucks.find(t => t.id === fid);
  const rk = st && st.route ? st.id + ':' + st.route.from + '-' + st.route.to + ':' + Math.floor(st.route.pos / 5) : '';
  if (rk !== RM.routeKey || force) { RM.routeKey = rk; const tg = st && targetOf(st); m.getSource('route').setData(rmLine(st && st.route ? [[st._x, st._y], ...routeXY(st.route, st.route.pos), ...(tg ? [[tg.x, tg.y]] : [])] : [])); }
  let lk = ''; let L = null;
  if (st && st.job && st.job.loadId && !st.job.loaded) { L = loadById(st.job.loadId); if (L) lk = L.o + '-' + L.d; }
  if (ui.hoverLoad) { L = ui.hoverLoad; lk = 'h' + L.id; }
  if (lk !== RM.laneKey || force) { RM.laneKey = lk; m.getSource('lane').setData(rmLine(lk && L ? (([a, b]) => [[a.x, a.y], ...routeXY(route(L.o, L.d)), [b.x, b.y]])([siteFor(L, 'o'), siteFor(L, 'd')]) : [])); }
  // stops: PU / DEL for the selected truck
  const stops = [];
  if (st && st.job) { const SL = st.job.loadId && loadById(st.job.loadId); if (SL && !st.job.loaded) stops.push([SL.o, 'PU', siteFor(SL, 'o')]); if (SL) stops.push([SL.d, 'DEL', siteFor(SL, 'd')]); else if (st.route) stops.push([st.route.to, 'TO', targetOf(st)]); }
  const sk = stops.map(s => s[0] + s[1] + (s[2] ? s[2].x.toFixed(3) + s[2].y.toFixed(3) : '')).join('|');
  if (sk !== RM.stopKey || force) { RM.stopKey = sk; RM.stops.forEach(x => x.remove()); RM.stops = stops.map(([n, tag, s]) => new maplibregl.Marker({ element: rmMarker('rmstop', `<i></i><b>${tag} · ${esc(shortCity(n))}</b>`), anchor: 'left', offset: [-7, 0] }).setLngLat(ll((s || D.nodes[n]).x, (s || D.nodes[n]).y)).addTo(m)); }
  // every truck's shipper and receiver (the selected truck's are labeled above)
  const pins = [];
  G.trucks.forEach((t, i) => { if (t.id === fid || !t.job || t.job.type !== 'load') return; const PL = loadById(t.job.loadId); if (!PL) return; if (!t.job.loaded) pins.push([siteFor(PL, 'o'), `PU ${i + 1}`, '']); pins.push([siteFor(PL, 'd'), `DEL ${i + 1}`, 'del']); });
  const pk = pins.map(p => p[1] + p[0].x.toFixed(3)).join('|');
  if (pk !== RM.pinKey || force) { RM.pinKey = pk; (RM.pins || []).forEach(x => x.remove()); RM.pins = pins.map(([s, txt, cls]) => new maplibregl.Marker({ element: rmMarker('rmpin ' + cls, txt), anchor: 'bottom', offset: [0, -4] }).setLngLat(ll(s.x, s.y)).addTo(m)); }
  rmJobs();
  const tk = G.terminals.join();
  if (tk !== RM.termKey || force) { RM.termKey = tk; RM.terms.forEach(x => x.remove()); RM.terms = G.terminals.map(n => { const y = yardSite(n); return new maplibregl.Marker({ element: rmMarker('rmterm', `<i></i>YARD${y.road ? ' · ' + esc(y.road) : ''}`) }).setLngLat(ll(y.x, y.y)).addTo(m); }); }
  if (force || Math.random() < 0.03) m.getSource('storms').setData({ type: 'FeatureCollection', features: G.storms.map(s => ({ type: 'Feature', geometry: { type: 'Point', coordinates: ll(s.x, s.y) }, properties: { r: s.r * 3.08 * 1609 } })) });
}
function rmJobs(force) {
  if (!RM.ready) return; const key = jobsKey(); if (!force && key === RM.jobsKey) return; RM.jobsKey = key;
  RM.map.getSource('jobs').setData({ type: 'FeatureCollection', features: ui.jobs === 'off' ? [] : mapJobs().map(L => { const s = siteFor(L, 'o'); return { type: 'Feature', geometry: { type: 'Point', coordinates: ll(s.x, s.y) }, properties: { id: L.id, k: jobKind(L) } }; }) });
}
function rmClick(e) {
  const hit = e.originalEvent && e.originalEvent.target.closest && e.originalEvent.target.closest('.rmtruck');
  if (hit && !ui.move) { ui.mapFocus = { kind: 'truck', id: +hit.dataset.id }; renderMapCard(); drawTrucks(true); return; }
  const m = RM.map, pt = e.point; let best = null, bd = 26;
  for (const t of G.trucks) { if (t._x == null) continue; const q = m.project(ll(t._x, t._y)), d = Math.hypot(q.x - pt.x, q.y - pt.y); if (d < bd) { bd = d; best = ['truck', t.id]; } }
  if (best && !ui.move) { ui.mapFocus = { kind: 'truck', id: best[1] }; renderMapCard(); drawTrucks(true); return; }
  if (!ui.move && ui.jobs !== 'off') { // a load dot: review it for the selected truck, or open its details
    const fs = m.queryRenderedFeatures([[pt.x - 12, pt.y - 12], [pt.x + 12, pt.y + 12]], { layers: ['jobs'] });
    let jb = null, jd = 1e9; for (const f of fs) { const q = m.project(f.geometry.coordinates), d = Math.hypot(q.x - pt.x, q.y - pt.y); if (d < jd) { jd = d; jb = f; } }
    const L = jb && G.loads.find(l => l.id === jb.properties.id); if (L) { openJob(L); return; }
  }
  bd = 28; best = null;
  for (const ci of D.cities) { const n = D.nodes[ci], q = m.project(ll(n.x, n.y)), d = Math.hypot(q.x - pt.x, q.y - pt.y); if (d < bd) { bd = d; best = ci; } }
  ui.mapFocus = best != null ? { kind: 'city', id: best } : (ui.move ? ui.mapFocus : null); renderMapCard(); drawTrucks(true);
}
function rmFitXY(pts, padBottom = 20) {
  if (!RM.ready) { ui.pendingFit = () => rmFitXY(pts, padBottom); return; }
  let w = 180, s = 90, e = -180, n = -90;
  for (const [x, y] of pts) { const [lo, la] = ll(x, y); w = Math.min(w, lo); e = Math.max(e, lo); s = Math.min(s, la); n = Math.max(n, la); }
  const span = Math.max(e - w, n - s); if (span < 0.3) { RM.map.flyTo({ center: [(w + e) / 2, (s + n) / 2], zoom: 8.5, duration: 600 }); return; }
  RM.map.fitBounds([[w, s], [e, n]], { padding: { top: 80, bottom: padBottom, left: 40, right: 150 }, duration: 600, maxZoom: 11 });
}
function rmActive() { return RM.ready && RM.map && onMap(); }
