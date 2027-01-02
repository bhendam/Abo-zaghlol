// العمليات: كل دالة ترجّع حركات عملية واحدة، تتحفظ كلها مع بعض. مافيش هنا حفظ ولا تعديل.
import { fail } from './errors.js';
import { rootOf, defaultFarmIn, editTarget, voidTarget, checkNext, inCycleOf, termsOf, diffOf, WH } from './rules.js';
import { commissionOf, commissionTarget, farmCharge, ROUND_TO } from './money.js';
import { accountStatement, outsideNow, sameFigures } from './derive.js';
import { isFeed } from './ref.js';
import { tripSuggestions } from './trips.js';
import { pendingCosts, expenseDays, unsortedBoxes } from './alerts.js';
import { settleSuggestion } from './settle.js';
import { maker, filled } from './make.js';
import { askClosed, feedAlso, ownPrice, saleTrips, cancelFeed, deductRec, feedBusy } from './feed-ops.js';
export * from './feed-ops.js';
export { ignoreAlert, showAlert } from './ignore.js';

const simple = (type, defaults = () => ({}), farmRule) => (state, input, ctx) => {
  const i = withFarm(state, input, farmRule);
  return [maker(ctx)(type, { ...defaults(i), ...i })];
};
// النموذج ممكن يبعت العميل بس، فتتاخد مزرعته الافتراضية. اللي بيتسجّل في الحركة هو المزرعة
const farmsOf = (state, clientId) => [...state.idx.entities.values()].filter(e => e.kind === 'farm' && e.clientId === clientId && !e.deleted && !e.archived);
const chooseFarm = farms => fail('CHOOSE_FARM', 'العميل ليه كذا مزرعة، اختار واحدة', { farms: farms.map(f => f.entityId) });
/* active: للبيع والتصفية والمصاريف، المزرعة اللي دورتها مفتوحة قبل الافتراضية */
function withFarm(state, raw, { active = false } = {}) {
  const { clientId, ...input } = filled(raw);
  if (active && clientId && !input.farmId) {
    const on = farmsOf(state, clientId).filter(f => state.cycles.get(f.entityId).open);
    if (on.length > 1) chooseFarm(on);
    if (on.length) return { ...input, farmId: on[0].entityId };
  }
  if (!clientId) return input;
  if (!input.farmId) return { ...input, farmId: defaultFarmIn(state.idx, clientId)?.entityId };
  if (state.idx.entities.get(input.farmId)?.clientId !== clientId) fail('PARTY', 'المزرعة دي مش بتاعة العميل');
  return input;
}

// فتح دورة تطليع لمزرعة. عميل ليه كذا مزرعة: المستخدم هو اللي يختار
export function openCycle(state, raw, ctx) {
  const farms = raw.clientId && !raw.farmId ? farmsOf(state, raw.clientId) : [];
  if (farms.length > 1) chooseFarm(farms);
  return [maker(ctx)('cycle_open', withFarm(state, raw))];
}
const plainSale = simple('sale', () => ({ boxes: 0, amount: 0 }), { active: true });
export const sale = (state, input, ctx, opts) => withCycle(state, plainSale(state, input, ctx)[0], ctx, opts);

/* البيعة محتاجة دورة مفتوحة في تاريخها. من غيرها المستخدم يختار:
   openCycle يفتح دورة من تاريخ البيعة (أو يرجّع بداية المفتوحة)، أو toSettled يكتبها على تصفية دورتها لو كانت منسية منها */
