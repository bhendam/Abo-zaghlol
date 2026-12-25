import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP, sale as fishSale, settle } from './helpers.js';
import { feedBook, example, T } from './feed-helpers.js';
import { OFFICE } from '../src/rules.js';
import { feedNet, feedClient, feedSupplier, feedOrderTotals, feedTrips } from '../src/feed.js';
import { monthSummary } from '../src/report.js';

const code = c => e => e.code === c;
const ride = (b, d) => b.do('confirmFeedTrip', { saleId: d.id, driverId: 'd1' });

test('مثال المواصفة بالأرقام: من التوريد للصافي', () => {
  const { b, corn, batch, sell } = example();
  assert.equal(b.owed('v1'), EGP(292000));
  assert.equal(b.owed('v2'), EGP(4000));
  const s = b.source(batch.id);
  assert.deepEqual([s.cost, s.perTon, s.left, s.incomplete], [EGP(140000), EGP(14000), T(10), false]);
  assert.deepEqual([b.line(corn.id).left, b.line(corn.id).leftAmount], [T(13), EGP(156000)]);
  const d = sell();
  assert.deepEqual([d.price, ...d.trips], [EGP(15500), { driverId: 'd1', routeId: 'fr1', freight: EGP(500) }]);
  assert.equal(b.left(), EGP(39250));
  assert.equal(b.cash('d1'), 0);
  ride(b, d);
  assert.equal(b.cash('d1'), EGP(500));
  const n = feedNet(b.s, { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual([n.sales, n.returns, n.distribution, n.supply, n.net, n.freight], [EGP(38750), 0, EGP(38750), EGP(296000), -EGP(257250), EGP(500)]);
  assert.deepEqual(n.stock, { feed: { kg: T(7.5), cost: EGP(105000) }, materials: { kg: T(13), cost: EGP(156000) }, making: 0, incomplete: false });
  assert.equal(b.source(batch.id).result, EGP(3750));
});

test('المرتجع: تمن العلف بينزل، والنقل وأجرة السواق مكانهم، والعلف رجع لمصدره', () => {
  const { b, batch, sell } = example(), d = sell(); ride(b, d);
  const r = b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-14' });
  assert.equal(b.left(), EGP(23750));
  assert.equal(b.cash('d1'), EGP(500));
  assert.deepEqual([b.source(batch.id).left, b.source(batch.id).returned], [T(8.5), T(1)]);
  assert.equal(b.source(batch.id).result, EGP(1.5 * 1500));
  assert.equal(feedNet(b.s, {}).distribution, EGP(23250));
  b.do('feedSale', { clientId: 'c2', source: batch.id, kg: T(1), price: EGP(15000) });
  assert.equal(b.left('c2'), EGP(15000));
  b.do('edit', { id: r.id, price: EGP(15000) });
  assert.equal(b.left(), EGP(24250));
  assert.throws(() => b.do('feedReturn', { saleId: d.id, kg: T(1.6) }), code('RETURN'));
  assert.throws(() => b.do('feedReturn', { saleId: d.id, kg: 1, date: '2026-12-12' }), code('RETURN'));
  assert.throws(() => b.do('feedReturn', { saleId: batch.id, kg: 1, price: 1 }), code('TARGET'));
  assert.throws(() => b.do('edit', { id: d.id, kg: 900 }), code('RETURN'));
  assert.throws(() => b.do('edit', { id: d.id, date: '2026-12-15' }), code('RETURN'));
  assert.throws(() => b.do('edit', { id: d.id, clientId: 'c2' }), code('RETURN'));
  assert.throws(() => b.do('cancel', { id: d.id }), code('USED'));
});

test('إلغاء توزيعة بيشيل النقل من العميل ومن المستني، وتعديل النقل بيغيّر الاتنين', () => {
  const { b, batch, sell } = example(), d = sell({ routeId: 'fr2' }), wait = () => feedTrips(b.s).reduce((t, x) => t + x.freight, 0);
  assert.equal(wait(), EGP(900));
  const e = b.do('edit', { id: d.id, freight: EGP(600) });
  assert.deepEqual([wait(), b.left()], [EGP(600), EGP(39350)]);
  b.do('cancel', { id: e.id });
  assert.deepEqual([wait(), b.left(), b.source(batch.id).left], [0, 0, T(10)]);
});

test('استلام من المصنع: من غير سواق ومن غير نقل، والاتنين مع بعض دايماً', () => {
  const { b, sell } = example(), d = sell({ driverId: undefined });
  assert.deepEqual([d.freight, d.routeId, b.left()], [undefined, undefined, EGP(38750)]);
  assert.throws(() => sell({ driverId: undefined, freight: 5 }), code('FIELD'));
  assert.throws(() => sell({ driverId: undefined, routeId: 'fr1' }), code('FIELD'));
  b.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح سمك', business: 'fish', fare: 5 });
  assert.throws(() => sell({ routeId: 'r1' }), code('FIELD'));
  const back = b.do('edit', { id: d.id, driverId: 'd1', freight: EGP(500) });
  b.do('edit', { id: back.id, driverId: null, freight: null, routeId: null });
  assert.equal(b.cash('d1'), 0);
});

test('فاتورة شراء: بنودها بتزوّد المورد من ساعتها، ومن غير مورد متكرر في البند', () => {
  const b = feedBook(), bill = b.do('feedBill', { supplierId: 'v1', date: '2026-12-05' });
  const l = b.do('feedLine', { billId: bill.id, name: 'دُرة', kg: 1500, price: EGP(12000) });
  assert.equal(l.date, '2026-12-05');
  assert.equal(b.owed('v1'), EGP(18000));
  b.do('feedLine', { billId: bill.id, name: 'نقل', amount: EGP(300), date: '2026-12-06' });
  const closed = b.do('edit', { id: bill.id, closed: true });
  const row = b.s.feed.bills.get(bill.id);
  assert.deepEqual([row.closed, row.total, row.lines.length, row.supplierId], [true, EGP(18300), 2, 'v1']);
  // المقفول بيتعدّل: المورد بيتنقل ببنوده، والتاريخ بينقل بنود يومها بس
  b.do('edit', { id: closed.id, supplierId: 'v2', date: '2026-12-07' });
  assert.deepEqual([b.owed('v1'), b.owed('v2')], [0, EGP(18300)]);
  assert.deepEqual(b.s.feed.bills.get(bill.id).lines.map(id => b.line(id).date), ['2026-12-07', '2026-12-06']);
  assert.throws(() => b.do('feedLine', { billId: 'مافيش', name: 'س', amount: 5 }), code('TARGET'));
  assert.throws(() => b.do('feedLine', { billId: bill.id, supplierId: 'v1', name: 'س', amount: 5 }), code('FIELD'));
  // إلغاء الفاتورة بيلغي بنودها في نفس العملية
  b.do('cancel', { id: b.s.feed.bills.get(bill.id).recId });
  assert.deepEqual([b.owed('v2'), b.s.feed.bills.size, b.s.feed.lines.size], [0, 0, 0]);
  assert.equal(new Set(b.ledger.slice(-3).map(r => r.opId)).size, 1);
});

test('شكل البند: وزن وسعر، أو وزن وإجمالي، أو خدمة بمبلغ', () => {
  const b = feedBook(), line = o => b.do('feedLine', { supplierId: 'v1', name: 'بند', ...o });
  assert.equal(b.line(line({ kg: 333, price: EGP(10000.01) }).id).amount, 333000); // ٣٣٣٠٫٠٠٣٣ جنيه، مقرّبة للقرش
  assert.equal(b.line(line({ kg: 100, amount: EGP(77) }).id).amount, EGP(77));
  assert.throws(() => line({}), code('FIELD'));
  assert.throws(() => line({ price: 5 }), code('FIELD'));
  assert.throws(() => line({ kg: 5, price: 5, amount: 5 }), code('FIELD'));
  assert.throws(() => line({ name: undefined, amount: 5 }), code('FIELD'));
  assert.throws(() => line({ supplierId: undefined, amount: 5 }), code('FIELD'));
  assert.throws(() => line({ feedTypeId: 't1', amount: 5 }), code('FIELD'));
  assert.throws(() => line({ amount: 5, salePrice: 5 }), code('FIELD'));
  assert.throws(() => line({ supplierId: 'd1', amount: 5 }), code('PARTY'));
});

test('المكتب: بيدخل التوريد ورصيده صفر دايماً، ومالوش دفع ولا رصيد بداية', () => {
  const b = feedBook();
  b.do('feedLine', { supplierId: OFFICE, name: 'مواصلات', amount: EGP(250) });
  assert.equal(b.owed(OFFICE), 0);
  const st = feedSupplier(b.s, OFFICE);
  assert.deepEqual([st.supplied, st.closing, st.rows[0].after], [EGP(250), 0, 0]);
  assert.deepEqual([feedNet(b.s, {}).supply, feedNet(b.s, {}).office], [EGP(250), EGP(250)]);
  assert.throws(() => b.do('payFeedSupplier', { supplierId: OFFICE, amount: 5 }), code('PARTY'));
  assert.throws(() => b.do('openFeed', { supplierId: OFFICE, amount: 5 }), code('PARTY'));
  assert.throws(() => b.do('setEntity', { entityId: OFFICE, kind: 'feed_supplier', name: 'س' }), code('PARTY'));
});

test('رصيد المورد: بداية وتوريد ودفع، وكشفه بيقفل عليه', () => {
  const b = feedBook();
  b.do('setEntity', { entityId: 'v3', kind: 'feed_supplier', name: 'مورد تالت', openingCash: EGP(1000) });
  b.do('feedLine', { supplierId: 'v3', name: 'دُرة', kg: 1000, price: EGP(500), date: '2026-12-02' });
  const p = b.do('payFeedSupplier', { supplierId: 'v3', amount: EGP(1200), date: '2026-12-05' });
  assert.equal(b.owed('v3'), EGP(300));
  const st = feedSupplier(b.s, 'v3', { from: '2026-12-03', to: '2026-12-31' });
  assert.deepEqual([st.opening, st.supplied, st.paid, st.closing], [EGP(1500), 0, EGP(1200), EGP(300)]);
  assert.deepEqual(st.rows.map(r => [r.type, r.amount, r.after]), [['feed_payment', -EGP(1200), EGP(300)]]);
  b.do('edit', { id: p.id, amount: EGP(1500) });
  assert.equal(b.owed('v3'), 0);
  assert.deepEqual([feedNet(b.s, {}).supply, monthSummary(b.s, '2026-12').net], [EGP(500), 0]);
  assert.throws(() => b.do('openFeed', { supplierId: 'v3', amount: 5 }), code('OPENING'));
  b.do('payFeedSupplier', { supplierId: 'v3', amount: 5 });
  assert.throws(() => b.do('removeEntity', { entityId: 'v3' }), code('BALANCE'));
});

test('علف جاهز: من البند للمخزن على طول بنوعه ومورده، ومابيدخلش تشغيلة', () => {
  const b = feedBook(), l = b.do('feedLine', { supplierId: 'v1', feedTypeId: 't2', kg: T(3), price: EGP(16000), salePrice: EGP(17000) });
  const s = b.source(l.id);
  assert.deepEqual([s.kind, s.feedTypeId, s.supplierId, s.left, s.cost, s.perTon], ['ready', 't2', 'v1', T(3), EGP(48000), EGP(16000)]);
  assert.equal(b.do('feedSale', { clientId: 'c1', source: l.id, kg: T(3) }).price, EGP(17000));
  assert.equal(b.source(l.id).status, 'done');
  assert.throws(() => b.do('feedBatch', { feedTypeId: 't1', parts: [{ line: l.id }] }), code('PARTS'));
  assert.throws(() => b.do('cancel', { id: l.id }), code('USED'));
  assert.throws(() => b.do('edit', { id: l.id, feedTypeId: null, name: 'دُرة', salePrice: null }), code('USED'));
  assert.equal(feedNet(b.s, {}).net, EGP(3000));
});

test('جزء من البند: الباقي للي بعدها، والقروش بتقفل من غير ما حاجة تضيع', () => {
  const b = feedBook(), l = b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: 3, amount: 100 });
  const mk = parts => b.do('feedBatch', { feedTypeId: 't1', kg: 1, parts });
  const a = mk([{ line: l.id, kg: 1 }]), c = mk([{ line: l.id, kg: 1 }]), d = mk([{ line: l.id }]);
  assert.deepEqual([a, c, d].map(x => b.source(x.id).cost), [33, 34, 33]);
  assert.deepEqual([b.line(l.id).left, b.line(l.id).leftAmount, b.line(l.id).batches], [0, 0, [a.id, c.id, d.id]]);
  assert.throws(() => mk([{ line: l.id, kg: 1 }]), code('PARTS')); // الباقي كله متاخد
  assert.throws(() => mk([{ line: l.id }]), code('PARTS'));
  b.do('edit', { id: d.id, note: 'بيان' }); // تعديل اللي واخدة الباقي عادي
  const svc = b.do('feedLine', { supplierId: 'v2', name: 'تصنيع', amount: 1000 });
  const e = mk([{ line: svc.id, amount: 400 }]);
  assert.deepEqual([b.source(e.id).cost, b.line(svc.id).left, b.line(svc.id).leftAmount], [400, 600, 600]);
  assert.throws(() => mk([{ line: svc.id, kg: 1 }]), code('PARTS'));
  const corn = b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: 3, amount: 100 });
  for (const parts of [[{ line: corn.id, amount: 5 }], [{ line: corn.id }, { line: corn.id }], [{ line: 'مافيش' }], [{ line: corn.id, kg: 0 }], [{ line: corn.id, kg: 1, x: 1 }], 5]) assert.throws(() => mk(parts), e => ['PARTS', 'FIELD', 'TARGET'].includes(e.code), JSON.stringify(parts));
});

