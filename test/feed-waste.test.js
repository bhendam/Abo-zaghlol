// هالك الخامات: خامة ماتدخلش تشغيلة بتخرج من الفاضل بقيمتها، والتوريد والصافي وحساب المورد زي ما هم.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { feedBook, example, T } from './feed-helpers.js';
import { feedNet, feedBatchWeight, feedSupplies, feedAlerts } from '../src/feed.js';
import { exportBook, planImport } from '../src/backup.js';
import { chain } from '../src/chain.js';

const code = (c, max) => e => e.code === c && (max === undefined || e.max === max);

test('جزء من بند: يخرج من الفاضل بنصيبه، والتوريد والصافي وحساب المورد وتكلفة التشغيلة زي ما هم', () => {
  const { b, corn, batch } = example(), was = [b.owed('v1'), feedNet(b.s).net, feedNet(b.s).supply, b.source(batch.id).cost];
  const w = b.do('feedWaste', { line: corn.id, kg: T(3), date: '2026-12-15', note: 'هالك' });
  assert.deepEqual([b.line(corn.id).left, b.line(corn.id).leftAmount, b.line(corn.id).wasted], [T(10), EGP(120000), T(3)]);
  assert.equal(b.s.feed.wastes.get(w.id).amount, EGP(36000));
  assert.equal(feedNet(b.s).waste, EGP(36000));
  assert.equal(feedNet(b.s).stock.materials.cost, EGP(120000));
  assert.deepEqual([b.owed('v1'), feedNet(b.s).net, feedNet(b.s).supply, b.source(batch.id).cost], was);
  assert.equal(feedNet(b.s, { from: '2026-12-16' }).waste, 0);
  assert.equal(feedNet(b.s, { to: '2026-12-14' }).stock.materials.kg, T(13));
});

test('من غير كمية: كل الفاضل، ومابيظهرش في المتاح للتشغيلة', () => {
  const { b, corn, soy } = example(), w = b.do('feedWaste', { line: corn.id, date: '2026-12-15' });
  assert.equal(w.kg, T(13));
  assert.ok(!feedSupplies(b.s, { free: true }).some(l => l.id === corn.id));
  assert.throws(() => b.do('feedWaste', { line: corn.id, date: '2026-12-15' }), code('EMPTY'));
  assert.throws(() => b.do('feedWaste', { line: soy.id, kg: 1, date: '2026-12-15' }), code('WASTE', 0)); // متاخد كله في تشغيلة
});

test('أكبر من الفاضل، وقبل التوريد، وخدمة، وعلف جاهز: مرفوضين', () => {
  const { b, corn, fee } = example(), ready = b.do('feedLine', { supplierId: 'v1', feedTypeId: 't2', kg: T(1), price: EGP(100), date: '2026-12-10' });
  assert.throws(() => b.do('feedWaste', { line: corn.id, kg: T(13) + 1, date: '2026-12-15' }), code('WASTE', T(13)));
  assert.throws(() => b.do('feedWaste', { line: corn.id, kg: 1, date: '2026-12-09' }), code('WASTE'));
  assert.throws(() => b.do('feedWaste', { line: corn.id, qty: 1, date: '2026-12-15' }), code('WASTE'));
  assert.throws(() => b.do('feedWaste', { line: fee.id, kg: 1, date: '2026-12-15' }), code('WASTE'));
  assert.throws(() => b.do('feedWaste', { line: ready.id, kg: 1, date: '2026-12-15' }), code('WASTE'));
  assert.throws(() => b.do('feedWaste', { line: 'مش موجود', kg: 1, date: '2026-12-15' }), code('TARGET'));
});

test('تعديل وإلغاء وتراجع: الكمية ترجع، والبند مقفول طول ما منه هالك', () => {
  const { b, corn } = example(), w = b.do('feedWaste', { line: corn.id, kg: T(3), date: '2026-12-15' });
  assert.throws(() => b.do('cancel', { id: corn.id }), code('USED'));
  assert.throws(() => b.do('edit', { id: corn.id, kg: null, unit: 'kilo', qty: 5 }), code('USED'));
  b.do('edit', { id: corn.id, price: EGP(10000) });
  assert.equal(feedNet(b.s).waste, EGP(30000));
  const e = b.do('edit', { id: w.id, kg: T(13) });
  assert.equal(b.line(corn.id).left, 0);
  assert.throws(() => b.do('edit', { id: e.id, kg: T(13) + 1 }), code('WASTE', T(13)));
  b.do('cancel', { id: e.id });
  assert.deepEqual([b.line(corn.id).left, feedNet(b.s).waste], [T(13), 0]);
  b.do('feedWaste', { line: corn.id, kg: 5, date: '2026-12-15' });
  b.do('undo', { opId: b.s.idx.lastOp });
  assert.equal(b.line(corn.id).left, T(13));
});

test('بالكيلو وبالوحدة، والهالك مش في وزن التشغيلة المقترح ولا مسموح ياخده جزء «الباقي كله» بعد ما يخلص', () => {
  const b = feedBook(), bag = b.do('feedLine', { supplierId: 'v1', name: 'شكاير', unit: 'piece', qty: 3, amount: EGP(100), date: '2026-12-10' }), vit = b.do('feedLine', { supplierId: 'v1', name: 'فيتامين', unit: 'kilo', qty: 5000, price: EGP(80), date: '2026-12-10' });
  for (let i = 0; i < 3; i++) b.do('feedWaste', { line: bag.id, qty: 1, date: '2026-12-11' });
  assert.equal(feedNet(b.s).waste, EGP(100)); // ٣ أتلات من غير قرش ضايع
  b.do('feedWaste', { line: vit.id, qty: 2000, date: '2026-12-11' });
  assert.equal(feedBatchWeight(b.s, [{ line: vit.id }]).kg, 3);
  assert.throws(() => b.do('feedBatch', { date: '2026-12-12', feedTypeId: 't1', kg: 10, parts: [{ line: bag.id }] }), code('PARTS'));
  const x = b.do('feedBatch', { date: '2026-12-12', feedTypeId: 't1', kg: 3, parts: [{ line: vit.id }] });
  assert.equal(b.source(x.id).cost, EGP(240));
  assert.equal(feedAlerts(b.s).know.items.length, 0);
});

test('النسخة الاحتياطية بترجع بالهالك', async () => {
  const { b, corn } = example(); b.do('feedWaste', { line: corn.id, kg: T(3), date: '2026-12-15' });
  const back = await planImport([], exportBook(await chain('', b.ledger)));
  assert.equal(back.filter(r => r.type === 'feed_waste').length, 1);
});
