// حساب السواقين كل خميس ومصانع التلج كل جمعة: من آخر يوم حساب لحد النهارده.
import test from 'node:test';
import assert from 'node:assert/strict';
import { settlePeriod } from '../src/dates.js';
import { weekStatement } from '../src/report.js';
import { accountStatement } from '../src/derive.js';
import { book, EGP } from './helpers.js';

// 2026-12-17 و2026-12-24 خميس، 2026-12-18 جمعة
const trip = (b, date, fare) => b.do('trip', { date, driverId: 'd1', supplierFare: EGP(fare) });
const pay = (b, date, amount) => b.do('payDriver', { date, driverId: 'd1', amount: EGP(amount) });

test('المدة من آخر يوم حساب للنهارده، ولو النهارده هو اليوم يبقى من اللي قبله', () => {
  assert.deepEqual(settlePeriod('2026-12-20', 4), { from: '2026-12-17', to: '2026-12-20' });
  assert.deepEqual(settlePeriod('2026-12-24', 4), { from: '2026-12-17', to: '2026-12-24' });
  assert.deepEqual(settlePeriod('2026-12-25', 4), { from: '2026-12-24', to: '2026-12-25' });
  assert.deepEqual(settlePeriod('2026-12-25', 5), { from: '2026-12-18', to: '2026-12-25' });
  assert.deepEqual(settlePeriod('2027-01-02', 5), { from: '2027-01-01', to: '2027-01-02' });
});

test('رحلة يوم الحساب ماتتحسبش في أسبوعين: اللي قبل الدفع خلص، واللي بعده للأسبوع الجديد', () => {
  const b = book();
  trip(b, '2026-12-12', 700); trip(b, '2026-12-17', 300);
  const w1 = weekStatement(b.s, 'd1', '2026-12-17');
  assert.deepEqual([w1.from, w1.earned, w1.closing], ['2026-12-10', EGP(1000), EGP(1000)]);
  pay(b, '2026-12-17', 1000);
  trip(b, '2026-12-17', 400);
  trip(b, '2026-12-22', 500);
  b.do('advance', { date: '2026-12-23', driverId: 'd1', amount: EGP(200) });
  const w2 = weekStatement(b.s, 'd1', '2026-12-24');
  assert.deepEqual([w2.opening, w2.earned, w2.advances, w2.paid, w2.closing], [0, EGP(900), EGP(200), 0, EGP(700)]);
  assert.deepEqual(w2.rows.map(r => r.amount), [EGP(400), EGP(500), -EGP(200)]);
  assert.equal(w1.earned + w2.earned, EGP(1900), 'مجموع الأسبوعين = مجموع الرحلات');
  assert.equal(w2.closing, b.cash('d1'));
});

test('الدفع ناقص أو من غير دفع: الباقي رصيد أول المدة، والإجمالي هو الرصيد دايماً', () => {
  const b = book();
  b.do('openCash', { entityId: 'd1', amount: EGP(50), date: '2026-12-01' });
  trip(b, '2026-12-15', 700);
  pay(b, '2026-12-17', 600);
  let w = weekStatement(b.s, 'd1', '2026-12-20');
  assert.deepEqual([w.opening, w.rows.length, w.closing], [EGP(150), 0, EGP(150)]);
  const c = book();
  trip(c, '2026-12-15', 700); trip(c, '2026-12-17', 300);
  w = weekStatement(c.s, 'd1', '2026-12-20');
  assert.deepEqual([w.opening, w.earned, w.closing], [EGP(700), EGP(300), EGP(1000)], 'مادفعتش يوم الخميس: مافيش حاجة اتحسبت مرتين');
});

test('مصنع التلج من الجمعة، بالعدد', () => {
  const b = book();
  const ice = (date, qty) => b.do('ice', { date, factoryId: 'i1', farmId: 'f1', qty, supplierPrice: EGP(50) });
  ice('2026-12-17', 10); ice('2026-12-18', 4);
  b.do('payFactory', { date: '2026-12-18', factoryId: 'i1', amount: EGP(700) });
  ice('2026-12-20', 6);
  const w = weekStatement(b.s, 'i1', '2026-12-24');
  assert.deepEqual([w.from, w.opening, w.qty, w.earned, w.closing], ['2026-12-18', 0, 6, EGP(300), EGP(300)]);
  assert.throws(() => weekStatement(b.s, 'm1', '2026-12-24'), /سواق|مصنع/);
});

test('يوم الحساب من الإعدادات', () => {
  const b = book();
  assert.deepEqual(b.s.settings, { driverDay: 4, iceDay: 5, lateDays: 7, backupWarn: 10, backupAuto: 20 });
  b.do('setSettings', { driverDay: 6 });
  assert.deepEqual(b.s.settings, { driverDay: 6, iceDay: 5, lateDays: 7, backupWarn: 10, backupAuto: 20 });
  assert.equal(weekStatement(b.s, 'd1', '2026-12-24').from, '2026-12-19');
  b.do('setSettings', { driverDay: 0 });
  assert.equal(b.s.settings.driverDay, 0, 'الأحد');
  assert.throws(() => b.do('setSettings', { driverDay: 7 }), /يوم/);
  assert.throws(() => b.do('setSettings', {}), /حاجة/);
});
