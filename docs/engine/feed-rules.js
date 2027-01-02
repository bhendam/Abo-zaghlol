// حركات العلف: شكلها وقواعد قبولها. الأرصدة في feed.js. مستقلة عن السمك، غير رصيد السواق والخصم في التصفية.
import { fail } from './errors.js';
import { shareOf } from './money.js';
import { rootOf } from './ref.js';

export const OFFICE = 'OFFICE'; // «المكتب»: مورد ثابت في العلف بس، دايماً متصفّي

/* وحدات غير الطن: qty بالجرام للكيلو، وبالعدد للوحدة، والسعر للكيلو أو للوحدة. الرقم = كام من qty في السعر الواحد */
const PER = { kilo: 1000, piece: 1 };
export const isUnits = v => (Array.isArray(v) && v.length <= 100 && new Set(v.map(u => u?.name)).size === v.length && v.every(u => u && typeof u.name === 'string' && u.name.trim() && Object.hasOwn(PER, u.unit)
  && Object.keys(u).every(k => ['name', 'unit', 'grams'].includes(k)) && (u.grams === undefined || (u.unit === 'piece' && Number.isSafeInteger(u.grams) && u.grams > 0)))) || 'قايمة وحدات غلط';

/* حساب العلف: farmId يبقى حساب المزرعة لوحدها، ومن غيره حساب العميل الشخصي (وكل القديم). المرتجع ماشي مع توزيعته.
   الكمية بالكيلو، والسعر للطن بالقروش. line و source و saleId و billId أرقام أصل الحركة (root)، فالتعديل مابيقطعش الربط.
   parts: بنود التشغيلة. kg من بند بالطن، أو qty من بند بالكيلو أو الوحدة، أو amount من خدمة، أو من غيرهم = الباقي كله */
export const FEED_SHAPES = {
  opening_feed: { supplierId: 'feed_supplier', amount: 'int' },
  feed_bill: { supplierId: 'supplier', closed: 'bool?' },
  feed_line: { billId: 'text?', supplierId: 'supplier?', name: 'text?', kg: 'pos?', unit: 'text?', qty: 'pos?', price: 'pos?', amount: 'pos?', feedTypeId: 'feed_type?', salePrice: 'pos?' },
  feed_payment: { supplierId: 'feed_supplier', amount: 'pos' },
  feed_batch: { makerId: 'feed_supplier?', feedTypeId: 'feed_type', kg: 'pos?', salePrice: 'pos?', parts: 'parts', extras: 'extras?' }, // extras بنود حرة: تكلفة التشغيلة بس، بره التوريد والصافي وأرصدة الموردين
  feed_sale: { clientId: 'client', farmId: 'farm?', source: 'text', kg: 'pos?', unit: 'text?', qty: 'pos?', price: 'pos', driverId: 'driver?', routeId: 'route?', freight: 'pos?', trips: 'trips?' }, // source تشغيلة أو علف جاهز، أو خامة مادخلتش تشغيلة بكميتها ووحدة بندها. الجديد trips وأجرته بتستنى التأكيد. driverId توزيعة قديمة أجرتها محسوبة من غيره
  feed_sale_trip: { saleId: 'text', driverId: 'driver', routeId: 'route?', freight: 'pos' }, // رحلة توزيعة اتأكدت: دي اللي بتزوّد السواق
  feed_sale_trip_dismiss: { saleId: 'text', driverId: 'driver', freight: 'pos' }, // «مافيش رحلة»
  feed_return: { saleId: 'text', kg: 'pos?', qty: 'pos?', price: 'zero?' }, // من غير سعر = سعر توزيعته، والكمية بوحدتها
  feed_clear: { source: 'text', kg: 'pos' },
  feed_waste: { line: 'text', kg: 'pos?', qty: 'pos?' }, // خامة خرجت من غير تشغيلة: هالك أو نقص. التوريد وحساب المورد زي ما هم
  feed_order: { clientId: 'client', farmId: 'farm?', feedTypeId: 'feed_type', kg: 'pos' },
  feed_collection: { clientId: 'client', farmId: 'farm?', amount: 'pos' },
  /* رحلة مكونات. من غير batchId: على السواق بس، وتمنها في التوريد بيتكتب باليد.
     batchId نقل مكونات مكتوب جوه تشغيلة: نفس الحركة على السواق، وبند على «المكتب» في التوريد، وفي تكلفة التشغيلة (كلام المالك ٢٠٢٧-٠١-٠٢) */
  feed_trip: { driverId: 'driver', routeId: 'route?', fare: 'pos', batchId: 'text?' },
  feed_close: { clientId: 'client', farmId: 'farm?', amount: 'int' }, // اتحاسبنا بره البرنامج. amount الباقي وقتها
  feed_deduct: { settlementId: 'text', farmId: 'farm', farmAccount: 'bool?', amount: 'pos' }, // خصم من تصفية سمك. farmId المزرعة اللي اتصفّت، وfarmAccount الخصم من حساب علفها هي مش الشخصي
};
const DIMS = ['kg', 'qty', 'amount'];
export const isParts = v => (Array.isArray(v) && new Set(v.map(p => p?.line)).size === v.length && v.every(p => p && typeof p.line === 'string'
  && Object.keys(p).every(k => ['line', ...DIMS].includes(k)) && DIMS.every(k => p[k] === undefined || (Number.isSafeInteger(p[k]) && p[k] > 0)) && DIMS.filter(k => p[k]).length <= 1)) || 'بنود التشغيلة غلط أو متكررة';

