// ترجمة اللي الشاشة غيّرته في بياناتها لعمليات الحسابات. الشاشة بتكتب بشكلها، والمقارنة هنا بتطلّع خطوات بأسامي ops.js.
// كل خطوة دالة (state, recs): بتشوف الدفتر بعد اللي قبلها، فخطوة ممكن تكمّل على حركة لسه متعملة في نفس الحفظة.
import { fail } from '../../src/errors.js';
import { diffOf } from '../../src/rules.js';
import { settleSuggestion } from '../../src/settle.js';
import { tripSuggestions } from '../../src/trips.js';
import { KIND, LOC, NO_ROUTE, NOTE_CUT } from './project.js';

const back = m => Object.fromEntries(Object.entries(m).map(([a, b]) => [b, a]));
const ENGINE_KIND = back(KIND), ENGINE_LOC = back(LOC);
const loc = x => ENGINE_LOC[x] || x;
const c = v => Math.round((+v || 0) * 100);
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const step = (op, input, opts) => () => ({ op, input, opts });

/* حركة من الشاشة: اسم العملية وخاناتها، ونوع حركتها في السجل */
const ENC = {
  sale: r => ['sale', 'sale', { farmId: r.f, merchantId: r.m, driverId: r.d, boxes: r.boxes || 0, empties: r.emp || undefined, amount: c(r.amt) }],
  coll: r => ['collect', 'collection', { merchantId: r.m, amount: c(r.amt) }],
  disc: r => ['discount', 'discount', { merchantId: r.m, amount: c(r.amt), kind: /معدوم/.test(r.why || '') ? 'bad_debt' : 'discount', note: r.note ? (r.why || 'خصم') + NOTE_CUT + r.note : r.why }],
  payF: r => ['payFarm', 'farm_payment', { farmId: r.f, amount: c(r.amt) }],
  colF: r => ['collectFarm', 'farm_collection', { farmId: r.f, amount: c(r.amt) }],
  payD: r => ['payDriver', 'driver_payment', { driverId: r.d, amount: c(r.amt) }],
  adv: r => ['advance', 'driver_advance', { driverId: r.d, amount: c(r.amt) }],
  payI: r => ['payFactory', 'factory_payment', { factoryId: r.i, amount: c(r.amt) }],
  ice: r => ['ice', 'ice', { factoryId: r.i, farmId: r.f, driverId: r.d, qty: r.q, supplierPrice: c(r.sp) || undefined, farmPrice: c(r.fp) }],
  trip: r => r.wf ? r.f ? fail('FIELD', 'رحلة العلف لا ترتبط بمزرعة. اختر نوع رحلة سمك، أو احذف المزرعة') : ['feedTrip', 'feed_trip', { driverId: r.d, routeId: r.r || undefined, fare: c(r.sf) }] : ['trip', 'trip', { driverId: r.d, farmId: r.f || undefined, routeId: r.r && r.r !== NO_ROUTE ? r.r : undefined, supplierFare: c(r.sf), farmFare: r.f ? c(r.ff) : undefined }],
  exp: r => ['expense', 'expense', { farmId: r.f, category: r.cat, amount: c(r.amt) }],
  cx: r => ['companyExpense', 'company_expense', { category: r.cat, amount: c(r.amt) }],
  bfix: r => ['fixBoxes', 'box_fix', { to: r.to === 'ok' ? 'intact' : 'damaged', count: r.n }],
  audit: r => ['audit', 'audit', { loc: r.loc, intact: r.ok, damaged: r.loc === 'WH' ? r.bad || 0 : undefined }],
  dclr: r => ['clearDamage', 'driver_damage_clear', { driverId: r.d, count: r.n }],
  no: r => r.what === 'ice' ? ['noIce', 'ice_dismiss', { farmId: r.f }] : ['dismissTrip', 'trip_dismiss', { farmId: r.f, driverId: r.d }],
  dayok: r => ['confirmDay', 'day_confirm', { farmId: r.f }],
  box(r) {
    const cost = c(r.cost) || undefined;
    if (r.to === '#REP') {
      if (r.bad) return ['swapBoxes', 'box_swap', { damaged: r.bad, intact: r.ok || 0, cost }];
      if (cost) fail('FIELD', 'التكلفة تتسجّل مع تالف خارج. اكتب التالف، أو سجّلها «شراء بكش»');
      return ['box', 'box', { from: '#REPLACE', to: 'WH', intact: r.ok, damaged: 0 }];
    }
    return ['box', 'box', { from: loc(r.from), to: loc(r.to), intact: r.w ? 0 : r.ok || 0, damaged: r.w ? 0 : r.bad || 0, unsorted: r.w || undefined, driverId: r.d, negligence: r.neg && r.d && r.bad && !r.w ? true : undefined, cost: r.from === '#BUY' ? cost : undefined }];
  },
};
const IN_BATCH = 'هذا النقل مسجّل داخل تشغيلة علف. عدّله أو احذفه من التشغيلة';
const noted = r => r.type === 'disc' ? {} : { note: r.note || undefined };
function encode(r) {
  const f = ENC[r.type];
  if (!f) fail('TYPE', 'لا يمكن تسجيل هذه الحركة من هنا');
  const [op, type, input] = f(r);
  return { op, type, input: { ...input, ...noted(r), date: r.date } };
}

