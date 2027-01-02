// الوصلة بين الشاشات والحسابات، من غير متصفح: كل نوع حركة بتتكتب بشكل الشاشة، وترجع من الدفتر بنفس شكلها وأرصدتها.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { derive } from '../src/derive.js';
import { project, NO_ROUTE } from '../app/bridge/project.js';
import { stepsOf } from '../app/bridge/writer.js';
import { makeTx, makeBook } from '../app/bridge/book.js';

const D = '2026-12-20', T = '2026-12-24';
// حسابات النموذج نفسها، للمقارنة
const core = fs.readFileSync(path.resolve(import.meta.dirname, '../app/screens/core.js'), 'utf8').replace(/^const pad=n=>/m, 'const p2=n=>').replaceAll('pad(d.', 'p2(d.');
const proto = new Function(core + ';return{seed,calc:d=>{db=d;calc();return X}}')();

export function kit(today = T) {
  let ledger = [], state = derive([]);
  const now = () => new Date(today + 'T12:00:00');
  const k = {
    get p() { return project(state, ledger, { today }); }, get ledger() { return ledger; }, get state() { return state; },
    do(change, opts = {}) {
      const p = k.p, db = { ...p.db, L: [...p.db.L], E: p.db.E.map(e => ({ ...e })), wk: { ...p.db.wk }, bk: { ...p.db.bk }, co: { ...p.db.co } };
      change(db, p.X);
      const tx = makeTx(ledger, state, { now, ...opts }).add(stepsOf(db, p.db, { source: p.source, state, newId: () => crypto.randomUUID() }));
      ({ ledger, state } = tx);
      return tx;
    },
    engine(steps) { ({ ledger, state } = makeTx(ledger, state, { now }).add(steps)); },
    push: (r, opts) => k.do(db => db.L.push({ id: crypto.randomUUID(), op: crypto.randomUUID(), date: D, ...r }), opts),
    last: t => k.p.X.live.findLast(r => r.type === t),
    cash: id => k.p.X.cash[id] || 0, box: id => k.p.X.box[id] || 0,
    edit: (t, x) => { const { op, ...o } = k.last(t); return k.push({ ...o, id: crypto.randomUUID(), op, rep: o.id, ...x }); },
  };
  k.do(db => {
    db.E = db.E.filter(e => e.id !== NO_ROUTE);
    const e = (id, kind, name, x = {}) => db.E.push({ id, kind, name, ...x });
    e('c1', 'client', 'عميل'); e('f1', 'farm', 'بحري', { c: 'c1', def: 1 }); e('f2', 'farm', 'قبلي', { c: 'c1' });
    e('m1', 'merch', 'مبيع١'); e('m2', 'merch', 'مبيع٢'); e('d1', 'driver', 'سواق١'); e('d2', 'driver', 'سواق٢');
    e('i1', 'ice', 'مصنع', { sp: 50, fp: 55 }); e('r1', 'route', 'سروح', { sf: 700, ff: 800, def: 1, fk: 'fish' }); e('r2', 'route', 'ورشة', { sf: 300, ff: 0, def: 0, fk: 'fish' });
  });
  return k;
}
const strip = ({ id, op, at, date, rep, ...r }) => r;

test('بيانات النموذج كلها: نفس أرصدة الفلوس والبكش بالحسابات الحقيقية', () => {
  const data = proto.seed(), day = r => r.date;
  const recs = data.L.map((r, i) => [r, i]).sort((a, b) => day(a[0]) < day(b[0]) ? -1 : day(a[0]) > day(b[0]) ? 1 : a[1] - b[1]).map(x => x[0]);
  const today = recs.at(-1).date, k = kit(today);
  k.do(db => { db.E.push(...data.E.filter(e => !db.E.some(x => x.id === e.id))); for (const e of data.E) Object.assign(db.E.find(x => x.id === e.id), { name: e.name }); });
  const ids = new Map();
  for (const { load, at, ...r } of recs.filter(r => !['f2'].includes(r.id))) {
    const tx = k.push({ ...r, ...(r.rep ? { rep: ids.get(r.rep) } : {}) });
    ids.set(r.id, tx.recs.find(x => !['cycle_open'].includes(x.type)).id);
  }
  const want = proto.calc(data), got = k.p.X;
  for (const e of data.E) {
    assert.equal(got.cash[e.id] || 0, Math.round((want.cash[e.id] || 0) * 100) / 100, `فلوس ${e.name}`);
    assert.equal(got.box[e.id] || 0, want.box[e.id] || 0, `بكش ${e.name}`);
  }
  assert.deepEqual([got.box.WH, got.bad.WH], [want.box.WH, want.bad.WH]);
  assert.deepEqual(got.neg, want.neg);
});

