// اقتراح رحلة السواق من التطليع أو التلج. محسوب من السجل كل مرة، ومابيحرّكش أي رصيد قبل التأكيد.
import { rootOf } from './rules.js';

const keyOf = r => [r.date, r.driverId, r.farmId].join('|');

export function defaultRoute(state, business) {
  for (const e of state.idx.entities.values()) if (e.kind === 'route' && e.business === business && e.isDefault && !e.deleted && !e.archived) return e;
}

// زيارات السواق للمزرعة: بيعات وتلج نفس اليوم والمزرعة والسواق زيارة واحدة، فالسواق مايتحسبلوش رحلتين
// حتى لو البيع اتوزّع على كذا مبيع
function visits(state, { clientId, farmId, driverId, from, to } = {}) {
  const trips = new Map(), out = new Map(), dismissed = new Map(), seq = r => state.idx.order.get(rootOf(r));
  for (const r of state.live) {
    if (r.type === 'trip' && r.farmId) trips.set(keyOf(r), 'confirmed');
    else if (r.type === 'trip_dismiss') dismissed.set(keyOf(r), Math.max(seq(r), dismissed.get(keyOf(r)) ?? 0));
  }
  for (const r of state.live) {
    if (r.type !== 'sale' && !(r.type === 'ice' && r.driverId)) continue;
    const owner = state.idx.entities.get(r.farmId).clientId;
    if ((clientId && owner !== clientId) || (farmId && r.farmId !== farmId) || (driverId && r.driverId !== driverId)) continue;
    if ((from && r.date < from) || (to && r.date > to)) continue;
    const k = keyOf(r);
    const l = out.get(k) || { date: r.date, clientId: owner, farmId: r.farmId, driverId: r.driverId, sales: [], ice: [], boxes: 0, amount: 0, drafts: 0, firstSale: Infinity, trip: r.driverId ? trips.get(k) || 'pending' : 'none' };
    if (r.type === 'ice') l.ice.push(r.id);
    else {
      l.sales.push(r.id); l.boxes += r.boxes; l.amount += r.amount;
      if (!r.amount) l.drafts++;
      l.firstSale = Math.min(l.firstSale, seq(r));
    }
    out.set(k, l);
  }
  // «مافيش رحلة» على تلج لوحده ماتلغيش تطليع اتسجّل بعدها
  return [...out].map(([k, { firstSale, ...l }]) => {
    const at = dismissed.get(k);
    const no = l.trip === 'pending' && at !== undefined && (!l.sales.length || firstSale < at);
    return no ? { ...l, trip: 'dismissed' } : l;
  });
}

// مرات التطليع: الزيارات اللي فيها بيع
export const loads = (state, filter) => visits(state, filter).filter(v => v.sales.length);

// الزيارات اللي رحلتها لسه مستنية تأكيد، ومعاها النوع الافتراضي وسعره
export function tripSuggestions(state, filter) {
  const route = defaultRoute(state, 'fish');
  return visits(state, filter).filter(l => l.trip === 'pending')
    .map(({ trip, ...l }) => ({ ...l, routeId: route?.entityId, supplierFare: route?.fare, farmFare: route?.farmFare ?? route?.fare }));
}

// رحلات اتأكدت من اقتراح، وبعدها البيعة أو التلج اتلغى أو سواقه أو مزرعته أو يومه اتغيّر
export function tripWarnings(state) {
  const active = new Set(state.live.filter(r => (r.type === 'sale' || r.type === 'ice') && r.driverId).map(keyOf));
  return state.live.filter(r => r.type === 'trip' && r.suggested && !active.has(keyOf(r)));
}
