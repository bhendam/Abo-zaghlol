// حفظة واحدة فيها كذا عملية: التطليعة بمبايعها ودورتها ومصاريفها. كل خطوة شايفة اللي قبلها.
import { fail } from './errors.js';
import * as ops from './ops.js';
import { appendChecked } from './rules.js';
import { derive } from './derive.js';

// تاريخ بعد النهارده: سؤال مش منع، لأن الغلط ممكن يكون في ساعة الموبايل. التعديل اللي سايب التاريخ وتأكيد حاجة متسجّلة مابيسألوش
const ALONE = ['undo', 'deliver', 'agree'];
const CONFIRMS = ['confirmTrip', 'dismissTrip', 'confirmDay', 'noIce'];
function askFuture(op, input, opts, state, ctx) {
  const date = input?.date;
  if (!date || date <= ctx.today || opts?.acceptFuture || CONFIRMS.includes(op) || state.idx.recs.get(input.id)?.date === date) return;
  fail('FUTURE', 'التاريخ ده لسه ماجاش. متأكد؟', { date, today: ctx.today });
}

/* steps: [{ op, input, opts }]. بترجّع حركات برقم عملية واحد، أو ترمي أول غلطة ومعاها step رقم السطر من صفر */
export function plan(ledger, steps, ctx, state = derive(ledger)) {
  if (!steps.length) fail('EMPTY', 'مافيش حاجة تتحفظ');
  const opId = ctx.newId(), out = [];
  let l = ledger;
  steps.forEach(({ op, input, opts }, step) => {
    try {
      if (!Object.hasOwn(ops, op)) fail('FIELD', 'عملية مش معروفة');
      if (ALONE.includes(op) && steps.length > 1) fail('FIELD', 'التراجع والتسليم والاتفاق كل واحد بيتحفظ لوحده');
      if (step) state = derive(l);
      askFuture(op, input, opts, state, ctx);
      const recs = ops[op](state, input, ctx, opts).map(r => ({ ...r, opId }));
      l = appendChecked(l, recs);
      out.push(...recs);
    } catch (e) { e.step = step; throw e; }
  });
  return out;
}