test('تعديل سعر بند بعد البيع: تكلفة التشغيلة بتتعدّل، وحساب العميل ثابت', () => {
  const { b, corn, batch, sell } = example(); sell();
  b.do('edit', { id: corn.id, price: EGP(13000) });
  assert.equal(b.source(batch.id).cost, EGP(147000));
  assert.equal(b.left(), EGP(39250));
  assert.equal(b.owed('v1'), EGP(312000));
  assert.equal(b.source(batch.id).result, EGP(38750 - 14700 * 2.5));
});

test('بند من غير سعر، وتشغيلة من غير كمية', () => {
  const b = feedBook(), l = b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: T(1) }), svc = b.do('feedLine', { supplierId: 'v2', name: 'تصنيع', amount: EGP(100) });
  const c = b.do('feedBatch', { feedTypeId: 't1', parts: [{ line: l.id }, { line: svc.id }] });
  assert.deepEqual([b.source(c.id).status, b.source(c.id).incomplete, b.source(c.id).perTon], ['making', true, null]);
  assert.deepEqual([feedNet(b.s, {}).stock.making, feedNet(b.s, {}).stock.incomplete], [EGP(100), true]);
  assert.throws(() => b.do('feedSale', { clientId: 'c1', source: c.id, kg: 1, price: 1 }), code('SOURCE'));
  b.do('edit', { id: l.id, price: EGP(9000) });
  const done = b.do('edit', { id: c.id, kg: T(1) });
  assert.deepEqual([b.source(c.id).incomplete, b.source(c.id).perTon], [false, EGP(9100)]);
  assert.throws(() => b.do('feedSale', { clientId: 'c1', source: c.id, kg: 1 }), code('FIELD')); // مافيش سعر بيع
  b.do('feedSale', { clientId: 'c1', source: c.id, kg: 1, price: 1 });
  assert.throws(() => b.do('edit', { id: done.id, kg: null }), code('USED'));
  assert.throws(() => b.do('cancel', { id: done.id }), code('USED'));
  assert.throws(() => b.do('cancel', { id: b.line(l.id).recId }), code('USED'));
  assert.throws(() => b.do('edit', { id: b.line(l.id).recId, feedTypeId: 't1' }), code('USED'));
});

