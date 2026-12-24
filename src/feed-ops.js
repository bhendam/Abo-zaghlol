// عمليات العلف. كل دالة بترجّع حركات عملية واحدة، زي ops.js. التعديل والإلغاء من edit و cancel نفسهم.
import { fail } from './errors.js';
import { rootOf } from './ref.js';
import { maker, filled } from './make.js';
import { clientDelta, clientOf, closeOver, needSource } from './feed-rules.js';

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
// سعر الطن من التشغيلة أو البند، وسعر النقل من نوع الرحلة. الاتنين بيتنسخوا هنا، فتغييرهم بعدين مابيلمسش القديم
export function feedSale(state, raw, ctx) {
  const input = filled(raw), routeId = input.routeId ?? (input.driverId ? defaultRoute(state) : undefined);
  const price = input.price ?? state.feed.sources.get(input.source)?.salePrice;
  if (!price) { needSource(state.idx, input); fail('FIELD', 'اكتب سعر الطن'); }
  return [maker(ctx)('feed_sale', { ...input, price, routeId, freight: input.freight ?? (input.driverId ? state.idx.entities.get(routeId)?.fare : undefined) })];
}
export function feedReturn(state, raw, ctx) {
  const input = filled(raw);
  return [maker(ctx)('feed_return', { ...input, price: input.price ?? state.idx.current.get(input.saleId)?.price })];
}
// تصفية المخزن باليد: من غير كمية بتشيل كل الفاضل
export function feedClear(state, raw, ctx) {
  const input = filled(raw), left = state.feed.sources.get(input.source)?.left;
  if (!input.kg && left <= 0) fail('EMPTY', 'مافيش فاضل يتصفّى');
  return [maker(ctx)('feed_clear', { kg: left, ...input })];
}
// رحلة مكونات: على السواق بس. تمنها في التوريد بيتكتب باليد على المكتب
export function feedTrip(state, raw, ctx) {
  const input = filled(raw), routeId = input.routeId ?? (input.fare ? undefined : defaultRoute(state));
  return [maker(ctx)('feed_trip', { ...input, routeId, fare: input.fare ?? state.idx.entities.get(routeId)?.fare })];
}
// المبلغ لازم يطابق الباقي، عشان المستخدم يبقى شاف هو بيقفل على كام
export const closeFeedCycle = (state, input, ctx) => [maker(ctx)('feed_close', { ...input, amount: input.amount ?? 0 })];

export const deductRec = (make, st, amount) => make('feed_deduct', { settlementId: st.id, farmId: st.farmId, date: st.date, amount });
export function feedDeduct(state, { settlementId, amount }, ctx) {
  const st = state.idx.recs.get(settlementId);
  if (st?.type !== 'settlement') fail('DEDUCT', 'التصفية مش موجودة أو اتلغت');
  return [deductRec(maker(ctx), st, amount)];
}

/* تعديل أو إلغاء جوه دورة مقفولة: المستخدم يوافق على الفرق ويكتب السبب. الفرق بيفضل جوه المقفول، ورصيد النهارده مابيتغيّرش */
export function askClosed(state, old, next, reason, accepted) {
  const close = clientDelta(old) && closeOver(state.idx, old);
  if (!close || (next && clientOf(state.idx, next) !== clientOf(state.idx, old))) return; // القواعد هترفض تغيير العميل
  const delta = (next ? clientDelta(next) : 0) - clientDelta(old);
  if (!delta) return;
  if (accepted !== delta) fail('CONFIRM', 'دي في دورة علف متقفلة واتحاسبتوا عليها', { clientId: close.clientId, closeId: close.id, closedOn: close.date, closedDelta: delta });
  if (!reason?.trim()) fail('NOTE', 'اكتب سبب التصحيح');
}
const linesOf = (state, bill) => state.feed.bills.get(rootOf(bill))?.lines.map(root => state.idx.current.get(root)) || [];
// تاريخ الفاتورة اتغيّر: بنود نفس يومها بتتنقل معاها
export function billMoves(state, old, next, make) {
  if (old.type !== 'feed_bill' || old.date === next.date) return [];
  return linesOf(state, old).filter(l => l.date === old.date).map(l => {
    const { seq, hash, prevHash, id, opId, createdAt, ...body } = l;
    return { ...make('feed_line', { ...body, date: next.date, replaces: l.id, root: rootOf(l) }), opId: next.opId };
  });
}
export function cancelFeed(state, old, note, make) {
  if (old.type === 'feed_bill') return [...linesOf(state, old), old].map(r => make('void', { voidOf: r.id, note }));
  // طلب وصل جزء منه: اللي بيتشال هو الباقي، عشان اللي وصل مايتحسبش على طلب تاني
  const order = old.type === 'feed_order' && state.feed.orders.find(o => o.recId === old.id);
  if (order?.delivered) return [make('feed_order', { clientId: old.clientId, feedTypeId: old.feedTypeId, date: old.date, note: note || old.note, kg: order.delivered, replaces: old.id, root: rootOf(old) })];
  return [make('void', { voidOf: old.id, note })];
}

// ليه الجهة دي ماتتحذفش من ناحية العلف، أو undefined
export function feedBusy(state, id) {
  const { suppliers, clients, orders, sources, lines } = state.feed;
  if (suppliers.get(id)) return 'عليها رصيد علف، أرشفها بدل الحذف';
  if (clients.get(id)?.left) return 'عليه علف، أرشفه بدل الحذف';
  if (orders.some(o => o.clientId === id || o.feedTypeId === id)) return 'فيه طلب علف مفتوح';
  if ([...sources.values()].some(s => s.feedTypeId === id && s.status !== 'done')) return 'لسه منه في المخزن';
}