test('كل نوع حركة بيرجع من الدفتر زي ما الشاشة كتبته', () => {
  const k = kit();
  k.push({ type: 'open', p: 'WH', amt: 0, boxes: 500, bad: 3 });
  const R = [
    { type: 'box', from: '#BUY', to: 'WH', ok: 100, bad: 0, cost: 1500.5 }, { type: 'box', from: 'WH', to: 'f1', ok: 90, bad: 0, d: 'd1' },
    { type: 'box', from: 'm1', to: 'WH', ok: 5, bad: 2, d: 'd1', neg: 1 }, { type: 'box', from: 'm1', to: 'WH', ok: 0, bad: 0, w: 9 },
    { type: 'box', from: 'WH', to: '#REC', ok: 0, bad: 1 }, { type: 'box', from: 'WH', to: '#REP', ok: 4, bad: 2, cost: 60 }, { type: 'box', from: 'WH', to: '#REP', ok: 7, bad: 0 },
    { type: 'box', from: 'm1', to: '#LOST', ok: 1, bad: 0 }, { type: 'box', from: '#EXT', to: 'WH', ok: 2, bad: 1 }, { type: 'box', from: 'f1', to: 'm2', ok: 6, bad: 0 },
    { type: 'bfix', to: 'ok', n: 1 }, { type: 'bfix', to: 'bad', n: 2 }, { type: 'audit', loc: 'm2', ok: 3, bad: 0 }, { type: 'dclr', d: 'd1', n: 1 },
    { type: 'sale', f: 'f1', m: 'm1', d: 'd1', boxes: 70, amt: 105000.25 }, { type: 'coll', m: 'm1', amt: 5000 }, { type: 'disc', m: 'm1', amt: 10, why: 'سماح' }, { type: 'disc', m: 'm1', amt: 10, why: 'سماح', note: 'بيان' },
    { type: 'payF', f: 'f1', amt: 100 }, { type: 'payD', d: 'd1', amt: 50 }, { type: 'payI', i: 'i1', amt: 20 }, { type: 'exp', f: 'f1', cat: 'عمال', amt: 300, note: 'تحميل' }, { type: 'cx', cat: 'إيجار', amt: 2000 },
    { type: 'ice', i: 'i1', f: 'f1', q: 60, sp: 50, fp: 55, d: 'd2', wt: 1 }, { type: 'ice', i: 'i1', f: 'f1', q: 10, sp: 50, fp: 0, ic2: 1 }, { type: 'trip', d: 'd2', r: 'r2', sf: 300, ff: 0 }, { type: 'no', what: 'trip', d: 'd1', f: 'f1' },
  ];
  for (const r of R) {
    k.push(r);
    const got = strip(k.last(r.type)), want = { ...r };
    if (r.ic2) want.cf = 1; // التأكيد حركة لوحدها في السجل، والشاشة لازم ماتحسبهاش تعديل
    if (r.type === 'box' && r.to !== '#REP') { want.w ??= 0; want.neg ??= 0; }
    for (const o of [got, want]) for (const f of Object.keys(o)) if (o[f] === undefined) delete o[f];
    assert.deepEqual(got, want, JSON.stringify(r));
  }
});

test('التطليعة بمصاريفها عملية واحدة، والتراجع بيشيلها كلها', () => {
  const k = kit(), op = 'فاتورة';
  const tx = k.do(db => db.L.push(
    { id: 'a', op, date: D, type: 'sale', f: 'f1', m: 'm1', d: 'd1', boxes: 70, amt: 100000 }, { id: 'b', op, date: D, type: 'sale', f: 'f1', m: 'm2', d: 'd1', boxes: 30, amt: 0 },
    { id: 'c', op, date: D, type: 'ice', ic2: 1, i: 'i1', f: 'f1', q: 60, sp: 50, fp: 55 }, { id: 'd', op, date: D, type: 'trip', d: 'd1', f: 'f1', r: 'r1', sf: 700, ff: 800 }, { id: 'e', op, date: D, type: 'exp', f: 'f1', cat: 'عمال', amt: 400 }), { opId: op });
  assert.deepEqual([...new Set(tx.recs.map(r => r.opId))], [op]);
  assert.deepEqual(tx.recs.map(r => r.type), ['cycle_open', 'sale', 'sale', 'ice', 'ice', 'trip', 'expense']);
  assert.equal(k.cash('f1'), 100000 - 60 * 55 - 800 - 400);
  assert.equal(k.p.X.trips.length, 0, 'الرحلة أكدت الاقتراح');
  assert.deepEqual([...new Set(k.p.X.live.map(r => r.op))], [op]);
  const u = makeTx(tx.ledger, tx.state).add([{ op: 'undo', input: { opId: op } }]);
  assert.equal(u.state.live.length, 0);
});

