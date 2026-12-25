// مصروف أو تلج أو رحلة اتكتبوا متأخر على تطليعة متصفّية: التصفية القديمة هي اللي تتصحّح، زي تعديل أي حركة متصفّية.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { appendChecked } from '../src/rules.js';
import { statement } from '../src/derive.js';

const D = '2026-12-18';
const settled = (o = {}) => {
  const b = book();
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' });
  b.do('sale', sale({ date: D, driverId: 'd1' }));
  b.st = b.do('settle', settle({ date: '2026-12-19', ...o }), { acceptPending: true });
  return b;
};
const late = { category: 'عمال', date: D, farmId: 'f1', amount: EGP(200), note: 'عمال' };
const ask = (b, name, input) => { try { b.do(name, input); } catch (e) { return e; } assert.fail('المفروض ينبّه الأول'); };

test('مصروف متأخر: تنبيه بالصافي القديم والجديد، وبعد الموافقة تصفيته هي اللي تتغيّر', () => {
  const b = settled(), n = b.ledger.length;
  const e = ask(b, 'expense', late);
  assert.deepEqual([e.code, e.settlementId, e.oldNet, e.newNet, e.netDelta], ['CONFIRM', b.st.id, EGP(95850), EGP(95650), -EGP(200)]);
  assert.equal(b.ledger.length, n);
  b.do('expense', late, { acceptNetDelta: e.netDelta });
  assert.equal(new Set(b.ledger.slice(n).map(r => r.opId)).size, 1, 'عملية واحدة');
  assert.equal(b.s.settlements[0].pending.diff, -EGP(200));
  assert.equal(b.s.cycles.get('f1').costTotal, 0, 'مافيش حاجة بتترحّل للتصفية الجاية');
  assert.equal(b.cash('f1'), EGP(95650));
  assert.equal(b.s.settlements[0].commissionNow, EGP(4150));
});

test('المزرعة كانت قبضت: الفرق يتحاسب بره ويتأكد، والرصيد يرجع صفر', () => {
  const b = settled();
  b.do('payFarm', { farmId: 'f1', amount: EGP(95850) });
  b.do('expense', late, { acceptNetDelta: -EGP(200) });
  assert.equal(b.cash('f1'), -EGP(200));
  b.do('sale', sale({ date: '2026-12-20' }));
  assert.equal(ask(b, 'settle', settle()).code, 'RECONFIRM');
  const e = ask(b, 'reconfirm', { id: b.st.id });
  assert.equal(e.close, -EGP(200));
  b.do('reconfirm', { id: b.st.id }, { acceptClose: e.close });
  b.do('settle', settle(), { acceptPending: true });
  assert.deepEqual(b.s.settlements.map(s => s.net), [EGP(95650), EGP(95850)], 'التصفية الجديدة مالهاش دعوة');
  assert.equal(b.cash('f1'), EGP(95850));
  assert.equal(statement(b.s, 'f1').at(-1).after, EGP(95850));
});

test('التلج والرحلة زي المصروف، وسعر المزرعة بس هو اللي يأثّر', () => {
  const b = settled();
  const ice = { date: D, farmId: 'f1', factoryId: 'i1', qty: 10, supplierPrice: EGP(50), farmPrice: EGP(55) };
  const { id } = b.do('ice', ice); // التسجيل على المصنع بس، فمافيش سؤال
  assert.equal(b.s.settlements[0].pending, null);
  assert.equal(ask(b, 'confirmIce', { id }).netDelta, -EGP(550));
  b.do('confirmIce', { id }, { acceptNetDelta: -EGP(550) });
  assert.equal(b.cash('i1'), EGP(500));
  const trip = { date: D, farmId: 'f1', driverId: 'd1', supplierFare: EGP(700), farmFare: EGP(800) };
  assert.equal(ask(b, 'confirmTrip', trip).netDelta, -EGP(800));
  b.do('confirmTrip', trip, { acceptNetDelta: -EGP(800) });
  assert.equal(b.s.settlements[0].costsNow, EGP(1350));
  b.do('trip', { ...trip, farmId: undefined, farmFare: undefined });
  b.do('trip', { ...trip, farmFare: 0 });
  assert.equal(b.s.settlements[0].costsNow, EGP(1350), 'من غير تكلفة على المزرعة مافيش سؤال');
});

test('تعديله وإلغاؤه وإلغاء التصفية بعده', () => {
  const b = settled();
  const x = b.do('expense', late, { acceptNetDelta: -EGP(200) });
  const y = b.do('edit', { id: x.id, amount: EGP(300) }, { acceptNetDelta: -EGP(100) });
  assert.equal(b.s.settlements[0].costsNow, EGP(300));
  b.do('cancel', { id: y.id }, { acceptNetDelta: EGP(300) });
  assert.equal(b.s.settlements[0].pending, null);
  b.do('expense', late, { acceptNetDelta: -EGP(200) });
  b.do('cancel', { id: b.st.id });
  assert.equal(b.s.cycles.get('f1').costTotal, EGP(200), 'رجع للدورة المفتوحة');
  b.do('settle', settle(), { acceptPending: true });
  assert.equal(b.s.settlements[0].net, EGP(95650));
});

test('لو يومها فيه تطليعة لسه مفتوحة أو مافيهوش تطليعة: الدورة المفتوحة', () => {
  const b = settled();
  b.do('expense', { category: 'عمال', ...late, date: '2026-12-17' });
  assert.equal(b.s.cycles.get('f1').costTotal, EGP(200), 'يوم من غير تطليعة');
  b.do('sale', sale({ date: D, driverId: 'd2' }));
  b.do('expense', late);
  b.do('expense', { category: 'عمال', ...late, driverId: 'd2' });
  assert.equal(b.s.cycles.get('f1').costTotal, EGP(600));
  assert.equal(ask(b, 'expense', { category: 'عمال', ...late, driverId: 'd1' }).code, 'CONFIRM', 'السواق بيقول إنها المتصفّية');
  assert.equal(b.s.settlements[0].pending, null);
});

test('نقل مصروف مفتوح لتطليعة متصفّية ينبّه، وتعديل البيان بس لأ', () => {
  const b = settled();
  const x = b.do('expense', { category: 'عمال', ...late, date: '2026-12-20' });
  const y = b.do('edit', { id: x.id, note: 'تحميل' });
  assert.equal(ask(b, 'edit', { id: y.id, date: D }).netDelta, -EGP(200));
  b.do('edit', { id: y.id, date: D }, { acceptNetDelta: -EGP(200) });
  assert.equal(b.s.settlements[0].costsNow, EGP(200));
  assert.equal(b.s.cycles.get('f1').costTotal, 0);
});

test('الاستيراد مايقبلش ربط غلط بالتصفية', () => {
  const b = settled();
  b.do('expense', late, { acceptNetDelta: -EGP(200) });
  const link = b.ledger.at(-1), put = o => () => appendChecked(b.ledger, [{ ...link, id: 'z', ...o }]);
  assert.throws(put({}), /تصفية/, 'مربوط قبل كده');
  assert.throws(put({ costRoot: b.ledger.find(r => r.type === 'sale').id }), /تصفية/);
  assert.throws(put({ settlementId: 'x' }), /تصفية/);
  assert.throws(() => b.do('cancel', { id: link.id }), /من هنا/);
});
