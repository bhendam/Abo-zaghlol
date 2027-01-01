// كل الأرصدة من هنا. دالة نقية: نفس السجل = نفس الأرقام.
import { buildIndex, rootOf, defaultFarmIn, settledNow, termsOf, diffOf, companyOf, settingsOf, WH } from './rules.js';
import { commissionOf, commissionTarget, farmCharge, outsidePart } from './money.js';
import { deriveFeed } from './feed.js';
import { isStart, startFirst } from './ref.js';

/* أثر كل حركة على الفلوس: [الحساب، المبلغ].
   الموجب: على المبيع · للمزرعة · للسواق · للمصنع. المكتب مالوش حساب. */
const MONEY = {
  sale: r => r.amount ? [[r.merchantId, r.amount], [r.farmId, r.amount]] : [],
  collection: r => [[r.merchantId, -r.amount]],
  discount: r => [[r.merchantId, -r.amount]],
  farm_payment: r => [[r.farmId, -r.amount]],
  farm_collection: r => [[r.farmId, r.amount]],
  driver_advance: r => [[r.driverId, -r.amount]],
  driver_payment: r => [[r.driverId, -r.amount]],
  factory_payment: r => [[r.factoryId, -r.amount]],
  ice: r => [[r.factoryId, r.qty * r.supplierPrice], [r.farmId, -(farmCharge(r) || 0)]],
  trip: r => [[r.driverId, r.supplierFare], ...(r.farmId ? [[r.farmId, -farmCharge(r)]] : [])],
  expense: r => [[r.farmId, -r.amount]],
  expense_cut: r => [[r.farmId, r.amount]],
  settlement: r => [[r.farmId, -r.commission]],
  commission_adjust: r => [[r.farmId, -r.amount]],
  settlement_confirm: r => [[r.farmId, -r.closed]], // اللي اتحاسب بره البرنامج
  forgive: r => [[r.entityId, -r.amount]],
  opening_cash: r => [[r.entityId, r.amount]],
  // العلف أرصدته لوحدها في feed.js. اللي بيلمس أرصدة السمك: أجرة السواق، والخصم من تصفية المزرعة
  feed_sale: r => r.freight ? [[r.driverId, r.freight]] : [], // القديم بس. رحلات الجديد بتستنى feed_sale_trip
  feed_sale_trip: r => [[r.driverId, r.freight]],
  feed_trip: r => [[r.driverId, r.fare]],
  feed_deduct: r => [[r.farmId, -r.amount]],
};
export const moneyEffects = r => MONEY[r.type]?.(r) || [];

/* أثر كل حركة على البكش: [المكان، سليم، تالف]. المجموع دايماً صفر. */
const UNSORTED = '#UNSORTED';
export function boxEffects(r) {
  switch (r.type) {
    case 'sale': { const n = r.boxes + (r.empties || 0); return n ? [[r.farmId, -n, 0], [r.merchantId, n, 0]] : []; } // الفارغ بيتحرّك مع بكش الفاتورة
    case 'box': {
      // اللي خرج للجهة خرج سليم، فيتخصم منها سليم حتى لو رجع تالف
      const custody = r.from !== WH && !r.from.startsWith('#');
      const unsorted = r.unsorted || 0; // في المخزن، بس لسه مش معروف سليم ولا تالف
      return [custody ? [r.from, -r.intact - r.damaged - unsorted, 0] : [r.from, -r.intact, -r.damaged], [r.to, r.intact, r.damaged], ...(unsorted ? [[UNSORTED, unsorted, 0]] : [])];
    }
    case 'box_swap': return [[WH, r.intact, -r.damaged], ['#REPLACE', -r.intact, r.damaged]];
    case 'box_fix': { const n = r.to === 'intact' ? r.count : -r.count; return [[WH, n, -n]]; }
    case 'opening_box': return [[r.loc, r.intact, r.damaged || 0], ['#OPEN', -r.intact, -(r.damaged || 0)]];
    default: return [];
  }
}

const NOT_MOVES = ['entity', 'company', 'settings', 'season', 'period_lock', 'cycle_open', 'day_delivery', 'agreement', 'report_shape', 'alert_ignore', 'feed_bill', 'feed_order'];
// تسليمات كل يوم واتفاقات كل جهة، من غير الملغي. n رقم النسخة، والملغي بيفضل واخد رقمه لأن ورقته ممكن تكون خرجت
function papers(idx) {
  const deliveries = new Map(), agreements = new Map(), n = {};
  for (const r of idx.recs.values()) {
    const [m, key] = r.type === 'day_delivery' ? [deliveries, r.date] : r.type === 'agreement' ? [agreements, r.entityId] : [];
    if (!m) continue;
    const rec = m === deliveries ? { ...r, n: n[key] = (n[key] || 0) + 1 } : r;
    if (!idx.dead.has(r.id)) m.set(key, [...(m.get(key) || []), rec]);
  }
  return { deliveries, agreements };
}

