// التقارير بتاخد كل أرقامها من هنا، ومن هنا بس. بيقرا من محرك الحسابات ومابيحسبش قاعدة بنفسه.
// figures(ledger, { today }) نقية: نفس السجل = نفس الأرقام. المبالغ كلها قروش صحيحة، والورقة بتقسم على unit وقت العرض
import { derive, moneyEffects, boxEffects, statement, accountStatement } from '../engine/derive.js';
import { commissionOf } from '../engine/money.js';
import { rootOf } from '../engine/rules.js';
import { periodSummary } from '../engine/report.js';
import { deliveryChanges, sinceAgreement, stateAt } from '../engine/papers.js';
import { localDay } from '../engine/dates.js';
import { buyerAges } from '../engine/buyers.js';
import { alerts, pendingCosts, drafts } from '../engine/alerts.js';
import { settleSuggestion } from '../engine/settle.js';
import { isFeed, feedWho } from '../engine/ref.js';
import { feedAlerts } from '../engine/feed.js';

const KIND = { client: 'client', farm: 'farm', merchant: 'merch', driver: 'driver', factory: 'ice', route: 'route' };
const LOC = { '#PURCHASE': '#BUY', '#RECYCLE': '#REC', '#REPLACE': '#REP', '#LOSS': '#LOST' };
const loc = x => LOC[x] || x;
const rateT = (n, d) => d === 100 ? n + '%' : `${n} على ${d}`;
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);

const party = e => ({
  id: e.entityId, kind: KIND[e.kind], name: e.name, ...(e.kind === 'farm' ? { c: e.clientId } : {}), ...(e.isDefault ? { def: 1 } : {}), ...(e.archived ? { off: 1 } : {}),
  ...(e.kind === 'factory' ? { sp: e.price, fp: e.farmPrice ?? e.price } : {}), ...(e.kind === 'route' ? { sf: e.fare, ff: e.farmFare ?? e.fare } : {}),
});

// اسم كل حركة وخاناتها زي ما التقارير بتقراها. اللي مش هنا مالوش سطر في أي ورقة
const SHOW = {
  sale: r => ({ type: 'sale', f: r.farmId, m: r.merchantId, d: r.driverId, boxes: r.boxes, ...(r.empties ? { emp: r.empties } : {}), amt: r.amount }),
  collection: r => ({ type: 'coll', m: r.merchantId, amt: r.amount }),
  discount: r => ({ type: 'disc', m: r.merchantId, amt: r.amount, why: r.kind === 'bad_debt' ? 'دين معدوم' : r.note || '' }),
  farm_payment: r => ({ type: 'payF', f: r.farmId, amt: r.amount }),
  farm_collection: r => ({ type: 'payB', f: r.farmId, amt: r.amount }),
  driver_advance: r => ({ type: 'adv', d: r.driverId, amt: r.amount }),
  driver_payment: r => ({ type: 'payD', d: r.driverId, amt: r.amount }),
  factory_payment: r => ({ type: 'payI', i: r.factoryId, amt: r.amount }),
  ice: r => ({ type: 'ice', i: r.factoryId, f: r.farmId, d: r.driverId, q: r.qty, sp: r.supplierPrice, fp: r.farmPrice, ...(r.confirmed ? {} : { wt: 1 }) }),
  trip: r => ({ type: 'trip', d: r.driverId, r: r.routeId, sf: r.supplierFare, ff: r.farmId ? r.farmFare : 0, ...(r.farmId ? { f: r.farmId } : {}) }),
  expense: r => ({ type: 'exp', f: r.farmId, d: r.driverId, cat: r.category, amt: r.amount }),
  expense_cut: r => ({ type: 'cut', f: r.farmId, cat: r.note || 'فرق مصاريف', amt: r.amount }),
  company_expense: r => ({ type: 'cx', cat: r.category, amt: r.amount, why: r.note }),
  box: r => ({ type: 'box', from: loc(r.from), to: loc(r.to), ok: r.intact, bad: r.damaged, w: r.unsorted, d: r.driverId, neg: r.negligence, amt: r.cost }),
  box_swap: r => ({ type: 'box', from: 'WH', to: '#REP', ok: r.intact, bad: r.damaged, swap: 1, amt: r.cost }),
  box_fix: r => ({ type: 'bfix', to: r.to === 'intact' ? 'ok' : 'bad', n: r.count }),
  audit: r => ({ type: 'audit', loc: r.loc, ok: r.intact, bad: r.damaged }),
  driver_damage_clear: r => ({ type: 'dclr', d: r.driverId, n: r.count }),
  opening_cash: r => ({ type: 'open', p: r.entityId, amt: r.amount, rec: r.recent }),
  opening_box: r => ({ type: 'open', p: r.loc, boxes: r.intact, bad: r.damaged || 0 }),
  settlement: r => ({ type: 'settle', f: r.farmId, num: r.num, den: r.den, comm: r.commission, base: r.total, net: r.total - r.commission - r.costTotal }),
  commission_adjust: r => ({ type: 'cadj', f: r.farmId, st: r.settlementId, amt: r.amount }),
  settlement_confirm: r => r.closed ? { type: 'cls', f: r.farmId, st: r.settlementId, amt: r.closed } : r.kept ? { type: 'kep', f: r.farmId, st: r.settlementId, amt: r.kept } : null,
  // العلف اللي بيمس حساب سائق أو مزرعة. باقي العلف في شاشاته
  feed_trip: r => ({ type: 'ftrip', d: r.driverId, r: r.routeId, sf: r.fare, ...(r.batchId && { bt: 1 }) }), // bt: نقل مكونات مكتوب جوه تشغيلة
  // رحلة توزيعة بعد تأكيدها، سطر لكل رحلة. التوزيعة نفسها لو رحلاتها مستنية تأكيد مابتلمسش السواق
  feed_sale_trip: (r, idx) => ({ type: 'fcar', d: r.driverId, r: r.routeId, cl: feedWho(idx.current.get(r.saleId) || idx.recs.get(r.saleId)), sf: r.freight }),
  feed_sale: r => r.freight ? { type: 'fcar', d: r.driverId, r: r.routeId, cl: feedWho(r), sf: r.freight } : null,
  feed_deduct: r => ({ type: 'fded', f: r.farmId, st: r.settlementId, amt: r.amount, ...(r.farmAccount && { fa: 1 }) }),
};
const forgive = (r, E) => { const k = { merchant: 'm', farm: 'f', driver: 'd', factory: 'i' }[E.get(r.entityId).kind]; return k === 'm' ? { type: 'disc', m: r.entityId, amt: r.amount, why: 'سماح' } : { type: 'fgv', [k]: r.entityId, amt: r.amount }; };

