// رصيد المبيع مقسوم اتنين: سمك آخر ٧ أيام، والباقي من قبلهم. المجموع دايماً هو الرصيد.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP, bare } from './helpers.js';
import { buyerAges } from '../src/buyers.js';
import { alerts } from '../src/alerts.js';

const T = '2026-12-20'; // أول يوم في المدة ١٤، واللي قبله قديم
const buy = (b, date, amount, o = {}) => b.do('sale', sale({ date, amount: EGP(amount), ...o }));
const pay = (b, amount, o = {}) => b.do('collect', { merchantId: 'm1', amount: EGP(amount), ...o });
const age = (b, today = T, id = 'm1') => {
  const a = buyerAges(b.s, { today }).get(id);
  assert.equal(a.recent.owed + a.older.owed, a.balance);
  assert.equal(a.balance, b.cash(id));
  return a;
};
const nums = a => [a.balance, a.recent.sold, a.recent.owed, a.older.owed].map(n => n / 100);
const late = (b, today = T) => bare(alerts(b.s, { today }).know.items).filter(i => i.kind === 'late_payment');

test('مبيع من غير حركة: كله صفر', () => {
  assert.deepEqual(age(book()), { balance: 0, days: 7, from: '2026-12-14', recent: { sold: 0, owed: 0 }, older: { owed: 0, since: null, days: 0 }, late: false, drafts: 0 });
});

test('حد الـ٧ أيام شامل النهارده: يوم ١٤ جوه ويوم ١٣ بره', () => {
  const b = book();
  buy(b, '2026-12-13', 100);
  buy(b, '2026-12-14', 200);
  buy(b, T, 300);
  const a = age(b);
  assert.deepEqual(nums(a), [600, 500, 500, 100]);
  assert.deepEqual([a.older.since, a.older.days, a.late], ['2026-12-13', 7, true]);
  assert.deepEqual(late(b), [{ kind: 'late_payment', id: 'm1', since: '2026-12-13', days: 7, amount: EGP(100), recent: EGP(500) }]);
});

test('دفعة قد القديم بالظبط: مش متأخر، وسمك الأسبوع زي ما هو', () => {
  const b = book();
  buy(b, '2026-12-01', 100);
  buy(b, T, 300);
  pay(b, 99);
  assert.deepEqual(nums(age(b)), [301, 300, 300, 1]);
  pay(b, 1);
  assert.deepEqual(nums(age(b)), [300, 300, 300, 0]);
  assert.deepEqual([age(b).late, age(b).older.since, late(b).length], [false, null, 0]);
});

test('دفعة أكلت من الأسبوع: يبان سمكه كله والباقي عليه منه', () => {
  const b = book();
  buy(b, '2026-12-01', 100);
  buy(b, T, 300);
  pay(b, 250);
  assert.deepEqual(nums(age(b)), [150, 300, 150, 0]);
});

test('اللي ليه عندنا: القديم صفر والسالب كله في الناحية الجديدة', () => {
  const b = book();
  buy(b, '2026-12-01', 100);
  buy(b, T, 300);
  pay(b, 500);
  assert.deepEqual(nums(age(b)), [-100, 300, -100, 0]);
  assert.equal(age(b).late, false);
});

test('رصيد البداية قديم حتى لو مكتوب النهارده، ولو كان ليه بيقلل اللي عليه', () => {
  const b = book();
  b.do('openCash', { entityId: 'm1', amount: EGP(400), date: T });
  buy(b, T, 300);
  assert.deepEqual(nums(age(b)), [700, 300, 300, 400]);
  assert.equal(age(b).late, true);
  pay(b, 400);
  assert.deepEqual([nums(age(b)), age(b).late], [[300, 300, 300, 0], false]);
  const c = book();
  c.do('openCash', { entityId: 'm1', amount: -EGP(400), date: T });
  buy(c, T, 300);
  assert.deepEqual(nums(age(c)), [-100, 300, -100, 0]);
});

