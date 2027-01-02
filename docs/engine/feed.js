// أرصدة العلف كلها: موردين وعملاء وبنود وتشغيلات ومخزن وطلبات وصافي. دوال نقية زي derive.js.
import { rootOf, isFeed, isStart, startFirst } from './ref.js';
import { shareOf } from './money.js';
import { knowList } from './ignore.js';
import { OFFICE, amountOf, clientDelta, clientOf, accountOf, inAccount, isRest, sizeOf, returnAmount, returnPrice, freightOf, tripsOf, matchTrips, isTripMark } from './feed-rules.js';

const within = ({ from = '', to = '9999' } = {}) => r => r.date >= from && r.date <= to;
const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);

// البند كامل بمورده ومبلغه. مورد بند الفاتورة هو مورد الفاتورة
function lineRow(idx, r) {
  const { id, name, date, billId, kg, qty, price, feedTypeId, salePrice, note } = r;
  return { id: rootOf(r), recId: id, date, supplierId: billId ? idx.current.get(billId).supplierId : r.supplierId, billId, name, kg, qty, price, amount: amountOf(r), feedTypeId, salePrice, note,
    unpriced: !!(kg || qty) && !amountOf(r), unit: r.unit || (kg ? 'kg' : 'money'), left: 0, leftAmount: 0, batches: [], wasted: 0, sold: 0, returned: 0, revenue: 0, soldCost: 0 };
}

/* نقل مكونات مكتوب جوه تشغيلة: حركة واحدة على السواق، وهنا بند على «المكتب» متاخد كله في تشغيلته.
   haul رقم أصل الرحلة. البند ده مالوش حركة لوحده، فتعديله وإلغاؤه من الرحلة */
export const HAUL = 'نقل مكونات';
const haulId = r => r.type === 'feed_trip' && r.batchId ? `haul:${rootOf(r)}` : null;
export const lineIdOf = r => r.type === 'feed_line' ? rootOf(r) : haulId(r);
const haulRow = r => ({ ...lineRow(null, { ...r, id: r.id, name: HAUL, amount: r.fare, supplierId: OFFICE }), id: haulId(r), haul: rootOf(r), driverId: r.driverId, batches: [r.batchId] });

/* توزيع البند على تشغيلاته بترتيبها: كل جزء بنصيبه من المبلغ، والجزء اللي بيقفل البند بياخد باقي القروش.
   «الباقي كله» بياخد اللي فضل بعد الأجزاء المحددة. بيرجّع تكلفة كل تشغيلة.
   المبيع زي ما هو، وبعده الهالك، بعد التشغيلات كلها، فتسجيلهم مابيغيّرش تكلفة تشغيلة.
   تكلفة المبيع بعد المرتجع في soldCost، ونصيب الهالك من المبلغ بيتكتب في amount بتاعه */
function allocate(lines, batches, wastes) {
  const parts = new Map(), costs = new Map();
  for (const b of batches) for (const p of b.parts) parts.set(p.line, [...(parts.get(p.line) || []), { batch: rootOf(b), p }]);
  for (const l of lines.values()) if (l.sold - l.returned > 0) parts.set(l.id, [...(parts.get(l.id) || []), { sale: true, p: { [l.qty ? 'qty' : 'kg']: l.sold - l.returned } }]);
  for (const w of wastes.values()) parts.set(w.line, [...(parts.get(w.line) || []), { w, p: w }]);
  for (const l of lines.values()) {
    if (l.feedTypeId || l.haul) continue;
    const size = sizeOf(l), mine = parts.get(l.id) || [], given = mine.reduce((t, { p }) => t + sizeOf(p), 0);
    let used = 0;
    for (const { batch, w, sale, p } of mine) {
      const take = isRest(p) ? Math.max(0, size - given) : sizeOf(p);
      const cost = shareOf(l.amount, used + take, size) - shareOf(l.amount, used, size);
      used += take;
      if (sale) { l.soldCost = cost; continue; }
      if (w) { w.amount = cost; l.wasted += take; continue; }
      l.batches.push(batch);
      const c = costs.get(batch) || { cost: 0, incomplete: false };
      costs.set(batch, { cost: c.cost + cost, incomplete: c.incomplete || l.unpriced });
    }
    l.left = size - used;
    l.leftAmount = l.left > 0 ? l.amount - shareOf(l.amount, used, size) : 0;
  }
  return costs;
}