function withCycle(state, rec, ctx, { openCycle, toSettled, acceptNetDelta } = {}) {
  const farm = state.idx.entities.get(rec.farmId);
  if (farm?.kind !== 'farm' || farm.deleted) return [rec]; // rules.js يقول الغلطة
  const now = state.cycles.get(rec.farmId).open, make = maker(ctx);
  const own = s => s.farmId === rec.farmId && inCycleOf(state.idx, state.idx.recs.get(s.id), rec.date);
  if (toSettled) return [{ ...rec, lateTo: toSettled }, ...lateSale(state, rec, state.settlements.find(s => s.id === toSettled && own(s)), make, acceptNetDelta)];
  if (now && now.date <= rec.date) return [rec];
  if (!openCycle) fail('NO_CYCLE', now ? `دورة المزرعة بدأت ${now.date}، والتطليعة قبلها` : 'المزرعة مالهاش دورة مفتوحة. افتح دورة الأول',
    { farmId: rec.farmId, start: now?.date ?? null, settled: (!rec.replaces && state.settlements.findLast(own)?.id) || null });
  const cycle = make('cycle_open', { farmId: rec.farmId, note: now?.note, date: rec.date, ...(now && { replaces: now.id, root: rootOf(now) }) });
  return [{ ...cycle, opId: rec.opId }, rec];
}
function lateSale(state, rec, now, make, accepted) {
  if (!now) fail('SETTLE', 'تاريخ البيعة بره مدة دورة التصفية دي');
  if (!rec.amount) fail('DRAFTS', 'دي تصفية خلصت، فاكتب سعر البيعة الأول');
  return saleFix(state, now, rec, rec.amount, make, accepted);
}
// فرق عمولة وصافي التصفية لما بيعة فيها تزيد أو تنقص
function saleFix(state, now, rec, totalDelta, make, accepted) {
  const st = state.idx.recs.get(now.id), commissionDelta = commissionTarget(termsOf(state.idx, st), now.totalNow + totalDelta) - now.commissionNow, netDelta = totalDelta - commissionDelta;
  if (!netDelta && !commissionDelta) return [];
  if (accepted !== netDelta) askSettled(now, commissionDelta, netDelta);
  return commissionDelta ? [{ ...make('commission_adjust', { settlementId: st.id, farmId: st.farmId, saleRoot: rootOf(rec), amount: commissionDelta }), opId: rec.opId }] : [];
}
const askSettled = (now, commissionDelta, netDelta) => fail('CONFIRM', 'دي متصفّية، والتصفية هتتغيّر وتحتاج تأكيد من تاني',
  { settlementId: now.id, commissionDelta, netDelta, oldNet: now.net, newNet: now.net + netDelta });
export const collect = simple('collection');
export const discount = simple('discount');
export const payFarm = simple('farm_payment');
export const collectFarm = simple('farm_collection'); // تحصيل من العميل لما يبقى عليه فرق
export const advance = simple('driver_advance');
export const payDriver = simple('driver_payment');
export const payFactory = simple('factory_payment');
const plainExpense = simple('expense', undefined, { active: true });
export const expense = (state, input, ctx, opts) => lateFix(state, plainExpense(state, input, ctx), ctx, opts);
// «مافيش تلج النهارده»: علامة لمزرعة في يوم، من غير أي رصيد
export const noIce = simple('ice_dismiss', undefined, { active: true });
export const companyExpense = simple('company_expense');
export const box = simple('box', () => ({ intact: 0, damaged: 0 }));
export const swapBoxes = simple('box_swap', () => ({ intact: 0 }));
export const fixBoxes = simple('box_fix');
// مسئول المخزن بلّغ بالتالف: نفس حركة الوارد بتتقسم سليم وتالف، بتاريخها
export function sortBoxes(state, { id, damaged, ...rest }, ctx) {
  const old = editTarget(state.idx, id);
  if (old.type !== 'box' || !old.unsorted) fail('TARGET', 'الحركة دي متفرزة');
  if (damaged === undefined || damaged === null || damaged === '') fail('FIELD', 'اكتب عدد التالف، أو صفر لو كله سليم');
  if (damaged > old.unsorted) fail('BOX', `التالف أكتر من الإجمالي ${old.unsorted}`);
  return edit(state, { ...rest, id, damaged, intact: old.unsorted - damaged, unsorted: null }, ctx);
}
const plainAudit = simple('audit');
export function audit(state, input, ctx, { acceptPending } = {}) {
  const recs = plainAudit(state, input, ctx), boxes = unsortedBoxes(state).filter(r => r.date <= recs[0].date);
  if (recs[0].loc === WH && boxes.length && !acceptPending) fail('PENDING', 'في المخزن بكش لسه ماتفرزش. افرزه قبل الجرد', { boxes });
  return recs;
}
export const clearDamage = simple('driver_damage_clear');
export const openCash = simple('opening_cash');
export const openBox = simple('opening_box');
// ورقة اتسلّمت أو رصيد اتفقنا عليه: نقطة في السجل. lastId اختياري: آخر حاجة الشاشة كانت عارضاها، ولو السجل سبقها بيترفض
export const deliver = (state, input, ctx) => [maker(ctx)('day_delivery', { lastId: state.lastId, ...input, shape: plain(input.shape) })];
export function agree(state, input, ctx) {
  const date = input.date || ctx.today, { closing, closingBoxes } = accountStatement(state, input.entityId, { to: date });
  const now = { amount: closing, boxes: closingBoxes.intact };
  // لو الشاشة بعتت الرقم اللي الطرفين شافوه، لازم يبقى هو الرصيد
  if ((input.amount ?? closing) !== closing || (input.boxes ?? now.boxes) !== now.boxes) fail('CONFIRM', 'الرصيد مش هو اللي اتفقتوا عليه', now);
  return [maker(ctx)('agreement', { lastId: state.lastId, ...input, ...now, date })];
}
export const setShape = (state, input, ctx) => [maker(ctx)('report_shape', { ...input, shape: plain(input.shape) })];
const plain = v => v === undefined ? v : JSON.parse(JSON.stringify(v));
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
  const input = withFarm(state, raw, { active: true }), factory = state.idx.entities.get(input.factoryId);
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
  const input = withFarm(state, raw, { active: true });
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

