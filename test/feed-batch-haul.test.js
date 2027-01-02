// نقل مكونات مكتوب جوه التشغيلة: حركة واحدة على السواق والتوريد وتكلفة التشغيلة. الأرقام محسوبة باليد
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { feedBook, example, bookAgrees, T } from './feed-helpers.js';
import { feedNet, feedSupplier } from '../src/feed.js';
import { feedPage } from '../src/feed-book.js';
import { feedStats } from '../src/feed-months.js';
import { accountStatement, derive } from '../src/derive.js';
import { weekStatement } from '../src/report.js';
import { exportSheets } from '../src/export.js';
import { exportBook, planImport } from '../src/backup.js';
import { chain } from '../src/chain.js';
const code = c => e => e.code === c;
const with2 = () => { const x = example(); x.b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق باء' }); return x; };
const cash = (b, id) => b.s.cash.get(id) || 0;
const snap = b => JSON.stringify([feedNet(b.s), [...b.s.cash], [...b.s.feed.suppliers], [...b.s.feed.sources]], (k, v) => k === 'recId' ? undefined : v);

test('نقلة في التشغيلة: السواق والتوريد والتكلفة مرة واحدة، والصافي بينقص بيها مرة', () => {
  const { b, batch } = with2(), was = feedNet(b.s), cost = b.source(batch.id).cost, d1 = cash(b, 'd1'), d2 = cash(b, 'd2');
  const h = b.do('feedTrip', { batchId: batch.id, driverId: 'd1', fare: EGP(900) });
  b.do('feedTrip', { batchId: batch.id, driverId: 'd2', fare: EGP(600) });
  assert.equal(h.date, '2026-12-12', 'يوم التشغيلة');
  assert.equal(h.routeId, undefined, 'من غير نوع رحلة');
  assert.equal(cash(b, 'd1') - d1, EGP(900)); assert.equal(cash(b, 'd2') - d2, EGP(600));
  const now = feedNet(b.s), s = b.source(batch.id);
  assert.equal(now.supply - was.supply, EGP(1500)); assert.equal(now.office - was.office, EGP(1500)); assert.equal(now.net - was.net, -EGP(1500));
  assert.equal(s.cost - cost, EGP(1500)); assert.equal(s.haulCost, EGP(1500)); assert.equal(s.perTon, Math.round((cost + EGP(1500)) / 10));
  assert.deepEqual(s.hauls.map(x => [x.driverId, x.amount]), [['d1', EGP(900)], ['d2', EGP(600)]]);
  assert.deepEqual([...b.s.feed.suppliers].length, 2, 'المكتب مالوش رصيد');
  const office = feedSupplier(b.s, 'OFFICE'); assert.equal(office.supplied, EGP(1500)); assert.equal(office.closing, 0); assert.equal(office.rows.length, 2);
  // يومها في الدفتر وفي الشهور
  const p = feedPage(b.s, '2026-12-12'); assert.equal(p.totals.supply, EGP(1500)); assert.equal(p.lines.length, 2); assert.ok(p.lines.every(id => b.line(id)));
  bookAgrees(b.s);
  const st = feedStats(b.s), i = st.items.find(x => x.name === 'نقل مكونات'); assert.equal(i.amount, EGP(1500)); assert.equal(st.items.reduce((t, x) => t + x.amount, 0), now.supply);
  // مافيش منها حاجة متاحة لتشغيلة تانية
  assert.ok([...b.s.feed.lines.values()].filter(l => l.haul).every(l => l.left === 0));
  assert.throws(() => b.do('feedBatch', { date: '2026-12-13', feedTypeId: 't1', parts: [{ line: p.lines[0] }] }), code('TARGET'));
  const w = weekStatement(b.s, 'd1', '2026-12-12'); assert.equal(w.other, 0); assert.equal(accountStatement(b.s, 'd1').closing, cash(b, 'd1'));
});

test('تعديل وإلغاء ونقل تاريخ: التلاتة بيتحركوا مع بعض', () => {
  const { b, batch } = with2(), clean = snap(b), h = b.do('feedTrip', { batchId: batch.id, driverId: 'd1', fare: EGP(900) });
  const e = b.do('edit', { id: h.id, fare: EGP(700), driverId: 'd2' });
  assert.equal(cash(b, 'd1'), 0); assert.equal(cash(b, 'd2'), EGP(700)); assert.equal(feedNet(b.s).office, EGP(700)); assert.equal(b.source(batch.id).haulCost, EGP(700));
  const t = b.do('edit', { id: batch.id, date: '2026-12-15' });
  const trip = b.s.live.find(r => r.type === 'feed_trip'); assert.equal(trip.date, '2026-12-15'); assert.equal(feedNet(b.s, { from: '2026-12-15', to: '2026-12-15' }).supply, EGP(700));
  assert.throws(() => b.do('edit', { id: trip.id, date: '2026-12-16' }), code('FIELD')); assert.throws(() => b.do('edit', { id: trip.id, batchId: null }), code('FIELD'));
  b.do('edit', { id: t.id, date: '2026-12-12' });
  b.do('cancel', { id: b.s.live.find(r => r.type === 'feed_trip').id });
  assert.equal(snap(b), clean);
});

test('إلغاء التشغيلة بيلغي نقلها، والتراجع بيرجّعهم، والمتوزّع منها مابتتلغيش', () => {
  const { b, batch, sell } = example();
  b.do('feedTrip', { batchId: batch.id, driverId: 'd1', fare: EGP(900) });
  const was = snap(b), sale = sell({ driverId: undefined });
  assert.throws(() => b.do('cancel', { id: batch.id }), code('USED'));
  b.do('cancel', { id: sale.id });
  b.do('cancel', { id: batch.id });
  assert.equal(cash(b, 'd1'), 0); assert.equal(feedNet(b.s).office, 0);
  b.do('undo', { opId: b.s.idx.lastOp });
  assert.equal(snap(b), was);
});

test('تشغيلة بنقل بس، وتشغيلة مش موجودة، ورحلة لوحدها زي ما هي', () => {
  const b = feedBook(), x = b.do('feedBatch', { date: '2026-12-12', feedTypeId: 't1', kg: T(2) });
  assert.ok(b.source(x.id).incomplete);
  b.do('feedTrip', { batchId: x.id, driverId: 'd1', fare: EGP(400) });
  assert.equal(b.source(x.id).incomplete, false); assert.equal(b.source(x.id).perTon, EGP(200));
  assert.throws(() => b.do('feedTrip', { batchId: 'zz', date: '2026-12-12', driverId: 'd1', fare: 100 }), code('TARGET'));
  b.do('feedTrip', { date: '2026-12-12', driverId: 'd1', fare: EGP(300) });
  assert.equal(cash(b, 'd1'), EGP(700)); assert.equal(feedNet(b.s).supply, EGP(400), 'الرحلة المستقلة بره التوريد');
});

test('Excel والنسخة الاحتياطية: النقلة في ورق التوريد والرحلات والتشغيلات، وبترجع بنفس الأرقام', async () => {
  const { b, batch } = example();
  b.do('feedTrip', { batchId: batch.id, driverId: 'd1', fare: EGP(900) });
  const sheets = Object.fromEntries(exportSheets(b.ledger, 'feed', { today: '2026-12-20' }).map(s => [s.key, s.rows]));
  assert.ok(sheets.supply.some(r => r.includes('نقل مكونات') && r.includes(900))); assert.ok(sheets.trips.some(r => r.includes('نقل مكونات تشغيلة') && r.includes(900))); assert.ok(sheets.batches.some(r => r.some(c => /نقل مكونات مع/.test(c))));
  const list = (await planImport([], exportBook(await chain('', b.ledger))));
  assert.equal(snap({ s: derive(list) }), snap(b));
});