// بند حر: مبلغ، أو سعر للطن × كمية بالكيلو
export const isExtras = v => (Array.isArray(v) && v.length <= 100 && v.every(e => e && typeof e.name === 'string' && e.name.trim() && Object.keys(e).every(k => ['name', 'amount', 'kg', 'price'].includes(k))
  && ['amount', 'kg', 'price'].every(k => e[k] === undefined || (Number.isSafeInteger(e[k]) && e[k] > 0)) && (e.amount ? !e.kg && !e.price : e.kg && e.price))) || 'بنود التكلفة الحرة غلط';

/* رحلات التوزيعة: كل سواق بأجرته، ونقل العميل مجموعهم. kg معلومة بس. نفس السواق ممكن يتكرر.
   الحركة بسواق واحد من غير trips بتتقرا بنفس الشكل */
export const isTrips = v => (Array.isArray(v) && v.length > 0 && v.length <= 20 && v.every(t => t && typeof t.driverId === 'string' && Object.keys(t).every(k => ['driverId', 'routeId', 'freight', 'kg'].includes(k))
  && Number.isSafeInteger(t.freight) && t.freight > 0 && (t.kg === undefined || (Number.isSafeInteger(t.kg) && t.kg > 0)))) || 'كل رحلة محتاجة سواق وسعر نقل';
export const tripsOf = r => r.trips || (r.driverId ? [{ driverId: r.driverId, ...(r.routeId && { routeId: r.routeId }), freight: r.freight }] : []);
export const isTrip = r => r.type === 'feed_sale_trip', isTripMark = r => isTrip(r) || r.type === 'feed_sale_trip_dismiss';
/* حالة كل رحلة في توزيعة. sale الحركة العايشة أو undefined لو اتلغت · marks تأكيداتها و«مافيش رحلة» بترتيبهم
   pending مستنية · confirmed · dismissed مافيش رحلة · changed اتأكدت والتوزيعة أجرتها أو يومها اتغيّر · removed اتأكدت ومابقتش في التوزيعة · counted توزيعة قديمة */
export function matchTrips(sale, marks) {
  const left = [...marks], trips = sale ? tripsOf(sale) : [];
  if (sale?.driverId) return trips.map(t => ({ ...t, kg: sale.kg, status: 'counted' }));
  const out = trips.map(t => ({ ...t, kg: t.kg ?? (trips.length === 1 ? sale.kg : undefined) }));
  const pass = (status, fits) => { for (const t of out) if (!t.status) { const i = left.findIndex(m => m.driverId === t.driverId && fits(m, t)); if (i >= 0) Object.assign(t, { status, mark: left.splice(i, 1)[0] }); } };
  pass('confirmed', (m, t) => isTrip(m) && m.freight === t.freight && m.date === sale.date);
  pass('dismissed', (m, t) => !isTrip(m) && m.freight === t.freight);
  pass('changed', (m, t) => isTrip(m) && m.freight === t.freight);
  pass('changed', isTrip);
  pass('dismissed', () => true);
  return [...out.map(t => ({ ...t, status: t.status || 'pending' })), ...left.filter(isTrip).map(m => ({ driverId: m.driverId, routeId: m.routeId, freight: m.freight, status: 'removed', mark: m }))];
}
export const freightOf = r => tripsOf(r).reduce((t, x) => t + x.freight, 0);

