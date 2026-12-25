import test from 'node:test';
import assert from 'node:assert/strict';
import { accountStatement } from '../src/derive.js';
import { months, monthSummary } from '../src/report.js';
import { book, sale, settle, EGP } from './helpers.js';
import { derive } from '../src/derive.js';
import { appendChecked } from '../src/rules.js';

test('مرتجع ٧٠ سليم و١٠ تالف: الجهة تنقص ٨٠ سليم والتالف في المخزن', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'm1', intact: 100 });
  b.do('box', { from: 'm1', to: 'WH', intact: 70, damaged: 10, driverId: 'd1', negligence: true });
  assert.deepEqual(b.box('m1'), { intact: 20, damaged: 0 });
  assert.deepEqual(b.box('WH'), { intact: -30, damaged: 10 });
  assert.equal(b.s.driverDamage.get('d1'), 10);
  assert.equal(b.cash('d1'), 0, 'متابعة لا مديونية');
  b.do('clearDamage', { driverId: 'd1', count: 10 });
  assert.equal(b.s.driverDamage.get('d1'), 0);
  assert.equal(b.box('WH').damaged, 10, 'تصفية العدّاد مابترجّعش صناديق');
});

test('التالف مايدخلش عهدة جهة، والسواق مالوش عهدة', () => {
  const b = book();
  assert.throws(() => b.do('box', { from: 'WH', to: 'm1', damaged: 5 }), /تالف/);
  assert.throws(() => b.do('box', { from: 'm1', to: 'f1', damaged: 5 }), /تالف/);
  assert.throws(() => b.do('box', { from: 'WH', to: 'd1', intact: 5 }), /عهدة/);
  assert.throws(() => b.do('audit', { loc: 'm1', intact: 5, damaged: 1 }), /تالف/);
});

test('شراء وتدوير واستبدال أطراف خارجية، وتمن الشراء بيان مابيحرّكش رصيد', () => {
  const b = book();
  b.do('box', { from: '#PURCHASE', to: 'WH', intact: 100, cost: EGP(3000) });
  assert.deepEqual(b.s.totals, { farm: 0, merchant: 0, driver: 0, factory: 0 });
  b.do('box', { from: 'WH', to: '#LOSS', intact: 2 });
  assert.equal(b.s.lost, 2);
  b.do('fixBoxes', { to: 'damaged', count: 8 });
  assert.deepEqual(b.box('WH'), { intact: 90, damaged: 8 });
  b.do('box', { from: 'WH', to: '#REPLACE', damaged: 5 });
  b.do('box', { from: '#REPLACE', to: 'WH', intact: 5 });
  b.do('box', { from: 'WH', to: '#RECYCLE', damaged: 3 });
  assert.deepEqual(b.box('WH'), { intact: 95, damaged: 0 });
});

test('السالب يتعرض ومايتمنعش', () => {
  const b = book();
  b.do('collect', { merchantId: 'm1', amount: EGP(10) });
  assert.equal(b.cash('m1'), -EGP(10));
});

test('حساب المصنع والسواق: مستحق وسداد وسلفة', () => {
  const b = book();
  b.do('openCash', { entityId: 'i1', amount: EGP(100) });
  b.do('ice', { factoryId: 'i1', farmId: 'f1', qty: 12, supplierPrice: EGP(22.5) });
  b.do('payFactory', { factoryId: 'i1', amount: EGP(100) });
  assert.equal(b.cash('i1'), EGP(270));
  b.do('trip', { driverId: 'd1', supplierFare: EGP(500) });
  b.do('advance', { driverId: 'd1', amount: EGP(200) });
  b.do('payDriver', { driverId: 'd1', amount: EGP(300) });
  assert.equal(b.cash('d1'), 0);
  assert.throws(() => b.do('openCash', { entityId: 'i1', amount: 1 }), /افتتاحي/);
});

test('الرصيد لحد يوم', () => {
  const b = book();
  b.do('sale', sale({ date: '2026-12-19' }));
  assert.equal(derive(b.ledger, { asOf: '2026-12-18' }).cash.get('m1') || 0, 0);
});

test('العملية كلها أو ولا حاجة، والسجل القديم مابيتلمسش', () => {
  const b = book();
  const x = b.do('sale', sale());
  const frozen = JSON.stringify(b.ledger);
  const good = { ...x, id: 'g' };
  const bad = { ...x, id: 'h', amount: -1 };
  const was = b.ledger;
  assert.throws(() => appendChecked(b.ledger, [good, bad]));
  assert.equal(b.ledger, was);
  b.do('edit', { id: x.id, amount: 5 });
  assert.equal(JSON.stringify(b.ledger.slice(0, was.length)), frozen);
});

