import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP, bare, sale as fishSale } from './helpers.js';
import { example, feedBook, T } from './feed-helpers.js';
import { feedNet, feedClient, feedAtSettlement, feedAlerts, feedSupplies, feedTrips } from '../src/feed.js';
import { settleSuggestion } from '../src/settle.js';
import { weekStatement, partiesReport, months } from '../src/report.js';
import { deliveryChanges } from '../src/papers.js';
import { preview } from '../src/preview.js';
import { feedSale } from '../src/ops.js';
import { appendChecked, checkIntegrity } from '../src/rules.js';
import { plan } from '../src/run.js';

const code = c => e => e.code === c;
// علف جاهز سعره ألف للطن، عشان الأرقام تتقري: ٤٠٫٥ طن = ٤٠٬٥٠٠
function simple() {
  const b = feedBook('2026-12-28'), l = b.do('feedLine', { supplierId: 'v1', feedTypeId: 't1', kg: T(200), price: EGP(900), salePrice: EGP(1000), date: '2026-12-01' });
  b.take = (tons, date, o = {}) => b.do('feedSale', { clientId: 'c1', source: l.id, kg: T(tons), date, ...o });
  b.fish = (date, o = {}, farmId = 'f1') => { b.do('sale', fishSale({ date, farmId })); return b.do('settle', { farmId, date, ...o }); };
  b.show = (farmId = 'f1', date = '2026-12-28') => { const { previous, fresh, total } = feedAtSettlement(b.s, { farmId, date }); return [previous / 100, fresh / 100, total / 100]; };
  return b;
}

test('مثال المواصفة: ٤٠٬٥٠٠ اتخصم ٣٠٬٠٠٠ وبعدها ٢٠٬٠٠٠', () => {
  const b = simple(); b.take(40.5, '2026-12-02');
  assert.deepEqual(b.show(), [0, 40500, 40500]);
  const st = b.fish('2026-12-10', { feedDeduct: EGP(30000) });
  assert.equal(b.cash('f1'), EGP(100000 - 4150 - 30000)); // ٤ على ٩٦ من ١٠٠ ألف = ٤١٦٧، لأقرب ٥٠
  b.take(20, '2026-12-12');
  assert.deepEqual(b.show(), [10500, 20000, 30500]);
  assert.deepEqual([b.left(), b.commission()], [EGP(30500), EGP(4150)]);
  assert.equal(b.s.settlements[0].net, EGP(95850));
  const paper = feedAtSettlement(b.s, { settlementId: st.id });
  assert.deepEqual([paper.previous, paper.fresh, paper.total, paper.deducted, paper.left], [0, EGP(40500), EGP(40500), EGP(30000), EGP(10500)]);
});

test('تصفية من غير خصم: بيفضل متفكّر، وتصفية أي مزرعة للعميل بتفصل', () => {
  const b = simple(); b.take(40.5, '2026-12-02');
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  b.do('openCycle', { farmId: 'f9', date: '2026-12-01' });
  b.fish('2026-12-10', {}, 'f9'); b.take(20, '2026-12-12');
  assert.deepEqual(b.show(), [40500, 20000, 60500]);
  assert.deepEqual(settleSuggestion(b.s, { farmId: 'f1', date: '2026-12-28' }).feed, { previous: EGP(40500), fresh: EGP(20000), total: EGP(60500), accounts: [{ farmId: 'f1', previous: 0, fresh: 0, total: 0, deducted: 0, left: 0 }, { farmId: null, previous: EGP(40500), fresh: EGP(20000), total: EGP(60500), deducted: 0, left: EGP(60500) }] });
  assert.deepEqual(b.show('f2'), [0, 0, 0]);
});

