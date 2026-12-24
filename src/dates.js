// التواريخ نص 'YYYY-MM-DD'، فالمقارنة بين نصين كفاية.
const DAY = 86400000;
const ms = d => Date.parse(d + 'T00:00:00Z');
const iso = t => new Date(t).toISOString().slice(0, 10);

export const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(ms(d)) && iso(ms(d)) === d;

// أسبوع السواقين: جمعة ← خميس
export function weekOf(date) {
  const t = ms(date), back = (new Date(t).getUTCDay() + 2) % 7;
  return { from: iso(t - back * DAY), to: iso(t + (6 - back) * DAY) };
}
