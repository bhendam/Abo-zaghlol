// دفتر التجربة: نفس بيانات النموذج المتخيّلة، متسجّلة حركة حركة بأسامي أيامها على الحسابات الحقيقية.
import { makeTx } from './book.js';
import { project } from './project.js';
import { seed } from './sample-data.js';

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
  await st.append(out);
}
