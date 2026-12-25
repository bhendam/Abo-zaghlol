// اللي مستني المستخدم: تلج ورحلات ماتأكدوش، وأيام مصاريفها محتاجة تأكيد. محسوب كل مرة ومابيحرّكش رصيد.
import { farmCharge } from './money.js';
import { dayKey, WH } from './rules.js';
import { tripSuggestions, tripWarnings, iceMissing } from './trips.js';
import { listOf, boxEffects } from './derive.js';
import { daysBetween } from './dates.js';
import { buyerAges } from './buyers.js';
import { knowList } from './ignore.js';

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

const IDLE_DAYS = 14, CYCLE_DAYS = 21; // حدود القديم: بكش راكد أسبوعين، ودورة ٣ أسابيع
/* تلات قوايم منفصلة، كل واحدة بعددها وتفاصيلها، ومافيش فيهم حاجة بتمنع حفظ:
   know للعلم: سالب ومتأخر ونسخة · confirm محتاج من المستخدم فعل · drafts فواتير من غير سعر */
export function alerts(state, { today, backup, damaged }) {
  const know = [], confirm = [];
  const old = (date, limit) => daysBetween(date, today) > limit;

  if (damaged) know.push({ kind: 'damaged' }); // السلسلة مكسورة. التسجيل ماشي، والرجوع من نسخة سليمة
  if (backup && (backup.due || backup.since >= state.settings.backupWarn)) know.push({ kind: 'backup', since: backup.since, at: backup.at, due: backup.due });
  const merchants = listOf(state, 'merchant', { archived: true }), holders = [...merchants, ...listOf(state, 'farm', { archived: true })];
  for (const [id, a] of buyerAges(state, { today })) {
    if (a.balance < 0) know.push({ kind: 'negative_cash', id, amount: a.balance, drafts: a.drafts });
    if (a.late) know.push({ kind: 'late_payment', id, since: a.older.since, days: a.older.days, amount: a.older.owed, recent: a.recent.owed });
  }
  // مزرعة اتصفّت وليها باقي. الدورة المفتوحة مش داخلة، فبيعة جديدة مابتغيّرش المبلغ
  const settledOn = new Map(state.settlements.map(s => [s.farmId, s.date]));
  for (const [id, date] of settledOn) {
    const c = state.cycles.get(id), amount = (state.cash.get(id) || 0) - c.total + c.costTotal;
    if (amount > 0) know.push({ kind: 'unpaid_settlement', id, amount, date });
  }
  const lastMove = new Map();
  for (const r of state.live) for (const [loc] of boxEffects(r)) lastMove.set(loc, r.date);
  for (const id of [WH, ...holders.map(e => e.entityId)]) {
    const b = state.boxes.get(id);
    if (!b) continue;
    if (b.intact < 0 || b.damaged < 0) know.push({ kind: 'negative_boxes', id, ...b });
    else if (id !== WH && b.intact > 0 && lastMove.has(id) && old(lastMove.get(id), IDLE_DAYS)) know.push({ kind: 'idle_boxes', id, intact: b.intact, since: lastMove.get(id), days: daysBetween(lastMove.get(id), today) });
  }
  for (const [id, c] of state.cycles) if (c.sales.length && old(c.sales[0].date, CYCLE_DAYS)) know.push({ kind: 'old_cycle', id, since: c.sales[0].date, days: daysBetween(c.sales[0].date, today) });
  for (const [id, count] of state.driverDamage) if (count > 0) know.push({ kind: 'driver_damage', id, count });

  const wait = pendingCosts(state);
  for (const s of state.settlements) if (s.pending) confirm.push({ kind: 'settlement', id: s.id, farmId: s.farmId, date: s.date, ...s.pending });
  for (const s of wait.trips) confirm.push({ kind: 'trip', date: s.date, farmId: s.farmId, driverId: s.driverId, supplierFare: s.supplierFare, farmFare: s.farmFare });
  for (const r of tripWarnings(state)) confirm.push({ kind: 'trip_changed', id: r.id, date: r.date, farmId: r.farmId, driverId: r.driverId });
  for (const r of wait.ice) confirm.push({ kind: 'ice', id: r.id, date: r.date, farmId: r.farmId, qty: r.qty, farmPrice: r.farmPrice });
  for (const d of iceMissing(state)) confirm.push({ kind: 'ice_missing', date: d.date, farmId: d.farmId });
  for (const d of expenseDays(state)) if (d.status === 'changed') confirm.push({ kind: 'day', farmId: d.farmId, date: d.date, total: d.total, confirmedAt: d.confirmedAt });
  for (const r of unsortedBoxes(state)) confirm.push({ kind: 'unsorted', id: r.id, date: r.date, from: r.from, count: r.unsorted });

  const list = items => ({ count: items.length, items });
  const unpriced = drafts(state).map(r => ({ kind: 'draft', id: r.id, date: r.date, farmId: r.farmId, merchantId: r.merchantId, boxes: r.boxes }));
  return { know: knowList(state, know), confirm: list(confirm), drafts: list(unpriced) };
}
