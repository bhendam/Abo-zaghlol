// ملخص الشهر: كل رقم محسوب من الحركات. مافيش رصيد ولا حساب للمكتب.
import { fail } from './errors.js';
import { farmCharge } from './money.js';
import { settlePeriod } from './dates.js';
import { tripsOf } from './feed-rules.js';
import { accountStatement } from './derive.js';
import { isFeed, isStart } from './ref.js';

const monthOf = r => r.date.slice(0, 7);

/* الصافي = العمولة + فرق سعر التلج + فرق سعر الرحلات − خصومات − ديون معدومة − سماح − تنازل عن مصاريف − شراء بكش واستبداله − مصاريف الشركة.
   ده مكسب على الورق مش فلوس في الإيد: المبيع ممكن يكون لسه مادفعش.
   العمولة بشهر التصفية، والتصحيح بيرجع لشهر التصفية نفسها. waiting: بيع لحد آخر الشهر لسه ماتصفّاش، وتلج الشهر اللي لسه ماتأكدش. */
export function monthSummary(state, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail('FIELD', 'شهر غلط');
  return { month, ...periodSummary(state, { from: month + '-01', to: month + '-31' }) };
}
const within = ({ from = '', to = '9999' }) => r => r.date >= from && r.date <= to;
// نفس بنود ملخص الشهر لأي مدة
export function periodSummary(state, { from, to }) {
  const inside = within({ from, to });
  const m = { commission: 0, iceMargin: 0, tripMargin: 0, discounts: 0, badDebts: 0, forgiven: 0, expenseCuts: 0, boxPurchases: 0, companyExpenses: 0, byCategory: {}, net: 0, waiting: { farms: 0, sales: 0, amount: 0, ice: 0, iceAmount: 0 } };
  for (const s of state.settlements) if (inside(s)) m.commission += s.commissionNow;
  for (const r of state.live) {
    if (!inside(r)) continue;
    if (r.type === 'ice') {
      m.iceMargin += (farmCharge(r) || 0) - r.qty * r.supplierPrice; // المستني تكلفته على الشركة لحد ما يتأكد
      if (!r.confirmed) { m.waiting.ice++; m.waiting.iceAmount += r.qty * r.farmPrice; }
    }
    // رحلة من غير مزرعة تكلفتها كلها على الشركة
    else if (r.type === 'trip') m.tripMargin += (r.farmFare || 0) - r.supplierFare;
    else if (r.type === 'discount') m[r.kind === 'bad_debt' ? 'badDebts' : 'discounts'] += r.amount;
    // باقي ليك سبته = خسارة، وباقي عليك اتساب لك = مكسب
    else if (r.type === 'forgive') m.forgiven += state.idx.entities.get(r.entityId).kind === 'merchant' ? r.amount : -r.amount;
    else if (r.type === 'expense_cut') m.expenseCuts += r.amount;
    else if (r.type === 'box' || r.type === 'box_swap') m.boxPurchases += r.cost || 0;
    else if (r.type === 'company_expense') {
      m.companyExpenses += r.amount;
      m.byCategory[r.category] = (m.byCategory[r.category] || 0) + r.amount;
    }
  }
  m.net = m.commission + m.iceMargin + m.tripMargin - m.discounts - m.badDebts - m.forgiven - m.expenseCuts - m.boxPurchases - m.companyExpenses;
  for (const c of state.cycles.values()) {
    const open = c.sales.filter(s => s.date <= to);
    if (open.length) m.waiting.farms++;
    m.waiting.sales += open.length;
    m.waiting.amount += open.reduce((t, s) => t + s.amount, 0);
  }
  return m;
}

// الشهور اللي فيها حركات، الأحدث الأول
export const months = state => [...new Set(state.live.filter(r => !isFeed(r)).map(monthOf))].sort().reverse();

// أنواع المصاريف اللي اتكتبت قبل كده، اقتراح وقت الكتابة
export const expenseCategories = state => [...new Set(state.live.filter(r => r.type === 'company_expense').map(r => r.category))].sort((a, b) => a.localeCompare(b, 'ar'));

/* حساب السواق أو مصنع التلج من آخر يوم حساب للنهارده.
   يوم الحساب نفسه بيبقى في الأسبوعين، فاللي اتسجّل قبل آخر دفع فيه خلص ويدخل في رصيد أول المدة،
   واللي بعده للأسبوع الجديد. closing هو المستحق دايماً، ومساوي لرصيده */