test('التعديل بيبعت اللي اتغيّر بس، والإلغاء بيسيب القديم في السجل', () => {
  const k = kit();
  k.push({ type: 'sale', f: 'f1', m: 'm1', d: 'd1', boxes: 70, amt: 0, note: 'بلطي' });
  const op = k.last('sale').op;
  k.edit('sale', { amt: 90000, note: undefined });
  assert.deepEqual([k.last('sale').amt, k.last('sale').note, k.last('sale').op], [90000, undefined, op], 'العملية بتفضل فاتورة واحدة');
  assert.equal(k.edit('sale', {}).recs.length, 0);
  k.edit('sale', { d: undefined, m: 'm2', date: '2026-12-21' });
  assert.deepEqual([k.cash('m1'), k.cash('m2'), k.last('sale').d], [0, 90000, undefined]);
  k.push({ type: 'void', void: k.last('sale').id });
  assert.equal(k.last('sale'), undefined);
  assert.equal(k.p.db.L.filter(r => r.type === 'sale').length, 3);
});

test('الثلج: مسجّل ثم متأكد، والرجوع في عدد أو سعر', () => {
  const k = kit();
  k.push({ type: 'ice', i: 'i1', f: 'f1', q: 60, sp: 50, fp: 55, wt: 1 });
  assert.deepEqual([k.cash('i1'), k.cash('f1'), k.p.X.ice.length], [3000, 0, 1]);
  const { id, op, at, wt, ...o } = k.last('ice');
  k.push({ ...o, q: 65, rep: id, cf: 1 });
  assert.deepEqual([k.cash('i1'), k.cash('f1'), k.last('ice').cf], [3250, -3575, 1]);
  k.edit('ice', { fp: 60 });
  assert.equal(k.cash('f1'), -3900);
});

test('الوارد من غير فرز بيتفرز بنفس حركته، والسلفة بتفضل سلفة، وتغيير النوع بيلغي ويسجّل', () => {
  const k = kit();
  k.push({ type: 'box', from: 'm1', to: 'WH', ok: 0, bad: 0, w: 20 });
  k.edit('box', { ok: 17, bad: 3, w: 0 });
  assert.deepEqual([k.box('WH'), k.p.X.bad.WH, k.p.X.un], [17, 3, 0]);
  k.push({ type: 'adv', d: 'd1', amt: 100 }); k.edit('adv', { type: 'payD', amt: 150 });
  assert.equal(k.last('adv').amt, 150);
  k.push({ type: 'box', from: 'WH', to: '#REP', ok: 5, bad: 2 }); k.edit('box', { bad: 0 });
  assert.deepEqual([k.box('WH'), k.p.X.bad.WH], [22, 3]);
});

test('رصيد البداية: يتكتب ويتعدّل ويتمسح، فلوس وبكش كل واحد لوحده', () => {
  const k = kit(), o = () => k.last('open'), set = x => k.push({ type: 'open', p: 'm1', rep: o()?.id, ...x });
  set({ amt: 5000, boxes: 40, rec: 1000 });
  assert.deepEqual([k.cash('m1'), k.box('m1'), o().rec, k.p.X.live.length], [5000, 40, 1000, 1]);
  set({ amt: 5000, boxes: 45 }); assert.deepEqual([k.box('m1'), o().rec], [45, undefined]);
  set({ amt: 0, boxes: 45 }); assert.deepEqual([k.cash('m1'), k.box('m1')], [0, 45]);
  set({ amt: -300, boxes: 0 }); assert.deepEqual([k.cash('m1'), k.box('m1')], [-300, 0]);
  k.push({ type: 'void', void: o().id }); assert.equal(o(), undefined);
});

test('فرق على مزرعة اتصفّت واندفعت: من غير اختيار الحفظة بتقف، والاختيارين، وتغييرهم، والتحصيل من العميل', () => {
  for (const cl of ['out', 'keep']) for (const amt of [100000, 92000]) {
    const k = kit(), diff = (amt - 96000) * 0.96;
    k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 });
    k.push({ type: 'settle', f: 'f1', ids: [], comm: 3850, base: 96000, net: 92150 });
    k.push({ type: 'payF', f: 'f1', amt: 92150 });
    k.edit('sale', { amt });
    const s = k.last('settle'), d = s.now - s.net, n = k.ledger.length, again = { ...strip(s), rep: s.id, net: s.now };
    assert.ok(Math.abs(d - diff) <= 50 && s.pnd);
    assert.throws(() => k.push(again), e => e.code === 'CONFIRM' && e.close === d * 100);
    assert.equal(k.ledger.length, n);
    const tx = k.push({ ...again, ...(amt > 96000 ? { cl } : {}) }, amt > 96000 ? {} : { close: cl }); // من الشاشة، أو من السؤال
    assert.deepEqual(tx.asks, [{ kind: 'close', amount: d * 100, diff: d * 100, pick: cl, before: d * 100, after: cl === 'keep' ? d * 100 : 0 }]);
    let v = k.last('settle');
    assert.deepEqual([v.pnd, v.adj, v.kp, v.cf.map(x => [x.amt, x.cl]), k.cash('f1')], [undefined, cl === 'out' ? d : undefined, cl === 'keep' ? d : undefined, [[d, cl]], cl === 'keep' ? d : 0]);
    const to = cl === 'keep' ? 'out' : 'keep', t2 = k.push({ ...strip(v), rep: v.id, ch: { id: v.cf[0].id, cl: to } }), after = to === 'keep' ? d : 0;
    assert.deepEqual(t2.asks, [{ kind: 'balance', before: (cl === 'keep' ? d : 0) * 100, after: after * 100 }]);
    v = k.last('settle'); assert.deepEqual([v.cf.map(x => x.cl), k.cash('f1')], [[to], after]);
    k.push({ type: 'colF', f: 'f1', amt: 500, note: 'نقدي' });
    const c = k.last('colF'); assert.deepEqual([c.f, c.amt, c.note, k.cash('f1')], ['f1', 500, 'نقدي', after + 500]);
    k.edit('colF', { amt: 700 }); assert.equal(k.cash('f1'), after + 700);
    k.push({ type: 'void', void: k.last('colF').id }); assert.equal(k.cash('f1'), after);
  }
});

