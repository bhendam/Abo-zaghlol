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
    // التنبيه لو الحركة دي نزّلته تحت الصفر أو زوّدت السالب، مش لو بترجّعه
    const belowZero = ['intact', 'damaged'].some(k => after[k] < 0 && after[k] < before[k]);
    boxes.push({ loc, before, after, belowZero });
  }
  for (const [id, after] of b.cash) if (after !== (a.cash.get(id) || 0)) cash.push({ id, before: a.cash.get(id) || 0, after });
  return { boxes: boxes.sort(by('loc')), cash: cash.sort(by('id')), similar: similar(a, recs.find(r => r.type === 'sale' || r.type === 'box') || recs[0]) };
}
const by = k => (x, y) => x[k] < y[k] ? -1 : 1;

/* شكلها متسجّلة قبل كده: بيعة بنفس اليوم والمزرعة والمبيع ونفس العدد أو المبلغ،
   أو بكش البيعة متسجّل لوحده كمان. تنبيه مش منع، لأن بيعتين زي بعض ممكنين */
function similar(state, rec) {
  const shape = r => r.type === 'sale' ? r : r.type === 'box' ? { date: r.date, farmId: r.from, merchantId: r.to, boxes: r.intact } : null;
  const n = shape(rec);
  if (!n) return [];
  return state.live.filter(r => {
    const o = r.id !== rec.replaces && (r.type === 'sale' || rec.type === 'sale') && shape(r);
    return o && ['date', 'farmId', 'merchantId'].every(k => o[k] === n[k]) && ((n.boxes && o.boxes === n.boxes) || (n.amount && o.amount === n.amount));
  }).map(r => r.id);
}
