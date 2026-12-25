// دورات المزارع للعرض: مين شغّال دلوقتي، ودورات المزرعة القديمة.

/* المزارع اللي دورتها مفتوحة بس، وهي دي اللي تظهر في اقتراحات التطليع.
   الأحدث تطليعاً الأول، وبعدها اللي لسه ماطلّعتش بالأحدث فتحاً */
export function activeFarms(state) {
  const rows = [];
  for (const [farmId, c] of state.cycles) {
    if (!c.open) continue;
    const farm = state.idx.entities.get(farmId);
    rows.push({
      farmId, farmName: farm.name, clientId: farm.clientId, clientName: state.idx.entities.get(farm.clientId).name,
      start: c.open.date, lastLoad: c.sales.at(-1)?.date ?? null, sales: c.sales.length, drafts: c.drafts.length, total: c.total,
    });
  }
  const key = r => (r.lastLoad ? '1' + r.lastLoad : '0' + r.start);
  return rows.sort((a, b) => key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0);
}

// الأحدث الأول. end فاضي = لسه مفتوحة
export function cycleHistory(state, farmId) {
  const rows = state.settlements.filter(s => s.farmId === farmId).map(s => ({ start: s.start, end: s.date, settlementId: s.id, total: s.totalNow, net: s.net }));
  const c = state.cycles.get(farmId);
  if (c?.open) rows.push({ start: c.open.date, end: null, settlementId: null, total: c.total, net: null });
  return rows.reverse();
}
