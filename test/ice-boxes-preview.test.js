// سواق التلج، البكش الفاضي من مزرعة لمبيع، والمعاينة قبل الحفظ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { loads, tripSuggestions, tripWarnings } from '../src/trips.js';
import { boxKind } from '../src/derive.js';
import { preview } from '../src/preview.js';
import * as ops from '../src/ops.js';

const ice = (o = {}) => ({ factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50), ...o });
const one = { driverId: 'd1', farmId: 'f1', date: '2026-12-20' };
const look = (b, name, input, opts) => preview(b.ledger, ops[name](b.s, input, b.ctx(), opts));

test('سواق على التلج: اقتراح بس، ومن غير سواق مافيش اقتراح', () => {
  const b = book();
  b.do('ice', ice());
  assert.equal(tripSuggestions(b.s).length, 0);
  const x = b.do('ice', ice({ driverId: 'd1' }));
  assert.equal(b.cash('d1'), 0);
  assert.equal(b.cash('f1'), -EGP(1000));
  assert.deepEqual(tripSuggestions(b.s).map(t => [t.driverId, t.farmId, t.ice]), [['d1', 'f1', [x.id]]]);
  assert.equal(loads(b.s).length, 0, 'التلج لوحده مش تطليعة');
  b.do('confirmTrip', { ...one, supplierFare: EGP(700) });
  assert.equal(b.cash('d1'), EGP(700));
  assert.throws(() => b.do('settle', settle()), /مافيش/);
});

test('تلج وتطليع لنفس السواق والمزرعة واليوم: رحلة واحدة', () => {
  for (const iceFirst of [true, false]) {
    const b = book();
    if (iceFirst) b.do('ice', ice({ driverId: 'd1' }));
    b.do('sale', sale({ driverId: 'd1', boxes: 5 }));
    if (!iceFirst) b.do('confirmTrip', { ...one, supplierFare: EGP(700) });
    if (!iceFirst) b.do('ice', ice({ driverId: 'd1' }));
    else {
      assert.equal(tripSuggestions(b.s).length, 1);
      b.do('confirmTrip', { ...one, supplierFare: EGP(700) });
    }
    assert.equal(tripSuggestions(b.s).length, 0);
    assert.equal(b.cash('d1'), EGP(700));
    assert.equal(loads(b.s)[0].sales.length, 1);
  }
  const b = book();
  b.do('ice', ice({ driverId: 'd1', date: '2026-12-19' }));
  b.do('sale', sale({ driverId: 'd1' }));
  assert.equal(tripSuggestions(b.s).length, 2, 'يومين مختلفين رحلتين');
});

test('البيعة اتلغت والتلج لسه بنفس السواق: الرحلة المؤكدة سليمة', () => {
  const b = book();
  const i = b.do('ice', ice({ driverId: 'd1' })), x = b.do('sale', sale({ driverId: 'd1' }));
  const t = b.do('confirmTrip', { ...one, supplierFare: EGP(700) });
  b.do('cancel', { id: x.id });
  assert.equal(tripWarnings(b.s).length, 0);
  b.do('edit', { id: i.id, driverId: null });
  assert.deepEqual(tripWarnings(b.s).map(w => w.id), [t.id]);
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

test('«مافيش رحلة» على التلج الصبح ماتلغيش رحلة تطليع اتسجّل بعدها', () => {
  const b = book();
  b.do('ice', ice({ driverId: 'd1' }));
  b.do('dismissTrip', one);
  assert.equal(tripSuggestions(b.s).length, 0);
  b.do('sale', sale({ driverId: 'd1' }));
  assert.equal(tripSuggestions(b.s).length, 1);
  b.do('dismissTrip', one);
  b.do('sale', sale({ driverId: 'd1', merchantId: 'm2' }));
  assert.equal(tripSuggestions(b.s).length, 0, 'نفس التطليعة اتقال عليها خلاص');
});
