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
  const before = b.ledger.length;
  b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 100, supplierPrice: EGP(50), farmPrice: EGP(55) });
  assert.equal(b.ledger.length, before + 1);
  assert.equal(b.cash('i1'), EGP(5000));
  assert.equal(b.cash('f1'), -EGP(5500));
  assert.equal(b.s.office.iceMargin, EGP(500));
});

test('٣: سعر المزرعة يتملى بسعر المورد', () => {
  const b = book();
  b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50) });
  assert.equal(b.cash('f1'), -EGP(500));
  assert.equal(b.s.office.net, 0);
});

test('٤: المشوار حركة واحدة على المزرعة أو المكتب', () => {
  const b = book();
  b.do('trip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(700), farmFare: EGP(800) });
  assert.equal(b.cash('d1'), EGP(700));
  assert.equal(b.cash('f1'), -EGP(800));
  assert.equal(b.s.office.net, EGP(100));
  b.do('trip', { driverId: 'd1', supplierFare: EGP(300) });
  assert.equal(b.cash('d1'), EGP(1000));
  assert.equal(b.cash('f1'), -EGP(800));
  assert.equal(b.s.office.net, -EGP(200));
});

test('٥: دخل المكتب يجمع العمولة وفروق الأسعار ويطرح الخساير والمصاريف', () => {
  const b = book();
  b.do('sale', sale());
  b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 100, supplierPrice: EGP(50), farmPrice: EGP(55) });
  b.do('trip', { driverId: 'd1', farmId: 'f1', supplierFare: EGP(700), farmFare: EGP(600) });
  b.do('expense', { on: 'office', amount: EGP(250), note: 'إيجار ميزان' });
  b.do('discount', { merchantId: 'm1', amount: EGP(1000), kind: 'discount', note: 'مجاملة' });
  b.do('settle', settle());
  const o = b.s.office;
  assert.equal(o.commission, EGP(4150));
  assert.equal(o.iceMargin, EGP(500));
  assert.equal(o.tripMargin, -EGP(100));
  assert.equal(o.net, EGP(4150 + 500 - 100 - 250 - 1000));
});

test('٦: المصاريف من البنود بس، والعمولة اليدوي لازم لها سبب', () => {
  const b = book();
  b.do('sale', sale());
  b.do('expense', { on: 'farm', farmId: 'f1', amount: EGP(5000), note: 'عمال' });
  assert.throws(() => b.do('settle', settle({ expenses: 0 })), /expenses/);
  assert.throws(() => b.do('settle', settle({ commission: EGP(4000) })), /سبب/);
  const st = b.do('settle', settle({ commission: EGP(4000), reason: 'اتفاق' }));
  assert.equal(st.autoCommission, EGP(4150));
  assert.equal(st.reason, 'اتفاق');
  assert.equal(b.cash('f1'), EGP(100000 - 5000 - 4000));
  assert.throws(() => b.do('expense', { on: 'farm', farmId: 'f1', amount: 1, note: '' }), /بيان/);
});

test('٧: الخصم والدين المعدوم على المكتب وحق المزرعة ثابت', () => {
  const b = book();
  b.do('sale', sale());
  b.do('settle', settle());
  b.do('discount', { merchantId: 'm1', amount: EGP(5000), kind: 'discount', note: 'سمك صغير' });
  assert.equal(b.cash('m1'), EGP(95000));
  assert.equal(b.cash('f1'), EGP(95850));
  assert.equal(b.s.office.net, -EGP(850));
  b.do('discount', { merchantId: 'm1', amount: EGP(95000), kind: 'bad_debt', note: 'قفل' });
  assert.equal(b.cash('m1'), 0);
  assert.equal(b.s.office.badDebts, EGP(95000));
  assert.equal(b.cash('f1'), EGP(95850));
});