test('الخصم والديون المعدومة والسماح بيقفلوا الأقدم زي التحصيل', () => {
  for (const f of [
    b => b.do('discount', { merchantId: 'm1', amount: EGP(100), kind: 'discount', note: 'x' }),
    b => b.do('discount', { merchantId: 'm1', amount: EGP(100), kind: 'bad_debt', note: 'x' }),
  ]) {
    const b = book();
    buy(b, '2026-12-01', 100);
    buy(b, T, 300);
    f(b);
    assert.deepEqual(nums(age(b)), [300, 300, 300, 0]);
  }
});

test('المسودات عددها ظاهر ومش داخلة في المبلغ، ولما تتسعّر تدخل بتاريخ البيعة', () => {
  const b = book();
  const x = buy(b, '2026-12-01', 0, { boxes: 3 });
  buy(b, T, 0, { boxes: 2 });
  assert.deepEqual([nums(age(b)), age(b).drafts], [[0, 0, 0, 0], 2]);
  b.do('edit', { id: x.id, amount: EGP(50) });
  assert.deepEqual([nums(age(b)), age(b).drafts, age(b).late], [[50, 0, 0, 50], 1, true]);
});

test('تعديل التاريخ والمبيع والإلغاء بينقلوا الفلوس بين الناحيتين', () => {
  const b = book();
  let x = buy(b, T, 300);
  x = b.do('edit', { id: x.id, date: '2026-12-10' });
  assert.deepEqual(nums(age(b)), [300, 0, 0, 300]);
  x = b.do('edit', { id: x.id, merchantId: 'm2' });
  assert.deepEqual(nums(age(b)), [0, 0, 0, 0]);
  assert.deepEqual(nums(age(b, T, 'm2')), [300, 0, 0, 300]);
  b.do('cancel', { id: x.id });
  assert.deepEqual(nums(age(b, T, 'm2')), [0, 0, 0, 0]);
});

test('عدد الأيام إعداد: بيغيّر التقسيم والتأخير، ومايقبلش صفر ولا كسر', () => {
  const b = book();
  buy(b, '2026-12-10', 100);
  assert.equal(b.s.settings.lateDays, 7);
  assert.equal(age(b).late, true);
  b.do('setSettings', { lateDays: 11 });
  assert.deepEqual([age(b).days, age(b).from, age(b).late, late(b).length], [11, '2026-12-10', false, 0]);
  assert.equal(b.s.settings.driverDay, 4);
  b.do('setSettings', { lateDays: 10 });
  assert.equal(age(b).late, true);
  for (const lateDays of [0, -1, 1.5, '7', 366]) assert.throws(() => b.do('setSettings', { lateDays }));
});

test('٣٠٠ دفتر عشوائي: التقسيم زي حساب «الأقدم الأول» فاتورة فاتورة', () => {
  let seed = 7;
  const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let k = 0; k < 300; k++) {
    const b = book();
    const open = rnd(3) ? 0 : (rnd(400) - 150) * 100;
    if (open) b.do('openCash', { entityId: 'm1', amount: open, date: T });
    let old = Math.max(0, open), fresh = 0, paid = Math.max(0, -open), sold = 0;
    for (let i = 0; i < 6; i++) {
      const date = `2026-12-${String(5 + rnd(16)).padStart(2, '0')}`, n = 1 + rnd(300);
      if (rnd(2)) { buy(b, date, n); if (date >= '2026-12-14') { fresh += n * 100; sold += n * 100; } else old += n * 100; }
      else { pay(b, n, { date }); paid += n * 100; }
    }
    const older = Math.max(0, old - paid), a = age(b);
    assert.deepEqual([a.older.owed, a.recent.owed, a.recent.sold], [older, fresh - Math.max(0, paid - old), sold]);
    assert.equal(a.late, older > 0);
    assert.equal(a.older.since === null, older === 0);
  }
});

