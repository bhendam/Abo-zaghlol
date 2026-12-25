// رجوع سجل تالف: آخر نسخة سليمة، وبعدها حركات الموبايل الأحدث بعد ما تتفحص. مابيكتبش حاجة، store.js اللي بيبدّل.
import { fail } from './errors.js';
import { hashOf, bodyOf, strip } from './chain.js';
import { readBook } from './backup.js';
import { appendChecked, buildIndex, checkNext, indexAdd } from './rules.js';
import { derive } from './derive.js';

// كل حركة لوحدها سليمة؟ توقيعها على محتواها، واللي بعدها شايل نفس التوقيع
async function intactRows(rows) {
  const own = [];
  for (const r of rows) own.push(r.hash === await hashOf(r.prevHash, r));
  return own.map((ok, i) => { const next = rows[i + 1]; return ok && !(next && own[i + 1] && next.seq === rows[i].seq + 1 && next.prevHash !== rows[i].hash); });
}

/* rows: السجل بأرقام seq المتخزّنة، ومنها بنعرف الناقص. file: نسخة سليمة، أو من غيرها لو مافيش.
   بيرجّع: list السجل الجديد · missing كام حركة اختفت · lost العمليات اللي مارجعتش وتتكتب تاني:
   { why: 'damaged' فيها حركة تالفة | 'depends' معتمدة على واحدة ضاعت, recs } */
export async function planRecover(rows, file) {
  const base = file === undefined ? [] : await readBook(file), ok = await intactRows(rows);
  if (ok.every(Boolean) && rows.every((r, i) => r.seq === i + 1)) fail('NOTHING', 'السجل سليم، مافيش حاجة ترجع');
  const shared = rows.filter((r, i) => ok[i] && r.seq <= base.length);
  if ((base.length && !shared.length) || shared.some(r => bodyOf(r) !== bodyOf(base[r.seq - 1]))) fail('DIVERGED', 'النسخة دي مش من نفس الدفتر');

  const later = [];
  let missing = 0, seq = base.length;
  rows.forEach((r, i) => {
    if (r.seq <= base.length) return;
    missing += r.seq - seq - 1; seq = r.seq;
    if (later.at(-1)?.opId !== r.opId) later.push({ opId: r.opId, recs: [], damaged: false });
    later.at(-1).recs.push(strip(r));
    later.at(-1).damaged ||= !ok[i];
  });

  // العملية ترجع كلها أو تتعرض كلها، زي ما اتحفظت
  let list = [...base], x = buildIndex(list), lost = [];
  const drop = (op, why) => lost.push({ opId: op.opId, why, recs: op.recs });
  for (const op of later) {
    const [first] = op.recs;
    if (op.damaged) { drop(op, 'damaged'); continue; }
    if (first.type === 'undo') {
      if (lost.some(l => l.opId === first.undoOf)) { lost = lost.filter(l => l.opId !== first.undoOf); continue; } // ضاعت، وكان متراجع عنها أصلاً
      try { list = appendChecked(list, op.recs); x = buildIndex(list); } catch { drop(op, 'depends'); }
      continue;
    }
    try {
      for (const r of op.recs) { checkNext(x, r); indexAdd(x, r); }
      list.push(...op.recs);
    } catch { x = buildIndex(list); drop(op, 'depends'); }
  }
  derive(list);
  return { list, missing, lost: lost.map(({ why, recs }) => ({ why, recs })) };
}
