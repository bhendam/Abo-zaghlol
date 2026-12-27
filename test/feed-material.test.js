// بيع الخامات زي ما هي: اللي مادخلش تشغيلة بيتوزّع على العميل من نفس بنده، والتلاتة (تشغيل وبيع وهالك) مايزيدوش عن المشترى.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { feedBook, example, T } from './feed-helpers.js';
import { feedNet, feedClient, feedSupplies, feedBatchWeight } from '../src/feed.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive } from '../src/derive.js';
import { chain } from '../src/chain.js';

const code = (c, max) => e => e.code === c && (max === undefined || e.max === max);
// الدُرة ٢٠ طن بـ ١٢٠٠٠، منها ٧ في تشغيلة
const setup = () => { const x = example(), sell = (o = {}) => x.b.do('feedSale', { date: '2026-12-14', clientId: 'c1', source: x.corn.id, kg: T(3), price: EGP(13000), ...o }); return { ...x, sell }; };

test('جزء تشغيل وجزء بيع وجزء هالك: كل واحد بنصيبه، والصافي هو التوزيع ناقص التوريد', () => {
  const { b, corn, batch, sell } = setup(), was = feedNet(b.s), cost = b.source(batch.id).cost, owed = b.owed('v1');
  sell({ trips: [{ driverId: 'd1', freight: EGP(500) }] });
  b.do('feedWaste', { line: corn.id, kg: T(4), date: '2026-12-15' });
  const l = b.line(corn.id), n = feedNet(b.s);
  assert.deepEqual([l.sold, l.soldCost, l.revenue, l.wasted, l.left, l.leftAmount], [T(3), EGP(36000), EGP(39000), T(4), T(6), EGP(72000)]);
  assert.equal(b.left(), EGP(39500));
  assert.deepEqual([n.sales - was.sales, n.materials, n.supply, n.net - was.net, n.waste, n.stock.materials.cost], [EGP(39000), EGP(39000), was.supply, EGP(39000), EGP(48000), EGP(72000)]);
  assert.deepEqual([b.source(batch.id).cost, b.owed('v1')], [cost, owed]);
  assert.equal(feedNet(b.s, { to: '2026-12-13' }).stock.materials.kg, T(13));
});

test('أكبر من الفاضل مرفوض، في البيع وفي الهالك وفي «الباقي كله»', () => {
  const { b, corn, soy, sell } = setup();
  assert.throws(() => sell({ kg: T(13) + 1 }), code('MATERIAL', T(13)));
  assert.throws(() => sell({ source: soy.id, kg: 1 }), code('MATERIAL', 0)); // متاخدة كلها في تشغيلة
  const s = sell({ kg: T(10) });
  assert.throws(() => b.do('feedWaste', { line: corn.id, kg: T(3) + 1, date: '2026-12-15' }), code('WASTE', T(3)));
  assert.equal(b.do('feedWaste', { line: corn.id, date: '2026-12-15' }).kg, T(3));
  assert.throws(() => b.do('feedBatch', { date: '2026-12-15', feedTypeId: 't2', parts: [{ line: corn.id }] }), code('PARTS'));
  assert.ok(!feedSupplies(b.s, { free: true }).some(l => l.id === corn.id));
  assert.throws(() => b.do('edit', { id: s.id, kg: T(11) }), code('MATERIAL', T(10)));
  b.do('edit', { id: s.id, kg: T(9) });
  assert.equal(b.line(corn.id).left, T(1));
});

test('التشغيلة بتاخد «الباقي كله» بعد المبيع، ووزنها المقترح زيه', () => {
  const { b, corn, sell } = setup();
  sell({ kg: T(5) });
  assert.equal(feedBatchWeight(b.s, [{ line: corn.id }]).kg, T(8));
  const r = b.do('feedBatch', { date: '2026-12-15', feedTypeId: 't2', kg: T(8), parts: [{ line: corn.id }] });
  assert.equal(b.source(r.id).cost, EGP(96000));
  assert.throws(() => sell({ kg: 1 }), code('MATERIAL', 0));
});

