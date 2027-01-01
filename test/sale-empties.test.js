// بكش فارغ راح مع فاتورة البيع على نفس العربية: 78 فاتورة + 2 فارغ. كل الأسامي والأرقام متخيّلة
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { kit } from './bridge.test.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { preview } from '../src/preview.js';
import { accountStatement } from '../src/derive.js';
import { rootOf } from '../src/rules.js';
const two = b => [b.box('f1').intact, b.box('m1').intact], money = b => JSON.stringify([...b.s.cash]);
const full = (o = {}) => sale({ boxes: 78, empties: 2, driverId: 'd1', ...o });

test('78 فاتورة و2 فارغ: الطرفين بيتحركوا 80، والفلوس والعمولة زي فاتورة من غير فارغ', () => {
  const a = book(), b = book();
  a.do('sale', full({ driverId: undefined })); b.do('sale', sale({ boxes: 78 }));
  assert.deepEqual([two(a), two(b)], [[-80, 80], [-78, 78]]);
  assert.equal(money(a), money(b));
  a.do('settle', settle()); b.do('settle', settle());
  assert.equal(a.commission(), b.commission()); assert.equal(money(a), money(b));
  assert.deepEqual(accountStatement(a.s, 'm1').rows.filter(r => r.boxes).map(r => [r.boxes, r.boxesAfter.intact]), [[80, 80]], 'سطر واحد بالـ80، مش سطرين');
});
test('تغيير المزرعة والمبيع والتاريخ بياخد الفارغ معاه، والحذف والتراجع بيشيلوه', () => {
  const b = book(), r = b.do('sale', full());
  const e = b.do('edit', { id: r.id, farmId: 'f2', merchantId: 'm2', date: '2026-12-18' });
  assert.deepEqual([two(b), b.box('f2').intact, b.box('m2').intact, e.empties, e.date], [[0, 0], -80, 80, 2, '2026-12-18']);
  b.do('undo', { opId: b.s.idx.lastOp }); assert.deepEqual(two(b), [-80, 80]);
  b.do('cancel', { id: r.id }); assert.deepEqual(two(b), [0, 0]);
});
test('تعديل الفارغ لوحده ومسحه، والمسودة بتحرّك فارغها على طول', () => {
  const b = book(), r = b.do('sale', full({ amount: 0 })); assert.deepEqual(two(b), [-80, 80]);
  const p = b.do('edit', { id: r.id, amount: EGP(5000) }); assert.deepEqual([two(b), p.empties], [[-80, 80], 2]);
  const q = b.do('edit', { id: p.id, empties: 5 }); assert.deepEqual(two(b), [-83, 83]);
  const z = b.do('edit', { id: q.id, empties: null }); assert.deepEqual([two(b), 'empties' in z && z.empties !== undefined], [[-78, 78], false]);
});
test('فاتورة متصفّية: تغيير الفارغ لوحده من غير سؤال ومن غير ما التصفية تستنى تأكيد', () => {
  const b = book(), r = b.do('sale', full({ driverId: undefined })), st = b.do('settle', settle()), m = money(b);
  const e = b.do('edit', { id: r.id, empties: 4 });
  assert.deepEqual([b.s.settlements[0].pending, b.s.idx.covered.get(rootOf(e)), money(b), two(b)], [null, st.id, m, [-82, 82]]);
});
test('العدد لازم صحيح وأكبر من صفر، وفارغ من غير فاتورة بيترفض', () => {
  const b = book();
  for (const empties of [0, -2, 1.5]) assert.throws(() => b.do('sale', full({ empties })), e => e.code === 'FIELD');
  assert.throws(() => b.do('sale', full({ boxes: 0, amount: 0 })), e => e.code === 'EMPTY');
});
test('الفارغ اللي اتسجّل لوحده نقل بكش وجوه الفاتورة كمان بينبّه، من الناحيتين', () => {
  const box = { type: 'box', from: 'f1', to: 'm1', intact: 2, damaged: 0 }, at = { opId: 'n', date: '2026-12-20', createdAt: 'x' };
  const a = book(), t = a.do('box', { from: 'f1', to: 'm1', intact: 2 });
  assert.deepEqual(preview(a.ledger, [{ id: 'n1', type: 'sale', ...full(), ...at }]).similar, [t.id]);
  const b = book(), r = b.do('sale', full());
  assert.deepEqual(preview(b.ledger, [{ id: 'n1', ...box, ...at }]).similar, [r.id]);
});
test('الشاشة: بيتحفظ في حركة واحدة، ويرجع زي ما هو، ويتمسح', () => {
  const k = kit(), tx = k.push({ type: 'sale', f: 'f1', m: 'm1', d: 'd1', boxes: 78, emp: 2, amt: 90000 });
  assert.deepEqual(tx.recs.filter(r => r.type !== 'cycle_open').map(r => [r.type, r.boxes, r.empties]), [['sale', 78, 2]]);
  assert.deepEqual([k.last('sale').boxes, k.last('sale').emp, k.box('f1'), k.box('m1')], [78, 2, -80, 80]);
  k.edit('sale', { m: 'm2' }); assert.deepEqual([k.box('m1'), k.box('m2')], [0, 80]);
  k.edit('sale', { emp: undefined }); assert.deepEqual([k.box('f1'), k.box('m2'), 'emp' in k.last('sale')], [-78, 78, false]);
});
test('النسخة الاحتياطية بترجّع الفارغ', async () => {
  const b = book(); b.do('sale', full());
  const back = await planImport([], exportBook(await chain('', b.ledger)));
  assert.equal(back.findLast(r => r.type === 'sale').empties, 2);
});