test('تعديل عمولة ونسبة ومصاريف تصفية مدفوعة: على التصفية نفسها ولو فيه دورة أحدث، بالسؤال، ومن غير بند زيادة', () => {
  const paid = () => {
    const k = kit();
    k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 }); k.push({ type: 'exp', f: 'f1', cat: 'عمال', amt: 500 });
    k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, base: 96000, net: 91500 }); k.push({ type: 'payF', f: 'f1', amt: 91500 });
    return k;
  };
  for (const cycle of [false, true]) for (const cl of ['out', 'keep']) for (const [x, d] of [[{ comm: 3000 }, 1000], [{ comm: 4300 }, -300], [{ xd: 200, xr: 'كارتة' }, -200], [{ xd: -100, xr: 'تنازل' }, 100], [{ pc: 5, comm: 4800 }, -800]]) {
    const k = paid(); if (cycle) k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 1, amt: 1000, date: '2026-12-22' });
    const own = cycle ? 1000 : 0, s = k.last('settle'), again = { ...strip(s), rep: s.id, ...x }, n = k.ledger.length;
    assert.throws(() => k.push(again), e => e.code === 'CONFIRM' && e.close === d * 100, `السؤال بيظهر ${cycle} ${cl} ${JSON.stringify(x)}`); assert.equal(k.ledger.length, n);
    const tx = k.push({ ...again, cl }), v = k.last('settle');
    assert.deepEqual([tx.settled(), v.id, v.pnd, v.net, k.cash('f1')], [[], s.id, undefined, 91500 + d, own + (cl === 'keep' ? d : 0)]);
    assert.deepEqual([v.comm, v.xd, v.xr, v.pc], [x.comm ?? 4000, x.xd, x.xr, x.pc]);
    if (x.xd) {
      assert.equal(k.p.X.live.filter(r => r.type === 'exp').length, 1, 'الفرق مش سطر لوحده');
      k.push({ ...strip(v), rep: v.id, xd: x.xd * 2, cl }); assert.deepEqual([k.last('settle').xd, k.cash('f1')], [x.xd * 2, own + (cl === 'keep' ? d * 2 : 0)]);
      k.push({ ...strip(k.last('settle')), rep: v.id, xr: 'سبب تاني' }); assert.equal(k.last('settle').xr, 'سبب تاني');
      k.push({ ...strip(k.last('settle')), rep: v.id, xd: 0, cl }); assert.deepEqual([k.last('settle').xd, k.last('settle').net, k.cash('f1')], [undefined, 91500, own]);
    }
    if (x.pc) { k.push({ ...strip(k.last('settle')), rep: v.id, pc: undefined, comm: 4000, cl }); assert.deepEqual([k.last('settle').pc, k.cash('f1')], [undefined, own]); }
  }
  // من غير دفع: مافيش سؤال
  const k = kit(); k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 }); k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, base: 96000, net: 92000 });
  const s = k.last('settle'), tx = k.push({ ...strip(s), rep: s.id, comm: 3000 }); assert.deepEqual([tx.asks, k.cash('f1'), k.last('settle').pnd], [[], 93000, undefined]);
});