export function derive(ledger, { asOf } = {}) {
  const idx = buildIndex(ledger);
  let live = [...idx.current.values()].filter(r => !NOT_MOVES.includes(r.type) && !(r.settlementId && idx.dead.has(r.settlementId)));
  // تصحيح التصفية وتأكيدها مكانهم جنب التصفية نفسها، عشان كشف التصفيات اللي بعدها مايتغيّرش
  // رصيد البداية قبل أي حركة في يومه، حتى لو اتكتب بعدها
  const ord = r => r.type.startsWith('opening_') ? -1 : idx.order.get(rootOf(r)), host = r => r.settlementId ? idx.recs.get(r.settlementId) : r;
  const key = new Map(live.map(r => [r, [host(r).date, ord(host(r)), ord(r)]]));
  live.sort((a, b) => {
    const x = key.get(a), y = key.get(b);
    return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1] || x[2] - y[2];
  });
  if (asOf) live = live.filter(r => isStart(r) || key.get(r)[0] <= asOf);

  const cash = new Map(), boxes = new Map(), driverDamage = new Map(), audits = [], cycles = new Map(), settlements = new Map();
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  const move = (loc, intact, damaged) => {
    const b = boxes.get(loc) || { intact: 0, damaged: 0 };
    boxes.set(loc, { intact: b.intact + intact, damaged: b.damaged + damaged });
  };
  for (const e of idx.entities.values()) if (e.kind === 'farm') cycles.set(e.entityId, { open: idx.current.get(idx.cycles.get(e.entityId)) || null, sales: [], drafts: [], costs: [], total: 0, costTotal: 0 });

  for (const r of live) {
    for (const [acct, amt] of moneyEffects(r)) add(cash, acct, amt);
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
      const { total: totalNow, costTotal: costsNow } = settledNow(idx, r);
      const terms = termsOf(idx, r);
      settlements.set(r.id, { id: r.id, farmId: r.farmId, start: idx.current.get(r.cycleId).date, date: r.date, reason: idx.reasons.has(r.id) ? idx.reasons.get(r.id) : r.reason, num: terms.num, den: terms.den, costDiff: farmCharge(diffOf(idx, r.id) || {}) || 0, totalNow, costsNow, commissionNow: r.commission, expectedCommission: commissionTarget(terms, totalNow) });
    } else if (r.type === 'commission_adjust') settlements.get(r.settlementId).commissionNow += r.amount;
    else if (farmCharge(r) !== undefined && !idx.covered.has(rootOf(r))) {
      const c = cycles.get(r.farmId);
      c.costs.push(r); c.costTotal += farmCharge(r);
    }
  }
  // محتاجة تأكيد: صافيها دلوقتي غير صافي آخر تأكيد (أو التصفية نفسها لو ماتأكدتش تاني)
  for (const st of settlements.values()) {
    st.confirms = (idx.confirms.get(st.id) || []).map(({ id, date, note, closed, kept = 0 }) => ({ id, date, note, closed, kept }));
    const base = idx.confirms.get(st.id)?.at(-1) || idx.recs.get(st.id);
    const oldNet = net(base);
    st.net = st.totalNow - st.commissionNow - st.costsNow;
    st.pending = sameFigures({ total: st.totalNow, commission: st.commissionNow, costTotal: st.costsNow }, base) ? null
      : { oldNet, newNet: st.net, diff: st.net - oldNet };
  }

  for (const st of settlements.values()) {
    const { again } = outsideNow(idx, live, st);
    if (again) st.pending = { oldNet: st.net, newNet: st.net, diff: 0, ...st.pending, outside: { was: again, now: again } };
  }

  // المؤرشف داخل الإجمالي دايماً
  const totals = { farm: 0, merchant: 0, driver: 0, factory: 0 };
  for (const [id, v] of cash) totals[idx.entities.get(id).kind] += v;
  const loss = boxes.get('#LOSS');
  return { idx, lastId: idx.lastId, ...papers(idx), shapes: idx.shapes, company: companyOf(idx), settings: settingsOf(idx), live, feed: deriveFeed(idx, live), cash, totals, boxes, lost: loss ? loss.intact + loss.damaged : 0, unsorted: boxes.get(UNSORTED)?.intact || 0, driverDamage, audits, cycles, settlements: [...settlements.values()] };
}

