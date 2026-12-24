// تسليم اليوم، و«اتفقنا على الرصيد»، وأشكال الورق: نقطة في السجل، والأرقام القديمة تتحسب منها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { plan } from '../src/run.js';
import { chain } from '../src/chain.js';
import { exportBook, planImport } from '../src/backup.js';
import { derive, accountStatement } from '../src/derive.js';
import { stateAt, deliveryChanges, sinceAgreement } from '../src/papers.js';

const code = c => e => e.code === c;
const D = '2026-12-20', E = '2026-12-19';
const ver = (b, d = D) => b.s.deliveries.get(d) || [];
const changes = (b, d = D) => deliveryChanges(b.ledger, ver(b, d).at(-1));

test('التسليم نقطة في السجل: من غير أي رصيد، ونسخه بأرقامها، والإلغاء مابيغيّرش رقم الباقي', () => {
  const b = book(); b.do('sale', sale());
  const cash = [...b.s.cash], live = b.s.live.length, last = b.ledger.at(-1).id;
  const x = b.do('deliver', { date: D, shape: { hide: ['sec:wh'], add: [] } });
  assert.deepEqual([x.type, x.date, x.lastId, x.shape], ['day_delivery', D, last, { hide: ['sec:wh'], add: [] }]);
  assert.deepEqual([[...b.s.cash], b.s.live.length], [cash, live]);
  b.do('deliver', { date: D }); b.do('deliver', { date: E });
  assert.deepEqual(ver(b).map(v => v.n), [1, 2]);
  assert.equal(ver(b, E)[0].n, 1);
  b.do('cancel', { id: x.id });
  assert.deepEqual(ver(b).map(v => v.n), [2]);
  b.do('sale', sale()); // مافيش قفل لليوم
});

test('النسخة القديمة بتطلع بأرقامها وأساميها بعد أي تعديل', () => {
  const b = book(), s = b.do('sale', sale({ amount: EGP(9000) })), v = b.do('deliver', { date: D });
  b.do('edit', { id: s.id, amount: EGP(5000) }); b.do('setEntity', { entityId: 'm1', name: 'اسم جديد' });
  const old = stateAt(b.ledger, v.lastId);
  assert.deepEqual([old.cash.get('m1'), old.idx.entities.get('m1').name], [EGP(9000), 'مبيع ألف']);
  assert.throws(() => stateAt(b.ledger, 'مش موجودة'), code('TARGET'));
});

test('التسليم والاتفاق لوحدهم في الحفظة، وعلى آخر حاجة المستخدم شافها', () => {
  const b = book(); const seen = b.s.lastId; b.do('sale', sale());
  for (const [op, input] of [['deliver', { date: D }], ['agree', { entityId: 'm1', date: D }]]) {
    assert.throws(() => plan(b.ledger, [{ op: 'collect', input: { merchantId: 'm1', amount: 5 } }, { op, input }], b.ctx()), code('FIELD'));
    assert.throws(() => b.do(op, { ...input, lastId: seen }), code('STALE'));
    assert.equal(b.do(op, { ...input, lastId: b.s.lastId }).date, D);
  }
  assert.throws(() => b.do('deliver', { date: D, shape: 'نص' }), code('FIELD'));
  assert.throws(() => b.do('deliver', { date: D, shape: { x: 'ا'.repeat(60000) } }), code('FIELD'));
  assert.throws(() => book().do('agree', { entityId: 'c1' }), code('PARTY'));
});

test('مطابق، وبعدين كل نوع تغيير بيتمسك، حتى تحصيل اتنقل بين مبيعين بنفس المبلغ', () => {
  const b = book(); b.do('sale', sale()); b.do('sale', sale({ merchantId: 'm2' }));
  const c = b.do('collect', { merchantId: 'm1', amount: EGP(100) }), gone = b.do('collect', { merchantId: 'm2', amount: EGP(7) });
  b.do('deliver', { date: D });
  assert.deepEqual(changes(b), { same: true, rows: [], balances: [] });
  b.do('collect', { merchantId: 'm1', amount: EGP(1), date: '2026-12-18' }, {}); // يوم تاني
  assert.deepEqual(changes(b).balances, [{ id: 'm1', what: 'cash', was: EGP(99900), now: EGP(99899) }]);
  b.do('edit', { id: c.id, merchantId: 'm2' });
  b.do('cancel', { id: gone.id });
  const n = b.do('collect', { merchantId: 'm1', amount: EGP(3) });
  const x = changes(b);
  assert.deepEqual(x.rows.map(r => r.kind).sort(), ['added', 'changed', 'removed']);
  const ch = x.rows.find(r => r.kind === 'changed');
  assert.deepEqual([ch.was.merchantId, ch.now.merchantId], ['m1', 'm2']);
  assert.equal(x.rows.find(r => r.kind === 'added').now.id, n.id);
  assert.deepEqual([x.same, x.balances], [false, []], 'رصيد الاتنين متفسّر بالسطور');
  b.do('deliver', { date: D });
  assert.equal(changes(b).same, true, 'نسخة جديدة = مطابق');
});