/* المخزن الافتراضي: كل تشغيلة وكل علف جاهز. status: making لسه ماطلعتش · available فاضل منها · done خلصت.
   result نتيجة اللي اتباع منها، للعلم. hauls نقل مكوناتها { id, driverId, amount }، وhaulCost جوه cost. التكلفة على اللي طلع بس، فالزيادة مالهاش تكلفة */
function stockOf(idx, live, lines, costs) {
  const out = new Map(), base = r => ({ id: rootOf(r), recId: r.id, date: r.date, feedTypeId: r.feedTypeId, salePrice: r.salePrice ?? null, note: r.note, made: r.kg || 0, sold: 0, returned: 0, cleared: 0, revenue: 0 });
  const hauls = new Map();
  for (const l of lines.values()) if (l.haul) hauls.set(l.batches[0], [...(hauls.get(l.batches[0]) || []), { id: l.haul, driverId: l.driverId, amount: l.amount }]);
  for (const r of live) {
    if (r.type === 'feed_batch') {
      const mine = hauls.get(rootOf(r)) || [], haulCost = mine.reduce((t, h) => t + h.amount, 0);
      const extras = (r.extras || []).map(e => ({ ...e, total: amountOf(e) })), extraCost = extras.reduce((t, e) => t + e.total, 0);
      const { cost, incomplete } = costs.get(rootOf(r)) || { cost: 0, incomplete: !extras.length && !mine.length };
      out.set(rootOf(r), { ...base(r), kind: 'batch', makerId: r.makerId, supplierId: null, parts: r.parts, extras, extraCost, hauls: mine, haulCost, cost: cost + extraCost + haulCost, incomplete });
    }
    else if (r.type === 'feed_line' && r.feedTypeId) { const l = lines.get(rootOf(r)); out.set(l.id, { ...base(r), kind: 'ready', makerId: null, supplierId: l.supplierId, cost: l.amount, incomplete: l.unpriced }); }
  }
  for (const r of live) {
    if (r.type === 'feed_sale') { const s = out.get(r.source); if (s) { s.sold += r.kg; s.revenue += amountOf(r); } }
    else if (r.type === 'feed_clear') { const s = out.get(r.source); if (s) s.cleared += r.kg; }
    else if (r.type === 'feed_return') { const s = out.get(idx.current.get(r.saleId).source); if (s) { s.returned += r.kg; s.revenue -= returnAmount(idx, r); } }
  }
  for (const s of out.values()) {
    const kept = s.made - s.sold + s.returned, done = v => Math.min(Math.max(0, v), s.made);
    s.left = kept - s.cleared;
    s.over = Math.max(0, -s.left);
    s.overPct = s.made ? Math.round(s.over * 10000 / s.made) / 100 : 0;
    s.perTon = s.made ? shareOf(s.cost, 1000, s.made) : null;
    s.leftCost = s.left > 0 ? s.cost - shareOf(s.cost, done(s.made - s.left), s.made) : 0;
    s.result = s.made ? s.revenue - shareOf(s.cost, done(s.sold - s.returned), s.made) : 0;
    s.status = !s.made ? 'making' : s.left > 0 ? 'available' : 'done';
  }
  return out;
}

