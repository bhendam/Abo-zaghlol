// عمليات العلف. كل دالة بترجّع حركات عملية واحدة، زي ops.js. التعديل والإلغاء من edit و cancel نفسهم.
import { fail } from './errors.js';
import { rootOf } from './ref.js';
import { feedTrips } from './feed.js';
import { maker, filled } from './make.js';
import { clientDelta, accountOf, closeOver, needSource, materialOf, amountOf, NO_TRIP } from './feed-rules.js';

const simple = type => (state, input, ctx) => [maker(ctx)(type, input)];
export const openFeed = simple('opening_feed');
export const feedBill = simple('feed_bill');
export const payFeedSupplier = simple('feed_payment');
export const feedOrder = simple('feed_order');
export const feedCollect = simple('feed_collection');
export const feedBatch = (state, input, ctx) => [maker(ctx)('feed_batch', { parts: [], ...filled(input) })];
export const feedLine = (state, input, ctx) => [maker(ctx)('feed_line', { date: state.feed.bills.get(input.billId)?.date, ...filled(input) })];

const usable = e => e && !e.deleted && !e.archived;
const defaultRoute = state => [...state.idx.entities.values()].find(e => e.kind === 'route' && e.business === 'feed' && e.isDefault && usable(e))?.entityId;
// رحلة: النوع الافتراضي وسعره، لو ماتكتبوش
function fare(state, t) {
  const routeId = t.routeId ?? defaultRoute(state);
  return filled({ routeId, freight: t.freight ?? state.idx.entities.get(routeId)?.fare });
}
// trips من الشاشة: القايمة الفاضية بتمسحهم، والناقص من كل رحلة بيتكمّل
const fill = (state, trips) => Array.isArray(trips) ? trips.length ? trips.map(t => t?.driverId ? { ...filled(t), ...fare(state, filled(t)) } : t) : null : trips;
// سواق واحد بالخانات القديمة بيتحفظ رحلة زي غيره. خانات من غير سواق بتفضل عشان القواعد ترفضها
const ONE = ['driverId', 'routeId', 'freight'];
const asTrip = (state, { driverId, routeId, freight, ...rest }) => driverId ? { ...rest, trips: fill(state, [{ driverId, routeId, freight }]) } : { ...rest, routeId, freight };
/* تعديل رحلات توزيعة.
   القديمة أجرتها محسوبة وممكن اتدفعت: طول ما هي بسواق واحد بتفضل كده. ولو بقت بكذا سواق، سواقها القديم بيتأكد معاها (feedAlso) */
