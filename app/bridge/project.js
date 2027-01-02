// من سجل الحسابات لشكل البيانات اللي شاشات السمك بتقراه (db و X). قراءة بس: كل رصيد من state، ومافيش حساب جديد هنا.
import { rootOf, feedWho } from '../../src/ref.js';
import { diffOf } from '../../src/rules.js';
import { feedTrips } from '../../src/feed.js';
import { moneyEffects, boxEffects, sameFigures } from '../../src/derive.js';
import { tripSuggestions, iceMissing } from '../../src/trips.js';
import { expenseDays } from '../../src/alerts.js';
import { buyerAges } from '../../src/buyers.js';

export const KIND = { client: 'client', farm: 'farm', merchant: 'merch', driver: 'driver', factory: 'ice', route: 'route', feed_supplier: 'feed' };
export const LOC = { '#PURCHASE': '#BUY', '#LOSS': '#LOST', '#RECYCLE': '#REC', '#REPLACE': '#REP', '#EXT': '#EXT' };
export const PLUS = ['sale', 'out', 'in', 'emp', 'coll', 'settle'];
export const NO_ROUTE = '#R'; // رحلة السروح قبل ما صاحب الشغل يكتب سعرها: ظاهرة في الشاشة بس، ومش في السجل
export const NOTE_CUT = ' — '; // سبب الخصم، وبعده البيان لو اتكتب
const L = v => (v || 0) / 100;
const loc = x => LOC[x] || x;
const FEED = { feed_sale: 'نقل علف', feed_deduct: 'خصم علف من التصفية' };

/* اختيارات الفرق على تصفية مدفوعة، بالترتيب.
   دفعة اتعدّلت بعد «اتحاسبنا» والرد «لسه في حسابه»: السجل فيه تأكيد بعكس المقفول بالظبط. للشاشة ده نفس المبلغ واختياره اتغيّر، مش فرق جديد عكسه.
   علامته: نفس أرقام اللي قبله، أو (0.1.4) تأكيد تاني في نفس العملية */
function closesOf(idx, s) {
  const recs = idx.confirms.get(s.id) || [], out = [];
  s.confirms.forEach((x, i) => {
    const v = x.closed + x.kept;
    if (!v) return;
    const again = sameFigures(recs[i], recs[i - 1] || idx.recs.get(s.id)) || recs[i + 1]?.opId === recs[i].opId, undone = again ? trailing(out, -v) : null;
    if (undone) { undone.reverse().forEach(j => out.splice(j, 1)); out.push({ id: x.id, date: x.date, amt: L(-v), cl: x.kept ? 'out' : 'keep', back: 1 }); }
    else out.push({ id: x.id, date: x.date, amt: L(v), cl: x.kept ? 'keep' : 'out' });
  });
  return out;
}
// أماكن آخر «اتحاسبنا» اللي مجموعهم v بالظبط، أو null
function trailing(list, v) {
  const at = [];
  for (let j = list.length - 1, sum = 0; j >= 0; j--) if (list[j].cl === 'out') { at.unshift(j); sum += Math.round(list[j].amt * 100); if (sum === v) return at; }
  return null;
}

export const screenEntity = e => ({
  id: e.entityId, kind: KIND[e.kind], name: e.name, ...(e.archived ? { off: 1 } : {}),
  ...(e.kind === 'client' || e.kind === 'merchant' ? { ...(e.phone && { ph: e.phone }), ...(e.manager && { mg: e.manager }) } : {}),
  ...(e.kind === 'driver' ? { ...(e.phone && { ph: e.phone }), ...(e.phones && { phs: e.phones }) } : {}),
  ...(e.kind === 'farm' ? { c: e.clientId, ...(e.noIce ? { ni: 1 } : {}) } : {}),
  ...(e.kind === 'farm' || e.kind === 'route' ? { def: e.isDefault && e.business !== 'feed' ? 1 : 0 } : {}), // الافتراضي هنا للسروح. افتراضي العلف في شاشته
  ...(e.kind === 'factory' ? { sp: L(e.price), fp: L(e.farmPrice ?? e.price) } : {}),
  ...(e.kind === 'route' ? { sf: L(e.fare), ff: L(e.farmFare ?? e.fare), fk: e.business } : {}),
});

