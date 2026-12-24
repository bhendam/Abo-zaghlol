// التصفية بتقترح العمولة ومجموع المصاريف بطريقة حسابهم، والاتنين يتعدّلوا من غير ما البنود تختلف عن المجموع.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { commissionOf } from '../src/money.js';
import { settleSuggestion } from '../src/settle.js';
import { monthSummary } from '../src/report.js';

const cycle = () => {
  const b = book();
  b.do('sale', sale({ amount: EGP(60000) })); b.do('sale', sale({ merchantId: 'm2', amount: EGP(41000) }));
  b.ice({ farmId: 'f1', factoryId: 'i1', qty: 10, supplierPrice: EGP(50), farmPrice: EGP(55) });
  b.do('trip', { farmId: 'f1', driverId: 'd1', supplierFare: EGP(700), farmFare: EGP(800) });
  b.do('expense', { farmId: 'f1', amount: EGP(200), note: 'عمال' });
  return b;
};
const st = b => b.s.settlements[0];

test('الاقتراح بطريقة حسابه', () => {
  const b = cycle(), g = settleSuggestion(b.s, { farmId: 'f1', date: '2026-12-20' });
  assert.deepEqual([g.sales, g.total], [2, EGP(101000)]);
  assert.deepEqual([g.num, g.den, g.exactCommission, g.commission], [4, 96, 420833, EGP(4200)]);
  assert.deepEqual([g.ice, g.trips, g.expenses, g.costTotal], [EGP(550), EGP(800), EGP(200), EGP(1550)]);
  assert.equal(g.costs.length, 3);
  assert.equal(g.net, EGP(101000 - 4200 - 1550));
  b.do('settle', { farmId: 'f1' });
  assert.equal(st(b).net, g.net, 'من غير ما يكتب حاجة: المقترح هو اللي يتسجّل');
});

test('النسبة: بتاعة المزرعة، وإلا آخر تصفية ليها، وإلا ٤ على ٩٦', () => {
  const b = cycle();
  b.do('settle', settle({ num: 5, den: 70 }));
  b.do('sale', sale());
  assert.deepEqual([settleSuggestion(b.s, { farmId: 'f1' }).num, settleSuggestion(b.s, { farmId: 'f1' }).den], [5, 70]);
  b.do('setEntity', { entityId: 'f1', num: 3, den: 97 });
  assert.equal(settleSuggestion(b.s, { farmId: 'f1' }).num, 3);
});

test('تعديل المجموع بالزيادة: الفرق بيتسجّل مصروف ببيان، والبنود تساوي المجموع', () => {
  const b = cycle();
  const n = b.ledger.length;
  b.do('settle', settle({ costTotal: EGP(1700), costReason: 'نقل مانزلش' }));
  assert.equal(new Set(b.ledger.slice(n).map(r => r.opId)).size, 1);
  assert.equal(st(b).costsNow, EGP(1700));
  assert.equal(b.s.live.filter(r => r.type === 'expense').at(-1).note, 'نقل مانزلش');
  assert.equal(b.cash('f1'), EGP(101000 - 4200 - 1700));
  assert.equal(b.s.cycles.get('f1').costTotal, 0);
  assert.equal(monthSummary(b.s, '2026-12').net, EGP(4200 + 50 + 100), 'مصروف مدفوع ومتخصم: مالوش أثر على المكسب');
});

test('تعديل المجموع بالنقصان: تنازل باسمه، والبنود زي ما هي، وبيبان في الشهر', () => {
  const b = cycle();
  b.do('settle', settle({ costTotal: EGP(1500), costReason: 'مجاملة' }));
  assert.equal(st(b).costsNow, EGP(1500));
  const cut = b.s.live.find(r => r.type === 'expense_cut');
  assert.deepEqual([cut.amount, cut.note], [EGP(50), 'مجاملة']);
  assert.equal(b.cash('f1'), EGP(101000 - 4200 - 1500));
  const m = monthSummary(b.s, '2026-12');
  assert.deepEqual([m.expenseCuts, m.net], [EGP(50), EGP(4200 + 50 + 100 - 50)]);
  b.do('cancel', { id: st(b).id });
  assert.equal(b.s.cycles.get('f1').costTotal, EGP(1500), 'إلغاء التصفية: التنازل يفضل ظاهر في بنود الدورة');
  assert.equal(settleSuggestion(b.s, { farmId: 'f1' }).cuts, EGP(50));
  b.do('settle', settle());
  assert.equal(st(b).costsNow, EGP(1500), 'مايتخصمش مرتين');
});

test('من غير سبب: الحفظ مايقفش، والبند اسمه «فرق مصاريف» ويتغيّر بعد كده من غير ما الصافي يتحرك', () => {
  for (const [costTotal, type] of [[EGP(1700), 'expense'], [EGP(1500), 'expense_cut']]) {
    const b = cycle();
    b.do('settle', settle({ costTotal, costReason: ' ' }));
    const fix = b.s.live.filter(r => r.type === type).at(-1), net = st(b).net;
    assert.equal(fix.note, 'فرق مصاريف');
    const e = b.do('edit', { id: fix.id, note: 'نقل مانزلش' });
    assert.deepEqual([e.note, st(b).net, !!st(b).pending], ['نقل مانزلش', net, false]);
  }
});

test('نفس المجموع أو خانة فاضية: مافيش حركة زيادة. والمصاريف ممكن تبقى صفر', () => {
  const b = cycle(), n = b.ledger.length;
  b.do('settle', settle({ costTotal: EGP(1550) }));
  assert.equal(b.ledger.length, n + 1);
  const c = cycle();
  c.do('settle', settle({ costTotal: '', commission: '' }));
  assert.equal(st(c).costsNow, EGP(1550));
  const d = cycle();
  d.do('settle', settle({ costTotal: 0, costReason: 'اتفاق' }));
  assert.deepEqual([st(d).costsNow, st(d).net], [0, EGP(96800)]);
  assert.throws(() => cycle().do('settle', settle({ costTotal: -5, costReason: 'x' })), /سالب/);
});

test('التنازل بيتعدّل ويتلغي بعد التصفية بنفس التنبيه', () => {
  const b = cycle();
  b.do('settle', settle({ costTotal: EGP(1500), costReason: 'مجاملة' }));
  const cut = b.s.live.find(r => r.type === 'expense_cut');
  assert.throws(() => b.do('cancel', { id: cut.id }), e => e.code === 'CONFIRM' && e.netDelta === -EGP(50));
  b.do('cancel', { id: cut.id }, { acceptNetDelta: -EGP(50) });
  assert.equal(st(b).costsNow, EGP(1550));
});

test('العمولة لأقرب ٥٠، والنص بالظبط يطلع لفوق', () => {
  const at5 = total => commissionOf(EGP(total), 5, 100) / 100;
  assert.deepEqual([at5(480), at5(499.8), at5(500), at5(1000), at5(1499.8), at5(1500), at5(1520)], [0, 0, 50, 50, 50, 100, 100], '24 و24.99 و25 و50 و74.99 و75 و76');
  assert.equal(commissionOf(EGP(100000), 4, 96) / 100, 4150, '4166.67');
  assert.equal(commissionOf(EGP(102600), 4, 96) / 100, 4300, '4275 بالظبط');
});
