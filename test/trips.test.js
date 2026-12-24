// أنواع المشاوير، واقتراح رحلة السواق من التطليع (البيعة اللي عليها سواق).
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import * as T from '../src/trips.js';
const { tripSuggestions, tripWarnings, driverSuggestion } = T;

const withTypes = () => {
  const b = book();
  b.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح', business: 'fish', fare: EGP(700), farmFare: EGP(800), isDefault: true });
  b.do('setEntity', { entityId: 'r2', kind: 'route', name: 'مشوار بعيد', business: 'fish', fare: EGP(1200) });
  b.do('setEntity', { entityId: 'r9', kind: 'route', name: 'نقلة علف', business: 'feed', fare: EGP(500) });
  return b;
};
const load = (o = {}) => sale({ driverId: 'd1', boxes: 10, ...o });
const one = { driverId: 'd1', farmId: 'f1', date: '2026-12-20' };

test('نوع المشوار لازم له اسم وسمك ولا علف وسعر', () => {
  const b = book();
  const t = { entityId: 'r', kind: 'route', name: 'س', business: 'fish', fare: 100 };
  assert.throws(() => b.do('setEntity', { ...t, business: undefined }), /سمك ولا علف/);
  assert.throws(() => b.do('setEntity', { ...t, business: 'لحمة' }), /سمك ولا علف/);
  assert.throws(() => b.do('setEntity', { ...t, fare: undefined }), /سعر/);
  assert.throws(() => b.do('setEntity', { entityId: 'f1', business: 'fish' }), /مشوار/);
});

test('الرحلة تاخد سعر النوع، وتغيير السعر بعدها مايغيّرش القديم', () => {
  const b = withTypes();
  b.do('trip', { driverId: 'd1', routeId: 'r1', farmId: 'f1' });
  assert.equal(b.cash('d1'), EGP(700));
  assert.equal(b.cash('f1'), -EGP(800));
  b.do('setEntity', { entityId: 'r1', fare: EGP(900), farmFare: EGP(1000) });
  assert.equal(b.cash('d1'), EGP(700));
  b.do('trip', { driverId: 'd1', routeId: 'r2', farmId: 'f1' });
  assert.equal(b.cash('f1'), -EGP(2000), 'نوع من غير سعر مزرعة: يتملى بسعر السواق');
  b.do('trip', { driverId: 'd1', routeId: 'r1', farmId: 'f2', supplierFare: EGP(650) });
  assert.equal(b.cash('d1'), EGP(700 + 1200 + 650), 'السعر يتعدّل في الرحلة نفسها');
});

test('مشوار العلف مايتسجّلش في السمك', () => {
  const b = withTypes();
  assert.throws(() => b.do('trip', { driverId: 'd1', routeId: 'r9' }), /علف/);
});

test('افتراضي واحد لكل نشاط', () => {
  const b = withTypes();
  b.do('setEntity', { entityId: 'r2', isDefault: true });
  assert.equal(b.s.idx.entities.get('r1').isDefault, false);
  b.do('setEntity', { entityId: 'r9', isDefault: true });
  assert.equal(b.s.idx.entities.get('r2').isDefault, true, 'افتراضي العلف مابيلمسش السمك');
});

test('الاقتراح مابيحرّكش رصيد، وواحد لكل سواق ومزرعة ويوم', () => {
  const b = withTypes();
  b.do('sale', load());
  b.do('sale', load({ merchantId: 'm2' }));
  b.do('sale', load({ amount: 0 }));
  b.do('sale', sale());
  assert.equal(b.cash('d1'), 0);
  assert.equal(b.cash('f1'), EGP(300000));
  const s = tripSuggestions(b.s);
  assert.equal(s.length, 1);
  assert.equal(s[0].sales.length, 3);
  assert.deepEqual([s[0].routeId, s[0].supplierFare, s[0].farmFare], ['r1', EGP(700), EGP(800)]);
  b.do('sale', load({ farmId: 'f2' }));
  b.do('sale', load({ date: '2026-12-19' }));
  assert.equal(tripSuggestions(b.s).length, 3);
  assert.equal(tripSuggestions(b.s, { farmId: 'f2' }).length, 1);
});

test('التأكيد يعمل حركة واحدة ويختفي الاقتراح، والضغطة التانية ماتسجّلش', () => {
  const b = withTypes();
  b.do('sale', load());
  const n = b.ledger.length;
  b.do('confirmTrip', one);
  assert.equal(b.ledger.length, n + 1);
  assert.equal(b.cash('d1'), EGP(700));
  assert.equal(b.cash('f1'), EGP(100000 - 800));
  assert.equal(tripSuggestions(b.s).length, 0);
  assert.throws(() => b.do('confirmTrip', one), e => e.code === 'NO_SUGGESTION');
  b.do('sale', load({ merchantId: 'm2' }));
  assert.equal(tripSuggestions(b.s).length, 0, 'بيعة تانية على نفس العربية');
});

test('التأكيد بسعر أو نوع تاني', () => {
  const b = withTypes();
  b.do('sale', load());
  const t = b.do('confirmTrip', { ...one, routeId: 'r2' });
  assert.equal(b.cash('d1'), EGP(1200));
  b.do('cancel', { id: t.id });
  assert.equal(tripSuggestions(b.s).length, 1, 'إلغاء الرحلة يرجّع الاقتراح');
  b.do('confirmTrip', { ...one, supplierFare: EGP(750), farmFare: EGP(850) });
  assert.equal(b.cash('d1'), EGP(750));
  assert.equal(b.cash('f1'), EGP(100000 - 850));
});