/* الطلبات اللي لسه ليها باقي. كل توزيعة بتقفل من طلبات نفس الحساب (المزرعة أو الشخصي) والنوع اللي قبلها، الأقدم الأول */
function openOrders(idx, live) {
  const place = r => [r.date, idx.order.get(rootOf(r))], early = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const all = [...idx.current.values()].filter(r => r.type === 'feed_order').map(r => ({ id: rootOf(r), recId: r.id, date: r.date, clientId: r.clientId, farmId: r.farmId, feedTypeId: r.feedTypeId, note: r.note, kg: r.kg, delivered: 0, left: r.kg, at: place(r) }))
    .sort((a, b) => early(a.at, b.at) ? -1 : 1);
  if (all.length) for (const r of live) {
    if (r.type !== 'feed_sale') continue;
    let kg = r.kg;
    const type = idx.current.get(r.source).feedTypeId;
    for (const o of all) if (kg && o.left && accountOf(idx, o) === accountOf(idx, r) && o.feedTypeId === type && early(o.at, place(r))) { const n = Math.min(kg, o.left); o.delivered += n; o.left -= n; kg -= n; }
  }
  return all.filter(o => o.left).map(({ at, ...o }) => o);
}

export function supply(idx, live) {
  const lines = new Map();
  for (const r of live) if (r.type === 'feed_line') lines.set(rootOf(r), lineRow(idx, r)); else if (haulId(r)) lines.set(haulId(r), haulRow(r));
  // خامة اتباعت زي ما هي: بتنقص من بندها، والمرتجع بيرجعله
  for (const r of live) {
    const sale = r.type === 'feed_sale' ? r : r.type === 'feed_return' && idx.current.get(r.saleId), l = sale && lines.get(sale.source);
    if (!l || l.feedTypeId) continue;
    if (sale === r) { l.sold += sizeOf(r); l.revenue += amountOf(r); } else { l.returned += sizeOf(r); l.revenue -= returnAmount(idx, r); }
  }
  const wastes = new Map();
  for (const r of live) if (r.type === 'feed_waste' && lines.has(r.line)) { const l = lines.get(r.line); wastes.set(rootOf(r), { id: rootOf(r), recId: r.id, date: r.date, line: r.line, name: l.name, supplierId: l.supplierId, unit: l.unit, kg: r.kg, qty: r.qty, amount: 0, unpriced: l.unpriced, note: r.note }); }
  return { lines, wastes, sources: stockOf(idx, live, lines, allocate(lines, live.filter(r => r.type === 'feed_batch'), wastes)) };
}

/* state.feed: wastes الهالك من الخامات · suppliers اللي للمورد · accounts { clientId, farmId, left } الباقي على كل حساب من آخر قفل: المزرعة برقمها، والشخصي برقم العميل · clients { left } مجموع حسابات العميل · lines · bills · sources · orders */
export function deriveFeed(idx, all) {
  const live = all.filter(isFeed), { lines, wastes, sources } = supply(idx, live), suppliers = new Map(), accounts = new Map(), clients = new Map(), bills = new Map();
  for (const r of idx.current.values()) if (r.type === 'feed_bill') bills.set(rootOf(r), { id: rootOf(r), recId: r.id, date: r.date, supplierId: r.supplierId, closed: !!r.closed, note: r.note, lines: [], total: 0, unpriced: false });
  for (const l of lines.values()) {
    if (l.supplierId !== OFFICE) add(suppliers, l.supplierId, l.amount);
    const b = bills.get(l.billId);
    if (b) { b.lines.push(l.id); b.total += l.amount; b.unpriced ||= l.unpriced; }
  }
  for (const b of bills.values()) b.lines.sort((x, y) => idx.order.get(x) - idx.order.get(y)); // بترتيب كتابتها، مش تاريخها
  for (const r of live) {
    if (r.type === 'opening_feed') add(suppliers, r.supplierId, r.amount);
    else if (r.type === 'feed_payment') add(suppliers, r.supplierId, -r.amount);
    else if (inAccount(r)) {
      const id = accountOf(idx, r), a = accounts.get(id) || { clientId: clientOf(idx, r), farmId: idx.entities.get(id).kind === 'farm' ? id : null, left: 0 };
      accounts.set(id, { ...a, left: r.type === 'feed_close' ? 0 : a.left + clientDelta(idx, r) });
    }
  }
  for (const a of accounts.values()) clients.set(a.clientId, { left: (clients.get(a.clientId)?.left || 0) + a.left });
  return { suppliers, accounts, clients, lines, wastes, bills, sources, orders: openOrders(idx, live) };
}