export const setSettings = simple('settings');

const ENTITY_FIELDS = ['kind', 'name', 'clientId', 'place', 'phone', 'phones', 'manager', 'price', 'farmPrice', 'business', 'fare', 'farmFare', 'isDefault', 'maker', 'noIce', 'num', 'den', 'archived', 'deleted'];
// ومعاها رصيد البداية لو اتكتب. رصيد العميل الجديد بينزل على مزرعته الافتراضية
export function setEntity(state, { openingCash, openingRecent, openingBoxes, ...input }, ctx) {
  const recs = entityRecs(state, input, ctx), make = maker(ctx), id = (recs[0].kind === 'client' && recs[1] ? recs[1] : recs[0]).entityId;
  const open = (type, fields) => ({ ...make(type, { date: input.date, ...fields }), opId: recs[0].opId });
  if (openingRecent && !openingCash) fail('FIELD', 'اكتب الرصيد الأول، وبعده منه كام من آخر الأيام');
  if (openingCash !== undefined) recs.push(recs[0].kind === 'feed_supplier' ? open('opening_feed', { supplierId: id, amount: openingCash }) : open('opening_cash', { entityId: id, amount: openingCash, recent: openingRecent }));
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
  const id = e.entityId, feed = feedBusy(state, id);
  if (feed) fail('BALANCE', `${e.name}: ${feed}`);
  if (state.cash.get(id)) fail('BALANCE', `${e.name}: عليها رصيد، أرشفها بدل الحذف`);
  if (state.boxes.get(id)?.intact) fail('BALANCE', `${e.name}: معاها بكش، أرشفها بدل الحذف`);
  if (pendingCosts(state, { farmId: id }).ice.length && e.kind === 'farm') fail('BALANCE', `${e.name}: عليها تلج لسه ماتأكدش`);
  if (state.live.some(r => r.type === 'sale' && !r.amount && r.merchantId === id)) fail('BALANCE', `${e.name}: عنده بيعة من غير سعر`);
  if (state.driverDamage.get(id)) fail('BALANCE', `${e.name}: عليه تالف متابعة، أرشفه بدل الحذف`);
  if (state.cycles.get(id)?.open) fail('BALANCE', `${e.name}: ليها دورة مفتوحة. صفّيها أو الغيها الأول`);
}
export function removeEntity(state, { entityId }, ctx) {
  const e = state.idx.entities.get(entityId) || fail('PARTY', 'جهة مش موجودة');
  // العميل يتحذف بمزارعه كلها، ولازم كلها تبقى فاضية
  const all = [e, ...[...state.idx.entities.values()].filter(f => f.kind === 'farm' && f.clientId === entityId && !f.deleted)];
  all.forEach(x => mustBeEmpty(state, x));
  const make = maker(ctx);
  return all.map(x => make('entity', { entityId: x.entityId, ...Object.fromEntries(ENTITY_FIELDS.map(k => [k, x[k]])), deleted: true }));
}

