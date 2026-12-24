// كذا عملية بحفظة واحدة، والتراجع عن آخر عملية كلها.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { plan } from '../src/run.js';
import { appendChecked } from '../src/rules.js';
import { derive } from '../src/derive.js';
import { backupStatus } from '../src/backup.js';

const run = (b, steps) => { const recs = plan(b.ledger, steps, b.ctx()); b.ledger = appendChecked(b.ledger, recs); return recs; };
const last = b => b.s.idx.lastOp;
const money = b => ({ cash: [...b.s.cash].filter(([, v]) => v).sort(), boxes: [...b.s.boxes].filter(([, v]) => v.intact || v.damaged).sort((x, y) => x[0] < y[0] ? -1 : 1) });
const undo = b => b.do('undo', { opId: last(b) });

test('تطليعة بتلات مبايع ودورة ومصروف: رقم عملية واحد، وكل خطوة شايفة اللي قبلها', () => {
  const b = book('2026-12-20', { cycles: false });
  const n = b.ledger.length;
  const recs = run(b, [
    { op: 'openCycle', input: { farmId: 'f1' } },
    { op: 'sale', input: sale({ boxes: 5, amount: 0 }) }, { op: 'sale', input: sale({ merchantId: 'm2', boxes: 3 }) }, { op: 'sale', input: sale({ boxes: 2 }) },
    { op: 'expense', input: { farmId: 'f1', category: 'عمال', amount: EGP(50) } },
    { op: 'settle', input: settle(), opts: {} },
  ].slice(0, 5));
  assert.equal(new Set(recs.map(r => r.opId)).size, 1);
  assert.equal(new Set(recs.map(r => r.id)).size, recs.length);
  assert.equal(b.s.live.filter(r => r.type === 'sale').length, 3);
  assert.equal(backupStatus(b.ledger, { lastId: b.ledger[n - 1].id, at: 'x' }).since, 1, 'عملية واحدة في عدّاد النسخة');
});

test('سعر المسودة وبعده التصفية في نفس الحفظة', () => {
  const b = book(), d = b.do('sale', sale({ boxes: 5, amount: 0 }));
  run(b, [{ op: 'edit', input: { id: d.id, amount: EGP(1000) } }, { op: 'settle', input: settle() }]);
  assert.equal(b.s.settlements[0].totalNow, EGP(1000));
});

test('غلطة في سطر ترفض الكل وتقول أنهي سطر', () => {
  const b = book(), n = b.ledger.length;
  assert.throws(() => run(b, [{ op: 'sale', input: sale() }, { op: 'sale', input: sale({ merchantId: 'مين' }) }, { op: 'sale', input: sale() }]), e => e.step === 1 && e.code === 'PARTY');
  assert.throws(() => run(b, [{ op: 'sale', input: sale() }, { op: 'expense', input: { farmId: 'f1', amount: 1 } }]), e => e.step === 1, 'غلطة في القواعد كمان');
  assert.throws(() => run(b, [{ op: 'مش_موجودة', input: {} }]), /مش معروفة/);
  assert.throws(() => run(b, []), /مافيش/);
  assert.throws(() => run(b, [{ op: 'sale', input: sale() }, { op: 'undo', input: { opId: last(b) } }]), /لوحده/);
  assert.equal(b.ledger.length, n);
});

test('تراجع عن تعديل: 9,600 لـ5,000 ترجع 9,600، والتعديل يشتغل بعدها', () => {
  const b = book(), x = b.do('sale', sale({ boxes: 10, amount: EGP(9600) }));
  const y = b.do('edit', { id: x.id, amount: EGP(5000) });
  const n = b.ledger.length;
  undo(b);
  assert.deepEqual([b.cash('m1'), b.ledger.length], [EGP(9600), n + 1], 'السجل زاد وماتمسحش');
  assert.throws(() => b.do('edit', { id: y.id, amount: 1 }), /مش موجودة/);
  b.do('edit', { id: x.id, amount: EGP(7000) });
  assert.equal(b.cash('m1'), EGP(7000));
});

