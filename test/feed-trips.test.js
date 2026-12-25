// رحلات توزيع العلف: كذا سواق في التوزيعة، وأجرة كل واحد بتستنى تأكيده زي السروح
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { example, T } from './feed-helpers.js';
import { feedNet, feedClient, feedTrips, feedAlerts } from '../src/feed.js';
import { tripsOf, freightOf } from '../src/feed-rules.js';
import { appendChecked } from '../src/rules.js';
import { weekStatement, partiesReport } from '../src/report.js';
import { accountStatement } from '../src/derive.js';

const code = c => e => e.code === c;
const two = [{ driverId: 'd1', routeId: 'fr1', freight: EGP(500), kg: T(1.5) }, { driverId: 'd2', routeId: 'fr2', freight: EGP(900), kg: T(1) }];
function start(trips = two) {
  const x = example(), { b } = x;
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق تاني' });
  b.do('setEntity', { entityId: 'd3', kind: 'driver', name: 'سواق تالت' });
  x.send = (t, o) => x.sell({ driverId: undefined, trips: t, ...o });
  // توزيعة من 0.1.3 لحد 0.1.6: سواقها على الحركة نفسها وأجرته محسوبة من غير تأكيد
  x.old = (o = {}) => { const r = { id: 'old1', opId: 'old1', type: 'feed_sale', createdAt: '2026-12-13T10:00:00.000Z', date: '2026-12-13', clientId: 'c1', source: x.batch.id, kg: T(2.5), price: EGP(15500), driverId: 'd1', routeId: 'fr1', freight: EGP(500), ...o }; b.ledger = appendChecked(b.ledger, [r]); return r; };
  if (trips) x.d = x.send(trips);
  x.cash = () => ['d1', 'd2', 'd3'].map(id => b.cash(id) / 100);
  x.see = () => feedTrips(b.s).map(t => [t.driverId, t.freight / 100, t.status]);
  x.ok = (driverId, saleId = x.d.id, o) => b.do('confirmFeedTrip', { saleId, driverId, ...o });
  return x;
}

test('الأجرة بتستنى التأكيد: العميل بيتحسب عليه النقل على طول، ورصيد السواق مايتحرّكش قبله', () => {
  const { b, d, cash, see, ok } = start();
  assert.deepEqual([cash(), b.left()], [[0, 0, 0], EGP(38750 + 1400)]);
  assert.deepEqual(see(), [['d1', 500, 'pending'], ['d2', 900, 'pending']]);
  assert.deepEqual(feedTrips(b.s, { driverId: 'd2', status: 'pending' }), [{ status: 'pending', id: undefined, saleId: d.id, date: '2026-12-13', clientId: 'c1', driverId: 'd2', routeId: 'fr2', freight: EGP(900), kg: T(1) }]);
  assert.deepEqual(feedAlerts(b.s).confirm.items.map(i => [i.kind, i.driverId, i.saleId]), [['feed_trip', 'd1', d.id], ['feed_trip', 'd2', d.id]]);
  const r = ok('d2');
  assert.deepEqual([r.type, r.date, cash(), see()[1]], ['feed_sale_trip', '2026-12-13', [0, 900, 0], ['d2', 900, 'confirmed']]);
  assert.equal(feedAlerts(b.s).confirm.count, 1);
  assert.throws(() => ok('d2'), code('NO_SUGGESTION'));
  assert.throws(() => ok('d3'), code('NO_SUGGESTION'));
  assert.throws(() => ok('d1', 'zz'), code('NO_SUGGESTION'));
  const n = feedNet(b.s);
  assert.deepEqual([n.freight, n.distribution, b.left()], [EGP(1400), EGP(38750), EGP(40150)]);
  b.do('cancel', { id: r.id });
  assert.deepEqual([cash(), see()[1][2]], [[0, 0, 0], 'pending']);
});

test('«مافيش رحلة»: مابتستناش ومابتتحسبش، وإلغاؤها بيرجّعها', () => {
  const { b, d, cash, see } = start(), no = b.do('dismissFeedTrip', { saleId: d.id, driverId: 'd1' });
  assert.deepEqual([see()[0][2], cash(), feedAlerts(b.s).confirm.count], ['dismissed', [0, 0, 0], 1]);
  assert.equal(feedTrips(b.s, { driverId: 'd1' })[0].id, no.id);
  assert.throws(() => b.do('confirmFeedTrip', { saleId: d.id, driverId: 'd1' }), code('NO_SUGGESTION'));
  b.do('cancel', { id: no.id });
  assert.equal(see()[0][2], 'pending');
});