// مطلوب منك قد إيه من كل نوع، الأكبر الأول
export function feedOrderTotals(state) {
  const m = new Map();
  for (const o of state.feed.orders) { const t = m.get(o.feedTypeId) || { kg: 0, orders: 0, who: new Set() }; t.kg += o.left; t.orders++; t.who.add(o.clientId); m.set(o.feedTypeId, t); }
  return [...m].map(([feedTypeId, { who, ...t }]) => ({ feedTypeId, ...t, clients: who.size })).sort((a, b) => b.kg - a.kg);
}

// وزن كمية من بند بالجرام. piece: وزن الوحدة التقريبي، والخدمة مالهاش وزن
const gramsOf = (l, n, piece) => ({ kg: n * 1000, kilo: n, piece: piece && n * piece })[l.unit];

/* الوزن المقترح للتشغيلة من مكوناتها، والمحفوظ هو اللي المستخدم يأكّده.
   missing: بنود بالوحدة مالهاش وزن تقريبي في الإعدادات، فمش محسوبة. batchId: التشغيلة اللي بتتعدّل، عشان ماتتخصمش من نفسها */
export function feedBatchWeight(state, parts, { batchId } = {}) {
  const others = [...state.feed.sources.values()].filter(s => s.kind === 'batch' && s.id !== batchId).flatMap(s => s.parts).concat([...state.feed.wastes.values()]), missing = [];
  let grams = 0;
  for (const p of parts) {
    const l = state.feed.lines.get(p.line);
    if (!l || l.unit === 'money') continue;
    const taken = others.filter(q => q.line === p.line), rest = taken.some(isRest) ? 0 : Math.max(0, sizeOf(l) - l.sold + l.returned - taken.reduce((t, q) => t + sizeOf(q), 0));
    const g = gramsOf(l, isRest(p) ? rest : sizeOf(p), state.settings.feedUnits.find(u => u.name === l.name)?.grams);
    if (g === undefined) missing.push(p.line); else grams += g;
  }
  return { kg: Math.round(grams / 1000), missing };
}

/* الصافي = التوزيع − التوريد. التوزيع تمن العلف من غير النقل ناقص المرتجع، والتوريد كل البنود و«المكتب» معاهم.
   waste تكلفة اللي هلك في المدة، للعلم: هي جوه التوريد أصلاً فمابتتخصمش تاني · stock للعلم، لحد آخر المدة: feed علف فاضل · materials بنود بالكمية لسه مادخلتش تشغيلة · making تكلفة تشغيلات لسه ماطلعتش */
export function feedNet(state, period = {}) {
  const live = state.live.filter(isFeed), inside = live.filter(within(period));
  const sum = (type, f) => inside.reduce((t, r) => r.type === type ? t + f(r) : t, 0);
  const n = { sales: sum('feed_sale', amountOf), returns: sum('feed_return', r => returnAmount(state.idx, r)), supply: 0, office: 0, freight: sum('feed_sale', freightOf) };
  for (const l of state.feed.lines.values()) if (within(period)(l)) { n.supply += l.amount; if (l.supplierId === OFFICE) n.office += l.amount; }
  n.distribution = n.sales - n.returns;
  // الخامات المباعة لوحدها، للعلم: هي جوه distribution أصلاً
  const raw = r => { const l = state.feed.lines.get((r.saleId ? state.idx.current.get(r.saleId) : r).source); return !!l && !l.feedTypeId; };
  n.materials = sum('feed_sale', r => raw(r) ? amountOf(r) : 0) - sum('feed_return', r => raw(r) ? returnAmount(state.idx, r) : 0);
  n.waste = [...state.feed.wastes.values()].filter(within(period)).reduce((t, w) => t + w.amount, 0);
  n.net = n.distribution - n.supply;
  const { lines, sources } = period.to ? supply(state.idx, live.filter(within({ to: period.to }))) : state.feed;
  const stock = { feed: { kg: 0, cost: 0 }, materials: { kg: 0, cost: 0 }, making: 0, incomplete: false };
  for (const s of sources.values()) {
    if (s.status === 'making') stock.making += s.cost;
    else { stock.feed.kg += Math.max(0, s.left); stock.feed.cost += s.leftCost; }
    if (s.status !== 'done') stock.incomplete ||= s.incomplete;
  }
  let grams = 0; // الطن والكيلو بس. الوحدة وزنها تقريبي
  for (const l of lines.values()) if (l.unit !== 'money' && l.left > 0) { grams += gramsOf(l, l.left) || 0; stock.materials.cost += l.leftAmount; stock.incomplete ||= l.unpriced; }
  stock.materials.kg = Math.round(grams / 1000);
  return { ...n, stock };
}

