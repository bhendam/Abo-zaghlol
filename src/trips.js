// اقتراح رحلة السواق من التطليع. محسوب من السجل كل مرة، ومابيحرّكش أي رصيد قبل التأكيد.
import { WH } from './rules.js';

const keyOf = r => [r.date, r.driverId, r.farmId].join('|');

export function defaultRoute(state, business) {
  for (const e of state.idx.entities.values()) if (e.kind === 'route' && e.business === business && e.isDefault && !e.deleted && !e.archived) return e;
}

// تطليعة التلج أو المصروف: بتاعة سواقه، أو الوحيدة في يوم المزرعة. لو أكتر من واحدة مانخمّنش (undefined)
const dayOf = r => r.date + '|' + r.farmId;
function byDay(all) {
  const m = new Map();
  for (const l of all) m.set(dayOf(l), [...(m.get(dayOf(l)) || []), l]);
  return m;
}
const isCost = r => r.type === 'ice' || r.type === 'expense';
function loadOfCost(r, days) {
  const day = days.get(dayOf(r)) || [];
  return (r.driverId && day.find(l => l.driverId === r.driverId)) || (day.length === 1 ? day[0] : undefined);
}
// تلج أو مصروف يومه فيه كذا تطليعة ومش معروف بتاع أنهي. المستخدم يختار بإنه يكتب سواقه
export function unassignedCosts(state, { farmId } = {}) {
  const days = byDay(loads(state));
  return state.live.filter(r => isCost(r) && (!farmId || r.farmId === farmId)
    && days.has(dayOf(r)) && !loadOfCost(r, days));
}

// مرات التطليع: بيعات نفس اليوم ونفس المزرعة ونفس السواق تطليعة واحدة، حتى لو اتوزّعت على كذا مبيع
export function loads(state, { clientId, farmId, driverId, from, to } = {}) {
  const trips = new Map(), out = new Map();
  for (const r of state.live) {
    if (r.type === 'trip' && r.farmId) trips.set(keyOf(r), 'confirmed');
    else if (r.type === 'trip_dismiss' && !trips.has(keyOf(r))) trips.set(keyOf(r), 'dismissed');
  }
  for (const r of state.live) {
    if (r.type !== 'sale') continue;
    const owner = state.idx.entities.get(r.farmId).clientId;
    const k = keyOf(r);
    const l = out.get(k) || { date: r.date, clientId: owner, farmId: r.farmId, driverId: r.driverId, sales: [], ice: [], iceQty: 0, expenses: [], expenseTotal: 0, boxes: 0, amount: 0, drafts: 0, trip: r.driverId ? trips.get(k) || 'pending' : 'none' };
    l.sales.push(r.id); l.boxes += r.boxes; l.amount += r.amount;
    if (!r.amount) l.drafts++;
    out.set(k, l);
  }
  const days = byDay(out.values());
  for (const r of state.live) {
    const l = isCost(r) && loadOfCost(r, days);
    if (!l) continue;
    if (r.type === 'ice') { l.ice.push(r.id); l.iceQty += r.qty; } else { l.expenses.push(r.id); l.expenseTotal += r.amount; }
  }
  return [...out.values()].filter(l => (!clientId || l.clientId === clientId) && (!farmId || l.farmId === farmId)
    && (!driverId || l.driverId === driverId) && (!from || l.date >= from) && (!to || l.date <= to));
}

// التطليعات اللي رحلتها لسه مستنية تأكيد، ومعاها النوع الافتراضي وسعره
export function tripSuggestions(state, filter) {
  const route = defaultRoute(state, 'fish');
  return loads(state, filter).filter(l => l.trip === 'pending')
    .map(({ trip, ...l }) => ({ ...l, routeId: route?.entityId, supplierFare: route?.fare, farmFare: route?.farmFare ?? route?.fare }));
}

// رحلات اتأكدت من اقتراح، وبعدها البيعة اتلغت أو سواقها أو مزرعتها أو يومها اتغيّر
export function tripWarnings(state) {
  const loads = new Set(state.live.filter(r => r.type === 'sale' && r.driverId).map(keyOf));
  return state.live.filter(r => r.type === 'trip' && r.suggested && !loads.has(keyOf(r)));
}

// اقتراح التلج في التطليع: آخر مصنع للمزرعة وسعر العميل بس (سعر الشراء بيتاخد من المصنع وقت الحفظ). العدد يكتبه المستخدم، و recorded اللي اتسجّل للمزرعة في اليوم ده
/* أيام فيها تطليع لمزرعة ومافيش تلج متسجّل عليها، ولا «مافيش تلج». مرة لكل مزرعة في اليوم.
   تلج منسي = فلوس ضايعة، فبيفضل ظاهر لحد ما المستخدم يرد. مابيمنعش حاجة ومالوش رقم */
// «مابتاخدش تلج» على المزرعة اتشالت (المالك 2027-01-01: كل المزارع بتاخد تلج وقت التطليع، و«مافيش تلج» لليوم بس).
// العلامة مابتتمسحش من السجل ولا من النسخ، وبتسكّت بس أيام البيع لحد اليوم ده، عشان الأيام القديمة ماتطلعش فجأة
export const NO_ICE_END = '2027-01-01';
export function iceMissing(state) {
  const key = r => r.date + '|' + r.farmId, answered = new Set(state.live.filter(r => r.type === 'ice' || r.type === 'ice_dismiss').map(key)), days = new Map();
  for (const r of state.live) if (r.type === 'sale' && !answered.has(key(r)) && !(state.idx.entities.get(r.farmId).noIce && r.date <= NO_ICE_END)) days.set(key(r), { farmId: r.farmId, date: r.date });
  return [...days.values()];
}
export function iceSuggestion(state, farmId, date) {
  const usable = [...state.idx.entities.values()].filter(e => e.kind === 'factory' && !e.deleted && !e.archived);
  const past = state.live.filter(r => r.type === 'ice' && usable.some(e => e.entityId === r.factoryId));
  const last = past.findLast(r => r.farmId === farmId) || past.at(-1);
  const f = last ? state.idx.entities.get(last.factoryId) : usable.length === 1 ? usable[0] : undefined;
  const recorded = state.live.reduce((t, r) => r.type === 'ice' && r.farmId === farmId && r.date === date ? t + r.qty : t, 0);
  const none = !recorded && state.live.some(r => r.type === 'ice_dismiss' && r.farmId === farmId && r.date === date);
  return { factoryId: f?.entityId, farmPrice: f?.farmPrice ?? f?.price, recorded, none };
}

// سواق التطليع المقترح: بتاع آخر صادر بكش للمزرعة في نفس اليوم. اقتراح بس، والمستخدم يشيله أو يغيّره
export const driverSuggestion = (state, farmId, date) => state.live.findLast(r => {
  const d = r.type === 'box' && r.from === WH && r.to === farmId && r.date === date && r.driverId && state.idx.entities.get(r.driverId);
  return d && !d.archived && !d.deleted;
})?.driverId;