function create(r) {
  if (r.type === 'void') fail('TARGET', 'الحركة غير موجودة');
  if (r.type === 'open') return [...(r.amt ? [step('openCash', { entityId: r.p, amount: c(r.amt), recent: c(r.rec) || undefined, date: r.date })] : []),
    ...(r.boxes || r.bad ? [step('openBox', { loc: r.p, intact: r.boxes || 0, damaged: r.bad || undefined, date: r.date })] : [])];
  if (r.type === 'settle') return [settle(r)];
  const { op, input } = encode(r);
  if (r.type === 'ice' && !r.wt) return [step(op, input), (_, recs) => ({ op: 'confirmIce', input: { id: recs.findLast(x => x.type === 'ice').id, farmPrice: input.farmPrice } })];
  if (r.type === 'trip' && r.f) return [state => ({ op: tripSuggestions(state, { driverId: r.d, farmId: r.f }).some(s => s.date === r.date) ? 'confirmTrip' : 'trip', input })];
  return [step(op, input)];
}
// المصاريف اللي صاحب الشغل كتبها = المسجّل + الفرق. المسجّل بيتقرا وقت الحفظ
const settle = r => state => {
  const ratio = r.pc ? { num: r.pc, den: 100 } : {}, g = settleSuggestion(state, { farmId: r.f, date: r.date, ...ratio });
  return { op: 'settle', input: { farmId: r.f, date: r.date, ...ratio, commission: c(r.comm), ...(r.xd ? { costTotal: g.costTotal + c(r.xd), costReason: r.xr } : {}), ...(r.fd ? { feedDeduct: c(r.fd) } : {}), ...(r.fdf ? { feedDeductFarm: c(r.fdf) } : {}) } };
};

