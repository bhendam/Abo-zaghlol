// التوزيعة الواحدة ممكن تروح مع كذا سواق: كل واحد أجرته على حسابه، ونقل العميل مجموعهم
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { example, T } from './feed-helpers.js';
import { feedNet, feedClient } from '../src/feed.js';
import { tripsOf, freightOf } from '../src/feed-rules.js';
import { weekStatement } from '../src/report.js';
import { accountStatement } from '../src/derive.js';

const code = c => e => e.code === c;
const two = [{ driverId: 'd1', routeId: 'fr1', freight: EGP(500), kg: T(1.5) }, { driverId: 'd2', routeId: 'fr2', freight: EGP(900), kg: T(1) }];
function start(trips = two) {
  const x = example();
  x.b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق تاني' });
  x.b.do('setEntity', { entityId: 'd3', kind: 'driver', name: 'سواق تالت' });
  x.send = (t, o) => x.sell({ driverId: undefined, trips: t, ...o });
  x.d = x.send(trips);
  x.cash = () => ['d1', 'd2', 'd3'].map(id => (x.b.cash(id) || 0) / 100);
  return x;
}

test('كذا سواق في توزيعة: أجرة كل واحد على حسابه، والعميل عليه مجموع النقل، والصافي من غيره', () => {
  const { b, d, cash } = start();
  assert.deepEqual(cash(), [500, 900, 0]);
  assert.equal(b.left(), EGP(38750 + 1400));
  const n = feedNet(b.s), [row] = feedClient(b.s, 'c1').rows;
  assert.deepEqual([n.freight, n.distribution], [EGP(1400), EGP(38750)]);
  assert.deepEqual([row.freight, row.amount, row.total, row.trips], [EGP(1400), EGP(38750), EGP(40150), two]);
  assert.equal(feedClient(b.s, 'c1').totals.freight, EGP(1400));
  assert.deepEqual([tripsOf(d), freightOf(d)], [two, EGP(1400)]);
});

test('القديم بسواق واحد بيتقرا بنفس الشكل، والاستلام من المصنع من غير رحلات', () => {
  const { b, sell } = example(), one = sell(), none = sell({ driverId: undefined });
  assert.deepEqual(tripsOf(one), [{ driverId: 'd1', routeId: 'fr1', freight: EGP(500) }]);
  assert.deepEqual([tripsOf(none), freightOf(none)], [[], 0]);
  assert.deepEqual(feedClient(b.s, 'c1').rows.map(r => r.trips.length), [1, 0]);
});

test('سعر الرحلة ونوعها من الاقتراح لو ماتكتبوش، في الجديد والتعديل', () => {
  const { b, d, cash } = start([{ driverId: 'd1' }, { driverId: 'd2', routeId: 'fr2', freight: null }]);
  assert.deepEqual(tripsOf(d), [{ driverId: 'd1', routeId: 'fr1', freight: EGP(500) }, { driverId: 'd2', routeId: 'fr2', freight: EGP(900) }]);
  b.do('edit', { id: d.id, trips: [...tripsOf(d), { driverId: 'd3' }] });
  assert.deepEqual(cash(), [500, 900, 500]);
});

test('التعديل: السواقين بيتبدّلوا ويتشالوا، وسواق واحد قديم بيبقى كذا واحد والعكس', () => {
  const { b, d, cash } = start();
  let e = b.do('edit', { id: d.id, trips: [two[0], { driverId: 'd3', freight: EGP(300) }] });
  assert.deepEqual(cash(), [500, 0, 300]);
  e = b.do('edit', { id: e.id, note: 'بيان' });
  assert.deepEqual([cash(), e.trips.length], [[500, 0, 300], 2]);
  e = b.do('edit', { id: e.id, trips: [] });
  assert.deepEqual([cash(), b.left(), 'trips' in e], [[0, 0, 0], EGP(38750), false]);
  e = b.do('edit', { id: e.id, driverId: 'd1', routeId: 'fr1', freight: EGP(500) });
  e = b.do('edit', { id: e.id, trips: two });
  assert.deepEqual([cash(), ['driverId', 'routeId', 'freight'].some(k => k in e)], [[500, 900, 0], false]);
  e = b.do('edit', { id: e.id, trips: null });
  assert.deepEqual(cash(), [0, 0, 0]);
  e = b.do('edit', { id: e.id, trips: two });
  b.do('cancel', { id: e.id });
  assert.deepEqual([cash(), b.left()], [[0, 0, 0], 0]);
});