const NO_REASON = 'تعديل عمولة';
export function settle(state, raw, ctx, { acceptPending } = {}) {
  const { costTotal, costReason, feedDeduct, feedDeductFarm, ...input } = withFarm(state, raw, { active: true }), date = input.date || ctx.today, cycle = state.cycles.get(input.farmId);
  const open = cycle?.sales || [], later = open.filter(s => s.date > date);
  if (later.length) fail('LATER_SALES', `التصفية بتقفل الدورة، وفيه ${later.length} بيعة بعد تاريخها`, { ids: later.map(s => s.id), last: open.at(-1).date });
  if (!open.length) fail('SETTLE', 'مافيش بيعات للتصفية');
  if (state.settlements.some(s => s.farmId === input.farmId && s.pending)) fail('RECONFIRM', 'فيه تصفية قديمة للمزرعة اتعدّلت. أكّدها الأول');
  const drafts = open.filter(s => !s.amount);
  if (drafts.length) fail('DRAFTS', `فيه ${drafts.length} بيعة من غير سعر. اكتب سعرها الأول`, { ids: drafts.map(s => s.id) });
  const { ice: waiting, trips } = pendingCosts(state, { farmId: input.farmId, to: date });
  if ((trips.length || waiting.length) && !acceptPending) {
    const what = [waiting.length && `${waiting.length} تلج`, trips.length && `${trips.length} رحلة`].filter(Boolean).join(' و');
    fail('PENDING', `فيه ${what} مستني تأكيد، وتكلفته مش داخلة التصفية`, { ice: waiting, trips });
  }
  const g = settleSuggestion(state, { ...input, date }), make = maker(ctx);
  if (costTotal !== undefined && !(costTotal >= 0)) fail('FIELD', 'مجموع المصاريف مايبقاش سالب');
  const fix = costFix(g, costTotal, { farmId: input.farmId, date, note: costReason }, make);
  const changed = input.commission !== undefined && input.commission !== g.commission;
  const st = make('settlement', { num: g.num, den: g.den, round: ROUND_TO, commission: g.commission, ...input, reason: input.reason?.trim() || (changed ? NO_REASON : undefined), fix: fix[0]?.id, cycleId: rootOf(cycle.open), sales: open.map(rootOf), total: g.total,
    costs: [...g.costs, ...fix].map(rootOf), costTotal: g.costTotal + fix.reduce((t, c) => t + farmCharge(c), 0), autoCommission: g.commission });
  return [...fix, st, ...(feedDeduct ? [deductRec(make, st, feedDeduct)] : []), ...(feedDeductFarm ? [deductRec(make, st, feedDeductFarm, true)] : [])];
}
/* المستخدم غيّر مجموع المصاريف: الفرق بيتسجّل بند باسمه، فالمجموع يفضل مساوي لبنوده. من غير سبب اسمه «فرق مصاريف».
   زيادة = مصروف كان منسي · نقصان = تنازل للمزرعة على حساب الشركة */
const DIFF = 'فرق مصاريف';
function costFix(g, wanted, fields, make) {
  if (wanted === undefined || wanted === g.costTotal) return [];
  const diff = wanted - g.costTotal;
  return [make(diff > 0 ? 'expense' : 'expense_cut', { ...fields, category: diff > 0 ? DIFF : undefined, note: fields.note?.trim() || DIFF, amount: Math.abs(diff) })];
}