const cancel = id => step('cancel', { id });
function patchOf(was, now) {
  const p = {};
  for (const k of new Set([...Object.keys(was), ...Object.keys(now)])) if (!same(was[k], now[k])) p[k] = now[k] ?? null;
  return p;
}
function edit(r, old, source, state) {
  const id = r.rep;
  if (r.type === 'open') {
    const src = source.get(old.id) || [], cash = src.find(x => x.type === 'opening_cash'), box = src.find(x => x.type === 'opening_box'), out = [];
    const amt = c(r.amt), rec = c(r.rec), n = r.boxes || 0, bad = r.bad || 0;
    if (cash && !amt) out.push(cancel(cash.id));
    else if (cash && (cash.amount !== amt || (cash.recent || 0) !== rec)) out.push(step('edit', { id: cash.id, amount: amt, recent: rec || null }));
    else if (!cash && amt) out.push(...create({ ...r, boxes: 0, bad: 0 }));
    if (box && !n && !bad) out.push(cancel(box.id));
    else if (box && (box.intact !== n || (box.damaged || 0) !== bad)) out.push(step('edit', { id: box.id, intact: n, damaged: bad || null }));
    else if (!box && (n || bad)) out.push(...create({ ...r, amt: 0 }));
    return out;
  }
  if (r.type === 'settle') {
    // «اتحاسبنا» بقت «لسه في حسابه» أو العكس. التأكيد اللي رجّع مقفول قديم متسجّل بالسالب، فاختياره معكوس
    if (r.ch) return [step('changeClose', { id: r.ch.id, keep: (r.ch.cl === 'keep') !== !!old.cf?.find(x => x.id === r.ch.id)?.back })];
    const st = state.settlements.find(s => s.id === id);
    if (r.date === old.date) {
      // العمولة والنسبة وفرق المصاريف بيتصلّحوا على التصفية نفسها، وبعدها التأكيد في نفس الحفظة
      const fix = { id }, diff = diffOf(state.idx, id);
      // كل حساب علف وخصمه: الشخصي fd والمزرعة fdf
      const cutOf = (own, fd) => { const cut = state.live.find(x => x.type === 'feed_deduct' && x.settlementId === id && !x.farmAccount === !own); return fd === (cut?.amount || 0) ? [] : [!cut ? step('feedDeduct', { settlementId: id, amount: fd, ...(own && { farmAccount: true }) }) : fd ? step('edit', { id: cut.id, amount: fd }) : cancel(cut.id)]; };
      if (!same(r.pc, old.pc)) Object.assign(fix, r.pc ? { num: r.pc, den: 100 } : { num: state.settings.num, den: state.settings.den });
      if (fix.num || c(r.comm) !== st.commissionNow) fix.commission = c(r.comm);
      if (c(r.xd) !== st.costDiff) Object.assign(fix, { costTotal: st.costsNow - st.costDiff + c(r.xd), costReason: r.xr });
      else if (diff && r.xr && r.xr !== diff.note) fix.note = r.xr;
      const { note, ...change } = fix;
      return [...(Object.keys(change).length > 1 ? [step('fixSettlement', change)] : []), ...(note ? [step('edit', { id: diff.id, note })] : []),
        ...confirmSteps(id, r.cl),
        ...cutOf(false, c(r.fd)), ...cutOf(true, c(r.fdf))];
    }
    return [cancel(id), settle({ ...r, xd: r.xd || 0 })];
  }
  // رحلة توزيعة: أجرتها ويومها وسائقها من التوزيعة نفسها، وهنا البيان بس
  if (old.ft) {
    if (r.type !== 'trip' || r.f || r.d !== old.d || r.date !== old.date || c(r.sf) !== c(old.sf) || (r.r || '') !== (old.r || '')) fail('FIELD', 'رحلة توزيعة علف. عدّل التوزيعة من العلف، ثم أكّد الرحلة هنا');
    return same(r.note || null, old.note || null) ? [] : [step('edit', { id, note: r.note || null })];
  }
  if (old.bt) fail('FIELD', IN_BATCH); // والتشغيلة مقفولة لحد ما تتفتح للتعديل
  // تعديل مبلغ سلفة قديمة بيفضل سلفة
  const now = encode(old.type === 'adv' && r.type === 'payD' && old.d === r.d ? { ...r, type: 'adv' } : r), was = encode(old);
  if (state.idx.recs.get(id)?.type !== now.type) return [cancel(id), ...create({ ...r, rep: undefined })];
  const patch = patchOf(was.input, now.input);
  if (r.type === 'ice' && old.wt && (r.cf || !r.wt)) return [step('confirmIce', { id, ...patch })];
  return Object.keys(patch).length ? [step('edit', { id, ...patch })] : [];
}

function records(db, base, source, state) {
  const byId = new Map(base.L.map(r => [r.id, r])), feedRoutes = new Set(db.E.filter(e => e.kind === 'route' && e.fk === 'feed').map(e => e.id)), out = [];
  for (const x of db.L.slice(base.L.length)) {
    const r = x.type === 'trip' ? { ...x, wf: feedRoutes.has(x.r) ? 1 : undefined } : x; // نوع الرحلة هو اللي يقول سمك ولا علف
    const target = r.void || r.rep, old = target && byId.get(target);
    if (target && !old) fail('TARGET', 'الحركة عُدّلت أو أُلغيت من قبل');
    if (r.void && old.bt) fail('FIELD', IN_BATCH);
    if (r.void) out.push(...(old.type === 'open' ? source.get(old.id).map(x => cancel(x.id)) : [cancel(r.void)]));
    else out.push(...(r.rep ? edit(r, old, source, state) : create(r)));
  }
  return out;
}

/* تأكيد التصفية. لو الأرقام الجديدة مافيهاش سؤال ولسه فيه سؤال قديم (دفعة اتعدّلت بعد «اتحاسبنا»)، الاختيار بتاعه هو وبيتأكد في نفس الحفظة.
   لو السؤالين موجودين، ده للجديد بس، والتصفية تفضل مستنية للقديم */
