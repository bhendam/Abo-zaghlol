// رصيد البداية، والسماح، ومصاريف الشركة، وملخص الشهر.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { statement, withoutOpening } from '../src/derive.js';
import { loads, unassignedCosts } from '../src/trips.js';
import { monthSummary, months, expenseCategories } from '../src/report.js';

test('رصيد البداية مع إضافة الجهة، في عملية واحدة', () => {
  const b = book();
  const m = b.do('setEntity', { entityId: 'm3', kind: 'merchant', name: 'مبيع جيم', openingCash: EGP(9000), openingBoxes: 40 });
  assert.deepEqual([b.cash('m3'), b.box('m3').intact], [EGP(9000), 40]);
  assert.equal(new Set(b.ledger.slice(-3).map(r => r.opId)).size, 1);
  assert.equal('openingCash' in m, false);
  b.do('setEntity', { entityId: 'c3', kind: 'client', name: 'عميل جيم', farmId: 'f3', openingCash: -EGP(500), openingBoxes: 12 });
  assert.deepEqual([b.cash('f3'), b.box('f3').intact, b.cash('c3')], [-EGP(500), 12, 0], 'رصيد العميل على مزرعته الافتراضية');
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء', openingCash: EGP(300) });
  b.do('setEntity', { entityId: 'i2', kind: 'factory', name: 'مصنع باء', openingCash: EGP(700) });
  assert.deepEqual([b.cash('d2'), b.cash('i2')], [EGP(300), EGP(700)]);
  const n = b.ledger.length;
  assert.throws(() => b.do('setEntity', { entityId: 'd3', kind: 'driver', name: 'سواق جيم', openingBoxes: 5 }), /عهدة/);
  assert.equal(b.ledger.length, n, 'الجهة ماتتضافش لو رصيدها مرفوض');
  assert.throws(() => b.do('setEntity', { entityId: 'm3', openingCash: 1 }), /افتتاحي/);
});

test('مين لسه مالوش رصيد بداية، والصفر المكتوب يتحسب إنه اتكتب', () => {
  const b = book();
  const miss = () => withoutOpening(b.s).map(x => [x.id, x.cash, x.boxes]);
  assert.deepEqual(miss(), [['WH', false, true], ['f1', true, true], ['f2', true, true], ['m1', true, true], ['m2', true, true], ['d1', true, false], ['i1', true, false]]);
  b.do('openCash', { entityId: 'f1', amount: 0 });
  b.do('openBox', { loc: 'f1', intact: 0 });
  b.do('openBox', { loc: 'WH', intact: 200, damaged: 15 });
  b.do('openCash', { entityId: 'm1', amount: 5 });
  assert.deepEqual(miss(), [['f2', true, true], ['m1', false, true], ['m2', true, true], ['d1', true, false], ['i1', true, false]]);
  b.do('setEntity', { entityId: 'm2', archived: true });
  assert.equal(miss().some(x => x[0] === 'm2'), false);
});

test('رصيد البداية قبل أي حركة في يومه: الجرد والكشف يبدأوا بيه', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'm1', intact: 10 });
  b.do('audit', { loc: 'm1', intact: 50 });
  b.do('sale', sale());
  b.do('openBox', { loc: 'm1', intact: 40, date: '2026-12-20' });
  b.do('openCash', { entityId: 'm1', amount: EGP(100), date: '2026-12-20' });
  assert.equal(b.s.audits[0].diffIntact, 0);
  assert.equal(b.box('m1').intact, 50);
  assert.equal(statement(b.s, 'm1')[0].type, 'opening_cash');
});

