// العميل صاحب الحساب، والمزرعة علامة على الحركة عشان التمييز في التطليع.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { loads } from '../src/trips.js';
import { defaultFarm, statement } from '../src/derive.js';

const twoFarms = () => {
  const b = book();
  b.do('setEntity', { entityId: 'f3', kind: 'farm', clientId: 'c1', name: 'مزرعة جيم' });
  return b;
};
const row = (b, id) => b.s.idx.entities.get(id);

test('عميل جديد ييجي بمزرعة افتراضية في نفس العملية', () => {
  const b = book();
  const n = b.ledger.length;
  b.do('setEntity', { entityId: 'c9', kind: 'client', name: 'عميل جديد' });
  assert.equal(b.ledger.length, n + 2);
  assert.equal(b.ledger.at(-1).opId, b.ledger.at(-2).opId);
  const f = defaultFarm(b.s, 'c9');
  assert.equal(f.name, 'عميل جديد');
  b.do('setEntity', { entityId: 'c9', phone: '0' });
  assert.equal(b.ledger.length, n + 3, 'تعديل العميل مايعملش مزرعة تانية');
});

test('من غير ما تختار مزرعة: الافتراضية، ولو اخترت مزرعة العميل يتعرف منها', () => {
  const b = twoFarms();
  assert.equal(b.do('sale', sale({ farmId: undefined, clientId: 'c1' })).farmId, 'f1');
  assert.equal(b.do('sale', sale({ farmId: 'f3' })).clientId, 'c1');
  assert.throws(() => b.do('sale', sale({ clientId: 'c2', farmId: 'f3' })), /مش بتاعة العميل/);
  assert.throws(() => b.do('sale', sale({ farmId: undefined })), /clientId/);
});

test('رصيد واحد وتصفية واحدة للعميل بكل مزارعه', () => {
  const b = twoFarms();
  b.do('sale', sale({ amount: EGP(60000) }));
  b.do('sale', sale({ farmId: 'f3', amount: EGP(40000) }));
  b.do('expense', { farmId: 'f3', amount: EGP(1000), note: 'عمال' });
  b.do('settle', settle());
  assert.equal(b.cash('c1'), EGP(100000 - 1000 - 4150));
  assert.equal(b.cash('f3'), 0, 'المزرعة مالهاش رصيد لوحدها');
  assert.equal(b.s.cycles.get('c1').sales.length, 0);
  assert.deepEqual(statement(b.s, 'c1').map(r => r.farmId), ['f1', 'f3', 'f3', undefined]);
});

test('مزرعة افتراضية واحدة دايماً، وتتغيّر من غير ما القديم يتأثر', () => {
  const b = twoFarms();
  const x = b.do('sale', sale({ farmId: undefined, clientId: 'c1' }));
  assert.throws(() => b.do('setEntity', { entityId: 'f1', isDefault: false }), /افتراضية/);
  assert.throws(() => b.do('removeEntity', { entityId: 'f1' }), /افتراضية/);
  b.do('setEntity', { entityId: 'f3', isDefault: true });
  assert.equal(defaultFarm(b.s, 'c1').entityId, 'f3');
  assert.equal(row(b, 'f1').isDefault, false);
  assert.equal(defaultFarm(b.s, 'c2').entityId, 'f2');
  assert.equal(b.s.idx.recs.get(x.id).farmId, 'f1');
  b.do('removeEntity', { entityId: 'f1' });
  b.do('edit', { id: x.id, note: 'بيان' });
  assert.throws(() => b.do('setEntity', { entityId: 'f3', clientId: 'c2' }), /مايتغيّرش/);
});

test('تعديل المزرعة: لنفس العميل مسموح بعد التصفية، ولعميل تاني لأ', () => {
  const b = twoFarms();
  const x = b.do('sale', sale());
  b.do('settle', settle());
  const y = b.do('edit', { id: x.id, farmId: 'f3' });
  assert.deepEqual([y.farmId, y.clientId], ['f3', 'c1']);
  assert.equal(b.cash('c1'), EGP(95850));
  assert.throws(() => b.do('edit', { id: y.id, farmId: 'f2' }), /عميل/);
  const z = b.do('sale', sale());
  assert.equal(b.do('edit', { id: z.id, clientId: 'c2' }).farmId, 'f2', 'عميل جديد ياخد مزرعته الافتراضية');
});

test('مرات التطليع: لكل يوم وسواق ومزرعة، بحالة الرحلة', () => {
  const b = twoFarms();
  const L = o => sale({ driverId: 'd1', boxes: 10, amount: EGP(1000), ...o });
  b.do('sale', L()); b.do('sale', L({ merchantId: 'm2', amount: 0 }));
  b.do('sale', L({ farmId: 'f3' }));
  b.do('sale', L({ farmId: 'f2' }));
  b.do('sale', L({ driverId: undefined, date: '2026-12-10' }));
  b.do('confirmTrip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(700) });
  b.do('dismissTrip', { driverId: 'd1', farmId: 'f3' });
  const c1 = loads(b.s, { clientId: 'c1' });
  assert.deepEqual(c1.map(l => [l.date, l.farmId, l.boxes, l.amount, l.drafts, l.trip]), [
    ['2026-12-10', 'f1', 10, EGP(1000), 0, 'none'],
    ['2026-12-20', 'f1', 20, EGP(1000), 1, 'confirmed'],
    ['2026-12-20', 'f3', 10, EGP(1000), 0, 'dismissed'],
  ]);
  assert.equal(loads(b.s, { farmId: 'f2' })[0].trip, 'pending');
  assert.equal(loads(b.s, { clientId: 'c1', from: '2026-12-15', to: '2026-12-31' }).length, 2);
});

test('عهدة البكش على العميل، والمزرعة مكتوبة على الحركة', () => {
  const b = twoFarms();
  const x = b.do('box', { from: 'WH', to: 'c1', toFarmId: 'f3', intact: 50 });
  b.do('sale', sale({ boxes: 20 }));
  assert.equal(b.box('c1').intact, 30);
  assert.equal(x.toFarmId, 'f3');
  assert.equal(b.do('box', { from: 'c1', to: 'WH', intact: 5 }).fromFarmId, 'f1');
  assert.throws(() => b.do('box', { from: 'WH', to: 'c1', toFarmId: 'f2', intact: 1 }), /مش بتاعة العميل/);
  assert.throws(() => b.do('box', { from: 'WH', to: 'f1', intact: 1 }), /عهدة/);
  assert.throws(() => b.do('openCash', { entityId: 'f1', amount: 5 }), /رصيد/);
});