// تعديل حركة متصفّية: نحسب الصافي القديم والجديد، ومانسجّلش غير لما المستخدم يوافق على نفس الفرق
function settledFix(state, old, next, make, accepted, opId = next?.opId) {
  const stId = state.idx.covered.get(rootOf(old));
  if (!stId) return [];
  const now = state.settlements.find(s => s.id === stId);
  if (old.type === 'sale') return saleFix(state, now, next || { ...old, opId }, (next?.amount || 0) - old.amount, make, accepted);
  const costs = now.costsNow - farmCharge(old) + ((next && farmCharge(next)) || 0);
  if (costs < 0 && next?.type === 'expense_cut') fail('FIELD', 'مجموع المصاريف مايبقاش سالب');
  const netDelta = now.costsNow - Math.max(0, costs);
  if (netDelta && accepted !== netDelta) askSettled(now, 0, netDelta);
  return lowerCut(state, stId, costs, make);
}
// التنازل مايعدّيش المصاريف اللي فاضلة: لو المجموع نزل تحت الصفر، ينزل هو بالفرق
function lowerCut(state, stId, costs, make) {
  const cut = costs < 0 && diffOf(state.idx, stId);
  if (cut?.type !== 'expense_cut') return [];
  return [cut.amount + costs > 0 ? revise(make, cut, { amount: cut.amount + costs }) : make('void', { voidOf: cut.id })];
}
// نسخة جديدة من حركة، برقم أصلها
function revise(make, old, patch) {
  const { seq, hash, prevHash, id, opId, createdAt, ...body } = old;
  return make(old.type, { ...body, ...patch, replaces: old.id, root: rootOf(old) });
}

/* تعديل العمولة أو النسبة أو مجموع المصاريف على تصفية محفوظة: تصحيح على نفس التصفية، حتى لو فيه دورة أحدث مفتوحة.
   المبعوت بس هو اللي بيتغيّر. بيسأل بالفرق زي تعديل أي حركة متصفّية، وبعده reconfirm بيسأل «اتحاسبنا / لسه في حسابه».
   فرق المصاريف بند واحد للتصفية: بيتعدّل هو، مش بيتزوّد عليه بند تاني */
export function fixSettlement(state, raw, ctx, { acceptNetDelta } = {}) {
  const { id, costTotal = undefined, reason, costReason, ...input } = filled(raw), st = state.idx.recs.get(id), now = state.settlements.find(s => s.id === id);
  if (!now) fail('TARGET', 'التصفية مش موجودة');
  if (!input.num !== !input.den) fail('FIELD', 'النسبة محتاجة الرقمين');
  if (input.commission < 0) fail('FIELD', 'العمولة ماتبقاش سالب');
  if (costTotal < 0) fail('FIELD', 'مجموع المصاريف مايبقاش سالب');
  const terms = termsOf(state.idx, st), num = input.num ?? terms.num, den = input.den ?? terms.den, ratio = num !== terms.num || den !== terms.den;
  const auto = commissionOf(now.totalNow, num, den, st.round), commission = input.commission ?? (ratio ? auto : now.commissionNow), amount = commission - now.commissionNow;
  const make = maker(ctx), fields = { settlementId: id, farmId: st.farmId }, recs = [];
  if (amount || ratio) recs.push({ ...make('commission_adjust', { ...fields, num, den, manual: commission - auto, reason: commission === auto ? undefined : reason?.trim() || now.reason || NO_REASON }), amount });
  if (commission && !now.totalNow) fail('SETTLE', 'التصفية مابقاش فيها بيع، فمالهاش عمولة');
  const costs = costTotal ?? now.costsNow;
  if (costs !== now.costsNow) recs.push(...moveDiff(state, st, now.costDiff + costs - now.costsNow, costReason, make));
  if (!recs.length) fail('EMPTY', 'مافيش حاجة اتغيّرت');
  const netDelta = now.costsNow - costs - amount;
  if (netDelta && acceptNetDelta !== netDelta) askSettled(now, amount, netDelta);
  return recs;
}
// بند فرق المصاريف يبقى wanted (بالسالب = تنازل)
function moveDiff(state, st, wanted, note, make) {
  const old = diffOf(state.idx, st.id), type = wanted > 0 ? 'expense' : 'expense_cut', amount = Math.abs(wanted);
  if (old?.type === type && wanted) return [revise(make, old, { amount, ...(note && { note }) })];
  const recs = old ? [make('void', { voidOf: old.id })] : [];
  if (!wanted) return recs;
  const [rec] = costFix({ costTotal: 0 }, wanted, { farmId: st.farmId, date: st.date, note }, make);
  return [...recs, rec, make('late_cost', { settlementId: st.id, farmId: st.farmId, costRoot: rec.id, diff: true })];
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
  if (charge && acceptNetDelta !== -charge) askSettled(st, 0, -charge);
  return [...recs, { ...maker(ctx)('late_cost', { settlementId: st.id, farmId: c.farmId, costRoot: rootOf(c) }), opId: c.opId }];
}

