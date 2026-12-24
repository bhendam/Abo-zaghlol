// أخطاء القديم في SPEC.md اللي حسابها نقي. الباقي (التبويبين) في test/browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, settle, EGP } from './helpers.js';
import { chain, verifyChain } from '../src/chain.js';
import { exportBook, planImport, backupStatus } from '../src/backup.js';
import { appendChecked } from '../src/rules.js';
import * as ops from '../src/ops.js';

test('جهة برصيد ماتتحذفش: تتأرشف وتفضل في الإجمالي', () => {
  const b = book();
  b.do('sale', sale({ boxes: 10, amount: EGP(50000) }));
  assert.throws(() => b.do('removeEntity', { entityId: 'm1' }), /رصيد/);
  b.do('setEntity', { entityId: 'm1', archived: true });
  assert.equal(b.s.totals.merchant, EGP(50000));
  assert.equal(b.s.idx.entities.get('m1').name, 'مبيع ألف', 'الأرشفة مامسحتش الاسم');
  b.do('collect', { merchantId: 'm1', amount: EGP(50000) });
  assert.throws(() => b.do('removeEntity', { entityId: 'm1' }), /بكش/);
  b.do('box', { from: 'm1', to: 'f1', intact: 10 });
  b.do('removeEntity', { entityId: 'm1' });
  assert.equal(b.s.idx.entities.get('m1').deleted, true);
  assert.throws(() => b.do('collect', { merchantId: 'm1', amount: 1 }), /محذوف/);
});

test('موسم جديد: الأرصدة تكمّل ومافيش مسح', () => {
  const b = book();
  b.do('sale', sale({ boxes: 10 }));
  b.do('settle', settle());
  const before = [b.cash('m1'), b.cash('f1'), b.box('m1').intact];
  b.do('newSeason', { name: 'موسم ٢٠٢٧', date: '2026-12-20' });
  assert.deepEqual([b.cash('m1'), b.cash('f1'), b.box('m1').intact], before);
  assert.equal(Object.keys(ops).some(k => /wipe|clear(?!Damage)|reset/i.test(k)), false);
});

test('عدّاد النسخ عمره ما يبقى بالسالب', () => {
  const b = book();
  for (let i = 0; i < 5; i++) b.do('sale', sale());
  const done = { lastId: b.ledger.at(-1).id, at: '2026-12-20T10:00:00.000Z' };
  assert.equal(backupStatus(b.ledger, done).since, 0);
  b.do('sale', sale());
  assert.equal(backupStatus(b.ledger, done).since, 1);
  assert.equal(backupStatus(b.ledger, { lastId: 'مش موجود', at: 'x' }).since, new Set(b.ledger.map(r => r.opId)).size);
  assert.equal(backupStatus([], done).since, 0);
  assert.equal(backupStatus(b.ledger, null).done, false);
});

test('تعديل بكش البيعة ثم مبلغها: ١٠ ← ١٢ مش ٢٢', () => {
  const b = book();
  const x = b.do('sale', sale({ boxes: 10 }));
  const y = b.do('edit', { id: x.id, boxes: 12 });
  assert.equal(b.box('m1').intact, 12);
  b.do('edit', { id: y.id, amount: EGP(6000) });
  assert.equal(b.box('m1').intact, 12);
  assert.equal(b.box('f1').intact, -12);
  assert.throws(() => b.do('edit', { id: x.id, amount: 1 }), /اتعدّل|اتلغ/, 'النسخة القديمة ماتتعدّلش');
});

test('تعديل بيان افتتاحي سالب مايقلبش إشارته', () => {
  const b = book();
  const x = b.do('openBox', { loc: 'm1', intact: -20, date: '2026-12-01' });
  b.do('edit', { id: x.id, note: 'تعديل بيان بس' });
  assert.equal(b.box('m1').intact, -20);
});

test('جرد بتاريخ قديم يقارن برصيد يوم العدّ', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'm1', intact: 100, date: '2026-12-01' });
  b.do('box', { from: 'WH', to: 'm1', intact: 50, date: '2026-12-20' });
  b.do('audit', { loc: 'm1', intact: 100, date: '2026-12-10' });
  assert.equal(b.s.audits[0].diffIntact, 0);
  assert.equal(b.box('m1').intact, 150);
  assert.equal(b.s.lost, 0);
});

test('حركة منسية قبل الجرد تصلّح الفاقد لوحدها', () => {
  const b = book();
  b.do('box', { from: 'WH', to: 'm1', intact: 100, date: '2026-12-01' });
  b.do('audit', { loc: 'm1', intact: 90, date: '2026-12-10' });
  assert.equal(b.s.lost, 10);
  b.do('box', { from: 'm1', to: 'WH', intact: 10, date: '2026-12-08' });
  assert.equal(b.s.lost, 0);
  assert.equal(b.box('m1').intact, 90);
});

test('تعديل حركة نفس يوم الجرد مايخلّيهاش بعد الجرد', () => {
  const b = book();
  const x = b.do('box', { from: 'WH', to: 'm1', intact: 100 });
  b.do('audit', { loc: 'm1', intact: 100 });
  b.do('edit', { id: x.id, note: 'بيان' });
  assert.equal(b.box('m1').intact, 100);
});

