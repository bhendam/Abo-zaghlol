// اقتراح رحلة السواق من التطليع. محسوب من السجل كل مرة، ومابيحرّكش أي رصيد قبل التأكيد.
const keyOf = r => [r.date, r.driverId, r.farmId].join('|');

export function defaultRoute(state, business) {
  for (const e of state.idx.entities.values()) if (e.kind === 'route' && e.business === business && e.isDefault && !e.deleted && !e.archived) return e;
}

// مرات التطليع: بيعات نفس اليوم ونفس المزرعة ونفس السواق تطليعة واحدة، حتى لو اتوزّعت على كذا مبيع
export function loads(state, { clientId, farmId, driverId, from, to } = {}) {
  const trips = new Map(), out = new Map();
  for (const r of state.live) {
    if (r.type === 'trip' && r.farmId) trips.set(keyOf(r), 'confirmed');
    else if (r.type === 'trip_dismiss' && !trips.has(keyOf(r))) trips.set(keyOf(r), 'dismissed');
  }
  for (const r of state.live) {
    if (r.type !== 'sale') continue;
    const owner = state.idx.entities.get(r.farmId).clientId;
    const k = keyOf(r);
    const l = out.get(k) || { date: r.date, clientId: owner, farmId: r.farmId, driverId: r.driverId, sales: [], ice: [], iceQty: 0, boxes: 0, amount: 0, drafts: 0, trip: r.driverId ? trips.get(k) || 'pending' : 'none' };
    l.sales.push(r.id); l.boxes += r.boxes; l.amount += r.amount;
    if (!r.amount) l.drafts++;
    out.set(k, l);
  }
  // التلج جوه تطليعة نفس المزرعة واليوم: مع سواقه لو ليه تطليعة، وإلا مع أول واحدة
  for (const r of state.live) {
    if (r.type !== 'ice') continue;
    const l = out.get(keyOf(r)) || [...out.values()].find(v => v.farmId === r.farmId && v.date === r.date);
    if (l) { l.ice.push(r.id); l.iceQty += r.qty; }
  }
  return [...out.values()].filter(l => (!clientId || l.clientId === clientId) && (!farmId || l.farmId === farmId)
    && (!driverId || l.driverId === driverId) && (!from || l.date >= from) && (!to || l.date <= to));
}

// التطليعات اللي رحلتها لسه مستنية تأكيد، ومعاها النوع الافتراضي وسعره
export function tripSuggestions(state, filter) {
  const route = defaultRoute(state, 'fish');
  return loads(state, filter).filter(l => l.trip === 'pending')
    .map(({ trip, ...l }) => ({ ...l, routeId: route?.entityId, supplierFare: route?.fare, farmFare: route?.farmFare ?? route?.fare }));
}

// رحلات اتأكدت من اقتراح، وبعدها البيعة اتلغت أو سواقها أو مزرعتها أو يومها اتغيّر
export function tripWarnings(state) {
  const loads = new Set(state.live.filter(r => r.type === 'sale' && r.driverId).map(keyOf));
  return state.live.filter(r => r.type === 'trip' && r.suggested && !loads.has(keyOf(r)));
}