test('إضافة متأخرة لتطليعة قديمة بتاريخها: مصروف وتلج', () => {
  const b = book();
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' });
  b.do('sale', sale({ date: '2026-12-18', driverId: 'd1' }));
  b.do('expense', { category: 'عمال', date: '2026-12-18', farmId: 'f1', amount: EGP(200), note: 'عمال' });
  b.ice({ date: '2026-12-18', farmId: 'f1', factoryId: 'i1', qty: 3, supplierPrice: EGP(50) });
  let [l] = loads(b.s);
  assert.deepEqual([l.expenses.length, l.expenseTotal, l.iceQty], [1, EGP(200), 3]);
  assert.deepEqual(statement(b.s, 'f1').map(r => r.date), Array(3).fill('2026-12-18'));
  b.do('sale', sale({ date: '2026-12-18', driverId: 'd2' }));
  assert.equal(unassignedCosts(b.s).length, 2, 'تطليعتين ومافيش سواق: مانخمّنش');
  const y = b.do('expense', { category: 'عمال', date: '2026-12-18', farmId: 'f1', driverId: 'd2', amount: EGP(90), note: 'عمال' });
  assert.deepEqual(loads(b.s).map(x => x.expenseTotal), [0, EGP(90)]);
  assert.equal(y.driverId, 'd2');
  assert.equal(b.cash('d2'), 0, 'السواق على المصروف بيان بس');
});

test('بكش ضاع عند مبيع: العدد ينزل والفلوس زي ما هي', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'm1', intact: 20 });
  b.do('box', { from: 'm1', to: '#LOSS', intact: 3 });
  assert.deepEqual([b.box('m1').intact, b.cash('m1'), b.s.lost], [17, 0, 3]);
  assert.equal(monthSummary(b.s, '2026-12').net, 0);
});

test('سماح: يقفل باقي المبيع أو السواق للصفر في الاتجاهين، بسبب', () => {
  const b = book();
  b.do('openCash', { entityId: 'm1', amount: EGP(50) });
  b.do('openCash', { entityId: 'd1', amount: -EGP(30) });
  assert.throws(() => b.do('forgive', { entityId: 'm1', amount: EGP(50) }), /بيان/);
  assert.throws(() => b.do('forgive', { entityId: 'm1', note: 'فرق' }), e => e.code === 'CONFIRM' && e.amount === EGP(50), 'المستخدم يشوف المبلغ قبل ما يتقفل');
  assert.throws(() => b.do('forgive', { entityId: 'm1', amount: EGP(40), note: 'فرق' }), e => e.code === 'CONFIRM');
  b.do('forgive', { entityId: 'm1', amount: EGP(50), note: 'فرق' });
  const x = b.do('forgive', { entityId: 'd1', amount: -EGP(30), note: 'فرق' });
  assert.deepEqual([b.cash('m1'), b.cash('d1')], [0, 0]);
  assert.throws(() => b.do('forgive', { entityId: 'm1', amount: 0, note: 'فرق' }), /مافيش باقي/);
  b.do('openCash', { entityId: 'f1', amount: EGP(50) });
  assert.throws(() => b.do('forgive', { entityId: 'f1', amount: EGP(50), note: 'فرق' }), /للمبيع والسواق/);
  assert.throws(() => b.do('edit', { id: x.id, entityId: 'f1' }), /للمبيع والسواق/);
  b.do('cancel', { id: x.id });
  assert.equal(b.cash('d1'), -EGP(30));
});

test('مصاريف الشركة: مابتلمسش رصيد حد، وبتتعدّل وتتلغي', () => {
  const b = book();
  const cash = [...b.s.cash];
  const x = b.do('companyExpense', { category: 'إيجار', amount: EGP(3000), note: 'ديسمبر' });
  b.do('companyExpense', { category: 'مرتبات', amount: EGP(2000), date: '2026-11-30' });
  assert.deepEqual([...b.s.cash], cash);
  assert.deepEqual(b.s.totals, { farm: 0, merchant: 0, driver: 0, factory: 0 });
  assert.deepEqual(expenseCategories(b.s), ['إيجار', 'مرتبات']);
  b.do('edit', { id: x.id, amount: EGP(3500) });
  assert.equal(monthSummary(b.s, '2026-12').companyExpenses, EGP(3500));
  assert.throws(() => b.do('companyExpense', { amount: 5 }), /category/);
  assert.throws(() => b.do('companyExpense', { category: 'إيجار', amount: 0 }), /amount/);
  b.do('lockPeriod', { until: '2026-11-30' });
  assert.throws(() => b.do('companyExpense', { category: 'نور', amount: 5, date: '2026-11-30' }), /مقفولة/);
});

