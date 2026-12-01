// ===== Load board: search like a dispatcher =====
// Search: truck (sets origin, equipment, hours), origin + DH-O radius, destination, equipment, pickup day. Sort by what matters.
const LB_DH = [50, 100, 150, 250, 400];
const LB_SORT = [['best', 'Best'], ['rpm', 'Rate/mi'], ['rate', 'Rate'], ['dh', 'DH-O'], ['pu', 'Pickup'], ['new', 'Newest']];
const ago2 = m => m < 60 ? Math.max(1, Math.round(m)) + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd';
const shortCity = n => { const c = D.nodes[n].c; return `${c.n.replace(/, D\.C\./, '')}, ${c.s}`; };
function lbTruck() { if (!ui.lb) return null; const t = ui.lb.truckId != null && G.trucks.find(x => x.id === ui.lb.truckId); return t && canDispatch(t) && canHaul(t) ? t : null; }
function lbDefaults() {
  if (!ui.lb) ui.lb = { truckId: null, origin: null, dh: 150, dest: 'any', eq: null, day: 'any', sort: 'best', open: false };
  const lb = ui.lb;
  if (lb.truckId == null || !lbTruck()) { const t = G.trucks.find(x => canDispatch(x) && canHaul(x)); lb.truckId = t ? t.id : -1; }
  if (lb.origin == null) lb.origin = G.hq;
}
function lbSearch(t) {
  const lb = ui.lb, origin = t ? t.at : lb.origin, home = t && driverOf(t) && !driverOf(t).isYou ? driverOf(t).home : G.hq;
  const eq = t ? Object.keys(CARGO).filter(k => trailerOk(t, { type: k, miles: 0, dropHook: true }) || trailerOk(t, { type: k, miles: 0, dropHook: false })) : (lb.eq ? [lb.eq] : Object.keys(CARGO));
  const dayOf = L => local(L.ps, D.nodes[L.o].z), today = local(G.t, D.nodes[origin].z);
  const res = [];
  for (const L of G.loads) {
    if (L.status !== 'open' || L.contractId || !eq.includes(L.type)) continue;
    if (t && !trailerOk(t, L)) continue;
    const dh = Math.round(cdist(origin, L.o)); if (dh > lb.dh) continue;
    if (lb.dest === 'home') { if (cdist(L.d, home) >= cdist(origin, home) - 50) continue; }
    else if (lb.dest !== 'any' && regionOf(D.nodes[L.d].c.s) !== lb.dest) continue;
    const p = t ? plan(t, L) : null, f = t ? tripFacts(t, L, p) : null;
    const arr = p ? p.arr : G.t + estMin(dh) * MIN, wait = ((p ? p.start : pickupStart(L, arr)) - arr) / MIN; // dock wait after you get there
    if (lb.day === 'now') { if (wait > 120) continue; }
    else if (lb.day !== 'any') { const d = dayOf(L), isToday = d.day === today.day && d.mon === today.mon; if (lb.day === 'today' ? !isToday : isToday || L.ps - G.t > 2 * DAY) continue; }
    res.push({ L, dh, p, f, wait, locked: !brokerOk(L), rpm: L.rate / L.miles, allIn: L.rate / (L.miles + dh), vsLane: L.rate / (laneRpm(L) * L.miles) - 1, be: t ? breakEven(t, origin) : null });
  }
  const key = { best: r => -(r.p ? (r.p.ok ? r.p.perHr * (r.f.backtrack ? 0.6 : 1) * (r.p.onTime ? 1 : 0.7) : -1e3) : r.allIn * 100), rpm: r => -r.rpm, rate: r => -r.L.rate, dh: r => r.dh, pu: r => r.L.ps, new: r => -r.L.posted }[lb.sort];
  res.sort((a, b) => (a.locked - b.locked) || (!!b.L.contractId - !!a.L.contractId) || key(a) - key(b));
  return { res, origin, eq, home };
}
function lbRow(r, t) {
  const { L, dh, p, f } = r, B = L.broker && BROKERS[L.broker], share = G.authority === 'own' ? 1 : G.carrierCut;
  const flags = [];
  if (r.locked) flags.push(`<span class="flag">Needs MC 90+ days</span>`);
  if (p && p.ok && r.wait >= 600) flags.push(`<span class="flag warn">${fmtDur(r.wait)} wait at PU</span>`);
  if (p && !p.ok) flags.push(`<span class="flag">Can’t make PU</span>`); else if (p && !p.onTime) flags.push(`<span class="flag warn">Tight</span>`);
  if (f && f.backtrack) flags.push(`<span class="flag">Doubles back</span>`);
  if (B && B.cs < FACTOR_MIN_CS) flags.push(`<span class="flag warn">Low credit</span>`);
  if (r.be && r.allIn * share < r.be) flags.push(`<span class="flag">Below break-even</span>`);
  if (f && f.reload === 'weak') flags.push(`<span class="flag warn">Weak reload</span>`);
  return `<button class="lbrow ${r.locked ? 'locked' : ''}" data-act="lbopen" data-l="${L.id}">
    <span class="dho"><b>${dh}</b><small>DH-O</small></span>
    <span class="c-route">${esc(shortCity(L.o))} <span class="arr">→</span> ${esc(shortCity(L.d))}</span>
    <span class="c-pu">${L.dropHook ? fmtAt(L.ps, L.o) : L.sched === 'fcfs' ? 'FCFS ' + fmtAt(L.ps, L.o) : 'Appt ' + fmtAt(L.ps, L.o)} <span class="muted">· ${L.dropHook ? 'Drop & hook' : 'Live'}${L.ph && !L.ph.h24 && !L.dropHook ? ' · days' : ''}</span>${r.wait <= 60 && r.dh <= 100 ? ' <span class="flag ok">Ready now</span>' : ''}</span>
    <span class="c-eq">${TYPES[L.type]} · ${isPartial(L.type) ? 'Partial' : 'Full'} · ${(L.lbs / 1000).toFixed(0)}k lbs · ${L.miles.toLocaleString()} mi</span>
    <span class="c-br">${B ? `${esc(B.name)} · CS ${B.cs} · ${B.dtp}d pay` : `<b>Contract</b> · ${esc((contractOf(L) || {}).shipper || 'shipper')}`} · ${ago2((G.t - (L.posted || G.t)) / MIN)} ago</span>
    ${flags.length ? `<span class="c-flags">${flags.join('')}</span>` : ''}
    <span class="lrate"><b>${fm(L.rate * share)}</b><span>$${(r.rpm * share).toFixed(2)}/mi</span><small class="${r.vsLane >= 0 ? 'oktext' : 'badtext'}">${r.vsLane >= 0 ? '▲' : '▼'}${Math.abs(Math.round(r.vsLane * 100))}% vs lane</small><small>${dh ? `all-in $${(r.allIn * share).toFixed(2)}` : ''}</small>${p && p.ok ? `<small class="${p.net > 0 ? 'oktext' : 'badtext'}">${fm(p.net)} profit</small>` : ''}</span>
  </button>`;
}
function loadBoard(opts = {}) {
  lbDefaults();
  const lb = ui.lb; if (opts.truckId != null) lb.truckId = opts.truckId;
  const t = lbTruck(), { res, origin, eq } = lbSearch(t);
  const avail = G.trucks.filter(x => canDispatch(x) && canHaul(x));
  const destLabel = lb.dest === 'any' ? 'Anywhere' : lb.dest === 'home' ? 'Toward home' : lb.dest;
  const chip = (k, v, label, cur) => `<button class="${cur ? 'on' : ''}" data-act="lbset" data-k="${k}" data-v="${v}">${label}</button>`;
  const nat = k => (CARGO[k].rpm * G.market.idx).toFixed(2);
  let out = opts.embedded ? '' : `<div class="lbhead"><h3>Load board</h3><span class="muted small">Spot avg: van $${nat('van')} · reefer $${nat('reefer')} · flatbed $${nat('flat')} · diesel $${G.market.diesel.toFixed(2)}</span></div>`;
  out += `<div class="lbsearch">
    <button class="lbsum" data-act="lbtoggle" aria-expanded="${lb.open}">
      <span><b>${t ? esc(t.name) + ' · ' : ''}${esc(shortCity(origin))}</b> · DH-O ${lb.dh} · ${esc(destLabel)}${lb.day !== 'any' ? ' · ' + ({ now: 'Ready now', today: 'Today' }[lb.day] || 'Tomorrow+') : ''}<br><span class="muted small">${t ? `${esc(rigLabel(t))} · ${fmtDur(hosDriveLeft(t.hos))} drive left · break-even ~$${breakEven(t, origin).toFixed(2)}/mi${driverOf(t) && driverOf(t).isYou ? ' before your own pay' : ''}` : eq.length === 1 ? TYPES[eq[0]] : 'All equipment'}</span></span>
      <span class="lbedit">${lb.open ? 'Done' : 'Filters'}</span>
    </button>
    ${lb.open ? `<div class="lbfilters">
      ${opts.embedded ? '' : `<label>Truck</label><div class="seg wrap">${avail.map(x => chip('truckId', x.id, `${esc(x.name)} · ${esc(shortCity(x.at))}`, t && t.id === x.id)).join('')}${chip('truckId', -1, 'Just browsing', !t)}</div>`}
      ${!t ? `<label>Origin</label><select id="lb-origin">${D.cities.slice().sort((a, b) => D.nodes[a].c.label.localeCompare(D.nodes[b].c.label)).map(c => `<option value="${c}" ${c === origin ? 'selected' : ''}>${esc(D.nodes[c].c.label)}</option>`).join('')}</select>
      <label>Equipment</label><div class="seg wrap">${chip('eq', '', 'All', !lb.eq)}${Object.keys(CARGO).map(k => chip('eq', k, TYPES[k], lb.eq === k)).join('')}</div>` : ''}
      <label>Deadhead to pickup (DH-O)</label><div class="seg">${LB_DH.map(d => chip('dh', d, d + ' mi', lb.dh === d)).join('')}</div>
      <label>Destination</label><div class="seg wrap">${chip('dest', 'any', 'Anywhere', lb.dest === 'any')}${chip('dest', 'home', 'Toward home', lb.dest === 'home')}${Object.keys(REGIONS).map(r => chip('dest', r, r, lb.dest === r)).join('')}</div>
      <label>Pickup</label><div class="seg wrap">${chip('day', 'now', 'Ready now', lb.day === 'now')}${chip('day', 'any', 'Any day', lb.day === 'any')}${chip('day', 'today', 'Today', lb.day === 'today')}${chip('day', 'tomorrow', 'Tomorrow', lb.day === 'tomorrow')}</div>
    </div>` : ''}
    <div class="lbsort"><span class="muted small">${res.length} load${res.length === 1 ? '' : 's'}</span><div class="seg">${LB_SORT.map(([k, l]) => chip('sort', k, l, lb.sort === k)).join('')}</div></div>
  </div>`;
  if (!avail.length && !opts.embedded) out += `<p class="ls">No trucks are available right now — you're browsing. ${G.trucks.length ? 'Trucks show up here when they’re empty with a driver.' : ''}</p>`;
  out += res.length ? `<div class="lblist"><div class="lbcols" aria-hidden="true"><span>DH-O</span><span>Lane · broker</span><span>Pickup</span><span>Equipment · miles</span><span>Rate</span></div>${res.slice(0, 60).map(r => lbRow(r, t)).join('')}</div>` : `<p class="muted">No loads match. Widen DH-O, set destination to Anywhere, or wait — new loads post every hour.</p>`;
  if (G.authority === 'own' && mcAgeDays() < NEW_MC_DAYS && res.some(r => r.locked)) out += `<p class="ls warntext">Grayed loads are from brokers that won’t load an MC under ${NEW_MC_DAYS} days. Yours is ${Math.floor(mcAgeDays())} days old.</p>`;
  return out;
}
function loadDetail(L) {
  const B = L.broker && BROKERS[L.broker], share = G.authority === 'own' ? 1 : G.carrierCut;
  const trucks = G.trucks.filter(t => canDispatch(t) && canHaul(t) && trailerOk(t, L)).map(t => [t, plan(t, L)]).map(([t, p]) => [t, p, tripFacts(t, L, p)]).sort((a, b) => a[1].dh - b[1].dh);
  const K = contractOf(L);
  const terms = G.authority !== 'own' ? 'Paid by Lone Star on your weekly settlement.' : B ? (G.settings.quickPay && B.cs >= FACTOR_MIN_CS ? `Your factor buys this invoice: paid next day, 3% fee.` : `${B.cs < FACTOR_MIN_CS ? 'Factoring declined — credit too low. ' : ''}Pays in about ${B.dtp} days${B.cs < 80 ? ', often late' : ''}.`) : (G.settings.quickPay ? 'Shipper invoice factored: paid next day, 3% fee.' : `Shipper pays net ${CONTRACT_TERMS_DAYS}.`);
  modal(`<h2>${esc(shortCity(L.o))} → ${esc(shortCity(L.d))}</h2>
  <div class="vkpis sheetk"><div><label>Rate</label><b>${fm(L.rate * share)}</b></div><div><label>Rate/mi</label><b>$${(L.rate * share / L.miles).toFixed(2)}</b></div><div><label>Miles</label><b>${L.miles.toLocaleString()}</b></div><div><label>Weight</label><b>${(L.lbs / 1000).toFixed(0)}k lbs</b></div></div>
  <table class="pl kv"><tbody>
    <tr><td>Equipment</td><td>${TYPES[L.type]} · ${isPartial(L.type) ? 'Partial' : 'Full'}</td></tr>
    <tr><td>Commodity</td><td>${esc(L.com)}</td></tr>
    <tr><td>Pickup</td><td>${puTxt(L)} · ${L.dropHook ? 'drop & hook' : 'live load'}<br><span class="muted">Shipper ${L.dropHook ? 'yard gate open 24 hrs' : hrsTxt(L.ph)}</span></td></tr>
    <tr><td>Delivery</td><td>by ${fmtAt(L.due, L.d)} · ${L.dropHook ? 'drop' : 'live unload'}<br><span class="muted">Receiver ${hrsTxt(L.rh)}</span></td></tr>
    ${B ? `<tr><td>Broker</td><td>${esc(B.name)} · credit ${B.cs} · ${B.dtp} days to pay · ${B.detention ? 'pays detention' : 'no detention pay'}${B.newMc ? '' : ' · MC 90+ days only'}</td></tr>` : `<tr><td>Customer</td><td>${esc(K ? K.shipper : 'Direct shipper')} · direct shipper, no broker</td></tr>
    <tr><td>Contract</td><td>${K ? `Dedicated lane: ${K.perWk} loads a week ${esc(shortCity(K.o))} → ${esc(shortCity(K.d))} at ${fm(K.rate)} a load, ${K.weeks} week${K.weeks === 1 ? '' : 's'} left. Tendered to you directly, not posted on the board. A missed load costs ${fm(750)}; miss 3 and they pull the lane.` : 'Contract freight'}</td></tr>`}
    <tr><td>Payment</td><td>${terms}</td></tr>
    ${K ? '' : `<tr><td>Lane average</td><td>$${laneRpm(L).toFixed(2)}/mi · this load is ${L.rate / (laneRpm(L) * L.miles) >= 1 ? '▲' : '▼'}${Math.abs(Math.round((L.rate / (laneRpm(L) * L.miles) - 1) * 100))}%</td></tr>
    <tr><td>Posted</td><td>${ago2((G.t - (L.posted || G.t)) / MIN)} ago</td></tr>`}
    ${K ? `<tr><td>Tendered</td><td>${ago2((G.t - (L.posted || G.t)) / MIN)} ago</td></tr>` : ''}
  </tbody></table>
  ${!brokerOk(L) ? `<p class="flagbox">${esc(B.name)} won’t load an MC under ${NEW_MC_DAYS} days old. Yours is ${Math.floor(mcAgeDays())} days.</p>` : ''}
  <h3>Your trucks that can take it</h3>
  ${!brokerOk(L) ? '' : trucks.length ? trucks.map(([t, p, f]) => `<div class="row"><div><b>${esc(t.name)}</b> <span class="muted">${esc(shortCity(t.at))}</span><div class="ls">DH-O ${p.dh} mi · ${p.ok ? `at PU ${fmtAt(p.arr, L.o)}` : 'can’t make the PU window'} · all-in $${f.allIn.toFixed(2)}/mi · ${p.ok ? fm(p.net) + ' profit' : ''}${f.backtrack ? ' · <span class="flag">doubles back</span>' : ''}</div></div>${p.ok ? `<button class="btn sm ${t.id === ui.lb.truckId ? 'primary' : ''}" data-act="book" data-t="${t.id}" data-l="${L.id}">Review</button>` : ''}</div>`).join('') : '<p class="muted">None of your available trucks can haul this.</p>'}
  <div class="actions end"><button class="btn ghost" data-act="closemodal">Close</button></div>`);
}