test('توزيعة قديمة بتفضل محسوبة من غير تأكيد، ومع أي تعديل كمان', () => {
  const { b, old, cash, see } = start(null), r = old();
  assert.deepEqual([cash(), see(), feedAlerts(b.s).confirm.count], [[500, 0, 0], [['d1', 500, 'counted']], 0]);
  let e = b.do('edit', { id: r.id, trips: [{ driverId: 'd1', routeId: 'fr1', freight: EGP(600) }] });
  assert.deepEqual([cash(), see(), b.left()], [[600, 0, 0], [['d1', 600, 'counted']], EGP(39350)]);
  e = b.do('edit', { id: e.id, note: 'بيان' });
  e = b.do('edit', { id: e.id, freight: EGP(500) });
  assert.deepEqual(cash(), [500, 0, 0]);
  // بقت مع اتنين: القديم يفضل محسوب، والجديد بس اللي يستنى
  e = b.do('edit', { id: e.id, price: EGP(15000), trips: [two[1], two[0]] });
  assert.deepEqual([cash(), see()], [[500, 0, 0], [['d2', 900, 'pending'], ['d1', 500, 'confirmed']]]);
  assert.equal(b.do('undo', { opId: b.s.idx.lastOp }).type, 'undo');
  assert.deepEqual([cash(), see()], [[500, 0, 0], [['d1', 500, 'counted']]]);
});

test('سواق توزيعة قديمة اتشال أو اتبدّل، ورحلة اتزودت على توزيعة قديمة من غير سواق', () => {
  const { b, old, cash, see } = start(null), r = old();
  const e = b.do('edit', { id: r.id, trips: [] });
  assert.deepEqual([cash(), see()], [[0, 0, 0], []]);
  b.do('edit', { id: e.id, trips: [two[1]] });
  assert.deepEqual([cash(), see()], [[0, 0, 0], [['d2', 900, 'pending']]]);
});

test('الأجرة اتغيّرت بعد التأكيد: تحذير والرصيد زي ما هو، وزرار واحد بيظبطها', () => {
  const { b, d, cash, see, ok } = start(), r = ok('d1');
  b.do('edit', { id: d.id, trips: [{ ...two[0], freight: EGP(700) }, two[1]] });
  assert.deepEqual([cash(), b.left(), see()[0]], [[500, 0, 0], EGP(38750 + 1600), ['d1', 700, 'changed']]);
  assert.deepEqual(feedAlerts(b.s).confirm.items.map(i => [i.kind, i.id, i.freight, i.was]), [['feed_trip_changed', r.id, EGP(700), { freight: EGP(500), date: '2026-12-13' }], ['feed_trip', undefined, EGP(900), undefined]]);
  assert.throws(() => ok('d1'), code('NO_SUGGESTION'));
  b.do('fixFeedTrip', { id: r.id });
  assert.deepEqual([cash(), see()[0]], [[700, 0, 0], ['d1', 700, 'confirmed']]);
  assert.throws(() => b.do('fixFeedTrip', { id: b.s.live.find(x => x.type === 'feed_sale_trip').id }), code('TARGET'));
});

test('السواق اتشال أو التوزيعة اتلغت بعد التأكيد: تحذير، وزرار التظبيط بيلغي الرحلة', () => {
  const { b, d, cash, see, ok } = start(); ok('d1'); ok('d2');
  const e = b.do('edit', { id: d.id, trips: [two[0], { driverId: 'd3', freight: EGP(300) }] });
  assert.deepEqual([cash(), see()], [[500, 900, 0], [['d1', 500, 'confirmed'], ['d3', 300, 'pending'], ['d2', 900, 'removed']]]);
  b.do('fixFeedTrip', { id: feedTrips(b.s, { status: 'removed' })[0].id });
  assert.deepEqual(cash(), [500, 0, 0]);
  b.do('cancel', { id: e.id });
  assert.deepEqual([cash(), b.left(), see()], [[500, 0, 0], 0, [['d1', 500, 'removed']]]);
  const [left] = feedTrips(b.s, { clientId: 'c1' });
  b.do('edit', { id: left.id, note: 'اتدفعت' });
  b.do('fixFeedTrip', { id: feedTrips(b.s)[0].id });
  assert.deepEqual([cash(), see()], [[0, 0, 0], []]);
});

test('كل السواقين اتشالوا بعد التأكيد: الرحلة المؤكدة بتفضل باينة ومحسوبة', () => {
  const { b, d, cash, see, ok } = start([two[0]]); ok('d1');
  b.do('edit', { id: d.id, trips: [] });
  assert.deepEqual([cash(), see()], [[500, 0, 0], [['d1', 500, 'removed']]]);
});

