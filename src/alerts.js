// اللي مستني المستخدم: تلج ورحلات ماتأكدوش، وأيام مصاريفها محتاجة تأكيد. محسوب كل مرة ومابيحرّكش رصيد.
import { farmCharge } from './money.js';
import { dayKey } from './rules.js';
import { tripSuggestions } from './trips.js';

/* المصنع ليه فلوس التلج من ساعة التسجيل، والمزرعة لسه ماتحمّلتش بيه.
   amount: اللي هينزل على المزرعة لو كله اتأكد، عشان رصيدها مايتقريش أكبر من الحقيقة قبل الدفع */
export function pendingCosts(state, { farmId, to } = {}) {
  const ice = state.live.filter(r => r.type === 'ice' && !r.confirmed && (!farmId || r.farmId === farmId) && (!to || r.date <= to));
  const trips = tripSuggestions(state, { farmId, to });
  return { ice, trips, amount: ice.reduce((t, r) => t + r.qty * r.farmPrice, 0) + trips.reduce((t, s) => t + (s.farmFare || 0), 0) };
}

/* مصاريف كل مزرعة في كل يوم وحالة تأكيدها:
   none ماتأكدتش · confirmed زي ما اتأكدت · changed اتغيّر فيها حاجة بعد التأكيد. confirmedAt وقت آخر تأكيد */
export function expenseDays(state, { farmId } = {}) {
  const days = new Map();
  const day = r => {
    const k = dayKey(r);
    if (!days.has(k)) days.set(k, { farmId: r.farmId, date: r.date, items: [], total: 0, pending: { ice: [], trips: [] } });
    return days.get(k);
  };
  for (const c of state.idx.dayConfirms.values()) day(c);
  for (const r of state.live) if (farmCharge(r) !== undefined) { const d = day(r); d.items.push(r.id); d.total += farmCharge(r); }
  const wait = pendingCosts(state, { farmId });
  wait.ice.forEach(r => day(r).pending.ice.push(r));
  wait.trips.forEach(s => day(s).pending.trips.push(s));
  return [...days].filter(([, d]) => !farmId || d.farmId === farmId).map(([k, d]) => {
    const c = state.idx.dayConfirms.get(k);
    const same = c && c.items.length === d.items.length && d.items.every(id => c.items.includes(id));
    return { ...d, status: !c ? 'none' : same ? 'confirmed' : 'changed', confirmedAt: c ? c.createdAt : null };
  }).sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
}

// وارد اتسجّل إجمالي ومستني مسئول المخزن يبلّغ بالسليم والتالف
export const unsortedBoxes = state => state.live.filter(r => r.type === 'box' && r.unsorted);

// بيعات مستنية سعر. المسودة هي نفس حركة البيع وبكشها جواها، ومالهاش حركة تانية
export const drafts = (state, { farmId, merchantId } = {}) =>
  state.live.filter(r => r.type === 'sale' && !r.amount && (!farmId || r.farmId === farmId) && (!merchantId || r.merchantId === merchantId));
