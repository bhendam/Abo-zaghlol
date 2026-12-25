// رصيد كل مبيع مقسوم: سمك آخر كام يوم، والباقي من قبلهم. محسوب كل مرة ومابيتخزنش.
import { addDays, daysBetween } from './dates.js';
import { listOf, moneyEffects } from './derive.js';

/* كل اللي بيقلل الرصيد بيقفل الأقدم الأول، فالقديم = الرصيد ناقص سمك المدة، ومابينزلش عن صفر.
   المدة شاملة النهارده. رصيد البداية قديم مهما كان تاريخه، إلا الجزء recent فبيتعامل كأنه سمك يوم الرصيد.
   recent.sold سمك المدة كله · recent.owed الباقي عليه منه (سالب لو ليه فلوس) · recent.owed + older.owed = balance
   older.since أقدم فاتورة لسه ماتقفلتش · drafts فواتير من غير سعر، مش محسوبة في أي مبلغ */
export function buyerAges(state, { today }) {
  const days = state.settings.lateDays, from = addDays(today, 1 - days);
  const all = new Map(listOf(state, 'merchant', { archived: true }).map(e => [e.entityId, { debts: [], reduced: 0, sold: 0, drafts: 0 }]));
  const at = r => r.date < today ? r.date : today; // بداية اتكتبت بعد اليوم المطلوب
  for (const r of state.live) {
    const m = r.type === 'sale' && all.get(r.merchantId);
    if (m && !r.amount) m.drafts++;
    const o = r.type === 'opening_cash' && all.get(r.entityId);
    if ((m || o) && r.date >= from) (m || o).sold += (m ? r.amount : r.recent) || 0;
    for (const [acct, amt] of moneyEffects(r)) {
      const a = all.get(acct);
      if (!a) continue;
      if (amt < 0 || r.type === 'forgive') a.reduced -= amt;
      else if (r.type === 'opening_cash') a.debts.unshift([at(r), amt - (r.recent || 0)]), r.recent && a.debts.push([at(r), r.recent]);
      else a.debts.push([r.date, amt]);
    }
  }
  return new Map([...all].map(([id, { debts, reduced, sold, drafts }]) => {
    const balance = state.cash.get(id) || 0, owed = Math.max(0, balance - sold);
    let since = null, left = reduced;
    if (owed) for (const [date, amt] of debts) { if (left < amt) { since = date; break; } left -= amt; }
    return [id, { balance, days, from, recent: { sold, owed: balance - owed }, older: { owed, since, days: since ? daysBetween(since, today) : 0 }, late: owed > 0, drafts }];
  }));
}
