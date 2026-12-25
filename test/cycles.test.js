// الدورة: التطليع مابيتفتحش غير بدورة مفتوحة للمزرعة، والتصفية بتقفلها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { activeFarms, cycleHistory } from '../src/cycles.js';
import { appendChecked } from '../src/rules.js';
import { monthSummary } from '../src/report.js';

const fresh = () => {
  const b = book('2026-12-20', { cycles: false });
  b.do('setEntity', { entityId: 'f3', kind: 'farm', clientId: 'c1', name: 'مزرعة جيم' });
  return b;
};
const open = (b, farmId = 'f1', date = '2026-12-10') => b.do('openCycle', { farmId, date });
const fails = (f, code) => { try { f(); } catch (e) { assert.equal(e.code, code, e.message); return e; } assert.fail(`المفروض ${code}`); };

test('تطليع من غير دورة يترفض ويعرض فتحها، والفتح والبيع عملية واحدة', () => {
  const b = fresh(), n = b.ledger.length;
  const e = fails(() => b.do('sale', sale()), 'NO_CYCLE');
  assert.deepEqual([e.farmId, e.start, e.settled], ['f1', null, null]);
  fails(() => b.do('sale', sale({ amount: 0, boxes: 5 })), 'NO_CYCLE');
  assert.equal(b.ledger.length, n);
  b.do('sale', sale(), { openCycle: true });
  assert.equal(new Set(b.ledger.slice(n).map(r => r.opId)).size, 1);
  assert.deepEqual(b.s.cycles.get('f1').open.date, '2026-12-20');
  b.do('sale', sale());
  assert.equal(b.s.cycles.get('f1').sales.length, 2);
});

test('دورة واحدة مفتوحة للمزرعة، ومزرعتين لنفس العميل عادي', () => {
  const b = fresh();
  open(b);
  fails(() => open(b), 'CYCLE');
  open(b, 'f3', '2026-12-12');
  assert.deepEqual(activeFarms(b.s).map(x => x.farmId), ['f3', 'f1']);
});

test('كذا مزرعة للعميل: المستخدم يختار، ولو واحدة بس مفتوحة هي اللي بتطلّع', () => {
  const b = fresh();
  const e = fails(() => b.do('openCycle', { clientId: 'c1' }), 'CHOOSE_FARM');
  assert.deepEqual(e.farms, ['f1', 'f3']);
  assert.equal(b.do('openCycle', { clientId: 'c2' }).farmId, 'f2', 'مزرعة واحدة: مافيش سؤال');
  open(b, 'f3');
  const byClient = sale({ farmId: undefined, clientId: 'c1' });
  assert.equal(b.do('sale', byClient).farmId, 'f3', 'المفتوحة مش الافتراضية');
  assert.equal(b.do('expense', { category: 'عمال', clientId: 'c1', amount: 5, note: 'x' }).farmId, 'f3');
  assert.equal(b.do('payFarm', { clientId: 'c1', amount: 5 }).farmId, 'f1', 'الدفع مالوش دعوة بالدورة');
  open(b, 'f1');
  assert.deepEqual(fails(() => b.do('sale', byClient), 'CHOOSE_FARM').farms, ['f1', 'f3']);
});

test('القايمة المقترحة: الشغّال بس، والأحدث تطليعاً الأول', () => {
  const b = fresh();
  for (let i = 0; i < 120; i++) b.do('setEntity', { entityId: 'x' + i, kind: 'client', name: 'عميل ' + i, farmId: 'xf' + i });
  assert.equal(activeFarms(b.s).length, 0);
  open(b, 'xf7', '2026-12-15'); open(b, 'f1'); open(b, 'f3');
  b.do('sale', sale({ date: '2026-12-19' }));
  b.do('sale', sale({ date: '2026-12-19', boxes: 5, amount: 0 }));
  const [a, ...rest] = activeFarms(b.s);
  assert.deepEqual(a, { farmId: 'f1', farmName: 'مزرعة ألف', clientId: 'c1', clientName: 'عميل ألف', start: '2026-12-10', lastLoad: '2026-12-19', sales: 2, drafts: 1, total: EGP(100000) });
  assert.deepEqual(rest.map(x => [x.farmId, x.lastLoad]), [['xf7', null], ['f3', null]]);
  b.do('cancel', { id: b.s.live.find(r => r.type === 'sale' && !r.amount).id });
  b.do('settle', settle());
  assert.equal(activeFarms(b.s).some(x => x.farmId === 'f1'), false, 'التصفية تشيلها من القايمة');
});