const WEEK = { driver: { day: 'driverDay', earn: ['trip', 'feed_sale', 'feed_trip'], pay: 'driver_payment' }, factory: { day: 'iceDay', earn: ['ice'], pay: 'factory_payment' } };
// توزيعة علف في حساب سواق: رحلاته هو بس. وزنه مش معروف لو مااتكتبش ومعاه غيره
function tripsRow(r, id) {
  const all = tripsOf(r), trips = all.filter(t => t.driverId === id), kg = trips.every(t => t.kg) ? trips.reduce((s, t) => s + t.kg, 0) : trips.length === all.length ? r.kg : undefined;
  return { driverId: id, routeId: trips[0].routeId, kg, trips };
}
export function weekStatement(state, id, today) {
  const w = WEEK[state.idx.entities.get(id)?.kind] || fail('PARTY', 'حساب الأسبوع للسواق أو مصنع التلج بس');
  const { from, to } = settlePeriod(today, state.settings[w.day]);
  const { rows: all, closing } = accountStatement(state, id, { to });
  const paidOn = all.findLastIndex(r => r.date === from && r.type === w.pay), first = all.findIndex(r => r.date >= from && !isStart(r));
  const start = paidOn >= 0 ? paidOn + 1 : first < 0 ? all.length : first;
  return { from, to, ...summed(state, id, w, all.slice(start), start ? all[start - 1].after : 0, closing) };
}
// بنود حساب سواق أو مصنع من سطوره. other: سماح أو أي حاجة غير الأجرة والسلف والمدفوع، فالبنود دايماً بتقفل على closing
function summed(state, id, w, list, opening, closing) {
  const rows = list.map(r => { const rec = state.idx.recs.get(r.id), { farmId, driverId, routeId, qty, clientId, kg } = rec; return { ...r, farmId, driverId, routeId, qty, ...(isFeed(r) && { clientId, kg }), ...(r.type === 'feed_sale' && tripsRow(rec, id)) }; });
  const sum = (...types) => rows.reduce((t, r) => types.includes(r.type) ? t + r.amount : t, 0);
  const earned = sum(...w.earn), advances = 0 - sum('driver_advance'), paid = 0 - sum(w.pay);
  const qty = rows.reduce((t, r) => t + (r.type === 'ice' ? r.qty : 0), 0);
  return { opening, rows, count: rows.reduce((t, r) => t + (w.earn.includes(r.type) ? r.trips?.length || 1 : 0), 0), qty, earned, advances, paid, other: closing - opening - earned + advances + paid, closing };
}
/* كشف كل السواقين أو كل المصانع: { from, to } لأي مدة، أو { today } لأسبوع الحساب. ids لو المطلوب جهات بعينها.
   list: كل جهة بأول المدة وبنودها وسطورها وآخر المدة. اللي مالوش رصيد ولا حركة مابيظهرش */
const SUMS = ['opening', 'count', 'qty', 'earned', 'advances', 'paid', 'other', 'closing'];
export function partiesReport(state, kind, { from, to, today, ids }) {
  const w = WEEK[kind] || fail('PARTY', 'الكشف ده للسواقين أو مصانع التلج بس');
  const list = [...state.idx.entities.values()].filter(e => e.kind === kind && (!ids || ids.includes(e.entityId))).map(({ entityId: id }) => {
    if (today) return { id, ...weekStatement(state, id, today) };
    const { rows, opening, closing } = accountStatement(state, id, { from, to });
    return { id, from, to, ...summed(state, id, w, rows, opening, closing) };
  }).filter(x => x.rows.length || x.opening || x.closing);
  return { list, totals: Object.fromEntries(SUMS.map(k => [k, list.reduce((t, x) => t + x[k], 0)])) };
}

// كل مجموعة سطر، بترتيب الأكبر
const grouped = (rows, key, blank, add) => {
  const m = new Map();
  for (const r of rows) { if (!m.has(r[key])) m.set(r[key], { ...blank }); add(m.get(r[key]), r); }
  return m;
};
const byCategory = rows => [...grouped(rows, 'category', { count: 0, amount: 0 }, (x, r) => { x.count++; x.amount += r.amount; })].map(([category, x]) => ({ category, ...x })).sort((a, b) => b.amount - a.amount);
/* المصاريف على المزارع في مدة: farms كل مزرعة بنوعها · categories بنود المصاريف المكتوبة · company مصاريف الشركة ببنودها.
   التلج اللي ماتأكدش مش محسوب. cuts تنازل بيتخصم من المجموع */
export function expensesReport(state, period) {
  const live = state.live.filter(within(period)), key = { ice: 'ice', trip: 'trips', expense: 'expenses', expense_cut: 'cuts' };
  const farms = [...grouped(live.filter(r => farmCharge(r) !== undefined), 'farmId', { ice: 0, trips: 0, expenses: 0, cuts: 0, total: 0 }, (x, r) => { x[key[r.type]] += Math.abs(farmCharge(r)); x.total += farmCharge(r); })]
    .map(([id, x]) => ({ id, ...x })).sort((a, b) => b.total - a.total);
  return { farms, total: farms.reduce((t, x) => t + x.total, 0), categories: byCategory(live.filter(r => r.type === 'expense')), company: byCategory(live.filter(r => r.type === 'company_expense')) };
}
// حجم الشغل في مدة: فواتير وبكش ومبلغ لكل مزرعة ومبيع. المسودة معدودة ومبلغها صفر
export function volumeReport(state, period) {
  const sales = state.live.filter(r => r.type === 'sale' && within(period)(r)), blank = { sales: 0, boxes: 0, amount: 0, drafts: 0 };
  const add = (x, r) => { x.sales++; x.boxes += r.boxes; x.amount += r.amount; if (!r.amount) x.drafts++; };
  const by = k => [...grouped(sales, k, blank, add)].map(([id, x]) => ({ id, ...x })).sort((a, b) => b.amount - a.amount);
  const totals = { ...blank }; sales.forEach(r => add(totals, r));
  return { farms: by('farmId'), merchants: by('merchantId'), totals };
}
