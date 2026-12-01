// ===== LONG HAUL — CATALOG (the nouns) =====
// Add a vehicle, trailer or cargo type by adding one entry here. Everything else (market, load board,
// matching, insurance, icons, hero art, contracts) reads from these tables.
//
// Icon coordinates: viewBox height 28, ground at y=22.5, drawn facing left. `hitch` = x where a trailer starts.
// Art coordinates: 540x190 scene, wheel centers at y=148 (r=17). `hitch` = x where a trailer starts.

const REEFER_ST = new Set(['CA', 'FL', 'AZ', 'ID', 'WA', 'NE', 'IA', 'WI', 'MN']);
const FLAT_ST = new Set(['PA', 'AL', 'OH', 'IN', 'OR', 'WA', 'LA', 'GA', 'MS']);
const OIL_ST = new Set(['TX', 'OK', 'ND', 'NM', 'LA', 'WY', 'CO']);
const WIN = 'fill="var(--bg)" opacity=".85"';

const VEHICLES = {
  box: {
    name: 'Box truck', short: 'Box truck', cdl: false, price: 98000, life: 1100000, mpg: [9.5, 11], newMpg: 11.2,
    maint: 0.09, ins: 140, insLease: 40, speed: 62, usedAge: [2, 10], milesPerYr: [40000, 65000], trailers: ['box'], builtIn: 'box',
    blurb: '26-ft straight truck with a liftgate. No CDL needed. Local and regional freight up to 10,000 lbs.',
    icon: { w: 58, svg: `<path d="M1 22V15Q1 12 4 12H8L9.5 7H14V22Z"/><path d="M14.5 3h43v18h-43z"/><path d="M10 8h3v4h-3.8z" ${WIN}/>`, wheels: [6, 46, 51] },
    art: (p, ink, t) => ({
      svg: `<rect x="104" y="30" width="300" height="104" rx="4" fill="#f4f4f1" stroke="#c9c9c3"/>
        <text x="254" y="90" text-anchor="middle" font-size="${Math.min(24, 380 / Math.max(8, G.name.length))}" font-weight="800" fill="${p === '#f2f2ee' ? '#1d1f22' : p}" font-family="Overpass,system-ui,sans-serif">${esc(G.name.toUpperCase())}</text>
        <rect x="404" y="40" width="6" height="96" fill="#8a8f96"/><rect x="104" y="134" width="300" height="5" fill="#55595e"/>
        <path d="M14 134V106Q16 94 30 92L58 88V134Z" fill="${p}"/><path d="M56 134V78Q58 64 76 62H100V134Z" fill="${p}"/>
        <path d="M66 70H96V96H62Z" fill="#20313f" opacity=".85"/><rect x="8" y="122" width="12" height="13" rx="2" fill="#b8bcc0"/>
        <text x="80" y="124" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}" font-family="Overpass,system-ui,sans-serif">${esc(t.name)}</text>`,
      wheels: [44, 330, 362], hitch: null
    })
  },
  hotshot: {
    name: 'Hotshot pickup', short: 'Hotshot', cdl: false, price: 82000, life: 700000, mpg: [10, 12.5], newMpg: 12.6,
    maint: 0.08, ins: 170, insLease: 50, speed: 65, usedAge: [1, 7], milesPerYr: [45000, 80000], trailers: ['goose', 'wedge'], package: 'goose',
    blurb: 'One-ton dually pickup pulling a gooseneck flatbed or a car hauler. No CDL while combined weight stays under 26,001 lbs. Fast, expedited partial loads — oilfield, equipment, vehicles.',
    icon: { w: 27, svg: `<path d="M1 22V17Q1 15 3 15H7L10 10H17V16H26V22Z"/><path d="M10.8 11h5.2v4h-7.6z" ${WIN}/>`, wheels: [6, 21], hitch: 22 },
    art: (p, ink, t) => ({
      svg: `<path d="M12 134V108Q14 98 28 96L66 94V134Z" fill="${p}"/><path d="M64 134V76Q66 64 82 62H134V134Z" fill="${p}"/>
        <path d="M74 70L98 70V96H66Z" fill="#20313f" opacity=".85"/><rect x="102" y="70" width="28" height="26" fill="#20313f" opacity=".8"/>
        <path d="M134 134V104H212V134Z" fill="${p}"/><rect x="134" y="100" width="78" height="5" fill="#2b2d30"/>
        <rect x="6" y="122" width="12" height="13" rx="2" fill="#b8bcc0"/><rect x="18" y="134" width="196" height="6" fill="#2b2d30"/>
        <text x="100" y="124" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}" font-family="Overpass,system-ui,sans-serif">${esc(t.name)}</text>`,
      wheels: [52, 180], hitch: 176
    })
  },
  daycab: {
    name: 'Day cab tractor', short: 'Day cab', cdl: true, price: 138000, life: 1400000, mpg: [6.8, 7.6], newMpg: 7.9,
    maint: 0.12, ins: 260, insLease: 55, speed: 63, maxMiles: 500, usedAge: [3, 10], milesPerYr: [70000, 95000], trailers: ['van', 'reefer', 'flat', 'step'],
    blurb: 'Tractor without a sleeper. CDL-A. Pulls any semi trailer on regional runs up to 500 mi.',
    icon: { w: 18, svg: `<path d="M1 22V15Q1 12 4 12H8V6Q8 5 9 5H16V22Z"/><path d="M9.5 7h4.5v4H9.5z" ${WIN}/>`, wheels: [5, 13, 17], hitch: 13 },
    art: (p, ink, t) => ({ svg: tractorArt(p, ink, t, false), wheels: [46, 128, 158], hitch: 150 })
  },
  semi: {
    name: 'Sleeper tractor', short: 'Sleeper', cdl: true, price: 172000, life: 1600000, mpg: [6.0, 7.0], newMpg: 7.5,
    maint: 0.13, ins: 290, insLease: 60, speed: 63, usedAge: [3, 10], milesPerYr: [85000, 115000], trailers: ['van', 'reefer', 'flat', 'step'],
    blurb: 'Over-the-road tractor with a sleeper berth. CDL-A. Goes anywhere in the lower 48.',
    icon: { w: 24, svg: `<path d="M1 22V15Q1 12 4 12H9V6Q9 4 11 4H23V22Z"/><path d="M10 7h4v4h-4z" ${WIN}/>`, wheels: [6, 17, 21.5], hitch: 18 },
    art: (p, ink, t) => ({ svg: tractorArt(p, ink, t, true), wheels: [46, 128, 164], hitch: 168 })
  }
};
function tractorArt(p, ink, t, sleeper) {
  return `<rect x="18" y="128" width="${sleeper ? 170 : 150}" height="8" fill="#2b2d30"/>
    <path d="M58 132 V86 Q60 72 78 70 H96 V132 Z" fill="${p}"/><path d="M14 132 V104 Q16 92 30 90 L60 86 V132 Z" fill="${p}"/>
    ${sleeper ? `<rect x="96" y="40" width="64" height="92" rx="6" fill="${p}"/><rect x="100" y="56" width="18" height="22" rx="3" fill="#20313f" opacity=".7"/>` : `<rect x="96" y="58" width="34" height="74" rx="5" fill="${p}"/>`}
    <path d="M70 72 L94 72 L94 100 L64 100 Z" fill="#20313f" opacity=".85"/>
    <rect x="10" y="120" width="12" height="14" rx="2" fill="#b8bcc0"/><rect x="16" y="106" width="8" height="12" fill="#cfd3d6"/>
    <rect x="${sleeper ? 152 : 124}" y="${sleeper ? 18 : 34}" width="6" height="${sleeper ? 40 : 30}" rx="2" fill="#b8bcc0"/>
    <rect x="98" y="118" width="${sleeper ? 40 : 28}" height="13" rx="6" fill="#cfd3d6"/>
    <text x="80" y="122" text-anchor="middle" font-size="11" font-weight="800" fill="${ink}" font-family="Overpass,system-ui,sans-serif">${esc(t.name)}</text>
    ${curTrailer(t) ? '' : `<rect x="${sleeper ? 148 : 128}" y="122" width="28" height="6" rx="2" fill="#55595e"/>`}`;
}

