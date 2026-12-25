// أي رحلة متأكدة توزيعتها اتغيّرت: زرار التظبيط بيشتغل عليها هي، ومن أول مرة، مهما كان عدد نقلات السواق
import test from 'node:test';
import assert from 'node:assert/strict';
import { example, T } from './feed-helpers.js';
import { feedTrips } from '../src/feed.js';

test('تظبيط كل رحلات توزيعة بعد تعديلات عشوائية بيخلّص، ورصيد كل سواق = أجرته في التوزيعة', () => {
  let seed = 7, fixed = 0;
  const R = n => (seed = (seed * 48271) % 2147483647) % n;
  for (let k = 0; k < 150; k++) {
    const { b, sell } = example();
    b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق تاني' });
    const trips = () => Array.from({ length: 1 + R(4) }, () => ({ driverId: ['d1', 'd2'][R(2)], freight: 100 * (1 + R(3)) }));
    let d = sell({ driverId: undefined, kg: T(1), trips: trips() });
    const root = d.id, all = status => feedTrips(b.s, { saleId: root, status });
    for (let i = 0; i < 3; i++) {
      for (const t of all('pending')) if (R(3)) b.do(R(4) ? 'confirmFeedTrip' : 'dismissFeedTrip', { saleId: root, driverId: t.driverId, freight: t.freight });
      d = b.do('edit', { id: d.id, trips: trips(), ...(R(3) ? {} : { date: `2026-12-${13 + R(4)}` }) });
    }
    for (let left; (left = [...all('changed'), ...all('removed')]).length; fixed++) {
      const t = left[R(left.length)];
      b.do('fixFeedTrip', { id: t.id });
      const now = [...all('changed'), ...all('removed')];
      assert.ok(now.length < left.length, `دفتر ${k}: التظبيط مانقّصش المستني`);
    }
    for (const t of all('pending')) b.do('confirmFeedTrip', { saleId: root, driverId: t.driverId, freight: t.freight });
    for (const id of ['d1', 'd2']) assert.equal(b.cash(id), all('confirmed').filter(t => t.driverId === id).reduce((n, t) => n + t.freight, 0), `دفتر ${k}`);
    assert.equal(all().filter(t => !['confirmed', 'dismissed'].includes(t.status)).length, 0);
  }
  assert.ok(fixed > 100, String(fixed));
});
