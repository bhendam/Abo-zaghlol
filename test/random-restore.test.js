// أي سجل البرنامج قبله لازم يرجع من نسخته بنفس الأرصدة. عمليات عشوائية على كل الأنواع، والبذرة ثابتة فالغلطة بتتكرر.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, EGP } from './helpers.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive } from '../src/derive.js';
import { appendChecked, checkIntegrity } from '../src/rules.js';
import { BookError } from '../src/errors.js';
import { plan } from '../src/run.js';

const seen = s => [[...s.cash].filter(x => x[1]).sort(), [...s.boxes].filter(([, v]) => v.intact || v.damaged).sort(), s.settlements, s.deliveries, s.agreements, s.shapes];

function randomBook(seed, steps, done) {
  const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  const b = book();
  for (let i = 0; i < steps; i++) {
    const s = derive(b.ledger), farmId = pick(['f1', 'f2']), merchantId = pick(['m1', 'm2']), driverId = pick(['d1', undefined]);
    const date = `2026-12-${10 + upTo(11)}`, amount = EGP(1 + upTo(9000)), any = pick(s.live)?.id, settled = pick(s.settlements)?.id;
    const inSettled = pick([...s.idx.covered.keys()].map(k => s.idx.current.get(k)?.id).filter(Boolean));
    const [op, input, more] = pick([
      ['sale', { date, farmId, merchantId, driverId, boxes: upTo(20), amount: pick([0, amount, amount]) }, { openCycle: true }],
      ['sale', { date, farmId, merchantId, amount }, { toSettled: settled }],
      ['collect', { date, merchantId, amount }], ['payFarm', { date, farmId, amount }],
      ['discount', { date, merchantId, amount, kind: 'discount', note: 'سماح' }],
      ['expense', { date, farmId, category: 'عمال', amount }],
      ['ice', { date, farmId, factoryId: 'i1', qty: 1 + upTo(9), supplierPrice: 100 }], ['confirmIce', { id: any }],
      ['trip', { date, farmId, driverId: 'd1', supplierFare: amount }], ['noIce', { date, farmId }],
      ['box', { date, from: farmId, to: 'WH', unsorted: 1 + upTo(20) }], ['sortBoxes', { id: any, damaged: upTo(3) }],
      ['swapBoxes', { date, damaged: 1 + upTo(5), intact: 1 + upTo(5), cost: pick([undefined, 100]) }],
      ['audit', { date, loc: 'WH', intact: upTo(50) }], ['openCash', { date, entityId: merchantId, amount }],
      ['settle', { farmId, costTotal: pick([undefined, amount]), commission: pick([undefined, amount]) }], ['settle', { farmId }],
      ['deliver', { date }], ['agree', { entityId: pick(['m1', 'f1', 'd1']), date }], ['setShape', { report: 'r.drv', shape: { off: [amount] } }],
      ['reconfirm', { id: settled }], ['confirmDay', { farmId, date }],
      ['edit', { id: any, amount }], ['edit', { id: any, date }], ['edit', { id: inSettled, amount }],
      ['cancel', { id: any }], ['cancel', { id: inSettled }], ['cancel', { id: settled }],
      ['undo', { opId: s.idx.lastOp }],
    ]);
    const opts = { acceptPending: true, ...more };
    const go = () => plan(b.ledger, [{ op, input, opts }], b.ctx(), s);
    let recs;
    try {
      try { recs = go(); } catch (e) {
        if (e.code !== 'CONFIRM') throw e;
        Object.assign(opts, { acceptNetDelta: e.netDelta, acceptClose: e.close });
        recs = go();
      }
    } catch (e) { if (!(e instanceof BookError)) throw e; continue; }
    b.ledger = appendChecked(b.ledger, recs);
    done[op] = (done[op] || 0) + 1;
    try { checkIntegrity(b.ledger); } catch (e) { assert.fail(`${op} رقم ${i}: ${e.message}`); }
  }
  return b.ledger;
}

test('كل سجل مقبول بيرجع من نسخته بنفس الأرصدة', async () => {
  const done = {};
  for (let k = 1; k <= 100; k++) {
    const ledger = randomBook(k * 7919, 60, done);
    const back = await planImport([], exportBook(await chain('', ledger)));
    assert.deepEqual(seen(derive(back)), seen(derive(ledger)), `دفتر ${k}`);
  }
  for (const op of ['sale', 'ice', 'confirmIce', 'trip', 'sortBoxes', 'swapBoxes', 'audit', 'settle', 'reconfirm', 'confirmDay', 'edit', 'cancel', 'undo', 'deliver', 'agree', 'setShape', 'openCash', 'noIce']) assert.ok(done[op] > 5, `${op}: ${done[op]}`);
});