test('نفس السواق نقلتين: سطر واحد في حسابه بمجموعهم، والعدد رحلتين', () => {
  const { b, d } = start([{ driverId: 'd1', freight: EGP(500), kg: T(1.5) }, { driverId: 'd1', routeId: 'fr2', freight: EGP(900), kg: T(0.5) }, { driverId: 'd2', freight: EGP(400) }]);
  assert.deepEqual(accountStatement(b.s, 'd1').rows.map(r => r.amount), [EGP(1400)]);
  const w = weekStatement(b.s, 'd1', '2026-12-13'), [row] = w.rows;
  assert.deepEqual([w.count, w.earned, w.closing], [2, EGP(1400), EGP(1400)]);
  assert.deepEqual([row.id, row.clientId, row.kg, row.trips], [d.id, 'c1', T(2), tripsOf(d).slice(0, 2)]);
  // وزن سواق مااتكتبش وفيه غيره: مش معروف، مش وزن التوزيعة كلها
  const [other] = weekStatement(b.s, 'd2', '2026-12-13').rows;
  assert.deepEqual([other.kg, other.driverId, other.routeId], [undefined, 'd2', 'fr1']);
});

test('كشف السواق من توزيعة بسواق واحد زي ما هو', () => {
  const { b, sell } = example(); sell();
  const w = weekStatement(b.s, 'd1', '2026-12-13');
  assert.deepEqual([w.count, w.rows[0].driverId, w.rows[0].routeId, w.rows[0].kg], [1, 'd1', 'fr1', T(2.5)]);
});

test('وزن الرحلات معلومة: مجموعها مش قد التوزيعة مابيمنعش', () => {
  const { b, d } = start([{ driverId: 'd1', kg: T(9) }]);
  assert.equal(d.trips[0].kg, T(9));
  assert.equal(b.left(), EGP(39250));
});

test('شكل الرحلات غلط أو سواق مش موجود بيترفض', () => {
  const { b, d, send } = start(), t = two[0];
  for (const bad of [{}, 5, [null], [5], [{ freight: 5 }], [{ ...t, freight: 0 }], [{ ...t, freight: 1.5 }], [{ ...t, kg: -1 }], [{ ...t, x: 1 }], [{ driverId: 'd1', freight: 5, routeId: 7 }], Array(21).fill(t)]) assert.throws(() => send(bad), e => ['FIELD', 'PARTY'].includes(e.code), JSON.stringify(bad)?.slice(0, 60));
  assert.throws(() => send([{ ...t, driverId: 'zz' }]), code('PARTY'));
  assert.throws(() => send([{ ...t, driverId: 'c1' }]), code('PARTY'));
  assert.throws(() => send(two, { driverId: 'd1' }), code('FIELD'));
  assert.throws(() => b.do('edit', { id: d.id, driverId: 'd1', freight: 5 }), code('FIELD'));
  b.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح سمك', business: 'fish', fare: 5 });
  assert.throws(() => send([{ ...t, routeId: 'r1' }]), code('FIELD'));
});

test('سواق اتحذف بعدها: التوزيعة القديمة بتتعدّل، وهو مايدخلش توزيعة جديدة', () => {
  const { b, d, send, cash } = start();
  b.do('payDriver', { driverId: 'd2', amount: EGP(900) });
  b.do('removeEntity', { entityId: 'd2' });
  const e = b.do('edit', { id: d.id, trips: [{ ...two[0], freight: EGP(600) }, two[1]] });
  assert.deepEqual([cash()[0], e.trips.length], [600, 2]);
  assert.throws(() => send(two), code('PARTY'));
});

test('تعديل رحلات جوه دورة مقفولة بيسأل بالفرق', () => {
  const { b, d } = start();
  b.do('closeFeedCycle', { clientId: 'c1', amount: b.left(), date: '2026-12-15' });
  assert.throws(() => b.do('edit', { id: d.id, trips: [two[0]] }), e => e.code === 'CONFIRM' && e.closedDelta === -EGP(900));
});