// a.label = text on the side, a.color = text color, a.loaded = has cargo
const boxSide = (len, a) => `<rect x="0" y="40" width="${len}" height="92" rx="3" fill="#f4f4f1" stroke="#c9c9c3"/>
  ${Array.from({ length: Math.floor(len / 42) }, (_, i) => `<line x1="${32 + i * 42}" y1="42" x2="${32 + i * 42}" y2="130" stroke="#e2e2dc"/>`).join('')}
  <text x="${len / 2}" y="93" text-anchor="middle" font-size="${Math.min(22, 300 / Math.max(8, a.label.length) * 1.6)}" font-weight="800" fill="${a.color}" font-family="Overpass,system-ui,sans-serif">${esc(a.label)}</text>
  <rect x="0" y="132" width="${len}" height="6" fill="#6d7175"/><rect x="62" y="138" width="8" height="12" fill="#55595e"/>`;
const lumber = (x, w, y = 88) => `<rect x="${x}" y="${y}" width="${w}" height="36" fill="#b7895a" stroke="#8a6440"/><rect x="${x}" y="${y + 12}" width="${w}" height="2" fill="#8a6440"/><rect x="${x}" y="${y + 24}" width="${w}" height="2" fill="#8a6440"/><line x1="${x + w / 2}" y1="${y - 2}" x2="${x + w / 2}" y2="${y + 36}" stroke="#e0b100" stroke-width="2"/>`;
const car = (x, y, c) => `<path d="M${x} ${y + 22}V${y + 12}Q${x} ${y + 8} ${x + 8} ${y + 7}L${x + 20} ${y}H${x + 50}L${x + 62} ${y + 8}Q${x + 72} ${y + 9} ${x + 72} ${y + 14}V${y + 22}Z" fill="${c}"/><circle cx="${x + 15}" cy="${y + 22}" r="6" fill="#1b1c1e"/><circle cx="${x + 58}" cy="${y + 22}" r="6" fill="#1b1c1e"/><path d="M${x + 24} ${y + 4}H${x + 47}L${x + 54} ${y + 10}H${x + 20}Z" fill="#20313f" opacity=".7"/>`;

