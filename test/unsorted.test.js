// وارد البكش بيتسجّل إجمالي، ومسئول المخزن يبلّغ بالسليم والتالف بعدين.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, EGP } from './helpers.js';
import { accountStatement } from '../src/derive.js';
import { unsortedBoxes } from '../src/alerts.js';

const got = (b, n = 80, o = {}) => b.do('box', { from: 'm1', to: 'WH', unsorted: n, ...o });
const sum = b => [...b.s.boxes.values()].reduce((t, v) => t + v.intact + v.damaged, 0);

test('الإجمالي ينزل من المبيع فوراً ويستنى الفرز في المخزن', () => {
  const b = book();
  b.do('openBox', { loc: 'm1', intact: 100 });
  const x = got(b);
  assert.deepEqual([b.box('m1').intact, b.box('WH'), b.s.unsorted, sum(b)], [20, { intact: 0, damaged: 0 }, 80, 0]);
  assert.deepEqual(unsortedBoxes(b.s).map(r => [r.id, r.unsorted]), [[x.id, 80]]);
});

test('الفرز على نفس الحركة: التالف بس بيتكتب والباقي سليم، والمبيع مايتلمسش', () => {
  const b = book();
  const x = got(b);
  b.today = '2026-12-22';
  const y = b.do('sortBoxes', { id: x.id, damaged: 10 });
  assert.deepEqual([b.box('m1').intact, b.box('WH'), b.s.unsorted, sum(b)], [-80, { intact: 70, damaged: 10 }, 0, 0]);
  assert.equal(b.s.live.length, 1);
  assert.equal(y.date, '2026-12-20', 'بتاريخ الوارد مش الفرز');
  assert.equal(unsortedBoxes(b.s).length, 0);
  assert.throws(() => b.do('sortBoxes', { id: y.id, damaged: 5 }), /متفرزة/);
  assert.throws(() => b.do('sortBoxes', { id: x.id, damaged: 5 }), /قبل كده/);
});

test('كله سليم، والتالف أكتر من الإجمالي يترفض، والعدد الغلط يتصلّح بالتعديل', () => {
  const b = book();
  const x = got(b, 30);
  assert.throws(() => b.do('sortBoxes', { id: x.id, damaged: 31 }), /أكتر/);
  assert.throws(() => b.do('sortBoxes', { id: x.id }), /التالف/);
  const y = b.do('edit', { id: x.id, unsorted: 28 });
  b.do('sortBoxes', { id: y.id, damaged: 0 });
  assert.deepEqual([b.box('WH'), b.box('m1').intact], [{ intact: 28, damaged: 0 }, -28]);
});

test('إهمال السواق يتكتب مع الفرز', () => {
  const b = book();
  const x = got(b, 80, { driverId: 'd1' });
  b.do('sortBoxes', { id: x.id, damaged: 10, negligence: true });
  assert.equal(b.s.driverDamage.get('d1'), 10);
});

test('من غير فرز للمخزن بس، ومايتخلطش بسليم وتالف', () => {
  const b = book();
  assert.throws(() => b.do('box', { from: 'WH', to: 'm1', unsorted: 5 }), /المخزن/);
  assert.throws(() => got(b, 5, { intact: 3 }), /الإجمالي/);
  assert.throws(() => b.do('box', { from: '#PURCHASE', to: 'WH', unsorted: 5 }), /مزرعة أو مبيع/);
  assert.throws(() => got(b, 0), /عدد/);
});

test('جرد المخزن وفيه بكش من غير فرز: ينبّه، ولو كمّل الفرز بعدها يظبط الفرق لوحده', () => {
  const b = book();
  b.do('openBox', { loc: 'WH', intact: 100, date: '2026-12-01' });
  const x = got(b, 20);
  assert.throws(() => b.do('audit', { loc: 'WH', intact: 115, damaged: 5 }), e => e.code === 'PENDING' && e.boxes.length === 1);
  b.do('audit', { loc: 'm1', intact: 0 });
  b.do('audit', { loc: 'WH', intact: 115, damaged: 5 }, { acceptPending: true });
  b.do('sortBoxes', { id: x.id, damaged: 5 });
  const a = b.s.audits.find(q => q.loc === 'WH');
  assert.deepEqual([a.diffIntact, a.diffDamaged, b.box('WH')], [0, 0, { intact: 115, damaged: 5 }]);
});

test('كشف المخزن فيه عمود لسه ماتفرزش', () => {
  const b = book();
  const x = got(b, 20);
  let s = accountStatement(b.s, 'WH');
  assert.deepEqual([s.rows.map(r => [r.boxes, r.damaged, r.unsorted]), s.closingUnsorted], [[[0, 0, 20]], 20]);
  b.do('sortBoxes', { id: x.id, damaged: 2 });
  s = accountStatement(b.s, 'WH');
  assert.deepEqual([s.rows.map(r => [r.boxes, r.damaged, r.unsorted]), s.closingUnsorted], [[[18, 2, 0]], 0]);
  assert.equal(accountStatement(b.s, 'm1').rows[0].boxes, -20);
});
