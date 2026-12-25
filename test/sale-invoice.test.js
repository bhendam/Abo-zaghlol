// فاتورة البيع والمسودة وبكشها. الحالات ١٢ لـ٢١ في reference/old-bugs.js، وكلها بتغلط في القديم ماعدا ٢٠.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { preview } from '../src/preview.js';
import * as ops from '../src/ops.js';
import { accountStatement } from '../src/derive.js';
import { loads } from '../src/trips.js';
import { drafts } from '../src/alerts.js';

const draft = (o = {}) => sale({ boxes: 10, amount: 0, ...o });
const at = b => ({ f1: b.box('f1').intact, f2: b.box('f2').intact, m1: b.box('m1').intact, m2: b.box('m2').intact, dm1: b.cash('m1'), dm2: b.cash('m2'), df1: b.cash('f1'), df2: b.cash('f2') });
const zero = { f1: 0, f2: 0, m1: 0, m2: 0, dm1: 0, dm2: 0, df1: 0, df2: 0 };
const is = (b, o, msg) => assert.deepEqual(at(b), { ...zero, ...o }, msg);

test('١٢: المسودة حركة واحدة في السجل وفي كل قايمة وكشف، وبكشها جواها', () => {
  const b = book(), n = b.ledger.length;
  const x = b.do('sale', draft({ driverId: 'd1' }));
  assert.equal(b.ledger.length, n + 1);
  assert.deepEqual(b.s.live.map(r => r.type), ['sale']);
  is(b, { f1: -10, m1: 10 });
  assert.deepEqual(drafts(b.s).map(r => r.id), [x.id]);
  assert.deepEqual([loads(b.s).length, loads(b.s)[0].drafts, loads(b.s)[0].boxes], [1, 1, 10]);
  for (const id of ['m1', 'f1']) {
    const { rows } = accountStatement(b.s, id);
    assert.deepEqual(rows.map(r => [r.id, r.type, r.draft, r.amount, Math.abs(r.boxes)]), [[x.id, 'sale', true, 0, 10]], id);
  }
});

test('الخانة الفاضية = مسودة، والبكش الفاضي = صفر', () => {
  const b = book();
  for (const amount of ['', null, undefined]) assert.equal(b.do('sale', draft({ amount })).amount, 0);
  assert.equal(b.do('sale', sale({ boxes: '' })).boxes, 0);
  b.do('box', { from: 'm1', to: 'WH', intact: 3, damaged: '' });
  assert.throws(() => b.do('sale', { ...sale(), boxes: '', amount: '' }), /من غير سعر ومن غير بكش/);
  const x = b.do('sale', sale({ boxes: 4, farmId: 'f2' }));
  assert.equal(b.do('edit', { id: x.id, amount: '' }).amount, 0, 'مسح السعر يرجّعها مسودة');
  assert.equal(b.cash('f2'), 0);
  const e = b.do('expense', { category: 'عمال', farmId: 'f1', amount: 5, note: 'x', driverId: 'd1' });
  assert.equal('driverId' in b.do('edit', { id: e.id, driverId: '' }), false);
});

test('١٣ و١٧: كتابة السعر مابتلمسش البكش، ومن أول ضغطة', () => {
  const b = book();
  const x = b.do('sale', draft());
  const y = b.do('edit', { id: x.id, boxes: 12 });
  is(b, { f1: -12, m1: 12 });
  b.do('edit', { id: y.id, amount: EGP(5000) });
  is(b, { f1: -12, m1: 12, dm1: EGP(5000), df1: EGP(5000) });
  assert.equal(drafts(b.s).length, 0);
  assert.equal(b.s.live.length, 1);
});

for (const amount of [0, EGP(5000)]) test(`١٤: تغيير المبيع والمزرعة والعدد والتاريخ، ${amount ? 'بسعر' : 'مسودة'}`, () => {
  const b = book();
  let x = b.do('sale', draft({ amount }));
  x = b.do('edit', { id: x.id, merchantId: 'm2' });
  is(b, { f1: -10, m2: 10, dm2: amount, df1: amount }, 'المبيع');
  x = b.do('edit', { id: x.id, farmId: 'f2' });
  is(b, { f2: -10, m2: 10, dm2: amount, df2: amount }, 'المزرعة');
  x = b.do('edit', { id: x.id, boxes: 7 });
  is(b, { f2: -7, m2: 7, dm2: amount, df2: amount }, 'العدد');
  x = b.do('edit', { id: x.id, date: '2026-12-18', merchantId: 'm1', farmId: 'f1', boxes: 9 });
  is(b, { f1: -9, m1: 9, dm1: amount, df1: amount }, 'كله مع بعض');
  assert.equal(accountStatement(b.s, 'm2').rows.length, 0);
  b.do('cancel', { id: x.id });
  is(b, {}, 'الإلغاء يرجّع الاتنين');
});