// بند أو جزء منه بيتقاس بإيه، وقد إيه. جزء من غير مقاس = الباقي كله
const dimOf = r => DIMS.find(k => r[k]);
export const sizeOf = r => r[dimOf(r)] || 0;
export const isRest = p => !dimOf(p);

/* ---- حساب مشترك بين القواعد والأرصدة ---- */
export const amountOf = r => r.price === undefined ? r.amount || 0 : shareOf(r.price, r.qty || r.kg, PER[r.unit] || 1000);
// المرتجع ماشي مع سعر توزيعته، فتصحيحها بيصحّحه، إلا لو سعره اتكتب باليد
export const returnPrice = (x, r) => r.price ?? x.current.get(r.saleId).price;
export const returnAmount = (x, r) => shareOf(returnPrice(x, r), sizeOf(r), PER[x.current.get(r.saleId).unit] || 1000);

/* أثر الحركة على الباقي على العميل. التوزيع بالنقل، والمرتجع من غيره */
const DELTA = { feed_sale: r => amountOf(r) + freightOf(r), feed_return: (r, x) => -returnAmount(x, r), feed_collection: r => -r.amount, feed_deduct: r => -r.amount };
export const clientDelta = (x, r) => DELTA[r.type]?.(r, x) ?? 0;
export const inAccount = r => r.type in DELTA || r.type === 'feed_close';
export function clientOf(x, r) {
  if (r.type === 'feed_return') return x.current.get(r.saleId)?.clientId;
  if (r.type === 'feed_deduct') return x.entities.get(r.farmId).clientId;
  return r.clientId;
}
// حساب العلف اللي الحركة عليه: رقم المزرعة، أو رقم العميل لحسابه الشخصي
export function accountOf(x, r) {
  if (r.type === 'feed_return') r = x.current.get(r.saleId) || r;
  if (r.type === 'feed_deduct') return r.farmAccount ? r.farmId : clientOf(x, r);
  return r.farmId || clientOf(x, r);
}
// مكان الحركة في الزمن: تاريخها وترتيب تسجيلها. الخصم مكانه تصفيته، والجديد آخر يومه
const keyOf = (x, r) => { const h = r.settlementId ? x.recs.get(r.settlementId) : r; return [h.date, x.order.get(rootOf(h)) ?? Infinity]; };
const before = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
function account(x, id, without) {
  const rows = [];
  for (const r of x.current.values()) if (inAccount(r) && r.id !== without && !(r.settlementId && x.dead.has(r.settlementId)) && accountOf(x, r) === id) rows.push({ r, key: keyOf(x, r) });
  return rows;
}
const closesOf = (x, id) => account(x, id).filter(e => e.r.type === 'feed_close').sort((a, b) => before(a.key, b.key) ? -1 : 1);
const cycleAt = (closes, key) => closes.filter(c => before(c.key, key)).length;
// القفل اللي الحركة المتسجّلة دي جواه، أو undefined لو دورتها مفتوحة
export function closeOver(x, r) {
  const closes = closesOf(x, accountOf(x, r));
  return closes[cycleAt(closes, keyOf(x, r))]?.r;
}
/* الباقي على الحساب لحد نقطة في الدورة المفتوحة: left وقتها · free أقل رصيد من ساعتها للآخر، يعني اللي لسه ماتخصمش فعلاً
   after: حركات الدورة اللي بعد النقطة بترتيبها */
function leftAt(x, id, key, without) {
  const last = closesOf(x, id).at(-1), rows = account(x, id, without).filter(e => !last || before(last.key, e.key)).sort((a, b) => before(a.key, b.key) ? -1 : 1);
  const after = rows.filter(e => before(key, e.key)), upTo = rows.length - after.length;
  const left = rows.slice(0, upTo).reduce((t, e) => t + clientDelta(x, e.r), 0);
  let now = left, free = left;
  for (const e of after) free = Math.min(free, now += clientDelta(x, e.r));
  return { left, free, count: upTo, after };
}

