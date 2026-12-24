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
  const by = k => (x, y) => x[k] < y[k] ? -1 : 1;
  return { boxes: boxes.sort(by('loc')), cash: cash.sort(by('id')) };
}
