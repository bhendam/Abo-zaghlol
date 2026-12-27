// تحليلات العلف: كل رقم بيتقارن بحساب تاني من الحركات نفسها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EGP } from './helpers.js';
import { feedBook, T } from './feed-helpers.js';
import { feedNet } from '../src/feed.js';
import { feedStats, feedMonths, feedChanges, feedLastPrices, feedStock } from '../src/feed-months.js';

const RAW = feedNet(feedBook().s).materials !== undefined; // المحرك فيه بيع الخامات زي ما هي
const item = (s, k) => s.items.find(i => i.key === k), type = (s, id) => s.types.find(t => t.feedTypeId === id), sup = (s, id) => s.suppliers.find(x => x.id === id);
const total = (list, f) => list.reduce((t, x) => t + f(x), 0);

const open = b => b.do('edit', { id: b.s.live.find(r => r.type === 'opening_feed' && r.supplierId === 'v1').id, amount: EGP(5000) });
// أكتوبر شرا وبيع، نوفمبر فاضي، ديسمبر شرا كتير وبيع قليل
function season() {
  const b = feedBook();
  open(b);
  const corn = b.do('feedLine', { supplierId: 'v1', name: 'ذرة', kg: T(50), price: EGP(12000), date: '2026-10-05' });
  b.do('feedLine', { supplierId: 'v2', name: 'ذرة', kg: T(1), price: EGP(20000), date: '2026-10-20' });
  b.do('feedLine', { supplierId: 'OFFICE', name: 'نقل مكونات', amount: EGP(1000), date: '2026-10-06' });
  const batch = b.do('feedBatch', { date: '2026-10-08', feedTypeId: 't1', kg: T(10), salePrice: EGP(15000), parts: [{ line: corn.id, kg: T(10) }] });
  const one = b.do('feedSale', { date: '2026-10-10', clientId: 'c1', source: batch.id, kg: T(4), driverId: 'd1' });
  b.do('payFeedSupplier', { supplierId: 'v1', amount: EGP(100000), date: '2026-10-31' });
  b.do('feedReturn', { saleId: one.id, kg: T(1), date: '2026-12-02' });
  b.do('feedSale', { date: '2026-12-03', clientId: 'c2', source: batch.id, kg: T(2), price: EGP(16000) });
  b.do('feedLine', { supplierId: 'v1', name: 'ذرة', kg: T(40), price: EGP(13000), date: '2026-12-04' });
  b.do('feedLine', { supplierId: 'v1', name: 'ذرة', kg: T(5), date: '2026-12-05' });
  return { b, batch, one, corn };
}

test('المتوسط مرجّح بالكمية، والبند من غير سعر بره المتوسط، والنقل والخدمة مش جوه سعر الخامة', () => {
  const { b } = season(), M = feedMonths(b.s, { today: b.today });
  assert.deepEqual(M.map(m => [m.month, m.partial]), [['2026-10', false], ['2026-11', false], ['2026-12', true]]);
  const oct = item(M[0], 'w|ذرة');
  assert.equal(oct.avg, Math.round((50 * 12000 + 20000) * 100 / 51)); // مش 16000 بتاعة متوسط السعرين
  assert.deepEqual([oct.min, oct.max, oct.grams], [EGP(12000), EGP(20000), 51e6]);
  const dec = item(M[2], 'w|ذرة');
  assert.deepEqual([dec.avg, dec.unpriced, dec.grams], [EGP(13000), 1, 45e6]);
  assert.equal(item(M[0], 's|نقل مكونات').avg, null);
});

test('الصافي = التوزيع − التوريد، ونسبته من التوريد، والشهر من غير توريد مالوش نسبة، والمخزن قبله وبعده', () => {
  const { b } = season(), M = feedMonths(b.s, { today: b.today }), [o, n, d] = M;
  assert.equal(o.net.supply, EGP(50 * 12000 + 20000 + 1000));
  assert.equal(o.net.distribution, EGP(60000));
  assert.equal(o.net.pct, Math.round((60000 - 621000) * 1000 / 621000));
  assert.deepEqual([n.net.supply, n.net.pct, n.items.length], [0, null, 0]);
  // العلف بسعر البيع المقترح 15,000 مش بتكلفته 12,000، والخامة بسعر شرائها
  assert.deepEqual(o.stock, { feed: { kg: T(6), value: EGP(6 * 15000), noPrice: 0 }, materials: { kg: T(41), pc: 0, value: EGP(40 * 12000 + 20000) }, making: 0, total: EGP(590000), incomplete: false });
  assert.equal(o.before.total, 0);
  assert.deepEqual(d.before, n.stock);
  assert.deepEqual(n.stock, o.stock);
  assert.equal(d.stock.incomplete, true); // 5 طن من غير سعر
});