test('الموزّع أزيد من المصنوع: مايتمنعش، والفاضل بصفر تكلفة، والمخزن مابيتقيّمش بالسالب', () => {
  const { b, batch, sell } = example();
  sell({ kg: T(10.2) });
  const s = b.source(batch.id);
  assert.deepEqual([s.left, s.over, s.overPct, s.leftCost, s.status], [-200, 200, 2, 0, 'done']);
  assert.equal(s.result, EGP(15500 * 10.2 - 140000));
  assert.deepEqual(feedNet(b.s, {}).stock.feed, { kg: 0, cost: 0 });
});

test('تصفية المخزن باليد: الكمية بس، ومافيش فلوس بتتغيّر', () => {
  const { b, batch, sell } = example(); sell();
  const before = feedNet(b.s, {}).net, c = b.do('feedClear', { source: batch.id });
  assert.equal(c.kg, T(7.5));
  assert.deepEqual([b.source(batch.id).left, b.source(batch.id).cleared, b.source(batch.id).status], [0, T(7.5), 'done']);
  assert.equal(feedNet(b.s, {}).net, before);
  assert.throws(() => b.do('feedClear', { source: batch.id }), code('EMPTY'));
  b.do('cancel', { id: c.id });
  assert.equal(b.source(batch.id).left, T(7.5));
});

