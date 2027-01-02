// دفاتر علف عشوائية: كل سجل مقبول بيرجع من نسخته، وأرصدته بتساوي حساب تاني بسيط مكتوب لوحده.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sale as fishSale } from './helpers.js';
import { bookAgrees, feedBook } from './feed-helpers.js';
import { exportAgrees } from './export-agrees.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive } from '../src/derive.js';
import { appendChecked, checkIntegrity } from '../src/rules.js';
import { BookError } from '../src/errors.js';
import { plan } from '../src/run.js';
import { feedNet, feedClient, feedSupplier, feedAtSettlement, feedAlerts, feedTrips, feedAccounts } from '../src/feed.js';

const seen = s => [s.feed, [...s.cash].filter(x => x[1]).sort(), s.settlements.map(x => feedAtSettlement(s, { settlementId: x.id }))];

function randomFeed(seed, steps, done) {
  const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  const b = feedBook(), FARMS = { c1: [undefined, 'f1', 'f9'], c2: [undefined, 'f2'] };
  // عميل بمزرعتين وعنده علف، عشان الخصم والقفل يتجربوا كتير وبتواريخ متلخبطة
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  b.do('setEntity', { entityId: 'd2', kind: 'driver', name: 'سواق تاني' });
  const start = b.do('feedLine', { date: '2026-12-10', supplierId: 'v1', feedTypeId: 't1', kg: 9000, price: 100000, salePrice: 110000 });
  b.do('feedSale', { date: '2026-12-10', clientId: 'c1', source: start.id, kg: 200 });
  for (let i = 0; i < steps; i++) {
    const s = derive(b.ledger), f = s.feed, roots = t => [...s.idx.current].filter(([, r]) => r.type === t).map(([k]) => k);
    const date = `2026-12-${10 + upTo(11)}`, amount = 1 + upTo(900000), kg = 1 + upTo(5000), clientId = pick(['c1', 'c2']), who = { clientId, farmId: pick([undefined, ...FARMS[clientId], pick(['f1', 'f2'])]) }, feedTypeId = pick(['t1', 't2']), any = pick(s.live.filter(r => r.type.includes('feed')))?.id;
    const line = pick([...f.lines.keys()]), source = pick([...f.sources.keys()]), saleId = pick(roots('feed_sale')), settlementId = pick(s.settlements)?.id;
    const goods = [...f.lines.values()].filter(l => !l.feedTypeId && l.unit !== 'money'), raw0 = pick(goods)?.id, n0 = 1 + upTo(600), rawQ = f.lines.get(raw0)?.qty ? { qty: n0 } : { kg: n0 }, rawSale = pick([...s.idx.current].filter(([, r]) => r.type === 'feed_sale' && goods.some(l => l.id === r.source)).map(([k]) => k));
    const part = () => { const l = pick([...f.lines.keys()]); return pick([{ line: l }, { line: l, kg: 1 + upTo(2000) }, { line: l, amount: 1 + upTo(5000) }, { line: l, qty: 1 + upTo(4000) }, ...(f.lines.get(l)?.qty ? Array(4).fill({ line: l, qty: 1 + upTo(4000) }) : [])]); };
    const all = feedTrips(s), ride = pick(all.filter(t => t.status === 'pending')) || {};
    const trips = () => Array.from({ length: 1 + upTo(3) }, () => ({ driverId: pick(['d1', 'd2']), freight: pick([undefined, 1 + upTo(90000)]), kg: pick([undefined, kg]) }));
    const [op, input] = pick([
      ['feedBill', { date, supplierId: pick(['v1', 'v2', 'OFFICE']) }],
      ['feedLine', { date, supplierId: pick(['v1', 'v2', 'OFFICE']), name: 'بند', kg, price: pick([amount, amount, undefined]) }],
      ...Array(2).fill(['feedLine', { date, supplierId: pick(['v1', 'OFFICE']), name: 'بند', unit: pick(['kilo', 'piece']), qty: kg, price: pick([amount, amount, undefined]) }]), ['edit', { id: any, qty: kg }], ['edit', { id: any, unit: pick(['kilo', 'piece']) }],
      ['feedLine', { date, billId: pick([...f.bills.keys()]), name: 'خدمة', amount }],
      ['feedLine', { date, supplierId: 'v1', feedTypeId, kg, amount, salePrice: amount }],
      ['feedBatch', { date, feedTypeId, makerId: pick(['v2', undefined]), kg: pick([kg, kg, undefined]), salePrice: amount, parts: [part(), part()], extras: pick([undefined, [{ name: 'نقل', amount }, { name: 'تصنيع', kg, price: amount }]]) }], ['feedBatch', { date, feedTypeId, kg, salePrice: amount, parts: [part()] }],
      ['feedSale', { date, ...who, source, kg, price: pick([undefined, amount]), driverId: pick([undefined, 'd1']) }], ['feedSale', { date, ...who, source, kg: 1 + upTo(500), price: amount }],
      ['feedReturn', { date, saleId, kg: 1 + upTo(300) }], ...Array(4).fill(['feedSale', { date, ...who, source: raw0, ...rawQ, price: amount }]), ['feedReturn', { date, saleId: rawSale, ...(s.idx.current.get(rawSale)?.qty ? { qty: 1 + upTo(300) } : { kg: 1 + upTo(300) }) }], ['feedWaste', { date, line: raw0 }], ['cancel', { id: pick(s.live.filter(r => r.type === 'feed_return'))?.id }], ['feedClear', { date, source }], ['feedWaste', { date, line: pick([...f.lines.keys()]), ...pick([{}, { kg: 1 + upTo(500) }, { qty: 1 + upTo(500) }]) }], ['feedOrder', { date, ...who, feedTypeId, kg }],
      ['feedCollect', { date, ...who, amount }], ['payFeedSupplier', { date, supplierId: 'v1', amount }], ['feedTrip', { date, driverId: 'd1' }], ...Array(3).fill(['feedTrip', { batchId: pick(roots('feed_batch')), driverId: pick(['d1', 'd2']), fare: amount }]), ...Array(3).fill(['edit', { id: pick(s.live.filter(r => r.batchId))?.id, fare: amount }]), ...Array(2).fill(['edit', { id: s.idx.current.get(pick(s.live.filter(r => r.batchId))?.batchId)?.id, date }]),
      ['closeFeedCycle', { date: pick([date, '2026-12-20']), ...who }], ...Array(3).fill(['sale', fishSale({ date, farmId: pick(['f1', 'f9']) })]), ...Array(3).fill(['settle', { farmId: pick(['f1', 'f9']), date: pick([undefined, date]), feedDeduct: pick([undefined, 1 + upTo(9000)]), feedDeductFarm: pick([undefined, 1 + upTo(9000)]) }]), ['feedDeduct', { settlementId, amount: 1 + upTo(90000000) }], ...Array(2).fill(['feedDeduct', { settlementId, farmAccount: pick([undefined, true]), amount: 1 + upTo(9000) }]), ['edit', { id: pick(s.live.filter(r => r.type === 'feed_deduct'))?.id, amount: 1 + upTo(20000) }],
      ['feedSale', { date, ...who, source, kg, price: amount, trips: trips() }], ...Array(4).fill(['confirmFeedTrip', ride]), ['dismissFeedTrip', ride], ...Array(2).fill(['fixFeedTrip', { id: pick(all.filter(t => ['changed', 'removed'].includes(t.status)))?.id }]), ['old', { date, ...who, source, kg, price: amount, driverId: pick(['d1', 'd2']), freight: amount }], ['edit', { id: pick(s.live.filter(r => r.type === 'feed_sale'))?.id, trips: pick([trips(), trips(), []]), note: 'س' }],
      ['edit', { id: any, amount, note: 'س' }], ['edit', { id: any, kg, note: 'س' }], ['edit', { id: any, date, note: 'س' }], ['edit', { id: any, clientId, note: 'س' }], ['edit', { id: any, farmId: pick([null, 'f1', 'f9']), note: 'س' }], ['edit', { id: any, clientId, farmId: who.farmId ?? null, note: 'س' }], ['edit', { id: any, price: amount, note: 'س' }],
      ['cancel', { id: any, note: 'س' }], ['cancel', { id: pick([...f.bills.values()])?.recId }], ['cancel', { id: pick(f.orders)?.recId }], ['cancel', { id: settlementId }], ['undo', { opId: s.idx.lastOp }],
    ]);
    const opts = { acceptPending: true, openCycle: true }, go = () => op === 'old' ? raw(input) : plan(b.ledger, [{ op, input, opts }], b.ctx(), s);
    // توزيعة من إصدار قديم: سواقها على الحركة نفسها
    const raw = r => { const c = b.ctx(), list = [{ id: c.newId(), opId: c.newId(), type: 'feed_sale', createdAt: c.now, ...r }]; appendChecked(b.ledger, list); return list; };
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
    for (const r of recs) if (r.type.startsWith('feed_') && (r.farmAccount || (r.farmId && r.type !== 'feed_deduct'))) done['farm_' + r.type] = (done['farm_' + r.type] || 0) + 1;
    for (const r of recs) if (r.replaces && r.type === 'feed_sale' && (r.farmId || '') !== (s.idx.recs.get(r.replaces).farmId || '')) done.moved = (done.moved || 0) + 1;
    for (const r of recs) { const src = s.idx.current.get(r.source || s.idx.current.get(r.saleId)?.source); if (src?.type === 'feed_line' && !src.feedTypeId) done['raw_' + r.type] = (done['raw_' + r.type] || 0) + 1; }
    for (const r of recs) if (r.batchId) { done.haul = (done.haul || 0) + 1; if (r.replaces) done[op + '_haul'] = (done[op + '_haul'] || 0) + 1; }
    if (op === 'feedBatch' && recs[0].parts.some(p => p.qty)) done.byUnit = (done.byUnit || 0) + 1;
    // خصم أو قفل عمره ما ينزّل علف عميل تحت الصفر، وإلغاء تصفية بيرجّع خصمها للعلف بالظبط
    const after = derive(b.ledger), raised = op === 'edit' && s.idx.recs.get(input.id).type === 'feed_deduct' && recs[0].amount > s.idx.recs.get(input.id).amount;
    if (raised) done.raised = (done.raised || 0) + 1;
    if (op === 'closeFeedCycle' || op === 'feedDeduct' || raised || (op === 'settle' && (input.feedDeduct || input.feedDeductFarm))) for (const r of recs) if (r.type === 'feed_close' || r.type === 'feed_deduct') { const id = r.type === 'feed_close' ? r.farmId || r.clientId : r.farmAccount ? r.farmId : 'c1'; assert.ok((after.feed.accounts.get(id)?.left ?? 0) >= 0, `${op} رقم ${i}`); }
    if (op === 'cancel' && input.id === settlementId) assert.equal((after.feed.clients.get('c1')?.left ?? 0) - (f.clients.get('c1')?.left ?? 0), feedAtSettlement(s, { settlementId }).deducted, `إلغاء تصفية رقم ${i}`);
    try { checkIntegrity(b.ledger); } catch (e) { assert.fail(`${op} رقم ${i}: ${e.message}`); }
  }
  return b.ledger;
}

