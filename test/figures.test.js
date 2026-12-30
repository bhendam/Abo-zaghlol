// أرقام التقارير = المحرك: كل كشف لكل جهة بيقفل على رصيدها، وكل سطر بيبدأ من آخر اللي قبله، والعلف في الدفتر
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { feedBook } from './feed-helpers.js';
import { EGP, sale } from './helpers.js';
import { accountStatement } from '../src/derive.js';
import { BookError } from '../src/errors.js';
let dir, figures;
before(async () => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figs-')); execFileSync('node', [path.resolve(import.meta.dirname, '../tools/build.mjs'), dir]); ({ figures } = await import(path.join(dir, 'app/figures.js'))); });
after(() => fs.rmSync(dir, { recursive: true, force: true }));

function randomBook(seed) {
  const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  const b = feedBook('2026-12-28'), done = {};
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  b.do('openCash', { entityId: 'd1', amount: EGP(150), date: '2026-12-01' });
  const l = b.do('feedLine', { date: '2026-12-01', supplierId: 'v1', feedTypeId: 't1', kg: 90000, price: EGP(900), salePrice: EGP(1000) });
  for (let i = 0; i < 90; i++) {
    const date = `2026-12-${String(2 + Math.floor(i / 4)).padStart(2, '0')}`, amount = EGP(1 + upTo(3000)), farmId = pick(['f1', 'f9']);
    const [op, input] = pick([
      ['sale', sale({ date, farmId, boxes: upTo(50), amount: EGP(20000 + upTo(50000)) })], ['sale', sale({ date, farmId, amount: EGP(30000) })],
      ['collect', { date, merchantId: 'm1', amount }], ['payFarm', { date, farmId, amount }], ['payDriver', { date, driverId: 'd1', amount }],
      ['feedSale', { date, clientId: 'c1', source: l.id, kg: 1000 + upTo(4000), driverId: 'd1' }], ['feedSale', { date, clientId: 'c1', source: l.id, kg: 500 }],
      ['feedTrip', { date, driverId: 'd1' }], ['settle', { date, farmId, feedDeduct: EGP(1 + upTo(900)) }], ['settle', { date, farmId }],
    ]);
    try { b.do(op, input, { openCycle: true, acceptPending: true }); done[op + (input.feedDeduct ? '+' : '')] = 1; } catch (e) { if (!(e instanceof BookError)) throw e; done['✗' + op + e.code] = 1; }
  }
  return { b, done };
}
test('كل كشف بيقفل على رصيد المحرك، ومعاه خصم العلف ورحلاته ونقله', () => {
  const seen = {};
  for (let seed = 1; seed <= 12; seed++) {
    const { b, done } = randomBook(seed); Object.assign(seen, done);
    const F = figures(b.ledger, { today: '2026-12-28' });
    for (const e of F.E.filter(e => ['farm', 'merch', 'driver', 'ice'].includes(e.kind))) {
      const L = F.BK.led(e.id); let at = 0;
      for (const x of L) { assert.equal(x.am, at + x.m, `سيد ${seed} ${e.name}: حركة مش ظاهرة قبل ${x.r.type} ${x.r.date}`); at = x.am; }
      assert.equal(at, b.s.cash.get(e.id) || 0, `سيد ${seed} ${e.name}: آخر الكشف مش الرصيد`);
      // أي فترة: أول المدة + حركتها = الرصيد يومها في المحرك
      for (const d of ['2026-12-08', '2026-12-15', '2026-12-22']) assert.equal(L.findLast(x => x.r.date <= d)?.am || 0, accountStatement(b.s, e.id, { to: d }).closing, `سيد ${seed} ${e.name} لحد ${d}`);
    }
  }
  for (const k of ['settle+', 'feedTrip', 'feedSale', 'payFarm', 'collect']) assert.ok(seen[k], `${k} مااتجرّبتش: ${Object.keys(seen)}`);
});

test('توزيعة اتنقلت لمزرعة تانية بعد «تم التسليم»: رحلتها المتأكدة بتبان إنها اتغيّرت، واللي مااتنقلتش لأ', () => {
  const b = feedBook('2026-12-28'), date = '2026-12-02', sell = () => { const d = b.do('feedSale', { date, clientId: 'c1', source: l.id, kg: 1000, trips: [{ driverId: 'd1' }] }); b.do('confirmFeedTrip', { saleId: d.id, driverId: 'd1' }); return d; };
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  const l = b.do('feedLine', { date, supplierId: 'v1', feedTypeId: 't1', kg: 9000, price: EGP(900), salePrice: EGP(1000) }), d = sell(); sell();
  const rec = b.do('deliver', { date, shape: {} }), rows = () => figures(b.ledger, { today: '2026-12-28' }).changes(rec).rows.map(x => [x.kind, x.was.cl, x.now.cl]);
  assert.deepEqual(rows(), []);
  b.do('edit', { id: d.id, farmId: 'f9' });
  assert.deepEqual(rows(), [['changed', 'c1', 'f9']]);
});
