// مزرعة متخيّلة من أول بيعة لحد الدفع، والرصيد بعد كل حركة. التشغيل: npm run farm
import { book, EGP } from '../test/helpers.js';
import { expectedNet, statement } from '../src/derive.js';
const b = book('2026-12-10');
const rows = [];
const step = (label, name, input, opts) => {
  const before = b.cash('c1');
  const r = b.do(name, input, opts);
  rows.push({ الحركة: label, الأثر: (b.cash('c1') - before) / 100, رصيد_العميل: b.cash('c1') / 100 });
  return r;
};
const f = { farmId: 'f1' };
step('بيع 40 بكش', 'sale', { ...f, merchantId: 'm1', boxes: 40, amount: EGP(60000) });
step('تلج 100 × (50 مصنع / 55 مزرعة)', 'ice', { ...f, factoryId: 'i1', qty: 100, supplierPrice: EGP(50), clientPrice: EGP(55) });
step('مشوار 700 سواق / 800 مزرعة', 'trip', { ...f, driverId: 'd1', supplierFare: EGP(700), clientFare: EGP(800) });
step('مصروف عمال', 'expense', { ...f, amount: EGP(1200), note: 'عمال' });
step('دفعت للعميل قبل التصفية', 'payClient', { clientId: 'c1', amount: EGP(20000) });
const d = step('بيع 25 بكش من غير سعر', 'sale', { ...f, merchantId: 'm2', boxes: 25, amount: 0 });
try { b.do('settle', { clientId: 'c1', num: 4, den: 96 }); } catch (e) { rows.push({ الحركة: `محاولة تصفية اترفضت: ${e.message}`, الأثر: 0, رصيد_العميل: b.cash('c1') / 100 }); }
const x = step('كتبت سعر البيعة', 'edit', { id: d.id, amount: EGP(40000) });
console.log('الصافي المتوقع قبل التصفية:', expectedNet(b.s, 'c1', 4, 96) / 100);
step('تصفية 4/96', 'settle', { clientId: 'c1', num: 4, den: 96 });
step('خصم للمبيع 1000', 'discount', { merchantId: 'm1', amount: EGP(1000), kind: 'discount', note: 'مجاملة' });
try { b.do('edit', { id: x.id, amount: EGP(38000) }); } catch (e) { step(`تصليح بيعة 40000 ← 38000 (عمولة ${e.commissionDelta / 100})`, 'edit', { id: x.id, amount: EGP(38000) }, { acceptCommissionDelta: e.commissionDelta }); }
step('دفعت للعميل', 'payClient', { clientId: 'c1', amount: EGP(50000) });
step('دفعت الباقي', 'payClient', { clientId: 'c1', amount: b.cash('c1') });
console.table(rows);

// نفس السواق: رحلات بمزرعة ومن غير مزرعة، ودفع على أجزاء
const w = book('2026-12-18');
w.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح', business: 'fish', fare: EGP(700), clientFare: EGP(800), isDefault: true });
w.do('setEntity', { entityId: 'r2', kind: 'route', name: 'مشوار ورشة', business: 'fish', fare: EGP(300) });
const d1 = { driverId: 'd1' }, drv = [];
const go = (label, name, input) => { w.do(name, input); drv.push({ الحركة: label, رصيد_السواق: w.cash('d1') / 100, رصيد_العميل: w.cash('c1') / 100 }); };
go('تطليع: بيعتين على نفس السواق (1)', 'sale', { ...f, ...d1, merchantId: 'm1', boxes: 20, amount: EGP(30000) });
go('تطليع: بيعتين على نفس السواق (2)', 'sale', { ...f, ...d1, merchantId: 'm2', boxes: 10, amount: EGP(15000) });
go('تأكيد اقتراح سروح', 'confirmTrip', { ...f, ...d1 });
go('مشوار ورشة من غير مزرعة', 'trip', { ...d1, routeId: 'r2' });
go('سلفة', 'advance', { ...d1, amount: EGP(200) });
go('دفعت للسواق', 'payDriver', { ...d1, amount: EGP(500) });
go('دفعت الباقي', 'payDriver', { ...d1, amount: w.cash('d1') });
console.table(drv);
if (statement(w.s, 'd1').at(-1).after !== w.cash('d1')) throw new Error('الكشف مش مطابق للرصيد');
