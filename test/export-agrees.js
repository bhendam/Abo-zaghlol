// مجاميع أوراق Excel = أرقام البرنامج لنفس المدة. الجمع هنا من الصفوف زي ما Excel هيجمعها، والمقارنة بالقروش.
import assert from 'node:assert/strict';
import { derive, accountStatement } from '../src/derive.js';
import { periodSummary, expensesReport, volumeReport, partiesReport } from '../src/report.js';
import { feedNet, feedSupplier } from '../src/feed.js';
import { exportSheets } from '../src/export.js';

const kindOk = { text: v => typeof v === 'string', num: v => typeof v === 'number' && Number.isFinite(v) && !Object.is(v, -0), date: v => /^\d{4}-\d\d-\d\d$/.test(v) };
export function sheets(ledger, book, opts) {
  const m = {};
  for (const t of exportSheets(ledger, book, opts)) {
    for (const r of t.rows) {
      assert.equal(r.length, t.cols.length, `${t.name}: عدد الخانات`);
      r.forEach((v, i) => { if (v !== null && v !== '' && v !== undefined) assert.ok(kindOk[t.cols[i][1]](v), `${t.name} · ${t.cols[i][0]}: ${v}`); });
    }
    assert.equal(new Set(t.cols.map(c => c[0])).size, t.cols.length, t.name + ': عنوان متكرر');
    const at = h => { const i = t.cols.findIndex(c => c[0] === h); assert.ok(i >= 0, `${t.name}: مافيش ${h}`); return i; };
    m[t.key] = { ...t, get: (r, h) => r[at(h)], sum: (h, only = () => true) => Math.round(t.rows.filter(only).reduce((n, r) => n + (r[at(h)] || 0), 0) * 100), count: h => t.rows.reduce((n, r) => n + (r[at(h)] || 0), 0) };
  }
  return m;
}
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text}: ${a} ≠ ${b}`);

export function exportAgrees(ledger, { from, to, today }) {
  const s = derive(ledger, to ? { asOf: to } : {}), period = { ...(from && { from }), ...(to && { to }) }, opts = { from, to, today };
  const f = sheets(ledger, 'fish', opts), m = periodSummary(derive(ledger), { to: '9999', ...period }), ex = expensesReport(derive(ledger), period), v = volumeReport(derive(ledger), period).totals, eq = assert.equal;
  eq(f.sales.sum('المبلغ'), v.amount, 'البيع'); eq(f.sales.count('البكش'), v.boxes, 'البكش'); eq(f.sales.rows.length, v.sales); eq(f.sales.rows.filter(r => f.sales.get(r, 'السعر مسجّل') !== 'نعم').length, v.drafts, 'بدون سعر');
  eq(f.ice.sum('الفرق'), m.iceMargin, 'فرق الثلج'); eq(f.trips.sum('الفرق'), m.tripMargin, 'فرق الرحلات'); eq(f.settlements.sum('العمولة'), m.commission, 'العمولة'); eq(f.company.sum('المبلغ'), m.companyExpenses, 'الشركة');
  eq(f.boxes.sum('التكلفة'), m.boxPurchases, 'شراء البكش');
  eq(f.ice.sum('على المزرعة') + f.trips.sum('على المزرعة') + f.expenses.sum('المبلغ'), ex.total, 'المصاريف');
  const kind = k => f.collections.sum('المبلغ', r => f.collections.get(r, 'النوع') === k);
  eq(kind('خصم'), m.discounts); eq(kind('دين معدوم'), m.badDebts); eq(kind('سماح') - f.payments.sum('سماح'), m.forgiven, 'السماح');
  const net = f.summary.rows.filter(r => r[0] === 'الصافي'); eq(Math.round(net.at(-1)[2] * 100), m.net, 'الصافي'); eq(Math.round(net.slice(0, -1).reduce((t, r) => t + r[2], 0) * 100), m.net, 'بنود الصافي');
  eq(Math.round(f.summary.rows.find(r => r[1] === 'بيع لم تتم تصفيته')[2] * 100), f.farmBalances.sum('منه بيع قبل العمولة'), 'غير المصفّى');
  for (const [key, k, close] of [['farmBalances', 'farm', 'آخر المدة (له)'], ['buyerBalances', 'merchant', 'آخر المدة (عليه)'], ['driverBalances', 'driver', 'آخر المدة (له)'], ['factoryBalances', 'factory', 'آخر المدة (له)']]) {
    // المزارع بكشوفها: تصحيح تصفية اتسجّل بعد آخر المدة مش في رصيدها
    eq(f[key].sum(close), k === 'farm' ? [...s.idx.entities.values()].filter(e => e.kind === k).reduce((t, e) => t + accountStatement(s, e.entityId, period).closing, 0) : s.totals[k], key);
    if (k === 'farm') eq(Math.round(f.summary.rows.find(r => r[1] === 'للمزارع')[2] * 100), f[key].sum(close), 'ملخص المزارع');
    // نفس أول المدة وآخرها في كشف الحساب، جهة جهة
    const open = close.replace('آخر', 'أول'), names = new Map([...s.idx.entities.values()].filter(e => e.kind === k).map(e => [e.name, e.entityId])), who = { farm: 'المزرعة', merchant: 'المبيع', driver: 'السائق', factory: 'المصنع' }[k];
    for (const r of f[key].rows) { const a = accountStatement(s, names.get(f[key].get(r, who)), period); near(f[key].get(r, close) * 100, a.closing, key); near(f[key].get(r, open) * 100, from ? a.opening : a.rows.filter(x => x.type.startsWith('opening_')).reduce((t, x) => t + x.amount, 0), key + ' أول المدة'); }
  }
  eq(f.factoryBalances.sum('ثلج المدة'), f.ice.sum('للمصنع')); eq(f.driverBalances.sum('أجرة السمك'), f.trips.sum('للسائق'));
  eq(f.farmBalances.sum('المصاريف'), ex.total); eq(f.farmBalances.sum('البيع'), v.amount); eq(f.farmBalances.sum('العمولة'), m.commission);
  if (from) for (const k of ['driver', 'factory']) { const p = partiesReport(s, k, { from, to }).totals, b = f[k + 'Balances']; eq(b.sum('المدفوع له'), p.paid); eq(b.sum(k === 'driver' ? 'أجرة العلف' : 'ثلج المدة') + (k === 'driver' ? b.sum('أجرة السمك') : 0), p.earned); }
  const boxes = [...s.boxes].filter(([id]) => id[0] !== '#'); eq(f.boxBalances.count('سليم'), boxes.reduce((t, [, b]) => t + b.intact, 0)); eq(f.boxBalances.count('تالف'), boxes.reduce((t, [, b]) => t + b.damaged, 0));

  const g = sheets(ledger, 'feed', opts), n = feedNet(derive(ledger), period);
  eq(g.sales.sum('المبلغ بدون نقل'), n.distribution, 'التوزيع'); eq(g.sales.sum('النقل'), n.freight, 'النقل'); eq(g.sales.sum('المبلغ مع النقل'), n.distribution + n.freight); eq(g.supply.sum('المبلغ'), n.supply, 'التوريد');
  eq(g.supply.sum('المبلغ', r => g.supply.get(r, 'المورد') === 'المكتب'), n.office); eq(Math.round(g.summary.rows.find(r => r[1] === 'الصافي')[2] * 100), n.net, 'صافي العلف');
  const st = feedNet(s, to ? { to } : {}).stock, kind2 = k => g.stock.sum('قيمتها بالتكلفة', r => g.stock.get(r, 'النوع') === k);
  eq(kind2('علف'), st.feed.cost); eq(kind2('خامة'), st.materials.cost); eq(kind2('تشغيلة لم تخرج'), st.making);
  for (const e of s.idx.entities.values()) if (e.kind === 'feed_supplier') { const a = feedSupplier(s, e.entityId, period), r = g.supplierBalances.rows.find(r => r[0] === e.name); near((r ? r[4] : 0) * 100, a.closing, e.name); if (r) near((r[1] + r[2] - r[3] - r[4]) * 100, 0, 'حساب المورد بيقفل'); }
  eq(g.clientBalances.sum('الباقي عليه آخر المدة'), [...s.feed.clients.values()].reduce((t, c) => t + c.left, 0)); eq(g.clientBalances.sum('المبلغ مع النقل'), n.distribution + n.freight);
  eq(g.clientBalances.sum('المحصّل'), g.collections.sum('المبلغ', r => g.collections.get(r, 'النوع') === 'تحصيل'));
  eq(g.payments.sum('المبلغ'), g.supplierBalances.sum('المدفوع له')); eq(g.waste.sum('التكلفة'), n.waste);
  // المدة كلها: أجرة السواق من رحلات العلف = اللي في حسابه
  if (!from && !to) eq(g.trips.sum('محسوب للسائق'), f.driverBalances.sum('أجرة العلف'));
  return { fish: f, feed: g };
}