test('قفل الفترة: إضافة وتعديل وحذف وإلغاء بتاريخ الأصل', () => {
  const b = book();
  const c = b.do('collect', { merchantId: 'm1', amount: EGP(9000), date: '2026-11-10' });
  b.do('sale', sale({ date: '2026-11-12' }));
  const st = b.do('settle', settle({ date: '2026-11-15' }));
  const later = b.do('collect', { merchantId: 'm1', amount: EGP(5), date: '2026-12-05' });
  b.do('lockPeriod', { until: '2026-11-30' });
  const bad = /مقفول/;
  assert.throws(() => b.do('collect', { merchantId: 'm1', amount: 1, date: '2026-11-11' }), bad);
  assert.throws(() => b.do('edit', { id: c.id, amount: 1 }), bad);
  assert.throws(() => b.do('edit', { id: c.id, date: '2026-12-02' }), bad, 'نقل التاريخ لبره القفل');
  assert.throws(() => b.do('edit', { id: later.id, date: '2026-11-20' }), bad, 'نقل التاريخ لجوه القفل');
  assert.throws(() => b.do('cancel', { id: c.id }), bad);
  assert.throws(() => b.do('cancel', { id: st.id }), bad);
  b.do('lockPeriod', { until: '' });
  b.do('cancel', { id: c.id });
});

const chained = l => chain('', l);

test('سلسلة: أي لعب في حركة ينكشف', async () => {
  const b = book();
  b.do('sale', sale());
  const l = await chained(b.ledger);
  assert.equal((await verifyChain(l)).ok, true);
  const t = structuredClone(l);
  t.at(-1).amount = 1;
  assert.equal((await verifyChain(t)).ok, false);
});

test('استيراد: تاريخ غلط أو حقل غريب أو جهة مش موجودة يرفض الملف كله', async () => {
  const b = book();
  const mk = async extra => exportBook(await chained([...b.ledger, extra]));
  const base = { id: 'zz', opId: 'o', type: 'sale', date: '2026-12-20', createdAt: '2026-12-20T00:00:00.000Z', farmId: 'f1', merchantId: 'm1', boxes: 0, amount: 777 };
  await assert.rejects(async () => planImport(b.ledger, await mk({ ...base, date: 'bad' })), /تاريخ/);
  await assert.rejects(async () => planImport(b.ledger, await mk({ ...base, date: '2026-02-30' })), /تاريخ/);
  await assert.rejects(async () => planImport(b.ledger, await mk({ ...base, amount: 7.5 })), /قرش/);
  await assert.rejects(async () => planImport(b.ledger, await mk({ ...base, balance: 5 })), /balance/);
  await assert.rejects(async () => planImport(b.ledger, await mk({ ...base, merchantId: 'مين' })), /جهة/);
  await assert.rejects(async () => planImport(b.ledger, '{"ledger":[]}'), /نسخة/);
  assert.equal((await planImport(b.ledger, await mk(base))).length, 1);
});

test('استيراد: ملف ملعوب فيه يترفض', async () => {
  const b = book();
  b.do('sale', sale());
  const o = JSON.parse(exportBook(await chained(b.ledger)));
  o.ledger.at(-1).amount = 1;
  await assert.rejects(planImport([], JSON.stringify(o)), /السلسلة/);
});

test('استيراد: اسم قديم مايكتبش فوق الجديد، والمتكرر مايتضافش', async () => {
  const b = book();
  const old = exportBook(await chained(b.ledger));
  b.do('setEntity', { entityId: 'm1', name: 'الاسم الجديد' });
  assert.deepEqual(await planImport(b.ledger, old), []);
  const c = book();
  c.ledger = appendChecked([], b.ledger.map(r => ({ ...r })).reverse().filter(r => r.entityId === 'm1'));
  assert.equal(c.s.idx.entities.get('m1').name, 'الاسم الجديد');
});

test('استيراد: تعديلين مختلفين لنفس الحركة مايتجمعوش', async () => {
  const a = book();
  const x = a.do('sale', sale());
  const b = book();
  b.ledger = [...a.ledger];
  a.do('edit', { id: x.id, amount: EGP(90000) });
  b.ledger = appendChecked(b.ledger, ops.edit(b.s, { id: x.id, amount: EGP(80000) }, { ...b.ctx(), newId: () => 'other' }));
  await assert.rejects(async () => planImport(a.ledger, exportBook(await chained(b.ledger))), /اتعدّل/);
});

test('رجوع نسخة كاملة على موبايل فاضي: نفس الأرصدة ونفس السلسلة', async () => {
  const b = book();
  const x = b.do('sale', sale({ boxes: 4 }));
  b.do('settle', settle());
  b.do('edit', { id: x.id, amount: EGP(90000) }, { acceptNetDelta: -EGP(9600) });
  b.do('lockPeriod', { until: '2026-12-20' });
  const l = await chained(b.ledger);
  const r = await chained(await planImport([], exportBook(l)));
  assert.equal(r.at(-1).hash, l.at(-1).hash);
});
