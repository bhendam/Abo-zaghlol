// مزرعة متخيّلة من أول بيعة لحد الدفع، والرصيد بعد كل حركة. التشغيل: npm run farm
import { book, EGP } from '../test/helpers.js';
import { expectedNet, statement } from '../src/derive.js';
const b = book('2026-12-10', { cycles: false });
const rows = [];
const step = (label, name, input, opts) => {
  const before = b.cash('f1');
  const r = b.do(name, input, opts);
  rows.push({ الحركة: label, الأثر: (b.cash('f1') - before) / 100, رصيد_المزرعة: b.cash('f1') / 100 });
  return r;
};
const f = { farmId: 'f1' };
step('فتحت دورة', 'openCycle', f);
step('بيع 40 بكش', 'sale', { ...f, merchantId: 'm1', boxes: 40, amount: EGP(60000) });
const ic = step('تلج 100 × 50 من المصنع، لسه ماتأكدش', 'ice', { ...f, factoryId: 'i1', qty: 100, supplierPrice: EGP(50), farmPrice: EGP(55) });
step('أكّدت التلج على المزرعة × 55', 'confirmIce', { id: ic.id });
step('مشوار 700 سواق / 800 مزرعة', 'trip', { ...f, driverId: 'd1', supplierFare: EGP(700), farmFare: EGP(800) });
step('مصروف عمال', 'expense', { category: 'عمال', ...f, amount: EGP(1200), note: 'عمال' });
step('دفعت للمزرعة قبل التصفية', 'payFarm', { ...f, amount: EGP(20000) });
const d = step('بيع 25 بكش من غير سعر', 'sale', { ...f, merchantId: 'm2', boxes: 25, amount: 0 });
try { b.do('settle', { ...f, num: 4, den: 96 }); } catch (e) { rows.push({ الحركة: `محاولة تصفية اترفضت: ${e.message}`, الأثر: 0, رصيد_المزرعة: b.cash('f1') / 100 }); }
const x = step('كتبت سعر البيعة', 'edit', { id: d.id, amount: EGP(40000) });
console.log('الصافي المتوقع قبل التصفية:', expectedNet(b.s, 'f1', 4, 96) / 100);
step('تصفية 4/96', 'settle', { ...f, num: 4, den: 96 });
step('دفعت الباقي كله', 'payFarm', { ...f, amount: b.cash('f1') });
step('خصم للمبيع 1000', 'discount', { merchantId: 'm1', amount: EGP(1000), kind: 'discount', note: 'مجاملة' });
try { b.do('edit', { id: x.id, amount: EGP(38000) }); } catch (e) {
  console.log('تنبيه التعديل:', { الصافي_القديم: e.oldNet / 100, الصافي_الجديد: e.newNet / 100, الفرق: e.netDelta / 100 });
  step(`تصليح بيعة 40000 ← 38000 (عمولة ${e.commissionDelta / 100})`, 'edit', { id: x.id, amount: EGP(38000) }, { acceptNetDelta: e.netDelta });
}
const [stale] = b.s.settlements.filter(q => q.pending);
try { b.do('reconfirm', { id: stale.id }); } catch (e) { step(`أكّدت التصفية: ${-e.close / 100} اتحاسبوا بره البرنامج`, 'reconfirm', { id: stale.id }, { acceptClose: e.close }); }
console.table(rows);

// نفس السواق: رحلات بمزرعة ومن غير مزرعة، ودفع على أجزاء
const w = book('2026-12-18');
w.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح', business: 'fish', fare: EGP(700), farmFare: EGP(800), isDefault: true });
w.do('setEntity', { entityId: 'r2', kind: 'route', name: 'مشوار ورشة', business: 'fish', fare: EGP(300) });
const d1 = { driverId: 'd1' }, drv = [];
const go = (label, name, input) => { w.do(name, input); drv.push({ الحركة: label, رصيد_السواق: w.cash('d1') / 100, رصيد_المزرعة: w.cash('f1') / 100 }); };
go('تطليع: بيعتين على نفس السواق (1)', 'sale', { ...f, ...d1, merchantId: 'm1', boxes: 20, amount: EGP(30000) });
go('تطليع: بيعتين على نفس السواق (2)', 'sale', { ...f, ...d1, merchantId: 'm2', boxes: 10, amount: EGP(15000) });
go('تأكيد اقتراح سروح', 'confirmTrip', { ...f, ...d1 });
go('مشوار ورشة من غير مزرعة', 'trip', { ...d1, routeId: 'r2' });
go('سلفة', 'advance', { ...d1, amount: EGP(200) });
go('دفعت للسواق', 'payDriver', { ...d1, amount: EGP(500) });
go('دفعت الباقي', 'payDriver', { ...d1, amount: w.cash('d1') });
console.table(drv);
if (statement(w.s, 'd1').at(-1).after !== w.cash('d1')) throw new Error('الكشف مش مطابق للرصيد');
