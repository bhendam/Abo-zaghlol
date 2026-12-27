// دفتر علف متخيّل: مورد ومصنع ونوعين علف وسواق، ومثال المواصفة خطوة بخطوة.
import assert from 'node:assert/strict';
import { book, EGP } from './helpers.js';
import { feedNet, feedSupplier } from '../src/feed.js';
import { feedBookDays, feedPage } from '../src/feed-book.js';

export const T = tons => Math.round(tons * 1000); // طن لكيلو
export function feedBook(today = '2026-12-20') {
  const b = book(today);
  b.do('setEntity', { entityId: 'v1', kind: 'feed_supplier', name: 'مورد متخيّل', openingCash: 0 });
  b.do('setEntity', { entityId: 'v2', kind: 'feed_supplier', name: 'مصنع متخيّل', maker: true });
  b.do('setEntity', { entityId: 't1', kind: 'feed_type', name: 'علف ٢٥٪' });
  b.do('setEntity', { entityId: 't2', kind: 'feed_type', name: 'علف ٣٠٪' });
  b.do('setEntity', { entityId: 'fr1', kind: 'route', name: 'نقلة قريبة', business: 'feed', fare: EGP(500), isDefault: true });
  b.do('setEntity', { entityId: 'fr2', kind: 'route', name: 'نقلة بعيدة', business: 'feed', fare: EGP(900) });
  b.source = id => b.s.feed.sources.get(id);
  b.line = id => b.s.feed.lines.get(id);
  b.left = (id = 'c1') => b.s.feed.clients.get(id)?.left ?? 0;
  b.owed = id => b.s.feed.suppliers.get(id) ?? 0;
  return b;
}
// مثال المواصفة: دُرة وصويا وشكاير وتصنيع، تشغيلة ١٠ طن
export function example(b = feedBook()) {
  const corn = b.do('feedLine', { supplierId: 'v1', name: 'دُرة', kg: T(20), price: EGP(12000), date: '2026-12-10' });
  const soy = b.do('feedLine', { supplierId: 'v1', name: 'صويا', kg: T(2), price: EGP(25000), date: '2026-12-10' });
  const bags = b.do('feedLine', { supplierId: 'v1', name: 'شكاير', amount: EGP(2000), date: '2026-12-10' });
  const fee = b.do('feedLine', { supplierId: 'v2', name: 'أجرة تصنيع', amount: EGP(4000), date: '2026-12-11' });
  const batch = b.do('feedBatch', { date: '2026-12-12', makerId: 'v2', feedTypeId: 't1', kg: T(10), salePrice: EGP(15500), parts: [{ line: corn.id, kg: T(7) }, { line: soy.id }, { line: bags.id }, { line: fee.id }] });
  const sell = (o = {}) => b.do('feedSale', { date: '2026-12-13', clientId: 'c1', source: batch.id, kg: T(2.5), driverId: 'd1', ...o });
  return { b, corn, soy, bags, fee, batch, sell };
}

// كل يوم = الصافي بتاعه، ومجموع الأيام = صافي المدة، والمخزن = مخزن الصافي لحد اليوم ده
export function bookAgrees(s) {
  const days = feedBookDays(s), sum = { distribution: 0, supply: 0, freight: 0 };
  let paid = 0;
  for (const { date, feedKg } of days) {
    const p = feedPage(s, date), n = feedNet(s, { from: date, to: date });
    for (const k of ['sales', 'returns', 'distribution', 'supply', 'office', 'freight']) assert.equal(p.totals[k], n[k], `${date} ${k}`);
    assert.equal(p.left.types.reduce((t, x) => t + x.left, 0), n.stock.feed.kg, `${date} المخزن`);
    assert.equal(p.totals.feedKg, feedKg);
    paid += p.totals.paid;
    assert.equal(p.totals.materialSales, n.materials, `${date} الخامات المباعة`);
    const grams = p.left.materials.reduce((t, m) => t + (m.unit === 'kg' ? m.left * 1000 : m.unit === 'kilo' ? m.left : 0), 0);
    assert.equal(Math.round(grams / 1000), n.stock.materials.kg, `${date} الخامات الباقية`);
    for (const k in sum) sum[k] += p.totals[k];
  }
  const all = feedNet(s);
  assert.equal(paid, [...s.feed.suppliers.keys()].reduce((t, id) => t + feedSupplier(s, id).paid, 0), 'المدفوع للموردين');
  for (const k in sum) assert.equal(sum[k], all[k], k);
}