test('رحلة مكونات: على السواق بس، من غير عميل ومن غير توريد', () => {
  const b = feedBook(), r = b.do('feedTrip', { driverId: 'd1', routeId: 'fr2' });
  assert.deepEqual([r.fare, b.cash('d1')], [EGP(900), EGP(900)]);
  assert.deepEqual([feedNet(b.s, {}).supply, monthSummary(b.s, '2026-12').tripMargin], [0, 0]);
  assert.equal(b.do('feedTrip', { driverId: 'd1' }).fare, EGP(500));
  b.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح', business: 'fish', fare: 5 });
  assert.throws(() => b.do('feedTrip', { driverId: 'd1', routeId: 'r1' }), code('FIELD'));
});

test('الطلبات: اللي وصل بس بيتشال، الأقدم الأول، ومن نفس العميل والنوع', () => {
  const { b, batch, sell } = example(), left = () => b.s.feed.orders.map(o => [o.kg, o.delivered, o.left]);
  const o1 = b.do('feedOrder', { clientId: 'c1', feedTypeId: 't1', kg: T(2), date: '2026-12-12' });
  b.do('feedOrder', { clientId: 'c1', feedTypeId: 't1', kg: T(3), date: '2026-12-12' });
  b.do('feedOrder', { clientId: 'c2', feedTypeId: 't1', kg: T(1), date: '2026-12-12' });
  b.do('feedOrder', { clientId: 'c1', feedTypeId: 't2', kg: T(1), date: '2026-12-12' });
  assert.deepEqual([b.left(), b.source(batch.id).left], [0, T(10)]);
  assert.deepEqual(feedOrderTotals(b.s), [{ feedTypeId: 't1', kg: T(6), orders: 3, clients: 2 }, { feedTypeId: 't2', kg: T(1), orders: 1, clients: 1 }]);
  const d = sell({ kg: T(2.5) });
  assert.deepEqual(left(), [[T(3), 500, 2500], [T(1), 0, T(1)], [T(1), 0, T(1)]]);
  b.do('feedReturn', { saleId: d.id, kg: T(1) }); // المرتجع مابيرجّعش الطلب
  assert.equal(left()[0][2], 2500);
  b.do('edit', { id: o1.id, kg: T(1) }); // اتعدّل، فالزيادة راحت للي بعده
  assert.equal(left()[0][2], 1500);
});

