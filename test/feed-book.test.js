// دفتر العلف: صفحة كل يوم، ومجموع الصفحات لازم يساوي الصافي، والمخزن آخر اليوم مش آخر النهارده.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { bookAgrees, example, feedBook, T } from './feed-helpers.js';
import { feedBookDays, feedPage } from '../src/feed-book.js';

const left = (p, t = 't1') => p.left.types.find(x => x.feedTypeId === t)?.left ?? 0;
const mats = p => Object.fromEntries(p.left.materials.map(m => [m.name, m.left]));

test('صفحة اليوم: السطر بالنوع والسعر والتشغيلة والسواق، والمجموع من غير النقل', () => {
  const { b, batch, sell } = example();
  sell();
  sell({ clientId: 'c2', driverId: undefined, kg: T(1), price: EGP(16000) });
  const p = feedPage(b.s, '2026-12-13'), [x, y] = p.out;
  assert.deepEqual([x.clientId, x.feedTypeId, x.source, x.kg, x.price, x.amount, x.freight, x.trips.map(t => t.driverId)], ['c1', 't1', batch.id, 2500, EGP(15500), EGP(38750), EGP(500), ['d1']]);
  assert.deepEqual([y.clientId, y.amount, y.freight, y.trips], ['c2', EGP(16000), 0, []]);
  assert.deepEqual([p.totals.feedKg, p.totals.distribution, p.totals.freight], [3500, EGP(54750), EGP(500)]);
  bookAgrees(b.s);
});

test('المخزن على آخر اليوم ده، وتعديل يوم قديم بيغيّر الصفحات اللي بعده بس', () => {
  const { b, sell } = example();
  const a = sell(); sell({ date: '2026-12-15', kg: T(3) });
  assert.deepEqual(['12', '13', '15'].map(d => left(feedPage(b.s, `2026-12-${d}`))), [10000, 7500, 4500]);
  b.do('edit', { id: a.id, kg: T(2) });
  assert.deepEqual(['12', '13', '15'].map(d => left(feedPage(b.s, `2026-12-${d}`))), [10000, 8000, 5000]);
  bookAgrees(b.s);
});

test('الخامات الباقية آخر كل يوم: قبل التشغيلة كاملة وبعدها الباقي', () => {
  const { b } = example();
  assert.deepEqual(mats(feedPage(b.s, '2026-12-10')), { 'دُرة': 20000, 'صويا': 2000 });
  assert.deepEqual(mats(feedPage(b.s, '2026-12-12')), { 'دُرة': 13000 });
  assert.equal(feedPage(b.s, '2026-12-12').batches.length, 1);
});

test('المرتجع في يومه وبسعره، والعلف يرجع للمخزن', () => {
  const { b, sell } = example(), a = sell();
  b.do('feedReturn', { date: '2026-12-16', saleId: a.id, kg: T(1), price: EGP(15000) });
  const p = feedPage(b.s, '2026-12-16');
  assert.deepEqual([p.totals.distribution, p.totals.feedKg, left(p), p.out[0].saleDate], [-EGP(15000), -1000, 8500, '2026-12-13']);
  assert.equal(feedPage(b.s, '2026-12-13').totals.distribution, EGP(38750));
  bookAgrees(b.s);
});

test('الزيادة عن التشغيلة: المتبقي صفر مش سالب، وتوزيعة قبل تاريخ تشغيلتها بتتخصم أول ما تظهر', () => {
  const { b, sell } = example();
  sell({ kg: T(10.2) });
  assert.equal(left(feedPage(b.s, '2026-12-13')), 0);
  sell({ date: '2026-12-11', kg: T(1) });
  assert.equal(left(feedPage(b.s, '2026-12-11')), 0);
  bookAgrees(b.s);
});