test('عشوائي: ٢٠٠ دفتر، الفلوس والبكش يقفلوا والعمولة مضبوطة', () => {
  let seed = 7;
  const rnd = n => { // mulberry32
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
  const pick = a => a[rnd(a.length)];
  let confirms = 0, settled = 0, forgiven = 0, late = 0, forgottenSales = 0, cuts = 0;
  for (let run = 0; run < 200; run++) {
    const b = book();
    b.do('setEntity', { entityId: 'f3', kind: 'farm', clientId: 'c1', name: 'مزرعة جيم' });
    const setup = new Set(b.ledger.map(r => r.opId));
    for (let i = 0; i < 80; i++) {
      const date = `2026-12-${String(1 + rnd(20)).padStart(2, '0')}`;
      const amount = 1 + rnd(9000000);
      const farmId = pick(['f1', 'f2', 'f3']), merchantId = pick(['m1', 'm2']);
      const editable = b.s.live.filter(r => r.type !== 'entity' && r.type !== 'commission_adjust');
      const t = editable.length ? pick(editable) : null;
      const closedSales = b.s.live.filter(r => r.type === 'sale' && b.s.idx.covered.has(r.root || r.id));
      const waiting = b.s.live.filter(r => r.type === 'ice' && !r.confirmed);
      const waitingBoxes = b.s.live.filter(r => r.unsorted);
      const lastSale = (f, d) => b.s.cycles.get(f).sales.reduce((m, r) => r.date > m ? r.date : m, d);
      const forgotten = b.s.settlements.at(-1);
      const stale = b.s.settlements.filter(x => x.pending);
      const step = pick([
        stale.length && ['reconfirm', { id: pick(stale).id }], stale.length && ['reconfirm', { id: pick(stale).id }],
        ['sale', { date, farmId, merchantId, boxes: rnd(30) + 1, amount: rnd(6) ? amount : 0 }],
        ['sale', { date, farmId, merchantId, boxes: rnd(30), amount }],
        ['collect', { date, merchantId, amount }], ['payFarm', { date, farmId, amount }],
        ['discount', { date, merchantId, amount: 1 + rnd(9999), kind: pick(['discount', 'bad_debt']), note: 'x' }],
        ['ice', { date, factoryId: 'i1', farmId, qty: 1 + rnd(99), supplierPrice: 1 + rnd(9999), farmPrice: 1 + rnd(9999) }],
        ...(waiting.length ? Array(2).fill(['confirmIce', { id: pick(waiting).id, farmPrice: 1 + rnd(9999) }]) : []), ['confirmDay', { date, farmId }],
        ['trip', { date, driverId: 'd1', farmId, supplierFare: 1 + rnd(9999), farmFare: 1 + rnd(9999) }],
        ['trip', { date, driverId: 'd1', supplierFare: 1 + rnd(9999) }],
        ['expense', { category: 'عمال', date, farmId, amount, note: 'x' }], ['openCash', { date, entityId: pick(['m1', 'f1', 'd1', 'i1']), amount: amount - 4000000 }],
        ['box', { date, from: merchantId, to: 'WH', intact: rnd(9), damaged: 1 + rnd(5) }],
        ['box', { date, from: merchantId, to: 'WH', unsorted: 1 + rnd(9) }], ...waitingBoxes.length ? [['sortBoxes', { id: pick(waitingBoxes).id, damaged: rnd(2) }]] : [],
        ['settle', { date: lastSale(farmId, date), farmId, costTotal: rnd(90000), costReason: 'x' }],
        ['audit', { date, loc: merchantId, intact: rnd(50) }],
        ['settle', { date: lastSale(farmId, date), farmId, num: 4, den: 96 }], ['settle', { date: lastSale(farmId, date), farmId, num: 5, den: 70 }],
        b.s.cycles.get(farmId).open && ['cancel', { id: b.s.cycles.get(farmId).open.id }], ['openCycle', { farmId, date }],
        forgotten && ['sale', { date: forgotten.start, farmId: forgotten.farmId, merchantId, boxes: 1, amount }, { toSettled: forgotten.id }],
        ['companyExpense', { date, category: 'إيجار', amount }],
        ['box', { date, from: '#PURCHASE', to: 'WH', intact: 1 + rnd(9), cost: 1 + rnd(9999) }],
        ['forgive', { date, entityId: 'd1', amount: b.cash('d1'), note: 'x' }], ['forgive', { date, entityId: merchantId, amount: b.cash(merchantId), note: 'x' }],
        t && ['cancel', { id: t.id }], !setup.has(b.s.idx.lastOp) && ['undo', { opId: b.s.idx.lastOp }], t && ['edit', { id: t.id, note: 'e' }],
        closedSales.length && ['expense', { category: 'عمال', date: closedSales[0].date, farmId: closedSales[0].farmId, amount, note: 'متأخر' }],
        ...(closedSales.length ? Array(3).fill(['edit', { id: pick(closedSales).id, amount }]) : []),
        t && t.type === 'sale' && ['edit', { id: t.id, amount }],
      ].filter(Boolean));
      try { b.do(...step); } catch (e) {
        if (e.code === 'CONFIRM') b.do(step[0], step[1], { ...step[2], acceptNetDelta: e.netDelta, acceptClose: e.close });
        else if (e.code === 'PENDING' && step[0] === 'settle') b.do(...step, { acceptPending: true });
        else if (!e.code) throw e;
      }
    }
    for (const q of b.s.settlements.filter(q => q.pending)) {
      try { b.do('reconfirm', { id: q.id }); } catch (e) { if (e.code !== 'CONFIRM') throw e; b.do('reconfirm', { id: q.id }, { acceptClose: e.close }); }
    }
    assert.equal(b.s.settlements.some(q => q.pending), false);
    confirms += b.s.live.filter(r => r.type === 'settlement_confirm' && r.closed).length;
    settled += b.s.settlements.length;
    const s = b.s, sum = k => s.live.filter(r => r.type === k).reduce((t, r) => t + r.amount, 0);
    const out = sum('farm_payment') + sum('expense') + sum('driver_payment') + sum('driver_advance') + sum('factory_payment');
    const T = s.totals;
    const outside = s.live.reduce((t, r) => t + (r.type === 'settlement_confirm' ? r.closed : 0), 0);
    // اللي بيفضل بين الأطراف = العمولة وفروق السعرين ناقص الخصومات. محسوب هنا من الحركات، مش من المحرك
    const margin = s.live.reduce((t, r) => t + (r.type === 'ice' ? r.qty * ((r.confirmed ? r.farmPrice : 0) - r.supplierPrice)
      : r.type === 'trip' ? (r.farmFare || 0) - r.supplierFare : r.type === 'discount' ? -r.amount : r.type === 'expense_cut' ? -r.amount : r.type === 'forgive' ? (r.entityId === 'd1' ? r.amount : -r.amount) : 0), b.commission());
    const opened = s.live.reduce((t, r) => t + (r.type === 'opening_cash' ? (r.entityId === 'm1' ? r.amount : -r.amount) : 0), 0);
    assert.equal(T.merchant - T.farm - T.driver - T.factory - margin - opened, out + outside - sum('collection'), `دفتر ${run}`);
    // صافي الشهور = زيادة اللي لينا عند الناس + الفلوس اللي دخلت ناقص اللي خرجت. من الأرصدة، مش من بنود الملخص
    const paid = out + outside + sum('company_expense') + s.live.reduce((t, r) => t + (r.cost || 0), 0);
    const wealth = T.merchant - T.farm - T.driver - T.factory - opened + sum('collection') - paid;
    assert.equal(months(s).reduce((t, m) => t + monthSummary(s, m).net, 0), wealth, `ملخص دفتر ${run}`);
    forgiven += s.live.filter(r => r.type === 'forgive').length;
    for (const c of s.cycles.values()) if (c.sales.length) assert.ok(c.open && c.open.date <= c.sales[0].date, `بيع من غير دورة، دفتر ${run}`);
    forgottenSales += s.live.filter(r => r.lateTo).length;
    cuts += s.live.filter(r => r.type === 'expense_cut').length;
    late += s.live.filter(r => r.type === 'late_cost').length;
    // كشف كل جهة لازم يقفل على رصيدها، فلوس وبكش
    for (const id of ['WH', 'm1', 'm2', 'f1', 'f2', 'f3', 'd1', 'i1']) {
      const c = accountStatement(s, id);
      assert.deepEqual([c.closing, { ...c.closingBoxes }], [b.cash(id), b.box(id)], `كشف ${id} دفتر ${run}`);
    }
    let boxes = 0;
    for (const v of s.boxes.values()) boxes += v.intact + v.damaged;
    assert.equal(boxes, 0, `بكش دفتر ${run}`);
    for (const st of s.settlements) assert.equal(st.commissionNow, st.expectedCommission, `عمولة دفتر ${run}`);
  }
  assert.ok(confirms > 100 && settled > 200 && forgiven > 100 && late > 100 && forgottenSales > 100 && cuts > 30, `تصفيات ${settled}، تأكيدات بفرق ${confirms}، متأخر ${late}، منسي ${forgottenSales}، تنازل ${cuts}`);
});