test('الطلب: إلغاء التوزيعة بيرجّعه، وتوزيعة قبله مابتشيلوش، وحذف الباقي مابيلمسش طلب تاني', () => {
  const { b, sell } = example();
  sell({ kg: T(1) });
  const o = b.do('feedOrder', { clientId: 'c1', feedTypeId: 't1', kg: T(5), date: '2026-12-13' });
  assert.equal(b.s.feed.orders[0].left, T(5));
  const d = sell({ kg: T(4), date: '2026-12-14' });
  b.do('feedOrder', { clientId: 'c1', feedTypeId: 't1', kg: T(3), date: '2026-12-13' });
  assert.deepEqual(b.s.feed.orders.map(x => x.left), [T(1), T(3)]);
  b.do('cancel', { id: o.id });
  assert.deepEqual(b.s.feed.orders.map(x => x.left), [T(3)]);
  b.do('cancel', { id: d.id });
  assert.deepEqual(b.s.feed.orders.map(x => x.left), [T(4), T(3)]);
  b.do('cancel', { id: b.s.feed.orders[1].recId });
  assert.equal(b.s.feed.orders.length, 1);
  assert.throws(() => b.do('feedOrder', { clientId: 'f1', feedTypeId: 't1', kg: 1 }), code('PARTY'));
});