test('دفعة اتعدّلت بعد «اتحاسبنا»: نفس الفرق بيتسأل عليه، والرصيد مابيتحرّكش غير بـ«لسه في حسابه»، والاختيار بيتغيّر بعدها', () => {
  for (const cl of ['out', 'keep']) {
    const k = kit(), S = () => k.last('settle'), save = (x = {}, o) => k.push({ ...strip(S()), rep: S().id, ...x }, o), view = () => [S().pnd, S().adj, S().kp, S().cf.map(x => [x.amt, x.cl]), k.cash('f1')];
    k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 }); k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, base: 96000, net: 92000 }); k.push({ type: 'payF', f: 'f1', amt: 92000 });
    save({ comm: 3000, cl: 'out' }); assert.equal(k.cash('f1'), 0);
    k.edit('payF', { amt: 50000 }); assert.deepEqual([S().pnd, S().out, k.cash('f1')], [1, { was: 1000, now: 1000 }, 42000]);
    const n = k.ledger.length; assert.throws(() => save(), e => e.code === 'CONFIRM' && e.close === 100000); assert.equal(k.ledger.length, n);
    const tx = save({ cl }); assert.deepEqual(tx.asks, [{ kind: 'close', amount: 100000, diff: 0, pick: cl, before: 4200000, after: cl === 'keep' ? 4300000 : 4200000 }]);
    const out = [undefined, 1000, undefined, [[1000, 'out']], 42000], keep = [undefined, undefined, 1000, [[1000, 'keep']], 43000];
    assert.deepEqual(view(), cl === 'out' ? out : keep);
    // رأيه اتغيّر رايح جاي: الرصيد بيمشي مع المكتوب
    for (const to of cl === 'out' ? ['keep', 'out', 'keep'] : ['out', 'keep', 'out']) { save({ ch: { id: S().cf[0].id, cl: to } }); assert.deepEqual(view(), to === 'out' ? out : keep, `${cl} ${to}`); }
  }
});

test('«لسه في حسابه» وبعدها الدفعة اتعدّلت وبعدها «اتحاسبنا»: الاختيار الأخير بيقفل من غير سؤال تاني', () => {
  const k = kit(), S = () => k.last('settle');
  k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 }); k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, base: 96000, net: 92000 }); k.push({ type: 'payF', f: 'f1', amt: 92000 });
  k.push({ ...strip(S()), rep: S().id, comm: 3000, cl: 'keep' }); k.edit('payF', { amt: 50000 }); assert.equal(S().pnd, undefined);
  k.push({ ...strip(S()), rep: S().id, ch: { id: S().cf[0].id, cl: 'out' } }); assert.deepEqual([S().pnd, S().cf.map(x => x.cl), k.cash('f1')], [undefined, ['out'], 42000]);
});

test('دفعة اتعدّلت وبيعة كمان: السؤال على الجديد الأول، والتصفية تفضل مستنية لحد إجابة القديم', () => {
  const k = kit(), S = () => k.last('settle'), save = x => k.push({ ...strip(S()), rep: S().id, ...x });
  k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 }); k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, base: 96000, net: 92000 }); k.push({ type: 'payF', f: 'f1', amt: 92000 });
  save({ comm: 3000, cl: 'out' }); k.edit('payF', { amt: 91500 }); k.edit('sale', { amt: 90000 });
  const cash = k.cash('f1'); let asks = 0;
  for (let i = 0; i < 3 && S().pnd; i++) { asks += save({ net: S().now, cl: 'out' }).asks.length; }
  assert.equal(S().pnd, undefined); assert.ok(asks >= 1);
  assert.equal(k.cash('f1'), Math.round(cash - S().cf.slice(1).reduce((t, x) => t + (x.cl === 'out' ? x.amt : 0), 0)));
});

test('مزرعة لا تأخذ ثلج: العلامة بتتحفظ مع عميل جديد وقديم، وبتتشال مع حفظة الثلج نفسها', () => {
  const k = kit(), ni = f => k.p.X.E[f].ni, asks = () => k.p.X.ice.filter(x => (x.f || x.farmId) === 'f1').length;
  k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 }); assert.equal(asks(), 1);
  k.do(db => { db.E.find(e => e.id === 'f1').ni = 1; }); assert.deepEqual([ni('f1'), asks()], [1, 0]);
  k.do(db => { db.E.find(e => e.id === 'f1').name = 'اسم تاني'; }); assert.equal(ni('f1'), 1);
  const ops = k.ledger.length;
  k.do(db => { delete db.E.find(e => e.id === 'f1').ni; db.L.push({ id: 'ic', op: 'ic', date: D, type: 'ice', f: 'f1', i: 'i1', q: 5, sp: 50, fp: 55 }); });
  assert.deepEqual([ni('f1'), k.last('ice').q, new Set(k.ledger.slice(ops).map(r => r.opId)).size], [undefined, 5, 1]);
  k.do(db => { db.E.find(e => e.id === 'f1').ni = 1; }); k.do(db => { db.E.find(e => e.id === 'f1').ni = 0; }); assert.equal(ni('f1'), undefined);
  k.do(db => { db.E.push({ id: 'c9', kind: 'client', name: 'جديد' }, { id: 'f9', kind: 'farm', name: 'جديد', c: 'c9', def: 1, ni: 1 }, { id: 'f8', kind: 'farm', name: 'تانية', c: 'c9', def: 0, ni: 1 }); });
  assert.deepEqual([ni('f9'), ni('f8'), k.p.X.E.f9.def], [1, 1, 1]);
});