test('١٥ و١٦ و١٨: مافيش حركة بكش منفصلة تتلغي لوحدها، ولا فاتورة من غير بكشها', () => {
  const b = book();
  const x = b.do('sale', draft());
  assert.throws(() => b.do('edit', { id: x.id, intact: 3 }), /intact/);
  assert.equal(b.s.live.some(r => r.type === 'box'), false);
  b.do('cancel', { id: x.id });
  is(b, {});
  assert.throws(() => b.do('edit', { id: x.id, amount: 5 }), /قبل كده/, 'نسخة قديمة مفتوحة على الشاشة ماترجّعش الملغي');
});

test('١٩: فاتورة متصفّية: تعديل عددها يمشي على البكش من غير ما يلمس التصفية', () => {
  const b = book();
  const x = b.do('sale', sale({ boxes: 10 }));
  b.do('settle', settle());
  b.do('edit', { id: x.id, boxes: 8 });
  assert.deepEqual([b.box('m1').intact, b.box('f1').intact, b.cash('m1')], [8, -8, EGP(100000)]);
  assert.equal(b.s.settlements[0].pending, null);
});

test('٢٠: تحصيل قبل السعر: الرصيد بالسالب وبعد السعر مظبوط', () => {
  const b = book();
  const x = b.do('sale', draft());
  b.do('collect', { merchantId: 'm1', amount: EGP(2000) });
  assert.equal(b.cash('m1'), -EGP(2000));
  assert.equal(accountStatement(b.s, 'm1').drafts, 1, 'الكشف يقول إن الرصيد ناقص سعر');
  b.do('edit', { id: x.id, amount: EGP(5000) });
  assert.equal(b.cash('m1'), EGP(3000));
  assert.deepEqual(accountStatement(b.s, 'm1').rows.map(r => r.after), [EGP(5000), EGP(3000)]);
  assert.equal(accountStatement(b.s, 'm1').drafts, 0);
});

test('السماح لمبيع عنده مسودة يترفض: رصيده لسه مش كامل', () => {
  const b = book();
  const x = b.do('sale', draft());
  b.do('collect', { merchantId: 'm1', amount: EGP(2000) });
  assert.throws(() => b.do('forgive', { entityId: 'm1', amount: -EGP(2000), note: 'فرق' }), e => e.code === 'DRAFTS' && e.ids[0] === x.id);
});

test('٢١: مبيع عنده مسودة مايتحذفش حتى لو رجّع البكش كله', () => {
  const b = book();
  b.do('sale', draft());
  b.do('box', { from: 'm1', to: 'WH', intact: 10 });
  assert.throws(() => b.do('removeEntity', { entityId: 'm1' }), /من غير سعر/);
});

test('تسجيل مكرر: المعاينة تنبّه لو نفس البيعة اتسجّلت، أو بكشها اتسجّل لوحده', () => {
  const b = book();
  const x = b.do('sale', draft());
  const look = (name, input) => preview(b.ledger, ops[name](b.s, input, b.ctx())).similar;
  assert.deepEqual(look('sale', draft({ amount: EGP(5000) })), [x.id], 'نفس العدد');
  assert.deepEqual(look('sale', draft({ boxes: 11 })), []);
  assert.deepEqual(look('sale', draft({ merchantId: 'm2' })), []);
  assert.deepEqual(look('sale', draft({ date: '2026-12-19' })), []);
  assert.deepEqual(look('box', { date: '2026-12-20', from: 'f1', to: 'm1', intact: 10 }), [x.id], 'بكش البيعة جواها، ماتسجّلوش تاني');
  assert.deepEqual(look('edit', { id: x.id, amount: EGP(5000) }), [], 'التعديل مش تكرار لنفسه');
  const y = b.do('box', { from: 'f2', to: 'm2', intact: 5 });
  assert.deepEqual(look('sale', draft({ farmId: 'f2', merchantId: 'm2', boxes: 5 })), [y.id]);
  const z = b.do('sale', sale({ merchantId: 'm2', boxes: 0 }));
  assert.deepEqual(look('sale', sale({ merchantId: 'm2', boxes: 3 })), [z.id], 'نفس المبلغ');
});

