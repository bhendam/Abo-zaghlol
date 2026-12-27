/* تحليلات العلف: شهر أو أي مدة. دوال نقية فوق state، ومابتخزّنش حاجة.
   الصافي والمخزن من feedNet نفسها، فالرقم مايختلفش عن الرئيسية ولا عن التقارير ولا عن الدفتر اليومي. */
import { rootOf, isFeed } from './ref.js';
import { shareOf } from './money.js';
import { feedNet, deriveFeed } from './feed.js';
import { OFFICE, amountOf, returnAmount, freightOf, sizeOf } from './feed-rules.js';

const GRAMS = { kg: 1000, kilo: 1 };
const lastDay = m => `${m}-${String(new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate()).padStart(2, '0')}`;
const nextMonth = m => m.endsWith('-12') ? `${+m.slice(0, 4) + 1}-01` : `${m.slice(0, 5)}${String(+m.slice(5) + 1).padStart(2, '0')}`;
const get = (m, k, make) => { if (!m.has(k)) m.set(k, make()); return m.get(k); };
// نسبة بالألف من جزء لكل، أو null لو الكل صفر أو سالب. 123 = 12.3٪
export const perMille = (part, whole) => whole > 0 ? Math.round(part * 1000 / whole) : null;

/* الصنف: خامة أو علف جاهز أو خدمة. خامة بالعدد مالهاش وزن، فصنف لوحدها.
   key ثابت في كل الشهور، فالصنف يتقارن بنفسه */
const lineKey = l => l.feedTypeId ? `f|${l.feedTypeId}` : l.unit === 'money' ? `s|${l.name}` : l.unit === 'piece' ? `p|${l.name}` : `w|${l.name}`;

/* مرة واحدة للحالة كلها: تكلفة كل توزيعة ومرتجع من مصدره بترتيب السجل، زي ما المخزن بيحسبها، فمجموع الفرق = result بتاع المصدر.
   اللي زاد عن المنتج مالوش تكلفة. perKilo: أصناف كل بنودها بالكيلو، فسعرها بيتقال للكيلو */
const memo = new WeakMap();
const past = (cost, s) => v => { const d = Math.min(Math.max(0, v), s.made); return s.made ? shareOf(cost, d, s.made) : 0; };
// الخامة المباعة زي ما هي: تكلفتها بعد اللي دخل التشغيلات، زي soldCost في البند
const pastRaw = l => { const at = sizeOf(l) - l.left - l.wasted - (l.sold - l.returned); return v => v > 0 ? shareOf(l.amount, at + v, sizeOf(l)) - shareOf(l.amount, at, sizeOf(l)) : 0; };
function prepare(state) {
  if (memo.has(state)) return memo.get(state);
  const { idx, feed } = state, costs = new Map(), sold = new Map(), kilo = new Map();
  for (const l of feed.lines.values()) if (GRAMS[l.unit]) kilo.set(lineKey(l), (kilo.get(lineKey(l)) ?? true) && l.unit === 'kilo');
  const live = state.live.filter(isFeed);
  for (const r of live) {
    const back = r.type === 'feed_return';
    if (!back && r.type !== 'feed_sale') continue;
    const id = back ? idx.current.get(r.saleId).source : r.source, s = feed.sources.get(id), l = s ? null : feed.lines.get(id);
    if (!s && !l) continue;
    const was = sold.get(id) || 0, now = was + (back ? -sizeOf(r) : sizeOf(r)), cost = s ? past(s.cost, s) : pastRaw(l), done = v => s ? Math.min(Math.max(0, v), s.made) : Math.max(0, v);
    sold.set(id, now);
    costs.set(r.id, { cost: cost(now) - cost(was), size: done(now) - done(was), unknown: s ? s.incomplete || !s.made : l.unpriced });
  }
  const out = { live, costs, kilo };
  memo.set(state, out);
  return out;
}