const REC = {
  sale: r => ({ type: 'sale', f: r.farmId, m: r.merchantId, d: r.driverId, boxes: r.boxes, ...(r.empties ? { emp: r.empties } : {}), amt: L(r.amount) }),
  collection: r => ({ type: 'coll', m: r.merchantId, amt: L(r.amount) }),
  discount: r => { const [why, ...x] = (r.note || '').split(NOTE_CUT); return { type: 'disc', m: r.merchantId, amt: L(r.amount), why, note: x.join(NOTE_CUT) || undefined }; },
  farm_payment: r => ({ type: 'payF', f: r.farmId, amt: L(r.amount) }),
  farm_collection: r => ({ type: 'colF', f: r.farmId, amt: L(r.amount) }),
  driver_payment: r => ({ type: 'payD', d: r.driverId, amt: L(r.amount) }),
  driver_advance: r => ({ type: 'adv', d: r.driverId, amt: L(r.amount) }),
  factory_payment: r => ({ type: 'payI', i: r.factoryId, amt: L(r.amount) }),
  ice: r => ({ type: 'ice', i: r.factoryId, f: r.farmId, d: r.driverId, q: r.qty, sp: L(r.supplierPrice), fp: L(r.farmPrice), ...(r.confirmed ? { ic2: 1 } : { wt: 1 }) }),
  ice_dismiss: r => ({ type: 'no', what: 'ice', f: r.farmId }),
  trip: r => ({ type: 'trip', d: r.driverId, ...(r.farmId ? { f: r.farmId } : {}), r: r.routeId, sf: L(r.supplierFare), ff: r.farmId ? L(r.farmFare) : 0 }),
  feed_trip: r => ({ type: 'trip', wf: 1, d: r.driverId, r: r.routeId, sf: L(r.fare), ff: 0, ...(r.batchId ? { bt: 1, note: r.note || 'نقل مكونات لتشغيلة علف' } : {}) }), // رحلة سائق للعلف: من غير مزرعة، وبره صافي السمك. bt: مكتوبة جوه تشغيلة
  feed_sale_trip: (r, idx) => ({ type: 'trip', wf: 1, ft: 1, d: r.driverId, cl: feedWho(idx.current.get(r.saleId) || idx.recs.get(r.saleId)), r: r.routeId, sf: L(r.freight), ff: 0 }), // رحلة توزيعة اتأكدت
  trip_dismiss: r => ({ type: 'no', what: 'trip', d: r.driverId, f: r.farmId }),
  expense: r => ({ type: 'exp', f: r.farmId, cat: r.category, amt: L(r.amount) }),
  company_expense: r => ({ type: 'cx', cat: r.category, amt: L(r.amount) }),
  box: r => r.from === '#REPLACE' ? { type: 'box', from: 'WH', to: '#REP', ok: r.intact, bad: 0 }
    : { type: 'box', from: loc(r.from), to: loc(r.to), ok: r.intact, bad: r.damaged, w: r.unsorted || 0, d: r.driverId, neg: r.negligence ? 1 : 0, ...(r.cost ? { cost: L(r.cost) } : {}) },
  box_swap: r => ({ type: 'box', from: 'WH', to: '#REP', ok: r.intact, bad: r.damaged, ...(r.cost ? { cost: L(r.cost) } : {}) }),
  box_fix: r => ({ type: 'bfix', to: r.to === 'intact' ? 'ok' : 'bad', n: r.count }),
  audit: r => ({ type: 'audit', loc: r.loc, ok: r.intact, bad: r.damaged || 0 }),
  driver_damage_clear: r => ({ type: 'dclr', d: r.driverId, n: r.count }),
  day_confirm: r => ({ type: 'dayok', f: r.farmId }),
  forgive: (r, idx) => idx.entities.get(r.entityId)?.kind === 'merchant' ? { type: 'disc', m: r.entityId, amt: L(r.amount), why: 'سماح' } : other(r, 'سماح'),
};
// حركة مالهاش فورم في شاشات السمك (علف مثلاً) بس بتلمس رصيد: بتظهر باسمها وأثرها
function other(r, name) {
  const fx = moneyEffects(r).map(([id, v]) => [id, L(v)]);
  return { type: 'fx', lab: name, fx, loc: fx[0]?.[0], amt: Math.abs(fx[0]?.[1] || 0), ok: 0, bad: 0 };
}
// بتظهر جوه حركة تانية: التصفية ورصيد البداية، أو مالهاش مكان في الشاشات
const INSIDE = new Set(['commission_adjust', 'settlement_confirm', 'settlement_reason', 'late_cost', 'expense_cut', 'opening_cash', 'opening_box', 'cycle_open', 'settlement']);