test('التصفية تقفل الدورة كلها: بيع بعد تاريخها يوقفها بدل ما يتساب معلّق', () => {
  const b = fresh();
  open(b);
  b.do('sale', sale({ date: '2026-12-12' }));
  const y = b.do('sale', sale({ date: '2026-12-15' }));
  const e = fails(() => b.do('settle', settle({ date: '2026-12-13' })), 'LATER_SALES');
  assert.deepEqual([e.ids, e.last], [[y.id], '2026-12-15']);
  b.do('settle', settle({ date: '2026-12-15' }));
  assert.equal(b.s.cycles.get('f1').open, null);
  assert.equal(fails(() => b.do('sale', sale()), 'NO_CYCLE').settled, null, 'تاريخ بعد التصفية: دورة جديدة');
  fails(() => b.do('settle', settle()), 'SETTLE');
  open(b, 'f1', '2026-12-18');
  b.do('sale', sale());
  assert.deepEqual(cycleHistory(b.s, 'f1').map(c => [c.start, c.end, c.total]), [['2026-12-18', null, EGP(100000)], ['2026-12-10', '2026-12-15', EGP(200000)]]);
});

test('تطليعة قبل بداية الدورة: ترفض، وبالموافقة البداية ترجع لورا', () => {
  const b = fresh();
  open(b);
  const e = fails(() => b.do('sale', sale({ date: '2026-12-08' })), 'NO_CYCLE');
  assert.equal(e.start, '2026-12-10');
  b.do('sale', sale({ date: '2026-12-08' }), { openCycle: true });
  assert.equal(b.s.cycles.get('f1').open.date, '2026-12-08');
  const c = b.s.cycles.get('f1').open;
  assert.throws(() => b.do('edit', { id: c.id, date: '2026-12-09' }), /قبل بداية/);
  assert.throws(() => b.do('edit', { id: c.id, farmId: 'f2' }), /مزرعة/);
});

test('بكش وفلوس ومصاريف وتلج المزرعة من غير دورة عادي', () => {
  const b = fresh();
  b.do('box', { from: 'WH', to: 'f1', intact: 70 });
  b.do('box', { from: 'f1', to: 'm1', intact: 5 });
  b.do('payFarm', { farmId: 'f1', amount: EGP(100) });
  b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(50), note: 'تجهيز' });
  b.ice({ farmId: 'f1', factoryId: 'i1', qty: 2, supplierPrice: EGP(50) });
  open(b);
  b.do('sale', sale());
  b.do('settle', settle());
  assert.equal(b.s.settlements[0].costsNow, EGP(150), 'مصاريف قبل الفتح تدخل تصفية الدورة');
});

test('نقل بيعة لمزرعة أو تاريخ من غير دورة يترفض، وبالموافقة تتفتح', () => {
  const b = fresh();
  open(b);
  const x = b.do('sale', sale());
  fails(() => b.do('edit', { id: x.id, farmId: 'f2' }), 'NO_CYCLE');
  fails(() => b.do('edit', { id: x.id, date: '2026-12-01' }), 'NO_CYCLE');
  b.do('edit', { id: x.id, farmId: 'f2' }, { openCycle: true });
  assert.deepEqual([b.cash('f1'), b.cash('f2'), b.s.cycles.get('f2').open.date], [0, EGP(100000), '2026-12-20']);
});

test('دورة اتفتحت بالغلط تتلغي وهي فاضية بس، والمزرعة ماتتحذفش ودورتها مفتوحة', () => {
  const b = fresh();
  const c = open(b);
  assert.throws(() => b.do('removeEntity', { entityId: 'c1' }), /دورة/);
  const x = b.do('sale', sale());
  assert.throws(() => b.do('cancel', { id: c.id }), /بيع/);
  b.do('cancel', { id: x.id });
  b.do('cancel', { id: c.id });
  assert.equal(b.s.cycles.get('f1').open, null);
  open(b);
});

test('إلغاء التصفية يفتح دورتها، إلا لو فيه دورة أجدد مفتوحة', () => {
  const b = fresh();
  open(b);
  b.do('sale', sale({ date: '2026-12-12' }));
  const s = b.do('settle', settle({ date: '2026-12-13' }));
  b.do('cancel', { id: s.id });
  assert.equal(b.s.cycles.get('f1').open.date, '2026-12-10');
  b.do('sale', sale({ date: '2026-12-14' }));
  const s2 = b.do('settle', settle({ date: '2026-12-14' }));
  const c2 = open(b, 'f1', '2026-12-16');
  assert.throws(() => b.do('cancel', { id: s2.id }), /دورة أجدد/);
  b.do('cancel', { id: c2.id });
  b.do('cancel', { id: s2.id });
  assert.equal(b.s.cycles.get('f1').sales.length, 2);
  assert.throws(() => b.do('cancel', { id: b.s.idx.recs.get(s2.id).cycleId, }), /بيع/);
});

