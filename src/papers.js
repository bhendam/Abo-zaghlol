// ورق اتسلّم أو اتراجع مع جهة: الأرقام القديمة بتتحسب من السجل لحد نقطته، ومابتتخزّنش نسخة منها.
import { fail } from './errors.js';
import { canon } from './chain.js';
import { derive, accountStatement } from './derive.js';
import { rootOf, WH } from './rules.js';
import { localDay } from './dates.js';
import { isFeed } from './ref.js';

const upTo = (ledger, id) => {
  const i = ledger.findIndex(r => r.id === id);
  return i < 0 ? fail('TARGET', 'النقطة دي مش في السجل') : ledger.slice(0, i + 1);
};
// الأرصدة والأسامي والحركات زي ما كانت بعد الحركة دي بالظبط
export const stateAt = (ledger, id, opts) => derive(upTo(ledger, id), opts);

const META = ['id', 'opId', 'createdAt', 'replaces', 'root', 'seq', 'hash', 'prevHash'];
const same = (a, b) => { const body = r => canon(Object.fromEntries(Object.entries(r).filter(([k]) => !META.includes(k)))); return body(a) === body(b); };
const MARKS = ['trip_dismiss', 'ice_dismiss', 'day_confirm'];
const PARTY = ['merchantId', 'farmId', 'driverId', 'factoryId', 'entityId', 'from', 'to', 'loc'];

/* إيه اللي اتغيّر في يوم بعد آخر تسليم ليه. delivery من state.deliveries
   rows: { kind: added | removed | changed, root, was, now } بالحركة كلها، فنقل مبلغ من مبيع لمبيع بيبان.
         حركة اتنقلت ليوم تاني = removed ومعاها now. و settlement: تصفية اليوم صافيها اتغيّر من غير ما هي تتعدّل
   balances: رصيد آخر اليوم اتغيّر بسبب يوم تاني، من غير اللي سطوره فوق شارحاه */
export function deliveryChanges(ledger, delivery) {
  const day = delivery.date, a = stateAt(ledger, delivery.lastId, { asOf: day }), b = derive(ledger, { asOf: day });
  const dayRows = s => new Map(s.live.filter(r => r.date === day && !isFeed(r) && !r.settlementId && !MARKS.includes(r.type)).map(r => [rootOf(r), r]));
  const was = dayRows(a), now = dayRows(b), rows = [], touched = new Set();
  for (const [root, r] of now) if (!was.has(root)) rows.push({ kind: 'added', root, was: null, now: r });
    else if (!same(was.get(root), r)) rows.push({ kind: 'changed', root, was: was.get(root), now: r });
  for (const [root, r] of was) if (!now.has(root)) rows.push({ kind: 'removed', root, was: r, now: b.idx.current.get(root) || null });
  const boxed = r => ['box', 'box_swap', 'box_fix', 'audit', 'opening_box'].includes(r.type);
  for (const { was: x, now: y } of rows) for (const r of [x, y]) if (r) { PARTY.forEach(k => touched.add(r[k])); if (boxed(r)) touched.add(WH); }
  for (const s of a.settlements) {
    const t = s.date === day && now.has(s.id) && b.settlements.find(z => z.id === s.id);
    if (t && (t.net !== s.net || t.commissionNow !== s.commissionNow)) rows.push({ kind: 'settlement', root: s.id, was: s, now: t });
  }
  const balances = [], put = (id, what, x = 0, y = 0) => { if (x !== y && !touched.has(id)) balances.push({ id, what, was: x, now: y }); };
  for (const [id, e] of b.idx.entities) {
    if (e.kind === 'merchant') put(id, 'cash', a.cash.get(id), b.cash.get(id));
    if (e.kind === 'merchant' || e.kind === 'farm') put(id, 'boxes', a.boxes.get(id)?.intact, b.boxes.get(id)?.intact);
  }
  put(WH, 'boxes', a.boxes.get(WH)?.intact, b.boxes.get(WH)?.intact);
  put(WH, 'damaged', a.boxes.get(WH)?.damaged, b.boxes.get(WH)?.damaged);
  return { same: !rows.length && !balances.length, rows, balances };
}

/* الكشف من آخر «اتفقنا»: بيبدأ بالرصيد المتفق عليه. agreement من state.agreements
   rows: new حركة اتسجّلت بعده · changed حركة متفق عليها اتغيّرت، بالفرق ومعاها was · removed اتشالت، بالعكس. closing هو رصيد to.
   changes: اللي مس الاتفاق نفسه بس، ومعاه edited (اتعدّلت من غير ما الرقم يتغيّر) وnew بتاريخ جوه الاتفاق */
export function sinceAgreement(ledger, agreement, { to } = {}) {
  const { entityId: id, date, amount, boxes } = agreement;
  const state = derive(ledger), old = stateAt(ledger, agreement.lastId);
  const keyed = (s, until) => new Map(accountStatement(s, id, { to: until }).rows.map(r => [rootOf(s.idx.recs.get(r.id)), r]));
  const was = keyed(old, date), now = keyed(state, to), rows = [], changes = [];
  // اتفاق على مدة قبل يوم كتابة رصيد البداية، من إصدار ماكانش بيحسبه فيها: يفضل سطر جديد بعد الاتفاق
  const start = [...was].find(([, r]) => r.type === 'opening_cash' && r.date > date);
  if (start && [...was.values()].reduce((t, r) => t + r.amount, 0) !== amount) was.delete(start[0]);
  const base = r => ({ id: r.id, type: r.type, date: r.date, note: r.note, draft: r.draft });
  const day = root => { // يوم التصحيح: آخر حاجة اتعملت في الحركة
    let at = agreement.createdAt;
    for (const r of state.idx.recs.values()) { const t = r.voidOf ? state.idx.recs.get(r.voidOf) : r; if (t && rootOf(t) === root) at = r.createdAt; }
    return localDay(at);
  };
  for (const [root, r] of now) {
    const o = was.get(root);
    if (!o) {
      const row = { ...base(r), kind: 'new', root, day: r.date, amount: r.amount, boxes: r.boxes, was: null };
      rows.push(row);
      if (r.date <= date) changes.push(row);
    } else if (r.amount !== o.amount || r.boxes !== o.boxes) {
      const row = { ...base(r), kind: 'changed', root, day: day(root), amount: r.amount - o.amount, boxes: r.boxes - o.boxes, was: { amount: o.amount, boxes: o.boxes } };
      rows.push(row); changes.push(row);
    } else if (r.id !== o.id) changes.push({ ...base(r), kind: 'edited', root, day: day(root), amount: 0, boxes: 0, was: { amount: o.amount, boxes: o.boxes } });
  }
  for (const [root, o] of was) if (!now.has(root)) {
    const row = { ...base(o), kind: 'removed', root, day: day(root), amount: 0 - o.amount, boxes: 0 - o.boxes, was: { amount: o.amount, boxes: o.boxes } };
    rows.push(row); changes.push(row);
  }
  rows.sort((x, y) => x.day < y.day ? -1 : x.day > y.day ? 1 : 0);
  let after = amount, boxesAfter = boxes;
  for (const r of rows) { r.after = after += r.amount; r.boxesAfter = boxesAfter += r.boxes; }
  return { date, opening: amount, openingBoxes: boxes, rows, changes, closing: after, closingBoxes: boxesAfter };
}