// سجل التوريد، الأحدث الأول. text بيدوّر في اسم البند والبيان واسم المورد · free اللي لسه ينفع يدخل تشغيلة
export function feedSupplies(state, { supplierId, billId, text, free, ...period } = {}) {
  const has = l => [l.name, l.note, state.idx.entities.get(l.supplierId)?.name, state.idx.entities.get(l.feedTypeId)?.name].some(v => v?.includes(text));
  return [...state.feed.lines.values()].filter(l => within(period)(l) && (!supplierId || l.supplierId === supplierId) && (!billId || l.billId === billId) && (!text || has(l)) && (!free || (!l.feedTypeId && l.left > 0))).reverse();
}

/* كشف مورد. «المكتب» كل بند متصفّي في ساعته، فالرصيد صفر وsupplied مجموع اللي عليه.
   رصيد البداية قبل أي حركة مهما كان يوم كتابته: أول سطر في الكشف الكامل، وجوه opening لو فيه from */
export function feedSupplier(state, id, period = {}) {
  const rows = [], office = id === OFFICE;
  let after = 0, opening = 0, supplied = 0, paid = 0;
  for (const r of startFirst(state.live)) {
    const l = state.feed.lines.get(lineIdOf(r));
    const amount = l ? (l.supplierId === id ? l.amount : null) : r.supplierId !== id ? null : isStart(r) ? r.amount : r.type === 'feed_payment' ? -r.amount : null;
    if (amount === null || (!isStart(r) && r.date > (period.to || '9999'))) continue;
    if (!office) after += amount;
    if (period.from && (isStart(r) || r.date < period.from)) { opening = after; continue; }
    if (l) supplied += amount;
    if (r.type === 'feed_payment') paid += r.amount;
    rows.push({ id: r.id, type: r.type, date: isStart(r) ? null : r.date, name: l?.name, ...(l?.haul && { line: l.id }), billId: l?.billId, feedTypeId: l?.feedTypeId, kg: l?.kg, unit: l?.unit, qty: l?.qty, price: l?.price, unpriced: !!l?.unpriced, note: r.note, amount, after });
  }
  return { opening, rows, supplied, paid, closing: after };
}

/* حسابات العلف بتاعة عميل: الشخصي (farmId = null) الأول، وبعده مزارعه. فيها المزرعة اللي لسه ماخدتش، والمحذوفة أو المؤرشفة لو عليها حركة.
   used فيها حركات */
export function feedAccounts(state, clientId) {
  const { accounts } = state.feed, row = (id, farmId) => ({ id, farmId, left: accounts.get(id)?.left || 0, used: accounts.has(id) });
  const farms = [...state.idx.entities.values()].filter(e => e.kind === 'farm' && e.clientId === clientId && ((!e.deleted && !e.archived) || accounts.has(e.entityId)));
  return [row(clientId, null), ...farms.map(f => row(f.entityId, f.entityId))];
}

/* حساب علف واحد: id المزرعة لحسابها، أو العميل لحسابه الشخصي. «أخد» قد إيه. taken بيتجمّع من أول الدورة، والخصم والدفع سطور للعلم (info) مابتغيّرهوش.
   cycles كل دورة لحد قفلها: closedOn اتقفلت على كام، و left الباقي بأرقام النهارده، فلو اختلفوا يبقى اتصحّح فيها بعد القفل */
