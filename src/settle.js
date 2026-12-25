// اقتراح التصفية: العمولة ومجموع المصاريف، ومعاهم اتحسبوا إزاي. المستخدم يعدّلهم قبل الحفظ.
import { commissionOf, farmCharge } from './money.js';
import { iceMissing } from './trips.js';
import { statement } from './derive.js';
import { isStart } from './ref.js';
import { feedAtSettlement } from './feed.js';

// نسبة المزرعة من بياناتها، وإلا آخر تصفية ليها، وإلا العامة من الإعدادات (٤ على ٩٦)
function ratioOf(state, farmId) {
  const farm = state.idx.entities.get(farmId);
  if (farm?.num && farm.den) return farm;
  const last = state.settlements.findLast(s => s.farmId === farmId);
  return last ? state.idx.recs.get(last.id) : state.settings;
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
  const days = new Set(c.sales.map(s => s.date));
  g.iceMissing = iceMissing(state).filter(d => d.farmId === farmId && days.has(d.date) && (!date || d.date <= date)).map(d => d.date); // للعلم: مابتوقّفش التصفية
  const { previous, fresh, total } = feedAtSettlement(state, { farmId, date });
  g.feed = { previous, fresh, total }; // علف العميل، للعلم. مش داخل الصافي
  return Object.assign(g, leftAfter(state, farmId, date, c, g.net));
}

/* الباقي للعميل بعد التصفية بتفصيله: before من قبل الدورة + net الصافي − paid اللي اتدفع من أولها = left بالظبط.
   محسوب من حركات المزرعة لحد تاريخ التصفية. دفعة قبل فتح الدورة، أو لحد يوم آخر تصفية، تبقى من حساب اللي قبلها */
function leftAfter(state, farmId, date, cycle, net) {
  const rows = statement(state, farmId).filter(r => !date || r.date <= date || isStart(r));
  const mine = new Set([...cycle.sales, ...cycle.costs].map(r => r.id));
  const last = rows.findLast(r => r.type === 'settlement')?.date || '';
  let before = 0, paid = 0;
  rows.forEach(r => {
    if ((r.type === 'farm_payment' || r.type === 'farm_collection') && cycle.open && r.date >= cycle.open.date && r.date > last) paid -= r.amount;
    else if (!mine.has(r.id)) before += r.amount;
  });
  return { before, paid, left: before + net - paid };
}