export function project(state, ledger, { today }) {
  const { idx } = state, opOf = r => idx.recs.get(rootOf(r))?.opId || r.opId;
  const fixes = new Set([...idx.recs.values()].filter(r => r.type === 'settlement' && r.fix).map(r => r.fix).concat([...idx.recs.values()].filter(r => r.type === 'late_cost' && r.diff).map(r => r.costRoot)));
  const base = r => ({ id: r.id, op: opOf(r), date: r.date, at: Date.parse(r.createdAt), ...(r.note ? { note: r.note } : {}) });
  const one = r => {
    if (INSIDE.has(r.type) || fixes.has(rootOf(r))) return null;
    const v = REC[r.type] ? REC[r.type](r, idx) : moneyEffects(r).length ? other(r, [FEED[r.type] || 'حركة', r.type === 'feed_sale' && idx.entities.get(feedWho(r))?.name].filter(Boolean).join(' · ')) : null;
    if (v && r.type === 'feed_sale') v.tr = [r.driverId]; // توزيعة قديمة أجرتها محسوبة من غير تأكيد: «آخر رحلة» في الرئيسية بتعدّها
    if (!v) return null;
    const o = { ...base(r), ...v };
    if (r.replaces) { o.rep = r.replaces; if (r.type === 'ice' && r.confirmed && !idx.recs.get(r.replaces)?.confirmed) o.cf = 1; }
    if (o.note === undefined) delete o.note;
    return o;
  };

  // رصيد البداية: الفلوس والبكش حركتين في السجل وسطر واحد في الشاشة
  const opens = new Map(), source = new Map();
  for (const r of idx.current.values()) {
    if (r.type !== 'opening_cash' && r.type !== 'opening_box') continue;
    const p = r.entityId || r.loc, o = opens.get(p) || { ...base(r), type: 'open', p, amt: 0, boxes: 0 };
    if (r.type === 'opening_cash') { o.amt = L(r.amount); if (r.recent) o.rec = L(r.recent); } else { o.boxes = r.intact; if (r.damaged) o.bad = r.damaged; }
    opens.set(p, o);
    source.set(o.id, [...(source.get(o.id) || []), r]);
  }

  const inside = new Map();
  for (const [root, st] of idx.covered) if (!inside.has(st)) inside.set(st, [root]); else inside.get(st).push(root);
  // fd خصم من حساب العميل الشخصي، وfdf من حساب علف المزرعة نفسها
  const feedCut = new Map();
  for (const r of state.live) if (r.type === 'feed_deduct') feedCut.set(r.settlementId, { ...feedCut.get(r.settlementId), [r.farmAccount ? 'fdf' : 'fd']: L(r.amount) });
  const settle = s => {
    const r = idx.recs.get(s.id), fix = diffOf(idx, s.id);
    // فرق كل تأكيد على مزرعة مدفوعة: adj اتحاسبوا عليه بره، وkp لسه في الرصيد، وcf التأكيدات نفسها عشان الاختيار يتغيّر
    const cf = closesOf(idx, s), sum = cl => cf.reduce((t, x) => t + (x.cl === cl ? x.amt * 100 : 0), 0), adj = Math.round(sum('out')), kp = Math.round(sum('keep'));
    const xd = s.costDiff;
    return { ...base(r), type: 'settle', f: s.farmId, ids: (inside.get(s.id) || []).filter(x => !fix || x !== rootOf(fix)), comm: L(s.commissionNow), ...feedCut.get(s.id), base: L(s.totalNow), net: L(s.pending ? s.pending.oldNet : s.net),
      ...(s.den === 100 ? { pc: s.num } : {}), ...(xd ? { xd: L(xd), xr: fix.note } : {}), ...(adj ? { adj: L(adj) } : {}), ...(kp ? { kp: L(kp) } : {}), ...(cf.length ? { cf } : {}), ...(s.pending ? { pnd: 1, now: L(s.net), ...(s.pending.outside ? { out: { was: L(s.pending.outside.was), now: L(s.pending.outside.now) } } : {}) } : {}) };
  };
  const st = new Map(state.settlements.map(s => [s.id, settle(s)]));

  // السجل كله بترتيبه، ومعاه القديم والملغي عشان «اتغيّر إيه بعد التأكيد»
  const db = { v: 11, L: [], E: [...idx.entities.values()].filter(e => KIND[e.kind] && !e.deleted).map(screenEntity) };
  const byId = new Map(), put = o => { if (!byId.has(o.id)) { byId.set(o.id, o); db.L.push(o); } };
  const openAt = new Map([...opens.values()].map(o => [o.id, o]));
  for (const r of ledger) {
    if (idx.undone.has(r.id)) continue;
    if (r.type === 'void') { if (byId.has(r.voidOf)) put({ ...base(r), type: 'void', void: r.voidOf }); continue; }
    const o = openAt.get(r.id) || st.get(r.id) || one(r);
    if (o) put(o);
  }
  const live = [];
  for (const r of state.live) { const o = byId.get(r.id); if (o) live.push(o); }

  const s = state.settings;
  Object.assign(db, {
    num: s.num, den: s.den, quick: [...s.boxCounts], iceq: [...s.iceCounts], cats: [...s.farmItems], ccats: [...s.companyItems], why: [...s.discountReasons],
    plus: s.plus.length ? [...s.plus] : [...PLUS], co: { ...state.company }, wk: { driver: s.driverDay, ice: s.iceDay }, late: s.lateDays, bk: { warn: s.backupWarn, auto: s.backupAuto },
  });
  db.E = db.E.filter(e => e.kind !== 'feed'); // ناس العلف ليهم قوايمهم في شاشات العلف. أنواع الرحلات قايمة واحدة، وfk بيقول سمك ولا علف
  if (!db.E.some(e => e.kind === 'route' && e.def && e.fk === 'fish')) db.E.push({ id: NO_ROUTE, kind: 'route', name: 'سروح', def: 1, sf: 0, ff: 0, fk: 'fish' });

  const box = {}, bad = { WH: 0 }, X = { live, box, bad, un: state.unsorted, cash: {}, neg: {}, aud: {} };
  for (const [k, v] of state.cash) X.cash[k] = L(v);
  for (const [k, v] of state.boxes) { box[loc(k)] = v.intact; bad[loc(k)] = v.damaged; }
  for (const [k, v] of state.driverDamage) X.neg[k] = v;
  for (const a of state.audits) X.aud[a.id] = { bOk: a.bookIntact, bBad: a.bookDamaged, dOk: a.diffIntact, dBad: a.diffDamaged };
  X.root = new Map(); // آخر نسخة من كل حركة ← أصلها. التصفية بتغطي الأصول
  for (const o of db.L) { const r = idx.recs.get(o.id); if (r && rootOf(r) !== r.id) X.root.set(o.id, rootOf(r)); }
  X.rt = r => X.root.get(r.id) || r.id;
  X.cov = new Set(idx.covered.keys());
  X.E = Object.fromEntries([...[...idx.entities.values()].filter(e => KIND[e.kind] && e.deleted).map(screenEntity), ...db.E].map(e => [e.id, e]));
  // بنود كل تصفية جاهزة، بدل ما الشاشة تلف على السجل لكل تصفية
  X.items = new Map([...st.keys()].map(id => [id, []]));
  const fishCost = new Set(['sale', 'ice', 'trip', 'exp']);
  for (const o of live) { const id = fishCost.has(o.type) && idx.covered.get(X.rt(o)); if (id && X.items.has(id)) X.items.get(id).push(o); }
  X.ofItem = r => { const id = idx.covered.get(X.rt(r)); return id && st.get(id); };
  X.trips = tripSuggestions(state).map(t => ({ date: t.date, f: t.farmId, d: t.driverId }));
  /* رحلات التوزيعات اللي محتاجة المستخدم. id بالسائق والأجرة مش برقم المكان، فالضغطة على سطر قديم ماتأكدش غيره
     amt اللي هيتغيّر في رصيد السائق. chg اتأكدت والتوزيعة اتغيّرت بعدها، وoff مابقتش في التوزيعة */
  const same = new Map(), nth = k => { const n = same.get(k) || 0; same.set(k, n + 1); return `${k}~${n}`; };
  X.ftrips = feedTrips(state).flatMap(t => {
    const o = { date: t.date, d: t.driverId, cl: feedWho(t), r: t.routeId };
    if (t.status === 'pending') return [{ ...o, id: nth([t.saleId, t.driverId, t.freight].join('~')), amt: L(t.freight), sale: t.saleId, fr: t.freight }];
    if (t.status === 'changed') return [{ ...o, id: t.id, chg: 1, amt: L(t.freight - t.was.freight), was: { amt: L(t.was.freight), date: t.was.date }, now: L(t.freight) }];
    return t.status === 'removed' ? [{ ...o, id: t.id, off: 1, amt: -L(t.freight), was: { amt: L(t.freight), date: t.date } }] : [];
  });
  const driver = new Map(live.filter(r => r.type === 'sale' && r.d).map(r => [r.date + r.f, r.d]));
  X.ice = [...live.filter(r => r.wt).map(r => ({ date: r.date, f: r.f, d: r.d })), ...iceMissing(state).map(d => ({ date: d.date, f: d.farmId, d: driver.get(d.date + d.farmId) }))];
  X.days = new Map(expenseDays(state).map(d => [d.farmId + '|' + d.date, { status: d.status, at: d.confirmedAt ? Date.parse(d.confirmedAt) : 0, n: d.items.length }]));
  X.ages = new Map([...buyerAges(state, { today })].map(([id, a]) => [id, a]));
  X.ratio = f => { const e = idx.entities.get(f); if (e?.num && e.den) return [e.num, e.den]; const r = state.settlements.findLast(z => z.farmId === f); return r ? [r.num, r.den] : [s.num, s.den]; };
  return { db, X, source };
}
export { boxEffects };
