// العمليات: كل دالة ترجّع حركات عملية واحدة، تتحفظ كلها مع بعض. مافيش هنا حفظ ولا تعديل.
import { fail } from './errors.js';
import { rootOf, editTarget, voidTarget } from './rules.js';
import { commissionOf, commissionTarget } from './money.js';

function maker(ctx) {
  const opId = ctx.newId();
  return (type, fields) => {
    const r = { id: ctx.newId(), opId, type, date: ctx.today, createdAt: ctx.now };
    for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null && v !== '') r[k] = v;
    return r;
  };
}
const simple = (type, defaults = () => ({})) => (state, input, ctx) => [maker(ctx)(type, { ...defaults(input), ...input })];

export const sale = simple('sale', () => ({ boxes: 0, amount: 0 }));
export const collect = simple('collection');
export const discount = simple('discount');
export const payFarm = simple('farm_payment');
export const advance = simple('driver_advance');
export const payDriver = simple('driver_payment');
export const payFactory = simple('factory_payment');
export const ice = simple('ice', i => ({ farmPrice: i.supplierPrice }));
export const trip = simple('trip', i => i.farmId ? { farmFare: i.supplierFare } : {});
export const expense = simple('expense');
export const box = simple('box', () => ({ intact: 0, damaged: 0 }));
export const fixBoxes = simple('box_fix');
export const audit = simple('audit');
export const clearDamage = simple('driver_damage_clear');
export const openCash = simple('opening_cash');
export const openBox = simple('opening_box');
export const newSeason = simple('season');
export const lockPeriod = (state, { until }, ctx) => [{ ...maker(ctx)('period_lock', {}), until }];

const ENTITY_FIELDS = ['kind', 'name', 'place', 'phone', 'price', 'fare', 'num', 'den', 'archived', 'deleted'];
export function setEntity(state, input, ctx) {
  const old = state.idx.entities.get(input.entityId) || {};
  const kept = Object.fromEntries(ENTITY_FIELDS.map(k => [k, old[k]]));
  return [maker(ctx)('entity', { ...kept, ...input })];
}
export function removeEntity(state, { entityId }, ctx) {
  const e = state.idx.entities.get(entityId) || fail('PARTY', 'جهة مش موجودة');
  if (state.cash.get(entityId)) fail('BALANCE', `${e.name}: عليها رصيد، أرشفها بدل الحذف`);
  if (state.boxes.get(entityId)?.intact) fail('BALANCE', `${e.name}: معاها بكش، أرشفها بدل الحذف`);
  if (state.driverDamage.get(entityId)) fail('BALANCE', `${e.name}: عليه تالف متابعة، أرشفه بدل الحذف`);
  if (state.cycles.get(entityId)?.sales.length) fail('BALANCE', `${e.name}: ليها دورة مفتوحة، أرشفها بدل الحذف`);
  return setEntity(state, { entityId, deleted: true }, ctx);
}

export function settle(state, input, ctx) {
  const date = input.date || ctx.today;
  const open = (state.cycles.get(input.farmId)?.sales || []).filter(s => s.date <= date);
  if (!open.length) fail('SETTLE', 'مافيش بيعات للتصفية');
  const drafts = open.filter(s => !s.amount);
  if (drafts.length) fail('DRAFTS', `فيه ${drafts.length} بيعة من غير سعر. اكتب سعرها الأول`, { ids: drafts.map(s => s.id) });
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