/* كل أرقام مدة، والحدين جواها. from و to اختياري
   net feedNet زي ما هي، وفوقها pct الصافي من التوريد بالألف (null من غير توريد)، و stockBefore المخزن قبل أول يوم
   items التوريد لكل صنف: { key, group: w|p|f|s, name, feedTypeId, perKilo, grams, qty, amount, lines, unpriced, avg, min, max, suppliers }
     avg مرجّح بالكمية، للبنود اللي ليها سعر بس: للطن، أو للكيلو لو perKilo، أو للواحدة لو p. الخدمة null
   types التوزيع لكل نوع: { feedTypeId, kg, amount } بعد المرتجع · soldKg, sold, avg قبله · returnedKg, returned · cost تكلفة الطن المباع، null لو ناقصة · margin الفرق كله
   materials خامات اتباعت من غير تصنيع: نفس الخانات بس { key, name, group, perKilo, size, soldSize, returnedSize }، والمقاس جرام أو عدد، وavg و cost بوحدة الصنف
   suppliers { id, supplied, paid, balance آخر المدة } من غير المكتب · clients { id, kg علف بس, amount علف وخامات, materials منه خامات, freight, avg سعر طن العلف, last آخر توزيع في المدة } */
export function feedStats(state, { from = '', to = '9999' } = {}) {
  const { idx, feed } = state, { live, costs, kilo } = prepare(state), inside = r => r.date >= from && r.date <= to;
  const items = new Map(), types = new Map(), materials = new Map(), suppliers = new Map(), clients = new Map();
  const party = id => get(suppliers, id, () => ({ id, supplied: 0, paid: 0, balance: 0 }));

  for (const l of feed.lines.values()) {
    if (l.date > to) continue;
    if (l.supplierId !== OFFICE) party(l.supplierId).balance += l.amount;
    if (l.date < from) continue;
    if (l.supplierId !== OFFICE) party(l.supplierId).supplied += l.amount;
    const key = lineKey(l), i = get(items, key, () => ({ key, group: key[0], name: l.name, feedTypeId: l.feedTypeId, perKilo: !!kilo.get(key), grams: 0, qty: 0, amount: 0, lines: 0, unpriced: 0, priced: 0, min: null, max: null, suppliers: new Map() }));
    const size = GRAMS[l.unit] ? (l.kg || l.qty) * GRAMS[l.unit] : l.unit === 'piece' ? l.qty : 0, s = get(i.suppliers, l.supplierId, () => ({ id: l.supplierId, amount: 0, priced: 0, size: 0 }));
    i[key[0] === 'p' ? 'qty' : 'grams'] += size; i.amount += l.amount; i.lines++; s.amount += l.amount; s.size += size;
    if (l.unpriced) i.unpriced++;
    else if (size) { i.priced += size; s.priced += size; const p = unitPrice(i, l.amount, size); i.min = i.min === null ? p : Math.min(i.min, p); i.max = Math.max(i.max ?? 0, p); }
  }
  for (const i of items.values()) {
    i.avg = i.priced ? unitPrice(i, i.amount, i.priced) : null;
    i.suppliers = [...i.suppliers.values()].map(s => ({ id: s.id, amount: s.amount, size: s.size, avg: s.priced ? unitPrice(i, s.amount, s.priced) : null }));
  }

  for (const r of live) {
    if (r.type === 'opening_feed') { party(r.supplierId).balance += r.amount; continue; } // قبل أي حركة مهما كان يوم كتابته
    if (r.date > to) continue;
    if (r.type === 'feed_payment') { const s = party(r.supplierId); s.balance -= r.amount; if (inside(r)) s.paid += r.amount; }
    const back = r.type === 'feed_return';
    if (!inside(r) || (!back && r.type !== 'feed_sale')) continue;
    const sale = back ? idx.current.get(r.saleId) : r, src = feed.sources.get(sale.source), l = src ? null : feed.lines.get(sale.source), amount = back ? returnAmount(idx, r) : amountOf(r), sign = back ? -1 : 1, c = costs.get(r.id);
    const none = { size: 0, amount: 0, soldSize: 0, sold: 0, returnedSize: 0, returned: 0, costSize: 0, costOf: 0, unknown: false, allCost: 0 }, size = src ? r.kg : sizeOf(r) * (GRAMS[l.unit] || 1);
    const t = src ? get(types, src.feedTypeId, () => ({ feedTypeId: src.feedTypeId, ...none })) : get(materials, lineKey(l), () => ({ key: lineKey(l), group: lineKey(l)[0], name: l.name, perKilo: !!kilo.get(lineKey(l)), ...none }));
    t.size += sign * size; t.amount += sign * amount; t.allCost += c.cost; t.unknown ||= c.unknown;
    if (back) { t.returnedSize += size; t.returned += amount; }
    else { t.soldSize += size; t.sold += amount; t.costSize += c.size * (src ? 1 : GRAMS[l.unit] || 1); t.costOf += c.cost; }
    const who = get(clients, sale.clientId, () => ({ id: sale.clientId, kg: 0, amount: 0, materials: 0, freight: 0, soldKg: 0, sold: 0, last: null }));
    who.amount += sign * amount;
    if (l) who.materials += sign * amount; else { who.kg += sign * r.kg; if (!back) { who.soldKg += r.kg; who.sold += amount; } }
    if (!back) { who.freight += freightOf(r); who.last = r.date > (who.last || '') ? r.date : who.last; }
  }
  const close = price => ({ costSize, costOf, unknown, allCost, ...t }) => ({ ...t, avg: t.soldSize ? price(t, t.sold, t.soldSize) : null, cost: unknown || !costSize ? null : price(t, costOf, costSize), margin: unknown ? null : t.amount - allCost });
  const feedRow = ({ size, soldSize, returnedSize, ...t }) => ({ ...t, kg: size, soldKg: soldSize, returnedKg: returnedSize }), big = (a, b) => b.amount - a.amount;
  const net = feedNet(state, { from, to });
  return {
    from, to,
    net: { ...net, pct: perMille(net.net, net.supply) },
    stock: feedStock(state, { to }), before: from ? feedStock(state, { to: dayBefore(from) }) : null,
    items: [...items.values()].sort((a, b) => b.amount - a.amount),
    types: [...types.values()].map(close((t, a, n) => shareOf(a, 1000, n))).map(feedRow).sort(big),
    materials: [...materials.values()].map(close(unitPrice)).sort(big),
    suppliers: [...suppliers.values()].filter(s => s.supplied || s.paid || s.balance).sort((a, b) => b.paid - a.paid || b.supplied - a.supplied),
    clients: [...clients.values()].map(c => ({ ...c, avg: c.soldKg ? shareOf(c.sold, 1000, c.soldKg) : null })).sort(big),
  };
}
const unitPrice = (i, amount, size) => shareOf(amount, i.group === 'p' ? 1 : i.perKilo ? 1000 : 1e6, size);
const dayBefore = d => new Date(Date.parse(d) - 864e5).toISOString().slice(0, 10);