test('يوم التوزيعة اتنقل بعد التأكيد: تحذير، والتظبيط بينقل الرحلة معاها', () => {
  const { b, d, ok } = start([two[0]]), r = ok('d1');
  b.do('edit', { id: d.id, date: '2026-12-14' });
  assert.equal(feedTrips(b.s)[0].status, 'changed');
  assert.equal(b.do('fixFeedTrip', { id: r.id }).date, '2026-12-14');
  assert.equal(feedTrips(b.s)[0].status, 'confirmed');
});

test('رحلة مؤكدة ماتتعدّلش لحاجة غير توزيعتها، ومافيش رحلة من بره توزيعة', () => {
  const { b, d, ok, send } = start(), r = ok('d1');
  for (const p of [{ driverId: 'd2' }, { freight: EGP(1) }, { date: '2026-12-14' }]) assert.throws(() => b.do('edit', { id: r.id, ...p }), code('NO_SUGGESTION'), JSON.stringify(p));
  const other = send([two[0], two[1]]);
  for (const p of [{ saleId: other.id }, { saleId: other.id, driverId: 'd2', routeId: 'fr2', freight: EGP(900) }]) assert.throws(() => b.do('edit', { id: r.id, ...p }), code('NO_SUGGESTION'));
  const raw = { ...r, id: 'q1', opId: 'q1' };
  assert.throws(() => appendChecked(b.ledger, [raw]), code('NO_SUGGESTION'));
  assert.throws(() => appendChecked(b.ledger, [{ ...raw, saleId: b.s.feed.sources.keys().next().value }]), code('NO_SUGGESTION'));
  assert.equal(b.do('edit', { id: r.id, note: 'بيان' }).note, 'بيان');
  assert.equal(feedTrips(b.s, { saleId: d.id }).length, 2);
});

test('نفس السواق نقلتين: كل نقلة بتأكيدها، وسطرين في حسابه', () => {
  const { b, d, ok, see } = start([{ driverId: 'd1', freight: EGP(500), kg: T(1.5) }, { driverId: 'd1', routeId: 'fr2', freight: EGP(900), kg: T(0.5) }, { driverId: 'd2', freight: EGP(400) }]);
  ok('d1', d.id, { freight: EGP(900) });
  assert.deepEqual(see().map(x => x[2]), ['pending', 'confirmed', 'pending']);
  ok('d1'); ok('d2');
  assert.throws(() => ok('d1'), code('NO_SUGGESTION'));
  assert.deepEqual(accountStatement(b.s, 'd1').rows.map(r => r.amount), [EGP(900), EGP(500)]);
  const w = weekStatement(b.s, 'd1', '2026-12-13');
  assert.deepEqual([w.count, w.earned, w.other, w.closing], [2, EGP(1400), 0, EGP(1400)]);
  assert.deepEqual(w.rows.map(r => [r.clientId, r.driverId, r.routeId, r.kg]), [['c1', 'd1', 'fr2', T(0.5)], ['c1', 'd1', 'fr1', T(1.5)]]);
  // وزن سواق مااتكتبش وفيه غيره: مش معروف، مش وزن التوزيعة كلها
  assert.equal(partiesReport(b.s, 'driver', { ids: ['d2'] }).list[0].rows[0].kg, undefined);
});

test('كشف السواق: سواق واحد وزنه وزن التوزيعة، ورحلة توزيعتها اتلغت بتفضل باينة', () => {
  const { b, d, ok } = start([{ driverId: 'd1' }]); ok('d1');
  const row = () => weekStatement(b.s, 'd1', '2026-12-13').rows[0];
  assert.deepEqual([row().kg, row().routeId, row().clientId], [T(2.5), 'fr1', 'c1']);
  b.do('cancel', { id: d.id });
  assert.deepEqual([row().kg, row().clientId, row().amount], [undefined, 'c1', EGP(500)]);
});

test('كشف توزيعة قديمة في حساب السواق زي ما هو', () => {
  const { b, old } = start(null); old();
  const w = weekStatement(b.s, 'd1', '2026-12-13');
  assert.deepEqual([w.count, w.earned, w.rows[0].type, w.rows[0].driverId, w.rows[0].routeId, w.rows[0].kg], [1, EGP(500), 'feed_sale', 'd1', 'fr1', T(2.5)]);
});

