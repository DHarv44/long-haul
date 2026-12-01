// ===== VERBS: things you can do with a truck =====
// Each verb: group (where it shows), label, when(t) or options(t) (one button per option), run(t, args) -> message.
// Optional: style ('ghost'), confirm(t) -> text for a second tap. Add an entry here and it appears on the truck page.
const dname = d => d.isYou ? 'You' : d.name.split(' ')[0];
function trailerNet(t, k) { const resale = t.trailerOwned && t.trailer && !TRAILERS[t.trailer].builtIn ? Math.round(TRAILERS[t.trailer].price * 0.55) : 0; return TRAILERS[k].price - resale; }
function sellValue(t) { const loan = G.loans.find(l => l.id === t.loanId), tr = t.trailerOwned && !TRAILERS[t.trailer || 'box'].builtIn && t.trailer ? Math.round(TRAILERS[t.trailer].price * 0.55) : 0; const gross = Math.round(truckValue(t.year, t.odo, t.cond, t.kind) * 0.9) + tr; return { gross, net: gross - (loan ? loan.bal : 0), loan }; }
const TRUCK_VERBS = {
  home: { group: 'driver', label: t => `Home time for ${dname(driverOf(t))}`, when: t => !t.job && driverOf(t) && !driverOf(t).isYou,
    run: t => { const d = driverOf(t); if (!sendTo(t, d.home, 'home')) return 'Can’t leave right now'; tlog(t, `${d.name} sent home to ${cityLabel(d.home)}`); return `${t.name} heading to ${cityLabel(d.home)} for home time`; } },
  reset: { group: 'driver', label: () => 'Take 34-hr restart', when: t => !t.job && driverOf(t) && driverOf(t).isYou,
    run: t => { t.job = { type: 'home', phase: 'drive' }; arrive(t); t.status = 'hometime'; return 'Taking a 34-hour restart'; } },
  raiseDriver: { group: 'driver', label: () => 'Raise +3¢/mi', when: t => driverOf(t) && !driverOf(t).isYou,
    run: t => { const d = driverOf(t); d.cpm = +(d.cpm + 0.03).toFixed(2); d.morale = Math.min(100, d.morale + 12); return `${d.name} now makes ${Math.round(d.cpm * 100)}¢/mi`; } },
  cdl: { group: 'driver', label: () => `CDL-A school · ${fm(CDL_COST)} · ${CDL_DAYS} days`, when: t => { const d = driverOf(t); return d && d.isYou && !d.cdl && !t.job; },
    run: t => startCDL(driverOf(t)) ? `CDL school starts — ${t.name} needs another driver for ${CDL_DAYS} days` : `Need ${fm(CDL_COST)} cash` },
  unassign: { group: 'driver', style: 'ghost', label: t => driverOf(t).isYou ? 'Step out of the truck' : 'Unseat driver', when: t => !t.job && driverOf(t),
    run: t => { const d = driverOf(t); d.truckId = null; t.driverId = null; t.auto = false; tlog(t, `${d.name} left the truck`); return `${d.name} is off ${t.name}`; } },
  shop: { group: 'equip', label: t => `Service · ${fm(serviceCost(t))}`, when: t => !t.job && !t.broken && t.cond < t.condCap - 0.01,
    run: t => sendTo(t, t.at, 'shop') ? `${t.name} is in the shop for 10 hours` : 'Can’t service right now' },
  trailer: { group: 'equip', options: t => { const owned = t.trailerOwned && t.trailer && !TRAILERS[t.trailer].builtIn; return !t.job && G.authority === 'own' && (!t.trailer || owned) || (!t.job && owned) ? buyableTrailers(t).filter(k => k !== t.trailer) : []; },
    label: (t, k) => `${t.trailer && !TRAILERS[t.trailer].builtIn && t.trailerOwned ? 'Trade for' : 'Buy'} ${TRAILERS[k].name.toLowerCase()} · ${fm(trailerNet(t, k))}`,
    run: (t, a) => { const k = a.k, net = trailerNet(t, k); if (G.cash < net) return `Need ${fm(net)} cash`; money('equipment', -net); tlog(t, `${t.trailer && t.trailerOwned ? 'Traded ' + TRAILERS[t.trailer].name.toLowerCase() + ' for' : 'Bought'} a ${TRAILERS[k].name.toLowerCase()} · ${fm(net)}`); t.trailer = k; t.trailerOwned = true; return `${t.name} now pulls a ${TRAILERS[k].name.toLowerCase()}`; } },
  swap: { group: 'equip', options: t => !t.job && !t.trailerOwned && G.authority !== 'own' ? buyableTrailers(t) : [], label: (t, k) => TRAILERS[k].name, selected: (t, k) => t.trailer === k, seg: true,
    run: (t, a) => { t.trailer = a.k; return `Carrier’s ${TRAILERS[a.k].name.toLowerCase()} assigned`; } },
  sell: { group: 'manage', style: 'ghost', label: t => `Sell ${t.name} · ${fm(sellValue(t).gross)}`, when: t => !t.job, confirm: t => `Tap again: ${fm(sellValue(t).net)} after loan payoff`,
    run: t => { const { gross, loan } = sellValue(t); G.cash += gross; if (loan) { G.cash -= loan.bal; G.loans = G.loans.filter(l => l !== loan); } const d = driverOf(t); if (d) d.truckId = null; G.trucks = G.trucks.filter(x => x !== t); alert(`Sold ${t.name}`, 'info'); return `Sold ${t.name}`; } }
};
function verbButtons(t, group) {
  let h = '';
  for (const [id, v] of Object.entries(TRUCK_VERBS)) {
    if (v.group !== group) continue;
    if (v.options) { const opts = v.options(t); if (!opts.length) continue; h += v.seg ? `<div class="seg">${opts.map(k => `<button class="${v.selected && v.selected(t, k) ? 'on' : ''}" data-act="${id}" data-t="${t.id}" data-k="${k}">${esc(v.label(t, k))}</button>`).join('')}</div>` : opts.map(k => `<button class="btn sm ${v.style || ''}" data-act="${id}" data-t="${t.id}" data-k="${k}">${esc(v.label(t, k))}</button>`).join(''); }
    else if (v.when(t)) h += `<button class="btn sm ${v.style || ''}" data-act="${id}" data-t="${t.id}">${esc(v.label(t))}</button>`;
  }
  return h ? `<div class="actions">${h}</div>` : '';
}
