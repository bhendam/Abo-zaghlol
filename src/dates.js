// التواريخ نص 'YYYY-MM-DD'، فالمقارنة بين نصين كفاية.
const DAY = 86400000;
const ms = d => Date.parse(d + 'T00:00:00Z');
const iso = t => new Date(t).toISOString().slice(0, 10);

export const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && iso(ms(d)) === d;

/* مدة الحساب الأسبوعي: من آخر يوم حساب قبل النهارده لحد النهارده.
   weekday: ٠ أحد … ٤ خميس، ٥ جمعة. لو النهارده يوم الحساب نفسه، المدة من اللي قبله */
export function settlePeriod(today, weekday) {
  const t = ms(today), back = (new Date(t).getUTCDay() - weekday + 7) % 7 || 7;
  return { from: iso(t - back * DAY), to: today };
}
// يوم وقت التسجيل بساعة الموبايل
export const localDay = at => { const d = new Date(at); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
export const daysBetween = (from, to) => Math.round((ms(to) - ms(from)) / DAY);
export const addDays = (d, n) => iso(ms(d) + n * DAY);