// تأكيد تصفية اتعدّلت. الجزء اللي كان اتدفع خلاص بيسأل عليه كل مرة:
// acceptClose «اتحاسبنا» بيخرج من الرصيد · keepOpen «لسه في حسابه» بيفضل فيه لحد دفع أو تحصيل. الاتنين بنفس الرقم اللي في السؤال
export function reconfirm(state, { id, note }, ctx, { acceptClose, keepOpen } = {}) {
  const st = state.settlements.find(s => s.id === id) || fail('TARGET', 'التصفية مش موجودة');
  if (!st.pending) fail('TARGET', 'التصفية دي مش محتاجة تأكيد');
  // دفتر قديم وقف على مصاريف بالسالب: التنازل ينزل لحد الصفر مع التأكيد نفسه
  const make = maker(ctx), up = Math.min(0, st.costsNow), repair = lowerCut(state, id, st.costsNow, make), costTotal = st.costsNow - up;
  const fields = { settlementId: id, farmId: st.farmId, total: st.totalNow, commission: st.commissionNow, costTotal, note }, before = state.cash.get(st.farmId) || 0;
  const { now, again } = outsideNow(state.idx, state.live, st, up), { outside, ...pending } = st.pending;
  if (acceptClose !== undefined && keepOpen !== undefined) fail('FIELD', 'اختار واحد: اتحاسبنا، أو لسه في حسابه');
  // دفعة اتعدّلت بعد «اتحاسبنا» والأرقام زي ما هي: اتحاسبنا برضه = مافيش حاجة بتتحرّك · لسه في حسابه = الفرق كله بيرجع
  if (sameFigures(fields, state.idx.confirms.get(id)?.at(-1) || state.idx.recs.get(id))) {
    if (acceptClose !== again && keepOpen !== again) fail('CONFIRM', 'الدفعة اتغيّرت بعد ما اتحاسبتوا. الفرق ده متحاسبين عليه برضه، ولا لسه في حسابه؟', { close: again, ...st.pending, before, after: before });
    return [make('settlement_confirm', { ...fields, closed: keepOpen === undefined ? 0 : -again })];
  }
  // before وafter: رصيد المزرعة لو «اتحاسبنا». لو «لسه في حسابه» يبقى after + close
  if (now && acceptClose !== now && keepOpen !== now) fail('CONFIRM', 'الفرق ده اتحاسبتوا عليه بره البرنامج، ولا لسه في حسابه؟', { close: now, ...pending, newNet: pending.newNet + up, diff: pending.diff + up, before, after: before + up - now });
  return [...repair, make('settlement_confirm', { ...fields, ...(now && keepOpen === now ? { closed: 0, kept: now } : { closed: now }) })];
}
// تغيير الاختيار بعدين. id رقم التأكيد. الرصيد بيتحرّك بالفرق، فالمستخدم يشوفه قبل وبعد ويوافق
export function changeClose(state, { id, keep, note }, ctx, { acceptBalance } = {}) {
  const old = editTarget(state.idx, id);
  if (old.type !== 'settlement_confirm') fail('TARGET', 'ده مش تأكيد تصفية');
  const from = keep ? old.closed : old.kept || 0;
  if (!from) fail('EMPTY', 'الاختيار ده متسجّل كده، أو مافيش فرق');
  const before = state.cash.get(old.farmId) || 0, after = before + (keep ? from : -from);
  if (acceptBalance !== after) fail('CONFIRM', 'رصيد المزرعة هيتغيّر', { before, after });
  return edit(state, { id, ...(note !== undefined && { note }), closed: keep ? 0 : from, kept: keep ? from : null }, ctx);
}