const TRAILERS = {
  box: { name: 'Box body', hauls: ['box'], price: 0, builtIn: true, blurb: 'Built onto the box truck.', icon: null, art: () => ({ svg: '', wheels: [] }) },
  van: {
    name: 'Dry van', hauls: ['van'], price: 28000, blurb: '53-ft enclosed trailer. The most common freight in the country.',
    icon: { w: 44, svg: `<path d="M0 3h44v16H0z"/><path d="M8 19h1.5v3H8z"/>`, wheels: [34, 39] },
    art: a => ({ svg: boxSide(318, a), wheels: [262, 298] })
  },
  reefer: {
    name: 'Reefer', hauls: ['reefer', 'van'], price: 52000, blurb: 'Refrigerated 53-ft van. Hauls cold freight, and dry freight when it has to.',
    icon: { w: 44, svg: `<path d="M0 3h44v16H0z"/><path d="M26 6v10M21.7 8.5l8.6 5M21.7 13.5l8.6-5" stroke="var(--bg)" stroke-width="1.6" fill="none"/><path d="M8 19h1.5v3H8z"/>`, wheels: [34, 39] },
    art: a => ({ svg: boxSide(318, a) + `<rect x="-12" y="52" width="14" height="44" rx="2" fill="#d6d8da" stroke="#a9adb1"/><line x1="-9" y1="60" x2="-1" y2="60" stroke="#8a8f96"/><line x1="-9" y1="68" x2="-1" y2="68" stroke="#8a8f96"/><rect x="0" y="124" width="318" height="5" fill="#7fb3d5"/>`, wheels: [262, 298] })
  },
  flat: {
    name: 'Flatbed', hauls: ['flat'], price: 32000, blurb: '48-ft open deck. Steel, lumber, building materials — strapped and tarped.',
    icon: { w: 44, svg: `<path d="M0 16h44v3H0z"/><path d="M8 19h1.5v3H8z"/>`, wheels: [34, 39] },
    art: a => ({ svg: `<rect x="0" y="124" width="318" height="10" fill="#4a4d52"/><rect x="0" y="134" width="318" height="4" fill="#2b2d30"/>${a.loaded ? lumber(22, 120) + lumber(162, 130) : ''}`, wheels: [262, 298] })
  },
  step: {
    name: 'Step deck', hauls: ['step', 'flat'], price: 38000, blurb: 'Drop deck for taller loads like machinery. Also takes flatbed freight.',
    icon: { w: 44, svg: `<path d="M0 12h11v3H0z"/><path d="M9.5 12h1.5v7H9.5z"/><path d="M9.5 16h34.5v3H9.5z"/>`, wheels: [34, 39] },
    art: a => ({
      svg: `<rect x="0" y="110" width="74" height="10" fill="#4a4d52"/><path d="M70 110h8v28h-8z" fill="#4a4d52"/><rect x="74" y="128" width="244" height="10" fill="#4a4d52"/>
      ${a.loaded ? `<g transform="translate(110 0)"><rect x="0" y="96" width="120" height="30" rx="4" fill="#e0a100"/><rect x="66" y="58" width="48" height="40" rx="4" fill="#e0a100"/><rect x="72" y="64" width="34" height="22" fill="#20313f" opacity=".7"/><path d="M60 70 L10 40 L-4 64" stroke="#e0a100" stroke-width="10" fill="none" stroke-linecap="round"/><rect x="-10" y="118" width="140" height="10" rx="5" fill="#2b2d30"/></g>` : ''}`, wheels: [262, 298]
    })
  },
  goose: {
    name: 'Gooseneck', hauls: ['hotshot'], price: 14000, blurb: '40-ft gooseneck flatbed for hotshot pickups.',
    icon: { w: 34, svg: `<path d="M-6 9h12v3h-12z"/><path d="M4 9h2.5v7H4z"/><path d="M4 16h30v3H4z"/>`, wheels: [24, 29] },
    art: a => ({ svg: `<rect x="-36" y="86" width="64" height="12" fill="#4a4d52"/><rect x="18" y="86" width="12" height="44" fill="#4a4d52"/><rect x="18" y="120" width="270" height="12" fill="#4a4d52"/>${a.loaded ? `<rect x="60" y="78" width="200" height="42" rx="3" fill="#8d9298"/><rect x="60" y="90" width="200" height="4" fill="#6d7175"/><rect x="60" y="104" width="200" height="4" fill="#6d7175"/><line x1="110" y1="76" x2="110" y2="120" stroke="#e0b100" stroke-width="2"/><line x1="210" y1="76" x2="210" y2="120" stroke="#e0b100" stroke-width="2"/>` : ''}`, wheels: [226, 262] })
  },
  wedge: {
    name: 'Car hauler', hauls: ['cars'], price: 18000, blurb: '3-car wedge trailer for hotshot pickups.',
    icon: { w: 38, svg: `<path d="M-6 9h12v3h-12z"/><path d="M4 9h2.5v7H4z"/><path d="M4 16L38 13v3L4 19z"/><path d="M8 13q0-3 3-3h6q2 0 3 3v1H8z"/><path d="M23 11q0-3 3-3h6q2 0 3 3v1H23z"/>`, wheels: [27, 32] },
    art: a => ({ svg: `<rect x="-36" y="86" width="64" height="12" fill="#4a4d52"/><rect x="18" y="86" width="12" height="44" fill="#4a4d52"/><path d="M18 120 L300 104 V114 L18 132Z" fill="#4a4d52"/>${a.loaded ? car(36, 92, '#3f7f95') + car(130, 84, '#b3261e') + car(214, 76, '#c9a227') : ''}`, wheels: [232, 268] })
  }
};