test('مرتجع وتعديل وإلغاء: الكمية بترجع لنفس البند، والنقل يفضل', () => {
  const { b, corn, sell } = setup(), s = sell({ trips: [{ driverId: 'd1', freight: EGP(500) }] });
  const back = b.do('feedReturn', { saleId: s.id, kg: T(1), date: '2026-12-15' });
  assert.deepEqual([b.line(corn.id).left, b.line(corn.id).returned, b.line(corn.id).soldCost], [T(11), T(1), EGP(24000)]);
  assert.equal(b.left(), EGP(26500));
  assert.equal(feedNet(b.s).materials, EGP(26000));
  assert.throws(() => b.do('feedReturn', { saleId: s.id, kg: T(2) + 1, date: '2026-12-15' }), code('RETURN', T(2)));
  assert.throws(() => b.do('cancel', { id: s.id }), code('USED'));
  // اللي رجع اتباع تاني، فإلغاء المرتجع أو تقليله كان هيبيع نفس الكمية مرتين
  const again = sell({ kg: T(11), clientId: 'c2' });
  assert.throws(() => b.do('cancel', { id: back.id }), code('MATERIAL', 0));
  assert.throws(() => b.do('edit', { id: back.id, kg: T(.5) }), code('MATERIAL', 0));
  b.do('cancel', { id: again.id });
  b.do('cancel', { id: back.id });
  b.do('cancel', { id: s.id });
  assert.deepEqual([b.line(corn.id).left, b.line(corn.id).sold, b.left()], [T(13), 0, 0]);
});

test('كيلو ووحدة: الكمية والسعر بوحدة البند، والعلف في حساب العميل مابيتخلطش بيهم', () => {
  const b = feedBook(), mix = b.do('feedLine', { supplierId: 'v1', name: 'بريمكس', unit: 'kilo', qty: 50000, price: EGP(80), date: '2026-12-10' }), bags = b.do('feedLine', { supplierId: 'v1', name: 'شكاير فاضية', unit: 'piece', qty: 200, price: EGP(6), date: '2026-12-10' });
  const at = { date: '2026-12-12', clientId: 'c1' };
  const k = b.do('feedSale', { ...at, source: mix.id, qty: 12500, price: EGP(100) }), p = b.do('feedSale', { ...at, source: bags.id, qty: 30, price: EGP(8) });
  assert.deepEqual([k.unit, p.unit, b.left()], ['kilo', 'piece', EGP(1250 + 240)]);
  b.do('feedReturn', { saleId: k.id, qty: 2500, date: '2026-12-13' });
  assert.deepEqual([b.left(), b.line(mix.id).left, b.line(bags.id).left], [EGP(1000 + 240), 40000, 170]);
  const c = feedClient(b.s, 'c1');
  assert.deepEqual([c.totals.kg, c.totals.returnedKg, c.totals.materials, c.totals.materialGrams, c.totals.amount], [0, 0, EGP(1240), 10000, EGP(1240)]);
  assert.deepEqual([c.rows[0].material, c.rows[0].unit, c.rows[0].qty], ['بريمكس', 'kilo', 12500]);
  assert.throws(() => b.do('feedSale', { ...at, source: mix.id, kg: 5, price: 1 }), code('FIELD'));
  assert.throws(() => b.do('feedReturn', { saleId: p.id, kg: 1, date: '2026-12-13' }), code('FIELD'));
  assert.throws(() => b.do('edit', { id: k.id, source: bags.id, qty: 100, unit: 'piece' }), code('RETURN'));
  assert.equal(b.do('edit', { id: p.id, source: mix.id, qty: 1000, unit: 'kilo' }).qty, 1000);
  assert.equal(b.line(bags.id).left, 200);
});

test('محتاجة سعر، والخدمة والعلف الجاهز مايتباعوش بالطريقة دي، والبند المباع شكله ثابت', () => {
  const { b, corn, fee, sell } = setup();
  assert.throws(() => sell({ price: undefined }), code('FIELD'));
  assert.throws(() => sell({ source: fee.id }), code('SOURCE'));
  assert.throws(() => b.do('feedClear', { source: corn.id, kg: 1, date: '2026-12-15' }), code('SOURCE'));
  const free = b.do('feedLine', { supplierId: 'v1', name: 'ردة', kg: T(2), price: EGP(8000), date: '2026-12-10' });
  sell({ source: free.id, kg: T(1) });
  assert.throws(() => b.do('cancel', { id: free.id }), code('USED'));
  assert.throws(() => b.do('edit', { id: free.id, feedTypeId: 't1' }), code('USED'));
  assert.throws(() => b.do('edit', { id: free.id, kg: null, qty: 5, unit: 'piece' }), code('USED'));
  assert.equal(b.do('edit', { id: free.id, price: EGP(8100) }).price, EGP(8100));
  assert.equal(b.line(free.id).soldCost, EGP(8100));
});

test('طلب علف مابينقصش ببيع خامة، والنسخة بترجع بنفس الأرقام', async () => {
  const { b, sell } = setup();
  b.do('feedOrder', { date: '2026-12-12', clientId: 'c1', feedTypeId: 't1', kg: T(5) });
  const s = sell();
  b.do('feedReturn', { saleId: s.id, kg: T(1), date: '2026-12-15' });
  assert.equal(b.s.feed.orders[0].left, T(5));
  assert.deepEqual(derive(await planImport([], exportBook(await chain('', b.ledger)))).feed, b.s.feed);
});