test('الصافي لمدة: كل حاجة بتاريخها، والمخزن لحد آخر المدة', () => {
  const { b, sell } = example(), d = sell({ date: '2026-12-15' });
  b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-18' });
  const early = feedNet(b.s, { from: '2026-12-01', to: '2026-12-14' }), late = feedNet(b.s, { from: '2026-12-16', to: '2026-12-20' });
  assert.deepEqual([early.distribution, early.supply, early.stock.feed.kg], [0, EGP(296000), T(10)]);
  assert.deepEqual([late.distribution, late.supply, late.net, late.stock.feed.kg], [-EGP(15500), 0, -EGP(15500), T(8.5)]);
  const before = feedNet(b.s, { to: '2026-12-10' }).stock;
  assert.deepEqual([before.feed.kg, before.materials.kg], [0, T(22)]); // قبل التشغيلة: الدُرة والصويا كلهم خامات
});

test('حسابات العلف مابتلمسش السمك', () => {
  const { b, sell } = example(); sell();
  assert.deepEqual([b.cash('f1'), b.s.totals.farm, b.s.totals.merchant], [0, 0, 0]);
  b.do('sale', fishSale()); b.do('settle', settle());
  assert.deepEqual([b.left(), monthSummary(b.s, '2026-12').commission], [EGP(39250), EGP(4150)]);
});

test('العلف الجاهز في المخزن بس، مش محسوب خامات كمان', () => {
  const b = feedBook(); b.do('feedLine', { supplierId: 'v1', feedTypeId: 't2', kg: T(3), price: EGP(16000) });
  assert.deepEqual(feedNet(b.s, {}).stock, { feed: { kg: T(3), cost: EGP(48000) }, materials: { kg: 0, cost: 0 }, making: 0, incomplete: false });
});

test('بند جوه تشغيلة: شكله ثابت، والأجزاء بتتعدّل من غير ما اتنين ياخدوا الباقي', () => {
  const b = feedBook(), line = o => b.do('feedLine', { supplierId: 'v1', name: 'بند', ...o }), mk = parts => b.do('feedBatch', { feedTypeId: 't1', kg: 1, parts });
  const corn = line({ kg: 10, amount: 100 }), svc = line({ amount: 100 });
  const a = mk([{ line: corn.id, kg: 4 }, { line: svc.id, amount: 40 }]);
  assert.throws(() => b.do('edit', { id: corn.id, kg: null }), code('USED'));
  assert.throws(() => b.do('edit', { id: svc.id, kg: 5 }), code('USED'));
  const rest = mk([{ line: corn.id }]);
  assert.throws(() => b.do('edit', { id: a.id, parts: [{ line: corn.id }] }), code('PARTS'));
  b.do('edit', { id: a.id, parts: [{ line: corn.id, kg: 3 }] }); // قلّل نصيبه، فالباقي زاد
  assert.deepEqual([b.source(a.id).cost, b.source(rest.id).cost], [30, 70]);
  const whole = line({ kg: 10, amount: 100 });
  mk([{ line: whole.id, kg: 10 }]);
  assert.throws(() => mk([{ line: whole.id }]), code('PARTS'));
  // البند قلّ وبقى متاخد كله: تشغيلة واخدة الباقي لسه بتتعدّل
  const small = line({ kg: 10, amount: 100 }), x = mk([{ line: small.id, kg: 6 }]), y = mk([{ line: small.id }]);
  b.do('edit', { id: small.id, kg: 6 });
  b.do('edit', { id: y.id, note: 'بيان' });
  assert.deepEqual([b.source(x.id).cost, b.source(y.id).cost], [100, 0]);
});