// مسح السعر أو العدد = صفر. أي خانة تانية تتمسح بتتشال من الحركة
const ZERO_IF_BLANK = { sale: ['amount', 'boxes'], box: ['intact', 'damaged'], box_swap: ['intact'] };
export function edit(state, { id, ...patch }, ctx, { acceptNetDelta, openCycle, acceptClosed } = {}) {
  const st = state.idx.recs.get(id);
  if (st?.type === 'settlement' && Object.keys(patch).join() === 'reason') return [maker(ctx)('settlement_reason', { date: st.date, settlementId: id, farmId: st.farmId, reason: patch.reason?.trim() || NO_REASON })];
  const old = editTarget(state.idx, id), make = maker(ctx);
  for (const k of ZERO_IF_BLANK[old.type] || []) if (k in patch) patch[k] = patch[k] || 0;
  const rec = revise(make, old, old.type === 'feed_sale' ? saleTrips(state, old, patch) : patch);
  if (isFeed(old)) { const next = ownPrice(state, rec); askClosed(state, old, next, patch.note, acceptClosed); return [next, ...feedAlso(state, old, rec, make)]; }
  if (old.type === 'sale' && !state.idx.covered.has(rootOf(old))) return withCycle(state, rec, ctx, { openCycle });
  // تلج اتأكد، أو مصروف مفتوح اتنقل ليوم أو مزرعة أو سواق تطليعته متصفّية
  const moved = farmCharge(old) === undefined || ['date', 'farmId', 'driverId'].some(k => rec[k] !== old[k]);
  if (moved && !state.idx.covered.has(rootOf(old))) return lateFix(state, [rec], ctx, { acceptNetDelta });
  // السعر الفاضي والمزرعة الجديدة والتاريخ اللي بره الدورة بيترفضوا في rules.js، فمانسألش عن عمولة تعديل مرفوض
  const willRefuse = rec.farmId !== old.farmId || (old.type === 'sale' && (!rec.amount || !inCycleOf(state.idx, state.idx.recs.get(state.idx.covered.get(rootOf(old))), rec.date)));
  return [rec, ...(willRefuse ? [] : settledFix(state, old, rec, make, acceptNetDelta))];
}

// opId: العملية اللي الشاشة عرضتها، فضغطتين مايتراجعوش عن عمليتين. الأخيرة دلوقتي: state.idx.lastOp
export const undo = (state, { opId }, ctx) => [maker(ctx)('undo', { undoOf: opId })];

export function cancel(state, { id, note }, ctx, { acceptNetDelta, acceptClosed } = {}) {
  const old = voidTarget(state.idx, id), make = maker(ctx);
  if (isFeed(old)) { askClosed(state, old, null, note, acceptClosed); return cancelFeed(state, old, note, make); }
  const rec = make('void', { voidOf: id, note });
  // فرق المصاريف اتعمل مع التصفية، فبيتلغي معاها
  const fix = old.type === 'settlement' && diffOf(state.idx, old.id);
  if (fix) return [rec, make('void', { voidOf: fix.id, note })];
  return [rec, ...settledFix(state, old, null, make, acceptNetDelta, rec.opId)];
}
