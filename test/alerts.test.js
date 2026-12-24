// قايمتين منفصلتين بالعدد: حاجات تعرفها، وحاجات محتاجة منك تأكيد. ومافيش واحدة فيهم بتمنع حفظ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { alerts } from '../src/alerts.js';

const T = '2026-12-20';
const get = (b, o = {}) => alerts(b.s, { today: T, ...o });
const kinds = l => l.items.map(i => i.kind);
const know = (b, o) => get(b, o).know.items, todo = b => get(b).confirm.items;

test('دفتر هادي: مافيش تنبيهات', () => {
  assert.deepEqual(get(book()), { know: { count: 0, items: [] }, confirm: { count: 0, items: [] }, drafts: { count: 0, items: [] } });
});

test('السالب تنبيه للعلم: بكش أي مكان وفلوس المبيع بس، والحفظ عادي', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'm1', intact: 5 });
  b.do('box', { from: 'm2', to: 'WH', intact: 3 });
  b.do('collect', { merchantId: 'm1', amount: EGP(100) });
  b.do('payFarm', { farmId: 'f1', amount: EGP(100) });
  assert.deepEqual(know(b), [
    { kind: 'negative_cash', id: 'm1', amount: -EGP(100), drafts: 0 },
    { kind: 'negative_boxes', id: 'WH', intact: -2, damaged: 0 },
    { kind: 'negative_boxes', id: 'm2', intact: -3, damaged: 0 },
  ]);
  assert.equal(get(b).confirm.count, 0);
});

test('المتأخر: فلوس، ودورة، وبكش راكد', () => {
  const b = book(T, { cycles: false });
  b.do('sale', sale({ date: '2026-12-05', boxes: 10, amount: EGP(500) }), { openCycle: true });
  b.do('sale', sale({ date: '2026-12-15', amount: EGP(300) }));
  b.do('collect', { merchantId: 'm1', amount: EGP(200), date: '2026-12-10' });
  assert.deepEqual(know(b).filter(i => i.kind === 'late_payment'), [{ kind: 'late_payment', id: 'm1', since: '2026-12-05', days: 15, amount: EGP(300) }], 'التحصيل بيقفل الأقدم الأول');
  b.do('collect', { merchantId: 'm1', amount: EGP(300) });
  assert.equal(know(b).some(i => i.kind === 'late_payment'), false, 'القديم اتقفل والباقي لسه جديد');
  assert.deepEqual(know(b).filter(i => i.kind === 'idle_boxes').map(i => [i.id, i.intact, i.days]), [['m1', 10, 15]]);
  assert.equal(know(b).some(i => i.kind === 'old_cycle'), false);
  assert.deepEqual(know(b, { today: '2026-12-27' }).filter(i => i.kind === 'old_cycle'), [{ kind: 'old_cycle', id: 'f1', since: '2026-12-05', days: 22 }]);
  b.do('box', { from: 'm1', to: 'WH', intact: 1 });
  assert.equal(know(b).some(i => i.kind === 'idle_boxes'), false);
});

test('الحد: ١٤ يوم بالظبط لسه مش متأخر، والرصيد الافتتاحي بيتحسب والخصم بيقفل', () => {
  const b = book();
  b.do('openCash', { entityId: 'm1', amount: EGP(100), date: '2026-12-06' });
  const late = d => know(b, { today: d }).some(i => i.kind === 'late_payment');
  assert.deepEqual([late('2026-12-20'), late('2026-12-21')], [false, true]);
  b.do('discount', { merchantId: 'm1', amount: EGP(100), kind: 'discount', note: 'x' });
  assert.equal(late('2026-12-21'), false);
});

test('النسخة وتالف السواق للعلم', () => {
  const b = book();
  b.do('box', { from: 'm1', to: 'WH', intact: 0, damaged: 4, driverId: 'd1', negligence: true });
  assert.deepEqual(know(b, { backup: { due: true, since: 7, at: null } }).filter(i => i.kind === 'backup' || i.kind === 'driver_damage'),
    [{ kind: 'backup', since: 7, at: null }, { kind: 'driver_damage', id: 'd1', count: 4 }]);
  assert.equal(know(b, { backup: { due: false, since: 7, at: 'x' } }).some(i => i.kind === 'backup'), false);
});

test('المحتاج تأكيد: كل نوع بمكانه، ويختفي لما يتعمل', () => {
  const b = book();
  const x = b.do('sale', sale({ driverId: 'd1', boxes: 5, amount: 0 }));
  const i = b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 2, supplierPrice: EGP(50) });
  const u = b.do('box', { from: 'm2', to: 'WH', unsorted: 9 });
  const e = b.do('expense', { farmId: 'f2', amount: EGP(5), note: 'x' });
  b.do('confirmDay', { farmId: 'f2', date: T });
  assert.equal(todo(b).some(k => k.kind === 'day'), false);
  b.do('edit', { id: e.id, amount: EGP(6) });
  const list = todo(b);
  assert.deepEqual(kinds({ items: list }), ['trip', 'ice', 'day', 'unsorted']);
  assert.deepEqual(list.map(k => k.id ?? k.farmId), ['f1', i.id, 'f2', u.id]);
  assert.equal(get(b).confirm.count, 4);
  assert.deepEqual(get(b).drafts, { count: 1, items: [{ kind: 'draft', id: x.id, date: T, farmId: 'f1', merchantId: 'm1', boxes: 5 }] }, 'المسودات في كارت لوحدها');
  assert.equal(get(b).know.items.some(k => ['draft', 'trip', 'ice'].includes(k.kind)), false);
  b.do('edit', { id: x.id, amount: EGP(1000) });
  b.do('confirmTrip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(100) });
  b.do('confirmIce', { id: i.id });
  b.do('confirmDay', { farmId: 'f2', date: T });
  b.do('sortBoxes', { id: u.id, damaged: 0 });
  assert.deepEqual([get(b).confirm.count, get(b).drafts.count], [0, 0]);
});

test('تصفية اتعدّلت، ورحلة بيعتها اتغيّرت: محتاجين تأكيد', () => {
  const b = book();
  const x = b.do('sale', sale({ driverId: 'd1' }));
  b.do('confirmTrip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(100) });
  const s = b.do('settle', settle());
  assert.throws(() => b.do('edit', { id: x.id, amount: EGP(90000), driverId: null }), e => {
    b.do('edit', { id: x.id, amount: EGP(90000), driverId: null }, { acceptNetDelta: e.netDelta });
    return e.code === 'CONFIRM';
  });
  const list = todo(b);
  assert.deepEqual(kinds({ items: list }), ['settlement', 'trip_changed']);
  assert.equal(list[0].id, s.id);
});
