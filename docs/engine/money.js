// كل المبالغ قروش صحيحة.
export const ROUND_TO = 5000; // لأقرب ٥٠ جنيه، والنص بالظبط يطلع لفوق

// جزء من مبلغ بنسبة part على whole، لأقرب قرش. BigInt لأن الضرب ممكن يعدّي الأعداد الدقيقة
export function shareOf(amount, part, whole) {
  const n = BigInt(amount) * BigInt(part) * 2n, d = BigInt(whole);
  return Number((n + d) / (2n * d));
}

// النسبة بسط ÷ مقام (٤/٩٦)، وتقبل لحد رقمين عشريين.
export function commissionOf(total, num, den, round = ROUND_TO) {
  const n = Math.round(num * 100), d = Math.round(den * 100);
  return Math.round((total * n) / (d * round)) * round;
}

// العمولة بعد ما بيعات التصفية تتغيّر: الآلي على الإجمالي الجديد + الفرق اليدوي زي ما هو.
export function commissionTarget(settlement, total) {
  if (total === 0) return 0;
  const manual = settlement.commission - settlement.autoCommission;
  return Math.max(0, commissionOf(total, settlement.num, settlement.den, settlement.round) + manual);
}

// اللي بيتخصم من المزرعة في الدورة: مصروف وتلج ومشوار. أي حركة تانية: undefined
export function farmCharge(r) {
  if (r.type === 'expense') return r.amount;
  if (r.type === 'expense_cut') return -r.amount; // تنازل من مجموع المصاريف في التصفية
  if (r.type === 'ice') return r.confirmed ? r.qty * r.farmPrice : undefined; // قبل التأكيد: على المصنع بس
  if (r.type === 'trip' && r.farmId) return r.farmFare;
}

/* تصفية قديمة اتغيّر صافيها بفرق diff، ونعرف قد إيه منه يتحاسب بره البرنامج.
   stages: لكل تصفية من دي لحد آخر واحدة، الباقي بعد المدفوعات اللي بعدها.
   اللي لسه ماتدفعش يفضل في الرصيد، واللي اتدفع (زيادة أو ناقص) هو بس اللي يتقفل. */
export function outsidePart(diff, stages) {
  let left = diff, closed = 0;
  for (const stage of stages) {
    const due = stage - closed, before = due - left;
    const c = left < 0 ? Math.max(left, Math.min(0, due)) : before <= 0 ? Math.min(left, Math.max(0, due)) : 0;
    closed += c; left -= c;
    if (!left) break;
  }
  return closed || 0;
}