test('المرتجع في شهره: بينقص الكمية والمبلغ ومابيلخبطش متوسط البيع ولا تكلفة الطن', () => {
  const { b } = season(), M = feedMonths(b.s, { today: b.today }), t = type(M[2], 't1');
  assert.deepEqual([t.kg, t.soldKg, t.returnedKg, t.amount], [T(1), T(2), T(1), EGP(32000 - 15000)]);
  assert.deepEqual([t.avg, t.cost], [EGP(16000), EGP(12000)]);
  assert.equal(type(M[0], 't1').margin, EGP(4 * 3000));
});

test('المخزن من غير سعر بيع مقترح بتكلفته ومتعلّم، والتشغيلة الناقصة بتكلفتها، والزيادة عن المنتج مش بالسالب', () => {
  const { b, corn } = season();
  b.do('feedBatch', { date: '2026-12-10', feedTypeId: 't2', kg: T(2), parts: [{ line: corn.id, kg: T(2) }] });
  b.do('feedBatch', { date: '2026-12-10', feedTypeId: 't2', parts: [{ line: corn.id, kg: T(1) }] });
  const over = b.do('feedLine', { supplierId: 'v1', feedTypeId: 't2', kg: T(1), price: EGP(9000), salePrice: EGP(10000), date: '2026-12-10' });
  b.do('feedSale', { date: '2026-12-11', clientId: 'c1', source: over.id, kg: T(1.5) });
  const s = feedStock(b.s);
  assert.deepEqual([s.feed.kg, s.feed.noPrice, s.feed.value, s.making], [T(7), T(2), EGP(5 * 15000 + 2 * 12000), EGP(12000)]);
});

test('المدفوع للمورد دفعات بس، ورصيد البداية مش توريد ولا دفع، والمكتب مش مورد', () => {
  const { b } = season(), M = feedMonths(b.s, { today: b.today });
  assert.deepEqual(sup(M[0], 'v1'), { id: 'v1', supplied: EGP(600000), paid: EGP(100000), balance: EGP(505000) });
  assert.deepEqual([sup(M[1], 'v1').supplied, sup(M[1], 'v1').paid, sup(M[1], 'v1').balance], [0, 0, EGP(505000)]);
  assert.equal(sup(M[0], 'OFFICE'), undefined);
  assert.equal(sup(M[2], 'v1').balance, b.owed('v1'));
});

test('التصحيح بعدين بيتحسب في شهر الحركة، والملغي بيخرج', () => {
  const { b, corn } = season();
  b.do('edit', { id: corn.id, price: EGP(12500) });
  let M = feedMonths(b.s, { today: b.today });
  assert.equal(item(M[0], 'w|ذرة').min, EGP(12500));
  assert.equal(type(M[0], 't1').cost, EGP(12500));
  b.do('cancel', { id: [...b.s.feed.lines.values()].find(l => l.supplierId === 'v2').recId });
  M = feedMonths(b.s, { today: b.today });
  assert.equal(item(M[0], 'w|ذرة').grams, 50e6);
});

test('كيلو وطن من نفس الصنف بيتجمعوا بالوزن، والعدد صنف لوحده، وصنف كله بالكيلو سعره للكيلو', () => {
  const b = feedBook(), L = o => b.do('feedLine', { supplierId: 'v1', date: '2026-12-10', ...o });
  L({ name: 'مركز', kg: T(1), price: EGP(40000) }); L({ name: 'مركز', unit: 'kilo', qty: 500000, price: EGP(46) });
  L({ name: 'بريمكس', unit: 'kilo', qty: 25000, price: EGP(120) }); L({ name: 'شكاير', unit: 'piece', qty: 400, price: EGP(9) });
  const s = feedStats(b.s), c = item(s, 'w|مركز'), p = item(s, 'w|بريمكس'), q = item(s, 'p|شكاير');
  assert.deepEqual([c.grams, c.perKilo, c.avg], [15e5, false, EGP(42000)]);
  assert.deepEqual([p.grams, p.perKilo, p.avg], [25000, true, EGP(120)]);
  assert.deepEqual([q.qty, q.grams, q.avg], [400, 0, EGP(9)]);
});

