// ===== LONG HAUL — UI =====
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fm = n => (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString();
const fmtDur = m => { m = Math.max(0, Math.round(m)); const d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60), mm = m % 60; return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`; };
function fmtAt(t, node) {
  const z = node == null ? D.nodes[G.hq].z : D.nodes[node].z, L = local(t, z), mm = new Date(t).getUTCMinutes();
  const h12 = (L.h % 12) || 12; return `${L.wd} ${h12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${L.h < 12 ? 'AM' : 'PM'}`;
}
const STATUS = { loaded: ['In transit', 'var(--s-loaded)'], deadhead: ['Deadhead', 'var(--s-empty)'], bobtail: ['Bobtail', 'var(--s-empty)'], moving: ['Deadhead', 'var(--s-empty)'], home: ['Headed home', 'var(--s-home)'], hometime: ['Home time', 'var(--s-home)'], waiting: ['At shipper', 'var(--s-work)'], loading: ['Loading', 'var(--s-work)'], unloading: ['At receiver', 'var(--s-work)'], resting: ['Off duty', 'var(--s-rest)'], idle: ['Available', 'var(--s-idle)'], broken: ['Breakdown', 'var(--s-broken)'], shop: ['In shop', 'var(--s-shop)'] };
const ui = { tab: 'fleet', sel: null, move: null, vb: { x: 0, y: 0, w: 975, h: 610 }, lastPanel: 0, dirty: true, acc: 0 };
const svgNS = 'http://www.w3.org/2000/svg';
const onMap = () => ui.tab === 'map';
ui.open = {}; // <details> open state survives re-renders
const det = (key, dflt = false) => `data-key="${key}" ${(ui.open[key] ?? dflt) ? 'open' : ''}`;
function focusTruckId() { const f = onMap() ? ui.mapFocus : ui.sel; return f && f.kind === 'truck' ? f.id : null; }
function showView() {
  const m = onMap(); $('#mapwrap').hidden = !m; $('#view').hidden = m; document.body.classList.toggle('mapmode', m);
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  if (m) {
    if (!ui.fitted) { ui.fitted = true; fitMap(); } else applyVB(); renderMapCard();
    rmProbe().then(ok => {
      if (!onMap()) return;
      if (ok) { if (!RM.map) rmInit(); $('#rmap').hidden = false; map().style.visibility = 'hidden'; $('#mapnote').hidden = true; RM.map.resize(); rmDraw(true); }
      else if (RM.state === 'no') { map().style.visibility = ''; $('#mapnote').hidden = !!ui.noteSeen; ui.noteSeen = true; }
    });
  }
  else renderPanel();
}
function fitTruck(t) {
  const pts = [[t._x, t._y]];
  const add = (r, from = 0) => { for (const q of routePts(r, from)) pts.push(q); };
  const tgm = t.route && truckGeom(t); if (tgm) for (const q of geomFrom(tgm, t.route.pos / t.route.total)) pts.push(q); else add(t.route, t.route ? t.route.pos : 0);
  if (t.job && t.job.loadId) { const L = loadById(t.job.loadId); if (L) { const [r, a, b] = laneRoute(L); if (!t.job.loaded) add(r); pts.push([b.x, b.y]); if (!t.job.loaded) pts.push([a.x, a.y]); } }
  if (t._x == null) { const n = D.nodes[t.at]; pts[0] = [n.x, n.y]; }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { if (x == null) continue; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const r = map().getBoundingClientRect(), card = $('#mapcard'), ch = card.hidden ? 0 : card.offsetHeight + 24;
  if (RM.ready || RM.state === 'checking' || RM.state === 'ok') rmFitXY(pts.filter(p => p[0] != null), ch + 20);
  const top = 70, W = Math.max(1, r.width), H = Math.max(1, r.height), availH = Math.max(120, H - ch - top);
  const s = Math.max((x1 - x0) * 1.2 / W, ((y1 - y0) * 1.2 + 20) / availH, 150 / W);
  ui.vb = { x: (x0 + x1) / 2 - W * s / 2, y: (y0 + y1) / 2 - availH * s / 2 - top * s, w: W * s, h: H * s }; ui.stopsKey = null; applyVB();
}
function renderMapCard() {
  const c = $('#mapcard'), f = ui.mapFocus;
  if (ui.move) {
    const t = G.trucks.find(t => t.id === ui.move);
    const ci = f && f.kind === 'city' ? f.id : null;
    c.style.setProperty('--c', 'var(--route)'); c.hidden = false;
    c.innerHTML = `<b>Deadhead ${esc(t.name)}</b><p class="muted">${ci == null ? 'Tap a city on the map.' : `${esc(cityLabel(ci))} — ${Math.round(cdist(t.at, ci))} mi deadhead`}</p><div class="actions">${ci != null ? `<button class="btn primary" data-act="sendhere" data-t="${t.id}" data-c="${ci}">Deadhead here</button>` : ''}<button class="btn ghost" data-act="cancelmove">Cancel</button></div>`;
    return;
  }
  if (!f) { c.hidden = true; return; }
  c.hidden = false;
  if (f.kind === 'truck') {
    const t = G.trucks.find(t => t.id === f.id); if (!t) { ui.mapFocus = null; c.hidden = true; return; }
    const j = t.job, L = j && j.loadId ? loadById(j.loadId) : null, dr = driverOf(t), eta = etaFor(t);
    c.style.setProperty('--c', (STATUS[t.status] || STATUS.idle)[1]);
    c.innerHTML = `<button class="mcx" data-act="closecard" aria-label="Close">×</button><div class="mch"><b>${esc(t.name)}</b> <span class="muted">${dr ? esc(dr.name) : 'no driver'}</span></div>
    <p class="status" style="--c:${(STATUS[t.status] || STATUS.idle)[1]}">${esc(statusText(t))}</p>
    ${L || eta ? `<p class="ls">${L ? `${esc(shortCity(L.o))} → ${esc(shortCity(L.d))} · ${fm(L.rate * (G.authority === 'own' ? 1 : G.carrierCut))}` : ''}${L && eta ? ' · ' : ''}${eta ? `ETA ${fmtAt(eta, t.route.to)}` : ''}</p>` : ''}
    <div class="actions"><button class="btn sm primary" data-act="opentruck" data-t="${t.id}">Details</button>${t.route || L ? `<button class="btn sm" data-act="fittruck" data-t="${t.id}">Whole trip</button>` : ''}</div>`;
  } else {
    const n = D.nodes[f.id], open = G.loads.filter(L => L.o === f.id && L.status === 'open').length, mine = G.trucks.filter(t => t.at === f.id && !t.route);
    c.style.setProperty('--c', 'var(--accent)');
    c.innerHTML = `<button class="mcx" data-act="closecard" aria-label="Close">×</button><h2>${esc(n.c.label)} <small>${fmtAt(G.t, f.id)}</small></h2>
    <p class="ls">${open} open load${open === 1 ? '' : 's'} · diesel $${fuelPrice(f.id).toFixed(2)}${G.terminals.includes(f.id) ? ' · your terminal' : ''}${mine.length ? ' · here: ' + mine.map(t => esc(t.name)).join(', ') : ''}</p>
    <div class="actions"><button class="btn primary" data-act="opencity" data-c="${f.id}">Load board</button></div>`;
  }
}

// ---------- persistence ----------
function loadSave(json) {
  const g = JSON.parse(json); if (!g || g.v !== 1 || !g.trucks) throw new Error('Not a Long Haul save');
  g.newAlerts = []; g.pauseReq = false; migrate(g); G = g; if (!G.biz) G.biz = Array.from({ length: 4 }, genBusiness); return g;
}
function catchUp(ms, label) {
  if (!G || G.over || !G.speed || !G.settings.awayRealtime) return;
  const n = Math.min(Math.floor(ms / MIN), 14 * 1440); if (n < 2) return;
  const d0 = G.stats.delivered, r0 = G.stats.rev, c0 = G.cash;
  for (let i = 0; i < n; i++) stepMinute();
  G.pauseReq = false; G.newAlerts = [];
  const dd = G.stats.delivered - d0;
  toast({ msg: `${label}: ${fmtDur(n)} passed in real time. ${dd} load${dd === 1 ? '' : 's'} delivered (${fm(G.stats.rev - r0)}), cash ${G.cash - c0 >= 0 ? 'up' : 'down'} ${fm(Math.abs(G.cash - c0))}.`, kind: 'info' }, 9000);
  ui.dirty = true;
}

// ---------- map ----------
const map = () => $('#map');
function buildMap() {
  const m = map(); m.innerHTML = '';
  const add = (tag, attrs, parent = m) => { const e = document.createElementNS(svgNS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const defs = add('defs', {});
  defs.innerHTML = `<radialGradient id="storm"><stop offset="0" stop-color="var(--storm)" stop-opacity=".55"/><stop offset="1" stop-color="var(--storm)" stop-opacity="0"/></radialGradient>`;
  add('rect', { x: -2000, y: -2000, width: 5000, height: 5000, class: 'water' });
  add('path', { d: D.nation, class: 'land' });
  add('path', { d: D.borders, class: 'borders' });
  const pathOf = es => { let rd = ''; for (const e of es) { const p = e.p; rd += 'M' + p[0] + ' ' + p[1]; for (let k = 2; k < p.length; k += 2) rd += 'L' + p[k] + ' ' + p[k + 1]; } return rd; };
  add('path', { d: D.roadsUS, class: 'hwys' });
  add('path', { d: D.roadsI, class: 'roads' });
  ui.gStorm = add('g', {}); ui.gLane = add('path', { class: 'lane', d: '' }); ui.gRoute = add('path', { class: 'route', d: '' });
  ui.gCity = add('g', { class: 'cities' }); ui.gJobs = add('g', {}); ui.gTerm = add('g', {}); ui.gStops = add('g', {}); ui.gTruck = add('g', {});
  ui.cityEls = D.cities.map(ci => {
    const n = D.nodes[ci], g = add('g', { transform: `translate(${n.x} ${n.y})` }, ui.gCity);
    const c = add('circle', { r: 2, class: 'city' }, g), t = add('text', { x: 4, y: -4, class: 'clabel' }, g); t.textContent = shortCity(ci);
    return { ci, g, c, t, p: n.c.p };
  });
  ui.truckEls = {};
  applyVB();
}
function applyVB() {
  const v = ui.vb; map().setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
  const k = pxk(); ui.k = k; const z = 1 / k;
  const hw = map().querySelector('.hwys'); if (hw) hw.style.display = z > 1.6 ? '' : 'none';
  const termSet = new Set(G ? G.terminals : []);
  for (const el of ui.cityEls) {
    const show = termSet.has(el.ci) || el.p >= (z < 0.6 ? 4.5e6 : z < 1.2 ? 2e6 : z < 1.8 ? 6e5 : z < 2.6 ? 1e5 : 0);
    el.t.style.display = show ? '' : 'none';
    el.t.setAttribute('font-size', 11 * k); el.t.setAttribute('x', 4.5 * k); el.t.setAttribute('y', -4 * k);
    el.c.setAttribute('r', (el.p > 2e6 ? 2.8 : 2) * k);
  }
  drawTerminals(); drawTrucks(true);
}
function pxk() { const m = map(), r = m.getBoundingClientRect(); if (!r.width) return 1; return Math.max(ui.vb.w / r.width, ui.vb.h / r.height); }
function toMap(cx, cy) { const m = map(), p = m.createSVGPoint(); p.x = cx; p.y = cy; return p.matrixTransform(m.getScreenCTM().inverse()); }
function zoomAt(f, cx, cy) {
  const p = toMap(cx, cy), v = ui.vb, nw = clamp(v.w / f, 45, 1100), s = nw / v.w;
  v.x = p.x - (p.x - v.x) * s; v.y = p.y - (p.y - v.y) * s; v.w = nw; v.h = v.h * s; applyVB();
}
function fitMap() {
  if (RM.ready) { RM.map.fitBounds([[-124.5, 25], [-67, 49]], { padding: 20, duration: 500 }); } const m = map().getBoundingClientRect(); const a = m.width / m.height; let w = 935, h = 590; if (a > w / h) w = h * a; else h = w / a; ui.vb = { x: 487 - w / 2, y: 300 - h / 2, w, h }; applyVB(); }
function focusOn(x, y, w = 260) {
  if (RM.ready) RM.map.flyTo({ center: ALB.inv(x, y), zoom: 6 + Math.log2(260 / w), duration: 600 }); const m = map().getBoundingClientRect(), h = w * m.height / m.width; ui.vb = { x: x - w / 2, y: y - h / 2, w, h }; applyVB(); }
// Close-up on a truck: street level on the real map (~25 mi across on the built-in one), kept above the map card.
function zoomTruck(t) {
  const n = D.nodes[t.at != null ? t.at : G.hq], x = t._x ?? n.x, y = t._y ?? n.y;
  const card = $('#mapcard'), ch = card.hidden ? 0 : card.offsetHeight + 24;
  const go = () => RM.map.flyTo({ center: ALB.inv(x, y), zoom: 12.5, padding: { top: 60, bottom: ch, left: 0, right: 0 }, duration: 700 });
  if (RM.ready) go(); else if (RM.state !== 'no') ui.pendingFit = go;
  const m = map().getBoundingClientRect(), w = 8, h = w * m.height / m.width; ui.vb = { x: x - w / 2, y: y - h / 2 + ch / m.height * h / 2, w, h }; applyVB();
}
function routeD(r, fromPos = 0, pre, post) { const pts = [...(pre ? [[pre.x, pre.y]] : []), ...routePts(r, fromPos), ...(post ? [[post.x, post.y]] : [])]; return pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join(''); }
const laneRoute = L => { const a = siteFor(L, 'o'), b = siteFor(L, 'd'); return [routeVia(L.o, L.d, a, b), a, b]; };
// Trucks parked in the same city sit side by side in a row just above the spot (above the yard marker
// when it's one of your yards) instead of being scattered around it. Returns a screen-pixel offset.
const inYard = t => !t.route && !t.job && G.terminals.includes(t.at);
// Where a truck is drawn. Parked: at its shipper, receiver or yard (each has its own spot in the metro). Moving: on the
// highway, easing off the spot it left and onto the spot it's headed over the first/last few miles so nothing jumps.
function displayPos(t, p) {
  const r = t.route, ease = (s, w) => ({ x: s.x + (p.x - s.x) * w, y: s.y + (p.y - s.y) * w });
  if (!r) { const a = anchorOf(t); return a ? { x: a.x, y: a.y } : p; }
  const g = truckGeom(t); if (g) { const [, x, y] = geomAt(g, r.pos / r.total); return { x, y }; } // on the real road
  const span = Math.min(0.7, r.total / 3); // just the hop between the highway and the dock
  if (t.dep && r.pos < span) return ease(t.dep, r.pos / span);
  const tg = targetOf(t); if (tg && r.total - r.pos < span) return ease(tg, (r.total - r.pos) / span);
  return p;
}
function parkedOffset(t, gap, lift) {
  if (t.route) return [0, 0];
  const yard = inYard(t), a = anchorOf(t), key = o => { const b = anchorOf(o); return b ? b.x.toFixed(3) + ',' + b.y.toFixed(3) : 'c' + o.at; };
  const k0 = key(t), same = G.trucks.filter(o => !o.route && o.at === t.at && key(o) === k0), n = same.length, i = same.indexOf(t);
  if (n < 2 && !yard) return [0, 0];
  return [(i - (n - 1) / 2) * gap * 2.2, -(yard ? lift * 1.7 : lift)];
}
function jobsBtn() { const b = $('#jobsbtn'), j = ui.jobs || 'on'; b.textContent = { on: 'Loads', all: 'All', off: 'Off' }[j]; b.classList.toggle('on', j !== 'off'); b.title = { on: 'Showing loads your trucks can haul. Tap for all equipment.', all: 'Showing loads for all equipment. Tap to hide.', off: 'Loads hidden. Tap to show.' }[j]; const lg = $('#joblegend'); lg.hidden = j === 'off' || !ui.legendShown; clearTimeout(ui.legendT); if (!lg.hidden) ui.legendT = setTimeout(() => { lg.hidden = true; }, 4000); }
function drawTerminals() {
  if (!G) return; const k = ui.k || 1; let h = '';
  for (const n of G.terminals) { const nd = yardSite(n), s = 7 * k; h += `<rect x="${nd.x - s / 2}" y="${nd.y - s / 2}" width="${s}" height="${s}" rx="${1.2 * k}" class="term"/><text x="${nd.x}" y="${nd.y + 13 * k}" font-size="${8.5 * k}" text-anchor="middle" class="termlabel">YARD</text>`; }
  ui.gTerm.innerHTML = h;
}
function drawTrucks(force) {
  if (!G || !onMap()) return; const k = ui.k || 1, frac = G.speed ? clamp(ui.acc / MIN, 0, 1) : 0;
  const ids = new Set();
  G.trucks.forEach((t, idx) => {
    ids.add(t.id); let el = ui.truckEls[t.id];
    if (!el) { el = document.createElementNS(svgNS, 'g'); el.innerHTML = '<circle class="halo"/><circle class="tk"/><text class="tnum"></text>'; ui.gTruck.appendChild(el); ui.truckEls[t.id] = el; }
    let p;
    if (t.route) { const r = t.route, save = r.pos; if (t.status === 'loaded' || t.status === 'deadhead' || t.status === 'moving' || t.status === 'home') r.pos = Math.min(r.total, r.pos + (t._mi || 1) * frac); p = routePoint(r); r.pos = save; }
    if (!p) { const n = D.nodes[t.at != null ? t.at : G.hq]; p = { x: n.x, y: n.y }; }
    p = displayPos(t, p);
    t._x = p.x; t._y = p.y; // true position; parked trucks are only nudged on screen below
    const [ox, oy] = parkedOffset(t, 12, 12); // in screen px, converted to map units
    el.setAttribute('transform', `translate(${(p.x + ox * k).toFixed(2)} ${(p.y + oy * k).toFixed(2)})`);
    const sel = focusTruckId() === t.id;
    const [c1, c2, c3] = el.children;
    c1.setAttribute('r', (sel ? 11 : 0) * k); c2.setAttribute('r', (sel ? 6.5 : 5.2) * k); c2.style.fill = (STATUS[t.status] || STATUS.idle)[1];
    c3.setAttribute('font-size', 6.5 * k); c3.setAttribute('y', 2.3 * k); c3.textContent = String(idx + 1);
  });
  for (const id in ui.truckEls) if (!ids.has(+id)) { ui.truckEls[id].remove(); delete ui.truckEls[id]; }
  // selected route
  const fid = focusTruckId(), st = fid != null && G.trucks.find(t => t.id === fid);
  drawJobs(force); if (RM.ready) rmDraw();
  ui.gRoute.setAttribute('d', st && st.route ? routeD(st.route, st.route.pos, { x: st._x, y: st._y }, targetOf(st)) : '');
  let lane = '';
  if (st && st.job && st.job.loadId && !st.job.loaded) { const L = loadById(st.job.loadId); if (L) { const [r, a, b] = laneRoute(L); lane = routeD(r, 0, a, b); } }
  if (ui.hoverLoad) { const [r, a, b] = laneRoute(ui.hoverLoad); lane = routeD(r, 0, a, b); }
  ui.gLane.setAttribute('d', lane);
  // Always label the selected truck's stops: pickup and delivery, with state, at any zoom.
  let stops = [];
  if (st && st.job) {
    const L = st.job.loadId && loadById(st.job.loadId);
    if (L && !st.job.loaded && st.route) stops.push([L.o, 'PU']);
    if (L) stops.push([L.d, 'DEL']); else if (st.route) stops.push([st.route.to, 'TO']);
  }
  const sk = stops.map(s => s.join()).join('|') + ':' + (ui.k || 1).toFixed(3);
  if (sk !== ui.stopsKey) {
    ui.stopsKey = sk; const k = ui.k || 1;
    for (const el of ui.cityEls) if (el.hiddenForStop) { el.hiddenForStop = false; el.t.style.visibility = ''; }
    for (const [n] of stops) { const el = ui.cityEls.find(e => e.ci === n); if (el) { el.hiddenForStop = true; el.t.style.visibility = 'hidden'; } }
    ui.gStops.innerHTML = stops.map(([n, tag]) => { const nd = D.nodes[n]; return `<g transform="translate(${nd.x} ${nd.y})"><circle r="${6 * k}" class="stopdot"/><text x="${9 * k}" y="${4 * k}" font-size="${13 * k}" class="stoplabel">${tag} · ${esc(shortCity(n))}</text></g>`; }).join('');
  }
  if (force || Math.random() < 0.05) {
    ui.gStorm.innerHTML = G.storms.map(s => `<circle cx="${s.x}" cy="${s.y}" r="${s.r}" fill="url(#storm)"/><text x="${s.x}" y="${s.y - s.r * 0.55}" class="slabel" font-size="${9 * k}">${esc(s.kind)}</text>`).join('');
  }
}
function setupMapInput() {
  const m = map(), ptrs = new Map(); let moved = 0, pinch = null;
  m.addEventListener('pointerdown', e => { m.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  m.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return; const prev = ptrs.get(e.pointerId), cur = { x: e.clientX, y: e.clientY }; ptrs.set(e.pointerId, cur);
    if (ptrs.size === 1) { const s = pxk(); ui.vb.x -= (cur.x - prev.x) * s; ui.vb.y -= (cur.y - prev.y) * s; moved += Math.abs(cur.x - prev.x) + Math.abs(cur.y - prev.y); map().setAttribute('viewBox', `${ui.vb.x} ${ui.vb.y} ${ui.vb.w} ${ui.vb.h}`); }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) zoomAt(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch = d; moved += 10; }
  });
  const up = e => { if (ptrs.size === 1 && moved < 8 && e.type === 'pointerup') tapMap(e.clientX, e.clientY); ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; };
  m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up);
  m.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
}
// ---------- available loads on the map ----------
// Each open load is a dot at its shipper. Shown: freight your fleet can haul (or the selected truck, if one is
// selected); 'All' shows every equipment type. Green: pays at or above the lane average. Purple: tendered to you.
function mapJobs() {
  const fid = focusTruckId(), st = fid != null && G.trucks.find(t => t.id === fid), all = ui.jobs === 'all';
  if (st && !(canDispatch(st) && canHaul(st))) return []; // a busy truck: its own trip is what matters
  if (st) return G.loads.filter(L => L.status === 'open' && (all || trailerOk(st, L)) && cdist(st.at, L.o) <= 250);
  const can = st ? L => trailerOk(st, L) : (() => { const eq = new Set(); for (const t of G.trucks) for (const k in CARGO) if (trailerOk(t, { type: k, miles: 0, dropHook: true }) || trailerOk(t, { type: k, miles: 0, dropHook: false })) eq.add(k); return L => eq.has(L.type); })();
  return G.loads.filter(L => L.status === 'open' && (all || L.contractId || can(L)));
}
const jobKind = L => L.contractId ? 'contract' : L.rate >= laneRpm(L) * L.miles ? 'good' : 'low';
function jobsKey() { return [ui.jobs, focusTruckId(), G.loads.length, (G.loads[G.loads.length - 1] || {}).id, Math.floor(G.t / HOUR)].join(':'); }
function openJob(L) {
  const fid = focusTruckId(), st = fid != null && G.trucks.find(t => t.id === fid);
  if (st && canDispatch(st) && canHaul(st) && trailerOk(st, L) && brokerOk(L) && plan(st, L).ok) bookSheet(st, L); else loadDetail(L);
}
function drawJobs(force) {
  if (!G || !onMap()) return; const now = performance.now();
  if (!force && now - (ui.jobsAt || 0) < 1000) return; // at most once a second
  ui.gJobs.style.setProperty('--jk', (ui.k || 1) + 'px'); // dot size tracks zoom via CSS, no rebuild
  ui.gJobs.style.display = (ui.k || 1) > 0.9 && focusTruckId() == null ? 'none' : ''; // zoomed way out: just trucks
  const key = jobsKey(), show = ui.jobs !== 'off'; if (key === ui.jobsKeyS && (!show || ui.gJobs.childElementCount)) return; ui.jobsAt = now; ui.jobsKeyS = key;
  ui.gJobs.innerHTML = show ? mapJobs().map(L => { const s = siteFor(L, 'o'); return `<circle cx="${s.x.toFixed(2)}" cy="${s.y.toFixed(2)}" class="job ${jobKind(L)}"/>`; }).join('') : '';
  if (RM.ready) rmJobs(true);
}
function jobAt(x, y, rad) { let best = null, bd = rad; if (ui.jobs === 'off') return null; for (const L of mapJobs()) { const s = siteFor(L, 'o'), d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = L; } } return best; }
function tapMap(cx, cy) {
  const p = toMap(cx, cy), k = pxk();
  let bt = null, bd = 16 * k;
  for (const t of G.trucks) { const [ox, oy] = parkedOffset(t, 12, 12), d = Math.hypot(t._x + ox * k - p.x, t._y + oy * k - p.y); if (d < bd) { bd = d; bt = t; } }
  if (bt && !ui.move) { ui.mapFocus = { kind: 'truck', id: bt.id }; renderMapCard(); drawTrucks(true); return; }
  if (!ui.move) { const L = jobAt(p.x, p.y, 9 * k); if (L) { openJob(L); return; } }
  let bc = null; bd = 18 * k;
  for (const ci of D.cities) { const n = D.nodes[ci], d = Math.hypot(n.x - p.x, n.y - p.y); if (d < bd) { bd = d; bc = ci; } }
  ui.mapFocus = bc != null ? { kind: 'city', id: bc } : (ui.move ? ui.mapFocus : null); renderMapCard(); drawTrucks(true);
}
function select(kind, id) { if (onMap()) ui.tab = ui.prevTab || 'fleet'; ui.sel = kind ? { kind, id } : null; ui.dirty = true; showView(); $('#view').scrollTop = 0; }

// ---------- panel ----------
function bar(v, cls = '') { return `<span class="bar ${cls}"><i style="width:${clamp(v, 0, 1) * 100}%"></i></span>`; }
const h12 = h => `${(h % 12) || 12} ${h % 24 < 12 ? 'AM' : 'PM'}`;
const hrsTxt = hr => !hr || hr.h24 ? 'open 24 hrs' : `open ${h12(hr.o)}–${h12(hr.c)} Mon–Fri`;
const puTxt = L => L.dropHook ? `Trailer ready ${fmtAt(L.ps, L.o)}, hook by ${fmtAt(L.pe, L.o)}` : L.sched === 'fcfs' ? `FCFS ${fmtAt(L.ps, L.o)}–${fmtAt(L.pe, L.o).replace(/^\w+ /, '')}` : `Appt ${fmtAt(L.ps, L.o)}`;
function statusText(t) {
  const j = t.job, h = t.hos;
  if (t.broken) return `Broken down · ${fmtDur(t.broken)} to repair`;
  if (!j) return `${t.driverId ? 'Available' : 'Unseated'} ${G.terminals.includes(t.at) ? 'at the yard ·' : 'in'} ${cityLabel(t.at)}${t.trailer ? '' : isTractor(t) ? ' · bobtail, power only' : ' · no trailer'}`;
  const dest = t.route ? cityLabel(t.route.to) : cityLabel(t.at);
  if (h.rest > 0) return `Off duty (${h.kind}) · ${fmtDur(h.rest)} left · to ${dest}`;
  const s = (STATUS[t.status] || ['…'])[0];
  if (j.phase === 'drive') { const left = t.route ? t.route.total - t.route.pos : 0; return `${s} → ${dest} · ${Math.round(left)} mi`; }
  if (j.phase === 'wait') { const L = loadById(j.loadId); return j.what === 'unload' ? `At receiver in ${dest} · dock opens ${fmtAt(j.until, L.d)}` : `At shipper in ${dest} · loading ${fmtAt(j.until ?? L.ps, L.o)}`; }
  return `${s} in ${dest} · ${fmtDur(j.left)} left`;
}
function etaFor(t) {
  if (!t.route) return null; const left = t.route.total - t.route.pos;
  const drv = left / 52 * 60, h = t.hos; let m = drv + (h.rest || 0);
  const firstLeg = hosDriveLeft(h); if (drv > firstLeg) { m += 600; m += Math.floor((drv - firstLeg) / 660) * 600; }
  m += Math.floor(drv / 480) * 30; return G.t + m * MIN;
}
function loadRow(L, t, p) {
  const cls = p ? (p.ok && p.onTime ? 'ok' : p.ok ? 'tight' : 'bad') : '';
  return `<div class="load ${L.contractId ? 'contract' : ''}" data-hover="${L.id}" ${!t ? `data-act="lbopen" data-l="${L.id}" role="button" tabindex="0"` : ''}>
    <div class="lt"><b>${cargoIcon(L.type, 'ico xs')}${esc(cityLabel(L.o))} → ${esc(cityLabel(L.d))}</b><span class="rate">${fm(L.rate * (G.authority === 'own' ? 1 : G.carrierCut))}</span></div>
    <div class="ls">${TYPES[L.type]} · ${L.dropHook ? '<b>Drop & hook</b>' : 'Live load'} · ${esc(L.com)} · ${L.miles.toLocaleString()} mi · $${(L.rate / L.miles).toFixed(2)}/mi${L.contractId ? ` · <em>contract · ${esc((contractOf(L) || {}).shipper || '')}</em>` : ''}</div>
    <div class="ls">${puTxt(L)} · DEL by ${fmtAt(L.due, L.d)}</div>
    ${t && p ? (() => { const f = tripFacts(t, L, p); return `<div class="trip">${p.dh ? `<b>DH-O ${p.dh} mi</b> from ${esc(cityLabel(t.at))}` : `Picks up where ${esc(t.name)} is`} · all-in <b>$${f.allIn.toFixed(2)}/mi</b> · ${f.emptyPct}% empty · ~${f.days < 1 ? Math.round(f.days * 24) + ' hrs' : f.days.toFixed(1) + ' days'} · ends in ${esc(cityLabel(L.d))} (${f.reload} reload)${f.backtrack ? ` <span class="flag">Doubles back past ${esc(cityLabel(t.at))}</span>` : ''}</div>
    <div class="lb"><span class="feas ${cls}">${powerOnly(t, L) ? 'power only · ' : ''}${p.ok ? (p.onTime ? 'on time' : 'tight') : 'can’t make PU'} · est. profit ${fm(p.net)}</span><button class="btn sm" data-act="book" data-t="${t.id}" data-l="${L.id}">Review & book</button></div>`; })() : ''}
  </div>`;
}
/*TRUCKPAGE*/
function driverPicker(t) {
  const free = G.drivers.filter(d => !d.truckId && !d.training), ok = free.filter(d => canDrive(d, t));
  return ok.length ? `<div class="actions">${ok.map(d => `<button class="btn sm" data-act="assign" data-t="${t.id}" data-d="${d.id}">Assign ${esc(d.name)}</button>`).join('')}</div>` : `<div class="muted">${free.length ? `Free drivers lack a CDL-A. ` : ''}Hire ${vehOf(t).cdl ? 'a CDL-A driver' : 'one'} on the Drivers tab.</div>`;
}
function cityView(ci) {
  const n = D.nodes[ci], c = n.c, isTerm = G.terminals.includes(ci);
  const idle = G.trucks.filter(t => canDispatch(t) && canHaul(t));
  const loads = G.loads.filter(L => L.o === ci && L.status === 'open').sort((a, b) => b.rate / b.miles - a.rate / a.miles);
  const storms = G.storms.filter(s => Math.hypot(s.x - n.x, s.y - n.y) < s.r);
  let out = `<div class="vh"><button class="back" data-act="back">‹ Back</button><div class="titlebar"><h2>${esc(c.label)} <small>${fmtAt(G.t, ci)} local</small></h2><button class="btn" data-act="citymap" data-c="${ci}">Show on map</button></div></div>
  <p class="muted">Outbound volume ${'▮'.repeat(clamp(Math.round(c.w * 2), 1, 6))}${'▯'.repeat(6 - clamp(Math.round(c.w * 2), 1, 6))} · diesel $${fuelPrice(ci).toFixed(2)}/gal${storms.length ? ` · <b class="badtext">${esc(storms[0].kind)}</b>` : ''}${isTerm ? ' · <b>your terminal</b>' : ''}</p>`;
  out += `<h3>Outbound loads <small>${loads.length}</small></h3>`;
  out += loads.length ? loads.slice(0, 30).map(L => {
    const fits = idle.filter(t => canBook(t, L)).map(t => [t, plan(t, L)]).filter(([, p]) => p.ok).sort((a, b) => a[1].dh - b[1].dh).slice(0, 3);
    return loadRow(L) + (fits.length ? `<div class="fits">${fits.map(([t, p]) => `<button class="btn sm" data-act="book" data-t="${t.id}" data-l="${L.id}">Book ${esc(t.name)} · ${p.dh} mi deadhead${p.onTime ? '' : ' · tight'}</button>`).join('')}</div>` : '');
  }).join('') : '<p class="muted">No open freight here right now.</p>';
  if (isTerm) out += terminalBlock(ci);
  else out += `<div class="card"><b>Open a terminal here</b><p class="muted">Hire drivers and take delivery of trucks in ${esc(c.n)}. Own-authority terminals attract dedicated contract offers.</p><button class="btn" data-act="openterm" data-c="${ci}">Open terminal · ${fm(25000)} + ${fm(750)}/wk</button></div>`;
  const near = D.cities.filter(x => x !== ci && cdist(ci, x) < 260).sort((a, b) => D.nodes[b].c.w - D.nodes[a].c.w).slice(0, 8);
  out += `<h3>Nearby markets</h3><div class="actions">${near.map(x => `<button class="chip" data-act="selcity" data-c="${x}">${esc(cityLabel(x))} · ${Math.round(cdist(ci, x))} mi</button>`).join('')}</div>`;
  return out;
}
function terminalBlock(ci) {
  const pool = G.pool[ci] || [];
  return `<h3>Drivers for hire here <small>refreshes Mondays</small></h3>${pool.length ? pool.map(d => `<div class="row"><div><b>${esc(d.name)}</b><div class="muted">${d.cdl ? '<span class="tag">CDL-A</span>' : 'no CDL'} · ${d.exp} yrs · safety ${d.safety} · wants ${Math.round(d.cpm * 100)}¢/mi</div></div><button class="btn sm" data-act="hire" data-d="${d.id}" data-c="${ci}">Hire · ${fm(600)}</button></div>`).join('') : '<p class="muted">No applicants this week.</p>'}
  ${marketBlock(ci)}`;
}
function marketBlock(ci) {
  const cdlNote = !G.drivers.some(d => d.cdl) ? `<p class="muted small">Tractors need a CDL-A driver. Hire one, or send yourself to CDL school from the Drivers tab.</p>` : '';
  return `<h3>Truck market <small>delivered to ${esc(cityLabel(ci))} · new listings Mondays</small></h3>${cdlNote}` + Object.keys(VEHICLES).map(kind => {
    const ls = G.market.trucks.filter(l => (l.kind || 'semi') === kind); if (!ls.length) return '';
    const v = VEHICLES[kind];
    return `<div class="mgroup"><div class="mhead">${rigIcon(kind, v.package || null)}<div><b>${v.name}</b> ${v.cdl ? '<span class="tag">CDL-A</span>' : '<span class="tag ok">No CDL</span>'}<div class="ls">${esc(v.blurb)}</div></div></div>` + ls.map(l => {
      const ft = finTerms(l), down = ft.down;
      return `<div class="row"><div><b>${l.year} ${esc(l.make)}</b> ${l.miles ? '' : '<em>new</em>'}${l.trailer ? ` <span class="muted">+ ${TRAILERS[l.trailer].name.toLowerCase()}</span>` : ''}<div class="muted">${l.miles.toLocaleString()} mi · ${Math.round(l.cond * 100)}% · ${l.mpg} mpg · ${fm(l.price)}</div></div><div class="stackbtn"><button class="btn sm" data-act="buy" data-m="${l.id}" data-c="${ci}" data-f="0">Cash</button><button class="btn sm" data-act="buy" data-m="${l.id}" data-c="${ci}" data-f="1">Finance · ${fm(down)} down · ${(ft.apr * 100).toFixed(1)}%</button></div></div>`;
    }).join('') + `</div>`;
  }).join('');
}
function fleetView() {
  const T = G.trucks, by = s => T.filter(t => s.includes(t.status)).length;
  const rolling = by(['loaded', 'deadhead', 'moving', 'home']), dock = by(['waiting', 'loading', 'unloading']), rest = by(['resting', 'hometime']), idle = by(['idle']), down = by(['broken', 'shop']);
  const wk = G.week, wkNet = Object.entries(wk).filter(([k]) => !['start', 'end'].includes(k)).reduce((s, [, v]) => s + v, 0);
  const otp = G.stats.delivered ? Math.round((1 - G.stats.late / G.stats.delivered) * 100) + '%' : '—';
  let out = `<div class="kpis"><div><label>In transit</label><b>${rolling}</b> <span class="muted small">${dock} at dock · ${rest} off duty</span></div><div><label>Available · down</label><b class="${idle && T.some(t => t.status === 'idle' && !t.auto) ? 'badtext' : ''}">${idle}</b> <span class="muted small">· ${down} down</span></div><div><label>This week net</label><b class="${wkNet < 0 ? 'badtext' : ''}">${fm(wkNet)}</b></div><div><label>On time</label><b>${otp}</b> <span class="muted small">${G.stats.delivered} loads</span></div></div>`;
  const attn = [];
  for (const t of T) {
    const dr = driverOf(t);
    if (!t.driverId) attn.push([t, `${t.name} is unseated — no driver`]);
    else if (!canDrive(dr, t)) attn.push([t, `${t.name} needs a CDL-A driver`]);
    else if (!t.trailer && !t.job && !isTractor(t)) attn.push([t, `${t.name} needs a trailer`]);
    else if (!t.job && !t.auto && !t.broken) attn.push([t, `${t.name} is empty in ${cityLabel(t.at)} — needs a load`]);
    if (dr && !dr.isYou && dr.morale < 40) attn.push([t, `${dr.name} morale ${Math.round(dr.morale)} — ${dr.daysOut} days out`]);
    if (t.cond < 0.55) attn.push([t, `${t.name} condition ${Math.round(t.cond * 100)}% — service soon`]);
  }
  if (attn.length) out += `<div class="attn"><b>Needs attention</b>${attn.slice(0, 8).map(([t, m]) => `<button data-act="seltruck" data-t="${t.id}">${esc(m)} ›</button>`).join('')}</div>`;
  out += `<h3>Fleet <small>${T.length} truck${T.length === 1 ? '' : 's'}</small></h3>`;
  if (!T.length) out += `<div class="card"><b>No trucks yet.</b><p class="muted">Buy your first rig below. You'll be assigned as its driver.</p></div>`;
  out += `<div class="fleetgrid">` + T.map((t, i) => {
    const dr = driverOf(t), j = t.job, L = j && j.loadId ? loadById(j.loadId) : null, col = (STATUS[t.status] || STATUS.idle)[1];
    const prog = t.route ? t.route.pos / Math.max(1, t.route.total) : null, eta = etaFor(t);
    return `<button class="fcard" style="--c:${col}" data-act="seltruck" data-t="${t.id}">
      <div class="fh"><span class="dot" style="background:${col}">${i + 1}</span>${rigIcon(t.kind, vehOf(t).builtIn ? null : curTrailer(t), 'ico sm')}<b>${esc(t.name)}</b><span class="muted small">${dr ? esc(dr.name) : 'no driver'}</span>${t.auto ? '<span class="pill">Auto</span>' : ''}<span class="rate">${fm(t.wkRev || 0)}<span class="muted small"> wk</span></span></div>
      <div class="fs">${esc(statusText(t))}</div>
      ${prog != null ? `<div class="prog ${G.speed && !t.hos.rest && !t.broken && j && j.phase === 'drive' ? 'moving' : ''}"><i style="width:${(prog * 100).toFixed(1)}%"></i></div>` : ''}
      ${L ? `<div class="ls">${esc(L.com)} · ${esc(cityLabel(L.o))} → ${esc(cityLabel(L.d))} · ${fm(L.rate * (G.authority === 'own' ? 1 : G.carrierCut))}${eta ? ' · ETA ' + fmtAt(eta, t.route.to) : ''}</div>` : (eta ? `<div class="ls">ETA ${fmtAt(eta, t.route.to)}</div>` : '')}
      <div class="fstats"><span>Drive ${fmtDur(hosDriveLeft(t.hos))}</span><span>Cond ${Math.round(t.cond * 100)}%</span><span>${esc(rigLabel(t))}</span>${dr && !dr.isYou ? `<span>Morale ${Math.round(dr.morale)}</span>` : ''}</div>
    </button>`;
  }).join('') + `</div>`;
  out += `<div class="actions"><button class="btn" data-act="gotab" data-tab="market">${T.length ? 'Buy trucks or a whole company' : 'Buy your first truck'} ›</button></div>`;
  return out;
}
function loadsView() {
  const contracts = G.loads.filter(L => L.contractId && L.status === 'open').sort((a, b) => a.ps - b.ps);
  return (contracts.length ? `<details class="tendered" ${det('tendered', true)}><summary>Tendered loads <span class="muted small">${contracts.length} from your contract customers — not on the load board</span></summary>${contracts.map(L => loadRow(L)).join('')}</details>` : '') + loadBoard();
}
function driversView() {
  let out = `<h3>Drivers <small>${G.drivers.length}</small></h3>`;
  out += G.drivers.map(d => { const t = G.trucks.find(t => t.id === d.truckId); return `<div class="row"><div><b>${esc(d.name)}</b><div class="muted">${d.isYou ? 'Owner' : `${Math.round(d.cpm * 100)}¢/mi · ${d.exp} yrs · ${d.daysOut}d out`} · ${d.cdl ? '<span class="tag">CDL-A</span>' : 'no CDL'} · ${d.training ? `in CDL school until ${fmtAt(d.training)}` : t ? esc(t.name) : 'unassigned'}</div>${d.isYou ? '' : `<div>${bar(d.morale / 100, d.morale < 35 ? 'warn' : '')}</div>`}</div><div class="stackbtn">${!d.cdl && !d.training && (!t || !t.job) ? `<button class="btn sm" data-act="cdl" data-d="${d.id}">CDL-A school · ${fm(CDL_COST)}</button>` : ''}${!d.isYou ? `<button class="btn sm" data-act="raise" data-d="${d.id}">Raise +3¢</button>` : ''}${!t && !d.training ? G.trucks.filter(x => !x.driverId && canDrive(d, x)).map(x => `<button class="btn sm" data-act="assign" data-t="${x.id}" data-d="${d.id}">Put in ${esc(x.name)}</button>`).join('') : ''}${!d.isYou && (!t || !t.job) ? `<button class="btn sm ghost" data-act="fire" data-d="${d.id}">Terminate</button>` : ''}</div></div>`; }).join('');
  for (const n of G.terminals) out += `<h3>${esc(cityLabel(n))} applicants</h3>` + ((G.pool[n] || []).map(d => `<div class="row"><div><b>${esc(d.name)}</b><div class="muted">${d.cdl ? '<span class="tag">CDL-A</span>' : 'no CDL'} · ${d.exp} yrs · safety ${d.safety} · wants ${Math.round(d.cpm * 100)}¢/mi</div></div><button class="btn sm" data-act="hire" data-d="${d.id}" data-c="${n}">Hire · ${fm(600)}</button></div>`).join('') || '<p class="muted">None this week.</p>');
  return out;
}
function companyView() {
  const recv = G.recv.reduce((s, r) => s + r.amt, 0), debt = G.loans.reduce((s, l) => s + l.bal, 0);
  const equip = G.trucks.reduce((s, t) => s + truckValue(t.year, t.odo, t.cond, t.kind) + (t.trailerOwned && t.trailer ? TRAILERS[t.trailer].price * 0.6 : 0), 0);
  const cats = ['rev', 'baddebt', 'fees', 'penalty', 'fuel', 'pay', 'maint', 'repair', 'insurance', 'overhead', 'rent', 'loans', 'interest', 'equipment', 'acquisition'];
  const names = { baddebt: 'Unpaid invoices', acquisition: 'Acquisitions', rev: 'Revenue', fees: 'Factoring fees', penalty: 'Late fees & claims', fuel: 'Fuel', pay: 'Driver pay', maint: 'Maintenance', repair: 'Repairs', insurance: 'Insurance', overhead: 'Permits & ELD', rent: 'Terminal rent', loans: 'Loan payments', interest: 'Credit interest', equipment: 'Equipment & hiring' };
  const wk = [G.week, ...G.weeks.slice(0, 3)], net = w => cats.reduce((s, c) => s + (w[c] || 0), 0);
  const age = mcAgeDays();
  const auth = G.authority === 'own' ? `<b>Own authority</b> — your USDOT/MC, ${age === Infinity ? '' : Math.floor(age) + ' days old'}. You keep 100% of the rate and carry primary liability and cargo insurance${age < 365 ? ' (first-year new-authority premium)' : ''}.${age < NEW_MC_DAYS ? ` Many brokers won’t load you until day ${NEW_MC_DAYS}.` : ''}` : G.authority === 'pending' ? `<b>Authority pending</b> — active ${fmtAt(G.authorityAt)} (${fmtDur((G.authorityAt - G.t) / MIN)}). You’re still leased on until then.` : `<b>Leased on to Lone Star Freight Lines</b> — you run under their USDOT/MC. Settlement: ${Math.round(G.carrierCut * 100)}% of linehaul, paid weekly. They carry primary liability and cargo; you carry physical damage and bobtail. <button class="btn sm" data-act="authority">File for your own authority · ${fm(5200)}</button><div class="ls">FMCSA filing fee, BOC-3 process agent, UCR registration and the down payment on your own insurance. About 21 days until active.</div>`;
  let out = `<h3>${esc(G.name)} <small>${MODES[G.mode].name} start · HQ ${esc(cityLabel(G.hq))}</small></h3>
  <div class="kpis"><div><label>Cash</label><b class="${G.cash < 0 ? 'badtext' : ''}">${fm(G.cash)}</b></div><div><label>Receivables</label><b>${fm(recv)}</b></div><div><label>Debt</label><b>${fm(debt)}</b></div><div><label>Net worth</label><b>${fm(G.cash + recv + equip - debt)}</b></div></div>
  <p>${auth}</p>
  <p class="muted">Credit line ${fm(CREDIT)} at 18%. Stay above −${fm(CREDIT).slice(1)}: seven days past it and the bank shuts you down.</p>
  <h3>Profit &amp; loss by week</h3><div class="scroll"><table class="pl"><thead><tr><th></th>${wk.map((w, i) => `<th>${i ? fmtAt(w.start).split(' ')[0] + ' wk' : 'This wk'}</th>`).join('')}</tr></thead><tbody>
  ${cats.filter(c => wk.some(w => w[c])).map(c => `<tr><td>${names[c]}</td>${wk.map(w => `<td>${w[c] ? fm(w[c]) : '—'}</td>`).join('')}</tr>`).join('')}
  <tr class="tot"><td>Net</td>${wk.map(w => `<td>${fm(net(w))}</td>`).join('')}</tr></tbody></table></div>
  <p class="muted small">Revenue is booked at delivery; you get paid ${G.authority === 'own' ? (G.settings.quickPay ? 'next day through factoring (3% fee)' : 'net 30') : 'on the carrier’s weekly settlement'}.</p>`;
  if (G.recv.length) out += `<details ${det('recv')}><summary>Receivables (${G.recv.length})</summary>${G.recv.slice().sort((a, b) => a.due - b.due).map(r => `<div class="row"><span>${esc(r.desc)}</span><span>${fm(r.amt)} · ${fmtAt(r.due)}</span></div>`).join('')}</details>`;
  out += `<h3>Loans</h3>` + (G.loans.length ? G.loans.map(l => `<div class="row"><div><b>${esc(l.name)}</b><div class="muted">${(l.apr * 100).toFixed(1)}% · ${fm(l.wk)}/wk</div></div><div class="stackbtn"><span>${fm(l.bal)}</span>${G.cash >= l.bal ? `<button class="btn sm" data-act="payoff" data-x="${l.id}">Pay off</button>` : ''}</div></div>`).join('') : '<p class="muted">Debt free.</p>');
  if (G.authority === 'own') {
    out += `<h3>Contracts</h3>`;
    out += G.offers.map(o => `<div class="card contract"><b>${esc(o.shipper || 'Shipper')} — dedicated lane offer</b><div class="ls">${o.perWk} loads a week · ${TYPES[o.type]}</div><div class="ls">${esc(cityLabel(o.o))} → ${esc(cityLabel(o.d))} · ${o.miles} mi · ${fm(o.rate)}/load ($${(o.rate / o.miles).toFixed(2)}/mi) · ${o.weeks} weeks</div><div class="ls">Missed loads cost $750. Three misses and the shipper walks. Offer expires ${fmtAt(o.exp)}.</div><button class="btn sm" data-act="accept" data-x="${o.id}">Sign contract</button></div>`).join('');
    const act = G.contracts.filter(c => c.active);
    out += act.length ? act.map(c => `<div class="row"><div><b>${esc(c.shipper || 'Shipper')}</b> · ${esc(cityLabel(c.o))} → ${esc(cityLabel(c.d))}<div class="muted">${c.perWk}/wk ${TYPES[c.type]} · ${fm(c.rate)}/load · ${c.weeks} wks left · ${c.done} hauled · ${c.miss} missed</div></div></div>`).join('') : (G.offers.length ? '' : '<p class="muted">Offers arrive on Mondays at your terminals.</p>');
  }
  out += `<h3>Terminals</h3>` + G.terminals.map(n => `<button class="trow" data-act="selcity" data-c="${n}"><span class="dot term"></span><span><b>${esc(cityLabel(n))}</b>${n === G.hq ? ' <span class="muted">HQ</span>' : ''}<div class="muted small">${(y => y.road ? `Yard on ${esc(y.road)}, ${y.mi} mi ${y.dir} of downtown` : 'Yard in town')(yardSite(n))}</div></span></button>`).join('') + `<p class="muted small">Open another from any city's page — tap a city name or the map.</p>`;
  const otp = G.stats.delivered ? Math.round((1 - G.stats.late / G.stats.delivered) * 100) : 100;
  out += `<h3>Record</h3><p>${G.stats.delivered} loads · ${otp}% on time · ${Math.round(G.stats.miles).toLocaleString()} miles · ${fm(G.stats.rev)} hauled</p>
  <h3>Settings</h3>
  <label class="tog"><input type="checkbox" data-set="pauseOnIdle" ${G.settings.pauseOnIdle ? 'checked' : ''}> Pause when a manually dispatched truck is empty and available</label>
  <label class="tog"><input type="checkbox" data-set="awayRealtime" ${G.settings.awayRealtime ? 'checked' : ''}> The world keeps running in real time while I'm away</label>
  ${G.authority === 'own' ? `<label class="tog"><input type="checkbox" data-set="quickPay" ${G.settings.quickPay ? 'checked' : ''}> Quick pay (factoring) — paid next day, 3% fee</label>` : ''}
  <h3>Save</h3><p class="muted small">Autosaves in this browser. Copy a save code to back it up or move it to another device. Several companies can be saved — switch from the main menu.</p>
  <div class="actions"><button class="btn" data-act="export">Copy save code</button><button class="btn" data-act="import">Load save code</button><button class="btn ghost" data-act="menu">Main menu</button><button class="btn ghost" data-act="newgame">New company</button><button class="btn ghost" data-act="help">How to play</button></div>
  <textarea id="savebox" rows="3" placeholder="Paste a save code here, then tap Load save code"></textarea>`;
  return out;
}
function logView() {
  return `<h3>Dispatch log</h3>` + G.alerts.slice(0, 120).map(a => `<div class="logrow ${a.kind}" ${a.truckId ? `data-act="seltruck" data-t="${a.truckId}"` : ''}><span class="lt2">${fmtAt(a.t)}</span><span>${esc(a.msg)}</span></div>`).join('');
}
function renderPanel() {
  if (!G) return;
  if (onMap()) { renderMapCard(); ui.dirty = false; return; }
  const v = $('#view'), ae = document.activeElement;
  if (ae && v.contains(ae) && (ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.tagName === 'INPUT' && ae.type === 'text')) return;
  const st = v.scrollTop;
  let html;
  if (ui.sel && ui.sel.kind === 'truck') { const t = G.trucks.find(t => t.id === ui.sel.id); html = t ? truckView(t) : (ui.sel = null, fleetView()); }
  else if (ui.sel && ui.sel.kind === 'city') html = cityView(ui.sel.id);
  else if (ui.sel && ui.sel.kind === 'biz') html = bizView((G.biz || []).find(b => b.id === ui.sel.id));
  else html = { fleet: fleetView, loads: loadsView, drivers: driversView, market: marketView, company: companyView, log: logView }[ui.tab]();
  v.innerHTML = html; v.scrollTop = st;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  ui.dirty = false;
}
function updateTop() {
  $('#cash').textContent = fm(G.cash); $('#cash').classList.toggle('neg', G.cash < 0);
  $('#co').textContent = G.name;
  const L = local(G.t, D.nodes[G.hq].z);
  $('#clock').textContent = `${fmtAt(G.t).split(' ').slice(1).join(' ')} ${L.tz}`;
  const ahead = (G.t - Date.now()) / MIN;
  $('#ahead').textContent = `${L.mon} ${L.day}` + (ahead > 5 ? ` · +${fmtDur(ahead)}` : '');
  $('#ahead').title = ahead > 5 ? `${fmtDur(ahead)} ahead of real time` : 'Real time';
  document.querySelectorAll('#speeds button,#speedmenu button').forEach(b => b.classList.toggle('on', +b.dataset.s === G.speed));
  const pb2 = $('#playbtn'), paused = !G.speed; pb2.classList.toggle('paused', paused); pb2.setAttribute('aria-label', paused ? 'Resume' : 'Pause');
  pb2.innerHTML = paused ? '<svg viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>' : '<svg viewBox="0 0 16 16"><path d="M3 2h4v12H3zM9 2h4v12H9z" fill="currentColor"/></svg>';
  $('#speedbtn').textContent = SPEED_LABEL[G.speed || G.prevSpeed || 1];
  const pb = $('#pausebar'); pb.hidden = !!G.speed || splashOpen();
}
// ---------- toasts / modal ----------
function toast(a, ms = 5200) {
  const el = document.createElement('div'); el.className = 'toast ' + a.kind; el.textContent = a.msg;
  if (a.truckId) el.onclick = () => { if (G && G.trucks.some(t => t.id === a.truckId)) select('truck', a.truckId); };
  const box = $('#toasts'); box.prepend(el); while (box.children.length > 3) box.lastChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, ms);
}
function drainAlerts() {
  if (!G.newAlerts.length) return;
  const show = G.newAlerts.filter(a => a.kind !== 'info' || /arrived|back from|repositioning/.test(a.msg)).slice(-3);
  G.newAlerts = []; show.forEach(a => toast(a)); ui.dirty = true;
}
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet">${html}</div>`; m.hidden = false; }
function closeModal() { $('#modal').hidden = true; }
function helpModal() {
  modal(`<h2>How to play</h2><ul class="help">
  <li><b>Time</b> runs in real time. Speed buttons run it at 1 minute, 10 minutes, 1 hour or 4 hours per second. Tap Real to drop back to 1×. Space pauses.</li>
  <li><b>Live load vs drop & hook</b>: live loads wait at the dock while the shipper loads (90–120 min). Drop & hook loads swap trailers in 30 minutes and have wider pickup windows. A tractor with no trailer (bobtail) can run drop & hook loads power only, pulling the shipper's trailer.</li>
  <li><b>Dispatch</b>: open an available truck, pick a load and book it. The truck deadheads to the shipper, loads at its appointment, hauls and unloads on its own.</li>
  <li><b>Hours of service</b>: drivers stop after 11 hours of driving or 14 on duty, take a 30-minute break after 8 hours, and need a 34-hour reset at 70 hours.</li>
  <li><b>Traffic</b> slows trucks near big metros at rush hour, local time. <b>Weather</b> systems drift east and slow everything inside them.</li>
  <li><b>Leased on vs. own authority</b>: leased on, you run under a carrier's USDOT/MC; they carry primary liability and cargo and keep a cut of linehaul. With your own authority you keep the whole rate but pay your own insurance, and brokers often won't load an MC under 90 days old.</li>
  <li><b>Equipment</b>: you start in a box truck. Hotshot rigs need no CDL either; day cabs and sleepers need a CDL-A — hire one, or go to CDL school yourself (21 days).</li>
  <li><b>Growth</b>: buy trucks, hire drivers, open terminals, file for your own authority, sign contracts. Auto-dispatch lets trucks run themselves.</li>
  <li><b>Away</b>: close the page and the company keeps running in real time, up to 14 days.</li>
  <li><b>Hotshot trucking</b>: a heavy one-ton pickup pulling a gooseneck flatbed or car hauler, running fast partial loads — oilfield parts, equipment, vehicles. No CDL while combined weight stays under 26,001 lbs.</li>
  <li><b>Money</b>: fuel, driver pay and maintenance come out per mile. Insurance, rent and loans come out every Monday. Freight rates, fuel prices and costs are game numbers, not live market data.</li></ul>
  <h3>Equipment guide</h3>${equipGuide()}
  <p class="muted small">Map: Natural Earth (public domain) interstates and towns, US Census state outlines via us-atlas.</p><div class="actions"><button class="btn primary" data-act="closemodal">Got it</button></div>`);
}
function bookSheet(t, L) {
  const p = plan(t, L), f = tripFacts(t, L, p), dr = driverOf(t);
  const fuel = (p.dh + L.miles) / t.mpg * fuelPrice(L.o), pay = dr && !dr.isYou ? (p.dh + L.miles) * dr.cpm : 0, upkeep = (p.dh + L.miles) * vehOf(t).maint;
  const hrs = m => fmtDur(m);
  const step = (when, what, sub) => `<li><span class="bwhen">${when}</span><div><b>${what}</b>${sub ? `<div class="ls">${sub}</div>` : ''}</div></li>`;
  modal(`<h2>Dispatch ${esc(t.name)}?</h2><p class="muted">${esc(L.com)} · ${esc(TYPES[L.type])} · ${L.dropHook ? 'drop & hook' : 'live load'}${powerOnly(t, L) ? ' · power only' : ''} · ${(L.lbs / 1000).toFixed(0)}k lbs</p>
  ${f.backtrack ? `<p class="flagbox">This load doubles back past ${esc(cityLabel(t.at))}: you deadhead ${p.dh} mi one way, then haul back the other way. A dispatcher would look for freight out of ${esc(cityLabel(t.at))} first.</p>` : ''}
  <ol class="btl">
    ${step('Now', `Leave ${esc(cityLabel(t.at))}`, p.dh ? `Deadhead ${p.dh} mi, about ${hrs(estMin(p.dh))}` : 'Already at the shipper')}
    ${step(fmtAt(p.arr, L.o), `Arrive at shipper · ${esc(cityLabel(L.o))}`, `${puTxt(L)} · shipper ${hrsTxt(L.ph)}` + (f.wait > 30 ? `<br>Wait ${hrs(f.wait)} for ${L.dropHook ? 'the trailer to be ready' : nextOpen(p.arr, D.nodes[L.o].z, L.ph) >= p.start && !isOpen(p.arr, D.nodes[L.o].z, L.ph) ? 'the dock to open' : L.sched === 'fcfs' ? 'the pickup window' : 'the appointment'} (${fmtAt(p.start, L.o)}). Off duty${f.wait >= 600 ? ', so it covers the 10-hr break' : ''}.${!L.dropHook && p.start - nextOpen(p.arr, D.nodes[L.o].z, L.ph) >= HOUR ? (L.ph && L.ph.h24 ? ' 24-hr shipper: good chance they work you in early.' : ' They might work you in early if a door opens.') : ''}` : ''))}
    ${step('', L.dropHook ? 'Drop & hook · 30 min' : `Live load · ${hrs(dockFor(L))}`, '')}
    ${step('', `Haul ${L.miles.toLocaleString()} mi to ${esc(cityLabel(L.d))}`, `About ${hrs(estMin(L.miles))} with required breaks`)}
    ${f.dwait > 30 ? step(fmtAt(p.dArr, L.d), `Arrive at receiver · wait ${hrs(f.dwait)}`, `Receiver ${hrsTxt(L.rh)}. Dock opens ${fmtAt(p.dStart, L.d)}. Off duty while you wait.`) : ''}
    ${step(fmtAt(p.eta, L.d), `Deliver · ${esc(cityLabel(L.d))}`, `Due ${fmtAt(L.due, L.d)} · ${p.onTime ? 'on time' : 'tight — could run late'}${f.dwait > 30 ? '' : ` · receiver ${hrsTxt(L.rh)}`}`)}
  </ol>
  <div class="vkpis sheetk"><div><label>Pay</label><b>${fm(f.pay)}</b></div><div><label>All-in rate</label><b>$${f.allIn.toFixed(2)}/mi</b><span class="muted small">${(p.dh + L.miles).toLocaleString()} total mi</span></div><div><label>Empty miles</label><b>${f.emptyPct}%</b></div><div><label>Days out</label><b>${f.days.toFixed(1)}</b></div></div>
  ${L.broker ? `<div class="counter"><div><b>Rate con</b> <span class="muted">posted ${fm(L.rate * (G.authority === 'own' ? 1 : G.carrierCut))} · lane avg $${laneRpm(L).toFixed(2)}/mi</span></div>${ui.counterMsg && ui.counterMsg.l === L.id ? `<div class="ls ${ui.counterMsg.ok ? 'oktext' : 'warntext'}">${esc(ui.counterMsg.text)}</div>` : ''}${L.countered ? '' : `<div class="actions">${[100, 200, 300].map(a => `<button class="btn sm" data-act="counter" data-t="${t.id}" data-l="${L.id}" data-a="${a}">Counter +${fm(a)}</button>`).join('')}</div><div class="ls">Brokers flex more on stale posts and pickups that are close. Push too hard and another carrier books it.</div>`}</div>` : ''}
  <table class="pl"><tbody><tr><td>Fuel</td><td>${fm(-fuel)}</td></tr>${pay ? `<tr><td>Driver pay</td><td>${fm(-pay)}</td></tr>` : ''}<tr><td>Maintenance</td><td>${fm(-upkeep)}</td></tr><tr class="tot"><td>Est. profit</td><td>${fm(p.net)}</td></tr></tbody></table>
  <p class="ls">Break-even for ${esc(t.name)} ~$${breakEven(t).toFixed(2)}/mi${driverOf(t) && driverOf(t).isYou ? ' (before your own pay)' : ''} · this trip all-in $${f.allIn.toFixed(2)}/mi. Ends in ${esc(cityLabel(L.d))} — ${f.reload} market for the next load.</p>
  <div class="actions end"><button class="btn ghost" data-act="closemodal">Cancel</button><button class="btn" data-act="lbdetail" data-l="${L.id}">Load details · other trucks</button><button class="btn primary" data-act="bookgo" data-t="${t.id}" data-l="${L.id}">Dispatch ${esc(t.name)}</button></div>`);
}
function equipGuide() {
  return Object.entries(VEHICLES).map(([k, v]) => `<div class="guide">${rigIcon(k, v.package || (v.builtIn ? null : 'van'))}<div><b>${v.name}</b> ${v.cdl ? '<span class="tag">CDL-A</span>' : '<span class="tag ok">No CDL</span>'}<div class="ls">${esc(v.blurb)}</div><div class="ls">Trailers: ${v.trailers.map(x => esc(TRAILERS[x].name)).join(', ')}</div></div></div>`).join('')
    + Object.entries(TRAILERS).filter(([, tr]) => !tr.builtIn).map(([k, tr]) => `<div class="guide">${rigIcon(Object.keys(VEHICLES).reverse().find(v => VEHICLES[v].trailers.includes(k)), k)}<div><b>${tr.name}</b> <span class="muted small">${fm(tr.price)}</span><div class="ls">${esc(tr.blurb)} Hauls: ${tr.hauls.map(h => esc(CARGO[h].name.toLowerCase())).join(', ')}.</div></div></div>`).join('');
}
function gameOverModal() {
  modal(`<h2>Shut down</h2><p>The bank called your credit line. ${esc(G.name)} hauled ${G.stats.delivered} loads over ${Math.round(G.stats.miles).toLocaleString()} miles before the end.</p><div class="actions"><button class="btn" data-act="menu">Main menu</button><button class="btn primary" data-act="newgame">New company</button></div>`);
}