// حساب تاني: بيلف على الحركات العايشة واحدة واحدة، من غير أي دالة من feed.js
function byHand(s) {
  const cur = [...s.idx.current.values()], of = t => cur.filter(r => r.type === t), money = r => { const price = r.price ?? (r.saleId && s.idx.current.get(r.saleId).price); const u = r.unit || (r.saleId && s.idx.current.get(r.saleId).unit); return price === undefined ? r.amount || 0 : u === 'piece' ? price * r.qty : Math.round(price * (u ? r.qty : r.kg) / 1000); };
  const supplierOf = l => l.billId ? s.idx.current.get(l.billId).supplierId : l.supplierId, sum = a => a.reduce((t, n) => t + n, 0);
  const owed = id => sum(of('feed_line').filter(l => supplierOf(l) === id).map(money)) + sum(of('opening_feed').filter(r => r.supplierId === id).map(r => r.amount)) - sum(of('feed_payment').filter(r => r.supplierId === id).map(r => r.amount));
  const sold = src => sum(of('feed_sale').filter(r => r.source === src).map(r => r.kg - sum(of('feed_return').filter(b => (b.saleId) === (r.root || r.id)).map(b => b.kg)))) + sum(of('feed_clear').filter(r => r.source === src).map(r => r.kg));
  // حساب علف واحد: من أول آخر قفل، كل حركة على الحساب المكتوب عليها
  const account = id => s.live.reduce((t, r) => {
    const own = r.type === 'feed_return' ? s.idx.current.get(r.saleId) : r, on = r.type === 'feed_deduct' ? (r.farmAccount ? r.farmId : r.farmId === 'f2' ? 'c2' : 'c1') : own.farmId || own.clientId;
    if (on !== id) return t;
    if (r.type === 'feed_sale') return t + money(r) + (r.freight || 0) + sum((r.trips || []).map(x => x.freight));
    return r.type === 'feed_close' ? 0 : r.type === 'feed_return' ? t - money(r) : ['feed_collection', 'feed_deduct'].includes(r.type) ? t - r.amount : t;
  }, 0);
  return { account, owed, sold, net: sum(of('feed_sale').map(money)) - sum(of('feed_return').map(money)) - sum(of('feed_line').map(money)) - sum(of('feed_trip').filter(r => r.batchId).map(r => r.fare)), driver: id => sum(of('feed_sale').filter(r => r.driverId === id).map(r => r.freight)) + sum(of('feed_sale_trip').filter(r => r.driverId === id).map(r => r.freight)) + sum(of('feed_trip').filter(r => r.driverId === id).map(r => r.fare)) };
}