// kg علف بس. الخامات: materials تمنها بعد المرتجع (جوه amount)، و materialGrams وزنها من غير اللي بالعدد
const blank = () => ({ kg: 0, materials: 0, materialGrams: 0, amount: 0, freight: 0, returnedKg: 0, returned: 0, total: 0, deducted: 0, paid: 0 });
export function feedClient(state, id, period = {}) {
  const { idx } = state, rows = [], totals = blank(), cycles = [], inside = within(period);
  let c = null; // الدورة المفتوحة، بتبدأ مع أول حركة بعد القفل
  for (const r of state.live) {
    if (!inAccount(r) || accountOf(idx, r) !== id) continue;
    if (!c) cycles.push(c = { start: r.date, end: null, closeId: null, closedOn: null, ...blank(), left: 0 });
    const cycle = cycles.length - 1, base = { id: r.id, type: r.type, date: r.date, note: r.note, cycle, total: 0, info: 0 };
    if (r.type === 'feed_close') {
      Object.assign(c, { end: r.date, closeId: r.id, closedOn: r.amount });
      if (inside(r)) rows.push({ ...base, info: r.amount, taken: c.total });
      c = null;
      continue;
    }
    c.left += clientDelta(idx, r);
    const sale = r.type === 'feed_sale' ? r : idx.current.get(r.saleId), back = r.type === 'feed_return', goods = back || r.type === 'feed_sale';
    const l = goods && state.feed.lines.get(sale.source), material = l && !l.feedTypeId ? l : null, kg = material ? 0 : r.kg;
    for (const t of inside(r) ? [c, totals] : [c]) {
      if (material) { const s = back ? -1 : 1; t.materials += s * (back ? returnAmount(idx, r) : amountOf(r)); t.materialGrams += s * (gramsOf(material, sizeOf(r)) || 0); }
      if (r.type === 'feed_sale') { t.kg += kg; t.amount += amountOf(r); t.freight += freightOf(r); t.total += clientDelta(idx, r); }
      else if (r.type === 'feed_return') { t.kg -= kg; t.amount -= returnAmount(idx, r); t.returnedKg += kg; t.returned += returnAmount(idx, r); t.total += clientDelta(idx, r); }
      else t[r.type === 'feed_deduct' ? 'deducted' : 'paid'] += r.amount;
    }
    const src = goods && state.feed.sources.get(sale.source);
    if (inside(r)) rows.push({ ...base, ...(goods ? { kg: r.kg, qty: r.qty, unit: material?.unit, material: material?.name, price: back ? returnPrice(idx, r) : r.price, amount: back ? returnAmount(idx, r) : amountOf(r), freight: freightOf(r), trips: tripsOf(r), total: clientDelta(idx, r), source: sale.source, feedTypeId: src?.feedTypeId, makerId: src?.makerId, driverId: r.driverId, saleId: r.saleId } : { info: r.amount, settlementId: r.settlementId }), taken: c.total });
  }
  return { rows, totals, cycles, left: c?.left ?? 0 };
}

/* العلف في تصفية السمك، للعلم: previous باقي من اللي فات بعد أي خصم · fresh الجديد من آخر تصفية.
   accounts: حساب المزرعة اللي بتتصفّى (جديده من آخر تصفية ليها)، وحساب العميل الشخصي farmId = null (جديده من آخر تصفية للعميل من أي مزرعة)، والأرقام اللي بره مجموعهم.
   مزارعه التانية مش هنا.
  
   { settlementId } لورقة تصفية متسجّلة، أو { farmId, date } لتصفية لسه هتتعمل. قفل الدورة بيصفّر الاتنين */
