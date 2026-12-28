// كل مزرعة ليها حساب علف لوحدها، والعميل ليه حسابه الشخصي. القديم كله على الشخصي.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP, sale as fishSale } from './helpers.js';
import { feedBook, T } from './feed-helpers.js';
import { feedAccounts, feedClient, feedAtSettlement } from '../src/feed.js';
import { feedPage } from '../src/feed-book.js';
import { settleSuggestion } from '../src/settle.js';
import { preview } from '../src/preview.js';
import { feedCollect } from '../src/ops.js';

const code = c => e => e.code === c;
function two() {
  const b = feedBook('2026-12-28'), l = b.do('feedLine', { supplierId: 'v1', feedTypeId: 't1', kg: T(200), price: EGP(900), salePrice: EGP(1000), date: '2026-12-01' });
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  b.take = (tons, date, farmId, o = {}) => b.do('feedSale', { clientId: 'c1', farmId, source: l.id, kg: T(tons), date, ...o });
  b.lefts = () => Object.fromEntries(feedAccounts(b.s, 'c1').map(a => [a.id, a.left / 100]));
  b.fish = (date, o = {}, farmId = 'f1') => { b.do('sale', fishSale({ date, farmId })); return b.do('settle', { farmId, date, ...o }); };
  return b;
}

test('توزيع على مزرعة وعلى الشخصي: كل حساب لوحده، والعميل مجموعهم', () => {
  const b = two(), d = b.take(10, '2026-12-02', 'f1', { driverId: 'd1' });
  b.take(5, '2026-12-03', 'f9'); b.take(2, '2026-12-04');
  assert.deepEqual(b.lefts(), { c1: 2000, f1: 10500, f9: 5000 });
  assert.equal(b.left(), EGP(17500));
  b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-05' }); // المرتجع بيرجع لحساب توزيعته
  b.do('feedCollect', { clientId: 'c1', farmId: 'f9', amount: EGP(3000), date: '2026-12-06' });
  assert.deepEqual(b.lefts(), { c1: 2000, f1: 9500, f9: 2000 });
  assert.deepEqual(feedClient(b.s, 'f1').rows.map(r => r.type), ['feed_sale', 'feed_return']);
  assert.deepEqual(feedClient(b.s, 'c1').rows.length, 1);
  assert.deepEqual(feedAccounts(b.s, 'c2'), [{ id: 'c2', farmId: null, left: 0, used: false }, { id: 'f2', farmId: 'f2', left: 0, used: false }]);
  assert.deepEqual([feedPage(b.s, '2026-12-02').out[0].farmId, feedPage(b.s, '2026-12-05').out[0].farmId, feedPage(b.s, '2026-12-04').out[0].farmId], ['f1', 'f1', undefined]);
});

test('المزرعة لازم تبقى بتاعة العميل، في كل العمليات', () => {
  const b = two();
  assert.throws(() => b.take(1, '2026-12-02', 'f2'), code('PARTY'));
  assert.throws(() => b.do('feedCollect', { clientId: 'c1', farmId: 'f2', amount: 5 }), code('PARTY'));
  assert.throws(() => b.do('feedOrder', { clientId: 'c1', farmId: 'f2', feedTypeId: 't1', kg: 5 }), code('PARTY'));
  const d = b.take(1, '2026-12-02', 'f1');
  assert.throws(() => b.do('closeFeedCycle', { clientId: 'c2', farmId: 'f1', amount: EGP(1000) }), code('PARTY'));
  assert.throws(() => b.do('edit', { id: d.id, clientId: 'c2' }), code('PARTY')); // العميل اتغيّر والمزرعة القديمة لسه مكتوبة
  b.do('edit', { id: d.id, clientId: 'c2', farmId: null });
  assert.deepEqual([b.left('c1'), b.left('c2')], [0, EGP(1000)]);
});

