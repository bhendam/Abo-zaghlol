// سواق التلج، البكش الفاضي من مزرعة لمبيع، والمعاينة قبل الحفظ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { loads, tripSuggestions, unassignedCosts } from '../src/trips.js';
import { boxKind, iceStatement } from '../src/derive.js';
import { preview } from '../src/preview.js';
import * as ops from '../src/ops.js';

const ice = (o = {}) => ({ factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50), ...o });
const one = { driverId: 'd1', farmId: 'f1', date: '2026-12-20' };
const look = (b, name, input, opts) => preview(b.ledger, ops[name](b.s, input, b.ctx(), opts));

test('السواق على التلج بيان بس: مافيش اقتراح رحلة ولا رصيد', () => {
  const b = book();
  const x = b.do('ice', ice({ driverId: 'd1' }));
  assert.equal(x.driverId, 'd1');
  assert.equal(b.cash('d1'), 0);
  assert.equal(b.cash('f1'), -EGP(500));
  assert.equal(tripSuggestions(b.s).length, 0);
  assert.throws(() => b.do('confirmTrip', { ...one, supplierFare: EGP(700) }), e => e.code === 'NO_SUGGESTION');
  b.do('sale', sale({ driverId: 'd1' }));
  assert.equal(tripSuggestions(b.s).length, 1, 'الاقتراح من البيعة بس');
});

test('التلج جوه تطليعة نفس المزرعة ونفس اليوم، ومايتعدّش مرتين', () => {
  const b = book();
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' });
  b.do('sale', sale({ driverId: 'd1' }));
  const a = b.do('ice', ice());
  const c = b.do('ice', ice({ driverId: 'd2', qty: 5 }));
  b.do('ice', ice({ farmId: 'f2' }));
  b.do('ice', ice({ date: '2026-12-19' }));
  assert.deepEqual(loads(b.s).map(l => [l.ice, l.iceQty]), [[[a.id, c.id], 15]], 'تطليعة واحدة: كل تلج اليوم فيها');
  assert.equal(unassignedCosts(b.s).length, 0, 'يوم من غير تطليعة مالوش اختيار');
  b.do('sale', sale({ driverId: 'd2' }));
  assert.deepEqual(loads(b.s).map(l => [l.driverId, l.iceQty]), [['d1', 0], ['d2', 5]], 'تطليعتين: التلج مع سواقه');
  assert.deepEqual(unassignedCosts(b.s).map(r => r.id), [a.id], 'من غير سواق: مانخمّنش');
  assert.equal(unassignedCosts(b.s, { farmId: 'f2' }).length, 0);
  b.do('sale', sale({ driverId: undefined }));
  assert.equal(unassignedCosts(b.s).length, 1, 'ولا حتى مع تطليعة من غير سواق');
  b.do('edit', { id: a.id, driverId: 'd1' });
  assert.equal(unassignedCosts(b.s).length, 0);
  assert.equal(loads(b.s)[0].iceQty, 10, 'اختيار السواق هو اللي بيحطه');
  assert.equal(loads(b.s, { driverId: 'd2' })[0].iceQty, 5);
});

test('كشف المصنع: مين أخد إيه لأنهي مزرعة، والرصيد بعد كل سطر', () => {
  const b = book();
  b.do('openCash', { entityId: 'i1', amount: EGP(100), date: '2026-12-01' });
  b.do('ice', ice({ driverId: 'd1', date: '2026-12-05' }));
  b.do('ice', ice({ driverId: 'd1', date: '2026-12-10', qty: 20, farmPrice: EGP(60) }));
  b.do('ice', ice({ farmId: 'f2', date: '2026-12-11', qty: 4 }));
  b.do('payFactory', { factoryId: 'i1', amount: EGP(600), date: '2026-12-12' });
  const all = iceStatement(b.s, 'i1', { from: '2026-12-10', to: '2026-12-31' });
  assert.deepEqual(all.rows.map(r => [r.type, r.date, r.driverId, r.farmId, r.qty, r.amount, r.after]), [
    ['ice', '2026-12-10', 'd1', 'f1', 20, EGP(1000), EGP(1600)],
    ['ice', '2026-12-11', undefined, 'f2', 4, EGP(200), EGP(1800)],
    ['factory_payment', '2026-12-12', undefined, undefined, undefined, -EGP(600), EGP(1200)],
  ]);
  assert.deepEqual([all.opening, all.closing, all.qty, all.iceAmount], [EGP(600), EGP(1200), 24, EGP(1200)]);
  assert.equal(all.closing, b.cash('i1'));
  const d = iceStatement(b.s, 'i1', { driverId: 'd1' });
  assert.deepEqual([d.rows.length, d.qty, d.iceAmount], [2, 30, EGP(1500)]);
  assert.deepEqual([d.opening, d.closing, d.rows[0].after], [null, null, null], 'مع الفلتر مافيش رصيد، لأنه يبقى ناقص');
  assert.equal(iceStatement(b.s, 'i1', { farmId: 'f2' }).qty, 4);
});