test('الدورة اتقفلت قبل الجديد: صفر + ٢٠٬٠٠٠، والحركات كلها موجودة', () => {
  const b = simple(); b.take(40.5, '2026-12-02'); b.fish('2026-12-10');
  assert.throws(() => b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-11' }), e => e.code === 'CONFIRM' && e.amount === EGP(40500));
  b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-11', amount: EGP(40500) });
  assert.equal(b.left(), 0);
  b.take(20, '2026-12-12');
  assert.deepEqual(b.show(), [0, 20000, 20000]);
  const c = feedClient(b.s, 'c1');
  assert.deepEqual(c.cycles.map(x => [x.end, x.total, x.left]), [['2026-12-11', EGP(40500), EGP(40500)], [null, EGP(20000), EGP(20000)]]);
  assert.deepEqual([c.totals.kg, c.totals.total, c.left], [T(60.5), EGP(60500), EGP(20000)]);
});

test('اللي في المقفول: مافيش جديد فيه، والتعديل بسؤال وسبب، والرصيد الجديد مابيتأثرش', () => {
  const b = simple(), d = b.take(10, '2026-12-02');
  const c = b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-11', amount: EGP(10000) });
  assert.throws(() => b.take(1, '2026-12-05'), code('FEED_CLOSED'));
  assert.throws(() => b.do('feedCollect', { clientId: 'c1', amount: 5, date: '2026-12-10' }), code('FEED_CLOSED'));
  const n = b.take(2, '2026-12-11'); // نفس يوم القفل وبعده في التسجيل
  assert.equal(b.left(), EGP(2000));
  assert.throws(() => b.do('edit', { id: d.id, kg: T(9) }), e => e.code === 'CONFIRM' && e.closedDelta === -EGP(1000) && e.clientId === 'c1');
  assert.throws(() => b.do('edit', { id: d.id, kg: T(9) }, { acceptClosed: -EGP(1000) }), code('NOTE'));
  const fixed = b.do('edit', { id: d.id, kg: T(9), note: 'ميزان غلط' }, { acceptClosed: -EGP(1000) });
  assert.equal(b.left(), EGP(2000));
  const cyc = feedClient(b.s, 'c1').cycles[0];
  assert.deepEqual([cyc.closedOn, cyc.left], [EGP(10000), EGP(9000)]); // اتقفلت على كام، ودلوقتي كام
  assert.throws(() => b.do('edit', { id: fixed.id, date: '2026-12-12' }), code('FEED_CLOSED'));
  assert.throws(() => b.do('edit', { id: fixed.id, clientId: 'c2' }), code('FEED_CLOSED'));
  assert.throws(() => b.do('edit', { id: n.id, date: '2026-12-10' }), code('FEED_CLOSED'));
  b.do('edit', { id: fixed.id, note: 'بيان بس' });
  assert.throws(() => b.do('cancel', { id: feedClient(b.s, 'c1').rows[0].id }), code('CONFIRM'));
  // مرتجع من بيعة قديمة بينزل في الدورة الجديدة
  b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-13' });
  assert.equal(b.left(), EGP(1000));
  b.do('cancel', { id: c.id });
  assert.equal(b.left(), EGP(10000));
});

test('قفل الدورة: فاضية بتترفض، وآخر قفل بس اللي يتلغي', () => {
  const b = simple();
  assert.throws(() => b.do('closeFeedCycle', { clientId: 'c1', amount: 0 }), code('EMPTY'));
  b.take(1, '2026-12-02');
  const a = b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-05', amount: EGP(1000) });
  b.take(1, '2026-12-06');
  assert.throws(() => b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-04', amount: 0 }), code('FEED_CLOSED'));
  b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-07', amount: EGP(1000) });
  assert.throws(() => b.do('cancel', { id: a.id }), code('FEED_CLOSED'));
});

test('الخصم: مايزيدش عن الباقي، ومرة لكل تصفية، وبيتعدّل، وإلغاء التصفية بيلغيه', () => {
  const b = simple(); b.take(10, '2026-12-02');
  assert.throws(() => b.fish('2026-12-10', { feedDeduct: EGP(10001) }), code('DEDUCT'));
  const st = b.do('settle', { farmId: 'f1', date: '2026-12-10' });
  const d = b.do('feedDeduct', { settlementId: st.id, amount: EGP(4000) });
  assert.equal(d.date, '2026-12-10');
  assert.throws(() => b.do('feedDeduct', { settlementId: st.id, amount: 1 }), code('DEDUCT'));
  assert.throws(() => b.do('edit', { id: d.id, amount: EGP(10001) }), code('DEDUCT'));
  b.do('edit', { id: d.id, amount: EGP(5000) });
  assert.deepEqual([b.left(), b.cash('f1')], [EGP(5000), EGP(90850)]);
  assert.equal(b.s.settlements[0].pending, null);
  b.do('cancel', { id: st.id });
  assert.deepEqual([b.left(), b.cash('f1')], [EGP(10000), EGP(100000)]);
  assert.equal(feedClient(b.s, 'c1').rows.length, 1);
});

test('حساب العميل: «أخد» بالكمية والفلوس، والخصم والدفع سطور للعلم مابتغيّرهوش', () => {
  const b = simple(), d = b.take(10, '2026-12-02', { driverId: 'd1' });
  b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-03' });
  b.fish('2026-12-10', { feedDeduct: EGP(2000) });
  b.do('feedCollect', { clientId: 'c1', amount: EGP(500), date: '2026-12-11' });
  const c = feedClient(b.s, 'c1');
  assert.deepEqual(c.rows.map(r => [r.type, r.kg ?? null, r.total, r.taken]), [
    ['feed_sale', T(10), EGP(10500), EGP(10500)], ['feed_return', T(1), -EGP(1000), EGP(9500)],
    ['feed_deduct', null, 0, EGP(9500)], ['feed_collection', null, 0, EGP(9500)]]);
  assert.deepEqual([c.rows[2].info, c.rows[2].settlementId, c.rows[3].info], [EGP(2000), b.s.settlements[0].id, EGP(500)]);
  assert.deepEqual(c.totals, { kg: T(9), materials: 0, materialGrams: 0, amount: EGP(9000), freight: EGP(500), returnedKg: T(1), returned: EGP(1000), total: EGP(9500), deducted: EGP(2000), paid: EGP(500) });
  assert.equal(c.left, EGP(7000));
  assert.equal(feedClient(b.s, 'c1', { from: '2026-12-03', to: '2026-12-09' }).rows.length, 1);
  assert.deepEqual([c.rows[0].feedTypeId, c.rows[0].price, c.rows[1].saleId], ['t1', EGP(1000), d.id]);
});

test('عميل عليه علف أو طلب مايتحذفش، ونوع لسه منه مايتحذفش', () => {
  const b = simple(), d = b.take(1, '2026-12-02');
  assert.throws(() => b.do('removeEntity', { entityId: 'c1' }), /علف/);
  assert.throws(() => b.do('removeEntity', { entityId: 't1' }), code('BALANCE'));
  b.do('cancel', { id: d.id });
  const o = b.do('feedOrder', { clientId: 'c1', feedTypeId: 't2', kg: 5 });
  assert.throws(() => b.do('removeEntity', { entityId: 'c1' }), /طلب/);
  assert.throws(() => b.do('removeEntity', { entityId: 't2' }), code('BALANCE'));
  b.do('cancel', { id: o.id });
  b.do('removeEntity', { entityId: 't2' });
  assert.throws(() => b.do('feedOrder', { clientId: 'c1', feedTypeId: 't2', kg: 5 }), code('PARTY'));
});

test('كشف السواق: نقل العلف ورحلة المكونات أجرة، مش «غير كده»', () => {
  const b = simple(); const d = b.take(1, '2026-12-26', { driverId: 'd1' }); b.do('confirmFeedTrip', { saleId: d.id, driverId: 'd1' }); b.do('feedTrip', { driverId: 'd1', date: '2026-12-27' });
  const w = weekStatement(b.s, 'd1', '2026-12-28');
  assert.deepEqual([w.count, w.earned, w.other, w.closing], [2, EGP(1000), 0, EGP(1000)]);
  assert.deepEqual(w.rows.map(r => [r.type, r.clientId, r.kg]), [['feed_sale_trip', 'c1', T(1)], ['feed_trip', undefined, undefined]]);
  assert.equal(partiesReport(b.s, 'driver', {}).totals.other, 0);
});

test('التنبيهات: زيادة عن ٢٪، وبند من غير سعر، ورحلة المكونات من غير بند مابتنبّهش (كلام المالك)', () => {
  const { b, corn, batch, sell } = example(), kinds = () => { const a = feedAlerts(b.s); return [...a.know.items, ...a.confirm.items].map(x => x.kind); };
  sell({ kg: 10200, driverId: undefined });
  assert.deepEqual(kinds(), []); // ٢٪ بالظبط عادي
  const more = sell({ kg: 1, driverId: undefined });
  assert.deepEqual(bare(feedAlerts(b.s).know.items), [{ kind: 'feed_over', id: batch.id, over: 201, overPct: 2.01 }]);
  b.do('setSettings', { feedOverPct: 5 });
  assert.deepEqual(kinds(), []);
  b.do('cancel', { id: more.id });
  b.do('feedTrip', { driverId: 'd1', date: '2026-12-09' });
  assert.deepEqual(kinds(), []);
  b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: 5 });
  assert.deepEqual(kinds(), ['feed_unpriced']);
  b.do('edit', { id: corn.id, kg: T(6) }); // التشغيلة واخدة ٧ طن
  assert.deepEqual([kinds(), b.line(corn.id).left, b.line(corn.id).leftAmount], [['feed_line_over', 'feed_unpriced'], -1000, 0]);
});