test('نقل توزيعة من الشخصي لمزرعة بالتعديل، بمرتجعها ورحلتها', () => {
  const b = two(), d = b.take(10, '2026-12-02', undefined, { driverId: 'd1' });
  b.do('confirmFeedTrip', { saleId: d.id, driverId: 'd1' });
  b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-05' });
  const paid = b.cash('d1');
  const m = b.do('edit', { id: d.id, farmId: 'f1' });
  assert.deepEqual([b.lefts(), b.cash('d1')], [{ c1: 0, f1: 9500, f9: 0 }, paid]);
  b.do('edit', { id: m.id, farmId: null });
  assert.deepEqual(b.lefts(), { c1: 9500, f1: 0, f9: 0 });
});

test('قفل حساب مزرعة بيصفّرها هي بس، ومافيش حركة تتنقل لحساب مقفول ولا منه', () => {
  const b = two(), a = b.take(10, '2026-12-02', 'f1'), p = b.take(2, '2026-12-03');
  const c = b.do('closeFeedCycle', { clientId: 'c1', farmId: 'f1', date: '2026-12-10', amount: EGP(10000) });
  assert.deepEqual(b.lefts(), { c1: 2000, f1: 0, f9: 0 });
  b.take(1, '2026-12-05'); // الشخصي لسه مفتوح
  assert.throws(() => b.take(1, '2026-12-05', 'f1'), e => e.code === 'FEED_CLOSED' && e.farmId === 'f1');
  assert.throws(() => b.do('edit', { id: p.id, farmId: 'f1' }), code('FEED_CLOSED'));
  assert.throws(() => b.do('edit', { id: a.id, farmId: null }), code('FEED_CLOSED'));
  assert.throws(() => b.do('edit', { id: a.id, kg: T(9) }), e => e.code === 'CONFIRM' && e.closedDelta === -EGP(1000) && e.farmId === 'f1');
  b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-11', amount: EGP(3000) });
  b.do('cancel', { id: c.id }); // آخر قفل في حسابها، حتى لو الشخصي اتقفل بعده
  assert.deepEqual(b.lefts(), { c1: 0, f1: 10000, f9: 0 });
});

test('الطلب على حساب: توزيعة على حساب تاني مابتقفلوش', () => {
  const b = two(), o = b.do('feedOrder', { clientId: 'c1', farmId: 'f1', feedTypeId: 't1', kg: T(5), date: '2026-12-01' });
  b.take(5, '2026-12-02'); b.take(5, '2026-12-02', 'f9');
  assert.deepEqual(b.s.feed.orders.map(x => [x.farmId, x.left]), [['f1', T(5)]]);
  b.take(3, '2026-12-03', 'f1');
  assert.equal(b.s.feed.orders[0].left, T(2));
  const kept = b.do('cancel', { id: o.id });
  assert.deepEqual([b.s.feed.orders.length, kept.farmId, kept.kg], [0, 'f1', T(3)]);
});

