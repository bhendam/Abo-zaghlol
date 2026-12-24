// التلج على المصنع من ساعة التسجيل، وعلى المزرعة بعد التأكيد. وتأكيد مصاريف المزرعة في اليوم.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { loads } from '../src/trips.js';
import { pendingCosts, expenseDays } from '../src/alerts.js';
import { statement } from '../src/derive.js';
import { monthSummary } from '../src/report.js';
import { appendChecked } from '../src/rules.js';

const D = '2026-12-20';
const ice = (o = {}) => ({ date: D, factoryId: 'i1', farmId: 'f1', qty: 10, supplierPrice: EGP(50), farmPrice: EGP(55), ...o });
const day = (b, date = D) => expenseDays(b.s, { farmId: 'f1' }).find(d => d.date === date);

test('التلج قبل التأكيد: المصنع ليه فلوسه والمزرعة لسه، وبيظهر في التنبيهات', () => {
  const b = book();
  const x = b.do('ice', ice());
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(500), 0]);
  assert.equal(b.s.cycles.get('f1').costTotal, 0);
  const p = pendingCosts(b.s);
  assert.deepEqual(p.ice.map(r => [r.id, r.farmId, r.qty, r.farmPrice]), [[x.id, 'f1', 10, EGP(55)]]);
  assert.equal(p.amount, EGP(550));
  assert.equal(pendingCosts(b.s, { farmId: 'f2' }).ice.length, 0);
  assert.throws(() => b.do('ice', ice({ confirmed: true })), /التأكيد/);
});

test('التأكيد ضغطة واحدة على نفس الحركة، ومرة واحدة بس', () => {
  const b = book();
  const x = b.do('ice', ice()), y = b.do('confirmIce', { id: x.id });
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(500), -EGP(550)]);
  assert.equal(b.s.live.filter(r => r.type === 'ice').length, 1);
  assert.equal(y.date, D);
  assert.equal(pendingCosts(b.s).ice.length, 0);
  assert.throws(() => b.do('confirmIce', { id: x.id }), /قبل كده/);
  assert.throws(() => b.do('confirmIce', { id: y.id }), /متأكد/);
});

test('تعديل وقت التأكيد: السعر على المزرعة بس، والعدد على الاتنين لأنه نفس التلج', () => {
  const b = book();
  b.do('confirmIce', { id: b.do('ice', ice()).id, farmPrice: EGP(60) });
  assert.deepEqual([b.cash('i1'), b.cash('f1')], [EGP(500), -EGP(600)]);
  b.do('confirmIce', { id: b.do('ice', ice({ farmId: 'f2' })).id, qty: 8 });
  assert.deepEqual([b.cash('i1'), b.cash('f2')], [EGP(900), -EGP(440)]);
  b.do('confirmIce', { id: b.do('ice', ice({ farmId: 'f2' })).id, farmPrice: 0 });
  assert.equal(b.cash('f2'), -EGP(440), 'تلج مش على المزرعة: يتأكد بصفر');
});

test('التصفية تنبّه بالتلج المستني، ولو اتأكد بعدها يصحّح التصفية القديمة', () => {
  const b = book();
  b.do('sale', sale());
  const x = b.do('ice', ice());
  b.do('ice', ice({ date: '2026-12-21' }));
  assert.throws(() => b.do('settle', settle()), e => e.code === 'PENDING' && e.ice.length === 1 && e.trips.length === 0 && /تلج/.test(e.message));
  b.do('settle', settle(), { acceptPending: true });
  assert.equal(b.s.settlements[0].costsNow, 0);
  assert.throws(() => b.do('confirmIce', { id: x.id }), e => e.code === 'CONFIRM' && e.netDelta === -EGP(550));
  b.do('confirmIce', { id: x.id }, { acceptNetDelta: -EGP(550) });
  assert.equal(b.s.settlements[0].pending.diff, -EGP(550));
  assert.equal(b.s.cycles.get('f1').costTotal, 0);
});

test('التراجع عن تأكيد بالغلط قبل التصفية بس', () => {
  const b = book();
  const x = b.do('confirmIce', { id: b.do('ice', ice()).id });
  const y = b.do('edit', { id: x.id, confirmed: false });
  assert.deepEqual([b.cash('f1'), pendingCosts(b.s).ice.length], [0, 1]);
  const z = b.do('confirmIce', { id: y.id });
  b.do('sale', sale());
  b.do('settle', settle());
  assert.throws(() => b.do('edit', { id: z.id, confirmed: false }, { acceptNetDelta: EGP(550) }), /متصفّي/);
});

test('مزرعة عليها تلج مستني ماتتحذفش', () => {
  const b = book();
  b.do('ice', ice({ farmId: 'f2' }));
  assert.throws(() => b.do('removeEntity', { entityId: 'c2' }), /تلج/);
});