test('تراجع عن أي عملية يرجّع كل حاجة زي ما كانت', () => {
  const b = book();
  const x = b.do('sale', sale({ boxes: 10 }));
  b.do('expense', { farmId: 'f1', category: 'عمال', amount: EGP(500) });
  const ice = b.do('ice', { farmId: 'f1', factoryId: 'i1', qty: 3, supplierPrice: 100 });
  const all = [
    ['cancel', { id: x.id }], ['settle', settle({ costTotal: EGP(800) }), { acceptPending: true }], ['confirmIce', { id: ice.id }], ['setEntity', { entityId: 'm1', name: 'تاني' }],
    ['setSettings', { lateDays: 3 }], ['setCompany', { name: 'شركة' }], ['lockPeriod', { until: '2026-12-20' }], ['openCash', { entityId: 'm2', amount: 5 }],
    ['setEntity', { entityId: 'c7', kind: 'client', name: 'ع', farmId: 'f7' }], ['box', { from: 'm1', to: 'WH', intact: 2 }],
  ];
  const see = () => { const s = b.s; return { ...money(b), settings: s.settings, company: s.company, entities: [...s.idx.entities.values()].map(e => e.name), locked: s.idx.lockedUntil, openings: [...s.idx.openings], settlements: s.settlements, open: [...s.cycles].map(([k, c]) => [k, c.open?.id, c.sales.map(r => r.id), c.costTotal]) }; };
  for (const step of all) { const was = see(); b.do(...step); assert.notDeepEqual(see(), was); undo(b); assert.deepEqual(see(), was, step[0]); }
  // تصفية، وبعدها إلغاؤها، وبعدها تراجع عن الإلغاء
  b.do('settle', settle({ costTotal: EGP(800) }), { acceptPending: true });
  const done = see();
  b.do('cancel', { id: b.s.settlements[0].id });
  undo(b);
  assert.deepEqual(see(), done);
});

test('تراجع عن الحفظة المجمّعة كلها', () => {
  const b = book(), was = money(b);
  run(b, [{ op: 'sale', input: sale({ boxes: 5 }) }, { op: 'sale', input: sale({ merchantId: 'm2' }) }]);
  undo(b);
  assert.deepEqual(money(b), was);
});

test('تراجع لآخر عملية بس، وضغطتين مايتراجعوش مرتين، وماينفعش يتراجع عن التراجع', () => {
  const b = book(), x = b.do('sale', sale()), op = last(b);
  b.do('collect', { merchantId: 'm1', amount: EGP(10) });
  assert.throws(() => b.do('undo', { opId: op }), e => e.code === 'NOT_LAST');
  const lastOp = last(b);
  b.do('undo', { opId: lastOp });
  assert.throws(() => b.do('undo', { opId: lastOp }), e => e.code === 'NOT_LAST');
  assert.throws(() => b.do('undo', { opId: b.ledger.at(-1).opId }), e => e.code === 'NOT_LAST');
  assert.equal(last(b), op, 'اللي قبلها بقت الأخيرة');
  assert.throws(() => b.do('undo', {}));
  b.do('undo', { opId: op });
  assert.equal(b.cash('m1'), 0);
  assert.throws(() => appendChecked(b.ledger, [{ ...x }]), /متكرر/, 'رقم حركة متراجع عنها مايتكررش');
});

test('إلغاء تصفية فيها فرق مصاريف: الرصيد يرجع زي قبلها، حتى لو الفرق اتعدّل أو اتلغى', () => {
  for (const costTotal of [EGP(800), EGP(200)]) for (const then of ['', 'edit', 'cancel']) {
    const b = book();
    b.do('sale', sale({ boxes: 10, amount: EGP(9600) }));
    b.do('expense', { farmId: 'f1', category: 'عمال', amount: EGP(500) });
    b.do('settle', settle({ costTotal }));
    const s = b.s.live.find(r => r.type === 'settlement'), fix = b.s.live.find(r => r.note === 'فرق مصاريف');
    assert.equal(costTotal > EGP(500) ? fix.category : 'فرق مصاريف', 'فرق مصاريف');
    if (then === 'edit') b.do('edit', { id: fix.id, note: 'اسم تاني' });
    if (then === 'cancel') { const d = fix.type === 'expense' ? fix.amount : -fix.amount; b.do('cancel', { id: fix.id }, { acceptNetDelta: d }); }
    const at = b.s.settlements[0];
    b.do('cancel', { id: at.id });
    assert.equal(b.cash('f1'), EGP(9100), `${costTotal} ${then}`);
    assert.equal(b.s.cycles.get('f1').costTotal, EGP(500));
    assert.equal(s.fix, fix.id);
  }
});

test('مصروف اتحفظ مع التصفية في نفس الحفظة مابيتلغيش معاها', () => {
  const b = book();
  run(b, [{ op: 'sale', input: sale() }, { op: 'expense', input: { farmId: 'f1', category: 'عمال', amount: EGP(500) } }, { op: 'settle', input: settle() }]);
  b.do('cancel', { id: b.s.settlements[0].id });
  assert.equal(b.s.cycles.get('f1').costTotal, EGP(500));
});