test('الهالك والتصفية كمية من غير مبلغ، ويوم من غير حركة مالوش صفحة', () => {
  const { b, corn, batch, sell } = example();
  sell();
  b.do('feedWaste', { date: '2026-12-14', line: corn.id, kg: T(3) });
  b.do('feedClear', { date: '2026-12-17', source: batch.id });
  assert.deepEqual(feedBookDays(b.s).map(d => d.date.slice(8)), ['10', '11', '12', '13', '14', '17']);
  const w = feedPage(b.s, '2026-12-14'), c = feedPage(b.s, '2026-12-17');
  assert.deepEqual([w.out[0].type, w.out[0].item, w.totals.distribution, mats(w)], ['feed_waste', corn.id, 0, { 'دُرة': 10000 }]);
  assert.deepEqual([c.out[0].kg, left(c), c.totals.distribution], [7500, 0, 0]);
  const e = feedPage(b.s, '2026-12-19');
  assert.deepEqual([e.out, e.lines, left(e)], [[], [], 0]);
  bookAgrees(b.s);
});

test('الملغي مابيظهرش، والبند من غير سعر بيتعد، والمكتب داخل في الوارد', () => {
  const b = feedBook();
  b.do('feedLine', { date: '2026-12-10', supplierId: 'v1', name: 'ردة', kg: T(2) });
  b.do('feedLine', { date: '2026-12-10', supplierId: 'OFFICE', name: 'نقل', amount: EGP(300) });
  const x = b.do('feedLine', { date: '2026-12-10', supplierId: 'v1', feedTypeId: 't2', kg: T(4), price: EGP(20000) });
  let p = feedPage(b.s, '2026-12-10');
  assert.deepEqual([p.lines.length, p.totals.unpriced, p.totals.office, p.totals.supply, left(p, 't2')], [3, 1, EGP(300), EGP(80300), 4000]);
  b.do('cancel', { id: x.id });
  p = feedPage(b.s, '2026-12-10');
  assert.deepEqual([p.lines.length, p.totals.supply, left(p, 't2')], [2, EGP(300), 0]);
  bookAgrees(b.s);
});

test('خامة اتباعت من غير تصنيع: سطر في التوزيع، وثمنها في إجمالي اليوم، وكميتها مش مع العلف', () => {
  const { b, corn, sell } = example();
  sell({ date: '2026-12-14', kg: T(1), driverId: undefined });
  const x = b.do('feedSale', { date: '2026-12-14', clientId: 'c2', source: corn.id, kg: T(4), price: EGP(12500) });
  let p = feedPage(b.s, '2026-12-14');
  assert.deepEqual([p.out[1].item, p.out[1].feedTypeId, p.totals.feedKg, p.totals.materialSales, p.totals.distribution, mats(p)], [corn.id, null, 1000, EGP(50000), EGP(65500), { 'دُرة': 9000 }]);
  b.do('feedReturn', { date: '2026-12-15', saleId: x.id, kg: T(1) });
  p = feedPage(b.s, '2026-12-15');
  assert.deepEqual([p.totals.materialSales, p.totals.feedKg, mats(p)], [-EGP(12500), 0, { 'دُرة': 10000 }]);
  bookAgrees(b.s);
});

test('دفعة المورد في يومها وبره إجمالي الوارد، ويوم مافيهوش غير دفعة ليه صفحة، ورصيد البداية مالوش', () => {
  const { b } = example();
  b.do('payFeedSupplier', { date: '2026-12-10', supplierId: 'v1', amount: EGP(90000) });
  b.do('payFeedSupplier', { date: '2026-12-18', supplierId: 'v2', amount: EGP(4000), note: 'نقدًا' });
  const p = feedPage(b.s, '2026-12-10'), q = feedPage(b.s, '2026-12-18');
  assert.deepEqual([p.payments.map(x => [x.supplierId, x.amount]), p.totals.paid, p.totals.supply], [[['v1', EGP(90000)]], EGP(90000), EGP(292000)]);
  assert.deepEqual([q.payments[0].note, q.totals.supply, q.lines], ['نقدًا', 0, []]);
  assert.deepEqual(feedBookDays(b.s).at(-1), { date: '2026-12-18', out: 0, in: 0, paid: 1, feedKg: 0 });
  bookAgrees(b.s);
});