test('سجل التوريد: بالمورد والتاريخ والكلمة، الأحدث الأول', () => {
  const { b, soy, fee } = example();
  assert.deepEqual(feedSupplies(b.s).map(l => l.name), ['أجرة تصنيع', 'شكاير', 'صويا', 'دُرة']);
  assert.deepEqual(feedSupplies(b.s, { supplierId: 'v2' }).map(l => l.id), [fee.id]);
  assert.deepEqual(feedSupplies(b.s, { text: 'صوي' }).map(l => l.id), [soy.id]);
  assert.equal(feedSupplies(b.s, { from: '2026-12-11' }).length, 1);
  assert.deepEqual(feedSupplies(b.s, { free: true }).map(l => l.name), ['دُرة']); // لسه فاضل منه للتشغيلات
});

test('المعاينة بتعرض أثر العلف، وورقة تسليم السمك مابيدخلهاش علف', () => {
  const { b, batch, sell } = example();
  const recs = feedSale(b.s, { clientId: 'c1', source: batch.id, kg: 1000, driverId: 'd1' }, b.ctx());
  const p = preview(b.ledger, recs);
  assert.deepEqual(p.feed, { accounts: [{ id: 'c1', before: 0, after: EGP(16000) }], clients: [{ id: 'c1', before: 0, after: EGP(16000) }], suppliers: [], sources: [{ id: batch.id, before: T(10), after: T(9) }], materials: [] });
  assert.deepEqual(p.cash, []); // أجرة السواق بتستنى تأكيده
  b.do('deliver', { date: '2026-12-13' });
  const d = sell();
  assert.equal(deliveryChanges(b.ledger, b.s.deliveries.get('2026-12-13')[0]).same, true);
  assert.deepEqual(preview(b.ledger, feedSale(b.s, { clientId: 'c1', source: batch.id, kg: 2500, date: '2026-12-13' }, b.ctx())).similar, [d.id]);
});