test('كل سجل علف مقبول بيرجع بنفس الأرصدة، وبيساوي الحساب التاني', async () => {
  const done = {};
  for (let k = 1; k <= 220; k++) {
    const ledger = randomFeed(k * 6151, 70, done), s = derive(ledger), h = byHand(s), at = `دفتر ${k}`;
    assert.deepEqual(seen(derive(await planImport([], exportBook(await chain('', ledger))))), seen(s), at);
    for (const id of ['v1', 'v2']) { assert.equal(s.feed.suppliers.get(id) || 0, h.owed(id), at); assert.equal(feedSupplier(s, id).closing, h.owed(id), at); }
    assert.equal(feedNet(s).net, h.net, at);
    for (const p of [{}, { from: '2026-12-13', to: '2026-12-17' }]) exportAgrees(ledger, { ...p, today: '2026-12-20' });
    for (const id of ['d1', 'd2']) assert.equal(s.cash.get(id) || 0, h.driver(id), at);
    // ومن الناحية التانية: رصيد السواق = اللي متأكد أو محسوب من رحلاته، ومافيش رحلة تضيع بين الاتنين
    const rides = feedTrips(s);
    for (const t of rides) done[t.status] = (done[t.status] || 0) + 1;
    for (const id of ['d1', 'd2']) assert.equal(rides.filter(t => t.driverId === id && !['pending', 'dismissed'].includes(t.status)).reduce((n, t) => n + (t.was?.freight ?? t.freight), 0) + s.live.filter(r => r.type === 'feed_trip' && r.driverId === id).reduce((n, r) => n + r.fare, 0), s.cash.get(id) || 0, at);
    done.trips = (done.trips || 0) + s.live.filter(r => r.trips?.length > 1).length;
    for (const x of s.feed.sources.values()) assert.equal(x.left, x.made - h.sold(x.id), at);
    // الخامة المباعة: صافي المبيع من كل بند زي ما بيتعد باليد، والفاضل = المشترى − التشغيلات − المبيع − الهالك
    const cur = [...s.idx.current.values()], size = r => r.qty || r.kg;
    for (const l of s.feed.lines.values()) if (!l.feedTypeId && l.unit !== 'money') {
      const sales = cur.filter(r => r.type === 'feed_sale' && r.source === l.id), net = sales.reduce((t, r) => t + size(r) - cur.filter(b => b.type === 'feed_return' && b.saleId === (r.root || r.id)).reduce((n, b) => n + size(b), 0), 0);
      assert.equal(l.sold - l.returned, net, at);
      const parts = cur.filter(r => r.type === 'feed_batch').flatMap(b => b.parts).filter(p => p.line === l.id), given = parts.reduce((t, p) => t + (size(p) || 0), 0), out = cur.filter(r => r.type === 'feed_waste' && r.line === l.id).reduce((t, w) => t + size(w), 0);
      assert.equal(l.left, parts.some(p => !size(p)) ? Math.min(0, size(l) - given - net - out) : size(l) - given - net - out, at);
    }
    // مافيش قرش يضيع: كل بند = اللي دخل التشغيلات + الفاضل منه. والزيادة عن البند بتبان بالسالب
    const goods = [...s.feed.lines.values()].filter(l => !l.feedTypeId), spread = [...s.feed.sources.values()].filter(x => x.kind === 'batch').reduce((t, x) => t + x.cost - x.extraCost, 0);
    if (goods.every(l => l.left >= 0)) assert.equal(spread + feedNet(s).waste + goods.reduce((t, l) => t + l.soldCost, 0) + goods.reduce((t, l) => t + l.leftAmount, 0), goods.reduce((t, l) => t + l.amount, 0), at);
    for (const id of ['c1', 'c2']) assert.equal(feedAccounts(s, id).reduce((t, a) => t + a.left, 0), s.feed.clients.get(id)?.left || 0, at);
    for (const id of ['c1', 'f1', 'f9', 'c2', 'f2']) {
      const c = feedClient(s, id), a = s.feed.accounts.get(id);
      assert.equal(c.left, a?.left || 0, at);
      assert.equal(c.left, h.account(id), at);
      if (a) assert.deepEqual([a.clientId, a.farmId], [['c1', 'f1', 'f9'].includes(id) ? 'c1' : 'c2', id[0] === 'f' ? id : null], at);
      assert.equal(c.totals.total - c.totals.deducted - c.totals.paid, c.cycles.reduce((t, y) => t + y.left, 0), at);
      if (id[0] === 'f') assert.deepEqual(feedAtSettlement(s, { farmId: id }).accounts.map(x => x.total), [c.left, h.account(id === 'f2' ? 'c2' : 'c1')], at);
    }
    // جزءين من المدة = المدة كلها
    const a = feedNet(s, { to: '2026-12-14' }), z = feedNet(s, { from: '2026-12-15' });
    assert.equal(a.net + z.net, feedNet(s).net, at);
    feedAlerts(s);
    bookAgrees(s); // صفحات الدفتر اليومي
  }
  for (const op of ['feedBill', 'feedLine', 'feedBatch', 'feedSale', 'feedReturn', 'feedClear', 'feedWaste', 'feedOrder', 'feedCollect', 'payFeedSupplier', 'feedTrip', 'haul', 'edit_haul', 'closeFeedCycle', 'feedDeduct', 'settle', 'edit', 'cancel', 'undo', 'closed', 'raised', 'byUnit', 'trips', 'confirmFeedTrip', 'dismissFeedTrip', 'fixFeedTrip', 'old', 'counted', 'changed', 'removed', 'raw_feed_sale', 'raw_feed_return', 'farm_feed_sale', 'farm_feed_order', 'farm_feed_collection', 'farm_feed_close', 'farm_feed_deduct', 'moved']) assert.ok(done[op] > 5, `${op}: ${done[op]}`);
});