test('التصفية: عمولة وفرق مصاريف، وتعديل فاتورتها بيستنى تأكيد، وتأكيدها، وتصحيحها', () => {
  const k = kit();
  k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 });
  k.push({ type: 'exp', f: 'f1', cat: 'عمال', amt: 500 });
  k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, xd: 100, xr: 'كارتة', base: 96000, net: 91400 });
  let s = k.last('settle');
  assert.deepEqual([s.comm, s.xd, s.xr, s.net, k.cash('f1'), k.p.X.items.get(s.id).length], [4000, 100, 'كارتة', 91400, 91400, 2]);
  assert.equal(k.p.X.live.filter(r => r.type === 'exp').length, 1, 'فرق المصاريف مش سطر لوحده');
  const tx = k.edit('sale', { amt: 120000 });
  assert.deepEqual(tx.settled().map(q => [q.was, q.now]), [[9140000, 11440000]]);
  s = k.last('settle');
  assert.deepEqual([s.pnd, s.comm, s.net], [1, 5000, 91400]);
  k.push({ ...strip(s), rep: s.id, net: 114400 });
  s = k.last('settle'); assert.deepEqual([s.pnd, s.net], [undefined, 114400]);
  k.push({ ...strip(s), rep: s.id, comm: 4500, xd: 0 });
  s = k.last('settle'); assert.deepEqual([s.comm, s.xd, k.cash('f1')], [4500, undefined, 120000 - 500 - 4500]);
  k.push({ type: 'void', void: s.id });
  assert.equal(k.cash('f1'), 119500);
});

test('خصم العلف في تصفية السمك: مع التصفية، وتعديله ومسحه لوحده، وحدّه الباقي عليه', () => {
  const k = kit();
  k.push({ type: 'sale', f: 'f1', m: 'm1', boxes: 70, amt: 96000 });
  const feed = [{ op: 'setEntity', input: { entityId: 's1', kind: 'feed_supplier', name: 'مورد' } }, { op: 'setEntity', input: { entityId: 't1', kind: 'feed_type', name: 'نوع' } }, { op: 'feedLine', input: { id: 'l1', supplierId: 's1', name: 'علف', kg: 1000, price: 1000000, feedTypeId: 't1', salePrice: 1200000, date: D } }, { op: 'feedSale', input: { clientId: 'c1', source: 'l1', kg: 1000, price: 1200000, date: D } }];
  k.engine(feed);
  assert.throws(() => k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, fd: 12001 }), e => e.code === 'DEDUCT');
  k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000, fd: 5000 });
  let s = k.last('settle'); assert.deepEqual([s.fd, s.net, k.cash('f1')], [5000, 92000, 87000]);
  k.push({ ...strip(s), rep: s.id, fd: 12000 }); s = k.last('settle'); assert.deepEqual([s.fd, k.cash('f1')], [12000, 80000]);
  k.push({ ...strip(s), rep: s.id, comm: 3000 }); s = k.last('settle'); assert.deepEqual([s.fd, k.cash('f1')], [12000, 81000]);
  k.push({ ...strip(s), rep: s.id, fd: 0 }); s = k.last('settle'); assert.deepEqual([s.fd, k.cash('f1')], [undefined, 93000]);
});

test('اللي محتاج موافقة بيتجمّع، والمنسي من دورة مصفّاة بيتسأل عليه', () => {
  const k = kit();
  k.push({ type: 'sale', f: 'f1', m: 'm1', d: 'd1', boxes: 70, amt: 96000 });
  const tx = k.push({ type: 'settle', f: 'f1', ids: [], comm: 4000 });
  assert.deepEqual(tx.asks.map(a => [a.kind, a.trips]), [['pending', 1]]);
  const forgot = { type: 'sale', f: 'f1', m: 'm2', boxes: 10, amt: 9600 };
  assert.throws(() => k.push(forgot), e => e.code === 'NO_CYCLE' && !!e.settled);
  assert.equal(k.push(forgot, { late: true }).settled().length, 1);
  assert.equal(k.last('settle').pnd, 1);
  assert.deepEqual(k.push({ type: 'coll', m: 'm1', amt: 5, date: '2026-12-30' }).asks, [{ kind: 'future', date: '2026-12-30' }]);
});