test('فترة مقفولة، وتراجع، وحفظة فيها كذا مصدر بنقلة واحدة', () => {
  const { b, batch } = example();
  const ready = b.do('feedLine', { supplierId: 'v1', feedTypeId: 't1', kg: T(5), price: EGP(15000), salePrice: EGP(16000) });
  const steps = [{ op: 'feedSale', input: { clientId: 'c1', source: batch.id, kg: T(1), driverId: 'd1' } }, { op: 'feedSale', input: { clientId: 'c1', source: ready.id, kg: T(2) } }];
  b.ledger = appendChecked(b.ledger, plan(b.ledger, steps, b.ctx()));
  assert.deepEqual([b.left(), feedTrips(b.s).map(t => t.driverId)], [EGP(15500 + 32000 + 500), ['d1']]);
  b.do('undo', { opId: b.s.idx.lastOp });
  assert.deepEqual([b.left(), feedTrips(b.s).length, b.source(batch.id).left], [0, 0, T(10)]);
  b.do('lockPeriod', { until: '2026-12-15' });
  assert.throws(() => b.do('feedLine', { supplierId: 'v1', name: 'س', amount: 5, date: '2026-12-15' }), code('LOCKED'));
});

test('تصفية فيها خصم علف واتعدّلت بيعتها: التأكيد بيحسب الخصم من اللي اتاخد', () => {
  const b = simple(); b.take(10, '2026-12-02');
  const st = b.fish('2026-12-10', { feedDeduct: EGP(10000) }), s = b.s.live.find(r => r.type === 'sale');
  b.do('payFarm', { farmId: 'f1', amount: b.cash('f1'), date: '2026-12-11' });
  let d; try { b.do('edit', { id: s.id, amount: EGP(98000) }); } catch (e) { d = e.netDelta; }
  b.do('edit', { id: s.id, amount: EGP(98000) }, { acceptNetDelta: d });
  assert.equal(b.cash('f1'), d);
  assert.throws(() => b.do('reconfirm', { id: st.id }), e => e.code === 'CONFIRM' && e.close === d); // كله كان اتسلّم، فالفرق كله بره
  assert.equal(b.left(), 0);
});