test('كشف الجهة: فلوس وبكش في سطر واحد لكل حركة، وبيبدأ برصيد أول المدة', () => {
  const b = book();
  b.do('openCash', { entityId: 'm1', amount: EGP(100), date: '2026-12-01' });
  b.do('openBox', { loc: 'm1', intact: 5, date: '2026-12-01' });
  b.do('sale', sale({ date: '2026-12-10', boxes: 10, amount: EGP(1000) }));
  b.do('collect', { date: '2026-12-11', merchantId: 'm1', amount: EGP(400) });
  b.do('box', { date: '2026-12-12', from: 'm1', to: 'WH', intact: 3, damaged: 1 });
  b.do('audit', { date: '2026-12-13', loc: 'm1', intact: 9 });
  b.do('sale', sale({ date: '2026-12-14', boxes: 2, amount: 0 }));
  const all = accountStatement(b.s, 'm1');
  assert.deepEqual([all.closing, { ...all.closingBoxes }], [b.cash('m1'), b.box('m1')]);
  const s = accountStatement(b.s, 'm1', { from: '2026-12-10', to: '2026-12-13' });
  assert.deepEqual([s.opening, s.openingBoxes.intact], [EGP(100), 5]);
  assert.deepEqual(s.rows.map(r => [r.type, r.amount, r.after, r.boxes, r.boxesAfter.intact]), [
    ['sale', EGP(1000), EGP(1100), 10, 15], ['collection', -EGP(400), EGP(700), 0, 15], ['box', 0, EGP(700), -4, 11], ['audit', 0, EGP(700), -2, 9]]);
  assert.deepEqual([s.closing, s.closingBoxes.intact], [EGP(700), 9]);
  const wh = accountStatement(b.s, 'WH');
  assert.deepEqual([wh.rows.map(r => [r.boxes, r.damaged]), { ...wh.closingBoxes }], [[[3, 1]], b.box('WH')], 'المخزن سليم وتالف');
});

// كل تعديل على المسودة لوحده، وبعده السعر، وبعده الإلغاء. والتعديل مفتوح من سطر البكش في الكشف، مش من الفاتورة
for (const [name, patch, boxes, money] of [
  ['العدد', { boxes: 7 }, { f1: -7, m1: 7 }, { df1: 'P', dm1: 'P' }],
  ['المبيع', { merchantId: 'm2' }, { f1: -10, m2: 10 }, { df1: 'P', dm2: 'P' }],
  ['المزرعة', { farmId: 'f2' }, { f2: -10, m1: 10 }, { df2: 'P', dm1: 'P' }],
  ['التاريخ', { date: '2026-12-18' }, { f1: -10, m1: 10 }, { df1: 'P', dm1: 'P' }],
]) for (const side of ['m1', 'f1']) test(`المسودة وبكشها: ${name} من كشف ${side}، ثم السعر، ثم الحذف`, () => {
  const b = book(), P = EGP(5000);
  b.do('sale', draft());
  const row = accountStatement(b.s, side).rows[0];
  const x = b.do('edit', { id: row.id, ...patch });
  is(b, boxes, 'مسودة: البكش اتنقل والفلوس صفر');
  assert.deepEqual(drafts(b.s).map(r => r.id), [x.id], 'الفاتورة هي اللي اتعدّلت');
  for (const [k, v] of Object.entries(patch)) assert.equal(drafts(b.s)[0][k], v);
  const y = b.do('edit', { id: x.id, amount: P });
  is(b, { ...boxes, ...Object.fromEntries(Object.keys(money).map(k => [k, P])) }, 'بعد السعر');
  assert.equal(drafts(b.s).length, 0);
  b.do('cancel', { id: y.id });
  is(b, {}, 'بعد الحذف');
});

test('حذف مسودة من سطر البكش يشيل الفاتورة، والعكس مالوش حركة سايبة', () => {
  const b = book();
  b.do('sale', draft());
  b.do('cancel', { id: accountStatement(b.s, 'f1').rows[0].id });
  is(b, {});
  assert.deepEqual([drafts(b.s).length, b.s.live.length, accountStatement(b.s, 'm1').rows.length], [0, 0, 0]);
});
