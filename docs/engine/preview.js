// معاينة قبل الحفظ: نفس القواعد ونفس حساب الأرصدة، من غير ما حاجة تتكتب.
import { appendChecked } from './rules.js';
import { derive } from './derive.js';

export function preview(ledger, recs) {
  const a = derive(ledger), b = derive(appendChecked(ledger, recs));
  const none = { intact: 0, damaged: 0 };
  const boxes = [], cash = [];
  for (const [loc, after] of b.boxes) {
    const before = a.boxes.get(loc) || none;
    if (loc.startsWith('#') || (before.intact === after.intact && before.damaged === after.damaged)) continue;
    boxes.push({ loc, before, after });
  }
  for (const [id, after] of b.cash) if (after !== (a.cash.get(id) || 0)) cash.push({ id, before: a.cash.get(id) || 0, after });
  const changed = (x, y) => [...new Set([...x.keys(), ...y.keys()])].map(id => ({ id, before: x.get(id) || 0, after: y.get(id) || 0 })).filter(d => d.before !== d.after).sort(by('id'));
  const lefts = m => new Map([...m].map(([id, v]) => [id, v.left]));
  const raw = m => lefts([...m].filter(([, l]) => !l.feedTypeId && l.unit !== 'money'));
  const feed = { accounts: changed(lefts(a.feed.accounts), lefts(b.feed.accounts)), clients: changed(lefts(a.feed.clients), lefts(b.feed.clients)), suppliers: changed(a.feed.suppliers, b.feed.suppliers), sources: changed(lefts(a.feed.sources), lefts(b.feed.sources)), materials: changed(raw(a.feed.lines), raw(b.feed.lines)) };
  return { feed, boxes: boxes.sort(by('loc')), cash: cash.sort(by('id')), unsorted: { before: a.unsorted, after: b.unsorted }, similar: [...new Set(recs.flatMap(r => similar(a, r)))] };
}
const by = k => (x, y) => x[k] < y[k] ? -1 : 1;

/* شكلها متسجّلة قبل كده: بيعة بنفس اليوم والمزرعة والمبيع ونفس العدد أو المبلغ،
   أو بكش البيعة أو فارغها متسجّل لوحده كمان، أو تحصيل أو دفع بنفس النوع والجهة والمبلغ واليوم. تنبيه مش منع، لأن بيعتين زي بعض ممكنين */
const PAID = { collection: 'merchantId', farm_payment: 'farmId', farm_collection: 'farmId', driver_advance: 'driverId', driver_payment: 'driverId', factory_payment: 'factoryId', feed_payment: 'supplierId', feed_collection: 'clientId' };
const SAME = { feed_sale: ['date', 'clientId', 'farmId', 'source', 'kg', 'qty'], feed_line: ['date', 'supplierId', 'billId', 'name', 'feedTypeId', 'kg', 'unit', 'qty', 'amount'], feed_trip: ['date', 'driverId', 'fare'] };
function similar(state, rec) {
  const who = PAID[rec.type];
  if (who) return state.live.filter(r => r.type === rec.type && r.id !== rec.replaces && ['date', 'amount', who, 'farmId'].every(k => r[k] === rec[k])).map(r => r.id);
  const keys = SAME[rec.type];
  if (keys) return state.live.filter(r => r.type === rec.type && r.id !== rec.replaces && keys.every(k => r[k] === rec[k])).map(r => r.id);
  const shape = r => r.type === 'sale' ? r : r.type === 'box' ? { date: r.date, farmId: r.from, merchantId: r.to, boxes: r.intact, empties: r.intact } : null;
  const n = shape(rec);
  if (!n) return [];
  return state.live.filter(r => {
    const o = r.id !== rec.replaces && (r.type === 'sale' || rec.type === 'sale') && shape(r);
    return o && ['date', 'farmId', 'merchantId'].every(k => o[k] === n[k]) && ((n.boxes && o.boxes === n.boxes) || (r.type !== rec.type && n.empties && o.empties === n.empties) || (n.amount && o.amount === n.amount));
  }).map(r => r.id);
}