test('أقدم فاتورة: اللي اتقفلت بالظبط ماتتحسبش، ورصيد البداية بيتقفل الأول', () => {
  const b = book();
  buy(b, '2026-12-01', 100);
  buy(b, '2026-12-10', 50);
  pay(b, 100);
  assert.deepEqual([age(b).older.since, age(b).older.days], ['2026-12-10', 10]);
  b.do('openCash', { entityId: 'm1', amount: EGP(100), date: '2026-12-05' });
  assert.equal(age(b).older.since, '2026-12-01');
});

// «منه كام من آخر 7 أيام» مع رصيد البداية، عشان المبايع مايطلعوش متأخرين من أول يوم
test('رصيد البداية مقسوم: الجزء الجديد مع سمك المدة، ويقدم بعد ٧ أيام من تاريخه', () => {
  const b = book();
  b.do('openCash', { entityId: 'm1', amount: EGP(500), recent: EGP(200), date: T });
  buy(b, T, 100);
  assert.deepEqual(nums(age(b)), [600, 300, 300, 300]);
  pay(b, 300);
  assert.deepEqual([nums(age(b)), age(b).late], [[300, 300, 300, 0], false], 'القديم بيتقفل الأول');
  assert.deepEqual(nums(age(b, '2026-12-26')), [300, 300, 300, 0], 'آخر يوم جوه المدة');
  assert.deepEqual([nums(age(b, '2026-12-27')), age(b, '2026-12-27').older.since], [[300, 0, 0, 300], T]);
});

test('رصيد كله جديد: مش متأخر أول يوم. ورصيد المبيع نفسه مابيتغيّرش بالتقسيم', () => {
  const b = book();
  b.do('setEntity', { entityId: 'm9', kind: 'merchant', name: 'مبيع تاء', openingCash: EGP(500), openingRecent: EGP(500) });
  const a = age(b, T, 'm9');
  assert.deepEqual([nums(a), a.late, late(b).length], [[500, 500, 500, 0], false, 0]);
});

test('تعديل الجزء الجديد، وتفضيته ترجّعه كله قديم', () => {
  const b = book();
  let o = b.do('openCash', { entityId: 'm1', amount: EGP(500), recent: EGP(200), date: T });
  o = b.do('edit', { id: o.id, recent: EGP(500) });
  assert.deepEqual(nums(age(b)), [500, 500, 500, 0]);
  assert.throws(() => b.do('edit', { id: o.id, amount: EGP(400) }), /أكبر/);
  o = b.do('edit', { id: o.id, recent: 0 });
  assert.deepEqual(nums(age(b)), [500, 0, 0, 500]);
});

test('الجزء الجديد للمبيع بس، ومايزيدش عن الرصيد ولا يتكتب مع رصيد ليه أو من غير رصيد', () => {
  const b = book();
  const no = (o, re) => assert.throws(() => b.do('openCash', { entityId: 'm1', amount: EGP(100), date: T, ...o }), re);
  no({ recent: EGP(101) }, /أكبر/);
  no({ amount: -EGP(100), recent: EGP(1) }, /أكبر/);
  no({ recent: -1 });
  no({ entityId: 'f1', recent: EGP(1) }, /للمبيع/);
  assert.throws(() => b.do('setEntity', { entityId: 'm9', kind: 'merchant', name: 'مبيع تاء', openingRecent: EGP(5) }), /رصيد/);
});

test('أقدم فاتورة بعد ما الجزء القديم من رصيد البداية يتقفل', () => {
  const b = book();
  b.do('openCash', { entityId: 'm1', amount: EGP(100), recent: EGP(40), date: T });
  buy(b, '2026-12-01', 50);
  pay(b, 60);
  assert.deepEqual([nums(age(b)), age(b).older.since], [[90, 40, 40, 50], '2026-12-01']);
});