test('الأسامي والإعدادات: إضافة وتعديل وإيقاف وافتراضي واحد', () => {
  const k = kit(), E = id => k.p.X.E[id];
  k.do(db => { db.E.push({ id: 'c9', kind: 'client', name: 'جديد' }, { id: 'f9', kind: 'farm', name: 'جديد', c: 'c9', def: 1 }); db.L.push({ id: 'x', op: 'x', date: D, type: 'open', p: 'f9', amt: 50, boxes: 5 }); });
  assert.deepEqual([E('f9').c, E('f9').def, k.box('f9')], ['c9', 1, 5]);
  k.do(db => { const [a, b] = ['f1', 'f2'].map(i => db.E.find(e => e.id === i)); a.def = 0; b.def = 1; b.name = 'قبلي جديد'; });
  assert.deepEqual([E('f1').def, E('f2').def, E('f2').name], [0, 1, 'قبلي جديد']);
  k.do(db => { db.E.find(e => e.id === 'm2').off = 1; }); assert.equal(E('m2').off, 1);
  k.do(db => { db.E.find(e => e.id === 'm2').off = 0; }); assert.equal(E('m2').off, undefined);
  k.do(db => { Object.assign(db.E.find(e => e.id === 'i1'), { sp: 52.5, fp: 60 }); }); assert.deepEqual([E('i1').sp, E('i1').fp], [52.5, 60]);
  k.do(db => { for (const e of db.E) if (e.kind === 'route') e.def = e.id === 'r2' ? 1 : 0; }); assert.deepEqual([E('r1').def, E('r2').def], [0, 1]);
  k.do(db => { db.quick = [10, 20]; db.cats = [...db.cats, 'كارتة']; db.why = ['سماح']; db.num = 5; db.den = 100; db.late = 14; db.wk = { driver: 1, ice: 2 }; db.bk = { warn: 5, auto: 30 }; db.plus = ['out']; db.co = { name: 'شركة', phone: '010', logo: '' }; });
  const d = k.p.db;
  assert.deepEqual([d.quick, d.cats.at(-1), d.why, d.num, d.den, d.late, d.wk, d.bk.warn, d.plus, d.co.name], [[10, 20], 'كارتة', ['سماح'], 5, 100, 14, { driver: 1, ice: 2 }, 5, ['out'], 'شركة']);
  assert.equal(k.do(() => {}).recs.length, 0);
});

test('دفتر فاضي: السروح ظاهر من غير سعر ومش متسجّل، وأول ما يتكتب سعره بيتسجّل', () => {
  let p = project(derive([]), [], { today: T });
  assert.deepEqual(p.db.E.map(e => e.id), [NO_ROUTE]);
  const db = { ...p.db, E: [{ ...p.db.E[0], sf: 650, ff: 700 }] };
  const tx = makeTx([], derive([])).add(stepsOf(db, p.db, { source: p.source, state: derive([]), newId: () => 'route-1' }));
  p = project(tx.state, tx.ledger, { today: T });
  assert.deepEqual(p.db.E.map(e => [e.id, e.sf, e.def]), [['route-1', 650, 1]]);
});

/* ---- الحفظ ---- */
function fakeStore({ failAt = 0 } = {}) {
  const st = { ledger: [], canWrite: true, n: 0, on: new Set(), get state() { return derive(st.ledger); }, onChange: f => st.on.add(f),
    async append(recs, { after }) { await new Promise(r => setTimeout(r, 1)); if (++st.n === failAt) throw Object.assign(new Error('مساحة'), { code: 'SPACE' }); if (after !== (st.ledger.at(-1)?.id ?? null)) throw Object.assign(new Error('قديم'), { code: 'STALE' }); st.ledger = [...st.ledger, ...recs]; st.on.forEach(f => f()); } };
  return st;
}
const memo = () => { const m = new Map(); return { m, get: k => m.get(k) ?? null, set: (k, v) => v == null ? m.delete(k) : m.set(k, v) }; };
const name = n => [{ op: 'setEntity', input: { entityId: n, kind: 'merchant', name: n } }];

test('حفظتين ورا بعض بترتيبهم، ولو الأولى فشلت التانية ماتتحفظش', async () => {
  let st = fakeStore(), b = makeBook(st, memo());
  const p1 = b.commit(b.begin().add(name('أ'))), p2 = b.commit(b.begin().add(name('ب')));
  assert.equal(b.ledger.length, 2, 'الشاشة شايفة الاتنين قبل ما يتكتبوا');
  await p1; await p2; assert.equal(st.ledger.length, 2); assert.equal(b.busy, false);
  st = fakeStore({ failAt: 1 }); b = makeBook(st, memo());
  const q1 = b.commit(b.begin().add(name('أ'))), q2 = b.commit(b.begin().add(name('ب')));
  await assert.rejects(q1, e => e.code === 'SPACE'); await assert.rejects(q2, e => e.code === 'STALE');
  assert.equal(b.ledger.length, 0);
});

test('البرنامج اتقفل في نص الحفظ: بتكمل مرة واحدة لما يفتح، والفورم يبقى زي بعد الحفظ', async () => {
  for (const wrote of [false, true]) {
    const st = fakeStore(), box = memo(), b = makeBook(st, box), tx = b.begin().add(name('أ'));
    box.set('f', 'قبل');
    const job = b.commit(tx, { key: 'f', form: 'بعد' });
    const died = new Map(box.m); // اللي على الموبايل لحظة القفل
    assert.equal(died.get('f'), 'قبل');
    await job;
    const st2 = fakeStore(), box2 = { m: died, get: k => died.get(k) ?? null, set: (k, v) => v == null ? died.delete(k) : died.set(k, v) };
    if (wrote) st2.ledger = tx.recs;
    const r = await makeBook(st2, box2).recover();
    assert.deepEqual([st2.ledger.length, r.done, died.get('f'), died.has('wal')], [1, wrote ? 0 : 1, 'بعد', false]);
  }
});