// Freight types. weight = share of the national load board; boost(city) scales it by origin.
// rpm = all-in spot rate (linehaul + fuel surcharge). Van/reefer/flatbed: DAT 7-day broker-to-carrier averages, late Nov 2026.
// Step deck, box truck, hotshot and auto carrier have no DAT index: estimates within published 2026 dispatch-industry ranges.
// Share of shippers/receivers that run the dock 24/7. Big DCs and cold storage often do; steel mills, lumber yards,
// plants, equipment dealers and auto auctions mostly ship day shift, Monday–Friday.
const DOCK_24H = { van: 0.5, reefer: 0.65, flat: 0.15, step: 0.15, box: 0.2, hotshot: 0.25, cars: 0.1 };
const CARGO = {
  van: { name: 'Van', dropHook: 0.35, rpm: 3.11, weight: 0.46, miles: [60, 2800], decay: 0.55, lbs: [18000, 44000], minPay: 350, dock: 90, lane: [180, 1300],
    items: ['Paper goods', 'Beverages', 'Retail freight', 'Auto parts', 'Electronics', 'Canned goods', 'Furniture', 'Appliances', 'Pet food', 'Packaging'] },
  reefer: { name: 'Reefer', dropHook: 0.25, rpm: 3.70, weight: 0.17, boost: c => REEFER_ST.has(c.s) ? 1.8 : 1, miles: [60, 2800], decay: 0.55, lbs: [18000, 44000], minPay: 350, dock: 120, lane: [180, 1300],
    items: ['Produce', 'Frozen foods', 'Dairy', 'Meat', 'Floral', 'Pharmaceuticals', 'Beer', 'Ice cream'] },
  flat: { name: 'Flatbed', rpm: 3.61, weight: 0.11, boost: c => FLAT_ST.has(c.s) ? 1.8 : 1, miles: [60, 2800], decay: 0.55, lbs: [18000, 46000], minPay: 350, dock: 120, lane: [180, 1300],
    items: ['Steel coils', 'Lumber', 'Pipe', 'Rebar', 'Shingles', 'Precast concrete', 'Wind tower parts'] },
  step: { name: 'Step deck', rpm: 3.85, weight: 0.04, boost: c => FLAT_ST.has(c.s) ? 1.8 : 1, miles: [60, 2800], decay: 0.55, lbs: [20000, 46000], minPay: 350, dock: 120, lane: [180, 1300],
    items: ['Excavator', 'Industrial transformer', 'Farm tractor', 'Boom lift', 'Packaging machine', 'Wheel loader'] },
  box: { name: 'Box truck', rpm: 2.40, weight: 0.18, boost: c => c.p > 1e6 ? 1.6 : 1, miles: [40, 700], decay: 0.75, lbs: [2000, 10000], minPay: 250, dock: 60, lane: [80, 600],
    items: ['Furniture delivery', 'Appliances', 'Parcel freight', 'Trade show booth', 'Medical supplies', 'Restaurant supplies', 'Expedited auto parts', 'Store resupply'] },
  hotshot: { name: 'Hotshot', rpm: 2.20, weight: 0.05, boost: c => OIL_ST.has(c.s) ? 2.5 : 1, miles: [80, 1300], decay: 0.7, lbs: [3000, 16000], minPay: 250, dock: 60, lane: [150, 900],
    items: ['Oilfield pipe', 'Frac pump parts', 'Ag implement', 'Skid steer', 'Generator', 'Pallets of tile', 'Wellhead valves', 'Mini excavator'] },
  cars: { name: 'Auto carrier', rpm: 2.40, weight: 0.025, boost: c => c.p > 2e6 ? 2 : 1, miles: [80, 1500], decay: 0.7, lbs: [9000, 14000], minPay: 250, dock: 75, lane: [150, 1000],
    items: ['3 auction sedans', 'Dealer trade (3)', '3 pickups', 'Repo vehicles', 'Classic car + 2 SUVs'] }
};
// Derived lookups — never edit these, edit the tables above.
const TYPES = Object.fromEntries(Object.entries(CARGO).map(([k, c]) => [k, c.name]));
const dockMin = type => (CARGO[type] || CARGO.van).dock;
const DROP_MIN = 30; // drop the empty, hook the preloaded trailer, paperwork
const dockFor = L => L.dropHook ? DROP_MIN : dockMin(L.type);           // at the shipper
const undockFor = L => L.dropHook ? DROP_MIN : Math.min(90, dockMin(L.type)); // at the receiver
const isTractor = t => SEMI_HAULS.some(k => vehOf(t).trailers.includes(k));
const SEMI_HAULS = ['van', 'reefer'];
const curTrailer = t => t.hooked || t.trailer; // hooked = shipper's trailer on a power-only run
const powerOnly = (t, L) => !t.trailer && !!L.dropHook && isTractor(t);
const canHaul = t => !!t.trailer || isTractor(t); // a bobtail tractor can still run power only
const vehOf = t => VEHICLES[t.kind || 'semi'];
const buyableTrailers = t => vehOf(t).trailers.filter(k => !TRAILERS[k].builtIn);
function trailerOk(t, L) { const tr = t.trailer && TRAILERS[t.trailer], v = vehOf(t); if (v.maxMiles && L.miles > v.maxMiles) return false; return tr ? tr.hauls.includes(L.type) : powerOnly(t, L); }
function canDrive(d, t) { return !!d && !d.training && (!vehOf(t).cdl || d.cdl); }
function rigLabel(t) { const v = vehOf(t); if (v.builtIn) return v.name; if (t.hooked) return `${v.short} + shipper’s ${TRAILERS[t.hooked].name.toLowerCase()}`; return `${v.short}${t.trailer ? ' + ' + TRAILERS[t.trailer].name.toLowerCase() : ' · bobtail'}`; }
function equipFor(type) { return Object.entries(TRAILERS).filter(([, tr]) => tr.hauls.includes(type)).map(([k]) => k); }
// Icons
function rigIcon(kind, trailer, cls = 'ico') {
  const v = VEHICLES[kind] || VEHICLES.semi, tr = trailer && TRAILERS[trailer], vi = v.icon, ti = tr && tr.icon;
  const hx = vi.hitch != null ? vi.hitch : vi.w, w = ti && vi.hitch != null ? hx + ti.w : vi.w;
  const wheel = x => `<circle cx="${x}" cy="22.5" r="3.3"/>`;
  return `<svg class="${cls}" viewBox="-4 0 ${w + 6} 27" width="${(w + 6) * 1.25}" height="34" aria-hidden="true" fill="currentColor">${vi.svg}${vi.wheels.map(wheel).join('')}${ti && vi.hitch != null ? `<g transform="translate(${hx} 0)">${ti.svg}${ti.wheels.map(wheel).join('')}</g>` : ''}</svg>`;
}
function cargoIcon(type, cls = 'ico') { // show the rig that hauls it
  const tk = equipFor(type)[0], vk = Object.keys(VEHICLES).reverse().find(k => VEHICLES[k].trailers.includes(tk));
  return rigIcon(vk, VEHICLES[vk].builtIn ? null : tk, cls);
}