/* قيمة المخزن التقريبية آخر يوم to، بقاعدة المالك: العلف بسعر البيع المقترح، والخامة بسعر شرائها. مابتدخلش الصافي.
   feed { kg, value, noPrice كيلوهات مالهاش سعر مقترح فمحسوبة بتكلفتها } · materials { kg, pc بالعدد, value } · making تشغيلات من غير كمية منتجة، بتكلفتها
   total مجموعهم · incomplete فيه بضاعة من غير سعر شراء، فالقيمة أقل من الفعلي */
export function feedStock(state, { to = '9999' } = {}) {
  let mine = stocks.get(state);
  if (!mine) stocks.set(state, mine = new Map());
  if (mine.has(to)) return mine.get(to);
  const { sources, lines } = to < '9999' ? deriveFeed(state.idx, state.live.filter(r => r.date <= to)) : state.feed;
  const feed = { kg: 0, value: 0, noPrice: 0 }, materials = { kg: 0, pc: 0, value: 0 };
  let making = 0, grams = 0, incomplete = false;
  for (const s of sources.values()) {
    if (s.status === 'making') { making += s.cost; incomplete ||= s.incomplete; continue; }
    if (s.left <= 0) continue;
    feed.kg += s.left;
    if (s.salePrice) feed.value += shareOf(s.salePrice, s.left, 1000);
    else { feed.value += s.leftCost; feed.noPrice += s.left; incomplete ||= s.incomplete; }
  }
  for (const l of lines.values()) if (l.unit !== 'money' && l.left > 0 && !l.feedTypeId) {
    if (l.unit === 'piece') materials.pc += l.left; else grams += l.left * GRAMS[l.unit];
    materials.value += l.leftAmount; incomplete ||= l.unpriced;
  }
  materials.kg = Math.round(grams / 1000);
  const out = { feed, materials, making, total: feed.value + materials.value + making, incomplete };
  mine.set(to, out);
  return out;
}
const stocks = new WeakMap();

