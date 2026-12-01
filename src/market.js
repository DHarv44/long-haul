// ===== Market tab: dealer trucks, businesses for sale, equipment sales =====
function bizIcons(b, max = 8) { return b.trucks.slice(0, max).map(l => rigIcon(l.kind, VEHICLES[l.kind].builtIn ? null : l.trailer, 'ico sm')).join('') + (b.trucks.length > max ? `<span class="muted small">+${b.trucks.length - max}</span>` : ''); }
function bizCard(b) {
  const R = BIZ_REASONS[b.reason], P = BIZ_PROFILES[b.profile], from = Math.min(...b.trucks.map(l => l.sale), ...b.spare.map(s => s.sale));
  return `<button class="bcard" data-act="selbiz" data-x="${b.id}">
    <span class="bh"><b>${esc(b.name)}</b><span class="rtag ${b.reason}">${esc(R.label)}</span></span>
    <span class="ls">${esc(P.name)} · ${esc(cityLabel(b.city))} · ends in ${fmtDur((b.exp - G.t) / MIN)}</span>
    <span class="bicons">${bizIcons(b)}</span>
    <span class="bstats"><span><small>Trucks</small>${b.trucks.length}</span>${R.whole ? `<span><small>Drivers</small>${b.drivers.length}</span><span><small>Contracts</small>${b.contracts.length}</span>` : `<span><small>Spare trailers</small>${b.spare.length}</span>`}<span><small>${R.whole ? 'Asking' : 'From'}</small>${fm(R.whole ? b.price : from)}</span></span>
  </button>`;
}
function marketView() {
  const biz = G.biz || [], whole = biz.filter(b => BIZ_REASONS[b.reason].whole), sales = biz.filter(b => !BIZ_REASONS[b.reason].whole);
  const at = G.terminals.includes(ui.marketAt) ? ui.marketAt : G.hq;
  return `<h3>Businesses for sale <small>whole companies — trucks, drivers, terminal, customers and authority. Estate sales also sell piece by piece.</small></h3>
  ${whole.length ? `<div class="bgrid">${whole.map(bizCard).join('')}</div>` : '<p class="muted">Nobody is selling right now. New listings show up on Mondays.</p>'}
  <h3>Equipment sales <small>liquidations and downsizing — buy rigs and trailers one at a time</small></h3>
  ${sales.length ? `<div class="bgrid">${sales.map(bizCard).join('')}</div>` : '<p class="muted">No equipment sales right now.</p>'}
  <div class="dealerhead"><h3>Dealer lot</h3>${G.terminals.length > 1 ? `<label class="inline">Deliver to <select id="mkt-at">${G.terminals.map(n => `<option value="${n}" ${n === at ? 'selected' : ''}>${esc(cityLabel(n))}</option>`).join('')}</select></label>` : ''}</div>
  ${marketBlock(at).replace(/^<h3>.*?<\/h3>/, '')}`;
}
function bizView(b) {
  if (!b) return `<p class="muted">That listing is gone.</p><button class="btn" data-act="back">‹ Market</button>`;
  const R = BIZ_REASONS[b.reason], P = BIZ_PROFILES[b.profile], own = G.terminals.includes(b.city);
  const down = Math.round(b.price * 0.2), weekly = b.contracts.reduce((s, c) => s + c.perWk * c.rate, 0);
  const fit = k => G.trucks.filter(t => !t.job && vehOf(t).trailers.includes(k) && (!t.trailer || !t.trailerOwned));
  let out = `<div class="vnav"><button class="back" data-act="back">‹ Market</button></div>
  <section class="bhero"><div><div class="bh"><h1>${esc(b.name)}</h1><span class="rtag ${b.reason}">${esc(R.label)}</span></div>
    <p class="muted">${esc(P.name)} · ${esc(cityLabel(b.city))} · listing ends ${fmtAt(b.exp)}</p><p>${esc(R.blurb)}</p>
    <div class="bicons big">${bizIcons(b, 12)}</div></div>
    ${R.whole ? `<div class="buybox"><label>Asking price</label><div class="big">${fm(b.price)}</div>
      <div class="ls">Equipment ${fm(b.equip)} + goodwill ${fm(b.goodwill)}${b.debt ? ` − debt you take on ${fm(b.debt)}` : ''}${R.mult !== 1 ? ` · seller ${R.mult < 1 ? 'motivated' : 'firm'}` : ''}</div>
      <div class="actions"><button class="btn primary" data-act="buybiz" data-x="${b.id}" data-f="0">Buy for ${fm(b.price)}</button><button class="btn" data-act="buybiz" data-x="${b.id}" data-f="1">Finance · ${fm(down)} down</button></div>
      <div class="ls">Financing: 20% down, the rest at 10.5% over 7 years${b.debt ? `, plus ${fm(b.debt)} of the seller's debt at 9%` : ''}.</div></div>` : ''}
  </section>`;
  if (R.whole) out += `<div class="vkpis"><div><label>Trucks</label><b>${b.trucks.length}</b></div><div><label>Drivers</label><b>${b.drivers.length}</b></div><div><label>Contract revenue / wk</label><b>${fm(weekly)}</b></div><div><label>Terminal</label><b>${own ? 'Already yours' : 'Included'}</b><span class="muted small">${esc(cityLabel(b.city))}</span></div></div>
    <div class="card"><b>What changes when you buy it</b><ul class="help">
      <li>${b.trucks.length} trucks join your fleet in ${esc(cityLabel(b.city))}, with their drivers, on auto-dispatch.</li>
      ${own ? '' : `<li>You get a terminal in ${esc(cityLabel(b.city))} (${fm(750)}/wk rent).</li>`}
      ${G.authority !== 'own' ? `<li><b>You take over their operating authority</b> — full rates and your own insurance from day one. Carrier trailers on your current trucks go back.</li>` : ''}
      ${b.contracts.length ? `<li>${b.contracts.length} shipper contract${b.contracts.length === 1 ? ' carries' : 's carry'} over.</li>` : ''}
      ${b.debt ? `<li>You take on ${fm(b.debt)} of their debt.</li>` : ''}</ul></div>`;
  out += `<h3>Equipment</h3>` + b.trucks.map(l => `<div class="row"><div class="arow">${rigIcon(l.kind, VEHICLES[l.kind].builtIn ? null : l.trailer, 'ico')}<div><b>${l.year} ${esc(l.make)} ${esc(VEHICLES[l.kind].name.toLowerCase())}</b>${l.trailer ? ` <span class="muted">+ ${esc(TRAILERS[l.trailer].name.toLowerCase())}</span>` : ''}<div class="ls">${l.miles.toLocaleString()} mi · ${Math.round(l.cond * 100)}% · ${l.mpg} mpg · worth ${fm(l.value)}${VEHICLES[l.kind].cdl ? ' · CDL-A' : ''}</div></div></div>${R.assets ? `<button class="btn sm" data-act="buyasset" data-x="${b.id}" data-a="${l.id}">Buy · ${fm(l.sale)}</button>` : ''}</div>`).join('');
  if (b.spare.length) out += `<h3>Spare trailers</h3>` + b.spare.map(s => { const tr = fit(s.k); return `<div class="row"><div class="arow">${rigIcon(Object.keys(VEHICLES).reverse().find(v => VEHICLES[v].trailers.includes(s.k)), s.k, 'ico')}<div><b>Used ${esc(TRAILERS[s.k].name.toLowerCase())}</b><div class="ls">${fm(s.sale)} · new ${fm(TRAILERS[s.k].price)} · ${esc(TRAILERS[s.k].blurb)}</div></div></div><div class="stackbtn">${tr.length ? tr.slice(0, 3).map(t => `<button class="btn sm" data-act="buyasset" data-x="${b.id}" data-a="${s.id}" data-t="${t.id}">Buy for ${esc(t.name)}</button>`).join('') : '<span class="muted small">No idle truck can take it</span>'}</div></div>`; }).join('');
  if (R.whole && b.drivers.length) out += `<h3>Drivers</h3>` + b.drivers.map(d => `<div class="row"><div><b>${esc(d.name)}</b><div class="ls">${d.cdl ? '<span class="tag">CDL-A</span>' : 'no CDL'} · ${d.exp} yrs · safety ${d.safety} · ${Math.round(d.cpm * 100)}¢/mi · morale ${d.morale}</div></div></div>`).join('');
  if (R.whole && b.contracts.length) out += `<h3>Contracts</h3>` + b.contracts.map(c => `<div class="row"><div>${cargoIcon(c.type, 'ico xs')}<b>${esc(c.shipper || 'Shipper')}</b> · ${esc(cityLabel(c.o))} → ${esc(cityLabel(c.d))}<div class="ls">${c.perWk}/wk ${esc(TYPES[c.type])} · ${fm(c.rate)}/load · ${c.weeks} weeks left</div></div></div>`).join('');
  return out;
}
