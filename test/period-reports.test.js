// تقارير لأي مدة: السواقين والمصانع بالسطر، والمصاريف، وحجم الشغل، وصافي المدة.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { partiesReport, weekStatement, periodSummary, monthSummary, expensesReport, volumeReport } from '../src/report.js';

const trip = (b, date, fare, o = {}) => b.do('trip', { date, farmId: 'f1', driverId: 'd1', supplierFare: EGP(fare), farmFare: EGP(fare + 10), ...o });
test('كشف السواقين: أول المدة والرحلات والسلف والمدفوع وآخر المدة، والرصيد بعد كل سطر', () => {
  const b = book(); b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' }); b.do('setEntity', { entityId: 'd3', kind: 'driver', name: 'سواق جيم' });
  b.do('openCash', { entityId: 'd1', amount: EGP(50), date: '2026-12-01' });
  trip(b, '2026-12-05', 700); b.do('advance', { date: '2026-12-10', driverId: 'd1', amount: EGP(100) }); trip(b, '2026-12-11', 600);
  b.do('payDriver', { date: '2026-12-12', driverId: 'd1', amount: EGP(900) }); trip(b, '2026-12-19', 300); trip(b, '2026-12-05', 200, { driverId: 'd2' });
  const r = partiesReport(b.s, 'driver', { from: '2026-12-10', to: '2026-12-15' });
  assert.deepEqual(r.list.map(x => x.id), ['d1', 'd2'], 'اللي مالوش رصيد ولا حركة مابيظهرش');
  const [x, y] = r.list;
  assert.deepEqual([x.opening, x.count, x.earned, x.advances, x.paid, x.other, x.closing].map(v => v), [EGP(750), 1, EGP(600), EGP(100), EGP(900), 0, EGP(350)]);
  assert.deepEqual(x.rows.map(z => [z.type, z.amount, z.after]), [['driver_advance', -EGP(100), EGP(650)], ['trip', EGP(600), EGP(1250)], ['driver_payment', -EGP(900), EGP(350)]]);
  assert.equal(x.rows[1].farmId, 'f1');
  assert.deepEqual([y.opening, y.rows.length, y.closing], [EGP(200), 0, EGP(200)]);
  assert.deepEqual([r.totals.opening, r.totals.earned, r.totals.closing, r.totals.count], [EGP(950), EGP(600), EGP(550), 1]);
  assert.deepEqual(partiesReport(b.s, 'driver', { from: '2026-12-10', to: '2026-12-15', ids: ['d2'] }).list.map(z => z.id), ['d2']);
});

test('أسبوع السواقين والمصانع بنفس كشف الأسبوع، وتسوية السماح بتبان في other', () => {
  const b = book(); trip(b, '2026-12-18', 700); b.ice({ date: '2026-12-19', farmId: 'f1', factoryId: 'i1', qty: 6, supplierPrice: 100 });
  b.do('forgive', { entityId: 'd1', amount: EGP(700), note: 'سماح' });
  const { rows, ...w } = weekStatement(b.s, 'd1', b.today), [x] = partiesReport(b.s, 'driver', { today: b.today }).list;
  for (const k of ['opening', 'earned', 'advances', 'paid', 'other', 'closing']) assert.equal(x[k], w[k], k);
  assert.equal(x.other, -EGP(700)); assert.equal(rows.length, 2);
  const f = partiesReport(b.s, 'factory', { today: b.today });
  assert.deepEqual([f.list[0].qty, f.totals.qty, f.totals.closing], [6, 6, 600]);
  assert.throws(() => partiesReport(b.s, 'merchant', { today: b.today }), e => e.code === 'PARTY');
});

test('صافي أي مدة: مجموع المدتين هو الشهر', () => {
  const b = book(); b.do('sale', sale({ date: '2026-12-05' })); b.do('settle', settle({ date: '2026-12-06' })); b.do('sale', sale({ date: '2026-12-15' })); b.do('settle', settle());
  b.do('companyExpense', { date: '2026-12-10', category: 'إيجار', amount: EGP(30) }); trip(b, '2026-12-20', 100);
  b.do('sale', sale({ amount: EGP(8) }));
  const p = (from, to) => periodSummary(b.s, { from, to }), one = p('2026-12-01', '2026-12-10'), two = p('2026-12-11', '2026-12-31'), { month, ...all } = monthSummary(b.s, '2026-12');
  assert.equal(one.net + two.net, all.net); assert.ok(one.net && two.net);
  assert.deepEqual([one.companyExpenses, two.companyExpenses, one.waiting.sales, two.waiting.sales], [EGP(30), 0, 0, 1]);
  assert.deepEqual({ ...p('2026-12-01', '2026-12-31'), from: 0, to: 0 }, { ...all, from: 0, to: 0 });
});

test('المصاريف وحجم الشغل: كل مزرعة ومبيع، ومجاميع بتقفل', () => {
  const b = book(), r = { from: '2026-12-10', to: '2026-12-20' };
  b.do('sale', sale({ boxes: 10, amount: EGP(1000) })); b.do('sale', sale({ boxes: 5, amount: 0, merchantId: 'm2' })); b.do('sale', sale({ date: '2026-12-09' })); b.do('sale', sale({ farmId: 'f2', amount: EGP(3) }));
  b.ice({ farmId: 'f1', factoryId: 'i1', qty: 10, supplierPrice: 100, farmPrice: 120 }); b.do('ice', { farmId: 'f1', factoryId: 'i1', qty: 9, supplierPrice: 100 });
  trip(b, '2026-12-20', 100); b.do('expense', { farmId: 'f1', category: 'عمال', amount: EGP(5) }); b.do('expense', { farmId: 'f2', category: 'عمال', amount: EGP(6) });
  b.do('companyExpense', { category: 'إيجار', amount: EGP(30) });
  const e = expensesReport(b.s, r);
  assert.deepEqual(e.farms.find(x => x.id === 'f1'), { id: 'f1', ice: 1200, trips: EGP(110), expenses: EGP(5), cuts: 0, total: 1200 + EGP(115) });
  assert.equal(e.total, e.farms.reduce((t, x) => t + x.total, 0));
  assert.deepEqual([e.categories, e.company], [[{ category: 'عمال', count: 2, amount: EGP(11) }], [{ category: 'إيجار', count: 1, amount: EGP(30) }]]);
  const v = volumeReport(b.s, r);
  assert.deepEqual(v.farms, [{ id: 'f1', sales: 2, boxes: 15, amount: EGP(1000), drafts: 1 }, { id: 'f2', sales: 1, boxes: 0, amount: EGP(3), drafts: 0 }]);
  assert.deepEqual(v.merchants.map(x => x.id), ['m1', 'm2']);
  assert.deepEqual(v.totals, { sales: 3, boxes: 15, amount: EGP(1003), drafts: 1 });
});