test('بكش فاضي من مزرعة لمبيع: العدد يتنقل ومافيش بيعة ولا فلوس', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'f1', intact: 50 });
  const x = b.do('box', { from: 'f1', to: 'm1', intact: 20, driverId: 'd1' });
  assert.deepEqual([b.box('f1').intact, b.box('m1').intact, b.box('WH').intact], [30, 20, -50]);
  assert.deepEqual(b.s.totals, { farm: 0, merchant: 0, driver: 0, factory: 0 });
  assert.equal(b.s.cycles.get('f1').sales.length, 0);
  assert.equal(tripSuggestions(b.s).length, 0);
  assert.equal(boxKind(b.s, x), 'farm_to_merchant');
});

test('اسم حركة البكش من الطرفين', () => {
  const b = book();
  const k = (from, to) => boxKind(b.s, { from, to });
  assert.deepEqual([k('WH', 'f1'), k('WH', 'm1'), k('f1', 'WH'), k('m1', 'WH'), k('m1', 'f1'), k('f1', 'f2'), k('m1', 'm2'), k('#PURCHASE', 'WH'), k('WH', '#RECYCLE'), k('m1', '#LOSS')],
    ['warehouse_to_farm', 'warehouse_to_merchant', 'farm_to_warehouse', 'merchant_to_warehouse', 'merchant_to_farm', 'farm_to_farm', 'merchant_to_merchant', 'purchase_to_warehouse', 'warehouse_to_recycle', 'merchant_to_loss']);
});

test('معاينة: كل طرف قبل وبعد، والسالب متعلّم، ومافيش حاجة اتحفظت', () => {
  const b = book();
  b.do('box', { from: '#PURCHASE', to: 'WH', intact: 100 });
  b.do('box', { from: 'WH', to: 'f1', intact: 30 });
  const n = b.ledger.length;
  const p = look(b, 'box', { from: 'f1', to: 'm1', intact: 40 });
  assert.deepEqual(p.boxes, [
    { loc: 'f1', before: { intact: 30, damaged: 0 }, after: { intact: -10, damaged: 0 }, belowZero: true },
    { loc: 'm1', before: { intact: 0, damaged: 0 }, after: { intact: 40, damaged: 0 }, belowZero: false },
  ]);
  assert.equal(b.ledger.length, n);
  assert.equal(look(b, 'box', { from: 'f1', to: 'm1', intact: 30 }).boxes[0].belowZero, false, 'صفر مش سالب');
  assert.equal(look(b, 'box', { from: 'WH', to: '#RECYCLE', damaged: 1 }).boxes[0].belowZero, true, 'تالف المخزن كمان');
});

test('معاينة بيعة وتعديل: البكش والفلوس، ورجوع من السالب مش تنبيه', () => {
  const b = book();
  const x = b.do('sale', sale({ boxes: 10 }));
  const p = look(b, 'edit', { id: x.id, boxes: 4, amount: EGP(90000) });
  assert.deepEqual(p.boxes.map(r => [r.loc, r.before.intact, r.after.intact, r.belowZero]), [['f1', -10, -4, false], ['m1', 10, 4, false]]);
  assert.deepEqual(p.cash, [{ id: 'f1', before: EGP(100000), after: EGP(90000) }, { id: 'm1', before: EGP(100000), after: EGP(90000) }]);
  assert.throws(() => look(b, 'box', { from: 'f1', to: 'm1', intact: 0 }), /عدد/);
});

test('معاينة حركة قديمة قبل جرد: الرصيد بعد الجرد ثابت', () => {
  const b = book();
  b.do('audit', { loc: 'f1', intact: 20, date: '2026-12-10' });
  const p = look(b, 'box', { from: 'f1', to: 'm1', intact: 5, date: '2026-12-05' });
  assert.deepEqual(p.boxes.map(r => r.loc), ['m1']);
});