test('اللي اتغيّر: المقارنة بآخر شهر فيه الصنف حتى لو بينهم شهر فاضي، والأثر على كمية الشهر المسعّرة', () => {
  const { b } = season(), M = feedMonths(b.s, { today: b.today }), was = item(M[0], 'w|ذرة').avg, C = feedChanges(M, '2026-12');
  const p = C.find(c => c.kind === 'price');
  assert.deepEqual([p.key, p.since, p.now, p.was], ['w|ذرة', '2026-10', EGP(13000), was]);
  assert.ok(Math.abs(p.effect - (EGP(13000) - was) * 40) <= 100);
  assert.equal(C.find(c => c.kind === 'margin').now, EGP(4000));
  assert.deepEqual(feedChanges(M, '2026-10'), []);
  assert.deepEqual(feedLastPrices(b.s, 'w|ذرة').map(x => [x.id, x.date, x.price]), [['v1', '2026-12-04', EGP(13000)], ['v2', '2026-10-20', EGP(20000)]]);
});

test('دفتر فاضي أو بداية بس', () => {
  const b = feedBook();
  assert.deepEqual(feedMonths(b.s, { today: b.today }), []);
  open(b);
  assert.deepEqual(feedMonths(b.s, { today: b.today }), []);
  assert.equal(feedStats(b.s, { from: '2026-12-01', to: '2026-12-31' }).net.pct, null);
});

