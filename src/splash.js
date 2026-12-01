// ===== Title screen + save slots =====
const IDX_KEY = 'longhaul.index.v1', SLOT = id => 'longhaul.slot.' + id, VERSION = 'v0.5';
const NAME_A = ['Red River', 'Lone Pine', 'Big Sky', 'Bluebonnet', 'Iron Range', 'High Plains', 'Gulf Coast', 'Cross Country', 'Mile Marker', 'Black Gold', 'Brazos', 'Panhandle', 'Twin Pines', 'Copperline'];
const NAME_B = ['Freight', 'Haulers', 'Logistics', 'Transport', 'Express', 'Trucking', 'Carriers', 'Freightways'];
const MODE_STATS = {
  lease: [['Cash', '$6,000'], ['Debt', 'None'], ['Truck', '1 box truck, paid off'], ['Authority', 'Carrier’s']],
  authority: [['Cash', '$10,000'], ['Debt', 'Equipment loan'], ['Truck', '1 box truck'], ['Authority', 'Yours, day 1']],
  yard: [['Cash', '$25,000'], ['Debt', 'SBA 7(a) loan'], ['Trucks', '3 box trucks, 3 drivers'], ['Authority', 'Seasoned']],
  loan: [['Cash', '$15,000'], ['Debt', 'None yet'], ['Truck', 'None'], ['Authority', 'None']]
};
let memStore = {}; // fallback when browser storage is unavailable
const store = {
  get: k => { try { return localStorage.getItem(k); } catch (e) { return memStore[k] ?? null; } },
  set: k => v => { try { localStorage.setItem(k, v); return true; } catch (e) { memStore[k] = v; return false; } },
  del: k => { try { localStorage.removeItem(k); } catch (e) { } delete memStore[k]; }
};
const readIndex = () => { try { return JSON.parse(store.get(IDX_KEY) || '[]'); } catch (e) { return []; } };
const writeIndex = ix => store.set(IDX_KEY)(JSON.stringify(ix));
function slotSummary(g) { return { graphV: g.graphV || 1, id: g.slot, name: g.name, mode: g.mode, hq: g.hq, cash: Math.round(g.cash), trucks: g.trucks.length, rigs: g.trucks.slice(0, 5).map(t => [t.kind || 'semi', t.trailer]), t: g.t, wall: Date.now(), over: !!g.over, delivered: g.stats.delivered }; }
function save() {
  if (!G) return;
  if (!G.slot) G.slot = 's' + Date.now().toString(36);
  const spots = new Set([...G.terminals, ...G.trucks.map(t => t.at != null ? t.at : t.route ? t.route.to : G.hq)]);
  const near = n => { for (const s of spots) if (cdist(s, n) < 600) return true; return false; };
  const loads = G.loads.filter(L => L.status !== 'open' || L.contractId || near(L.o)); // the rest of the country refills on load
  const ok = store.set(SLOT(G.slot))(JSON.stringify({ ...G, loads, newAlerts: [] }));
  writeIndex([slotSummary(G), ...readIndex().filter(e => e.id !== G.slot)]);
  if (!ok && !ui.warnedStore) { ui.warnedStore = true; toast({ msg: 'This browser isn’t keeping saves. Use Company → Copy save code before you close.', kind: 'warn' }, 9000); }
}
function migrateOldSave() { // v0.1–0.4 kept one save under a single key
  const old = store.get('longhaul.save.v1'); if (!old || readIndex().length) return;
  try { const g = JSON.parse(old); g.slot = 's' + Date.now().toString(36); migrate(g); store.set(SLOT(g.slot))(JSON.stringify(g)); writeIndex([slotSummary(g)]); store.del('longhaul.save.v1'); } catch (e) { }
}
const ago = ms => { const m = ms / 60000; return m < 2 ? 'just now' : m < 90 ? Math.round(m) + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
const splashOpen = () => !$('#splash').hidden;
const hqLabel = e => { const id = (e.graphV || 1) !== D.graphV && D.remap && D.remap[e.graphV || 1] ? D.remap[e.graphV || 1][e.hq] : e.hq; const n = D.nodes[id]; return n && n.c ? n.c.label : ''; };

function splashScene() {
  return `<svg class="scene" viewBox="0 0 1600 600" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id="dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b2140"/><stop offset=".55" stop-color="#7a3f5e"/><stop offset=".85" stop-color="#f08a4b"/><stop offset="1" stop-color="#ffc46b"/></linearGradient>
    <radialGradient id="sun"><stop offset="0" stop-color="#fff1c4"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient></defs>
    <rect width="1600" height="600" fill="url(#dusk)"/>
    <circle cx="1180" cy="430" r="170" fill="url(#sun)"/><circle cx="1180" cy="430" r="62" fill="#ffe3a3"/>
    <path d="M0 470 L120 420 L170 420 L200 380 L330 380 L360 430 L520 440 L600 400 L760 400 L790 445 L1000 450 L1080 410 L1240 410 L1270 450 L1600 440 V600 H0Z" fill="#4a2c45"/>
    <path d="M0 500 L260 470 L520 490 L800 465 L1100 492 L1380 470 L1600 488 V600 H0Z" fill="#2c1d33"/>
    <rect y="508" width="1600" height="92" fill="#17131c"/><rect y="506" width="1600" height="4" fill="#3a2d3f"/>
    <g class="dashes"><path d="M0 556 H1600" stroke="#e9c77b" stroke-width="5" stroke-dasharray="46 40"/></g>
    <g class="rig r1" transform="translate(0 404) scale(4.2)" fill="#0f0c12">${rigIcon('semi', 'van').replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
    <g class="rig r2" transform="translate(0 452) scale(3)" fill="#0f0c12">${rigIcon('box', null).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>
  </svg>`;
}
function renderSplash(view = 'menu') {
  const ix = readIndex(), last = ix[0], el = $('#splash');
  ui.splash = view;
  let body = '';
  if (view === 'menu') {
    body = `<div class="gsign main"><span class="shield" aria-hidden="true"><svg viewBox="0 0 40 44"><path d="M3 4 Q20 0 37 4 Q38 28 20 42 Q2 28 3 4Z" fill="#1f4e8c" stroke="#fff" stroke-width="2"/><path d="M3.4 4 Q20 0 36.6 4 L36.2 12 H3.8Z" fill="#c62828"/><text x="20" y="33" text-anchor="middle" font-size="15" font-weight="800" fill="#fff" font-family="Overpass,system-ui">LH</text></svg></span><h1>LONG HAUL</h1><p>Build a trucking company on the real interstates of the lower 48</p></div>
    <nav class="exits">
      ${last ? `<button class="gsign exit big" data-act="sp-continue" data-id="${esc(last.id)}"><span class="tab">CONTINUE</span><span class="row1"><b>${esc(last.name)}</b><span class="arrow">↗</span></span><span class="sub">${esc(hqLabel(last))} · ${last.trucks} truck${last.trucks === 1 ? '' : 's'} · ${fm(last.cash)} · ${last.delivered || 0} loads · played ${ago(Date.now() - last.wall)}</span><span class="rigs">${last.rigs.map(([k, tr]) => rigIcon(k, VEHICLES[k] && VEHICLES[k].builtIn ? null : tr, 'ico')).join('')}</span></button>` : ''}
      <button class="gsign exit" data-act="sp-view" data-v="new"><span class="row1"><b>New company</b><span class="arrow">→</span></span><span class="sub">Pick a home terminal and how you start</span></button>
      ${ix.length > 1 ? `<button class="gsign exit" data-act="sp-view" data-v="load"><span class="row1"><b>Load company</b><span class="arrow">→</span></span><span class="sub">${ix.length} saved companies</span></button>` : ''}
      <div class="minor"><button data-act="sp-view" data-v="import">Load a save code</button><button data-act="help">How to play</button>${ix.length === 1 ? `<button data-act="sp-view" data-v="load">Manage saves</button>` : ''}</div>
    </nav>`;
  } else if (view === 'new') {
    const opts = D.cities.slice().sort((a, b) => D.nodes[a].c.label.localeCompare(D.nodes[b].c.label)).map(ci => `<option value="${ci}" ${D.nodes[ci].c.n === 'Houston' ? 'selected' : ''}>${esc(D.nodes[ci].c.label)}</option>`).join('');
    const nm = ui.newName || pick(NAME_A) + ' ' + pick(NAME_B); ui.newName = nm;
    const sel = ui.newMode || 'lease';
    body = `<div class="panel newco"><button class="back" data-act="sp-view" data-v="menu">‹ Title</button><h2>New company</h2>
      <div class="ncgrid"><div>
        <label for="ng-name">Company name</label><div class="nameRow"><input id="ng-name" type="text" value="${esc(nm)}" maxlength="40"><button class="btn" data-act="sp-name">Shuffle</button></div>
        <label for="ng-hq">Home terminal</label><select id="ng-hq">${opts}</select>
        <p class="muted small">Your first terminal. Big freight cities — Dallas, Chicago, Atlanta, Los Angeles, Laredo — have the busiest load boards. Oil states see more hotshot freight.</p>
        ${readIndex().length >= 6 ? `<p class="warntext small">You have ${readIndex().length} companies saved. Old ones take browser space — delete some under Manage saves.</p>` : ''}
      </div><div>
        <label>How you start</label><div class="modes">${Object.entries(MODES).map(([k, m]) => `<label class="mode"><input type="radio" name="mode" value="${k}" ${k === sel ? 'checked' : ''} data-act="sp-mode"><span class="mbody"><span class="mtop"><b>${m.name}</b> <em>${m.diff}</em></span><span class="muted">${m.blurb}</span><span class="mstats">${MODE_STATS[k].map(([a, b]) => `<span><small>${a}</small>${b}</span>`).join('')}</span></span>${k === 'loan' ? '' : `<span class="micon">${rigIcon('box', null)}${k === 'yard' ? rigIcon('box', null) + rigIcon('box', null) : ''}</span>`}</label>`).join('')}</div>
      </div></div>
      <div class="actions end"><button class="btn primary big" data-act="startgame">Start company</button></div></div>`;
  } else if (view === 'load') {
    body = `<div class="panel"><button class="back" data-act="sp-view" data-v="menu">‹ Title</button><h2>Saved companies</h2>
      ${ix.length ? ix.map(e => `<div class="slot"><div class="srigs">${e.rigs.slice(0, 3).map(([k, tr]) => rigIcon(k, VEHICLES[k] && VEHICLES[k].builtIn ? null : tr, 'ico sm')).join('') || '<span class="muted small">no trucks</span>'}</div><div class="sinfo"><b>${esc(e.name)}</b>${e.over ? ' <span class="tag">closed</span>' : ''}<div class="ls">${esc(MODES[e.mode] ? MODES[e.mode].name : '')} · ${esc(hqLabel(e))} · ${e.trucks} truck${e.trucks === 1 ? '' : 's'} · ${fm(e.cash)} · played ${ago(Date.now() - e.wall)}</div></div><div class="stackbtn"><button class="btn sm primary" data-act="sp-continue" data-id="${esc(e.id)}">Continue</button><button class="btn sm ghost" data-act="sp-delete" data-id="${esc(e.id)}">Delete</button></div></div>`).join('') : '<p class="muted">No saved companies yet.</p>'}</div>`;
  } else if (view === 'import') {
    body = `<div class="panel"><button class="back" data-act="sp-view" data-v="menu">‹ Title</button><h2>Load a save code</h2><p class="muted">Paste a code copied from Company → Copy save code, on this or another device. It's added as a new saved company.</p>
      <textarea id="sp-code" rows="6" placeholder="Paste save code"></textarea><div class="actions end"><button class="btn primary" data-act="sp-import">Load company</button></div></div>`;
  }
  el.innerHTML = splashScene() + `<div class="sp-wrap">${body}<footer>${VERSION} · Map: Natural Earth (public domain), US Census outlines · Rates and prices are game numbers</footer></div>`;
  el.hidden = false; document.body.classList.add('onsplash');
}
function hideSplash() { $('#splash').hidden = true; $('#splash').innerHTML = ''; document.body.classList.remove('onsplash'); }
function enterGame() {
  ui.sel = null; ui.mapFocus = null; ui.move = null; ui.tab = 'fleet'; ui.truckEls = {}; ui.gTruck.innerHTML = ''; ui.fitted = false; ui.acc = 0;
  G.newAlerts = []; genLoadsHourly(1); drawTerminals(); hideSplash(); showView(); updateTop();
  if (G.over) gameOverModal();
}
function splashAct(a, ds, el) {
  switch (a) {
    case 'sp-view': renderSplash(ds.v); return true;
    case 'sp-name': ui.newName = pick(NAME_A) + ' ' + pick(NAME_B); $('#ng-name').value = ui.newName; return true;
    case 'sp-mode': ui.newMode = el.value; return true;
    case 'sp-continue': {
      const raw = store.get(SLOT(ds.id)); if (!raw) { toast({ msg: 'That save is missing', kind: 'bad' }); return true; }
      try { loadSave(raw); G.slot = ds.id; if (G.speed > 1) G.speed = 1; enterGame(); catchUp(Date.now() - G.wall, 'Welcome back'); save(); }
      catch (e) { toast({ msg: 'That save didn’t load', kind: 'bad' }); }
      return true;
    }
    case 'sp-delete': {
      if (!el.dataset.confirm) { el.dataset.confirm = 1; el.textContent = 'Tap to delete'; return true; }
      store.del(SLOT(ds.id)); writeIndex(readIndex().filter(e => e.id !== ds.id)); renderSplash(readIndex().length ? 'load' : 'menu'); return true;
    }
    case 'sp-import': {
      try { loadSave($('#sp-code').value.trim()); G.slot = 's' + Date.now().toString(36); save(); enterGame(); toast({ msg: `${G.name} loaded`, kind: 'good' }); }
      catch (e) { toast({ msg: 'That save code didn’t load', kind: 'bad' }); }
      return true;
    }
    case 'menu': save(); G = null; ui.gTruck.innerHTML = ''; ui.truckEls = {}; closeModal(); renderSplash('menu'); return true;
  }
  return false;
}
