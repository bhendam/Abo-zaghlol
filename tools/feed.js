// مثال العلف من المواصفة خطوة بخطوة: كل حركة، وبعدها المورد والمصنع والعميل والسواق والفاضل والصافي. التشغيل: npm run feed
import { EGP } from '../test/helpers.js';
import { feedBook, T } from '../test/feed-helpers.js';
import { feedNet } from '../src/feed.js';
const b = feedBook(), rows = [], n = v => v / 100;
let batch;
const step = (label, op, input, opts) => {
  const r = b.do(op, { date: '2026-12-20', ...input }, opts), net = feedNet(b.s);
  if (op === 'feedBatch') batch = r.id;
  rows.push({ الحركة: label, المورد: n(b.owed('v1')), المصنع: n(b.owed('v2')), العميل: n(b.left()), السواق: n(b.cash('d1')), فاضل_علف: net.stock.feed.kg / 1000, فاضل_خامات: net.stock.materials.kg / 1000, التوزيع: n(net.distribution), التوريد: n(net.supply), الصافي: n(net.net) });
  return r;
};
const corn = step('دُرة ٢٠ طن × ١٢٠٠٠', 'feedLine', { supplierId: 'v1', name: 'دُرة', kg: T(20), price: EGP(12000) });
const soy = step('صويا ٢ طن × ٢٥٠٠٠', 'feedLine', { supplierId: 'v1', name: 'صويا', kg: T(2), price: EGP(25000) });
const bags = step('شكاير ٢٠٠٠', 'feedLine', { supplierId: 'v1', name: 'شكاير', amount: EGP(2000) });
const fee = step('أجرة تصنيع ٤٠٠٠', 'feedLine', { supplierId: 'v2', name: 'أجرة تصنيع', amount: EGP(4000) });
step('تشغيلة ١٠ طن، دُرة ٧ طن والباقي كله', 'feedBatch', { makerId: 'v2', feedTypeId: 't1', kg: T(10), salePrice: EGP(15500), parts: [{ line: corn.id, kg: T(7) }, { line: soy.id }, { line: bags.id }, { line: fee.id }] });
step('طلب ٤ طن', 'feedOrder', { clientId: 'c1', feedTypeId: 't1', kg: T(4) });
const d = step('توزيع ٢٫٥ طن × ١٥٥٠٠ + نقل ٥٠٠', 'feedSale', { clientId: 'c1', source: batch, kg: T(2.5), driverId: 'd1' });
console.log('التشغيلة:', { تكلفة_الطن: n(b.source(batch).perTon), نتيجة_المتباع: n(b.source(batch).result), باقي_الطلب: b.s.feed.orders[0].left / 1000 });
step('رجّع طن', 'feedReturn', { saleId: d.id, kg: T(1) });
step('دفعت للمورد ١٠٠٠٠٠', 'payFeedSupplier', { supplierId: 'v1', amount: EGP(100000) });
step('مواصلات على المكتب ٣٠٠', 'feedLine', { supplierId: 'OFFICE', name: 'مواصلات', amount: EGP(300) });
step('قفلت دورة العميل', 'closeFeedCycle', { clientId: 'c1', amount: b.left() });
console.table(rows);
