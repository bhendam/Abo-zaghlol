// التواريخ الغلط، وتفصيل الباقي للعميل في التصفية، والتحصيل اللي اتكتب مرتين.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { plan } from '../src/run.js';
import { preview } from '../src/preview.js';
import { settleSuggestion } from '../src/settle.js';
import { alerts } from '../src/alerts.js';
import * as ops from '../src/ops.js';

const code = c => e => e.code === c;
const run = (b, op, input, opts) => plan(b.ledger, [{ op, input, opts }], b.ctx());

test('بيعة متصفّية تاريخها يفضل جوه مدة دورتها', () => {
  const b = book(), x = b.do('sale', sale({ date: '2026-12-10' }));
  b.do('settle', settle());
  for (const date of ['2025-12-31', '2026-12-21']) assert.throws(() => b.do('edit', { id: x.id, date, amount: EGP(5) }), code('SETTLE'));
  assert.equal(b.do('edit', { id: x.id, date: '2026-12-20' }).date, '2026-12-20');
});

test('تاريخ بعد النهارده بيسأل، وبالموافقة بيتحفظ', () => {
  const b = book(), input = sale({ date: '2026-12-21' });
  assert.throws(() => run(b, 'sale', input), e => e.code === 'FUTURE' && e.date === '2026-12-21' && e.step === 0);
  const [r] = run(b, 'sale', input, { acceptFuture: true });
  assert.equal(r.date, '2026-12-21');
  b.ledger = [...b.ledger, r];
  assert.equal(run(b, 'edit', { id: r.id, date: '2026-12-21', amount: EGP(5) })[0].amount, EGP(5), 'التاريخ زي ما هو');
  assert.throws(() => run(b, 'edit', { id: r.id, date: '2026-12-22' }), code('FUTURE'));
  assert.equal(run(b, 'edit', { id: r.id, date: '2026-12-20' })[0].date, '2026-12-20');
  assert.equal(run(b, 'sale', sale()).length, 1, 'النهارده مابيسألش');
});

test('تأكيد حاجة متسجّلة بتاريخ جاي مابيسألش تاني', () => {
  const b = book();
  b.do('sale', sale({ date: '2026-12-21', driverId: 'd1' }));
  assert.equal(run(b, 'confirmTrip', { driverId: 'd1', farmId: 'f1', date: '2026-12-21', supplierFare: EGP(700) })[0].type, 'trip');
  assert.equal(run(b, 'noIce', { farmId: 'f1', date: '2026-12-21' })[0].type, 'ice_dismiss');
});

const parts = (b, input) => { const g = settleSuggestion(b.s, { farmId: 'f1', ...input }); return [g.before, g.net, g.paid, g.left]; };
test('الباقي للعميل: من قبل الدورة والصافي والمدفوع، والمجموع هو الرصيد بعد التصفية', () => {
  const b = book();
  b.do('openCash', { entityId: 'f1', amount: EGP(3000), date: '2026-01-01' });
  b.do('sale', sale({ date: '2026-12-05', amount: EGP(50000) }));
  b.do('settle', settle({ date: '2026-12-06' }));
  b.do('payFarm', { farmId: 'f1', amount: EGP(40000), date: '2026-12-06' }); // حساب الدورة اللي فاتت، في يوم فتح الجديدة
  const old = b.cash('f1');
  b.do('openCycle', { farmId: 'f1', date: '2026-12-06' });
  b.do('sale', sale({ date: '2026-12-10', amount: EGP(96000) }));
  b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(500), date: '2026-12-10' });
  b.do('payFarm', { farmId: 'f1', amount: EGP(20000), date: '2026-12-11' });
  b.do('payFarm', { farmId: 'f1', amount: EGP(1000), date: '2026-12-15' });
  assert.deepEqual(parts(b, { date: '2026-12-12' }), [old - EGP(0), EGP(96000 - 4000 - 500), EGP(20000), old + EGP(91500 - 20000)]);
  assert.deepEqual(parts(b, {}).slice(2, 3), [EGP(21000)]);
  b.do('settle', settle({ date: '2026-12-20' }));
  assert.equal(b.cash('f1'), old + EGP(91500 - 21000));
});

test('أول دورة: المدفوع قبل فتحها من قبلها، والتفصيل بيساوي الرصيد بعد التصفية فعلاً', () => {
  const b = book('2026-12-20', { cycles: false });
  b.do('payFarm', { farmId: 'f1', amount: EGP(100), date: '2026-12-01' });
  b.do('openCycle', { farmId: 'f1', date: '2026-12-02' });
  b.do('payFarm', { farmId: 'f1', amount: EGP(200), date: '2026-12-02' });
  b.do('sale', sale());
  const [before, net, paid, left] = parts(b, { date: '2026-12-20' });
  assert.deepEqual([before, paid], [-EGP(100), EGP(200)]);
  b.do('settle', settle());
  assert.deepEqual([left, before + net - paid], [b.cash('f1'), b.cash('f1')]);
});

test('تحصيل أو دفع اتكتب قبل كده بنفس الجهة والمبلغ واليوم: المعاينة تنبّه', () => {
  const b = book(), look = (op, input) => preview(b.ledger, ops[op](b.s, input, b.ctx())).similar;
  const cases = [['collect', { merchantId: 'm1' }, { merchantId: 'm2' }], ['payFarm', { farmId: 'f1' }, { farmId: 'f2' }], ['payDriver', { driverId: 'd1' }], ['advance', { driverId: 'd1' }], ['payFactory', { factoryId: 'i1' }]];
  for (const [op, who, other] of cases) {
    const x = b.do(op, { ...who, amount: EGP(40) });
    assert.deepEqual(look(op, { ...who, amount: EGP(40) }), [x.id], op);
    assert.deepEqual(look(op, { ...who, amount: EGP(41) }), []);
    assert.deepEqual(look(op, { ...who, amount: EGP(40), date: '2026-12-19' }), []);
    if (other) assert.deepEqual(look(op, { ...other, amount: EGP(40) }), []);
    assert.deepEqual(look('edit', { id: x.id, note: 'بيان' }), [], 'التعديل مش تكرار لنفسه');
  }
});

test('حفظة مجمّعة: كل عملية فيها بتتقارن', () => {
  const b = book(), x = b.do('collect', { merchantId: 'm1', amount: EGP(40) });
  const recs = plan(b.ledger, [{ op: 'sale', input: sale() }, { op: 'collect', input: { merchantId: 'm1', amount: EGP(40) } }], b.ctx());
  assert.deepEqual(preview(b.ledger, recs).similar, [x.id]);
});

test('سجل تالف بيظهر في التنبيهات أول واحد', () => {
  const b = book();
  assert.equal(alerts(b.s, { today: b.today, damaged: true }).know.items[0].kind, 'damaged');
  assert.equal(alerts(b.s, { today: b.today, damaged: false }).know.count, 0);
});
