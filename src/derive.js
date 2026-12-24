// كل الأرصدة من هنا. دالة نقية: نفس السجل = نفس الأرقام.
import { buildIndex, rootOf, WH } from './rules.js';
import { commissionOf, commissionTarget } from './money.js';

/* أثر كل حركة على الفلوس: [الحساب، المبلغ، بند دخل المكتب].
   الموجب: على المبيع · للمزرعة · للسواق · للمصنع · ربح للمكتب. */
const OFFICE = 'office';
const MONEY = {
  sale: r => r.amount ? [[r.merchantId, r.amount], [r.farmId, r.amount]] : [],
  collection: r => [[r.merchantId, -r.amount]],
  discount: r => [[r.merchantId, -r.amount], [OFFICE, -r.amount, r.kind === 'bad_debt' ? 'badDebts' : 'discounts']],
  farm_payment: r => [[r.farmId, -r.amount]],
  driver_advance: r => [[r.driverId, -r.amount]],
  driver_payment: r => [[r.driverId, -r.amount]],
  factory_payment: r => [[r.factoryId, -r.amount]],
  ice: r => [[r.factoryId, r.qty * r.supplierPrice], [r.farmId, -r.qty * r.farmPrice], [OFFICE, r.qty * (r.farmPrice - r.supplierPrice), 'iceMargin']],
  trip: r => r.farmId
    ? [[r.driverId, r.supplierFare], [r.farmId, -r.farmFare], [OFFICE, r.farmFare - r.supplierFare, 'tripMargin']]
    : [[r.driverId, r.supplierFare], [OFFICE, -r.supplierFare, 'officeTrips']],
  expense: r => r.on === 'farm' ? [[r.farmId, -r.amount]] : [[OFFICE, -r.amount, 'expenses']],
  box: r => r.cost ? [[OFFICE, -r.cost, 'boxPurchases']] : [],
  settlement: r => [[r.farmId, -r.commission], [OFFICE, r.commission, 'commission']],
  commission_adjust: r => [[r.farmId, -r.amount], [OFFICE, r.amount, 'commission']],
  opening_cash: r => [[r.entityId, r.amount]],
};
export const moneyEffects = r => MONEY[r.type]?.(r) || [];

/* أثر كل حركة على البكش: [المكان، سليم، تالف]. المجموع دايماً صفر. */
function boxEffects(r) {
  switch (r.type) {
    case 'sale': return r.boxes ? [[r.farmId, -r.boxes, 0], [r.merchantId, r.boxes, 0]] : [];
    case 'box': {
      // اللي خرج للجهة خرج سليم، فيتخصم منها سليم حتى لو رجع تالف
      const custody = r.from !== WH && !r.from.startsWith('#');
      return [custody ? [r.from, -r.intact - r.damaged, 0] : [r.from, -r.intact, -r.damaged], [r.to, r.intact, r.damaged]];
    }
    case 'box_fix': { const n = r.to === 'intact' ? r.count : -r.count; return [[WH, n, -n]]; }
    case 'opening_box': return [[r.loc, r.intact, r.damaged || 0], ['#OPEN', -r.intact, -(r.damaged || 0)]];
    default: return [];
  }
}

const OFFICE_ITEMS = ['commission', 'iceMargin', 'tripMargin', 'officeTrips', 'expenses', 'boxPurchases', 'discounts', 'badDebts'];
// الخساير تتعرض بالموجب في بندها، و net هو الصافي بعد خصمها
const COSTS = new Set(['officeTrips', 'expenses', 'boxPurchases', 'discounts', 'badDebts']);
function officeOf(live) {
  const o = Object.fromEntries(OFFICE_ITEMS.map(k => [k, 0]));
  let net = 0;
  for (const r of live) for (const [acct, amt, item] of moneyEffects(r)) if (acct === OFFICE) { o[item] += COSTS.has(item) ? -amt : amt; net += amt; }
  return { ...o, net };
}
export const officeBetween = (state, from, to) => officeOf(state.live.filter(r => r.date >= from && r.date <= to));

