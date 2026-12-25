// تعديل بعد التصفية: التصفية القديمة تتصحّح وتتأكد من تاني، والفرق بيتحاسب بره البرنامج.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { statement } from '../src/derive.js';

const accept = (b, op, input) => {
  try { return b.do(op, input); } catch (e) {
    if (e.code !== 'CONFIRM') throw e;
    return b.do(op, input, { acceptNetDelta: e.netDelta, acceptClose: e.close });
  }
};
const st = (b, id) => b.s.settlements.find(x => x.id === id);
const pay = (b, n, o = {}) => b.do('payFarm', { farmId: 'f1', amount: EGP(n), ...o });
const start = (amount = 100000) => {
  const b = book(), x = b.do('sale', sale({ amount: EGP(amount) })), s = b.do('settle', settle());
  return { b, x, s };
};

test('دفعت كامل وبعدها البيعة نقصت: الفرق معلّق، والتأكيد يقفله ويرجّع المزرعة صفر', () => {
  const { b, x, s } = start();
  pay(b, 95850);
  accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  assert.deepEqual(st(b, s.id).pending, { oldNet: EGP(95850), newNet: EGP(86250), diff: -EGP(9600) });
  assert.equal(b.cash('f1'), -EGP(9600));
  assert.throws(() => b.do('reconfirm', { id: s.id }), e => e.code === 'CONFIRM' && e.close === -EGP(9600));
  const c = accept(b, 'reconfirm', { id: s.id });
  assert.equal(b.cash('f1'), 0);
  assert.equal(st(b, s.id).pending, null);
  assert.deepEqual([c.total, c.commission, c.closed], [EGP(90000), EGP(3750), -EGP(9600)]);
  assert.equal(b.ledger.find(r => r.id === s.id).total, EGP(100000), 'الأرقام القديمة لسه في السجل');
  assert.throws(() => b.do('reconfirm', { id: s.id }), /مش محتاجة/);
});

test('البيعة زادت بعد الدفع: نفس الفكرة بالعكس، ولو دفعت الفرق من البرنامج مايتقفلش مرتين', () => {
  const { b, x, s } = start(90000);
  pay(b, 86250);
  accept(b, 'edit', { id: x.id, amount: EGP(100000) });
  assert.equal(b.cash('f1'), EGP(9600));
  const c = accept(b, 'reconfirm', { id: s.id });
  assert.deepEqual([c.closed, b.cash('f1')], [EGP(9600), 0]);
  b.do('cancel', { id: c.id });
  pay(b, 9600);
  assert.equal(b.do('reconfirm', { id: s.id }).closed, 0);
  assert.equal(b.cash('f1'), 0);
});

test('لسه مادفعتش: مافيش حاجة تتحاسب بره، والرصيد يبقى الصافي الجديد', () => {
  const { b, x, s } = start();
  accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  assert.equal(b.do('reconfirm', { id: s.id }).closed, 0);
  assert.equal(b.cash('f1'), EGP(86250));
});

test('دفعت جزء: يتقفل الزيادة اللي اتدفعت بس', () => {
  const { b, x, s } = start();
  pay(b, 90000);
  accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  assert.equal(accept(b, 'reconfirm', { id: s.id }).closed, -EGP(3750));
  assert.equal(b.cash('f1'), 0);
});

test('فيه تصفية أحدث: القديمة تتصحّح والأحدث رقمها مايتلمسش', () => {
  for (const paid of [true, false]) {
    const b = book();
    const x = b.do('sale', sale({ date: '2026-12-01' })), s1 = b.do('settle', settle({ date: '2026-12-02' }));
    pay(b, 95850, { date: '2026-12-03' });
    b.do('sale', sale({ date: '2026-12-10', amount: EGP(50000) }));
    const s2 = b.do('settle', settle({ date: '2026-12-11' }));
    const at = () => statement(b.s, 'f1').find(r => r.id === s2.id).after;
    const was = at();
    if (paid) pay(b, was / 100, { date: '2026-12-12' });
    const before = b.cash('f1');
    accept(b, 'edit', { id: x.id, amount: EGP(90000) });
    assert.equal(st(b, s2.id).pending, null);
    assert.equal(accept(b, 'reconfirm', { id: s1.id }).closed, -EGP(9600));
    assert.equal(b.cash('f1'), before);
    assert.equal(at(), was);
  }
});

