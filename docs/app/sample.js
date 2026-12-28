// دفتر التجربة: نفس بيانات النموذج المتخيّلة، متسجّلة حركة حركة بأسامي أيامها على الحسابات الحقيقية.
import { makeTx } from './book.js';
import { project } from './project.js';
import { seed } from './sample-data.js';
import { seedFeed } from './sample-feed.js';

export async function fillSample(st, stepsOf) {
  const data = seed(), out = [], ids = new Map();
  let ledger = [], state = st.state;
  const run = (day, change) => {
    const p = project(state, ledger, { today: day }), db = { ...p.db, L: [...p.db.L], E: p.db.E.map(e => ({ ...e })) };
    change(db);
    const tx = makeTx(ledger, state, { now: () => new Date(day + 'T14:00:00') }).add(stepsOf(db, p.db, { source: p.source, state, newId: () => crypto.randomUUID() }));
    ({ ledger, state } = tx); out.push(...tx.recs);
    return tx.recs;
  };
  const by = [...data.L].map((r, i) => [r, i]).sort((a, b) => a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : a[1] - b[1]).map(x => x[0]);
  run(by[0].date, db => { db.E = [...db.E.filter(e => e.id === '#R'), ...data.E]; const r = db.E.find(e => e.id === '#R'); if (r) r.def = 0; db.co = data.co; });
  const groups = [];
  for (const r of by) if (groups.at(-1)?.[0].op === r.op && groups.at(-1)[0].date === r.date) groups.at(-1).push(r); else groups.push([r]);
  for (const g of groups) {
    const recs = run(g[0].date, db => db.L.push(...g.map(({ load, at, ...r }) => ({ ...r, ...(r.rep ? { rep: ids.get(r.rep) } : {}) }))));
    const made = recs.filter(r => !['cycle_open', 'commission_adjust', 'late_cost'].includes(r.type) && !r.replaces);
    if (made.length === g.length) g.forEach((r, i) => ids.set(r.id, made[i].id));
    else { const T = { sale: 'sale', ice: 'ice', trip: 'trip', exp: 'expense' }; for (const r of g) { const m = made.find(x => x.type === T[r.type] && ![...ids.values()].includes(x.id)); if (m) ids.set(r.id, m.id); } }
  }
  // العلف بنفس العملاء والسائقين
  const f = seedFeed(), id = x => x && (/^[cd]\d/.test(x) ? x : x === 'OFFICE' ? x : 'fd' + x), maker = new Map(f.E.filter(e => e.k === 'maker').map(e => [e.id, id(e.sup)])), makers = new Set(maker.values());
  const K = { client: 'client', driver: 'driver', supplier: 'feed_supplier', type: 'feed_type', trip: 'route' }, first = f.L.reduce((a, r) => r.date < a ? r.date : a, f.L[0].date);
  const go = (day, steps) => { const tx = makeTx(ledger, state, { now: () => new Date(day + 'T15:00:00') }).add(steps); ({ ledger, state } = tx); out.push(...tx.recs); };
  const items = k => f.E.filter(e => e.k === 'item' && e.kind === k).map(e => e.name);
  go(first, [...f.E.filter(e => K[e.k] && !state.idx.entities.has(id(e.id))).map(e => ({ op: 'setEntity', input: { entityId: id(e.id), kind: K[e.k], name: e.name, date: first, ...(e.k === 'trip' ? { business: 'feed', fare: e.price } : {}), ...(makers.has(id(e.id)) ? { maker: true } : {}), ...(e.open ? { openingCash: e.open } : {}) } })), { op: 'setSettings', input: { feedItems: items('w'), feedOfficeItems: items('s') } }]);
  // العميل اللي ليه أكتر من مزرعة: كل توزيعة على مزرعة بالدور، عشان دفتر التجربة يبيّن الحسابات
  const turn = new Map(), farm = c => {
    const F = [...state.idx.entities.values()].filter(e => e.kind === 'farm' && e.clientId === c && !e.deleted && !e.archived);
    if (F.length < 2) return {};
    const n = turn.get(c) || 0; turn.set(c, n + 1); return { farmId: F[n % F.length].entityId };
  };
  const OP = {
    inv: r => ['feedBill', { supplierId: id(r.sup), closed: !r.open }],
    sup: r => ['feedLine', { ...(r.inv ? { billId: id(r.inv) } : { supplierId: id(r.sup) }), name: r.item, kg: r.kg, price: r.price || undefined, amount: r.amt, feedTypeId: id(r.type), salePrice: r.sale || undefined }],
    batch: r => ['feedBatch', { feedTypeId: id(r.type), makerId: maker.get(r.maker), kg: r.made, salePrice: r.sale, parts: r.parts.map(p => ({ line: id(p.line), ...(p.kg ? { kg: p.kg } : p.amt ? { amount: p.amt } : {}) })) }],
    dist: r => ['feedSale', { clientId: r.cl, ...farm(r.cl), source: id(r.src), kg: r.kg, price: r.price, driverId: r.drv, routeId: id(r.trip), freight: r.fr }],
    ret: r => ['feedReturn', { saleId: id(r.dist), kg: r.kg, price: r.price }],
    ord: r => ['feedOrder', { clientId: r.cl, ...farm(r.cl), feedTypeId: id(r.type), kg: r.kg }],
    payS: r => ['payFeedSupplier', { supplierId: id(r.sup), amount: r.amt }],
    haul: r => ['feedTrip', { driverId: r.drv, routeId: id(r.trip), fare: r.amt }],
  };
  for (const r of f.L) { const [op, input] = OP[r.t](r); go(r.date, [{ op, input: { id: id(r.id), date: r.date, ...input } }]); }
  await st.append(out);
}