test('تأكيد مصاريف اليوم: بيرجع «اتعدّل» مع أي تغيير، ووقت التأكيد محفوظ، والرصيد مابيتأثرش', () => {
  const b = book();
  const e = b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(200), note: 'عمال' });
  assert.deepEqual([day(b).status, day(b).total, day(b).confirmedAt], ['none', EGP(200), null]);
  const cash = b.cash('f1');
  const c = b.do('confirmDay', { farmId: 'f1', date: D });
  assert.equal(b.cash('f1'), cash);
  assert.deepEqual([day(b).status, day(b).confirmedAt], ['confirmed', c.createdAt]);
  assert.throws(() => b.do('confirmDay', { farmId: 'f1', date: D }), /جديد/);
  const e2 = b.do('edit', { id: e.id, amount: EGP(250) });
  assert.equal(b.cash('f1'), -EGP(250), 'التعديل نفسه اتنفذ من غير ما يستنى');
  assert.deepEqual([day(b).status, day(b).confirmedAt], ['changed', c.createdAt]);
  const c2 = b.do('confirmDay', { farmId: 'f1', date: D });
  assert.deepEqual([day(b).status, day(b).confirmedAt], ['confirmed', c2.createdAt]);
  b.do('expense', { category: 'عمال', farmId: 'f1', amount: EGP(10), note: 'شاي' });
  assert.equal(day(b).status, 'changed', 'إضافة');
  b.do('confirmDay', { farmId: 'f1', date: D });
  b.do('edit', { id: e2.id, date: '2026-12-19' });
  assert.deepEqual([day(b).status, day(b, '2026-12-19').status], ['changed', 'none'], 'نقل ليوم تاني');
  assert.throws(() => b.do('confirmDay', { farmId: 'f2', date: D }), /مافيش مصاريف/);
});

test('تأكيد اليوم محتاج التلج والرحلات تتأكد الأول، وإلغاء كل المصاريف يبان', () => {
  const b = book();
  b.do('sale', sale({ driverId: 'd1' }));
  const x = b.do('ice', ice());
  assert.deepEqual([day(b).items, day(b).pending.ice.length, day(b).pending.trips.length], [[], 1, 1]);
  assert.throws(() => b.do('confirmDay', { farmId: 'f1', date: D }), e => e.code === 'PENDING');
  const y = b.do('confirmIce', { id: x.id });
  assert.throws(() => b.do('confirmDay', { farmId: 'f1', date: D }), e => e.code === 'PENDING');
  b.do('confirmTrip', { driverId: 'd1', farmId: 'f1', date: D, supplierFare: EGP(700), farmFare: EGP(800) });
  b.do('confirmDay', { clientId: 'c1', date: D });
  assert.deepEqual([day(b).status, day(b).total], ['confirmed', EGP(1350)]);
  b.do('cancel', { id: y.id });
  b.do('cancel', { id: b.s.live.find(r => r.type === 'trip').id });
  b.do('cancel', { id: b.s.live.find(r => r.type === 'sale').id });
  assert.deepEqual([day(b).status, day(b).total], ['changed', 0]);
  b.do('confirmDay', { farmId: 'f1', date: D });
  assert.equal(day(b).status, 'confirmed');
});

test('ملخص الشهر: التلج المستني تكلفة على الشركة لحد ما يتأكد، وظاهر لوحده', () => {
  const b = book();
  const x = b.do('ice', ice());
  let m = monthSummary(b.s, '2026-12');
  assert.deepEqual([m.iceMargin, m.net, m.waiting.ice, m.waiting.iceAmount], [-EGP(500), -EGP(500), 1, EGP(550)]);
  b.do('confirmIce', { id: x.id });
  m = monthSummary(b.s, '2026-12');
  assert.deepEqual([m.iceMargin, m.waiting.ice, m.waiting.iceAmount], [EGP(50), 0, 0]);
});

test('التلج المستني جوه تطليعته، وكشف المزرعة بتاريخ التلج مش تاريخ التأكيد', () => {
  const b = book();
  b.do('sale', sale({ date: '2026-12-18' }));
  const x = b.do('ice', ice({ date: '2026-12-18' }));
  assert.equal(loads(b.s)[0].iceQty, 10);
  b.today = '2026-12-22';
  b.do('confirmIce', { id: x.id });
  assert.deepEqual(statement(b.s, 'f1').map(r => r.date), ['2026-12-18', '2026-12-18']);
});

test('الاستيراد مايقبلش تأكيد يوم بمصاريف مش بتاعته', () => {
  const b = book();
  b.do('expense', { category: 'عمال', farmId: 'f1', amount: 5, note: 'x' });
  const o = b.do('expense', { category: 'عمال', farmId: 'f2', amount: 5, note: 'x' });
  const c = b.do('confirmDay', { farmId: 'f1', date: D });
  assert.throws(() => appendChecked(b.ledger, [{ ...c, id: 'z', items: [o.id] }]), /اليوم/);
  assert.throws(() => b.do('cancel', { id: c.id }), /من هنا/);
});
