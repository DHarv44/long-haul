// ---------- vehicle page ----------
// Image slot: put a real photo/illustration here later, keyed by make or unit id. Falls back to the drawn side profile.
const VEHICLE_ART = {}; // e.g. { 'Ironhorse': 'data:image/webp;base64,...' }
function truckArt(t) {
  const img = t.img || VEHICLE_ART[t.kind + ':' + t.make] || VEHICLE_ART[t.kind];
  if (img) return `<img src="${esc(img)}" alt="${esc(t.year + ' ' + t.make + ' ' + rigLabel(t))}">`;
  const paint = t.color || PAINT[t.id % PAINT.length], light = ['#f2f2ee', '#c9a227', '#8a8f96'].includes(paint);
  const ink = light ? '#1d1f22' : '#ffffff', moving = ['loaded', 'deadhead', 'moving', 'home'].includes(t.status) && !t.hos.rest;
  const v = vehOf(t), va = v.art(paint, ink, t), tk = curTrailer(t), carrier = !t.hooked && t.trailer && !t.trailerOwned;
  const label = t.hooked ? '' : carrier ? 'LONE STAR FREIGHT LINES' : G.name.toUpperCase(), color = carrier ? '#00684a' : paint === '#f2f2ee' ? '#1d1f22' : paint;
  const ta = !v.builtIn && tk && va.hitch != null ? TRAILERS[tk].art({ label, color, loaded: !!(t.job && t.job.loaded) }) : null;
  const wheel = x => `<g transform="translate(${x} 148)"><circle r="17" fill="#1b1c1e"/><circle r="9" fill="#9aa0a6"/><circle r="3.5" fill="#55595e"/></g>`;
  const wheels = va.wheels.map(wheel).join('') + (ta ? ta.wheels.map(x => wheel(x + va.hitch)).join('') : '');
  const lines = moving ? `<g stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".55"><line x1="500" y1="70" x2="530" y2="70"/><line x1="494" y1="96" x2="534" y2="96"/><line x1="502" y1="122" x2="526" y2="122"/></g>` : '';
  const flag = t.broken ? `<g transform="translate(205 150)"><path d="M0 0 L12 -20 L24 0 Z" fill="#ff9f1c" stroke="#b3261e" stroke-width="2"/></g>` : '';
  return `<svg viewBox="0 0 540 190" role="img" aria-label="${esc(t.year + ' ' + t.make + ' ' + rigLabel(t))}">
    <defs><linearGradient id="sky${t.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--sky1)"/><stop offset="1" stop-color="var(--sky2)"/></linearGradient></defs>
    <rect width="540" height="190" fill="url(#sky${t.id})"/>
    <path d="M0 150 L80 118 L150 136 L240 104 L330 132 L420 110 L540 140 V190 H0Z" fill="var(--hill)"/>
    <rect y="162" width="540" height="28" fill="var(--asphalt)"/><g stroke="#e9e3c9" stroke-width="3" stroke-dasharray="26 22"><line x1="0" y1="178" x2="540" y2="178"/></g>
    ${lines}<g transform="translate(14 0)">${ta ? `<g transform="translate(${va.hitch} 0)">${ta.svg}</g>` : ''}${va.svg}${wheels}</g>${flag}</svg>`;
}
function nextAction(t) {
  const dr = driverOf(t), j = t.job;
  if (t.broken) return { label: `Repairing · ${fmtDur(t.broken)}`, act: null };
  if (!t.driverId) return { label: 'Assign a driver', act: 'tt', tab: 'overview', anchor: 'drv' };
  if (!canDrive(dr, t)) return { label: 'Needs a CDL-A driver', act: 'tt', tab: 'overview', anchor: 'drv' };
  if (!j && !t.trailer && !isTractor(t)) return { label: 'Buy a trailer', act: 'tt', tab: 'overview', anchor: 'equip' };
  if (!j && dr && !dr.isYou && dr.morale < 35) return { label: `Send ${dr.name.split(' ')[0]} home`, act: 'home' };
  if (!j && t.cond < 0.5) return { label: 'Service this truck', act: 'shop' };
  if (!j) return { label: 'Find a load', act: 'tt', tab: 'loads' };
  return { label: 'Show on map', act: 'showmap' };
}
function nowInfo(t) {
  // What the truck is doing this minute, what happens next, and when.
  const j = t.job, r = t.route, h = t.hos, L = j && j.loadId ? loadById(j.loadId) : null, mph = t._mi ? Math.round(t._mi * 60) : 0;
  const moving = r && j && j.phase === 'drive' && !h.rest && !t.broken;
  let now, at = null, next = '';
  if (t.broken) { now = 'Breakdown — waiting on repairs'; at = G.t + t.broken * MIN; next = 'Back on the road'; }
  else if (h.rest) { now = `Off duty — ${h.kind}`; at = G.t + h.rest * MIN; next = r ? `Resume driving to ${cityLabel(r.to)}` : 'Back on duty'; }
  else if (moving) {
    const left = r.total - r.pos;
    now = `${j.loaded ? 'In transit' : t.status === 'bobtail' ? 'Bobtail' : 'Deadhead'} to ${cityLabel(r.to)} · ${mph || vehOf(t).speed} mph · ${Math.round(left)} mi to go`; at = etaFor(t);
    next = L ? (j.loaded ? (dropStart(L, at) > at ? `Wait for the receiver to open ${fmtAt(dropStart(L, at), L.d)}` : L.dropHook ? 'Drop the loaded trailer at the receiver' : 'Live unload at the receiver') : (pickupStart(L, at) > at ? `Wait to load ${fmtAt(pickupStart(L, at), L.o)}` : L.dropHook ? 'Drop empty, hook the loaded trailer' : 'Live load at the shipper')) : j.type === 'home' ? 'Driver home time (34 hr)' : 'Available for a load';
  } else if (j && j.phase === 'wait') { const un = j.what === 'unload'; now = un ? 'At the receiver, waiting for the dock to open · off duty' : `At the shipper, waiting for ${L.dropHook ? 'the trailer' : !isOpen(G.t, D.nodes[L.o].z, L.ph) && nextOpen(G.t, D.nodes[L.o].z, L.ph) >= (j.until ?? L.ps) ? 'the dock to open' : L.sched === 'fcfs' ? 'the pickup window' : 'the appointment'} · off duty`; at = j.until ?? L.ps; next = un ? (L.dropHook ? 'Drop the loaded trailer' : 'Live unload') : L.dropHook ? 'Hook the preloaded trailer' : 'Live load'; }
  else if (j && j.phase === 'work') { now = { load: L && L.dropHook ? 'Dropping empty, hooking loaded trailer' : 'Live loading', unload: L && L.dropHook ? 'Dropping the loaded trailer' : 'Live unloading', shop: 'In shop', home: 'Driver home time' }[j.what]; at = G.t + j.left * MIN; next = j.what === 'load' ? `Haul to ${cityLabel(L.d)}` : j.what === 'unload' ? 'Get paid · truck available' : 'Available for a load'; }
  else return null;
  return { now, next, at, until: at ? (at - G.t) / MIN : 0, place: r ? r.to : t.at };
}
const skipBtn = (n, cls = 'sm') => n && n.until > 120 && G.speed < 4 ? `<button class="btn ${cls} skip" data-act="skip" data-s="${n.until > 1440 ? 5 : 4}">Skip ahead · ${n.until > 1440 ? '4h' : '1h'}/s</button>` : '';
function heroNext(t) {
  const n = nowInfo(t); if (!n) return '';
  return `<p class="hnext"><span class="live ${G.speed ? '' : 'off'}"></span>${G.speed ? '' : '<b>Paused.</b> '}Next: ${esc(n.next)}${n.at ? ` · <b>${fmtAt(n.at, n.place)}</b> <span class="muted">(in ${fmtDur(n.until)})</span>` : ''}</p>`;
}
function nowNext(t) {
  const n = nowInfo(t); if (!n) return '';
  return `<div class="nowbox">
    <div class="nowrow now"><span class="k"><span class="live ${G.speed ? '' : 'off'}"></span>NOW</span><span class="v">${esc(n.now)}</span><span class="cd">${n.at ? fmtDur(n.until) : ''}</span></div>
    ${n.next ? `<div class="nowrow"><span class="k">NEXT</span><span class="v">${esc(n.next)}</span><span class="cd muted">${n.at ? fmtAt(n.at, n.place) : ''}</span></div>` : ''}
    ${G.speed ? '' : `<div class="ls warntext"><b>The clock is paused.</b> <button class="linkbtn" data-act="resume">Resume</button></div>`}${skipBtn(n)}
  </div>`;
}
function tripTimeline(t) {
  const j = t.job, r = t.route;
  if (!j) {
    const since = t.idleSince ? fmtDur((G.t - t.idleSince) / MIN) : '';
    const best = canDispatch(t) && canHaul(t) ? G.loads.filter(L => L.status === 'open' && canBook(t, L) && cdist(t.at, L.o) <= 250).map(L => [L, plan(t, L)]).filter(([, p]) => p.ok && p.onTime).sort((a, b) => b[1].perHr - a[1].perHr).slice(0, 3) : [];
    return `<div class="parked"><b>Empty in ${esc(cityLabel(t.at))}</b>${since ? ` <span class="muted">· ${since}</span>` : ''}</div>
      ${best.length ? `<div class="sugg"><label>Top loads nearby</label>${best.map(([L, p]) => `<div class="srow"><div><b>${esc(cityLabel(L.d))}</b><div class="ls">${L.miles} mi${p.dh ? ' · DH-O ' + p.dh : ''} · $${tripFacts(t, L, p).allIn.toFixed(2)}/mi all-in · est. profit ${fm(p.net)}${tripFacts(t, L, p).backtrack ? ' · <span class="flag">doubles back</span>' : ''} · ${fmtDur(p.hours * 60)}</div></div><button class="btn sm" data-act="book" data-t="${t.id}" data-l="${L.id}">Review ${fm(L.rate * (G.authority === 'own' ? 1 : G.carrierCut))}</button></div>`).join('')}<button class="linkbtn" data-act="tt" data-tab="loads">All loads for ${esc(t.name)} ›</button></div>` : ''}`;
  }
  const L = j.loadId ? loadById(j.loadId) : null;
  const step = (state, title, sub, extra = '') => `<li class="${state}"><span class="pin"></span><div><b>${title}</b><div class="ls">${sub}</div>${extra}</div></li>`;
  const bar = r ? `<div class="prog ${G.speed && !t.hos.rest && !t.broken && j.phase === 'drive' ? 'moving' : ''}" style="--c:${(STATUS[t.status] || STATUS.idle)[1]}"><i style="width:${(r.pos / Math.max(1, r.total) * 100).toFixed(1)}%"></i></div><div class="ls">${Math.round(r.pos)} of ${Math.round(r.total)} mi${t.cong > 0.25 ? ' · heavy traffic' : ''}${t.hos.rest ? ' · ' + esc(t.hos.kind) + ', ' + fmtDur(t.hos.rest) + ' left' : ''}</div>` : '';
  if (!L) {
    const what = { move: 'Deadhead', home: 'Home time', shop: 'In shop' }[j.type] || 'Trip';
    return nowNext(t) + `<ol class="tl">${step('done', `Left ${esc(cityLabel(j.from != null ? j.from : t.at))}`, j.bookedAt ? fmtAt(j.bookedAt, j.from) : '')}${step(j.phase === 'drive' ? 'now' : 'now', esc(what), r ? `To ${esc(cityLabel(r.to))} · ETA ${fmtAt(etaFor(t), r.to)}` : `${esc(statusText(t))}`, bar)}</ol>`;
  }
  const own = G.authority === 'own', loadMin = dockFor(L);
  let pickEta, dropEta;
  if (!j.loaded) { pickEta = r ? etaFor(t) : G.t; const startLoad = j.phase === 'wait' ? j.until ?? L.ps : j.phase === 'work' ? G.t : pickupStart(L, pickEta); dropEta = dropStart(L, startLoad + (loadMin + estMin(L.miles)) * MIN) + undockFor(L) * MIN; }
  else { dropEta = (j.phase === 'wait' ? j.until : dropStart(L, r ? etaFor(t) : G.t)) + undockFor(L) * MIN; }
  const buffer = (L.due - dropEta) / MIN;
  const risk = buffer >= 120 ? ['ok', `On time · ${fmtDur(buffer)} to spare`] : buffer >= 0 ? ['tight', `Tight · ${fmtDur(buffer)} to spare`] : ['bad', `At risk · ~${fmtDur(-buffer)} late`];
  const pickState = j.loaded ? 'done' : 'now', dropState = j.loaded ? 'now' : 'next';
  const pickSub = j.loaded ? `Picked up ${fmtAt(L.pickedAt, L.o)}` : j.phase === 'wait' ? `At shipper · loading ${fmtAt(j.until ?? L.ps, L.o)}` : j.phase === 'work' ? `${L.dropHook ? 'Dropping empty, hooking loaded trailer' : 'Live load'} · ${fmtDur(j.left)} left` : `${puTxt(L)} · ETA ${fmtAt(pickEta, L.o)}`;
  const dropSub = j.phase === 'work' && j.loaded ? `${L.dropHook ? 'Dropping loaded trailer' : 'Live unload'} · ${fmtDur(j.left)} left` : `Due ${fmtAt(L.due, L.d)} · ETA ${fmtAt(dropEta, L.d)}`;
  return `<div class="loadhead"><div><b>${esc(L.com)}</b> <span class="muted">· ${TYPES[L.type]} · ${L.dropHook ? (j.powerOnly || (!t.trailer && isTractor(t)) ? 'power only, drop & hook' : 'drop & hook') : 'live load'} · ${(L.lbs / 1000).toFixed(0)}k lbs${L.contractId ? ' · contract' : ''}</span></div><span class="rate">${fm(L.rate * (own ? 1 : G.carrierCut))}</span></div>
    <div class="risk ${risk[0]}">${risk[1]}</div>${nowNext(t)}
    <ol class="tl">
      ${j.from != null && j.from !== L.o ? step('done', `Dispatched from ${esc(cityLabel(j.from))}`, `${fmtAt(j.bookedAt, j.from)} · ${Math.round(cdist(j.from, L.o))} mi deadhead`) : ''}
      ${step(pickState, `Pickup · ${esc(cityLabel(L.o))}`, pickSub, !j.loaded ? bar : '')}
      ${step(dropState, `Delivery · ${esc(cityLabel(L.d))}`, dropSub, j.loaded ? bar : '')}
    </ol>`;
}
function hosBlockUI(t) {
  const h = t.hos, left = hosDriveLeft(h);
  let next = '';
  if (h.rest) next = `${esc(h.kind)} · back on the road in ${fmtDur(h.rest)}`;
  else if (h.cycle > 4200 - 600) next = `Cycle almost out · 34-hr restart after ${fmtDur(4200 - h.cycle)} more on duty`;
  else if (480 - h.sinceBrk < left) next = `30-min break due in ${fmtDur(480 - h.sinceBrk)} of driving`;
  else next = `10-hr break due after ${fmtDur(left)} more driving`;
  const m = (lbl, v, max) => `<div class="meter"><span>${lbl}</span><span class="bar"><i style="width:${clamp(v / max, 0, 1) * 100}%"></i></span><span>${fmtDur(v)}</span></div>`;
  return `<div class="big">${h.rest ? 'Off duty' : fmtDur(left)}<small>${h.rest ? ' · ' + esc(h.kind) : ' drive time left'}</small></div><p class="ls">${next}</p>
    ${m('Drive', 660 - h.drv, 660)}${m('Shift', 840 - h.duty, 840)}${m('Break', 480 - h.sinceBrk, 480)}${m('Cycle', 4200 - h.cycle, 4200)}`;
}
function gauge(v, label) {
  const a = clamp(v, 0, 1), ang = Math.PI * (1 - a), x = 60 + 46 * Math.cos(ang), y = 60 - 46 * Math.sin(ang);
  const col = a < 0.5 ? 'var(--bad)' : a < 0.7 ? 'var(--warn)' : 'var(--good)';
  return `<svg viewBox="0 0 120 70" class="gauge" role="img" aria-label="${label} ${Math.round(a * 100)}%"><path d="M14 60 A46 46 0 0 1 106 60" fill="none" stroke="var(--line)" stroke-width="10" stroke-linecap="round"/>${a > 0.01 ? `<path d="M14 60 A46 46 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"/>` : ''}<text x="60" y="58" text-anchor="middle" font-size="20" font-weight="800" fill="var(--ink)">${Math.round(a * 100)}%</text></svg>`;
}
function truckView(t) {
  const dr = driverOf(t), j = t.job, own = G.authority === 'own', idx = G.trucks.indexOf(t);
  const prev = G.trucks[(idx - 1 + G.trucks.length) % G.trucks.length], next = G.trucks[(idx + 1) % G.trucks.length];
  const loan = G.loans.find(l => l.id === t.loanId), val = truckValue(t.year, t.odo, t.cond, t.kind);
  const col = (STATUS[t.status] || STATUS.idle)[1], na = nextAction(t), tab = ui.truckTab || 'overview';
  const done = G.done.filter(L => L.truckId === t.id);
  const rpm = t.st.miles > 50 ? t.st.rev / t.st.miles : null, cpm = t.st.miles > 50 ? t.st.cost / t.st.miles : null;
  let out = `<div class="vnav"><button class="back" data-act="back">‹ Fleet</button>${G.trucks.length > 1 ? `<span class="pager"><button class="btn sm ghost" data-act="seltruck" data-t="${prev.id}" aria-label="Previous truck">‹ ${esc(prev.name)}</button><span class="muted small">${idx + 1} of ${G.trucks.length}</span><button class="btn sm ghost" data-act="seltruck" data-t="${next.id}" aria-label="Next truck">${esc(next.name)} ›</button></span>` : ''}</div>
  <section class="vhero" style="--c:${col}">
    <div class="vimg">${truckArt(t)}</div>
    <div class="vid">
      <div class="vname"><h1>${esc(t.name)}</h1><span class="spill" style="--c:${col}">${(STATUS[t.status] || STATUS.idle)[0]}</span></div>
      <p class="vtype">${rigIcon(t.kind, vehOf(t).builtIn ? null : curTrailer(t))}<span><b>${esc(rigLabel(t))}</b>${t.trailer && !t.trailerOwned ? ' <span class="muted">(carrier’s trailer)</span>' : ''}<br><span class="muted">${t.year} ${esc(t.make)} · ${Math.round(t.odo).toLocaleString()} mi · ${vehOf(t).cdl ? 'CDL-A' : 'No CDL needed'}</span></span></p>
      <p class="vstatus">${esc(statusText(t))}</p>${heroNext(t)}
      <div class="vdriver">${dr ? `<span class="avatar">${esc(dr.isYou ? 'You' : dr.name.split(' ').map(s => s[0]).join(''))}</span><span><b>${esc(dr.name)}</b><br><span class="muted small">${dr.isYou ? 'Owner-operator' : `${Math.round(dr.cpm * 100)}¢/mi · ${dr.daysOut}d out`} · ${dr.cdl ? 'CDL-A' : 'no CDL'}</span></span>` : `<span class="avatar empty">?</span><span class="badtext"><b>No driver</b></span>`}</div>
      <div class="vcta">${!G.speed && t.job ? `<button class="btn primary" data-act="resume">Resume clock</button>` : na.act ? `<button class="btn primary" data-act="${na.act}" data-t="${t.id}" ${na.tab ? `data-tab="${na.tab}"` : ''}>${na.label}</button>` : `<span class="btn primary disabled">${na.label}</span>`}${skipBtn(nowInfo(t), '')}${na.act !== 'showmap' || !G.speed ? `<button class="btn" data-act="showmap" data-t="${t.id}">Show on map</button>` : ''}</div>
    </div>
  </section>
  <div class="vkpis">
    <div><label>This week</label><b>${fm(t.wkRev || 0)}</b><span class="muted small">last wk ${fm(t.lastWkRev || 0)}</span></div>
    <div><label>RPM</label><b>${rpm ? '$' + rpm.toFixed(2) : '—'}</b><span class="muted small">revenue per mile, all miles</span></div>
    <div><label>CPM</label><b>${cpm ? '$' + cpm.toFixed(2) : '—'}</b><span class="muted small">cost per mile</span></div>
    <div><label>Profit to date</label><b class="${t.st.rev - t.st.cost < 0 ? 'badtext' : ''}">${fm(t.st.rev - t.st.cost)}</b><span class="muted small">${done.length} load${done.length === 1 ? '' : 's'}</span></div>
  </div>
  <nav class="subtabs" role="tablist">${[['overview', 'Overview'], ['loads', canDispatch(t) && canHaul(t) ? 'Find loads' : 'Loads'], ['history', 'History']].map(([k, l]) => `<button role="tab" aria-selected="${tab === k}" class="${tab === k ? 'on' : ''}" data-act="tt" data-tab="${k}">${l}</button>`).join('')}</nav>`;
  if (tab === 'loads') return out + truckLoads(t);
  if (tab === 'history') return out + truckHistory(t, done);
  // overview
  out += `<div class="vgrid">
    <section class="vcard span2"><h3>${j ? 'Current trip' : 'Status'}</h3>${tripTimeline(t)}</section>
    <section class="vcard" id="drv"><h3>Driver</h3>${dr ? `
      <div class="drow"><span class="avatar lg">${esc(dr.isYou ? 'You' : dr.name.split(' ').map(s => s[0]).join(''))}</span><div><b>${esc(dr.name)}</b><div class="ls">${dr.isYou ? 'You, behind the wheel' : `${dr.exp} yrs · safety ${dr.safety} · home ${esc(cityLabel(dr.home))}`} · ${dr.cdl ? 'CDL-A' : 'no CDL'}</div></div></div>${!canDrive(dr, t) ? `<p class="badtext"><b>${esc(dr.isYou ? 'You need' : dr.name + ' needs')} a CDL-A to drive a ${esc(vehOf(t).name.toLowerCase())}.</b></p>` : ''}
      ${dr.isYou ? '' : `<div class="meter"><span>Morale</span><span class="bar ${dr.morale < 35 ? 'warn' : ''}"><i style="width:${dr.morale}%"></i></span><span>${Math.round(dr.morale)}</span></div><p class="ls">${dr.daysOut} day${dr.daysOut === 1 ? '' : 's'} on the road · pay ${Math.round(dr.cpm * 100)}¢/mi</p>`}
      ${verbButtons(t, 'driver')}` : `<p class="badtext"><b>This truck can't move without a driver.</b></p>${driverPicker(t)}`}
    </section>
    <section class="vcard"><h3>Hours of service</h3>${dr ? hosBlockUI(t) : '<p class="muted">No driver assigned.</p>'}</section>
    <section class="vcard" id="equip"><h3>Equipment</h3>
      <div class="eq">${gauge(t.cond, 'Condition')}<div><div class="ls">Condition · max ${Math.round(t.condCap * 100)}% for its age</div><div class="ls">${t.mpg} mpg · fuel ~$${(fuelPrice(t.at != null ? t.at : G.hq) / t.mpg).toFixed(2)}/mi here</div><div class="ls">Value ${fm(val)}${loan ? ` · loan ${fm(loan.bal)} (${fm(loan.wk)}/wk)` : ''}</div></div></div>
      ${t.cond < 0.6 ? `<p class="ls warntext">Breakdowns get more likely below 60%.</p>` : ''}
      ${vehOf(t).builtIn ? `<div class="ls">26-ft box with liftgate · up to 10,000 lbs</div>` : !t.trailer && isTractor(t) ? `<div class="ls">Bobtail${t.hooked ? ` · pulling the shipper’s ${esc(TRAILERS[t.hooked].name.toLowerCase())}` : ''} · can run power-only drop & hook loads</div>` : t.trailer ? `<div class="ls">${esc(TRAILERS[t.trailer].name)} · takes ${TRAILERS[t.trailer].hauls.map(h => esc(CARGO[h].name.toLowerCase())).join(' and ')} loads${vehOf(t).maxMiles ? ` · no sleeper, ${vehOf(t).maxMiles} mi max` : ''}</div>` : `<div class="ls badtext">No trailer — can't haul.</div>`}
      ${verbButtons(t, 'equip')}
    </section>
    <section class="vcard"><h3>Dispatch</h3>
      <label class="switch"><input type="checkbox" data-act="auto" data-t="${t.id}" ${t.auto ? 'checked' : ''}><span class="knob"></span><span><b>Auto-dispatch</b><br><span class="ls">Books the most profitable load it can deliver on time within 320 mi of deadhead, gives the driver home time when morale drops, and sends the truck to the shop under 50% condition.</span></span></label>
      ${!j && t.driverId && !t.broken ? (() => { const near = D.cities.filter(c => c !== t.at).sort((a, b) => cdist(t.at, a) - cdist(t.at, b)).slice(0, 40); return `<label>Deadhead to</label><div class="actions"><select id="mv-${t.id}" aria-label="Destination">${near.map(c => `<option value="${c}">${esc(cityLabel(c))} · ${Math.round(cdist(t.at, c))} mi</option>`).join('')}</select><button class="btn sm" data-act="movesel" data-t="${t.id}">Send</button><button class="btn sm ghost" data-act="move" data-t="${t.id}">Pick on map</button></div>`; })() : ''}
    </section>
  </div>
  ${!j ? `<details class="danger" ${det('manage' + t.id)}><summary>Manage unit</summary><p class="ls">Selling pays off this truck's loan first${t.trailerOwned && !vehOf(t).builtIn ? ' and includes its trailer' : ''}.</p>${verbButtons(t, 'manage')}</details>` : ''}`;
  return out;
}
function truckLoads(t) {
  if (!t.driverId) return `<div class="vcard"><p>Assign a driver before booking freight.</p>${driverPicker(t)}</div>`;
  if (!canHaul(t)) return `<div class="vcard"><p>This truck needs a trailer before it can haul.</p></div>`;
  if (t.job) { const L = t.job.loadId && loadById(t.job.loadId); return `<div class="vcard"><p>${esc(t.name)} is busy${L ? ` with ${esc(L.com.toLowerCase())} to ${esc(cityLabel(L.d))}` : ''}. You can book its next load once it's free${t.auto ? ' — auto-dispatch will handle it' : ''}.</p></div>`; }
  return loadBoard({ embedded: true, truckId: t.id });
}
function truckHistory(t, done) {
  const on = done.filter(L => !L.late).length, rev = done.reduce((s, L) => s + (L.paid || 0), 0), mi = done.reduce((s, L) => s + L.miles, 0);
  const last = done.slice(0, 12).reverse(), max = Math.max(1, ...last.map(L => L.paid || 0));
  return `<div class="vkpis"><div><label>Loads</label><b>${done.length}</b></div><div><label>On time</label><b>${done.length ? Math.round(on / done.length * 100) + '%' : '—'}</b></div><div><label>Hauled</label><b>${fm(rev)}</b></div><div><label>Avg $/loaded mi</label><b>${mi ? '$' + (rev / mi).toFixed(2) : '—'}</b></div></div>
  ${last.length > 1 ? `<div class="spark" aria-label="Pay per load, oldest to newest">${last.map(L => `<i title="${esc(cityLabel(L.d))} ${fm(L.paid)}" class="${L.late ? 'late' : ''}" style="height:${Math.max(6, (L.paid || 0) / max * 100)}%"></i>`).join('')}</div><p class="muted small">Pay per load, last ${last.length}. Red = late.</p>` : ''}
  <h3>Loads</h3>${done.length ? done.slice(0, 30).map(L => `<div class="row"><div><b>${esc(cityLabel(L.o))} → ${esc(cityLabel(L.d))}</b><div class="ls">${esc(L.com)} · ${L.miles} mi · delivered ${fmtAt(L.deliveredAt, L.d)}${L.late ? ' · <span class="badtext">late</span>' : ''}</div></div><span class="rate">${fm(L.paid || 0)}</span></div>`).join('') : '<p class="muted">No deliveries yet.</p>'}
  <h3>Unit log</h3>${(t.events || []).map(e => `<div class="logrow ${e.kind || ''}"><span class="lt2">${fmtAt(e.t)}</span><span>${esc(e.msg)}</span></div>`).join('') || '<p class="muted">Nothing logged yet.</p>'}`;
}
