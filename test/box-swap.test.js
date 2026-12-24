// استبدال تالف: تالف يخرج وسليم يدخل بداله، حركة واحدة بتتعدّل وتتلغي كلها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, EGP } from './helpers.js';
import { monthSummary } from '../src/report.js';
import { accountStatement } from '../src/derive.js';

const start = () => { const b = book(); b.do('openBox', { loc: 'WH', intact: 50, damaged: 20 }); return b; };
const wh = b => b.box('WH');
const net = b => monthSummary(b.s, '2026-12').net;

test('حركة واحدة بالطرفين، وتكلفتها على الشركة زي الشراء', () => {
  const b = start(), was = b.ledger.length;
  b.do('swapBoxes', { damaged: 12, intact: 10, cost: EGP(300) });
  assert.equal(b.ledger.length, was + 1);
  assert.deepEqual(wh(b), { intact: 60, damaged: 8 });
  assert.deepEqual([monthSummary(b.s, '2026-12').boxPurchases, net(b)], [EGP(300), -EGP(300)]);
  const row = accountStatement(b.s, 'WH').rows.at(-1);
  assert.deepEqual([row.type, row.boxes, row.damaged], ['box_swap', 10, -12]);
  assert.equal([...b.s.boxes.values()].reduce((t, x) => t + x.intact + x.damaged, 0), 0, 'البكش بيقفل على صفر');
  assert.equal(b.s.cash.size, 0, 'مابتحركش رصيد حد');
});

test('التعديل والإلغاء للحركة كلها', () => {
  const b = start(), x = b.do('swapBoxes', { damaged: 12, intact: 10, cost: EGP(300) });
  const y = b.do('edit', { id: x.id, damaged: 5, intact: 6, cost: '' });
  assert.deepEqual([wh(b), net(b)], [{ intact: 56, damaged: 15 }, 0]);
  b.do('cancel', { id: y.id });
  assert.deepEqual([wh(b), net(b)], [{ intact: 50, damaged: 20 }, 0]);
});

test('لازم الطرفين، وغير كده «بكش» العادي', () => {
  const b = start();
  for (const input of [{ damaged: 5 }, { intact: 5 }, { damaged: 0, intact: 5 }, { damaged: 1.5, intact: 5 }]) assert.throws(() => b.do('swapBoxes', input), e => e.code === 'FIELD');
  b.do('swapBoxes', { damaged: 100, intact: 1 });
  assert.equal(wh(b).damaged, -80, 'السالب يتعرض ومايتمنعش');
});
