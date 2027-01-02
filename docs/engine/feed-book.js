// دفتر العلف اليومي: كل يوم صفحة. الأرقام من نفس دوال feed.js، ومجموع أيام أي مدة = feedNet لنفس المدة.
import { rootOf } from './ref.js';
import { amountOf, returnAmount, returnPrice, freightOf, tripsOf } from './feed-rules.js';
import { supply, lineIdOf } from './feed.js';

const OUT = ['feed_sale', 'feed_return', 'feed_clear', 'feed_waste'], IN = ['feed_line', 'feed_batch'];
const PAY = 'feed_payment', kindOf = r => OUT.includes(r.type) ? 'out' : IN.includes(r.type) || lineIdOf(r) ? 'in' : r.type === PAY ? 'paid' : null;

// الأيام اللي ليها صفحة، الأقدم الأول: out وin وpaid كام حركة، وfeedKg العلف اللي اتباع ناقص المرتجع (من غير الخامات)
export function feedBookDays(state) {
  const m = new Map();
  for (const r of state.live) if (kindOf(r)) {
    const d = m.get(r.date) || { date: r.date, out: 0, in: 0, paid: 0, feedKg: 0 };
    d[kindOf(r)]++;
    const back = r.type === 'feed_return', sale = back ? state.idx.current.get(r.saleId) : r;
    if ((back || r.type === 'feed_sale') && state.feed.sources.has(sale.source)) d.feedKg += back ? -r.kg : r.kg;
    m.set(r.date, d);
  }
  return [...m.values()].sort((a, b) => a.date < b.date ? -1 : 1);
}

/* صفحة يوم واحد.
   out اللي خرج بترتيب كتابته: sale وreturn (سالب في المجاميع) وclear وwaste. item هو البند لو خامة اتباعت أو هلكت من غير تشغيلة
   lines بنود التوريد، و batches تشغيلات اليوم، و payments المدفوع للموردين: للعلم، بره supply. مجموعه paid
   totals: sales − returns = distribution من غير النقل. feedKg علف جاهز بس، صافي بعد المرتجع. unpriced بنود من غير سعر
   left المخزن في آخر اليوم ده، مش النهارده: types لكل نوع علف (in طلع أو اتورّد أو رجع · out اتباع أو اتصفّى)، و materials لكل خامة بوحدتها */
export function feedPage(state, date) {
  const { idx } = state, F = state.feed, out = [], lines = [], batches = [], payments = [];
  const totals = { feedKg: 0, sales: 0, returns: 0, freight: 0, materialSales: 0, supply: 0, office: 0, unpriced: 0, paid: 0 };
  const types = new Map(), type = id => types.get(id) || types.set(id, { feedTypeId: id, sold: 0, amount: 0, in: 0, out: 0, left: 0 }).get(id);
  const from = source => { const s = F.sources.get(source); return s ? { source, feedTypeId: s.feedTypeId, item: null } : { source, feedTypeId: null, item: source }; };
  for (const r of state.live) {
    if (r.date !== date) continue;
    const base = { id: rootOf(r), recId: r.id, type: r.type, note: r.note };
    if (r.type === 'feed_sale') {
      const amount = amountOf(r), freight = freightOf(r), src = from(r.source);
      out.push({ ...base, ...src, clientId: r.clientId, farmId: r.farmId, kg: r.kg, qty: r.qty, price: r.price, amount, freight, trips: tripsOf(r) });
      totals.sales += amount; totals.freight += freight;
      if (src.item) totals.materialSales += amount;
      else { const t = type(src.feedTypeId); t.sold += r.kg; t.amount += amount; t.out += r.kg; totals.feedKg += r.kg; }
    } else if (r.type === 'feed_return') {
      const sale = idx.current.get(r.saleId), amount = returnAmount(idx, r), src = from(sale.source);
      out.push({ ...base, ...src, clientId: sale.clientId, farmId: sale.farmId, saleId: r.saleId, saleDate: sale.date, kg: r.kg, qty: r.qty, price: returnPrice(idx, r), amount, freight: 0, trips: [] });
      totals.returns += amount;
      if (src.item) totals.materialSales -= amount;
      else { const t = type(src.feedTypeId); t.sold -= r.kg; t.amount -= amount; t.in += r.kg; totals.feedKg -= r.kg; }
    } else if (r.type === 'feed_clear') {
      const src = from(r.source);
      out.push({ ...base, ...src, kg: r.kg });
      if (!src.item) type(src.feedTypeId).out += r.kg;
    } else if (r.type === 'feed_waste') out.push({ ...base, source: r.line, feedTypeId: null, item: r.line, kg: r.kg, qty: r.qty });
    else if (r.type === PAY) { payments.push({ id: base.id, recId: r.id, supplierId: r.supplierId, amount: r.amount, note: r.note }); totals.paid += r.amount; }
    else if (r.type === 'feed_batch') { batches.push(base.id); if (r.kg) type(r.feedTypeId).in += r.kg; }
    else if (lineIdOf(r)) { // بند توريد، أو نقل مكونات جوه تشغيلة
      const l = F.lines.get(lineIdOf(r));
      lines.push(l.id);
      totals.supply += l.amount;
      if (l.supplierId === 'OFFICE') totals.office += l.amount;
      if (l.unpriced) totals.unpriced++;
      if (l.feedTypeId) type(l.feedTypeId).in += l.kg;
    }
  }
  totals.distribution = totals.sales - totals.returns;
  const at = supply(idx, state.live.filter(r => r.date <= date)), materials = new Map();
  for (const s of at.sources.values()) if (s.left > 0) type(s.feedTypeId).left += s.left;
  for (const l of at.lines.values()) if (l.unit !== 'money' && !l.feedTypeId && l.left > 0) {
    const k = `${l.name}|${l.unit}`, m = materials.get(k) || { name: l.name, unit: l.unit, left: 0 };
    m.left += l.left; materials.set(k, m);
  }
  return { date, out, lines, batches, payments, totals, left: { types: [...types.values()].sort((a, b) => b.left - a.left), materials: [...materials.values()] } };
}