export function saleTrips(state, old, patch) {
  if ('trips' in patch) {
    const trips = fill(state, patch.trips), one = old.driverId && trips?.length === 1 && trips[0];
    if (one) return { ...patch, trips: null, driverId: one.driverId, routeId: one.routeId ?? null, freight: one.freight };
    return { driverId: null, routeId: null, freight: null, ...patch, trips };
  }
  if (old.driverId || !ONE.some(k => k in patch)) return patch;
  if (old.trips?.length > 1) return patch; // خانات فاضية من شاشة قديمة مابتمسحش كذا رحلة، والمكتوبة بتترفض
  const { kg, ...was } = old.trips?.[0] || {}, { driverId, routeId, freight, ...rest } = patch;
  return { ...rest, trips: null, ...asTrip(state, filled({ ...was, ...Object.fromEntries(ONE.filter(k => k in patch).map(k => [k, patch[k]])) })) };
}
// سعر الطن من التشغيلة أو البند، وسعر النقل من نوع الرحلة. الاتنين بيتنسخوا هنا، فتغييرهم بعدين مابيلمسش القديم
export function feedSale(state, raw, ctx) {
  const { trips, ...rest } = filled(raw), input = trips === undefined ? asTrip(state, rest) : { ...rest, trips: fill(state, trips) };
  const price = input.price ?? state.feed.sources.get(input.source)?.salePrice;
  const material = materialOf(state.idx, input.source); // خامة: بوحدة بندها، ومالهاش سعر بيع متسجّل
  if (!price) { if (!material) needSource(state.idx, input); fail('FIELD', material ? 'اكتب سعر البيع' : 'اكتب سعر الطن'); }
  return [maker(ctx)('feed_sale', { ...input, price, ...(material?.unit && { unit: material.unit }) })];
}
// رحلة توزيعة. freight بيختار أنهي رحلة لو السواق ليه اتنين، ومابيغيّرش الأجرة: الأجرة بتتعدّل من التوزيعة
const markTrip = (type, make, t) => make(type, { saleId: t.saleId, driverId: t.driverId, routeId: t.routeId, freight: t.freight, date: t.date });
function waiting(state, { saleId, driverId, freight }) {
  return feedTrips(state, { saleId, driverId, status: 'pending' }).find(t => !freight || t.freight === freight) || fail('NO_SUGGESTION', NO_TRIP);
}
export const confirmFeedTrip = (state, raw, ctx) => [{ ...markTrip('feed_sale_trip', maker(ctx), waiting(state, filled(raw))), ...noteOf(raw) }];
export function dismissFeedTrip(state, raw, ctx) {
  const { routeId, ...t } = waiting(state, filled(raw));
  return [{ ...markTrip('feed_sale_trip_dismiss', maker(ctx), t), ...noteOf(raw) }];
}
const noteOf = raw => filled({ note: raw.note });
// التوزيعة اتغيّرت بعد تأكيد رحلتها: الرحلة تبقى زيها، أو تتلغي لو مابقتش فيها
export function fixFeedTrip(state, { id, note }, ctx) {
  const t = feedTrips(state).find(t => t.id === id && ['changed', 'removed'].includes(t.status)) || fail('TARGET', 'الرحلة دي زي توزيعتها'), make = maker(ctx);
  if (t.status === 'removed') return [make('void', { voidOf: id, note })];
  return [again(make, state.idx.recs.get(id), filled({ date: t.date, routeId: t.routeId, freight: t.freight, note }))];
}
// سعر المرتجع لو هو سعر توزيعته مابيتكتبش، فبيفضل ماشي معاها
export function ownPrice(state, r) {
  const { price, ...rest } = r;
  return r.type === 'feed_return' && price === state.idx.current.get(r.saleId)?.price ? rest : r;
}
export const feedReturn = (state, input, ctx) => [maker(ctx)('feed_return', ownPrice(state, { ...filled(input), type: 'feed_return' }))];
// تصفية المخزن باليد: من غير كمية بتشيل كل الفاضل
export function feedClear(state, raw, ctx) {
  const input = filled(raw), left = state.feed.sources.get(input.source)?.left;
  if (!input.kg && left <= 0) fail('EMPTY', 'مافيش فاضل يتصفّى');
  return [maker(ctx)('feed_clear', { kg: left, ...input })];
}
// خامة هلكت أو نقصت ومادخلتش تشغيلة: من غير كمية بتاخد كل الفاضل. التوريد وحساب المورد مابيتغيّروش
export function feedWaste(state, raw, ctx) {
  const input = filled(raw), l = state.feed.lines.get(input.line);
  if (l && !input.kg && !input.qty && l.unit !== 'money' && !l.feedTypeId) {
    if (l.left <= 0) fail('EMPTY', 'مافيش فاضل من البند ده');
    input[l.unit === 'kg' ? 'kg' : 'qty'] = l.left;
  }
  return [maker(ctx)('feed_waste', input)];
}
// رحلة مكونات: على السواق بس، وتمنها في التوريد بيتكتب باليد على المكتب. ومع batchId بتدخل التوريد وتكلفة التشغيلة لوحدها، بيوم التشغيلة
export function feedTrip(state, raw, ctx) {
  const input = { date: state.idx.current.get(raw.batchId)?.date, ...filled(raw) }, routeId = input.routeId ?? (input.fare ? undefined : defaultRoute(state));
  return [maker(ctx)('feed_trip', { ...input, routeId, fare: input.fare ?? state.idx.entities.get(routeId)?.fare })];
}
// المبلغ لازم يطابق الباقي، عشان المستخدم يبقى شاف هو بيقفل على كام
export const closeFeedCycle = (state, input, ctx) => [maker(ctx)('feed_close', { ...input, amount: input.amount ?? 0 })];

// farmAccount: من حساب علف المزرعة اللي اتصفّت، ومن غيره من حساب العميل الشخصي. التصفية ممكن يبقى فيها الاتنين
export const deductRec = (make, st, amount, farmAccount) => make('feed_deduct', { settlementId: st.id, farmId: st.farmId, farmAccount: farmAccount || undefined, date: st.date, amount });
export function feedDeduct(state, { settlementId, amount, farmAccount }, ctx) {
  const st = state.idx.recs.get(settlementId);
  if (st?.type !== 'settlement') fail('DEDUCT', 'التصفية مش موجودة أو اتلغت');
  return [deductRec(maker(ctx), st, amount, farmAccount)];
}