export function derive(ledger, { asOf } = {}) {
  const idx = buildIndex(ledger);
  const live = [...idx.current.values()].filter(r => r.type !== 'entity' && r.type !== 'season' && r.type !== 'period_lock'
    && !(r.type === 'commission_adjust' && idx.dead.has(r.settlementId))
    && (!asOf || r.date <= asOf));
  const ord = r => idx.order.get(rootOf(r));
  live.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : ord(a) - ord(b));

  const cash = new Map(), boxes = new Map(), driverDamage = new Map(), audits = [], cycles = new Map(), settlements = new Map();
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  const move = (loc, intact, damaged) => {
    const b = boxes.get(loc) || { intact: 0, damaged: 0 };
    boxes.set(loc, { intact: b.intact + intact, damaged: b.damaged + damaged });
  };
  for (const e of idx.entities.values()) if (e.kind === 'farm') cycles.set(e.entityId, { sales: [], drafts: [], total: 0 });

  for (const r of live) {
    for (const [acct, amt] of moneyEffects(r)) if (acct !== OFFICE) add(cash, acct, amt);
    for (const [loc, i, d] of boxEffects(r)) move(loc, i, d);
    if (r.type === 'box' && r.negligence) add(driverDamage, r.driverId, r.damaged);
    else if (r.type === 'driver_damage_clear') add(driverDamage, r.driverId, -r.count);
    else if (r.type === 'audit') {
      // هنا الرصيد واصل ليوم العدّ بس، لأن الحركات مترتبة بالتاريخ
      const book = boxes.get(r.loc) || { intact: 0, damaged: 0 };
      const diffIntact = r.intact - book.intact, diffDamaged = r.damaged === undefined ? 0 : r.damaged - book.damaged;
      audits.push({ id: r.id, date: r.date, loc: r.loc, bookIntact: book.intact, bookDamaged: book.damaged, diffIntact, diffDamaged });
      move(r.loc, diffIntact, diffDamaged);
      const less = v => Math.max(0, -v), more = v => Math.max(0, v);
      move('#LOSS', less(diffIntact), less(diffDamaged));
      move('#EXT', -more(diffIntact), -more(diffDamaged));
    } else if (r.type === 'sale' && !idx.covered.has(rootOf(r))) {
      const c = cycles.get(r.farmId);
      c.sales.push(r); c.total += r.amount;
      if (!r.amount) c.drafts.push(r);
    } else if (r.type === 'settlement') {
      const totalNow = r.sales.reduce((t, s) => t + (idx.current.get(s)?.amount || 0), 0);
      settlements.set(r.id, { id: r.id, farmId: r.farmId, date: r.date, totalNow, commissionNow: r.commission, expectedCommission: commissionTarget(r, totalNow) });
    }
  }
  for (const r of live) if (r.type === 'commission_adjust' && settlements.has(r.settlementId)) settlements.get(r.settlementId).commissionNow += r.amount;

  // المؤرشف داخل الإجمالي دايماً
  const totals = { farm: 0, merchant: 0, driver: 0, factory: 0 };
  for (const [id, v] of cash) totals[idx.entities.get(id).kind] += v;
  const loss = boxes.get('#LOSS');
  return { idx, live, cash, totals, boxes, lost: loss ? loss.intact + loss.damaged : 0, driverDamage, audits, cycles, settlements: [...settlements.values()], office: officeOf(live) };
}

// رصيد المزرعة بعد خصم عمولة الدورة المفتوحة: اللي ينفع يتدفع فعلاً
export const expectedNet = (state, farmId, num, den) =>
  (state.cash.get(farmId) || 0) - commissionOf(state.cycles.get(farmId).total, num, den);

// كشف حساب جهة: كل حركة والرصيد بعدها
export function statement(state, id) {
  let after = 0;
  const rows = [];
  for (const r of state.live) {
    const amount = moneyEffects(r).reduce((t, [acct, amt]) => acct === id ? t + amt : t, 0);
    if (amount) rows.push({ id: r.id, type: r.type, date: r.date, note: r.note, amount, after: after += amount });
  }
  return rows;
}