test('أنواع الرحلات قايمة واحدة: رحلة سائق بنوع علف على السائق وبره السمك، وتعديلها وتحويلها وإلغاؤها', () => {
  const k = kit(), R = () => k.last('trip'), types = () => k.state.live.filter(r => /trip$/.test(r.type)).map(r => r.type);
  k.engine([{ op: 'setEntity', input: { entityId: 'rf', kind: 'route', name: 'علف بعيد', business: 'feed', fare: 50000, isDefault: true } }]);
  const e = k.p.X.E.rf; assert.deepEqual([e.fk, e.def, e.sf], ['feed', 0, 500], 'افتراضي العلف مايبقاش افتراضي السروح');
  k.push({ type: 'trip', d: 'd1', r: 'rf', sf: 500, ff: 0 }); assert.deepEqual([types(), k.cash('d1'), R().wf, R().f], [['feed_trip'], 500, 1, undefined]);
  assert.throws(() => k.push({ type: 'trip', d: 'd1', f: 'f1', r: 'rf', sf: 500, ff: 500 }), x => /لا ترتبط بمزرعة/.test(x.message));
  k.push({ ...strip(R()), rep: R().id, sf: 600 }); assert.equal(k.cash('d1'), 600);
  k.do(db => { Object.assign(db.E.find(x => x.id === 'rf'), { name: 'علف قريب', sf: 450 }); });
  const en = k.state.idx.entities.get('rf'); assert.deepEqual([en.name, en.fare, en.isDefault, en.business, k.cash('d1')], ['علف قريب', 45000, true, 'feed', 600]);
  const fish = k.p.db.E.find(x => x.kind === 'route' && x.fk === 'fish');
  k.push({ ...strip(R()), rep: R().id, r: fish.id, sf: 700 }); assert.deepEqual([types(), k.cash('d1')], [['trip'], 700]);
  k.push({ type: 'void', void: R().id }); assert.deepEqual([types(), k.cash('d1')], [[], 0]);
});

test('رحلة توزيعة علف متأكدة: بيانها يتعدّل من هنا، وأجرتها من التوزيعة، وإلغاؤها بيرجّعها مستنية', () => {
  const k = kit(), { state } = k, dr = 'd1';
  k.engine([{ op: 'setEntity', input: { entityId: 'ft', kind: 'feed_type', name: 'نامي' } }, { op: 'setEntity', input: { entityId: 'fs', kind: 'feed_supplier', name: 'مصنع' } }]);
  k.engine([{ op: 'feedLine', input: { supplierId: 'fs', feedTypeId: 'ft', kg: 5000000, price: 1000000, salePrice: 1200000 } }]);
  const src = [...k.state.feed.sources.keys()][0], farm = [...k.state.idx.entities.values()].find(e => e.kind === 'farm');
  k.engine([{ op: 'feedSale', input: { clientId: farm.clientId, source: src, kg: 1000000, trips: [{ driverId: dr, freight: 50000 }, { driverId: dr, freight: 50000 }] } }]);
  const q = k.p.X.ftrips; assert.deepEqual([q.length, new Set(q.map(t => t.id)).size, q[0].amt, k.cash(dr)], [2, 2, 500, 0]);
  k.engine([{ op: 'confirmFeedTrip', input: { saleId: q[0].sale, driverId: dr, freight: q[0].fr } }]);
  const R = () => k.last('trip'); assert.deepEqual([k.cash(dr), k.p.X.ftrips.length, R().ft, R().cl, R().f], [500, 1, 1, farm.clientId, undefined]);
  assert.throws(() => k.push({ ...strip(R()), rep: R().id, date: R().date, sf: 700 }), x => /عدّل التوزيعة/.test(x.message));
  k.push({ ...strip(R()), rep: R().id, date: R().date, note: 'بعد الضهر' }); assert.deepEqual([R().note, k.cash(dr)], ['بعد الضهر', 500]);
  k.push({ type: 'void', void: R().id }); assert.deepEqual([k.cash(dr), k.p.X.ftrips.length], [0, 2]);
});

test('نقل مكونات جوه تشغيلة: على السائق هنا، وتعديله وحذفه من التشغيلة بس', () => {
  const k = kit();
  k.engine([{ op: 'setEntity', input: { entityId: 't1', kind: 'feed_type', name: 'علف' } }, { op: 'feedBatch', input: { id: 'b1', date: D, feedTypeId: 't1', kg: 1000 } }, { op: 'feedTrip', input: { batchId: 'b1', driverId: 'd1', fare: 90000 } }]);
  const r = k.last('trip'); assert.deepEqual([r.bt, r.sf, r.note, k.cash('d1')], [1, 900, 'نقل مكونات لتشغيلة علف', 900]);
  assert.throws(() => k.edit('trip', { sf: 800 }), { code: 'FIELD' });
  assert.throws(() => k.push({ type: 'void', void: r.id }), { code: 'FIELD' });
  assert.equal(k.cash('d1'), 900);
});
