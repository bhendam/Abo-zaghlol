// العمليات: كل دالة ترجّع حركات عملية واحدة، تتحفظ كلها مع بعض. مافيش هنا حفظ ولا تعديل.
import { fail } from './errors.js';
import { rootOf, defaultFarmIn, editTarget, voidTarget, checkNext } from './rules.js';
import { commissionOf, commissionTarget, farmCharge, outsidePart } from './money.js';
import { statement } from './derive.js';
import { tripSuggestions } from './trips.js';
import { pendingCosts, expenseDays } from './alerts.js';

function maker(ctx) {
  const opId = ctx.newId();
  return (type, fields) => {
    const r = { id: ctx.newId(), opId, type, date: ctx.today, createdAt: ctx.now };
    for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null && v !== '') r[k] = v;
    return r;
  };
}
const simple = (type, defaults = () => ({})) => (state, input, ctx) => {
  const i = withFarm(state, input);
  return [maker(ctx)(type, { ...defaults(i), ...i })];
};
// النموذج ممكن يبعت العميل بس، فتتاخد مزرعته الافتراضية. اللي بيتسجّل في الحركة هو المزرعة
// والخانة الفاضية كأنها ماتبعتتش، فبيعة سعرها فاضي بتبقى مسودة
const filled = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
function withFarm(state, raw) {
  const { clientId, ...input } = filled(raw);
  if (!clientId) return input;
  if (!input.farmId) return { ...input, farmId: defaultFarmIn(state.idx, clientId)?.entityId };
  if (state.idx.entities.get(input.farmId)?.clientId !== clientId) fail('PARTY', 'المزرعة دي مش بتاعة العميل');
  return input;
}

export const sale = simple('sale', () => ({ boxes: 0, amount: 0 }));
export const collect = simple('collection');
export const discount = simple('discount');
export const payFarm = simple('farm_payment');
export const advance = simple('driver_advance');
export const payDriver = simple('driver_payment');
export const payFactory = simple('factory_payment');
const plainExpense = simple('expense');
export const expense = (state, input, ctx, opts) => lateFix(state, plainExpense(state, input, ctx), ctx, opts);
export const companyExpense = simple('company_expense');
export const box = simple('box', () => ({ intact: 0, damaged: 0 }));
export const fixBoxes = simple('box_fix');
export const audit = simple('audit');
export const clearDamage = simple('driver_damage_clear');
export const openCash = simple('opening_cash');
export const openBox = simple('opening_box');
export const newSeason = simple('season');
export const lockPeriod = (state, { until }, ctx) => [{ ...maker(ctx)('period_lock', {}), until }];

// سماح: يقفل الباقي كله. المبلغ لازم يطابق الرصيد، عشان المستخدم يبقى شاف هو سايب كام
export function forgive(state, input, ctx) {
  const open = state.live.filter(r => r.type === 'sale' && !r.amount && r.merchantId === input.entityId);
  if (open.length) fail('DRAFTS', 'عنده بيعة من غير سعر، فالباقي لسه مش كامل', { ids: open.map(r => r.id) });
  const left = state.cash.get(input.entityId) || 0;
  const rec = maker(ctx)('forgive', { ...input, amount: left });
  if (left && rec.note && input.amount !== left) fail('CONFIRM', 'أكّد المبلغ اللي هيتقفل', { amount: left });
  return [rec];
}

// السعرين بييجوا من بيانات المصنع ويتنسخوا جوه الحركة، فتغييرهم بعدين مابيلمسش القديم
// التسجيل على المصنع بس. المزرعة بتتحمّل بيه لما confirmIce يتعمل
export function ice(state, raw, ctx) {
  const input = withFarm(state, raw), factory = state.idx.entities.get(input.factoryId);
  const supplierPrice = input.supplierPrice ?? factory?.price;
  if (factory && !supplierPrice) fail('FIELD', 'سجّل سعر الشراء في بيانات المصنع');
  return [maker(ctx)('ice', { ...input, supplierPrice, farmPrice: input.farmPrice ?? factory?.farmPrice ?? supplierPrice })];
}
// تأكيد التلج على المزرعة: نسخة جديدة من نفس الحركة، فلو العدد اتغيّر هنا بيتغيّر عند المصنع كمان
export function confirmIce(state, input, ctx, opts) {
  const old = editTarget(state.idx, input.id);
  if (old.type !== 'ice') fail('TARGET', 'دي مش حركة تلج');
  if (old.confirmed) fail('TARGET', 'التلج ده متأكد');
  return edit(state, { ...input, confirmed: true }, ctx, opts);
}
// زرار تأكيد مصاريف المزرعة في يوم: بيحفظ هي كانت إيه وقت التأكيد، ومابيغيّرش أي رصيد
export function confirmDay(state, raw, ctx) {
  const input = withFarm(state, raw), date = input.date || ctx.today;
  const d = expenseDays(state, { farmId: input.farmId }).find(x => x.date === date);
  if (d && (d.pending.ice.length || d.pending.trips.length)) fail('PENDING', 'فيه تلج أو رحلة لسه ماتأكدوش في اليوم ده', d.pending);
  if (!d) fail('EMPTY', 'مافيش مصاريف في اليوم ده');
  if (d.status === 'confirmed') fail('EMPTY', 'مافيش جديد من آخر تأكيد');
  return [maker(ctx)('day_confirm', { ...input, date, items: d.items })];
}