// اسم حركة البكش من طرفيها، زي farm_to_merchant (بكش فاضي من مزرعة لمبيع)
export function boxKind(state, { from, to }) {
  const side = id => id === WH ? 'warehouse' : id.startsWith('#') ? id.slice(1).toLowerCase() : state.idx.entities.get(id).kind;
  return `${side(from)}_to_${side(to)}`;
}

// قوايم الإعدادات: جهات نوع واحد بالترتيب الأبجدي
export const listOf = (state, kind, { archived = false, clientId } = {}) => [...state.idx.entities.values()]
  .filter(e => e.kind === kind && !e.deleted && (archived || !e.archived) && (!clientId || e.clientId === clientId))
  .sort((a, b) => a.name.localeCompare(b.name, 'ar'));

// الأرصدة اللي لسه ماتكتبلهاش رصيد بداية. اللي بادئ من صفر يتكتبله صفر، فمايظهرش هنا
export function withoutOpening(state) {
  const hasBoxes = ['farm', 'merchant'], rows = [{ id: WH, cash: false, boxes: !state.idx.openings.has('box:' + WH) }];
  for (const kind of [...hasBoxes, 'driver', 'factory']) for (const { entityId: id } of listOf(state, kind))
    rows.push({ id, cash: !state.idx.openings.has('cash:' + id), boxes: hasBoxes.includes(kind) && !state.idx.openings.has('box:' + id) });
  return rows.filter(r => r.cash || r.boxes);
}

export const defaultFarm = (state, clientId) => defaultFarmIn(state.idx, clientId);

// مزارع العميل ومجموعها. للعرض بس: مافيش مزرعة بتتخصم من مزرعة
export function clientSummary(state, clientId) {
  const farms = [...state.idx.entities.values()].filter(e => e.kind === 'farm' && e.clientId === clientId).map(e => ({
    farmId: e.entityId, name: e.name, isDefault: !!e.isDefault, archived: !!e.archived,
    cash: state.cash.get(e.entityId) || 0, boxes: state.boxes.get(e.entityId)?.intact || 0,
  }));
  return { farms, total: farms.reduce((t, f) => t + f.cash, 0), boxes: farms.reduce((t, f) => t + f.boxes, 0) };
}

// رصيد المزرعة بعد خصم عمولة الدورة المفتوحة: اللي ينفع يتدفع فعلاً
export const expectedNet = (state, farmId, num, den) =>
  (state.cash.get(farmId) || 0) - commissionOf(state.cycles.get(farmId).total, num, den);

const net = c => c.total - c.commission - c.costTotal;
export const sameFigures = (a, b) => ['total', 'commission', 'costTotal'].every(k => a[k] === b[k]);
/* اللي بيتسأل عليه في تأكيد تصفية متعدّلة، بالمدفوع زي ما هو دلوقتي:
   now الجزء اللي كان اتدفع من الفرق الجديد.
   again اللي «اتحاسبنا» عليه قبل كده، ودفعة كانت موجودة وقتها اتعدّلت أو اتلغت بعده فالحسبة بقت غير كده. البرنامج مابيرجّعوش لوحده، بيسأل عليه تاني.
   extra: زيادة في صافي التصفية لسه مانزلتش السجل */
export function outsideNow(idx, live, st, extra = 0) {
  const confirms = idx.confirms.get(st.id) || [], prev = i => confirms[i - 1] || idx.recs.get(st.id), at = c => idx.at.get(c.id);
  // تأكيد بنفس أرقام اللي قبله = إجابة على سؤال الدفعة، فاللي قبله اتقفل
  const answered = Math.max(-1, ...confirms.filter((c, i) => sameFigures(c, prev(i))).map(at));
  const fixes = idx.paidFixes.filter(p => p.farmId === st.farmId && p.at > answered);
  const hit = c => c.closed && fixes.some(p => idx.at.get(p.root) < at(c) && p.at > at(c)), from = confirms.findIndex(hit);
  if (!st.pending && from < 0) return { now: 0, again: 0 };
  const stages = [], seen = []; // [الباقي بعد كل تصفية وبعد المدفوعات اللي وراها]، ورقم كل تصفية
  for (const r of statement({ live }, st.farmId)) {
    if (r.id === st.id || (stages.length && r.type === 'settlement')) { stages.push(r.after); seen.push(r.id); }
    else if (stages.length && r.settlementId) stages[stages.length - 1] = r.after;
    else if (stages.length && (r.type === 'farm_payment' || r.type === 'farm_collection')) stages[stages.length - 1] += r.amount;
    else { // بيعة أو مصروف اتكتبوا على التصفية بعدها بنفس تاريخها، فسطرهم تحتها في الكشف
      const i = seen.indexOf(idx.covered.get(rootOf(idx.recs.get(r.id))));
      if (i >= 0) for (let k = i; k < stages.length; k++) stages[k] += r.amount;
    }
  }
  const part = (d, shift) => outsidePart(d, stages.map(s => s + shift));
  let again = 0;
  if (from >= 0) { // المقفول بره لسه معقول طول ما هو في حدود اللي اندفع زيادة أو ناقص بالمدفوع الصح
    const was = confirms.slice(from).reduce((t, c) => t + c.closed, 0);
    const max = part(net(confirms.at(-1)) - net(prev(from)), was - (st.pending?.diff || 0));
    if (was < Math.min(0, max) || was > Math.max(0, max)) again = was;
  }
  return { now: part((st.pending?.diff || 0) + extra, extra), again };
}