/* تعديل أو إلغاء جوه دورة مقفولة: المستخدم يوافق على الفرق ويكتب السبب. الفرق بيفضل جوه المقفول، ورصيد النهارده مابيتغيّرش */
export function askClosed(state, old, next, reason, accepted) {
  const { idx } = state;
  const close = clientDelta(idx, old) && old.type !== 'feed_deduct' && closeOver(idx, old);
  if (!close || (next && accountOf(idx, next) !== accountOf(idx, old))) return; // القواعد هترفض خروجها من حسابها المقفول
  const back = next && old.type === 'feed_sale' ? followers(state, old).filter(r => closeOver(idx, r) === close) : [];
  const delta = (next ? clientDelta(idx, next) : 0) - clientDelta(idx, old) - back.reduce((t, r) => t + backAt(old, r, next.price) - backAt(old, r, old.price), 0);
  if (!delta) return;
  if (accepted !== delta) fail('CONFIRM', 'دي في دورة علف متقفلة واتحاسبتوا عليها', { clientId: close.clientId, farmId: close.farmId, closeId: close.id, closedOn: close.date, closedDelta: delta });
  if (!reason?.trim()) fail('NOTE', 'اكتب سبب التصحيح');
}
// قيمة مرتجع بسعر معيّن، بوحدة توزيعته
const backAt = (sale, r, price) => amountOf({ kg: r.kg, qty: r.qty, unit: sale.unit, price });
// مرتجعات ماشية مع سعر التوزيعة دي
const followers = (state, sale) => [...state.idx.current.values()].filter(r => r.type === 'feed_return' && r.saleId === rootOf(sale) && r.price === undefined);
function again(make, old, patch, opId) {
  const { seq, hash, prevHash, id, opId: _, createdAt, ...body } = old;
  const r = make(old.type, { ...body, ...patch, replaces: old.id, root: rootOf(old) });
  return opId ? { ...r, opId } : r;
}
const linesOf = (state, bill) => state.feed.bills.get(rootOf(bill))?.lines.map(root => state.idx.current.get(root)) || [];
const haulsIn = (state, batch) => [...state.idx.current.values()].filter(r => r.type === 'feed_trip' && r.batchId === rootOf(batch));
/* حركات بتتعدّل مع الأصل في نفس العملية:
   تاريخ الفاتورة اتغيّر: بنود نفس يومها بتتنقل معاها · تاريخ التشغيلة: نقل مكوناتها معاها · سعر توزيعة مقفولة اتصحّح: مرتجعها اللي في دورة تانية بيثبت على سعره، فرصيدها مايتغيّرش */
export function feedAlso(state, old, next, make) {
  if (old.type === 'feed_bill' && old.date !== next.date) return linesOf(state, old).filter(l => l.date === old.date).map(l => again(make, l, { date: next.date }, next.opId));
  if (old.type === 'feed_batch' && old.date !== next.date) return haulsIn(state, old).map(r => again(make, r, { date: next.date }, next.opId));
  const was = old.type === 'feed_sale' && old.driverId && next.trips?.find(t => t.driverId === old.driverId);
  const counted = was ? [{ ...markTrip('feed_sale_trip', make, { ...was, saleId: rootOf(old), date: next.date }), opId: next.opId }] : [];
  if (old.type === 'feed_sale' && old.price !== next.price) return [...counted, ...followers(state, old).filter(r => closeOver(state.idx, r) !== closeOver(state.idx, old)).map(r => again(make, r, { price: old.price }, next.opId))];
  return counted;
}
export function cancelFeed(state, old, note, make) {
  if (old.type === 'feed_bill') return [...linesOf(state, old), old].map(r => make('void', { voidOf: r.id, note }));
  if (old.type === 'feed_batch') return [...haulsIn(state, old), old].map(r => make('void', { voidOf: r.id, note }));
  // طلب وصل جزء منه: اللي بيتشال هو الباقي، عشان اللي وصل مايتحسبش على طلب تاني
  const order = old.type === 'feed_order' && state.feed.orders.find(o => o.recId === old.id);
  if (order?.delivered) return [make('feed_order', { clientId: old.clientId, farmId: old.farmId, feedTypeId: old.feedTypeId, date: old.date, note: note || old.note, kg: order.delivered, replaces: old.id, root: rootOf(old) })];
  return [make('void', { voidOf: old.id, note })];
}

// ليه الجهة دي ماتتحذفش من ناحية العلف، أو undefined
export function feedBusy(state, id) {
  if (feedTrips(state, { driverId: id, status: 'pending' }).length) return 'ليه رحلة علف مستنية تأكيد';
  const { suppliers, accounts, orders, sources, lines } = state.feed;
  if (suppliers.get(id)) return 'عليها رصيد علف، أرشفها بدل الحذف';
  if ([...accounts.values()].some(a => a.left && (a.clientId === id || a.farmId === id))) return 'عليه علف، أرشفه بدل الحذف';
  if (orders.some(o => o.clientId === id || o.farmId === id || o.feedTypeId === id)) return 'فيه طلب علف مفتوح';
  if ([...sources.values()].some(s => s.feedTypeId === id && s.status !== 'done')) return 'لسه منه في المخزن';
}