export function feedAtSettlement(state, { settlementId, farmId, date }) {
  const { idx } = state, farm = settlementId ? idx.recs.get(settlementId).farmId : farmId, client = idx.entities.get(farm).clientId;
  const at = { settlementId, date }, accounts = [{ farmId: farm, ...accountAt(state, farm, at, r => r.farmId === farm) }, { farmId: null, ...accountAt(state, client, at, r => idx.entities.get(r.farmId).clientId === client) }];
  const sum = k => accounts.reduce((t, a) => t + a[k], 0);
  return { previous: sum('previous'), fresh: sum('fresh'), total: sum('total'), deducted: sum('deducted'), left: sum('left'), accounts };
}
// settled: التصفية دي بتقفل «الجديد» في الحساب ده ولا لأ
function accountAt(state, id, { settlementId, date }, settled) {
  const { idx } = state;
  let previous = 0, fresh = 0;
  for (const r of state.live) {
    if (date && (r.settlementId ? idx.recs.get(r.settlementId) : r).date > date) break;
    if (r.id === settlementId) break;
    if (r.type === 'settlement' && settled(r)) { previous += fresh; fresh = 0; }
    else if (r.type === 'feed_close' && accountOf(idx, r) === id) previous = fresh = 0;
    else if (clientDelta(idx, r) && accountOf(idx, r) === id) { if (r.type === 'feed_deduct') previous += clientDelta(idx, r); else fresh += clientDelta(idx, r); }
  }
  const total = previous + fresh, deducted = settlementId ? state.live.find(r => r.type === 'feed_deduct' && r.settlementId === settlementId && accountOf(idx, r) === id)?.amount || 0 : 0;
  return { previous, fresh, total, deducted, left: total - deducted };
}

const ownerOf = r => ({ clientId: r.clientId, ...(r.farmId && { farmId: r.farmId }) });
/* رحلات التوزيعات وحالة كل واحدة (matchTrips). id تأكيدها أو «مافيش رحلة» · was اللي اتأكد عليه لو اتغيّر بعده
   رحلة مؤكدة توزيعتها اتلغت بتفضل باينة هنا وفي حساب السواق لحد ما fixFeedTrip يشيلها */
export function feedTrips(state, { driverId, clientId, saleId, status, ...period } = {}) {
  const sales = new Map(), of = root => { if (!sales.has(root)) sales.set(root, { marks: [] }); return sales.get(root); }, out = [];
  for (const r of state.live) if (r.type === 'feed_sale') of(rootOf(r)).sale = r; else if (isTripMark(r)) of(r.saleId).marks.push(r);
  for (const [root, { sale, marks }] of sales) for (const { mark, status, ...t } of matchTrips(sale, marks))
    out.push({ status, id: mark?.id, saleId: root, date: sale?.date ?? mark.date, ...ownerOf(sale || state.idx.recs.get(root)), ...t, ...(status === 'changed' && { was: { freight: mark.freight, date: mark.date } }) });
  return out.filter(t => (!driverId || t.driverId === driverId) && (!clientId || t.clientId === clientId) && (!saleId || t.saleId === saleId) && (!status || t.status === status) && within(period)(t));
}

/* know للعلم · confirm محتاج من المستخدم فعل. مافيش فيهم حاجة بتمنع حفظ */
export function feedAlerts(state) {
  const know = [], confirm = [], limit = state.settings.feedOverPct, { sources, lines } = state.feed;
  for (const s of sources.values()) if (s.over && s.over * 100 > limit * s.made) know.push({ kind: 'feed_over', id: s.id, over: s.over, overPct: s.overPct });
  for (const l of lines.values()) if (l.left < 0) know.push({ kind: 'feed_line_over', id: l.id, over: -l.left, unit: l.unit });
  for (const { status, ...t } of feedTrips(state)) {
    if (status === 'pending') confirm.push({ kind: 'feed_trip', ...t });
    if (status === 'changed' || status === 'removed') confirm.push({ kind: 'feed_trip_changed', removed: status === 'removed', ...t });
  }
  for (const l of lines.values()) if (l.unpriced) confirm.push({ kind: 'feed_unpriced', id: l.id, date: l.date, supplierId: l.supplierId, name: l.name, kg: l.kg, unit: l.unit, qty: l.qty });
  const list = items => ({ count: items.length, items });
  return { know: knowList(state, know), confirm: list(confirm) };
}