test('الخصم على تصفية قديمة: الحد هو الباقي وقتها، وتصفية عميل تاني مابتفصلش', () => {
  const b = simple(); b.take(10, '2026-12-02');
  b.fish('2026-12-05', {}, 'f2');
  assert.deepEqual(b.show(), [0, 10000, 10000]);
  const st = b.fish('2026-12-10'); b.take(20, '2026-12-12');
  assert.throws(() => b.do('feedDeduct', { settlementId: st.id, amount: EGP(15000) }), e => e.code === 'DEDUCT' && e.max === EGP(10000));
  const d = b.do('feedDeduct', { settlementId: st.id, amount: EGP(4000) });
  assert.throws(() => b.do('edit', { id: d.id, date: '2026-12-11' }), code('DEDUCT')); // تاريخه تاريخ التصفية
  b.do('cancel', { id: st.id });
  b.do('closeFeedCycle', { clientId: 'c1', amount: EGP(30000) }); // خصم التصفية الملغية مش محسوب
  assert.equal(b.left(), 0);
});

test('الشهور بتاعة السمك مابيدخلهاش علف، والطلب مش حركة، ورابط علف ناقص في نسخة بيترفض', () => {
  const b = simple(); b.do('feedOrder', { clientId: 'c1', feedTypeId: 't1', kg: 5 });
  assert.equal(b.s.live.some(r => r.type === 'feed_order'), false);
  assert.deepEqual(months(b.s), []);
  const l = b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: 5 }), c = b.do('feedBatch', { feedTypeId: 't1', kg: 5, parts: [{ line: l.id }] });
  checkIntegrity(b.ledger);
  assert.throws(() => checkIntegrity(b.ledger.map(r => r.id === c.id ? { ...r, parts: [{ line: 'مافيش' }] } : r)), code('LINK'));
});

test('إلغاء تصفية خصمها جوه دورة علف مقفولة بيترفض، والخصم نفسه مبلغه مايتغيّرش', () => {
  const b = simple(); b.take(40.5, '2026-12-02');
  const st = b.fish('2026-12-10', { feedDeduct: EGP(30000) }), d = b.s.live.find(r => r.type === 'feed_deduct');
  const c = b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-11', amount: EGP(10500) });
  const no = e => e.code === 'FEED_CLOSED' && e.closeId === c.id && /2026-12-11/.test(e.message);
  assert.throws(() => b.do('cancel', { id: st.id }), no);
  assert.throws(() => b.do('cancel', { id: d.id, note: 'س' }), no);
  assert.throws(() => b.do('edit', { id: d.id, amount: 5, note: 'س' }), no);
  b.do('edit', { id: d.id, note: 'بيان' });
  b.do('cancel', { id: c.id });
  b.do('cancel', { id: st.id });
  assert.deepEqual([b.left(), b.cash('f1')], [EGP(40500), EGP(100000)]);
});

test('نفس العلف مايتخصمش مرتين بتصفية تاريخها أقدم', () => {
  const b = simple(); b.take(40, '2026-12-02');
  b.do('setEntity', { entityId: 'f9', kind: 'farm', clientId: 'c1', name: 'مزرعة تانية' });
  b.do('openCycle', { farmId: 'f9', date: '2026-12-01' });
  const late = b.fish('2026-12-10', { feedDeduct: EGP(35000) });
  assert.throws(() => b.fish('2026-12-05', { feedDeduct: EGP(40000) }, 'f9'), e => e.code === 'DEDUCT' && e.max === EGP(5000));
  const early = b.do('settle', { farmId: 'f9', date: '2026-12-05', feedDeduct: EGP(5000) });
  assert.equal(b.left(), 0);
  const d = b.s.live.find(r => r.settlementId === early.id);
  assert.throws(() => b.do('edit', { id: d.id, amount: EGP(5001) }), e => e.code === 'DEDUCT' && e.max === EGP(5000));
  b.take(20, '2026-12-12'); // جديد بعد الخصمين: مابيفتحش مجال للقديم
  assert.throws(() => b.do('edit', { id: d.id, amount: EGP(5001) }), code('DEDUCT'));
  assert.ok(late);
});

