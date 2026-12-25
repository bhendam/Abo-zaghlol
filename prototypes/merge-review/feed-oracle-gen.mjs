// دفاتر علف عشوائية: كل سجل مقبول بيرجع من نسخته، وأرصدته بتساوي حساب تاني بسيط مكتوب لوحده.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sale as fishSale } from '/home/user/Abo-zaghlol/test/helpers.js';
import { feedBook } from '/home/user/Abo-zaghlol/test/feed-helpers.js';
import { chain } from '/home/user/Abo-zaghlol/src/chain.js';
import { exportBook, planImport } from '/home/user/Abo-zaghlol/src/backup.js';
import { derive } from '/home/user/Abo-zaghlol/src/derive.js';
import { appendChecked, checkIntegrity } from '/home/user/Abo-zaghlol/src/rules.js';
import { BookError } from '/home/user/Abo-zaghlol/src/errors.js';
import { plan } from '/home/user/Abo-zaghlol/src/run.js';
import { feedNet, feedClient, feedSupplier, feedAtSettlement, feedAlerts } from '/home/user/Abo-zaghlol/src/feed.js';

const seen = s => [s.feed, [...s.cash].filter(x => x[1]).sort(), s.settlements.map(x => feedAtSettlement(s, { settlementId: x.id }))];

export function randomFeed(seed, steps, done) {
  const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  const b = feedBook();
  for (let i = 0; i < steps; i++) {
    const s = derive(b.ledger), f = s.feed, roots = t => [...s.idx.current].filter(([, r]) => r.type === t).map(([k]) => k);
    const date = `2026-12-${10 + upTo(11)}`, amount = 1 + upTo(900000), kg = 1 + upTo(5000), clientId = pick(['c1', 'c2']), feedTypeId = pick(['t1', 't2']), any = pick(s.live.filter(r => r.type.includes('feed')))?.id;
    const line = pick([...f.lines.keys()]), source = pick([...f.sources.keys()]), saleId = pick(roots('feed_sale')), settlementId = pick(s.settlements)?.id;
    const part = () => { const l = pick([...f.lines.keys()]); return pick([{ line: l }, { line: l, kg: 1 + upTo(2000) }, { line: l, amount: 1 + upTo(5000) }]); };
    const [op, input] = pick([
      ['feedBill', { date, supplierId: pick(['v1', 'v2', 'OFFICE']) }],
      ['feedLine', { date, supplierId: pick(['v1', 'v2', 'OFFICE']), name: 'بند', kg, price: pick([amount, amount, undefined]) }],
      ['feedLine', { date, billId: pick([...f.bills.keys()]), name: 'خدمة', amount }],
      ['feedLine', { date, supplierId: 'v1', feedTypeId, kg, amount, salePrice: amount }],
      ['feedBatch', { date, feedTypeId, makerId: pick(['v2', undefined]), kg: pick([kg, kg, undefined]), salePrice: amount, parts: [part(), part()] }], ['feedBatch', { date, feedTypeId, kg, salePrice: amount, parts: [part()] }],
      ['feedSale', { date, clientId, source, kg, price: pick([undefined, amount]), driverId: pick([undefined, 'd1']) }], ['feedSale', { date, clientId, source, kg: 1 + upTo(500), price: amount }],
      ['feedReturn', { date, saleId, kg: 1 + upTo(300) }], ['feedClear', { date, source }], ['feedOrder', { date, clientId, feedTypeId, kg }],
      ['feedCollect', { date, clientId, amount }], ['payFeedSupplier', { date, supplierId: 'v1', amount }], ['feedTrip', { date, driverId: 'd1' }],
      ['closeFeedCycle', { date: pick([date, '2026-12-20']), clientId }], ['sale', fishSale({ date })], ['settle', { farmId: 'f1', feedDeduct: pick([undefined, 1 + upTo(9000)]) }], ['feedDeduct', { settlementId, amount: 1 + upTo(9000) }],
      ['edit', { id: any, amount, note: 'س' }], ['edit', { id: any, kg, note: 'س' }], ['edit', { id: any, date, note: 'س' }], ['edit', { id: any, clientId, note: 'س' }], ['edit', { id: any, price: amount, note: 'س' }],
      ['cancel', { id: any, note: 'س' }], ['cancel', { id: pick([...f.bills.values()])?.recId }], ['cancel', { id: pick(f.orders)?.recId }], ['cancel', { id: settlementId }], ['undo', { opId: s.idx.lastOp }],
    ]);
    const opts = { acceptPending: true, openCycle: true }, go = () => plan(b.ledger, [{ op, input, opts }], b.ctx(), s);
    let recs;
    try {
      try { recs = go(); } catch (e) {
        if (e.code !== 'CONFIRM') throw e;
        if (e.amount) input.amount = e.amount;
        opts.acceptClosed = e.closedDelta;
        if (e.closedDelta) done.closed = (done.closed || 0) + 1;
        recs = go();
      }
    } catch (e) { if (!(e instanceof BookError)) throw e; continue; }
    b.ledger = appendChecked(b.ledger, recs);
    done[op] = (done[op] || 0) + 1;
    try { checkIntegrity(b.ledger); } catch (e) { assert.fail(`${op} رقم ${i}: ${e.message}`); }
  }
  return b.ledger;
}