test('حركة اتنقلت ليوم تاني، وتصفية اليوم اللي صافيها اتغيّر من بيعة قديمة', () => {
  const b = book(), s = b.do('sale', sale({ date: E })), c = b.do('collect', { merchantId: 'm2', amount: EGP(5) });
  b.do('settle', settle()); b.do('deliver', { date: D });
  b.do('edit', { id: c.id, date: '2026-12-18' });
  assert.deepEqual(changes(b).rows.map(r => [r.kind, r.now.date]), [['removed', '2026-12-18']]);
  try { b.do('edit', { id: s.id, amount: EGP(50000) }); } catch (e) { b.do('edit', { id: s.id, amount: EGP(50000) }, { acceptNetDelta: e.netDelta }); }
  const list = changes(b).rows, st = list.find(r => r.kind === 'settlement');
  assert.ok(st.was.net > st.now.net);
  assert.equal(list.length, 2, 'فرق العمولة مابيتعدّش حركة لوحده');
});

test('صافي تصفية اليوم اتغيّر من مصروف قديم من غير ما العمولة تتحرك، ويوم بعده مابيلمسش الورقة', () => {
  const b = book(); b.do('sale', sale({ date: E })); const x = b.do('expense', { date: E, farmId: 'f1', category: 'عمال', amount: EGP(50) });
  b.do('settle', settle()); b.do('deliver', { date: D });
  b.do('collect', { date: '2026-12-21', merchantId: 'm1', amount: EGP(5) });
  assert.equal(changes(b).same, true);
  b.do('deliver', { date: E });
  assert.equal(changes(b, E).same, true, 'تسليم يوم فات بعد ما اتسجّل في اللي بعده');
  b.do('edit', { id: x.id, amount: EGP(20) }, { acceptNetDelta: EGP(30) });
  assert.deepEqual(changes(b).rows.map(r => [r.kind, r.now.net - r.was.net]), [['settlement', EGP(30)]]);
});

test('حركة مخزن اتغيّرت: رصيد المخزن متفسّر بيها. وبكش يوم قديم بيبان رصيد', () => {
  const b = book(); const x = b.do('swapBoxes', { damaged: 5, intact: 4 }); b.do('deliver', { date: D });
  b.do('edit', { id: x.id, intact: 3 });
  assert.deepEqual([changes(b).rows.length, changes(b).balances], [1, []]);
  b.do('deliver', { date: D }); b.do('box', { date: E, from: 'WH', to: 'f1', intact: 2 });
  assert.deepEqual(changes(b).balances, [{ id: 'f1', what: 'boxes', was: 0, now: 2 }, { id: 'WH', what: 'boxes', was: 3, now: 1 }]);
});

const agreed = (b, id = 'm1') => b.s.agreements.get(id).at(-1);
const since = (b, id = 'm1', to = '2026-12-31') => sinceAgreement(b.ledger, agreed(b, id), { to });
test('اتفقنا: الأرقام من السجل مش باليد، والكشف بعدها بيبدأ منها', () => {
  const b = book(); b.do('sale', sale({ date: E, boxes: 10 })); b.do('collect', { merchantId: 'm1', amount: EGP(400) });
  assert.throws(() => b.do('agree', { entityId: 'm1', date: E, amount: 5 }), e => e.code === 'CONFIRM' && e.amount === EGP(100000) && e.boxes === 10);
  assert.throws(() => b.do('agree', { entityId: 'm1', date: E, amount: EGP(100000), boxes: 9 }), code('CONFIRM'));
  const a = b.do('agree', { entityId: 'm1', date: E, amount: EGP(100000), boxes: 10 });
  assert.deepEqual([a.type, a.amount, a.boxes, a.date], ['agreement', EGP(100000), 10, E]);
  const s = since(b);
  assert.deepEqual([s.opening, s.openingBoxes, s.rows.map(r => [r.kind, r.amount, r.after]), s.changes], [EGP(100000), 10, [['new', -EGP(400), EGP(99600)]], []]);
  b.do('cancel', { id: a.id });
  assert.equal(b.s.agreements.get('m1'), undefined);
});

test('اتفقنا: تعديل وإلغاء وإضافة قديمة وتسعير مسودة بعدها، كله سطور بفرقها والآخر هو الرصيد', () => {
  const b = book(); const x = b.do('sale', sale({ date: E, boxes: 10, amount: EGP(500) })), y = b.do('sale', sale({ date: E, boxes: 4, amount: 0 }));
  const c = b.do('collect', { date: E, merchantId: 'm1', amount: EGP(50) }), n = b.do('collect', { date: E, merchantId: 'm1', amount: EGP(20) });
  b.do('agree', { entityId: 'm1', date: E });
  b.do('edit', { id: x.id, amount: EGP(450), boxes: 9 }); b.do('edit', { id: y.id, amount: EGP(90) }); b.do('cancel', { id: c.id });
  b.do('edit', { id: n.id, note: 'بيان' }); b.do('collect', { date: '2026-12-10', merchantId: 'm1', amount: EGP(3) });
  const s = since(b), by = k => s.rows.filter(r => r.kind === k).map(r => [r.amount, r.boxes]);
  assert.deepEqual([by('changed'), by('removed'), by('new')], [[[-EGP(50), -1], [EGP(90), 0]], [[EGP(50), 0]], [[-EGP(3), 0]]]);
  assert.deepEqual(s.rows.find(r => r.kind === 'changed').was, { amount: EGP(500), boxes: 10 });
  assert.deepEqual(s.changes.map(r => r.kind).sort(), ['changed', 'changed', 'edited', 'new', 'removed']);
  assert.deepEqual([s.closing, s.closingBoxes], [b.cash('m1'), b.box('m1').intact]);
});

