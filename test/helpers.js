// دفتر في الذاكرة للاختبار. كل الأسامي والأرقام متخيّلة.
import { derive } from '../src/derive.js';
import { appendChecked } from '../src/rules.js';
import * as ops from '../src/ops.js';

export const EGP = n => Math.round(n * 100);

// cycles: دورات المزرعتين مفتوحة، وأي بيعة بعد تصفية تفتح دورتها لوحدها. اختبار الدورات بيقفلها
export function book(today = '2026-12-20', { cycles = true } = {}) {
  let n = 0;
  const b = {
    ledger: [],
    today,
    get s() { return derive(b.ledger); },
    ctx() { n++; return { today: b.today, now: new Date(Date.UTC(2026, 11, 1) + n * 1000).toISOString(), newId: (() => { let k = 0; return () => `r${n}-${++k}`; })() }; },
    do(name, input, opts) {
      let recs;
      try { recs = ops[name](b.s, input, b.ctx(), opts); } catch (e) {
        if (!cycles || e.code !== 'NO_CYCLE' || !e.farmId) throw e;
        return b.do(name, input, { ...opts, openCycle: true });
      }
      b.ledger = appendChecked(b.ledger, recs);
      return recs.at(-1).type === 'cycle_open' ? recs.at(-1) : recs.find(r => r.type !== 'cycle_open');
    },
    // تلج متسجّل ومتأكد على المزرعة
    ice: (input, opts) => b.do('confirmIce', { id: b.do('ice', input).id }, opts),
    cash: id => b.s.cash.get(id) || 0,
    commission: () => b.s.settlements.reduce((t, st) => t + st.commissionNow, 0),
    box: id => (b.s.boxes.get(id) || { intact: 0, damaged: 0 }),
  };
  b.do('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل ألف', farmId: 'f1', farmName: 'مزرعة ألف' });
  b.do('setEntity', { entityId: 'c2', kind: 'client', name: 'عميل باء', farmId: 'f2', farmName: 'مزرعة باء' });
  b.do('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع ألف' });
  b.do('setEntity', { entityId: 'm2', kind: 'merchant', name: 'مبيع باء' });
  b.do('setEntity', { entityId: 'd1', kind: 'driver', name: 'سواق ألف' });
  b.do('setEntity', { entityId: 'i1', kind: 'factory', name: 'مصنع ألف' });
  if (cycles) for (const farmId of ['f1', 'f2']) b.do('openCycle', { farmId, date: '2026-01-01' });
  return b;
}
export const sale = (o = {}) => ({ date: '2026-12-20', farmId: 'f1', merchantId: 'm1', boxes: 0, amount: EGP(100000), ...o });
export const settle = (o = {}) => ({ date: '2026-12-20', farmId: 'f1', num: 4, den: 96, ...o });
// تنبيهات العلم من غير مفاتيح التجاهل، لاختبار نصها
export const bare = items => items.map(({ key, print, ...a }) => a);