/* كل الشهور من أول حركة علف لحد شهر today، والشهر الفاضي موجود بأصفار، عشان الرسم مايلزقش شهرين بعيد عن بعض.
   كل شهر feedStats بحدوده، ومعاه month، و partial لو لسه ماخلصش */
export function feedMonths(state, { today }) {
  const dates = prepare(state).live.filter(r => r.type !== 'opening_feed' && r.type !== 'feed_order').map(r => r.date).concat([...state.feed.lines.values()].map(l => l.date)).sort();
  if (!dates.length) return [];
  const last = [dates.at(-1), today].sort().at(-1).slice(0, 7), out = [];
  for (let m = dates[0].slice(0, 7); m <= last; m = nextMonth(m)) out.push({ month: m, partial: lastDay(m) > today, ...feedStats(state, { from: `${m}-01`, to: lastDay(m) }) });
  return out;
}

/* اللي اتغيّر في شهر عن آخر شهر قبله فيه نفس الصنف، الأكبر أثرًا الأول:
   price خامة سعرها اتغيّر ٣٪ أو أكتر، و effect الفرق على كمية الشهر · margin الفرق بين بيع الطن وتكلفته اتغيّر ٣٪ من سعر البيع أو أكتر */
export function feedChanges(months, month) {
  const at = months.findIndex(m => m.month === month), out = [];
  if (at < 1) return out;
  const before = (list, same) => { for (let i = at - 1; i >= 0; i--) { const x = months[i][list].find(same); if (x) return { x, month: months[i].month }; } };
  for (const i of months[at].items) {
    if (i.avg === null || i.group === 'f') continue;
    const was = before('items', x => x.key === i.key && x.avg !== null);
    if (was && Math.abs(i.avg - was.x.avg) * 100 >= 3 * was.x.avg) out.push({ kind: 'price', key: i.key, name: i.name, now: i.avg, was: was.x.avg, since: was.month, effect: i.amount - shareOf(was.x.avg, i.priced, i.group === 'p' ? 1 : i.perKilo ? 1000 : 1e6) });
  }
  for (const t of months[at].types) {
    if (t.cost === null || t.avg === null) continue;
    const was = before('types', x => x.feedTypeId === t.feedTypeId && x.cost !== null && x.avg !== null);
    if (!was) continue;
    const now = t.avg - t.cost, then = was.x.avg - was.x.cost;
    if (Math.abs(now - then) * 100 >= 3 * t.avg) out.push({ kind: 'margin', feedTypeId: t.feedTypeId, now, was: then, since: was.month, effect: shareOf(now - then, t.soldKg, 1000) });
  }
  return out.sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}

// آخر سعر اشتريت بيه الصنف من كل مورد، الأحدث الأول: { id, date, price, size }. البند من غير سعر مابيدخلش
export function feedLastPrices(state, key) {
  const m = new Map(), perKilo = !!prepare(state).kilo.get(key);
  for (const l of state.feed.lines.values()) {
    if (lineKey(l) !== key || l.unpriced || l.unit === 'money') continue;
    const size = l.unit === 'piece' ? l.qty : (l.kg || l.qty) * GRAMS[l.unit], old = m.get(l.supplierId);
    if (!old || l.date >= old.date) m.set(l.supplierId, { id: l.supplierId, date: l.date, price: unitPrice({ group: key[0], perKilo }, l.amount, size), size });
  }
  return [...m.values()].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : a.price - b.price);
}