test('القراية بشكل واحد: القديم والجديد والاستلام من المصنع', () => {
  const { b, old, send, sell } = start(null), a = old(), c = send(two), one = sell(), none = sell({ driverId: undefined });
  assert.deepEqual([a, c, one, none].map(r => [tripsOf(r).map(t => t.driverId), freightOf(r) / 100]), [[['d1'], 500], [['d1', 'd2'], 1400], [['d1'], 500], [[], 0]]);
  assert.deepEqual(['driverId' in one, one.trips], [false, [{ driverId: 'd1', routeId: 'fr1', freight: EGP(500) }]]);
  const rows = feedClient(b.s, 'c1').rows;
  assert.deepEqual(rows.map(r => r.trips.length), [1, 2, 1, 0]);
  assert.deepEqual([rows[1].freight, rows[1].amount, rows[1].total], [EGP(1400), EGP(38750), EGP(40150)]);
});

test('سعر الرحلة ونوعها من الاقتراح لو ماتكتبوش، في الجديد والتعديل', () => {
  const { b, d } = start([{ driverId: 'd1' }, { driverId: 'd2', routeId: 'fr2', freight: null }]);
  assert.deepEqual(tripsOf(d), [{ driverId: 'd1', routeId: 'fr1', freight: EGP(500) }, { driverId: 'd2', routeId: 'fr2', freight: EGP(900) }]);
  const e = b.do('edit', { id: d.id, trips: [...tripsOf(d), { driverId: 'd3' }] });
  assert.equal(freightOf(e), EGP(1900));
});

test('التعديل بالخانات القديمة لسه شغّال على سواق واحد', () => {
  const { b, sell } = start(null), d = sell();
  let e = b.do('edit', { id: d.id, freight: EGP(700) });
  assert.deepEqual(tripsOf(e), [{ driverId: 'd1', routeId: 'fr1', freight: EGP(700) }]);
  e = b.do('edit', { id: e.id, driverId: null, routeId: null, freight: null });
  assert.deepEqual([tripsOf(e), 'trips' in e], [[], false]);
  e = b.do('edit', { id: e.id, driverId: 'd2', freight: EGP(5) });
  assert.deepEqual([tripsOf(e).length, 'driverId' in e, b.cash('d2')], [1, false, 0]);
  e = b.do('edit', { id: e.id, trips: two });
  e = b.do('edit', { id: e.id, note: 'س', driverId: null, routeId: null, freight: null });
  assert.equal(e.trips.length, 2);
  e = b.do('edit', { id: e.id, trips: null });
  assert.equal(b.left(), EGP(38750));
});

test('شكل الرحلات غلط أو سواق مش موجود بيترفض', () => {
  const { b, d, send, sell } = start(), t = two[0];
  for (const bad of [{}, 5, [null], [5], [{ freight: 5 }], [{ ...t, freight: 0 }], [{ ...t, freight: 1.5 }], [{ ...t, kg: -1 }], [{ ...t, x: 1 }], [{ driverId: 'd1', freight: 5, routeId: 7 }], Array(21).fill(t)]) assert.throws(() => send(bad), e => ['FIELD', 'PARTY'].includes(e.code), JSON.stringify(bad)?.slice(0, 60));
  assert.throws(() => send([{ ...t, driverId: 'zz' }]), code('PARTY'));
  assert.throws(() => send([{ ...t, driverId: 'c1' }]), code('PARTY'));
  assert.throws(() => send(two, { driverId: 'd1' }), code('FIELD'));
  assert.throws(() => b.do('edit', { id: d.id, driverId: 'd1', freight: 5 }), code('FIELD'));
  b.do('setEntity', { entityId: 'r1', kind: 'route', name: 'سروح سمك', business: 'fish', fare: 5 });
  assert.throws(() => send([{ ...t, routeId: 'r1' }]), code('FIELD'));
  assert.throws(() => sell({ routeId: 'r1' }), code('FIELD'));
});

test('سواق عليه رحلة مستنية مايتحذفش، واتحذف بعدها توزيعته بتتعدّل ومايدخلش جديدة', () => {
  const { b, d, send, ok } = start();
  assert.throws(() => b.do('removeEntity', { entityId: 'd2' }), code('BALANCE'));
  ok('d2'); b.do('payDriver', { driverId: 'd2', amount: EGP(900) });
  b.do('removeEntity', { entityId: 'd2' });
  const e = b.do('edit', { id: d.id, trips: [{ ...two[0], freight: EGP(600) }, two[1]] });
  assert.equal(e.trips.length, 2);
  assert.throws(() => send(two), code('PARTY'));
});

test('دورة العميل المقفولة: تعديل الرحلات بيسأل بالفرق، والتأكيد بس مابيسألش', () => {
  const { b, d, ok, cash } = start();
  b.do('closeFeedCycle', { clientId: 'c1', amount: b.left(), date: '2026-12-15' });
  ok('d1');
  assert.equal(cash()[0], 500);
  assert.throws(() => b.do('edit', { id: d.id, trips: [two[0]] }), e => e.code === 'CONFIRM' && e.closedDelta === -EGP(900));
});
