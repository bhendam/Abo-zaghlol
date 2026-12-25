// المشكلات السبعة في SPEC.md: كل واحدة اختبار.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';

test('١ و٢: الدين يفضل بعد التصفية ومايتصفّرش إلا بالدفع', () => {
  const b = book();
  b.do('sale', sale());
  b.do('settle', settle());
  assert.equal(b.cash('f1'), EGP(95850));
  b.do('payFarm', { farmId: 'f1', amount: EGP(50000) });
  assert.equal(b.cash('f1'), EGP(45850));
  b.do('sale', sale({ amount: EGP(10000) }));
  assert.equal(b.cash('f1'), EGP(55850), 'الباقي يكمّل في الدورة اللي بعدها');
  b.do('payFarm', { farmId: 'f1', amount: EGP(55850) });
  assert.equal(b.cash('f1'), 0);
});

test('٢: مزرعة عليها فلوس بعد التصفية تفضل بالسالب', () => {
  const b = book();
  b.do('sale', sale({ amount: EGP(10000) }));
  b.do('payFarm', { farmId: 'f1', amount: EGP(15000) });
  b.do('settle', settle());
  assert.equal(b.cash('f1'), EGP(10000 - 15000 - 400));
});

test('٣: التلج حركة واحدة بسعرين', () => {
  const b = book();
  b.ice({ factoryId: 'i1', farmId: 'f1', qty: 100, supplierPrice: EGP(50), farmPrice: EGP(55) });
  assert.equal(b.s.live.length, 1);
  assert.equal(b.cash('i1'), EGP(5000));
  assert.equal(b.cash('f1'), -EGP(5500));
});

test('٣: سعر المزرعة يتملى بسعر المورد', () => {
  const b = book();
  b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50) });
  assert.equal(b.cash('f1'), -EGP(500));
});

test('٤: المشوار حركة واحدة للسواق وعلى المزرعة لو فيه مزرعة', () => {
  const b = book();
  b.do('trip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(700), farmFare: EGP(800) });
  assert.equal(b.cash('d1'), EGP(700));
  assert.equal(b.cash('f1'), -EGP(800));
  b.do('trip', { driverId: 'd1', supplierFare: EGP(300) });
  assert.equal(b.cash('d1'), EGP(1000));
  assert.equal(b.cash('f1'), -EGP(800));
  assert.deepEqual(b.s.totals, { farm: -EGP(800), merchant: 0, driver: EGP(1000), factory: 0 });
});

test('٥: مافيش حساب للمكتب، والسعرين محفوظين في الحركة', () => {
  const b = book();
  const x = b.ice({ factoryId: 'i1', farmId: 'f1', qty: 100, supplierPrice: EGP(50), farmPrice: EGP(55) });
  assert.deepEqual([x.supplierPrice, x.farmPrice], [EGP(50), EGP(55)], 'الفرق يتحسب من الحركة لو احتاجه بعدين');
  assert.equal('office' in b.s, false);
  assert.throws(() => b.do('expense', { category: 'عمال', on: 'office', amount: EGP(250), note: 'إيجار ميزان' }), /on/);
  assert.throws(() => b.do('expense', { category: 'عمال', amount: EGP(250), note: 'إيجار ميزان' }), /farmId/);
});

test('٦: المصاريف من البنود بس، والعمولة اليدوي سببها متسجّل دايماً', () => {
  const b = book();
  b.do('sale', sale());
  b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(5000), note: 'عمال' });
  assert.throws(() => b.do('settle', settle({ expenses: 0 })), /expenses/);
  const st = b.do('settle', settle({ commission: EGP(4000), reason: 'اتفاق' }));
  assert.equal(st.autoCommission, EGP(4150));
  assert.equal(st.reason, 'اتفاق');
  assert.equal(b.cash('f1'), EGP(100000 - 5000 - 4000));
  assert.throws(() => b.do('expense', { farmId: 'f1', amount: 1, note: 'عمال' }), /category/, 'البند إجباري والبيان اختياري');
  assert.equal(b.do('expense', { category: 'نثريات', farmId: 'f2', amount: 1 }).category, 'نثريات');
});

test('٧: الخصم والدين المعدوم ينقصوا دين المبيع وحق المزرعة ثابت', () => {
  const b = book();
  b.do('sale', sale());
  b.do('settle', settle());
  b.do('discount', { merchantId: 'm1', amount: EGP(5000), kind: 'discount', note: 'سمك صغير' });
  assert.equal(b.cash('m1'), EGP(95000));
  assert.equal(b.cash('f1'), EGP(95850));
  b.do('discount', { merchantId: 'm1', amount: EGP(95000), kind: 'bad_debt', note: 'قفل' });
  assert.equal(b.cash('m1'), 0);
  assert.equal(b.cash('f1'), EGP(95850));
});

test('عمولة اتغيّرت من غير سبب: الحفظ مايقفش والسبب «تعديل عمولة»، ومن غير تغيير مافيش سبب', () => {
  const run = o => { const b = book(); b.do('sale', sale()); return b.do('settle', settle(o)); };
  const auto = run().commission;
  assert.deepEqual([run({ commission: EGP(4000) }).reason, run({ commission: EGP(4000), reason: ' ' }).reason], ['تعديل عمولة', 'تعديل عمولة']);
  assert.equal(run({ commission: EGP(4000) }).autoCommission, auto, 'الأصل محفوظ');
  assert.deepEqual([run().reason, run({ commission: auto }).reason, run({ commission: '' }).reason], [undefined, undefined, undefined]);
});

test('سبب العمولة بيتغيّر بعد الحفظ، والتصفية ورصيدها ماتتحركش ولا تطلب تأكيد', () => {
  const b = book();
  b.do('sale', sale());
  const s = b.do('settle', settle({ commission: EGP(4000) })), now = () => b.s.settlements[0];
  const was = now(), cash = b.cash('f1');
  assert.equal(was.reason, 'تعديل عمولة');
  b.do('edit', { id: s.id, reason: 'اتفاق' });
  assert.deepEqual([now(), b.cash('f1')], [{ ...was, reason: 'اتفاق' }, cash]);
  b.do('edit', { id: s.id, reason: 'عميل قديم' });
  assert.equal(now().reason, 'عميل قديم', 'آخر سبب');
  b.do('edit', { id: s.id, reason: '' });
  assert.equal(now().reason, 'تعديل عمولة', 'فاضي = الافتراضي');
  assert.equal(now().pending, null);
  assert.throws(() => b.do('edit', { id: s.id, commission: EGP(1) }));
  assert.throws(() => b.do('edit', { id: s.id, reason: 'س', commission: EGP(1) }), 'مايعدّيش تغيير تاني مع السبب');
  b.do('cancel', { id: s.id });
  assert.throws(() => b.do('edit', { id: s.id, reason: 'س' }));
  assert.equal(b.s.live.some(r => r.type === 'settlement_reason'), false);
});

test('سبب لتصفية عمولتها ماتغيّرتش، أو تاريخها مقفول: مرفوض', () => {
  const b = book();
  b.do('sale', sale());
  const s = b.do('settle', settle());
  assert.throws(() => b.do('edit', { id: s.id, reason: 'س' }), /ماتغيّرتش/);
  const c = book();
  c.do('sale', sale());
  const t = c.do('settle', settle({ commission: EGP(4000) }));
  c.do('lockPeriod', { until: '2026-12-20' });
  assert.throws(() => c.do('edit', { id: t.id, reason: 'س' }), e => e.code === 'LOCKED');
});