// ---------- actions ----------
function act(a, ds, el) {
  if (splashAct(a, ds, el)) return;
  if (!G && !['help', 'closemodal', 'startgame', 'newgame'].includes(a)) return;
  const T = ds.t && G && G.trucks.find(t => t.id === +ds.t);
  const V = TRUCK_VERBS[a];
  if (V && T) {
    if (V.confirm && !el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = V.confirm(T, ds); return; }
    const msg = V.run(T, ds); if (msg) toast({ msg, kind: /^Need|^Can/.test(msg) ? 'warn' : 'info', truckId: T.id }, 3500);
    if (!G.trucks.includes(T)) { select(null); return; }
    ui.dirty = true; renderPanel(); return;
  }
  switch (a) {
    case 'back': ui.move = null; select(null); return; // returns to the current tab
    case 'seltruck': if (!(ui.sel && ui.sel.kind === 'truck')) ui.truckTab = 'overview'; select('truck', +ds.t); return;
    case 'tt': ui.truckTab = ds.tab || 'overview'; renderPanel(); { const v = $('#view'), st = v.querySelector('.subtabs'); if (st && ds.tab === 'loads') v.scrollTop = Math.max(0, st.offsetTop - 8); if (ds.anchor) { const el = document.getElementById(ds.anchor); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' }); } } return;
    case 'lopt': { const k = ds.k; if (k === 'showTight') ui.showTight = !ui.showTight; else ui[k] = isNaN(+ds.v) ? ds.v : +ds.v; renderPanel(); return; }
    case 'showmap': { ui.prevTab = ui.tab; ui.tab = 'map'; ui.mapFocus = { kind: 'truck', id: T.id }; showView(); drawTrucks(true); zoomTruck(T); drawTrucks(true); return; }
    case 'citymap': { ui.prevTab = ui.tab; ui.tab = 'map'; ui.mapFocus = { kind: 'city', id: +ds.c }; showView(); const n = D.nodes[+ds.c]; focusOn(n.x, n.y, 300); renderMapCard(); return; }
    case 'fittruck': fitTruck(T); return;
    case 'opentruck': ui.tab = ui.prevTab && ui.prevTab !== 'map' ? ui.prevTab : 'fleet'; ui.sel = { kind: 'truck', id: T.id }; showView(); $('#view').scrollTop = 0; return;
    case 'opencity': ui.tab = ui.prevTab && ui.prevTab !== 'map' ? ui.prevTab : 'loads'; ui.sel = { kind: 'city', id: +ds.c }; showView(); $('#view').scrollTop = 0; return;
    case 'closenote': $('#mapnote').hidden = true; return;
    case 'closecard': ui.mapFocus = null; renderMapCard(); drawTrucks(true); return;
    case 'movesel': { const v = +$('#mv-' + T.id).value; if (sendTo(T, v)) toast({ msg: `${T.name} deadheading to ${cityLabel(v)}`, kind: 'info' }); break; }
    case 'citygo': select('city', +$('#citypick').value); return;
    case 'lbtoggle': lbDefaults(); ui.lb.open = !ui.lb.open; renderPanel(); return;
    case 'lbset': { const k = ds.k, v = ds.v; ui.lb[k] = ['truckId', 'dh'].includes(k) ? +v : k === 'eq' ? (v || null) : v; if (k === 'truckId' && +v === -1) ui.lb.origin = ui.lb.origin ?? G.hq; renderPanel(); return; }
    case 'lbopen': {
      const L = G.loads.find(l => l.id === +ds.l); if (!L) { toast({ msg: 'Another carrier just covered that load', kind: 'warn' }); return; }
      // Searching for a specific truck: go straight to that truck's dispatch review. Load details and other trucks are one tap away.
      const lt = lbTruck(); if (lt && trailerOk(lt, L) && brokerOk(L) && plan(lt, L).ok) bookSheet(lt, L); else loadDetail(L); return;
    }
    case 'lbdetail': { const L = G.loads.find(l => l.id === +ds.l); if (L) loadDetail(L); return; }
    case 'gotab': ui.tab = ds.tab; ui.sel = null; showView(); $('#view').scrollTop = 0; return;
    case 'selbiz': ui.tab = 'market'; select('biz', +ds.x); return;
    case 'buybiz': { const b = G.biz.find(x => x.id === +ds.x); if (!b) return; const r = buyBusiness(b, ds.f === '1'); if (r) { toast({ msg: r, kind: 'warn' }); return; } save(); ui.tab = 'fleet'; select(null); applyVB(); return; }
    case 'buyasset': { const b = G.biz.find(x => x.id === +ds.x); if (!b) return; const r = buyBizAsset(b, +ds.a, +ds.t); if (r) { toast({ msg: r, kind: 'warn' }); return; } if (!G.biz.includes(b)) select(null); break; }
    case 'selcity': select('city', +ds.c); return;
    case 'book': { const L = G.loads.find(l => l.id === +ds.l); if (T && L) bookSheet(T, L); else toast({ msg: 'That load is no longer available', kind: 'warn' }); return; }
    case 'bookgo': {
      closeModal();
      const L = G.loads.find(l => l.id === +ds.l);
      if (!(T && L && book(T, L))) { toast({ msg: 'That load is no longer available', kind: 'warn' }); return; }
      const resumed = !G.speed; if (resumed) setSpeed(G.prevSpeed || 1);
      const first = T.route ? `${T.status === 'bobtail' ? 'Bobtailing' : 'Deadheading'} ${Math.round(T.route.total)} mi to ${cityLabel(L.o)}` : `At the shipper in ${cityLabel(L.o)}`;
      toast({ msg: `${T.name} dispatched. ${first}. PU appt ${fmtAt(L.ps, L.o)}.${resumed ? ' Clock resumed.' : ''}`, kind: 'good', truckId: T.id }, 7000);
      ui.truckTab = 'overview'; select('truck', T.id); return;
    }
    case 'resume': setSpeed(G.prevSpeed || 1); return;
    case 'counter': {
      const L = G.loads.find(l => l.id === +ds.l); if (!L || !T) return;
      const r = counterOffer(L, +ds.a);
      if (r === 'covered') { G.loads = G.loads.filter(x => x !== L); closeModal(); ui.counterMsg = null; toast({ msg: `While you haggled, another carrier booked ${cityLabel(L.o)} → ${cityLabel(L.d)}.`, kind: 'bad' }, 6000); renderPanel(); return; }
      ui.counterMsg = { l: L.id, ok: r === 'yes', text: r === 'yes' ? `Broker agreed: ${fm(L.rate)}. Rate con updated.` : 'Broker held at the posted rate. You can still take it.' };
      bookSheet(T, L); return;
    }
    case 'skip': setSpeed(+ds.s); return;
    case 'auto': T.auto = !T.auto; if (T.auto) autoDispatch(T); break;
    case 'move': ui.move = T.id; ui.prevTab = ui.tab; ui.tab = 'map'; ui.mapFocus = null; showView(); { const n = D.nodes[T.at]; focusOn(n.x, n.y, 500); } return;
    case 'cancelmove': ui.move = null; if (onMap()) { renderMapCard(); return; } break;
    case 'sendhere': if (sendTo(T, +ds.c)) { ui.move = null; ui.mapFocus = { kind: 'truck', id: T.id }; renderMapCard(); drawTrucks(true); fitTruck(T); toast({ msg: `${T.name} deadheading to ${cityLabel(+ds.c)}`, kind: 'info' }); return; } break;
    case 'assign': { const dr = G.drivers.find(d => d.id === +ds.d); if (dr.truckId || !canDrive(dr, T)) { toast({ msg: `${dr.name} can't drive a ${vehOf(T).name.toLowerCase()}`, kind: 'warn' }); break; } dr.truckId = T.id; T.driverId = dr.id; tlog(T, `${dr.name} took the wheel`); break; }
    case 'hire': {
      const n = +ds.c, d = (G.pool[n] || []).find(d => d.id === +ds.d); if (!d) return;
      if (G.cash < 600) { toast({ msg: 'Not enough cash', kind: 'warn' }); return; }
      money('equipment', -600); G.pool[n] = G.pool[n].filter(x => x !== d); d.morale = 85; G.drivers.push(d);
      const free = G.trucks.find(t => !t.driverId && t.at === n && canDrive(d, t)) || G.trucks.find(t => !t.driverId && canDrive(d, t));
      if (free) { d.truckId = free.id; free.driverId = d.id; tlog(free, `${d.name} hired and assigned`); }
      alert(`Hired ${d.name}${free ? ' for ' + free.name : ''}`, 'good', free && free.id); break;
    }
    case 'cdl': { const d = G.drivers.find(d => d.id === +ds.d); if (!startCDL(d)) toast({ msg: `Need ${fm(CDL_COST)} cash and an idle truck`, kind: 'warn' }); break; }
    case 'raise': { const d = G.drivers.find(d => d.id === +ds.d); d.cpm = +(d.cpm + 0.03).toFixed(2); d.morale = Math.min(100, d.morale + 12); break; }
    case 'fire': { const d = G.drivers.find(d => d.id === +ds.d); const t = G.trucks.find(t => t.id === d.truckId); if (t) { t.driverId = null; t.auto = false; } G.drivers = G.drivers.filter(x => x !== d); break; }
    case 'buy': {
      const l = G.market.trucks.find(x => x.id === +ds.m), fin = ds.f === '1', n = +ds.c; if (!l) return;
      const ft = finTerms(l), need = fin ? ft.down : l.price;
      if (G.cash < need) { toast({ msg: `Need ${fm(need)} cash`, kind: 'warn' }); return; }
      const t = newTruck(l, n); G.trucks.push(t); money('equipment', -need);
      if (fin) { const ln = addLoan(`${t.name} equipment loan`, l.price - need, ft.apr, ft.months); t.loanId = ln.id; }
      G.market.trucks = G.market.trucks.filter(x => x !== l);
      const you = G.drivers.find(d => d.isYou && !d.truckId && canDrive(d, t)) || G.drivers.find(d => !d.truckId && canDrive(d, t));
      if (you) { you.truckId = t.id; t.driverId = you.id; }
      alert(`Bought ${t.name}: ${l.year} ${l.make} ${vehOf(t).name.toLowerCase()}${fin ? ' (financed)' : ''}${t.trailer ? '' : isTractor(t) ? ' — bobtail, power-only loads until you add a trailer' : ' — it needs a trailer'}${t.driverId ? '' : ' — it needs a driver'}`, 'good', t.id); ui.truckTab = 'overview'; select('truck', t.id); return;
    }
    case 'openterm': { if (G.cash < 25000) { toast({ msg: `Need ${fm(25000)} cash`, kind: 'warn' }); return; } money('equipment', -25000); G.terminals.push(+ds.c); G.pool[+ds.c] = Array.from({ length: 4 }, () => genDriver(+ds.c)); alert(`Opened a terminal in ${cityLabel(+ds.c)}`, 'good'); applyVB(); break; }
    case 'authority': { if (G.cash < 5200) { toast({ msg: `Need ${fm(5200)} cash`, kind: 'warn' }); return; } money('equipment', -5200); G.authority = 'pending'; G.authorityAt = G.t + 21 * DAY; alert('Filed for operating authority. Active in 21 days.', 'info'); break; }
    case 'payoff': { const l = G.loans.find(x => x.id === +ds.x); if (G.cash >= l.bal) { G.cash -= l.bal; G.loans = G.loans.filter(x => x !== l); for (const t of G.trucks) if (t.loanId === l.id) t.loanId = null; alert(`Paid off ${l.name}`, 'good'); } break; }
    case 'accept': { const o = G.offers.find(x => x.id === +ds.x); if (o) acceptContract(o); break; }
    case 'export': { const s = JSON.stringify({ ...G, newAlerts: [] }); $('#savebox').value = s; try { navigator.clipboard.writeText(s).then(() => toast({ msg: 'Save code copied', kind: 'good' }), () => toast({ msg: 'Select the text box and copy it', kind: 'info' })); } catch (e) { } return; }
    case 'import': { try { save(); loadSave($('#savebox').value.trim()); G.slot = 's' + Date.now().toString(36); ui.sel = null; ui.truckEls = {}; ui.gTruck.innerHTML = ''; save(); drawTerminals(); toast({ msg: 'Save loaded', kind: 'good' }); } catch (e) { toast({ msg: 'That save code didn’t load', kind: 'bad' }); } break; }
    case 'newgame': save(); G = null; closeModal(); ui.newName = null; renderSplash('new'); return;
    case 'help': helpModal(); return;
    case 'closemodal': closeModal(); return;
    case 'startgame': {
      const name = $('#ng-name').value.trim() || 'Red River Freight', hq = +$('#ng-hq').value, mode = (document.querySelector('input[name=mode]:checked') || {}).value || 'lease';
      newGame(name, mode, hq); G.slot = 's' + Date.now().toString(36); ui.newName = null; save(); enterGame();
      return;
    }
    case 'speed': setSpeed(+ds.s); speedMenu(false); return;
    case 'playpause': setSpeed(G.speed ? 0 : (G.prevSpeed || 1)); return;
    case 'speedmenu': speedMenu($('#speedmenu').hidden); return;
  }
  ui.dirty = true; renderPanel(); drawTrucks(true);
}

const SPEED_HINT = ['', '1 game min per real min', '1 game min per second', '10 game min per second', '1 game hour per second', '4 game hours per second'];
function speedMenu(open) { const m = $('#speedmenu'), b = $('#speedbtn'); m.hidden = !open; b.setAttribute('aria-expanded', open); if (open) { const r = b.getBoundingClientRect(), h = b.closest('header').getBoundingClientRect(); m.style.left = Math.max(6, Math.min(r.left - h.left, h.width - 266)) + 'px'; } }
function setSpeed(s) { if (!G) return; if (s && !G.speed) ui.acc = 0; if (!s && G.speed) G.prevSpeed = G.speed; G.speed = s; updateTop(); ui.dirty = true; }

// ---------- main loop ----------
let lastFrame = performance.now(), lastSave = 0;
function frame(now) {
  let dt = now - lastFrame; lastFrame = now;
  if (G && !G.over && $('#modal').hidden && !splashOpen()) {
    if (dt > 4000) { catchUp(dt, 'Welcome back'); dt = 0; }
    if (G.speed) {
      ui.acc += dt * SPEEDS[G.speed]; let n = 0;
      while (ui.acc >= MIN && n < 2500) {
        stepMinute(); ui.acc -= MIN; n++;
        if (G.pauseReq) { G.pauseReq = false; const t = G.trucks.find(t => !t.job && !t.auto && t.driverId); G.prevSpeed = G.speed; G.speed = 0; ui.acc = 0; toast({ msg: `Paused — ${t ? t.name + ' is empty in ' + cityLabel(t.at) + ' and needs a load' : 'a truck needs a load'}`, kind: 'warn', truckId: t && t.id }); break; }
        if (G.over) break;
      }
      if (n >= 2500) ui.acc = 0;
      if (n) ui.dirty = true;
      for (const t of G.trucks) if (t.job && t.job.phase === 'drive' && t.route && !t.hos.rest && !t.broken) t._mi = (t._mi || 1) * 0.9 + 0.1 * (speedAt(t) / 60);
    }
    G.wall = Date.now();
    drainAlerts(); drawTrucks(); updateTop();
    if (ui.dirty && now - ui.lastPanel > (G.speed >= 4 ? 700 : 400)) { ui.lastPanel = now; renderPanel(); }
    if (now - lastSave > 15000) { lastSave = now; save(); }
    if (G.over) { save(); gameOverModal(); }
  }
  requestAnimationFrame(frame);
}
function boot() {
  window.__longhaul = { get G() { return G; }, get D() { return D; }, focus: (x, y, w) => focusOn(x, y, w), route: (a, b) => route(a, b), pts: (r, f) => routePts(r, f), lane: L => laneRoute(L), load: id => loadById(id) }; window.__lhIcon = rigIcon; // debug hook for testing
  initData(DATA);
  buildMap(); setupMapInput();
  $('#speeds').innerHTML = SPEEDS.map((s, i) => i ? `<button data-act="speed" data-s="${i}" title="${SPEED_HINT[i]}">${SPEED_LABEL[i]}</button>` : '').join('');
  $('#speedmenu').innerHTML = SPEEDS.map((s, i) => i ? `<button role="menuitem" data-act="speed" data-s="${i}">${SPEED_LABEL[i]}<span>${SPEED_HINT[i]}</span></button>` : '').join('');
  document.addEventListener('pointerdown', e => { if (!$('#speedmenu').hidden && !e.target.closest('#speedmenu,#speedbtn')) speedMenu(false); });
  document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el) act(el.dataset.act, el.dataset, el); const tb = e.target.closest('#tabs button'); if (tb) { if (tb.dataset.tab !== 'map') ui.prevTab = tb.dataset.tab; ui.tab = tb.dataset.tab; ui.sel = null; ui.move = null; showView(); drawTrucks(true); } });
  document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.key; if (k) ui.open[k] = e.target.open; }, true);
  document.addEventListener('change', e => { if (e.target.id === 'mkt-at') { ui.marketAt = +e.target.value; renderPanel(); } if (e.target.id === 'lb-origin') { ui.lb.origin = +e.target.value; e.target.blur(); renderPanel(); } });
  document.addEventListener('change', e => { const k = e.target.dataset.set; if (k && G) { G.settings[k] = e.target.checked; save(); } });
  document.addEventListener('pointerover', e => { const el = e.target.closest('[data-hover]'); const L = el && G && G.loads.find(l => l.id === +el.dataset.hover); if ((L || null) !== (ui.hoverLoad || null)) { ui.hoverLoad = L || null; drawTrucks(); } });
  document.addEventListener('keydown', e => { if (!G || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); if (G.speed) setSpeed(0); else setSpeed(G.prevSpeed || 1); } else if (/^[1-5]$/.test(e.key)) setSpeed(+e.key); else if (e.key === 'Escape') { ui.move = null; if (onMap()) { ui.mapFocus = null; renderMapCard(); drawTrucks(true); } else select(null); } else if (e.key === 'm') { ui.tab = onMap() ? (ui.prevTab || 'fleet') : (ui.prevTab = ui.tab, 'map'); showView(); } });
  $('#fit').onclick = fitMap;
  $('#jobsbtn').onclick = () => { ui.jobs = { on: 'all', all: 'off', off: 'on' }[ui.jobs || 'on']; ui.legendShown = true; jobsBtn(); drawJobs(true); };
  ui.jobs = 'on'; jobsBtn(); $('#zin').onclick = () => { if (RM.ready && !$('#rmap').hidden) return RM.map.zoomIn(); const r = map().getBoundingClientRect(); zoomAt(1.5, r.left + r.width / 2, r.top + r.height / 2); }; $('#zout').onclick = () => { if (RM.ready && !$('#rmap').hidden) return RM.map.zoomOut(); const r = map().getBoundingClientRect(); zoomAt(1 / 1.5, r.left + r.width / 2, r.top + r.height / 2); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', save);
  new ResizeObserver(() => { if (onMap()) applyVB(); }).observe(map());
  migrateOldSave();
  renderSplash('menu');
  requestAnimationFrame(frame);
}
boot();