// كشف حساب جهة: كل حركة والرصيد بعدها
export function statement(state, id) {
  let after = 0;
  const rows = [];
  for (const r of startFirst(state.live)) {
    const amount = moneyEffects(r).reduce((t, [acct, amt]) => acct === id ? t + amt : t, 0);
    if (amount || (r.type === 'settlement' && r.farmId === id)) rows.push({ id: r.id, settlementId: r.settlementId, type: r.type, date: r.date, note: r.note, amount, after: after += amount });
  }
  return rows;
}

/* كشف الجهة أو المخزن للعرض: كل حركة سطر واحد بفلوسها وبكشها والرصيد بعدها، وبيبدأ برصيد ما قبل from.
   المسودة سطر بيع عادي مبلغه صفر (draft). drafts: عددها، فالرصيد لسه ناقص سعرها. */
export function accountStatement(state, id, { from, to } = {}) {
  const audits = new Map(state.audits.map(a => [a.id, a])), rows = [];
  let after = 0, box = { intact: 0, damaged: 0 }, opening = 0, openingBoxes = box, drafts = 0, unsortedAfter = 0;
  for (const r of startFirst(state.live)) {
    if (to && r.date > to && !isStart(r)) continue;
    const audit = r.type === 'audit' && r.loc === id ? audits.get(r.id) : null;
    const moves = audit ? [[id, audit.diffIntact, audit.diffDamaged]] : boxEffects(r).filter(([loc]) => loc === id);
    const unsorted = id === WH && r.type === 'box' ? r.unsorted || 0 : 0;
    const amount = moneyEffects(r).reduce((t, [acct, amt]) => acct === id ? t + amt : t, 0) || 0;
    const boxes = moves.reduce((t, m) => t + m[1], 0) || 0, damaged = moves.reduce((t, m) => t + m[2], 0) || 0;
    if (!amount && !boxes && !damaged && !unsorted && !audit && !(r.type === 'settlement' && r.farmId === id)) continue;
    const draft = r.type === 'sale' && !r.amount;
    if (draft) drafts++;
    after += amount; unsortedAfter += unsorted;
    box = { intact: box.intact + boxes, damaged: box.damaged + damaged };
    if (from && (r.date < from || isStart(r))) { opening = after; openingBoxes = box; continue; }
    rows.push({ id: r.id, type: r.type, date: r.date, note: r.note, draft, amount, after, boxes, damaged, unsorted, boxesAfter: box, unsortedAfter });
  }
  return { opening, openingBoxes, rows, closing: after, closingBoxes: box, closingUnsorted: unsortedAfter, drafts };
}

/* كشف مصنع التلج للمراجعة معاه: السواق أخد كام بلاطة لأنهي مزرعة، والمدفوع والرصيد.
   مع فلتر سواق أو مزرعة بيبقى تلج بس من غير رصيد، لأن الرصيد ساعتها يبقى ناقص. */
export function iceStatement(state, factoryId, { driverId, farmId, from, to } = {}) {
  const part = !!(driverId || farmId), rows = [];
  let after = 0, opening = 0, qty = 0, iceAmount = 0;
  for (const r of startFirst(state.live)) {
    const amount = moneyEffects(r).reduce((t, [acct, amt]) => acct === factoryId ? t + amt : t, 0);
    if (!amount || (to && r.date > to && !isStart(r))) continue;
    after += amount;
    if (from && (r.date < from || isStart(r))) { opening = after; continue; }
    if (part && (r.type !== 'ice' || (driverId && r.driverId !== driverId) || (farmId && r.farmId !== farmId))) continue;
    if (r.type === 'ice') { qty += r.qty; iceAmount += amount; }
    rows.push({ id: r.id, type: r.type, date: r.date, driverId: r.driverId, farmId: r.farmId, qty: r.qty, price: r.supplierPrice, amount, after: part ? null : after });
  }
  return { rows, qty, iceAmount, opening: part ? null : opening, closing: part ? null : after };
}