// ===== Businesses for sale (nouns) =====
// reason: why it's for sale. whole = can buy the company; assets = can buy equipment piece by piece. mult scales the price.
const BIZ_REASONS = {
  retiring: { label: 'Owner retiring', mult: 0.95, whole: true, assets: false, blurb: 'The owner wants out and will hand over the keys, the drivers and the customers.' },
  growth: { label: 'Profitable outfit', mult: 1.15, whole: true, assets: false, blurb: 'Healthy books and steady customers. You pay a premium for the goodwill.' },
  estate: { label: 'Estate sale', mult: 0.82, whole: true, assets: true, blurb: 'The family is selling — the whole company, or piece by piece.' },
  downsizing: { label: 'Downsizing', mult: 0.88, whole: false, assets: true, blurb: 'Selling off equipment it no longer needs.' },
  bankrupt: { label: 'Bankruptcy liquidation', mult: 0.7, whole: false, assets: true, wear: 0.1, blurb: 'The bank is selling off the equipment. Cheap and worn, sold as-is.' }
};
// profile: what kind of company. fleet = [vehicle, trailer, weight]; spare = loose trailers in an asset sale; where(city) = how likely in that city.
const BIZ_PROFILES = {
  localBox: { name: 'Local box fleet', size: [2, 5], fleet: [['box', null, 1]], spare: [], contracts: [0, 2], where: c => c.p > 6e5 ? 2 : 0.5, words: ['Delivery', 'Express', 'Courier'] },
  hotshot: { name: 'Hotshot outfit', size: [2, 4], fleet: [['hotshot', 'goose', 3], ['hotshot', 'wedge', 1]], spare: ['goose', 'wedge'], contracts: [0, 1], where: c => OIL_ST.has(c.s) ? 3 : 0.4, words: ['Hotshot', 'Oilfield Services', 'Expediting'] },
  regional: { name: 'Regional carrier', size: [3, 6], fleet: [['daycab', 'van', 3], ['daycab', 'flat', 1], ['box', null, 1]], spare: ['van', 'flat'], contracts: [1, 2], where: () => 1, words: ['Transport', 'Freight Lines', 'Logistics'] },
  otr: { name: 'Over-the-road carrier', size: [4, 8], fleet: [['semi', 'van', 4], ['semi', 'reefer', 2], ['semi', 'flat', 1]], spare: ['van', 'reefer'], contracts: [1, 3], where: c => c.w, words: ['Freightways', 'Carriers', 'Trucking'] },
  reefer: { name: 'Reefer specialist', size: [3, 6], fleet: [['semi', 'reefer', 1]], spare: ['reefer'], contracts: [1, 2], where: c => REEFER_ST.has(c.s) ? 2.5 : 0.5, words: ['Cold Chain', 'Refrigerated', 'Produce Haulers'] },
  flatbed: { name: 'Flatbed shop', size: [3, 6], fleet: [['semi', 'flat', 2], ['semi', 'step', 1], ['daycab', 'flat', 1]], spare: ['flat', 'step'], contracts: [0, 2], where: c => FLAT_ST.has(c.s) ? 2.5 : 0.6, words: ['Steel Haulers', 'Flatbed', 'Heavy Haul'] }
};
const BIZ_NAMES = ['Hargrove', 'Delgado', 'Prairie', 'Riverside', 'Southern Cross', 'Kowalski', 'Big Bend', 'Twin Rivers', 'Cardinal', 'Mesa', 'Pecos', 'Bayou', 'Summit', 'Cornerstone', 'Granite', 'Sooner', 'Tri-State', 'Heartland', 'Okafor', 'Redbird', 'Caddo', 'Sandhill'];