// السعر بيتنسخ من نوع المشوار جوه الرحلة، فتغيير الإعدادات مابيلمسش القديم
export function trip(state, raw, ctx, opts) {
  const input = withFarm(state, raw);
  const route = input.routeId && state.idx.entities.get(input.routeId);
  const supplierFare = input.supplierFare ?? route?.fare;
  if (!supplierFare) fail('FIELD', 'اكتب سعر الرحلة');
  const farmFare = input.farmId ? input.farmFare ?? route?.farmFare ?? supplierFare : input.farmFare;
  return lateFix(state, [maker(ctx)('trip', { ...input, supplierFare, farmFare })], ctx, opts);
}
function findSuggestion(state, { driverId, farmId, date }, ctx) {
  const day = date || ctx.today;
  return tripSuggestions(state, { driverId, farmId }).find(s => s.date === day) || fail('NO_SUGGESTION', 'الرحلة دي اتأكدت أو اتلغت قبل كده');
}
export function confirmTrip(state, input, ctx, opts) {
  const s = findSuggestion(state, input, ctx);
  return trip(state, { routeId: s.routeId, ...input, date: s.date, suggested: true }, ctx, opts);
}
export function dismissTrip(state, input, ctx) {
  const s = findSuggestion(state, input, ctx);
  return [maker(ctx)('trip_dismiss', { ...input, date: s.date })];
}

// الحقل الفاضي هنا معناه «امسحه»، فمابيعدّيش على maker
export function setCompany(state, input, ctx) {
  if (input.name !== undefined && !String(input.name).trim()) fail('FIELD', 'اسم الشركة فاضي');
  return [{ ...maker(ctx)('company', {}), ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) }];
}

const ENTITY_FIELDS = ['kind', 'name', 'clientId', 'place', 'phone', 'price', 'farmPrice', 'business', 'fare', 'farmFare', 'isDefault', 'num', 'den', 'archived', 'deleted'];
// ومعاها رصيد البداية لو اتكتب. رصيد العميل الجديد بينزل على مزرعته الافتراضية
export function setEntity(state, { openingCash, openingBoxes, ...input }, ctx) {
  const recs = entityRecs(state, input, ctx), make = maker(ctx), id = (recs[0].kind === 'client' && recs[1] ? recs[1] : recs[0]).entityId;
  const open = (type, fields) => ({ ...make(type, { date: input.date, ...fields }), opId: recs[0].opId });
  if (openingCash !== undefined) recs.push(open('opening_cash', { entityId: id, amount: openingCash }));
  if (openingBoxes !== undefined) recs.push(open('opening_box', { loc: id, intact: openingBoxes }));
  return recs;
}
function entityRecs(state, { farmId, farmName, ...input }, ctx) {
  const isNew = !state.idx.entities.has(input.entityId);
  if ((farmId || farmName) && !(isNew && input.kind === 'client')) fail('FIELD', 'المزرعة الافتراضية بتتكتب مع عميل جديد بس');
  const old = state.idx.entities.get(input.entityId) || {};
  const kept = Object.fromEntries(ENTITY_FIELDS.map(k => [k, old[k]]));
  const make = maker(ctx), rec = make('entity', { ...kept, ...input });
  if (isNew && rec.kind === 'client') return [rec, make('entity', { entityId: farmId || ctx.newId(), kind: 'farm', clientId: rec.entityId, name: farmName || rec.name, isDefault: true })];
  if (!rec.isDefault) return [rec];
  // افتراضي واحد لكل نشاط ولكل عميل: القديم يتشال في نفس العملية
  const others = [...state.idx.entities.values()].filter(e => e.isDefault && e.kind === rec.kind && e.business === rec.business && e.clientId === rec.clientId && e.entityId !== rec.entityId);
  return [rec, ...others.map(e => make('entity', { entityId: e.entityId, ...Object.fromEntries(ENTITY_FIELDS.map(k => [k, e[k]])), isDefault: false }))];
}
function mustBeEmpty(state, e) {
  const id = e.entityId;
  if (state.cash.get(id)) fail('BALANCE', `${e.name}: عليها رصيد، أرشفها بدل الحذف`);
  if (state.boxes.get(id)?.intact) fail('BALANCE', `${e.name}: معاها بكش، أرشفها بدل الحذف`);
  if (pendingCosts(state, { farmId: id }).ice.length && e.kind === 'farm') fail('BALANCE', `${e.name}: عليها تلج لسه ماتأكدش`);
  if (state.live.some(r => r.type === 'sale' && !r.amount && r.merchantId === id)) fail('BALANCE', `${e.name}: عنده بيعة من غير سعر`);
  if (state.driverDamage.get(id)) fail('BALANCE', `${e.name}: عليه تالف متابعة، أرشفه بدل الحذف`);
  if (state.cycles.get(id)?.sales.length) fail('BALANCE', `${e.name}: ليها دورة مفتوحة، أرشفها بدل الحذف`);
}
export function removeEntity(state, { entityId }, ctx) {
  const e = state.idx.entities.get(entityId) || fail('PARTY', 'جهة مش موجودة');
  // العميل يتحذف بمزارعه كلها، ولازم كلها تبقى فاضية
  const all = [e, ...[...state.idx.entities.values()].filter(f => f.kind === 'farm' && f.clientId === entityId && !f.deleted)];
  all.forEach(x => mustBeEmpty(state, x));
  const make = maker(ctx);
  return all.map(x => make('entity', { entityId: x.entityId, ...Object.fromEntries(ENTITY_FIELDS.map(k => [k, x[k]])), deleted: true }));
}