test('قفل بتاريخ قبل خصم أو دفع أو مرتجع بيترفض لو هيسيب الجديد بالسالب', () => {
  const later = [b => b.fish('2026-12-10', { feedDeduct: EGP(40000) }), b => b.do('feedCollect', { clientId: 'c1', amount: 5, date: '2026-12-10' }), (b, s) => b.do('feedReturn', { saleId: s.id, kg: 5, date: '2026-12-10' })];
  for (const move of later) {
    const b = simple(), s = b.take(40, '2026-12-02'); move(b, s);
    assert.throws(() => b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-05', amount: EGP(40000) }), e => e.code === 'FEED_LATER' && e.date === '2026-12-10');
    b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-10', amount: b.left() });
    assert.equal(b.left(), 0);
  }
  const b = simple(); b.take(40, '2026-12-02'); b.take(5, '2026-12-08'); b.do('feedCollect', { clientId: 'c1', amount: EGP(5000), date: '2026-12-10' });
  b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-05', amount: EGP(40000) }); // الدفع بعده على علف بعده
  assert.equal(b.left(), 0);
});

test('سعر المرتجع ماشي مع توزيعته لحد ما يتغيّر باليد', () => {
  const { b, sell } = example(), d = sell(), r = b.do('feedReturn', { saleId: d.id, kg: T(1), price: EGP(15500), date: '2026-12-14' });
  const e = b.do('edit', { id: d.id, price: EGP(16000) });
  assert.equal(b.left(), EGP(24500));
  assert.deepEqual([feedClient(b.s, 'c1').rows[1].price, feedNet(b.s).returns, feedNet(b.s).distribution], [EGP(16000), EGP(16000), EGP(24000)]);
  const own = b.do('edit', { id: r.id, price: EGP(15000) });
  b.do('edit', { id: e.id, price: EGP(17000) });
  assert.equal(b.left(), EGP(42500 + 500 - 15000));
  b.do('edit', { id: own.id, price: EGP(17000) }); // رجع لسعر التوزيعة، فبقى ماشي معاها تاني
  b.do('edit', { id: b.s.feed.sources && feedClient(b.s, 'c1').rows[0].id, price: EGP(16000) });
  assert.equal(b.left(), EGP(24500));
});

test('تصحيح سعر توزيعة مقفولة: مرتجعها اللي معاها جوه الفرق، واللي في الجديدة سعره ثابت', () => {
  const b = simple(), d = b.take(10, '2026-12-02'); b.do('feedReturn', { saleId: d.id, kg: T(1), date: '2026-12-03' });
  b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-05', amount: EGP(9000) });
  b.do('feedReturn', { saleId: d.id, kg: T(2), date: '2026-12-08' });
  assert.equal(b.left(), -EGP(2000));
  assert.throws(() => b.do('edit', { id: d.id, price: EGP(1100), note: 'س' }), e => e.closedDelta === EGP(900));
  b.do('edit', { id: d.id, price: EGP(1100), note: 'سعر غلط' }, { acceptClosed: EGP(900) });
  assert.deepEqual([b.left(), feedClient(b.s, 'c1').cycles[0].left], [-EGP(2000), EGP(9900)]);
});

test('مرتجع سعره مكتوب باليد مابيدخلش فرق تصحيح توزيعته المقفولة', () => {
  const b = simple(), d = b.take(10, '2026-12-02'); b.do('feedReturn', { saleId: d.id, kg: T(1), price: EGP(900), date: '2026-12-03' });
  b.do('closeFeedCycle', { clientId: 'c1', date: '2026-12-05', amount: EGP(9100) });
  assert.throws(() => b.do('edit', { id: d.id, price: EGP(1100) }), e => e.closedDelta === EGP(1000));
});
