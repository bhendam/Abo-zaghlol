// العمليات: كل دالة ترجّع حركات عملية واحدة، تتحفظ كلها مع بعض. مافيش هنا حفظ ولا تعديل.
import { fail } from './errors.js';
import { rootOf, defaultFarmIn, editTarget, voidTarget } from './rules.js';
import { commissionOf, commissionTarget } from './money.js';
import { tripSuggestions } from './trips.js';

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
function withFarm(state, { clientId, ...input }) {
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
export const ice = simple('ice', i => ({ farmPrice: i.supplierPrice }));
export const expense = simple('expense');
export const box = simple('box', () => ({ intact: 0, damaged: 0 }));
export const fixBoxes = simple('box_fix');
export const audit = simple('audit');
export const clearDamage = simple('driver_damage_clear');
export const openCash = simple('opening_cash');
export const openBox = simple('opening_box');
export const newSeason = simple('season');
export const lockPeriod = (state, { until }, ctx) => [{ ...maker(ctx)('period_lock', {}), until }];

// السعر بيتنسخ من نوع المشوار جوه الرحلة، فتغيير الإعدادات مابيلمسش القديم
export function trip(state, raw, ctx) {
  const input = withFarm(state, raw);
  const route = input.routeId && state.idx.entities.get(input.routeId);
  const supplierFare = input.supplierFare ?? route?.fare;
  if (!supplierFare) fail('FIELD', 'اكتب سعر الرحلة');
  const farmFare = input.farmId ? input.farmFare ?? route?.farmFare ?? supplierFare : input.farmFare;
  return [maker(ctx)('trip', { ...input, supplierFare, farmFare })];
}
function findSuggestion(state, { driverId, farmId, date }, ctx) {
  const day = date || ctx.today;
  return tripSuggestions(state, { driverId, farmId }).find(s => s.date === day) || fail('NO_SUGGESTION', 'الرحلة دي اتأكدت أو اتلغت قبل كده');
}
export function confirmTrip(state, input, ctx) {
  const s = findSuggestion(state, input, ctx);
  return trip(state, { routeId: s.routeId, ...input, date: s.date, suggested: true }, ctx);
}
export function dismissTrip(state, input, ctx) {
  const s = findSuggestion(state, input, ctx);
  return [maker(ctx)('trip_dismiss', { ...input, date: s.date })];
}

const ENTITY_FIELDS = ['kind', 'name', 'clientId', 'place', 'phone', 'price', 'business', 'fare', 'farmFare', 'isDefault', 'num', 'den', 'archived', 'deleted'];
export function setEntity(state, { farmId, farmName, ...input }, ctx) {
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

export function settle(state, raw, ctx, { acceptPendingTrips } = {}) {
  const input = withFarm(state, raw), date = input.date || ctx.today;
  const open = (state.cycles.get(input.farmId)?.sales || []).filter(s => s.date <= date);
  if (!open.length) fail('SETTLE', 'مافيش بيعات للتصفية');
  const drafts = open.filter(s => !s.amount);
  if (drafts.length) fail('DRAFTS', `فيه ${drafts.length} بيعة من غير سعر. اكتب سعرها الأول`, { ids: drafts.map(s => s.id) });
  const trips = tripSuggestions(state, { farmId: input.farmId }).filter(t => t.date <= date);
  if (trips.length && !acceptPendingTrips) fail('PENDING_TRIPS', `فيه ${trips.length} رحلة مستنية تأكيد، وتكلفتها مش داخلة التصفية`, { trips });
  const total = open.reduce((t, s) => t + s.amount, 0);
  const autoCommission = commissionOf(total, input.num, input.den);
  return [maker(ctx)('settlement', { commission: autoCommission, ...input, sales: open.map(rootOf), total, autoCommission })];
}

// لو البيعة متصفّية: نحسب فرق العمولة، ومانسجّلوش غير لما المستخدم يوافق على نفس الرقم
function commissionFix(state, saleRec, newAmount, make, accepted) {
  const stId = state.idx.covered.get(rootOf(saleRec));
  if (saleRec.type !== 'sale' || !stId) return [];
  const st = state.idx.recs.get(stId), now = state.settlements.find(s => s.id === stId);
  const delta = commissionTarget(st, now.totalNow - saleRec.amount + newAmount) - now.commissionNow;
  if (!delta) return [];
  if (accepted !== delta) fail('CONFIRM', 'البيعة متصفّية والعمولة هتتغيّر. وافق على الفرق الأول', { commissionDelta: delta });
  return [make('commission_adjust', { settlementId: stId, farmId: st.farmId, saleRoot: rootOf(saleRec), amount: delta })];
}

export function edit(state, { id, ...patch }, ctx, { acceptCommissionDelta } = {}) {
  const old = editTarget(state.idx, id), make = maker(ctx);
  const { seq, hash, prevHash, id: _, opId, createdAt, ...body } = old;
  const rec = make(old.type, { ...body, ...patch, replaces: old.id, root: rootOf(old) });
  // السعر الفاضي والمزرعة الجديدة بيترفضوا في rules.js، فمانسألش عن عمولة تعديل مرفوض
  const willRefuse = old.type === 'sale' && (!rec.amount || rec.farmId !== old.farmId);
  return [rec, ...(willRefuse ? [] : commissionFix(state, old, rec.amount, make, acceptCommissionDelta))];
}

export function cancel(state, { id, note }, ctx, { acceptCommissionDelta } = {}) {
  const old = voidTarget(state.idx, id), make = maker(ctx);
  return [make('void', { voidOf: id, note }), ...commissionFix(state, old, 0, make, acceptCommissionDelta)];
}