test('المرتجع مابيتنقلش لتوزيعة تانية', () => {
  const { b, sell } = example(), one = sell(), two = sell(), r = b.do('feedReturn', { saleId: one.id, kg: 5 });
  assert.throws(() => b.do('edit', { id: r.id, saleId: two.id }), code('RETURN'));
});

test('ياخد من البند أكتر من فاضله: مايتمنعش، وبيبان بالسالب', () => {
  const b = feedBook(), l = b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: 10, amount: 100 });
  for (const kg of [10, 1]) b.do('feedBatch', { feedTypeId: 't1', kg: 1, parts: [{ line: l.id, kg }] });
  assert.deepEqual([b.line(l.id).left, b.line(l.id).leftAmount], [-1, 0]);
});

test('مرتجع بصفر بيبان في حساب العميل بكميته', () => {
  const { b, sell } = example(), d = sell();
  b.do('feedReturn', { saleId: d.id, kg: 100, price: 0 });
  const c = feedClient(b.s, 'c1');
  assert.deepEqual([c.rows.length, c.totals.returnedKg, c.totals.total], [2, 100, EGP(39250)]);
});

test('كشف المورد: رصيد البداية قبل كل حاجة، حتى لو اتكتب بعد فواتير أقدم منه', () => {
  const b = feedBook('2026-12-25'), L = (date, n) => b.do('feedLine', { supplierId: 'v3', name: 'دُرة', amount: EGP(n), date });
  b.do('setEntity', { entityId: 'v3', kind: 'feed_supplier', name: 'مورد تالت' });
  L('2026-12-10', 100); L('2026-12-12', 200);
  b.do('payFeedSupplier', { supplierId: 'v3', amount: EGP(50), date: '2026-12-12' });
  const o = b.do('openFeed', { supplierId: 'v3', amount: EGP(1000) }), get = p => { const s = feedSupplier(b.s, 'v3', p); return [s.opening, ...s.rows.map(r => r.after), s.closing].map(v => v / 100); };
  // من غير بداية مدة: سطر رصيد البداية أول الكشف، وبعده الحركات
  assert.deepEqual(feedSupplier(b.s, 'v3').rows.map(r => r.type), ['opening_feed', 'feed_line', 'feed_line', 'feed_payment']);
  assert.deepEqual(get(), [0, 1000, 1100, 1300, 1250, 1250]);
  assert.deepEqual(feedSupplier(b.s, 'v3').rows.map(r => r.date), [null, '2026-12-10', '2026-12-12', '2026-12-12']); // يوم كتابته مش بداية الكشف
  // أي مدة: جوه أول المدة، حتى لو المدة كلها قبل يوم كتابته أو هو جواها
  assert.deepEqual(get({ from: '2026-12-12', to: '2026-12-31' }), [1100, 1300, 1250, 1250]);
  assert.deepEqual(get({ from: '2026-12-01', to: '2026-12-10' }), [1000, 1100, 1100]);
  assert.deepEqual(get({ from: '2026-12-01', to: '2026-12-05' }), [1000, 1000]);
  assert.deepEqual(get({ to: '2026-12-10' }), [0, 1000, 1100, 1100]);
  b.do('edit', { id: o.id, amount: -EGP(300) });
  assert.deepEqual(get(), [0, -300, -200, 0, -50, -50]);
  assert.equal(b.owed('v3'), -EGP(50));
});