test('التصفية: حساب المزرعة وحساب العميل، وخصم من كل واحد لوحده', () => {
  const b = two(); b.take(10, '2026-12-02', 'f1'); b.take(4, '2026-12-02'); b.take(7, '2026-12-02', 'f9');
  const g = settleSuggestion(b.do('sale', fishSale({ date: '2026-12-09', farmId: 'f1' })) && b.s, { farmId: 'f1', date: '2026-12-10' }).feed;
  assert.deepEqual([g.total, g.accounts.map(a => [a.farmId, a.total])], [EGP(14000), [['f1', EGP(10000)], [null, EGP(4000)]]]);
  assert.throws(() => b.do('settle', { farmId: 'f1', date: '2026-12-10', feedDeduct: EGP(4001) }), e => e.code === 'DEDUCT' && e.max === EGP(4000));
  assert.throws(() => b.do('settle', { farmId: 'f1', date: '2026-12-10', feedDeductFarm: EGP(10001) }), e => e.code === 'DEDUCT' && e.max === EGP(10000));
  const recs = b.do('settle', { farmId: 'f1', date: '2026-12-10', feedDeduct: EGP(1000), feedDeductFarm: EGP(6000) }), st = b.s.settlements[0];
  assert.ok(recs);
  assert.deepEqual(b.lefts(), { c1: 3000, f1: 4000, f9: 7000 });
  assert.equal(b.cash('f1'), EGP(95850 - 7000));
  const paper = () => { const f = feedAtSettlement(b.s, { settlementId: st.id }); return [f.previous, f.fresh, f.deducted, f.left, ...f.accounts.flatMap(a => [a.deducted, a.left])].map(v => v / 100); };
  assert.deepEqual(paper(), [0, 14000, 7000, 7000, 6000, 4000, 1000, 3000]);
  const cuts = b.s.live.filter(r => r.type === 'feed_deduct');
  assert.throws(() => b.do('feedDeduct', { settlementId: st.id, amount: 1, farmAccount: true }), code('DEDUCT'));
  assert.throws(() => b.do('edit', { id: cuts.find(r => r.farmAccount).id, farmAccount: null }), code('DEDUCT'));
  b.do('edit', { id: cuts.find(r => r.farmAccount).id, amount: EGP(2000) });
  assert.deepEqual(b.lefts(), { c1: 3000, f1: 8000, f9: 7000 });
  // تصفية المزرعة التانية بتفصل «الجديد» في الشخصي، ومابتلمسش حساب الأولى
  b.do('openCycle', { farmId: 'f9', date: '2026-12-01' }); b.fish('2026-12-12', {}, 'f9'); b.take(1, '2026-12-13'); b.take(1, '2026-12-13', 'f1');
  assert.deepEqual(feedAtSettlement(b.s, { farmId: 'f1', date: '2026-12-28' }).accounts.map(a => [a.previous / 100, a.fresh / 100]), [[8000, 1000], [3000, 1000]]);
  b.do('cancel', { id: st.id }); // بيرجّع الخصمين كل واحد لحسابه
  assert.deepEqual(b.lefts(), { c1: 5000, f1: 11000, f9: 7000 });
});

test('مزرعة عليها علف أو طلب ماتتحذفش، والمعاينة بتعرض الحساب والعميل', () => {
  const b = two(), d = b.take(1, '2026-12-02', 'f9');
  assert.throws(() => b.do('removeEntity', { entityId: 'f9' }), /علف/);
  assert.throws(() => b.do('removeEntity', { entityId: 'c1' }), /علف/);
  // حساب بالزيادة وحساب بالناقص مجموعهم صفر: لسه مايتحذفش
  b.do('feedCollect', { clientId: 'c1', amount: EGP(1000), date: '2026-12-03' });
  assert.equal(b.left(), 0);
  assert.throws(() => b.do('removeEntity', { entityId: 'c1' }), /علف/);
  const p = preview(b.ledger, feedCollect(b.s, { clientId: 'c1', farmId: 'f9', amount: EGP(1000), date: '2026-12-03' }, b.ctx()));
  assert.deepEqual([p.feed.accounts, p.feed.clients, p.similar], [[{ id: 'f9', before: EGP(1000), after: 0 }], [{ id: 'c1', before: 0, after: -EGP(1000) }], []]);
  b.do('cancel', { id: d.id });
  b.do('feedOrder', { clientId: 'c1', farmId: 'f9', feedTypeId: 't1', kg: 5 });
  assert.throws(() => b.do('removeEntity', { entityId: 'f9' }), /طلب/);
});

test('تصحيح سعر خامة بالكيلو جوه دورة مقفولة وعليها مرتجع: الفرق بوحدة الخامة', () => {
  const b = two(), l = b.do('feedLine', { supplierId: 'v1', name: 'إضافات', unit: 'kilo', qty: 100000, price: EGP(10), date: '2026-12-01' });
  const d = b.do('feedSale', { clientId: 'c1', farmId: 'f1', source: l.id, qty: 50000, price: EGP(20), date: '2026-12-02' });
  b.do('feedReturn', { saleId: d.id, qty: 10000, date: '2026-12-03' });
  b.do('closeFeedCycle', { clientId: 'c1', farmId: 'f1', date: '2026-12-04', amount: EGP(800) });
  assert.throws(() => b.do('edit', { id: d.id, price: EGP(21) }), e => e.code === 'CONFIRM' && e.closedDelta === EGP(40));
});