test('دورة اتصفّت ماتتعدّلش ولا تتلغي', () => {
  const b = fresh();
  const c = open(b);
  b.do('sale', sale());
  b.do('settle', settle());
  assert.throws(() => b.do('cancel', { id: c.id }), /متصفّية/);
  assert.throws(() => b.do('edit', { id: c.id, date: '2026-12-01' }), /متصفّية/);
});

test('تطليعة منسية من دورة متصفّية: تصحّح تصفيتها بتنبيه، حتى والدورة الجديدة مفتوحة', () => {
  const b = fresh();
  open(b);
  b.do('sale', sale({ date: '2026-12-12' }));
  const s = b.do('settle', settle({ date: '2026-12-13' }));
  open(b, 'f1', '2026-12-16');
  const late = sale({ date: '2026-12-11', boxes: 4, amount: EGP(50000) });
  assert.equal(fails(() => b.do('sale', late), 'NO_CYCLE').settled, s.id);
  assert.throws(() => b.do('sale', { ...late, amount: 0 }, { toSettled: s.id }), /سعر/);
  const e = fails(() => b.do('sale', late, { toSettled: s.id }), 'CONFIRM');
  assert.deepEqual([e.oldNet, e.newNet], [EGP(95850), EGP(150000 - 6250)]);
  const x = b.do('sale', late, { toSettled: s.id, acceptNetDelta: e.netDelta });
  assert.equal(b.cash('f1'), EGP(143750));
  assert.equal(b.s.cycles.get('f1').sales.length, 0, 'الدورة الجديدة مالهاش دعوة');
  assert.equal(b.s.settlements[0].commissionNow, b.s.settlements[0].expectedCommission);
  b.do('reconfirm', { id: s.id });
  assert.equal(monthSummary(b.s, '2026-12').commission, EGP(6250));
  const e2 = fails(() => b.do('edit', { id: x.id, amount: EGP(40000) }), 'CONFIRM');
  b.do('edit', { id: x.id, amount: EGP(40000) }, { acceptNetDelta: e2.netDelta });
  const y = b.s.live.find(r => r.type === 'sale' && r.amount === EGP(40000));
  const e3 = fails(() => b.do('cancel', { id: y.id }), 'CONFIRM');
  b.do('cancel', { id: y.id }, { acceptNetDelta: e3.netDelta });
  assert.equal(b.cash('f1'), EGP(95850));
  assert.throws(() => b.do('sale', { ...late, date: '2026-12-01' }, { toSettled: s.id, acceptNetDelta: 1 }), /تصفية/, 'بره مدة الدورة');
});

test('إلغاء تصفية فيها تطليعة منسية يرجّعها للدورة مع الباقي', () => {
  const b = fresh();
  open(b);
  b.do('sale', sale({ date: '2026-12-12' }));
  const s = b.do('settle', settle({ date: '2026-12-13' }));
  const late = sale({ date: '2026-12-11', amount: EGP(50000) });
  const e = fails(() => b.do('sale', late, { toSettled: s.id }), 'CONFIRM');
  const x = b.do('sale', late, { toSettled: s.id, acceptNetDelta: e.netDelta });
  b.do('cancel', { id: s.id });
  assert.equal(b.s.cycles.get('f1').sales.length, 2);
  b.do('edit', { id: x.id, amount: EGP(60000) });
  b.do('settle', settle());
  assert.equal(b.s.settlements[0].totalNow, EGP(160000));
});

test('الاستيراد مايقبلش بيعة من غير دورة ولا تصفية سايبة بيع', () => {
  const b = fresh();
  open(b);
  const x = b.do('sale', sale());
  b.do('sale', sale({ merchantId: 'm2' }));
  assert.throws(() => appendChecked(b.ledger, [{ ...x, id: 'z', farmId: 'f2' }]), /دورة/);
  assert.throws(() => appendChecked(b.ledger, [{ ...x, id: 'z', date: '2026-12-01' }]), /دورة/, 'قبل بدايتها');
  const b2 = fresh(); open(b2);
  b2.do('sale', sale()); b2.do('sale', sale());
  const s = b2.do('settle', settle());
  const base = b2.ledger.filter(r => r.id !== s.id);
  assert.throws(() => appendChecked(base, [{ ...s, sales: s.sales.slice(1), total: EGP(100000), autoCommission: EGP(4150), commission: EGP(4150) }]), /كل بيع/);
});
