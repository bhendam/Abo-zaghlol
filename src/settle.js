// اقتراح التصفية: العمولة ومجموع المصاريف، ومعاهم اتحسبوا إزاي. المستخدم يعدّلهم قبل الحفظ.
import { commissionOf, farmCharge } from './money.js';

const RATIO = { num: 4, den: 96 };
// نسبة المزرعة من بياناتها، وإلا آخر تصفية ليها، وإلا ٤ على ٩٦
function ratioOf(state, farmId) {
  const farm = state.idx.entities.get(farmId);
  if (farm?.num && farm.den) return farm;
  const last = state.settlements.findLast(s => s.farmId === farmId);
  return last ? state.idx.recs.get(last.id) : RATIO;
}

export function settleSuggestion(state, { farmId, date, num, den }) {
  const c = state.cycles.get(farmId), r = num && den ? { num, den } : ratioOf(state, farmId);
  const costs = c.costs.filter(x => !date || x.date <= date);
  const sum = type => costs.reduce((t, x) => x.type === type ? t + farmCharge(x) : t, 0);
  const g = { sales: c.sales.length, total: c.total, num: r.num, den: r.den, costs, ice: sum('ice'), trips: sum('trip'), expenses: sum('expense'), cuts: 0 - sum('expense_cut') };
  g.exactCommission = Math.round(g.total * g.num / g.den); // قبل التقريب لأقرب ٥٠
  g.commission = commissionOf(g.total, g.num, g.den);
  g.costTotal = g.ice + g.trips + g.expenses - g.cuts;
  g.net = g.total - g.commission - g.costTotal;
  return g;
}
