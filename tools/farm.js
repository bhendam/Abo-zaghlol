// مزرعة متخيّلة من أول بيعة لحد الدفع، والرصيد بعد كل حركة. التشغيل: npm run farm
import { book, EGP } from '../test/helpers.js';
import { expectedNet } from '../src/derive.js';
const b = book('2026-12-10');
const rows = [];
const step = (label, name, input, opts) => {
  const before = b.cash('f1');
  const r = b.do(name, input, opts);
  rows.push({ الحركة: label, الأثر: (b.cash('f1') - before) / 100, رصيد_المزرعة: b.cash('f1') / 100, دخل_المكتب: b.s.office.net / 100 });
  return r;
};
const f = { farmId: 'f1' };
step('بيع 40 بكش', 'sale', { ...f, merchantId: 'm1', boxes: 40, amount: EGP(60000) });
step('تلج 100 × (50 مصنع / 55 مزرعة)', 'ice', { ...f, factoryId: 'i1', qty: 100, supplierPrice: EGP(50), farmPrice: EGP(55) });
step('مشوار 700 سواق / 800 مزرعة', 'trip', { ...f, driverId: 'd1', supplierFare: EGP(700), farmFare: EGP(800) });
step('مصروف عمال', 'expense', { ...f, on: 'farm', amount: EGP(1200), note: 'عمال' });
step('دفعت للمزرعة قبل التصفية', 'payFarm', { ...f, amount: EGP(20000) });
const d = step('بيع 25 بكش من غير سعر', 'sale', { ...f, merchantId: 'm2', boxes: 25, amount: 0 });
try { b.do('settle', { ...f, num: 4, den: 96 }); } catch (e) { rows.push({ الحركة: `محاولة تصفية اترفضت: ${e.message}`, الأثر: 0, رصيد_المزرعة: b.cash('f1') / 100, دخل_المكتب: b.s.office.net / 100 }); }
const x = step('كتبت سعر البيعة', 'edit', { id: d.id, amount: EGP(40000) });
console.log('الصافي المتوقع قبل التصفية:', expectedNet(b.s, 'f1', 4, 96) / 100);
step('تصفية 4/96', 'settle', { ...f, num: 4, den: 96 });
step('خصم للمبيع 1000', 'discount', { merchantId: 'm1', amount: EGP(1000), kind: 'discount', note: 'مجاملة' });
try { b.do('edit', { id: x.id, amount: EGP(38000) }); } catch (e) { step(`تصليح بيعة 40000 ← 38000 (عمولة ${e.commissionDelta / 100})`, 'edit', { id: x.id, amount: EGP(38000) }, { acceptCommissionDelta: e.commissionDelta }); }
step('دفعت للمزرعة', 'payFarm', { ...f, amount: EGP(50000) });
step('دفعت الباقي', 'payFarm', { ...f, amount: b.cash('f1') });
console.table(rows);