test('ملخص الشهر: كل بند لوحده والعمولة بشهر التصفية', () => {
  const b = book();
  b.do('sale', sale({ date: '2026-11-28' }));
  b.ice({ date: '2026-11-28', factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50), farmPrice: EGP(55) });
  assert.deepEqual(monthSummary(b.s, '2026-11').waiting, { farms: 1, sales: 1, amount: EGP(100000), ice: 0, iceAmount: 0 }, 'بيع لسه ماتصفّاش، عمولته مش هنا');
  b.do('settle', settle({ date: '2026-12-02' }));
  b.do('trip', { date: '2026-12-03', driverId: 'd1', farmId: 'f1', supplierFare: EGP(700), farmFare: EGP(800) });
  b.do('trip', { date: '2026-12-03', driverId: 'd1', supplierFare: EGP(300) });
  b.do('discount', { date: '2026-12-04', merchantId: 'm1', amount: EGP(100), kind: 'discount', note: 'x' });
  b.do('discount', { date: '2026-12-04', merchantId: 'm1', amount: EGP(200), kind: 'bad_debt', note: 'x' });
  b.do('box', { date: '2026-12-05', from: '#PURCHASE', to: 'WH', intact: 10, cost: EGP(400) });
  b.do('companyExpense', { date: '2026-12-06', category: 'إيجار', amount: EGP(1000) });
  b.do('openCash', { entityId: 'm2', amount: EGP(50), date: '2026-12-07' });
  b.do('forgive', { entityId: 'm2', amount: EGP(50), note: 'فرق', date: '2026-12-08' });
  b.do('forgive', { entityId: 'd1', amount: EGP(1000), note: 'فرق', date: '2026-12-08' });
  assert.deepEqual(monthSummary(b.s, '2026-11'), { month: '2026-11', commission: 0, iceMargin: EGP(50), tripMargin: 0, discounts: 0, badDebts: 0, forgiven: 0, expenseCuts: 0, boxPurchases: 0, companyExpenses: 0, byCategory: {}, net: EGP(50), waiting: { farms: 0, sales: 0, amount: 0, ice: 0, iceAmount: 0 } });
  const s = monthSummary(b.s, '2026-12');
  assert.deepEqual(s, {
    month: '2026-12', commission: EGP(4150), iceMargin: 0, tripMargin: EGP(100 - 300), discounts: EGP(100), badDebts: EGP(200),
    forgiven: EGP(50 - 1000), expenseCuts: 0, boxPurchases: EGP(400), companyExpenses: EGP(1000), byCategory: { 'إيجار': EGP(1000) },
    net: EGP(4150 - 200 - 300 - 50 + 1000 - 400 - 1000), waiting: { farms: 0, sales: 0, amount: 0, ice: 0, iceAmount: 0 },
  });
  assert.deepEqual(months(b.s), ['2026-12', '2026-11']);
  assert.throws(() => monthSummary(b.s, '2026-13'), /شهر/);
});

test('تصحيح تصفية قديمة يعدّل عمولة شهرها هي', () => {
  const b = book();
  const x = b.do('sale', sale({ date: '2026-11-10' }));
  b.do('settle', settle({ date: '2026-11-20' }));
  assert.throws(() => b.do('edit', { id: x.id, amount: EGP(200000) }), e => {
    b.do('edit', { id: x.id, amount: EGP(200000) }, { acceptNetDelta: e.netDelta });
    return e.code === 'CONFIRM';
  });
  assert.equal(monthSummary(b.s, '2026-11').commission, b.commission());
  assert.ok(b.commission() > EGP(4150));
  assert.equal(monthSummary(b.s, '2026-12').commission, 0);
});

test('إشارة السماح في الشهر: للمبيع خسارة وللسواق مكسب، والعكس لو الباقي معكوس', () => {
  const net = (entityId, left) => {
    const b = book();
    b.do('openCash', { entityId, amount: left });
    b.do('forgive', { entityId, amount: left, note: 'فرق' });
    assert.equal(b.cash(entityId), 0);
    return monthSummary(b.s, '2026-12').net;
  };
  assert.equal(net('m1', EGP(50)), -EGP(50), 'المبيع كان عليه 50 وسبتها');
  assert.equal(net('d1', EGP(50)), EGP(50), 'السواق كان ليه 50 وسابها');
  assert.equal(net('m1', -EGP(50)), EGP(50), 'المبيع كان دافع زيادة وسابها');
  assert.equal(net('d1', -EGP(50)), -EGP(50), 'السواق كان عليه سلفة وسبتها');
});