test('رحلة متسجّلة باليد تلغي الاقتراح', () => {
  const b = withTypes();
  b.do('trip', { driverId: 'd1', routeId: 'r1', farmId: 'f1' });
  b.do('sale', load());
  assert.equal(tripSuggestions(b.s).length, 0);
});

test('مافيش رحلة: الاقتراح يختفي من غير فلوس ويقدر يرجع', () => {
  const b = withTypes();
  b.do('sale', load());
  const d = b.do('dismissTrip', one);
  assert.equal(tripSuggestions(b.s).length, 0);
  assert.equal(b.cash('d1'), 0);
  b.do('cancel', { id: d.id });
  assert.equal(tripSuggestions(b.s).length, 1);
  assert.throws(() => b.do('dismissTrip', { ...one, farmId: 'f2' }), e => e.code === 'NO_SUGGESTION');
});

test('تغيير السواق بعد التأكيد: تحذير، والرحلة المؤكدة ماتتغيّرش', () => {
  const b = withTypes();
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' });
  const x = b.do('sale', load());
  const t = b.do('confirmTrip', one);
  assert.deepEqual(tripWarnings(b.s), []);
  b.do('edit', { id: x.id, driverId: 'd2' });
  assert.equal(b.cash('d1'), EGP(700));
  assert.deepEqual(tripWarnings(b.s).map(w => w.id), [t.id]);
  assert.equal(tripSuggestions(b.s)[0].driverId, 'd2');
});

test('من غير نوع افتراضي: الاقتراح يظهر والتأكيد يطلب السعر', () => {
  const b = book();
  b.do('sale', load());
  assert.equal(tripSuggestions(b.s)[0].routeId, undefined);
  assert.throws(() => b.do('confirmTrip', one), /سعر/);
  b.do('confirmTrip', { ...one, supplierFare: EGP(600) });
  assert.equal(b.cash('d1'), EGP(600));
});

test('تصفية المزرعة تنبّه لو فيه رحلة مستنية، عشان تكلفتها ماتضيعش', () => {
  const b = withTypes();
  b.do('sale', load());
  assert.throws(() => b.do('settle', settle()), e => e.code === 'PENDING' && e.trips.length === 1);
  b.do('settle', settle(), { acceptPending: true });
  assert.equal(b.cash('f1'), EGP(95850));
});

test('رحلة نوعها اتحذف يتعدّل بيانها عادي', () => {
  const b = withTypes();
  const t = b.do('trip', { driverId: 'd1', routeId: 'r2', farmId: 'f1' });
  b.do('removeEntity', { entityId: 'r2' });
  b.do('edit', { id: t.id, note: 'بيان' });
  assert.throws(() => b.do('trip', { driverId: 'd1', routeId: 'r2', farmId: 'f1' }), /محذوف/);
});

test('مشوار من غير مزرعة: للسواق بس', () => {
  const b = withTypes();
  b.do('trip', { driverId: 'd1', routeId: 'r2' });
  assert.equal(b.cash('d1'), EGP(1200));
  assert.equal(b.s.totals.farm, 0);
});

test('عربية حمّلت من مزرعتين: تأكيد واحدة و«مافيش رحلة» للتانية، أو تقسيم الأسعار', () => {
  const b = withTypes();
  b.do('sale', load()); b.do('sale', load({ farmId: 'f2' }));
  const t = b.do('confirmTrip', one);
  const d = b.do('dismissTrip', { ...one, farmId: 'f2' });
  assert.deepEqual([b.cash('d1'), b.cash('f1'), b.cash('f2')], [700, 99200, 100000].map(EGP));
  assert.deepEqual([tripSuggestions(b.s).length, tripWarnings(b.s).length], [0, 0]);
  b.do('cancel', { id: t.id }); b.do('cancel', { id: d.id });
  for (const farmId of ['f1', 'f2']) b.do('confirmTrip', { ...one, farmId, supplierFare: EGP(350), farmFare: EGP(400) });
  assert.deepEqual([b.cash('d1'), b.cash('f1'), b.cash('f2')], [700, 99600, 99600].map(EGP));
});

test('سواق التطليع مقترح من آخر صادر بكش للمزرعة في نفس اليوم، ومابيسجّلش حاجة', () => {
  const b = book(), D = '2026-12-20', at = (f = 'f1', d = D) => driverSuggestion(b.s, f, d);
  const out = (o = {}) => b.do('box', { from: 'WH', to: 'f1', intact: 5, driverId: 'd1', ...o });
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' });
  assert.equal(at(), undefined);
  out();
  assert.equal(at(), 'd1');
  assert.deepEqual([at('f2'), at('f1', '2026-12-19')], [undefined, undefined]);
  const y = out({ driverId: 'd2' });
  assert.equal(at(), 'd2', 'الأخير');
  out({ driverId: undefined });
  assert.equal(at(), 'd2', 'صادر من غير سواق مابيلغيش الاقتراح');
  b.do('box', { from: 'f1', to: 'WH', intact: 1, driverId: 'd1' });
  assert.equal(at(), 'd2', 'الوارد مش صادر');
  b.do('cancel', { id: y.id });
  assert.equal(at(), 'd1');
  b.do('setEntity', { entityId: 'd1', archived: true });
  assert.equal(at(), undefined, 'المؤرشف مايتقترحش');
  const x = b.do('sale', sale({ boxes: 5 }));
  assert.equal(x.driverId, undefined, 'البيعة من غير سواق مقبولة');
});