function shown(r, idx) {
  // أي نوع جديد بيمس رصيد ومالوش اسم هنا يظهر «حركة أخرى»، فالكشف يفضل قافل على الرصيد
  const v = r.type === 'forgive' ? forgive(r, idx.entities) : SHOW[r.type] ? SHOW[r.type](r, idx) : moneyEffects(r).length ? { type: 'etc', p: moneyEffects(r)[0][0], amt: Math.abs(moneyEffects(r)[0][1]) } : null;
  return v && { ...v, id: r.id, op: r.opId, date: r.date, at: Date.parse(r.createdAt), note: r.note || (r.batchId ? 'نقل مكونات' : undefined), src: r, ...(r.replaces ? { rep: r.replaces } : {}) };
}

export function figures(ledger, { today }) {
  const state = derive(ledger), idx = state.idx, E = [...idx.entities.values()].filter(e => KIND[e.kind] && !e.deleted).map(party);
  // المحذوف بيفضل اسمه ظاهر في الورق القديم
  const names = Object.fromEntries([...idx.entities.values()].filter(e => KIND[e.kind]).map(e => [e.entityId, party(e)]));
  const st = new Map(state.settlements.map(s => [s.id, s])), audit = new Map(state.audits.map(a => [a.id, a]));
  const live = state.live.map(r => shown(r, idx)).filter(Boolean);
  for (const r of live) if (r.type === 'settle') { const s = st.get(r.id); r.comm = s.commissionNow; r.net = s.pending ? s.pending.oldNet : s.net; r.num = s.num; r.den = s.den; r.pnd = !!s.pending; }

  const fx = r => r.src ? moneyEffects(r.src) : [];
  const bfx = r => r.type === 'audit' ? [[r.loc, audit.get(r.id).diffIntact, audit.get(r.id).diffDamaged]] : boxEffects(r.src).map(([l, a, b]) => [loc(l), a, b]).filter(x => x[0] !== '#UNSORTED');
  const onF = (r, id) => sum(fx(r).filter(x => x[0] === id), x => x[1]);
  const bal = id => state.cash.get(id) || 0, bx = id => state.boxes.get(id)?.intact || 0;

  // كشف الجهة بالسطر، وكشف المخزن. الأرصدة بعد كل سطر من المحرك
  const book = new Map(), byId = new Map(live.map(r => [r.id, r]));
  const rows = id => { if (!book.has(id)) book.set(id, accountStatement(state, id).rows.filter(x => byId.has(x.id) && byId.get(x.id).type !== 'kep' && !(byId.get(x.id).type === 'cadj' && !x.amount))); return book.get(id); };
  const led = id => rows(id).map(x => ({ r: byId.get(x.id), m: x.amount, b: x.boxes, am: x.after, ab: x.boxesAfter.intact }));
  const bled = id => rows(id).filter(x => x.boxes || x.damaged || x.type === 'audit').map(x => ({ r: byId.get(x.id), i: x.boxes, j: x.damaged, a: x.boxesAfter.intact, b: x.boxesAfter.damaged }));
  const bAt = (id, d) => bled(id).filter(x => x.r.date <= d).pop() || { a: 0, b: 0 };
  const past = new Map(), at = d => { if (d >= today) return state; if (!past.has(d)) past.set(d, derive(ledger, { asOf: d })); return past.get(d); };
  const cashAt = d => Object.fromEntries(at(d).cash);

  // التصفية: بنودها وصافيها من المحرك
  const stOf = s => st.get(s.id);
  const coveredBy = s => live.filter(r => ['sale', 'ice', 'trip', 'exp', 'cut'].includes(r.type) && idx.covered.get(rootOf(r.src)) === s.id);
  const setB = s => {
    const all = statement(state, s.f), mine = new Set(coveredBy(s).map(r => r.id)), e = all.findIndex(r => r.id === s.id), start = stOf(s).start;
    const last = all.slice(0, e).findLast(r => r.type === 'settlement')?.date || '';
    let pre = 0, paid = 0, back0 = 0;
    all.slice(0, e).forEach(r => { if (r.type === 'farm_payment' && r.date >= start && r.date > last) paid -= r.amount; else if (r.type === 'farm_collection' && r.date >= start && r.date > last) back0 += r.amount; else if (!mine.has(r.id)) pre += r.amount; });
    const adj = -sum(all.filter(r => r.type === 'settlement_confirm' && r.settlementId === s.id), r => r.amount), net = stOf(s).net;
    /* بعد التصفية: خصم العلف، واللي اتدفع أو اتساب. طول ما مافيش دورة بعدها الباقي = رصيد المزرعة.
       لو دورة بعدها مفتوحة: الدفع بيقفل باقي التصفية دي الأول. ولو اتصفّت: الباقي اترحّل لورقتها، فمايتدفعش من ورقتين */
    const z = all.findIndex((r, i) => i > e && r.type === 'settlement'), next = z < 0 ? null : all[z];
    const post = all.slice(e + 1, next ? z : undefined).filter(r => !(next && r.date >= st.get(next.id).start && r.date > s.date)), sumOf = t => 0 - sum(post.filter(r => r.type === t), r => r.amount);
    const fd = -sum(all.filter(r => r.type === 'feed_deduct' && r.settlementId === s.id), r => r.amount), due = net + pre - paid + back0 - adj - fd;
    const newer = !next && (post.some(r => ['sale', 'ice', 'trip', 'expense', 'expense_cut'].includes(r.type) && !mine.has(r.id)) || !!state.cycles.get(s.f)?.open);
    // المدفوع بعدها ناقص اللي رجع من العميل. مع دورة مفتوحة مايعدّيش باقي التصفية دي
    const out = sumOf('farm_payment'), inn = -sumOf('farm_collection'), fg = sumOf('forgive'), keep = stOf(s).confirms.filter(c => c.kept),
      // التصليح نزّل الصافي بعد ما اتدفع: اللي اتدفع كان بتاع التصفية دي، فالباقي يبيّن إن العميل عليه الفرق
      cut = sum(keep, c => Math.min(0, c.kept)) + Math.min(0, stOf(s).pending?.diff || 0),
      after = newer ? Math.min(out, Math.max(0, due - cut)) : out, back = newer ? Math.min(inn, after - Math.min(after, due)) : inn, got = after - back,
      gone = newer ? Math.max(0, Math.min(fg, Math.max(0, due - got))) : fg, left = due - got - gone;
    const kept = left && !next ? sum(keep, c => c.kept) : 0;
    return { net, pre, paid, back0, adj, fd, after, back, fg: gone, kept, keptOn: keep.at(-1)?.date, ...(next && left ? { to: next.date, moved: left, left: 0 } : { left }) };
  };
  const open = (f, types) => { const c = state.cycles.get(f); return c ? [...c.sales, ...c.costs].map(r => byId.get(r.id)).filter(r => r && (!types || types.includes(r.type))) : []; };
  const payN = f => { const p = pendingCosts(state, { farmId: f }); return { b: bal(f), c: settleSuggestion(state, { farmId: f }).commission, a: p.amount, q: 0 }; };

  // المتأخرين: من حساب الأعمار في المحرك
  const age = new Map(), ages = d => { if (!age.has(d)) age.set(d, buyerAges(at(d), { today: d })); return age.get(d); };
  const late = (id, b = today) => { const a = ages(b).get(id); return { b: a.balance, a: a.from, s7: a.recent.sold, w: Math.max(0, a.recent.owed), old: a.older.owed, paid: a.recent.sold - a.recent.owed }; };
  const oldO = (id, b = today) => { const a = ages(b).get(id); if (a.balance <= 0) return 0; return oldest(at(b), id); };
  function oldest(s, id) {
    let left = 0; const debts = [];
    for (const r of s.live) for (const [who, amt] of moneyEffects(r)) if (who === id) { if (amt < 0 || r.type === 'forgive') left -= amt; else debts.push(r); }
    debts.sort((x, y) => (y.type === 'opening_cash') - (x.type === 'opening_cash'));
    for (const r of debts) { left -= r.amount; if (left < 0) return byId.get(r.id) || shown(r, s.idx); }
    return 0;
  }

  const moS = (from, to) => {
    const m = periodSummary(state, { from, to });
    const R = [['العمولة', m.commission], ['فرق سعر الثلج', m.iceMargin], ['فرق سعر الرحلات', m.tripMargin], ['خصومات', -m.discounts], ['ديون معدومة', -m.badDebts], ['سماح', -m.forgiven], ['تنازل عن مصاريف', -m.expenseCuts], ['شراء بكش', -m.boxPurchases], ['مصاريف الشركة', -m.companyExpenses]].filter((x, i) => !i || x[1]);
    return { R, net: m.net, wf: m.waiting.farms, ws: m.waiting.amount, wi: m.waiting.ice, wa: m.waiting.iceAmount };
  };

  const WAIT = { trip: 'trip', trip_changed: 'trip2', ice: 'ice', ice_missing: 'noice', day: 'day', settlement: 'settle', unsorted: 'box' };
  // رحلات توزيعات العلف: مستنية تأكيد، أو توزيعتها اتغيّرت أو اتلغت بعد التأكيد
  const FEED_WAIT = x => x.kind === 'feed_trip' ? 'fcar' : x.kind === 'feed_trip_changed' ? x.removed ? 'fcar0' : 'fcar2' : '';
  const wait = () => alerts(state, { today }).confirm.items.map(x => ({ k: WAIT[x.kind] || 'other', date: x.date, f: x.farmId || x.from, d: x.driverId, n: x.count, ...(['settlement', 'trip_changed', 'unsorted'].includes(x.kind) ? { id: x.id } : {}) }))
    .concat(feedAlerts(state).confirm.items.filter(x => FEED_WAIT(x)).map(x => ({ k: FEED_WAIT(x), date: x.date, f: feedWho(x), d: x.driverId, st: x.driverId })));

  // السجل كله بأسامي التقارير، من غير اللي اتعمله تراجع. منه بيطلع «اتعدّل في أيام سابقة»
  const every = ledger.filter(r => r.type !== 'undo' && !idx.undone.has(r.id));
  const L = every.map(r => r.type === 'void' ? { id: r.id, op: r.opId, type: 'void', void: r.voidOf, date: r.date, at: Date.parse(r.createdAt), src: r } : shown(r, idx)).filter(Boolean);
  const raw = new Map(every.map(r => [r.id, r])), seen = new Map(L.map(r => [r.id, r]));
  const day = r => localDay(r.src.createdAt);
  // تأكيد التلج زي ما هو مش تعديل
  const sameIce = (o, n) => o.type === 'ice' && n.type === 'ice' && !o.confirmed && n.confirmed;
  // التعديل يتعدّ لو يومه كان اتسلّم قبلها، لأن الورقة اللي مع الناس هي اللي بقت قديمة
  const pos = new Map(ledger.map((r, i) => [r.id, i])), sent = ({ e, o }) => (state.deliveries.get(o.date) || []).some(x => pos.get(x.id) < pos.get(e.id));
  const ed4 = (a, b) => L.filter(e => (e.rep || e.void) && seen.has(e.rep || e.void)).map(e => ({ e, o: seen.get(e.rep || e.void) }))
    .filter(({ e, o }) => !(e.rep && sameIce(raw.get(e.rep), raw.get(e.id))) && day(e) >= a && day(e) <= b && o.date < a).filter(sent);

  // «اتفقنا» والتسليم: نقط في السجل، والأرقام القديمة المحرك بيحسبها منها
  const old = id => byId.get(id) || seen.get(id);
  const agreed = id => { const a = state.agreements.get(id)?.at(-1); return a && { date: a.date, am: a.amount, ab: a.boxes, at: Date.parse(a.createdAt), rec: a }; };
  const since = (id, v, to) => {
    const g = sinceAgreement(ledger, v.rec, { to }), show = x => ({ kind: x.kind, r: old(x.id), m: x.amount, b: x.boxes, d: x.day, am: x.after, ab: x.boxesAfter, ...(x.was ? { was: { m: x.was.amount, b: x.was.boxes } } : {}) });
    return { rows: g.rows.map(show), changes: g.changes.map(show) };
  };
  const dels = d => (state.deliveries.get(d) || []).map(r => ({ n: r.n, at: Date.parse(r.createdAt), lk: r.shape?.lk, shape: r.shape || {}, rec: r }));
  const changes = rec => {
    const c = deliveryChanges(ledger, rec), feed = s => new Map(s.live.filter(r => isFeed(r) && r.date === rec.date && shown(r, idx)).map(r => [rootOf(r), r]));
    // المحرك بيقارن السمك بس، وقسم السائقين والتصفية فيهم علف
    const past = stateAt(ledger, rec.lastId), was = feed(past), now = feed(state), body = (r, x) => JSON.stringify([moneyEffects(r), r.routeId, shown(r, x).cl]); // الاسم من توزيعة الرحلة يومها
    for (const [root, r] of now) if (!was.has(root)) c.rows.push({ kind: 'added', root, now: r }); else if (body(was.get(root), past.idx) !== body(r, idx)) c.rows.push({ kind: 'changed', root, was: was.get(root), now: r });
    for (const [root, r] of was) if (!now.has(root)) { const n = state.live.find(x => rootOf(x) === root); c.rows.push({ kind: 'removed', root, was: r, now: n && shown(n, idx) ? n : null }); }
    return { rows: c.rows.map(x => x.kind === 'settlement' ? { kind: x.kind, root: x.root, r: old(x.root), was: x.was.net, now: x.now.net } : { kind: x.kind, root: x.root, was: x.was && shown(x.was, isFeed(x.was) ? past.idx : idx), now: x.now && shown(x.now, idx) }), balances: c.balances };
  };

  const root = new Map(every.filter(r => r.root).map(r => [r.id, r.root]));
  const X = { live, E: names, cash: Object.fromEntries(state.cash), box: Object.fromEntries([...state.boxes].map(([k, v]) => [loc(k), v.intact])), bad: Object.fromEntries([...state.boxes].map(([k, v]) => [loc(k), v.damaged])),
    neg: Object.fromEntries(state.driverDamage), rt: r => root.get(r.id) || r.id, root, un: state.unsorted, aud: {}, cov: new Set(idx.covered.keys()) };
  return { E, L, co: state.company, X, state, BK: { unit: 100, lateSet: state.settings.lateDays, fx, bfx, led, bled, bAt, onF, bal, bx, cashAt, sItems: coveredBy, sNet: s => stOf(s).net, rate: s => stOf(s).commissionNow === commissionOf(stOf(s).totalNow, s.num, s.den, idx.recs.get(s.id).round) ? rateT(s.num, s.den) : 'مُعدّلة', stl: () => live.filter(r => r.type === 'settle' && stOf(r).pending), open, payN, wait, noPrice: () => drafts(state).map(r => byId.get(r.id)), late, oldO, moS, setB, ed4, agreed, since, dels, day: () => today }, changes };
}

// الأرقام زي ما كانت بعد السجل ده بالظبط، مهما اتعدّل بعده
export function figuresAt(ledger, id, { today }) {
  const i = ledger.findIndex(r => r.id === id);
  if (i < 0) throw new Error('هذا السجل غير موجود');
  return figures(ledger.slice(0, i + 1), { today });
}