export function settle(state, raw, ctx, { acceptPending } = {}) {
  const input = withFarm(state, raw), date = input.date || ctx.today;
  const open = (state.cycles.get(input.farmId)?.sales || []).filter(s => s.date <= date);
  if (!open.length) fail('SETTLE', 'مافيش بيعات للتصفية');
  if (state.settlements.some(s => s.farmId === input.farmId && s.pending)) fail('RECONFIRM', 'فيه تصفية قديمة للمزرعة اتعدّلت. أكّدها الأول');
  const drafts = open.filter(s => !s.amount);
  if (drafts.length) fail('DRAFTS', `فيه ${drafts.length} بيعة من غير سعر. اكتب سعرها الأول`, { ids: drafts.map(s => s.id) });
  const { ice: waiting, trips } = pendingCosts(state, { farmId: input.farmId, to: date });
  if ((trips.length || waiting.length) && !acceptPending) {
    const what = [waiting.length && `${waiting.length} تلج`, trips.length && `${trips.length} رحلة`].filter(Boolean).join(' و');
    fail('PENDING', `فيه ${what} مستني تأكيد، وتكلفته مش داخلة التصفية`, { ice: waiting, trips });
  }
  const total = open.reduce((t, s) => t + s.amount, 0);
  const costs = state.cycles.get(input.farmId).costs.filter(c => c.date <= date);
  const autoCommission = commissionOf(total, input.num, input.den);
  return [maker(ctx)('settlement', { commission: autoCommission, ...input, sales: open.map(rootOf), total, costs: costs.map(rootOf), costTotal: costs.reduce((t, c) => t + farmCharge(c), 0), autoCommission })];
}

// تعديل حركة متصفّية: نحسب الصافي القديم والجديد، ومانسجّلش غير لما المستخدم يوافق على نفس الفرق
function settledFix(state, old, next, make, accepted) {
  const stId = state.idx.covered.get(rootOf(old));
  if (!stId) return [];
  const st = state.idx.recs.get(stId), now = state.settlements.find(s => s.id === stId), sale = old.type === 'sale';
  const totalDelta = sale ? (next?.amount || 0) - old.amount : 0;
  const costDelta = sale ? 0 : ((next && farmCharge(next)) || 0) - farmCharge(old);
  const commissionDelta = sale ? commissionTarget(st, now.totalNow + totalDelta) - now.commissionNow : 0;
  const netDelta = totalDelta - commissionDelta - costDelta;
  if (!netDelta && !commissionDelta) return [];
  if (accepted !== netDelta) fail('CONFIRM', 'الحركة دي متصفّية، والتصفية هتتغيّر وتحتاج تأكيد من تاني', { settlementId: stId, commissionDelta, netDelta, oldNet: now.net, newNet: now.net + netDelta });
  return commissionDelta ? [make('commission_adjust', { settlementId: stId, farmId: st.farmId, saleRoot: rootOf(old), amount: commissionDelta })] : [];
}

