import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { commissionOf } from '../src/money.js';
import { expectedNet, statement } from '../src/derive.js';

test('العمولة: كسر بسط على مقام، لأقرب ٥٠ جنيه', () => {
  assert.equal(commissionOf(EGP(100000), 4, 96), EGP(4150));
  assert.equal(commissionOf(EGP(90000), 4, 96), EGP(3750));
  assert.equal(commissionOf(EGP(70000), 5, 70), EGP(5000));
  assert.equal(commissionOf(EGP(600), 4, 96), EGP(50), '٢٥ بالظبط تتقرّب لفوق');
  assert.equal(commissionOf(EGP(100000), 4.5, 95.5), EGP(4700));
  assert.equal(commissionOf(0, 4, 96), 0);
});

test('تعديل بيعة بعد التصفية: العمولة تتظبط بعد الموافقة على الفرق', () => {
  const b = book();
  const x = b.do('sale', sale());
  b.do('settle', settle());
  b.do('payFarm', { farmId: 'f1', amount: EGP(95850) });
  const n = b.ledger.length;
  assert.throws(() => b.do('edit', { id: x.id, amount: EGP(90000) }), e => e.code === 'CONFIRM' && e.commissionDelta === -EGP(400) && e.netDelta === -EGP(9600));
  assert.equal(b.ledger.length, n, 'من غير موافقة مافيش حاجة اتسجّلت');
  b.do('edit', { id: x.id, amount: EGP(90000) }, { acceptNetDelta: -EGP(9600) });
  assert.equal(b.ledger.length, n + 2);
  assert.equal(b.ledger.at(-1).opId, b.ledger.at(-2).opId, 'التعديل وفرق العمولة عملية واحدة');
  assert.equal(b.cash('f1'), -EGP(9600));
  assert.equal(b.commission(), EGP(3750));
  assert.equal(b.s.cycles.get('f1').sales.length, 0, 'التصفية فضلت مقفولة');
});

test('تعديلات ورا بعض وإلغاء: العمولة دايماً على الإجمالي الحالي', () => {
  const b = book();
  const x = b.do('sale', sale({ amount: EGP(60000) }));
  const y = b.do('sale', sale({ amount: EGP(40000) }));
  b.do('settle', settle());
  const go = (op, input) => {
    try { return b.do(op, input); } catch (e) {
      if (e.code !== 'CONFIRM') throw e;
      return b.do(op, input, { acceptNetDelta: e.netDelta });
    }
  };
  const x2 = go('edit', { id: x.id, amount: EGP(61000) });
  const x3 = go('edit', { id: x2.id, amount: EGP(75333) });
  assert.equal(b.commission(), commissionOf(EGP(115333), 4, 96));
  go('cancel', { id: y.id });
  assert.equal(b.commission(), commissionOf(EGP(75333), 4, 96));
  go('cancel', { id: x3.id });
  assert.equal(b.commission(), 0);
  assert.equal(b.cash('f1'), 0);
  assert.equal(b.cash('m1'), 0);
});

test('عمولة متعدّلة باليد: الفرق اليدوي يفضل', () => {
  const b = book();
  const x = b.do('sale', sale());
  b.do('settle', settle({ commission: EGP(4000), reason: 'اتفاق' }));
  b.do('edit', { id: x.id, amount: EGP(90000) }, { acceptNetDelta: -EGP(9600) });
  assert.equal(b.commission(), EGP(3600));
});

test('ممنوع تصفية وفيه بيعة من غير سعر', () => {
  const b = book();
  b.do('sale', sale({ boxes: 10 }));
  const d = b.do('sale', sale({ boxes: 5, amount: 0 }));
  assert.equal(b.cash('m1'), EGP(100000), 'المسوّدة مالهاش فلوس');
  assert.equal(b.box('m1').intact, 15, 'بس البكش اتحرّك');
  assert.throws(() => b.do('settle', settle()), e => e.code === 'DRAFTS' && e.ids[0] === d.id);
  b.do('edit', { id: d.id, amount: EGP(20000) });
  b.do('settle', settle());
  assert.equal(b.commission(), commissionOf(EGP(120000), 4, 96));
  assert.equal(b.box('m1').intact, 15);
});

test('بيعة متصفّية ماترجعش مسوّدة وماتتنقلش لمزرعة تانية', () => {
  const b = book();
  const x = b.do('sale', sale({ boxes: 5 }));
  b.do('settle', settle());
  assert.throws(() => b.do('edit', { id: x.id, amount: 0 }), /سعر/);
  assert.throws(() => b.do('edit', { id: x.id, farmId: 'f2' }), /مزرعة/);
});

test('التصفية تغطّي الدورة كلها، ومافيش تصفية فاضية ولا مرتين', () => {
  const b = book();
  b.do('sale', sale({ date: '2026-12-10', amount: EGP(100000) }));
  b.do('sale', sale({ date: '2026-12-15', amount: EGP(50000) }));
  assert.throws(() => b.do('settle', settle({ date: '2026-12-12' })), e => e.code === 'LATER_SALES');
  b.do('settle', settle({ date: '2026-12-15' }));
  assert.equal(b.commission(), EGP(6250));
  assert.equal(b.s.cycles.get('f1').total, 0);
  assert.throws(() => b.do('settle', settle({ date: '2026-12-15' })), /مافيش/);
});

test('إلغاء التصفية بعد تعديل يرجّع الدورة ويلغي فرق العمولة معاها', () => {
  const b = book();
  const x = b.do('sale', sale());
  const st = b.do('settle', settle());
  b.do('edit', { id: x.id, amount: EGP(90000) }, { acceptNetDelta: -EGP(9600) });
  b.do('cancel', { id: st.id });
  assert.equal(b.commission(), 0);
  assert.equal(b.cash('f1'), EGP(90000));
  assert.equal(b.s.cycles.get('f1').sales.length, 1);
  b.do('settle', settle());
  assert.equal(b.commission(), EGP(3750));
});

test('الصافي المتوقع قبل التصفية = الرصيد بعدها', () => {
  const b = book();
  b.do('sale', sale());
  b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(1000), note: 'عمال' });
  assert.equal(b.cash('f1'), EGP(99000));
  const e = expectedNet(b.s, 'f1', 4, 96);
  b.do('settle', settle());
  assert.equal(e, EGP(94850));
  assert.equal(b.cash('f1'), e);
});

test('كشف المزرعة: الرصيد بعد آخر سطر = رصيدها، والافتتاحي داخل', () => {
  const b = book();
  b.do('openCash', { entityId: 'f1', amount: -EGP(3000), date: '2026-12-01' });
  b.do('sale', sale());
  b.do('settle', settle());
  b.do('payFarm', { farmId: 'f1', amount: EGP(20000) });
  const st = statement(b.s, 'f1');
  assert.deepEqual(st.map(r => r.after), [-3000, 97000, 92850, 72850].map(EGP));
  assert.equal(st.at(-1).after, b.cash('f1'));
});