test('300 دفتر عشوائي: مجموع الشهور = المدة كلها = حساب من السجل، بالقرش', () => {
  let seed = 7, rawSeen = 0; const R = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648, upTo = n => Math.floor(R() * n), pick = a => a[upTo(a.length)];
  for (let round = 0; round < 300; round++) {
    const b = feedBook('2026-12-28');
    open(b);
    for (let i = 0; i < 40; i++) {
      const s = b.s, f = s.feed, date = `2026-${pick(['09', '10', '12'])}-${String(1 + upTo(28)).padStart(2, '0')}`, kg = 1 + upTo(20000), price = 1 + upTo(3000000), roots = t => [...s.idx.current].filter(([, r]) => r.type === t).map(([k]) => k);
      const any = pick(s.live.filter(r => r.type.startsWith('feed_')))?.id, line = pick([...f.lines.keys()]);
      const [op, input] = pick([
        ['feedLine', { date, supplierId: pick(['v1', 'v2', 'OFFICE']), name: pick(['ذرة', 'صويا']), kg, price: pick([price, price, undefined]) }],
        ['feedLine', { date, supplierId: 'v1', name: 'ذرة', unit: 'kilo', qty: kg * 100, price: 1 + upTo(5000) }], ['feedLine', { date, supplierId: 'v2', name: 'شكاير', unit: 'piece', qty: kg, price: 1 + upTo(900) }],
        ['feedLine', { date, supplierId: pick(['v2', 'OFFICE']), name: 'أجرة', amount: price }], ['feedLine', { date, supplierId: 'v1', feedTypeId: pick(['t1', 't2']), kg, price }],
        ['feedBatch', { date, feedTypeId: pick(['t1', 't2']), kg: pick([kg, kg, undefined]), salePrice: price, parts: [{ line }] }],
        ...Array(3).fill(['feedSale', { date, clientId: pick(['c1', 'c2']), source: pick([...f.sources.keys()]), kg, price, driverId: pick([undefined, 'd1']) }]),
        ['feedSale', { date, clientId: 'c1', source: line, ...(f.lines.get(line)?.qty ? { qty: 1 + upTo(900) } : { kg }), price }],
        ['feedReturn', { date, saleId: pick(roots('feed_sale')), kg: 1 + upTo(3000), price: pick([undefined, price]) }],
        ['payFeedSupplier', { date, supplierId: pick(['v1', 'v2']), amount: price }], ['edit', { id: any, kg }], ['edit', { id: any, date }], ['cancel', { id: any }],
      ]);
      try { b.do(op, input); } catch (e) { if (!e.code) throw e; }
    }
    const s = b.s, M = feedMonths(s, { today: b.today }), A = feedStats(s), N = feedNet(s);
    for (const x of [A, ...M]) {
      const { pct, ...net } = x.net;
      assert.deepEqual(net, feedNet(s, { from: x.from, to: x.to }));
      assert.equal(total(x.items, i => i.amount), net.supply);
      assert.equal(total(x.types, t => t.amount) + total(x.materials, t => t.amount), net.distribution);
      assert.equal(total(x.clients, c => c.materials), total(x.materials, t => t.amount));
      if (net.materials !== undefined) assert.equal(total(x.materials, t => t.amount), net.materials);
      assert.deepEqual([x.stock.feed.kg, x.stock.materials.kg, x.stock.materials.value, x.stock.making], [net.stock.feed.kg, net.stock.materials.kg, net.stock.materials.cost, net.stock.making]);
      assert.equal(total(x.clients, c => c.amount), net.distribution);
      assert.equal(total(x.clients, c => c.freight), net.freight);
      assert.equal(total(x.suppliers, c => c.supplied), net.supply - net.office);
    }
    for (const k of ['supply', 'distribution', 'net', 'freight', 'returns']) assert.equal(total(M, m => m.net[k]), N[k], k);
    for (const i of A.items) for (const k of ['grams', 'qty', 'amount', 'unpriced']) assert.equal(total(M, m => item(m, i.key)?.[k] || 0), i[k]);
    // الدفع من السجل نفسه
    for (const id of ['v1', 'v2']) {
      assert.equal(total(M, m => sup(m, id)?.paid || 0), total(s.live.filter(r => r.type === 'feed_payment' && r.supplierId === id), r => r.amount));
      assert.equal(sup(A, id)?.balance || 0, b.owed(id));
      if (M.length) assert.equal(sup(M.at(-1), id)?.balance || 0, b.owed(id));
    }
    // فرق البيع عن التكلفة = مجموع result بتاع المخزن
    const known = A.types.filter(t => t.margin !== null);
    for (const t of known) assert.equal(t.margin, total([...s.feed.sources.values()].filter(x => x.feedTypeId === t.feedTypeId), x => x.result));
    for (const t of known) assert.equal(total(M, m => type(m, t.feedTypeId)?.margin || 0), t.margin);
    const raw = [...s.feed.lines.values()].filter(l => l.sold && !l.feedTypeId);
    rawSeen += raw.length;
    for (const t of A.materials.filter(t => t.margin !== null)) assert.equal(t.margin, total(raw.filter(l => l.name === t.name && (l.unit === 'piece') === (t.group === 'p')), l => l.revenue - l.soldCost));
    for (let i = 1; i < M.length; i++) assert.equal(M[i].before.total, M[i - 1].stock.total);
  }
  if (RAW) assert.ok(rawSeen > 100, `خامات مباعة: ${rawSeen}`);
});

test('خامة اتباعت من غير تصنيع: صنف لوحده مش مع العلف، ومتوسطها وتكلفتها بوحدتها، والقطعة مش جوه الأطنان', { skip: !RAW }, () => {
  const { b, corn } = season();
  const bags = b.do('feedLine', { supplierId: 'v1', name: 'شكاير', unit: 'piece', qty: 100, price: EGP(9), date: '2026-12-01' });
  b.do('feedSale', { date: '2026-12-06', clientId: 'c1', source: corn.id, kg: T(3), price: EGP(12800) });
  b.do('feedSale', { date: '2026-12-06', clientId: 'c1', source: bags.id, unit: 'piece', qty: 40, price: EGP(11) });
  const s = feedStats(b.s, { from: '2026-12-01', to: '2026-12-31' }), c = s.materials.find(m => m.key === 'w|ذرة'), p = s.materials.find(m => m.key === 'p|شكاير'), who = s.clients.find(c => c.id === 'c1');
  assert.deepEqual([c.size, c.avg, c.cost, c.margin], [3e6, EGP(12800), EGP(12000), EGP(2400)]);
  assert.deepEqual([p.size, p.avg, p.cost, p.margin], [40, EGP(11), EGP(9), EGP(80)]);
  assert.deepEqual([who.kg, who.materials], [-T(1), EGP(3 * 12800 + 440)]);
  assert.equal(s.stock.materials.pc, 60);
});