/* مصروف اتكتب على تطليعة متصفّية بيتحسب في تصفيتها هي، بنفس تنبيه التعديل.
   تطليعته: بيعات يومه ومزرعته، وبتاعة سواقه لو معروف. لو فيها بيع لسه مفتوح يبقى للدورة المفتوحة. */
function lateFix(state, recs, ctx, { acceptNetDelta } = {}) {
  const c = recs[0], charge = farmCharge(c);
  if (charge === undefined) return recs;
  const day = state.live.filter(r => r.type === 'sale' && r.farmId === c.farmId && r.date === c.date);
  const own = day.filter(r => c.driverId && r.driverId === c.driverId);
  const stIds = (own.length ? own : day).map(r => state.idx.covered.get(rootOf(r)));
  if (!stIds.length || stIds.includes(undefined)) return recs;
  checkNext(state.idx, c); // غلطة في النموذج تتقال قبل سؤال التصفية
  const st = state.settlements.findLast(s => stIds.includes(s.id));
  if (charge && acceptNetDelta !== -charge) fail('CONFIRM', 'التطليعة دي متصفّية، والتصفية هتتغيّر وتحتاج تأكيد من تاني', { settlementId: st.id, commissionDelta: 0, netDelta: -charge, oldNet: st.net, newNet: st.net - charge });
  return [...recs, { ...maker(ctx)('late_cost', { settlementId: st.id, farmId: c.farmId, costRoot: rootOf(c) }), opId: c.opId }];
}

// تأكيد تصفية اتعدّلت. الجزء اللي كان اتدفع خلاص بيتقفل على إنه اتحاسب بره البرنامج
export function reconfirm(state, { id, note }, ctx, { acceptClose } = {}) {
  const st = state.settlements.find(s => s.id === id) || fail('TARGET', 'التصفية مش موجودة');
  if (!st.pending) fail('TARGET', 'التصفية دي مش محتاجة تأكيد');
  const stages = []; // [الباقي بعد كل تصفية وبعد المدفوعات اللي وراها]
  for (const r of statement(state, st.farmId)) {
    if (r.id === id || (stages.length && r.type === 'settlement')) stages.push(r.after);
    else if (stages.length && r.settlementId) stages[stages.length - 1] = r.after;
    else if (stages.length && r.type === 'farm_payment') stages[stages.length - 1] += r.amount;
  }
  const closed = outsidePart(st.pending.diff, stages);
  if (closed && acceptClose !== closed) fail('CONFIRM', 'أكّد إن الفرق ده اتحاسب مع العميل بره البرنامج', { close: closed, ...st.pending });
  return [maker(ctx)('settlement_confirm', { settlementId: id, farmId: st.farmId, total: st.totalNow, commission: st.commissionNow, costTotal: st.costsNow, closed, note })];
}

// مسح السعر أو العدد = صفر. أي خانة تانية تتمسح بتتشال من الحركة
const ZERO_IF_BLANK = { sale: ['amount', 'boxes'], box: ['intact', 'damaged'] };
export function edit(state, { id, ...patch }, ctx, { acceptNetDelta } = {}) {
  const old = editTarget(state.idx, id), make = maker(ctx);
  const { seq, hash, prevHash, id: _, opId, createdAt, ...body } = old;
  for (const k of ZERO_IF_BLANK[old.type] || []) if (k in patch) patch[k] = patch[k] || 0;
  const rec = make(old.type, { ...body, ...patch, replaces: old.id, root: rootOf(old) });
  // تلج اتأكد، أو مصروف مفتوح اتنقل ليوم أو مزرعة أو سواق تطليعته متصفّية
  const moved = farmCharge(old) === undefined || ['date', 'farmId', 'driverId'].some(k => rec[k] !== old[k]);
  if (moved && !state.idx.covered.has(rootOf(old))) return lateFix(state, [rec], ctx, { acceptNetDelta });
  // السعر الفاضي والمزرعة الجديدة بيترفضوا في rules.js، فمانسألش عن عمولة تعديل مرفوض
  const willRefuse = rec.farmId !== old.farmId || (old.type === 'sale' && !rec.amount);
  return [rec, ...(willRefuse ? [] : settledFix(state, old, rec, make, acceptNetDelta))];
}

export function cancel(state, { id, note }, ctx, { acceptNetDelta } = {}) {
  const old = voidTarget(state.idx, id), make = maker(ctx);
  return [make('void', { voidOf: id, note }), ...settledFix(state, old, null, make, acceptNetDelta)];
}
