// أي سجل البرنامج قبله لازم يرجع من نسخته بنفس الأرصدة. عمليات عشوائية على كل الأنواع، والبذرة ثابتة فالغلطة بتتكرر.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, EGP } from './helpers.js';
import { exportAgrees } from './export-agrees.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive } from '../src/derive.js';
import { appendChecked, checkIntegrity } from '../src/rules.js';
import { BookError } from '../src/errors.js';
import { plan } from '../src/run.js';
import { farmCharge } from '../src/money.js';

const seen = s => [[...s.cash].filter(x => x[1]).sort(), [...s.boxes].filter(([, v]) => v.intact || v.damaged).sort(), s.settlements, s.deliveries, s.agreements, s.shapes];

function randomBook(seed, steps, done) {
  const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  const b = book();
  for (let i = 0; i < steps; i++) {
    const s = derive(b.ledger), farmId = pick(['f1', 'f2']), merchantId = pick(['m1', 'm2']), driverId = pick(['d1', undefined]);
    const date = `2026-12-${10 + upTo(11)}`, amount = EGP(1 + upTo(9000)), any = pick(s.live)?.id, settled = pick(s.settlements)?.id;
    const inSettled = pick([...s.idx.covered.keys()].map(k => s.idx.current.get(k)?.id).filter(Boolean));
    const pending = pick(s.settlements.filter(x => x.pending))?.id, confirm = pick(s.settlements.flatMap(x => x.confirms).filter(c => c.closed || c.kept))?.id;
    const closedFarms = s.settlements.filter(x => x.confirms.some(c => c.closed)).map(x => x.farmId), paid = pick(s.live.filter(r => r.type === 'farm_payment' && closedFarms.includes(r.farmId)))?.id;
    const [op, input, more] = pick([
      ['sale', { date, farmId, merchantId, driverId, boxes: upTo(20), ...(i % 3 ? {} : { empties: 1 + i % 4 }), amount: pick([0, amount, amount]) }, { openCycle: true }],
      ['sale', { date, farmId, merchantId, amount }, { toSettled: settled }],
      ['collect', { date, merchantId, amount }], ['payFarm', { date, farmId, amount }], ['collectFarm', { date, farmId, amount }], ['payFarm', { farmId, amount: Math.max(1, s.cash.get(farmId) || 1) }],
      ['discount', { date, merchantId, amount, kind: 'discount', note: 'سماح' }],
      ['expense', { date, farmId, category: 'عمال', amount }],
      ['ice', { date, farmId, factoryId: 'i1', qty: 1 + upTo(9), supplierPrice: 100 }], ['confirmIce', { id: any }],
      ['trip', { date, farmId, driverId: 'd1', supplierFare: amount }], ['noIce', { date, farmId }],
      ['box', { date, from: farmId, to: 'WH', unsorted: 1 + upTo(20) }], ['sortBoxes', { id: any, damaged: upTo(3) }],
      ['swapBoxes', { date, damaged: 1 + upTo(5), intact: 1 + upTo(5), cost: pick([undefined, 100]) }],
      ['audit', { date, loc: 'WH', intact: upTo(50) }], ['openCash', { date, entityId: merchantId, amount }],
      ['settle', { farmId, costTotal: pick([undefined, amount]), commission: pick([undefined, amount]) }], ['settle', { farmId }], ...Array(3).fill(['fixSettlement', { id: settled, commission: pick([undefined, 0, amount]), costTotal: pick([undefined, 0, amount]), ...pick([{}, {}, { num: 1 + upTo(9), den: 95 }]) }]),
      ['deliver', { date }], ['agree', { entityId: pick(['m1', 'f1', 'd1']), date }], ['setShape', { report: 'r.drv', shape: { off: [amount] } }],
      ['reconfirm', { id: settled }], ['reconfirm', { id: pending }], ['reconfirm', { id: pending }], ...Array(3).fill(['changeClose', { id: confirm, keep: R() < 0.5 }]), ['confirmDay', { farmId, date }],
      ['edit', { id: any, amount }], ['edit', { id: any, date }], ['edit', { id: inSettled, amount }],
      ['edit', { id: paid, amount }], ['edit', { id: paid, amount }], ['cancel', { id: paid }],
      ['cancel', { id: any }], ['cancel', { id: inSettled }], ['cancel', { id: settled }],
      ['undo', { opId: s.idx.lastOp }],
    ]);
    const opts = { acceptPending: true, ...more };
    const go = () => plan(b.ledger, [{ op, input, opts }], b.ctx(), s);
    let recs;
    try {
      try { recs = go(); } catch (e) {
        if (e.code !== 'CONFIRM') throw e;
        Object.assign(opts, { acceptNetDelta: e.netDelta, [R() < 0.5 ? 'keepOpen' : 'acceptClose']: e.close, acceptBalance: e.after });
        recs = go();
      }
    } catch (e) { if (!(e instanceof BookError)) throw e; continue; }
    b.ledger = appendChecked(b.ledger, recs);
    done[op] = (done[op] || 0) + 1;
    if (recs[0].kept) done.kept = (done.kept || 0) + 1;
    for (const x of derive(b.ledger).settlements) assert.ok(x.costsNow >= 0 && x.commissionNow >= 0 && x.commissionNow === x.expectedCommission, `${op} رقم ${i}: تصفية ${JSON.stringify(x)}`);
    if (op === 'reconfirm') assert.equal(derive(b.ledger).settlements.find(x => x.id === input.id).pending, null, `${op} رقم ${i}`);
    // رصيد المزرعة = كل اللي ليها وعليها، ناقص اللي «اتحاسبنا» عليه بس. الفرق اللي فاضل مابيتحسبش مرتين
    const now = derive(b.ledger);
    for (const f of ['f1', 'f2']) {
      const mine = now.live.filter(r => (r.farmId || r.entityId) === f), sum = (...t) => mine.filter(r => t.includes(r.type)).reduce((n, r) => n + (r.amount || 0), 0), sts = now.settlements.filter(x => x.farmId === f);
      const cost = mine.reduce((n, r) => n + (farmCharge(r) || 0), 0);
      assert.equal(now.cash.get(f) || 0, sum('sale', 'farm_collection', 'opening_cash') - sum('farm_payment') - cost - sts.reduce((n, x) => n + x.commissionNow + x.confirms.reduce((k, c) => k + c.closed, 0), 0), `${op} رقم ${i}`);
    }
    try { checkIntegrity(b.ledger); } catch (e) { assert.fail(`${op} رقم ${i}: ${e.message}`); }
  }
  return b.ledger;
}

test('كل سجل مقبول بيرجع من نسخته بنفس الأرصدة', async () => {
  const done = {};
  for (let k = 1; k <= 100; k++) {
    const ledger = randomBook(k * 7919, 60, done);
    for (const p of [{}, { from: '2026-12-13', to: '2026-12-17' }]) exportAgrees(ledger, { ...p, today: '2026-12-20' });
    const back = await planImport([], exportBook(await chain('', ledger)));
    assert.deepEqual(seen(derive(back)), seen(derive(ledger)), `دفتر ${k}`);
  }
  for (const op of ['sale', 'ice', 'confirmIce', 'trip', 'sortBoxes', 'swapBoxes', 'audit', 'settle', 'reconfirm', 'confirmDay', 'edit', 'cancel', 'undo', 'deliver', 'agree', 'setShape', 'openCash', 'noIce', 'collectFarm', 'changeClose', 'kept', 'fixSettlement']) assert.ok(done[op] > 5, `${op}: ${done[op]}`);
});