/* ---- القواعد ---- */
const find = (x, id, type, what) => { const r = x.current.get(id); return r?.type === type ? r : fail('TARGET', `${what} مش موجودة أو اتلغت`); };
const all = (x, f) => [...x.current.values()].filter(f);
const batchesOf = (x, line) => all(x, r => r.type === 'feed_batch' && r.parts.some(p => p.line === line));
const movesOf = (x, source) => all(x, r => (r.type === 'feed_sale' || r.type === 'feed_clear') && r.source === source);
const haulsOf = (x, batch) => all(x, r => r.type === 'feed_trip' && r.batchId === batch);
const wastesOf = (x, line) => all(x, r => r.type === 'feed_waste' && r.line === line);
const returnsOf = (x, sale) => all(x, r => r.type === 'feed_return' && r.saleId === sale);
const used = (message, recs) => { if (recs.length) fail('USED', message, { ids: recs.map(r => r.id) }); };
// خامة ينفع تتباع زي ما هي: بند بكمية، ومش علف جاهز
const isMaterial = r => r?.type === 'feed_line' && !r.feedTypeId && !!(r.kg || r.qty);
export const materialOf = (x, source) => { const l = x.current.get(source); return isMaterial(l) ? l : undefined; };
/* صافي المبيع من بند خامة: المبيع ناقص اللي رجع. without حركة بتتعدّل، فمابتتحسبش */
const soldOf = (x, line, without) => all(x, r => r.type === 'feed_sale' && r.source === line && r.id !== without).reduce((t, s) => t + sizeOf(s) - returnsOf(x, rootOf(s)).reduce((n, b) => n + sizeOf(b), 0), 0);
// الفاضل من بند خامة بعد التشغيلات والمبيع والهالك. «الباقي كله» في تشغيلة مابيسيبش حاجة
function roomOf(x, l, without) {
  const line = rootOf(l), taken = [...batchesOf(x, line).map(b => b.parts.find(p => p.line === line)), ...wastesOf(x, line).filter(w => w.id !== without)];
  return taken.some(isRest) ? 0 : sizeOf(l) - taken.reduce((t, p) => t + sizeOf(p), 0) - soldOf(x, line, without);
}
const isSource = r => !!r && ((r.type === 'feed_batch' && !!r.kg) || (r.type === 'feed_line' && !!r.feedTypeId));
export function needSource(x, r) { if (!isSource(x.current.get(r.source))) fail('SOURCE', 'اختار تشغيلة مكتوب طلع منها كام، أو علف جاهز'); }
const feedRoute = (x, r) => { if (r.routeId && x.entities.get(r.routeId).business !== 'feed') fail('FIELD', 'المشوار ده مش بتاع العلف'); };

// تأكيد رحلة أو «مافيش رحلة»: لازم توزيعتها فيها رحلة مستنية بنفس السواق والأجرة واليوم. تعديل البيان بس مسموح دايماً
function tripMark(x, r) {
  const old = r.replaces && x.recs.get(r.replaces);
  if (old && ['saleId', 'driverId', 'routeId', 'freight', 'date'].every(k => old[k] === r[k])) return;
  const s = x.current.get(r.saleId), marks = all(x, m => isTripMark(m) && m.saleId === r.saleId && m.id !== r.replaces);
  if ((old && (old.saleId !== r.saleId || old.driverId !== r.driverId)) || s?.type !== 'feed_sale' || s.date !== r.date || !matchTrips(s, marks).some(t => (old && isTrip(r) ? t.status !== 'confirmed' : t.status === 'pending') && t.driverId === r.driverId && t.freight === r.freight)) fail('NO_SUGGESTION', NO_TRIP);
}
export const NO_TRIP = 'الرحلة دي اتأكدت أو اتلغت أو اتغيّرت في التوزيعة';

// المزرعة اللي على حسابها العلف لازم تبقى بتاعة نفس العميل
function ownFarm(x, r) { if (r.clientId && r.farmId && x.entities.get(r.farmId).clientId !== r.clientId) fail('PARTY', 'المزرعة دي مش بتاعة العميل'); }

// مافيش حركة تدخل دورة مقفولة ولا تخرج منها. تعديل اللي جواها سؤاله في feed-ops.js
function sameCycle(x, r) {
  ownFarm(x, r);
  const id = accountOf(x, r), closes = closesOf(x, id), at = cycleAt(closes, keyOf(x, r)), old = r.replaces && x.recs.get(r.replaces);
  const locked = c => fail('FEED_CLOSED', `حساب العلف ده متقفل لحد ${c.date}`, { clientId: c.clientId, farmId: c.farmId, until: c.date });
  if (!old || accountOf(x, old) !== id) {
    if (at < closes.length) locked(closes.at(-1).r);
    if (old && closeOver(x, old)) locked(closeOver(x, old));
    return;
  }
  const was = cycleAt(closes, keyOf(x, old));
  if (was !== at) locked(closes[Math.min(was, at)].r);
}

