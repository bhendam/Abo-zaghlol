// سعرين للتلج على بيانات المصنع: الشراء، وسعر العميل في المصاريف. اقتراح يتعدّل قبل الحفظ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { iceStatement } from '../src/derive.js';
import { iceSuggestion } from '../src/trips.js';

const priced = () => {
  const b = book();
  b.do('setEntity', { entityId: 'i1', price: EGP(50), farmPrice: EGP(55) });
  b.do('setEntity', { entityId: 'i2', kind: 'factory', name: 'مصنع باء', price: EGP(45) });
  return b;
};

test('السعرين بييجوا من المصنع، ويتعدّلوا في الحركة', () => {
  const b = priced();
  b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10 });
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(500), -EGP(550)]);
  b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(52), farmPrice: EGP(60) });
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(1020), -EGP(1150)]);
  b.ice({ factoryId: 'i2', farmId: 'f2', qty: 2 });
  assert.equal(b.cash('f2'), -EGP(90), 'مصنع من غير سعر عميل: سعر الشراء');
});

test('تغيير سعر المصنع مايغيّرش القديم، والكشف بسعر الشراء بس', () => {
  const b = priced();
  b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10 });
  b.do('setEntity', { entityId: 'i1', price: EGP(80), farmPrice: EGP(90) });
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(500), -EGP(550)]);
  const [row] = iceStatement(b.s, 'i1').rows;
  assert.deepEqual([row.price, row.amount, 'farmPrice' in row], [EGP(50), EGP(500), false]);
});

test('من غير سعر في المصنع ولا في الحركة: يترفض', () => {
  const b = book();
  assert.throws(() => b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10 }), /سعر/);
  assert.throws(() => b.do('setEntity', { entityId: 'm1', farmPrice: 5 }), /المصنع/);
  assert.throws(() => b.do('setEntity', { entityId: 'm1', price: 5 }), /المصنع/);
});

test('اقتراح التلج في التطليع: المصنع وسعر العميل بس، من غير رصيد، والعدد يتكتب', () => {
  const b = priced();
  b.do('sale', sale({ driverId: 'd1' }));
  assert.deepEqual(iceSuggestion(b.s, 'f1', '2026-12-20'), { factoryId: undefined, farmPrice: undefined, recorded: 0, none: false }, 'مصنعين ومافيش سابقة: يختار');
  b.do('ice', { factoryId: 'i2', farmId: 'f2', qty: 3, date: '2026-12-18' });
  assert.equal(iceSuggestion(b.s, 'f1', '2026-12-20').factoryId, 'i2', 'آخر مصنع اتعاملت معاه');
  b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 4, date: '2026-12-10' });
  const g = iceSuggestion(b.s, 'f1', '2026-12-20');
  assert.deepEqual(g, { factoryId: 'i1', farmPrice: EGP(55), recorded: 0, none: false }, 'آخر مصنع للمزرعة نفسها أولى');
  const before = b.cash('f1');
  assert.throws(() => b.do('ice', { ...g, recorded: undefined, none: undefined, farmId: 'f1' }), /qty/);
  assert.equal(b.cash('f1'), before);
  b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 7 });
  assert.equal(iceSuggestion(b.s, 'f1', '2026-12-20').recorded, 7, 'عشان مايتسجّلش مرتين');
  b.do('setEntity', { entityId: 'i1', archived: true });
  assert.equal(iceSuggestion(b.s, 'f1', '2026-12-20').factoryId, 'i2');
});

test('سعر الشراء يتعدّل من ناحية المصنع، وحساب العميل ثابت حتى بعد التصفية', () => {
  const b = priced();
  const x = b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10, farmPrice: EGP(60) });
  assert.equal(b.cash('i1'), EGP(500), 'سعر الشراء من بيانات المصنع لوحده');
  const y = b.do('edit', { id: x.id, supplierPrice: EGP(48) });
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(480), -EGP(600)]);
  b.do('sale', sale());
  b.do('settle', { farmId: 'f1', num: 4, den: 96 });
  b.do('edit', { id: y.id, supplierPrice: EGP(47) });
  assert.equal(b.cash('i1'), EGP(470));
  assert.equal(b.s.settlements[0].pending, null, 'التصفية مالهاش دعوة بسعر الشراء');
});
