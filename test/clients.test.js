// العميل ليه مزرعة افتراضية وممكن مزارع تانية. الرصيد لكل مزرعة لوحدها، ومجموع العميل للعرض بس.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { loads } from '../src/trips.js';
import { defaultFarm, clientSummary } from '../src/derive.js';

const twoFarms = () => {
  const b = book();
  b.do('setEntity', { entityId: 'f3', kind: 'farm', clientId: 'c1', name: 'مزرعة جيم' });
  return b;
};
const ent = (b, id) => b.s.idx.entities.get(id);

test('عميل جديد ييجي بمزرعة افتراضية في نفس العملية', () => {
  const b = book();
  const n = b.ledger.length;
  b.do('setEntity', { entityId: 'c9', kind: 'client', name: 'عميل جديد' });
  assert.equal(b.ledger.length, n + 2);
  assert.equal(b.ledger.at(-1).opId, b.ledger.at(-2).opId);
  assert.equal(defaultFarm(b.s, 'c9').name, 'عميل جديد');
  b.do('setEntity', { entityId: 'c9', phone: '0' });
  assert.equal(b.ledger.length, n + 3, 'تعديل العميل مايعملش مزرعة تانية');
});

test('اختيار العميل بس يروح للمزرعة الافتراضية', () => {
  const b = twoFarms();
  assert.equal(b.do('sale', sale({ farmId: undefined, clientId: 'c1' })).farmId, 'f1');
  assert.equal(b.do('payFarm', { clientId: 'c1', amount: 5 }).farmId, 'f1');
  assert.equal(b.do('sale', sale({ clientId: 'c1', farmId: 'f3' })).farmId, 'f3');
  assert.throws(() => b.do('sale', sale({ clientId: 'c2', farmId: 'f3' })), /مش بتاعة العميل/);
  assert.throws(() => b.do('sale', sale({ farmId: undefined })), /farmId/);
  assert.throws(() => b.do('setEntity', { entityId: 'f8', kind: 'farm', name: 'من غير عميل' }), /عميل/);
});

test('كل مزرعة برصيدها وتصفيتها، ومجموع العميل للعرض ومابيخصمش مزرعة من مزرعة', () => {
  const b = twoFarms();
  b.do('sale', sale({ amount: EGP(100000) }));
  b.do('sale', sale({ farmId: 'f3', amount: EGP(40000) }));
  b.do('settle', settle());
  b.do('payFarm', { farmId: 'f3', amount: EGP(50000) });
  assert.equal(b.cash('f1'), EGP(95850));
  assert.equal(b.cash('f3'), -EGP(10000), 'مدينة، والتانية ليها فلوس');
  assert.equal(b.s.cycles.get('f3').sales.length, 1, 'تصفية الأولى مالمستش التانية');
  const c = clientSummary(b.s, 'c1');
  assert.equal(c.total, EGP(85850));
  assert.deepEqual(c.farms.map(f => [f.farmId, f.cash]), [['f1', EGP(95850)], ['f3', -EGP(10000)]]);
  assert.equal(b.s.totals.farm, EGP(85850), 'الإجمالي مايتعدّش مرتين');
  assert.throws(() => b.do('payFarm', { farmId: 'c1', amount: 5 }), /جهة/);
  assert.throws(() => b.do('openCash', { entityId: 'c1', amount: 5 }), /رصيد/);
});

test('مزرعة افتراضية واحدة دايماً، والقديم مايتأثرش لما تتغيّر', () => {
  const b = twoFarms();
  const x = b.do('sale', sale({ farmId: undefined, clientId: 'c1' }));
  assert.throws(() => b.do('setEntity', { entityId: 'f1', isDefault: false }), /افتراضية/);
  assert.throws(() => b.do('setEntity', { entityId: 'f1', archived: true }), /افتراضية/);
  b.do('setEntity', { entityId: 'f3', isDefault: true });
  assert.equal(defaultFarm(b.s, 'c1').entityId, 'f3');
  assert.equal(ent(b, 'f1').isDefault, false);
  assert.equal(defaultFarm(b.s, 'c2').entityId, 'f2');
  assert.equal(b.s.idx.recs.get(x.id).farmId, 'f1');
  b.do('setEntity', { entityId: 'f1', archived: true });
  assert.equal(clientSummary(b.s, 'c1').total, EGP(100000), 'المؤرشفة لسه في مجموع العميل');
  assert.throws(() => b.do('setEntity', { entityId: 'f3', clientId: 'c2' }), /مايتغيّرش/);
});

test('عميل على مزرعة منه رصيد مايتحذفش، ولو فاضي يتحذف بمزارعه', () => {
  const b = twoFarms();
  b.do('cancel', { id: b.s.cycles.get('f1').open.id });
  const x = b.do('payFarm', { farmId: 'f3', amount: 5 });
  assert.throws(() => b.do('removeEntity', { entityId: 'c1' }), /رصيد/);
  b.do('cancel', { id: x.id });
  b.do('removeEntity', { entityId: 'c1' });
  assert.deepEqual(['c1', 'f1', 'f3'].map(id => ent(b, id).deleted), [true, true, true]);
  assert.throws(() => b.do('sale', sale()), /محذوف/);
});

test('مرات التطليع لكل عميل ومزرعة، بحالة الرحلة', () => {
  const b = twoFarms();
  const L = o => sale({ driverId: 'd1', boxes: 10, amount: EGP(1000), ...o });
  b.do('sale', L()); b.do('sale', L({ merchantId: 'm2', amount: 0 }));
  b.do('sale', L({ farmId: 'f3' }));
  b.do('sale', L({ farmId: 'f2' }));
  b.do('sale', L({ driverId: undefined, date: '2026-12-10' }));
  b.do('confirmTrip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(700) });
  b.do('dismissTrip', { driverId: 'd1', farmId: 'f3' });
  assert.deepEqual(loads(b.s, { clientId: 'c1' }).map(l => [l.date, l.farmId, l.boxes, l.amount, l.drafts, l.trip]), [
    ['2026-12-10', 'f1', 10, EGP(1000), 0, 'none'],
    ['2026-12-20', 'f1', 20, EGP(1000), 1, 'confirmed'],
    ['2026-12-20', 'f3', 10, EGP(1000), 0, 'dismissed'],
  ]);
  assert.equal(loads(b.s, { farmId: 'f2' })[0].trip, 'pending');
  assert.equal(loads(b.s, { clientId: 'c1', from: '2026-12-15', to: '2026-12-31' }).length, 2);
});

test('اقتراح الرحلة لكل مزرعة لوحدها، حتى لنفس العميل', () => {
  const b = twoFarms();
  b.do('sale', sale({ driverId: 'd1' })); b.do('sale', sale({ driverId: 'd1', farmId: 'f3' }));
  for (const farmId of ['f1', 'f3']) b.do('confirmTrip', { driverId: 'd1', farmId, supplierFare: EGP(350) });
  assert.deepEqual([b.cash('d1'), b.cash('f1'), b.cash('f3')], [700, 99650, 99650].map(EGP));
});
