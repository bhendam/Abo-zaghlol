// اقتراح رحلة السواق من التطليع. محسوب من السجل كل مرة، ومابيحرّكش أي رصيد قبل التأكيد.
const keyOf = r => [r.date, r.driverId, r.farmId].join('|');

export function defaultRoute(state, business) {
  for (const e of state.idx.entities.values()) if (e.kind === 'route' && e.business === business && e.isDefault && !e.deleted && !e.archived) return e;
}

// واحد لكل سواق ومزرعة ويوم، مش لكل بيعة: نفس العربية بتوزّع على كذا مبيع
export function tripSuggestions(state, { driverId, farmId } = {}) {
  const settled = new Set(), out = new Map(), route = defaultRoute(state, 'fish');
  for (const r of state.live) if ((r.type === 'trip' && r.farmId) || r.type === 'trip_dismiss') settled.add(keyOf(r));
  for (const r of state.live) {
    if (r.type !== 'sale' || !r.driverId || settled.has(keyOf(r))) continue;
    if ((driverId && r.driverId !== driverId) || (farmId && r.farmId !== farmId)) continue;
    const s = out.get(keyOf(r)) || {
      date: r.date, driverId: r.driverId, farmId: r.farmId, sales: [], boxes: 0,
      routeId: route?.entityId, supplierFare: route?.fare, farmFare: route?.farmFare ?? route?.fare,
    };
    s.sales.push(r.id); s.boxes += r.boxes;
    out.set(keyOf(r), s);
  }
  return [...out.values()];
}

// رحلات اتأكدت من اقتراح، وبعدها البيعة اتلغت أو سواقها أو مزرعتها أو يومها اتغيّر
export function tripWarnings(state) {
  const loads = new Set(state.live.filter(r => r.type === 'sale' && r.driverId).map(keyOf));
  return state.live.filter(r => r.type === 'trip' && r.suggested && !loads.has(keyOf(r)));
}