const lineDate = (x, l) => l.billId ? x.current.get(l.billId).date : l.date;
const SPLIT = { kg: 'البند ده بيتقسم بالوزن', qty: 'البند ده بيتقسم بوحدته', amount: 'الخدمة بتتقسم بالمبلغ' };
export const FEED_EXTRA = {
  feed_line(x, r) {
    if (!r.billId === !r.supplierId) fail('FIELD', 'البند محتاج مورد أو فاتورة، مش الاتنين');
    if (r.billId) find(x, r.billId, 'feed_bill', 'الفاتورة');
    if (!r.name && !r.feedTypeId) fail('FIELD', 'اكتب اسم البند');
    if (r.price && r.amount) fail('FIELD', 'اكتب السعر أو الإجمالي، مش الاتنين');
    if (r.unit && !Object.hasOwn(PER, r.unit)) fail('FIELD', 'الوحدة كيلو أو بالعدد، ومن غيرها طن');
    if (!r.unit !== !r.qty || (r.unit && r.kg)) fail('FIELD', 'اكتب الكمية بوحدة البند');
    if (r.unit && r.feedTypeId) fail('FIELD', 'العلف الجاهز بالطن');
    if (!r.kg && !r.qty && !r.amount) fail('FIELD', 'اكتب الوزن، أو مبلغ الخدمة');
    if (!r.kg && !r.qty && (r.price || r.feedTypeId)) fail('FIELD', 'اكتب الوزن');
    if (r.salePrice && !r.feedTypeId) fail('FIELD', 'سعر البيع للعلف الجاهز بس');
    if (!r.replaces) return;
    const inside = batchesOf(x, r.root), parts = inside.map(b => b.parts.find(p => p.line === r.root));
    if (!r.feedTypeId && x.recs.get(r.replaces).feedTypeId) used('العلف ده اتوزّع منه، فلازم يفضل علف جاهز', movesOf(x, r.root));
    const out = wastesOf(x, r.root);
    if (r.feedTypeId || out.some(w => dimOf(w) !== dimOf(r) || (w.qty && r.unit !== x.recs.get(r.replaces).unit))) used('البند خرج منه هالك، فشكله مايتغيّرش', out);
    if (r.feedTypeId || parts.some(p => !isRest(p) && (dimOf(p) !== dimOf(r) || (p.qty && r.unit !== x.recs.get(r.replaces).unit)))) used('البند داخل تشغيلة، فشكله مايتغيّرش', inside);
    const was = x.recs.get(r.replaces);
    if (!was.feedTypeId && (r.feedTypeId || dimOf(was) !== dimOf(r) || was.unit !== r.unit)) used('البند اتباع منه، فشكله مايتغيّرش', movesOf(x, r.root));
  },
  feed_batch(x, r) {
    const had = new Set(r.replaces ? x.recs.get(r.replaces).parts.map(p => p.line) : []);
    for (const p of r.parts) {
      const l = find(x, p.line, 'feed_line', 'البند');
      const others = [...batchesOf(x, p.line).filter(b => rootOf(b) !== rootOf(r)).map(b => b.parts.find(q => q.line === p.line)), ...wastesOf(x, p.line)], out = soldOf(x, p.line);
      if (out > 0) others.push({ [dimOf(l)]: out });
      const gone = others.some(isRest) ? isRest(p) || !had.has(p.line) : isRest(p) && !had.has(p.line) && others.reduce((t, q) => t + sizeOf(q), 0) >= sizeOf(l);
      const bad = l.feedTypeId ? 'ده علف جاهز، في المخزن على طول' : !isRest(p) && dimOf(p) !== dimOf(l) ? SPLIT[dimOf(l)] : gone && 'البند ده متاخد كله';
      if (bad) fail('PARTS', `${l.name || 'علف'}: ${bad}`, { line: p.line });
    }
    if (!r.kg && r.replaces) used('اتوزّع من التشغيلة دي، فلازم الكمية اللي طلعت', movesOf(x, r.root));
  },
  feed_sale(x, r) {
    const l = materialOf(x, r.source), old = r.replaces && x.recs.get(r.replaces);
    if (!l) needSource(x, r);
    if (l ? !r[dimOf(l)] || (r.kg && r.qty) || r.unit !== l.unit : !r.kg || r.qty || r.unit) fail('FIELD', 'اكتب الكمية بوحدة الصنف');
    if (r.trips && (r.driverId || r.freight || r.routeId)) fail('FIELD', 'اكتب السواقين في الرحلات بس');
    if (!r.driverId !== !r.freight) fail('FIELD', 'السواق وسعر النقل مع بعض');
    if (r.routeId && !r.driverId) fail('FIELD', 'المشوار محتاج سواق');
    for (const t of tripsOf(r)) feedRoute(x, t);
    if (r.replaces) {
      const back = returnsOf(x, r.root), ids = back.map(b => b.id), no = why => fail('RETURN', `التوزيعة عليها مرتجع: ${why}`, { ids });
      if (back.length && r.clientId !== x.recs.get(r.replaces).clientId) no('العميل مايتغيّرش');
      if (back.length && (dimOf(old) !== dimOf(r) || old.unit !== r.unit)) no('وحدة الصنف ماتتغيّرش');
      if (back.reduce((t, b) => t + sizeOf(b), 0) > sizeOf(r)) no('الكمية أقل من اللي رجع');
      if (back.some(b => b.date < r.date)) no('تاريخها بعد تاريخه');
    }
    if (l && !(old?.source === r.source && sizeOf(r) <= sizeOf(old))) {
      const back = r.replaces ? returnsOf(x, r.root).reduce((t, b) => t + sizeOf(b), 0) : 0, max = Math.max(0, roomOf(x, l, r.replaces) + back);
      if (sizeOf(r) > max) fail('MATERIAL', 'الكمية أكبر من اللي فاضل من الخامة', { max });
    }
    sameCycle(x, r);
  },
  feed_sale_trip: tripMark,
  feed_sale_trip_dismiss: tripMark,
  feed_return(x, r) {
    const s = find(x, r.saleId, 'feed_sale', 'التوزيعة'), other = returnsOf(x, r.saleId).filter(b => b.id !== r.replaces);
    if (dimOf(r) !== dimOf(s) || (r.kg && r.qty)) fail('FIELD', 'اكتب الكمية بوحدة الصنف');
    const max = sizeOf(s) - other.reduce((t, b) => t + sizeOf(b), 0);
    if (sizeOf(r) > max) fail('RETURN', 'المرتجع أكتر من اللي أخده', { max });
    if (r.date < s.date) fail('RETURN', 'المرتجع قبل التوزيعة نفسها');
    if (r.replaces && x.recs.get(r.replaces).saleId !== r.saleId) fail('RETURN', 'المرتجع مربوط بتوزيعته. الغيه وسجّله من جديد');
    if (r.replaces) keepBack(x, s, sizeOf(x.recs.get(r.replaces)) - sizeOf(r));
    sameCycle(x, r);
  },
  feed_clear: needSource,
  feed_waste(x, r) {
    const l = find(x, r.line, 'feed_line', 'البند'), old = r.replaces && x.recs.get(r.replaces);
    if (l.feedTypeId) fail('WASTE', 'ده علف جاهز، صفّيه من المخزن');
    if (dimOf(l) === 'amount') fail('WASTE', 'الخدمة مالهاش كمية تخرج');
    if (!r[dimOf(l)] || (r.kg && r.qty)) fail('WASTE', 'اكتب الكمية بوحدة البند');
    if (old && old.line !== r.line) fail('WASTE', 'الهالك مربوط ببنده. الغيه وسجّله من جديد');
    if (r.date < lineDate(x, l)) fail('WASTE', 'الهالك قبل التوريد نفسه');
    if (old && sizeOf(r) <= sizeOf(old)) return;
    const max = Math.max(0, roomOf(x, l, r.replaces));
    if (sizeOf(r) > max) fail('WASTE', 'الكمية أكبر من اللي فاضل من البند', { max });
  },
  feed_order: ownFarm,
  feed_collection: sameCycle,
  feed_trip(x, r) {
    feedRoute(x, r);
    if (r.replaces && x.recs.get(r.replaces).batchId !== r.batchId) fail('FIELD', 'النقل مربوط بتشغيلته. الغيه وسجّله من جديد');
    if (r.batchId && find(x, r.batchId, 'feed_batch', 'التشغيلة').date !== r.date) fail('FIELD', 'يوم النقل من التشغيلة نفسها');
  },
  feed_close(x, r) {
    sameCycle(x, r);
    const { left, count, after } = leftAt(x, accountOf(x, r), keyOf(x, r));
    if (!count) fail('EMPTY', 'مافيش حركات علف في الحساب ده من آخر قفل');
    // خصم أو دفع بعد تاريخ القفل كان على العلف اللي قبله، فالقفل كده هيحسبه مرتين
    let next = 0;
    for (const e of after) if ((next += clientDelta(x, e.r)) < 0) fail('FEED_LATER', `فيه خصم أو دفع أو مرتجع بعد التاريخ ده. اقفل بتاريخ ${e.key[0]} أو بعده`, { date: e.key[0] });
    if (left !== r.amount) fail('CONFIRM', 'أكّد المبلغ اللي اتحاسبتوا عليه', { amount: left });
  },
  feed_deduct(x, r) {
    const st = x.recs.get(r.settlementId);
    if (st?.type !== 'settlement' || x.dead.has(st.id) || st.farmId !== r.farmId || st.date !== r.date) fail('DEDUCT', 'التصفية مش موجودة أو اتلغت');
    if (all(x, d => d.type === 'feed_deduct' && d.settlementId === r.settlementId && !d.farmAccount === !r.farmAccount && d.id !== r.replaces).length) fail('DEDUCT', 'التصفية دي فيها خصم علف من نفس الحساب. عدّله');
    sameCycle(x, r);
    const old = r.replaces && x.recs.get(r.replaces);
    if (old && !old.farmAccount !== !r.farmAccount) fail('DEDUCT', 'الخصم مربوط بحسابه. الغيه وسجّله من جديد');
    if (old?.amount === r.amount) return;
    if (old) deductOpen(x, old);
    const { free } = leftAt(x, accountOf(x, r), keyOf(x, r), r.replaces);
    if (r.amount > free) fail('DEDUCT', 'الخصم أكبر من الباقي عليه من العلف', { max: Math.max(0, free) });
  },
};
// مرتجع خامة رجع لبندها. تقليله أو إلغاؤه بياخد من الفاضل تاني، فلو اتصرف فيه مايتشالش
function keepBack(x, sale, less) {
  const l = sale && materialOf(x, sale.source);
  if (l && less > 0 && less > roomOf(x, l)) fail('MATERIAL', 'الكمية اللي رجعت اتباعت أو دخلت تشغيلة أو خرجت هالك', { max: Math.max(0, roomOf(x, l)) });
}
// اتحاسبتوا على الباقي بعد الخصم، فرجوعه للسمك لوحده بيضيّعه من العلف
function deductOpen(x, d) {
  const c = closeOver(x, d);
  if (c) fail('FEED_CLOSED', `خصم العلف ده جوه دورة علف اتقفلت ${c.date}. الغي قفلها الأول`, { clientId: c.clientId, farmId: c.farmId, closeId: c.id, until: c.date });
}
export function checkFeedVoid(x, t) {
  const root = rootOf(t);
  if (t.type === 'settlement') all(x, r => r.type === 'feed_deduct' && r.settlementId === t.id).forEach(d => deductOpen(x, d));
  if (t.type === 'feed_deduct') deductOpen(x, t);
  if (t.type === 'feed_return') keepBack(x, x.current.get(t.saleId), sizeOf(t));
  if (t.type === 'feed_bill') used('الفاتورة فيها بنود', all(x, r => r.type === 'feed_line' && r.billId === root));
  else if (t.type === 'feed_line') used('البند متاخد في تشغيلة أو اتوزّع منه أو خرج منه هالك', [...batchesOf(x, root), ...movesOf(x, root), ...wastesOf(x, root)]);
  else if (t.type === 'feed_batch') { used('التشغيلة اتوزّع منها', movesOf(x, root)); used('التشغيلة فيها نقل مكونات', haulsOf(x, root)); }
  else if (t.type === 'feed_sale') used('التوزيعة عليها مرتجع. الغيه الأول', returnsOf(x, root));
  else if (t.type === 'feed_close' && closesOf(x, accountOf(x, t)).at(-1).r !== t) fail('FEED_CLOSED', 'آخر قفل بس هو اللي يتلغي');
}
// روابط حركة راجعة من نسخة
export const feedLinks = r => [r.billId, r.batchId, r.source, r.saleId, r.type === 'feed_waste' && r.line, ...(r.parts || []).map(p => p.line)];