// ===== Brokers (nouns) =====
// cs = credit score (0-100, like load-board credit ratings), dtp = average days to pay, newMc = will load an MC under 90 days,
// rate = how their posted rates compare to market, detention = pays detention. Names are fictional.
const BROKERS = {
  gulfline: { name: 'Gulfline Logistics', cs: 96, dtp: 24, newMc: false, rate: 0.98, detention: true },
  prairie: { name: 'Prairie Freight Brokerage', cs: 91, dtp: 30, newMc: true, rate: 1.0, detention: true },
  bluewater: { name: 'Bluewater Logistics', cs: 88, dtp: 33, newMc: true, rate: 1.02, detention: false },
  ironbridge: { name: 'Ironbridge Transport Solutions', cs: 94, dtp: 28, newMc: false, rate: 0.97, detention: true },
  summit: { name: 'Summit Freight Partners', cs: 84, dtp: 38, newMc: true, rate: 1.03, detention: false },
  northstar: { name: 'Northstar Brokerage', cs: 92, dtp: 21, newMc: false, rate: 0.96, detention: true },
  lakeshore: { name: 'Lakeshore Logistics', cs: 79, dtp: 45, newMc: true, rate: 1.06, detention: false },
  redline: { name: 'Redline Freight', cs: 66, dtp: 58, newMc: true, rate: 1.12, detention: false },
  pinnacle: { name: 'Pinnacle Load Services', cs: 89, dtp: 30, newMc: false, rate: 1.0, detention: true },
  copper: { name: 'Copper State Logistics', cs: 73, dtp: 41, newMc: true, rate: 1.07, detention: false }
};
const FACTOR_MIN_CS = 75; // factoring companies won't buy invoices from brokers below this
const REGIONS = { West: ['WA', 'OR', 'CA', 'NV', 'ID', 'MT', 'WY', 'UT', 'CO', 'AZ', 'NM'], Midwest: ['ND', 'SD', 'NE', 'KS', 'MN', 'IA', 'MO', 'WI', 'IL', 'IN', 'MI', 'OH'], 'South Central': ['TX', 'OK', 'AR', 'LA'], Southeast: ['MS', 'AL', 'GA', 'FL', 'SC', 'NC', 'TN', 'KY', 'VA', 'WV'], Northeast: ['PA', 'NY', 'NJ', 'CT', 'RI', 'MA', 'VT', 'NH', 'ME', 'MD', 'DE', 'DC'] };
const regionOf = st => Object.keys(REGIONS).find(r => REGIONS[r].includes(st)) || 'Other';
const isPartial = type => type === 'box' || type === 'hotshot';

// ===== Shippers (nouns): direct customers that sign contract (dedicated-lane) freight. Names are fictional. =====
const SHIPPER_A = ['Brazos', 'Lone Prairie', 'Gulf Coast', 'Red River', 'Cypress', 'Heartland', 'Trinity', 'Pecos', 'Great Plains', 'Bayou', 'Sabine', 'Cimarron'];
const SHIPPER_B = { van: ['Paper Co.', 'Beverage Distributors', 'Home Goods', 'Packaging'], reefer: ['Produce', 'Foods', 'Dairy Co-op', 'Meat Packers'], flat: ['Steel Supply', 'Lumber & Building', 'Pipe & Supply'], step: ['Equipment Rental', 'Machinery'], box: ['Appliance Distribution', 'Furniture Outlet', 'Restaurant Supply', 'Medical Supply'], hotshot: ['Oilfield Services', 'Ag Equipment'], cars: ['Auto Auction', 'Motors'] };
const CONTRACT_TERMS_DAYS = 30; // shippers typically pay net 30
const contractOf = L => L && L.contractId && G.contracts.find(c => c.id === L.contractId);