test('سطر التصحيح مكانه يوم ما اتعمل، والملغي كمان', () => {
  const b = book(); const x = b.do('sale', sale({ date: '2026-12-01', amount: EGP(9) })), y = b.do('sale', sale({ date: '2026-12-01', amount: EGP(8) }));
  b.do('agree', { entityId: 'm1', date: '2026-12-01' });
  b.do('collect', { date: '2026-12-14', merchantId: 'm1', amount: EGP(1) }); b.do('collect', { date: '2026-12-18', merchantId: 'm1', amount: EGP(2) });
  const at = (day, f) => { const n = b.ledger.length; f(); b.ledger = b.ledger.map((r, i) => i < n ? r : { ...r, createdAt: `2026-12-${day}T12:00:00.000Z` }); };
  at(16, () => b.do('edit', { id: x.id, amount: EGP(5) })); at(17, () => b.do('cancel', { id: y.id }));
  assert.deepEqual(since(b).rows.map(r => [r.kind, r.day]), [['new', '2026-12-14'], ['changed', '2026-12-16'], ['removed', '2026-12-17'], ['new', '2026-12-18']]);
});

test('عشوائي: كشف ما بعد الاتفاق دايماً بيوصل للرصيد الحالي، وأرقام الاتفاق هي أرقام السجل وقتها', () => {
  let seed = 5; const R = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
  for (let k = 0; k < 30; k++) {
    const b = book();
    for (let i = 0; i < 25; i++) {
      const id = b.s.live[R(b.s.live.length || 1)]?.id, date = `2026-12-${12 + R(8)}`, amount = EGP(1 + R(99));
      const [op, input] = [['sale', sale({ date, amount, boxes: R(9) })], ['collect', { date, merchantId: 'm1', amount }], ['box', { date, from: 'm1', to: 'WH', intact: 1 + R(5) }], ['edit', { id, amount }], ['edit', { id, date }], ['cancel', { id }]][R(6)];
      try { b.do(op, input); } catch { continue; }
      if (i === 12) b.do('agree', { entityId: 'm1', date: '2026-12-17' });
      const a = b.s.agreements.get('m1')?.at(-1);
      if (!a) continue;
      const was = accountStatement(stateAt(b.ledger, a.lastId), 'm1', { to: a.date }), s = since(b);
      assert.deepEqual([was.closing, was.closingBoxes.intact], [a.amount, a.boxes]);
      assert.deepEqual([s.closing, s.closingBoxes], [b.cash('m1'), b.box('m1').intact]);
    }
  }
});

test('شكل الورقة: آخر واحد لكل ورقة، ويرجع مع النسخة هو والتسليم والاتفاق', async () => {
  const b = book(); b.do('sale', sale());
  b.do('setShape', { report: 'r.drv', shape: { off: ['c:s0.سلف'], ord: { s0: ['أ', 'ب'] }, note: '' } });
  b.do('setShape', { report: 'hand', shape: { tpls: [{ id: 't', secs: [['farms', ['sales']]] }] } });
  b.do('setShape', { report: 'r.drv', shape: {} });
  b.do('deliver', { date: D, shape: { hide: [] } }); b.do('agree', { entityId: 'm1' });
  assert.deepEqual([b.s.shapes.get('r.drv'), b.s.shapes.get('hand').tpls[0].id], [{}, 't']);
  assert.throws(() => b.do('setShape', { report: 'r.drv' }), code('FIELD'));
  const back = derive(await planImport([], exportBook(await chain('', b.ledger))));
  assert.deepEqual([back.shapes, back.deliveries, back.agreements], [b.s.shapes, b.s.deliveries, b.s.agreements]);
});

test('نسخة فيها نقطة تسليم بتشاور على مكان غلط: مرفوضة. والتراجع قبل التسليم مابيبوّظهاش', async () => {
  const b = book(); const x = b.do('sale', sale()); b.do('undo', { opId: x.opId }); const v = b.do('deliver', { date: D });
  const file = async l => exportBook(await chain('', l));
  assert.equal((await planImport([], await file(b.ledger))).length, b.ledger.length);
  await assert.rejects(file(b.ledger.map(r => r.id === v.id ? { ...r, lastId: b.ledger[2].id } : r)).then(t => planImport([], t)), code('LINK'));
});
