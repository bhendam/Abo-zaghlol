// ملخص الشهر: كل رقم محسوب من الحركات. مافيش رصيد ولا حساب للمكتب.
import { fail } from './errors.js';
import { farmCharge } from './money.js';
import { settlePeriod } from './dates.js';
import { accountStatement } from './derive.js';

const monthOf = r => r.date.slice(0, 7);

/* الصافي = العمولة + فرق سعر التلج + فرق سعر الرحلات − خصومات − ديون معدومة − سماح − تنازل عن مصاريف − شراء بكش واستبداله − مصاريف الشركة.
   ده مكسب على الورق مش فلوس في الإيد: المبيع ممكن يكون لسه مادفعش.
   العمولة بشهر التصفية، والتصحيح بيرجع لشهر التصفية نفسها. waiting: بيع لحد آخر الشهر لسه ماتصفّاش، وتلج الشهر اللي لسه ماتأكدش. */
export function monthSummary(state, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) fail('FIELD', 'شهر غلط');
  const m = { month, commission: 0, iceMargin: 0, tripMargin: 0, discounts: 0, badDebts: 0, forgiven: 0, expenseCuts: 0, boxPurchases: 0, companyExpenses: 0, byCategory: {}, net: 0, waiting: { farms: 0, sales: 0, amount: 0, ice: 0, iceAmount: 0 } };
  for (const s of state.settlements) if (monthOf(s) === month) m.commission += s.commissionNow;
  for (const r of state.live) {
    if (monthOf(r) !== month) continue;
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
    const open = c.sales.filter(s => monthOf(s) <= month);
    if (open.length) m.waiting.farms++;
    m.waiting.sales += open.length;
    m.waiting.amount += open.reduce((t, s) => t + s.amount, 0);
  }
  return m;
}

// الشهور اللي فيها حركات، الأحدث الأول
export const months = state => [...new Set(state.live.map(monthOf))].sort().reverse();

// أنواع المصاريف اللي اتكتبت قبل كده، اقتراح وقت الكتابة
export const expenseCategories = state => [...new Set(state.live.filter(r => r.type === 'company_expense').map(r => r.category))].sort((a, b) => a.localeCompare(b, 'ar'));

/* حساب السواق أو مصنع التلج من آخر يوم حساب للنهارده.
   يوم الحساب نفسه بيبقى في الأسبوعين، فاللي اتسجّل قبل آخر دفع فيه خلص ويدخل في رصيد أول المدة،
   واللي بعده للأسبوع الجديد. closing هو المستحق دايماً، ومساوي لرصيده */
const WEEK = { driver: { day: 'driverDay', earn: 'trip', pay: 'driver_payment' }, factory: { day: 'iceDay', earn: 'ice', pay: 'factory_payment' } };
export function weekStatement(state, id, today) {
  const w = WEEK[state.idx.entities.get(id)?.kind] || fail('PARTY', 'حساب الأسبوع للسواق أو مصنع التلج بس');
  const { from, to } = settlePeriod(today, state.settings[w.day]);
  const { rows: all, closing } = accountStatement(state, id, { to });
  const paidOn = all.findLastIndex(r => r.date === from && r.type === w.pay), first = all.findIndex(r => r.date >= from);
  const start = paidOn >= 0 ? paidOn + 1 : first < 0 ? all.length : first;
  const rows = all.slice(start), sum = type => rows.reduce((t, r) => r.type === type ? t + r.amount : t, 0);
  const earned = sum(w.earn), advances = 0 - sum('driver_advance'), paid = 0 - sum(w.pay);
  const opening = start ? all[start - 1].after : 0;
  const qty = rows.reduce((t, r) => t + (r.type === 'ice' ? state.idx.recs.get(r.id).qty : 0), 0);
  return { from, to, opening, rows, qty, earned, advances, paid, other: closing - opening - earned + advances + paid, closing };
}