test('الباقي اترحّل للتصفية الأحدث وبعدها اتدفع كله: الفرق يتقفل برضه', () => {
  const b = book();
  const x = b.do('sale', sale({ date: '2026-12-01' })), s1 = b.do('settle', settle({ date: '2026-12-02' }));
  b.do('sale', sale({ date: '2026-12-10', amount: EGP(50000) }));
  b.do('settle', settle({ date: '2026-12-11' }));
  pay(b, b.cash('f1') / 100);
  accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  assert.equal(accept(b, 'reconfirm', { id: s1.id }).closed, -EGP(9600));
  assert.equal(b.cash('f1'), 0);
});

test('دورة جديدة مفتوحة: بيعاتها مابتتخصمش منها الفرق', () => {
  const { b, x, s } = start();
  pay(b, 95850);
  b.do('sale', sale({ amount: EGP(30000) }));
  accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  assert.throws(() => b.do('settle', settle()), e => e.code === 'RECONFIRM');
  accept(b, 'reconfirm', { id: s.id });
  assert.equal(b.cash('f1'), EGP(30000));
  b.do('settle', settle());
});

test('مصروف اتعدّل أو اتلغى بعد التصفية: نفس المعاملة، والعمولة زي ما هي', () => {
  const b = book();
  b.do('sale', sale());
  const e = b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(1000), note: 'عمال' });
  const i = b.ice({ factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50) });
  const s = b.do('settle', settle());
  assert.deepEqual([s.costs.length, s.costTotal], [2, EGP(1500)]);
  pay(b, 94350);
  accept(b, 'edit', { id: e.id, amount: EGP(1200) });
  assert.equal(st(b, s.id).pending.diff, -EGP(200));
  accept(b, 'cancel', { id: i.id });
  assert.equal(st(b, s.id).pending.diff, EGP(300));
  assert.equal(b.commission(), EGP(4150));
  accept(b, 'reconfirm', { id: s.id });
  assert.equal(b.cash('f1'), 0);
  assert.throws(() => b.do('edit', { id: b.s.live.find(r => r.type === 'expense').id, farmId: 'f2' }), /متصفّي/);
});

test('مصروف جديد على يوم مافيهوش تطليعة يدخل الدورة الجاية', () => {
  const { b, s } = start();
  b.do('expense', { category: 'عمال', date: '2026-12-15', farmId: 'f1', amount: EGP(500), note: 'متأخر' });
  assert.equal(st(b, s.id).pending, null);
  assert.equal(b.s.cycles.get('f1').costTotal, EGP(500));
});

test('تعديل تاني بعد التأكيد: المقارنة بآخر تأكيد', () => {
  const { b, x, s } = start();
  pay(b, 95850);
  const y = accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  accept(b, 'reconfirm', { id: s.id });
  accept(b, 'edit', { id: y.id, amount: EGP(100000) });
  assert.deepEqual(st(b, s.id).pending, { oldNet: EGP(86250), newNet: EGP(95850), diff: EGP(9600) });
  accept(b, 'reconfirm', { id: s.id });
  assert.equal(b.cash('f1'), 0);
});

test('إلغاء: آخر تأكيد بس يتلغي، والتصفية اللي فرقها اتحاسب بره ماتتلغيش', () => {
  const { b, x, s } = start();
  pay(b, 95850);
  const y = accept(b, 'edit', { id: x.id, amount: EGP(90000) });
  const c1 = accept(b, 'reconfirm', { id: s.id });
  accept(b, 'edit', { id: y.id, amount: EGP(80000) });
  const c2 = accept(b, 'reconfirm', { id: s.id });
  assert.throws(() => b.do('cancel', { id: c1.id }), /آخر تأكيد/);
  assert.throws(() => b.do('cancel', { id: s.id }), /بره البرنامج/);
  b.do('cancel', { id: c2.id }); b.do('cancel', { id: c1.id });
  assert.equal(st(b, s.id).pending.oldNet, EGP(95850));
  b.do('cancel', { id: s.id });
  assert.equal(b.s.settlements.length, 0);
});

test('تصفية صغيرة عمولتها صفر: الفرق يتقفل برضه', () => {
  const { b, x, s } = start(500);
  pay(b, 500);
  accept(b, 'edit', { id: x.id, amount: EGP(400) });
  assert.equal(accept(b, 'reconfirm', { id: s.id }).closed, -EGP(100));
  assert.equal(b.cash('f1'), 0);
});