export const confirmSteps = (id, cl) => {
  const again = s => s.settlements.find(x => x.id === id).pending ? { op: 'reconfirm', input: { id }, close: cl } : null;
  return [again, (s, recs) => { const c = recs.findLast(r => r.type === 'settlement_confirm'); return c && !c.closed && !c.kept ? again(s) : null; }];
};
const fields = e => ({
  kind: ENGINE_KIND[e.kind], name: e.name, archived: e.off ? true : undefined,
  ...(e.kind === 'client' || e.kind === 'merch' ? { phone: e.ph || undefined } : {}), ...(e.kind === 'merch' ? { manager: e.mg || undefined } : {}),
  ...(e.kind === 'driver' ? { phone: e.ph || undefined, phones: e.phs?.length ? e.phs : undefined } : {}),
  ...(e.kind === 'farm' ? { clientId: e.c, isDefault: e.def ? true : undefined, noIce: e.ni ? true : undefined } : {}),
  ...(e.kind === 'ice' ? { price: c(e.sp), farmPrice: c(e.fp) } : {}),
  ...(e.kind === 'route' ? { business: e.fk || 'fish', fare: c(e.sf), farmFare: e.fk === 'feed' ? undefined : c(e.ff), isDefault: e.def ? true : undefined } : {}),
});
function entities(db, base, newId) {
  const was = new Map(base.E.map(e => [e.id, e])), out = [], late = [], done = new Set();
  const isNew = e => !was.has(e.id);
  for (const e of db.E) {
    if (done.has(e.id)) continue;
    if (e.id === NO_ROUTE) {
      const f = fields(e);
      if (!e.def || same(f, fields(was.get(e.id) || {}))) continue;
      out.push(step('setEntity', { entityId: newId(), ...f }));
    } else if (isNew(e)) {
      const { kind, name, ...f } = fields(e), first = e.kind === 'client' && (db.E.find(x => x.c === e.id && isNew(x) && x.def) || db.E.find(x => x.c === e.id && isNew(x)));
      if (first) { done.add(first.id); out.push(step('setEntity', { entityId: e.id, kind, name, phone: f.phone, farmId: first.id, farmName: first.name })); if (first.ni) out.push(step('setEntity', { entityId: first.id, noIce: true })); }
      else out.push(step('setEntity', { entityId: e.id, kind, name, ...f }));
    } else {
      const p = patchOf(fields(was.get(e.id)), fields(e));
      if (!Object.keys(p).length) continue;
      // «مش افتراضية» لوحدها مالهاش خطوة: الحسابات بتشيل القديمة لما واحدة تانية تبقى الافتراضية
      if (p.isDefault === null) { delete p.isDefault; if (!Object.keys(p).length) continue; }
      if (p.archived === null) p.archived = false;
      if (p.noIce === null) p.noIce = false;
      (p.archived ? late : out).push(step('setEntity', { entityId: e.id, ...p }));
    }
  }
  return [...out, ...late];
}

const SET = { quick: 'boxCounts', iceq: 'iceCounts', cats: 'farmItems', ccats: 'companyItems', why: 'discountReasons', plus: 'plus', late: 'lateDays' };
function settings(db, base) {
  const p = {}, out = [];
  for (const [k, to] of Object.entries(SET)) if (!same(db[k], base[k])) p[to] = db[k];
  if (db.num !== base.num || db.den !== base.den) Object.assign(p, { num: db.num, den: db.den });
  if (db.wk.driver !== base.wk.driver) p.driverDay = db.wk.driver;
  if (db.wk.ice !== base.wk.ice) p.iceDay = db.wk.ice;
  if (db.bk.warn !== base.bk.warn) p.backupWarn = db.bk.warn;
  if (db.bk.auto !== base.bk.auto) p.backupAuto = db.bk.auto;
  if (Object.keys(p).length) out.push(step('setSettings', p));
  const co = {};
  for (const k of ['name', 'phone', 'logo']) if ((db.co[k] || '') !== (base.co[k] || '')) co[k] = db.co[k] || '';
  if (Object.keys(co).length) out.push(step('setCompany', co));
  return out;
}

/* base: نسخة db زي ما طلعت من project، وdb نفسها بعد ما الشاشة غيّرت فيها */
export const stepsOf = (db, base, { source, state, newId }) => [...entities(db, base, newId), ...settings(db, base), ...records(db, base, source, state)];
