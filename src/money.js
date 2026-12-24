// كل المبالغ قروش صحيحة.
const ROUND_TO = 5000; // ٥٠ جنيه

// النسبة بسط ÷ مقام (٤/٩٦)، وتقبل لحد رقمين عشريين.
export function commissionOf(total, num, den) {
  const n = Math.round(num * 100), d = Math.round(den * 100);
  return Math.round((total * n) / (d * ROUND_TO)) * ROUND_TO;
}

// العمولة بعد ما بيعات التصفية تتغيّر: الآلي على الإجمالي الجديد + الفرق اليدوي زي ما هو.
export function commissionTarget(settlement, total) {
  if (total === 0) return 0;
  const manual = settlement.commission - settlement.autoCommission;
  return Math.max(0, commissionOf(total, settlement.num, settlement.den) + manual);
}
